// Everything one can walk along, joined across map tiles, and the shortest way through it with turn-by-turn steps.
import { SIZE, N } from '../tile.js';
import { inManhattan, LIGHT } from './eta.js';
import { sideOf, sameStreet } from './format.js';
import { Roads, name as nameWays } from './roads.js';
const U = SIZE / 4096, HASH = 60, SKIP = new Set(['motorway', 'construction']);
// how much longer a metre feels: named streets are preferred, so that directions stay simple
const FEEL = { trunk: 1.5, service: 1.3, unknown: 1.4, sidewalk: 1.22, crosswalk: 1.1, path: 1.08, bike: 1.12, steps: 1.5, pedestrian: 1 };
// which streets are big enough for lights where they cross another one outside Manhattan, where nearly every crossing has them (the same rule as in build.js)
const RANK = { trunk: 5, primary: 4, secondary: 3, tertiary: 2, residential: 1, unclassified: 1, living_street: 1 };
export const turn = (a) => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };

export class Graph {
  constructor() { this.x = []; this.y = []; this.head = []; this.to = []; this.nxt = []; this.len = []; this.feel = []; this.name = []; this.rank = []; this.names = ['']; this.ids = new Map([['', 0]]); this.keys = new Map(); this.edge = new Map(); this.grid = new Map(); this.tiles = new Set(); }
  node(x, y, key) { if (key != null) { const o = this.keys.get(key); if (o !== undefined) return o; this.keys.set(key, this.x.length); } this.x.push(x); this.y.push(y); this.head.push(-1); return this.x.length - 1; }
  link(a, b, feel, name, rank = 0) {
    const len = Math.hypot(this.x[a] - this.x[b], this.y[a] - this.y[b]); for (const [p, q] of [[a, b], [b, a]]) { this.to.push(q); this.len.push(len); this.feel.push(feel); this.name.push(name); this.rank.push(rank); this.nxt.push(this.head[p]); this.head[p] = this.to.length - 1; }
    if (len < 0.01) return; const n = Math.ceil(len / (HASH / 2)), e = this.to.length - 2; let last = ''; // both directions lie next to each other
    for (let i = 0; i <= n; i++) { const k = `${Math.floor((this.x[a] + ((this.x[b] - this.x[a]) * i) / n) / HASH)},${Math.floor((this.y[a] + ((this.y[b] - this.y[a]) * i) / n) / HASH)}`; if (k === last) continue; last = k; let c = this.grid.get(k); if (!c) this.grid.set(k, (c = [])); c.push(e); }
  }
  /** Adds one decoded tile (tile.js). Lines are cut at the tile's edge and tied to the ends that a neighbour left there. */
  add(t) {
    const id = t.tx * N + t.ty; if (this.tiles.has(id)) return; this.tiles.add(id);
    const lines = [...t.roads.filter((r) => !SKIP.has(r.c) && r.s !== 't' && !(r.link && /motorway|trunk/.test(r.c))).map((r) => [r, r.c]), ...t.paths.filter((p) => p.s !== 't').map((p) => [p, p.k])];
    for (const [r, kind] of lines) {
      const feel = FEEL[kind] || 1, rank = r.link ? 0 : kind === 'crosswalk' ? -1 : RANK[kind] || 0; let name = 0; if (r.name) { name = this.ids.get(r.name); if (name === undefined) { this.ids.set(r.name, (name = this.names.length)); this.names.push(r.name); } }
      const p = r.pts; let last = -1;
      for (let i = 0; i + 3 < p.length; i += 2) {
        let ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], u = 0, v = 1; const dx = bx - ax, dy = by - ay;
        for (const [d, o] of [[dx, ax], [dy, ay]]) { if (!d) { if (o < 0 || o > SIZE) u = 2; continue; } const a = -o / d, b = (SIZE - o) / d; u = Math.max(u, Math.min(a, b)); v = Math.min(v, Math.max(a, b)); }
        if (u >= v) { last = -1; continue; }
        const at = (k, x, y) => (k === 0 || k === 1 ? this.node(t.x0 + x, t.y0 + y, id * 4 + ',' + Math.round(x / U) + ',' + Math.round(y / U)) : this.border(t.x0 + ax + dx * k, t.y0 + ay + dy * k));
        const a = u === 0 && last >= 0 ? last : at(u, ax, ay), b = at(v, bx, by); if (a !== b) this.link(a, b, feel, name, rank); last = v === 1 ? b : -1;
        for (const [n, x, y] of [[a, u ? -1 : ax, u ? -1 : ay], [b, v < 1 ? -1 : bx, v < 1 ? -1 : by]]) if (x === 0 || y === 0 || x === SIZE || y === SIZE) this.tie(n); // a corner exactly on the edge
      }
    }
  }
  border(x, y) { const n = this.node(x, y); this.tie(n); return n; }
  tie(n) {
    this.ends ||= new Map(); const x = this.x[n], y = this.y[n], i = Math.floor(x / 2), j = Math.floor(y / 2);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const m of this.ends.get(`${a},${b}`) || []) if (m !== n && Math.hypot(this.x[m] - x, this.y[m] - y) < 1.1) this.link(n, m, 1, 0);
    const k = `${i},${j}`, c = this.ends.get(k); if (!c) this.ends.set(k, [n]); else if (!c.includes(n)) c.push(n);
  }
  parts() { return Roads.prototype.parts.call(this); }
  /** Closest place on the network: { e, x, y, t, d } */
  snap(x, y, reach = 400, ok = null) {
    let best = null; const i = Math.floor(x / HASH), j = Math.floor(y / HASH);
    for (let r = 0; r <= Math.ceil(reach / HASH); r++) {
      if (best && best.d < (r - 1) * HASH) break;
      for (let a = i - r; a <= i + r; a++) for (let b = j - r; b <= j + r; b++) if (Math.max(Math.abs(a - i), Math.abs(b - j)) === r) for (const e of this.grid.get(`${a},${b}`) || []) {
        if (ok && !ok(e)) continue; const p = this.to[e + 1], q = this.to[e], dx = this.x[q] - this.x[p], dy = this.y[q] - this.y[p], t = Math.max(0, Math.min(1, ((x - this.x[p]) * dx + (y - this.y[p]) * dy) / (dx * dx + dy * dy))), X = this.x[p] + dx * t, Y = this.y[p] + dy * t, d = Math.hypot(X - x, Y - y);
        const s = d + (this.feel[e] - 1) * 18; if (!best || s < best.s) best = { e, x: X, y: Y, t, d, s };
      }
    }
    return best;
  }
  /** Is there a light where one crosses? A crosswalk over a street, or two different streets that meet, one of them busy, or it is Manhattan. */
  lit(i) { let a = -1, b = -1, top = 0, walk = false; for (let e = this.head[i]; e >= 0; e = this.nxt[e]) { const r = this.rank[e], n = this.name[e]; if (r < 0) walk = true; if (r < 1) continue; top = Math.max(top, r); if (a < 0 || n === a) a = n; else if (n) b = n; } return (b >= 0 || walk && a >= 0) && (top >= 2 || inManhattan(this.x[i], this.y[i])); }
  /** The shortest walk and one or two others that are really different, each with the street it is known by. */
  ways(ax, ay, bx, by, most = 2) {
    const one = this.route(ax, ay, bx, by); if (!one) return []; const L = [one], shun = new Map(); for (let i = 0; i < 2 && L.length < most && one.len > 300; i++) { for (const e of (L[i] || one).edges) shun.set(e >> 1, 1.35); const r = this.route(ax, ay, bx, by, shun); if (!r) break; const had = new Set(L.flatMap((q) => q.edges.map((e) => e >> 1))); let own = 0; for (const e of r.edges) if (!had.has(e >> 1)) own += this.len[e]; if (own > r.len * 0.35 && r.len < one.len * 1.25 + 60) L.push(r); }
    nameWays(L, (r) => r.edges.map((e) => [this.names[this.name[e]], this.len[e]])); for (const r of L) delete r.edges; return L.filter((r, i) => !L.slice(0, i).some((q) => q.via === r.via));
  }
  /** Shortest walk between two points: { pts: [x, y, ...], len, steps, lights: metres along it to each light, gap: from its end to the goal } or null. shun: Map piece -> how many times as long it feels. */
  route(ax, ay, bx, by, shun = null) {
    let A = this.snap(ax, ay), B = this.snap(bx, by, 900); if (!A || !B) return null; [A, B] = Roads.prototype.join.call(this, A, B, (e) => this.snap(ax, ay, 260, e), (e) => this.snap(bx, by, 2500, e)); // a courtyard, a pier, an island: as near as one gets on foot
    const n = this.x.length, G = new Float64Array(n + 1).fill(Infinity), from = new Int32Array(n + 1).fill(-1), done = new Uint8Array(n + 1), h = (i) => Math.hypot(this.x[i] - B.x, this.y[i] - B.y), heap = [], key = [];
    const push = (i, k) => { let c = heap.length; heap.push(i); key.push(k); while (c) { const p = (c - 1) >> 1; if (key[p] <= k) break; heap[c] = heap[p]; key[c] = key[p]; c = p; } heap[c] = i; key[c] = k; };
    const pop = () => { const r = heap[0], i = heap.pop(), k = key.pop(), m = heap.length; if (m) { let c = 0; for (;;) { let d = c * 2 + 1; if (d >= m) break; if (d + 1 < m && key[d + 1] < key[d]) d++; if (key[d] >= k) break; heap[c] = heap[d]; key[c] = key[d]; c = d; } heap[c] = i; key[c] = k; } return r; };
    const ends = (S) => { const e = S.e, L = this.len[e]; return [[this.to[e + 1], S.t * L], [this.to[e], (1 - S.t) * L]]; }, goal = new Map(ends(B).map(([i, d]) => [i, d * this.feel[B.e]]));
    let best = A.e === B.e ? Math.abs(A.t - B.t) * this.len[A.e] * this.feel[A.e] : Infinity, last = -1;
    for (const [i, d] of ends(A)) { G[i] = d * this.feel[A.e]; push(i, G[i] + h(i)); }
    while (heap.length) {
      const k = key[0], i = pop(); if (k >= best) break; if (done[i]) continue; done[i] = 1; if (goal.has(i) && G[i] + goal.get(i) < best) { best = G[i] + goal.get(i); last = i; }
      for (let e = this.head[i]; e >= 0; e = this.nxt[e]) { const j = this.to[e], g = G[i] + this.len[e] * this.feel[e] * (shun?.get(e >> 1) || 1); if (g < G[j]) { G[j] = g; from[j] = e; push(j, g + h(j)); } }
    }
    if (best === Infinity) return null;
    const pts = [B.x, B.y], nm = [this.name[B.e]], edges = [], lit = []; for (let i = last; i >= 0; ) { pts.unshift(this.x[i], this.y[i]); if (this.lit(i)) lit.push([this.x[i], this.y[i]]); const e = from[i]; if (e < 0) { nm.unshift(this.name[A.e]); break; } edges.push(e); nm.unshift(this.name[e]); i = this.to[e ^ 1]; } pts.unshift(A.x, A.y); // nm[i]: name along piece i
    const r = finish(pts, nm.map((k) => this.names[k])), lights = []; lit.reverse(); let at = 0, k = 0; for (const p of lit) { while (k < r.at.length && (r.pts[k * 2] !== p[0] || r.pts[k * 2 + 1] !== p[1])) k++; if (k >= r.at.length) { k = 0; continue; } if (r.at[k] > at + 25 && r.at[k] < r.len - 8) { at = r.at[k]; lights.push(at); } } // the middle of a wide junction can be several points
    const n2 = r.pts.length; r.steps[r.steps.length - 1].side = sideOf(Math.atan2(r.pts[n2 - 1] - r.pts[n2 - 3], r.pts[n2 - 2] - r.pts[n2 - 4]), bx - B.x, by - B.y); return Object.assign(r, { edges, lights, gap: Math.hypot(B.x - bx, B.y - by), wait: lights.length * LIGHT });
  }
}
function finish(P, names) {
  const pts = [P[0], P[1]], nm = []; for (let i = 2; i < P.length; i += 2) if (Math.hypot(P[i] - pts[pts.length - 2], P[i + 1] - pts[pts.length - 1]) > 0.05) { pts.push(P[i], P[i + 1]); nm.push(names[i / 2 - 1] || ''); }
  if (!nm.length) { pts.push(P[P.length - 2] + 0.1, P[P.length - 1]); nm.push(names[0] || ''); }
  const n = nm.length, at = new Float64Array(n + 1); for (let i = 1; i <= n; i++) at[i] = at[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
  const pos = (s, o = [0, 0]) => { let i = 1; while (i < n && at[i] < s) i++; const f = Math.max(0, Math.min(1, (s - at[i - 1]) / (at[i] - at[i - 1] || 1))); o[0] = pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * f; o[1] = pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * f; return o; };
  // runs of one name; short nameless bits (a crosswalk, the middle of a junction) belong to what follows
  const runs = []; for (let i = 0; i < n; i++) { const r = runs[runs.length - 1]; if (r && r.name === nm[i]) r.b = at[i + 1]; else runs.push({ name: nm[i], a: at[i], b: at[i + 1] }); }
  for (let i = 0; i < runs.length; i++) if (runs.length > 1 && runs[i].b - runs[i].a < (runs[i].name ? 14 : 32)) { const p = runs[i - 1], q = runs[i + 1]; if (p && q && p.name === q.name) { p.b = q.b; runs.splice(i, 2); } else if (q) { q.a = runs[i].a; runs.splice(i, 1); } else { p.b = runs[i].b; runs.splice(i, 1); } i = Math.max(-1, i - 2); }
  const L = at[n], dirAt = (s, d) => { const a = pos(Math.max(0, Math.min(L, s))), b = pos(Math.max(0, Math.min(L, s + d))); return d > 0 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : Math.atan2(a[1] - b[1], a[0] - b[0]); };
  const steps = [{ kind: 'start', name: runs[0].name, at: 0, dir: dirAt(0, 20) }], cut = (r) => { // bends within a stretch of one name, such as a park path
    const out = []; for (let s = r.a + 24; s < r.b - 24; s += 4) { let a = turn(dirAt(s + 5, 16) - dirAt(s - 5, -16)); if (Math.abs(a) > 2.2) a = turn(dirAt(s + 17, 14) - dirAt(s - 5, -16)); /* a little zigzag is not a U-turn */ if (Math.abs(a) > 1.05) { out.push([s, a]); s += 30; } } return out; };
  runs.forEach((r, i) => { if (i) { const a = turn(dirAt(r.a + 3, 16) - dirAt(r.a - 3, -16)); steps.push({ kind: kindOf(a), name: r.name, at: r.a }); } for (const [s, a] of cut(r)) steps.push({ kind: kindOf(a), name: r.name, at: s, stay: true }); });
  // two turns within a few steps are one to somebody who walks: over the crosswalk and round the corner
  for (let i = 1; i < steps.length; i++) { const p = steps[i], q = steps[i + 1]; if (L - p.at < 14 && L > 60) { steps.splice(i--, 1); continue; } if (!q || q.at - p.at > 17) continue; const a = turn(dirAt(q.at + 3, 16) - dirAt(p.at - 3, -16)), o = { kind: kindOf(a), name: q.name, at: p.at }; if (p.stay && q.stay) o.stay = true; const was = steps[i - 1].name; if (o.kind === 'ahead' && (o.name === was || !o.name)) { steps.splice(i, 2); i--; continue; } steps.splice(i--, 2, o); }
  steps.push({ kind: 'arrive', name: '', at: L }); for (const s of steps) [s.x, s.y] = pos(s.at); return { pts, at: [...at], len: L, steps: sameStreet(steps) };
}
const kindOf = (a) => { const m = Math.abs(a), s = a > 0 ? 'left' : 'right'; return m < 0.42 ? 'ahead' : m < 0.95 ? `slight-${s}` : m < 2.5 ? s : 'back'; };

/** Tiles worth looking at for a walk: those a not too long detour could pass. */
export function corridor(ax, ay, bx, by, tileAt, max = 90) {
  const D = Math.hypot(ax - bx, ay - by), m = Math.max(350, D * 0.16), [i0, j1] = tileAt(Math.min(ax, bx) - m, Math.min(ay, by) - m), [i1, j0] = tileAt(Math.max(ax, bx) + m, Math.max(ay, by) + m), out = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push([i, j]); return out.length > max ? null : out;
}
