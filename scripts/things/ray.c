// The slow parts of making the street things, called from python (ray.py): a tree over triangles, light that reaches a point, noise, and a small path tracer
// that shows models with their pictures the way the page does (tint, chips, dust), so that a look at them takes seconds and no browser.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <float.h>
typedef struct { float x, y, z; } V;
typedef struct { float lo[3]; int a; float hi[3]; int n; } Node; // n > 0: a leaf with n triangles from a; else children a and a + 1
typedef struct { V p, e1, e2; int id; } Tri;
typedef struct { Tri *t; Node *b; int nt, nb; } Bvh;
#define F static inline
F V v(float x, float y, float z) { V r = {x, y, z}; return r; }
F V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); } F V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); } F V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
F V had(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); } F float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } F V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
F V unit(V a) { float l = sqrtf(dot(a, a)); return l > 1e-20f ? mul(a, 1 / l) : v(0, 0, 1); } F V mix3(V a, V b, float t) { return add(mul(a, 1 - t), mul(b, t)); } F float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
F float smooth(float a, float b, float x) { x = clampf((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
F uint32_t pcg(uint32_t *s) { uint32_t x = *s; *s = x * 747796405u + 2891336453u; x = ((x >> ((x >> 28) + 4)) ^ x) * 277803737u; return (x >> 22) ^ x; } F float rnd(uint32_t *s) { return pcg(s) * (1.f / 4294967296.f); }
F V rot(V n, float a, float b, float c) { float s = n.z < 0 ? -1 : 1, k = -1 / (s + n.z), m = n.x * n.y * k; V t = v(1 + s * n.x * n.x * k, s * m, -s * n.x), u = v(m, s + n.y * n.y * k, -n.y); return add(add(mul(t, a), mul(u, b)), mul(n, c)); }

// ---- tree
typedef struct { float lo[3], hi[3], c[3]; int i; } Box;
static void grow(float *lo, float *hi, const float *a, const float *b) { for (int k = 0; k < 3; k++) { if (a[k] < lo[k]) lo[k] = a[k]; if (b[k] > hi[k]) hi[k] = b[k]; } }
static float area(const float *lo, const float *hi) { float x = hi[0] - lo[0], y = hi[1] - lo[1], z = hi[2] - lo[2]; return x < 0 ? 0 : x * y + y * z + z * x; }
static void build(Bvh *B, Box *q, int at, int from, int n, int depth) {
  Node *N = &B->b[at]; float cl[3] = {FLT_MAX, FLT_MAX, FLT_MAX}, ch[3] = {-FLT_MAX, -FLT_MAX, -FLT_MAX}; for (int k = 0; k < 3; k++) { N->lo[k] = FLT_MAX; N->hi[k] = -FLT_MAX; }
  for (int i = from; i < from + n; i++) { grow(N->lo, N->hi, q[i].lo, q[i].hi); grow(cl, ch, q[i].c, q[i].c); }
  N->a = from; N->n = n; if (n <= 2 || depth > 60) return; float best = area(N->lo, N->hi) * n, cost = FLT_MAX; int ax = -1, cut = 0; enum { K = 16 };
  for (int k = 0; k < 3; k++) { float w = ch[k] - cl[k]; if (w < 1e-9f) continue; float lo[K][3], hi[K][3]; int c[K] = {0}; for (int j = 0; j < K; j++) for (int m = 0; m < 3; m++) { lo[j][m] = FLT_MAX; hi[j][m] = -FLT_MAX; }
    for (int i = from; i < from + n; i++) { int j = (int)((q[i].c[k] - cl[k]) / w * K); if (j >= K) j = K - 1; c[j]++; grow(lo[j], hi[j], q[i].lo, q[i].hi); }
    float R[K]; int rc[K]; float l[3] = {FLT_MAX, FLT_MAX, FLT_MAX}, h[3] = {-FLT_MAX, -FLT_MAX, -FLT_MAX}; int s = 0; for (int j = K - 1; j > 0; j--) { grow(l, h, lo[j], hi[j]); s += c[j]; R[j] = area(l, h); rc[j] = s; }
    for (int m = 0; m < 3; m++) { l[m] = FLT_MAX; h[m] = -FLT_MAX; } s = 0; for (int j = 1; j < K; j++) { grow(l, h, lo[j - 1], hi[j - 1]); s += c[j - 1]; if (!s || !rc[j]) continue; float e = area(l, h) * s + R[j] * rc[j]; if (e < cost) { cost = e; ax = k; cut = j; } } }
  int mid; if (ax < 0) mid = from + n / 2; else { if (cost >= best * 0.98f && n <= 6) return; float w = ch[ax] - cl[ax]; int i = from, j = from + n - 1; while (i <= j) { int k = (int)((q[i].c[ax] - cl[ax]) / w * K); if (k >= K) k = K - 1; if (k < cut) i++; else { Box t = q[i]; q[i] = q[j]; q[j--] = t; } } mid = i; if (mid == from || mid == from + n) mid = from + n / 2; }
  int c = B->nb; B->nb += 2; N->a = c; N->n = 0; build(B, q, c, from, mid - from, depth + 1); build(B, q, c + 1, mid, from + n - mid, depth + 1);
}
void *bvh_new(const float *P, const int *I, int nt) {
  Bvh *B = calloc(1, sizeof *B); B->nt = nt; B->t = malloc(sizeof(Tri) * (nt + 1)); B->b = malloc(sizeof(Node) * (2 * nt + 2)); Box *q = malloc(sizeof(Box) * (nt + 1));
  for (int i = 0; i < nt; i++) { q[i].i = i; for (int k = 0; k < 3; k++) { float a = P[I[i * 3] * 3 + k], b = P[I[i * 3 + 1] * 3 + k], c = P[I[i * 3 + 2] * 3 + k]; q[i].lo[k] = fminf(a, fminf(b, c)); q[i].hi[k] = fmaxf(a, fmaxf(b, c)); q[i].c[k] = (q[i].lo[k] + q[i].hi[k]) * .5f; } }
  B->nb = 1; if (nt) build(B, q, 0, 0, nt, 0); else { B->b[0].n = 0; B->b[0].a = 0; }
  for (int i = 0; i < nt; i++) { int j = q[i].i; const float *a = P + I[j * 3] * 3, *b = P + I[j * 3 + 1] * 3, *c = P + I[j * 3 + 2] * 3; B->t[i].p = v(a[0], a[1], a[2]); B->t[i].e1 = v(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B->t[i].e2 = v(c[0] - a[0], c[1] - a[1], c[2] - a[2]); B->t[i].id = j; }
  free(q); return B;
}
void bvh_free(void *h) { Bvh *B = h; free(B->t); free(B->b); free(B); }
typedef struct Scene Scene; static int solid(const Scene *S, int id, float u, float w, uint32_t *s);
/** Nearest hit nearer than *t; any: stop at the first. */
static int hit(const Bvh *B, V o, V d, float *t, float *u, float *w, int any, const Scene *S, uint32_t *rs) {
  if (!B->nt) return -1; float ix = 1 / (fabsf(d.x) < 1e-12f ? 1e-12f : d.x), iy = 1 / (fabsf(d.y) < 1e-12f ? 1e-12f : d.y), iz = 1 / (fabsf(d.z) < 1e-12f ? 1e-12f : d.z); int st[96], sp = 0, at = 0, id = -1;
  for (;;) {
    const Node *N = &B->b[at];
    if (N->n) { for (int i = N->a; i < N->a + N->n; i++) { const Tri *q = &B->t[i]; V p = cross(d, q->e2); float det = dot(q->e1, p); if (fabsf(det) < 1e-20f) continue; float k = 1 / det; V s = sub(o, q->p); float a = dot(s, p) * k; if (a < 0 || a > 1) continue; V r = cross(s, q->e1); float b = dot(d, r) * k; if (b < 0 || a + b > 1) continue; float l = dot(q->e2, r) * k; if (l <= 0 || l >= *t) continue; if (S && !solid(S, q->id, a, b, rs)) continue; *t = l; *u = a; *w = b; id = q->id; if (any) return id; } }
    else { float T[2]; for (int c = 0; c < 2; c++) { const Node *M = &B->b[N->a + c]; float x0 = (M->lo[0] - o.x) * ix, x1 = (M->hi[0] - o.x) * ix, y0 = (M->lo[1] - o.y) * iy, y1 = (M->hi[1] - o.y) * iy, z0 = (M->lo[2] - o.z) * iz, z1 = (M->hi[2] - o.z) * iz;
        float a = fmaxf(fmaxf(fminf(x0, x1), fminf(y0, y1)), fmaxf(fminf(z0, z1), 0)), b = fminf(fminf(fmaxf(x0, x1), fmaxf(y0, y1)), fminf(fmaxf(z0, z1), *t)); T[c] = a <= b * 1.0000004f ? a : FLT_MAX; }
      int f = T[1] < T[0]; if (T[f] < FLT_MAX) { if (T[!f] < FLT_MAX) st[sp++] = N->a + !f; at = N->a + f; continue; } }
    if (!sp) return id; at = st[--sp];
  }
}
void bvh_trace(void *h, int n, const float *O, const float *D, const float *tmax, float *T, int *I, float *UV) {
#pragma omp parallel for schedule(dynamic, 1024) num_threads(2)
  for (int i = 0; i < n; i++) { float t = tmax[i], u = 0, w = 0; I[i] = hit(h, v(O[i * 3], O[i * 3 + 1], O[i * 3 + 2]), v(D[i * 3], D[i * 3 + 1], D[i * 3 + 2]), &t, &u, &w, 0, 0, 0); T[i] = t; UV[i * 2] = u; UV[i * 2 + 1] = w; }
}
/** Share of rays that get farther than `far`; side -1 looks into the thing: 1 - result is then high at edges that stick out. ground: height of a floor, or below -1e8 for none. far <= 0: per point in R. */
void bvh_open(void *h, int n, const float *P, const float *N, int rays, float far, const float *R, float bias, int side, float ground, int fade, float *out) {
#pragma omp parallel for schedule(dynamic, 512) num_threads(2)
  for (int i = 0; i < n; i++) {
    uint32_t s = i * 9781u + 7u; pcg(&s); V nn = v(N[i * 3] * side, N[i * 3 + 1] * side, N[i * 3 + 2] * side), o = add(v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), mul(nn, bias)); float sum = 0, r1 = rnd(&s), r2 = rnd(&s), mx = far > 0 ? far : R[i];
    for (int k = 0; k < rays; k++) { float a = (k + r1) / rays, b = 6.2831853f * fmodf(k * .61803399f + r2, 1.f), q = sqrtf(a), t = mx, u, w; V d = rot(nn, q * cosf(b), q * sinf(b), sqrtf(fmaxf(0, 1 - a))); if (ground > -1e8f && d.z < 0) { float g = (ground - o.z) / d.z; if (g > 0 && g < t) t = g; }
      int id = hit(h, o, d, &t, &u, &w, !fade, 0, 0); if (id < 0 && t >= mx) sum += 1; else if (fade) sum += smooth(0, 1, t / mx) * .8f; }
    out[i] = sum / rays;
  }
}

// ---- noise
F float h3(int x, int y, int z, uint32_t s) { uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u + s * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2654435769u; return (h ^ (h >> 15)) * (1.f / 4294967296.f); }
F float gr(int x, int y, int z, uint32_t s, float a, float b, float c) { int h = (int)(h3(x, y, z, s) * 16) & 15; float u = h < 8 ? a : b, w = h < 4 ? b : h == 12 || h == 14 ? a : c; return ((h & 1) ? -u : u) + ((h & 2) ? -w : w); }
F float perlin(float x, float y, float z, uint32_t s) { int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z); float a = x - i, b = y - j, c = z - k, u = a * a * a * (a * (a * 6 - 15) + 10), w = b * b * b * (b * (b * 6 - 15) + 10), t = c * c * c * (c * (c * 6 - 15) + 10), r = 0;
  for (int q = 0; q < 8; q++) { int p = q & 1, m = (q >> 1) & 1, n = q >> 2; r += (p ? u : 1 - u) * (m ? w : 1 - w) * (n ? t : 1 - t) * gr(i + p, j + m, k + n, s, a - p, b - m, c - n); } return r; }
/** ridge: 0 plain (-1..1), 1 billows, 2 ridges (0..1) */
void noise(int n, const float *P, const float *K, int oct, float lac, float gain, int seed, int ridge, float *out) {
#pragma omp parallel for schedule(static) num_threads(2)
  for (int i = 0; i < n; i++) { float x = P[i * 3] * K[0], y = P[i * 3 + 1] * K[1], z = P[i * 3 + 2] * K[2], a = 1, r = 0, w = 0; for (int o = 0; o < oct; o++) { float q = perlin(x, y, z, seed + o * 17); if (ridge == 1) q = fabsf(q) * 2 - .5f; if (ridge == 2) q = 1 - fabsf(q) * 2; r += q * a; w += a; a *= gain; x *= lac; y *= lac; z *= lac; x += 13.7f; y += 5.1f; } out[i] = r / w * (ridge ? 1 : 1.55f); }
}
/** Distance to the nearest and the second nearest of scattered points, and a number of the nearest one. */
void cells(int n, const float *P, const float *K, int seed, float *d1, float *d2, float *id) {
#pragma omp parallel for schedule(static) num_threads(2)
  for (int i = 0; i < n; i++) { float x = P[i * 3] * K[0], y = P[i * 3 + 1] * K[1], z = P[i * 3 + 2] * K[2], a = 9, b = 9, w = 0; int X = (int)floorf(x), Y = (int)floorf(y), Z = (int)floorf(z); for (int k = Z - 1; k <= Z + 1; k++) for (int j = Y - 1; j <= Y + 1; j++) for (int m = X - 1; m <= X + 1; m++) { float p = m + h3(m, j, k, seed) - x, q = j + h3(m, j, k, seed + 1) - y, r = k + h3(m, j, k, seed + 2) - z, d = p * p + q * q + r * r; if (d < a) { b = a; a = d; w = h3(m, j, k, seed + 3); } else if (d < b) b = d; } d1[i] = sqrtf(a); d2[i] = sqrtf(b); id[i] = w; }
}

/** Triangles over the texels of a patch (corners in texels), K numbers per corner; M: covered. */
void raster(int nt, const float *XY, const float *A, int K, int W, int H, float *O, uint8_t *M) {
  for (int i = 0; i < nt; i++) { const float *p = XY + i * 6; float x0 = p[0], y0 = p[1], ax = p[2] - x0, ay = p[3] - y0, bx = p[4] - x0, by = p[5] - y0, det = ax * by - ay * bx; if (fabsf(det) < 1e-9f) continue; int l = (int)floorf(fminf(x0, fminf(p[2], p[4])) - .5f), r = (int)ceilf(fmaxf(x0, fmaxf(p[2], p[4])) - .5f), t = (int)floorf(fminf(y0, fminf(p[3], p[5])) - .5f), b = (int)ceilf(fmaxf(y0, fmaxf(p[3], p[5])) - .5f); if (l < 0) l = 0; if (t < 0) t = 0; if (r >= W) r = W - 1; if (b >= H) b = H - 1;
    for (int y = t; y <= b; y++) for (int x = l; x <= r; x++) { float qx = x + .5f - x0, qy = y + .5f - y0, u = (qx * by - qy * bx) / det, w = (ax * qy - ay * qx) / det; if (u < -1e-3f || w < -1e-3f || u + w > 1.001f) continue; size_t q = (size_t)y * W + x; M[q] = 1; const float *a = A + i * 3 * K; for (int k = 0; k < K; k++) O[q * K + k] = a[k] * (1 - u - w) + a[K + k] * u + a[2 * K + k] * w; } }
}

// ---- the picture
struct Scene { const Bvh *B; const float *N, *UV, *MX, *TI; const uint8_t *A, *C, *G; const uint8_t *kind; const int *inst; int w, h, nw, nh; V sun, sunc, skya, skyb, gnd; float glow; int lawn; };
static float LUT[256]; static void lut(void) { for (int i = 0; i < 256; i++) { float c = i / 255.f; LUT[i] = c <= .04045f ? c / 12.92f : powf((c + .055f) / 1.055f, 2.4f); } }
static void tap(const uint8_t *A, int w, int h, float u, float t, int srgb, float *o) { u = u * w - .5f; t = t * h - .5f; int x = (int)floorf(u), y = (int)floorf(t); float a = u - x, b = t - y; for (int c = 0; c < 4; c++) o[c] = 0; for (int k = 0; k < 4; k++) { int X = x + (k & 1), Y = y + (k >> 1); X = X < 0 ? 0 : X >= w ? w - 1 : X; Y = Y < 0 ? 0 : Y >= h ? h - 1 : Y; const uint8_t *p = A + ((size_t)Y * w + X) * 4; float q = ((k & 1) ? a : 1 - a) * ((k >> 1) ? b : 1 - b); for (int c = 0; c < 4; c++) o[c] += q * (srgb && c < 3 ? LUT[p[c]] : p[c] / 255.f); } }
static void tile(const uint8_t *G, float u, float t, float *o) { u -= floorf(u); t -= floorf(t); u *= 512; t *= 512; int x = (int)u, y = (int)t; float a = u - x, b = t - y; for (int c = 0; c < 4; c++) o[c] = 0; for (int k = 0; k < 4; k++) { const uint8_t *p = G + (((y + (k >> 1)) & 511) * 512 + ((x + (k & 1)) & 511)) * 4; float q = ((k & 1) ? a : 1 - a) * ((k >> 1) ? b : 1 - b); for (int c = 0; c < 4; c++) o[c] += q * p[c] / 255.f; } }
#define LERP(A, s, id, j) ((A)[(id) * 3 * (s) + (j)] * (1 - u - w) + (A)[((id) * 3 + 1) * (s) + (j)] * u + (A)[((id) * 3 + 2) * (s) + (j)] * w)
static int solid(const Scene *S, int id, float u, float w, uint32_t *s) { int k = S->kind[id]; if (!k) return 1; float o[4]; tap(S->A, S->w, S->h, LERP(S->UV, 2, id, 0), LERP(S->UV, 2, id, 1), 0, o); return k == 1 ? o[3] > .5f : rnd(s) < o[3]; }
static V sky(const Scene *S, V d) { float z = clampf(d.z, 0, 1), k = powf(1 - z, 3), s = fmaxf(0, dot(d, S->sun)); V c = mix3(S->skya, S->skyb, k); if (d.z < 0) c = mix3(S->skyb, S->gnd, smooth(0, .12f, -d.z)); return add(c, mul(S->sunc, .02f * powf(s, 24) + .05f * powf(s, 220))); }
static float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1) + 1; return a2 / (3.14159f * d * d); }
typedef struct { V p, n, alb, em; float r, m, ao; } Hit;
static void look(const Scene *S, int id, float u, float w, V p, V d, V ng, Hit *H) {
  float a[4], n[4]; float s = LERP(S->UV, 2, id, 0), t = LERP(S->UV, 2, id, 1); tap(S->A, S->w, S->h, s, t, 1, a); tap(S->C, S->nw, S->nh, s, t, 0, n); V nn = unit(v(LERP(S->N, 3, id, 0), LERP(S->N, 3, id, 1), LERP(S->N, 3, id, 2))); if (dot(ng, d) > 0) { ng = mul(ng, -1); nn = mul(nn, -1); }
  if (dot(nn, ng) < 0) nn = ng; const float *mx = S->MX, *ti = S->TI + S->inst[id] * 8; float ao = LERP(mx, 4, id, 0), tint = LERP(mx, 4, id, 1), gl = LERP(mx, 4, id, 2), rust = LERP(mx, 4, id, 3), hgt = p.z - ti[4], met = smooth(.42f, .58f, n[3]); ao *= met > .5f ? clampf((n[3] - .58f) / .42f, 0, 1) : clampf(n[3] / .42f, 0, 1);
  V c = v(a[0], a[1], a[2]); c = had(c, v(1 + (ti[0] - 1) * tint, 1 + (ti[1] - 1) * tint, 1 + (ti[2] - 1) * tint)); float r = n[2], g[4]; tile(S->G, s * 11 + ti[3], t * 5.5f + ti[3] * 1.7f, g); float g2[4]; tile(S->G, s * 43 + ti[3] * 3, t * 21.5f, g2);
  if (rust > .02f && S->kind[id] == 0) { float e = a[3] + (g[0] - .5f) * 1.1f + (g2[1] - .5f) * .5f + (ti[5] - .5f) * .7f, k = smooth(.86f, .94f, e) * rust, halo = smooth(.62f, .92f, e) * rust; c = mix3(c, had(c, v(.72f, .55f, .42f)), halo * .55f); V ru = mix3(v(.055f, .026f, .014f), v(.17f, .066f, .024f), g2[0]); c = mix3(c, ru, k); r = r + (.88f - r) * k; met *= 1 - k; }
  { float du = smooth(.34f, 0, hgt + (g[0] - .5f) * .3f) * .5f * ti[6] + .10f * ti[6] * g[2]; c = mix3(c, v(.16f, .145f, .125f), du * .75f); r = r + (.93f - r) * du; } r = clampf(r + (g2[2] - .5f) * .14f, .04f, 1); c = mul(c, .93f + .14f * g[2]);
  H->n = nn; H->p = p; H->alb = c; H->r = r; H->m = met; H->ao = ao; H->em = mul(v(a[0], a[1], a[2]), gl * S->glow);
}
/** Everything in flat arrays, three corners to a triangle: positions, normals, uv, mix; per copy: tint 3, seed, height of its foot, wear, dust, spare. */
void render(void *h, const float *P, const int *I, const float *N, const float *UV, const float *MX, const uint8_t *kind, const int *inst, const float *TI, const uint8_t *A, int w, int hh, const uint8_t *C, int nw, int nh, const uint8_t *G, const float *cam, const float *light, int W, int Hh, int spp, int bounce, float *out) {
  lut(); Scene S = {h, N, UV, MX, TI, A, C, G, kind, inst, w, hh, nw, nh, v(light[0], light[1], light[2]), v(light[3], light[4], light[5]), v(light[6], light[7], light[8]), v(light[9], light[10], light[11]), v(light[12], light[13], light[14]), light[15], (int)light[16]}; const Bvh *B = h;
  V eye = v(cam[0], cam[1], cam[2]), f = unit(v(cam[3], cam[4], cam[5])), r = unit(cross(f, v(0, 0, 1))), up = cross(r, f); float ty = tanf(cam[6] * .5f), tx = ty * W / Hh;
#pragma omp parallel for schedule(dynamic, 2) num_threads(2)
  for (int y = 0; y < Hh; y++) for (int x = 0; x < W; x++) { V sum = v(0, 0, 0); uint32_t s = (y * W + x) * 1973u + 9277u; pcg(&s);
    for (int k = 0; k < spp; k++) {
      float px = (x + rnd(&s)) / W * 2 - 1, py = 1 - (y + rnd(&s)) / Hh * 2; V o = eye, d = unit(add(f, add(mul(r, px * tx), mul(up, py * ty)))), T = v(1, 1, 1), L = v(0, 0, 0);
      for (int b = 0; b <= bounce; b++) {
        float t = 1e9f, u = 0, q = 0; int gr = 0; if (d.z < 0) { float g = -o.z / d.z; if (g > 1e-5f) { t = g; gr = 1; } } int id = hit(B, o, d, &t, &u, &q, 0, &S, &s);
        if (id < 0 && !gr) { V c = sky(&S, d); L = add(L, had(T, c)); break; }
        Hit H; V p = add(o, mul(d, t)), ng; if (id < 0) { ng = v(0, 0, 1); H.p = p; H.n = ng; H.em = v(0, 0, 0); H.m = 0; H.ao = 1; float n1 = perlin(p.x * 3, p.y * 3, 0, 5), n2 = perlin(p.x * 60, p.y * 60, 0, 6), n3 = perlin(p.x * .7f, p.y * .7f, 0, 9); int road = p.x > S.lawn && S.lawn > -100; float jx = fabsf(p.x / 1.5f - roundf(p.x / 1.5f)) * 1.5f, jy = fabsf(p.y / 1.5f - roundf(p.y / 1.5f)) * 1.5f, j = road ? 1 : smooth(.004f, .009f, fminf(jx, jy)); float c = (road ? .065f : .27f) * (1 + n1 * .16f + n2 * .22f + n3 * .2f) * (.45f + .55f * j); H.alb = v(c, c * .97f, c * .92f); H.r = .82f; }
        else { const float *a = P + I[id * 3] * 3, *bb = P + I[id * 3 + 1] * 3, *cc = P + I[id * 3 + 2] * 3; V p0 = v(a[0], a[1], a[2]), e1 = sub(v(bb[0], bb[1], bb[2]), p0), e2 = sub(v(cc[0], cc[1], cc[2]), p0); ng = unit(cross(e1, e2)); look(&S, id, u, q, p, d, ng, &H); if (dot(ng, d) > 0) ng = mul(ng, -1);
          float n[4]; float ss = S.UV[id * 6] * (1 - u - q) + S.UV[id * 6 + 2] * u + S.UV[id * 6 + 4] * q, tt = S.UV[id * 6 + 1] * (1 - u - q) + S.UV[id * 6 + 3] * u + S.UV[id * 6 + 5] * q; tap(C, nw, nh, ss, tt, 0, n); float du1 = S.UV[id * 6 + 2] - S.UV[id * 6], dv1 = S.UV[id * 6 + 3] - S.UV[id * 6 + 1], du2 = S.UV[id * 6 + 4] - S.UV[id * 6], dv2 = S.UV[id * 6 + 5] - S.UV[id * 6 + 1], det = du1 * dv2 - du2 * dv1;
          if (fabsf(det) > 1e-14f) { V tu = mul(sub(mul(e1, dv2), mul(e2, dv1)), 1 / det), tv = mul(sub(mul(e2, du1), mul(e1, du2)), 1 / det); tu = sub(tu, mul(H.n, dot(H.n, tu))); tv = sub(tv, mul(H.n, dot(H.n, tv))); float l = 1 / sqrtf(fmaxf(fmaxf(dot(tu, tu), dot(tv, tv)), 1e-20f)); float nx = n[0] * 2 - 1.0039f, ny = n[1] * 2 - 1.0039f; H.n = unit(add(add(mul(tu, nx * l), mul(tv, ny * l)), mul(H.n, sqrtf(fmaxf(0, 1 - nx * nx - ny * ny))))); } }
        if (dot(H.n, d) > -.02f) H.n = unit(sub(H.n, mul(d, dot(H.n, d) + .03f)));
        L = add(L, had(T, H.em)); V vv = mul(d, -1), f0 = mix3(v(.04f, .04f, .04f), H.alb, H.m), dif = mul(H.alb, 1 - H.m); float a = fmaxf(.0025f, H.r * H.r); o = add(p, mul(ng, 1e-4f + t * 1e-6f));
        V l = unit(add(S.sun, mul(v(rnd(&s) - .5f, rnd(&s) - .5f, rnd(&s) - .5f), .009f))); float nl = dot(H.n, l); if (nl > 0 && dot(ng, l) > 0 && S.sunc.y > 0) { float tt = 1e9f, uu, ww; if (hit(B, o, l, &tt, &uu, &ww, 1, &S, &s) < 0) { V hv = unit(add(l, vv)); float nv = fmaxf(dot(H.n, vv), 1e-3f), D = ggx(fmaxf(0, dot(H.n, hv)), a), g = .5f / (nl * sqrtf(nv * nv * (1 - a * a) + a * a) + nv * sqrtf(nl * nl * (1 - a * a) + a * a)); float fr = powf(1 - fmaxf(0, dot(vv, hv)), 5); V Fr = add(f0, mul(sub(v(1, 1, 1), f0), fr)); L = add(L, had(T, mul(had(S.sunc, add(mul(dif, .3183f), mul(Fr, fminf(D * g, 60)))), nl))); } }
        float nv = fmaxf(dot(H.n, vv), 1e-3f), fr = powf(1 - nv, 5) * (1 - H.r * .7f); V Fs = add(f0, mul(sub(v(1, 1, 1), f0), fr)); float ps = clampf(fmaxf(Fs.x, Fs.y) / (fmaxf(Fs.x, Fs.y) + fmaxf(dif.x, dif.y) + 1e-4f), .08f, .95f);
        if (rnd(&s) < ps) { float r1 = rnd(&s), r2 = 6.2831853f * rnd(&s), ct = sqrtf((1 - r1) / (1 + (a * a - 1) * r1)), st = sqrtf(fmaxf(0, 1 - ct * ct)); V hv = rot(H.n, st * cosf(r2), st * sinf(r2), ct); d = sub(mul(hv, 2 * dot(vv, hv)), vv); if (dot(d, ng) <= 0) break; T = mul(had(T, Fs), H.ao / ps); }
        else { float r1 = rnd(&s), r2 = 6.2831853f * rnd(&s), q2 = sqrtf(r1); d = rot(H.n, q2 * cosf(r2), q2 * sinf(r2), sqrtf(1 - r1)); if (dot(d, ng) <= 0) break; T = mul(had(T, dif), 1 / (1 - ps)); }
        if (T.x + T.y + T.z < .002f) break; }
      float m = fmaxf(L.x, fmaxf(L.y, L.z)); if (m > 40) L = mul(L, 40 / m); if (m == m) sum = add(sum, L); }
    float *q = out + (y * W + x) * 3; q[0] = sum.x / spp; q[1] = sum.y / spp; q[2] = sum.z / spp; }
}

