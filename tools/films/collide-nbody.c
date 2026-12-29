/* SKY-227: N-body run of the Milky Way and Andromeda encounter (used by bake-collide.py).
   Barnes-Hut tree (monopole, group walks, single precision), leapfrog, live halos so that dynamical friction is not
   put in by hand. Gas particles also lose the closing part of their motion relative to their neighbours ("sticky
   particles"), which makes shocks and lets gas sink in the merger; where gas is dense new stars are marked.
   Units: kpc, km/s, solar masses; time unit kpc/(km/s) = 0.97779 billion years.
   Build: gcc -O3 -march=native -ffast-math -fopenmp collide-nbody.c -o collide-nbody -lm
   Run:   collide-nbody <ic.bin> <outdir>                                                                          */
#include <math.h>
#include <omp.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define G 4.30091e-6f
#define GYR 0.977792f          /* one time unit in billion years */
#define LEAF 24
#define GROUP 96

enum { HALO = 0, DISC = 1, BULGE = 2, GAS = 3 };
typedef struct { int n, nframes; double dt, t0, theta, cell; } Head;

static int N;
static float *X, *Y, *Z, *VX, *VY, *VZ, *M, *E2, *AX, *AY, *AZ;
static uint8_t *TYP, *GAL;
static int *ID;                 /* id[slot] = original index */
static float *BORN, *RHO;

typedef struct { float cx, cy, cz, m, size, e2; int first, count, child[8], nchild; } Node;
static Node *nodes; static int nnodes, maxnodes;
static uint64_t *key, *key2; static int *perm, *perm2;
static float *tmpf; static int *tmpi; static uint8_t *tmpb;

static uint64_t spread(uint64_t v) {
  v &= 0x1fffff; v = (v | v << 32) & 0x1f00000000ffffULL; v = (v | v << 16) & 0x1f0000ff0000ffULL;
  v = (v | v << 8) & 0x100f00f00f00f00fULL; v = (v | v << 4) & 0x10c30c30c30c30c3ULL; v = (v | v << 2) & 0x1249249249249249ULL; return v;
}
#define BOX 1600.0f
static void radix(void) {
  static int cnt[65536];
  for (int pass = 0; pass < 4; pass++) {
    int sh = pass * 16; memset(cnt, 0, sizeof cnt);
    for (int i = 0; i < N; i++) cnt[(key[i] >> sh) & 65535]++;
    int s = 0; for (int i = 0; i < 65536; i++) { int c = cnt[i]; cnt[i] = s; s += c; }
    for (int i = 0; i < N; i++) { int at = cnt[(key[i] >> sh) & 65535]++; key2[at] = key[i]; perm2[at] = perm[i]; }
    uint64_t *k = key; key = key2; key2 = k; int *p = perm; perm = perm2; perm2 = p;
  }
}
#define REORDER_F(a) { for (int i = 0; i < N; i++) tmpf[i] = a[perm[i]]; memcpy(a, tmpf, N * sizeof(float)); }
#define REORDER_B(a) { for (int i = 0; i < N; i++) tmpb[i] = a[perm[i]]; memcpy(a, tmpb, N); }
static void sort_particles(void) {
  const float s = (float)(1 << 21) / (2 * BOX);
#pragma omp parallel for
  for (int i = 0; i < N; i++) {
    float x = fminf(fmaxf(X[i], -BOX + 1), BOX - 1), y = fminf(fmaxf(Y[i], -BOX + 1), BOX - 1), z = fminf(fmaxf(Z[i], -BOX + 1), BOX - 1);
    key[i] = spread((uint64_t)((x + BOX) * s)) << 2 | spread((uint64_t)((y + BOX) * s)) << 1 | spread((uint64_t)((z + BOX) * s)); perm[i] = i;
  }
  radix();
  REORDER_F(X) REORDER_F(Y) REORDER_F(Z) REORDER_F(VX) REORDER_F(VY) REORDER_F(VZ) REORDER_F(M) REORDER_F(E2) REORDER_F(BORN) REORDER_F(RHO)
  REORDER_F(AX) REORDER_F(AY) REORDER_F(AZ)
  REORDER_B(TYP) REORDER_B(GAL)
  for (int i = 0; i < N; i++) tmpi[i] = ID[perm[i]]; memcpy(ID, tmpi, N * sizeof(int));
}

