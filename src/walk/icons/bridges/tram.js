// The Roosevelt Island Tramway beside the Queensboro Bridge: two red cabins on ropes of their own, three towers of welded steel, a terminal one floor up at Second Avenue and one on the ground of the island.
// Published (Roosevelt Island Operating Corporation): 957 m long, towers between First and Second Avenue, at York Avenue (76 m, the tallest) and on the island, ropes of a cabin 14 feet apart, the floor of a cabin
// never lower than 135 feet over the river, 17 miles an hour, a cabin for 110 people. The ground plan is that of the terminals in the city's records of buildings.
import * as THREE from 'three';
import { surface, rect } from '../kit.js';
import { Strip, piece } from '../steel.js';
import { Bender, common } from './parts.js';
import { lamps } from '../lamps.js';
import { slice } from '../slice.js';

const { hypot, abs, max, min, round, sin, atan2, PI } = Math, BOTH = [-1, 1], lerp = (a, b, k) => a + (b - a) * k;
/** The line in metres of the city, from the Manhattan terminal to the island: t runs along it, o to the left. */
export const TRAM = { a: [1327.4, 2359.8], b: [2182.2, 1923.6], lanes: [-4.4, 4.4], gauge: 4.27, hang: 8.6, ends: [8.6, 946], speed: 7.6,
  /** Where ropes rest: [t, height of the rope], and how far they sag between two of them. */
  rest: [[-3, 14.1], [13, 14.1], [96, 40], [491, 73.4], [892, 49.4], [943, 9.3], [958, 9.3]], sag: [0, 0.8, 9.5, 12.2, 0.5, 0] };
const POSTS = TRAM.rest.slice(2, 5); // the towers
{ const l = hypot(TRAM.b[0] - TRAM.a[0], TRAM.b[1] - TRAM.a[1]); TRAM.L = l; TRAM.u = [(TRAM.b[0] - TRAM.a[0]) / l, (TRAM.b[1] - TRAM.a[1]) / l]; TRAM.turn = atan2(TRAM.u[1], TRAM.u[0]); }
/** Height of the ropes over the street. */
export function rope(t) { const R = TRAM.rest; let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++; const k = max(0, min(1, (t - R[i][0]) / (R[i + 1][0] - R[i][0]))); return lerp(R[i][1], R[i + 1][1], k) - 4 * TRAM.sag[i] * k * (1 - k); }
const TRIP = TRAM.L / TRAM.speed + 34, ROUND = 450; // a cabin leaves each end every seven and a half minutes; both set off together
/** Where cabin k is at time s: metres along the line. Gets under way slowly, and slows down before the end. */
export function cabin(k, s) {
  const n = Math.floor(s / ROUND), q = min(1, (s - n * ROUND) / TRIP), r = 0.14, v = 1 / (1 - r), f = q < r ? (v * q * q) / (2 * r) : q > 1 - r ? 1 - (v * (1 - q) ** 2) / (2 * r) : v * (q - r / 2), out = (n + k) & 1; return lerp(...(out ? [TRAM.ends[1], TRAM.ends[0]] : TRAM.ends), f);
}
class Plain extends Bender { constructor(o) { super(o, null); } warp() { return false; } }