/* ---- film or cloth over lumps. X: (M, N, 3), columns close to a ring. It cannot stretch, folds freely; suction presses it onto rounded boxes (B: middle 3, half size 3, rounding, turn 9), the row `neck` is tied to radius rn. */
static float push(const float *b, const float *p, float *n) {
  float d[3] = {p[0] - b[0], p[1] - b[1], p[2] - b[2]}, q[3], s[3], o = 0, m = -1e9f; int k = 0; const float *R = b + 7;
  for (int i = 0; i < 3; i++) { float l = R[i] * d[0] + R[3 + i] * d[1] + R[6 + i] * d[2]; s[i] = l < 0 ? -1 : 1; q[i] = fabsf(l) - b[3 + i] + b[6]; if (q[i] > m) { m = q[i]; k = i; } if (q[i] > 0) o += q[i] * q[i]; }
  o = sqrtf(o); float g[3] = {0, 0, 0}; if (m > 0) for (int i = 0; i < 3; i++) g[i] = q[i] > 0 ? q[i] / o * s[i] : 0; else g[k] = s[k];
  for (int i = 0; i < 3; i++) n[i] = R[i * 3] * g[0] + R[i * 3 + 1] * g[1] + R[i * 3 + 2] * g[2];
  return (m > 0 ? o : m) - b[6];
}
void cloth(float *X, int M, int N, const float *a, const float *par, const float *B, int nb, int iters, int sweeps) {
  /* a: rest length to the next row (M), and along the row (M). par: neck row, radius, suction, gravity, bend, damp, friction, shear */
  int nk = (int)par[0], n = M * N; float rn = par[1], suck = par[2], g = par[3], bend = par[4], damp = par[5], fr = par[6], sh = par[7], *Y = malloc(n * 12), *Q = malloc(n * 12); memcpy(Y, X, n * 12);
  #define AT(i, j) (X + 3 * ((i) * N + (((j) + N) % N)))
  #define PULL(A, C, L, K, less) { float *u = A, *v = C, e0 = v[0] - u[0], e1 = v[1] - u[1], e2 = v[2] - u[2], l = sqrtf(e0 * e0 + e1 * e1 + e2 * e2) + 1e-9f; if (less ? l < (L) : l > (L)) { float f = (K) * .5f * (l - (L)) / l; u[0] += e0 * f; u[1] += e1 * f; u[2] += e2 * f; v[0] -= e0 * f; v[1] -= e1 * f; v[2] -= e2 * f; } }
  for (int it = 0; it < iters; it++) {
    float s = suck * (it < iters / 3 ? .3f : 1.f);
    for (int i = 0; i < M; i++) for (int j = 0; j < N; j++) { float *x = AT(i, j), *l = AT(i, j - 1), *r = AT(i, j + 1), *u = AT(i > 0 ? i - 1 : 0, j), *d = AT(i < M - 1 ? i + 1 : i, j), p[3] = {r[0] - l[0], r[1] - l[1], r[2] - l[2]}, q[3] = {d[0] - u[0], d[1] - u[1], d[2] - u[2]}, c[3] = {p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]}, m = sqrtf(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]) + 1e-9f; float *o = Q + 3 * (i * N + j); for (int k = 0; k < 3; k++) o[k] = i < nk ? -c[k] / m * s : 0; }
    for (int k = 0; k < n; k++) for (int c = 0; c < 3; c++) { float x = X[3 * k + c], v = (x - Y[3 * k + c]) * damp; Y[3 * k + c] = x; X[3 * k + c] = x + v + Q[3 * k + c] - (c == 2 ? g : 0); }
    for (int w = 0; w < sweeps; w++) {
      for (int i = 0; i < M; i++) for (int j = 0; j < N; j++) { float b = a[M + i]; PULL(AT(i, j), AT(i, j + 1), b, 1.f, 0); if (i < M - 1) { PULL(AT(i, j), AT(i + 1, j), a[i], 1.f, 0); float dg = sqrtf(a[i] * a[i] + b * b); PULL(AT(i, j), AT(i + 1, j + 1), dg, sh, 0); PULL(AT(i + 1, j), AT(i, j + 1), dg, sh, 0); } if (bend > 0) { PULL(AT(i, j), AT(i, j + 2), b * 1.55f, bend, 1); if (i < M - 2) PULL(AT(i, j), AT(i + 2, j), a[i] * 1.55f, bend, 1); } }
      if (nk < M) { float c[3] = {0, 0, 0}; for (int j = 0; j < N; j++) for (int k = 0; k < 3; k++) c[k] += AT(nk, j)[k] / N; for (int j = 0; j < N; j++) { float *x = AT(nk, j), d[2] = {x[0] - c[0], x[1] - c[1]}, l = sqrtf(d[0] * d[0] + d[1] * d[1]) + 1e-9f, k = l > rn ? rn / l : 1; x[0] = c[0] + d[0] * k; x[1] = c[1] + d[1] * k; x[2] += (c[2] - x[2]) * .6f; } }
      for (int k = 0; k < n; k++) { float *x = X + 3 * k, *y = Y + 3 * k, v[3]; int hit = 0; for (int b = 0; b < nb; b++) { float d = push(B + 16 * b, x, v); if (d < .0015f) { for (int c = 0; c < 3; c++) x[c] += v[c] * (.0015f - d); hit = 1; } } if (x[2] < .001f) { x[2] = .001f; hit = 1; } if (hit) { x[0] += (y[0] - x[0]) * fr; x[1] += (y[1] - x[1]) * fr; } }
    }
  }
  free(Y); free(Q);
}
