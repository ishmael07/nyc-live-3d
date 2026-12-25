// The modelling kit of the rooms. Everything of a room ends in one mesh (and one for glass), so a full shop costs two draw calls. Runs in a worker and in node: no three.js here.
// Frame of a room: x along the front from left to right as one enters, y into the house, z up; metres. A piece stands with its back at y = 0 and shows its face to +y.
const { cos, sin, hypot, PI, max, min, round, abs } = Math;
/** What a surface is made of; the shader (look.js) knows the same numbers. */
export const PAT = Object.fromEntries('plain pic own tile plank terrazzo hex subway brick paintbrick plaster dropceil tin wood steel leather concrete carpet marble wire peg slat mirror food cloth spines screen neon mat quarry checker leaf felt lampshade'.split(' ').map((k, i) => [k, i]));
const hexes = new Map(), hex = (c) => { let r = hexes.get(c); if (!r) hexes.set(c, (r = [c >> 16, (c >> 8) & 255, c & 255])); return r; };
class Buf { constructor(T, s, cap = 4096) { this.s = s; this.a = new T(cap * s); this.n = 0; } push(...v) { if (this.n + v.length > this.a.length) { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; } this.a.set(v, this.n); this.n += v.length; } done() { return this.a.slice(0, this.n); } }

export class Shape {
  constructor(root = null) {
    this.root = root; this.P = new Buf(Float32Array, 3); this.U = new Buf(Float32Array, 2); this.N = new Buf(Int8Array, 4); this.C = new Buf(Uint8Array, 4); this.M = new Buf(Uint8Array, 4); this.I = new Buf(Uint32Array, 3); this.n = 0;
    this.m = root ? root.m : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.st = root ? root.st : []; this.pics = root ? root.pics : null; this.mat(0x888888);
  }
  /** Colour (0xrrggbb as on the screen), roughness, metal, glow 0..1, pattern, and one number of its own 0..1 for the pattern. */
  mat(c, rough = 0.6, metal = 0, glow = 0, pat = 0, par = 0.5) { const q = hex(c); this.c = [q[0], q[1], q[2], round(par * 255)]; this.k = [round(rough * 255), round(metal * 255), round(glow * 255), pat]; return this; }
  // ---- where things go: columns x, y, z of a turn, then the place
  push(x = 0, y = 0, z = 0, rz = 0, rx = 0, ry = 0) {
    const m = this.m, C = cos(rz), S = sin(rz), a = cos(rx), b = sin(rx), e = cos(ry), f = sin(ry), r = [C * e - S * b * f, S * e + C * b * f, -a * f, -S * a, C * a, b, C * f + S * b * e, S * f - C * b * e, a * e], o = new Array(12); this.st.push(m.slice()); // turns about y first, then x, then z
    for (let k = 0; k < 3; k++) { const p = r[k * 3], q = r[k * 3 + 1], w = r[k * 3 + 2]; for (let i = 0; i < 3; i++) o[k * 3 + i] = m[i] * p + m[3 + i] * q + m[6 + i] * w; } for (let i = 0; i < 3; i++) o[9 + i] = m[i] * x + m[3 + i] * y + m[6 + i] * z + m[9 + i]; for (let i = 0; i < 12; i++) m[i] = o[i]; return this;
  }
  pop() { const o = this.st.pop(); for (let i = 0; i < 12; i++) this.m[i] = o[i]; return this; }
  in(x, y, z, rz, f, rx = 0, ry = 0) { this.push(x, y, z, rz, rx, ry); f(this); return this.pop(); }
  /** A point of the present frame in the frame of the room. */
  to(x, y, z = 0) { const m = this.m; return [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]]; }
  v(x, y, z, a, b, c, u, w) { const m = this.m; this.P.push(m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]); this.N.push(round((m[0] * a + m[3] * b + m[6] * c) * 127), round((m[1] * a + m[4] * b + m[7] * c) * 127), round((m[2] * a + m[5] * b + m[8] * c) * 127), 0); this.U.push(u, w); this.C.push(...this.c); this.M.push(...this.k); return this.n++; }
  /** Corners against the clock as seen from outside; uv = [u0, v0, u1, v1] of the first and the third corner. */
  quad(a, b, c, d, uv = null, nm = null) {
    const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; let n = nm; if (!n) { n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; }
    const q = uv || [0, 0, hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])], i = this.n; this.v(...a, ...n, q[0], q[1]); this.v(...b, ...n, q[2], q[1]); this.v(...c, ...n, q[2], q[3]); this.v(...d, ...n, q[0], q[3]); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  tri(a, b, c) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = hypot(...n) || 1, i = this.n; for (const p of [a, b, c]) this.v(...p, n[0] / l, n[1] / l, n[2] / l, p[0] + p[1], p[2]); this.I.push(i, i + 1, i + 2); return this; }
  /** A wide face in small pieces: light is kept in the corners. uv runs in metres along a -> b and a -> d from (u, w). */
  sheet(a, b, d, step = 0.3, u = 0, w = 0) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], L = hypot(...e), H = hypot(...f); if (L < 1e-3 || H < 1e-3) return this; const n = [(e[1] * f[2] - e[2] * f[1]) / L / H, (e[2] * f[0] - e[0] * f[2]) / L / H, (e[0] * f[1] - e[1] * f[0]) / L / H], s = max(1, round(L / step)), t = max(1, round(H / step)), i0 = this.n;
    for (let j = 0; j <= t; j++) for (let i = 0; i <= s; i++) this.v(a[0] + (e[0] * i) / s + (f[0] * j) / t, a[1] + (e[1] * i) / s + (f[1] * j) / t, a[2] + (e[2] * i) / s + (f[2] * j) / t, ...n, u + (L * i) / s, w + (H * j) / t); for (let j = 0; j < t; j++) for (let i = 0; i < s; i++) { const q = i0 + j * (s + 1) + i; this.I.push(q, q + 1, q + s + 2, q, q + s + 2, q + s + 1); } return this;
  }
  /** Box from its lowest to its highest corner. skip: letters of the sides to leave out (b bottom, t top, f face +y, k back, l low x, r high x). */
  box(x0, y0, z0, x1, y1, z1, skip = 'b') {
    if (!skip.includes('f')) this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [-x1, z0, -x0, z1]); if (!skip.includes('k')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, z0, x1, z1]); if (!skip.includes('l')) this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-y1, z0, -y0, z1]); if (!skip.includes('r')) this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [y0, z0, y1, z1]);
    if (!skip.includes('t')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, x1, y1]); if (!skip.includes('b')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, x1, y0]); return this;
  }
  /** A picture of the sheet on a face; the material's colour tints it. */
  pic(name, a, b, c, d, glow = 0, rough = 0.5) { const uv = this.pics(name), k = this.k, own = uv.own; this.k = [round(rough * 255), 0, round(glow * 255), own ? PAT.own : PAT.pic]; this.quad(a, b, c, d, uv); this.k = k; return this; }
  /** The same on the face +y of a box from x0 to x1: upright and readable from the front. */
  face(name, x0, x1, y, z0, z1, glow = 0, rough = 0.5) { return this.pic(name, [x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], glow, rough); }
  /** Turned round z: [[radius, height], ...] from the bottom up; the same point twice makes an edge. */
  turn(L, seg = 10, a0 = 0, a1 = PI * 2, uv = null) {
    let run = 0; for (let j = 0; j + 1 < L.length; j++) { const [r0, z0] = L[j], [r1, z1] = L[j + 1], l = hypot(r1 - r0, z1 - z0); if (l < 1e-6) continue; const nr = (z1 - z0) / l, nz = -(r1 - r0) / l, b = this.n;
      for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, c = cos(a), s = sin(a), t = i / seg, u = uv ? uv[0] + (uv[2] - uv[0]) * t : t * (a1 - a0) * max(r0, r1); this.v(c * r0, s * r0, z0, c * nr, s * nr, nz, u, uv ? uv[1] : run); this.v(c * r1, s * r1, z1, c * nr, s * nr, nz, u, uv ? uv[3] : run + l); }
      for (let i = 0; i < seg; i++) { const q = b + i * 2; if (r0 > 1e-6) this.I.push(q, q + 2, q + 1); if (r1 > 1e-6) this.I.push(q + 1, q + 2, q + 3); } run += l; } return this;
  }
  tube(Q, r, seg = 6) {
    const n = Q.length, b = this.n; for (let i = 0; i < n; i++) { const p = Q[max(0, i - 1)], q = Q[min(n - 1, i + 1)], R = Array.isArray(r) ? r[i] : r, d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...d) || 1, D = d.map((v) => v / l), up = abs(D[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], a = [up[1] * D[2] - up[2] * D[1], up[2] * D[0] - up[0] * D[2], up[0] * D[1] - up[1] * D[0]], al = hypot(...a) || 1; for (let k = 0; k < 3; k++) a[k] /= al; const e = [D[1] * a[2] - D[2] * a[1], D[2] * a[0] - D[0] * a[2], D[0] * a[1] - D[1] * a[0]];
      for (let k = 0; k <= seg; k++) { const t = (k / seg) * PI * 2, c = cos(t), s = sin(t), x = a[0] * c + e[0] * s, y = a[1] * c + e[1] * s, z = a[2] * c + e[2] * s; this.v(Q[i][0] + x * R, Q[i][1] + y * R, Q[i][2] + z * R, x, y, z, (k / seg) * 0.1, i * 0.1); } }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) { const q = b + i * (seg + 1) + k; this.I.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1); } return this;
  }
  bar(a, b, r = 0.012, seg = 5) { return this.tube([a, b], r, seg); }
  /** Rounded lump: half axes, middle. */
  ball(x, y, z, rx, ry = rx, rz = rx, seg = 8, a0 = 0) { const R = max(3, seg >> 1), b = this.n; for (let j = 0; j <= R; j++) { const t = -PI / 2 + a0 + ((PI - a0) * j) / R, c = cos(t), s = sin(t); for (let i = 0; i <= seg; i++) { const a = (i / seg) * PI * 2, X = cos(a) * c, Y = sin(a) * c, l = hypot(X / rx, Y / ry, s / rz) || 1; this.v(x + X * rx, y + Y * ry, z + s * rz, X / rx / l, Y / ry / l, s / rz / l, (i / seg) * rx * 6, (j / R) * rz * 3); } }
    for (let j = 0; j < R; j++) for (let i = 0; i < seg; i++) { const q = b + j * (seg + 1) + i; if (j) this.I.push(q, q + 1, q + seg + 1); if (j < R - 1 || true) this.I.push(q + 1, q + seg + 2, q + seg + 1); } return this; }
  get tris() { return this.I.n / 3; }
  /** The arrays for the graphics card. */
  done() { const idx = this.I.done(); return { n: this.n, pos: this.P.done(), nor: this.N.done(), uv: this.U.done(), col: this.C.done(), mat: this.M.done(), idx: this.n < 65536 ? new Uint16Array(idx) : idx }; }
}

