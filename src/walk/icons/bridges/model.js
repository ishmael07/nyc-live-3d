// Puts one bridge of the table together: a list of pieces in order along it, and what stands up from it (towers, pylons, gates), near and far.
import { Strip } from '../steel.js';
import { Bender, roadway, girders, storey, pier, ramp, face, arcade, posts, edge, height, max, min, round, lerp, BOTH, guide } from './parts.js';
import { hung, tower, anchorage, chord, panel, liftTower, pivot, bascule, arch, abutment, gate, pylon, stays, lighthouse } from './great.js';

const STEP = [4, 48]; // pieces near for one far, length of that: both cut the bridge at the same places, so that one can take the place of the other
/** [t0, t1, build, solid]: solid pieces reach the ground, people cannot walk through them. */
export function pieces(b, near) {
  const P = [], cut = (t0, t1, s, f, solid = false) => { const k = max(1, round((t1 - t0) / s[1])) * (near ? s[0] : 1); for (let i = 0; i < k; i++) { const a = lerp(t0, t1, i / k), z = lerp(t0, t1, (i + 1) / k); P.push([a, z, (M) => f(M, a, z, i, k), solid]); } }, dp = b.way?.depth || 1.6, more = (f) => { add(P[P.length - 1], f); };
  const cols = b.columns.map((c) => (Array.isArray(c) ? c : [c, 0])), way = (a, z) => { roadM(a, z); };
  const roadM = (t0, t1) => cut(t0, t1, STEP, (M, a, z) => { roadway(M, b, a, z); girders(M, b, a, z, dp); storey(M, b, a, z); for (const [t, m] of cols) if (t >= a && t < z) pier(M, b, t, m); }, true);
  const truss = (t0, t1, o) => { const H = chord(o, t0, t1); cut(t0, t1, [1, (t1 - t0) / o.n], (M, a, z, i) => { if (o.up) M.push(0, 0, o.up); panel(M, b, t0, t1, i, o.n, o, H); if (o.up) M.pop(); }); return H; } /* up: a span that waits lifted */, rest = (t) => { P[P.length - 1][3] = true; more((M) => pier(M, { ...b, way: { ...b.way, legs: b.way.legs, depth: 1 } }, t)); };
  const parts = [...b.spans.map((s) => [s[1], s[2], s[0]]), ...b.great].sort((a, z) => a[0] - z[0]); let was = null;
  for (const [t0, t1, k] of parts) {
    const kind = Array.isArray(k) ? k[0] : k, o = Array.isArray(k) ? k[3] : null;
    if (kind === 'wall') { cut(t0, t1, STEP, (M, a, z) => ramp(M, b, a, z), true); if (t0 > b.from + 1) more0(P, t0, (M) => face(M, b, t0, -1)); if (t1 < b.to - 1) more((M) => face(M, b, t1, 1)); }
    else if (kind === 'way') { if (b.way.style === 'masonry' || b.way.style === 'aqueduct') { const g = b.way.gap, n = max(1, round((t1 - t0) / g)), s = near ? 1 : 2; for (let i = 0; i < n; i += s) { const a = lerp(t0, t1, i / n), z = lerp(t0, t1, min(n, i + s) / n); P.push([a, z, (M) => { roadway(M, b, a, z, { solid: true }); arcade(M, b, a, z); }, true]); } } else way(t0, t1); }
    else if (kind === 'susp') { const s = b.susp, len = s.anchor ?? 40, g = s.gap, q = near ? 2 : 6, land = (t, dir) => { const a = min(t, t + dir * len), z = max(t, t + dir * len); P.push([a, z, (M) => { const n = near ? 4 : 1; for (let i = 0; i < n; i++) roadway(M, b, lerp(a, z, i / n), lerp(a, z, (i + 1) / n), { solid: true }); anchorage(M, b, t, dir, len); }, true]); }, run = (a, z) => { const n = round((z - a) / g), G = (z - a) / n; for (let i = 0; i < n; i += q) { const c = min(q, n - i); P.push([a + i * G, a + (i + c) * G, (M) => hung(M, b, a + i * G, a + (i + c) * G, i, c), false]); } }; land(-s.side[0], -1); run(-s.side[0], 0); run(0, s.L); run(s.L, s.L + s.side[1]); land(s.L + s.side[1], 1); }
    else if (kind === 'truss' || kind === 'cantilever') { truss(t0, t1, o); more0(P, t0, (M) => pier(M, b, t0)); if (o.stops) for (const t of o.stops) near2(P, t, (M) => pier(M, { ...b, way: { ...b.way, style: 'concrete', legs: [-o.p, o.p], depth: 1.4 } }, t)); more((M) => pier(M, b, t1)); }
    else if (kind === 'arch' || kind === 'arch2') { const A = b.arch, tw = k === 'arch2' ? A.twin : null; cut(t0, t1, [1, (t1 - t0) / A.n], (M, a, z, i) => arch(M, b, a, z, i, A, tw)); more0(P, t0, (M) => abutment(M, b, t0, 1, A)); more((M) => abutment(M, b, t1, -1, A)); }
    else if (kind === 'stay') cut(t0, t1, [4, 44], (M, a, z) => { roadway(M, b, a, z); girders(M, b, a, z, 2); });
    else if (kind === 'lift') { const l = b.lift, [a, z] = l.t; if (l.side[0]) { truss(t0, a, { ...l, up: 0, h: [l.h[0]], n: round(l.side[0] / 13) }); more0(P, t0, (M) => pier(M, b, t0)); } truss(a, z, l); if (l.side[1]) { truss(z, t1, { ...l, up: 0, h: [l.h[0]], n: round(l.side[1] / 13) }); more((M) => pier(M, b, t1)); } }
    else if (kind === 'swing') { truss(t0, t1, b.swing); near2(P, (t0 + t1) / 2, (M) => pivot(M, b, b.swing)); }
    else if (kind === 'bascule') cut(t0, t1, [3, t1 - t0], (M, a, z) => bascule(M, b, a, z), true);
    was = kind;
  }
  if (near && b.big > 1) for (const r of b.roads) { // over every roadway: where it leads, before it comes down, and the name of the bridge where it begins
    if (!r[4] || r[2] < 6 || r[5]?.t) continue; const d = r[4], end = d > 0 ? b.to : b.from, on = d > 0 ? b.from : b.to, a = lerp(end, d > 0 ? (b.great[b.great.length - 1]?.[1] ?? 0) : (b.great[0]?.[0] ?? 0), 0.62), c = lerp(on, d > 0 ? (b.great[0]?.[0] ?? 0) : (b.great[b.great.length - 1]?.[1] ?? 0), 0.42), to = b.ends[d > 0 ? 1 : 0], put = (t, text, n) => { const q = P.find((p) => p[0] <= t && p[1] > t); if (q && q[3]) add(q, (M) => guide(M, b, t, r, text, n)); };
    if (to && !to.includes(':')) put(a, to, true); if (!b.drop || r[5]?.up) put(c, b.name.split(',')[0], false); }
  return P;
}
const add = (q, f) => { const g = q[2]; q[2] = (M) => { g(M); f(M); }; q[3] = true; }, more0 = (P, t, f) => { const q = P.find((p) => p[0] >= t - 0.01); if (q) add(q, f); }, near2 = (P, t, f) => { const q = P.find((p) => p[0] <= t && p[1] > t); if (q) add(q, f); };
/** What stands up from the deck, each with the place it is judged by: [[t, build], ...] */
export function stands(b) {
  const S = []; if (b.susp) for (const t of b.stops) S.push([t, (M) => tower(M, b, t), b.susp.tower.kind === 'lattice' ? [0, 1, 2].map((k) => (M) => tower(M, b, t, k)) : null]); if (b.gates) for (const t of b.gates) S.push([t, (M) => gate(M, b, t)]);
  if (b.stay) { const T = b.stay.t; for (const t of b.stay.kind === 'V' ? [T[1], T[2]] : [T[1]]) S.push([t, (M) => pylon(M, b, t)]); S.push([(T[0] + T[T.length - 1]) / 2, (M) => stays(M, b)]); }
  if (b.lift) { S.push([b.lift.t[0], (M) => liftTower(M, b, b.lift.t[0], 1, b.lift)], [b.lift.t[1], (M) => liftTower(M, b, b.lift.t[1], -1, b.lift)]); } if (b.light) S.push([b.light[0], (M) => lighthouse(M, ...b.light)]); return S;
}
/** Lamps at night, eight numbers each, in the frame of the bridge: over the roadway, along the cables, red ones for the airplanes, and the green and red ones ships steer by. */
export function shine(b) {
  const L = [], z = height(b, b.drop); if (b.lamps) for (const [t, e] of posts(b)) { const H = b.lamps[3] || 9.2, arm = H < 6 ? 0.7 : 2.4; L.push(t, edge(b, e) - e * arm, z(t) + 0.7 + H, 1.7, ...b.lamps[2], 3.2); }
  if (b.lamps) for (const [t0, t1, k] of b.great) { const o = Array.isArray(k) ? k[3] : k === 'swing' ? b.swing : null; if (!o || o.bare) continue; const H = chord(o, t0, t1); for (let i = 1; i < o.n; i += 2) { const t = lerp(t0, t1, i / o.n), h = H(t) - 0.8; if (h > 6) for (const e of BOTH) L.push(t, e * (o.p - 1.75), b.deck(t) + min(h - 0.6, 7.4) - 0.1, 1.5, ...b.lamps[2], 3); } }
  if (b.susp) { const s = b.susp, [g, c] = b.string, o = max(...s.cables) + s.r + 0.2; for (const [a, q] of [[-s.side[0], 0], [0, s.L], [s.L, s.L + s.side[1]]]) { const n = round((q - a) / g); for (let i = 1; i < n; i++) { const t = lerp(a, q, i / n); for (const e of BOTH) L.push(t, e * o, b.cable(t) + 1.1, 1.5, ...c, 3); } } for (const t of b.stops) for (const e of BOTH) L.push(t, e * s.tower.legs, s.tower.H + 3.8, 2.4, 1, 0.16, 0.08, 3.4); }
  if (b.stay) { const T = b.stay.t; for (const t of b.stay.kind === 'V' ? [T[1], T[2]] : [T[1]]) for (const q of b.stay.sets.flat()) L.push(t, q, b.stay.H + 2.4, 2.2, 1, 0.16, 0.08, 3.4); } if (b.lift) for (const t of b.lift.t) L.push(t, 0, b.lift.H + 6, 2, 1, 0.16, 0.08, 3.2);
  if (b.wet.length) { const w = b.wet.reduce((a, c) => (c[1] - c[0] > a[1] - a[0] ? c : a)), m = b.susp ? b.L / 2 : b.swing || b.lift || b.bascule ? ((b.swing || b.lift || b.bascule).t[0] + (b.swing || b.lift || b.bascule).t[1]) / 2 : (w[0] + w[1]) / 2; for (const e of BOTH) { L.push(m, e * (b.reach + 0.4), b.deck(m) - 1.6 + (b.lift?.up || 0), 1.4, 0.1, 1, 0.35, 2.4); if (!b.susp) for (const d of BOTH) L.push(m + d * min(24, (w[1] - w[0]) * 0.3), e * (b.reach + 0.4), b.deck(m) - 1.8, 1.2, 1, 0.12, 0.06, 2.2); } }
  return L;
}
export const strip = (b, near, low, list = pieces(b, near)) => { const s = new Strip(list, { near, low }); s.M = new Bender({ near, low }, b); return s; };
export const erect = (b, near, low, which = null) => { const M = new Bender({ near, low }, b); stands(b).forEach(([, f], i) => { if (which == null || which === i) f(M); }); return M.i.length ? M.done() : null; };
