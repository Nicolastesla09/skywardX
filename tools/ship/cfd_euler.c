/* SKY-229: compressible Euler solver for the spacecraft workshop (airflow station) and its checks.
   Finite volume on a stretched Cartesian grid, MUSCL (van Albada) with HLLC fluxes, HLL next to strong shocks (against the
   carbuncle), two-stage Runge-Kutta with local time steps (steady flow only), the body as an immersed boundary: signed
   distance, ghost cells filled from image points along the normal (slip wall). One plane of symmetry, x = 0.
   Gas: perfect (1.4) or equilibrium air as p = (g - 1) rho e with g from the table of cfd_air.py.
   Frame: the ship's (y along the axis from the aft edge, +z the belly). Air comes along (0, -cos a, -sin a).

   build: gcc -O3 -march=native -ffast-math -fopenmp -o cfd_euler cfd_euler.c -lm
   run:   cfd_euler shape=ship mach=12 alpha=65 rho=8e-4 p=55 air=air.bin x=0,30,0,11,0.25,1.12 y=... z=... n=1500 out=f.bin [init=coarse.bin]
   out:   int32 nx ny nz; float xc[nx], yc[ny], zc[nz]; then float32 fields [nz][ny][nx]: rho u v w p T sdf */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <omp.h>

#define NG 2
static int nx, ny, nz, NX, NY, NZ;                       /* cells, and with ghost layers */
static float *xc, *yc, *zc, *dxs, *dys, *dzs;            /* with ghosts */
#define ID(i, j, k) (((size_t)(k) * NY + (j)) * NX + (i))
static float *Q[5], *Q0[5], *Res[5], *P[6], *Sdf, *Dt, *Flag;   /* P: rho u v w p gamma */
static unsigned char *Kind;                              /* 0 fluid, 1 ghost, 2 deep solid */

/* ---------- gas ---------- */
static int eq = 0, gnr, gne;
static float glim[4], *Gt, *Tt;
static void load_air(const char *f) {
  FILE *h = fopen(f, "rb"); int n[2];
  if (!h || fread(n, 4, 2, h) != 2 || fread(glim, 4, 4, h) != 4) { fprintf(stderr, "air table\n"); exit(1); }
  gnr = n[0]; gne = n[1]; Gt = malloc(sizeof(float) * gnr * gne); Tt = malloc(sizeof(float) * gnr * gne);
  if (fread(Gt, 4, (size_t)gnr * gne, h) != (size_t)gnr * gne || fread(Tt, 4, (size_t)gnr * gne, h) != (size_t)gnr * gne) exit(1);
  fclose(h); eq = 1;
}
static inline float look(const float *T, float rho, float e) {
  float a = (log10f(rho) - glim[0]) / (glim[1] - glim[0]) * (gnr - 1), b = (log10f(e) - glim[2]) / (glim[3] - glim[2]) * (gne - 1);
  a = a < 0 ? 0 : a > gnr - 1.001f ? gnr - 1.001f : a; b = b < 0 ? 0 : b > gne - 1.001f ? gne - 1.001f : b;
  int i = (int)a, j = (int)b; a -= i; b -= j;
  const float *p = T + (size_t)i * gne + j;
  return (p[0] * (1 - b) + p[1] * b) * (1 - a) + (p[gne] * (1 - b) + p[gne + 1] * b) * a;
}

