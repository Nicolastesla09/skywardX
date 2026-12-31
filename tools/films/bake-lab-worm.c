/* SKY-251: the sky on the far side of the laboratory's wormhole. Nobody knows what is there; this place is our own choice:
   a star-forming region, worked out as a volume and not painted flat.
     - gas and dust: noise fields shaped into a hollow blown out round a young cluster, dust columns that point at it,
       dark clouds in front, two smaller regions and an old supernova shell elsewhere on the sphere, a far galaxy band;
     - the light of each cluster is carried outwards through the gas (a Stroemgren-like budget: photons are used up as
       density squared times distance), so bright rims and shadows come out of the shapes and are not drawn;
     - colours of the lines that glow (H-alpha red, O III blue-green near the hot stars, N II / S II orange at the fronts),
       dust reddens what lies behind it.
   Writes a raw float picture (equirectangular, RGB linear) and a star list in the layout of assets/stars/*.bin.
   Built and run by bake-lab-worm.py. */
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct { float x, y, z; } V;
static inline V v3(float x, float y, float z) { V a = {x, y, z}; return a; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float k) { return v3(a.x * k, a.y * k, a.z * k); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { return mul(a, 1.0f / (len(a) + 1e-20f)); }
static inline V crs(V a, V b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float smooth(float a, float b, float x) { float t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

/* ---- value noise from a lattice of random numbers ---- */
#define NT 128
static float lat[NT * NT * NT];
static uint32_t seed = 20250131u;
static float rnd(void) { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return (seed >> 8) * (1.0f / 16777216.0f); }
static inline float noise(V p) {
  float fx = floorf(p.x), fy = floorf(p.y), fz = floorf(p.z);
  int x = (int)fx & (NT - 1), y = (int)fy & (NT - 1), z = (int)fz & (NT - 1), x1 = (x + 1) & (NT - 1), y1 = (y + 1) & (NT - 1), z1 = (z + 1) & (NT - 1);
  float a = p.x - fx, b = p.y - fy, c = p.z - fz;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
#define L(i, j, k) lat[((k) * NT + (j)) * NT + (i)]
  float p00 = L(x, y, z) + (L(x1, y, z) - L(x, y, z)) * a, p10 = L(x, y1, z) + (L(x1, y1, z) - L(x, y1, z)) * a;
  float p01 = L(x, y, z1) + (L(x1, y, z1) - L(x, y, z1)) * a, p11 = L(x, y1, z1) + (L(x1, y1, z1) - L(x, y1, z1)) * a;
  float q0 = p00 + (p10 - p00) * b, q1 = p01 + (p11 - p01) * b;
  return q0 + (q1 - q0) * c;
#undef L
}
/* turned a little at each octave so that no lattice shows */
static inline V turn(V p) { return v3(0.00f * p.x + 1.60f * p.y + 1.20f * p.z, -1.60f * p.x + 0.72f * p.y - 0.96f * p.z, -1.20f * p.x - 0.96f * p.y + 1.28f * p.z); }
static inline float fbm(V p, int n) { float s = 0, a = 0.5f, t = 0; for (int i = 0; i < n; i++) { s += a * noise(p); t += a; a *= 0.53f; p = add(turn(p), v3(7.1f, 3.3f, 5.7f)); } return s / t; }
static inline float ridged(V p, int n) { float s = 0, a = 0.5f, t = 0; for (int i = 0; i < n; i++) { float v = 1.0f - fabsf(2 * noise(p) - 1); s += a * v * v; t += a; a *= 0.55f; p = add(turn(p), v3(1.7f, 9.2f, 4.1f)); } return s / t; }
static inline V warp(V p, float f, float k) { V q = mul(p, f); return add(p, v3((fbm(q, 4) - 0.5f) * k, (fbm(add(q, v3(31.4f, 1, 9)), 4) - 0.5f) * k, (fbm(add(q, v3(5, 71, 13)), 4) - 0.5f) * k)); }

/* ---- the places ---- */
typedef struct { V c; float R; V open; float gas; float oiii; float hot; int blue; } Region;
/* the front of this sky is +z: the middle of the ball as first seen */
static Region REG[3];
static V dirv(float lon, float lat_) { float c = cosf(lat_); return v3(c * sinf(lon), sinf(lat_), c * cosf(lon)); }
static void places(void) {
  const float D = 0.0174532925f;
  REG[0] = (Region){mul(dirv(6 * D, 7 * D), 0.66f), 0.30f, norm(v3(-0.25f, -0.1f, -1)), 1.0f, 1.0f, 1.0f, 0};
  REG[1] = (Region){mul(dirv(118 * D, -14 * D), 0.80f), 0.24f, norm(v3(-0.6f, 0.3f, -0.4f)), 0.85f, 0.35f, 0.55f, 0};
  REG[2] = (Region){mul(dirv(-128 * D, 24 * D), 0.62f), 0.17f, norm(v3(0.6f, -0.3f, 0.5f)), 0.6f, 0.05f, 0.45f, 1};
}

/* density of gas (which glows when lit) and of extra dust (which only hides), at p. detail: octaves */
static void density(V p, int detail, float *gas, float *dust) {
  float g = 0, d = 0;
  for (int i = 0; i < 3; i++) {
    Region *r = &REG[i];
    V q = sub(p, r->c);
    float rr = len(q);
    if (rr > r->R * 2.3f) continue;
    V w = warp(q, 4.5f / (r->R / 0.3f), 0.17f * r->R / 0.3f);
    float wr = len(w);
    V u = mul(w, 1.0f / (wr + 1e-6f));
    /* the wall of the hollow: thick and lumpy, broken open on one side */
    float rad = r->R * (0.80f + 0.55f * fbm(add(mul(u, 2.3f), v3(i * 11.0f, 0, 0)), 4));
    float open = smooth(-0.15f, 0.65f, dot(u, r->open) + (fbm(mul(u, 3.1f), 3) - 0.5f) * 1.2f);
    float wall = smooth(-0.16f * r->R, 0.10f * r->R, wr - rad) * smooth(1.05f * r->R, 0.25f * r->R, wr - rad) * (1 - 0.93f * open);
    V s = add(mul(w, 13.0f / (r->R / 0.3f)), v3(i * 17.0f, 3, 5));
    float f = fbm(s, detail), rg = ridged(add(mul(w, 7.0f / (r->R / 0.3f)), v3(0, i * 9.0f, 0)), detail > 4 ? detail - 1 : detail);
    float lumps = smooth(0.47f, 0.68f, f) * 1.7f + smooth(0.62f, 0.90f, rg) * 1.0f;
    g += wall * (0.03f + lumps * lumps) * r->gas * 0.85f;
    /* thin gas filling the hollow, in sheets and threads */
    float inside = smooth(rad * 1.05f, rad * 0.35f, wr);
    g += inside * (0.035f + 0.16f * smooth(0.60f, 0.95f, rg) * f) * r->gas;
    /* dust mixed with the wall, patchy */
    d += wall * smooth(0.50f, 0.64f, fbm(add(mul(w, 8.0f), v3(40, i, 0)), detail)) * 3.4f * r->gas;
  }
  /* dark clouds between us and the first region: long ragged lanes */
  {
    float rr = len(p);
    if (rr > 0.20f && rr < 0.55f) {
      V w = warp(p, 3.2f, 0.34f);
      float n = fbm(add(mul(w, 6.5f), v3(13, 2, 7)), detail), big = fbm(add(mul(w, 2.4f), v3(1, 41, 3)), 4);
      float band = exp(-powf(dot(norm(w), norm(v3(0.22f, 0.93f, 0.05f))) + 0.30f, 2.0f) / 0.035f);
      float shell = smooth(0.20f, 0.30f, rr) * smooth(0.55f, 0.42f, rr);
      d += shell * smooth(0.50f, 0.72f, n) * smooth(0.40f, 0.62f, big) * (0.5f + 3.2f * band);
    }
  }
  *gas = g;
  *dust = d + g * 0.9f;
}

/* ---- light from each cluster, carried outwards through the gas on a coarse grid ---- */
#define GN 144
static float *LIT[3];
static void light_grid(void) {
  for (int i = 0; i < 3; i++) {
    Region *r = &REG[i];
    float half = r->R * 2.0f, h = 2 * half / (GN - 1);
    float *dens = malloc(sizeof(float) * GN * GN * GN);
    LIT[i] = malloc(sizeof(float) * GN * GN * GN);
#pragma omp parallel for schedule(dynamic, 1)
    for (int z = 0; z < GN; z++)
      for (int y = 0; y < GN; y++)
        for (int x = 0; x < GN; x++) {
          V p = add(r->c, v3(x * h - half, y * h - half, z * h - half));
          float g, d; density(p, 4, &g, &d);
          dens[(z * GN + y) * GN + x] = g + 0.25f * d;
        }
#pragma omp parallel for schedule(dynamic, 1)
    for (int z = 0; z < GN; z++)
      for (int y = 0; y < GN; y++)
        for (int x = 0; x < GN; x++) {
          V q = v3(x * h - half, y * h - half, z * h - half);
          float L = len(q), used = 0;
          int n = (int)(L / h) + 1;
          for (int k = 0; k < n; k++) {
            float t = (k + 0.5f) / n;
            V s = mul(q, t);
            int ix = (int)((s.x + half) / h + 0.5f), iy = (int)((s.y + half) / h + 0.5f), iz = (int)((s.z + half) / h + 0.5f);
            float dn = dens[(iz * GN + iy) * GN + ix];
            /* what is used up: recombinations grow as the square of the density */
            used += dn * dn * (L / n);
          }
          LIT[i][(z * GN + y) * GN + x] = exp(-used * 9.0f / r->hot);
        }
    free(dens);
    fprintf(stderr, "light %d done\n", i);
  }
}
static float lit_at(int i, V p) {
  Region *r = &REG[i];
  float half = r->R * 2.0f, h = 2 * half / (GN - 1);
  V q = sub(p, r->c);
  float fx = (q.x + half) / h, fy = (q.y + half) / h, fz = (q.z + half) / h;
  if (fx < 0 || fy < 0 || fz < 0 || fx >= GN - 1 || fy >= GN - 1 || fz >= GN - 1) return 0;
  int x = (int)fx, y = (int)fy, z = (int)fz; float a = fx - x, b = fy - y, c = fz - z;
  float *G = LIT[i];
#define L(i_, j_, k_) G[((k_) * GN + (j_)) * GN + (i_)]
  float p00 = L(x, y, z) + (L(x + 1, y, z) - L(x, y, z)) * a, p10 = L(x, y + 1, z) + (L(x + 1, y + 1, z) - L(x, y + 1, z)) * a;
  float p01 = L(x, y, z + 1) + (L(x + 1, y, z + 1) - L(x, y, z + 1)) * a, p11 = L(x, y + 1, z + 1) + (L(x + 1, y + 1, z + 1) - L(x, y + 1, z + 1)) * a;
#undef L
  float q0 = p00 + (p10 - p00) * b, q1 = p01 + (p11 - p01) * b;
  return q0 + (q1 - q0) * c;
}

/* ---- what is infinitely far: a galaxy seen from inside, with its dust ---- */
static V backdrop(V d, int detail) {
  V n0 = norm(v3(0.45f, 0.82f, -0.30f));
  V w = warp(d, 2.0f, 0.35f);
  float s = dot(norm(w), n0);
  float wide = exp(-s * s / 0.070f), thin = exp(-s * s / 0.012f);
  float cl = fbm(add(mul(w, 5.0f), v3(3, 8, 1)), detail), fine = fbm(add(mul(w, 23.0f), v3(9, 4, 2)), detail);
  V core = norm(v3(-0.82f, 0.30f, -0.48f));
  core = norm(sub(core, mul(n0, dot(core, n0))));
  float c = exp((dot(d, core) - 1) * 5.5f);
  float star = wide * (0.25f + 1.5f * smooth(0.35f, 0.75f, cl)) * (0.55f + 0.9f * fine) * (0.35f + 2.4f * c) + thin * 0.5f * smooth(0.45f, 0.8f, fine);
  V col = v3(0.0016f, 0.0021f, 0.0042f);
  V warm = v3(1.0f, 0.83f, 0.62f), cool = v3(0.55f, 0.66f, 0.95f);
  col = add(col, mul(add(mul(warm, 0.35f + 0.65f * c), mul(cool, 0.65f * (1 - c))), star * 0.030f));
  /* dust lanes of that galaxy */
  float lane = smooth(0.46f, 0.70f, fbm(add(mul(w, 9.0f), v3(1, 2, 3)), detail)) * exp(-s * s / 0.008f) * 3.2f
             + smooth(0.55f, 0.78f, fbm(add(mul(w, 3.6f), v3(21, 2, 3)), detail)) * exp(-s * s / 0.05f) * 1.4f;
  col = v3(col.x * exp(-lane * 0.75f), col.y * exp(-lane * 0.95f), col.z * exp(-lane * 1.15f));
  /* the faintest veil of gas over the whole sphere, so that no part is empty black */
  float veil = smooth(0.50f, 0.85f, fbm(add(mul(w, 2.7f), v3(55, 1, 2)), detail)) * fbm(mul(w, 11.0f), detail);
  float which = smooth(0.42f, 0.60f, fbm(add(mul(d, 1.6f), v3(7, 70, 2)), 4));
  col = add(col, mul(v3(0.020f + 0.012f * (1 - which), 0.0075f + 0.009f * which, 0.012f + 0.016f * which), veil));
  return col;
}
/* an old supernova shell: thin crumpled sheets, red and blue-green, seen edge on as threads */
static V remnant(V d, float t) {
  V c = mul(dirv(-58 * 0.01745f, -30 * 0.01745f), 0.9f);
  V q = sub(mul(d, t), c);
  float rr = len(q);
  if (rr > 0.42f || rr < 0.16f) return v3(0, 0, 0);
  V w = warp(q, 7.0f, 0.09f);
  float sh = exp(-powf((len(w) - 0.29f) / 0.012f, 2));
  if (sh < 0.02f) return v3(0, 0, 0);
  float f = ridged(mul(w, 17.0f), 6), g = ridged(add(mul(w, 17.0f), v3(0.35f, 0.2f, 0.1f)), 6);
  float part = smooth(0.42f, 0.70f, fbm(add(mul(w, 4.0f), v3(9, 9, 9)), 4));
  float a = powf(smooth(0.62f, 0.93f, f), 3) * part * sh, b = powf(smooth(0.62f, 0.93f, g), 3) * (1.0f - 0.6f * part) * sh;
  return add(mul(v3(1.0f, 0.16f, 0.16f), a * 9.0f), mul(v3(0.10f, 0.70f, 0.72f), b * 7.0f));
}

/* ---- dust columns and small dark knots in front of the first hollow ----
   They lie infinitely far like the rest, so they are worked out in the plane of the sky round that place: a ragged outline,
   a thin bright skin on the side that faces the cluster, and the gas boiling off that side. */
typedef struct { float bx, by, tx, ty, r, bend, deep; } Col;
#define NC 12
static const Col COL[NC] = {
  /* the three tall ones */
  {-0.30f, -0.50f, -0.135f, -0.085f, 0.050f, 0.040f, 1.0f}, {-0.07f, -0.55f, -0.025f, -0.205f, 0.038f, -0.030f, 1.0f}, {-0.50f, -0.36f, -0.285f, -0.105f, 0.033f, 0.030f, 0.9f},
  /* lesser ones round the wall */
  {0.33f, -0.47f, 0.215f, -0.235f, 0.030f, -0.020f, 0.95f}, {0.52f, -0.22f, 0.330f, -0.105f, 0.022f, 0.018f, 0.8f}, {0.53f, 0.20f, 0.385f, 0.150f, 0.014f, -0.008f, 0.7f},
  {-0.55f, 0.05f, -0.385f, 0.055f, 0.017f, 0.012f, 0.7f}, {0.17f, -0.55f, 0.115f, -0.385f, 0.020f, 0.012f, 0.9f}, {-0.22f, -0.56f, -0.200f, -0.400f, 0.018f, -0.010f, 0.9f},
  /* torn-off knots */
  {0.175f, 0.020f, 0.150f, 0.030f, 0.006f, 0.0f, 0.9f}, {0.105f, -0.115f, 0.085f, -0.090f, 0.0085f, 0.003f, 0.95f}, {-0.165f, 0.115f, -0.150f, 0.100f, 0.0045f, 0.0f, 0.8f}};
static const float STARX = 0.012f, STARY = 0.045f;
static float outline(float x, float y, V d, float *which) {
  /* the sky is crumpled before the shape is measured: that tears the edges */
  float wx = (fbm(mul(d, 17.0f), 4) - 0.5f) * 0.095f + (fbm(add(mul(d, 52.0f), v3(3, 3, 3)), 3) - 0.5f) * 0.020f;
  float wy = (fbm(add(mul(d, 17.0f), v3(11, 5, 2)), 4) - 0.5f) * 0.095f + (fbm(add(mul(d, 52.0f), v3(8, 1, 6)), 3) - 0.5f) * 0.020f;
  x += wx; y += wy;
  float best = 1e3f;
  for (int i = 0; i < NC; i++) {
    const Col *c = &COL[i];
    float ax = c->tx - c->bx, ay = c->ty - c->by, L = sqrtf(ax * ax + ay * ay);
    float px = x - c->bx, py = y - c->by;
    float k = clampf((px * ax + py * ay) / (L * L), 0, 1);
    float bow = c->bend * sinf(3.14159f * k) + 0.45f * c->bend * sinf(8.6f * k);
    float qx = px - ax * k + ay / L * bow, qy = py - ay * k - ax / L * bow;
    float rad = c->r * (1.85f - 1.35f * k + 0.62f * smooth(0.70f, 0.90f, k) - 0.30f * smooth(0.93f, 1.0f, k));
    float sd = sqrtf(qx * qx + qy * qy) - rad;
    if (sd < best) { best = sd; *which = c->deep; }
  }
  /* the dark cloud they rise from: below a ragged shore line */
  {
    float shore = -0.47f - 0.40f * x * x + 0.07f * sinf(7.0f * x + 1.0f) + 0.11f * (fbm(v3(x * 6.0f, 2.2f, 0.7f), 4) - 0.5f);
    float sd = (y - shore) * 0.9f;
    /* smooth union with the columns */
    float h = clampf(0.5f + 0.5f * (best - sd) / 0.07f, 0, 1);
    float u = best + (sd - best) * h - 0.07f * h * (1 - h);
    if (sd < best) *which = 0.9f;
    best = u;
  }
  return best;
}
static V columns(V d, V behind) {
  Region *r = &REG[0];
  V f = norm(r->c), rt = norm(crs(f, v3(0, 1, 0))), up = crs(rt, f);
  float z = dot(d, f);
  if (z < 0.60f) return behind;
  float x = dot(d, rt) / z, y = dot(d, up) / z;
  float which = 1, w2;
  float sd = outline(x, y, d, &which);
  if (sd > 0.075f) return behind;
  V plain = behind; /* away from the hollow the cloud thins to nothing */
  float keep = smooth(0.66f, 0.87f, z);
  float e = 0.0016f;
  float gx = outline(x + e, y, norm(add(d, mul(rt, e))), &w2) - sd, gy = outline(x, y + e, norm(add(d, mul(up, e))), &w2) - sd;
  float gl = sqrtf(gx * gx + gy * gy) + 1e-9f;
  float lx = STARX - x, ly = STARY - y, ll = sqrtf(lx * lx + ly * ly) + 1e-6f;
  float facing = (gx * lx + gy * ly) / (gl * ll);
  float face = smooth(-0.15f, 0.95f, facing), near = 1.0f / (1.0f + ll * ll / 0.09f);
  float cov = smooth(0.0035f, -0.0045f, sd) * (0.55f + 0.45f * which);
  /* body: brown-black, a little of the glow behind it coming through the thin parts, faint mottling */
  float thick = smooth(0.0f, -0.030f, sd);
  float mot = fbm(mul(d, 45.0f), 5), fine = fbm(add(mul(d, 130.0f), v3(2, 9, 4)), 3);
  V body = add(v3(0.0040f, 0.0022f, 0.0019f), mul(v3(0.030f, 0.012f, 0.007f), smooth(0.45f, 0.75f, mot) * (0.3f + fine) * (0.35f + near)));
  body = add(body, v3(behind.x * 0.20f * (1 - thick), behind.y * 0.15f * (1 - thick), behind.z * 0.12f * (1 - thick)));
  /* folds of the cloud nearer to us: ridge behind ridge, each with a fainter skin */
  if (cov > 0) {
    for (int j = 0; j < 2; j++) {
      float line = (j ? -0.70f : -0.575f) - 0.22f * x * x + 0.050f * sinf((j ? 4.0f : 5.3f) * x + 3.1f * j + 2.0f) + 0.24f * (fbm(add(mul(d, 9.0f + 3 * j), v3(j * 7.0f, 1, 4)), 5) - 0.5f)
                 + 0.060f * (fbm(add(mul(d, 33.0f), v3(2, j * 5.0f, 8)), 4) - 0.5f);
      float t = line - y;
      float behind_ = smooth(0.0f, 0.10f, -t) * (1 - smooth(0.10f, 0.22f, -t));
      body = mul(body, 1 - 0.55f * behind_ * smooth(0.0f, 0.02f, -t));
      if (t > 0) body = mul(body, 0.55f + 0.45f * exp(-t / 0.05f));
      float ridge = exp(-powf(t / 0.0065f, 2)) + 0.35f * exp(-fabsf(t) / 0.022f) * smooth(0.0f, 0.01f, t);
      body = add(body, mul(v3(0.55f, 0.27f, 0.12f), ridge * (j ? 0.10f : 0.22f) * (0.2f + 1.6f * powf(fbm(add(mul(d, 60.0f), v3(j, 5, 2)), 4), 2))));
    }
  }
  V out = add(mul(behind, 1 - cov), mul(body, cov));
  /* the skin: thin and bright where the starlight strikes, frayed into bright threads */
  float thread = 0.55f + 1.3f * powf(ridged(add(mul(d, 60.0f), v3(1, 2, 3)), 3), 2);
  float skin = exp(-powf((sd + 0.0035f) / 0.0050f, 2)) + 0.42f * exp(-powf((sd + 0.017f) / 0.014f, 2)) * smooth(0.40f, 0.72f, mot);
  V gold = v3(1.0f, 0.60f, 0.27f), pale = v3(0.95f, 0.90f, 0.72f);
  V rim = add(mul(gold, 1 - near), mul(pale, near));
  which *= y < -0.40f ? 0.55f + 0.45f * smooth(-0.55f, -0.40f, y) : 1;
  out = add(out, mul(rim, skin * powf(face, 1.4f) * thread * (0.30f + near) * 0.80f * which));
  /* gas streaming off, combed away from the cluster */
  float ang = atan2f(y - STARY, x - STARX);
  float comb = fbm(v3(ang * 46.0f, ll * 9.0f, which * 7.0f), 5);
  float halo = exp(-(sd > 0 ? sd : 0) / 0.016f) * smooth(-0.004f, 0.004f, sd) * face * face * smooth(0.42f, 0.78f, comb);
  out = add(out, mul(v3(0.20f, 0.66f, 0.70f), halo * (0.2f + near) * 0.42f));
  return add(mul(plain, 1 - keep), mul(out, keep));
}

/* one ray: light gathered from here to the far end */
static V march(V d, float jitter, int detail) {
  V out = v3(0, 0, 0), tr = v3(1, 1, 1);
  float t = 0.18f + 0.004f * jitter;
  while (t < 1.45f) {
    V p = mul(d, t);
    float step = 0.0065f;
    int near = 0;
    for (int i = 0; i < 3; i++) if (len(sub(p, REG[i].c)) < REG[i].R * 2.1f) near = 1;
    int lanes = t < 0.56f;
    int rem = t > 0.55f && t < 1.25f && dot(d, dirv(-58 * 0.01745f, -30 * 0.01745f)) > 0.80f;
    if (!near && !lanes && !rem) { t += 0.02f; continue; }
    if (!near) step = rem ? 0.005f : 0.010f;
    float g, dd; density(p, detail, &g, &dd);
    if (g > 0.6f || dd > 2.0f) step *= 0.5f;
    V em = v3(0, 0, 0);
    if (near && (g > 1e-3f || dd > 1e-3f)) for (int i = 0; i < 3; i++) {
      Region *r = &REG[i];
      V q = sub(r->c, p);
      float dist = len(q);
      if (dist > r->R * 2.1f) continue;
      float lit = lit_at(i, p);
      /* close to the front, look again with the full detail of the gas: that draws the thin bright rims */
      if (g > 0.04f && lit > 0.004f) {
        V s = mul(q, 1.0f / (dist + 1e-6f));
        float used = 0, hs = 0.0045f;
        for (int k = 1; k <= 5; k++) { float g2, d2; density(add(p, mul(s, hs * (k - 0.5f))), detail > 5 ? 5 : detail, &g2, &d2); used += (g2 * g2 + 0.05f * d2) * hs; }
        lit *= exp(-used * 75.0f / r->hot);
        float front = lit * (1 - lit) * 4.0f;
        float gf = g < 1.6f ? g : 1.6f;
        em = add(em, mul(v3(1.0f, 0.38f, 0.22f), powf(front, 4) * (gf * gf * 1.7f + gf * 1.2f) * r->hot * (r->blue ? 0.25f : 1)));
      }
      /* close to the stars the gas is ionised twice and glows blue-green; further out hydrogen's red */
      float inner = smooth(1.30f, 0.55f, dist / r->R + (fbm(mul(p, 11.0f), 4) - 0.5f) * 0.9f);
      float o3 = inner * r->oiii;
      V line = add(mul(v3(1.0f, 0.16f, 0.24f), 1 - o3), mul(v3(0.09f, 0.62f, 0.66f), o3));
      float gg = g < 2.4f ? g : 2.4f;
      em = add(em, mul(line, lit * (gg * gg * 8.0f + gg * 1.6f) * r->hot));
      /* the tenuous gas that fills the hollow */
      float fill = smooth(1.15f, 0.15f, dist / r->R) * (0.22f + smooth(0.40f, 0.75f, fbm(add(mul(p, 8.0f / (r->R / 0.3f)), v3(2, 4, 8)), 5)));
      em = add(em, mul(line, lit * fill * fill * 2.6f * r->hot * r->gas * (0.25f + 2.4f * powf(ridged(add(mul(p, 17.0f / (r->R / 0.3f)), v3(5, 6, 7)), 5), 2))));
      /* dust near the stars scatters their blue light */
      float fall = 1.0f / (1.0f + powf(dist / (r->R * (r->blue ? 0.85f : 0.35f)), 2));
      float scat = (r->blue ? 1.0f : 0.16f) * fall * (0.25f + 0.75f * lit_at(i, p));
      em = add(em, mul(v3(0.25f, 0.43f, 0.95f), scat * (dd < 3 ? dd : 3) * (r->blue ? 1.5f : 0.8f)));
      /* the flanks of the dark columns catch a warm glow */
      em = add(em, mul(v3(0.50f, 0.22f, 0.10f), lit * (dd < 6 ? dd : 6) * 0.055f * r->hot));
    }
    if (rem) em = add(em, remnant(d, t));
    float ext = dd * step * 9.0f;
    out = add(out, v3(tr.x * em.x * step, tr.y * em.y * step, tr.z * em.z * step));
    tr = v3(tr.x * exp(-ext * 0.78f), tr.y * exp(-ext * 1.0f), tr.z * exp(-ext * 1.28f));
    t += step;
    if (tr.x < 0.004f) break;
  }
  V bg = backdrop(d, detail + 1);
  return columns(d, add(out, v3(bg.x * tr.x, bg.y * tr.y, bg.z * tr.z)));
}

/* how much the dust dims a star at distance t (visual magnitudes' worth of optical depth) */
static float depth_to(V d, float t) {
  float tau = 0, h = 0.008f;
  for (float s = 0.18f; s < t && s < 1.45f; s += h) { float g, dd; density(mul(d, s), 4, &g, &dd); tau += dd * h * 9.0f; if (tau > 12) break; }
  return tau;
}

static FILE *sf;
static uint32_t nstar = 0;
static void put_star(V d, float mag, float bv) {
  float ra = atan2f(-d.z, d.x) * 57.2957795f; if (ra < 0) ra += 360;
  float dec = asinf(clampf(d.y, -1, 1)) * 57.2957795f;
  int16_t r[4] = {(int16_t)lrintf((ra - 180) * 100), (int16_t)lrintf(dec * 100), (int16_t)lrintf(mag * 1000), (int16_t)lrintf(clampf(bv, -0.4f, 2.2f) * 1000)};
  fwrite(r, 2, 4, sf); nstar++;
}
static V anydir(void) { float y = rnd() * 2 - 1, a = rnd() * 6.2831853f, s = sqrtf(1 - y * y); return v3(s * cosf(a), y, s * sinf(a)); }
static float gauss_(void) { return sqrtf(-2 * logf(rnd() + 1e-7f)) * cosf(6.2831853f * rnd()); }
/* magnitude from a power law: how many stars are brighter than m grows as 10^(slope m) */
static float magn(float bright, float faint, float slope) { float a = powf(10, slope * bright), b = powf(10, slope * faint); return log10f(a + rnd() * (b - a)) / slope; }
static void stars(void) {
  /* field stars, more along the far galaxy's band */
  V n0 = norm(v3(0.45f, 0.82f, -0.30f));
  for (int i = 0; i < 52000; i++) {
    V d = anydir();
    if (i > 16000) { d = norm(sub(d, mul(n0, dot(d, n0) * (0.55f + 0.42f * rnd())))); }
    float m = magn(1.0f, 8.6f, 0.46f), t = 0.2f + 1.3f * sqrtf(rnd());
    float tau = depth_to(d, t);
    float k = rnd(), bv = k < 0.12f ? -0.2f + 0.2f * rnd() : k < 0.62f ? 0.3f + 0.5f * rnd() : 0.8f + 0.8f * rnd();
    m += 1.086f * tau * 0.8f;
    if (m < 9.5f) put_star(d, m, bv + tau * 0.32f);
  }
  /* the clusters: a tight knot of hot blue stars, a looser crowd round it, young red ones still in the dust */
  for (int i = 0; i < 3; i++) {
    Region *r = &REG[i];
    int core = i == 0 ? 520 : i == 1 ? 260 : 130;
    for (int k = 0; k < core + 900; k++) {
      int in = k < core;
      float spread = in ? r->R * 0.11f : r->R * (k % 3 ? 0.42f : 0.9f);
      V p = add(r->c, v3(gauss_() * spread, gauss_() * spread * 0.8f, gauss_() * spread));
      V d = norm(p);
      float tau = depth_to(d, len(p));
      float m = in ? magn(1.2f, 8.4f, 0.34f) : magn(3.5f, 9.0f, 0.45f);
      float bv = in ? -0.30f + 0.3f * rnd() : (rnd() < 0.55f ? -0.15f + 0.4f * rnd() : 0.9f + 0.9f * rnd());
      m += 1.086f * tau * 0.6f;
      if (m < 9.5f) put_star(d, m, bv + tau * 0.28f);
    }
  }
  /* the few great stars that light each place */
  const float big[9][5] = {{0, 0.004f, -0.003f, -0.5f, -0.28f}, {0, -0.012f, 0.006f, 0.6f, -0.25f}, {0, 0.010f, 0.012f, 1.3f, -0.22f}, {0, -0.004f, -0.016f, 2.0f, -0.2f}, {0, 0.055f, -0.03f, 2.2f, 1.6f},
    {1, 0.0f, 0.0f, 1.1f, -0.2f}, {1, 0.02f, -0.01f, 2.2f, -0.18f}, {2, 0.0f, 0.0f, 0.8f, -0.12f}, {2, -0.025f, 0.018f, 1.9f, -0.08f}};
  for (int i = 0; i < 9; i++) { Region *r = &REG[(int)big[i][0]]; put_star(norm(add(r->c, v3(big[i][1], big[i][2], 0))), big[i][3], big[i][4]); }
}

int main(int argc, char **argv) {
  if (argc < 4) { fprintf(stderr, "usage: width out.raw stars.bin\n"); return 1; }
  int W = atoi(argv[1]), H = W / 2;
  for (int i = 0; i < NT * NT * NT; i++) lat[i] = rnd();
  places();
  light_grid();
  float *pic = calloc((size_t)3 * W * H, sizeof(float));
  float cone = argc > 4 ? (float)atof(argv[4]) : -2; /* while working on it: only the pixels round the front */
  int detail = W >= 3000 ? 7 : W >= 1500 ? 6 : 5;
#pragma omp parallel for schedule(dynamic, 1)
  for (int j = 0; j < H; j++) {
    float dec = (0.5f - (j + 0.5f) / H) * 3.14159265f;
    for (int i = 0; i < W; i++) {
      float az = ((i + 0.5f) / W - 0.5f) * 6.2831853f;
      V d = v3(cosf(dec) * cosf(az), sinf(dec), cosf(dec) * sinf(az));
      if (d.z < cone) continue;
      float jit = fmodf(52.9829189f * fmodf(i * 0.06711056f + j * 0.00583715f, 1.0f), 1.0f);
      V c = march(d, jit, detail);
      pic[3 * (j * W + i)] = c.x; pic[3 * (j * W + i) + 1] = c.y; pic[3 * (j * W + i) + 2] = c.z;
    }
    if (j % 64 == 0) fprintf(stderr, "row %d/%d\n", j, H);
  }
  FILE *f = fopen(argv[2], "wb");
  fwrite(pic, sizeof(float), (size_t)3 * W * H, f);
  fclose(f);
  sf = fopen(argv[3], "wb");
  fwrite("SKYF", 1, 4, sf);
  fwrite(&nstar, 4, 1, sf);
  seed = 9157u;
  stars();
  fseek(sf, 4, SEEK_SET);
  fwrite(&nstar, 4, 1, sf);
  fclose(sf);
  fprintf(stderr, "%u stars\n", nstar);
  return 0;
}
