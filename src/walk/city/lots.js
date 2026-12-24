// What a house can only know from its neighbours: whether a one-storey store belongs to a housing estate, how much room there is beside a cottage, which garage in a back yard needs a driveway.
// Runs once over the records of a tile, right after they are read. Pure; metres of the tile.
import { TYPES } from './grammar.js';
import { sumOf } from './names.js';
const { max, min, abs, hypot, floor, sin, cos } = Math, T = Object.fromEntries(TYPES.map((t, i) => [t, i])), GRID = 24;
export function inside(ring, x, y) { let o = false; const n = ring.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if (ring[i + 1] > y !== ring[j + 1] > y && x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) o = !o; return o; }
/** A side of the outline: its ends, length and the direction out of the house. */
const side = (r, k) => { const n = r.length / 2, m = (k + 1) % n, ax = r[k * 2], ay = r[k * 2 + 1], bx = r[m * 2], by = r[m * 2 + 1], L = hypot(bx - ax, by - ay) || 1; return { ax, ay, bx, by, L, tx: (bx - ax) / L, ty: (by - ay) / L, nx: (by - ay) / L, ny: (ax - bx) / L }; };
/** All sides of a house with their number in the lists `kinds` and `lows`. */
function* sides(b) { let e = 0; for (const r of b.rings) { for (let k = 0; k < r.length / 2; k++) yield [e + k, side(r, k)]; e += r.length / 2; } }
const COTTAGE = new Set([T.FRM, T.BRH, T.INF, T.RWB]), TOWER = new Set([T.INT, T.PMO, T.GLS, T.NYB, T.SET, T.LIM, T.PWT, T.CHU, T.CIV]);
/** The old city keeps a house of its own where its shape seemed the better one. For low old houses that was a mistake: there the old outline is a whole block in one piece, and the record knows better. */
const wronglyKept = (b) => ((b.more >> 1) & 3) === 2 && !TOWER.has(b.type) && b.floors <= 8 && b.year > 1700 && b.year < 2005 && b.H > b.floors * 2.4 && b.H < b.floors * 6 + 1.5;

