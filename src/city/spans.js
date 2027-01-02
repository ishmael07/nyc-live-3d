// Where the great bridges of the East River run and how high: towers, deck, cables. Only numbers, so that the model (src/walk/icons/bridges.js), the trains and the tests agree.
// Every bridge has a frame of its own: t runs along the bridge from the middle of the tower on the Manhattan side, o across it (positive to the left of t), z above the street.
// The city of the map is flat, so the ends come down to the street more steeply than they do in reality. Heights are the published ones above high water, less 3 m for the bank.
import { curve, cable } from '../walk/icons/bridges/frame.js';
import { CROSSINGS } from '../walk/icons/bridges/table.js';
import { hills } from '../height.js';
const { hypot, abs, max, min } = Math;

export { curve } from '../walk/icons/bridges/frame.js';

// ---------------------------------------------------------------- Manhattan Bridge (1909): spans 221 + 448 + 221 m, cables 98 m above the water at the towers, 41 m of air under the middle
const MB = {
  key: 'manhattan', a: [-968.86, -3471.64], b: [-794.02, -3884.14], L: 448, side: [221, 221], from: -727, to: 1137, half: 18.4, names: /^Manhattan Bridge/,
  /** Lower roadway, in the middle. The bottom of the trusses is 1.3 m lower. */
  deck: curve([[-727, 0.16], [-690, 3.9], [-657, 8.6], [-594, 13.6], [-516, 18.6], [-433, 23.4], [-351, 27.7], [-293, 30.7], [-221, 34.2], [0, 37.9], [224, 39.4], [448, 37.9], [669, 34.2], [742, 31.9], [800, 28.9], [877, 23.2], [935, 18.9], [986, 14.8], [1040, 10], [1078, 6.9], [1110, 3.2], [1137, 0.16]]),
  /** How far the two upper roadways lie above it. */
  up: curve([[-727, 0], [-690, 0.6], [-657, 1.5], [-594, 3.2], [-516, 5.3], [-440, 6.9], [896, 6.9], [1000, 5.1], [1078, 1.6], [1110, 0.5], [1137, 0]]),
  cable: cable(448, 221, 95, 50, 41.8), cables: [-14.6, -6.1, 6.1, 14.6], anchor: [[-293, -221], [669, 728]],
  /** Where one can walk: [t0, t1, o0, o1]. Here the two paths outside the trusses. */
  walks: [[-727, 1137, 15.05, 18.05], [-727, 1137, -18.05, -15.05]], path: 0,
  // trains of the map cross at 8.6 m on tracks drawn close together: on foot they ride where the real ones do, beside the inner trusses under the upper roadways
  rails: { from: -500, to: 1002, down: 22, z: 0.35, o: (o) => (o > 0 ? 8.1 + (o - 4.8) * 0.9 : -8.1 + (o + 3.7) * 1.05) },
};
// ---------------------------------------------------------------- Brooklyn Bridge (1883): spans 283.5 + 486.3 + 283.5 m, floor of the tower arches 36.4 m above the water, 41 m of air under the middle
const BB = {
  key: 'brooklyn', a: [-1546, -3642.6], b: [-1210.3, -3995.3], L: 486.3, side: [283.5, 283.5], from: -704, to: 1104, half: 13.1,
  deck: curve([[-704, 0.16], [-690, 1], [-650, 4.2], [-622, 6.2], [-560, 9.8], [-396, 19.6], [-322, 23.7], [-283.5, 25.4], [-16, 33.4], [16, 33.4], [243, 39.4], [470.3, 33.4], [502.3, 33.4], [770, 25.4], [809, 22.8], [884, 15.6], [980, 8.6], [1022, 6.2], [1067, 4.9], [1090, 1.7], [1104, 0.16]]),
  /** How far the promenade lies above the roadways. */
  up: curve([[-704, 0], [-600, 0], [-420, 5.5], [905, 5.5], [1040, 0], [1104, 0]]), path: 1,
  cable: cable(486.3, 283.5, 79, 43.2, 27.2), cables: [-12.7, -3.75, 3.75, 12.7], anchor: [[-322.5, -283.5], [769.8, 808.8]],
  /** The promenade; at the towers it widens and goes round the middle pier. */
  walks: [[-704, -13.5, -2.35, 2.35], [-15, -8.7, -7.3, 7.3], [-9.6, 9.6, 2.85, 7.3], [-9.6, 9.6, -7.3, -2.85], [8.7, 15, -7.3, 7.3], [13.5, 472.8, -2.35, 2.35], [471.3, 477.6, -7.3, 7.3], [476.7, 495.9, 2.85, 7.3], [476.7, 495.9, -7.3, -2.85], [495, 501.3, -7.3, 7.3], [499.8, 1104, -2.35, 2.35]],
};
// ---------------------------------------------------------------- Queensboro Bridge (1909), a cantilever: arm 143, spans 360 + 192 + 301 m, arm 140 m; towers 107 m to the tips of their spires, 40 m of air over the river
const QB = {
  key: 'queensboro', a: [1760.27, 2102.01], b: [2499.97, 1677.77], L: 853, side: [143, 140], from: -374, to: 1795, half: 15, stops: [0, 361, 552, 853], ends: [-143, 993],
  deck: curve([[-374, 0.16], [-340, 3], [-262, 11.9], [-143, 26.5], [-60, 34], [0, 36.8], [180, 38.4], [361, 38.4], [853, 38.4], [993, 34], [1200, 25.5], [1469, 14], [1577, 9.6], [1664, 6], [1760, 1.9], [1795, 0.16]]),
  /** How far the upper roadway lies above the lower one. */
  up: curve([[-374, 0], [-350, 0], [-150, 6.4], [1040, 6.4], [1260, 0], [1795, 0]]), path: 0, anchor: [],
  /** The paths outside the trusses: cyclists on the north side, walkers on the south side. */
  walks: [[-374, 1795, 10.1, 14.5], [-374, 1795, -14.5, -10.1]],
};
// ---------------------------------------------------------------- Williamsburg Bridge (1903): spans 182 + 487 + 182 m, of which only the middle one hangs; towers 94.5 m, trusses 12.2 m deep, 41 m of air over the river
const WB = {
  key: 'williamsburg', a: [436.9, -2850.34], b: [888.99, -3031.72], L: 487.1, side: [181.8, 181.8], from: -838, to: 1236, half: 22.6,
  deck: curve([[-838, 0.16], [-800, 2.5], [-766, 5.6], [-691, 9.6], [-615, 13], [-537, 16.4], [-386, 23], [-309, 26.4], [-234, 29.8], [-181.8, 32], [0, 36.9], [243.5, 39.4], [487, 36.9], [668.9, 32], [778, 27], [883, 21.6], [1025, 13.8], [1140, 6.7], [1190, 2.6], [1219, 0.16], [1236, 0.16]]),
  /** How far the footways lie above the roadways: over the tracks on the Manhattan ramp, over the inner roadways on the bridge, beside the roadway in Brooklyn. */
  up: curve([[-838, 0], [-720, 0], [-612, 5.6], [712, 5.6], [880, 0], [1236, 0]]), path: 1,
  cable: cable(487.1, 181.8, 92, 51.6, 33.4, true), cables: [-11.15, -9.25, 9.25, 11.15], anchor: [[-229, -181.8], [668.9, 716.5]],
  walks: [[-838, -330, -2.6, 2.6], [-335.5, -329.5, -8.8, 8.8], [-331, 700, 3.9, 8.8], [-331, 700, -8.8, -3.9], [699, 705, 3.9, 22.4], [699, 705, -22.4, -3.9], [704, 1236, 18.6, 22.4], [704, 1236, -22.4, -18.6]],
  // the tracks run in the middle; in Brooklyn they stay up and go over into the line on Broadway
  rails: { from: -606, to: 1118, down: 22, el: true, z: 0.35, o: (o) => (o > 0.8 ? 2 : -2) },
};
export const BRIDGES = [MB, BB, QB, WB];
/** All the others, from the table in src/walk/icons/bridges/table.js: same fields, but their middle line may bend (b.line). */
export { CROSSINGS };
/** Height of the path one walks on. */
export const tread = (b, t) => b.deck(t) + (b.path ? b.up(t) : 0);
/** Height of the lower roadway over the ground at a place below it; b.high: over the sea, on the hills only (src/walk/levels/true.js). */
export const aloft = (b, t, x, y) => (b.high ? b.high(t) - hills.h(x, y) : b.deck(t));
/** Keeps a walker of radius r on the paths of a bridge: moves at = [t, o] to the nearest place on one of them, so that the end of a platform stops him like a wall. False beyond the ends of the bridge. */
export function keep(b, at, r = 0) {
  const [t, o] = at; if (t < b.from || t > b.to) return false; let best = 1e9;
  for (const w of b.walks) { const T = max(w[0], min(w[1], t)), O = max(w[2] + r, min(w[3] - r, o)), d = hypot(T - t, O - o); if (d < best) { best = d; at[0] = T; at[1] = O; } } return true;
}
for (const b of BRIDGES) { const l = hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]); b.u = [(b.b[0] - b.a[0]) / l, (b.b[1] - b.a[1]) / l]; b.turn = Math.atan2(b.u[1], b.u[0]); }
/** City -> frame of the bridge: [t, o]. */
export const along = (b, x, y, out = [0, 0]) => { if (b.line) return b.line.along(x, y, out); const dx = x - b.a[0], dy = y - b.a[1]; out[0] = dx * b.u[0] + dy * b.u[1]; out[1] = dy * b.u[0] - dx * b.u[1]; return out; };
/** Frame of the bridge -> city. */
export const place = (b, t, o, out = [0, 0]) => { if (b.line) return b.line.place(t, o, out); out[0] = b.a[0] + t * b.u[0] - o * b.u[1]; out[1] = b.a[1] + t * b.u[1] + o * b.u[0]; return out; };

