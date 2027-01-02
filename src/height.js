// How high the ground of New York lies, in metres over the sea (NAVD88). The logic of the walk mode stays flat: its z is the height above this ground, which is only added when things are drawn.
// Files and their making: scripts/17_height.py. No three.js in here, so the page, its workers and the tests ask the same numbers. While `hills.on` is false every answer is 0 and nothing is fetched.
//
//   hills.start({ base })            base: address of data/map/. A worker gets { base, on } from the page: hills.plain()
//   await hills.load(tx, ty)         the square of 926 m, before its ground is shown;  await hills.around(x, y): all squares within 1.1 km, and the far picture
//   hills.h(x, y)                    metres; bilinear between points 4.82 m apart, the same sum as in the shader
//   hills.grade(x, y, out)           [dz/dx, dz/dy], smooth: from differences at the points
//   hills.earth(x, y)                how much of that a retaining wall makes: a grid of 4.82 m cannot hold a step (walk/climb/earth.js brings it, on foot; without it 0). hills.true is the bare grid, for meshes that are drawn as 'base'; hills.land the grid with the walls
//   hills.eye(x, y)                  where the camera stands: from 1.0 to 1.1 km the fine ground melts into the far one (48 m). Without an eye (workers, tests) the fine one holds wherever it is loaded
import { decompressSync } from 'fflate';
import { OX, OY, MERC_PER_M } from './geo.js';
import { openTiles, dataUrl } from './city/source.js';

const { floor, hypot, max, min } = Math, Z = 15, N = 2 ** Z, SIZE = 1 / N / MERC_PER_M;
export const CELLS = 192, RING = CELLS + 3, CELL = SIZE / CELLS, STEP = 0.02, MELT = [1000, 1100]; // cells per side of a street tile; its points with one more all round; metres; metres per whole number in the files
const AX = OX / MERC_PER_M, AY = (1 - OY) / MERC_PER_M, KEEP = 120, FEET = 40; // the world's south-west corner; squares kept (76 KB each): the map asks for four to a square of its own, sixteen of those at a time

/** From the world's metres to those of its grid, whose squares are the street tiles counted from the south-west. */
export const OFFSET = [AX, AY];

// ------------------------------------------------------------------ files
const reader = (d) => {
  let p = 0; const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r += (b & 127) * 2 ** s; s += 7; } while (b & 128); return r; };
  const block = () => { const l = vi(), a = d.subarray(p, p + l); p += l; return a; };
  return { block, nums: (zig, sum) => { const q = reader(block()), o = []; let t = 0; while (q.more()) { const r = q.vi(), v = zig ? (r % 2 ? -(r + 1) / 2 : r / 2) : r; o.push(sum ? (t += v) : v); } return o; }, vi, more: () => p < d.length };
};
const plainBytes = (d) => { const u = d instanceof Uint8Array ? d : new Uint8Array(d); return u[0] === 31 && u[1] === 139 ? decompressSync(u) : u; };
/** n x n whole numbers: every one is guessed from its three older neighbours, the low halves of what is left come first, then the high ones. */
export function unfold(lo, hi, n) {
  const h = new Int16Array(n * n); for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const r = lo[k] | (hi[k] << 8), v = (r >> 1) ^ -(r & 1), l = i ? h[k - 1] : 0, b = j ? h[k - n] : 0; h[k] = v + (i && j ? l + b - h[k - n - 1] : l + b); }
  return h;
}
/** One square: { h: RING x RING heights in steps of 2 cm, rows from the south-west, first row and column one cell outside, lines() }. */
export function readTile(bytes) {
  const q = reader(plainBytes(bytes)), [version, n] = q.nums(); if (version !== 1 || n !== RING) throw new Error(`height: version ${version}`);
  const h = unfold(q.block(), q.block(), n), rest = [q.block(), q.block(), q.block()]; return { h, lines: () => readLines(rest) };
}
/** Where the measured earth is not the street. At Joralemon Street the bank of the Brooklyn–Queens Expressway lies seven metres high across the line that the map has for Furman Street, as high as the expressway itself: the cars of both drove through one another. Beside it the street lies as it really is, and as low it goes on below: [x, y, height] along its middle, so many metres to the left and to the right of it (left: to the east, as seen going south). */
const MEND = [{ p: [-1570, -5007, 4, -1579, -5032, 4.2, -1587, -5054, 4.3, -1595, -5076, 4.4, -1603, -5098, 4.5, -1610, -5119, 4.5], left: 13, right: 10 },
  /* and the foot of the same bank in the northern lanes of Atlantic Avenue, under the bridge */ { p: [-1640, -5374.5, 5, -1623, -5381, 5.4, -1611, -5393, 6.2, -1599, -5401, 6.5], left: 12, right: 4 }];
