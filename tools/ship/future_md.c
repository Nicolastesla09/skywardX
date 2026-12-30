/* SKY-229 package F: two small molecular dynamics runs for the station "Future".
     future_md graphene <halfcrack_nm> <out>   a flat graphene sheet with a centre crack, pulled across the crack.
         Modified Morse bonds and angle term of Belytschko, Xiao, Schatz and Ruoff, Phys. Rev. B 65, 235430 (2002),
         bonds break at 30 % stretch (past the inflection of the curve), no new bonds, no forces between broken edges.
     future_md metal <out>                     a 2D close-packed model crystal (Morse, long range, not any real metal)
         with an edge notch, pulled: dislocations leave the tip and blunt it.
   Units graphene: nm, ps, amu. Units metal: reduced (spacing 1, depth 1, mass 1).
   Output: int32 natoms, nframes; float32 W, H; then per frame float32 strain, stress, and per atom float32 x, y, flag.
   Build: cc -O2 -ffast-math -o future_md future_md.c -lm */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXN 40000
static int N, nb[MAXN][3], nnb[MAXN];
static double X[MAXN], Y[MAXN], vx[MAXN], vy[MAXN], fx[MAXN], fy[MAXN], x0[MAXN], y0_[MAXN];
static int held[MAXN];

static void write_head(FILE *f, int nf, float W, float H) { int n = N; fwrite(&n, 4, 1, f); fwrite(&nf, 4, 1, f); fwrite(&W, 4, 1, f); fwrite(&H, 4, 1, f); }

/* ---------------------------------------------------------------- graphene */
static const double DE = 363.21, BETA = 26.25, R0 = 0.139, KT = 541.99, KS = 0.754, TH0 = 2.0943951, BREAK = 1.30;

static void forces_g(void) {
  memset(fx, 0, sizeof(double) * N); memset(fy, 0, sizeof(double) * N);
  for (int i = 0; i < N; i++) {
    for (int a = 0; a < nnb[i]; a++) {
      int j = nb[i][a]; if (j < 0) continue;
      double dx = X[j] - X[i], dy = Y[j] - Y[i], r = sqrt(dx * dx + dy * dy);
      if (r > BREAK * R0) { nb[i][a] = -1; for (int b = 0; b < nnb[j]; b++) if (nb[j][b] == i) nb[j][b] = -1; continue; }
      if (j > i) {
        double e = exp(-BETA * (r - R0)), dU = 2 * DE * BETA * e * (1 - e);   /* U = D((1-e)^2 - 1) */
        double gx = dU * dx / r, gy = dU * dy / r; fx[i] += gx; fy[i] += gy; fx[j] -= gx; fy[j] -= gy;
      }
    }
    for (int a = 0; a < nnb[i]; a++) for (int b = a + 1; b < nnb[i]; b++) {
      int j = nb[i][a], k = nb[i][b]; if (j < 0 || k < 0) continue;
      double ax = X[j] - X[i], ay = Y[j] - Y[i], bx = X[k] - X[i], by = Y[k] - Y[i], ra = sqrt(ax * ax + ay * ay), rb = sqrt(bx * bx + by * by);
      double c = (ax * bx + ay * by) / (ra * rb); if (c > 0.999999) c = 0.999999; if (c < -0.999999) c = -0.999999;
      double th = acos(c), d = th - TH0, d4 = d * d * d * d, dU = KT * d * (1 + 3 * KS * d4);   /* d/dth of 1/2 k d^2 (1 + ks d^4) */
      double s = sqrt(1 - c * c);
      /* dth/dr_j = -(b/rb - c a/ra) / (ra s) */
      double jx = -(bx / rb - c * ax / ra) / (ra * s), jy = -(by / rb - c * ay / ra) / (ra * s);
      double kx = -(ax / ra - c * bx / rb) / (rb * s), ky = -(ay / ra - c * by / rb) / (rb * s);
      fx[j] -= dU * jx; fy[j] -= dU * jy; fx[k] -= dU * kx; fy[k] -= dU * ky; fx[i] += dU * (jx + kx); fy[i] += dU * (jy + ky);
    }
  }
}