const q = [0, 0], smooth = (x) => { const s = max(0, min(1, x)); return s * s * (3 - 2 * s); };
/** Lifts a point of a train on to the real height of the bridge it crosses. p: x, y, z in the city, changed in place. Off while the map is seen from above, where bridges lie at the height of the streets. */
export const LIFT = { on: false, at(p) {
  for (const b of BRIDGES) { const r = b.rails; if (!r) continue; along(b, p[0], p[1], q); const [t, o] = q; if (t < r.from - r.down || t > r.to + r.down || abs(o) > 16 || p[2] < -9) continue;
    const k = t < r.from ? smooth(1 - (r.from - t) / r.down) : t > r.to ? smooth(1 - (t - r.to) / r.down) : 1, w = o + (r.o(o) - o) * k, z = aloft(b, t, p[0], p[1]) + r.z; p[2] = z * k + (r.el && t > 0 ? p[2] : -9) * (1 - k); place(b, t, w, q); p[0] = q[0]; p[1] = q[1]; return true; }
  return false;
} };
/** Is a place near enough to a bridge of the table to ask where along it? */
export const beside = (b, x, y, m = 0) => !b.box || (x > b.box[0] - m && y > b.box[1] - m && x < b.box[2] + m && y < b.box[3] + m);
const under = (list, x, y, m, low) => { for (const b of list) { if (!beside(b, x, y, m)) continue; along(b, x, y, q); if (q[0] > b.from && q[0] < b.to && abs(q[1]) < (b.reach || b.half) + m) { const z = aloft(b, q[0], x, y); if (z > (b.over || low)) return z; } } return 0; };
/** How high the roadway of a great bridge hangs over a place (up to `m` metres beside it as well), 0 where none does. */
export const overhead = (x, y, m = 0) => under(BRIDGES, x, y, m, -1) || under(CROSSINGS, x, y, m, 0);
/** The laser that measured the roofs of the city saw the great bridges as well: a house below one carries pieces of the bridge in its record, as storeys. Takes off all that reaches higher than 3 m below the roadway.
 *  over: from this height on a viaduct counts even where it lies low (markets and stations below the railway). b: a record of walk/city/solids.js, changed in place; dx, dy: what leads from its own metres to those of the city. True if something was cut. */
