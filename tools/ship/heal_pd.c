/* SKY-229 D: 2D bond-based peridynamics (plane stress) of a cut through a ship wall, for the Self-healing station.
   The cut is x along the wall, y through it (0 = cabin face, H = outer face), one metre deep.
   Three walls: 0 one plate, 1 dry-jointed osteomorphic blocks, 2 the same with a soft metal seam in the joints.
   Ceramic: prototype microelastic brittle bonds (Silling and Askari 2005; Ha and Bobaru 2010), micromodulus
   9E/(pi d^3), critical stretch calibrated so that the bonds crossing a unit line hold exactly G0.
   Seam: elastic-perfectly plastic bonds with a large breaking stretch. Joints: repulsion only, no friction.
   All walls sit in the same rigid frame, squeezed along x by the same stress before the strike; a damped strip before
   the frame stands for the wall going on, so that waves do not come back from an edge the real hull does not have.

   heal_pd check                       numbers checked against hand formulas (printed as JSON)
   heal_pd strike W D V out.bin        wall W, pellet diameter D mm, speed V m/s; then settle, bend as struck, heal, bend
   heal_pd intact W out.bin            bend the unstruck wall
   build: gcc -O3 -ffast-math -march=native -fopenmp heal_pd.c -o heal_pd -lm                                     */
#include <math.h>
#include <omp.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define DX 0.5e-3
#define LX 0.180
#define HT 0.024
#define NX 360
#define NY 48
#define N (NX * NY)
#define HOR (3.015 * DX)
#define BW 0.030            /* block width */
#define AMP 0.003           /* joint wave */
#define TS 1.5e-3           /* seam thickness */
#define FRAMES 32
#define TDYN 80e-6
#define TSET 30e-6
#define PRE 40e6            /* squeeze from the frame, Pa */
#define MAXB 30
#define MAXC 32

/* Ti2AlC: the values of ShipCore "max"; G0 = K^2/E */
static const double E0 = 277e9, RHO0 = 4110, KIC = 6.5e6;
/* soft aluminium seam (representative values) */
static const double E1 = 70e9, RHO1 = 2700, SY = 60e6;
static const double SF_METAL = 0.10, SF_FACE = 0.02;   /* breaking stretch: inside the metal, metal on ceramic */
#define HEAL_W 20e-6        /* widest ceramic crack the oxide can fill */
#define HEAL_M 150e-6       /* widest gap the remelted seam closes */

static double X[N][2], P[N][2], V[N][2], A[N][2], RO[N];
static int BL[N], MT[N], NB[N], J[N][MAXB], FIX[N];
static float R0[N][MAXB], VF[N][MAXB], SP[N][MAXB], SHIFT[N][MAXB];
static uint8_t ALIVE[N][MAXB], HEALED[N][MAXB];
static int NC[N], CJ[N][MAXC];
static float CD[N][MAXC];
static double Xref[N][2];   /* where each particle was when the contact list was built */
static double S0, G0;
static int WALL;
static double CC = 1;      /* stiffness correction: the discrete horizon against plane stress, see stiffness() */

static double joint_x(int j, double y) { return (j - 3.5) * BW + ((j & 1) ? -1 : 1) * AMP * sin(2 * M_PI * y / HT); }

/* energy of a uniform uniaxial stretch in the full lattice over its plane-stress value (nu = 1/3) */
static double stiffness(void) {
  double c = 9 * E0 / (M_PI * HOR * HOR * HOR), eps = 1e-4, W = 0;
  int m = (int)(HOR / DX) + 1;
  for (int a = -m; a <= m; a++)
    for (int b = -m; b <= m; b++) {
      double r = hypot(a * DX, b * DX);
      if ((!a && !b) || r > HOR) continue;
      double s = eps * (a * DX) * (a * DX) / (r * r);
      W += 0.25 * c * s * s * r * fmin(1, (HOR + DX / 2 - r) / DX) * DX * DX;
    }
  return W / (E0 * eps * eps / (2 * (1 - 1.0 / 9)));
}

