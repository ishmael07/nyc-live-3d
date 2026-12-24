// Mesh builder shared by the tile worker and the hand-made landmarks.
// Vertex layout (24 bytes): position Int16x4 (x, y, z, top) in tile units, wall Uint16x2 (u, length in cm),
// normal Int8x4 (nx, ny, nz, seed), look Uint8x4 (r, g, b, style | shop << 5 | blank << 6),
// own Int16x2: a point that surely lies inside the building's outline, in tile units; -32768 = belongs to no footprint (see src/walk/gfx/cut.js)
import earcut from 'earcut';

export const ZU = 0.02; // metres per z unit
export const STYLE = { none: 0, row: 1, prewar: 2, glass: 3, slab: 4, ribbon: 5, house: 6, indus: 7, grid: 8, piers: 9, roof: 14, shingle: 15 };
export const SHOP = 32, BLANK = 64;

export class Mesh {
  constructor(unit, cap = 4096) {
    this.unit = unit; this.n = 0; this.ni = 0; this.cap = cap; this.icap = cap * 2;
    this.pos = new Int16Array(cap * 4); this.wall = new Uint16Array(cap * 2); this.nor = new Int8Array(cap * 4); this.look = new Uint8Array(cap * 4); this.own = new Int16Array(cap * 2); this.ox = this.oy = -32768;
    this.idx = new Uint32Array(this.icap); this.top = 0; this.seed = 0; this.small = 0; // 128: a house below nine metres
  }
  room(v, i) {
    if (this.n + v > this.cap) {
      while (this.n + v > this.cap) this.cap *= 2;
      const g = (a, C, k) => { const b = new C(this.cap * k); b.set(a); return b; };
      this.pos = g(this.pos, Int16Array, 4); this.wall = g(this.wall, Uint16Array, 2); this.nor = g(this.nor, Int8Array, 4); this.look = g(this.look, Uint8Array, 4); this.own = g(this.own, Int16Array, 2);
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
    this.own[i * 2] = this.ox; this.own[i * 2 + 1] = this.oy; if (z > this.top) this.top = z;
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
  face(pts, c, style, top = 0) {
    const [p, q, r] = pts; let nx = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), nz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.room(pts.length, (pts.length - 2) * 3);
    const i = this.n;
    for (const t of pts) this.v(t[0], t[1], t[2], top || t[2], 0, 0, nx, ny, nz, c, style);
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
  box(cx, cy, w, d, ang, z0, z1, c, style = 0, croof = c) {
    const ca = Math.cos(ang) / 2, sa = Math.sin(ang) / 2, p = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(cx + i * w * ca - j * d * sa, cy + i * w * sa + j * d * ca);
    for (let k = 0; k < 4; k++) { const a = k * 2, b = ((k + 1) % 4) * 2, len = k & 1 ? d : w; this.wallQuad(p[a], p[a + 1], p[b], p[b + 1], z0, z1, z1, z1, 0, len, len, c, style); }
    this.cap2([p], z1, croof, STYLE.roof);
  }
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
    return { cells, n: this.n, ni: this.ni, top: this.top, unit: this.unit, pos: this.pos.slice(0, this.n * 4), wall: this.wall.slice(0, this.n * 2), nor: this.nor.slice(0, this.n * 4), look: this.look.slice(0, this.n * 4), own: this.own.slice(0, this.n * 2),
      idx: this.n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni) };
  }
  /** at: where each cell starts in the index; box: x0, y0, x1, y1, top of what it holds, metres from the tile's middle; el, els: the inner points of its houses. */
  sort(size) {
    const G = CELLS, C = G * G, n = this.ni / 3, idx = this.idx, own = this.own, pos = this.pos, u = this.unit, of = new Uint8Array(n), at = new Uint32Array(C + 1), box = new Float32Array(C * 5), out = new Uint32Array(this.ni), g = (v) => Math.max(0, Math.min(G - 1, Math.floor(((v * u) / size + 0.5) * G)));
    for (let t = 0; t < n; t++) { const a = idx[t * 3], has = own[a * 2] > -32768, c = g(has ? own[a * 2 + 1] : pos[a * 4 + 1]) * G + g(has ? own[a * 2] : pos[a * 4]); of[t] = c; at[c + 1] += 3; }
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