/* ---------- shapes: signed distance, negative inside ---------- */
static int shape = 0;
static const float RB = 4.5f, NOSEY = 36.6f, LEN = 50.f;
static float hull_r(float y) {   /* the same as ShipCore.radius */
  if (y <= NOSEY) return RB;
  float s = (y - NOSEY) / (LEN - NOSEY); if (s > 1) s = 1;
  float a = 1 - powf(s, 1.9f); return a > 0 ? RB * powf(a, 0.72f) : 0;
}
static float prof[200][2]; static int npf = 0;
static float seg(float px, float py, float ax, float ay, float bx, float by) {
  float vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay, t = (wx * vx + wy * vy) / (vx * vx + vy * vy + 1e-12f);
  t = t < 0 ? 0 : t > 1 ? 1 : t; return hypotf(wx - t * vx, wy - t * vy);
}
static float poly(float px, float py, const float (*v)[2], int n) {   /* 2D polygon, negative inside */
  float d = 1e9f; int in = 0;
  for (int i = 0, j = n - 1; i < n; j = i++) {
    d = fminf(d, seg(px, py, v[j][0], v[j][1], v[i][0], v[i][1]));
    if ((v[i][1] > py) != (v[j][1] > py) && px < (v[j][0] - v[i][0]) * (py - v[i][1]) / (v[j][1] - v[i][1]) + v[i][0]) in = !in;
  }
  return in ? -d : d;
}
/* flaps: planform (x, y) and thickness; thicker than the real ones so that the grid holds them */
static const float AFT[4][2] = {{3.9f, 0.9f}, {9.1f, 1.7f}, {9.1f, 5.4f}, {3.9f, 9.8f}};
static const float FORE[4][2] = {{3.7f, 38.2f}, {7.45f, 38.7f}, {6.4f, 41.5f}, {2.6f, 44.8f}};
static float prism(float d2, float z, float half) {
  float dz = fabsf(z) - half;
  float ox = fmaxf(d2, 0), oz = fmaxf(dz, 0); return fminf(fmaxf(d2, dz), 0) + hypotf(ox, oz);
}
static float CONE = 20.f;   /* half angle, degrees */
static float sdf(float x, float y, float z) {
  if (shape == 1) return sqrtf(x * x + y * y + z * z) - 1;                       /* sphere R = 1 */
  if (shape == 2) return sqrtf(y * y + z * z) - 1;                               /* cylinder along x, R = 1 */
  if (shape == 3) {   /* cone, apex at z = 0 looking to +z (the air comes from +z), base radius 1 */
    float th = CONE * 0.01745329f, H = 1 / tanf(th), r = sqrtf(x * x + y * y);
    float v[3][2] = {{0, 0}, {1, -H}, {0, -H}};
    return poly(r, z, v, 3) * 1.0f;
  }
  float r = sqrtf(x * x + z * z), ax = fabsf(x), d = 1e9f;
  for (int i = 0; i + 1 < npf; i++) d = fminf(d, seg(r, y, prof[i][0], prof[i][1], prof[i + 1][0], prof[i + 1][1]));
  if (y > 0 && y < LEN && r < hull_r(y)) d = -d;
  float a = prism(poly(ax, y, AFT, 4), z, 0.32f), f = prism(poly(ax, y, FORE, 4), z, 0.32f);
  return fminf(d, fminf(a, f));
}

/* ---------- grid ---------- */
/* lo,hi,f0,f1,h,ratio: cells of size h from f0 to f1, growing by ratio outwards to lo and hi */
static int axis(const char *s, float **c, float **d) {
  float lo, hi, a, b, h, q; if (sscanf(s, "%f,%f,%f,%f,%f,%f", &lo, &hi, &a, &b, &h, &q) != 6) { fprintf(stderr, "axis %s\n", s); exit(1); }
  static float left[2000], mid[4000], right[2000]; int nl = 0, nr = 0, nm = (int)floorf((b - a) / h + 0.5f);
  float w = h, x = a; while (x > lo + 0.3f * w) { w *= q; left[nl++] = w; x -= w; }
  float x0 = x; w = h; x = a + nm * h; while (x < hi - 0.3f * w) { w *= q; right[nr++] = w; x += w; }
  int n = nl + nm + nr; for (int i = 0; i < nm; i++) mid[i] = h;
  *c = malloc(sizeof(float) * (n + 2 * NG)); *d = malloc(sizeof(float) * (n + 2 * NG));
  for (int i = 0; i < n; i++) (*d)[i + NG] = i < nl ? left[nl - 1 - i] : i < nl + nm ? mid[i - nl] : right[i - nl - nm];
  for (int g = 0; g < NG; g++) { (*d)[g] = (*d)[NG]; (*d)[n + NG + g] = (*d)[n + NG - 1]; }
  float e = x0 - (*d)[0] * NG; for (int i = 0; i < n + 2 * NG; i++) { (*c)[i] = e + 0.5f * (*d)[i]; e += (*d)[i]; }
  return n;
}