static int build_g(double W, double H, double half) {
  /* zigzag along x: the crack runs across the pull */
  double a = R0 * sqrt(3.0); int nx = (int)(W / a), ny = (int)(H / (3 * R0));
  N = 0;
  for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
    double ox = i * a, oy = j * 3 * R0;
    double px[4] = {0, 0.5 * a, 0.5 * a, 0}, py[4] = {0, 0.5 * R0, 1.5 * R0, 2 * R0};
    for (int k = 0; k < 4; k++) { X[N] = ox + px[k]; Y[N] = oy + py[k]; N++; }
  }
  double xm = 0, ym = 0; for (int i = 0; i < N; i++) { if (X[i] > xm) xm = X[i]; if (Y[i] > ym) ym = Y[i]; }
  for (int i = 0; i < N; i++) { X[i] -= xm / 2; Y[i] -= ym / 2; }
  for (int i = 0; i < N; i++) {
    nnb[i] = 0;
    for (int j = 0; j < N; j++) {
      double dx = X[j] - X[i], dy = Y[j] - Y[i];
      if (i != j && fabs(dx) < 1.2 * R0 && fabs(dy) < 1.2 * R0 && dx * dx + dy * dy < 1.44 * R0 * R0 && nnb[i] < 3) nb[i][nnb[i]++] = j;
    }
  }
  /* the crack: cut every bond that crosses the segment |x| < half on the line between two rows */
  double yc = 0.0, best = 1e9;
  for (int i = 0; i < N; i++) for (int a2 = 0; a2 < nnb[i]; a2++) { int j = nb[i][a2]; double m = 0.5 * (Y[i] + Y[j]); if (fabs(Y[i] - Y[j]) > 0.9 * R0 && fabs(m) < best) { best = fabs(m); yc = m; } }
  for (int i = 0; i < N; i++) for (int a2 = 0; a2 < nnb[i]; a2++) {
    int j = nb[i][a2]; if (j < 0) continue;
    if ((Y[i] - yc) * (Y[j] - yc) < 0 && fabs(0.5 * (X[i] + X[j])) < half) { nb[i][a2] = -1; for (int b = 0; b < nnb[j]; b++) if (nb[j][b] == i) nb[j][b] = -1; }
  }
  return ny;
}

#define MAXS 1400
static float *snap[MAXS]; static float sstr[MAXS], ssig[MAXS]; static int sbrk[MAXS];

