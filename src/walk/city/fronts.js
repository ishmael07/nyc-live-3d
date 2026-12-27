// What makes a front out of single walls, and a row out of single houses: the pieces of a bow that belong together, the door on the flat part beside it, brow stones, parapets.
// Pure functions. Must not import grammar.js: the measures of the type come in as A.
const { max, min, abs, hypot, tan, atan2, round } = Math;
const die = (n) => { let h = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** Number i (0..1) of what a house shares with the row it was built in (`kin` and year of the record); a house that stands alone has it to itself. */
export const shared = (b, seed, i) => die(Math.imul(b.kin ? b.kin * 7919 + (b.year || 0) : seed | 0, 0x9e3779b1) ^ (i + 1) * 0x5bd1e995);

// ---------------------------------------------------------------- the pieces of one front
const DEEP = 2.6, TURN = 0.342, CRUMB = 1.3; // a piece belongs to the front when it lies within 2.6 m of its line and turns away by less than 70 degrees; what is shorter than 1.3 m may stand across it, as the side of a box bay does
/** The kinds of the sides of a house, with all pieces of a bow or a bay as street: { kinds, front: [the sides that make up the front, in the order of the ring] }. front is null where the front is one straight side; the list of the record is given back as it is where nothing is new. */
export function joined(b) {
  const r = b.rings[0], n = r ? r.length / 2 : 0, f = b.front; if (n < 6 || !(f >= 0 && f < n) || b.kinds[f] !== 3) return { kinds: b.kinds, front: null };
  const X = (i) => r[((i + n) % n) * 2], Y = (i) => r[((i + n) % n) * 2 + 1], ax = X(f), ay = Y(f), L = hypot(X(f + 1) - ax, Y(f + 1) - ay); if (L < 0.3) return { kinds: b.kinds, front: null };
  const tx = (X(f + 1) - ax) / L, ty = (Y(f + 1) - ay) / L, side = (s) => { const got = []; let wait = []; for (let q = 1; q < n - 1 && q < 14; q++) { const i = f + s * q, j = (i + n * 2) % n, dx = X(i + 1) - X(i), dy = Y(i + 1) - Y(i), l = hypot(dx, dy), k = b.kinds[j]; if (k === 1 || k === 2) break; if (l < 0.05) { wait.push(j); continue; } if (abs(((X(i) + X(i + 1)) / 2 - ax) * ty - ((Y(i) + Y(i + 1)) / 2 - ay) * tx) > DEEP) break; if ((dx * tx + dy * ty) / l < TURN) { if (l > CRUMB || (dx * tx + dy * ty) / l < -0.2) break; wait.push(j); continue; } got.push(...wait, j); wait = []; } return got; };
  const after = side(1), before = side(-1); if (!after.length && !before.length) return { kinds: b.kinds, front: null }; const front = [...before.reverse(), f, ...after], kinds = front.every((j) => b.kinds[j] === 3) ? b.kinds : Array.from(b.kinds); for (const j of front) if (kinds[j] !== 3) kinds[j] = 3; return { kinds, front };
}
/** Marks the walls of one front (part: a piece beside the main one; snug: so narrow that its window needs all of it) and moves door and stoop from the middle of a bay to the flat piece beside it, on the houses of a row. */
export function gather(walls, small) {
  let main = walls.find((w) => w.main); if (!main || walls.length < 2) return; const a = walls[0], z = walls[walls.length - 1], C = hypot(z.bx - a.ax, z.by - a.ay); if (C < 0.5) return; const tx = (z.bx - a.ax) / C, ty = (z.by - a.ay) / C, out = (w) => ((w.ax + w.bx) / 2 - a.ax) * ty - ((w.ay + w.by) / 2 - a.ay) * tx;
  if (small && C < 11) { let best = null; for (const w of walls) if (w.L > 1.15 && w.tx * tx + w.ty * ty > 0.93 && (!best || out(w) < out(best) - 0.3 || out(w) < out(best) + 0.3 && w.L > best.L)) best = w; if (best && best !== main && (out(main) > out(best) + 0.35 || main.tx * tx + main.ty * ty < 0.93)) { main.main = false; main = best; main.main = main.moved = true; } }
  const u = (x, y) => (x - main.ax) * main.tx + (y - main.ay) * main.ty; let from = 0, to = main.L, deep = 0; for (const w of walls) { if (w !== main) w.part = true; if (w.L < 1.6) w.snug = true; for (const [x, y] of [[w.ax, w.ay], [w.bx, w.by]]) { from = min(from, u(x, y)); to = max(to, u(x, y)); deep = max(deep, (x - main.ax) * main.ty - (y - main.ay) * main.tx); } } main.whole = C; main.span = [from, to, deep];
}
/** How far a ledge runs on past the end of its wall for every metre that it stands out, so that it meets the one of the next wall in one edge: tangent of half the angle between the two. Null where nothing goes on. */
export function corners(walls) {
  for (const w of walls) w.turn = null; for (let i = 0; i < walls.length; i++) { const w = walls[i]; if (w.face !== 'street' || w.from) continue; let q = walls[i + 1]; if (!q || q.ring !== w.ring) { let k = i; while (k > 0 && walls[k - 1].ring === w.ring) k--; q = walls[k]; }
    if (q === w || q.face !== 'street' || q.from || hypot(q.ax - w.bx, q.ay - w.by) > 0.03 || abs(w.strips[w.strips.length - 1][2] - q.strips[0][2]) > 0.05) continue; const a = atan2(w.tx * q.ty - w.ty * q.tx, w.tx * q.tx + w.ty * q.ty); if (abs(a) > 1.75) continue; const k = tan(a / 2); (w.turn ||= [null, null])[1] = k; (q.turn ||= [null, null])[0] = k; }
}
// ---------------------------------------------------------------- the measures that a row has of its own
const MADE = new WeakMap(), once = (A, key, f) => { let m = MADE.get(A); if (!m) MADE.set(A, (m = new Map())); let q = m.get(key); if (!q) m.set(key, (q = f())); return q; };
/** Windows as tall as the storey lets them, a band of stone over each row of them instead of a stone over each one. No two makes of window share all their numbers: the flat walls find the measures again by them (relief.js). */
const BROW = { RWB: { w: 0.88, h: 1.9, sill: 0.94, reveal: 0.12 }, NGQ: { w: 0.96, h: 1.98, sill: 0.96, reveal: 0.18 }, TNL: { w: 0.92, h: 1.88, sill: 0.98, reveal: 0.12 } };
const TALL = 0.3; // in high storeys the windows are higher, so that the band still lies close over them
const brow = (type, more = 0) => (A) => ({ ...A, win: { ...BROW[type], h: BROW[type].h + more }, lintel: undefined, brow: true, band: { every: 1, h: 0.27, out: 0.05 } });
/** Flats with a brick parapet under a stone coping where the older ones have a cornice of sheet metal. */
const crested = (A) => ({ ...A, win: { ...A.win, h: 1.82 }, cornice: undefined, above: 0, parapet: 0.95, crest: true });
/** Brick down to the sidewalk: no base of stone. */
const plain = (A) => ({ ...A, base: undefined, baseF: undefined });
/** Every set of measures that is made here, for whoever has to know a house again by its windows: f(type, A) gives [name, measures]. */
export const makes = (type, A) => [...(BROW[type] ? [['brow', once(A, 'brow', () => brow(type)(A))], ['tall', once(A, 'tall', () => brow(type, TALL)(A))]] : []), ...(type === 'TNL' ? [['crest', once(A, 'crest', () => crested(A))]] : [])];
/** Measures of one house as its row has them. b: the record or what layout() is told about a wall; seed: number of the building; A: the measures of its type and form. */
export function frontOf(type, b, seed, A) {
  if (!A || A.curtain) return A; const early = (b.year || 1900) < 1916; let Q = A;
  if (type === 'TNL' && b.form === 20) Q = makes(type, Q).at(-1)[1]; else if (BROW[type] && A.win && early && shared(b, seed, 1) < (type === 'RWB' ? 0.7 : type === 'NGQ' ? 0.3 : 0.35)) Q = makes(type, Q)[b.H - (b.rise || 0) > (b.floors || 1) * 3.45 ? 1 : 0][1];
  if (/^(RWB|NGQ)$/.test(type) && early && shared(b, seed, 6) < 0.8) Q = once(Q, 'cellar', () => ({ ...Q, cellar: true, base: undefined })); // the storey under the parlour floor is of brownstone, whatever stands above it
  if (early && /^(RWB|NGQ|TNL)$/.test(type) && shared(b, seed, 5) < 0.33) Q = once(Q, 'round', () => ({ ...Q, round: true })); // round heads on the top floor
  if (/^(PWA|TNL)$/.test(type) && !b.two && shared(b, seed, 2) < 0.5) Q = once(Q, 'plain', () => plain(Q)); return Q;
}
// ---------------------------------------------------------------- what stands on a parapet
/** The raised part of a parapet over a front of length L: pieces [x0, x1, height at x0, height at x1] over its even top. k: number of the row, 0..1. */
export function crest(L, k) {
  if (L < 4) return []; const c = L / 2, w = min(L * 0.36, 4.2); if (k < 0.3) return [[c - w / 2, c + w / 2, 0.62, 0.62]]; if (k < 0.48) return [[c - w * 0.72, c - w * 0.4, 0.34, 0.34], [c - w * 0.4, c + w * 0.4, 0.78, 0.78], [c + w * 0.4, c + w * 0.72, 0.34, 0.34]];
  if (k < 0.72) { const n = 6, h = min(0.85, w * 0.24), at = (i) => max(0, h * (1 - (2 * i / n - 1) ** 2)) + 0.12; return Array.from({ length: n }, (_, i) => [c - w / 2 + (w * i) / n, c - w / 2 + (w * (i + 1)) / n, at(i), at(i + 1)]); } // a flat arch
  if (k < 0.88) return [[c - w / 2, c, 0.1, 0.8], [c, c + w / 2, 0.8, 0.1]]; const e = min(1.1, L * 0.16); return [[0, e, 0.5, 0.5], [c - w / 2, c + w / 2, 0.6, 0.6], [L - e, L, 0.5, 0.5]];
}