/* ---------- immersed boundary ---------- */
typedef struct { size_t c; int n; size_t at[8]; float w[8]; float nrm[3], k; } Ghost;   /* k: share of the normal velocity */
static Ghost *gh; static size_t ngh = 0;
static int find(const float *c, int N, float v) { int a = 0, b = N - 1; while (b - a > 1) { int m = (a + b) / 2; if (c[m] > v) b = m; else a = m; } return a; }
static void ghosts(void) {
  size_t cap = 1 << 16; gh = malloc(cap * sizeof(Ghost));
  for (int k = NG; k < NZ - NG; k++) for (int j = NG; j < NY - NG; j++) for (int i = NG; i < NX - NG; i++) {
    size_t c = ID(i, j, k); if (Sdf[c] >= 0) continue;
    int near = 0;
    for (int s = 1; s <= NG; s++) if (Sdf[ID(i + s, j, k)] >= 0 || Sdf[ID(i - s, j, k)] >= 0 || Sdf[ID(i, j + s, k)] >= 0 || Sdf[ID(i, j - s, k)] >= 0 || Sdf[ID(i, j, k + s)] >= 0 || Sdf[ID(i, j, k - s)] >= 0) near = 1;
    if (i - 1 < NG && near == 0) {}
    if (!near) { Kind[c] = 2; continue; }
    Kind[c] = 1;
    float x = xc[i], y = yc[j], z = zc[k], h = fminf(dxs[i], fminf(dys[j], dzs[k])), e = 0.3f * h;
    float gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    float gl = sqrtf(gx * gx + gy * gy + gz * gz); if (gl < 1e-6f) { gx = 0; gy = 0; gz = 1; gl = 1; }
    gx /= gl; gy /= gl; gz /= gl;
    Ghost g; g.c = c; g.nrm[0] = gx; g.nrm[1] = gy; g.nrm[2] = gz;
    float phi = Sdf[c], hm = fmaxf(dxs[i], fmaxf(dys[j], dzs[k]));
    /* the image point mirrors the ghost in the wall, never closer than 0.6 of a cell: a point further out would miss a thin
       shock layer and let the gas leak into the body */
    for (float dip = fmaxf(-phi, 0.6f * hm);; dip += 0.4f * hm) {
      float px = x + gx * (dip - phi), py = y + gy * (dip - phi), pz = z + gz * (dip - phi);
      if (px < 0) px = -px;   /* symmetry */
      int a = find(xc, NX, px), b = find(yc, NY, py), d = find(zc, NZ, pz);
      float fx = (px - xc[a]) / (xc[a + 1] - xc[a]), fy = (py - yc[b]) / (yc[b + 1] - yc[b]), fz = (pz - zc[d]) / (zc[d + 1] - zc[d]);
      fx = fx < 0 ? 0 : fx > 1 ? 1 : fx; fy = fy < 0 ? 0 : fy > 1 ? 1 : fy; fz = fz < 0 ? 0 : fz > 1 ? 1 : fz;
      float sum = 0; g.n = 0;
      for (int q = 0; q < 8; q++) {
        size_t at = ID(a + (q & 1), b + (q >> 1 & 1), d + (q >> 2)); if (Sdf[at] < 0) continue;
        float w = (q & 1 ? fx : 1 - fx) * (q >> 1 & 1 ? fy : 1 - fy) * (q >> 2 ? fz : 1 - fz) + 1e-3f;
        g.at[g.n] = at; g.w[g.n++] = w; sum += w;
      }
      if (sum > 0.2f || dip > 6 * hm) { for (int q = 0; q < g.n; q++) g.w[q] /= sum; g.k = phi / dip; if (g.k < -1) g.k = -1; break; }
    }
    if (ngh == cap) gh = realloc(gh, (cap *= 2) * sizeof(Ghost));
    gh[ngh++] = g;
  }
}

