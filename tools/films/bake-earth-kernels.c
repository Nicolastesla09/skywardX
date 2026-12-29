/* SKY-227: the slow loops of bake-earth.py: smooth noise on the sphere and water running downhill. Built by the script itself. */
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
static int P[512];
void seed_noise(unsigned s) { for (int i = 0; i < 256; i++) P[i] = i; for (int i = 255; i > 0; i--) { s = s * 1664525u + 1013904223u; int j = (s >> 8) % (i + 1), t = P[i]; P[i] = P[j]; P[j] = t; } for (int i = 0; i < 256; i++) P[256 + i] = P[i]; }
static const float G[12][3] = {{1,1,0},{-1,1,0},{1,-1,0},{-1,-1,0},{1,0,1},{-1,0,1},{1,0,-1},{-1,0,-1},{0,1,1},{0,-1,1},{0,1,-1},{0,-1,-1}};
static float at(int i, int j, int k, float a, float b, float c) { const float *g = G[P[P[P[i & 255] + (j & 255)] + (k & 255)] % 12]; return g[0]*a + g[1]*b + g[2]*c; }
static float nz(float x, float y, float z) {
  int X = (int)floorf(x), Y = (int)floorf(y), Z = (int)floorf(z); float fx = x - X, fy = y - Y, fz = z - Z;
  float u = fx*fx*fx*(fx*(fx*6-15)+10), v = fy*fy*fy*(fy*(fy*6-15)+10), w = fz*fz*fz*(fz*(fz*6-15)+10);
#define L(a,b,f) ((a)+((b)-(a))*(f))
  return L(L(L(at(X,Y,Z,fx,fy,fz), at(X+1,Y,Z,fx-1,fy,fz), u), L(at(X,Y+1,Z,fx,fy-1,fz), at(X+1,Y+1,Z,fx-1,fy-1,fz), u), v),
           L(L(at(X,Y,Z+1,fx,fy,fz-1), at(X+1,Y,Z+1,fx-1,fy,fz-1), u), L(at(X,Y+1,Z+1,fx,fy-1,fz-1), at(X+1,Y+1,Z+1,fx-1,fy-1,fz-1), u), v), w);
}
/* points xyz[n*3] on the unit sphere; ridged = 0 plain sum, 1 sharp crests; result about -1..1 (ridged 0..1) */
void fbm(const float *xyz, long n, int oct, float freq, float gain, int ridged, float *out) {
  for (long i = 0; i < n; i++) { float a = 1, s = 0, t = 0, f = freq, prev = 1;
    for (int o = 0; o < oct; o++) { float v = nz(xyz[i*3]*f + o*17.3f, xyz[i*3+1]*f + o*5.1f, xyz[i*3+2]*f + o*11.7f);
      if (ridged) { v = 1.f - fabsf(v) * 1.4f; if (v < 0) v = 0; v *= v; s += a * v * prev; prev = v * 1.6f; if (prev > 1) prev = 1; } else s += a * v;
      t += a; a *= gain; f *= 2.03f; }
    out[i] = s / t; }
}
/* priority flood (so that every place drains to the sea), then rain carried downhill; area in cells weighted by cos latitude */
typedef struct { float z; int i; } Node;
static void push(Node *h, long *n, float z, int i) { long k = (*n)++; while (k) { long p = (k - 1) >> 1; if (h[p].z <= z) break; h[k] = h[p]; k = p; } h[k].z = z; h[k].i = i; }
static Node pop(Node *h, long *n) { Node r = h[0], last = h[--(*n)]; long k = 0; for (;;) { long c = 2*k + 1; if (c >= *n) break; if (c + 1 < *n && h[c+1].z < h[c].z) c++; if (h[c].z >= last.z) break; h[k] = h[c]; k = c; } h[k] = last; return r; }
void flow(const float *z, const float *rain, int W, int H, float sea, float *area) {
  long N = (long)W * H, nh = 0, no = 0; Node *heap = malloc(sizeof(Node) * N); int *order = malloc(sizeof(int) * N), *to = malloc(sizeof(int) * N); uint8_t *seen = calloc(N, 1);
  for (long i = 0; i < N; i++) { to[i] = -1; area[i] = rain[i]; if (z[i] <= sea) { seen[i] = 1; push(heap, &nh, z[i], (int)i); } }
  if (!nh) { seen[0] = 1; push(heap, &nh, z[0], 0); }
  while (nh) { Node c = pop(heap, &nh); order[no++] = c.i; int x = c.i % W, y = c.i / W;
    for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; int yy = y + dy; if (yy < 0 || yy >= H) continue; int j = yy * W + (x + dx + W) % W; if (seen[j]) continue; seen[j] = 1; to[j] = c.i; float zz = z[j] > c.z ? z[j] : c.z + 1e-5f; push(heap, &nh, zz, j); } }
  for (long k = no - 1; k >= 0; k--) { int i = order[k]; if (to[i] >= 0) area[to[i]] += area[i]; }
  free(heap); free(order); free(to); free(seen);
}