export function lowered(b, dx, dy) {
  const S = b.solid, r = b.rings[0]; if (!r) return false; const c = Math.cos(S?.ang || 0), s = Math.sin(S?.ang || 0), X = r[0] + dx, Y = r[1] + dy, high = (x, y) => under(BRIDGES, x, y, 0, -1) || under(CROSSINGS, x, y, 0, 8), over = (x, y) => high(X + x * c - y * s, Y + x * s + y * c), mid = (p) => { let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } return [(x * 2) / p.length, (y * 2) / p.length]; };
  let cut = false, z = b.H; const [mx, my] = mid(r), h = high(mx + dx, my + dy); if (h && under(CROSSINGS, mx + dx, my + dy, 0, 8) && z + (S ? S.tiers.reduce((a, T) => a + T.dz, 0) : 0) > h + 14) return false; /* a tall house beside the roadway or on top of it, as the Bridge Apartments are */ if (h && z > h - 3) { z = b.H = max(3, h - 3); cut = true; } if (!S) return cut;
  for (let k = 0; k < S.tiers.length; k++) { const T = S.tiers[k], hit = (p) => { const o = over(...p); return o > 0 && z + T.dz > o - 3; }; if (T.polys.some((q) => { const p = q[0].pts; if (hit(mid(p))) return true; for (let i = 0; i < p.length; i += 2) if (hit([p[i], p[i + 1]])) return true; return false; })) { S.tiers = S.tiers.slice(0, k); cut = true; break; } z += T.dz; }
  const free = (x, y, top) => { const o = over(x, y); return !o || top <= o - 3; }, wings = S.wings.filter((w) => free((w.box[0] + w.box[2]) / 2, (w.box[1] + w.box[3]) / 2, w.eave)), objects = S.objects.filter((o) => o.z0 <= z + 0.5 && free(o.x, o.y, o.top)); if (wings.length < S.wings.length || objects.length < S.objects.length) { cut = true; S.wings = wings; S.objects = objects; } return cut;
}
/** Bridges that carry an elevated line on their upper deck: over their span no post of that line stands, neither on the road nor in the river. */
export const hangs = (x, y) => { for (const b of CROSSINGS) if (b.train && beside(b, x, y)) { along(b, x, y, q); if (q[0] > b.lift.t[0] - 9 && q[0] < b.lift.t[1] + 9 && abs(q[1]) < b.half) return true; } return false; };
/** Streets of the map that lie high up on these bridges: on foot nothing of them belongs on the ground or the water. */
export const RAISED = /^(Manhattan|Brooklyn|Williamsburg|Ed Koch Queensboro|Queensboro|George Washington|Verrazz?ano-Narrows|Bronx-Whitestone|Throgs Neck|Robert F\. Kennedy|Triborough|Kosciuszko) Bridge/;
/** Does a piece of a street, or the greater part of it, lie on a bridge of the table? */
const carried = (r, x0, y0) => { const p = r.pts; let n = 0, k = 0; for (let i = 0; i < p.length; i += 2) for (const f of i + 3 < p.length ? [0, 0.5] : [0]) { n++; const x = x0 + p[i] + (f ? (p[i + 2] - p[i]) * f : 0), y = y0 + p[i + 1] + (f ? (p[i + 3] - p[i + 1]) * f : 0); if (under(CROSSINGS, x, y, 1.5, 1)) k++; } return k > n * 0.55; };
/** Does this piece of a street run high up? Then nobody drives or walks there at the height of the street: the great bridges, and the viaduct that takes Park Avenue from 40th Street round Grand Central. x0, y0: where its points count from. */
export const raised = (r, x0 = 0, y0 = 0) => { const up = r.s === 'b' && (r.l || 1) > 0; if (r.name !== 'Park Avenue') return up && (RAISED.test(r.name) || carried(r, x0, y0)); if (up) return true; const p = r.pts, n = p.length, x = (p[0] + p[n - 2]) / 2 + x0 - 135.5, y = (p[1] + p[n - 1]) / 2 + y0 - 1240; return abs(x * 0.875 - y * 0.485) < 4 && abs(x * 0.485 + y * 0.875) < 14; }; // the ramp itself, not the side streets left and right of it
// ---------------------------------------------------------------- what one drives and walks on: read by src/walk/levels
/** Carriageways of the four bridges above, in the frame of the bridge: [name of the part, middle, width, lanes, way (1 away from Manhattan, -1 towards it), more]. `up`: on the upper deck, `t`: only from here to there. */
export const LANES = {
  manhattan: { ends: ['Canal Street', 'Flatbush Avenue'], w: [['lower', 0, 10.4, 3, -1], ['south upper', -10.4, 7.6, 2, 1, { up: 1 }], ['north upper', 10.4, 7.6, 2, -1, { up: 1 }]] },
  brooklyn: { ends: ['Park Row', 'Adams Street'], w: [['to Brooklyn', -8.05, 8.7, 3, 1], ['to Manhattan', 9.4, 6.2, 2, -1], ['bicycles', 4.85, 2.5, 0, 0, { bike: true }]] }, // the inner lane towards Manhattan belongs to cyclists since 2021
  queensboro: { ends: ['Second Avenue', 'Queens Plaza'], w: [['lower to Queens', -4.2, 7.6, 2, 1], ['lower to Manhattan', 4.2, 7.6, 2, -1], ['upper to Queens', -4.2, 7.4, 2, 1, { up: 1, t: [-350, 1260] }], ['upper to Manhattan', 4.2, 7.4, 2, -1, { up: 1, t: [-350, 1260] }]] },
  williamsburg: { ends: ['Delancey Street', 'Broadway'], w: [['inner to Brooklyn', -6.8, 5.6, 2, 1], ['outer to Brooklyn', -14.3, 6.6, 2, 1], ['inner to Manhattan', 6.8, 5.6, 2, -1], ['outer to Manhattan', 14.3, 6.6, 2, -1]] },
};
let ribbons = null;
/** All ribbons of the bridges: { key, name, kind, pts: [x, y, z, ...] in driving direction, w, lanes, oneway, walk, from, to }. walk: false on a roadway, [o0, o1] on a footway; `bike` marks the way of cyclists. Heights are those of the surface. */
export function decks() {
  if (ribbons) return ribbons; ribbons = []; const p = [0, 0];
  const line = (b, o, t0, t1, z, back) => { const n = max(1, Math.ceil((t1 - t0) / 12)), P = []; for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * (back ? n - i : i)) / n; place(b, t, o, p); P.push(p[0], p[1], z(t)); } return P; };
  for (const b of BRIDGES) {
    const L = LANES[b.key]; if (!L) continue; const name = `${b.key[0].toUpperCase()}${b.key.slice(1)} Bridge`, base = { name, kind: 'bridge', bridge: b.key };
    for (const [part, o, w, lanes, way, more = {}] of L.w) { const [t0, t1] = more.t || [b.from, b.to], z = more.up ? (t) => b.deck(t) + b.up(t) : b.deck, [f, g] = way < 0 ? [L.ends[1], L.ends[0]] : L.ends;
      ribbons.push({ ...base, key: `${b.key}:${part}`, part, pts: line(b, o, t0, t1, z, way < 0), w, lanes, oneway: way !== 0, walk: false, from: more.t ? `${b.key}:${part.replace('upper', 'lower')}` : f, to: more.t ? `${b.key}:${part.replace('upper', 'lower')}` : g, ...(more.bike ? { bike: true } : {}) }); }
    b.walks.forEach(([t0, t1, o0, o1], i) => { const h = (o1 - o0) / 2; ribbons.push({ ...base, key: `${b.key}:path ${i}`, part: 'path', pts: line(b, (o0 + o1) / 2, t0, t1, (t) => tread(b, t), false), w: h * 2, lanes: 0, oneway: false, walk: [-h, h], from: L.ends[0], to: L.ends[1] }); });
  }
  for (const b of CROSSINGS) { // two decks: the lower one is a branch of the upper one between the places where they part
    const base = { name: b.name, kind: 'bridge', bridge: b.key }, two = !!b.drop, top = (t) => b.deck(t) + b.up(t);
    for (const [part, o, w, lanes, way, more = {}] of b.roads) { const low = two && !more.up, [t0, t1] = low ? [b.merge[0], b.merge[3]] : [b.from, b.to], mate = low ? b.roads.find((r) => r[5]?.up && Math.sign(r[4]) === Math.sign(way)) || b.roads.find((r) => r[5]?.up) : null, [f, g] = mate ? [`${b.key}:${mate[0]}`, `${b.key}:${mate[0]}`] : way < 0 ? [b.ends[1], b.ends[0]] : b.ends;
      if (more.rail) continue; ribbons.push({ ...base, key: `${b.key}:${part}`, part, pts: line(b, o, t0, t1, low || !two ? b.deck : top, way < 0), w, lanes, oneway: way !== 0, walk: false, from: f, to: g }); }
    b.paths.forEach(([o0, o1], i) => { const h = (o1 - o0) / 2; ribbons.push({ ...base, key: `${b.key}:path ${i}`, part: 'path', pts: line(b, (o0 + o1) / 2, b.from, b.to, (t) => tread(b, t), false), w: h * 2, lanes: 0, oneway: false, walk: [-h, h], from: b.ends[0], to: b.ends[1] }); });
  }
  return ribbons;
}
