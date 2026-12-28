// Mesh builder shared by the tile worker and the hand-made landmarks.
// Vertex layout (32 bytes): position Int16x4 (x, y, z, top) in tile units, wall Uint16x2 (u, length in cm),
// normal Int8x4 (nx, ny, nz, seed), look Uint8x4 (r, g, b, style | shop << 5 | blank << 6),
// own Int16x2: a point that surely lies inside the building's outline, in tile units; -32768 = belongs to no footprint (see src/walk/gfx/cut.js),
// home Uint8x4: kind of house (kinds.js) and its bits, top of the first storey in 5 cm, height of the others in 2 cm, height of the first floor in 25 cm | windows a storey << 4 (0: as many as the kind has); on a roof the second one is what it is made of; the first is 0 for landmarks and all that has no windows,
// tint Uint16x2: colour of the trim and of the cornice, 15 bits each; the top bits: a side with every second window, a plain back
import earcut from 'earcut';
import { EDGE, FLAG, THING, PART, placer, curtain } from './record.js';

export const ZU = 0.02; // metres per z unit
export const STYLE = { none: 0, row: 1, prewar: 2, glass: 3, slab: 4, ribbon: 5, house: 6, indus: 7, grid: 8, piers: 9, roof: 14, shingle: 15 };
export const SHOP = 32, BLANK = 64;