/* ---------- state ---------- */
static float fs[6];   /* free stream: rho u v w p gamma */
static void prims(void) {
#pragma omp parallel for schedule(static)
  for (long long c = 0; c < (long long)NX * NY * NZ; c++) {
    float r = Q[0][c]; if (!(r > 1e-3f * fs[0])) r = 1e-3f * fs[0];
    float u = Q[1][c] / r, v = Q[2][c] / r, w = Q[3][c] / r, ei = Q[4][c] / r - 0.5f * (u * u + v * v + w * w);
    float emin = 0.2f * fs[4] / ((fs[5] - 1) * fs[0]); if (!(ei > emin)) ei = emin;
    float g = eq ? look(Gt, r, ei) : 1.4f, p = (g - 1) * r * ei;
    P[0][c] = r; P[1][c] = u; P[2][c] = v; P[3][c] = w; P[4][c] = p; P[5][c] = g;
  }
}
static void fill(void) {
#pragma omp parallel for schedule(static)
  for (long long n = 0; n < (long long)ngh; n++) {
    const Ghost *g = &gh[n]; float s[6] = {0, 0, 0, 0, 0, 0};
    for (int q = 0; q < g->n; q++) for (int v = 0; v < 6; v++) s[v] += g->w[q] * P[v][g->at[q]];
    if (!g->n) for (int v = 0; v < 6; v++) s[v] = fs[v];
    float un = s[1] * g->nrm[0] + s[2] * g->nrm[1] + s[3] * g->nrm[2], d = (g->k - 1) * un;
    s[1] += d * g->nrm[0]; s[2] += d * g->nrm[1]; s[3] += d * g->nrm[2];
    for (int v = 0; v < 6; v++) P[v][g->c] = s[v];
  }
  /* the far faces: free stream where the air comes in, copied out where it leaves; a mirror at x = 0 */
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int g = 0; g < NG; g++) {
    size_t m = ID(g, j, k), s = ID(2 * NG - 1 - g, j, k), o = ID(NX - 1 - g, j, k), i = ID(NX - NG - 1, j, k);
    for (int v = 0; v < 6; v++) { P[v][m] = P[v][s]; P[v][o] = P[v][i]; }
    P[1][m] = -P[1][m]; Sdf[m] = Sdf[s];
  }
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int i = 0; i < NX; i++) for (int g = 0; g < NG; g++) {
    size_t lo = ID(i, g, k), hi = ID(i, NY - 1 - g, k);
    for (int v = 0; v < 6; v++) { P[v][lo] = fs[2] > 1 ? fs[v] : P[v][ID(i, NG, k)]; P[v][hi] = fs[2] < -1 ? fs[v] : P[v][ID(i, NY - NG - 1, k)]; }
  }
#pragma omp parallel for schedule(static)
  for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) for (int g = 0; g < NG; g++) {
    size_t lo = ID(i, j, g), hi = ID(i, j, NZ - 1 - g);
    for (int v = 0; v < 6; v++) { P[v][lo] = fs[3] > 1 ? fs[v] : P[v][ID(i, j, NG)]; P[v][hi] = fs[3] < -1 ? fs[v] : P[v][ID(i, j, NZ - NG - 1)]; }
  }
}
static void sensor(void) {
#pragma omp parallel for schedule(static)
  for (int k = 1; k < NZ - 1; k++) for (int j = 1; j < NY - 1; j++) for (int i = 1; i < NX - 1; i++) {
    size_t c = ID(i, j, k); float p = P[4][c], mn = p, mx = p;
    const long off[6] = {1, -1, NX, -NX, (long)NX * NY, -(long)NX * NY};
    for (int q = 0; q < 6; q++) { float a = P[4][c + off[q]]; mn = fminf(mn, a); mx = fmaxf(mx, a); }
    Flag[c] = mx > 2.0f * mn;
  }
}

