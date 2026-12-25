// Distance fields of triangles on a grid, points found in a flat net of triangles, the nearest place on a mesh.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define MN(a,b) ((a)<(b)?(a):(b))
#define MX(a,b) ((a)>(b)?(a):(b))
static inline float dot(const float *a, const float *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
static float near_(const float *p, const float *a, const float *b, const float *c, float *bc) { // Ericson, Real-Time Collision Detection: nearest point of a triangle, its weights
  float ab[3], ac[3], ap[3], bp[3], cp[3]; for (int i = 0; i < 3; i++) { ab[i] = b[i] - a[i]; ac[i] = c[i] - a[i]; ap[i] = p[i] - a[i]; bp[i] = p[i] - b[i]; cp[i] = p[i] - c[i]; }
  float d1 = dot(ab, ap), d2 = dot(ac, ap), d3 = dot(ab, bp), d4 = dot(ac, bp), d5 = dot(ab, cp), d6 = dot(ac, cp), u, v, w, va = d3 * d6 - d5 * d4, vb = d5 * d2 - d1 * d6, vc = d1 * d4 - d3 * d2;
  if (d1 <= 0 && d2 <= 0) { u = 1; v = w = 0; } else if (d3 >= 0 && d4 <= d3) { v = 1; u = w = 0; } else if (d6 >= 0 && d5 <= d6) { w = 1; u = v = 0; }
  else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); u = 1 - v; w = 0; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { w = d2 / (d2 - d6); u = 1 - w; v = 0; } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1 - w; u = 0; }
  else { float s = 1 / (va + vb + vc); v = vb * s; w = vc * s; u = 1 - v - w; }
  bc[0] = u; bc[1] = v; bc[2] = w; float q[3]; for (int i = 0; i < 3; i++) q[i] = u * a[i] + v * b[i] + w * c[i] - p[i]; return dot(q, q);
}
/* D: distance without sign, at first the width of the band everywhere; T: number of the nearest triangle */
void band(int nt, const int *F, const float *P, const int *G, const float *o, float h, float width, float *D, int *T) {
  for (int t = 0; t < nt; t++) {
    const float *a = P + 3 * F[3 * t], *b = P + 3 * F[3 * t + 1], *c = P + 3 * F[3 * t + 2]; int lo[3], hi[3]; for (int k = 0; k < 3; k++) { lo[k] = MX(0, (int)ceilf((MN(a[k], MN(b[k], c[k])) - width - o[k]) / h)); hi[k] = MN(G[k] - 1, (int)floorf((MX(a[k], MX(b[k], c[k])) + width - o[k]) / h)); }
    for (int z = lo[2]; z <= hi[2]; z++) for (int y = lo[1]; y <= hi[1]; y++) for (int x = lo[0]; x <= hi[0]; x++) {
      float p[3] = { o[0] + x * h, o[1] + y * h, o[2] + z * h }, bc[3]; size_t i = ((size_t)z * G[1] + y) * G[0] + x; float d = near_(p, a, b, c, bc); if (d < D[i] * D[i]) { D[i] = sqrtf(d); if (T) T[i] = t; }
    }
  }
}
typedef struct { int nx, ny, nz, *head, *next, *tri; float o[3], h; } Cells;
/* nearest place on a mesh for many points: triangle, weights, distance; cells of size h, searched in growing shells up to far */
void nearest(int nt, const int *F, const float *P, int nq, const float *Q, float h, float far_, int *T, float *B, float *D) {
  float lo[3] = { 1e9, 1e9, 1e9 }, hi[3] = { -1e9, -1e9, -1e9 }; for (int t = 0; t < 3 * nt; t++) for (int k = 0; k < 3; k++) { lo[k] = MN(lo[k], P[3 * F[t] + k]); hi[k] = MX(hi[k], P[3 * F[t] + k]); }
  int G[3]; for (int k = 0; k < 3; k++) G[k] = (int)((hi[k] - lo[k]) / h) + 1; size_t nc = (size_t)G[0] * G[1] * G[2]; int *head = malloc(4 * nc), cap = nt * 4, m = 0, *next = malloc(4 * (size_t)cap), *tri = malloc(4 * (size_t)cap); memset(head, 255, 4 * nc);
  for (int t = 0; t < nt; t++) { int a[3], b[3]; for (int k = 0; k < 3; k++) { float p = P[3 * F[3 * t] + k], q = P[3 * F[3 * t + 1] + k], r = P[3 * F[3 * t + 2] + k]; a[k] = (int)((MN(p, MN(q, r)) - lo[k]) / h); b[k] = (int)((MX(p, MX(q, r)) - lo[k]) / h); }
    for (int z = a[2]; z <= b[2]; z++) for (int y = a[1]; y <= b[1]; y++) for (int x = a[0]; x <= b[0]; x++) { size_t c = ((size_t)z * G[1] + y) * G[0] + x; if (m == cap) { cap *= 2; next = realloc(next, 4 * (size_t)cap); tri = realloc(tri, 4 * (size_t)cap); } tri[m] = t; next[m] = head[c]; head[c] = m++; } }
  for (int i = 0; i < nq; i++) {
    const float *q = Q + 3 * i; int c[3]; for (int k = 0; k < 3; k++) c[k] = (int)floorf((q[k] - lo[k]) / h); float best = far_ * far_; T[i] = -1; int top = (int)(far_ / h) + 1;
    for (int k = 0; k < 3; k++) top = MX(top, 0);
    for (int s = 0; s <= top; s++) {
      if (s > 1 && (s - 1) * h > sqrtf(best)) break;
      for (int z = c[2] - s; z <= c[2] + s; z++) { if (z < 0 || z >= G[2]) continue; for (int y = c[1] - s; y <= c[1] + s; y++) { if (y < 0 || y >= G[1]) continue; int edge = z == c[2] - s || z == c[2] + s || y == c[1] - s || y == c[1] + s; for (int x = c[0] - s; x <= c[0] + s; x += edge ? 1 : MX(1, 2 * s)) { if (x < 0 || x >= G[0]) continue;
        for (int e = head[((size_t)z * G[1] + y) * G[0] + x]; e >= 0; e = next[e]) { int t = tri[e]; float bc[3], d = near_(q, P + 3 * F[3 * t], P + 3 * F[3 * t + 1], P + 3 * F[3 * t + 2], bc); if (d < best) { best = d; T[i] = t; memcpy(B + 3 * i, bc, 12); } } } } }
    }
    D[i] = sqrtf(best);
  }
  free(head); free(next); free(tri);
}
/* flat: in which triangle of a net each point lies; outside: the nearest one, weights not cut off (T gets -1 - triangle) */
void inside(int nt, const int *F, const float *U, int nq, const float *Q, float h, int *T, float *B) {
  float lo[2] = { 1e9, 1e9 }, hi[2] = { -1e9, -1e9 }; for (int t = 0; t < 3 * nt; t++) for (int k = 0; k < 2; k++) { lo[k] = MN(lo[k], U[2 * F[t] + k]); hi[k] = MX(hi[k], U[2 * F[t] + k]); }
  int G[2]; for (int k = 0; k < 2; k++) G[k] = (int)((hi[k] - lo[k]) / h) + 1; int nc = G[0] * G[1], *head = malloc(4 * nc), cap = nt * 4, m = 0, *next = malloc(4 * (size_t)cap), *tri = malloc(4 * (size_t)cap); memset(head, 255, 4 * nc);
  for (int t = 0; t < nt; t++) { int a[2], b[2]; for (int k = 0; k < 2; k++) { float p = U[2 * F[3 * t] + k], q = U[2 * F[3 * t + 1] + k], r = U[2 * F[3 * t + 2] + k]; a[k] = (int)((MN(p, MN(q, r)) - lo[k]) / h); b[k] = (int)((MX(p, MX(q, r)) - lo[k]) / h); }
    for (int y = a[1]; y <= b[1]; y++) for (int x = a[0]; x <= b[0]; x++) { int c = y * G[0] + x; if (m == cap) { cap *= 2; next = realloc(next, 4 * (size_t)cap); tri = realloc(tri, 4 * (size_t)cap); } tri[m] = t; next[m] = head[c]; head[c] = m++; } }
  for (int i = 0; i < nq; i++) {
    const float *q = Q + 2 * i; int cx = (int)floorf((q[0] - lo[0]) / h), cy = (int)floorf((q[1] - lo[1]) / h), found = 0; float best = -1e9f; T[i] = -1; B[3 * i] = 1; B[3 * i + 1] = B[3 * i + 2] = 0;
    for (int s = 0; s <= 400 && !found; s++) { // shells outwards until something is met
      int any = 0; for (int y = cy - s; y <= cy + s; y++) { if (y < 0 || y >= G[1]) continue; int edge = y == cy - s || y == cy + s; for (int x = cx - s; x <= cx + s; x += edge ? 1 : MX(1, 2 * s)) { if (x < 0 || x >= G[0]) continue;
        for (int e = head[y * G[0] + x]; e >= 0; e = next[e]) { int t = tri[e]; const float *a = U + 2 * F[3 * t], *b = U + 2 * F[3 * t + 1], *c = U + 2 * F[3 * t + 2]; float ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (fabsf(ar) < 1e-14f) continue; any = 1;
          float u = ((q[0] - a[0]) * (c[1] - a[1]) - (q[1] - a[1]) * (c[0] - a[0])) / ar, v = ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / ar, w = 1 - u - v, k = MN(w, MN(u, v)) * sqrtf(fabsf(ar)); if (k > best) { best = k; T[i] = t; B[3 * i] = w; B[3 * i + 1] = u; B[3 * i + 2] = v; } } } }
      if (best >= -1e-5f) { found = 1; } else if (any && s > 0) { found = 2; } }
    if (found == 2 && T[i] >= 0) T[i] = -2 - T[i];
  }
  free(head); free(next); free(tri);
}
