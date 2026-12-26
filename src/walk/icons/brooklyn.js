// The Brooklyn Bridge (1883): two granite towers with pairs of pointed arches, four cables with their fans of stays, low trusses beside six lanes, and between them,
// above the cars, the wooden promenade. Long arcades of stone lead up to it from City Hall and from Brooklyn. Frame as in bridges.js: x along the bridge, y across, z up.
import { surface, rect } from './kit.js';
import { laid } from './bridges/parts.js';
import { LANES } from '../../city/spans.js';

const { hypot, abs, max, min, round, PI } = Math, lerp = (a, b, k) => a + (b - a) * k, BOTH = [-1, 1];

let made = null; function tan() {
  if (made) return made; const steel = (n, c, o = {}) => surface(`bb ${n}`, { kind: 'paint', c, rough: 0.7, relief: 0.5, soot: 0, rust: 0.12, ...o }), lace = (n, c, l, o = {}) => surface(`bb ${n}`, { kind: 'lace', c, rough: 0.72, relief: 0.3, soot: 0, rust: 0.08, lace: l, ...o }), stone = (n, c, o) => surface(`bb ${n}`, { kind: 'stone', c, layer: 3, ...o }), T = '#75654f';
  return (made = {
    granite: stone('granite', '#94846c', { tone: 0, block: [2.1, 0.78], jw: 0.035, vary: 0.2, relief: 1.7, soot: 0.75, flood: [0.5, 31, 82] }), smooth: stone('dressed', '#9d8e76', { soot: 0.7, relief: 1.1, flood: [0.5, 31, 82] }), inner: stone('reveal', '#857762', { block: [1.8, 0.78], jw: 0.03, vary: 0.16, relief: 1.3, soot: 0.4 }), brick: surface('bb brick', { kind: 'brick', c: '#8d5b43', soot: 0.6, layer: 0 }), dark: stone('hole', '#1a1917', { soot: 0 }),
    truss: steel('truss', T, { carve: ['bolts', 0.16, 0.18, 0.01] }), bronze: steel('bronze', '#5e4a2c', { metal: 0.7, rough: 0.42, rust: 0, carve: ['rustic', 0.62, 0.085, 0.006] }), slats: steel('bench', '#4c4438', { rough: 0.8, rust: 0 }), under: steel('under', '#54483a', { rust: 0.3 }), cable: steel('cable', '#a39a86', { rust: 0.04, rough: 0.6 }), band: steel('band', '#7c705c'), girder: steel('girder', '#6a5b47', { carve: ['girder', 1.8, 1.9, 0.35], rust: 0.22 }), pole: steel('lamp post', '#3b3a34', { rust: 0.05 }),
    web: lace('web', T, [4.5, 5.1, 0.13, 0.3, 2.25, 0.2, 0, 0, 5.1]), high: lace('high web', T, [4.5, 6.5, 0.13, 0.3, 2.25, 0.2, 0, 0, 6.5]), ropes: lace('suspenders', '#8f8979', [0, 0, 0, 0, 2.25, 0.07, 0, 0, 90], { rust: 0 }), stay: lace('stays', '#8f8979', [0, 0, 0, 0, 0.5, 0.075, 0, 0, 200], { rust: 0 }), rail: lace('rail', '#64584a', [0, 0, 0, 0.06, 1.5, 0.06, 0.2, 0.024, 1.25], { rust: 0.05 }),
    road: stone('road', '#4a4a49', { relief: 0.8, soot: 0, rough: 0.95 }), wood: surface('bb planks', { kind: 'stone', c: '#7b7060', joint: '#1d1a16', layer: 14, rough: 0.95, relief: 1, vary: 0.17, soot: 0.12, block: [4.9, 0.14], jw: 0.013, carve: ['bolts', 1.225, 0.14, 0.012] }), slab: surface('bb slabs', { kind: 'stone', c: '#8f8b82', joint: '#4b4843', layer: 6, rough: 1, vary: 0.05, soot: 0.2, block: [3, 4.8], jw: 0.016 }), worn: surface('bb worn line', { kind: 'stone', c: '#aaa498', joint: '#1d1a16', layer: 14, rough: 0.95, relief: 1.6, vary: 0.2, soot: 0.5, block: [4.9, 0.14], jw: 0.013 }), line: surface('bb line', { kind: 'paint', c: '#b9b7ae', layer: 9, rough: 0.95 }), glow: surface('bb lamp', { kind: 'paint', c: '#f4ead2', layer: 4, rough: 0.4, flood: [9, 0, 400] }),
  });
}
const CAB = [-12.7, -3.75, 3.75, 12.7], PIERS = [[-20.75, -13.04], [-2.75, 2.75], [13.04, 20.75]], SILL = 32.6;

