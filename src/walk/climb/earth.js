// The earth on both sides of a retaining wall. The heights of the hills are a grid of 4.82 m, and a wall is thinner than that: in the grid the ground runs up to its top over one or two cells, and whatever stands behind it would stand too deep, whatever lies before it too high.
// The city has measured the ground 2.5 m to both sides of every wall. Out of that this file makes a finer grid round the walls, 1.2 m, with a cut along the wall itself: how much the ground lies over (or under) the coarse grid, one number for each side. The page, the workers and the shader ask the same sum, so that a foot, a tree, a wheel and the drawn sidewalk agree.
// Pure numbers. earth.js gives hills.earth its answers (src/height.js); hills.h is the ground with them, hills.true the bare grid.
import { hills, CELL, CELLS, RING, STEP, OFFSET } from '../../height.js';
import { planWall } from './shape.js';
import { climbs, heightAt, at, onto } from './flights.js';
import { builtIn, FLIGHTS, WALLS, LEVELS } from './built.js';
const { floor, max, min, abs, hypot, round } = Math, SIZE = CELL * CELLS, N = 32768;
export const PART = 4, FINE = CELL / PART, REACH = 12, FULL = 2.5, UNIT = 0.01, ACROSS = 1.75; // points per side of a cell; metres between them; so far from a wall the grid is right again; so far the measured height holds; metres per whole number; nearer than this a point knows both sides (a triangle that a wall goes through has no corner farther from it)
const NUM = 4, STRIDE = PART * PART * NUM; // per point: the ground on the left of the wall, on its right, how far to the left it lies (all in cm), its slope
const xy = (X, Y) => [X * SIZE - OFFSET[0], Y * SIZE - OFFSET[1]], smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** The walls of one square, as pieces: only out of the square itself, so that everybody comes to the same pieces. A wall that a flight of steps goes through is open there. */
const runs = new WeakMap();
export function wallsOf(X, Y) {
  const t = hills.square(X, Y); if (!t) return null; let W = runs.get(t); if (W) return W; W = []; const l = t.lines(), [x0, y0] = xy(X, Y), h = t.h;
  const own = (x, y) => { const gx = max(-0.999, min(CELLS + 0.999, (x - x0) / CELL)), gy = max(-0.999, min(CELLS + 0.999, (y - y0) / CELL)), i = floor(gx), j = floor(gy), u = gx - i, v = gy - j, k = (j + 1) * RING + i + 1, a = h[k], b = h[k + 1], c = h[k + RING], d = h[k + RING + 1]; return (u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)) * STEP; };
  const S = l.stairs.filter((s) => { let L = 0; const p = s.p, n = p.length; for (let i = 3; i < n; i += 3) L += hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]); return L > 2.4 && abs(p[n - 1] - p[2]) > 0.45; }), way = (x, y) => S.some((s) => { const p = s.p, w = max(2.2, min(5, (STREET.test(s.name) ? max(5.2, s.w) : s.w) * 0.82)) / 2 + 0.6; for (let i = 0; i + 3 < p.length; i += 3) { const dx = p[i + 3] - p[i], dy = p[i + 4] - p[i + 1], q = dx * dx + dy * dy || 1, t = max(0, min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / q)); if (hypot(x - p[i] - dx * t, y - p[i + 1] - dy * t) < w) return true; } return false; });
  for (const w of l.walls) { const p = Array.from(w.p); for (let i = 0; i < p.length; i += 4) { p[i] += x0; p[i + 1] += y0; } let L = planWall(p, own); if (S.length) L = L.filter((q) => ![0, 0.5, 1].some((f) => way(q.ax + (q.bx - q.ax) * f - x0, q.ay + (q.by - q.ay) * f - y0))); if (L.length) W.push(L); }
  if (builtIn(x0, y0, SIZE)) W.push(...WALLS, ...LEVELS); runs.set(t, W); return W;
}
export const STREET = /\b(St|Pl|Ave?|Avenue|Ter|Rd|Ln|Stwy|Way|Ct|Street|Place)$/i;
/** The step streets of one square, planned (flights.js). dig: where the hill lies higher than the steps they lead through a cutting: this much of it goes, metres at the most. */
const flights = new WeakMap(), DIG = 1.3;
export function stairsOf(X, Y) {
  const t = hills.square(X, Y); if (!t) return null; const [x0, y0] = xy(X, Y), sure = hills.settled(x0 + SIZE / 2, y0 + SIZE / 2, SIZE / 2 + 60), had = flights.get(t); if (had && (had.sure || !sure)) return had; const S = []; S.sure = sure; const ground = (x, y) => hills.true(x, y);
  for (const s of t.lines().stairs) { const p = Array.from(s.p); for (let i = 0; i < p.length; i += 3) { p[i] += x0; p[i + 1] += y0; } for (const D of climbs(p, STREET.test(s.name) ? max(5.2, s.w) : s.w, ground)) { D.name = s.name; D.dig = 0; for (let a = D.parts[0].a; a < D.s[D.s.length - 1]; a += 0.4) { const q = at(D, a), z = heightAt(D, a, true); for (const o of [-0.5, 0, 0.5]) D.dig = max(D.dig, ground(q.x - q.uy * o * D.w, q.y + q.ux * o * D.w) - z); } S.push(D); } }
  if (builtIn(x0, y0, SIZE)) S.push(...FLIGHTS); flights.set(t, S); return S;
}
const room = (D) => (D.built ? 0.5 : 0.35 + (D.dig + 0.3) / DIG), digs = (D) => D.built || D.dig > 0.08; // beside steps that were built stands a wall, no slope