export function mend(t, tx, ty) {
  const X = tx * CELLS, Y = (N - 1 - ty) * CELLS; for (const { p, left, right } of MEND) { const n = p.length / 3, x0 = X * CELL - AX, y0 = Y * CELL - AY; if (p[0] < x0 - 200 || p[0] > x0 + SIZE + 200 || p[1] < y0 - 200 || p[1] > y0 + SIZE + 200) continue;
    for (let j = -1; j <= CELLS + 1; j++) for (let i = -1; i <= CELLS + 1; i++) { const x = x0 + i * CELL, y = y0 + j * CELL; for (let k = 0; k + 1 < n; k++) { const ax = p[k * 3], ay = p[k * 3 + 1], dx = p[k * 3 + 3] - ax, dy = p[k * 3 + 4] - ay, l = hypot(dx, dy), u = ((x - ax) * dx + (y - ay) * dy) / l, o = ((y - ay) * dx - (x - ax) * dy) / l; if (u < 0 || u > l || o > left || o < -right) continue; const z = p[k * 3 + 2] + ((p[k * 3 + 5] - p[k * 3 + 2]) * u) / l + 0.05 * max(0, o), q = (j + 1) * RING + i + 1; t.h[q] = min(t.h[q], Math.round(z / STEP)); } } } return t;
}
/** Where two by two cells are flat to EASE steps (6 cm), they are made quite flat, for everybody: the mesh of the ground then needs one large piece there instead of four (walk/hillcut.js). An edge is asked for its own three points alone, so that neighbours, also those of the next square, come to the same answer. t.wide: 1 for each pair of cells that is one piece. */
const EASE = 3, HALF = CELLS / 2; export function ease(t) {
  const h = t.h, wide = (t.wide = new Uint8Array(HALF * HALF)), at = (i, j) => (j + 1) * RING + i + 1; for (let j = 0; j <= CELLS; j += 2) for (let i = 0; i <= CELLS; i += 2) h[at(i, j)] = 2 * Math.round(h[at(i, j)] / 2);
  const mid = (k, d) => { const m = (h[k - d] + h[k + d]) / 2; if (Math.abs(h[k] - m) > EASE) return 0; h[k] = m; return 1; }, X = new Uint8Array(HALF * (HALF + 1)), Y = new Uint8Array(HALF * (HALF + 1)); for (let a = 0; a <= HALF; a++) for (let b = 1; b < HALF - 1; b++) /* not next to the border: the next square has these points too, for its slopes */ { X[a * HALF + b] = mid(at(2 * b + 1, 2 * a), 1); Y[a * HALF + b] = mid(at(2 * a, 2 * b + 1), RING); }
  for (let b = 0; b < HALF; b++) for (let a = 0; a < HALF; a++) { if (!(X[b * HALF + a] && X[(b + 1) * HALF + a] && Y[a * HALF + b] && Y[(a + 1) * HALF + b])) continue; const k = at(2 * a + 1, 2 * b + 1), m = (h[k + 1 - RING] + h[k - 1 + RING]) / 2; if (Math.abs(h[k] - m) <= EASE) { h[k] = Math.round(m); wide[b * HALF + a] = 1; } }
  return t;
}
/** What does not fit on a grid, for meshes of its own (metres from the tile's south-west corner, heights over the sea):
 *  walls   retaining walls { p: [x, y, left, right, ...] }: the ground 2.5 m to the left and to the right of the line, seen along it
 *  stairs  step streets { name, w, p: [x, y, z, ...] }, from the lower end up; a street that crosses a border belongs to the square of its middle
 *  gaps    streets on small bridges: two streets, one over the other, and a grid has room for one. { name, w, p: [x, y, z, ...], other, kind }
 *          kind 0  the grid was closed up to this deck (or a deck that stood in it was taken away); other: the lowest real ground under it
 *          kind 1  a street or water runs below: the grid keeps that, this deck is missing in it;  kind 2  the grid keeps the hill above (its top: other), this street goes through it and needs a tunnel */