export class Mesh {
  constructor(unit, cap = 4096) {
    this.unit = unit; this.n = 0; this.ni = 0; this.cap = cap; this.icap = cap * 2;
    this.pos = new Int16Array(cap * 4); this.wall = new Uint16Array(cap * 2); this.nor = new Int8Array(cap * 4); this.look = new Uint8Array(cap * 4); this.own = new Int16Array(cap * 2); this.home = new Uint8Array(cap * 4); this.tint = new Uint16Array(cap * 2); this.hm = [0, 0, 0, 0]; this.tn = [0, 0]; this.small_ = []; /* runs of triangles that only somebody near can see: from, to */ this.ox = this.oy = -32768;
    this.idx = new Uint32Array(this.icap); this.top = 0; this.seed = 0; this.small = 0; // 128: a house below nine metres
  }
  room(v, i) {
    if (this.n + v > this.cap) {
      while (this.n + v > this.cap) this.cap *= 2;
      const g = (a, C, k) => { const b = new C(this.cap * k); b.set(a); return b; };
      this.pos = g(this.pos, Int16Array, 4); this.wall = g(this.wall, Uint16Array, 2); this.nor = g(this.nor, Int8Array, 4); this.look = g(this.look, Uint8Array, 4); this.own = g(this.own, Int16Array, 2); this.home = g(this.home, Uint8Array, 4); this.tint = g(this.tint, Uint16Array, 2);
    }
    if (this.ni + i > this.icap) { while (this.ni + i > this.icap) this.icap *= 2; const b = new Uint32Array(this.icap); b.set(this.idx); this.idx = b; }
  }
  // x, y in metres relative to the tile centre
  v(x, y, z, top, u, len, nx, ny, nz, c, style) {
    const i = this.n++, a = i * 4, s = this.unit;
    this.pos[a] = Math.round(x / s); this.pos[a + 1] = Math.round(y / s); this.pos[a + 2] = Math.round(z / ZU); this.pos[a + 3] = Math.round(top / ZU);
    this.wall[i * 2] = Math.min(65535, u * 100); this.wall[i * 2 + 1] = Math.min(65535, len * 100);
    this.nor[a] = nx * 127; this.nor[a + 1] = ny * 127; this.nor[a + 2] = nz * 127; this.nor[a + 3] = this.seed;
    this.look[a] = c[0]; this.look[a + 1] = c[1]; this.look[a + 2] = c[2]; this.look[a + 3] = style | this.small;
    this.own[i * 2] = this.ox; this.own[i * 2 + 1] = this.oy; const h = this.hm; this.home[a] = h[0]; this.home[a + 1] = h[1]; this.home[a + 2] = h[2]; this.home[a + 3] = h[3]; this.tint[i * 2] = this.tn[0]; this.tint[i * 2 + 1] = this.tn[1]; if (z > this.top) this.top = z;
    return i;
  }
  tri(a, b, c) { this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // vertical wall from a to b (counter-clockwise footprint => outward normal on the right)
  wallQuad(ax, ay, bx, by, z0, z1a, z1b, top, u0, u1, len, c, style) {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;
    this.room(4, 6);
    const i = this.v(ax, ay, z0, top, u0, len, nx, ny, 0, c, style);
    this.v(bx, by, z0, top, u1, len, nx, ny, 0, c, style);
    this.v(bx, by, z1b, top, u1, len, nx, ny, 0, c, style);
    this.v(ax, ay, z1a, top, u0, len, nx, ny, 0, c, style);
    this.quad(i, i + 1, i + 2, i + 3);
  }
  // free quad / triangle with its own face normal
  face(pts, c, style, top = 0, on = null /* a wall with windows: where it starts, its direction, its length */) {
    let nx = 0, ny = 0, nz = 0; for (let k = 0, m = pts.length; k < m; k++) { const p = pts[k], q = pts[(k + 1) % m]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); } // from all corners: where two of them fall together, three are not enough
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.room(pts.length, (pts.length - 2) * 3);
    const i = this.n;
    for (const t of pts) this.v(t[0], t[1], t[2], top || t[2], on ? Math.max(0, (t[0] - on[0]) * on[2] + (t[1] - on[1]) * on[3]) : 0, on ? on[4] : 0, nx, ny, nz, c, style);
    for (let k = 1; k < pts.length - 1; k++) this.tri(i, i + k, i + k + 1);
  }
  // rings: [[x,y,x,y...] outer ccw, holes cw]
  cap2(rings, z, c, style, slope, face) {
    const flat = [], holes = [];
    for (const r of rings) { if (flat.length) holes.push(flat.length / 2); for (const q of r) flat.push(q); }
    const t = earcut(flat, holes.length ? holes : null), i = this.n, N = flat.length / 2;
    this.room(N, t.length);
    let u0 = 1e9, u1 = -1e9; const along = (x, y) => y * slope.nx - x * slope.ny; // window grid of steep faces (One WTC)
    if (face) for (let k = 0; k < N; k++) { const h = along(flat[k * 2], flat[k * 2 + 1]) / Math.hypot(slope.nx, slope.ny); u0 = Math.min(u0, h); u1 = Math.max(u1, h); }
    const nx = slope ? slope.nx : 0, ny = slope ? slope.ny : 0, nz = slope ? slope.nz : 1;
    for (let k = 0; k < N; k++) { const x = flat[k * 2], y = flat[k * 2 + 1], zz = slope ? slope.z(x, y) : z; this.v(x, y, zz, face ? zz + 30 : zz, face ? along(x, y) / Math.hypot(slope.nx, slope.ny) - u0 : 0, face ? u1 - u0 : 0, nx, ny, nz, c, style); }
    for (let k = 0; k < t.length; k++) this.idx[this.ni++] = i + t[k];
  }
  /** skip: walls that are not drawn, 1 << number: 0 looks to the side of ang - 90 degrees, 2 away from it. */
  box(cx, cy, w, d, ang, z0, z1, c, style = 0, croof = c, skip = 0) {
    const ca = Math.cos(ang) / 2, sa = Math.sin(ang) / 2, p = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(cx + i * w * ca - j * d * sa, cy + i * w * sa + j * d * ca);
    for (let k = 0; k < 4; k++) { if (skip >> k & 1) continue; const a = k * 2, b = ((k + 1) % 4) * 2, len = k & 1 ? d : w; this.wallQuad(p[a], p[a + 1], p[b], p[b + 1], z0, z1, z1, z1, 0, len, len, c, style); }
    this.cap2([p], z1, croof, STYLE.roof);
  }
  /** The post of a porch: a prism of three sides with an edge to the house, r its half width. */
  post(x, y, ang, r, z1, c) { const ca = Math.cos(ang) * r, sa = Math.sin(ang) * r, P = [[-1, -1], [1, -1], [0, 1.4]].map(([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca]); for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3]; this.wallQuad(a[0], a[1], b[0], b[1], 0, z1, z1, z1, 0, 0.2, 0.2, c, 0); } }
  // vertical frustum / cone, r1 = 0 gives a cone
  cone(cx, cy, r0, r1, z0, z1, c, n = 8, style = 0, rot = 0) {
    for (let k = 0; k < n; k++) {
      const a = rot + (k / n) * 2 * Math.PI, b = rot + ((k + 1) / n) * 2 * Math.PI;
      const p = [[cx + r0 * Math.cos(a), cy + r0 * Math.sin(a), z0], [cx + r0 * Math.cos(b), cy + r0 * Math.sin(b), z0]];
      if (r1 > 0.01) p.push([cx + r1 * Math.cos(b), cy + r1 * Math.sin(b), z1], [cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), z1]); else p.push([cx, cy, z1]);
      if (r0 > 0.01) this.face(p, c, style, z1); else this.face([[cx, cy, z0], p[2], p[3]], c, style, z1);
    }
  }
  // square bar between two 3D points (cables, truss members)
  bar(p, q, w, c, h = w, style = 0) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.hypot(dx, dy, dz) || 1; let sx = -dy, sy = dx; const k = Math.hypot(sx, sy);
    if (k < 1e-4) { sx = 1; sy = 0; } else { sx /= k; sy /= k; }
    const U = [(-sy * dz) / l, (sx * dz) / l, (sy * dx - sx * dy) / l], a = w / 2, b = h / 2; // up = dir x side
    const o = (P, i, j) => [P[0] + sx * a * i + U[0] * b * j, P[1] + sy * a * i + U[1] * b * j, P[2] + U[2] * b * j];
    const R = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let e = 0; e < 4; e++) { const [i, j] = R[e], [m, n] = R[(e + 1) % 4]; this.face([o(p, i, j), o(q, i, j), o(q, m, n), o(p, m, n)], c, style, Math.max(p[2], q[2])); }
  }
  /** `size` in metres: also sorts the triangles into 16 x 16 cells, so that a part of the tile can be drawn alone. */
  finish(size = 0) {
    const cells = size ? this.sort(size) : null;
    return { cells, n: this.n, ni: this.ni, top: this.top, unit: this.unit, pos: this.pos.slice(0, this.n * 4), wall: this.wall.slice(0, this.n * 2), nor: this.nor.slice(0, this.n * 4), look: this.look.slice(0, this.n * 4), own: this.own.slice(0, this.n * 2), home: this.home.slice(0, this.n * 4), tint: this.tint.slice(0, this.n * 2),
      idx: this.n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni) };
  }
  /** What f builds is seen from near only: it goes to the end of the index, so that a tile far off can leave it out. */
  detail(f) { const a = this.ni; f(); if (this.ni > a) this.small_.push(a / 3, this.ni / 3); }
  /** Twice CELLS x CELLS cells, first the houses, then the small things on and before them. at: where each cell starts in the index; box: x0, y0, x1, y1, top of what it holds, metres from the tile's middle; el, els: the inner points of its houses. */
  sort(size) {
    const G = CELLS, C = G * G * 2, n = this.ni / 3, idx = this.idx, own = this.own, pos = this.pos, u = this.unit, of = new Uint16Array(n), at = new Uint32Array(C + 1), box = new Float32Array(C * 5), out = new Uint32Array(this.ni), g = (v) => Math.max(0, Math.min(G - 1, Math.floor(((v * u) / size + 0.5) * G)));
    for (let r = 0; r < this.small_.length; r += 2) of.fill(G * G, this.small_[r], this.small_[r + 1]);
    for (let t = 0; t < n; t++) { const a = idx[t * 3], has = own[a * 2] > -32768, c = g(has ? own[a * 2 + 1] : pos[a * 4 + 1]) * G + g(has ? own[a * 2] : pos[a * 4]) + of[t]; of[t] = c; at[c + 1] += 3; }
    for (let c = 0; c < C; c++) { at[c + 1] += at[c]; box.set([1e9, 1e9, -1e9, -1e9, 0], c * 5); } const w = at.slice(0, C), els = [], el = new Uint32Array(C + 1);
    for (let t = 0; t < n; t++) { const c = of[t], b = c * 5; for (let k = 0; k < 3; k++) { const a = idx[t * 3 + k], x = pos[a * 4] * u, y = pos[a * 4 + 1] * u, z = pos[a * 4 + 2] * ZU; out[w[c]++] = a; if (x < box[b]) box[b] = x; if (y < box[b + 1]) box[b + 1] = y; if (x > box[b + 2]) box[b + 2] = x; if (y > box[b + 3]) box[b + 3] = y; if (z > box[b + 4]) box[b + 4] = z; } }
    for (let c = 0; c < C; c++) { let px = 1e9, py = 0; for (let i = at[c]; i < at[c + 1]; i += 3) { const a = out[i] * 2; if (own[a] !== px || own[a + 1] !== py) { px = own[a]; py = own[a + 1]; els.push(px, py); } } el[c + 1] = els.length / 2; }
    this.idx = out; return { at, box, el, els: Int16Array.from(els) };
  }
}
export const CELLS = 16; // a side