/** Do two lines cross? */
const cross = (ax, ay, bx, by, q) => { const ux = bx - ax, uy = by - ay, vx = q.bx - q.ax, vy = q.by - q.ay, d = ux * vy - uy * vx; if (abs(d) < 1e-9) return false; const px = q.ax - ax, py = q.ay - ay, s = (px * vy - py * vx) / d, t = (px * uy - py * ux) / d; return s > 1e-4 && s < 1 - 1e-4 && t > -1e-6 && t < 1 + 1e-6; };
/** The ground over the bare grid at one point, from the walls near it: L = [[piece, ...] of one wall, ...], g: the bare grid there. -> metres; o: [the weight of the walls 0..1, metres to the nearest one, left (1) or right (-1) of it, its foot x, y] */
export function rise(L, x, y, g, o) {
  let sum = 0, all = 0, most = 0; o[0] = 0; o[1] = 1e9; for (const R of L) {
    let b = null, bd = 1e9, bt = 0, bk = 0; for (let k = 0; k < R.length; k++) { const q = R[k], ux = (q.bx - q.ax) / q.l, uy = (q.by - q.ay) / q.l, t = max(0, min(q.l, (x - q.ax) * ux + (y - q.ay) * uy)), d = hypot(x - q.ax - ux * t, y - q.ay - uy * t); if (d < bd - 1e-9) { bd = d; b = q; bt = t; bk = k; } } if (!b || bd >= REACH) continue;
    // on which side: at a bend both pieces have a say, at the end of a wall the earth runs out in a fan
    const ux = (b.bx - b.ax) / b.l, uy = (b.by - b.ay) / b.l, fx = b.ax + ux * bt, fy = b.ay + uy * bt, off = (y - fy) * ux - (x - fx) * uy; let side = off, end = 1; const n = bt < 1e-6 ? R[bk - 1] : bt > b.l - 1e-6 ? R[bk + 1] : b, m = n && n !== b && hypot((bt < 1e-6 ? n.bx : n.ax) - fx, (bt < 1e-6 ? n.by : n.ay) - fy) < 0.1 ? n : null;
    if (m) { const l = m.l; side = off + ((y - fy) * (m.bx - m.ax) - (x - fx) * (m.by - m.ay)) / l; } else if (n !== b && bd > 1e-6) end = min(1, abs(off) / bd); const left = side > 0 ? 1 : -1;
    if (bd < o[1]) { o[1] = bd; o[2] = left; o[3] = fx; o[4] = fy; o[5] = off; } let shut = false; if (bd > 0.3) for (const Q of L) { for (const q of Q) if (q !== b && q !== m && (q.ax > x || q.bx > x || q.ax > fx || q.bx > fx) && (q.ax < x || q.bx < x || q.ax < fx || q.bx < fx) && (q.ay > y || q.by > y || q.ay > fy || q.by > fy) && (q.ay < y || q.by < y || q.ay < fy || q.by < fy) && cross(x, y, fx, fy, q)) { shut = true; break; } if (shut) break; } if (shut) continue;
    // from the measured height straight on to the grid where that is right again; the cells between are half a wall. Where another wall stands before that, to the ground at its foot
    const t = bt / b.l, H = left > 0 ? b.la + (b.lb - b.la) * t : b.ra + (b.rb - b.ra) * t; let z = H; const c = end * (1 - smooth((bd - FULL) / (REACH - FULL))); if (bd > FULL * 0.5) { const nx = (x - fx) / bd, ny = (y - fy) / bd, ex = fx + nx * REACH, ey = fy + ny * REACH; let to = REACH, E = NaN; for (const Q of L) for (const q of Q) { if (q === b || q === m || (q.ax < fx && q.bx < fx && q.ax < ex && q.bx < ex) || (q.ax > fx && q.bx > fx && q.ax > ex && q.bx > ex) || (q.ay < fy && q.by < fy && q.ay < ey && q.by < ey) || (q.ay > fy && q.by > fy && q.ay > ey && q.by > ey)) continue; const vx = q.bx - q.ax, vy = q.by - q.ay, d = nx * vy - ny * vx; if (abs(d) < 1e-6) continue; const px = q.ax - fx, py = q.ay - fy, s = (px * vy - py * vx) / d, k = (px * ny - py * nx) / d; if (s > 0.3 && s < to && k > -1e-6 && k < 1 + 1e-6) { to = s; const l = (fy - q.ay) * vx - (fx - q.ax) * vy > 0; E = l ? q.la + (q.lb - q.la) * k : q.ra + (q.rb - q.ra) * k; } }
      const a = min(FULL, to * 0.4), e = E === E ? to - a : to; if (bd > a) z = H + ((E === E ? E : b.flat ? H : hills.true(ex, ey)) - H) * smooth((bd - a) / (e - a)); } sum += c * end * (z - g); all += c; most = max(most, c);
  } o[0] = most; return all > 0 ? sum / all : 0;
}