function readLines([a, b, c]) {
  const U = SIZE / 32768, path = (q, zs, step) => { const n = q.nums(), x = q.nums(true, true), y = q.nums(true, true), z = Array.from({ length: zs }, () => q.nums(true, true)); let k = 0; return n.map((m) => { const p = new Float32Array(m * (2 + zs)); for (let i = 0; i < m; i++, k++) { p[i * (2 + zs)] = x[k] * U; p[i * (2 + zs) + 1] = y[k] * U; for (let s = 0; s < zs; s++) p[i * (2 + zs) + 2 + s] = z[s][k] * step; } return p; }); };
  const named = (d, extra) => { const q = reader(d), names = new TextDecoder().decode(q.block()).split('\n'), w = q.nums(), u = extra ? q.nums(true) : null, k = extra ? q.nums() : null; return path(q, 1, 0.02).map((p, i) => ({ name: names[i], w: w[i] / 10, p, ...(u ? { other: u[i] * 0.05, kind: k[i] } : {}) })); };
  return { walls: path(reader(a), 2, 0.05).map((p) => ({ p })), stairs: named(b), gaps: named(c, true) };
}
/** The whole region: { n, x, y, cell, h }. */
export function readFar(bytes) {
  const d = plainBytes(bytes), v = new DataView(d.buffer, d.byteOffset, d.length); if (v.getUint32(0, true) !== 0x31524648) throw new Error('height-far: another file'); const n = v.getUint32(4, true), m = n * n;
  return { n, x: v.getFloat64(8, true), y: v.getFloat64(16, true), cell: v.getFloat64(24, true), h: unfold(d.subarray(32, 32 + m), d.subarray(32 + m, 32 + 2 * m), n) };
}
/** Feet of the houses of one square, in the order of its records (src/walk/city/solids.js). sum: the check number of names.js; another sum means that the houses were baked anew and these numbers belong to others.
 *  of(i) = { base: ground at the door, low, high: lowest and highest ground round the house (all in metres over the sea), floor: lowest floor in use over the ground at the door or null when nobody measured it, cellar: true | false | null } */
export function readFeet(bytes) {
  const q = reader(plainBytes(bytes)), [version, n, sum] = q.nums(); if (version !== 1) throw new Error(`feet: version ${version}`); const base = q.nums(true, true), low = q.block(), high = q.block(), fl = q.block(), bits = q.block();
  return { n, sum, of: (i) => (i >= 0 && i < n ? { base: base[i] * STEP, low: base[i] * STEP - low[i] / 20, high: base[i] * STEP + high[i] / 20, floor: fl[i] === 255 ? null : (fl[i] - 100) / 20, cellar: bits[i] & 1 ? !!(bits[i] & 2) : null } : null) };
}