export function relate(list) {
  const sum = sumOf(list); list.forEach((b, n) => { b.at = n; b.sum = sum; }); // by these two the names of the shops find their house (names.js)
  const cells = new Map(), key = (i, j) => i * 4096 + j, boxes = list.map((b) => { const q = [1e9, 1e9, -1e9, -1e9], r = b.rings[0] || []; for (let i = 0; i < r.length; i += 2) { q[0] = min(q[0], r[i]); q[1] = min(q[1], r[i + 1]); q[2] = max(q[2], r[i]); q[3] = max(q[3], r[i + 1]); } return q; });
  boxes.forEach((q, n) => { if (q[2] < q[0]) return; for (let i = floor(q[0] / GRID); i <= floor(q[2] / GRID); i++) for (let j = floor(q[1] / GRID); j <= floor(q[3] / GRID); j++) { const k = key(i, j), c = cells.get(k); if (c) c.push(n); else cells.set(k, [n]); } });
  /** The house a point lies in, without the one that asks. */
  const at = (x, y, me) => { for (const n of cells.get(key(floor(x / GRID), floor(y / GRID))) || []) { const q = boxes[n]; if (n !== me && x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3] && inside(list[n].rings[0], x, y)) return n; } return -1; };
  const round = (q, r) => { const s = new Set(); for (let i = floor((q[0] - r) / GRID); i <= floor((q[2] + r) / GRID); i++) for (let j = floor((q[1] - r) / GRID); j <= floor((q[3] + r) / GRID); j++) for (const n of cells.get(key(i, j)) || []) { const p = boxes[n]; if (p[0] < q[2] + r && p[2] > q[0] - r && p[1] < q[3] + r && p[3] > q[1] - r) s.add(n); } return s; };
  // ---- houses that the old city was to keep by mistake stand again, and the walls beside them learn how low they are
  list.forEach((b, me) => { if (!(b.flags & 0x4000) || !wronglyKept(b)) return; b.flags &= ~0x4000; for (const n of round(boxes[me], 1)) { const q = list[n]; if (n === me) continue; for (const [e, s] of sides(q)) if (q.kinds[e] === 1 || q.kinds[e] === 2) for (const t of [0.12, 0.5, 0.88]) if (inside(b.rings[0], s.ax + s.tx * s.L * t + s.nx * 0.45, s.ay + s.ty * s.L * t + s.ny * 0.45)) { if (b.H < q.H - 0.4 && (q.kinds[e] === 1 || b.H < q.lows[e])) { q.kinds[e] = 2; q.lows[e] = b.H; } break; } } });
  // ---- records know a neighbour by its main roof only; where its upper storeys stand right behind the wall, the wall is hidden as far up as they go
  /** Height of house q over a point next to its edge. */
  const over = (q, x, y) => { let z = q.H, top = q.H; if (q.solid?.tiers.length) { const c = cos(q.solid.ang), s = sin(q.solid.ang), dx = x - q.rings[0][0], dy = y - q.rings[0][1], u = dx * c + dy * s, v = dy * c - dx * s; for (const t of q.solid.tiers) { z += t.dz; if (t.polys.some((p) => inside(p[0].pts, u, v) && !p.slice(1).some((h) => inside(h.pts, u, v)))) top = z; } } return top; };
  list.forEach((b, me) => { if (!b.rings.length || !b.kinds.includes(2)) return; let full = b.H; for (const t of b.solid?.tiers || []) full += t.dz; for (const [e, s] of sides(b)) if (b.kinds[e] === 2) { let z = 1e9; for (const t of [0.15, 0.5, 0.85]) { const x = s.ax + s.tx * s.L * t + s.nx * 0.7, y = s.ay + s.ty * s.L * t + s.ny * 0.7, n = at(x, y, me); z = min(z, n < 0 || list[n].flags & 0xc000 ? 0 : over(list[n], x, y)); } if (z > b.lows[e] + 0.5) { b.lows[e] = z; if (z > full - 0.6) b.kinds[e] = 1; } } });
  const estates = list.map((b, n) => (b.type === T.HSP ? n : -1)).filter((n) => n >= 0), garages = [];
  list.forEach((b, me) => {
    if (!b.rings.length || b.rings[0].length < 6) return; const q = boxes[me], small = COTTAGE.has(b.type);
    if (b.type !== T.HSP && (b.shops || b.flags & 1) && estates.length) for (const n of estates) { const p = boxes[n], h = list[n]; if (p[0] < q[2] + 40 && p[2] > q[0] - 40 && p[1] < q[3] + 40 && p[3] > q[1] - 40 && (h.num === b.num && b.num || abs(h.year - b.year) < 2 && b.year)) { b.estate = true; break; } }
    if (b.type === T.GAR && b.H < 6 && abs((q[2] - q[0]) * (q[3] - q[1])) < 160 && b.front >= 0 && b.front < b.rings[0].length / 2) garages.push(me);
    if (!small || b.front < 0 || b.front >= b.rings[0].length / 2) return;
    const s = side(b.rings[0], b.front), go = (x, y, dx, dy, far) => { for (let d = 0.4; d < far; d += 0.4) if (at(x + dx * d, y + dy * d, me) >= 0) return d - 0.4; return far; }; // how far to the next house on either hand, a few metres behind the front
    let l = 6, r = 6; for (const d of [1.2, 5]) { l = min(l, go(s.ax - s.nx * d, s.ay - s.ny * d, -s.tx, -s.ty, 6)); r = min(r, go(s.bx - s.nx * d, s.by - s.ny * d, s.tx, s.ty, 6)); } b.room = [l, r];
  });
  // ---- a garage in the back yard opens to the street: its driveway runs beside the house as far as the sidewalk
  const served = new Set(); for (const me of garages) {
    const b = list[me], s = side(b.rings[0], b.front); if (s.L < 2.2) continue; const x = (s.ax + s.bx) / 2, y = (s.ay + s.by) / 2, w = min(s.L - 0.5, 5.2) / 2; let clear = 45, line = 0, best = 9; for (let d = 0.8; d < 45; d += 0.8) if ([-min(w, 1.1), 0, min(w, 1.1)].some((u) => at(x + s.nx * d + s.tx * u, y + s.ny * d + s.ty * u, me) >= 0)) { clear = d - 0.8; break; }
    for (const n of round([min(x, x + s.nx * 36), min(y, y + s.ny * 36), max(x, x + s.nx * 36), max(y, y + s.ny * 36)], 9)) { const h = list[n]; if (n === me || !COTTAGE.has(h.type) || h.front < 0 || h.front >= h.rings[0].length / 2) continue; const f = side(h.rings[0], h.front); if (f.nx * s.nx + f.ny * s.ny < 0.85) continue; const mx = (f.ax + f.bx) / 2 - x, my = (f.ay + f.by) / 2 - y, d = mx * s.nx + my * s.ny, o = abs(mx * s.tx + my * s.ty) - f.L / 2; if (d > 0.5 && d < 40 && o < best && o > -w) { best = o; line = d; served.add(n); } }
    if (best < 9 || clear > 4) b.yard = true; if (best < 9) { b.drive = max(0, min(clear, line + 5)); b.driveW = w * 2; }
  }
  for (const n of served) list[n].yardGarage = true; return list;
}