let S = null; const tones = () => (S ||= { ...common(), ...{
  leg: surface('tram leg', { kind: 'paint', c: '#aeb3b0', rough: 0.55, relief: 0.4, soot: 0, rust: 0.05 }), brace: surface('tram brace', { kind: 'paint', c: '#a2a8a6', rough: 0.6, relief: 0.4, soot: 0, rust: 0.07 }), dark: surface('tram dark', { kind: 'paint', c: '#3b4042', rough: 0.6, soot: 0 }), rail: surface('tram rail', { kind: 'lace', c: '#8e9492', rough: 0.6, soot: 0, lace: [0, 0, 0, 0, 1.3, 0.06, 0.55, 0.05, 1.15] }), ladder: surface('tram ladder', { kind: 'lace', c: '#8e9492', rough: 0.6, soot: 0, lace: [0, 0, 0, 0, 0.45, 0.05, 0.3, 0.04, 60] }),
  red: surface('tram red', { kind: 'paint', c: '#b5202b', rough: 0.3, relief: 0.15, soot: 0 }), roof: surface('tram roof', { kind: 'paint', c: '#c9cdcc', rough: 0.45, relief: 0.2, soot: 0.1 }), glass: surface('tram glass', { kind: 'paint', c: '#23272a', rough: 0.3, soot: 0, win: { w: 1.32, h: 1.86, y0: 0.06, d: 0.03, mx: 1, my: 1, fw: 0.035, frame: '#1d2022', glass: '#5a686e', refl: 0.08, blind: 0, lit: 1, room: 3 } }),
  floor: surface('tram platform', { kind: 'stone', c: '#8d8b85', layer: 6, relief: 0.6, soot: 0.3, block: [3, 3], jw: 0.015 }), beacon: surface('tram beacon', { kind: 'paint', c: '#b01a10', rough: 0.4, flood: [6, -9, 500], tint: '#ff2a16', soot: 0 }),
} });