// ------------------------------------------------------------------ the ground
const none = new Set(), tiles = new Map(), asked = new Map(), feet = new Map(), key = (tx, ty) => tx * 65536 + ty;
let step = null, base = '', files = {}, far = null, farAsked = null, whole = false, wholeAsked = null, last = -1, now = null, eyed = false, ex = 0, ey = 0, turn = 0;
/** The heights of the square a cell of the world's grid lies in (rows counted from the south), or null. */
const square = (X, Y) => { const k = key(X, N - 1 - Y); if (k !== last) { last = k; now = tiles.get(k)?.h || null; } return now; };
const mix = (a, b, c, d, u, v) => { const p = a + (b - a) * u; return p + (c + (d - c) * u - p) * v; };
const plane = (a, b, c, d, u, v) => (u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)); // two flat triangles in each square: the mesh of the ground is cut along the same lines (walk/hillcut.js), so that no foot hangs over it
function fine(x, y) { // NaN where nothing is loaded
  const gx = (x + AX) / CELL, gy = (y + AY) / CELL, i = floor(gx), j = floor(gy), X = floor(i / CELLS), Y = floor(j / CELLS), h = square(X, Y); if (!h) return NaN;
  const k = (j - Y * CELLS + 1) * RING + i - X * CELLS + 1; return plane(h[k], h[k + 1], h[k + RING], h[k + RING + 1], gx - i, gy - j) * STEP;
}
function coarse(x, y) {
  if (!far) return 0; const n = far.n, gx = max(0, min(n - 1.0001, (x - far.x) / far.cell)), gy = max(0, min(n - 1.0001, (y - far.y) / far.cell)), i = floor(gx), j = floor(gy), k = j * n + i, h = far.h; return mix(h[k], h[k + 1], h[k + n], h[k + n + 1], gx - i, gy - j) * STEP;
}
function slope(h, k, n, u, v, c, o) { // differences over two cells at the four points round the place, k = the south-west one
  const s = STEP / (2 * c), a = k, b = k + 1, d = k + n, e = k + n + 1;
  o[0] = mix(h[a + 1] - h[a - 1], h[b + 1] - h[b - 1], h[d + 1] - h[d - 1], h[e + 1] - h[e - 1], u, v) * s; o[1] = mix(h[a + n] - h[a - n], h[b + n] - h[b - n], h[d + n] - h[d - n], h[e + n] - h[e - n], u, v) * s; return o;
}
function fineSlope(x, y, o) {
  const gx = (x + AX) / CELL, gy = (y + AY) / CELL, i = floor(gx), j = floor(gy), X = floor(i / CELLS), Y = floor(j / CELLS), h = square(X, Y); return h ? slope(h, (j - Y * CELLS + 1) * RING + i - X * CELLS + 1, RING, gx - i, gy - j, CELL, o) : null;
}
function coarseSlope(x, y, o) {
  if (!far) { o[0] = o[1] = 0; return o; } const n = far.n, gx = max(1, min(n - 2.0001, (x - far.x) / far.cell)), gy = max(1, min(n - 2.0001, (y - far.y) / far.cell)), i = floor(gx), j = floor(gy); return slope(far.h, j * n + i, n, gx - i, gy - j, far.cell, o);
}
/** How much of the far ground is in the picture at a place: 0 near the eye, 1 from 1.1 km. The shader takes the same straight line. */
export const melt = (x, y) => (eyed ? max(0, min(1, (hypot(x - ex, y - ey) - MELT[0]) / (MELT[1] - MELT[0]))) : 0);
const two = [0, 0];
const drop = () => { if (tiles.size <= KEEP) return; for (const k of tiles.keys()) { if (tiles.size <= KEEP) break; tiles.delete(k); asked.delete(k); } last = -1; };
const forget = (m, k, p) => { p.catch(() => { if (m.get(k) === p) m.delete(k); }); return p; };
const bare = (x, y, o) => fineSlope(x, y, o) || coarseSlope(x, y, o), indoors = (r, x, y) => { const u = x - r.x, v = y - r.y; return Math.abs(u * r.tx + v * r.ty) < r.hw && Math.abs(v * r.tx - u * r.ty) < r.hd; };
const open = (name) => (files[name] ||= openTiles(base + name));