/* ---------- fluxes: one line at a time ---------- */
#define MAXL 1200
static inline float slope(float a, float b) { return a * b > 0 ? (a * b * b + b * a * a) / (a * a + b * b + 1e-30f) : 0; }
static void sweep(int dir, int second, int cfl_add) {
  int n = dir == 0 ? nx : dir == 1 ? ny : nz, m1 = dir == 0 ? ny : nx, m2 = dir == 2 ? ny : nz;
  long stride = dir == 0 ? 1 : dir == 1 ? NX : (long)NX * NY;
  const float *d = dir == 0 ? dxs : dir == 1 ? dys : dzs;
  const int iu = 1 + dir, iv = 1 + (dir + 1) % 3, iw = 1 + (dir + 2) % 3;
#pragma omp parallel for collapse(2) schedule(static)
  for (int b = 0; b < m2; b++) for (int a = 0; a < m1; a++) {
    size_t c0 = dir == 0 ? ID(0, a + NG, b + NG) : dir == 1 ? ID(a + NG, 0, b + NG) : ID(a + NG, b + NG, 0);
    float q[7][MAXL], L[6][MAXL], R[6][MAXL], F[5][MAXL];
    const int map[6] = {0, iu, iv, iw, 4, 5};
    int any = 0;
    for (int i = NG; i < n + NG; i++) if (Kind[c0 + i * stride] == 0) { any = 1; break; }
    if (!any) continue;
    for (int v = 0; v < 6; v++) for (int i = 0; i < n + 2 * NG; i++) q[v][i] = P[map[v]][c0 + i * stride];
    for (int i = 0; i < n + 2 * NG; i++) q[6][i] = Flag[c0 + i * stride];
    /* states at the faces f = 0..n between cells f+NG-1 and f+NG */
    for (int v = 0; v < 5; v++) {
      for (int f = 0; f <= n; f++) {
        int l = f + NG - 1, r = l + 1;
        float sl = second ? slope(q[v][l] - q[v][l - 1], q[v][r] - q[v][l]) : 0, sr = second ? slope(q[v][r] - q[v][l], q[v][r + 1] - q[v][r]) : 0;
        L[v][f] = q[v][l] + 0.5f * sl; R[v][f] = q[v][r] - 0.5f * sr;
      }
    }
    for (int f = 0; f <= n; f++) { L[5][f] = q[5][f + NG - 1]; R[5][f] = q[5][f + NG]; }
#pragma omp simd
    for (int f = 0; f <= n; f++) {
      float rl = L[0][f], ul = L[1][f], vl = L[2][f], wl = L[3][f], pl = L[4][f], gl = L[5][f];
      float rr = R[0][f], ur = R[1][f], vr = R[2][f], wr = R[3][f], pr = R[4][f], gr = R[5][f];
      float al = sqrtf(gl * pl / rl), ar = sqrtf(gr * pr / rr);
      float El = pl / (gl - 1) + 0.5f * rl * (ul * ul + vl * vl + wl * wl), Er = pr / (gr - 1) + 0.5f * rr * (ur * ur + vr * vr + wr * wr);
      float sq = sqrtf(rr / rl), ua = (ul + sq * ur) / (1 + sq), aa = (al + sq * ar) / (1 + sq);
      /* both states in the estimate: a stream meeting its own mirror image at the wall must send a wave back out */
      float SL = fminf(fminf(ul - al, ur - ar), ua - aa), SR = fmaxf(fmaxf(ur + ar, ul + al), ua + aa);
      float ml = rl * (SL - ul), mr = rr * (SR - ur);
      float SM = (pr - pl + ml * ul - mr * ur) / (ml - mr);
      float Fl0 = rl * ul, Fl1 = rl * ul * ul + pl, Fl2 = rl * ul * vl, Fl3 = rl * ul * wl, Fl4 = ul * (El + pl);
      float Fr0 = rr * ur, Fr1 = rr * ur * ur + pr, Fr2 = rr * ur * vr, Fr3 = rr * ur * wr, Fr4 = ur * (Er + pr);
      /* HLLC */
      int left = SM >= 0;
      float S = left ? SL : SR, rk = left ? rl : rr, uk = left ? ul : ur, vk = left ? vl : vr, wk = left ? wl : wr, pk = left ? pl : pr, Ek = left ? El : Er;
      float rs = rk * (S - uk) / (S - SM), Es = rs * (Ek / rk + (SM - uk) * (SM + pk / (rk * (S - uk))));
      int sup = left ? SL >= 0 : SR <= 0;
      float k = sup ? 0 : S;
      float c0f = (left ? Fl0 : Fr0) + k * (rs - rk), c1 = (left ? Fl1 : Fr1) + k * (rs * SM - rk * uk), c2 = (left ? Fl2 : Fr2) + k * (rs * vk - rk * vk),
            c3 = (left ? Fl3 : Fr3) + k * (rs * wk - rk * wk), c4 = (left ? Fl4 : Fr4) + k * (Es - Ek);
      /* HLL */
      float sl = fminf(SL, 0), sr = fmaxf(SR, 0), inv = 1 / (sr - sl), j = sl * sr;
      float h0 = (sr * Fl0 - sl * Fr0 + j * (rr - rl)) * inv, h1 = (sr * Fl1 - sl * Fr1 + j * (rr * ur - rl * ul)) * inv,
            h2 = (sr * Fl2 - sl * Fr2 + j * (rr * vr - rl * vl)) * inv, h3 = (sr * Fl3 - sl * Fr3 + j * (rr * wr - rl * wl)) * inv,
            h4 = (sr * Fl4 - sl * Fr4 + j * (Er - El)) * inv;
      int hll = q[6][f + NG - 1] + q[6][f + NG] > 0;
      F[0][f] = hll ? h0 : c0f; F[1][f] = hll ? h1 : c1; F[2][f] = hll ? h2 : c2; F[3][f] = hll ? h3 : c3; F[4][f] = hll ? h4 : c4;
    }
    const int out[5] = {0, iu, iv, iw, 4};
    for (int i = 0; i < n; i++) {
      size_t c = c0 + (i + NG) * stride; float inv = 1 / d[i + NG];
      for (int v = 0; v < 5; v++) Res[out[v]][c] += (F[v][i] - F[v][i + 1]) * inv;
      if (cfl_add) Dt[c] += (fabsf(q[1][i + NG]) + sqrtf(q[5][i + NG] * q[4][i + NG] / q[0][i + NG])) * inv;
    }
  }
}