/** The middle of the widest run on 7 lines across the outline: a point surely inside, also for L-shaped houses and rings (rings as flat x, y lists). */
export function inner(R) {
  const r = R[0]; let y0 = 1e9, y1 = -1e9, w = 0, px = r[0], py = r[1]; for (let i = 1; i < r.length; i += 2) { y0 = Math.min(y0, r[i]); y1 = Math.max(y1, r[i]); }
  for (let k = 1; k < 8; k++) {
    const y = y0 + ((y1 - y0) * k) / 8 + 1e-4, X = []; for (const q of R) for (let i = 0, n = q.length / 2, j = n - 1; i < n; j = i++) if (q[i * 2 + 1] > y !== q[j * 2 + 1] > y) X.push(((q[j * 2] - q[i * 2]) * (y - q[i * 2 + 1])) / (q[j * 2 + 1] - q[i * 2 + 1]) + q[i * 2]);
    X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) if (X[i + 1] - X[i] > w) { w = X[i + 1] - X[i]; px = (X[i] + X[i + 1]) / 2; py = y; }
  }
  return [px, py];
}

const PARAPET = 0.7;
const lerp = (a, b, t) => a + (b - a) * t;

/** One extruded building. rings in metres (outer ring counter-clockwise), bits: per-edge 0 wall, 1 hidden, 2 blank party wall. */
export function addBuilding(M, { rings, base, top, style, flags, shape, rh, dir, wall, roof, bits, low }) {
  M.small = top < 9 ? 128 : 0;
  const outer = rings[0], n = outer.length / 2, shop = flags & 1 ? SHOP : 0; let zr = top - rh;
  if (shape === 1 || shape === 2 || shape === 6) return pitched(M, outer, base, top, zr, style, shape, wall, roof);
  let slope = null;
  if (shape === 5) { // single slope, dir = compass direction the roof faces (downhill)
    const a = (dir * Math.PI) / 180, dx = Math.sin(a), dy = Math.cos(a); let lo = 1e9, hi = -1e9;
    for (let i = 0; i < n; i++) { const t = outer[i * 2] * dx + outer[i * 2 + 1] * dy; lo = Math.min(lo, t); hi = Math.max(hi, t); }
    const w = hi - lo || 1, k = rh / w, l = Math.hypot(k, 1);
    slope = { z: (x, y) => top - rh * ((x * dx + y * dy - lo) / w), nx: (dx * k) / l, ny: (dy * k) / l, nz: 1 / l };
  }
  const flat = shape === 0, cone = shape === 3 || shape === 4, wt = flat || slope ? top : zr;
  const parapet = flat && !low && top - base > 9 && !(flags & 8) ? PARAPET : 0;
  let e = 0;
  if (wt > base + 0.05) for (const r of rings) {
    const N = r.length / 2, len = new Float32Array(N), run = new Int32Array(N);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; len[i] = Math.hypot(r[j * 2] - r[i * 2], r[j * 2 + 1] - r[i * 2 + 1]); }
    // short edges of curved walls share one window grid
    let u = 0, tot = 0, s = 0; const U = new Float32Array(N), T = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const p = (i + N - 1) % N, j = (i + 1) % N;
      if (i > 0) {
        const c = ((r[i * 2] - r[p * 2]) * (r[j * 2] - r[i * 2]) + (r[i * 2 + 1] - r[p * 2 + 1]) * (r[j * 2 + 1] - r[i * 2 + 1])) / ((len[p] * len[i]) || 1);
        if (c < 0.88) { for (; s < i; s++) T[s] = tot; u = 0; tot = 0; }
      }
      U[i] = u; u += len[i]; tot += len[i];
    }
    for (; s < N; s++) T[s] = tot;
    for (let i = 0; i < N; i++, e++) {
      const b = bits ? (bits[e >> 2] >> ((e & 3) * 2)) & 3 : 0;
      if (b === 1) continue;
      const j = (i + 1) % N, ax = r[i * 2], ay = r[i * 2 + 1], bx = r[j * 2], by = r[j * 2 + 1];
      const za = slope ? slope.z(ax, ay) : wt, zb = slope ? slope.z(bx, by) : wt;
      M.wallQuad(ax, ay, bx, by, base, za, zb, slope ? top + 9 : wt, U[i], U[i] + len[i], T[i], wall, style | shop | (b === 2 ? BLANK : 0));
    }
  }
  if (cone) {
    let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += outer[i * 2] / n; cy += outer[i * 2 + 1] / n; }
    const prof = shape === 3 ? [[1, 0], [0, 1]] : [[1, 0], [0.92, 0.38], [0.71, 0.71], [0.38, 0.92], [0, 1]];
    const P = (i, k) => [lerp(cx, outer[i * 2], prof[k][0]), lerp(cy, outer[i * 2 + 1], prof[k][0]), zr + rh * prof[k][1]];
    for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; M.face(k + 2 === prof.length ? [P(i, k), P(j, k), P(i, k + 1)] : [P(i, k), P(j, k), P(j, k + 1), P(i, k + 1)], roof, STYLE.roof, top);
    }
    return;
  }
  if (slope && slope.nz < 0.55) M.cap2(rings, 0, wall, style, slope, true); else M.cap2(rings, top - parapet, roof, STYLE.roof, slope);
  if (base > 6) M.cap2(rings, base, wall, STYLE.none, { nx: 0, ny: 0, nz: -1, z: () => base });
  if (!(flags & 8) && !low) furniture(M, rings, top - parapet, style, wall, top);
}