export const hills = {
  on: typeof document !== 'undefined' && /[?&]hills=(1|check)\b/.test(globalThis.location?.search || ''), // off for players until houses, things and rails stand on it
  /** `files`: for the tests, open PMTiles by file name, and `far`: the bytes of height-far.bin. */
  start(o = {}) { if (o.base !== undefined) base = new URL(o.base, globalThis.document?.baseURI || globalThis.location?.href || 'http://localhost/').href; /* whole, because a worker lives at another address */ if (o.on !== undefined) hills.on = !!o.on; if (o.files) files = { ...files, ...o.files }; if (o.far) { far = readFar(o.far); whole = true; } return hills; },
  /** What a worker needs to give the same answers. */
  plain: () => ({ base, on: hills.on }),
  load(tx, ty) {
    if (!hills.on) return Promise.resolve(null); const k = key(tx, ty); let p = asked.get(k); if (p) { const t = tiles.get(k); if (t) { tiles.delete(k); tiles.set(k, t); } return p; }
    p = open('height.pmtiles').getZxy(Z, tx, ty).then((r) => { const t = r ? ease(mend(readTile(r.data), tx, ty)) : null; if (t && asked.has(k)) hills.set(tx, ty, t); if (!t) { none.add(k); turn++; } return t; }); asked.set(k, p); return forget(asked, k, p);
  },
  /** The far ground: at first every third point of it (scripts/25_first_pieces.mjs), a seventh of the bytes, for the first picture waits for it. */
  far() {
    if (!hills.on || far) return Promise.resolve(far); if (farAsked) return farAsked; const p = (farAsked = fetch(dataUrl(`${base}height-first.bin`)).then(async (r) => { if (!r.ok) throw new Error(`height-first: ${r.status}`); const f = readFar(await r.arrayBuffer()); return (far ||= f); })); p.catch(() => { farAsked = null; }); return p;
  },
  /** All of it, once the picture stands. Whoever keeps something of it sees by hills.region that it is another. */
  sharpen() {
    if (!hills.on || whole) return Promise.resolve(far); if (wholeAsked) return wholeAsked; const p = (wholeAsked = fetch(dataUrl(`${base}height-far.bin`)).then(async (r) => { if (!r.ok) throw new Error(`height-far: ${r.status}`); far = readFar(await r.arrayBuffer()); whole = true; turn++; return far; })); p.catch(() => { wholeAsked = null; }); return p;
  },
  /** Everything the ground needs round a place. */
  around(x, y, r = MELT[1] + 30) {
    if (!hills.on) return Promise.resolve([]); const jobs = [hills.far()], a = floor((x + AX - r) / SIZE), b = floor((x + AX + r) / SIZE), c = floor((y + AY - r) / SIZE), d = floor((y + AY + r) / SIZE); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) jobs.push(hills.load(i, N - 1 - j)); return Promise.all(jobs);
  },
  /** Another number whenever a square has come or gone: what was asked in vain need not be asked again before. */ get turn() { return turn; },
  set(tx, ty, t) { const k = key(tx, ty); turn++; tiles.delete(k); if (t) tiles.set(k, t); last = -1; drop(); },
  has: (tx, ty) => tiles.has(key(tx, ty)),
  /** For the window of the shader: a square by its number from the south-west; the far picture; is everything that was asked for within r metres there (a square without a file counts)? */
  square: (X, Y) => tiles.get(key(X, N - 1 - Y)) || null, get region() { return far; },
  settled(x, y, r = 100) { for (let i = floor((x + AX - r) / SIZE); i <= floor((x + AX + r) / SIZE); i++) for (let j = floor((y + AY - r) / SIZE); j <= floor((y + AY + r) / SIZE); j++) if (!none.has(key(i, N - 1 - j)) && !tiles.has(key(i, N - 1 - j))) return false; return true; },
  wide: (x, y) => coarse(x, y),
  /** The fine ground, NaN where it is not there yet. */
  near: (x, y) => (hills.on ? fine(x, y) : NaN),
  /** The same with the walls: what stands high is counted from here. */
  under: (x, y) => (hills.on ? fine(x, y) + (step ? step.earth(x, y) : 0) : NaN),
  /** The square as it was read: for the texture of the shader and for the walls and stairs in it. */
  tile: (tx, ty) => tiles.get(key(tx, ty)) || null,
  feet(tx, ty) { if (!hills.on) return Promise.resolve(null); const k = key(tx, ty); let p = feet.get(k); if (p) return p; p = open('feet.pmtiles').getZxy(Z, tx, ty).then((r) => (r ? readFeet(r.data) : null)); feet.set(k, p); while (feet.size > FEET) feet.delete(feet.keys().next().value); return forget(feet, k, p); },
  eye(x, y) { if (x === undefined) eyed = false; else { eyed = true; ex = x; ey = y; } },
  /** A room one stands in, or null: { x, y the middle, tx, ty its direction, hw, hd half its size, h its height }. In there the ground is level, here and in the shader. */
  room: null,
  h(x, y) { if (!hills.on) return 0; if (hills.room && indoors(hills.room, x, y)) return hills.room.h; const w = melt(x, y); if (w >= 1) return coarse(x, y); const f = fine(x, y); return f !== f ? coarse(x, y) : w > 0 ? f + (coarse(x, y) - f) * w : step ? f + step.earth(x, y) : f; },
  /** The fine ground wherever the eye is: for heights that are worked out once and kept. */
  true(x, y) { if (!hills.on) return 0; const f = fine(x, y); return f !== f ? coarse(x, y) : f; },
  /** The same with the walls. */
  land(x, y) { if (!hills.on) return 0; const f = fine(x, y); return f !== f ? coarse(x, y) : step ? f + step.earth(x, y) : f; },
  earth: (x, y) => (hills.on && step ? step.earth(x, y) : 0), /** The step of a wall close by, for the physics: see edge() in walk/climb/earth.js. */ edge: (x, y, o, n, r) => (hills.on && step?.edge ? step.edge(x, y, o, n, r) : false),
  /** Going from one place to the next: by how much the ground jumped, 0 where it only sloped. Whoever goes over the edge of a wall is that much higher over the ground than before. */
  drop(x0, y0, x, y) { if (!hills.on || !step || (x === x0 && y === y0)) return 0; const e = step.earth(x, y) - step.earth(x0, y0); return Math.abs(e) > 0.45 + 1.2 * Math.hypot(x - x0, y - y0) ? e : 0; }, join(s) { step = s; turn++; }, get joined() { return !!step; }, bare, /** Is it known that a square has no file? */ none: (X, Y) => none.has(key(X, N - 1 - Y)),
  /** Open water? Its squares lie 1.44 m high, so that the water of the flat city, 1.45 m under the street, comes out at the height of the sea (scripts/17_height.py). */
  wet(x, y) { return hills.on && Math.abs(hills.true(x, y) - 1.44) < 0.015; },
  /** The water of the rivers as the walk sees it: how high over the ground at this place. */
  tide(x, y) { return hills.on ? -hills.h(x, y) : -1.45; },
  grade(x, y, out = [0, 0]) {
    if (!hills.on || (hills.room && indoors(hills.room, x, y))) { out[0] = out[1] = 0; return out; } const w = melt(x, y); if (step && !w && step.lean(x, y, out)) return out; if (w >= 1 || !fineSlope(x, y, out)) return coarseSlope(x, y, out); if (w > 0) { coarseSlope(x, y, two); out[0] += (two[0] - out[0]) * w; out[1] += (two[1] - out[1]) * w; } return out;
  },
  /** Forgets everything (tests, a closed walk). */
  clear() { turn++; step?.forget(); none.clear(); tiles.clear(); asked.clear(); feet.clear(); far = farAsked = wholeAsked = null; whole = false; last = -1; now = null; eyed = false; },
};