static int build(int first, int count, int level) {
  int me = nnodes++; if (nnodes >= maxnodes) { fprintf(stderr, "out of nodes\n"); exit(1); }
  Node *nd = &nodes[me]; nd->first = first; nd->count = count; nd->nchild = 0;
  if (count > LEAF && level < 21) {
    int sh = 3 * (20 - level), i = first, end = first + count;
    while (i < end) {
      int oct = (key[i] >> sh) & 7, lo = i, hi = end;
      while (lo < hi) { int mid = (lo + hi) / 2; if ((int)((key[mid] >> sh) & 7) <= oct) lo = mid + 1; else hi = mid; }
      int c = build(i, lo - i, level + 1); nodes[me].child[nodes[me].nchild++] = c; i = lo;
    }
  }
  nd = &nodes[me];
  double m = 0, cx = 0, cy = 0, cz = 0, e = 0; float lo[3] = { 1e9f, 1e9f, 1e9f }, hi[3] = { -1e9f, -1e9f, -1e9f };
  for (int i = first; i < first + count; i++) {
    m += M[i]; cx += (double)M[i] * X[i]; cy += (double)M[i] * Y[i]; cz += (double)M[i] * Z[i]; e += (double)M[i] * E2[i];
    if (X[i] < lo[0]) lo[0] = X[i]; if (X[i] > hi[0]) hi[0] = X[i]; if (Y[i] < lo[1]) lo[1] = Y[i]; if (Y[i] > hi[1]) hi[1] = Y[i]; if (Z[i] < lo[2]) lo[2] = Z[i]; if (Z[i] > hi[2]) hi[2] = Z[i];
  }
  nd->m = m; nd->cx = cx / m; nd->cy = cy / m; nd->cz = cz / m; nd->e2 = e / m;
  float ext = fmaxf(hi[0] - lo[0], fmaxf(hi[1] - lo[1], hi[2] - lo[2]));
  float dx = nd->cx - 0.5f * (lo[0] + hi[0]), dy = nd->cy - 0.5f * (lo[1] + hi[1]), dz = nd->cz - 0.5f * (lo[2] + hi[2]);
  nd->size = ext + sqrtf(dx * dx + dy * dy + dz * dz);
  return me;
}

#define CAP 65536
typedef struct { float x[CAP], y[CAP], z[CAP], m[CAP], e[CAP]; } List;

static int *groups; static int ngroups;
static void find_groups(int n) { if (nodes[n].count <= GROUP || !nodes[n].nchild) { groups[ngroups++] = n; return; } for (int c = 0; c < nodes[n].nchild; c++) find_groups(nodes[n].child[c]); }