function pitched(M, r, base, top, zr, style, shape, wall, roof) {
  let o = 0; const d = (i, j) => Math.hypot(r[(j % 4) * 2] - r[(i % 4) * 2], r[(j % 4) * 2 + 1] - r[(i % 4) * 2 + 1]);
  if (d(0, 1) < d(1, 2)) o = 1; // edge o -> o+1 is a long side
  const P = (i, z) => [r[((i + o) % 4) * 2], r[((i + o) % 4) * 2 + 1], z], long = d(o, o + 1), short = d(o + 1, o + 2);
  if (zr > base) for (let i = 0; i < 4; i++) { const a = P(i, 0), b = P(i + 1, 0), l = i & 1 ? short : long; M.wallQuad(a[0], a[1], b[0], b[1], base, zr, zr, zr + 0.6, 0, l, l, wall, style); }
  const A = P(0, zr), B = P(1, zr), C = P(2, zr), D = P(3, zr), mid = (p, q, z) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z];
  const e0 = mid(D, A, top), e1 = mid(B, C, top), rs = style === STYLE.house ? STYLE.shingle : STYLE.roof;
  if (shape === 6) { // barrel vault
    const N = 8, p = []; for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI, t = (1 - Math.cos(a)) / 2, h = zr + (top - zr) * Math.sin(a); p.push([[lerp(B[0], C[0], t), lerp(B[1], C[1], t), h], [lerp(A[0], D[0], t), lerp(A[1], D[1], t), h]]); }
    for (let k = 0; k < N; k++) M.face([p[k][1], p[k][0], p[k + 1][0], p[k + 1][1]], roof, rs, top);
    M.face(p.map((q) => q[0]), roof, 0, top); M.face(p.map((q) => q[1]).reverse(), roof, 0, top);
  } else if (shape === 1) {
    // a little overhang makes the eaves read
    const ox = ((A[0] - D[0]) / short) * 0.35, oy = ((A[1] - D[1]) / short) * 0.35, dz = (0.35 / (short / 2)) * (top - zr);
    M.face([[A[0] + ox, A[1] + oy, zr - dz], [B[0] + ox, B[1] + oy, zr - dz], e1, e0], roof, rs, top);
    M.face([[C[0] - ox, C[1] - oy, zr - dz], [D[0] - ox, D[1] - oy, zr - dz], e0, e1], roof, rs, top);
    M.face([B, C, e1], wall, 0, top); M.face([D, A, e0], wall, 0, top);
  } else {
    const t = Math.min(0.48, short / 2 / long), f0 = [lerp(e0[0], e1[0], t), lerp(e0[1], e1[1], t), top], f1 = [lerp(e1[0], e0[0], t), lerp(e1[1], e0[1], t), top];
    M.face([A, B, f1, f0], roof, rs, top); M.face([C, D, f0, f1], roof, rs, top); M.face([B, C, f1], roof, rs, top); M.face([D, A, f0], roof, rs, top);
  }
}