static void save(const char *f) {
  FILE *h = fopen(f, "wb"); int n[3] = {nx, ny, nz}; fwrite(n, 4, 3, h);
  fwrite(xc + NG, 4, nx, h); fwrite(yc + NG, 4, ny, h); fwrite(zc + NG, 4, nz, h);
  float *row = malloc(sizeof(float) * nx);
  for (int v = 0; v < 7; v++) for (int k = NG; k < nz + NG; k++) for (int j = NG; j < ny + NG; j++) {
    for (int i = 0; i < nx; i++) {
      size_t c = ID(i + NG, j, k);
      if (v < 5) row[i] = P[v][c];
      else if (v == 5) row[i] = eq ? look(Tt, P[0][c], P[4][c] / ((P[5][c] - 1) * P[0][c])) : P[4][c] / (P[0][c] * 287.05f);
      else row[i] = Sdf[c];
    }
    fwrite(row, 4, nx, h);
  }
  fclose(h); free(row);
}
/* start from a coarser solution */
static void warm(const char *f) {
  FILE *h = fopen(f, "rb"); int n[3]; if (!h || fread(n, 4, 3, h) != 3) { fprintf(stderr, "no init\n"); exit(1); }
  float *ax = malloc(4 * n[0]), *ay = malloc(4 * n[1]), *az = malloc(4 * n[2]); size_t N = (size_t)n[0] * n[1] * n[2];
  float *F = malloc(4 * N * 7);
  if (fread(ax, 4, n[0], h) != (size_t)n[0] || fread(ay, 4, n[1], h) != (size_t)n[1] || fread(az, 4, n[2], h) != (size_t)n[2] || fread(F, 4, N * 7, h) != N * 7) exit(1);
  fclose(h);
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
    size_t c = ID(i, j, k); if (Sdf[c] < 0) continue;
    float px = fabsf(xc[i]), py = yc[j], pz = zc[k];
    int a = find(ax, n[0], px), b = find(ay, n[1], py), d = find(az, n[2], pz);
    float fx = (px - ax[a]) / (ax[a + 1] - ax[a]), fy = (py - ay[b]) / (ay[b + 1] - ay[b]), fz = (pz - az[d]) / (az[d + 1] - az[d]);
    fx = fx < 0 ? 0 : fx > 1 ? 1 : fx; fy = fy < 0 ? 0 : fy > 1 ? 1 : fy; fz = fz < 0 ? 0 : fz > 1 ? 1 : fz;
    float s[5] = {0}, sum = 0;
    for (int q = 0; q < 8; q++) {
      size_t at = (((size_t)(d + (q >> 2)) * n[1]) + b + (q >> 1 & 1)) * n[0] + a + (q & 1);
      float w = (q & 1 ? fx : 1 - fx) * (q >> 1 & 1 ? fy : 1 - fy) * (q >> 2 ? fz : 1 - fz);
      if (F[6 * N + at] < 0) continue;
      for (int v = 0; v < 5; v++) s[v] += w * F[v * N + at]; sum += w;
    }
    if (sum < 1e-3f) continue;
    float r = s[0] / sum, u = s[1] / sum, v = s[2] / sum, w = s[3] / sum, p = s[4] / sum, g = 1.4f;
    if (eq) for (int it = 0; it < 4; it++) g = look(Gt, r, p / ((g - 1) * r));
    Q[0][c] = r; Q[1][c] = r * u; Q[2][c] = r * v; Q[3][c] = r * w; Q[4][c] = p / (g - 1) + 0.5f * r * (u * u + v * v + w * w);
  }
}