static double line_energy(double s0) {
  /* energy per unit crack length held by the bonds that cross a line x = const in the full lattice */
  double c = CC * 9 * E0 / (M_PI * HOR * HOR * HOR), sum = 0;
  int m = (int)(HOR / DX) + 1;
  for (int ix = -m; ix < 0; ix++)
    for (int jx = 0; jx <= m; jx++)
      for (int jy = -m; jy <= m; jy++) {
        double r = hypot((jx - ix) * DX, jy * DX);
        if (r > HOR) continue;
        double vf = fmin(1, (HOR + DX / 2 - r) / DX);
        sum += 0.5 * c * s0 * s0 * r * vf * DX * DX * DX * DX;
      }
  return sum / DX;
}

static void build(int wall) {
  WALL = wall;
  G0 = KIC * KIC / E0;
  CC = 1 / stiffness();
  double naive = sqrt(4 * M_PI * G0 / (9 * E0 * HOR));
  S0 = naive * sqrt(G0 / line_energy(naive));
  for (int i = 0; i < N; i++) {
    int ix = i % NX, iy = i / NX;
    double x = -LX / 2 + (ix + 0.5) * DX, y = (iy + 0.5) * DX;
    X[i][0] = x; X[i][1] = y;
    BL[i] = 0; MT[i] = 0;
    if (wall) {
      for (int j = 1; j <= 6; j++) {
        double xj = joint_x(j, y);
        if (x > xj) BL[i] = j;
        if (wall == 2 && fabs(x - xj) < TS / 2) MT[i] = 1;
      }
    }
    RO[i] = MT[i] ? RHO1 : RHO0;
    FIX[i] = ix < 4 || ix >= NX - 4;
  }
  int m = (int)(HOR / DX) + 1;
  for (int i = 0; i < N; i++) {
    int ix = i % NX, iy = i / NX;
    NB[i] = 0;
    for (int dy = -m; dy <= m; dy++)
      for (int dx = -m; dx <= m; dx++) {
        int kx = ix + dx, ky = iy + dy;
        if ((!dx && !dy) || kx < 0 || kx >= NX || ky < 0 || ky >= NY) continue;
        int k = ky * NX + kx;
        double r = hypot(dx * DX, dy * DX);
        if (r > HOR) continue;
        if (BL[i] != BL[k]) { if (wall == 1) continue; if (!MT[i] && !MT[k]) continue; }
        int n = NB[i]++;
        J[i][n] = k; R0[i][n] = r; VF[i][n] = fmin(1, (HOR + DX / 2 - r) / DX);
        ALIVE[i][n] = 1; SP[i][n] = 0; SHIFT[i][n] = 0; HEALED[i][n] = 0;
      }
  }
  double eps = PRE / E0;
  for (int i = 0; i < N; i++) {
    P[i][0] = X[i][0] * (1 - eps); P[i][1] = X[i][1] + eps / 3 * (X[i][1] - HT / 2);
    V[i][0] = V[i][1] = A[i][0] = A[i][1] = 0; NC[i] = 0; Xref[i][0] = 1e9; Xref[i][1] = 1e9;
  }
}