const inside = (rings, x, y) => {
  let c = false;
  for (const r of rings) for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) if (r[i * 2 + 1] > y !== r[j * 2 + 1] > y && x < ((r[j * 2] - r[i * 2]) * (y - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) c = !c;
  return c;
};
const WOOD = [[104, 82, 62], [88, 72, 58], [120, 98, 74]], MET = [150, 152, 150];
// lift bulkheads, mechanical penthouses and the wooden water tanks of New York roofs
function furniture(M, rings, z, style, wall, top) {
  const r = rings[0], n = r.length / 2; let cx = 0, cy = 0, a2 = 0, best = 0, ang = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, k = r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; a2 += k; cx += (r[i * 2] + r[j * 2]) * k; cy += (r[i * 2 + 1] + r[j * 2 + 1]) * k;
    const l = Math.hypot(r[j * 2] - r[i * 2], r[j * 2 + 1] - r[i * 2 + 1]); if (l > best) { best = l; ang = Math.atan2(r[j * 2 + 1] - r[i * 2 + 1], r[j * 2] - r[i * 2]); }
  }
  cx /= 3 * a2; cy /= 3 * a2; const area = a2 / 2; if (!(area > 150) || !inside(rings, cx, cy)) return;
  let h = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233 + area) * 43758.5453) % 1; const rnd = () => (h = (h * 9301.37 + 0.2113) % 1);
  const ca = Math.cos(ang), sa = Math.sin(ang), s = Math.sqrt(area), at = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
  const dull = wall.map((c) => c * 0.5 + 62);
  if (style === STYLE.glass || style === STYLE.ribbon || (style === STYLE.piers && area > 700)) { if (inside(rings, ...at(s * 0.2, s * 0.2)) && inside(rings, ...at(-s * 0.2, -s * 0.2))) M.box(cx, cy, s * 0.45, s * 0.4, ang, z, z + 3.5 + rnd() * 3, MET); return; }
  const p = at((rnd() - 0.5) * s * 0.35, (rnd() - 0.5) * s * 0.3);
  if (inside(rings, ...p)) M.box(p[0], p[1], 3.2 + rnd() * 2.5, 4 + rnd() * 3, ang, z, z + 2.8 + rnd(), dull);
  if (z > 16 && style !== STYLE.slab ? rnd() < 0.62 : z > 16 && rnd() < 0.2) {
    const q = at((rnd() < 0.5 ? -1 : 1) * s * 0.24, (rnd() - 0.5) * s * 0.4); if (!inside(rings, ...q)) return;
    const R = 1.7 + rnd() * 0.8, H = 3.4 + rnd() * 1.2, c = WOOD[(rnd() * 3) | 0], L = 2.4 + rnd() * 2;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) M.bar([q[0] + i * R * 0.6, q[1] + j * R * 0.6, z], [q[0] + i * R * 0.6, q[1] + j * R * 0.6, z + L], 0.25, [70, 66, 62]);
    M.cone(q[0], q[1], R, R * 0.95, z + L, z + L + H, c, 8); M.cone(q[0], q[1], R * 1.08, 0, z + L + H, z + L + H + 1.3, c.map((v) => v * 0.75), 8);
  } else if (area > 500) for (let k = 0; k < 3; k++) { const q = at((rnd() - 0.5) * s * 0.7, (rnd() - 0.5) * s * 0.6); if (inside(rings, ...q)) M.box(q[0], q[1], 2 + rnd() * 2, 1.6 + rnd(), ang, z, z + 1.2 + rnd(), MET); }
}