static void forces(float theta) {
  sort_particles();
  nnodes = 0; build(0, N, 0); ngroups = 0; find_groups(0);
#pragma omp parallel
  {
    List *L = aligned_alloc(64, sizeof(List)); int stack[2048];
#pragma omp for schedule(dynamic, 8)
    for (int gi = 0; gi < ngroups; gi++) {
      Node *g = &nodes[groups[gi]]; int a = g->first, b = a + g->count, n = 0;
      float lo[3] = { 1e9f, 1e9f, 1e9f }, hi[3] = { -1e9f, -1e9f, -1e9f };
      for (int i = a; i < b; i++) { if (X[i] < lo[0]) lo[0] = X[i]; if (X[i] > hi[0]) hi[0] = X[i]; if (Y[i] < lo[1]) lo[1] = Y[i]; if (Y[i] > hi[1]) hi[1] = Y[i]; if (Z[i] < lo[2]) lo[2] = Z[i]; if (Z[i] > hi[2]) hi[2] = Z[i]; }
      int sp = 0; stack[sp++] = 0;
      while (sp) {
        Node *nd = &nodes[stack[--sp]];
        float dx = fmaxf(0, fmaxf(lo[0] - nd->cx, nd->cx - hi[0])), dy = fmaxf(0, fmaxf(lo[1] - nd->cy, nd->cy - hi[1])), dz = fmaxf(0, fmaxf(lo[2] - nd->cz, nd->cz - hi[2]));
        float d2 = dx * dx + dy * dy + dz * dz;
        if (nd->size * nd->size < theta * theta * d2 && n < CAP - 1) { L->x[n] = nd->cx; L->y[n] = nd->cy; L->z[n] = nd->cz; L->m[n] = G * nd->m; L->e[n] = nd->e2; n++; }
        else if (nd->nchild) for (int c = 0; c < nd->nchild; c++) stack[sp++] = nd->child[c];
        else for (int j = nd->first; j < nd->first + nd->count && n < CAP; j++) { L->x[n] = X[j]; L->y[n] = Y[j]; L->z[n] = Z[j]; L->m[n] = G * M[j]; L->e[n] = E2[j]; n++; }
      }
      for (int i = a; i < b; i++) {
        float x = X[i], y = Y[i], z = Z[i], ei = E2[i], ax = 0, ay = 0, az = 0;
#pragma omp simd reduction(+ : ax, ay, az) aligned(L : 64)
        for (int j = 0; j < n; j++) {
          float dx = L->x[j] - x, dy = L->y[j] - y, dz = L->z[j] - z, e = L->e[j] > ei ? L->e[j] : ei;
          float r2 = dx * dx + dy * dy + dz * dz + e, inv = 1.0f / sqrtf(r2), f = L->m[j] * inv * inv * inv;
          ax += dx * f; ay += dy * f; az += dz * f;
        }
        AX[i] = ax; AY[i] = ay; AZ[i] = az;
      }
    }
    free(L);
  }
}

/* ---- gas: a grid of cells found by hashing, shifted at random each time so the cells leave no pattern ---- */
#define HBITS 20
#define HSIZE (1 << HBITS)
typedef struct { int ix, iy, iz; float n, x, y, z, vx, vy, vz, dx, dy, dz; } Cell;
static Cell *cells; static int *used; static int nused;
static int cell_of(int ix, int iy, int iz) {
  uint32_t h = ((uint32_t)ix * 73856093u ^ (uint32_t)iy * 19349663u ^ (uint32_t)iz * 83492791u) & (HSIZE - 1);
  for (;;) { Cell *c = &cells[h]; if (c->n == 0) { c->ix = ix; c->iy = iy; c->iz = iz; used[nused++] = h; return h; } if (c->ix == ix && c->iy == iy && c->iz == iz) return h; h = (h + 1) & (HSIZE - 1); }
}
static uint64_t rs = 0x9E3779B97F4A7C15ULL;
static float frand(void) { rs ^= rs << 13; rs ^= rs >> 7; rs ^= rs << 17; return (rs >> 40) / 16777216.0f; }

