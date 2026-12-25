// How far it is from places along their directions to the first triangle.
#include <math.h>
#include <stdlib.h>
static inline double dot(const double *a, const double *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
static inline void cross(const double *a, const double *b, double *c) { c[0] = a[1] * b[2] - a[2] * b[1]; c[1] = a[2] * b[0] - a[0] * b[2]; c[2] = a[0] * b[1] - a[1] * b[0]; }
void shoot(int nt, const int *F, const double *P, int n, const double *O, const double *D, double far, double *out) {
  double *m = malloc(4 * (size_t)nt * sizeof(double) + 8);                  // middle and size of each triangle: most are passed by with these alone
  for (int t = 0; t < nt; t++) { double *q = m + 4 * t, r = 0; for (int i = 0; i < 3; i++) q[i] = (P[3 * F[3 * t] + i] + P[3 * F[3 * t + 1] + i] + P[3 * F[3 * t + 2] + i]) / 3; for (int k = 0; k < 3; k++) { double d[3]; for (int i = 0; i < 3; i++) d[i] = P[3 * F[3 * t + k] + i] - q[i]; double s = dot(d, d); if (s > r) r = s; } q[3] = r * 1.0001 + 1e-12; }
#pragma omp parallel for schedule(dynamic, 64)
  for (int j = 0; j < n; j++) { const double *o = O + 3 * j, *d = D + 3 * j; double best = far, dd = dot(d, d); int hit = 0; if (dd < 1e-20) { out[j] = far + 1; continue; }
    for (int t = 0; t < nt; t++) { const double *q = m + 4 * t; double w[3] = { q[0] - o[0], q[1] - o[1], q[2] - o[2] }, k = dot(w, d) / dd; k = k < 0 ? 0 : k > best ? best : k; double x = w[0] - k * d[0], y = w[1] - k * d[1], z = w[2] - k * d[2]; if (x * x + y * y + z * z > q[3]) continue;
      const double *a = P + 3 * F[3 * t], *b = P + 3 * F[3 * t + 1], *c = P + 3 * F[3 * t + 2]; double e[3], g[3], p[3], s[3], r[3]; for (int i = 0; i < 3; i++) { e[i] = b[i] - a[i]; g[i] = c[i] - a[i]; s[i] = o[i] - a[i]; }
      cross(d, g, p); double de = dot(e, p); if (fabs(de) < 1e-14) continue; double u = dot(s, p) / de; if (u < -1e-6 || u > 1 + 1e-6) continue; cross(s, e, r); double v = dot(r, d) / de; if (v < -1e-6 || u + v > 1 + 1e-6) continue; double h = dot(g, r) / de; if (h > 0 && h < best) { best = h; hit = 1; } }
    out[j] = hit ? best : far + 1; }
  free(m);
}
