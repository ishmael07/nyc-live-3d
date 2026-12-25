// Things of a station that come again and again, modelled once and then set down along the platform (Mesh3.put in under.js): columns, lamps, ties, rail clips, benches, baskets, posts.
// A part stands at its own origin: l to the right, a along the track, h up, in metres. What is left white takes the colour it is given when it is set down.
import * as THREE from 'three';
import { THING } from './under.js';
const HF = THREE.DataUtils.toHalfFloat, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const rgb = (hex) => { if (hex[0] === 'r') return hex.match(/\d+/g).map((v) => Math.pow(v / 255, 2.2)); const n = parseInt(hex.replace('#', ''), 16), f = (v) => Math.pow(v / 255, 2.2); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };

export class Part {
  constructor() { this.p = []; this.a = []; this.u = []; this.c = []; this.k = []; this.i = []; this.n = 0; this.col = [1, 1, 1, 1]; this.kind = THING.plain(); this.T = null; }
  /** Colour ('#rrggbb', numbers, or null: the colour it is given later) and kind of what follows. */
  as(kind, col = null, g = 1) { this.kind = kind; const c = col ? (typeof col === 'string' ? rgb(col) : col) : [1, 1, 1]; this.col = [c[0] * g, c[1] * g, c[2] * g, col ? 0 : 1]; return this; }
  /** What fn builds stands at (l, a, h), turned by t radians to the left. */
  at(l, a, h, t, fn) { const was = this.T; this.T = [l, a, h, Math.cos(t), Math.sin(t)]; fn(this); this.T = was; return this; }
  vert(p, n, u, g = 1) { if (this.T) { const [x, y, z, c, s] = this.T; p = [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2]]; n = [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]]; } this.p.push(...p); this.a.push(...n); this.u.push(...u); this.c.push(this.col[0] * g, this.col[1] * g, this.col[2] * g, this.col[3]); this.k.push(HF(this.kind)); return this.n++; }
  /** Four corners; n: one normal, one for each, or none (worked out); uv: one pair for each, or none: metres along the face. */
  quad(A, B, C, D, n = null, uv = null, g = null) {
    const m = n ?? norm(cross(sub(C, A), sub(D, B))), many = Array.isArray(m[0]), q = many ? m[0] : m, X = Math.abs(q[0]), Y = Math.abs(q[1]), Z = Math.abs(q[2]), U = (p) => (Z >= X && Z >= Y ? [p[0], p[1]] : X > Y ? [p[1], p[2]] : [p[0], p[2]]), k = this.n;
    [A, B, C, D].forEach((p, j) => this.vert(p, many ? m[j] : m, uv ? uv[j] : U(p), g ? g[j] : 1)); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  /** A box with bevelled edges (b metres); skip: sides left out, 'lrfbud' (left, right, front = towards -a, back, up, down). */
  box(l0, l1, a0, a1, h0, h1, b = 0, skip = '') {
    const L = [l0, l1], A = [a0, a1], H = [h0, h1], s = [1, -1], P = (i, j, k, x) => [L[i] + (x === 0 ? 0 : s[i] * b), A[j] + (x === 1 ? 0 : s[j] * b), H[k] + (x === 2 ? 0 : s[k] * b)];
    if (!skip.includes('l')) this.quad(P(0, 1, 0, 0), P(0, 0, 0, 0), P(0, 0, 1, 0), P(0, 1, 1, 0), [-1, 0, 0]); if (!skip.includes('r')) this.quad(P(1, 0, 0, 0), P(1, 1, 0, 0), P(1, 1, 1, 0), P(1, 0, 1, 0), [1, 0, 0]);
    if (!skip.includes('f')) this.quad(P(0, 0, 0, 1), P(1, 0, 0, 1), P(1, 0, 1, 1), P(0, 0, 1, 1), [0, -1, 0]); if (!skip.includes('b')) this.quad(P(1, 1, 0, 1), P(0, 1, 0, 1), P(0, 1, 1, 1), P(1, 1, 1, 1), [0, 1, 0]);
    if (!skip.includes('u')) this.quad(P(0, 0, 1, 2), P(1, 0, 1, 2), P(1, 1, 1, 2), P(0, 1, 1, 2), [0, 0, 1]); if (!skip.includes('d')) this.quad(P(0, 1, 0, 2), P(1, 1, 0, 2), P(1, 0, 0, 2), P(0, 0, 0, 2), [0, 0, -1]);
    if (b) for (const i of [0, 1]) for (const j of [0, 1]) { const x = i * 2 - 1, y = j * 2 - 1, r = Math.SQRT1_2, N = (p, q) => { const n = [0, 0, 0]; n[p] = x; n[q] = y; return n; }; // each edge shines from one face over to the next
      const E = (p, a, c, d, e) => this.quad(a, c, d, e, [p[0], p[0], p[1], p[1]]); E([N(0, 1).map((v, k) => (k === 0 ? v : 0)), N(0, 1).map((v, k) => (k === 1 ? v : 0))], P(i, j, 0, 0), P(i, j, 1, 0), P(i, j, 1, 1), P(i, j, 0, 1));
      E([[x, 0, 0], [0, 0, y]], P(i, 0, j, 0), P(i, 1, j, 0), P(i, 1, j, 2), P(i, 0, j, 2)); E([[0, x, 0], [0, 0, y]], P(0, i, j, 1), P(1, i, j, 1), P(1, i, j, 2), P(0, i, j, 2)); void r; }
    return this;
  }
  /** A bar through points; r: its radius or one for each point, seg: sides, caps: closed ends. */
  tube(path, r, seg = 8, caps = false) {
    let len = 0; const R = path.map((p, i) => { const t = norm(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), ref = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = norm(cross(t, ref)), v = cross(u, t), q = Array.isArray(r) ? r[i] : r; if (i) len += Math.hypot(...sub(p, path[i - 1])); const o = []; for (let k = 0; k <= seg; k++) { const a = (k / seg) * 6.283185, c = Math.cos(a), s = Math.sin(a), n = [0, 1, 2].map((e) => u[e] * c + v[e] * s); o.push([[0, 1, 2].map((e) => p[e] + n[e] * q), n, [a * q, len]]); } return { o, t, p }; });
    for (let i = 0; i + 1 < R.length; i++) { const k = this.n; for (const x of [R[i], R[i + 1]]) for (const [p, n, u] of x.o) this.vert(p, n, u); for (let j = 0; j < seg; j++) this.i.push(k + j, k + j + 1, k + seg + 2 + j, k + j, k + seg + 2 + j, k + seg + 1 + j); }
    if (caps) for (const [x, d] of [[R[0], -1], [R[R.length - 1], 1]]) { const n = x.t.map((e) => e * d), c = this.vert(x.p, n, [0, 0]), k = this.n; for (const [p] of x.o) this.vert(p, n, [0, 0]); for (let j = 0; j < seg; j++) this.i.push(c, k + j, k + j + 1); }
    return this;
  }
  /** A round body around an upright axis at (l, a): rings [height, radius], smooth unless a ring says so ([h, r, 1]: an edge). sq: how deep as a share of how wide. */
  lathe(l, a, rings, seg = 12, sq = 1) {
    for (let r = 0; r + 1 < rings.length; r++) { const [h0, r0, e0] = rings[r], [h1, r1, e1] = rings[r + 1], N = (i) => { const d = (j) => { const [x, y] = [rings[j], rings[j + 1]]; return norm([y[0] - x[0], x[1] - y[1], 0]); }, q = d(r); if (i === r ? e0 || r === 0 : e1 || r + 2 === rings.length) return q; const w = i === r ? d(r - 1) : d(r + 1); return norm([q[0] + w[0], q[1] + w[1], 0]); }, n0 = N(r), n1 = N(r + 1), k = this.n;
      for (const [h, R, n] of [[h0, r0, n0], [h1, r1, n1]]) for (let j = 0; j <= seg; j++) { const t = (j / seg) * 6.283185, c = Math.cos(t), s = Math.sin(t); this.vert([l + c * R, a + s * R * sq, h], [c * n[0], s * n[0], n[1]], [t * Math.max(r0, r1), h]); } for (let j = 0; j < seg; j++) this.i.push(k + j, k + j + 1, k + seg + 2 + j, k + j, k + seg + 2 + j, k + seg + 1 + j); }
    return this;
  }
  /** A bar of one cross-section along the track from a0 to a1: P: corners [l, h] one after the other; closed: also from the last to the first; caps: its ends (the outline must bulge outwards). */
  bar(P, a0, a1, closed = true, caps = true, ref = null) {
    const n = P.length, mid = ref || [P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n]; let v = 0; for (let i = 0; i < (closed ? n : n - 1); i++) { const p = P[i], q = P[(i + 1) % n], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let nl = (q[1] - p[1]) / d, nh = -(q[0] - p[0]) / d; if (nl * ((p[0] + q[0]) / 2 - mid[0]) + nh * ((p[1] + q[1]) / 2 - mid[1]) < 0) { nl = -nl; nh = -nh; } this.quad([p[0], a0, p[1]], [p[0], a1, p[1]], [q[0], a1, q[1]], [q[0], a0, q[1]], [nl, 0, nh], [[a0, v], [a1, v], [a1, v + d], [a0, v + d]]); v += d; }
    if (closed && caps) for (const [a, d] of [[a0, -1], [a1, 1]]) { const c = this.vert([mid[0], a, mid[1]], [0, d, 0], mid), k = this.n; for (const p of P) this.vert([p[0], a, p[1]], [0, d, 0], p); for (let j = 0; j < n; j++) this.i.push(c, k + j, k + ((j + 1) % n)); }
    return this;
  }
  /** Rivets with round heads on a face: places [l, a, h], n: the way the face looks. */
  rivets(places, n, r = 0.016, seg = 6) { for (const p of places) { const ref = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = norm(cross(n, ref)), v = cross(n, u), at = (t, q, z) => [0, 1, 2].map((e) => p[e] + u[e] * Math.cos(t) * q + v[e] * Math.sin(t) * q + n[e] * z), top = this.vert(at(0, 0, r * 0.72), n, [0, 0]), k = this.n; for (const [q, z, w] of [[r * 0.72, r * 0.5, 0.75], [r, 0, 1.6]]) for (let j = 0; j < seg; j++) { const t = (j / seg) * 6.283185; this.vert(at(t, q, z), norm([0, 1, 2].map((e) => (u[e] * Math.cos(t) + v[e] * Math.sin(t)) * w + n[e])), [q * Math.cos(t), q * Math.sin(t)]); } for (let j = 0; j < seg; j++) { const e = (j + 1) % seg; this.i.push(top, k + j, k + e, k + j, k + seg + j, k + seg + e, k + j, k + seg + e, k + e); } } return this; }
  done() { return { n: this.n, p: new Float32Array(this.p), a: new Float32Array(this.a), u: new Float32Array(this.u), c: new Float32Array(this.c), k: new Uint16Array(this.k), i: new Uint32Array(this.i) }; }
}
export const part = (fn) => { const p = new Part(); fn(p); return p.done(); }; const sides = [-1, 1];