static int run_graphene(double half, const char *out) {
  double W = 16.0, H = 13.0; build_g(W, H, half);
  double lo = 1e9, hi = -1e9, xl = 1e9, xr = -1e9;
  for (int i = 0; i < N; i++) { if (Y[i] < lo) lo = Y[i]; if (Y[i] > hi) hi = Y[i]; if (X[i] < xl) xl = X[i]; if (X[i] > xr) xr = X[i]; }
  W = xr - xl + R0 * sqrt(3.0) / 2; H = hi - lo;
  const double dt = 0.0008, rate = 0.0022, m = 12.011;   /* rate: engineering strain per ps */
  srand(11);
  for (int i = 0; i < N; i++) { x0[i] = X[i]; y0_[i] = Y[i]; held[i] = Y[i] < lo + 0.3 ? -1 : Y[i] > hi - 0.3 ? 1 : 0; vx[i] = 0.02 * (rand() / (double)RAND_MAX - 0.5); vy[i] = rate * Y[i] + 0.02 * (rand() / (double)RAND_MAX - 0.5); }
  forces_g();
  int ns = 0, first = -1, broken0 = 0; double peak = 0, t = 0; int every = 80;
  for (int i = 0; i < N; i++) for (int a = 0; a < nnb[i]; a++) if (nb[i][a] < 0) broken0++;
  for (int step = 0; step < 90000 && ns < MAXS; step++) {
    for (int i = 0; i < N; i++) { if (!held[i]) { vx[i] += 0.5 * dt * fx[i] / m; vy[i] += 0.5 * dt * fy[i] / m; X[i] += dt * vx[i]; Y[i] += dt * vy[i]; } else { Y[i] += dt * rate * H / 2 * held[i]; } }
    forces_g(); t += dt;
    for (int i = 0; i < N; i++) if (!held[i]) {
      /* light friction on the part of the motion that is not the steady stretching */
      double ux = vx[i] + 0.5 * dt * fx[i] / m, uy = vy[i] + 0.5 * dt * fy[i] / m, k = 1 - 0.8 * dt;
      vx[i] = ux * k; vy[i] = rate * y0_[i] + (uy - rate * y0_[i]) * k;
    }
    if (step % every == 0) {
      double F = 0; for (int i = 0; i < N; i++) if (held[i] == 1) F += -fy[i];
      /* amu nm/ps^2 -> N : 1.6605e-12; sheet thickness 0.34 nm */
      double sig = F * 1.66054e-12 / (W * 1e-9 * 0.34e-9) / 1e9;
      int br = -broken0; for (int i = 0; i < N; i++) for (int a = 0; a < nnb[i]; a++) if (nb[i][a] < 0) br++;
      br /= 2;
      snap[ns] = malloc(sizeof(float) * N * 3);
      for (int i = 0; i < N; i++) { int c = 0; for (int a = 0; a < nnb[i]; a++) if (nb[i][a] >= 0) c++; snap[ns][3 * i] = X[i]; snap[ns][3 * i + 1] = Y[i]; snap[ns][3 * i + 2] = c; }
      sstr[ns] = rate * t; ssig[ns] = sig; sbrk[ns] = br; if (sig > peak) peak = sig;
      if (br > 2 && first < 0) first = ns;
      ns++;
      if (first >= 0 && sig < 0.15 * peak) break;
    }
  }
  fprintf(stderr, "atoms %d  W %.2f H %.2f  half %.2f  peak %.1f GPa at frames %d (first break %d, strain %.4f)\n", N, W, H, half, peak, ns, first, first >= 0 ? sstr[first] : -1);
  /* keep 14 frames of loading, then the running crack */
  int keep[80], nk = 0; if (first < 0) first = ns - 1;
  for (int i = 0; i < 14; i++) keep[nk++] = first * i / 14;
  int rest = ns - first, take = rest < 34 ? rest : 34;
  for (int i = 0; i < take; i++) keep[nk++] = first + (int)((rest - 1) * (double)i / (take - 1));
  FILE *f = fopen(out, "wb"); write_head(f, nk, W, H);
  for (int k = 0; k < nk; k++) { int s = keep[k]; fwrite(&sstr[s], 4, 1, f); fwrite(&ssig[s], 4, 1, f); fwrite(snap[s], 4, N * 3, f); }
  fclose(f);
  printf("%.4f %.4f %.4f %.4f %d\n", half, peak, W, H, N);
  return 0;
}

