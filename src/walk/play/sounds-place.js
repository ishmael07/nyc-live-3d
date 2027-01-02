// What is around somebody who listens: the nearest highway, avenue, water, grate of the subway, and how many people there are. Asked twice a second, a piece at a time, out of what the streets already know; what it sounds like stands in audio/place.js.
import { toLocal } from '../../geo.js';
import { heat } from '../people/places.js';
import { nowhere } from '../../audio/place.js';
const { hypot, abs, floor, min, max, cos, sin } = Math;
// where things are made, stored and repaired: Hunts Point, Port Morris, Zerega, both banks of Newtown Creek, East Williamsburg, the Navy Yard, Gowanus, Red Hook, Industry City, Sunnyside Yard, College Point, the freight side of Kennedy Airport, Howland Hook
const WORKS = [[-73.882, 40.809, 900], [-73.91, 40.802, 500], [-73.841, 40.834, 550], [-73.925, 40.726, 900], [-73.944, 40.734, 500], [-73.932, 40.711, 650], [-73.972, 40.702, 480], [-73.99, 40.675, 420], [-74.012, 40.677, 650], [-74.014, 40.656, 650], [-73.93, 40.747, 450], [-73.848, 40.777, 550], [-73.79, 40.655, 1300], [-74.18, 40.64, 700]].map(([a, b, r]) => [...toLocal(a, b), r]);
export const worksAt = (x, y) => { let w = 0; for (const [a, b, r] of WORKS) w = max(w, min(1, max(0, 1.35 - hypot(x - a, y - b) / r) / 0.5)); return w; };
/** Metres from a point to a piece of a line. */
const off = (x, y, ax, ay, bx, by) => { const u = bx - ax, v = by - ay, l = u * u + v * v || 1, t = max(0, min(1, ((x - ax) * u + (y - ay) * v) / l)); return hypot(x - ax - u * t, y - ay - v * t); };
const TUBE = 5, ROOF = 4, CUT = 3, GRATE = 6, kept = new WeakMap(), bigs = new WeakMap(), vents = new WeakMap(), hot = [0, 0];
/** The nearest highway: writes hw (metres to its edge, the height counts) and hwk (how much of it gets out: a cut holds half of it back, a ramp has few cars). edges: levels.net.edges. */
export function highway(edges, x, y, z, F) {
  let S = kept.get(edges); if (!S) { kept.set(edges, (S = new Map())); for (const e of edges) { if (!e.hw || e.ghost) continue; for (let i = floor((e.x0 - 320) / 500); i <= floor((e.x1 + 320) / 500); i++) for (let j = floor((e.y0 - 320) / 500); j <= floor((e.y1 + 320) / 500); j++) { const k = i * 4096 + j; S.get(k)?.push(e) || S.set(k, [e]); } } } const L = S.get(floor(x / 500) * 4096 + floor(y / 500)) || []; F.hw = 1e9; F.hwk = 1; let best = 0;
  for (const e of L) { const R = 320; if (e.x0 > x + R || e.x1 < x - R || e.y0 > y + R || e.y1 < y - R) continue; for (let k = 0; k < e.f.length; k++) { const t = e.f[k] & 7; if (t === TUBE || t === ROOF) continue; const h = off(x, y, e.x[k], e.y[k], e.x[k + 1], e.y[k + 1]); if (h > R) continue; const d = hypot(max(0, h - e.w / 2), (e.z[k] - z) * 0.8), q = (e.link ? 0.35 : min(1.15, 0.6 + 0.13 * (e.lanes || 3))) * (t === CUT && e.z[k] < z - 2 ? 0.55 : 1), loud = q / (1 + (d / 30) ** 1.35); if (loud > best) { best = loud; F.hw = d; F.hwk = q; } } } return F;
}
/** The nearest street with much traffic: ave (metres) and big (how much). tiles: streets.tiles. */
export function avenue(tiles, x, y, F) {
  F.ave = 1e9; F.big = 0; let best = 0; for (const t of tiles?.values?.() || []) { if (!t?.edges) continue; let L = bigs.get(t); if (!L) bigs.set(t, (L = t.edges.filter((e) => e.rank >= 2 && e.rank <= 5))); for (const e of L) { const p = e.pts, q = [0, 0, 0.35, 0.75, 1, 1][e.rank]; if (abs(p[0] - x) > 200 + e.len || abs(p[1] - y) > 200 + e.len) continue; for (let i = 0; i + 3 < p.length; i += 2) { const d = off(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]), loud = q / (1 + (d / 45) ** 1.7); if (loud > best) { best = loud; F.ave = d; F.big = q; } } } } return F;
}
/** The gratings of one block of streets, out of its own ground: [x, y, ...], one point for every six metres. */
export function gratesOf(c) {
  let L = vents.get(c); if (L) return L; vents.set(c, (L = [])); const g = c.body?.geometry, K = g?.getAttribute?.('kind')?.array, P = g?.getAttribute?.('position')?.array; if (!K || !P) return L;
  for (let i = 0; i < K.length; i++) { if (K[i] !== GRATE) continue; const x = c.ox + P[i * 3], y = c.oy + P[i * 3 + 1]; let near = false; for (let k = L.length - 2; k >= 0 && !near; k -= 2) near = abs(L[k] - x) + abs(L[k + 1] - y) < 6; if (!near) L.push(x, y); } return L;
}
/** Metres to the nearest opening down to the subway: a grate, or stairs and doors of a station. doors: stations.json, entrances ([x, y, heading, kind, ...]; kinds that end in 3 lead up). */
export function ventAt(streets, doors, x, y, o = []) {
  let d = 1e9; for (const q of doors || []) { if (q[3] % 10 === 3 || abs(q[0] - x) > 30 || abs(q[1] - y) > 30) continue; d = min(d, hypot(q[0] - x, q[1] - y)); } for (const c of streets?.around?.(x, y, 26, o) || []) { if (!c) continue; const L = gratesOf(c); for (let i = 0; i < L.length; i += 2) d = min(d, hypot(L[i] - x, L[i + 1] - y)); } return d;
}
/** Metres to open water, seen in eight directions; near: what surroundings() has found within 45. Where it lies goes to F.wx, F.wy. */
export function waterAt(streets, x, y, near, F) { F.water = 1e9; if (near.water < 50) { F.water = near.water; F.wx = near.wx; F.wy = near.wy; return F; } for (const r of [70, 110, 160]) for (let k = 0; k < 8; k++) { const a = x + cos(k * 0.785) * r, b = y + sin(k * 0.785) * r; if (streets?.wet?.(a, b)) { F.water = r; F.wx = a; F.wy = b; return F; } } return F; }