/** One granite tower, its middle at x = 0. */
export function towerB(M) {
  const S = tan(), n = M.near, X = 6.7, F = 8.6, ring = (a, b) => rect(-a, -b, a, b);
  // the foot in the water and the solid part under the roadways, with the two hollows between the piers
  M.use(S.granite).walls(ring(9.6, 21.9), -3, 5.2); M.use(S.smooth); if (n) M.sweep(ring(9.6, 21.9), [[0, 4.6], [0.35, 4.9], [0.35, 5.5], [-0.4, 6.3]], { closed: true }); M.cap(ring(9.6, 21.9), 5.2);
  M.use(S.granite).walls(ring(7.7, 20.6), 5.2, SILL); for (const s of BOTH) for (const [a, b] of PIERS) M.box(s > 0 ? 7.7 : -9, a - 0.15, 5.2, s > 0 ? 9 : -7.7, b + 0.15, SILL - 1.4, 'bt' + (s > 0 ? 'w' : 'e'));
  M.use(S.smooth); M.sweep(ring(9.05, 21), n ? [[-0.4, SILL - 2.6], [0, SILL - 1.9], [0.5, SILL - 1.5], [0.5, SILL - 0.7], [0, SILL - 0.4], [-0.5, SILL - 0.2]] : [[0, SILL - 1.9], [0.5, SILL - 1.3], [0, SILL - 0.2]], { closed: true }); M.cap(ring(9.2, 21.1), SILL - 0.2);
  // the wall with its two arches; the piers stand out in front of it like buttresses
  const op = (x) => ({ x, w: 10.29, z0: SILL - 0.2, z1: 59.4, arch: 'point', d: X, rs: S.inner }), half = 20.3, ops = [half - 7.9, half + 7.9].map(op); M.use(S.granite); M.pierced(X, -half, X, half, SILL - 0.2, 77, ops, { seg: n ? 20 : 8 }); M.pierced(-X, half, -X, -half, SILL - 0.2, 77, ops, { seg: n ? 20 : 8 });
  if (n) { M.use(S.smooth); for (const o of ops) { const q = { ...o, z0: 57 }; M.surround(X, -half, X, half, q, 1.15, 0.28, { seg: 20 }).surround(-X, half, -X, -half, q, 1.15, 0.28, { seg: 20 }); } } M.use(S.granite).wall(-X, -half, X, -half, SILL, 77).wall(X, half, -X, half, SILL, 77);
  for (const [a, b] of PIERS) for (const s of BOTH) { const x0 = s > 0 ? X : -F, x1 = s > 0 ? F : -X, skip = 'bt' + (s > 0 ? 'w' : 'e'); M.use(S.granite).box(x0, a, SILL - 0.2, x1, b, 75.4, skip); if (n) { const m = (a + b) / 2, w = (b - a) / 2; M.use(S.smooth); const R = s > 0 ? [[X, m - w], [F, m - w], [F, m + w], [X, m + w]] : [[-X, m + w], [-F, m + w], [-F, m - w], [-X, m - w]]; for (const z of [35.4, 58.2]) M.sweep(R, [[0, z], [0.22, z + 0.2], [0.22, z + 0.75], [0, z + 1.1]], {}); } }
  for (const s of BOTH) { M.use(S.granite).box(-F, s > 0 ? 20.3 : -20.75, SILL - 0.2, F, s > 0 ? 20.75 : -20.3, 75.4, 'bt' + (s > 0 ? 's' : 'n')); }
  // corbels, cornice and the block on top that hides the saddles
  M.use(S.smooth).sweep(ring(F, 20.75), n ? [[-0.1, 73.4], [0.35, 73.7], [0.35, 74.6], [0.1, 74.9], [0.1, 75.5], [0.55, 76.1], [0.55, 76.6], [1.25, 77.5], [1.25, 78.4], [1.55, 78.7], [1.55, 79.3], [0.3, 79.7]] : [[0, 73.4], [0.35, 74.4], [0.1, 75.4], [1.3, 77.5], [1.5, 79.2], [0.3, 79.7]], { closed: true }); M.cap(ring(F + 0.3, 21.05), 79.7);
  M.use(S.granite).walls(ring(7.4, 19.6), 79.7, 81.4); M.use(S.smooth); if (n) M.sweep(ring(7.4, 19.6), [[0, 81.3], [0.25, 81.45], [0.25, 81.8], [0, 81.9]], { closed: true }); M.cap(ring(7.4, 19.6), 81.8);
  if (n) for (const [a, b] of PIERS) for (const s of BOTH) for (let i = 0; i < 3; i++) M.box(s * (F + 0.45) - 0.5, lerp(a, b, (i + 0.5) / 3) - 0.5, 75.4, s * (F + 0.45) + 0.5, lerp(a, b, (i + 0.5) / 3) + 0.5, 77.3, 't');
  M.use(S.pole).tube([[0, 0, 81.8], [0, 0, 92.5]], 0.11, n ? 6 : 3); // the flagstaff
  // the promenade widens and goes round the middle pier
  const z = SILL + 0.8 + 5.5; M.use(S.wood).cap(rect(-15, -7.4, -8.6, 7.4), z).cap(rect(8.6, -7.4, 15, 7.4), z).cap(rect(-8.6, 2.75, 8.6, 7.4), z).cap(rect(-8.6, -7.4, 8.6, -2.75), z); M.use(S.under, 0.5).box(-15, -7.4, z - 0.4, 15, 7.4, z - 0.02, 't'); M.use(S.truss); for (const s of BOTH) M.strut([-15, s * 7.45, z - 0.3], [15, s * 7.45, z - 0.3], 0.2, 0.7);
  // bronze plates on the middle pier, each in a frame of dressed stone, and benches where the promenade widens
  if (n) for (const s of BOTH) { for (const [y, w, h] of [[-1.35, 0.95, 1.25], [1.35, 0.95, 1.25], [0, 0.62, 0.8]]) { const x = s * 8.6; M.use(S.smooth).box(min(x, x + s * 0.07), y - w / 2 - 0.09, z + 1.35 - 0.09, max(x, x + s * 0.07), y + w / 2 + 0.09, z + 1.35 + h + 0.09, s > 0 ? 'w' : 'e'); M.use(S.bronze).box(min(x, x + s * 0.11), y - w / 2, z + 1.35, max(x, x + s * 0.11), y + w / 2, z + 1.35 + h, s > 0 ? 'w' : 'e'); } for (const e of BOTH) bench(M, s * 12.4, e * 7.02, z, -e); }
  M.use(S.rail); for (const s of BOTH) M.sheet([-15, s * 7.35, z], [15, s * 7.35, z], [15, s * 7.35, z + 1.25], [-15, s * 7.35, z + 1.25], [[0, 0], [30, 0], [30, 1.25], [0, 1.25]]); for (const x of [-15, 15]) for (const s of BOTH) M.sheet([x, s * 2.35, z], [x, s * 7.35, z], [x, s * 7.35, z + 1.25], [x, s * 2.35, z + 1.25], [[0, 0], [5, 0], [5, 1.25], [0, 1.25]]);
}
/** Four of the stays that run from the top of a tower to the deck, on both sides of it: [reach along the bridge, ...]. */
const STAYS = Array.from({ length: 25 }, (_, i) => 6.8 + i * 4.8);