/** A column of the platforms, built up from plates and angles as they were a hundred years ago (style irt, bmt) or rolled in one piece (ind). Its broad faces look along the track. z: height. */
export function column(style, z) {
  return part((P) => {
    const W = style === 'ind' ? 0.18 : 0.165, D = style === 'ind' ? 0.15 : 0.16, t = 0.018, paint = THING.paint(0.66), split = style !== 'ind', RIB = THING.rivet(0.125), COL = THING.rivet(0.175); P.as(paint);
    for (const d of sides) { // flanges; the older ones are two angles with the edge of the web between them
      const a0 = d > 0 ? D - t : -D, a1 = d > 0 ? D : -D + t; if (!split) P.box(-W, W, a0, a1, 0, z, 0.005, 'ud'); else { for (const e of sides) P.box(e > 0 ? 0.0035 : -W, e > 0 ? W : -0.0035, a0, a1, 0, z, 0.004, 'ud'); P.as(paint, null, 0.4).quad([-0.006, d * (D - 0.007), 0], [0.006, d * (D - 0.007), 0], [0.006, d * (D - 0.007), z], [-0.006, d * (D - 0.007), z], [0, d, 0]).as(paint); }
    }
    P.box(-0.008, 0.008, -D + t, D - t, 0, z, 0, 'fbud'); if (split) for (const e of sides) for (const d of sides) { P.as(RIB); const l = e * 0.02, a0 = d > 0 ? D - t - 0.085 : -D + t, a1 = a0 + 0.085; P.quad([l, a0, 0], [l, a1, 0], [l, a1, z], [l, a0, z], [e, 0, 0], [[-0.0425 + 0.087, 0], [0.0425 + 0.087, 0], [0.0425 + 0.087, z], [-0.0425 + 0.087, z]]); P.as(paint).quad([l, d > 0 ? a0 : a1, 0], [0.008 * e, d > 0 ? a0 : a1, 0], [0.008 * e, d > 0 ? a0 : a1, z], [l, d > 0 ? a0 : a1, z], [0, -d, 0]); } // legs of the angles, riveted through the web
    if (split) { // collar under the girder and a foot, their rivets drawn by the shader
      const c0 = z - 0.36, c1 = z - 0.02, b = 0.013; for (const d of sides) { const w = W + 0.012, y0 = d * D, y1 = d * (D + b), e = 0.004; P.as(COL).quad([-w + e, y1, c0], [w - e, y1, c0], [w - e, y1, c1], [-w + e, y1, c1], [0, d, 0], [[-w, 0.03], [w, 0.03], [w, 0.03 + c1 - c0], [-w, 0.03 + c1 - c0]]).as(paint); for (const q of sides) P.quad([q * (w - e), y1, c0], [q * w, y0, c0], [q * w, y0, c1], [q * (w - e), y1, c1], [[0, d, 0], [q, 0, 0], [q, 0, 0], [0, d, 0]]); P.quad([-w, y0, c0], [w, y0, c0], [w - e, y1, c0], [-w + e, y1, c0], [0, 0, -1]);
        const f = W + 0.02, o = d * (D + 0.015); P.as(COL).quad([-f, o, 0], [f, o, 0], [f, o, 0.16], [-f, o, 0.16], [0, d, 0], [[-f, 0], [f, 0], [f, 0.16], [-f, 0.16]]).as(paint).quad([-f, o, 0.16], [f, o, 0.16], [f, y0, 0.166], [-f, y0, 0.166], [0, 0, 1]); for (const q of sides) P.quad([q * f, o, 0], [q * f, y0, 0], [q * f, y0, 0.16], [q * f, o, 0.16], [q, 0, 0]); }
      for (const e of sides) P.box(e > 0 ? W : -W - 0.05, e > 0 ? W + 0.05 : -W, -D - 0.01, D + 0.01, z - 0.05, z, 0, 'u'); P.box(-W - 0.06, W + 0.06, -D - 0.05, D + 0.05, 0, 0.018, 0, 'd');
    } else { P.as(THING.stone(), '#55504a').box(-W - 0.03, W + 0.03, -D - 0.03, D + 0.03, 0, 0.02, 0, 'd'); }
  });
}
/** One of the black columns that stand between the tracks every five feet, with its knee braces; h0, h1: from the bed to the beam. */
export const post = (h0, h1, w = 0.13, d = 0.11, knees = true) => part((P) => {
  P.as(THING.paint(0.34)); for (const s of sides) { P.box(s > 0 ? w - 0.014 : -w, s > 0 ? w : -w + 0.014, -d, d, h0, h1, 0, 'ud'); } P.box(-w + 0.014, w - 0.014, -0.007, 0.007, h0, h1, 0, 'lrud'); P.as(THING.rivet(0.11)); for (const s of sides) P.quad([s * (w + 0.0015), -d, h0], [s * (w + 0.0015), d, h0], [s * (w + 0.0015), d, h1], [s * (w + 0.0015), -d, h1], [s, 0, 0], [[-d, h0], [d, h0], [d, h1], [-d, h1]]);
  P.as(THING.paint(0.3)); P.box(-w - 0.05, w + 0.05, -d - 0.04, d + 0.04, h0, h0 + 0.03, 0, 'd'); if (knees) for (const s of sides) { const y = 0.012; for (const e of sides) P.quad([s * w, e * y, h1 - 0.42], [s * (w + 0.42), e * y, h1], [s * (w + 0.30), e * y, h1], [s * w, e * y, h1 - 0.30], [0, e, 0]); P.quad([s * w, -0.05, h1 - 0.42], [s * w, 0.05, h1 - 0.42], [s * (w + 0.42), 0.05, h1], [s * (w + 0.42), -0.05, h1], norm([s, 0, -1])); }
});
/** The flat bar that props the roof beam over the edge, from the column's collar outwards (+l) and up. */
export const brace = part((P) => { const t = 0.045, a = [0.165, -0.36], b = [0.98, 0.02], d = 0.05; for (const e of sides) P.as(THING.paint(0.66)).quad([a[0], e * t, a[1] - d], [b[0], e * t, b[1] - d], [b[0], e * t, b[1] + d], [a[0], e * t, a[1] + d], [0, e, 0]); P.quad([a[0], -t, a[1] - d], [a[0], t, a[1] - d], [b[0], t, b[1] - d], [b[0], -t, b[1] - d], [0.42, 0, -0.9]).quad([a[0], -t, a[1] + d], [a[0], t, a[1] + d], [b[0], t, b[1] + d], [b[0], -t, b[1] + d], [-0.42, 0, 0.9]); P.box(0.15, 0.27, -0.06, 0.06, -0.5, -0.26, 0, 'l'); });
/** Lamps over the platform, eight feet long, two tubes one behind the other. trough: a steel reflector around them; else a flat housing. The middle of the tubes is the origin. */
export const lamp = (trough, bright = 14) => part((P) => {
  const L = 1.5, w = trough ? 0.155 : 0.07;
  if (trough) { P.as(THING.paint(0.4), '#3b3d3e').bar([[-w - 0.012, -0.035], [-w - 0.012, 0.0], [-0.075, 0.115], [0.075, 0.115], [w + 0.012, 0.0], [w + 0.012, -0.035]], -L, L, false, false, [0, 0]); for (const s of sides) P.quad([s * w, -L, -0.035], [s * w, L, -0.035], [s * (w + 0.012), L, -0.035], [s * (w + 0.012), -L, -0.035], [0, 0, -1]); P.as(THING.plain(0.6), '#e9e8e2').bar([[-w, -0.035], [-0.06, 0.088], [0.06, 0.088], [w, -0.035]], -L, L, false, false, [0, 0.4]); for (const a of [-1.42, 0, 1.42]) P.as(THING.metal(0.5), '#a9abaa').box(-0.105, 0.105, a - (a ? 0.075 : 0.05), a + (a ? 0.075 : 0.05), -0.028, 0.06, 0, 'u'); }
  else { P.as(THING.paint(0.55), '#c9cac6').box(-w, w, -L, L, 0.045, 0.105, 0, ''); for (const s of sides) P.quad([s * w, -L, 0.05], [s * w, L, 0.05], [s * 0.135, L, 0.012], [s * 0.135, -L, 0.012], [s * 0.7, 0, 0.7]); for (const a of [-1.42, 0, 1.42]) P.as(THING.plain(0.5), '#dad8cf').box(-0.024, 0.024, a - (a ? 0.016 : 0.05), a + (a ? 0.016 : 0.05), -0.026, 0.046, 0, 'u'); }
  for (const s of sides) { P.as(THING.light(bright), [1, 0.975, 0.92]).tube([[0, s * 0.075, 0], [0, s * 1.385, 0]], 0.019, 6); P.as(THING.metal(0.6), '#c6c6c2').tube([[0, s * 0.052, 0], [0, s * 0.077, 0]], 0.0198, 6); P.tube([[0, s * 1.383, 0], [0, s * 1.408, 0]], 0.0198, 6); }
});
/** A tie block with its plate and the clips of the rail; the rail's middle is the origin. tie: the same for tracks further away. */
export const block = part((P) => { P.as(THING.wood(0.12), '#2c241d').box(-0.42, 0.42, -0.115, 0.115, -0.235, -0.165, 0, 'd'); P.as(THING.paint(0.2), '#3a2c22').box(-0.19, 0.19, -0.09, 0.09, -0.165, -0.147, 0, 'd'); for (const s of sides) P.as(THING.paint(0.3), '#4a382b').box(s > 0 ? 0.062 : -0.125, s > 0 ? 0.125 : -0.062, -0.028, 0.028, -0.147, -0.112, 0, 'd'); });
export const tie = part((P) => { P.as(THING.wood(0.12), '#2c241d').box(-0.42, 0.42, -0.115, 0.115, -0.235, -0.155, 0, 'dlr'); });
/** What holds the third rail and the board over it; the way to the board's back is +l. */
export const perch = part((P) => { P.as(THING.wood(0.1), '#2b241e').box(-0.2, 0.34, -0.11, 0.11, -0.235, -0.16, 0, 'd'); P.as(THING.plain(0.5), '#6b2f22').lathe(0, 0, [[-0.16, 0.072, 1], [-0.10, 0.055], [-0.05, 0.072, 1]], 7); P.as(THING.paint(0.3), '#3a3531').tube([[0.27, 0, -0.16], [0.27, 0, 0.16], [0.2, 0, 0.235], [-0.05, 0, 0.245]], 0.018, 4); });
/** A lamp post of the open platforms: a slim pole that bends over like a swan's neck, a bell of sheet metal at its end. The arm points to +l; two: one to each side. */
export const goose = (two) => part((P) => {
  const c = '#6c7470', G = THING.paint(0.5); P.as(G, c).tube([[0, 0, 0], [0, 0, two ? 3.62 : 3.1]], 0.045, 8); P.lathe(0, 0, [[0, 0.10, 1], [0.05, 0.10], [0.09, 0.062, 1], [0.30, 0.062], [0.34, 0.046, 1]], 10);
  for (const s of two ? [1, -1] : [1]) { const R = 0.455, arc = []; for (let i = 0; i <= 9; i++) { const t = Math.PI * (1 - i / 9); arc.push([s * (R + Math.cos(t) * R), 0, 3.1 + Math.sin(t) * R * 1.15]); } arc.push([s * 2 * R, 0, 3.0]); P.as(G, c).tube(arc, 0.032, 7); P.as(G, c).lathe(s * 2 * R, 0, [[3.02, 0.05, 1], [3.0, 0.09], [2.93, 0.11], [2.86, 0.15], [2.80, 0.235, 1], [2.785, 0.24, 1]], 14); P.as(THING.plain(0.5), '#d9d8cf').lathe(s * 2 * R, 0, [[2.785, 0.236, 1], [2.83, 0.17], [2.90, 0.10, 1]], 12); P.as(THING.light(17), [1, 0.93, 0.80]).lathe(s * 2 * R, 0, [[2.80, 0.001], [2.805, 0.055], [2.85, 0.07], [2.90, 0.045, 1]], 9); }
});
/** The oak bench of the platforms. two: seats on both sides of one back, for the middle of a platform; else its back is towards +l. */
export const bench = (two, n = 5) => part((P) => {
  const U = 0.61, L = (n * U) / 2, oak = THING.wood(0.66), c = '#2f1e10'; P.as(oak, c);
  for (const s of two ? sides : [-1]) { const o = two ? s * 0.27 : 0, d = two ? s : -1; for (const x of [-0.165, 0, 0.165]) P.box(o + x - 0.078, o + x + 0.078, -L, L, 0.405, 0.447, 0.007); P.box(o + d * 0.17 - 0.02, o + d * 0.17 + 0.02, -L, L, 0.335, 0.405, 0.004);
    for (let i = 0; i <= n; i++) { const a = -L + i * U, end = i === 0 || i === n, x0 = o + d * (end ? 0.255 : 0.20), x1 = o - d * 0.245; P.box(Math.min(x0, x1), Math.max(x0, x1), a - 0.022, a + 0.022, end ? 0 : 0.447, 0.66, 0.006); P.box(Math.min(x0, x1) - 0.012, Math.max(x0, x1) + 0.012, a - 0.032, a + 0.032, 0.655, 0.69, 0.008); P.as(THING.wood(0.42), '#7d6248').box(Math.min(x0, x1) - 0.004, Math.max(x0, x1) + 0.004, a - 0.025, a + 0.025, 0.6895, 0.6915, 0.0008); P.as(oak, c); } } // the tops are worn light by thousands of sleeves
  const b = two ? 0 : 0.245; for (const h of [0.52, 0.685]) P.box(b - 0.018, b + 0.018, -L, L, h, h + 0.15, 0.006); P.box(b - 0.034, b + 0.034, -L - 0.02, L + 0.02, 0.835, 0.872, 0.009); P.as(THING.wood(0.3), '#2c1a10'); for (let i = 1; i < n; i += 2) P.box(two ? -0.44 : -0.2, two ? 0.44 : 0.2, -L + i * U - 0.03, -L + i * U + 0.03, 0, 0.405, 0.004, 'u');
});
/** The litter basket: steel slats, a lid with a round hole, a bag. */
export const basket = part((P) => { const n = 22, R = 0.285; P.as(THING.paint(0.42), '#17191a'); for (let i = 0; i < n; i++) P.at(0, 0, 0, (i / n) * 6.283185, () => P.box(R - 0.008, R + 0.004, -0.029, 0.029, 0.07, 0.83, 0.002, 'ud')); for (const [h, r, e] of [[0, R + 0.006, 0.07], [0.40, R + 0.008, 0.05], [0.80, R + 0.010, 0.05]]) P.lathe(0, 0, [[h, r, 1], [h + e, r, 1]], 22); P.as(THING.plain(0.6), '#0c0d0e').lathe(0, 0, [[0.06, 0.25], [0.82, 0.262]], 14); P.as(THING.plain(0.35), '#1c1f20').lathe(0, 0, [[0.83, R + 0.02, 1], [0.87, R + 0.022], [0.945, R - 0.02], [0.985, 0.17, 1], [0.93, 0.155, 1], [0.86, 0.15]], 22); });
/** A rod from the ceiling with its plate and nut; z: how long. The lower end is the origin. */
export const rod = (z) => part((P) => { P.as(THING.paint(0.45), '#141516').tube([[0, 0, -0.02], [0, 0, z]], 0.013, 8); P.box(-0.06, 0.06, -0.06, 0.06, z - 0.012, z, 0.003, 'u'); P.lathe(0, 0, [[z - 0.03, 0.026, 1], [z - 0.012, 0.026, 1]], 6); P.box(-0.022, 0.022, -0.03, 0.03, -0.02, 0.025, 0.004); });
/** A clamp around a pipe of radius r that runs along the track, hung on two short rods. */
export const clamp = (r, z) => part((P) => { P.as(THING.paint(0.3), '#5c5a55'); const n = 10; for (let i = 0; i < n; i++) { const t = (i / n) * 6.283185, u = ((i + 1) / n) * 6.283185, R = r + 0.007, p = (a, y) => [Math.cos(a) * R, y, Math.sin(a) * R], m = (a) => [Math.cos(a), 0, Math.sin(a)]; P.quad(p(t, -0.02), p(t, 0.02), p(u, 0.02), p(u, -0.02), [m(t), m(t), m(u), m(u)]); } if (z > r) P.tube([[0, 0, r], [0, 0, z]], 0.009, 6); });
/** A pipe joint: a thicker ring with bolts. */
export const flange = (r) => part((P) => { P.as(THING.paint(0.5)); const n = 10, R = r * 1.32; for (const [a, b, q] of [[-0.05, -0.02, r * 1.16], [-0.02, 0.02, R], [0.02, 0.05, r * 1.16]]) for (let i = 0; i < n; i++) { const t = (i / n) * 6.283185, u = ((i + 1) / n) * 6.283185, p = (x, y, w) => [Math.cos(x) * w, y, Math.sin(x) * w], m = (x) => [Math.cos(x), 0, Math.sin(x)]; P.quad(p(t, a, q), p(t, b, q), p(u, b, q), p(u, a, q), [m(t), m(t), m(u), m(u)]); for (const [y, d] of [[a, -1], [b, 1]]) P.quad(p(t, y, r * 0.9), p(u, y, r * 0.9), p(u, y, q), p(t, y, q), [0, d, 0]); } });
/** The black kiosk with a bright screen on both sides and the slim one that calls for help; the screens are pictures of their own (station.js). */
export const totem = part((P) => { P.as(THING.metal(0.62), '#8e9295').box(-0.42, 0.42, -0.085, 0.085, 0.0, 2.02, 0.012, 'd'); P.as(THING.plain(0.7), '#0a0b0c'); for (const d of sides) P.quad([-0.385, d * 0.0862, 0.62], [0.385, d * 0.0862, 0.62], [0.385, d * 0.0862, 1.98], [-0.385, d * 0.0862, 1.98], [0, d, 0]); P.as(THING.metal(0.5), '#6d7072').box(-0.47, 0.47, -0.16, 0.16, 0, 0.03, 0.006, 'd'); });
export const help = part((P) => { P.as(THING.plain(0.6), '#1c4fa0').box(-0.13, 0.13, -0.09, 0.09, 0.0, 2.25, 0.018, 'd'); P.as(THING.metal(0.6), '#b9bcbe'); for (const d of sides) { P.quad([-0.10, d * 0.0912, 1.02], [0.10, d * 0.0912, 1.02], [0.10, d * 0.0912, 1.46], [-0.10, d * 0.0912, 1.46], [0, d, 0]); P.as(THING.plain(0.5), '#a3171b'); P.at(-0.045, d * 0.092, 1.14, 0, () => P.rivets([[0, 0, 0]], [0, d, 0], 0.03, 12)); P.as(THING.plain(0.5), '#1d6a35'); P.at(0.045, d * 0.092, 1.14, 0, () => P.rivets([[0, 0, 0]], [0, d, 0], 0.03, 12)); P.as(THING.metal(0.6), '#b9bcbe'); } P.as(THING.light(9), [0.12, 0.35, 1.0]).lathe(0, 0, [[2.25, 0.05, 1], [2.36, 0.05], [2.40, 0.03], [2.41, 0.001]], 12); });