/** Looks around, one question at each call: whoever calls it five times a second knows everything anew every second and a half. */
export function createPlace({ walk, me, doors = [], low = false }) {
  const F = Object.assign(nowhere(), { vent: 1e9, wx: 0, wy: 0 }), o = []; let turn = 0, at = [1e9, 0];
  const ASK = [
    () => { const E = walk.levels?.edges; if (E?.length) highway(E, me.x, me.y, me.z || 0, F); const r = walk.levels?.at?.(me.x, me.y, me.z || 0), t = r ? r.kind : -1; F.on = r?.e?.hw && !r.e.ghost ? 1 : F.hw < 1.5 ? 1 : 0; F.span = (r && (r.e.bridge || t === 1) && r.z > 3) || (!r && (me.z || 0) > 9 && F.water < 120 && !walk.play?.rooms?.room) ? 1 : 0; },
    () => { avenue(walk.streets?.tiles, me.x, me.y, F); heat(me.x, me.y, hot); F.heat = hot[0]; F.late = hot[1]; F.works = worksAt(me.x, me.y); },
    () => { F.vent = F.riding || (me.z || 0) > 4 ? 1e9 : ventAt(walk.streets, doors, me.x, me.y, o); },
    () => { let n = 0; for (const c of walk.traffic?.cars || []) if (abs(c.v || 0) > 2 && abs(c.x - me.x) < 130 && abs(c.y - me.y) < 130) n++; F.cars = n; n = 0; for (const w of walk.people?.walkers?.list || []) if (abs(w.x - me.x) < 40 && abs(w.y - me.y) < 40) n++; F.walkers = low ? n * 2 : n; },
  ];
  return { F, /** near: surroundings() of sounds-rules.js, w: the weather, hour: of the day that is shown. */ look(near, w = {}, hour = 12, riding = false) { F.hour = hour; F.rain = w.rain || 0; F.wet = w.wet || 0; F.white = w.white || 0; F.riding = riding ? 1 : 0; F.trees = near.trees || 0; F.lawn = near.lawn || 0; if (riding) F.vent = 1e9; const all = hypot(me.x - at[0], me.y - at[1]) > 90; at[0] = me.x; at[1] = me.y; if (all) { for (const f of ASK) f(); waterAt(walk.streets, me.x, me.y, near, F); return F; } /* put down somewhere else */ const i = turn++ % (ASK.length + 1); if (i < ASK.length) ASK[i](); else waterAt(walk.streets, me.x, me.y, near, F); return F; } };
}
