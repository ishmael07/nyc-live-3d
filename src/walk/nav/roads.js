// The streets as cars use them: one-way signs, faster and slower ones, turns that cost time. Joined across map tiles like the ways on foot (graph.js), and the quickest way through them.
import { SIZE, N } from '../tile.js';
import { turn } from './graph.js';
const U = SIZE / 4096, HASH = 80;
// metres per second one gets on in town, lights and all
const PACE = { motorway: 17, trunk: 14, primary: 10.5, secondary: 9.5, tertiary: 8.5, residential: 7, unclassified: 6.5, living_street: 3.5, service: 2.6, unknown: 2.2 }, BEST = 17;
const FAST = (c) => c === 'motorway' || c === 'trunk';
/** Where a car can go: everything but the yards behind gates. Highways on piers, the great bridges and the tunnels too (levels/net.js knows how high they run); not the passages under single houses. */
export const drivable = (r) => r.c in PACE && (r.s !== 't' || FAST(r.c) || (r.l || 0) < 0 || /unnel|nderpass/.test(r.name || '')) && r.sub !== 'driveway' && r.sub !== 'parking_aisle';

export class Roads {
  constructor() { this.x = []; this.y = []; this.head = []; this.to = []; this.nxt = []; this.len = []; this.pace = []; this.name = []; this.open = []; this.half = []; this.names = ['']; this.ids = new Map([['', 0]]); this.keys = new Map(); this.grid = new Map(); this.tiles = new Set(); this.ends = new Map(); }
  node(x, y, key) { if (key != null) { const o = this.keys.get(key); if (o !== undefined) return o; this.keys.set(key, this.x.length); } this.x.push(x); this.y.push(y); this.head.push(-1); return this.x.length - 1; }
  /** Both directions lie next to each other, e and e ^ 1; `one`: only from a to b. */
  link(a, b, pace, name, one, half = 4) {
    const len = Math.hypot(this.x[a] - this.x[b], this.y[a] - this.y[b]); for (const [p, q, ok] of [[a, b, 1], [b, a, one ? 0 : 1]]) { this.to.push(q); this.len.push(len); this.pace.push(pace); this.name.push(name); this.open.push(ok); this.half.push(half); this.nxt.push(this.head[p]); this.head[p] = this.to.length - 1; }
    if (len < 0.01) return; const n = Math.ceil(len / (HASH / 2)), e = this.to.length - 2; let last = ''; for (let i = 0; i <= n; i++) { const k = `${Math.floor((this.x[a] + ((this.x[b] - this.x[a]) * i) / n) / HASH)},${Math.floor((this.y[a] + ((this.y[b] - this.y[a]) * i) / n) / HASH)}`; if (k === last) continue; last = k; const c = this.grid.get(k); if (c) c.push(e); else this.grid.set(k, [e]); }
  }
  add(t) {
    const id = t.tx * N + t.ty; if (this.tiles.has(id)) return; this.tiles.add(id);
    for (const r of t.roads) {
      if (!drivable(r)) continue; const pace = PACE[r.c] * (r.link ? 0.7 : 1); let name = 0; if (r.name) { name = this.ids.get(r.name); if (name === undefined) { this.ids.set(r.name, (name = this.names.length)); this.names.push(r.name); } }
      const p = r.pts; let last = -1; for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], dx = bx - ax, dy = by - ay; let u = 0, v = 1; for (const [d, o] of [[dx, ax], [dy, ay]]) { if (!d) { if (o < 0 || o > SIZE) u = 2; continue; } const a = -o / d, b = (SIZE - o) / d; u = Math.max(u, Math.min(a, b)); v = Math.min(v, Math.max(a, b)); }
        if (u >= v) { last = -1; continue; } const at = (k, x, y) => (k === 0 || k === 1 ? this.node(t.x0 + x, t.y0 + y, id * 4 + ',' + Math.round(x / U) + ',' + Math.round(y / U)) : this.border(t.x0 + ax + dx * k, t.y0 + ay + dy * k)), a = u === 0 && last >= 0 ? last : at(u, ax, ay), b = at(v, bx, by);
        if (a !== b) this.link(a, b, pace, name, !!r.one, (r.w || 8) / 2); last = v === 1 ? b : -1; for (const [n, x, y] of [[a, u ? -1 : ax, u ? -1 : ay], [b, v < 1 ? -1 : bx, v < 1 ? -1 : by]]) if (x === 0 || y === 0 || x === SIZE || y === SIZE) this.tie(n);
      }
    }
  }
  border(x, y) { const n = this.node(x, y); this.tie(n); return n; }
  tie(n) {
    const x = this.x[n], y = this.y[n], i = Math.floor(x / 2), j = Math.floor(y / 2); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const m of this.ends.get(`${a},${b}`) || []) if (m !== n && Math.hypot(this.x[m] - x, this.y[m] - y) < 1.1) this.link(n, m, 9, 0, false);
    const k = `${i},${j}`, c = this.ends.get(k); if (!c) this.ends.set(k, [n]); else if (!c.includes(n)) c.push(n);
  }
  /** The nearest place on a street: { e, x, y, t, d }, e the piece in the direction it may be driven. h: where the car points, if that matters: then a street along it wins over one across. */
  snap(x, y, reach = 700, h = null) {
    let best = null; const i = Math.floor(x / HASH), j = Math.floor(y / HASH); for (let r = 0; r <= Math.ceil(reach / HASH); r++) { if (best && best.s < (r - 1) * HASH) break;
      for (let a = i - r; a <= i + r; a++) for (let b = j - r; b <= j + r; b++) if (Math.max(Math.abs(a - i), Math.abs(b - j)) === r) for (const e of this.grid.get(`${a},${b}`) || []) {
        const p = this.to[e + 1], q = this.to[e], dx = this.x[q] - this.x[p], dy = this.y[q] - this.y[p], t = Math.max(0, Math.min(1, ((x - this.x[p]) * dx + (y - this.y[p]) * dy) / (dx * dx + dy * dy))), X = this.x[p] + dx * t, Y = this.y[p] + dy * t, d = Math.hypot(X - x, Y - y), slow = this.pace[e] < 3 ? 22 : this.pace[e] > 13 ? 14 : 0, off = h == null ? 0 : 14 * (1 - Math.abs(Math.cos(Math.atan2(dy, dx) - h))), s = d + slow + off;
        if (!best || s < best.s) best = { e, x: X, y: Y, t, d, s }; } } return best;
  }
  /** The quickest way between two points: { pts, at, wide, one, len, time, steps } or null (wide: half the width of the roadway, one: a one-way street, for each piece). h: where the car points; it does not turn round on the spot when there is another way. */
  route(ax, ay, bx, by, h = null) {
    const A = this.snap(ax, ay, 700, h), B = this.snap(bx, by); if (!A || !B) return null; const n = this.to.length, D = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-2), heap = [], key = [], X = this.x, Y = this.y, dirs = new Float32Array(n).fill(9);
    const dir = (e) => { if (dirs[e] < 9) return dirs[e]; const p = this.to[e ^ 1], q = this.to[e]; return (dirs[e] = Math.atan2(Y[q] - Y[p], X[q] - X[p])); }, rest = (e) => Math.hypot(X[this.to[e]] - B.x, Y[this.to[e]] - B.y) / BEST;
    const push = (i, k) => { let c = heap.length; heap.push(i); key.push(k); while (c) { const p = (c - 1) >> 1; if (key[p] <= k) break; heap[c] = heap[p]; key[c] = key[p]; c = p; } heap[c] = i; key[c] = k; }, pop = () => { const r = heap[0], i = heap.pop(), k = key.pop(), m = heap.length; if (m) { let c = 0; for (;;) { let d = c * 2 + 1; if (d >= m) break; if (d + 1 < m && key[d + 1] < key[d]) d++; if (key[d] >= k) break; heap[c] = heap[d]; key[c] = key[d]; c = d; } heap[c] = i; key[c] = k; } return r; };
    // the search runs over pieces of street, not over corners, because a turn costs time too. D: seconds until the end of a piece
    const same = (A.e | 1) === (B.e | 1), goal = new Map(); for (const [e, d] of [[B.e, B.t], [B.e ^ 1, 1 - B.t]]) if (this.open[e]) goal.set(e, d); let best = Infinity, last = -1;
    for (const [e, d, t] of [[A.e, 1 - A.t, A.t], [A.e ^ 1, A.t, 1 - A.t]]) { if (!this.open[e]) continue; const wrong = h != null && Math.cos(dir(e) - h) < -0.2 ? 14 : 0, T = (d * this.len[e]) / this.pace[e] + wrong; if (same && goal.has(e) && goal.get(e) >= t) { const q = ((goal.get(e) - t) * this.len[e]) / this.pace[e] + wrong; if (q < best) { best = q; last = -3 - e; } } D[e] = T; from[e] = -1; push(e, T + rest(e)); }
    while (heap.length) { const k = key[0], e = pop(); if (k >= best) break; if (k > D[e] + rest(e) + 1e-6) continue; const i = this.to[e], a = dir(e); let ways = 0; for (let f = this.head[i]; f >= 0; f = this.nxt[f]) if (this.len[f] > 0.3) ways++;
      for (let f = this.head[i]; f >= 0; f = this.nxt[f]) { if (!this.open[f]) continue; let cost = 0; if (f === (e ^ 1)) cost = ways > 1 ? 45 : 12; else if (this.len[f] > 0.3) { const t = turn(dir(f) - a), m = Math.abs(t); cost = m < 0.5 ? (ways > 2 ? 1.2 : 0) : m > 2.6 ? 30 : t > 0 ? 6 : 3.5; if (ways < 3) cost *= 0.3; } const g = D[e] + cost; if (goal.has(f)) { const q = g + (goal.get(f) * this.len[f]) / this.pace[f]; if (q < best) { best = q; last = e; this.lastTo = f; } } const T = g + this.len[f] / this.pace[f]; if (T < D[f]) { D[f] = T; from[f] = e; push(f, T + rest(f)); } } }
    if (best === Infinity) return null; const side = (e) => (this.open[e ^ 1] ? this.half[e] : -this.half[e]); /* one-way streets are marked by a minus */ const P = [B.x, B.y], nm = [], hw = []; if (last <= -3) { nm.push(this.name[A.e]); hw.push(side(A.e)); } else { nm.push(this.name[this.lastTo]); hw.push(side(this.lastTo)); for (let e = last; e >= 0; e = from[e]) { P.unshift(X[this.to[e]], Y[this.to[e]]); nm.unshift(this.name[e]); hw.unshift(side(e)); } } P.unshift(A.x, A.y); return tell(P, nm.map((k) => this.names[k]), best, hw);
  }
}
/** Points and names as a way with steps: at[i] metres to point i; a step: kind, name, at, x, y. */
function tell(P, names, time, hw) {
  const pts = [P[0], P[1]], nm = [], wide = [], one = []; for (let i = 2; i < P.length; i += 2) if (Math.hypot(P[i] - pts[pts.length - 2], P[i + 1] - pts[pts.length - 1]) > 0.05) { pts.push(P[i], P[i + 1]); nm.push(names[i / 2 - 1] || ''); wide.push(Math.abs(hw[i / 2 - 1] || 4)); one.push(hw[i / 2 - 1] < 0); } if (!nm.length) { pts.push(P[P.length - 2] + 0.1, P[P.length - 1]); nm.push(names[0] || ''); wide.push(4); one.push(false); }
  const n = nm.length, at = [0]; for (let i = 1; i <= n; i++) at.push(at[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1])); const L = at[n], pos = (s) => { let i = 1; while (i < n && at[i] < s) i++; const f = Math.max(0, Math.min(1, (s - at[i - 1]) / (at[i] - at[i - 1] || 1))); return [pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * f, pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * f]; };
  const dirAt = (s, d) => { const a = pos(Math.max(0, Math.min(L, s))), b = pos(Math.max(0, Math.min(L, s + d))); return d > 0 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : Math.atan2(a[1] - b[1], a[0] - b[0]); }, runs = []; for (let i = 0; i < n; i++) { const r = runs[runs.length - 1]; if (r && r.name === nm[i]) r.b = at[i + 1]; else runs.push({ name: nm[i], a: at[i], b: at[i + 1] }); }
  for (let i = 0; i < runs.length; i++) if (runs.length > 1 && runs[i].b - runs[i].a < (runs[i].name ? 14 : 45)) { const p = runs[i - 1], q = runs[i + 1]; if (p && q && p.name === q.name) { p.b = q.b; runs.splice(i, 2); } else if (q) { q.a = runs[i].a; runs.splice(i, 1); } else { p.b = runs[i].b; runs.splice(i, 1); } i = Math.max(-1, i - 2); }
  const kindOf = (a) => { const m = Math.abs(a), s = a > 0 ? 'left' : 'right'; return m < 0.45 ? 'ahead' : m < 0.85 ? `slight-${s}` : m < 2.5 ? s : 'back'; }, steps = [{ kind: 'start', name: runs[0].name, at: 0 }];
  runs.forEach((r, i) => { if (!i) return; const a = turn(dirAt(r.a + 4, 18) - dirAt(r.a - 4, -18)); steps.push({ kind: kindOf(a), name: r.name, at: r.a }); }); steps.push({ kind: 'arrive', name: '', at: L }); for (const s of steps) [s.x, s.y] = pos(s.at); return { pts, at, wide, one, len: L, time, steps };
}
/** Map tiles for a drive: all within `m` metres of the straight line, nearest first. */
export function band(ax, ay, bx, by, tileAt, m) {
  const [i0, j1] = tileAt(Math.min(ax, bx) - m, Math.min(ay, by) - m), [i1, j0] = tileAt(Math.max(ax, bx) + m, Math.max(ay, by) + m), [p, q] = tileAt(ax, ay), [r, s] = tileAt(bx, by), out = [], M = m / 926 + 0.75; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const dx = r - p, dy = s - q, t = Math.max(0, Math.min(1, ((i - p) * dx + (j - q) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(i - p - dx * t, j - q - dy * t); if (d <= M) out.push([i, j]); } return out;
}
/** The quickest way with as little of the map as it takes: first what lies along the line, then wider, because of rivers. ready(tiles) -> Roads with those tiles in it. */
export async function drive(from, to, tileAt, ready, h = null) {
  const D = Math.hypot(from[0] - to[0], from[1] - to[1]); let r = null; for (const m of [Math.max(700, D * 0.1), Math.max(1900, D * 0.22), Math.max(4200, D * 0.4)]) { const t = band(...from, ...to, tileAt, m); if (t.length > 900) break; r = (await ready(t)).route(...from, ...to, h); if (r && r.len < D * 1.75 + 900) break; } return r;
}
