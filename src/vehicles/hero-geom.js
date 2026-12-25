// Mesh helpers for the close-up models: every vertex also carries aX = (ambient occlusion, movement kind, two parameters).
import { Builder, halfWidthAt } from './geom.js';
import { H, KIND } from './ids.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const rrect = (x0, x1, z0, z1, r, n = 4) => { // outline of a rounded rectangle, always 4 (n + 1) points
  const o = []; for (const [cx, cz, a] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]]) for (let k = 0; k <= n; k++) { const t = ((a + k / n) * Math.PI) / 2; o.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]); } return o;
};
export class HB extends Builder {
  constructor() { super(); this.x = []; this.ax = [1, 0, 0, 0]; this.T = null; }
  set(ao = 1, kind = 0, p = 0, q = 0) { this.ax = [ao, kind, p, q]; return this; }
  vert(p, n, c, mat, u) {
    if (this.T) { const [x, y, z, co, si] = this.T; p = [x + p[0] * co - p[1] * si, y + p[0] * si + p[1] * co, z + p[2]]; n = [n[0] * co - n[1] * si, n[0] * si + n[1] * co, n[2]]; }
    this.x.push(this.ax[0], this.ax[1], this.ax[2], this.ax[3]); return super.vert(p, n, c, mat, u);
  }
  at(x, y, z, a, fn) { this.T = [x, y, z, Math.cos(a), Math.sin(a)]; fn(); this.T = null; return this; }
  raw() { const r = super.raw(); r.aX = new Float32Array(this.x); return r; }
  // strip between two outlines of equal length; closed = join the ends
  strip(A, B, col, mat, closed = true, nA = null, nB = null, uv = null) { const n = A.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; this.quad(A[i], A[j], B[j], B[i], [0, 0, 1], col, mat, uv ? uv(i, j) : null, nA ? [nA[i], nA[j], (nB ?? nA)[j], (nB ?? nA)[i]] : null); } }
  // frame in a side wall: fills the corners of a rectangular hole and puts a rubber gasket in it
  window(side, yw, h, r, col, mat, t = 0.02, yi = yw - 0.014) {
    const up = h.rise ? ([x, z]) => [x, z + ((h.z1 - z) / (h.z1 - h.z0)) * h.rise * ((h.x1 - x) / (h.x1 - h.x0))] : (p) => p, P = (o, y) => o.map(([x, z]) => [x, side * y, z]), a = rrect(h.x0, h.x1, h.z0, h.z1, 0.0001), b = rrect(h.x0, h.x1, h.z0, h.z1, r).map(up), c = rrect(h.x0 + t, h.x1 - t, h.z0 + t, h.z1 - t, Math.max(0.01, r - t)).map(up); /* rise: how much higher the lower edge is at the back */
    this.strip(P(a, yw), P(b, yw), col, mat); this.strip(P(b, yw), P(b, yi), [0.05, 0.05, 0.05], H.RUBBER); this.strip(P(b, yi), P(c, yi - 0.003), [0.05, 0.05, 0.05], H.RUBBER);
  }
  // round bar through a list of points; r = number or one [ru, rv] per point
  tube(path, r, n, col, mat, caps = false) {
    let len = 0; const rings = path.map((p, i) => {
      const t = norm(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), ref = Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], u = norm(cross(t, ref)), v = norm(cross(u, t)), [ru, rv] = Array.isArray(r) ? (Array.isArray(r[i]) ? r[i] : [r[i], r[i]]) : [r, r];
      if (i) len += Math.hypot(...sub(p, path[i - 1]));
      const P = [], N = []; for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); P.push([0, 1, 2].map((q) => p[q] + u[q] * c * ru + v[q] * s * rv)); N.push(norm([0, 1, 2].map((q) => u[q] * c * rv + v[q] * s * ru))); }
      return { P, N, len, p, t }; });
    const vert = Math.abs(rings[0].t[2]) > 0.7 ? 1 : 0;
    for (let i = 0; i + 1 < rings.length; i++) { const a = rings[i], b = rings[i + 1]; this.strip(a.P, b.P, col, mat, true, a.N, b.N, () => [[a.len, 0, vert, 0], [a.len, 0, vert, 0], [b.len, 0, vert, 0], [b.len, 0, vert, 0]]); }
    if (caps) for (const g of [rings[0], rings[rings.length - 1]]) for (let k = 0; k + 2 < n + 1; k += 2) this.quad(g.p, g.P[k], g.P[(k + 1) % n], g.P[(k + 2) % n], [0, 0, 1], col, mat);
  }
  // round thing around an axle along y: profile [[radius, y, mat?, col?], ...]
  lathe(x, z, prof, seg, col, mat, R = 0) {
    for (let k = 0; k + 1 < prof.length; k++) {
      const [r0, y0] = prof[k], [r1, y1, m = mat, c = col] = prof[k + 1], l = Math.hypot(y1 - y0, r1 - r0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l;
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 2 * Math.PI, b = ((i + 1) / seg) * 2 * Math.PI, p = (r, y, t) => [x + r * Math.cos(t), y, z + r * Math.sin(t)], nn = (t) => [nr * Math.cos(t), ny, nr * Math.sin(t)], e = i / seg, f = (i + 1) / seg;
        this.quad(p(r0, y0, a), p(r0, y0, b), p(r1, y1, b), p(r1, y1, a), [0, 1, 0], c, m, [[e, 0, R, r0], [f, 0, R, r0], [f, 0, R, r1], [e, 0, R, r1]], [nn(a), nn(b), nn(b), nn(a)]);
      }
    }
  }
  ball(c, rx, ry, rz, nu, nv, col, mat, v0 = 0, v1 = 1) {
    const P = (i, j) => { const a = (i / nu) * 2 * Math.PI, t = (v0 + (v1 - v0) * (j / nv)) * Math.PI, s = Math.sin(t); return [s * Math.cos(a), s * Math.sin(a), Math.cos(t)]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; this.quad(...q.map((p) => [c[0] + p[0] * rx, c[1] + p[1] * ry, c[2] + p[2] * rz]), [0, 0, 1], col, mat, null, q.map((p) => norm([p[0] / rx, p[1] / ry, p[2] / rz]))); }
  }
  // box with softened edges
  bbox(x0, x1, y0, y1, z0, z1, col, mat, b = 0.015, open = 0) { // open: -1 or 1 leaves out the face that looks to that side of y, and the bottom: a cap over a wheel, seen from inside only
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1], s = [1, -1], q = (i, j, k, a) => [X[i] + (a === 0 ? 0 : s[i] * b), Y[j] + (a === 1 ? 0 : s[j] * b), Z[k] + (a === 2 ? 0 : s[k] * b)];
    for (const i of [0, 1]) { this.quad(q(i, 0, 0, 0), q(i, 1, 0, 0), q(i, 1, 1, 0), q(i, 0, 1, 0), [i * 2 - 1, 0, 0], col, mat); if (open !== i * 2 - 1) this.quad(q(0, i, 0, 1), q(1, i, 0, 1), q(1, i, 1, 1), q(0, i, 1, 1), [0, i * 2 - 1, 0], col, mat); if (!open || i) this.quad(q(0, 0, i, 2), q(1, 0, i, 2), q(1, 1, i, 2), q(0, 1, i, 2), [0, 0, i * 2 - 1], col, mat); }
    for (const i of [0, 1]) for (const j of [0, 1]) { const a = i * 2 - 1, c = j * 2 - 1; this.quad(q(i, j, 0, 0), q(i, j, 1, 0), q(i, j, 1, 1), q(i, j, 0, 1), [a, c, 0], col, mat); this.quad(q(i, 0, j, 0), q(i, 1, j, 0), q(i, 1, j, 2), q(i, 0, j, 2), [a, 0, c], col, mat); if (!open || (j && open !== a)) this.quad(q(0, i, j, 1), q(1, i, j, 1), q(1, i, j, 2), q(0, i, j, 2), [0, a, c], col, mat); for (const k of [0, 1]) this.quad(q(i, j, k, 0), q(i, j, k, 1), q(i, j, k, 2), q(i, j, k, 2), [a, c, k * 2 - 1], col, mat); }
  }
  // plate cut out along x: rows [[x, zLow, zHigh], ...]
  plate(rows, y0, y1, col, mat) {
    for (let i = 0; i + 1 < rows.length; i++) { const [xa, a0, a1] = rows[i], [xb, b0, b1] = rows[i + 1]; for (const [y, s] of [[y0, -1], [y1, 1]]) this.quad([xa, y, a0], [xb, y, b0], [xb, y, b1], [xa, y, a1], [0, s, 0], col, mat); this.quad([xa, y0, a1], [xb, y0, b1], [xb, y1, b1], [xa, y1, a1], [0, 0, 1], col, mat); this.quad([xa, y0, a0], [xb, y0, b0], [xb, y1, b0], [xa, y1, a0], [0, 0, -1], col, mat); }
    for (const [x, a, b] of [rows[0], rows[rows.length - 1]]) this.quad([x, y0, a], [x, y1, a], [x, y1, b], [x, y0, b], [1, 0, 0], col, mat);
  }
  // seated or standing person; forward = local +x. Built last of all, see seal()
  person(x, y, z, a, id, seated, kind = KIND.PERSON) { (this.folk ||= []).push([x, y, z, a, id, seated ? 1 : 0, kind === KIND.DRIVER ? 1 : 0]); }
  /** The vehicle is finished: its simple people follow at the end of the mesh, half of all triangles, so that they need not be drawn where better ones sit. Returns the length of the index without them. */
  seal() { const n = this.i.length; for (const [x, y, z, a, id, sit, drv] of this.folk || []) this.figure(x, y, z, a, id, !!sit, drv ? KIND.DRIVER : KIND.PERSON); return n; }
  figure(x, y, z, a, id, seated, kind) { // b.lite: less than half of the triangles, for phones
    const old = this.ax, q = this.lite, few = (p, ...i) => (q ? i.map((k) => p[k]) : p), P = H.PERSON, c = (k) => [k / 255, 0, 0]; this.set(1, kind, id, 0); const k = 0.94 + 0.10 * ((id * 0.37) % 1), h = seated ? 0.46 : 0.88 * k, tl = 0.52 * k, w = 0.17 + 0.03 * ((id * 0.61) % 1);
    this.at(x, y, z, a, () => {
      const lean = seated ? -0.04 : 0; this.tube(few([[0, 0, h - 0.05], [0.01, 0, h + 0.14], [lean * 0.5 + 0.02, 0, h + tl * 0.68], [lean, 0, h + tl * 0.88], [lean, 0, h + tl * 0.97], [lean, 0, h + tl + 0.05]], 0, 2, 3, 5), few([[w * 0.92, 0.125], [w * 0.88, 0.115], [w * 1.04, 0.125], [w * 1.06, 0.105], [w * 0.72, 0.08], [0.062, 0.062]], 0, 2, 3, 5), q ? 6 : 8, c(1), P);
      const hz = h + tl + 0.18; this.tube([[lean, 0, hz - 0.15], [lean + 0.01, 0, hz - 0.05]], 0.052, q ? 4 : 6, c(0), P); this.ball([lean + 0.018, 0, hz], 0.092, 0.075, 0.118, q ? 6 : 9, q ? 4 : 7, c(0), P); this.ball([lean - 0.010, 0, hz + 0.022], 0.106, 0.086, 0.110, q ? 6 : 9, q ? 2 : 4, c(3), P, 0, 0.46); this.ball([lean - 0.026, 0, hz - 0.002], 0.080, 0.084, 0.112 + (id % 3 ? 0 : 0.05), q ? 5 : 9, q ? 3 : 5, c(3), P);
      for (const s of [1, -1]) {
        if (seated) { this.tube(few([[0.02, s * 0.085, h + 0.02], [0.24, s * 0.10, h + 0.03], [0.43, s * 0.10, h + 0.02]], 0, 2), few([0.078, 0.075, 0.06], 0, 2), q ? 4 : 5, c(2), P); this.tube(few([[0.43, s * 0.10, h + 0.04], [0.44, s * 0.10, 0.25], [0.45, s * 0.10, 0.05]], 0, 2), few([0.06, 0.054, 0.045], 0, 2), q ? 4 : 5, c(2), P); this.box(0.38, 0.62, s * 0.10 - 0.042, s * 0.10 + 0.042, 0.005, 0.085, c(4), P); this.tube(few([[lean, s * w * 0.80, h + tl * 0.92], [lean, s * w * 1.05, h + tl * 0.82], [0.05, s * (w + 0.035), h + 0.21], [0.27, s * 0.09, h + 0.13]], 1, 2, 3), few([0.036, 0.056, 0.045, 0.034], 1, 2, 3), q ? 4 : 6, c(1), P); this.ball([0.30, s * 0.075, h + 0.13], 0.045, 0.035, 0.03, 4, 2, c(0), P); }
        else { const up = s > 0 && id % 2 === 0; this.tube(few([[0, s * 0.085, h], [0.015, s * 0.09, h * 0.52], [0, s * 0.095, 0.05]], 0, 2), few([0.085, 0.065, 0.05], 0, 2), q ? 4 : 5, c(2), P); this.box(-0.07, 0.18, s * 0.095 - 0.045, s * 0.095 + 0.045, 0.005, 0.085, c(4), P);
          const sh = [0, s * w * 1.05, h + tl * 0.82], el = up ? [0.12, s * (w + 0.09), h + tl * 1.12] : [-0.015, s * (w + 0.03), h + 0.24], ha = up ? [0.2, s * (w + 0.02), h + tl * 1.75] : [0.07, s * (w + 0.01), h + 0.0]; this.tube(few([[0, s * w * 0.80, h + tl * 0.92], sh, el, ha], 1, 2, 3), few([0.036, 0.056, 0.044, 0.033], 1, 2, 3), q ? 4 : 6, c(1), P); this.ball(ha, 0.038, 0.034, 0.045, 4, 2, c(0), P); }
      }
      if (id % 4 === 1 && !seated) this.bbox(-0.26, -0.10, -0.14, 0.14, h + 0.12, h + tl * 0.92, c(4), P, 0.03); // backpack
    });
    this.ax = old;
  }
}
// Face (geom.js) with real openings: ys / zs = grid lines, holes = [{y0,y1,z0,z1}]
export function skinCut(f, ys, zs, holes, col, mat, wrap) {
  const { b, sec, inset, dir } = f, w = zs.map((z) => halfWidthAt(sec, z) * inset);
  const Y = [...new Set(ys.flatMap((y) => [y, -y]).map((y) => +y.toFixed(4)))].sort((a, c) => a - c);
  for (let r = 0; r + 1 < zs.length; r++) for (let i = 0; i + 1 < Y.length; i++) {
    const ym = (Y[i] + Y[i + 1]) / 2, zm = (zs[r] + zs[r + 1]) / 2; if (holes.some((h) => ym > h.y0 && ym < h.y1 && zm > h.z0 && zm < h.z1)) continue;
    const cl = (y, k) => Math.max(-w[k], Math.min(w[k], Math.abs(y) >= Y[Y.length - 1] - 1e-6 ? Math.sign(y) * w[k] : y)), q = [[cl(Y[i], r), zs[r]], [cl(Y[i + 1], r), zs[r]], [cl(Y[i + 1], r + 1), zs[r + 1]], [cl(Y[i], r + 1), zs[r + 1]]];
    const st = typeof col === 'function' ? col(ym, zm) : { col, mat }; b.quad(...q.map((p) => f.P(p[0], p[1])), [dir, 0, 0.2], st.col, st.mat, null, q.map((p) => f.N(p[0], p[1])));
  }
  f.rows = zs; if (wrap !== undefined) f.wrap(wrap, typeof col === 'function' ? mat : () => ({ col, mat }));
}
/** A rounded rectangle whose straight edges also have a point at each of us and vs, so that it follows a curved skin. The same number of points whatever r is. */
export const outline = (u0, u1, v0, v1, r, us, vs, n = 4) => { const o = rrect(u0, u1, v0, v1, r, n), q = n + 1, U = [...us].sort((a, b) => a - b), V = [...vs].sort((a, b) => a - b), at = (a, b, v) => Math.max(a, Math.min(b, v)); return [...o.slice(0, q), ...[...U].reverse().map((u) => [at(u0 + r, u1 - r, u), v1]), ...o.slice(q, 2 * q), ...[...V].reverse().map((v) => [u0, at(v0 + r, v1 - r, v)]), ...o.slice(2 * q, 3 * q), ...U.map((u) => [at(u0 + r, u1 - r, u), v0]), ...o.slice(3 * q), ...V.map((v) => [u1, at(v0 + r, v1 - r, v)])]; };
/** A pane with round corners in a curved skin: what fills the corners, a gasket, the glass. at(u, v, off), nor(u, v): the skin; w = { u0, u1, v0, v1, us, vs }: the opening left in it and the lines of its net that cross it. r: radius, in both directions if it is a pair. */
export function curvedPane(b, g, at, nor, w, r, { col, mat, tint, t = 0.018, depth = 0.012, parts }) {
  const [ru, rv] = Array.isArray(r) ? r : [r, r], [tu, tv] = Array.isArray(t) ? t : [t, t], k = ru / rv, R3 = (iu, iv, q) => outline((w.u0 + iu) / k, (w.u1 - iu) / k, w.v0 + iv, w.v1 - iv, q, w.us.map((u) => u / k), w.vs).map(([u, v]) => [u * k, v]);
  const on = (o, d) => o.map(([u, v]) => at(u, v, d)), N = (o) => o.map(([u, v]) => nor(u, v)), K = [0.045, 0.045, 0.05], a = R3(0, 0, 1e-4), c = R3(0, 0, rv), d = R3(tu, tv, Math.max(0.01, rv - tv)), e = R3(-tu * 0.6, -tv * 0.6, rv + tv * 0.6), nc = N(c);
  b.strip(on(a, 0), on(c, 0), col, mat, true, N(a), nc); b.strip(on(e, 0.001), on(c, 0.006), K, H.RUBBER, true, nc); b.strip(on(c, 0.006), on(d, -depth * 0.6), K, H.RUBBER, true, nc);
  for (const [v0, v1, tn] of parts ?? [[w.v0, w.v1, tint]]) { const U = [w.u0 + tu * 0.4, ...[...w.us].sort((p, q) => p - q), w.u1 - tu * 0.4], V = [v0, ...[...w.vs].sort((p, q) => p - q).filter((v) => v > v0 + 0.02 && v < v1 - 0.02), v1]; for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < V.length; j++) { const q = [[U[i], V[j]], [U[i + 1], V[j]], [U[i + 1], V[j + 1]], [U[i], V[j + 1]]]; g.quad(...q.map(([u, v]) => at(u, v, -depth * 0.55)), nor(q[0][0], q[0][1]), [tn, 0, 0], 0, null, N(q)); } }
}
const onFace = (f, pts, off) => pts.map(([y, z]) => f.P(y, z, off));
export function faceWindow(f, g, h, r, tint, col, mat, depth = 0.02, t = 0.022, cols = 4) { // corner fill, gasket and pane
  const { b } = f, a = rrect(h.y0, h.y1, h.z0, h.z1, 0.0001), c = rrect(h.y0, h.y1, h.z0, h.z1, r), d = rrect(h.y0 + t, h.y1 - t, h.z0 + t, h.z1 - t, Math.max(0.01, r - t)), N = (o) => o.map(([y, z]) => f.N(y, z)), K = [0.045, 0.045, 0.05];
  b.strip(onFace(f, a, 0), onFace(f, c, 0), col, mat, true, N(a), N(c)); b.strip(onFace(f, rrect(h.y0 - 0.012, h.y1 + 0.012, h.z0 - 0.012, h.z1 + 0.012, r + 0.012), 0.004), onFace(f, c, 0.004), K, H.RUBBER, true, N(c)); b.strip(onFace(f, c, 0.004), onFace(f, d, -depth * 0.6), K, H.RUBBER);
  const F = Object.create(f); F.b = g; F.patch(h.y0 + 0.004, h.y1 - 0.004, h.z0 + 0.004, h.z1 - 0.004, -depth * 0.55, [tint, 0, 0], 0, cols, 4);
}
export function disc(f, y, z, r, off, col, mat, n = 16, ry = r) { // lens lying on the face
  const { b } = f, c = f.P(y, z, off), e = (k) => { const a = (k / n) * 2 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * ry]; }, N = f.N(y, z);
  for (let k = 0; k < n; k += 2) { const q = [e(k), e(k + 1), e(k + 2)]; b.quad(c, ...q.map((p) => f.P(y + p[0], z + p[1], off)), [f.dir, 0, 0], col, mat, [[0, 0, r, ry], ...q.map((p) => [p[0], p[1], r, ry])], [N, N, N, N]); }
}
export function lampOn(f, y, z, r, mat, bezel = [0.62, 0.64, 0.66], dark = 0, lit = 0) { // bezel, reflector rim, lens; lit: an amber one that always burns
  const { b } = f, O = (q, off) => { const o = []; for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI; o.push(f.P(y + Math.cos(a) * q, z + Math.sin(a) * q, off)); } return o; };
  b.strip(O(r + 0.022, 0.002), O(r + 0.014, 0.020), bezel, H.RIM); b.strip(O(r + 0.014, 0.020), O(r, 0.016), bezel, H.RIM); b.strip(O(r, 0.016), O(r * 0.96, 0.004), bezel, H.RIM); disc(f, y, z, r * 0.97, 0.007, [1, dark, lit], mat);
}