/** A tower at t: four legs that lean together, braced on all sides, and a head as wide as both pairs of ropes with the saddles they slide over. */
function tower(M, t, H) {
  const s = tones(), n = M.near, w0 = lerp(1.9, 2.6, (H - 40) / 34), w1 = 1.5, top = H - 1.5, N = round(top / (n ? 5.6 : 11)), w = (z) => lerp(w0, w1, z / top), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], zs = Array.from({ length: N + 1 }, (_, i) => 0.9 + ((top - 0.9) * i) / N); M.push(t, 0, 0);
  M.use(s.conc).walls(rect(-w0 - 1.2, -w0 - 1.2, w0 + 1.2, w0 + 1.2), -0.3, 0.9).cap(rect(-w0 - 1.2, -w0 - 1.2, w0 + 1.2, w0 + 1.2), 0.9);
  for (let i = 0; i < N; i++) { const a = zs[i], b = zs[i + 1], p = w(a), q = w(b); M.use(s.leg); for (const [x, y] of C) M.strut([x * p, y * p, a], [x * q, y * q, b], n ? 0.56 : 0.6, n ? 0.56 : 0.6, 'tb'); M.use(s.brace); for (let c = 0; c < 4; c++) { const [x0, y0] = C[c], [x1, y1] = C[(c + 1) % 4], e = (i + c) & 1; M.strut([x0 * q, y0 * q, b], [x1 * q, y1 * q, b], 0.3, 0.34, n ? '' : 'b'); if (n) M.strut([x0 * p, y0 * p, a], [x1 * q, y1 * q, b], 0.24, 0.24).strut([x1 * p, y1 * p, a], [x0 * q, y0 * q, b], 0.24, 0.24); else M.strut(e ? [x0 * p, y0 * p, a] : [x1 * p, y1 * p, a], e ? [x1 * q, y1 * q, b] : [x0 * q, y0 * q, b], 0.3, 0.3); } }
  if (n) M.use(s.ladder).sheet([-0.25, w0 * 0.96, 0.9], [0.25, w0 * 0.96, 0.9], [0.25, w1 * 0.96, top], [-0.25, w1 * 0.96, top], [[-0.2, 0], [0.3, 0], [0.3, top], [-0.2, top]]);
  // the head: two beams across, struts that carry their ends, saddles, a gangway with rails for the riggers
  const O = 7.1; M.use(s.leg); for (const e of BOTH) { M.strut([e * 1.3, -O, top], [e * 1.3, O, top], 0.5, 1.1); for (const f of BOTH) M.strut([e * 1.4, f * 1.6, top - 5.4], [e * 1.3, f * (O - 0.9), top - 0.5], 0.42, 0.42); }
  for (const l of TRAM.lanes) for (const e of BOTH) { const y = l + (e * TRAM.gauge) / 2, K = n ? 8 : 3, P = Array.from({ length: K + 1 }, (_, i) => { const x = lerp(-3.4, 3.4, i / K); return [x, y, rope(t + x) - 0.24 - 0.012 * x * x]; }); M.use(s.dark); for (let i = 0; i < K; i++) M.strut(P[i], P[i + 1], 0.34, 0.3); M.use(s.leg).strut([0, y, top], [0, y, H - 0.2], 0.7, 0.5, 'tb'); if (n) for (const f of BOTH) M.strut([f * 1.2, y, top + 0.4], [f * 2.9, y, rope(t + f * 2.9) - 0.5], 0.2, 0.24); }
  if (n) { M.use(s.floor).run(-2.1, 2.1, -O, O, [top + 0.55, top + 0.62], [top + 0.55, top + 0.62], '').use(s.rail); for (const e of BOTH) M.sheet([e * 2.1, -O, top + 0.62], [e * 2.1, O, top + 0.62], [e * 2.1, O, top + 1.77], [e * 2.1, -O, top + 1.77], [[0, 0], [O * 2, 0], [O * 2, 1.15], [0, 1.15]]); }
  M.use(s.pole).strut([0, 0, H], [0, 0, H + 2.4], 0.14).use(s.beacon).turn([[0, 0], [0.26, 0.06], [0.26, 0.5], [0, 0.62]], n ? 8 : 4, { z: H + 2.4 }); M.pop();
}
/** The Manhattan terminal under its concrete deck: four thick columns, a platform at 18 feet with a finger beside each cabin, and the stairs. */
function terminal(M) {
  const s = tones(), n = M.near, z = 5.5, d = 0.55; M.use(s.conc); for (const x of [-1, 11.6]) for (const y of [-11.4, 11.4]) M.box(x - 0.51, y - 0.51, 0, x + 0.51, y + 0.51, 18.8, 'bt'); M.run(-3.6, 14.6, -13.4, 13.4, [18.1, 18.8], [18.1, 18.8], '');
  const slab = (x0, x1, y0, y1) => { M.use(s.floor).run(x0, x1, y0, y1, [z - d, z], [z - d, z], ''); }; slab(-3.6, 4.6, -13, 13); for (const [a, b] of [[-13, -6.5], [-2.3, 2.3], [6.5, 13]]) slab(4.6, 14.2, a, b);
  M.use(s.rail); const R = (x0, y0, x1, y1) => { const l = hypot(x1 - x0, y1 - y0); M.sheet([x0, y0, z], [x1, y1, z], [x1, y1, z + 1.15], [x0, y0, z + 1.15], [[0, 0], [l, 0], [l, 1.15], [0, 1.15]]); }; for (const e of BOTH) { R(-3.6, e * 13, 14.2, e * 13); R(14.2, e * 13, 14.2, e * 6.5); R(4.7, e * 6.5, 14.2, e * 6.5); R(4.7, e * 2.3, 14.2, e * 2.3); } R(14.2, -2.3, 14.2, 2.3);
  if (n) { M.use(s.conc); for (let i = 0; i < 32; i++) M.box(-12.6 + i * 0.28, -12.8, (i * z) / 32 - 0.12, -12.28 + i * 0.28, -10.2, ((i + 1) * z) / 32, ''); M.use(s.rail); for (const y of [-12.8, -10.2]) M.sheet([-12.6, y, 0.1], [-3.6, y, z], [-3.6, y, z + 1.1], [-12.6, y, 1.2], [[0, 0], [10.6, 0], [10.6, 1.1], [0, 1.1]]); M.use(s.glow); for (const y of [-9, 0, 9]) M.box(-2, y - 0.1, 18, 13, y + 0.1, 18.1, 't'); }
}
/** Platforms on the island, level with the floor of a cabin. */
function landing(M) { const s = tones(), z = rope(TRAM.ends[1]) - TRAM.hang; M.use(s.conc); for (const [a, b] of [[-11, -6.5], [-2.3, 2.3], [6.5, 11]]) { M.run(940, 950, a, b, [-0.1, z], [-0.1, z], ''); M.use(s.rail).sheet([940, a + 0.1, z], [940, b - 0.1, z], [940, b - 0.1, z + 1.15], [940, a + 0.1, z + 1.15], [[0, 0], [b - a, 0], [b - a, 1.15], [0, 1.15]]); M.use(s.conc); } }
const still = () => [[-13, 15, terminal, true], ...POSTS.map(([t, h]) => [t - 4, t + 4, (M) => tower(M, t, h), true]), [939, 950, landing, true]];
/** Two track ropes and the haul rope between them for every cabin. */
function lines(M) { const s = tones(), n = M.near, R = TRAM.rest; M.use(s.cable); for (const l of TRAM.lanes) for (const [o, r, dz] of [[-TRAM.gauge / 2, 0.027, 0], [TRAM.gauge / 2, 0.027, 0], [-TRAM.gauge / 2 + 0.5, 0.02, -0.5], [TRAM.gauge / 2 - 0.5, 0.02, -0.5]]) { const P = []; for (let i = 0; i + 1 < R.length; i++) { const k = [1, 4, n ? 26 : 13, n ? 26 : 13, 4, 1][i]; for (let j = i ? 1 : 0; j <= k; j++) { const t = lerp(R[i][0], R[i + 1][0], j / k); P.push([t, l + o, rope(t) + dz]); } } M.tube(P, r * (n ? 1.4 : 3.4), 3); } } // thicker from 90 m on: a rope thinner than a pixel would come and go
/** A cabin, its middle at x = 0, hanging from the ropes at z = 0. */
function car(M) {
  const s = tones(), n = M.near, F = -TRAM.hang, L = 3.65, W = 1.95, r = 0.5, z1 = F + 0.95, z2 = F + 2.93, z3 = F + 3.25; const ring = [-L + r, -W, L - r, -W, L, -W + r, L, W - r, L - r, W, -L + r, W, -L, W - r, -L, -W + r];
  M.use(s.red).walls(ring, F, z1); M.use(s.glass); for (let i = 0; i < 8; i++) { const j = ((i + 1) % 8) * 2, a = ring[i * 2], b = ring[i * 2 + 1], c = ring[j], d = ring[j + 1], l = hypot(c - a, d - b); if (l > 1) M.wall(a, b, c, d, z1, z2, { pitch: l / round(l / 1.46), storey: z2 - z1 }); else M.use(s.red).wall(a, b, c, d, z1, z2).use(s.glass); }
  M.use(s.red).walls(ring, z2, z3); M.use(s.roof).cap(ring, z3).use(s.dark).cap(ring, F, true); if (n) { M.sweep(ring, [[0, F + 0.02], [0.05, F + 0.05], [0.05, F + 0.2], [0, F + 0.24]], { closed: true }); M.use(s.roof).box(-1.5, -0.9, z3, 1.5, 0.9, z3 + 0.34).use(s.dark); for (const e of BOTH) M.box(-0.75, e * (W + 0.02) - 0.02, F + 0.1, 0.75, e * (W + 0.02) + 0.02, F + 0.14, ''); }
  // two arms up to the carriage, whose rollers run on the ropes
  M.use(s.roof); for (const e of BOTH) { const y = (e * TRAM.gauge) / 2; M.strut([0.9, e * 1.1, z3], [0.25, y * 0.93, -0.9], 0.24, 0.3).strut([-0.9, e * 1.1, z3], [-0.25, y * 0.93, -0.9], 0.24, 0.3); M.strut([-2.3, y, -0.28], [2.3, y, -0.28], 0.2, 0.34); if (n) { M.use(s.dark); for (let i = -3; i <= 3; i++) M.push(i * 0.66, y, 0.13, 0, 0, PI / 2).turn([[0, -0.07], [0.17, -0.07], [0.17, 0.07], [0, 0.07]], 8).pop(); M.use(s.roof); } } M.strut([0, -TRAM.gauge / 2, -0.9], [0, TRAM.gauge / 2, -0.9], 0.3, 0.36); if (n) for (const x of BOTH) M.strut([x * 0.6, -TRAM.gauge * 0.44, -2.6], [x * 0.6, TRAM.gauge * 0.44, -2.6], 0.14, 0.18);
  if (n) M.use(s.glow).box(-2.4, -0.16, z3 - 0.36, 2.4, 0.16, z3 - 0.33, '');
}
const build = (pieces, near, low) => { const q = new Strip(pieces, { smith: new Plain({ near, low }) }); return q; };