/** One stretch of the hung deck, four panels long. */
function hungB(M, b, t0, t1, u0, big) {
  const S = tan(), n = M.near, fine = n && !M.low, c0 = b.deck(t0), c1 = b.deck(t1), tm = (t0 + t1) / 2, cm = b.deck(tm), k = big || 1, u1 = u0 + 9 * k, up = b.up(0), steps = big ? big / 2 : 1;
  for (const o of CAB) { const inner = abs(o) < 8, h = inner ? 6.5 : 5.1, e = o > 0 ? 1 : -1, W = inner ? S.high : S.web, y = o - e * (inner ? 0.25 : 0);
    M.use(W, inner ? 0.8 : 1).veil(t0, t1, y, [c0 - 1.2, c0 - 1.2 + h], [c1 - 1.2, c1 - 1.2 + h], u0, u1); if (n) M.use(S.truss, inner ? 0.8 : 1).strut([t0, y, c0 - 1.05 + h], [t1, y, c1 - 1.05 + h], 0.42, 0.36, 'b').strut([t0, y, c0 - 1.1], [t1, y, c1 - 1.1], 0.42, 0.36, inner ? 'lr' : '');
    for (let i = 0; i < steps; i++) { const p = lerp(t0, t1, i / steps), q = lerp(t0, t1, (i + 1) / steps), a = b.deck(p) + h - 1.2, z = b.deck(q) + h - 1.2, A = max(a, b.cable(p)), Z = max(z, b.cable(q)); if (A - a > 0.4 || Z - z > 0.4) M.use(S.ropes).veil(p, q, o, [a, A], [z, Z], lerp(u0, u1, i / steps), lerp(u0, u1, (i + 1) / steps)); }
    M.use(S.cable).tube(Array.from({ length: steps + 1 }, (_, i) => { const t = lerp(t0, t1, i / steps); return [t, o, b.cable(t)]; }), n ? 0.23 : 0.3, n ? 7 : 3); if (fine) for (let i = 0; i < 4; i++) { const t = lerp(t0, t1, (i + 0.5) / 4); M.use(S.band).tube([[t - 0.17, o, b.cable(t - 0.17)], [t + 0.17, o, b.cable(t + 0.17)]], 0.3, 6); }
    for (const T of [0, b.L]) for (const r of STAYS) for (const s of BOTH) { const t = T + s * r; if (t <= t0 || t > t1) continue; const p = [t, o, b.deck(t) + h - 1.2], q = [T + s * 2, o, b.cable(T) - 0.6], L = hypot(q[0] - p[0], q[2] - p[2]), g = [-(q[2] - p[2]) / L * 0.25, (q[0] - p[0]) / L * 0.25], A = [p[0] - g[0], o, p[2] - g[1]], B = [p[0] + g[0], o, p[2] + g[1]], C = [q[0] + g[0], o, q[2] + g[1]], D = [q[0] - g[0], o, q[2] - g[1]]; M.use(S.stay).sheet(A, B, C, D, [[-0.25, 0], [0.25, 0], [0.25, L], [-0.25, L]]); } }
  for (const e of BOTH) { laid(M, t0, t1, c0, c1, min(e * 3.6, e * 12.5), max(e * 3.6, e * 12.5), LANES.brooklyn.w.filter((r) => r[1] * e > 0), n ? (e < 0 ? [[-12.45, 's'], [-3.7, 's']] : [[12.45, 's'], [6.2, 'c']]) : []);
    M.use(S.truss, 0.8); if (n) for (const t of [t0, tm]) M.strut([t, e * 3.6, b.deck(t) + 4.45], [t, e * 12.7, b.deck(t) + 3.95], 0.22, 0.32); }
  M.use(S.under, 0.6).run(t0, t1, -12.9, 12.9, [c0 - 0.5, c0 - 0.3], [c1 - 0.5, c1 - 0.3], 'tlr01'); if (n) { for (const t of fine ? [t0, lerp(t0, t1, 0.25), tm, lerp(t0, t1, 0.75)] : [t0, tm]) M.use(S.under, 0.8).strut([t, -13.1, b.deck(t) - 0.95], [t, 13.1, b.deck(t) - 0.95], 0.26, 0.9, 't'); if (fine) for (const o of [-10, -7, 7, 10]) M.strut([t0, o, c0 - 0.75], [t1, o, c1 - 0.75], 0.2, 0.5, 't'); }
  prom(M, b, t0, t1, u0, u1);
}
/** The promenade: boards along the bridge between two railings (concrete on the approaches), what is left of the line down the middle, lamps. */
function prom(M, b, t0, t1, u0 = t0, u1 = t1, ground = false) {
  for (const T of [0, b.L]) { if (t0 >= T - 15.01 && t1 <= T + 15.01) return; if (t0 < T - 15 && t1 > T - 15 && t1 <= T + 15) t1 = T - 15; else if (t0 >= T - 15 && t0 < T + 15 && t1 > T + 15) t0 = T + 15; else if (t0 < T - 15 && t1 > T + 15) { prom(M, b, t0, T - 15, u0, u0 + T - 15 - t0, ground); u0 = u1 - (t1 - T - 15); t0 = T + 15; } } // the towers have platforms of their own
  const S = tan(), n = M.near, fine = n && !M.low, c = (t) => b.deck(t) + b.up(t), a = c(t0), z = c(t1);
  M.use(ground ? S.slab : S.wood).run(t0, t1, -2.4, 2.4, [a - 0.25, a], [z - 0.25, z], 'blr01'); M.use(S.under, 0.6).run(t0, t1, -2.4, 2.4, [a - 0.25, a], [z - 0.25, z], 'tlr01'); if (fine) M.use(ground ? S.line : S.worn).run(t0, t1, -0.05, 0.05, [a, a + 0.006], [z, z + 0.006], 'blr01');
  if (n && !ground) for (let i = Math.ceil((t0 - 30) / 60.8); i * 60.8 + 30 < t1; i++) { const t = i * 60.8 + 30; bench(M, t, 2.02 * (i & 1 ? 1 : -1), c(t), i & 1 ? -1 : 1); }
  for (const e of BOTH) { M.use(S.rail).veil(t0, t1, e * 2.35, [a, a + 1.25], [z, z + 1.25], u0, u1); if (n) M.use(S.truss).strut([t0, e * 2.38, a - 0.22], [t1, e * 2.38, z - 0.22], 0.14, 0.5, 'b').strut([t0, e * 2.35, a + 1.27], [t1, e * 2.35, z + 1.27], 0.09, 0.07); if (fine && !ground) for (const t of [t0, (t0 + t1) / 2]) M.strut([t, e * 2.35, c(t) - 0.35], [t, e * 3.5, c(t) - 0.6], 0.14, 0.24); }
  if (n) for (const [t, e] of lampsB(b, t0, t1)) { const g = c(t), y = e * 2.62; M.use(S.pole).turn([[0.13, 0], [0.13, 0.5], [0.075, 0.62], [0.06, 3.5], [0.045, 3.6]], M.low ? 4 : 7, { x: t, y, z: g - 0.4, smooth: true }).strut([t, y, g + 3.1], [t, y - e * 0.75, g + 3.45], 0.05, 0.05); M.use(S.glow).turn([[0.03, 0], [0.17, 0.1], [0.2, 0.3], [0.12, 0.5], [0, 0.56]], M.low ? 5 : 8, { x: t, y: y - e * 0.75, z: g + 2.95, smooth: true }); }
}
/** A bench with its back to the railing: boards on iron legs. f: which way across one looks from it. */
function bench(M, t, o, z, f) {
  const S = tan(), low = M.low; M.use(S.slats); for (let i = 0; i < (low ? 1 : 4); i++) { const w = low ? 0.42 : 0.095, y = o + f * (low ? 0.2 : i * 0.108); M.box(t - 0.92, y - w / 2, z + 0.41, t + 0.92, y + w / 2, z + 0.45, 'b'); } for (let i = 0; i < (low ? 1 : 3); i++) M.box(t - 0.92, o - f * (0.06 + i * 0.03) - 0.02, z + (low ? 0.52 : 0.52 + i * 0.13), t + 0.92, o - f * (0.06 + i * 0.03) + 0.02, z + (low ? 0.88 : 0.62 + i * 0.13), '');
  M.use(S.pole); for (const s of low ? BOTH : [-1, 0, 1]) M.box(t + s * 0.82 - 0.03, min(o - f * 0.05, o + f * 0.38), z, t + s * 0.82 + 0.03, max(o - f * 0.05, o + f * 0.38), z + 0.41, 'tb').strut([t + s * 0.82, o - f * 0.04, z + 0.4], [t + s * 0.82, o - f * 0.14, z + 0.9], 0.05, 0.04);
}
/** Lamps along the promenade between t0 and t1: [t, side]. */
export const lampsB = (b, t0, t1) => { const o = [], G = 30.4; for (let i = Math.ceil((t0 - 15) / G); i * G + 15 < t1; i++) { const t = i * G + 15; if (t < b.from + 8 || t > b.to - 8) continue; o.push([t, 1], [t, -1]); } return o; };