// ------------------------------------------------------------------ the houses of record.js
const NO = [0, 0, 0, 0], five = (c) => ((c[0] >> 3) << 10) | ((c[1] >> 3) << 5) | (c[2] >> 3), CEDAR = [[118, 94, 70], [96, 78, 62], [84, 74, 64]], STEEL = [146, 149, 150], area2 = (p) => { let a = 0; for (let i = 0, n = p.length, j = n - 1; i < n; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
/** The part of a flat polygon [[x, y], ...] where a x + b y + c >= 0. */
function half(p, a, b, c) { const o = []; for (let i = 0, n = p.length; i < n; i++) { const q = p[i], r = p[(i + 1) % n], u = a * q[0] + b * q[1] + c, v = a * r[0] + b * r[1] + c; if (u >= 0) o.push(q); if (u >= 0 !== v >= 0) { const t = u / (u - v); o.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } } return o; }
/** One house as decode() gives it, metres from the tile's middle: walls that know how their windows stand, a roof of its kind, and what stands on it. low: phones get no small things. */
export function addHome(M, h, low = false) {
  const { rings, top, base, wall, side, roof } = h, old = h.flags & FLAG.old, typed = h.type & 31; M.small = (h.whole ?? top) < 9 ? 128 : 0; M.seed = h.seed - 128;
  const drop = old && !h.shape && !low && top - base > 9 && !(h.flags & FLAG.plain) ? PARAPET : 0, head = [h.type, h.first, h.storey, 0], t0 = five(h.trim), t1 = five(h.corn), slates = h.style === STYLE.house || h.kind === 4 || h.kind === 5 || h.kind === 7 ? STYLE.shingle : STYLE.roof, cover = (k = h.kind) => { M.hm = [0, k, 0, 0]; }, bare = () => { M.hm = NO; };
  if (old && h.shape && h.shape < 7) { M.hm = typed ? head.map((v, i) => (i === 3 ? h.start : v)) : NO; M.tn = [t0, t1]; let e = null; if (h.edges) { e = new Uint8Array((h.edges.length + 3) >> 2); h.edges.forEach((v, i) => { e[i >> 2] |= (v & 3) << ((i & 3) * 2); }); } addBuilding(M, { rings: rings.map((r) => Array.from(r)), base, top, style: h.style, flags: (h.flags & 11) | 8, shape: h.shape, rh: h.ex[0], dir: h.ex[1], wall, roof, bits: e, low }); return bare(); } // cones, vaults and slopes of the old city; it sets M.small again
  if (!(h.flags & FLAG.step)) { M.under = []; M.bend = h.bend ? { ...h.bend, x: rings[0][0], y: rings[0][1] } : null; } const from = M.n, covered = h.shape === 7 && !(h.par > 0) && !h.wings.some((w) => w.eave < top - 0.4) && roofed(h), under = old ? [] : M.under.filter((p) => Math.abs(p.top - base) < 0.06), rims = old ? null : { top, S: [] }; if (rims) M.under.push(rims);
  let e = 0; for (const r of rings) {
    const n = r.length / 2, len = new Float64Array(n), U = new Float64Array(n), T = new Float64Array(n); for (let i = 0; i < n; i++) { const j = (i + 1) % n; len[i] = T[i] = Math.hypot(r[j * 2] - r[i * 2], r[j * 2 + 1] - r[i * 2 + 1]); }
    if (old) { let u = 0, s = 0; for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, j = (i + 1) % n; if (i && ((r[i * 2] - r[p * 2]) * (r[j * 2] - r[i * 2]) + (r[i * 2 + 1] - r[p * 2 + 1]) * (r[j * 2 + 1] - r[i * 2 + 1])) / (len[p] * len[i] || 1) < 0.88) { for (; s < i; s++) T[s] = u; u = 0; } U[i] = u; u += len[i]; } for (; s < n; s++) T[s] = u; } // short edges of curved walls share one row of windows
    for (let i = 0; i < n; i++, e++) {
      const k = h.edges ? h.edges[e] : 0, c = k & 7; if (c === EDGE.hidden || len[i] < 0.02) continue; const j = (i + 1) % n, front = c === EDGE.front || c === EDGE.shop, blank = c === EDGE.blank, up = top + (old ? 0 : front ? h.par : Math.min(h.par, 0.3)); let foot = base; if (rims) { const w0 = under.length && !blank ? above(M, under, r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1], k, up) : -1; rims.S.push([r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1], up, k, w0 < 0 ? M.n : w0]); if (w0 >= 0) continue; for (const p of under) for (const w of p.S) if (flush(r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1], w)) foot = Math.max(foot, w[4]); } if (up <= foot + 0.05) continue; // over the parapet of the piece below in the same plane, or the two would flicker
      M.hm = typed ? [head[0], head[1], head[2], (h.start & 15) | (k & EDGE.main || curtain(h.type) ? h.start & 240 : 0)] : NO; M.tn = [t0 | (c === EDGE.side ? 32768 : 0), t1 | (c === EDGE.rear ? 32768 : 0)];
      if (rims && h.flags & FLAG.step && front && M.under[0] !== rims) for (const w of M.under[0].S) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]), tx = (w[2] - w[0]) / L, ty = (w[3] - w[1]) / L, x = r[i * 2] - w[0], y = r[i * 2 + 1] - w[1], X = r[j * 2] - w[0], Y = r[j * 2 + 1] - w[1], u = x * tx + y * ty; if (Math.abs(x * ty - y * tx) < 0.5 && Math.abs(X * ty - Y * tx) < 0.5 && X * tx + Y * ty > u && u > -0.5 && u + len[i] < L + 0.5) { U[i] = Math.max(0, u); T[i] = L; break; } } // a narrower piece on the same wall goes on with the windows of that wall and does not begin them anew: so the walk mode counts them, and the same rooms burn
      const short = len[i] < 1.6 && top < 20 && !low, put = () => M.wallQuad(r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1], foot, up, up, up, U[i], U[i] + len[i], T[i], front || old ? wall : side, h.style | (c === EDGE.shop || (old && h.flags & FLAG.shop && !blank) ? SHOP : 0) | (blank ? BLANK : 0)); if (short) M.detail(put); else put(); // from more than a kilometre away a corner of a metre and a half is about a point of the picture
    }
  }
  if (h.shape === 7) pitches(M, h, side, slates, cover, () => { M.hm = typed ? [head[0], head[1], head[2], curtain(h.type) ? h.start & 240 : 0] : NO; M.tn = [t0, t1]; }); if (h.shape !== 7 || !covered) { cover(h.shape === 7 ? 0 : h.kind); M.cap2(rings.map((r) => Array.from(r)), top - drop - (h.shape === 7 ? 0.04 : 0), h.shape === 7 ? [74, 72, 70] : roof, STYLE.roof); }
  if (base > 6 && !(h.flags & FLAG.step)) { bare(); M.cap2(rings.map((r) => Array.from(r)), base, wall, STYLE.none, { nx: 0, ny: 0, nz: -1, z: () => base }); }
  if (h.crown) for (const near of [0, 1]) { const f = () => { for (const q of h.crown) if (q.small === near) { M.hm = [0, 6, 0, 0]; M.face(q.pts.map((p) => [p[0] + rings[0][0], p[1] + rings[0][1], p[2]]), tinge(q.part, h), STYLE.none); } }; if (near) M.detail(f); else f(); }
  const all = h.things, far = all.filter((o) => (o.kind === THING.hut || o.kind === THING.box) && o.top >= 20 && o.w * o.d >= 60); if (far.length) { h.things = far; things(M, h, low, cover, bare); h.things = all.filter((o) => !far.includes(o)); } // a lift house as big as a cottage, on a tall house, is seen for a mile: nothing for near by only
  if (h.things.length) M.detail(() => things(M, h, low, cover, bare)); h.things = all; bare(); if (M.bend) bent(M, from); if (old && !(h.flags & FLAG.plain) && !low) /* what the walk mode makes up on the roofs of the record's own houses is in roofs.pmtiles */ M.detail(() => furniture(M, rings, top - drop, h.style, wall, top)); M.hm = NO; M.tn = [0, 0];
}
const PAINT = { [PART.metal]: [151, 151, 151], [PART.copper]: [121, 150, 137], [PART.gold]: [180, 145, 79], [PART.dark]: [57, 54, 52], [PART.glass]: [62, 70, 78], [PART.wood]: [111, 88, 70] }, tinge = (p, h) => PAINT[p] || (p === PART.wall ? h.wall : p === PART.side ? h.side : p === PART.trim ? h.trim : p === PART.corn ? h.corn : p === PART.roof ? h.roof : h.trim.map((v) => v * 0.9)); // as solid() in src/walk/city/material.js
/** A house that leans or gets narrower, as leanAt() and thin() in src/walk/city/skin/known.js: its corners from number i on are moved. */
function bent(M, i) {
  const { lean, taper, x: x0, y: y0 } = M.bend, P = M.pos, u = M.unit; for (; i < M.n; i++) { const o = i * 4, x = P[o] * u - x0, y = P[o + 1] * u - y0, z = P[o + 2] * ZU; let a = 0, b = 0; for (let k = 0; k < lean.length; k++) { const q = lean[k], r = lean[k + 1]; if (z >= q[0] && (!r || z <= r[0])) { const t = r ? (z - q[0]) / (r[0] - q[0] || 1) : 0; a = q[1] + (r ? (r[1] - q[1]) * t : 0); b = q[2] + (r ? (r[2] - q[2]) * t : 0); break; } }
    for (const [deg, z0, z1, m, p0, p1, p2] of taper) { if (z < z0 || z > z1 + 1) continue; const s = Math.sin(deg * Math.PI / 180), c = Math.cos(deg * Math.PI / 180), p = x * s + y * c, k = p > p2 ? 0 : -m * Math.min(1, (z - z0) / (z1 - z0)) * Math.min(1, Math.max(0, (p - p0) / (p1 - p0))); a += s * k; b += c * k; }
    P[o] = Math.round((x + x0 + a) / u); P[o + 1] = Math.round((y + y0 + b) / u); } }