/* ---------- contact: pairs that are near but not bonded (joints, crack faces, debris) ---------- */
#define SKIN (1.2 * DX)
#define CELL (DX + SKIN)
#define HX 1024
#define HY 512
static int head[HX * HY], nxt[N];
static int cell_of(double x, double y) {
  int cx = (int)floor(x / CELL) & (HX - 1), cy = (int)floor(y / CELL) & (HY - 1);
  return cy * HX + cx;
}
static int mark[64][N];     /* per thread: mark[t][k] = i + 1 while k is still bonded to i */
static void contacts(void) {
  double worst = 0;
#pragma omp parallel for reduction(max : worst)
  for (int i = 0; i < N; i++) {
    double d = hypot(P[i][0] - Xref[i][0], P[i][1] - Xref[i][1]);
    if (d > worst) worst = d;
  }
  if (worst < SKIN / 2) return;
  memset(head, -1, sizeof head);
  for (int i = 0; i < N; i++) {
    Xref[i][0] = P[i][0]; Xref[i][1] = P[i][1];
    int c = cell_of(P[i][0], P[i][1]);
    nxt[i] = head[c]; head[c] = i;
  }
#pragma omp parallel for schedule(dynamic, 256)
  for (int i = 0; i < N; i++) {
    NC[i] = 0;
    for (int dy = -1; dy <= 1; dy++)
      for (int dx = -1; dx <= 1; dx++)
        for (int k = head[cell_of(P[i][0] + dx * CELL, P[i][1] + dy * CELL)]; k >= 0; k = nxt[k]) {
          if (k == i) continue;
          double r = hypot(P[k][0] - P[i][0], P[k][1] - P[i][1]);
          if (r > DX + SKIN || NC[i] >= MAXC) continue;
          double ref = hypot(X[k][0] - X[i][0], X[k][1] - X[i][1]);
          CJ[i][NC[i]] = k; CD[i][NC[i]] = fmin(DX, ref) ; NC[i]++;
        }
  }
}

typedef struct { double x, y, vx, vy, a, m; int on; } Pellet;
typedef struct { double frac, plastic; } Energy;

static void forces(Pellet *pel, Energy *en, double contactDamp) {
  double c0 = CC * 9 * E0 / (M_PI * HOR * HOR * HOR), c1 = CC * 9 * E1 / (M_PI * HOR * HOR * HOR), vol = DX * DX;
  double sy = SY / E1, frac = 0, plast = 0, pfx = 0, pfy = 0;
#pragma omp parallel for schedule(static, 512) reduction(+ : frac, plast, pfx, pfy)
  for (int i = 0; i < N; i++) {
    double fx = 0, fy = 0;
    int *mk = mark[omp_get_thread_num()];
    for (int n = 0; n < NB[i]; n++) {
      mk[J[i][n]] = ALIVE[i][n] ? i + 1 : 0;
      if (!ALIVE[i][n]) continue;
      int k = J[i][n];
      double ux = P[k][0] - P[i][0], uy = P[k][1] - P[i][1], r = sqrt(ux * ux + uy * uy), r0 = R0[i][n];
      double s = (r - r0 - SHIFT[i][n]) / r0, f;
      if (MT[i] || MT[k]) {
        double cm = (MT[i] && MT[k]) ? c1 : 2 * c0 * c1 / (c0 + c1);
        double tr = s - SP[i][n];
        if (tr > sy) { plast += 0.5 * cm * sy * (tr - sy) * r0 * VF[i][n] * vol * vol; SP[i][n] += tr - sy; tr = sy; }
        else if (tr < -sy) { plast += 0.5 * cm * sy * (-sy - tr) * r0 * VF[i][n] * vol * vol; SP[i][n] += tr + sy; tr = -sy; }
        f = cm * tr;
        if (s > ((MT[i] && MT[k]) ? SF_METAL : SF_FACE)) { ALIVE[i][n] = 0; mk[k] = 0; continue; }
      } else {
        if (s > (HEALED[i][n] ? 0.95 * S0 : S0)) { ALIVE[i][n] = 0; mk[k] = 0; frac += 0.25 * c0 * S0 * S0 * r0 * VF[i][n] * vol * vol; continue; }
        f = c0 * s;
      }
      f *= VF[i][n] * vol / r;
      fx += f * ux; fy += f * uy;
    }
    /* contact */
    double ki = (MT[i] ? E1 : E0) * 0.15;
    for (int n = 0; n < NC[i]; n++) {
      int k = CJ[i][n];
      double ux = P[k][0] - P[i][0], uy = P[k][1] - P[i][1], r2 = ux * ux + uy * uy, d = CD[i][n];
      if (r2 >= d * d) continue;
      if (mk[k] == i + 1) continue;
      double r = sqrt(r2), kk = (MT[k] ? E1 : E0) * 0.15, kc = 2 * ki * kk / (ki + kk);
      double vn = ((V[k][0] - V[i][0]) * ux + (V[k][1] - V[i][1]) * uy) / r;
      double F = kc * (d - r) - contactDamp * sqrt(kc * RO[i] * vol) * vn;
      if (F < 0) F = 0;
      fx -= F / vol * ux / r; fy -= F / vol * uy / r;
    }
    if (pel && pel->on) {
      double ux = P[i][0] - pel->x, uy = P[i][1] - pel->y, r = hypot(ux, uy), d = pel->a + DX / 2;
      if (r < d) {
        double F = E0 * 0.15 * (d - r);
        fx += F / vol * ux / r; fy += F / vol * uy / r;
        pfx -= F * ux / r; pfy -= F * uy / r;
      }
    }
    A[i][0] = fx / RO[i]; A[i][1] = fy / RO[i];
  }
  if (en) { en->frac += frac; en->plastic += plast * 0.5; }
  if (pel && pel->on) { pel->vx += pfx / pel->m; pel->vy += pfy / pel->m; /* turned into a velocity change by the caller's dt */ }
}

