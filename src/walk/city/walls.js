// From the record of one house to its walls: straight runs of the footprint, how high each piece goes, and the wall itself with real openings cut out.
import { DIM, TYPES, rnd, storeys, layout, columns, ironW, ironWin } from './grammar.js';
import { SLOT, KID } from './parts.js';
import { turner } from './solids.js';
import { SMALL as COTTAGE, pitched, wishes, porch, driveway } from './cottage.js';
import { shares } from './tenants.js';
const { max, min, abs, hypot, round, floor } = Math;

/** Growing typed arrays: a chunk has up to a few hundred thousand numbers. The store is kept for the next chunk, only the finished part is copied out. */
const STORE = {};
export class Buf {
  constructor(T, n, key) { this.key = key; this.a = STORE[key] || new T(n); this.n = 0; }
  room(k) { const b = new this.a.constructor(max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; }
  p2(x, y) { if (this.n + 2 > this.a.length) this.room(2); const a = this.a, n = this.n; a[n] = x; a[n + 1] = y; this.n = n + 2; }
  p3(x, y, z) { if (this.n + 3 > this.a.length) this.room(3); const a = this.a, n = this.n; a[n] = x; a[n + 1] = y; a[n + 2] = z; this.n = n + 3; }
  p4(x, y, z, w) { if (this.n + 4 > this.a.length) this.room(4); const a = this.a, n = this.n; a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = w; this.n = n + 4; }
  p6(i) { if (this.n + 6 > this.a.length) this.room(6); const a = this.a, n = this.n; a[n] = i; a[n + 1] = i + 1; a[n + 2] = i + 2; a[n + 3] = i; a[n + 4] = i + 2; a[n + 5] = i + 3; this.n = n + 6; }
  done(T = this.a.constructor) { STORE[this.key] = this.a; const o = new T(this.n); o.set(this.a.subarray(0, this.n)); return o; }
}
/** Far wall flags (16 bit). kind of front 0 street 1 side 2 blank; dense = a side with a window in every column; ground 0 rooms 1 shops 2 garage 3 lobby 4 none. */
export const FAR = { side: 1, blank: 2, ground: 4, fire: 32, dense: 64, keep: 128, door: 256, cornice: 4096, lit: 8192, stack: 16384 }; // stack: not made of what the house is made of (chimney of a wooden house, driveway)

const cm = (q) => { q = round(q * 100); return q < 0 ? 0 : q > 65535 ? 65535 : q; };
/** Far mesh: 28 bytes a corner, place in 2 cm steps from the chunk's corner. */
export class FarMesh {
  constructor(low = false) { this.low = low; this.pos = new Buf(Int16Array, 65536, 'fp'); this.nor = new Buf(Int8Array, 65536, 'fn'); this.uv = new Buf(Uint16Array, 32768, 'fu'); this.bld = new Buf(Uint16Array, 32768, 'fb'); this.win = new Buf(Uint16Array, 65536, 'fw'); this.idx = new Buf(Uint32Array, 98304, 'fi'); this.sets = [this.idx, new Buf(Uint32Array, 32768, 'fj'), new Buf(Uint32Array, 32768, 'fk')]; this.n = 0; }
  /** 0 what is always drawn, 1 small things for the neighbourhood, 2 what only shows from above the roofs. */
  use(k) { this.idx = this.sets[k]; }
  order() { const T = this.n < 65536 ? Uint16Array : Uint32Array, S = this.sets.map((b) => b.done(T)), idx = new T(S[0].length + S[1].length + S[2].length); idx.set(S[0]); idx.set(S[1], S[0].length); idx.set(S[2], S[0].length + S[1].length); return { idx, parts: [S[0].length, S[0].length + S[1].length, idx.length] }; }
  corner(x, y, z, nx, ny, nz, slot, u, v, row, flags, w) { this.pos.p4(round(x * 50), round(y * 50), round(z * 50), 0); this.nor.p4(round(nx * 127), round(ny * 127), round(nz * 127), slot); this.uv.p2(cm(u), cm(v)); this.bld.p2(row, flags); if (w) this.win.p4(w[0], w[1], w[2], w[3]); else this.win.p4(0, 0, 0, 0); return this.n++; }
  /** Upright piece from a to b, seen from its right-hand side; z0..z1 at a, y0..y1 at b. */
  wall(ax, ay, bx, by, z0, z1, slot, row, flags = FAR.keep, w = null, u = 0, uL = 0, z1b = z1, z0b = z0) { const L = hypot(bx - ax, by - ay); if (L < 0.01 || (z1 <= z0 && z1b <= z0b)) return; const nx = (by - ay) / L, ny = (ax - bx) / L, U = uL || L, q = (x, y, z, s) => this.corner(x, y, z, nx, ny, 0, slot, s, z, row, flags, w), i = q(ax, ay, z0, u); q(bx, by, z0b, u + U); q(bx, by, z1b, u + U); q(ax, ay, z1, u); this.idx.p6(i); }
  /** Any flat piece; pts [[x, y, z], ...] anticlockwise from outside. Pattern runs in x, y unless it stands upright. */
  poly(pts, slot, row, flags = FAR.keep, tri = null) { let nx = 0, ny = 0, nz = 0; const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l; const up = abs(nz) > 0.35, i0 = this.n; for (const p of pts) this.corner(p[0], p[1], p[2], nx, ny, nz, slot, up ? p[0] + 300 : (-ny * p[0] + nx * p[1]) + 300, up ? p[1] + 300 : p[2], row, flags, null); if (tri) for (let t = 0; t < tri.length; t += 3) this.idx.p3(i0 + tri[t], i0 + tri[t + 1], i0 + tri[t + 2]); else for (let i = 1; i + 1 < n; i++) this.idx.p3(i0, i0 + i, i0 + i + 1); }
  box(P, x0, x1, y0, y1, z0, z1, slot, row, top = slot, flags = FAR.keep) { const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => P(x, y)); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; this.wall(a[0], a[1], b[0], b[1], z0, z1, slot, row, flags); } this.poly(c.map((q) => [q[0], q[1], z1]), top, row, flags); }
  done() { return { pos: this.pos.done(), nor: this.nor.done(), uv: this.uv.done(), bld: this.bld.done(), win: this.win.done(), ...this.order(), n: this.n }; }
}
/** Near mesh: full precision, 32 bytes a corner. */
export class NearMesh {
  constructor() { this.pos = new Buf(Float32Array, 98304, 'np'); this.nor = new Buf(Int16Array, 131072, 'nn'); this.uv = new Buf(Float32Array, 65536, 'nu'); this.bld = new Buf(Uint16Array, 65536, 'nb'); this.idx = new Buf(Uint32Array, 196608, 'ni'); this.n = 0; }
  corner(x, y, z, nx, ny, nz, slot, u, v, row, seed) { this.pos.p3(x, y, z); this.nor.p4(round(nx * 32767), round(ny * 32767), round(nz * 32767), slot); this.uv.p2(u, v); this.bld.p2(row, seed); return this.n++; }
  done() { return { pos: this.pos.done(), nor: this.nor.done(), uv: this.uv.done(), bld: this.bld.done(), idx: this.idx.done(this.n < 65536 ? Uint16Array : Uint32Array), n: this.n }; }
}
/** Draws in the plane of one wall: x along, y up, z out. */
export class Face {
  constructor(m, w, row, seed) { Object.assign(this, { m, row, seed, du: 0, ax: w.ax, ay: w.ay, tx: w.tx, ty: w.ty, nx: w.ty, ny: -w.tx }); }
  at(x, y, z, n, slot, u = x, v = y) { return this.m.corner(this.ax + this.tx * x + this.nx * z, this.ay + this.ty * x + this.ny * z, y, this.tx * n[0] + this.nx * n[2], this.ty * n[0] + this.ny * n[2], n[1], slot, u + this.du, v, this.row, this.seed); }
  quad(a, b, c, d, slot, uv) {
    let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    const k = abs(ny) > 0.7 ? 0 : abs(nx) > 0.7 ? 1 : 2, i = this.m.n, gx = this.tx * nx + this.nx * nz, gy = this.ty * nx + this.ny * nz; for (let q = 0; q < 4; q++) { const p = q === 0 ? a : q === 1 ? b : q === 2 ? c : d; this.m.corner(this.ax + this.tx * p[0] + this.nx * p[2], this.ay + this.ty * p[0] + this.ny * p[2], p[1], gx, gy, ny, slot, uv ? uv[q][0] : k === 1 ? p[2] + p[0] : p[0], uv ? uv[q][1] : k === 0 ? p[2] : p[1], this.row, this.seed); } this.m.idx.p6(i);
  }
  box(x0, x1, y0, y1, z0, z1, slot, faces = 'flrtb', top = slot) { if (faces.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], slot); if (faces.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], slot); if (faces.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], slot); if (faces.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top); if (faces.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], slot); }
  /** Moulding along the wall, closed at both ends. Profile [[z, y], ...] from bottom to top. */
  run(x0, x1, prof, slot, y = 0, caps = 3) { for (let i = 0; i + 1 < prof.length; i++) { const [za, ya] = prof[i], [zb, yb] = prof[i + 1]; this.quad([x0, y + ya, za], [x1, y + ya, za], [x1, y + yb, zb], [x0, y + yb, zb], slot); if (abs(yb - ya) > 1e-4) for (const [x, s, c] of [[x0, 1, 1], [x1, 0, 2]]) if (caps & c) { const q = [[x, y + ya, 0], [x, y + ya, za], [x, y + yb, zb], [x, y + yb, 0]]; this.quad(...((yb > ya) === !!s ? q : q.reverse()), slot); } } }
  /** The wall with its openings: bands from hole edge to hole edge, zipped so that every corner meets a corner. */
  panel(x0, x1, y0, topAt, breaks, holes, slot) {
    const E = 0.002, hs = holes.map(([a, b, c, d]) => [max(x0, a + E), max(y0, b <= y0 + 0.01 ? y0 : b + E), min(x1, c - E), d - E]).filter((h) => h[2] > h[0] && h[3] > h[1]), mm = (y) => round(y * 1000) / 1000, y1 = mm(max(...breaks.map((s) => s[2]))), ys = [...new Set([y0, y1, ...breaks.map((s) => s[2]), ...hs.flatMap((h) => [h[1], h[3]])].map(mm))].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b), rows = [];
    for (let j = 0; j + 1 < ys.length; j++) { const lo = ys[j], hi = ys[j + 1]; if (hi - lo < 0.0015) { rows.push([]); continue; } const m = (lo + hi) / 2, cut = hs.filter((h) => h[1] < m && h[3] > m).map((h) => [h[0], h[2]]); for (const s of breaks) if (s[2] < m) cut.push([s[0], s[1]]); cut.sort((a, b) => a[0] - b[0]); const sp = []; let x = x0; for (const [a, b] of cut) { if (a > x + 0.001) sp.push([x, a]); x = max(x, b); } if (x < x1 - 0.001) sp.push([x, x1]); rows.push(sp); }
    const N = [0, 0, 1], chain = (j, a, b) => { const s = [a, b]; for (const r of [rows[j - 1], rows[j]]) if (r) for (const [p, q] of r) for (const x of [p, q]) if (x > a + 0.0005 && x < b - 0.0005) s.push(x); return [...new Set(s)].sort((p, q) => p - q); };
    rows.forEach((r, j) => { for (const [a, b] of r) { const lo = chain(j, a, b), hi = chain(j + 1, a, b), I = lo.map((x) => this.at(x, ys[j], 0, N, slot)), K = hi.map((x) => this.at(x, ys[j + 1], 0, N, slot)); let i = 0, k = 0; while (i + 1 < I.length || k + 1 < K.length) { if (k + 1 >= K.length || (i + 1 < I.length && lo[i + 1] <= hi[k + 1])) { this.m.idx.p3(I[i], I[i + 1], K[k]); i++; } else { this.m.idx.p3(I[i], K[k + 1], K[k]); k++; } } } });
  }
}
// ---------------------------------------------------------------- one house
const SMALL = (b, area) => (b.H < 4.6 && area < 70 ? 'GAR' : b.use === 7 ? 'CHU' : b.use === 6 ? 'SCH' : b.use === 4 ? 'GAR' : b.H < 7.5 && b.shops ? 'TAX' : b.H < 13 ? (b.year && b.year < 1850 ? 'FED' : 'NGQ') : b.H < 25 ? (b.year > 1950 ? 'BRH' : 'TOL') : b.year > 1975 ? 'INT' : b.year > 1945 ? 'WBA' : 'PWA');
const areaOf = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; };
/** Records count storeys up to the top of the main mass: that is the level which gives the most usual storey height. */
const main = (type, lev, n, g) => { if (n < 2 || lev.length < 2) return lev[lev.length - 1]; let best = lev[0], e = 1e9; for (const z of lev) { const d = abs(Math.log(max(0.5, (z - g) / (n - 1)) / DIM[type].t)); if (d < e - 0.01) { e = d; best = z; } } return best; };
/** Which sides of a house have windows. A wall over a lower neighbour is a party wall without any for old row houses, but estates, apartment houses and offices have theirs there too: share of houses of a type that do. */
const OVER = { HSP: 1, GLS: 1, INT: 0.85, PMO: 0.8, NYB: 0.8, WBA: 0.85, PWT: 0.8, PWA: 0.75, SET: 0.75, LIM: 0.65, LFB: 0.7, SCH: 0.9, LFT: 0.4, TNL: 0.45, TOL: 0.15, CIV: 0.3, FRM: 0.6, BRH: 0.35, INF: 0.3, GAR: 0.15, CHU: 0.4 }, ROUND = /HSP|WBA|NYB|SCH|INT|GLS|PMO/, REAR = /PWA|PWT|SET|LIM|LFB|TNL/;
const faceOf = (type, w, main, over) => { if (w.kind === 3) return 'street'; if (w.kind === 1 || (w.kind === 2 && !over)) return null; if (ROUND.test(type)) return 'round'; return REAR.test(type) || (main && w.kind === 0 && w.tx * main.tx + w.ty * main.ty < -0.7) ? 'rear' : 'side'; };
const IRON = new Set([18, 19, 31]); // colours of painted cast iron
const NEAR_TOP = 13; // higher up a wall over a neighbour's roof is always drawn flat
/** Everything about a house that does not depend on how near it is. Coordinates stay in metres from the tile's corner, moved by (ox, oy). */
export function plan(b0, ox, oy, zCut) {
  const rings = b0.rings.map((r) => { const a = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { a[i] = r[i] - ox; a[i + 1] = r[i + 1] - oy; } return a; }), area = areaOf(rings[0]), type = b0.estate && b0.floors < 2 && TYPES[b0.type] === 'RWB' ? 'TAX' : TYPES[b0.type] && b0.type ? TYPES[b0.type] : SMALL(b0, area), b = pitched(b0, type, area), A = DIM[type], R = rnd(b.bin * 131 + 7), S = b.solid, lev = [b.H]; for (const t of S?.tiers || []) lev.push(lev[lev.length - 1] + t.dz); const top = lev[lev.length - 1];
  const shop = type !== 'HSP' && (b.estate ? b.names.length > 0 : (b.flags & 1) > 0 || b.shops > 0), stoop = b.rise > 0.25 && (b.flags & 32) > 0 || (b.rise > 0.7 && (/CHU|CIV|SCH/.test(type) || !!A.stoop)), up = COTTAGE.test(type) ? min(max(0, b.rise || (A.plinth ?? 0)), max(0.3, b.H - (max(1, b.floors) - 1) * 2.4 - 2.4)) : max(0, b.rise || (A.plinth ?? 0)), mass = main(type, lev, max(1, b.floors), shop ? A.shopH || 4 : b.g || A.g), q = storeys(type, mass, max(1, b.floors), shop && type !== 'HSP', shop ? 0 : up, b.g), walls = [], link = []; let e = 0;
  rings.forEach((r, ri) => { // straight runs: neighbours of one kind that hardly bend count as one wall
    const n = r.length / 2, P = (i) => [r[((i + n) % n) * 2], r[((i + n) % n) * 2 + 1]], dir = (i) => { const a = P(i), c = P(i + 1); return Math.atan2(c[1] - a[1], c[0] - a[0]); }, kind = (i) => b.kinds[e + ((i + n) % n)], low = (i) => b.lows[e + ((i + n) % n)], bend = (i) => { const d = dir(i) - dir(i - 1); return abs(Math.atan2(Math.sin(d), Math.cos(d))); }; let s = 0; while (s < n && bend(s) < 0.06 && kind(s) === kind(s - 1)) s++; if (s === n) s = 0;
    for (let i = s; i < s + n;) { let j = i + 1; const a = P(i); while (j < s + n && kind(j) === kind(i) && abs(low(j) - low(i)) < 0.6) { const c = P(j + 1), l = hypot(c[0] - a[0], c[1] - a[1]); let ok = l > 0.1; for (let k = i + 1; k <= j && ok; k++) { const p = P(k); if (abs((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / l > 0.07) ok = false; } if (!ok) break; j++; }
      const c = P(j), L = hypot(c[0] - a[0], c[1] - a[1]); if (L > 0.02) { const w = { ax: a[0], ay: a[1], bx: c[0], by: c[1], L, tx: (c[0] - a[0]) / L, ty: (c[1] - a[1]) / L, kind: kind(i), low: low(i), ring: ri, main: false, i: walls.length, tops: [] }; for (let k = i; k < j; k++) { const id = e + ((k + n) % n); link[id] = w; if (id === b.front) w.main = true; } walls.push(w); } i = j; } e += n; });
  if (!walls.some((w) => w.main)) { const s = walls.filter((w) => w.kind === 3).sort((p, q) => q.L - p.L)[0]; if (s) s.main = true; }
  if (S) { const T = turner(b); S.tiers.forEach((t, k) => { for (const poly of t.polys) for (const r of poly) for (let i = 0, n = r.pts.length / 2; i < n; i++) { const w = r.on[i] >= 0 ? link[r.on[i]] : null; if (!w) continue; const j = (i + 1) % n, s = [i, j].map((m) => { const [x, y] = T(r.pts[m * 2], r.pts[m * 2 + 1]); return (x - ox - w.ax) * w.tx + (y - oy - w.ay) * w.ty; }).sort((p, q) => p - q); w.tops.push([s[0] < 0.4 ? 0 : s[0], s[1] > w.L - 0.4 ? w.L : s[1], lev[k + 1]]); } }); }
  for (const w of walls) { // pieces of one height
    const cut = [0, w.L]; for (const [a, c] of w.tops) if (c - a > 0.5) cut.push(max(0, a), min(w.L, c)); cut.sort((p, q) => p - q); const st = []; for (let i = 0; i + 1 < cut.length; i++) { if (cut[i + 1] - cut[i] < 0.2) { if (st.length) st[st.length - 1][1] = cut[i + 1]; else cut[i + 1] = cut[i]; continue; } const m = (cut[i] + cut[i + 1]) / 2; let h = b.H; for (const [a, c, z] of w.tops) if (a < m && c > m) h = max(h, z); const l = st[st.length - 1]; if (l && abs(l[2] - h) < 0.05) l[1] = cut[i + 1]; else st.push([cut[i], cut[i + 1], h]); } w.strips = st; w.top = max(...st.map((s) => s[2]));
  }
  const fy = (i) => q.up + (i ? q.g + (i - 1) * q.t : 0), front = walls.find((w) => w.main), over = rnd(b.bin * 59 + 5)() < (OVER[type] ?? 0.07), yard = type === 'GAR' && !!b.yard; let zc = 1e9;
  for (const w of walls) { // where its windows begin: on the first floor that clears the neighbour's roof
    w.face = yard && w.main ? 'street' : faceOf(type, w, front, over); w.from = 0; if (w.kind !== 2 || !w.face) continue; let i = 0; while (i < 200 && (i ? fy(i) : -1) < w.low + 0.7) i++; w.from = fy(i); if (w.L < 3.4 || w.top - w.from < 2.6) { w.face = null; w.from = 0; } else w.real = w.from < NEAR_TOP; } if (top > zCut + q.t * 1.5) { let i = 1; while (fy(i + 1) < zCut) i++; zc = fy(i); }
  const wings = S?.wings?.length > 0, eaves = steep(S, lev), par = (wings && !S.tiers.length) || /BRH|FRM|RWB/.test(type) && b.roof >= 4 ? 0 : S?.parapet > 0.15 ? min(2.2, S.parapet) : 0;
  const h = { b, bin: b.bin, type, A, rings, area, walls, lev, top, H: b.H, shop, yard, stoop, st: q, zc, R, fe: (b.flags & 2) > 0, feRear: (b.flags & 4) > 0, par, eaves, flat: wings, row: -1, build: b.use === 13, bad: false }; h.wish = wishes(h); if (type === 'LFT' && IRON.has(b.wall) && front) { const sp = columns(A, front.L, { bays: b.bays }).sp; if (sp > 1.3) h.iron0 = ironW(sp); } return h;
}
/** The level a sloped roof stands on: the one next to its eave. */
export const levelOf = (lev, eave) => lev.reduce((a, z) => (z <= eave + 1 && abs(z - eave) < abs(a - eave) ? z : a), lev[0]);
/** Heights where a real pitched roof begins: no parapet there. A gentle slope lies behind the parapet. */
const steep = (S, lev) => (S?.wings || []).filter((q) => { const m = max(...q.planes.map((p) => hypot(p[0], p[1]))), [x0, y0, x1, y1] = q.box, up = min(...q.planes.map((p) => max(p[0] * x0, p[0] * x1) + max(p[1] * y0, p[1] * y1) + p[2])); return m > (q.made ? 0.1 : 0.2) && up - q.eave > (q.made ? 0.5 : 1); }).map((q) => levelOf(lev, q.eave));
export const parapetOf = (h, w, z = w.top) => (h.eaves.some((e) => abs(e - z) < 0.7) ? 0 : h.yard ? 0.1 : COTTAGE.test(h.type) ? max(0.12, h.A.above || 0, h.A.parapet || 0) : w.kind === 3 ? max(h.A.above || 0, h.A.parapet || 0, h.par && !h.A.cornice ? h.par : 0, 0.12) : h.par ? min(h.par, 1.2) : 0.5);
/** What the rules are told about one wall. */
const PLAIN_FRONT = /INT|PMO|GLS|SET|LIM|LFB|LFT|CIV|CHU/;
export function rules(h, w) {
  const q = h.st, street = w.face === 'street', b = h.b, k = w.main ? h.wish : null, F = b.tenants && h.shop && street && !w.from ? (h.fronts ||= shares(h))?.get(w) : undefined; return { type: h.type, L: w.L, H: w.top, strips: w.strips, floors: q.n, ...q, z0: w.from || 0, seed: h.bin, own: w.i, shop: h.shop && street && (F === undefined ? w.main || w.L > 5 && !b.estate : !!F), known: b.tenants ? F?.n || 0 : b.asked ? 0 : undefined, wrap: F?.wrap || 0, tenants: w.tenants, kerb: w.main ? b.kerb || 0 : 0, plain: PLAIN_FRONT.test(h.type) || !!(b.flags & 0x2000) || b.quarter === 'luxury' || !!b.grand, winter: h.winter, festive: h.festive, shops: b.estate ? min(b.names.length, max(1, b.shops)) : b.shops, noShop: b.estate && !(h.shop && w.main), shopMax: b.estate ? 8 : 0, front: w.face || 'side', main: w.main, porch: k?.porch, garage: k?.garage, hood: k?.hood, iron: !!h.iron0, shut: street && h.wish?.shut, yard: h.yard, doorEnd: h.R0 ??= rnd(h.bin * 7 + 3)() < 0.5, doorAt: (b.more >> 3) & 3, fe: street ? h.fe : h.feRear && w.kind === 0 && w.face === 'rear' && w.L > 4, stoop: h.stoop, bays: b.bays, vacant: (b.flags & 16) > 0, use: b.use, zMax: h.zc };
}
/** The rules applied to one wall. */
export const dress = (h, w) => layout(rules(h, w));
const PLAIN = { w: 1.2, h: 1.6, sill: 0.9, reveal: 0.1 };
/** What the flat walls need to know about their windows: first column, spacing, columns and storeys that fit under the roof line z, width of a unit. */
export const winOf = (h, o, z) => { const q = h.st, W = h.iron0 ? ironWin(h.A, h.iron0, q.t) : h.A.win || PLAIN; let n = 0; while (n < min(255, q.n) && z - 0.25 - (q.up + (n ? q.g + (n - 1) * q.t : 0) + W.sill) > max(0.5, W.h * 0.7)) n++; return [round(o.first * 100), round(o.pitch * 100), n ? min(255, o.nb) + 256 * n : 0, min(65535, round(o.unit * 100))]; };
/** Where the window sills of a wall are, for the dirt below them: first column in steps of 10 cm (6 bits), spacing in centimetres (10 bits), and the shift of the pattern that makes the first column exact. Rows of several houses in one wall go without. */
const sills = (o, w) => { const few = w.face === 'side' && o.nb > 2, l = o.nb > 1 ? round(o.pitch * (few ? 200 : 100)) : 0, a = max(1, round(o.first * 10)); return o.unit < w.L - 0.1 || a > 63 || l > 1023 || o.first < 0.1 ? [0, 0] : [a + l * 64, a / 10 - o.first]; };
/** A piece of wall without any window; the shader gives it what party walls have: streaks, a coat of cement or tar, the outline of a house that is gone. Needs the roof of the neighbour, its own length and top. */
const bare = (w, t) => [round(max(0.01, w.low || 0) * 100), min(65535, round(w.L * 100)), 0, min(65535, round(t * 100))];
/** Far walls of one house: flat, the shader draws the windows. */
export function farWalls(M, h) {
  const row = h.row, A = h.A, q = h.st;
  for (const w of h.walls) {
    const p = parapetOf(h, w), at = (s) => [w.ax + w.tx * s, w.ay + w.ty * s], street = w.face === 'street', free = street || w.face === 'round', slot = free ? (A.curtain ? SLOT.curtain : SLOT.front) : SLOT.side, o = w.face ? (w.o ||= dress(h, w)) : null;
    for (const [a, c, z] of w.strips) { const [ax, ay] = at(a), [bx, by] = at(c), t = z + p, from = w.from || -0.2, open = o && (!w.from || z - from > 2);
      if (!open || w.from) { M.wall(ax, ay, bx, by, -0.2, open ? from : t, SLOT.side, row, FAR.keep | FAR.blank, open ? null : bare(w, t), a); if (!open) continue; } // down to the ground: a neighbour that is a little shorter than its record leaves no hole
      const blank = w.L < 1.6 || (!free && A.curtain && w.L < 3), win = blank ? null : winOf(h, o, z), gr = w.from ? 0 : o.shop ? 1 : street && A.ground === 'garage' ? 2 : free && A.curtain ? 3 : 0, d = o.doorAt && !o.shop ? 1 + min(6, o.cols.findIndex((k) => abs(k.x - o.doorAt.x) < 0.2)) : 0, always = w.from && !w.real, zc = always ? from : min(t, h.zc), se = o.shopEnd && c > o.shopEnd + 0.5 ? max(a, o.shopEnd) : c, sf = o.shopFrom > a + 0.5 ? min(o.shopFrom, c) : a;
      const f = (free ? 0 : FAR.side) | (w.face === 'rear' ? FAR.dense : 0) | (blank ? FAR.blank : 0) | ((street ? h.fe : h.feRear && w.face === 'rear' && !w.from) && q.n >= 3 && !blank ? FAR.fire : 0) | d * FAR.door;
      const part = (u, v, g) => { const [x0, y0] = at(u), [x1, y1] = at(v); if (zc > from + 0.01) M.wall(x0, y0, x1, y1, from, zc, slot, row, f | g * FAR.ground, win, u); if (t > zc + 0.01) M.wall(x0, y0, x1, y1, max(from, zc), t, slot, row, f | g * FAR.ground | FAR.keep, win, u); }; if (sf > a) part(a, sf, 0); if (se > sf) part(sf, se, gr); if (se < c) part(max(se, sf), c, 0); }
    if (o?.porch) porch(M, h, w, o.porch); if (o?.drive && h.bin >= 2e6 && h.b.room && max(...h.b.room) > 0.6) driveway(M, h, w, o.drive.x, o.drive.wide, 0, 4.4); if (h.yard && street && h.b.drive > 0.8) driveway(M, h, w, w.L / 2, h.b.driveW, 0, h.b.drive);
    if (street && w.o?.cornices) for (const c of w.o.cornices) { const [ax, ay] = at(c.x0), [bx, by] = at(c.x1), k = c.out, nx = w.ty, ny = -w.tx, keep = c.y > h.zc ? FAR.keep : 0, u = c.x0, S = SLOT.corn, y0 = c.y + c.h * 0.42, y1 = c.y + c.h; M.wall(ax + nx * 0.05, ay + ny * 0.05, bx + nx * 0.05, by + ny * 0.05, c.y, y0, S, row, keep, null, u); M.poly([[ax + nx * 0.05, ay + ny * 0.05, y0], [bx + nx * 0.05, by + ny * 0.05, y0], [bx + nx * k, by + ny * k, y0 + c.h * 0.3], [ax + nx * k, ay + ny * k, y0 + c.h * 0.3]], S, row, keep); M.wall(ax + nx * k, ay + ny * k, bx + nx * k, by + ny * k, y0 + c.h * 0.3, y1, S, row, keep, null, u); M.poly([[ax + nx * k, ay + ny * k, y1], [bx + nx * k, by + ny * k, y1], [bx, by, y1 + 0.03], [ax, ay, y1 + 0.03]], S, row, keep); for (const [x, y, s] of [[ax, ay, 1], [bx, by, 0]]) { const e = [[x, y, c.y], [x + nx * 0.05, y + ny * 0.05, c.y], [x + nx * k, y + ny * k, y0 + c.h * 0.3], [x + nx * k, y + ny * k, y1], [x, y, y1]]; M.poly(s ? e : e.reverse(), S, row, keep); } }
  }
}
const CORNICE = (o, h) => [[0, 0], [0.05, 0], [0.05, h * 0.05], [0.09, h * 0.07], [0.05, h * 0.1], [0.05, h * 0.4], [0.1, h * 0.43], [0.1, h * 0.53], [o * 0.72, h * 0.6], [o * 0.74, h * 0.7], [o * 0.82, h * 0.72], [o * 0.9, h * 0.8], [o, h * 0.86], [o, h * 0.97], [o - 0.02, h], [0, h + 0.03]];
const BELT = (o, h) => [[0, 0], [o * 0.45, h * 0.1], [o * 0.6, h * 0.35], [o * 0.95, h * 0.45], [o, h * 0.52], [o, h * 0.9], [o - 0.01, h], [0, h + 0.02]];
/** Near walls of one house with everything that sticks out, and the list of its parts. add(part, face, wall) takes one part. */
export function nearWalls(M, h, add) {
  const row = h.row, A = h.A, out = { stoops: [], porches: [], fences: [], shops: [], lights: [], doors: [], runs: [] };
  for (const w of h.walls) {
    if (!w.face || (w.from && !w.real)) continue; const from = M.idx.n, y0 = w.from || -0.2, o = (w.o ||= dress(h, w)), F = new Face(M, w, row, 0), street = w.face === 'street', free = street || w.face === 'round', p = parapetOf(h, w), slot = free ? (A.curtain ? SLOT.curtain : SLOT.wall) : SLOT.side, tops = w.strips.map(([a, c, z]) => [a, c, w.from && z - w.from <= 2 ? y0 : min(h.zc, z + p)]);
    const run = A.curtain && free ? [min(65535, round(w.L * 100)), 0] : sills(o, w); F.seed = run[0]; F.du = run[1]; F.panel(0, w.L, y0, null, tops, o.holes, slot); F.seed = F.du = 0; w.o = o; if (h.siding) boards(F, h, w, tops);
    if (A.curtain && free) { const y = o.curtain?.y0; if (y) F.run(0, w.L, BELT(0.1, 0.4), SLOT.metal, y - 0.4); }
    for (const [x, y, bw, bh, d, k] of o.bands) F.box(max(0, x), min(w.L, x + bw), y, y + bh, 0, d, k === 8 ? SLOT.spandrel ?? SLOT.trim : SLOT.wall, 'flrtb');
    for (const r of o.runs) F.run(max(-0.02, r.x), min(w.L + 0.02, r.x + r.w), r.kind === 'fascia' ? [[0, 0], [r.out * 0.4, 0.02], [r.out, 0.09], [r.out, r.h], [0, r.h + 0.02]] : BELT(r.out, r.h), r.kind === 'fascia' ? SLOT.corn : SLOT.trim, r.y);
    for (const c of o.cornices || []) if (c.y < h.zc) F.run(c.x0 - (c.x0 < 0.01 ? 0.02 : 0), c.x1, CORNICE(c.out, c.h), SLOT.corn, c.y);
    for (const s of o.stoops) { stoop(F, s, add, w); out.stoops.push({ ...s, w_: w }); } if (o.porch?.up > 0.3) out.porches.push({ ...o.porch, w_: w });
    for (const f of o.fences) { yard(F, f, add, w, h); out.fences.push({ ...f, w_: w }); }
    for (const s of o.shops) out.shops.push({ ...s, wall: w, o_: o }); for (const l of o.lights) out.lights.push([w.ax + w.tx * l[0] + w.ty * l[2], w.ay + w.ty * l[0] - w.tx * l[2], l[1]]); if (o.doorAt) out.doors.push({ ...o.doorAt, w });
    for (const q of o.parts) if (q.y < h.zc) add(q, F, w);
    out.runs.push(from, M.idx.n - from, row, (w.ax + w.bx) / 2, (w.ay + w.by) / 2, w.L / 2, w.ty, -w.tx); // so that only walls which face the eye have to be drawn
  }
  return out;
}
/** Wooden houses: a board on every corner, one along the foot of the siding and one under the eave. */
function boards(F, h, w, tops) { const y0 = max(w.from || 0, h.zone || 0), t = 0.022, S = SLOT.trim; for (const [a, c, z] of tops) { if (z - y0 < 1) continue; if (a < 0.02) F.box(0, 0.1, y0, z, 0, t, S, 'fr'); if (c > w.L - 0.02) F.box(w.L - 0.1, w.L, y0, z, 0, t, S, 'fl'); if (!w.from && y0 > 0.1) for (const [p, q] of gaps(a + 0.1, c - 0.1, w.o, y0)) F.box(p, q, y0 - 0.02, y0 + 0.13, 0, t + 0.006, S, 'ftb'); if (z < h.zc) F.box(a + 0.1, c - 0.1, z - 0.2, z, 0, t, S, 'fb'); } }
/** A stretch of wall without the openings that the height y runs through. */
const gaps = (a, c, o, y) => { let l = [[a, c]]; for (const [x0, y0, x1, y1] of o.holes) if (y0 < y + 0.1 && y1 > y) l = l.flatMap(([p, q]) => (x1 < p || x0 > q ? [[p, q]] : [[p, x0], [x1, q]].filter(([u, v]) => v - u > 0.05))); return l; };
/** Steps up to the parlour floor. They leave 2.2 m of the sidewalk free (s.most is what remains): first the landing gets shorter, then the treads, and where that is not enough the flight turns and runs down along the wall, as it does on narrow streets of the Village. */
function stoop(F, s, add, w) {
  const S = SLOT.step, n = s.steps, r = s.rise / n, ck = s.cheek ? 0.24 : 0, x0 = max(0, s.x - s.w / 2), x1 = min(w.L, s.x + s.w / 2), a = x0 + ck, c = x1 - ck, most = s.porch ? 9 : s.most || 3; let D = s.platform, go = n > 1 ? max(0.23, min(0.28, (min(most, 3) - D) / (n - 1))) : 0.28; s.x0 = x0; s.x1 = x1;
  const lip = (q) => F.quad(...q, S, q.map((p) => [p[0] + 1000, p[1]])); // the shader lays snow over these edges
  if (!s.porch && D + go * (n - 1) > most) { D = max(0.68, min(D, most - go * (n - 1))); go = n > 1 ? max(0.215, min(0.28, (most - D) / (n - 1))) : go; }
  const run = go * (n - 1), way = w.L - x1 < x0 ? -1 : 1, room = way > 0 ? w.L - x1 : x0, tread = min(0.255, (room - 0.08) / (n - 1)); if (!s.porch && n > 4 && D + run > most + 0.2 && tread > 0.2) return aside(F, s, add, w, { n, r, way, x0, x1, go: tread, D: max(0.95, min(1.25, most)), S, lip });
  s.depth = D + run;
  F.quad([a, s.rise, D + 0.03], [c, s.rise, D + 0.03], [c, s.rise, 0], [a, s.rise, 0], S); lip([[a, s.rise - 0.05, D + 0.03], [c, s.rise - 0.05, D + 0.03], [c, s.rise, D + 0.03], [a, s.rise, D + 0.03]]);
  for (let i = 0; i < n; i++) { const y1 = s.rise - i * r, y0 = y1 - r, z = D + i * go; F.quad([a, y0, z], [c, y0, z], [c, y1 - 0.05, z], [a, y1 - 0.05, z], S); if (i + 1 < n) { F.quad([a, y0, z + go + 0.03], [c, y0, z + go + 0.03], [c, y0, z], [a, y0, z], S); lip([[a, y0 - 0.05, z + go + 0.03], [c, y0 - 0.05, z + go + 0.03], [c, y0, z + go + 0.03], [a, y0, z + go + 0.03]]); } if (!ck) for (const [x, l] of [[a, 1], [c, 0]]) { const q = [[x, -0.02, z], [x, -0.02, z + go], [x, y0, z + go], [x, y0, z]]; if (i + 1 < n) F.quad(...(l ? q : q.reverse()), S); } }
  if (!ck) for (const [x, l] of [[a, 1], [c, 0]]) { const q = [[x, -0.02, 0], [x, -0.02, D], [x, s.rise, D], [x, s.rise, 0]]; F.quad(...(l ? q : q.reverse()), S); }
  else for (const [p, q, out] of [[x0, a, s.x > w.L / 2], [c, x1, s.x <= w.L / 2]]) cheek(F, s, add, w, { p, q, out, D, run, r, S });
  if (s.rail) for (const x of [x0 + (ck ? 0.12 : 0.07), x1 - (ck ? 0.12 : 0.07)]) add({ p: 'rail', x, y: ck ? 0.14 : 0, z: s.porch ? D - 0.18 : 0, w: s.porch ? 0.18 : D, h: s.rise, d: ck ? max(0.4, run - 0.35) : run, c: 'iron', f: 0, s: 0.5 }, F, w);
}
/** One side of a brownstone stoop: a wall that runs down with the flight under a coping, a pier with a cap at its foot; on the side of the area the little door below the landing. */
function cheek(F, s, add, w, { p, q, out, D, run, r, S }) {
  const k = 0.16, z1 = D + run + 0.1, Y = s.rise + k, o = 0.035, t = 0.07, low = r + k, zp = z1 - 0.34; for (const [x, l, e] of [[p, 1, -o], [q, 0, o]]) { const u = [[x, -0.02, 0], [x, -0.02, D], [x, Y, D], [x, Y, 0]], v = [[x, -0.02, D], [x, -0.02, z1], [x, low, z1], [x, Y, D]]; F.quad(...(l ? u : u.reverse()), S); F.quad(...(l ? v : v.reverse()), S); // the coping, a hand's width over both faces
    const X = x + e, g = [[X, Y, 0], [X, Y, D], [X, Y + t, D], [X, Y + t, 0]], m = [[X, Y, D], [X, low, z1], [X, low + t, z1], [X, Y + t, D]]; F.quad(...(l ? g : g.reverse()), S); F.quad(...(l ? m : m.reverse()), S); }
  F.quad([p, -0.02, z1], [q, -0.02, z1], [q, low, z1], [p, low, z1], S); F.quad([p - o, Y + t, D], [q + o, Y + t, D], [q + o, Y + t, 0], [p - o, Y + t, 0], S); F.quad([p - o, low + t, z1], [q + o, low + t, z1], [q + o, Y + t, D], [p - o, Y + t, D], S);
  F.box(p - 0.03, q + 0.03, 0, low + 0.52, zp, z1 + 0.04, S, 'flr'); F.quad([q + 0.03, low, zp], [p - 0.03, low, zp], [p - 0.03, low + 0.52, zp], [q + 0.03, low + 0.52, zp], S); F.box(p - 0.07, q + 0.07, low + 0.52, low + 0.61, zp - 0.04, z1 + 0.08, S, 'flrtb'); F.box(p + 0.03, q - 0.03, low + 0.61, low + 0.69, zp + 0.06, z1 - 0.02, S, 'flrt'); F.box(p - 0.06, q + 0.06, -0.02, 0.16, zp - 0.02, z1 + 0.07, S, 'flrt');
  if (s.rise < 1.3 || !out) return; const e = q > s.x ? 1 : -1, X = (e > 0 ? q : p) + e * 0.006, w2 = 0.38, m = max(0.43, D / 2), h = min(1.72, s.rise - 0.14 - max(0, m + w2 - D) * ((s.rise - r) / (run + 0.1))); // the way under the stoop: a dark opening with an iron gate, a flat arch over it
  const f = [[X, -0.02, m - w2], [X, -0.02, m + w2], [X, h, m + w2], [X, h, m - w2]]; F.quad(...(e < 0 ? f : f.reverse()), SLOT.dark); add({ p: 'grille', x: X, y: 0.02, z: m, w: w2 * 2 - 0.06, h: h - 0.05, d: 0.02, c: 'iron', f: 0, s: 0.5, turn: e < 0 ? 1 : -1, side: 1 }, F, w); const j = [[X + e * 0.03, h, m - w2 - 0.12], [X + e * 0.03, h, m + w2 + 0.12], [X + e * 0.03, h + 0.14, m + w2 + 0.12], [X + e * 0.03, h + 0.14, m - w2 - 0.12]]; F.quad(...(e < 0 ? j : j.reverse()), S);
}
/** A flight that runs down beside the wall: landing before the door, steps to the side, rail towards the street. */
function aside(F, s, add, w, { n, r, way, x0, x1, go, D, S, lip }) {
  const run = go * (n - 1), far = way > 0 ? x1 + run : x0 - run; s.depth = D; s.x0 = min(x0, far); s.x1 = max(x1, far); s.aside = way;
  F.box(x0, x1, -0.02, s.rise, 0, D, S, way > 0 ? 'fl' : 'fr'); F.quad([x0, s.rise, D + 0.03], [x1, s.rise, D + 0.03], [x1, s.rise, 0], [x0, s.rise, 0], S); lip([[x0, s.rise - 0.05, D + 0.03], [x1, s.rise - 0.05, D + 0.03], [x1, s.rise, D + 0.03], [x0, s.rise, D + 0.03]]);
  for (let i = 0; i < n; i++) { const x = way > 0 ? x1 + i * go : x0 - i * go, y1 = s.rise - i * r, y0 = y1 - r, f = [[x, y0, D], [x, y0, 0], [x, y1, 0], [x, y1, D]]; F.quad(...(way > 0 ? f : f.reverse()), S); if (i + 1 === n) break; const u = min(x, x + way * go), v = max(x, x + way * go), a = way > 0 ? u : u - 0.03, b = way > 0 ? v + 0.03 : v; F.quad([a, y0, D], [b, y0, D], [b, y0, 0], [a, y0, 0], S); F.quad([u, -0.02, D], [v, -0.02, D], [v, y0, D], [u, y0, D], S); }
  add({ p: 'rail', x: way > 0 ? x0 : x1, y: 0, z: D - 0.06, w: x1 - x0, h: s.rise, d: run, c: 'iron', f: 0, s: 0.5, turn: -way }, F, w); add({ p: 'rail', x: way > 0 ? x0 + 0.06 : x1 - 0.06, y: s.rise, z: 0, w: D - 0.06, h: 0, d: 0.01, c: 'iron', f: 0, s: 0.5 }, F, w);
}
function yard(F, f, add, w, h) { // paved strip in front of the house behind a low iron fence on a stone kerb
  const { x0, x1, yard: Y } = f, S = SLOT.step, t = 0.13, k = 0.14, H = h.type === 'FRM' || h.type === 'INF' || h.type === 'BRH' ? 0.8 : 1.0; F.box(x0, x1, -0.02, k, Y - t, Y, S, 'flrt'); F.quad([x1, -0.02, Y - t], [x0, -0.02, Y - t], [x0, k, Y - t], [x1, k, Y - t], S); for (const x of [x0, x1 - t]) { F.quad([x, -0.02, 0], [x, -0.02, Y], [x, k, Y], [x, k, 0], S); F.quad([x + t, -0.02, Y], [x + t, -0.02, 0], [x + t, k, 0], [x + t, k, Y], S); F.quad([x, k, Y - t], [x + t, k, Y - t], [x + t, k, 0], [x, k, 0], S); }
  const n = max(1, round((x1 - x0) / 1.3)), l = (x1 - x0 - 0.12) / n; const [p, c] = h.wish?.picket < 0.45 ? ['baluster', 'white'] : ['fence', 'iron']; const at = f.gate === 1 ? 0 : f.gate === 2 ? n - 1 : -1, gate = p === 'fence' && n > 1 && l < 1.7; for (let i = 0; i < n; i++) { add({ p, x: x0 + 0.06 + i * l, y: k, z: Y - t / 2, w: l, h: gate && i === at ? H + 0.16 : H, d: 0, c, f: 0, s: 0.5 }, F, w); if (gate && i === at) for (const x of [i, i + 1]) add({ p: 'bar', x: x0 + 0.06 + x * l, y: k, z: Y - t / 2 - 0.05, w: 0.1, h: H + 0.3, d: 0.1, c, f: 0, s: 0.5 }, F, w); if (f.feast) add({ p: 'string', x: x0 + 0.06 + (i + 0.5) * l, y: k + H * 0.9, z: Y - t / 2 + 0.02, w: l, h: 0, d: 0.03, c: 'iron', f: 0, s: 0.5 }, F, w); } for (const x of [x0 + 0.06, x1 - 0.06]) add({ p, x, y: k, z: 0, w: Y - t / 2, h: H, d: 0, c, f: 0, s: 0.5, turn: 1 }, F, w);
  const G = rnd(h.bin * 3 + w.i); if (G() < 0.55) for (let i = 0, k = 1 + floor(G() * 3), l = G() < 0.5; i < k; i++) { const x = l ? x0 + 0.42 + i * 0.62 : x1 - 0.42 - i * 0.62; if (x > x0 + 0.3 && x < x1 - 0.3) add({ p: 'bin', x, y: 0, z: 0.36 + 0.06 * G(), w: 0.5, h: 0.8 + 0.12 * G(), d: 0.5, c: ['bin', 'bin1', 'bin2'][floor(G() * 3)], f: 0, s: G() }, F, w); }
  for (let i = 0, m = floor((x1 - x0) / 1.1); i < m; i++) if (G() < 0.38) add({ p: 'planter', x: x0 + 0.6 + i * 1.1, y: 0, z: 0.25 + G() * max(0, Y - 0.95), w: 0.5 + G() * 0.35, h: 0.42 + G() * 0.2, d: 0.42, c: 'pot', f: 0, s: G() }, F, w);
}
export const partId = (n) => KID[n];
