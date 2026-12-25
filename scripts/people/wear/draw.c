// A small renderer to look at the work without waiting for Blender, and the shade that parts throw on each other, seen from many sides.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define MN(a,b) ((a)<(b)?(a):(b))
#define MX(a,b) ((a)>(b)?(a):(b))
typedef struct { const uint8_t *c, *n, *o; int cw, ch, nw, nh, ow, oh, cut; float col[4], rough, metal, sheen, flat; } Mat; // pictures (rgba, rgb, rgb), sizes, cut = alpha test

static inline float al(const Mat *m, float u, float v) { if (!m->c) return 1; int x = (int)floorf((u - floorf(u)) * m->cw), y = (int)floorf((1 - (v - floorf(v))) * m->ch); x = MN(x, m->cw - 1); y = MN(MX(y, 0), m->ch - 1); return m->c[4 * (y * m->cw + x) + 3] / 255.f; }
/* S: x, y in pixels and 1/w per point; Z starts at 0 and keeps the greatest 1/w; I the triangle, B its two weights (already right for perspective). cull 1: only fronts (counter-clockwise with y down = clockwise on screen) */
void raster(int nt, const int *F, const float *S, const float *UV, const int *M, const Mat *mat, int W, int H, float *Z, int *I, float *B, int cull) {
  for (int t = 0; t < nt; t++) {
    const float *a = S + 3 * F[3 * t], *b = S + 3 * F[3 * t + 1], *c = S + 3 * F[3 * t + 2]; if (a[2] <= 0 || b[2] <= 0 || c[2] <= 0) continue;
    float ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (ar == 0 || (cull && ar > 0)) continue; float ia = 1 / ar;
    int x0 = (int)ceilf(MN(a[0], MN(b[0], c[0])) - .5f), x1 = (int)floorf(MX(a[0], MX(b[0], c[0])) - .5f), y0 = (int)ceilf(MN(a[1], MN(b[1], c[1])) - .5f), y1 = (int)floorf(MX(a[1], MX(b[1], c[1])) - .5f);
    x0 = MX(x0, 0); y0 = MX(y0, 0); x1 = MN(x1, W - 1); y1 = MN(y1, H - 1); const Mat *m = mat ? mat + M[t] : 0;
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      float px = x + .5f, py = y + .5f, u = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) * ia, v = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) * ia, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
      float z = w * a[2] + u * b[2] + v * c[2]; int k = y * W + x; if (z <= Z[k]) continue; u = u * b[2] / z; v = v * c[2] / z;
      if (m && m->cut) { const float *p = UV + 2 * F[3 * t], *q = UV + 2 * F[3 * t + 1], *r = UV + 2 * F[3 * t + 2]; if (al(m, p[0] + u * (q[0] - p[0]) + v * (r[0] - p[0]), p[1] + u * (q[1] - p[1]) + v * (r[1] - p[1])) < .45f) continue; }
      Z[k] = z; if (I) I[k] = t; if (B) { B[2 * k] = u; B[2 * k + 1] = v; }
    }
  }
}
static void tap(const uint8_t *p, int w, int h, int n, float u, float v, float *out) { // bilinear, v upwards
  float x = (u - floorf(u)) * w - .5f, y = (1 - (v - floorf(v))) * h - .5f; int i = (int)floorf(x), j = (int)floorf(y); float f = x - i, g = y - j; int i1 = (i + 1 + w) % w, j1 = (j + 1 + h) % h; i = (i + w) % w; j = (j + h) % h;
  for (int k = 0; k < n; k++) out[k] = ((1 - g) * ((1 - f) * p[n * (j * w + i) + k] + f * p[n * (j * w + i1) + k]) + g * ((1 - f) * p[n * (j1 * w + i) + k] + f * p[n * (j1 * w + i1) + k])) / 255.f;
}
static inline float lin(float s) { return s <= .04045f ? s / 12.92f : powf((s + .055f) / 1.055f, 2.4f); }
static inline float dot(const float *a, const float *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
static inline void nrm(float *a) { float l = 1 / sqrtf(MX(1e-20f, dot(a, a))); a[0] *= l; a[1] *= l; a[2] *= l; }
/* Light for every pixel: a sun with shadow map, a sky above and the ground below, both dimmed by AO. eye: place of the camera; L: towards the sun; SM: shadow map (depth along -L, metres) with its 3 x 4 matrix */
void shade(int W, int H, const int *I, const float *B, const int *F, const float *P, const float *N, const float *T, const float *UV, const float *AO, const int *M, const Mat *mat, const float *eye, const float *L, const float *sun, const float *sky, const float *gnd, const float *SM, int SW, const float *SP, float *out) {
  for (int k = 0; k < W * H; k++) {
    int t = I[k]; if (t < 0) continue; const int *f = F + 3 * t; float u = B[2 * k], v = B[2 * k + 1], w = 1 - u - v, p[3], n[3], tn[3], bt[3], uv[2], ao = w * AO[f[0]] + u * AO[f[1]] + v * AO[f[2]]; const Mat *m = mat + M[t];
    for (int i = 0; i < 3; i++) { p[i] = w * P[3 * f[0] + i] + u * P[3 * f[1] + i] + v * P[3 * f[2] + i]; n[i] = w * N[3 * f[0] + i] + u * N[3 * f[1] + i] + v * N[3 * f[2] + i]; tn[i] = w * T[4 * f[0] + i] + u * T[4 * f[1] + i] + v * T[4 * f[2] + i]; }
    for (int i = 0; i < 2; i++) uv[i] = w * UV[2 * f[0] + i] + u * UV[2 * f[1] + i] + v * UV[2 * f[2] + i];
    nrm(n); float V[3] = { eye[0] - p[0], eye[1] - p[1], eye[2] - p[2] }; nrm(V); float a[3], b[3], g[3]; for (int i = 0; i < 3; i++) { a[i] = P[3 * f[1] + i] - P[3 * f[0] + i]; b[i] = P[3 * f[2] + i] - P[3 * f[0] + i]; }
    g[0] = a[1] * b[2] - a[2] * b[1]; g[1] = a[2] * b[0] - a[0] * b[2]; g[2] = a[0] * b[1] - a[1] * b[0]; nrm(g); int back = dot(g, V) < 0; if (dot(g, n) < 0) back = back; 
    float col[4] = { m->col[0], m->col[1], m->col[2], 1 }, ro = m->rough, me = m->metal, sh = 1;
    if (m->c) { tap(m->c, m->cw, m->ch, 4, uv[0], uv[1], col); for (int i = 0; i < 3; i++) col[i] = lin(col[i]) * m->col[i]; }
    if (m->o) { float o[3]; tap(m->o, m->ow, m->oh, 3, uv[0], uv[1], o); sh = o[0]; ro = o[1]; me = o[2]; }
    if (m->n) {
      float s = T[4 * f[0] + 3], d = dot(tn, n), q[3]; for (int i = 0; i < 3; i++) tn[i] -= d * n[i]; nrm(tn); bt[0] = (n[1] * tn[2] - n[2] * tn[1]) * s; bt[1] = (n[2] * tn[0] - n[0] * tn[2]) * s; bt[2] = (n[0] * tn[1] - n[1] * tn[0]) * s;
      tap(m->n, m->nw, m->nh, 3, uv[0], uv[1], q); for (int i = 0; i < 3; i++) q[i] = q[i] * 2 - 1; q[2] = MX(q[2], .05f); float r[3]; for (int i = 0; i < 3; i++) r[i] = tn[i] * q[0] + bt[i] * q[1] + n[i] * q[2]; memcpy(n, r, 12); nrm(n);
    }
    if (back) for (int i = 0; i < 3; i++) n[i] = -n[i];
    ro = MX(ro, .08f); float vis = 0, q[3]; for (int i = 0; i < 3; i++) q[i] = SP[4 * i] * (p[0] + .004f * n[0]) + SP[4 * i + 1] * (p[1] + .004f * n[1]) + SP[4 * i + 2] * (p[2] + .004f * n[2]) + SP[4 * i + 3];
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { int x = (int)(q[0] + i * 1.3f), y = (int)(q[1] + j * 1.3f); vis += x < 0 || y < 0 || x >= SW || y >= SW || SM[y * SW + x] > q[2] - .004f; } vis /= 25;
    float nl = dot(n, L), nv = MX(dot(n, V), .02f), h[3] = { L[0] + V[0], L[1] + V[1], L[2] + V[2] }; nrm(h); float nh = MX(dot(n, h), 0), vh = MX(dot(V, h), 0), a2 = ro * ro * ro * ro, D = a2 / (3.14159f * powf(nh * nh * (a2 - 1) + 1, 2)), kk = ro * ro / 2, wrap = MX(nl, 0);
    float G = wrap / (wrap * (1 - kk) + kk) * nv / (nv * (1 - kk) + kk), up = n[2] * .5f + .5f; float R[3]; float dn = 2 * dot(n, V); for (int i = 0; i < 3; i++) R[i] = dn * n[i] - V[i]; float ru = MX(0.f, MN(1.f, R[2] * .5f / (ro * .8f + .2f) + .5f)), fr = powf(1 - nv, 5);
    for (int i = 0; i < 3; i++) {
      float f0 = .04f * (1 - me) + col[i] * me, Fr = f0 + (1 - f0) * powf(1 - vh, 5), am = (gnd[i] + (sky[i] - gnd[i]) * up) * ao * sh, spec = D * G * Fr / MX(4 * nv, .05f) * vis * sun[i] * 3.14159f, env = (gnd[i] + (sky[i] - gnd[i]) * ru) * (f0 + (MX(1 - ro, f0) - f0) * fr) * ao * sh;
      out[3 * k + i] = m->flat > 0 ? col[i] : col[i] * (1 - me) * (sun[i] * wrap * vis + am) + spec + env + m->sheen * powf(1 - nv, 3) * (am + sun[i] * vis * wrap) * (col[i] * .5f + .08f);
    }
  }
}
/* How much of the sky each point sees: depth pictures (W x W, orthographic, orthonormal rows in V: right, up, towards the eye) from nd sides. acc and sum are added up, weighted with the angle and with wt[d]. */
void open_(int nt, const int *F, const float *UV, const int *M, const Mat *mat, int np, const float *P, int nq, const float *Q, const float *N, int nd, const float *V, const float *wt, const float *mid, float R, int W, float bias, float *acc, float *sum) {
  float *S = malloc(sizeof(float) * 3 * np), *Z = malloc(sizeof(float) * W * W), k = W / (2 * R);
  for (int d = 0; d < nd; d++) {
    const float *r = V + 9 * d; memset(Z, 0, sizeof(float) * W * W);
    for (int i = 0; i < np; i++) { float a[3] = { P[3 * i] - mid[0], P[3 * i + 1] - mid[1], P[3 * i + 2] - mid[2] }; S[3 * i] = (dot(a, r) + R) * k; S[3 * i + 1] = (R - dot(a, r + 3)) * k; S[3 * i + 2] = dot(a, r + 6) + R * 4; }
    { // a flat raster: depth is linear here, nothing to put right for perspective
      for (int t = 0; t < nt; t++) {
        const float *a = S + 3 * F[3 * t], *b = S + 3 * F[3 * t + 1], *c = S + 3 * F[3 * t + 2]; float ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (ar == 0) continue; float ia = 1 / ar; const Mat *m = mat ? mat + M[t] : 0;
        int x0 = MX(0, (int)ceilf(MN(a[0], MN(b[0], c[0])) - .5f)), x1 = MN(W - 1, (int)floorf(MX(a[0], MX(b[0], c[0])) - .5f)), y0 = MX(0, (int)ceilf(MN(a[1], MN(b[1], c[1])) - .5f)), y1 = MN(W - 1, (int)floorf(MX(a[1], MX(b[1], c[1])) - .5f));
        for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
          float px = x + .5f, py = y + .5f, u = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) * ia, v = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) * ia, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
          float z = w * a[2] + u * b[2] + v * c[2]; if (z <= Z[y * W + x]) continue;
          if (m && m->cut) { const float *p = UV + 2 * F[3 * t], *q = UV + 2 * F[3 * t + 1], *s = UV + 2 * F[3 * t + 2]; if (al(m, p[0] + u * (q[0] - p[0]) + v * (s[0] - p[0]), p[1] + u * (q[1] - p[1]) + v * (s[1] - p[1])) < .45f) continue; }
          Z[y * W + x] = z;
        }
      }
    }
    for (int i = 0; i < nq; i++) {
      float c = dot(N + 3 * i, r + 6) * wt[d]; if (c <= 0) continue; sum[i] += c; float a[3] = { Q[3 * i] + N[3 * i] * bias - mid[0], Q[3 * i + 1] + N[3 * i + 1] * bias - mid[1], Q[3 * i + 2] + N[3 * i + 2] * bias - mid[2] };
      int x = (int)((dot(a, r) + R) * k), y = (int)((R - dot(a, r + 3)) * k); if (x < 0 || y < 0 || x >= W || y >= W || Z[y * W + x] <= dot(a, r + 6) + R * 4 + bias) acc[i] += c;
    }
  }
  free(S); free(Z);
}
/* Which triangles are seen at all from nd sides (hit counts pixels) */
void seen(int nt, const int *F, const float *UV, const int *M, const Mat *mat, int np, const float *P, int nd, const float *V, const float *mid, float R, int W, int cull, int *hit) {
  float *S = malloc(sizeof(float) * 3 * np), *Z = malloc(sizeof(float) * W * W), k = W / (2 * R); int *I = malloc(sizeof(int) * W * W);
  for (int d = 0; d < nd; d++) {
    const float *r = V + 9 * d; memset(Z, 0, sizeof(float) * W * W); memset(I, 255, sizeof(int) * W * W);
    for (int i = 0; i < np; i++) { float a[3] = { P[3 * i] - mid[0], P[3 * i + 1] - mid[1], P[3 * i + 2] - mid[2] }; S[3 * i] = (dot(a, r) + R) * k; S[3 * i + 1] = (R - dot(a, r + 3)) * k; S[3 * i + 2] = 1 + dot(a, r + 6) / (R * 1000); }
    raster(nt, F, S, UV, M, mat, W, W, Z, I, 0, cull); for (int i = 0; i < W * W; i++) if (I[i] >= 0) hit[I[i]]++;
  }
  free(S); free(Z); free(I);
}