static double PFX, PFY;
static void energy_now(Pellet *pel, double t, Energy *en) {
  double ke = 0; for (int i = 0; i < N; i++) ke += 0.5 * RO[i] * DX * DX * (V[i][0] * V[i][0] + V[i][1] * V[i][1]);
  fprintf(stderr, "  t %.0f us: particles %.0f J, pellet %.0f J, broken %.0f J\n", t * 1e6, ke, pel ? 0.5 * pel->m * (pel->vx * pel->vx + pel->vy * pel->vy) : 0, en->frac);
}

static void step(double dt, Pellet *pel, Energy *en, double damp, double contactDamp) {
#pragma omp parallel for
  for (int i = 0; i < N; i++) {
    if (FIX[i]) continue;
    V[i][0] += 0.5 * dt * A[i][0]; V[i][1] += 0.5 * dt * A[i][1];
    P[i][0] += dt * V[i][0]; P[i][1] += dt * V[i][1];
  }
  if (pel && pel->on) { pel->x += dt * pel->vx; pel->y += dt * pel->vy; }
  contacts();
  double vx0 = pel ? pel->vx : 0, vy0 = pel ? pel->vy : 0;
  forces(pel, en, contactDamp);
  if (pel && pel->on) {
    PFX = pel->vx - vx0; PFY = pel->vy - vy0;   /* force over mass */
    pel->vx = vx0 + PFX * dt; pel->vy = vy0 + PFY * dt;
  }
#pragma omp parallel for
  for (int i = 0; i < N; i++) {
    if (FIX[i]) continue;
    /* the wall goes on beyond the piece drawn: the last 12 mm before the frame soak up the waves */
    int ix = i % NX, edge = ix < NX - 1 - ix ? ix : NX - 1 - ix;
    double q = edge < 28 ? (28 - edge) / 24.0 : 0;
    double k = 1 / (1 + (damp + 6e5 * q * q) * dt);
    V[i][0] = (V[i][0] + 0.5 * dt * A[i][0]) * k; V[i][1] = (V[i][1] + 0.5 * dt * A[i][1]) * k;
  }
}

static double DTF = 0.6;
static double stable_dt(void) {
  /* sqrt(2 rho / sum c V / r), ceramic (the stiffer and faster) */
  double c0 = CC * 9 * E0 / (M_PI * HOR * HOR * HOR), sum = 0;
  int m = (int)(HOR / DX) + 1;
  for (int a = -m; a <= m; a++)
    for (int b = -m; b <= m; b++) {
      double r = hypot(a * DX, b * DX);
      if ((!a && !b) || r > HOR) continue;
      sum += c0 / r * fmin(1, (HOR + DX / 2 - r) / DX) * DX * DX;
    }
  return DTF * sqrt(2 * RHO0 / sum);
}