/** Anchorage: a great block of granite, its river face at x = 0, the land behind it. */
function anchorB(M, { len, top }) {
  const S = tan(), n = M.near, Y = 18, R = rect(0, -Y, len, Y), bay = (x, w, z1) => ({ x, w, z0: 1.6, z1, arch: 'round', d: 0.9, fill: S.brick }); M.use(S.granite); const z = top - 3;
  for (const s of BOTH) { const A = s < 0 ? [0, -Y, len, -Y] : [len, Y, 0, Y], O = [0.2, 0.5, 0.8].map((k) => bay(len * k, 7, z * 0.62)); M.use(S.granite).pierced(...A, 0, z, O, { seg: n ? 16 : 8 }); if (n) { M.use(S.smooth); for (const o of O) M.surround(...A, o, 0.9, 0.22, { seg: 16 }); } }
  const O = [bay(Y - 8, 6, z * 0.55), bay(Y + 8, 6, z * 0.55)]; M.use(S.granite).pierced(0, Y, 0, -Y, 0, z, O, { seg: n ? 16 : 8 }).wall(len, -Y, len, Y, 0, z); if (n) { M.use(S.smooth); for (const o of O) M.surround(0, Y, 0, -Y, o, 0.9, 0.22, { seg: 16 }); }
  M.use(S.smooth); M.sweep(R, [[0, -0.1], [0.7, -0.1], [0.7, 1.4], [0, 1.9]], { closed: true }); if (n) M.sweep(R, [[0, z * 0.33], [0.2, z * 0.33 + 0.2], [0.2, z * 0.33 + 0.8], [0, z * 0.33 + 1]], { closed: true });
  M.sweep(R, [[0, z - 0.6], [0.5, z], [1, z + 0.7], [1, z + 1.4], [0, z + 1.7]], { closed: true }).cap(rect(-0.4, -Y - 0.4, len + 0.4, Y + 0.4), z + 1.7); for (const s of BOTH) { const a = min(s * 13.2, s * Y), c = max(s * 13.2, s * Y); M.use(S.granite).prism(rect(0, a, len, c), z + 1.7, top + 1.1, {}, S.smooth); }
}
/** A length of the approach. how: arch (an arcade), wall (solid), span (girders over a street), bare (on the anchorage). */
function wayB(M, b, t0, t1, how) {
  const S = tan(), n = M.near, fine = n && !M.low, c0 = b.deck(t0), c1 = b.deck(t1), Y = 13.1, tm = (t0 + t1) / 2, cm = b.deck(tm);
  for (const e of BOTH) { laid(M, t0, t1, c0, c1, min(e * 2.4, e * 12.6), max(e * 2.4, e * 12.6), LANES.brooklyn.w.filter((r) => r[1] * e > 0), n ? (e < 0 ? [[-3.5, 'c']] : [[3.4, 'c'], [6.2, 'c']]) : []);
    if (how === 'bare') continue;
    // parapet
    const p0 = min(e * 12.6, e * Y), p1 = max(e * 12.6, e * Y); M.use(how === 'span' ? S.girder : S.granite).run(t0, t1, p0, p1, [c0 - 0.6, c0 + 1.1], [c1 - 0.6, c1 + 1.1], '01'); M.use(S.smooth); if (how !== 'span') M.run(t0, t1, min(e * 12.45, e * 13.3), max(e * 12.45, e * 13.3), [c0 + 1.05, c0 + 1.35], [c1 + 1.05, c1 + 1.35], n ? '01' : 'b01'); if (n && how !== 'span') M.run(t0, t1, min(e * 13, e * 13.45), max(e * 13, e * 13.45), [c0 - 1.1, c0 - 0.6], [c1 - 1.1, c1 - 0.6], e > 0 ? 'r01' : 'l01');
    if (how === 'span') { M.use(S.girder).strut([t0, e * 12.9, c0 - 0.9], [t1, e * 12.9, c1 - 0.9], 0.4, 1.3); continue; }
    const A = e < 0 ? [t0, -Y, t1, -Y] : [t1, Y, t0, Y], z0 = e < 0 ? c0 : c1, z1 = e < 0 ? c1 : c0, low = min(c0, c1) - 0.6;
    if (how === 'arch') { const w = t1 - t0 - 3, r = w / 2, spring = max(1.2, low - 1.3 - r), rise = min(r, low - 1.3 - spring); M.use(S.granite).pierced(...A, 0, low, [{ x: (t1 - t0) / 2, w, z0: 0, z1: spring, arch: 'round', rise, d: Y, rs: S.brick }], { seg: n ? 16 : 7 }); if (n) M.use(S.smooth).surround(...A, { x: (t1 - t0) / 2, w, z0: 0, z1: spring, arch: 'round', rise }, 0.7, 0.18, { seg: 16 }); }
    else M.use(S.granite).wall(...A, -0.1, low);
    M.use(S.granite).quad([A[0], A[1], low], [A[2], A[3], low], [A[2], A[3], z1 - 0.55], [A[0], A[1], z0 - 0.55], { uv: [[0, low], [t1 - t0, low], [t1 - t0, z1], [0, z0]] }); }
  if (how === 'span') { M.use(S.under, 0.6).run(t0, t1, -12.9, 12.9, [c0 - 0.5, c0 - 0.3], [c1 - 0.5, c1 - 0.3], 'tlr01'); if (n) for (let i = 0; i < 2; i++) { const t = lerp(t0, t1, i / 2); M.use(S.under, 0.8).strut([t, -12.8, b.deck(t) - 0.95], [t, 12.8, b.deck(t) - 0.95], 0.3, 0.9, 't'); } }
  if (b.up((t0 + t1) / 2) > 0.3 && n) { M.use(S.truss); for (const e of BOTH) for (const t of [t0 + 0.2, tm]) if (b.up(t) > 0.8) M.strut([t, e * 2.2, b.deck(t)], [t, e * 2.2, b.deck(t) + b.up(t) - 0.2], 0.2); }
  if (abs(b.up(tm)) < 0.01) return; prom(M, b, t0, t1, t0, t1, true);
}
/** The end face of a stretch of masonry at t, seen from s. */
function faceB(M, b, t, s) { const S = tan(), c = b.deck(t) - 0.6, Y = 13.1; M.use(S.granite).wall(t, s > 0 ? -Y : Y, t, s > 0 ? Y : -Y, -0.1, c); }
/** What the approaches are made of, from the Manhattan end: [t0, t1, how]. Streets under them: Rose, Pearl, Front, the expressway, Prospect, Cadman Plaza East. */
export const WAY_B = [[-704, -622, 'wall'], [-622, -600, 'span'], [-600, -396, 'arch'], [-396, -346, 'span'], [-346, -322, 'arch'], [809, 834, 'arch'], [834, 884, 'span'], [884, 977, 'arch'], [977, 1024, 'span'], [1024, 1031, 'wall'], [1031, 1067, 'span'], [1067, 1104, 'wall']];
export function piecesB(b, n) {
  const P = [], hung = (t0, t1, k, u) => { const s = n ? 1 : 6; for (let i = 0; i < k; i += s) { const j = min(k, i + s), a = lerp(t0, t1, i / k), z = lerp(t0, t1, j / k); P.push([a, z, (M) => hungB(M, b, a, z, u + i * 9, n ? 0 : j - i), false]); } };
  const way = ([t0, t1, how]) => { const step = how === 'arch' ? 12.2 : n ? 10 : 50, k = max(1, round((t1 - t0) / step)); for (let i = 0; i < k; i++) { const a = lerp(t0, t1, i / k), z = lerp(t0, t1, (i + 1) / k); P.push([a, z, (M) => { wayB(M, b, a, z, how); if (how !== 'span') for (const [q, t, s] of [[!i, a, -1], [i === k - 1, z, 1]]) if (q && WAY_B.some((w) => w[2] === 'span' && (w[0] === t || w[1] === t))) faceB(M, b, t, s); }, true]); } };
  const anchor = ([t0, t1], x, turn) => P.push([t0, t1, (M) => { M.push(x, 0, 0, turn); anchorB(M, { len: t1 - t0, top: min(b.deck(t0), b.deck(t1)) }); M.pop(); const k = n ? 3 : 1; for (let i = 0; i < k; i++) wayB(M, b, lerp(t0, t1, i / k), lerp(t0, t1, (i + 1) / k), 'bare'); M.use(tan().cable); for (const o of CAB) M.tube([[x, o, b.cable(x)], [x + (turn ? -9 : 9), o, b.cable(x) - 3.5]], 0.23, n ? 7 : 3); }, true]);
  for (const w of WAY_B) if (w[1] < 0) way(w); anchor(b.anchor[0], b.anchor[0][1], PI); hung(-283, 0, 32, 0); hung(0, b.L, 54, 0); hung(b.L, 770, 32, 0); anchor(b.anchor[1], b.anchor[1][0], 0); for (const w of WAY_B) if (w[0] > 0) way(w); return P;
}