/* ---------------------------------------------------------------- the model metal */
#define MNB 44
static int ml[MAXN][MNB], mn[MAXN];
static const double AL = 3.6, RC = 2.4;
static void neigh_m(void) {
  static int head[40000], next[MAXN]; double cell = RC + 0.3;
  double xl = 1e9, yl = 1e9, xr = -1e9, yr = -1e9; for (int i = 0; i < N; i++) { if (X[i] < xl) xl = X[i]; if (X[i] > xr) xr = X[i]; if (Y[i] < yl) yl = Y[i]; if (Y[i] > yr) yr = Y[i]; }
  int cx = (int)((xr - xl) / cell) + 1, cy = (int)((yr - yl) / cell) + 1; for (int i = 0; i < cx * cy; i++) head[i] = -1;
  for (int i = 0; i < N; i++) { int c = (int)((X[i] - xl) / cell) + cx * (int)((Y[i] - yl) / cell); next[i] = head[c]; head[c] = i; }
  for (int i = 0; i < N; i++) {
    int ix = (int)((X[i] - xl) / cell), iy = (int)((Y[i] - yl) / cell); mn[i] = 0;
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
      int u = ix + a, v = iy + b; if (u < 0 || v < 0 || u >= cx || v >= cy) continue;
      for (int j = head[u + cx * v]; j >= 0; j = next[j]) { if (j == i) continue; double dx = X[j] - X[i], dy = Y[j] - Y[i]; if (dx * dx + dy * dy < cell * cell && mn[i] < MNB) ml[i][mn[i]++] = j; }
    }
  }
}
static double morse_shift;
static void forces_m(void) {
  memset(fx, 0, sizeof(double) * N); memset(fy, 0, sizeof(double) * N);
  for (int i = 0; i < N; i++) for (int a = 0; a < mn[i]; a++) {
    int j = ml[i][a]; if (j < i) continue;
    double dx = X[j] - X[i], dy = Y[j] - Y[i], r2 = dx * dx + dy * dy; if (r2 > RC * RC) continue;
    double r = sqrt(r2), e = exp(-AL * (r - 1)), dU = 2 * AL * e * (1 - e) - morse_shift;   /* shifted force: smooth at the cut */
    double gx = dU * dx / r, gy = dU * dy / r; fx[i] += gx; fy[i] += gy; fx[j] -= gx; fy[j] -= gy;
  }
}
static int run_metal(const char *out) {
  double e = exp(-AL * (RC - 1)); morse_shift = 2 * AL * e * (1 - e);
  int nx = 104, ny = 84; double a1 = 0.992; /* a little under 1: the neighbours beyond the first pull in */
  N = 0; double h = a1 * sqrt(3.0) / 2;
  for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
    double x = (i + 0.5 * (j & 1)) * a1 - nx * a1 / 2, y = j * h - (ny - 1) * h / 2;
    if (x < -nx * a1 / 2 + 24 && fabs(y) < 2.2 * (1 - (x + nx * a1 / 2) / 26)) continue;   /* the notch */
    X[N] = x; Y[N] = y; N++;
  }
  double H = (ny - 1) * h, W = nx * a1;
  const double dt = 0.008, rate = 1.6e-4;
  srand(5);
  static int org[MAXN][6], norg[MAXN];
  for (int i = 0; i < N; i++) { held[i] = Y[i] < -H / 2 + 2 ? -1 : Y[i] > H / 2 - 2 ? 1 : 0; y0_[i] = Y[i]; vx[i] = 0.05 * (rand() / (double)RAND_MAX - 0.5); vy[i] = 0.05 * (rand() / (double)RAND_MAX - 0.5) + rate * Y[i]; }
  neigh_m(); forces_m();
  for (int i = 0; i < N; i++) { norg[i] = 0; for (int a = 0; a < mn[i]; a++) { int j = ml[i][a]; if (hypot(X[j] - X[i], Y[j] - Y[i]) < 1.25 && norg[i] < 6) org[i][norg[i]++] = j; } }
  FILE *f = fopen(out, "wb"); int nk = 48; write_head(f, nk, W, H);
  int steps = 110000, done = 0; double t = 0;
  for (int step = 0; done < nk; step++) {
    for (int i = 0; i < N; i++) { if (!held[i]) { vx[i] += 0.5 * dt * fx[i]; vy[i] += 0.5 * dt * fy[i]; X[i] += dt * vx[i]; Y[i] += dt * vy[i]; } else Y[i] += dt * rate * H / 2 * held[i]; }
    if (step % 10 == 0) neigh_m();
    forces_m(); t += dt;
    for (int i = 0; i < N; i++) if (!held[i]) { double ux = vx[i] + 0.5 * dt * fx[i], uy = vy[i] + 0.5 * dt * fy[i], k = 1 - 0.12 * dt; vx[i] = ux * k; vy[i] = rate * y0_[i] + (uy - rate * y0_[i]) * k; }
    if (step >= (long)steps * done / (nk - 1)) {
      double F = 0; for (int i = 0; i < N; i++) if (held[i] == 1) F += -fy[i];
      float s = rate * t, sig = F / W;
      fwrite(&s, 4, 1, f); fwrite(&sig, 4, 1, f);
      for (int i = 0; i < N; i++) {
        /* share of the first neighbours that are gone: slip and new surface */
        int lost = 0; for (int a = 0; a < norg[i]; a++) { int j = org[i][a]; if (hypot(X[j] - X[i], Y[j] - Y[i]) > 1.4) lost++; }
        float v[3] = {X[i], Y[i], lost}; fwrite(v, 4, 3, f);
      }
      fprintf(stderr, "metal frame %d strain %.4f stress %.4f\n", done, s, sig);
      done++;
    }
  }
  fclose(f);
  return 0;
}

int main(int argc, char **argv) {
  if (argc >= 4 && !strcmp(argv[1], "graphene")) return run_graphene(atof(argv[2]), argv[3]);
  if (argc >= 3 && !strcmp(argv[1], "metal")) return run_metal(argv[2]);
  fprintf(stderr, "usage: future_md graphene <half_nm> <out> | metal <out>\n");
  return 1;
}
