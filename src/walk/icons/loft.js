// Round bodies: a skin laid over closed loops, for arenas and stadiums.
const { max, min, hypot, floor, round } = Math;
/** Skin over closed loops: at(i, k) = point i of loop k, from below upwards. Bays of w metres carry the pattern of the surface. */
export function skin(M, n, m, at, L, w = 0, h = 0, flip = false) {
  const p = []; for (let k = 0; k <= m; k++) for (let i = 0; i <= n; i++) p.push(at(i % n, k)); const q = (i, k) => p[max(0, min(m, k)) * (n + 1) + ((i % n) + n) % n], W = w ? L / round(L / w) : 0, id = [], s = flip ? -1 : 1, run = []; for (let i = 0; i <= n; i++) { let t = 0; run.push(0); for (let k = 1; k <= m; k++) { const a = q(i, k - 1), b = q(i, k); t += hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); run.push(t); } }
  const top = max(...run), H = h && w ? top / round(top / h) : 0; for (let k = 0; k <= m; k++) for (let i = 0; i <= n; i++) { const a = q(i - 1, k), b = q(i + 1, k), c = q(i, k - 1), d = q(i, k + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = (hypot(...N) || 1) * s, o = q(i, k); id.push(M.v(...o, N[0] / l, N[1] / l, N[2] / l, (i / n) * L, run[i * (m + 1) + k] * (H ? top / (run[i * (m + 1) + m] || top) : 1), W, H)); }
  for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const a = id[k * (n + 1) + i], b = id[k * (n + 1) + i + 1], c = id[(k + 1) * (n + 1) + i + 1], d = id[(k + 1) * (n + 1) + i]; flip ? M.i.push(a, c, b, a, d, c) : M.i.push(a, b, c, a, c, d); }
}
const mix = (A, B, t) => A.map((v, i) => v + (B[i] - v) * t);
/** The point at the share s of a list of points. */
export const ease = (P, s) => { const t = s * (P.length - 1), i = min(P.length - 2, floor(t)); return mix(P[i], P[i + 1], t - i); };
/** A drawing laid round a drum: from angle a to b (counter-clockwise, as one reads it from outside), out at r, between the heights z0 and z1. uv: its place on the sheet (kit.js, decal). */
export function wrap(M, uv, r, a, b, z0, z1, m) { for (let i = 0; i < m; i++) { const f = i / m, g = (i + 1) / m, p = a + (b - a) * f, q = a + (b - a) * g, u = uv[0] + (uv[2] - uv[0]) * f, v = uv[0] + (uv[2] - uv[0]) * g, P = (t, z) => [Math.cos(t) * r, Math.sin(t) * r, z]; M.quad(P(p, z0), P(q, z0), P(q, z1), P(p, z1), { uv: [[u, uv[1]], [v, uv[1]], [v, uv[3]], [u, uv[3]]] }); } }