static void gas_step(float cell, float dt, float now) {
  static int *gi, *ci; static int cap = 0; int ng = 0;
  if (!cap) { cap = N; gi = malloc(N * sizeof(int)); ci = malloc(N * sizeof(int)); }
  for (int i = 0; i < N; i++) if (TYP[i] == GAS) gi[ng++] = i;
  float sx = frand() * cell, sy = frand() * cell, sz = frand() * cell; nused = 0;
  for (int k = 0; k < ng; k++) {
    int i = gi[k], h = cell_of((int)floorf((X[i] + sx) / cell), (int)floorf((Y[i] + sy) / cell), (int)floorf((Z[i] + sz) / cell)); ci[k] = h;
    Cell *c = &cells[h]; c->n += 1; c->x += X[i]; c->y += Y[i]; c->z += Z[i]; c->vx += VX[i]; c->vy += VY[i]; c->vz += VZ[i];
  }
  for (int u = 0; u < nused; u++) { Cell *c = &cells[used[u]]; float q = 1.0f / c->n; c->x *= q; c->y *= q; c->z *= q; c->vx *= q; c->vy *= q; c->vz *= q; }
  for (int k = 0; k < ng; k++) {
    int i = gi[k]; Cell *c = &cells[ci[k]]; if (c->n < 2) continue;
    float dx = X[i] - c->x, dy = Y[i] - c->y, dz = Z[i] - c->z, wx = VX[i] - c->vx, wy = VY[i] - c->vy, wz = VZ[i] - c->vz;
    float r2 = dx * dx + dy * dy + dz * dz + 1e-6f, dw = wx * dx + wy * dy + wz * dz;
    float cx = -0.02f * wx, cy = -0.02f * wy, cz = -0.02f * wz;                     /* cooling of random motion */
    if (dw < 0) { float k2 = -0.45f * dw / r2; cx += k2 * dx; cy += k2 * dy; cz += k2 * dz; }   /* closing motion is stopped: a shock */
    /* a little pressure so that clouds do not shrink to points */
    float push = (c->n > 14 ? fminf((c->n - 14) / 14.0f, 3.0f) : 0) * 36.0f * dt / cell / sqrtf(r2);
    cx += push * dx; cy += push * dy; cz += push * dz;
    VX[i] += cx; VY[i] += cy; VZ[i] += cz; c->dx += cx; c->dy += cy; c->dz += cz;
  }
  for (int k = 0; k < ng; k++) {                                                   /* momentum kept cell by cell */
    int i = gi[k]; Cell *c = &cells[ci[k]]; if (c->n < 2) { RHO[i] = 1; continue; }
    VX[i] -= c->dx / c->n; VY[i] -= c->dy / c->n; VZ[i] -= c->dz / c->n;
    RHO[i] = RHO[i] * 0.8f + 0.2f * c->n;
    /* star birth: more than in proportion to density; each particle may be lit again after 150 million years */
    float p = 0.9f * powf(fmaxf(RHO[i] - 3.0f, 0.0f) / 12.0f, 1.5f) * dt * GYR;
    if (frand() < p && now - BORN[i] > 0.15f) BORN[i] = now;
  }
  for (int u = 0; u < nused; u++) memset(&cells[used[u]], 0, sizeof(Cell));
}

/* discs start on circles: the speed comes from the pull measured in the tree itself */
static void settle_discs(const float cen[2][3], const float vel[2][3], const float axis[2][3], const float *sig) {
  enum { NB = 200 }; const float dR = 0.25f;
  double a[2][NB] = {{0}}, c[2][NB] = {{0}};
  for (int i = 0; i < N; i++) {
    if (TYP[i] != DISC && TYP[i] != GAS) continue; int w = GAL[i];
    float d[3] = { X[i] - cen[w][0], Y[i] - cen[w][1], Z[i] - cen[w][2] }, z = d[0] * axis[w][0] + d[1] * axis[w][1] + d[2] * axis[w][2];
    for (int k = 0; k < 3; k++) d[k] -= z * axis[w][k];
    float R = sqrtf(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); int b = R / dR; if (b >= NB) b = NB - 1;
    a[w][b] += -(AX[i] * d[0] + AY[i] * d[1] + AZ[i] * d[2]) / (R + 1e-6f); c[w][b] += 1;
  }
  for (int i = 0; i < N; i++) {
    if (TYP[i] != DISC && TYP[i] != GAS) continue; int w = GAL[i];
    float d[3] = { X[i] - cen[w][0], Y[i] - cen[w][1], Z[i] - cen[w][2] }, z = d[0] * axis[w][0] + d[1] * axis[w][1] + d[2] * axis[w][2];
    for (int k = 0; k < 3; k++) d[k] -= z * axis[w][k];
    float R = sqrtf(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) + 1e-6f; int b = R / dR; if (b >= NB) b = NB - 1;
    double s = 0, n = 0; for (int j = b - 2; j <= b + 2; j++) if (j >= 0 && j < NB) { s += a[w][j]; n += c[w][j]; }
    float vc2 = fmaxf((float)(s / (n > 0 ? n : 1)) * R, 0);
    int id = ID[i]; float sr = sig[id * 3], sp = sig[id * 3 + 1], sz = sig[id * 3 + 2];
    float vphi = sqrtf(fmaxf(vc2 - (TYP[i] == DISC ? 1.6f * sr * sr : 0), vc2 * 0.3f));
    float er[3] = { d[0] / R, d[1] / R, d[2] / R }, ep[3] = { axis[w][1] * er[2] - axis[w][2] * er[1], axis[w][2] * er[0] - axis[w][0] * er[2], axis[w][0] * er[1] - axis[w][1] * er[0] };
    /* VX..VZ of the start file hold three numbers from a bell curve for these particles */
    float g0 = VX[i], g1 = VY[i], g2 = VZ[i];
    VX[i] = vel[w][0] + ep[0] * (vphi + sp * g1) + er[0] * sr * g0 + axis[w][0] * sz * g2;
    VY[i] = vel[w][1] + ep[1] * (vphi + sp * g1) + er[1] * sr * g0 + axis[w][1] * sz * g2;
    VZ[i] = vel[w][2] + ep[2] * (vphi + sp * g1) + er[2] * sr * g0 + axis[w][2] * sz * g2;
  }
}