/* opening of the broken bonds to near neighbours: how wide the crack is at this particle, m */
static double opening(int i) {
  double w = 0;
  for (int n = 0; n < NB[i]; n++) {
    if (ALIVE[i][n] || R0[i][n] > 1.5 * DX) continue;
    int k = J[i][n];
    double r = hypot(P[k][0] - P[i][0], P[k][1] - P[i][1]) - R0[i][n];
    if (r > w) w = r;
  }
  return w;
}
static double damage(int i) {
  double all = 0, left = 0;
  for (int n = 0; n < NB[i]; n++) { all += VF[i][n]; if (ALIVE[i][n]) left += VF[i][n]; }
  return all ? 1 - left / all : 0;
}

/* push the middle of the cabin face outwards, as cabin pressure does, until it gives; returns the peak force N per m of depth */
static double bend(double *curve, int nc, double *atPeak) {
  static double Ps[N][2];
  static uint8_t As[N][MAXB];
  static float Ss[N][MAXB];
  memcpy(Ps, P, sizeof P); memcpy(As, ALIVE, sizeof ALIVE); memcpy(Ss, SP, sizeof SP);
  int patch[512], np = 0;
  for (int i = 0; i < N; i++) if (i / NX < 2 && fabs(X[i][0]) < 0.010) { patch[np++] = i; FIX[i] = 2; }
  for (int i = 0; i < N; i++) { V[i][0] = V[i][1] = 0; }
  double dt = stable_dt(), vel = 1.2, dmax = 0.30e-3, t = 0, peak = 0, dpk = 0;
  double ramp = 80e-6;
  int filled = 0;
  contacts(); forces(0, 0, 0.3);
  double f0 = 0, d = 0;
  for (int i = 0; i < np; i++) f0 -= A[patch[i]][1] * RO[patch[i]] * DX * DX;
  while (d < dmax) {
    double v = vel * fmin(1, t / ramp);
    for (int i = 0; i < np; i++) P[patch[i]][1] += v * dt;
    d += v * dt; t += dt;
    step(dt, 0, 0, 2.5e4, 0.3);
    double f = 0;
    for (int i = 0; i < np; i++) f -= A[patch[i]][1] * RO[patch[i]] * DX * DX;
    f -= f0;
    int slot = (int)(d / dmax * nc);
    static double acc; static int cnt;
    acc += f; cnt++;
    if (slot > filled && filled < nc) {
      double m = acc / cnt; acc = 0; cnt = 0;
      while (filled < slot && filled < nc) curve[filled++] = m;
      if (m > peak) { peak = m; dpk = d; }
      if (peak > 5e4 && m < 0.35 * peak && d > dpk + 4e-5) break;
    }
  }
  double last = filled ? curve[filled - 1] : 0;
  while (filled < nc) curve[filled++] = last * 0;
  for (int i = 0; i < np; i++) FIX[patch[i]] = 0;
  memcpy(P, Ps, sizeof P); memcpy(ALIVE, As, sizeof ALIVE); memcpy(SP, Ss, sizeof SP);
  for (int i = 0; i < N; i++) V[i][0] = V[i][1] = 0;
  *atPeak = dpk;
  return peak;
}

/* oxide fills ceramic cracks no wider than HEAL_W; a remelted seam closes gaps up to HEAL_M */
static void heal(int *nh, int *nb) {
  *nh = *nb = 0;
  static float W[N][MAXB];
  for (int i = 0; i < N; i++)
    for (int n = 0; n < NB[i]; n++) {
      int k = J[i][n];
      W[i][n] = hypot(P[k][0] - P[i][0], P[k][1] - P[i][1]) - R0[i][n];
    }
  for (int i = 0; i < N; i++)
    for (int n = 0; n < NB[i]; n++) {
      if (ALIVE[i][n]) continue;
      (*nb)++;
      int k = J[i][n], metal = MT[i] || MT[k];
      if (W[i][n] > (metal ? HEAL_M : HEAL_W)) continue;
      ALIVE[i][n] = 1; (*nh)++;
      SHIFT[i][n] = W[i][n]; SP[i][n] = 0;     /* the new matter sets without stress */
      if (!metal) HEALED[i][n] = 1;
    }
}

