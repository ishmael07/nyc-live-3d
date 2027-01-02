// The streets as cars use them: one-way signs, faster and slower ones, turns that cost time. Joined across map tiles like the ways on foot (graph.js), and the quickest way through them, with what to do at each turn. Bikes have a net of their own of the same kind.
import { SIZE, N } from '../tile.js';
import { turn } from './graph.js';
import { sideOf, sameStreet } from './format.js';
import { speed, partOf, FASTEST, RIDING } from './eta.js';
const U = SIZE / 4096, HASH = 80;
// metres per second one gets on in town, lights and all
const PACE = { motorway: 17, trunk: 14, primary: 10.5, secondary: 9.5, tertiary: 8.5, residential: 7, unclassified: 6.5, living_street: 3.5, service: 2.6, unknown: 2.2 }, BEST = 17;
/** Short links of the map that cannot be driven here, because the decks they join lie many metres apart: the crossovers between the two levels of the Verrazzano Bridge. And the two ramps at East 58th and 62nd Street to the upper level of the Queensboro Bridge, which the bridge here does not have: one was led along beside its entrance at 59th Street. [x, y] of a corner of each, metres from it, and 1 where the map does not call it a link. */
const SHUT = [[-6774, -15358, 2], [-6739, -15365, 2], [1411, 2282, 2, 1], [1466, 2296, 2, 1], [11451, 9827, 2, 1] /* the connector over Zerega Avenue: here it lies in the street, and the ramp beside it takes its room */], shut = (r, x, y) => (r.link || r.s === 'b') && SHUT.some((q) => { if (!r.link && !q[3]) return false; for (let i = 0; i < r.pts.length; i += 2) if (Math.hypot(r.pts[i] + x - q[0], r.pts[i + 1] + y - q[1]) < q[2]) return true; return false; });
const SIGNED = { 'Brooklyn–Battery Tunnel': 'Hugh L. Carey Tunnel', 'Brooklyn-Battery Tunnel': 'Hugh L. Carey Tunnel' }; // as the green signs have called it since 2012
const CLS = Object.keys(PACE), RAMP = 1, HIGH = 2, BRIDGE = 4, TUNNEL = 8, fast = (c) => c === 'motorway' || c === 'trunk'; // what is known of a piece of street besides its class
const WHEELS = { bike: 1.12, cycleway: 1.12, path: 0.75, pedestrian: 0.7, track: 0.8, tertiary: 1.02, residential: 1, unclassified: 1, secondary: 0.95, primary: 0.9, living_street: 0.8, service: 0.6, trunk: 0.8 }; // how fast a bike gets on compared with its average, and with that where it likes to go
/** Where a bike may go: lanes and paths, parks, and streets that are no highways. */
export const cycles = (r) => r.s !== 't' && (r.k ? r.k in WHEELS : r.c in WHEELS && r.sub !== 'driveway' && r.sub !== 'parking_aisle' && !/Expressway/.test(r.name || '') && !(r.c === 'trunk' && (r.link || r.s === 'b' || /Drive|Highway|Bridge/.test(r.name || ''))));
const FAST = (c) => c === 'motorway' || c === 'trunk';
/** Where a car can go: everything but the yards behind gates. Highways on piers, the great bridges and the tunnels too (levels/net.js knows how high they run); not the passages under single houses. */
export const drivable = (r) => r.c in PACE && (r.s !== 't' || FAST(r.c) || (r.l || 0) < 0 || /unnel|nderpass/.test(r.name || '')) && r.sub !== 'driveway' && r.sub !== 'parking_aisle';
/** The same without the raised highways and the tunnels, for when their shapes (levels/index.js) could not be loaded. */
const level = (r) => drivable(r) && r.s !== 't' && !(r.s === 'b' && (r.l || 1) > 0 && FAST(r.c));