// ------------------------------------------------------------------ the finer grid, made where somebody asks
const NEXT = [[1, 0], [0, 1], [-1, 1]], lone = new Uint8Array((PART + 2) ** 2), V = new Float64Array((PART + 2) ** 2), D = new Float32Array(V.length), W = new Float32Array(V.length), beside = new Uint8Array(V.length), U4 = new Int32Array(V.length), far = new Float64Array(V.length), squares = new Map(), O = [0, 0, 0, 0, 0, 0], P2 = [0, 0, 0, 0, 0, 0], G = [0, 0]; let lx = NaN, ly = NaN, le = null;
/** Is the line of a flight nearer than r? */
const nigh = (D, x, y, r) => { for (let k = 0; k + 1 < D.x.length; k++) { const dx = D.x[k + 1] - D.x[k], dy = D.y[k + 1] - D.y[k], t = max(0, min(1, ((x - D.x[k]) * dx + (y - D.y[k]) * dy) / (dx * dx + dy * dy || 1))); if (hypot(x - D.x[k] - dx * t, y - D.y[k] - dy * t) < r) return true; } return false; };
/** The highest the ground may lie beside and under the steps in a list. */
const under = (S, x, y) => { let z = 1e9; for (const D of S) { const q = onto(D, x, y, room(D)); if (q) z = min(z, heightAt(D, q.s) - (D.built ? 0.28 : 0.17) + max(0, abs(q.o) - D.w / 2 - 0.35) * DIG); } return z; };
/** One square: { of: for each cell 0 (nothing), 65535 (walls near by, not worked out yet) or the number of its block + 1, near: cell -> its walls, a: the blocks }; null as long as the squares round it are not there. */
export function square(X, Y) {
  if (X === lx && Y === ly && le) return le; const k = X * 65536 + Y; let E = squares.get(k); if (!E) { if (!hills.square(X, Y)) return null; const all = [], cuts = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const W = wallsOf(X + i, Y + j); for (const D of (W && stairsOf(X + i, Y + j)) || []) if (digs(D)) cuts.push(D); if (W) all.push(W); else if (!hills.none(X + i, Y + j)) return null; }
    const of = new Uint16Array(CELLS * CELLS), near = new Map(), [x0, y0] = xy(X, Y), r = REACH + 0.1; for (const W of all) for (const R of W) for (let q = 0; q < R.length; q++) { const p = R[q]; if (max(p.ax, p.bx) < x0 - r || min(p.ax, p.bx) > x0 + SIZE + r || max(p.ay, p.by) < y0 - r || min(p.ay, p.by) > y0 + SIZE + r) continue;
      const i0 = max(0, floor((min(p.ax, p.bx) - r - x0) / CELL)), i1 = min(CELLS - 1, floor((max(p.ax, p.bx) + r - x0) / CELL)), j0 = max(0, floor((min(p.ay, p.by) - r - y0) / CELL)), j1 = min(CELLS - 1, floor((max(p.ay, p.by) + r - y0) / CELL)), ux = (p.bx - p.ax) / p.l, uy = (p.by - p.ay) / p.l;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const cx = x0 + (i + 0.5) * CELL - p.ax, cy = y0 + (j + 0.5) * CELL - p.ay, t = max(0, min(p.l, cx * ux + cy * uy)); if (hypot(cx - ux * t, cy - uy * t) > r + CELL * 0.72 + 1.4) continue; const c = j * CELLS + i; of[c] = 65535; let L = near.get(c); if (!L) near.set(c, (L = [])); let a = L.length && L[L.length - 1].run === R ? L[L.length - 1] : null; if (!a) { a = []; a.run = R; L.push(a); } a.push(p); } }
    for (const D of cuts) { const r = room(D) + D.w / 2 + FINE; for (let j = max(0, floor((D.y0 - r - y0) / CELL)); j <= min(CELLS - 1, floor((D.y1 + r - y0) / CELL)); j++) for (let i = max(0, floor((D.x0 - r - x0) / CELL)); i <= min(CELLS - 1, floor((D.x1 + r - x0) / CELL)); i++) { if (!nigh(D, x0 + (i + 0.5) * CELL, y0 + (j + 0.5) * CELL, r + CELL * 0.72)) continue; const c = j * CELLS + i; of[c] = 65535; let L = near.get(c); if (!L) near.set(c, (L = [])); (L.cut ||= []).push(D); } }
    E = { X, Y, x0, y0, of, near, flat: new Uint8Array(of.length), n: 0, a: new Int16Array(near.size * STRIDE), born: near.size }; squares.set(k, E); if (squares.size > 24) for (const q of squares.keys()) { if (squares.size <= 16) break; if (q !== k) squares.delete(q); } } lx = X; ly = Y; return (le = E);
}
/** The block of a cell: 4 x 4 points from its south-west corner; -1: no wall is near. */
export function block(E, i, j) {
  const c = j * CELLS + i, v = E.of[c]; if (v !== 65535) return v - 1; const L = E.near.get(c), at = E.n++, stone = L.cut?.some((D) => D.built); E.of[c] = at + 1; const x1 = E.x0 + i * CELL, y1 = E.y0 + j * CELL, m = PART + 2;
  for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) { const x = x1 + (a - 1) * FINE, y = y1 + (b - 1) * FINE, g = hills.true(x, y), k = b * m + a, most = L.cut ? under(L.cut, x, y) - g : 1e9; V[k] = min(most, rise(L, x, y, g, O)); if (V[k] === most) O[0] = 1; beside[k] = O[1] < ACROSS ? 1 : 0; D[k] = O[1] < ACROSS ? max(abs(O[5]), 0.01) * O[2] : 0; W[k] = O[0]; far[k] = g; if (a && b && a <= PART && b <= PART) { const q = (at * PART * PART + (b - 1) * PART + a - 1) * NUM; let left = V[k], right = V[k]; if (O[1] < ACROSS) { const s = O[2], d = max(O[1], 1e-6), fx = O[3], fy = O[4], ex = O[1] > 1e-4 ? (fx - x) / d : 0, ey = O[1] > 1e-4 ? (fy - y) / d : 0, u = fx + ex * 0.06, v2 = fy + ey * 0.06, z = O[1] > 1e-4 ? rise(L, u, v2, hills.true(u, v2), P2) : V[k]; if (P2[2] === -s) { const o = stone ? z : min(z, most); /* the terrace behind a built wall is not dug for the steps before it */ if (s > 0) right = o; else left = o; } } E.a[q] = round(left / UNIT); E.a[q + 1] = round(right / UNIT); E.a[q + 2] = round(D[k] / UNIT); } }
  // two neighbours on different sides, but no wall between them: they belong to two walls, or the wall ends here. The one farther from its wall then knows only its own side, or a ridge would grow between the two
  for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) { const k = b * m + a, d = D[k]; if (!d) continue; for (const [u, v] of NEXT) { if (a + u >= m || a + u < 0 || b + v >= m) continue; const e = k + v * m + u, f = D[e]; if (d * f >= 0) continue; const x = x1 + (a - 1) * FINE, y = y1 + (b - 1) * FINE, x2 = x + u * FINE, y2 = y + v * FINE; if (L.some((R) => R.some((q) => cross(x, y, x2, y2, q)))) continue; if (abs(d) >= abs(f)) lone[k] = 1; if (abs(f) >= abs(d)) lone[e] = 1; } }
  for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) { const k = b * m + a; if (!lone[k]) continue; lone[k] = 0; if (a && b && a <= PART && b <= PART) { const q = (at * PART * PART + (b - 1) * PART + a - 1) * NUM; E.a[q] = E.a[q + 1] = round(V[k] / UNIT); E.a[q + 2] = 0; } }
  smoothed(E, c, at, m);
  // the slope of the ground one stands on: without the step of the wall
  const step = (k, d) => { const p = k + d, n = k - d, same = (a) => D[k] * D[a] >= 0; const A = same(p), B = same(n), z = (a) => V[a] + far[a]; return A && B ? (z(p) - z(n)) / (2 * FINE) : A ? (z(p) - z(k)) / FINE : B ? (z(k) - z(n)) / FINE : 0; };
  for (let b = 1; b <= PART; b++) for (let a = 1; a <= PART; a++) { const k = b * m + a, w = W[k], x = x1 + (a - 1) * FINE, y = y1 + (b - 1) * FINE; hills.bare(x, y, G); const gx = G[0] + (step(k, 1) - G[0]) * w, gy = G[1] + (step(k, m) - G[1]) * w; E.a[(at * PART * PART + (b - 1) * PART + a - 1) * NUM + 3] = pack(gx, gy); }
  E.near.delete(c); return at;
}
/** Farther from the wall the earth is as good as flat within a cell: then it is made quite flat, for the foot, the wheel, the shader and the mesh alike, and the mesh needs no finer triangles there (E.flat). Whether an edge is straight only its own five points say, so that two cells come to the same answer and nothing gapes;
 *  the corners of the cells are multiples of four, so that the points between them are whole numbers. even: so much, in metres, may the earth lie higher or lower than it would. */