#define NCURVE 60
static void put(FILE *f, const void *p, size_t n) { if (fwrite(p, 1, n, f) != n) { perror("write"); exit(1); } }

static void run_strike(int wall, double dmm, double vel, const char *out) {
  build(wall);
  double dt = stable_dt(), a = dmm * 0.5e-3;
  Pellet pel = {0, HT + a + 1.2 * DX, 0, -vel, a, 2700 * M_PI * a * a * 2.0 / 3.0, 1};
  Energy en = {0, 0};
  FILE *f = fopen(out, "wb");
  if (!f) { perror(out); exit(1); }
  static float pos[N][2], onset[N], op[N];
  static uint8_t dam[N];
  for (int i = 0; i < N; i++) onset[i] = -1;
  int hdr[6] = {NX, NY, FRAMES, wall, NCURVE, 0};
  put(f, hdr, sizeof hdr);
  double ke0 = 0.5 * pel.m * vel * vel, t = 0;
  contacts(); forces(&pel, &en, 0.2); pel.vx = 0; pel.vy = -vel;
  for (int k = 0; k <= FRAMES; k++) {
    /* frames crowd the early time; the last record is the settled wall */
    double until = k < FRAMES ? TDYN * pow((double)k / (FRAMES - 1), 1.6) : TDYN + TSET;
    double damp = k < FRAMES ? 0 : 1.2e5;
    if (k == FRAMES) pel.on = 0;
    int cnt = 0;
    while (t < until) {
      step(dt, &pel, &en, damp, k < FRAMES ? 0.2 : 0.6); t += dt;
      if (++cnt % 8 == 0 || t >= until)
        for (int i = 0; i < N; i++) if (onset[i] < 0 && damage(i) > 0.12) onset[i] = t;
    }
    for (int i = 0; i < N; i++) { pos[i][0] = P[i][0]; pos[i][1] = P[i][1]; dam[i] = (uint8_t)(255 * damage(i) + 0.5); }
    if (getenv("HEAL_LOG") && k % 4 == 0) energy_now(&pel, t, &en);
    float fr[5] = {(float)t, (float)pel.x, (float)pel.y, (float)pel.vx, (float)pel.vy};
    put(f, fr, sizeof fr); put(f, pos, sizeof pos); put(f, dam, sizeof dam);
  }
  for (int i = 0; i < N; i++) op[i] = opening(i);
  put(f, onset, sizeof onset); put(f, op, sizeof op);
  /* connected pieces of the settled wall */
  static int lab[N];
  for (int i = 0; i < N; i++) lab[i] = i;
  for (int changed = 1; changed;) {
    changed = 0;
    for (int i = 0; i < N; i++)
      for (int n = 0; n < NB[i]; n++)
        if (ALIVE[i][n]) {
          int k = J[i][n];
          if (lab[k] < lab[i]) { lab[i] = lab[k]; changed = 1; }
          else if (lab[i] < lab[k]) { lab[k] = lab[i]; changed = 1; }
        }
    for (int i = 0; i < N; i++) while (lab[i] != lab[lab[i]]) lab[i] = lab[lab[i]];
  }
  put(f, lab, sizeof lab);
  uint8_t mt[N], bl[N];
  for (int i = 0; i < N; i++) { mt[i] = MT[i]; bl[i] = BL[i]; }
  put(f, mt, N); put(f, bl, N);
  /* numbers */
  double ke1 = 0.5 * pel.m * (pel.vx * pel.vx + pel.vy * pel.vy);
  double curve[2][NCURVE], pk[2], at[2];
  pk[0] = bend(curve[0], NCURVE, &at[0]);
  int nh, nb;
  heal(&nh, &nb);
  pk[1] = bend(curve[1], NCURVE, &at[1]);
  double out_[10] = {ke0, ke1, en.frac, en.plastic, en.frac / G0, pk[0], pk[1], (double)nh, (double)nb, dt};
  put(f, out_, sizeof out_); put(f, curve, sizeof curve);
  fclose(f);
  fprintf(stderr, "wall %d d %g v %g: KE %.0f->%.0f J/m, crack %.0f mm, bend %.0f / %.0f kN/m, healed %d of %d\n", wall, dmm, vel, ke0, ke1, 1e3 * en.frac / G0, pk[0] / 1e3, pk[1] / 1e3, nh, nb);
}