export class Roads {
  /** bike: the net for bikes; all: every road with a class, also those that cannot be driven here; flat: only what lies on the ground. */
  constructor({ bike = false, all = false, flat = false } = {}) { this.bike = bike; this.takes = bike ? cycles : all ? (r) => r.c in PACE && !r.sub : flat ? level : drivable; this.x = []; this.y = []; this.head = []; this.to = []; this.nxt = []; this.len = []; this.pace = []; this.name = []; this.open = []; this.half = []; this.cls = []; this.kind = []; this.lev = []; this.lanes = []; this.part = []; this.names = ['']; this.ids = new Map([['', 0]]); this.keys = new Map(); this.grid = new Map(); this.tiles = new Set(); this.ends = new Map(); this.floor = new Map(); this.late = []; }
  node(x, y, key) { if (key != null) { const o = this.keys.get(key); if (o !== undefined) return o; this.keys.set(key, this.x.length); } this.x.push(x); this.y.push(y); this.head.push(-1); return this.x.length - 1; }
  /** Both directions lie next to each other, e and e ^ 1; `one`: only from a to b. more: { cls, kind, lev, lanes: in one direction, part: of town }. */
  link(a, b, pace, name, one, half = 4, { cls = 0, kind = 0, lev = 0, lanes = 1, part = 3 } = {}) {
    const len = Math.hypot(this.x[a] - this.x[b], this.y[a] - this.y[b]); for (const [p, q, ok] of [[a, b, 1], [b, a, one ? 0 : 1]]) { this.to.push(q); this.len.push(len); this.pace.push(pace); this.name.push(name); this.open.push(ok); this.half.push(half); this.cls.push(cls); this.kind.push(kind); this.lev.push(lev); this.lanes.push(lanes); this.part.push(part); this.nxt.push(this.head[p]); this.head[p] = this.to.length - 1; }
    if (len < 0.01) return; const n = Math.ceil(len / (HASH / 2)), e = this.to.length - 2; let last = ''; for (let i = 0; i <= n; i++) { const k = `${Math.floor((this.x[a] + ((this.x[b] - this.x[a]) * i) / n) / HASH)},${Math.floor((this.y[a] + ((this.y[b] - this.y[a]) * i) / n) / HASH)}`; if (k === last) continue; last = k; const c = this.grid.get(k); if (c) c.push(e); else this.grid.set(k, [e]); }
  }
  add(t) {
    const id = t.tx * N + t.ty; if (this.tiles.has(id)) return; this.tiles.add(id); const from = this.x.length, part = partOf(t.x0 + SIZE / 2, t.y0 + SIZE / 2), edge = [0, 1, 2, 3].some((q) => partOf(t.x0 + (q & 1) * SIZE, t.y0 + (q >> 1) * SIZE) !== part);
    for (const r of this.bike ? [...t.roads, ...t.paths] : t.roads) {
      if (!this.takes(r) || shut(r, t.x0, t.y0)) continue; const pace = this.bike ? RIDING * WHEELS[r.k || r.c] : PACE[r.c] * (r.link ? 0.7 : 1); let name = 0; if (r.name) { const own = SIGNED[r.name]; if (own) r.name = own; name = this.ids.get(r.name); if (name === undefined) { this.ids.set(r.name, (name = this.names.length)); this.names.push(r.name); } }
      const p = r.pts, ln = r.ln || 1, more = { cls: Math.max(0, CLS.indexOf(r.c)), kind: (r.link ? RAMP : 0) | (fast(r.c) ? HIGH : 0) | (r.s === 'b' ? BRIDGE : r.s === 't' ? TUNNEL : 0), lev: r.l || (r.s === 'b' ? 1 : r.s === 't' ? -1 : 0), lanes: r.one ? ln : Math.max(1, Math.round(ln / 2)), part: edge ? partOf(t.x0 + p[0], t.y0 + p[1]) : part };
      let last = -1; for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], dx = bx - ax, dy = by - ay; let u = 0, v = 1; for (const [d, o] of [[dx, ax], [dy, ay]]) { if (!d) { if (o < 0 || o > SIZE) u = 2; continue; } const a = -o / d, b = (SIZE - o) / d; u = Math.max(u, Math.min(a, b)); v = Math.min(v, Math.max(a, b)); }
        if (u >= v) { last = -1; continue; } const at = (k, x, y) => (k === 0 || k === 1 ? this.node(t.x0 + x, t.y0 + y, id * 4 + ',' + Math.round(x / U) + ',' + Math.round(y / U)) : this.border(t.x0 + ax + dx * k, t.y0 + ay + dy * k, more.lev)), a = u === 0 && last >= 0 ? last : at(u, ax, ay), b = at(v, bx, by);
        if (a !== b) this.link(a, b, pace, name, !!r.one, (r.w || 8) / 2, more); last = v === 1 ? b : -1; for (const [n, x, y] of [[a, u ? -1 : ax, u ? -1 : ay], [b, v < 1 ? -1 : bx, v < 1 ? -1 : by]]) if (x === 0 || y === 0 || x === SIZE || y === SIZE) this.tie(n, more.lev);
      }
    }
    this.rest(from);
  }
  border(x, y, lev) { const n = this.node(x, y); this.tie(n, lev); return n; }
  /** The same place on both sides of a map square's edge. Only on one level: a street that passes under a highway just there is no way up to it. */
  tie(n, lev = 0) {
    const l = this.floor.get(n); if (!l) this.floor.set(n, [lev]); else if (!l.includes(lev)) l.push(lev); let met = false; for (const m of this.beside(n)) if (this.floor.get(m).includes(lev)) { this.link(n, m, 9, 0, false); met = true; } if (!met) this.late.push(n);
    const k = `${Math.floor(this.x[n] / 2)},${Math.floor(this.y[n] / 2)}`, c = this.ends.get(k); if (!c) this.ends.set(k, [n]); else if (!c.includes(n)) c.push(n);
  }
  beside(n) { const x = this.x[n], y = this.y[n], i = Math.floor(x / 2), j = Math.floor(y / 2), out = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const m of this.ends.get(`${a},${b}`) || []) if (m !== n && Math.hypot(this.x[m] - x, this.y[m] - y) < 1.1) out.push(m); return out; }
  /** A bridge that begins exactly on the edge: neither side has anything of its own level across from it, so they belong together. */
  rest(from) { const own = (n) => this.beside(n).some((m) => this.floor.get(m).some((l) => this.floor.get(n).includes(l))); for (const n of this.late) if (!own(n)) for (const m of this.beside(n)) if (m < from && !own(m)) this.link(n, m, 9, 0, false); this.late.length = 0; }
  /** The nearest place on a street: { e, x, y, t, d }, e the piece in the direction it may be driven. h: where the car points, if that matters: then a street along it wins over one across. z: how high it is, so that a car on a viaduct is not found in the street below. */
  snap(x, y, reach = 700, h = null, z = null, ok = null) {
    let best = null; const i = Math.floor(x / HASH), j = Math.floor(y / HASH); for (let r = 0; r <= Math.ceil(reach / HASH); r++) { if (best && best.s < (r - 1) * HASH) break;
      for (let a = i - r; a <= i + r; a++) for (let b = j - r; b <= j + r; b++) if (Math.max(Math.abs(a - i), Math.abs(b - j)) === r) for (const e of this.grid.get(`${a},${b}`) || []) {
        if (ok && !ok(e)) continue; const p = this.to[e + 1], q = this.to[e], dx = this.x[q] - this.x[p], dy = this.y[q] - this.y[p], t = Math.max(0, Math.min(1, ((x - this.x[p]) * dx + (y - this.y[p]) * dy) / (dx * dx + dy * dy))), X = this.x[p] + dx * t, Y = this.y[p] + dy * t, d = Math.hypot(X - x, Y - y), slow = this.pace[e] < 3 ? 22 : this.pace[e] > 13 ? 14 : 0, off = h == null ? 0 : 14 * (1 - Math.abs(Math.cos(Math.atan2(dy, dx) - h)));
        const lev = this.lev[e], other = z == null ? 0 : z > 2.5 ? (lev > 0 ? 0 : 18) : z < -2 ? (lev < 0 || this.kind[e] & TUNNEL ? 0 : 18) : h != null && Math.abs(lev) > 0 ? 12 : 0, s = d + slow + off + other;
        if (!best || s < best.s) best = { e, x: X, y: Y, t, d, s };
      } } return best;
  }
  /** A highway on a bridge or on piers, or a tunnel. */
  up(e) { const k = this.kind[e]; return !!(k & TUNNEL) || !!(k & BRIDGE && k & HIGH && this.lev[e] > 0); }
  /** Where one can stop and get out: no highway, no tunnel, no great bridge. */
  halt(e) { const k = this.kind[e]; return this.len[e] > 1.2 /* no joint between two tiles */ && (this.bike || !(k & TUNNEL || CLS[this.cls[e]] === 'motorway' || k & HIGH && this.lev[e] || k & BRIDGE && /Bridge/.test(this.names[this.name[e]]))); }
  /** Which pieces hang together: [number of its part for each corner, size of each part]. Counted anew when the net has grown. */
  parts() { if (this.partN === this.to.length) return this.partC; const n = this.x.length, c = new Int32Array(n).fill(-1), size = [], st = []; for (let i = 0; i < n; i++) { if (c[i] >= 0) continue; let k = 0; c[i] = size.length; st.push(i); while (st.length) { const a = st.pop(); k++; for (let e = this.head[a]; e >= 0; e = this.nxt[e]) { const b = this.to[e]; if (c[b] < 0) { c[b] = size.length; st.push(b); } } } size.push(k); } this.partN = this.to.length; return (this.partC = [c, size, size.reduce((b, v, i) => (v > size[b] ? i : b), 0)]); }
  /** Both ends on pieces that hang together: a path in a yard is no place to start from, an island none to arrive at. */
  join(A, B, a, b) { const [c, , top] = this.parts(), of = (q) => c[this.to[q.e]], on = (k) => (e) => c[this.to[e]] === k; if (of(A) === of(B)) return [A, B]; if (of(A) !== top) { const q = a(on(top)); if (q) { if (of(B) === top) return [q, B]; A = q; } } return [A, b(on(of(A))) || B]; }
  dir(e) { const p = this.to[e ^ 1], q = this.to[e]; return Math.atan2(this.y[q] - this.y[p], this.x[q] - this.x[p]); }
  /** What stands under the wheels: { name, one, wrong: against a one-way street, cls, kind: 1 ramp 2 highway 4 bridge 8 tunnel, lanes, d }. */
  where(x, y, h, z = null) {
    let s = this.snap(x, y, 60, h, z); if (!s) return null; const edge = (q) => q.d - this.half[q.e]; let wrong = !this.open[s.e ^ 1] && Math.cos(this.dir(s.e) - h) < -0.75 && edge(s) < 1.5;
    if (wrong) { // or does one stand just as well in a street that goes the right way? The other half of a divided one, a sharp corner; not the highway overhead
      const ground = !this.lev[s.e] && Math.abs(z || 0) < 2.5, far = (e) => { const p = this.to[e ^ 1], q = this.to[e], dx = this.x[q] - this.x[p], dy = this.y[q] - this.y[p], t = Math.max(0, Math.min(1, ((x - this.x[p]) * dx + (y - this.y[p]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(this.x[p] + dx * t - x, this.y[p] + dy * t - y) - this.half[e]; };
      const o = this.snap(x, y, 20, h, z, (e) => { const c = Math.cos(this.dir(e) - h); return (c > 0.75 ? this.open[e] : c < -0.75 && this.open[e ^ 1]) && !(ground && this.lev[e]) && far(e) < Math.min(1.5, edge(s) + 3.5); }); if (o) { s = o; wrong = false; }
    }
    return { name: this.names[this.name[s.e]], one: !this.open[s.e ^ 1], wrong, cls: CLS[this.cls[s.e]], kind: this.kind[s.e], lanes: this.lanes[s.e], d: s.d, edge: edge(s) };
  }
  /** Seconds on each class of street in each part of town at an hour, or null for the plain list on top of this file. */
  times(when) { if (!when || this.bike) return null; const o = []; for (const c of CLS) for (const l of [0, 1]) for (const p of [0, 1, 2, 3]) o.push(1 / speed(c, p, when, !!l)); return o; }
  /** The quickest way between two points: { pts, at, wide, one, len, time, tt: seconds to each point, steps, gap: from its end to the goal, up: it ends up on a highway or in a tunnel } or null (wide: half the width of the roadway, one: a one-way street, for each piece). h: where the car points; it does not turn round on the spot when there is another way.
   *  o: { when: hourOf(), for real speeds of the hour; z: height of the car; to: height of the goal, if known: up on a deck or down in a tunnel the way ends there, at 0 on whatever lies on the ground, and without it where one can get out; shun: Map piece -> how many times as long it feels, for other ways }. */
  route(ax, ay, bx, by, h = null, o = {}) {
    const stop = (reach, ok = null) => (!(Math.abs(o.to) > 2) && this.snap(bx, by, reach, null, null, (e) => (o.to == null ? this.halt(e) : !(this.kind[e] & TUNNEL || this.lev[e])) && (!ok || ok(e)))) || this.snap(bx, by, reach, null, o.to ?? null, ok);
    let A = o.A || this.snap(ax, ay, 700, h, o.z ?? null), B = o.B || stop(1200); if (!A || !B) return null; if (!o.B) [A, B] = this.join(A, B, (e) => this.snap(ax, ay, 260, h, o.z ?? null, e), (e) => stop(4000, e)); const n = this.to.length, D = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-2), heap = [], key = [], X = this.x, Y = this.y, dirs = new Float32Array(n).fill(9), V = this.times(o.when), shun = o.shun, BEAT = V ? FASTEST : this.bike ? RIDING * 1.12 : BEST, soft = this.bike ? 0.7 : 1;
    const dir = (e) => { if (dirs[e] < 9) return dirs[e]; const p = this.to[e ^ 1], q = this.to[e]; return (dirs[e] = Math.atan2(Y[q] - Y[p], X[q] - X[p])); }, rest = (e) => Math.hypot(X[this.to[e]] - B.x, Y[this.to[e]] - B.y) / BEAT, pure = (e) => (V ? V[this.cls[e] * 8 + (this.kind[e] & RAMP) * 4 + this.part[e]] : 1 / this.pace[e]), sec = shun ? (e) => pure(e) * (shun.get(e >> 1) || 1) : pure;
    const push = (i, k) => { let c = heap.length; heap.push(i); key.push(k); while (c) { const p = (c - 1) >> 1; if (key[p] <= k) break; heap[c] = heap[p]; key[c] = key[p]; c = p; } heap[c] = i; key[c] = k; }, pop = () => { const r = heap[0], i = heap.pop(), k = key.pop(), m = heap.length; if (m) { let c = 0; for (;;) { let d = c * 2 + 1; if (d >= m) break; if (d + 1 < m && key[d + 1] < key[d]) d++; if (key[d] >= k) break; heap[c] = heap[d]; key[c] = key[d]; c = d; } heap[c] = i; key[c] = k; } return r; };
    const count = (i) => { let w = 0; for (let f = this.head[i]; f >= 0; f = this.nxt[f]) if (this.len[f] > 0.3) w++; return w; }, bend = (e, f, ways) => { if (f === (e ^ 1)) return ways > 1 ? 45 : 12; if (this.len[f] <= 0.3) return 0; const t = turn(dir(f) - dir(e)), m = Math.abs(t), c = m < 0.5 ? (ways > 2 ? 1.2 : 0) : m > 2.6 ? 30 : t > 0 ? 6 : 3.5; return (ways < 3 ? c * 0.3 : c) * soft; };
    // the search runs over pieces of street, not over corners, because a turn costs time too. D: seconds until the end of a piece
    const same = (A.e | 1) === (B.e | 1), goal = new Map(); for (const [e, d] of [[B.e, B.t], [B.e ^ 1, 1 - B.t]]) if (this.open[e]) goal.set(e, d); let best = Infinity, last = -1, lastTo = -1;
    for (const [e, d, t] of [[A.e, 1 - A.t, A.t], [A.e ^ 1, A.t, 1 - A.t]]) { if (!this.open[e]) continue; const wrong = h != null && Math.cos(dir(e) - h) < -0.2 ? 14 : 0, T = d * this.len[e] * sec(e) + wrong; if (same && goal.has(e) && goal.get(e) >= t) { const q = (goal.get(e) - t) * this.len[e] * sec(e) + wrong; if (q < best) { best = q; last = -3 - e; } } D[e] = T; from[e] = -1; push(e, T + rest(e)); }
    while (heap.length) { const k = key[0], e = pop(); if (k >= best) break; if (k > D[e] + rest(e) + 1e-6) continue; const i = this.to[e], ways = count(i);
      for (let f = this.head[i]; f >= 0; f = this.nxt[f]) { if (!this.open[f]) continue; const g = D[e] + bend(e, f, ways), s = this.len[f] * sec(f); if (goal.has(f)) { const q = g + goal.get(f) * s; if (q < best) { best = q; last = e; lastTo = f; } } const T = g + s; if (T < D[f]) { D[f] = T; from[f] = e; push(f, T + rest(f)); } } }
    if (best === Infinity) { // a yard, a pier, an island: as near as a car gets
      if (o.B) return null; const seen = (e) => D[e] < Infinity || D[e ^ 1] < Infinity, B2 = stop(4000, seen); return B2 ? this.route(ax, ay, bx, by, h, { ...o, A, B: B2 }) : null;
    }
    const L = last <= -3 ? [-3 - last] : [lastTo]; if (last > -3) for (let e = last; e >= 0; e = from[e]) L.unshift(e);
    const P = [A.x, A.y], tt = [0]; let T = 0; L.forEach((e, i) => { const end = i === L.length - 1, first = i === 0, long = first && end ? Math.abs(goal.get(e) - (e === A.e ? A.t : 1 - A.t)) : first ? (e === A.e ? 1 - A.t : A.t) : end ? goal.get(e) : 1; if (!first) T += bend(L[i - 1], e, count(this.to[L[i - 1]])); T += long * this.len[e] * pure(e); if (end) P.push(B.x, B.y); else P.push(X[this.to[e]], Y[this.to[e]]); tt.push(T); });
    const r = this.tell(P, L, tt); r.edges = L; r.gap = Math.hypot(B.x - bx, B.y - by); r.lead = A.d; r.up = this.up(B.e); const end = r.steps[r.steps.length - 1], k = r.pts.length; end.side = sideOf(Math.atan2(r.pts[k - 1] - r.pts[k - 3], r.pts[k - 2] - r.pts[k - 4]), bx - B.x, by - B.y); return r;
  }
  /** The quickest way and up to two others that are really different and not much longer, each with the street it is known by. Best first. */
  ways(ax, ay, bx, by, h = null, o = {}) {
    const one = this.route(ax, ay, bx, by, h, o); if (!one) return []; const L = [one], shun = new Map(), weigh = (r, k) => { for (const e of r.edges) shun.set(e >> 1, (shun.get(e >> 1) || 1) * k); }, own = (r) => { let s = 0; for (const e of r.edges) if (!L.some((q) => (q.has ||= new Set(q.edges.map((i) => i >> 1))).has(e >> 1))) s += this.len[e]; return s; };
    weigh(one, 1.45); for (let i = 0; i < 3 && L.length < (o.most || 3) && one.len > 500; i++) { const r = this.route(ax, ay, bx, by, h, { ...o, shun }); if (!r) break; if (own(r) > r.len * 0.3 && r.time < one.time * 1.35 + 60) L.push(r); weigh(r, 1.3); }
    L.sort((a, b) => a.time - b.time); name(L, (r) => r.edges.map((e) => [this.names[this.name[e]], this.len[e] * (this.kind[e] & HIGH ? 1.6 : 1)])); for (const r of L) { delete r.edges; delete r.has; } return L.filter((r, i) => !L.slice(0, i).some((q) => q.via === r.via));
  }
  /** Points and pieces as a way with steps: at[i] metres to point i; a step: { kind, name, at, x, y, what: '' | 'ramp' | 'merge' | 'fork' | 'take', toward, lanes }. */
  tell(P, L, T) {
    const pts = [P[0], P[1]], sg = [], tt = [0]; for (let i = 0; i < L.length; i++) { const x = P[i * 2 + 2], y = P[i * 2 + 3], k = pts.length; if (Math.hypot(x - pts[k - 2], y - pts[k - 1]) > 0.05) { pts.push(x, y); sg.push(L[i]); tt.push(T[i + 1]); } else tt[tt.length - 1] = T[i + 1]; } if (!sg.length) { pts.push(P[P.length - 2] + 0.1, P[P.length - 1]); sg.push(L[L.length - 1]); tt.push(T[T.length - 1]); }
    const n = sg.length, W = this.way(pts), { at, len: Q, pos, dirAt } = W, nm = sg.map((e) => this.names[this.name[e]]), wide = sg.map((e) => this.half[e]), one = sg.map((e) => !this.open[e ^ 1]);
    const runs = []; sg.forEach((e, i) => { const k = this.kind[e], ramp = !!(k & RAMP) && !!(k & HIGH) && !nm[i], r = runs[runs.length - 1], g = { name: nm[i], ramp, a: at[i], b: at[i + 1], i, kind: k, high: !!(k & HIGH) && !ramp }; if (r && r.name === g.name && r.ramp === g.ramp) { r.b = g.b; r.kind |= k; } else runs.push(g); });
    for (let i = 0; i < runs.length; i++) if (runs.length > 1 && runs[i].b - runs[i].a < (runs[i].ramp ? 28 : runs[i].name ? 14 : 45)) { const p = runs[i - 1], q = runs[i + 1]; if (p && q && p.name === q.name && p.ramp === q.ramp) { p.b = q.b; p.kind |= q.kind; runs.splice(i, 2); } else if (q) { q.a = runs[i].a; q.i = runs[i].i; runs.splice(i, 1); } else { p.b = runs[i].b; runs.splice(i, 1); } i = Math.max(-1, i - 2); }
    /** To which side a way leaves when the street goes on beside it: seen from the other way out. */
    const parts = (i) => { if (i < 1) return null; const e = sg[i - 1], f = sg[i], a = this.dir(e); let o = null; for (let g = this.head[this.to[e]]; g >= 0; g = this.nxt[g]) { if (g === f || g === (e ^ 1) || !this.open[g] || this.len[g] < 0.3) continue; const t = turn(this.dir(g) - a); if (Math.abs(t) < 0.9 && (!o || Math.abs(t) < Math.abs(o.t))) o = { t, g }; } if (!o) return null; const far = (g) => { let l = 0, q = g; while (l < 30) { l += this.len[q]; let nx = -1, m = 9; for (let k = this.head[this.to[q]]; k >= 0; k = this.nxt[k]) if (k !== (q ^ 1) && this.open[k]) { const t = Math.abs(turn(this.dir(k) - this.dir(q))); if (t < m) { m = t; nx = k; } } if (nx < 0) break; q = nx; } const p = this.to[g ^ 1], z = this.to[q]; return Math.atan2(this.y[z] - this.y[p], this.x[z] - this.x[p]); }, d = turn(far(f) - far(o.g)); return Math.abs(d) < 0.004 ? null : { side: d > 0 ? 'left' : 'right', other: o.g }; };
    const steps = [{ kind: 'start', name: runs[0].name, at: 0, dir: dirAt(0, 20) }], goes = (i) => { for (let k = i; k < runs.length; k++) if (!runs[k].ramp && runs[k].name) return runs[k].name; return ''; };
    const forks = (r, k) => { if (!r.ramp && !r.high) return; for (let i = r.i + 1; i < n && at[i] < r.b - 20; i++) { if (at[i] < r.a + 25) continue; const f = parts(i); if (!f || !(this.kind[f.other] & HIGH)) continue; const main = !r.ramp && (this.kind[f.other] & RAMP || this.name[f.other] !== this.name[sg[i]] && !!r.name); if (main) continue; if (steps[steps.length - 1].at > at[i] - 60 && steps.length > 1) continue; steps.push({ kind: `slight-${f.side}`, name: r.name, what: 'fork', toward: r.ramp ? goes(k) : r.name, at: at[i], lanes: this.lanes[sg[i - 1]] }); } };
    runs.forEach((r, i) => {
      if (i) {
        const q = runs[i - 1], a = turn(dirAt(r.a + 4, 18) - dirAt(r.a - 4, -18)), s = { kind: kindOf(a), name: r.name, at: r.a }, m = Math.abs(a); let f = null; if (m < 0.85) f = parts(r.i);
        if (r.ramp) { s.what = 'ramp'; s.toward = goes(i); if (f && m < 0.6) s.kind = `slight-${f.side}`; if (q.high && s.toward === q.name) s.what = 'fork'; } else if (r.high && q.ramp) { s.what = 'merge'; s.kind = f ? `slight-${f.side}` : 'ahead'; if (/Bridge|Tunnel/.test(r.name)) s.what = 'take'; }
        else if (/Bridge|Tunnel/.test(r.name) && !/Tunnel (Entrance|Approach)|Bridge (Plaza|Street|Avenue)/.test(r.name) && (r.kind & (BRIDGE | TUNNEL | HIGH))) s.what = 'take'; else if (q.ramp && m < 0.45) s.stay = true; /* the ramp has said where it leads */ else if (r.high && q.high && m < 0.5 && f) { s.what = 'fork'; s.kind = `slight-${f.side}`; }
        else if (m < 0.45 && f && m > 0.12) s.kind = `slight-${f.side}`; // two streets part at a sharp corner, as on Broadway: the one taken bends less than the eye believes
        s.lanes = this.lanes[sg[Math.max(0, r.i - 1)]]; s.high = !!q.high || q.ramp; steps.push(s);
      } forks(r, i);
    });
    steps.push({ kind: 'arrive', name: '', at: Q }); for (const s of steps) [s.x, s.y] = pos(s.at); return { pts, at, wide, one, tt, len: Q, time: tt[n], steps: sameStreet(steps) };
  }
  way(pts) {
    const n = pts.length / 2 - 1, at = [0]; for (let i = 1; i <= n; i++) at.push(at[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1])); const L = at[n], pos = (s) => { let i = 1; while (i < n && at[i] < s) i++; const f = Math.max(0, Math.min(1, (s - at[i - 1]) / (at[i] - at[i - 1] || 1))); return [pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * f, pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * f]; };
    const dirAt = (s, d) => { const a = pos(Math.max(0, Math.min(L, s))), b = pos(Math.max(0, Math.min(L, s + d))); return d > 0 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : Math.atan2(a[1] - b[1], a[0] - b[0]); }; return { at, len: L, pos, dirAt };
  }
}
const kindOf = (a) => { const m = Math.abs(a), s = a > 0 ? 'left' : 'right'; return m < 0.45 ? 'ahead' : m < 0.85 ? `slight-${s}` : m < 2.5 ? s : 'back'; };
/** Gives each of several ways the name people would use: its longest street that the others do not have. pieces(r) -> [[name, metres], ...] */
export function name(L, pieces) {
  const all = L.map((r) => { const m = new Map(); for (const [n, l] of pieces(r)) if (n) m.set(n, (m.get(n) || 0) + l); return m; });
  L.forEach((r, i) => { const S = [...all[i]].sort((a, b) => b[1] - a[1]); r.via = (S.find(([n, l]) => l > r.len * 0.12 && !all.some((m, j) => j !== i && (m.get(n) || 0) > l * 0.5)) || S.find(([n]) => !L.slice(0, i).some((q) => q.via === n)) || S[0] || [''])[0]; });
}
/** Map tiles for a drive: all within `m` metres of the straight line, nearest first. */
export function band(ax, ay, bx, by, tileAt, m) {
  const [i0, j1] = tileAt(Math.min(ax, bx) - m, Math.min(ay, by) - m), [i1, j0] = tileAt(Math.max(ax, bx) + m, Math.max(ay, by) + m), [p, q] = tileAt(ax, ay), [r, s] = tileAt(bx, by), out = [], M = m / 926 + 0.75; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const dx = r - p, dy = s - q, t = Math.max(0, Math.min(1, ((i - p) * dx + (j - q) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(i - p - dx * t, j - q - dy * t); if (d <= M) out.push([i, j]); } return out;
}
/** The quickest way with as little of the map as it takes: first what lies along the line, then wider, because of rivers. ready(tiles) -> Roads with those tiles in it. o.most: so many different ways, as a list. */
export async function drive(from, to, tileAt, ready, h = null, o = {}) {
  if (h && typeof h === 'object') { o = h; h = o.h ?? null; } const D = Math.hypot(from[0] - to[0], from[1] - to[1]); const fine = (w) => w.len < D * 1.75 + 900 && w.gap < 250; let r = null, was = null; for (const m of [Math.max(800, Math.min(3000, D * 0.24)), Math.max(1900, D * 0.3), Math.max(4200, D * 0.45)]) { const t = band(from[0], from[1], to[0], to[1], tileAt, m); if (t.length > 900) break; const g = await ready(t), z = { z: from[2] ?? null, to: to[2] ?? null, ...o }; r = o.most ? g.ways(from[0], from[1], to[0], to[1], h, z) : g.route(from[0], from[1], to[0], to[1], h, z); const w = o.most ? r[0] : r; if (w && (fine(w) || w.gap >= 250 && was != null && w.gap > was * 0.8)) break; /* an island: looking further does not bring it nearer */ was = w ? w.gap : null; } return r;
}