/** The wall of a storey that stands on the same wall of the storey below, from corner to corner and with the same windows: that one is drawn up to here, and there is nothing to add. Returns the number of its first corner, or -1. */
function above(M, under, ax, ay, bx, by, k, up) { for (const p of under) for (const w of p.S) if (w[5] === k && w[6] >= 0 && Math.abs(w[0] - ax) + Math.abs(w[1] - ay) < 0.25 && Math.abs(w[2] - bx) + Math.abs(w[3] - by) < 0.25) { const i = w[6], z = Math.round(up / ZU); if (M.pos[i * 4 + 2] >= z) return -1; for (let c = 0; c < 4; c++) M.pos[(i + c) * 4 + 3] = z; M.pos[(i + 2) * 4 + 2] = M.pos[(i + 3) * 4 + 2] = z; if (up > M.top) M.top = up; w[6] = -1; return i; } return -1; }
/** Does the wall from a to b stand in the plane of the wall w, over it? */
function flush(ax, ay, bx, by, w) { const dx = w[2] - w[0], dy = w[3] - w[1], l = Math.hypot(dx, dy); if (l < 0.3) return false; const d = (x, y) => Math.abs((x - w[0]) * dy - (y - w[1]) * dx) / l; if (d(ax, ay) > 0.3 || d(bx, by) > 0.3) return false; const t = (((ax + bx) / 2 - w[0]) * dx + ((ay + by) / 2 - w[1]) * dy) / l; return t > -0.2 && t < l + 0.2; }
/** Does the pitched roof of a house lie over all of its outline, so that nobody can see the flat lid below it? */
function roofed(h) {
  const r = h.rings[0], n = r.length, c = Math.cos(h.ang), s = Math.sin(h.ang), L = []; for (let i = 0; i < n; i += 2) { const x = r[i] - r[0], y = r[i + 1] - r[1]; L.push(x * c + y * s, y * c - x * s); } const on = (x, y) => h.wings.some(({ box: b }) => x > b[0] - 0.35 && x < b[2] + 0.35 && y > b[1] - 0.35 && y < b[3] + 0.35);
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; for (let k = 0; k < 4; k++) if (!on(L[i] + (L[j] - L[i]) * k / 4, L[i + 1] + (L[j + 1] - L[i + 1]) * k / 4)) return false; } return h.wings.length === 1 || on((L[0] + L[4]) / 2, (L[1] + L[5]) / 2);
}
/** Pitched roofs: over every rectangle the lowest of its planes, the walls below go up to them. */
function pitches(M, h, wall, style, cover, bare) {
  const P = placer(h), over = h.flags & FLAG.shop ? 0 : 0.3; for (const w of h.wings) {
    const [x0, y0, x1, y1] = w.box, z = (x, y) => Math.min(...w.planes.map((p) => p[0] * x + p[1] * y + p[2])), q = [[x0 - over, y0 - over], [x1 + over, y0 - over], [x1 + over, y1 + over], [x0 - over, y1 + over]];
    cover(); w.planes.forEach((a, i) => { let p = q; w.planes.forEach((b, j) => { if (i !== j && p.length) p = half(p, b[0] - a[0], b[1] - a[1], b[2] - a[2] - (j < i ? 1e-6 : 0)); }); if (p.length > 2 && Math.abs(area2(p)) > 0.05) M.face(p.map(([x, y]) => [...P(x, y), a[0] * x + a[1] * y + a[2]]), h.roof, style); });
    bare(); const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], low = Math.min(h.top, w.eave); for (let k = 0; k < 4; k++) { // gables: from the eaves up to the roof, with a corner wherever two planes meet above the wall
      const a = c[k], b = c[(k + 1) % 4], at = [0, 1]; w.planes.forEach((p, i) => { for (let j = 0; j < i; j++) { const g = w.planes[j], f = (s) => { const x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s; return (p[0] - g[0]) * x + (p[1] - g[1]) * y + p[2] - g[2]; }, u = f(0), v = f(1); if (u * v < 0) at.push(u / (u - v)); } }); at.sort((s, t) => s - t);
      const top = at.map((s) => { const x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s; return [...P(x, y), Math.max(low, z(x, y))]; }); if (Math.max(...top.map((t) => t[2])) < low + 0.15) continue; const tall = curtain(h.type) || (h.type && Math.max(...top.map((t) => t[2])) - low > Math.max(6, h.t * 1.5) && low > 6), A = P(...a), B = P(...b), l = Math.hypot(B[0] - A[0], B[1] - A[1]); M.face([[...P(...a), low], [...P(...b), low], ...top.filter((t, i) => (i > 0 && i < top.length - 1) || t[2] > low + 0.02).reverse()], !tall && (h.flags & FLAG.step || k & 1) ? wall : h.wall, h.type ? h.style | (tall ? 0 : BLANK) : STYLE.none, h.type ? 600 : 0, tall && (l > 3 || curtain(h.type)) ? [...A, (B[0] - A[0]) / l, (B[1] - A[1]) / l, l] : null); // two storeys and more under a slanting top are no gable: a tower has its windows up to there, as in the walk mode. And a front of glass is glass everywhere: a bare wall in the dark tint of its panes stood there black // far under the top: no cornice on it. A corner that stands on the wall already is left out: it came twice, the wall had no direction and was drawn black
    } }
}
/** What stands on the roof of a house and nothing else of it (roofs.pmtiles): the large things, and as detail() what only somebody near can see. */
export const LARGE = (o) => o.kind === THING.tank || (o.w * o.d >= 9 && o.top - o.z0 >= 1.2);
export function addRoof(M, h) { const { things: all } = h, cover = () => { M.hm = [0, h.kind, 0, 0]; }, bare = () => { M.hm = NO; }; h.alone = true; M.small = 0; h.things = all.filter(LARGE); things(M, h, false, cover, bare); h.things = all.filter((o) => !LARGE(o)); if (h.things.length) M.detail(() => things(M, h, false, cover, bare)); h.things = all; M.hm = NO; }
function things(M, h, low, cover, bare) {
  const P = placer(h); for (const o of h.things) {
    const [x, y] = P(o.x, o.y), tall = o.top - o.z0; bare(); if (low && o.kind !== THING.hut && !(o.kind === THING.box && o.w * o.d > 30) && o.kind !== THING.tank) continue;
    if (o.kind === THING.tank) { const r = Math.max(1.2, (o.w + o.d) / 4), lid = o.top - r * 0.46, foot = Math.max(o.z0, lid - Math.min(4.7, r * 1.75)), c = CEDAR[h.seed % 3]; if (foot > (h.alone ? o.z0 : h.top) + 0.6) for (const [i, j] of low ? [] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]) M.bar([x + i * r * 0.6, y + j * r * 0.6, h.alone ? o.z0 : h.top], [x + i * r * 0.6, y + j * r * 0.6, foot], 0.24, [62, 58, 55]); M.cone(x, y, r, r * 0.97, foot, lid, c, low ? 6 : 8); M.cone(x, y, r * 1.06, 0, lid, o.top, [104, 100, 94], low ? 6 : 8); }
    else if (o.kind === THING.porch) { const deep = o.d % 10, a = h.ang + Math.floor(o.d / 10) * Math.PI / 180, nx = Math.sin(a), ny = -Math.cos(a), u = o.w / 2 - 0.12, tx = Math.cos(a), ty = Math.sin(a), f = deep / 2 - 0.12; M.box(x, y, o.w, deep, a, o.z0, o.top, h.trim, STYLE.none, h.roof, 4); for (const s of [-u, u]) M.post(x + tx * s + nx * f, y + ty * s + ny * f, a, 0.1, o.z0, h.trim); M.box(x, y, o.w, deep, a, 0, Math.max(0.2, o.z0 - 2.35), h.side, STYLE.none, [128, 122, 114], 4); } // what looks to the wall of the house is left out
    else if (o.kind === THING.dormer) { const a = h.ang + (o.w * 10 * Math.PI) / 180, w = 1.3, d = 1.9, n = [Math.cos(a), Math.sin(a)], t = [-n[1], n[0]], z1 = Math.max(o.z0 + 0.9, o.top - 0.5), K = (u, v, z) => [x + t[0] * u - n[0] * v, y + t[1] * u - n[1] * v, z], c = h.side; M.face([K(-w / 2, 0, o.z0), K(w / 2, 0, o.z0), K(w / 2, 0, z1), K(0, 0, o.top), K(-w / 2, 0, z1)], c, STYLE.none); M.face([K(-w / 2, -0.03, o.z0 + 0.35).map((v, i) => v), K(w / 2, -0.03, o.z0 + 0.35), K(w / 2, -0.03, z1 - 0.1), K(-w / 2, -0.03, z1 - 0.1)].map((p, i) => [p[0] + t[0] * (i === 0 || i === 3 ? 0.28 : -0.28), p[1] + t[1] * (i === 0 || i === 3 ? 0.28 : -0.28), p[2]]), [70, 78, 88], STYLE.none); for (const s of [-1, 1]) { M.face(s < 0 ? [K(-w / 2, d, o.z0), K(-w / 2, 0, o.z0), K(-w / 2, 0, z1), K(-w / 2, d, z1)] : [K(w / 2, 0, o.z0), K(w / 2, d, o.z0), K(w / 2, d, z1), K(w / 2, 0, z1)], c, STYLE.none); cover(); M.face(s < 0 ? [K(-w / 2 - 0.1, d, z1), K(-w / 2 - 0.1, -0.15, z1), K(0, -0.15, o.top), K(0, d, o.top)] : [K(w / 2 + 0.1, -0.15, z1), K(w / 2 + 0.1, d, z1), K(0, d, o.top), K(0, -0.15, o.top)], h.roof, STYLE.shingle); bare(); } }
    else if (o.kind === THING.stack) M.box(x, y, o.w, o.d, h.ang, h.alone ? o.z0 : Math.min(o.z0, h.top), o.top, h.side, STYLE.none, [44, 42, 40]);
    else M.box(x, y, o.w, o.d, h.ang, o.z0, o.top, o.kind === THING.hut ? h.side.map((v) => v * 0.7 + 34) : tall < 3 && o.w * o.d < 40 ? STEEL : h.side.map((v) => v * 0.5 + 66), STYLE.none, o.kind === THING.hut ? h.roof : STEEL);
  }
}