/* centre of each galaxy: shrinking spheres over its bulge and disc stars */
static void centres(float c[2][3], int first_call) {
  for (int w = 0; w < 2; w++) {
    float x = c[w][0], y = c[w][1], z = c[w][2], R = first_call ? 30 : 40;
    for (int it = 0; it < 14; it++) {
      double sx = 0, sy = 0, sz = 0; int n = 0;
      for (int i = 0; i < N; i++) { if (GAL[i] != w || TYP[i] != BULGE) continue; float dx = X[i] - x, dy = Y[i] - y, dz = Z[i] - z; if (dx * dx + dy * dy + dz * dz < R * R) { sx += X[i]; sy += Y[i]; sz += Z[i]; n++; } }
      if (n < 50) { R *= 1.8f; continue; }
      x = sx / n; y = sy / n; z = sz / n; R *= 0.8f; if (R < 1.5f) R = 1.5f;
    }
    c[w][0] = x; c[w][1] = y; c[w][2] = z;
  }
}

int main(int argc, char **argv) {
  if (argc < 3) { fprintf(stderr, "usage: %s ic.bin outdir\n", argv[0]); return 1; }
  FILE *f = fopen(argv[1], "rb"); if (!f) { perror("ic"); return 1; }
  Head h; if (fread(&h, sizeof h, 1, f) != 1) return 1; N = h.n; maxnodes = N * 2 + 1000;
  double *times = malloc(h.nframes * sizeof(double)); if (fread(times, 8, h.nframes, f) != (size_t)h.nframes) return 1;
  float cen[2][3], vel[2][3], axis[2][3]; if (fread(cen, 4, 6, f) + fread(vel, 4, 6, f) + fread(axis, 4, 6, f) != 18) return 1;
#define A(p, T) p = aligned_alloc(64, ((size_t)N * sizeof(T) + 63) / 64 * 64);
  A(X, float) A(Y, float) A(Z, float) A(VX, float) A(VY, float) A(VZ, float) A(M, float) A(E2, float) A(AX, float) A(AY, float) A(AZ, float)
  A(TYP, uint8_t) A(GAL, uint8_t) A(ID, int) A(BORN, float) A(RHO, float)
  float *sig = malloc((size_t)N * 12);
  size_t got = fread(X, 4, N, f) + fread(Y, 4, N, f) + fread(Z, 4, N, f) + fread(VX, 4, N, f) + fread(VY, 4, N, f) + fread(VZ, 4, N, f) + fread(M, 4, N, f) + fread(E2, 4, N, f) + fread(TYP, 1, N, f) + fread(GAL, 1, N, f) + fread(sig, 4, (size_t)N * 3, f);
  if (got != (size_t)N * 13) { fprintf(stderr, "short start file %zu\n", got); return 1; }
  fclose(f);
  for (int i = 0; i < N; i++) { ID[i] = i; BORN[i] = -10; RHO[i] = 1; AX[i] = AY[i] = AZ[i] = 0; }
  nodes = malloc((size_t)maxnodes * sizeof(Node)); groups = malloc(N * sizeof(int)); cells = calloc(HSIZE, sizeof(Cell)); used = malloc(HSIZE * sizeof(int));
  key = malloc(N * 8); key2 = malloc(N * 8); perm = malloc(N * 4); perm2 = malloc(N * 4); tmpf = malloc(N * 4); tmpi = malloc(N * 4); tmpb = malloc(N);
  forces(h.theta); settle_discs(cen, vel, axis, sig);
  int nout = 0; for (int i = 0; i < N; i++) if (TYP[i] != HALO) nout++;
  float *snap = malloc((size_t)N * 4 * 3); float *srho = malloc(N * 4), *sborn = malloc(N * 4);
  double t = h.t0; int frame = 0; float dt = h.dt / GYR; double wall = omp_get_wtime();
  char path[1024]; long step0 = 0;
  /* a checkpoint every few stored frames: a run that was cut short goes on from the last one */
  snprintf(path, sizeof path, "%s/ckpt.bin", argv[2]); FILE *ck = fopen(path, "rb");
#define STATE(op) op(X, 4, N, ck) + op(Y, 4, N, ck) + op(Z, 4, N, ck) + op(VX, 4, N, ck) + op(VY, 4, N, ck) + op(VZ, 4, N, ck) + op(M, 4, N, ck) + op(E2, 4, N, ck) + op(AX, 4, N, ck) + op(AY, 4, N, ck) + op(AZ, 4, N, ck) + op(TYP, 1, N, ck) + op(GAL, 1, N, ck) + op(ID, 4, N, ck) + op(BORN, 4, N, ck) + op(RHO, 4, N, ck)
  if (ck) {
    if (fread(&step0, sizeof step0, 1, ck) + fread(&frame, sizeof frame, 1, ck) + fread(&t, sizeof t, 1, ck) + fread(&rs, sizeof rs, 1, ck) + fread(cen, 4, 6, ck) != 10 || (STATE(fread)) != (size_t)N * 16) { fprintf(stderr, "bad checkpoint\n"); return 1; }
    fclose(ck); fprintf(stderr, "going on from frame %d\n", frame);
  }
  snprintf(path, sizeof path, "%s/centres.txt", argv[2]); FILE *fc = fopen(path, step0 ? "a" : "w");
  for (long step = step0; frame < h.nframes; step++) {
    if (t >= times[frame] - h.dt * 0.5) {
      centres(cen, step == 0);
      for (int i = 0; i < N; i++) { int id = ID[i]; snap[id * 3] = X[i]; snap[id * 3 + 1] = Y[i]; snap[id * 3 + 2] = Z[i]; srho[id] = RHO[i]; sborn[id] = BORN[i]; }
      snprintf(path, sizeof path, "%s/f%03d.bin", argv[2], frame);
      FILE *o = fopen(path, "wb"); fwrite(snap, 12, nout, o); fwrite(srho, 4, nout, o); fwrite(sborn, 4, nout, o); fclose(o);
      fprintf(fc, "%d %.4f %f %f %f %f %f %f\n", frame, t, cen[0][0], cen[0][1], cen[0][2], cen[1][0], cen[1][1], cen[1][2]); fflush(fc);
      float dx = cen[0][0] - cen[1][0], dy = cen[0][1] - cen[1][1], dz = cen[0][2] - cen[1][2];
      fprintf(stderr, "frame %d t %.3f Gyr sep %.1f kpc  wall %.0f s\n", frame, t, sqrtf(dx * dx + dy * dy + dz * dz), omp_get_wtime() - wall);
      frame++; if (frame >= h.nframes) break;
      if (frame % 6 == 0) {
        char tmp[1100]; snprintf(path, sizeof path, "%s/ckpt.bin", argv[2]); snprintf(tmp, sizeof tmp, "%s.tmp", path); ck = fopen(tmp, "wb");
        fwrite(&step, sizeof step, 1, ck); fwrite(&frame, sizeof frame, 1, ck); fwrite(&t, sizeof t, 1, ck); fwrite(&rs, sizeof rs, 1, ck); fwrite(cen, 4, 6, ck); (void)(STATE(fwrite)); fclose(ck); rename(tmp, path);
      }
    }
#pragma omp parallel for
    for (int i = 0; i < N; i++) { VX[i] += AX[i] * dt * 0.5f; VY[i] += AY[i] * dt * 0.5f; VZ[i] += AZ[i] * dt * 0.5f; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt; }
    forces(h.theta);
#pragma omp parallel for
    for (int i = 0; i < N; i++) { VX[i] += AX[i] * dt * 0.5f; VY[i] += AY[i] * dt * 0.5f; VZ[i] += AZ[i] * dt * 0.5f; }
    t += h.dt;
    gas_step(h.cell, dt, (float)t);
  }
  fclose(fc); return 0;
}