/** A room while it is being furnished: its two meshes, what one bumps into, what keeps light off, places for people, lamps. */
export class Room extends Shape {
  constructor({ W, D, H, seed = 0.5, low = false, pics }) {
    super(); this.W = W; this.D = D; this.H = H; this.low = low; this.pics = pics; this.g = new Shape(this); this.boxes = []; this.occ = []; this.spots = []; this.lamps = []; this.marks = []; this.movers = [];
    let s = (seed * 4294967296) >>> 0 || 1; this.r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  pick(a) { return a[Math.floor(this.r() * a.length) % a.length]; }
  span(a, b) { return a + (b - a) * this.r(); }
  /** Something one cannot walk through: a rectangle of the present frame, z0 to z1. It also takes light off what lies behind it unless it is `thin`. */
  solid(x0, y0, x1, y1, z1 = 1, { z0 = 0, thin = false } = {}) { const a = this.to((x0 + x1) / 2, (y0 + y1) / 2, 0), m = this.m; this.boxes.push({ x: a[0], y: a[1], h: Math.atan2(m[1], m[0]), l: x1 - x0, w: y1 - y0, top: z1 + a[2], v: 0 }); if (!thin) this.shade(x0, y0, z0, x1, y1, z1); return this; }
  /** Only light notices it. */
  shade(x0, y0, z0, x1, y1, z1) { const a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = 0; k < 8; k++) { const p = this.to(k & 1 ? x1 : x0, k & 2 ? y1 : y0, k & 4 ? z1 : z0); for (let i = 0; i < 3; i++) { a[i] = min(a[i], p[i]); a[i + 3] = max(a[i + 3], p[i]); } } this.occ.push(a); return this; }
  /** A place for somebody: kind (staff, line, sit, look, wait), where, which way he faces (local angle), and what else is known about it. */
  spot(kind, x, y, a = 0, o = {}) { const p = this.to(x, y, o.z || 0), m = this.m; this.spots.push({ kind, x: p[0], y: p[1], z: p[2], a: a + Math.atan2(m[1], m[0]), ...o }); return this; }
  /** Something to use: counter, sink, bed ... with the text of its offer. */
  mark(kind, x, y, o = {}) { const p = this.to(x, y, o.z || 0); this.marks.push({ kind, x: p[0], y: p[1], z: p[2], ...o }); return this; }
  /** Light source: power in lux-like units at one metre; warm = accent light, its own channel; wide = size of the bright spot on the ceiling. */
  lamp(x, y, z, p = 1, o = {}) { const q = this.to(x, y, z); this.lamps.push({ x: q[0], y: q[1], z: q[2], p, ...o }); return this; }
  // the four walls as places to put things: local x along the wall, y into the room
  left(y0, len, f) { return this.in(0, y0 + len, 0, -PI / 2, f); }
  right(y0, len, f) { return this.in(this.W, y0, 0, PI / 2, f); }
  back(x0, len, f) { return this.in(x0 + len, this.D, 0, PI, f); }
  front(x0, len, f) { return this.in(x0, this.F, 0, 0, f); }
}