static void run_intact(int wall, const char *out) {
  build(wall);
  double curve[NCURVE], at, pk = bend(curve, NCURVE, &at);
  FILE *f = fopen(out, "wb");
  double o[2] = {pk, at};
  put(f, o, sizeof o); put(f, curve, sizeof curve);
  fclose(f);
  fprintf(stderr, "intact %d: %.0f kN/m at %.0f um\n", wall, pk / 1e3, at * 1e6);
}

/* ---------- checks against hand calculation ---------- */
static void check(void) {
  build(0);
  /* 1. strain energy of a uniform stretch in the middle of the plate against plane stress with nu = 1/3 */
  double eps = 1e-4, c0 = CC * 9 * E0 / (M_PI * HOR * HOR * HOR), W = 0;
  int i = (NY / 2) * NX + NX / 2;
  double Wiso = 0;
  for (int n = 0; n < NB[i]; n++) {
    int k = J[i][n];
    double dx = X[k][0] - X[i][0], dy = X[k][1] - X[i][1], r = R0[i][n];
    double s = eps * dx * dx / (r * r);
    W += 0.25 * c0 * s * s * r * VF[i][n] * DX * DX;
    (void)dy;
    Wiso += 0.25 * c0 * eps * eps * r * VF[i][n] * DX * DX;
  }
  double nu = 1.0 / 3, Wth = E0 * eps * eps / (2 * (1 - nu * nu)), Wiso_th = E0 * eps * eps / (1 - nu);
  /* 2. speed of a pull running along the plate: a step of velocity at the left end */
  for (int k = 0; k < N; k++) { FIX[k] = 0; P[k][0] = X[k][0]; P[k][1] = X[k][1]; NC[k] = 0; }
  double dt = stable_dt(), t = 0, v = 0.5, hit = -1, probe = 0.06;
  int ip = (NY / 2) * NX + (int)(probe / DX), il = 0;
  (void)il;
  for (int k = 0; k < N; k++) if (k % NX < 3) { FIX[k] = 1; }
  forces(0, 0, 0);
  while (hit < 0 && t < 40e-6) {
    for (int k = 0; k < N; k++) if (FIX[k]) P[k][0] -= v * dt;
    step(dt, 0, 0, 0, 0); t += dt;
    if (V[ip][0] < -v / 2) hit = t;
  }
  double cwave = (probe - 2.5 * DX) / hit, cbar = sqrt(E0 / RHO0), cplate = sqrt(E0 / (RHO0 * (1 - nu * nu)));
  double cs = sqrt(E0 / (2 * (1 + nu) * RHO0)), cR = cs * (0.862 + 1.14 * nu) / (1 + nu);
  /* 3. a plate with a crack in one edge, pulled slowly: load at which it runs, against the handbook K = Y s sqrt(pi a) */
  build(0);
  int acr = 12;                                 /* crack depth in particles: 6 mm of the 24 mm wall */
  for (int k = 0; k < N; k++) {
    FIX[k] = 0; P[k][0] = X[k][0]; P[k][1] = X[k][1]; NC[k] = 0; Xref[k][0] = 1e9;
    for (int n = 0; n < NB[k]; n++) {
      int m = J[k][n];
      if (X[k][0] * X[m][0] < 0 && 0.5 * (X[k][1] + X[m][1]) > HT - acr * DX) ALIVE[k][n] = 0;
    }
  }
  double half = LX / 2, strain = 0, tt = 0, rate = 4.0;   /* strain per second */
  double stress_fail = 0, tip_t0 = -1, tip_y0 = 0, speed = 0;
  int broken0 = 0;
  for (int k = 0; k < N; k++) if (k % NX < 3 || k % NX >= NX - 3) FIX[k] = 1;
  forces(0, 0, 0);
  while (tt < 400e-6) {
    strain = rate * tt;
    for (int k = 0; k < N; k++) if (FIX[k]) P[k][0] = X[k][0] * (1 + strain);
    step(dt, 0, 0, 2e4, 0); tt += dt;
    /* the crack tip: lowest damaged particle next to x = 0 */
    double tip = HT;
    for (int iy = NY - 1; iy >= 0; iy--)
      for (int ix = NX / 2 - 6; ix < NX / 2 + 6; ix++) if (damage(iy * NX + ix) > 0.3 && (iy + 0.5) * DX < tip) tip = (iy + 0.5) * DX;
    if (!broken0 && tip < HT - (acr + 3) * DX) {
      broken0 = 1; tip_t0 = tt; tip_y0 = tip;
      double sx = 0;                             /* pull carried across a section away from the crack */
      for (int iy = 0; iy < NY; iy++) {
        int ix = NX / 4;
        for (int dy2 = 0; dy2 < 1; dy2++) {
          int k = iy * NX + ix;
          for (int n = 0; n < NB[k]; n++) (void)n;
          sx += (P[k + 1][0] - P[k - 1][0]) / (2 * DX) - 1;
        }
      }
      stress_fail = E0 * sx / NY;
    }
    if (broken0 && tip < HT * 0.25) { speed = (tip_y0 - tip) / (tt - tip_t0); break; }
  }
  double aw = acr * DX / HT, Y = 1.12 - 0.231 * aw + 10.55 * aw * aw - 21.72 * aw * aw * aw + 30.38 * aw * aw * aw * aw;
  double sth = KIC / (Y * sqrt(M_PI * acr * DX));
  printf("{\"dx_mm\":%g,\"horizon_mm\":%.4g,\"particles\":%d,\"G0\":%.1f,\"s0\":%.4g,\"s0_over_continuum\":%.3f,\"energy_uniaxial_ratio\":%.3f,\"energy_iso_ratio\":%.3f,"
         "\"wave_ms\":%.0f,\"wave_bar_ms\":%.0f,\"wave_plate_ms\":%.0f,\"crack_ms\":%.0f,\"rayleigh_ms\":%.0f,\"sent_fail_MPa\":%.1f,\"sent_handbook_MPa\":%.1f,\"dt_ns\":%.1f}\n",
         DX * 1e3, HOR * 1e3, N, G0, S0, S0 / sqrt(4 * M_PI * G0 / (9 * E0 * HOR)), W / Wth, Wiso / Wiso_th, cwave, cbar, cplate, speed, cR, stress_fail / 1e6, sth / 1e6, stable_dt() * 1e9);
}

int main(int argc, char **argv) {
  if (argc >= 2 && !strcmp(argv[1], "check")) check();
  else if (argc >= 6 && !strcmp(argv[1], "strike")) run_strike(atoi(argv[2]), atof(argv[3]), atof(argv[4]), argv[5]);
  else if (argc >= 4 && !strcmp(argv[1], "intact")) run_intact(atoi(argv[2]), argv[3]);
  else { fprintf(stderr, "see the head of heal_pd.c\n"); return 1; }
  return 0;
}