static const char *arg(int argc, char **argv, const char *key, const char *def) {
  size_t n = strlen(key);
  for (int i = 1; i < argc; i++) if (!strncmp(argv[i], key, n) && argv[i][n] == '=') return argv[i] + n + 1;
  return def;
}
#define A(k, d) arg(argc, argv, k, d)

int main(int argc, char **argv) {
  const char *sh = A("shape", "ship");
  shape = !strcmp(sh, "sphere") ? 1 : !strcmp(sh, "cylinder") ? 2 : !strcmp(sh, "cone") ? 3 : 0;
  CONE = atof(A("cone", "20"));
  float M = atof(A("mach", "6")), alpha = atof(A("alpha", "65")) * 0.01745329f, rho = atof(A("rho", "1.225")), p = atof(A("p", "101325"));
  int iters = atoi(A("n", "1000"));
  const char *air = A("air", "");
  if (*air) load_air(air);
  nx = axis(A("x", "0,4,0,4,0.1,1"), &xc, &dxs); ny = axis(A("y", "-4,4,-4,4,0.1,1"), &yc, &dys); nz = axis(A("z", "-4,4,-4,4,0.1,1"), &zc, &dzs);
  NX = nx + 2 * NG; NY = ny + 2 * NG; NZ = nz + 2 * NG;
  /* x starts on the symmetry plane: shift so that the first face is 0 */
  { float e = xc[NG] - 0.5f * dxs[NG]; for (int i = 0; i < NX; i++) xc[i] -= e; for (int g = 0; g < NG; g++) dxs[g] = dxs[2 * NG - 1 - g]; }
  if (NX > MAXL || NY > MAXL || NZ > MAXL) { fprintf(stderr, "grid too long\n"); return 1; }
  size_t N = (size_t)NX * NY * NZ;
  for (int v = 0; v < 5; v++) { Q[v] = calloc(N, 4); Q0[v] = calloc(N, 4); Res[v] = calloc(N, 4); }
  for (int v = 0; v < 6; v++) P[v] = calloc(N, 4);
  Sdf = calloc(N, 4); Dt = calloc(N, 4); Flag = calloc(N, 4); Kind = calloc(N, 1);
  for (int i = 0; i <= 160; i++) { float y = i < 100 ? i * NOSEY / 100 : NOSEY + (LEN - NOSEY) * sinf((i - 100) / 60.f * 1.5707963f); prof[npf][0] = hull_r(y); prof[npf++][1] = y; }
  /* close the base */
  memmove(prof + 1, prof, sizeof(float) * 2 * npf); prof[0][0] = 0; prof[0][1] = 0; npf++;
#pragma omp parallel for schedule(dynamic)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) Sdf[ID(i, j, k)] = sdf(xc[i], yc[j], zc[k]);
  ghosts();
  float g0 = 1.4f; if (eq) { for (int it = 0; it < 4; it++) g0 = look(Gt, rho, p / ((g0 - 1) * rho)); }
  float a0 = sqrtf(g0 * p / rho), V = M * a0;
  fs[0] = rho; fs[1] = 0; fs[2] = -V * cosf(alpha); fs[3] = -V * sinf(alpha); fs[4] = p; fs[5] = g0;
  if (shape) { fs[2] = 0; fs[3] = -V; }
  for (size_t c = 0; c < N; c++) {
    Q[0][c] = rho; Q[1][c] = 0; Q[2][c] = rho * fs[2]; Q[3][c] = rho * fs[3];
    Q[4][c] = p / (g0 - 1) + 0.5f * rho * V * V;
  }
  if (*A("init", "")) warm(A("init", ""));
  fprintf(stderr, "grid %d x %d x %d = %.2f M, ghosts %zu, V %.0f m/s, gamma %.3f\n", nx, ny, nz, (double)nx * ny * nz / 1e6, ngh, V, g0);
  double t0 = omp_get_wtime(); float last = 0;
  int first = *A("init", "") ? 60 : 200;
  for (int it = 0; it < iters; it++) {
    int second = it >= first;
    float cfl = (M > 3 ? 0.55f : 0.7f) * (it < 100 ? 0.4f : 1);
    double change = 0;
    for (int v = 0; v < 5; v++) memcpy(Q0[v], Q[v], N * 4);
    for (int st = 0; st < 2; st++) {
      prims(); fill(); sensor();
      for (int v = 0; v < 5; v++) memset(Res[v], 0, N * 4);
      if (st == 0) memset(Dt, 0, N * 4);
      for (int d = 0; d < 3; d++) sweep(d, second, st == 0);
#pragma omp parallel for schedule(static)
      for (long long c = 0; c < (long long)N; c++) {
        if (Kind[c] || !(Dt[c] > 0)) continue;
        float dt = cfl / Dt[c];
        if (st == 0) for (int v = 0; v < 5; v++) Q[v][c] = Q0[v][c] + dt * Res[v][c];
        else for (int v = 0; v < 5; v++) Q[v][c] = 0.5f * (Q0[v][c] + Q[v][c] + dt * Res[v][c]);
      }
    }
    if (it % 100 == 99 || it == iters - 1) {
      prims(); fill();
      /* force of the pressure on the staircase surface, per half body, to watch it settle */
      double fy = 0, fz = 0; size_t cnt = 0;
#pragma omp parallel for reduction(+ : fy, fz, change, cnt)
      for (int k = NG; k < NZ - NG; k++) for (int j = NG; j < NY - NG; j++) for (int i = NG; i < NX - NG; i++) {
        size_t c = ID(i, j, k); if (Kind[c]) continue;
        float pr = P[4][c] - fs[4];
        if (Kind[ID(i, j - 1, k)]) fy -= pr * dxs[i] * dzs[k];
        if (Kind[ID(i, j + 1, k)]) fy += pr * dxs[i] * dzs[k];
        if (Kind[ID(i, j, k - 1)]) fz -= pr * dxs[i] * dys[j];
        if (Kind[ID(i, j, k + 1)]) fz += pr * dxs[i] * dys[j];
        change += fabs(Q[0][c] - Q0[0][c]) / fs[0]; cnt++;
      }
      float f = hypot(fy, fz);
      fprintf(stderr, "it %d  change %.2e  force %.4g %.4g (%+.2f%%)  %.0f s\n", it + 1, change / cnt, fy, fz, 100 * (f - last) / (f + 1e-9), omp_get_wtime() - t0);
      last = f;
    }
  }
  prims(); fill();
  save(A("out", "out.bin"));
  return 0;
}