export function createTram({ low = false, now = () => Date.now() / 1000 } = {}) {
  const group = new THREE.Group(), NEAR = low ? 150 : 420, FAR = low ? 2200 : 4200; group.name = 'tram'; group.position.set(TRAM.a[0], TRAM.a[1], 0); group.rotation.z = TRAM.turn; group.visible = false;
  const wires = [[-3, 958, lines, false]], jobs = [['far', build(still(), false, low)], ['wireF', build(wires, false, low)], ['carF', build([[-4, 4, car]], false, low)], ['near', build(still(), true, low)], ['wireN', build(wires, true, low)], ['carN', build([[-4, 4, car]], true, low)]], got = {}, put = (g, n) => { const m = piece(g, low, `tram ${n}`); m.visible = false; group.add(m); return m; }; let lamp = null, solid = null;
  const at = (x, y) => { const dx = x - TRAM.a[0], dy = y - TRAM.a[1]; return [dx * TRAM.u[0] + dy * TRAM.u[1], dy * TRAM.u[0] - dx * TRAM.u[1]]; };
  const api = {
    group, get walls() { return solid; },
    /** True if it has built something. */
    update(x, y, ms) {
      const [t, o] = at(x, y), d = hypot(max(-t, 0, t - TRAM.L), o); group.visible = d < FAR; if (!group.visible) return false; let busy = false;
      if (ms > 0) for (const j of jobs) { const [name, strip] = j; if (got[name] || (/near|N$/.test(name) && d > NEAR + 250)) continue; busy = true; if (!strip.step(ms)) break; const g = strip.geo; got[name] = name.startsWith('car') ? TRAM.lanes.map(() => put(g, name)) : [put(g, name)]; if (name === 'far') { const L = []; for (const [q, h] of POSTS) L.push(q, 0, h + 2.7, 1.6, 1, 0.16, 0.1, 3); for (const y of [-9, 0, 9]) L.push(5, y, 17.8, 1.8, 1, 0.9, 0.74, 2.6); group.add((lamp = lamps(L, 'tram lamps'))); }
        if (name === 'near') { const [p, i] = strip.solid, I = []; strip.pieces.forEach((q, k) => { if (q[3]) for (let c = strip.cuts[k][2]; c < strip.cuts[k][3]; c += 3) if (min(p[i[c] * 3 + 2], p[i[c + 1] * 3 + 2], p[i[c + 2] * 3 + 2]) < 1.6) I.push(i[c], i[c + 1], i[c + 2]); }); solid = slice(p, I, [TRAM.a[0], TRAM.a[1], TRAM.turn]); } break; }
      const close = d < NEAR && got.near; if (got.far) got.far[0].visible = !close; if (got.near) { got.near[0].visible = !!close; got.near[0].userData.cast = 0b1111; } const thin = d < 90 && got.wireN; if (got.wireF) got.wireF[0].visible = !thin; if (got.wireN) got.wireN[0].visible = !!thin;
      const s = now(); for (let k = 0; k < 2; k++) { const q = cabin(k, s), l = TRAM.lanes[k], c = abs(t - q) < NEAR && d < NEAR && got.carN, z = rope(q); for (const [n, on] of [['carF', !c], ['carN', !!c]]) { const m = got[n]?.[k]; if (!m) continue; m.visible = on; m.position.set(q, l, z); m.rotation.set(sin(s * 0.9 + k * 2) * 0.006, sin(s * 0.61 + k) * 0.008, 0); } } return busy;
    },
    near(x, y, r) { if (!solid) return null; const [t, o] = at(x, y); return t > -14 - r && t < 951 + r && abs(o) < 14 + r ? solid : null; },
    dispose() { for (const m of [...group.children]) { m.removeFromParent(); m.geometry.dispose(); } },
  };
  return api;
}
/** For the tests and the workbench. */
export function tramModel(near = true, low = false) { const f = (P) => { const s = build(P, near, low); while (!s.step(1000)); return s; }; return { still: f(still()), lines: f([[-3, 958, lines]]), car: f([[-4, 4, car]]) }; }
