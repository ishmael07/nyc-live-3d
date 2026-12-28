// The raised roads, ramps and tunnels as the traffic wants them: a graph like that of a map square (streets.worker.js), only that every point has a height. No three.js in here.
import { hills } from '../../height.js';
import { GHOST, TUBE, ease } from './net.js';
const { min, max, hypot, round } = Math;
/** Lanes as they are painted (look.js): the edges hold .35 m each; on a two-way road the left half comes towards one. */
export function lanesOn(e) { const n = max(1, e.lanes), w = (e.w - 0.7) / n, L = []; for (let i = 0; i < n; i++) { const o = (i + 0.5 - n / 2) * w; L.push({ o, w, dir: e.one || o <= 0 ? 1 : -1 }); } return L; }
export async function graphOf(net, pause = null) {
  const nodes = [], at = new Map(), out = [], id = (x, y, z) => { const k = round(x * 20) * 4194304 + round(y * 20); let n = at.get(k); if (n == null) { at.set(k, (n = nodes.length)); nodes.push({ x, y, z, signal: false, cross: false }); out.push([]); } return n; }, edges = [];
  for (const e of net.edges) {
    if (pause && !(e.i & 63)) await pause(); const n = e.x.length, pts = new Float32Array(n * 2); for (let k = 0; k < n; k++) { pts[k * 2] = e.x[k]; pts[k * 2 + 1] = e.y[k]; }
    const g = { a: id(e.x[0], e.y[0], e.z[0]), b: id(e.x[n - 1], e.y[n - 1], e.z[n - 1]), pts, z: e.z, Z: e.Z || null, s: e.s, len: e.len, w: e.w, rank: 4, one: e.one, name: e.name, bridge: null, up: true, link: e.link, fast: min(26, max(9, (e.mph || (e.link ? 30 : 50)) * 0.447)), hot: e.link ? 0.05 : 0.45, stop: [0, e.len], ga: 0, gb: 0, lanes: [], bikes: [], src: e, use: false, deep: e.f.every((f) => (f & 7) === TUBE) }; edges.push(g);
    g.use = !e.street && !e.drawn /* the cars of the map drive there: true.js, lay */ && e.len > 3 && (e.hw || !e.flat || !!e.bridge) && !e.f.every((f) => (f & 7) === GHOST); g.lanes = g.use ? lanesOn(e) : []; g.ways = [1, -1].map((d) => g.lanes.filter((l) => l.dir === d).sort((p, q) => (p.o - q.o) * d)); if (g.ways[0].length) out[g.a].push([e.i, 1]); if (g.ways[1].length) out[g.b].push([e.i, -1]);
  }
  for (const e of net.edges) { const g = edges[e.i]; if (!g) continue; for (const [L, node] of [[e.next, g.b], [e.prev, g.a]]) for (const [q, m] of L || []) { const h = edges[q.i]; if (!h || (m ? h.b : h.a) === node || !h.ways[m ? 1 : 0].length) continue; out[node].push([q.i, m ? -1 : 1]); } } // ends that lie side by side at the mouth of a tube
  const G = { nodes, edges, out, prep: true, no: 500 /* its number in traffic.js: laneKey */, big: [], x: 1e9, y: 0, up: true, /** Which of them lie near by. */ around(x, y, R) { if (hypot(x - G.x, y - G.y) < 50) return G; G.x = x; G.y = y; G.big = []; for (let i = 0; i < edges.length; i++) { const g = edges[i], e = g.src; if (g.use && e.x0 < x + R && e.x1 > x - R && e.y0 < y + R && e.y1 > y - R) G.big.push([i, g]); } return G; } }; return G;
}
const G2 = [0, 0];
/** Height and slope (up is positive, seen in the drawn direction) at s metres along: o[0], o[1]. at: the place itself, [x, y], when it lies beside the middle of the road: on the hills the ground differs from there. */
export function rise(e, s, o, at = null) {
  const S = e.s, n = S.length; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } const l = S[b] - S[a] || 1, t = max(0, min(1, (s - S[a]) / l)); o[0] = e.z[a] + (e.z[b] - e.z[a]) * t; o[1] = (e.z[b] - e.z[a]) / l;
  if (e.Z && (o[0] !== 0 || o[1] !== 0)) { const P = e.pts, ux = (P[b * 2] - P[a * 2]) / l, uy = (P[b * 2 + 1] - P[a * 2 + 1]) / l, x = at ? at[0] : P[a * 2] + ux * l * t, y = at ? at[1] : P[a * 2 + 1] + uy * l * t, g = hills.under(x, y); if (g === g) { o[0] = e.Z[a] + (e.Z[b] - e.Z[a]) * t - g; o[1] = (e.Z[b] - e.Z[a]) / l; const w = 1 - ease(o[0]); if (w > 0) { hills.grade(x, y, G2); o[1] -= (G2[0] * ux + G2[1] * uy) * w; } } } return o;
}
