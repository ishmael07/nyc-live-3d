// The cloth itself: position based dynamics with many small steps (Macklin et al., XPBD). Woven stuff (warp, weft, shear per triangle), bending with a pressed-in rest angle, layers that lie on each other,
// seams and ties, air in quilted chambers, friction on the body (distance field, two poses blended) and on itself. Metres, seconds, kilogrammes.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define MN(a,b) ((a)<(b)?(a):(b))
#define MX(a,b) ((a)>(b)?(a):(b))
typedef struct {
  int n, nt, nb, ns, nl, np; float *x, *v, *w;
  int *tri; float *dm, *kt, *air;                 // dm: rest shape (4), kt: stiffness times area for warp, weft, shear; air: pressure (Pa)
  int *bend; float *rest, *kb;                    // two wings, then the hinge; rest angle; stiffness
  int *pair; float *len, *kp; int *mode;          // ties: 0 keeps the length, 1 pulls only, -1 pushes only
  int *lay; float *bar, *gap, *kl;                // point i above triangle a b c at weights bar; gap: least, greatest height above it; kl: pull down, hold along
  int *pin; float *goal, *kg;
  int gx, gy, gz; float go[3], gh; const float *ga, *gb; float *thick; float mu;    // body: grid of distances in two poses
  float *rad; int *nbo, *nbi; float mus;          // self contact: radius per point, neighbours to leave out
  float g[3], damp; int npair; double worst;
} Cloth;
static inline float dot(const float *a, const float *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
static inline void sub(const float *a, const float *b, float *c) { c[0] = a[0] - b[0]; c[1] = a[1] - b[1]; c[2] = a[2] - b[2]; }
static inline void cross(const float *a, const float *b, float *c) { c[0] = a[1] * b[2] - a[2] * b[1]; c[1] = a[2] * b[0] - a[0] * b[2]; c[2] = a[0] * b[1] - a[1] * b[0]; }
static inline void add(float *x, float k, const float *d) { x[0] += k * d[0]; x[1] += k * d[1]; x[2] += k * d[2]; }

static int field(const Cloth *c, float s, const float *x, float *d, float *n) { // distance to the body and the way out
  float f[3]; int i[3]; const int G[3] = { c->gx, c->gy, c->gz }; for (int k = 0; k < 3; k++) { float q = (x[k] - c->go[k]) / c->gh; i[k] = (int)floorf(q); if (i[k] < 0 || i[k] >= G[k] - 1) return 0; f[k] = q - i[k]; }
  int o = (i[2] * c->gy + i[1]) * c->gx + i[0], X = 1, Y = c->gx, Z = c->gx * c->gy; float v[8]; for (int k = 0; k < 8; k++) { int q = o + (k & 1 ? X : 0) + (k & 2 ? Y : 0) + (k & 4 ? Z : 0); v[k] = c->ga[q] + s * (c->gb[q] - c->ga[q]); }
  float a = v[0] + f[0] * (v[1] - v[0]), b = v[2] + f[0] * (v[3] - v[2]), e = v[4] + f[0] * (v[5] - v[4]), g = v[6] + f[0] * (v[7] - v[6]), p = a + f[1] * (b - a), q = e + f[1] * (g - e); *d = p + f[2] * (q - p);
  n[2] = q - p; n[1] = (b - a) * (1 - f[2]) + (g - e) * f[2]; n[0] = ((v[1] - v[0]) * (1 - f[1]) + (v[3] - v[2]) * f[1]) * (1 - f[2]) + ((v[5] - v[4]) * (1 - f[1]) + (v[7] - v[6]) * f[1]) * f[2]; float l = dot(n, n); if (l < 1e-14f) return 0; l = 1 / sqrtf(l); n[0] *= l; n[1] *= l; n[2] *= l; return 1;
}
static inline void strain(float *a, float *b, float *c, float wa, float wb, float wc, const float *D, const float *k, float idt2) {
  float e[3], f[3], U[3], V[3], g1[3], g2[3], g0[3]; sub(b, a, e); sub(c, a, f); if (wa + wb + wc == 0) return;
  for (int i = 0; i < 3; i++) { U[i] = D[0] * e[i] + D[1] * f[i]; V[i] = D[2] * e[i] + D[3] * f[i]; }
  float lu = sqrtf(dot(U, U)) + 1e-9f, wu = wb * D[0] * D[0] + wc * D[1] * D[1] + wa * (D[0] + D[1]) * (D[0] + D[1]), L = -(lu - 1) / (wu + idt2 / k[0]) / lu; add(b, L * wb * D[0], U); add(c, L * wc * D[1], U); add(a, -L * wa * (D[0] + D[1]), U);
  sub(b, a, e); sub(c, a, f); for (int i = 0; i < 3; i++) V[i] = D[2] * e[i] + D[3] * f[i];
  float lv = sqrtf(dot(V, V)) + 1e-9f, wv = wb * D[2] * D[2] + wc * D[3] * D[3] + wa * (D[2] + D[3]) * (D[2] + D[3]); L = -(lv - 1) / (wv + idt2 / k[1]) / lv; add(b, L * wb * D[2], V); add(c, L * wc * D[3], V); add(a, -L * wa * (D[2] + D[3]), V);
  sub(b, a, e); sub(c, a, f); for (int i = 0; i < 3; i++) { U[i] = D[0] * e[i] + D[1] * f[i]; V[i] = D[2] * e[i] + D[3] * f[i]; }
  for (int i = 0; i < 3; i++) { g1[i] = D[0] * V[i] + D[2] * U[i]; g2[i] = D[1] * V[i] + D[3] * U[i]; g0[i] = -g1[i] - g2[i]; }
  L = -dot(U, V) / (wb * dot(g1, g1) + wc * dot(g2, g2) + wa * dot(g0, g0) + idt2 / k[2]); add(b, L * wb, g1); add(c, L * wc, g2); add(a, L * wa, g0);
}
static inline float angle(const float *p0, const float *p1, const float *p2, const float *p3, float G[4][3]) { // hinge p2 p3, wings p0 p1; 0 = flat
  float e[3], a[3], b[3], c[3], d[3], n1[3], n2[3], x[3]; sub(p3, p2, e); sub(p0, p2, a); sub(p0, p3, b); sub(p1, p2, c); sub(p1, p3, d); cross(a, b, n1); cross(d, c, n2); float q1 = dot(n1, n1), q2 = dot(n2, n2), l = sqrtf(dot(e, e)); if (q1 < 1e-18f || q2 < 1e-18f || l < 1e-7f) return 1e9f;
  for (int i = 0; i < 3; i++) { n1[i] /= q1; n2[i] /= q2; } float s0 = dot(b, e) / l, s1 = dot(d, e) / l, s2 = dot(a, e) / l, s3 = dot(c, e) / l;
  if (G) for (int i = 0; i < 3; i++) { G[0][i] = l * n1[i]; G[1][i] = l * n2[i]; G[2][i] = s0 * n1[i] + s1 * n2[i]; G[3][i] = -s2 * n1[i] - s3 * n2[i]; }
  cross(n1, n2, x); float k = sqrtf(q1 * q2); return atan2f(-dot(x, e) / l * k, dot(n1, n2) * k);
}
void angles(const float *x, int nb, const int *q, float *out) { for (int i = 0; i < nb; i++) out[i] = angle(x + 3 * q[4 * i], x + 3 * q[4 * i + 1], x + 3 * q[4 * i + 2], x + 3 * q[4 * i + 3], 0); }

static int contacts(const Cloth *c, float margin, int **out) { // pairs of points that may touch during this call, found in a hash of cells
  float R = 0; for (int i = 0; i < c->n; i++) R = MX(R, c->rad[i]); float h = 2 * R + margin; int H = 1; while (H < c->n * 2) H <<= 1; int *head = malloc(4 * H), *next = malloc(4 * c->n), cap = c->n * 8, m = 0, *P = malloc(8 * (size_t)cap); memset(head, 255, 4 * H);
#define KEY(a,b,d) (((a) * 73856093u ^ (b) * 19349663u ^ (d) * 83492791u) & (H - 1))
  for (int i = 0; i < c->n; i++) if (c->rad[i] > 0) { const float *x = c->x + 3 * i; uint32_t k = KEY((uint32_t)(int)floorf(x[0] / h), (uint32_t)(int)floorf(x[1] / h), (uint32_t)(int)floorf(x[2] / h)); next[i] = head[k]; head[k] = i; }
  for (int i = 0; i < c->n; i++) if (c->rad[i] > 0) {
    const float *x = c->x + 3 * i; int a = (int)floorf(x[0] / h), b = (int)floorf(x[1] / h), d = (int)floorf(x[2] / h); uint32_t done[27]; int nd = 0;
    for (int q = 0; q < 27; q++) {
      uint32_t k = KEY((uint32_t)(a + q % 3 - 1), (uint32_t)(b + q / 3 % 3 - 1), (uint32_t)(d + q / 9 - 1)); int seen = 0; for (int s = 0; s < nd; s++) seen |= done[s] == k; if (seen) continue; done[nd++] = k;
      for (int j = head[k]; j >= 0; j = next[j]) {
        if (j <= i) continue; float e[3]; sub(c->x + 3 * j, x, e); float r = c->rad[i] + c->rad[j] + margin; if (dot(e, e) > r * r) continue; int near = 0; for (int s = c->nbo[i]; s < c->nbo[i + 1]; s++) near |= c->nbi[s] == j; if (near) continue;
        if (m == cap) { cap *= 2; P = realloc(P, 8 * (size_t)cap); } P[2 * m] = i; P[2 * m + 1] = j; m++;
      }
    }
  }
  free(head); free(next); *out = P; return m;
}
/* steps small steps of dt; the body goes from pose s0 to s1 (0 = ga, 1 = gb) */
void run(Cloth *c, int steps, float dt, float s0, float s1) {
  int n = c->n, *P = 0, m = 0; float *x = c->x, *v = c->v, *w = c->w, *o = malloc(12 * (size_t)n), idt = 1 / dt, idt2 = idt * idt; if (c->rad) m = contacts(c, .006f, &P); c->npair = m;
  for (int st = 0; st < steps; st++) {
    float s = s0 + (s1 - s0) * (st + 1) / steps; if (c->rad && st && st % 24 == 0) { free(P); m = contacts(c, .006f, &P); }
    if (c->air) for (int t = 0; t < c->nt; t++) if (c->air[t] != 0) { // air pushes along the normal, a third to each corner
      const int *f = c->tri + 3 * t; float a[3], b[3], q[3]; sub(x + 3 * f[1], x + 3 * f[0], a); sub(x + 3 * f[2], x + 3 * f[0], b); cross(a, b, q); float k = c->air[t] / 6 * dt; for (int i = 0; i < 3; i++) add(v + 3 * f[i], k * w[f[i]], q); }
    float dm = MX(0.f, 1 - c->damp * dt); for (int i = 0; i < n; i++) if (w[i] > 0) { for (int k = 0; k < 3; k++) v[3 * i + k] = (v[3 * i + k] + c->g[k] * dt) * dm; float q = dot(v + 3 * i, v + 3 * i); if (q > 9) { q = 3 / sqrtf(q); v[3 * i] *= q; v[3 * i + 1] *= q; v[3 * i + 2] *= q; } }
    memcpy(o, x, 12 * (size_t)n); for (int i = 0; i < 3 * n; i++) x[i] += v[i] * dt;
    for (int q = 0; q < c->nt; q++) { int t = st & 1 ? c->nt - 1 - q : q; const int *f = c->tri + 3 * t; strain(x + 3 * f[0], x + 3 * f[1], x + 3 * f[2], w[f[0]], w[f[1]], w[f[2]], c->dm + 4 * t, c->kt + 3 * t, idt2); }
    for (int q = 0; q < c->nb; q++) { int t = st & 1 ? c->nb - 1 - q : q; const int *f = c->bend + 4 * t; if (c->kb[t] <= 0) continue; float G[4][3], a = angle(x + 3 * f[0], x + 3 * f[1], x + 3 * f[2], x + 3 * f[3], G); if (a > 1e8f) continue; a -= c->rest[t]; if (a > 3.14159265f) a -= 6.2831853f; else if (a < -3.14159265f) a += 6.2831853f;
      float W = 0; for (int i = 0; i < 4; i++) W += w[f[i]] * dot(G[i], G[i]); if (W < 1e-12f) continue; float L = -a / (W + idt2 / c->kb[t]); for (int i = 0; i < 4; i++) add(x + 3 * f[i], L * w[f[i]], G[i]); }
    for (int t = 0; t < c->ns; t++) { int i = c->pair[2 * t], j = c->pair[2 * t + 1]; float e[3]; sub(x + 3 * j, x + 3 * i, e); float l = sqrtf(dot(e, e)) + 1e-9f, C = l - c->len[t], W = w[i] + w[j]; if (W == 0 || (c->mode[t] > 0 && C < 0) || (c->mode[t] < 0 && C > 0)) continue; float L = C / (W + idt2 / c->kp[t]) / l; add(x + 3 * i, L * w[i], e); add(x + 3 * j, -L * w[j], e); }
    for (int t = 0; t < c->nl; t++) { // layers: the height above the triangle stays between two values, and it does not slide away
      const int *f = c->lay + 4 * t; const float *b = c->bar + 3 * t; float p[3], e1[3], e2[3], N[3], d[3]; for (int k = 0; k < 3; k++) p[k] = b[0] * x[3 * f[1] + k] + b[1] * x[3 * f[2] + k] + b[2] * x[3 * f[3] + k]; sub(x + 3 * f[2], x + 3 * f[1], e1); sub(x + 3 * f[3], x + 3 * f[1], e2); cross(e1, e2, N); float l = 1 / sqrtf(dot(N, N) + 1e-24f); N[0] *= l; N[1] *= l; N[2] *= l;
      sub(x + 3 * f[0], p, d); float h = dot(d, N), W = w[f[0]] + b[0] * b[0] * w[f[1]] + b[1] * b[1] * w[f[2]] + b[2] * b[2] * w[f[3]], C = 0, a = 0; if (W == 0) continue; if (h < c->gap[2 * t]) C = h - c->gap[2 * t]; else if (h > c->gap[2 * t + 1] && c->kl[2 * t] > 0) { C = h - c->gap[2 * t + 1]; a = idt2 / c->kl[2 * t]; }
      if (C != 0) { float L = -C / (W + a); add(x + 3 * f[0], L * w[f[0]], N); for (int k = 0; k < 3; k++) add(x + 3 * f[k + 1], -L * b[k] * w[f[k + 1]], N); }
      if (c->kl[2 * t + 1] > 0) { float T[3] = { d[0] - h * N[0], d[1] - h * N[1], d[2] - h * N[2] }, L = -1 / (W + idt2 / c->kl[2 * t + 1]); add(x + 3 * f[0], L * w[f[0]], T); for (int k = 0; k < 3; k++) add(x + 3 * f[k + 1], -L * b[k] * w[f[k + 1]], T); }
    }
    for (int t = 0; t < m; t++) { int i = P[2 * t], j = P[2 * t + 1]; float e[3], r = c->rad[i] + c->rad[j]; sub(x + 3 * j, x + 3 * i, e); float q = dot(e, e); if (q >= r * r) continue; float l = sqrtf(q) + 1e-9f, W = w[i] + w[j]; if (W == 0) continue; float C = (l - r) / l, u[3]; add(x + 3 * i, C * w[i] / W, e); add(x + 3 * j, -C * w[j] / W, e);
      for (int k = 0; k < 3; k++) u[k] = (x[3 * j + k] - o[3 * j + k]) - (x[3 * i + k] - o[3 * i + k]); float a = dot(u, e) / q; add(u, -a, e); float T = sqrtf(dot(u, u)); if (T > 1e-9f) { float f = MN(1.f, c->mus * (r - l) / T); add(x + 3 * i, f * w[i] / W, u); add(x + 3 * j, -f * w[j] / W, u); } }
    for (int t = 0; t < c->np; t++) { int i = c->pin[t]; float e[3]; if (w[i] == 0) continue; sub(c->goal + 3 * t, x + 3 * i, e); add(x + 3 * i, w[i] / (w[i] + idt2 / c->kg[t]), e); }
    if (c->ga) for (int i = 0; i < n; i++) if (w[i] > 0 && c->thick[i] >= 0) { float d, N[3]; if (!field(c, s, x + 3 * i, &d, N)) continue; float C = d - c->thick[i]; if (C >= 0) continue; C = MX(C, -.01f); add(x + 3 * i, -C, N); float u[3]; sub(x + 3 * i, o + 3 * i, u); add(u, -dot(u, N), N); float T = sqrtf(dot(u, u)); if (T > 1e-9f) add(x + 3 * i, -MN(1.f, -c->mu * C / T), u); }
    for (int i = 0; i < 3 * n; i++) v[i] = (x[i] - o[i]) * idt;
  }
  double q = 0; for (int i = 0; i < n; i++) q = MX(q, dot(v + 3 * i, v + 3 * i)); c->worst = sqrt(q); free(o); free(P);
}