const even = 0.06;
function smoothed(E, c, at, m) {
  const tol = even / UNIT, to = (k, v) => { U4[k] = v; }, own = (a, b) => (b + 1) * m + a + 1; for (let k = 0; k < U4.length; k++) U4[k] = round(V[k] / UNIT); for (const [a, b] of [[0, 0], [PART, 0], [0, PART], [PART, PART]]) { const k = own(a, b); if (!beside[k]) U4[k] = 4 * round(V[k] / UNIT / 4); }
  const edge4 = (k, d) => { const p = U4[k], q = U4[k + d * PART]; for (let i = 0; i <= PART; i++) if (beside[k + d * i] || abs(U4[k + d * i] - p - ((q - p) * i) / PART) > tol) return false; for (let i = 1; i < PART; i++) to(k + d * i, p + ((q - p) * i) / PART); return true; };
  const south = edge4(own(0, 0), 1), west = edge4(own(0, 0), m), north = edge4(own(0, PART), 1), east = edge4(own(PART, 0), m); let all = south && west && north && east; const A = U4[own(0, 0)], B = U4[own(PART, 0)], C = U4[own(0, PART)], F = U4[own(PART, PART)], flat = (a, b) => (a + b <= PART ? A + ((B - A) * a + (C - A) * b) / PART : F + ((C - F) * (PART - a) + (B - F) * (PART - b)) / PART);
  for (let b = 1; b < PART && all; b++) for (let a = 1; a < PART; a++) if (beside[own(a, b)] || abs(U4[own(a, b)] - flat(a, b)) > tol) { all = false; break; } if (all) { for (let b = 1; b < PART; b++) for (let a = 1; a < PART; a++) to(own(a, b), flat(a, b)); E.flat[c] = 1; }
  for (let b = 0; b < PART; b++) for (let a = 0; a < PART; a++) { const k = own(a, b); if (beside[k]) continue; const q = (at * PART * PART + b * PART + a) * NUM; E.a[q] = E.a[q + 1] = U4[k]; }
}
/** Two slopes in one number; 0 is kept for: nothing here. */
const byte = (v) => max(1, min(255, round(v * 60) + 128)); export const pack = (x, y) => byte(x) * 256 + byte(y) - 32768; export const unpack = (v, o) => { const u = v + 32768; o[0] = ((u >> 8) - 128) / 60; o[1] = ((u & 255) - 128) / 60; return o; };
/** The four numbers of a point of the finer grid, by its number from the south-west corner of the square's cell (i, j). false: none */
const Q = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; let had = 0;
function point(E, u, v, o) { // u, v: 0 .. 768 in the square; the last belongs to the next one
  if (u >= CELLS * PART || v >= CELLS * PART) { const n = square(E.X + (u >= CELLS * PART ? 1 : 0), E.Y + (v >= CELLS * PART ? 1 : 0)); if (!n) { o[0] = o[1] = o[2] = o[3] = 0; return; } E = n; if (u >= CELLS * PART) u -= CELLS * PART; if (v >= CELLS * PART) v -= CELLS * PART; }
  const b = block(E, u >> 2, v >> 2); if (b < 0) { o[0] = o[1] = o[2] = o[3] = 0; return; } had++; const q = (b * 16 + (v & 3) * 4 + (u & 3)) * NUM, a = E.a; o[0] = a[q]; o[1] = a[q + 1]; o[2] = a[q + 2]; o[3] = a[q + 3];
}
/** The earth over the bare grid at a place, metres. */
export function earth(x, y) {
  const gx = (x + OFFSET[0]) / SIZE, gy = (y + OFFSET[1]) / SIZE, X = floor(gx), Y = floor(gy), E = square(X, Y); if (!E || !E.born) return 0; const u = (gx - X) * CELLS, v = (gy - Y) * CELLS, i = min(CELLS - 1, u | 0), j = min(CELLS - 1, v | 0); if (!E.of[j * CELLS + i]) return 0;
  const U = u * PART, V = v * PART, a = min(CELLS * PART - 1, U | 0), b = min(CELLS * PART - 1, V | 0), f = U - a, k = V - b, low = f + k < 1; point(E, a + 1, b, Q[1]); point(E, a, b + 1, Q[2]); point(E, low ? a : a + 1, low ? b : b + 1, Q[0]); const s = low ? f : 1 - k, t = low ? k : 1 - f, d = 1 - s - t, A = Q[0], B = Q[1], C = Q[2], n = A[2] * d + B[2] * s + C[2] * t > 0 ? 0 : 1; return (A[n] * d + B[n] * s + C[n] * t) * UNIT;
}
/** Close beside a wall, for what rolls and slides: writes to o from n on how far it is to the face of the step (over 0: at its foot, under 0: on top of it), the way down (x, y) and how high the edge lies over the bare grid; false where there is none within r metres. */
const R3 = [0, 0, 0, 0], N2 = [0, 0];
export function edge(x, y, o, n = 3, r = 0.75) {
  const gx = (x + OFFSET[0]) / SIZE, gy = (y + OFFSET[1]) / SIZE, X = floor(gx), Y = floor(gy), E = square(X, Y); if (!E || !E.born) return false; const u = (gx - X) * CELLS, v = (gy - Y) * CELLS, i = min(CELLS - 1, u | 0), j = min(CELLS - 1, v | 0); if (!E.of[j * CELLS + i]) return false;
  const U = u * PART, V = v * PART, a = min(CELLS * PART - 1, U | 0), b = min(CELLS * PART - 1, V | 0), f = U - a, k = V - b, low = f + k < 1; point(E, a + 1, b, Q[1]); point(E, a, b + 1, Q[2]); point(E, low ? a : a + 1, low ? b : b + 1, Q[0]); const s = low ? f : 1 - k, t = low ? k : 1 - f, q = 1 - s - t, A = Q[0], B = Q[1], C = Q[2]; if (!A[2] || !B[2] || !C[2]) return false;
  for (let e = 0; e < 3; e++) R3[e] = A[e] * q + B[e] * s + C[e] * t; if (low) { N2[0] = B[2] - A[2]; N2[1] = C[2] - A[2]; } else { N2[0] = A[2] - C[2]; N2[1] = A[2] - B[2]; } const l = hypot(N2[0], N2[1]); if (l < 1 || abs(R3[0] - R3[1]) < 20) return false; const d = (R3[2] / l) * FINE, w = R3[0] > R3[1] ? -1 : 1; if (abs(d) > r) return false; o[n] = d * w; o[n + 1] = (N2[0] / l) * w; o[n + 2] = (N2[1] / l) * w; o[n + 3] = max(R3[0], R3[1]) * UNIT; return true;
}
/** Its slope, with the hill: written to o; false where no wall is near. */
export function lean(x, y, o) {
  const gx = (x + OFFSET[0]) / SIZE, gy = (y + OFFSET[1]) / SIZE, X = floor(gx), Y = floor(gy), E = square(X, Y); if (!E || !E.born) return false; const u = (gx - X) * CELLS, v = (gy - Y) * CELLS, i = min(CELLS - 1, u | 0), j = min(CELLS - 1, v | 0); if (!E.of[j * CELLS + i]) return false;
  const U = u * PART, V = v * PART, a = min(CELLS * PART - 1, U | 0), b = min(CELLS * PART - 1, V | 0), f = U - a, k = V - b; let d = 0, w = 0, r = 0, sx = 0, sy = 0; for (let q = 0; q < 4; q++) { point(E, a + (q & 1), b + (q >> 1), Q[q]); const s = (q & 1 ? f : 1 - f) * (q >> 1 ? k : 1 - k); d += Q[q][2] * s; if (!Q[q][3]) r += s; }
  for (let q = 0; q < 4; q++) { const s = (q & 1 ? f : 1 - f) * (q >> 1 ? k : 1 - k), p = Q[q]; if (!p[3] || p[2] * d < 0) continue; unpack(p[3], G); sx += G[0] * s; sy += G[1] * s; w += s; } if (w < 0.02) return false; if (r > 0 || w < 0.999) { if (r > 0) hills.bare(x, y, G); sx = (sx + G[0] * r) / (w + r); sy = (sy + G[1] * r) / (w + r); } o[0] = sx; o[1] = sy; return true;
}
export function forget() { squares.clear(); le = null; lx = ly = NaN; }
/** From now on the hills have their walls. */
export function join() { hills.join({ earth, lean, forget, edge }); }
