// The great bridges of the East River as one meets them on foot: towers, trusses, cables, anchorages and the viaducts that carry them over the streets.
// Their numbers stand in src/city/spans.js. Everything is built in the frame of the bridge (x along it, y across, z up) the first time somebody comes near; far away a light model with the same outline stands in.
import * as THREE from 'three';
import { BRIDGES, CROSSINGS, LANES, along, place, beside, tread, keep, LIFT, aloft } from '../../city/spans.js';
import { createCrossings } from './bridges/index.js';
import { createTram } from './bridges/tram.js';
import { laid, traveller } from './bridges/parts.js';
import { piecesB, towerB, lampsB } from './brooklyn.js';
import { piecesQ, towerQ, lampsQ, BENTS_Q } from './queensboro.js';
import { piecesW, towerW, BENTS_W } from './williamsburg.js';
import { lamps } from './lamps.js';
import { surface, rect } from './kit.js';
import { Smith, Strip, piece, rises, known } from './steel.js';
import { bridgeUp, bridgeDown } from '../levels/true.js';
import { hills } from '../../height.js';
import { slicing, press, sight } from './slice.js';
import { setCut } from '../gfx/cut.js';

const { hypot, abs, max, min, round, sin, cos, PI } = Math, lerp = (a, b, k) => a + (b - a) * k, BOTH = [-1, 1];

// ---------------------------------------------------------------- Manhattan Bridge
let paintM = null; function blue() {
  if (paintM) return paintM; const steel = (n, c, o = {}) => surface(`mb ${n}`, { kind: 'paint', c, rough: 0.66, relief: 0.5, soot: 0, rust: 0.16, ...o }), lace = (n, c, l, o = {}) => surface(`mb ${n}`, { kind: 'lace', c, rough: 0.7, relief: 0.3, soot: 0, rust: 0.1, lace: l, ...o });
  return (paintM = {
    plate: steel('plate', '#647681', { carve: ['rivets', 2.1, 0.17, 0.012], flood: [0.35, 36, 101] }), deep: steel('web', '#46565f', { rust: 0.3 }), brace: steel('brace', '#5a6b76', { carve: ['bolts', 0.17, 0.2, 0.01], flood: [0.35, 36, 101] }), truss: steel('truss', '#74817f', { carve: ['bolts', 0.15, 0.2, 0.01] }), under: steel('under', '#414f57', { rust: 0.34, carve: ['bolts', 0.2, 0.24, 0.01] }), green: steel('green', '#47706f', { rust: 0.06 }), cable: steel('cable', '#b3afa2', { rust: 0.05, rough: 0.6 }), band: steel('band', '#555d60'), girder: steel('girder', '#4e606a', { carve: ['girder', 1.8, 2.3, 0.4], rust: 0.24 }), post: steel('post', '#54656e', { carve: ['rivets', 0.8, 0.16, 0.012], rust: 0.26 }),
    side: lace('column side', '#5c6d77', [1.5, 1.7, 0.17, 0.42, 0, 0, 0, 0, 40]), sideS: lace('lacing', '#5c6d77', [1.1, 1.1, 0.12, 0.16, 0, 0, 0, 0, 1.4]), frieze: lace('frieze', '#5e6f78', [3, 3.6, 0.34, 0.12, 3, 0.4, 0, 0, 3.7]), web: lace('truss far', '#72807f', [11.2, 14.6, 0.62, 0.66, 11.2, 0.42, 0, 0, 7.3]), ropes: lace('suspenders', '#a9a89f', [0, 0, 0, 0, 5.6, 0.17, 0, 0, 90], { rust: 0 }), fence: lace('fence', '#4b636d', [0, 0, 0, 0.09, 1.4, 0.09, 0.3, 0.045, 2.3], { rust: 0.04 }), rail: lace('rail', '#36494e', [0, 0, 0, 0.09, 1.4, 0.09, 0.36, 0.05, 1.15], { rust: 0.06 }), ties: lace('ties', '#373531', [0, 0, 0, 0, 0.56, 0.36, 0, 0, 9], { rust: 0.3 }),
    road: surface('mb road', { kind: 'stone', c: '#4a4a49', layer: 3, relief: 0.8, soot: 0, rough: 0.95 }), walk: surface('mb walk', { kind: 'stone', c: '#8d8a83', layer: 3, relief: 0.7, soot: 0 }),
    pier: surface('mb pier', { tone: 0, kind: 'stone', c: '#8b7f70', block: [2.6, 0.9], jw: 0.02, vary: 0.12, soot: 0.5 }), stone: surface('mb stone', { kind: 'stone', c: '#94836c', block: [1.9, 0.86], jw: 0.016, vary: 0.13, soot: 0.75, relief: 1.2, layer: 3 }), dark: surface('mb stone inside', { kind: 'stone', c: '#8d8474', block: [1.6, 0.8], jw: 0.012, vary: 0.08, soot: 0.3, layer: 3 }), smooth: surface('mb stone smooth', { kind: 'stone', c: '#9b8a72', soot: 0.6, layer: 3 }), hole: surface('mb hole', { kind: 'stone', c: '#17191b', soot: 0, layer: 3 }), foot: surface('mb foot', { kind: 'stone', c: '#8f8b84', soot: 0.5, layer: 3 }),
  });
}
const COL = [-14.6, -6.1, 6.1, 14.6], DP = [[4.2, 4.9], [6.5, 4.15], [9.5, 3.6], [14, 3.2], [24, 2.85], [36, 2.55], [50, 2.3], [64, 2.1], [85.4, 1.8], [91, 1.75]], depth = (z) => { let i = 0; while (i < DP.length - 2 && z > DP[i + 1][0]) i++; const [a, b] = [DP[i], DP[i + 1]]; return lerp(a[1], b[1], max(0, min(1, (z - a[0]) / (b[0] - a[0])))); };
/** Pointed arch in a wall across the bridge: [o, z] from the left springing over the crown to the right one. */
const lancet = (w, z0, z1, n) => { const h = z1 - z0, R = (w * w + h * h) / (2 * w), a = Math.asin(min(1, h / R)), P = []; for (let i = 0; i <= n; i++) { const t = (a * i) / n; P.push([-(w - R + R * cos(t)), z0 + R * sin(t)]); } return [...P, ...P.slice(0, -1).reverse().map(([o, z]) => [-o, z])]; };
/** One of the two steel towers, its middle at x = 0. */
function towerM(M) {
  const S = blue(), n = M.near, W = 1.05, zs = n ? DP.map((q) => q[0]) : [4.2, 9.5, 36, 91];
  // the granite pier in the water
  const ring = (a, b) => rect(-a, -b, a, b); M.use(S.pier).walls(ring(9.6, 20.4), -3, 2.6); M.use(S.foot); if (n) M.sweep(ring(9.6, 20.4), [[0, 2.5], [0.5, 2.7], [0.5, 3.3], [0, 3.5]], { closed: true }); M.cap(ring(9.6, 20.4), 3.5); M.use(S.pier).walls(ring(6.6, 17.8), 3.4, 4.3); M.use(S.foot).cap(ring(6.6, 17.8), 4.3);
  if (n) for (const s of BOTH) { M.use(S.rail).sheet([-9.3, s * 20, 3.5], [9.3, s * 20, 3.5], [9.3, s * 20, 4.65], [-9.3, s * 20, 4.65], [[0, 0], [18.6, 0], [18.6, 1.15], [0, 1.15]]); M.sheet([s * 9.2, -20, 3.5], [s * 9.2, 20, 3.5], [s * 9.2, 20, 4.65], [s * 9.2, -20, 4.65], [[0, 0], [40, 0], [40, 1.15], [0, 1.15]]); }
  for (const y of COL) {
    for (let i = 0; i + 1 < zs.length; i++) { const z0 = zs[i], z1 = zs[i + 1], a = depth(z0), b = depth(z1), open = z0 >= 36 && n;
      M.use(S.plate); M.quad([a, y - W, z0], [a, y + W, z0], [b, y + W, z1], [b, y - W, z1], { uv: [[0, z0], [2.1, z0], [2.1, z1], [0, z1]] }); M.quad([-a, y + W, z0], [-a, y - W, z0], [-b, y - W, z1], [-b, y + W, z1], { uv: [[0, z0], [2.1, z0], [2.1, z1], [0, z1]] });
      for (const s of BOTH) { const Y = y + s * W, side = (x0, x1, X0, X1, yy) => (s > 0 ? M.quad([x1, yy, z0], [x0, yy, z0], [X0, yy, z1], [X1, yy, z1]) : M.quad([x0, yy, z0], [x1, yy, z0], [X1, yy, z1], [X0, yy, z1]));
        if (!open) { M.use(S.deep, n ? 1 : 0.85); if (n) { M.use(S.plate); side(-a, -a * 0.45, -b, -b * 0.45, Y); side(a * 0.45, a, b * 0.45, b, Y); M.use(S.deep, 0.75); side(-a * 0.45, a * 0.45, -b * 0.45, b * 0.45, Y - s * 0.25); } else side(-a, a, -b, b, Y); } else { M.use(S.side).sheet([-a, Y, z0], [a, Y, z0], [b, Y, z1], [-b, Y, z1], [[-a, z0], [a, z0], [b, z1], [-b, z1]]); for (const e of BOTH) { M.use(S.plate); side(min(e * a, e * (a - 0.42)), max(e * a, e * (a - 0.42)), min(e * b, e * (b - 0.42)), max(e * b, e * (b - 0.42)), Y + s * 0.01); } } }
      if (open) { M.use(S.deep, 0.4); M.quad([a, y, z0], [-a, y, z0], [-b, y, z1], [b, y, z1]).quad([-a, y, z0], [a, y, z0], [b, y, z1], [-b, y, z1]); }
    }
    if (n) { M.use(S.plate); for (const z of [11.5, 19.5, 27.5, 55, 62, 69, 76]) { const d = depth(z) + 0.05; M.box(-d, y - W - 0.05, z, d, y + W + 0.05, z + 0.8); } M.use(S.brace).box(-5.2, y - 1.5, 4.25, 5.2, y + 1.5, 5).box(-4.6, y - 1.25, 5, 4.6, y + 1.25, 5.8); } else M.use(S.brace).box(-5, y - 1.4, 4.25, 5, y + 1.4, 5.5);
    // neck ring, flaring head, and on the cornice the housing of the cable with its globe
    M.use(S.green); const d0 = 2.1; M.box(-d0 - 0.15, y - 1.35, 85, d0 + 0.15, y + 1.35, 85.9, ''); const head = n ? [[85.9, 0], [87.6, 0.18], [89.2, 0.62], [90.3, 1.2], [91.1, 1.9]] : [[85.9, 0], [89.2, 0.6], [91.1, 1.9]], wide = abs(y) > 10 ? 1.25 : 0.7;
    M.use(S.brace); for (let i = 0; i + 1 < head.length; i++) { const [z0, f] = head[i], [z1, g] = head[i + 1], A = rect(-1.8 - f, y - W - f * wide, 1.8 + f, y + W + f * wide), B = rect(-1.8 - g, y - W - g * wide, 1.8 + g, y + W + g * wide); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; M.quad([A[k * 2], A[k * 2 + 1], z0], [A[j * 2], A[j * 2 + 1], z0], [B[j * 2], B[j * 2 + 1], z1], [B[k * 2], B[k * 2 + 1], z1]); } }
    M.use(S.green); const H = n ? [[1.95, 93.2], [1.6, 93.7], [1.3, 94.4], [1.15, 95.3], [1.12, 96.1]] : [[1.95, 93.2], [1.15, 95.3], [1.12, 96.1]]; for (let i = 0; i + 1 < H.length; i++) { const A = rect(-H[i][0] * 1.25, y - H[i][0], H[i][0] * 1.25, y + H[i][0]), B = rect(-H[i + 1][0] * 1.25, y - H[i + 1][0], H[i + 1][0] * 1.25, y + H[i + 1][0]); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; M.quad([A[k * 2], A[k * 2 + 1], H[i][1]], [A[j * 2], A[j * 2 + 1], H[i][1]], [B[j * 2], B[j * 2 + 1], H[i + 1][1]], [B[k * 2], B[k * 2 + 1], H[i + 1][1]]); } }
    M.box(-1.75, y - 1.45, 96, 1.75, y + 1.45, 96.45, ''); if (n) for (const a of BOTH) for (const e of BOTH) M.turn([[0, -0.3], [0.28, 0], [0, 0.3]], 6, { x: a * 1.65, y: y + e * 1.35, z: 96.3 });
    M.use(S.green).turn(n ? [[0.95, 96.45], [0.62, 96.9], [0.5, 97.4], [0.62, 97.8], [0.45, 98]] : [[0.95, 96.45], [0.45, 97.8]], n ? 10 : 4, { y, smooth: true }).turn(n ? [[0.3, 97.9], [0.85, 98.25], [1.14, 98.9], [1.14, 99.4], [0.85, 100.1], [0.3, 100.5], [0, 101.3]] : [[0.4, 97.6], [1.14, 99.1], [0, 100.8]], n ? 12 : 5, { y, smooth: true });
  }
  // cornice round the whole top
  const top = rect(-3.4, -17.1, 3.4, 17.1); M.use(S.brace, 0.6).cap(top, 91.1, true); M.use(S.brace).sweep(top, [[0, 91.1], [0.3, 91.25], [0.3, 91.9], [0.75, 92.35], [0.75, 93], [0, 93.2]], { closed: true }).cap(top, 93.2); if (n) for (const s of BOTH) M.blocks(...(s < 0 ? [3.4, -17.1, 3.4, 17.1] : [-3.4, 17.1, -3.4, -17.1]), 91.9, 92.3, 0.62, 0.5, 1.9);
  // braces: a = plane of the front and the back
  const link = (y0, z0, y1, z1, w, h, tie) => { const x0 = depth(z0) - 0.35, x1 = depth(z1) - 0.35; for (const s of BOTH) M.strut([s * x0, y0, z0], [s * x1, y1, z1], h * 0.8, w, n ? '' : 'tb'); if (tie && n) { M.use(S.sideS); const c = [[0, 0], [hypot(y1 - y0, z1 - z0), 0], [hypot(y1 - y0, z1 - z0), x1 * 2], [0, x0 * 2]]; M.sheet([-x0, y0, z0], [-x1, y1, z1], [x1, y1, z1], [x0, y0, z0], c); M.use(S.brace); } };
  M.use(S.brace); const up = [51.4, 58.2, 65, 71.8, 78.6, 85.4], dn = [13.4, 19.7, 26, 32.6];
  for (const e of BOTH) for (const L of [up, dn]) for (let i = 0; i < L.length; i++) { const a = e * 7.15, b = e * 13.55, z = L[i]; if (!(L === up && (i === 5 || i === 0))) link(a, z, b, z, 0.75, 0.6, true); if (i + 1 === L.length) continue; link(a, z + 0.3, b, L[i + 1] - 0.3, 0.62, 0.5, true); link(b, z + 0.3, a, L[i + 1] - 0.3, 0.62, 0.5, false); if (n) for (const s of BOTH) { const zz = (z + L[i + 1]) / 2, x = s * (depth(zz) - 0.1); s > 0 ? M.quad([x, (a + b) / 2 - 0.8, zz - 0.8], [x, (a + b) / 2 + 0.8, zz - 0.8], [x, (a + b) / 2 + 0.8, zz + 0.8], [x, (a + b) / 2 - 0.8, zz + 0.8]) : M.quad([x, (a + b) / 2 + 0.8, zz - 0.8], [x, (a + b) / 2 - 0.8, zz - 0.8], [x, (a + b) / 2 - 0.8, zz + 0.8], [x, (a + b) / 2 + 0.8, zz + 0.8]); } }
  // curved haunches under the lowest struts
  for (const e of BOTH) { const P = []; for (let i = 0; i <= (n ? 6 : 3); i++) { const t = i / (n ? 6 : 3); P.push([e * lerp(7.15, 13.55, t), 13 - 3.4 * (2 * t - 1) ** 2]); } for (let i = 0; i + 1 < P.length; i++) link(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 0.5, 0.5, false); }
  // the frame at the head: two chords with crossed lacing, in front and behind
  for (const s of BOTH) { const x = s * 1.85; for (const z of [86.2, 90.4]) M.use(S.brace).strut([x, -14.6, z], [x, 14.6, z], 0.5, 0.6); M.use(S.frieze).sheet([x, -14.6, 86.45], [x, 14.6, 86.45], [x, 14.6, 90.15], [x, -14.6, 90.15], [[-14.6, 0], [14.6, 0], [14.6, 3.7], [-14.6, 3.7]]); }
  if (n) M.use(S.under, 0.6).run(-1.8, 1.8, -14, 14, [86, 86.05], [86, 86.05]);
  // the great arches of the middle bay, above the roadways and below
  for (const [z0, zs2, zc, foot] of [[51.4, 70.5, 83.4, 67.6], [11.4, 18.5, 31.6, 16.6]]) {
    const w = 5.05, t = 0.85, A = [[-w + t, z0], ...lancet(w - t, zs2, zc, n ? 9 : 4), [w - t, z0]], B = [[-w, z0], ...lancet(w, zs2, zc + 1.15, n ? 9 : 4), [w, z0]], x = 1.75; let u = 0;
    for (let i = 0; i + 1 < A.length; i++) { const l = hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]), d0 = min(x, depth(A[i][1]) - 0.1), p = (P, xx) => [xx, P[0], P[1]]; M.use(S.brace); M.quad(p(B[i], d0), p(A[i], d0), p(A[i + 1], d0), p(B[i + 1], d0)); M.quad(p(A[i], -d0), p(B[i], -d0), p(B[i + 1], -d0), p(A[i + 1], -d0)); if (n) M.use(S.sideS); else M.use(S.deep, 0.7); const uv = [[u, 0], [u + l, 0], [u + l, 3.5], [u, 3.5]]; n ? M.sheet(p(A[i], -d0), p(A[i + 1], -d0), p(A[i + 1], d0), p(A[i], d0), uv) : M.quad(p(A[i + 1], -d0), p(A[i], -d0), p(A[i], d0), p(A[i + 1], d0)); u += l; }
    M.use(S.green); if (n) for (const e of BOTH) M.box(-2, min(e * 3.95, e * 5.05), foot, 2, max(e * 3.95, e * 5.05), foot + 0.9, ''); M.use(S.brace); for (const e of BOTH) { link(e * 5.05, zc - 5.2, e * 2.6, zc + 1.6, 0.45, 0.4, false); link(e * 5.05, zc + 1.6, e * 2.5, zc - 1.2, 0.45, 0.4, false); }
  }
  for (const z of [33.4]) for (const s of BOTH) M.strut([s * 2.5, -14.6, z], [s * 2.5, 14.6, z], 0.6, 1.3);
  // the gallery over the roadways, on brackets round the legs
  for (const s of BOTH) { const x = s * 3.1; M.use(S.plate).strut([x, -16.6, 50.4], [x, 16.6, 50.4], 0.5, 1.7); M.use(S.brace).strut([s * 2.7, -16.9, 51.3], [s * 2.7, 16.9, 51.3], 1.6, 0.16); if (n) { M.use(S.rail); M.sheet([s * 3.45, -16.9, 51.4], [s * 3.45, 16.9, 51.4], [s * 3.45, 16.9, 52.55], [s * 3.45, -16.9, 52.55], [[0, 0], [33.8, 0], [33.8, 1.15], [0, 1.15]]); } M.use(S.brace).strut([-3.1, s * 16.6, 50.4], [3.1, s * 16.6, 50.4], 0.5, 1.7); if (n) for (const y of COL) for (const e of BOTH) M.strut([s * 2.35, y + e * 1.3, 48.6], [s * 3.1, y + e * 1.3, 49.7], 0.2, 0.3); }
  // where the paths swing round the legs: a curved bracket carries them, a hood stands over them
  for (const e of BOTH) { const P = n ? [[15.7, 25.6], [15.95, 28.4], [16.7, 31], [18, 33.2], [19.8, 34.9], [21, 35.7]] : [[15.7, 25.6], [16.7, 31], [21, 35.7]]; for (const x of [-1.7, 1.7]) for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; M.use(S.green).strut([x, e * a[0], a[1]], [x, e * b[0], b[1]], 0.4, 0.5); M.sheet([x, e * 15.65, a[1]], [x, e * 15.65, b[1]], [x, e * b[0], b[1]], [x, e * a[0], a[1]], [[0, 0], [0, 0], [0, 0], [0, 0]]); }
    M.use(S.under).run(-6.5, 6.5, min(e * 18, e * 21), max(e * 18, e * 21), [36.1, 37.7], [36.1, 37.7], ''); if (n) { M.use(S.fence); const y = e * 20.9; M.veil(-6.5, 6.5, y, [37.7, 40], [37.7, 40]); for (const x of [-6.5, 6.5]) M.sheet([x, e * 18, 37.7], [x, e * 21, 37.7], [x, e * 21, 40], [x, e * 18, 40], [[0, 0], [3, 0], [3, 2.3], [0, 2.3]]); }
    M.use(S.green); const N = n ? 10 : 5, c = e * 18.3, arc = (r, i) => [c + cos((PI * i) / N) * r, 39.9 + sin((PI * i) / N) * r]; for (let i = 0; i < N; i++) { const a = arc(1.85, i), b = arc(1.85, i + 1), A = arc(2.55, i), B = arc(2.55, i + 1); for (const s of BOTH) { const x = s * 1.5; s > 0 ? M.quad([x, ...a], [x, ...A], [x, ...B], [x, ...b]) : M.quad([x, ...A], [x, ...a], [x, ...b], [x, ...B]); } M.quad([1.5, ...A], [-1.5, ...A], [-1.5, ...B], [1.5, ...B]); M.quad([-1.5, ...a], [1.5, ...a], [1.5, ...b], [-1.5, ...b]); } if (n) M.turn([[0.5, 42.4], [0.75, 42.9], [0.4, 43.4], [0, 43.7]], 8, { y: c }); for (const s of BOTH) M.box(-1.4, c + s * 2.2 - 0.32, 37.7, 1.4, c + s * 2.2 + 0.32, 39.95, 'b'); }
}

/** One stretch of the hung deck, two panels long. k: number of its first node, u: drawings are measured in panels of 5.6 m. */
const LOWER = LANES.manhattan.w.filter((r) => !r[5]?.up), UPPER = LANES.manhattan.w.filter((r) => r[5]?.up);
function hungM(M, b, t0, t1, k, big) {
  const S = blue(), n = M.near, fine = n && !M.low, c0 = b.deck(t0), c1 = b.deck(t1), a = c0 - 1.3, z = c1 - 1.3, tm = (t0 + t1) / 2, m = b.deck(tm) - 1.3, U0 = c0 + 6.9, U1 = c1 + 6.9, P = 5.6, u0 = k * P, u1 = u0 + (big || 2) * P, at = (t) => b.deck(t) - 1.3;
  for (const o of b.cables) { const inner = abs(o) < 10;
    if (n) { M.use(S.truss, inner ? 0.75 : 1).strut([t0, o, a + 0.36], [t1, o, z + 0.36], 0.62, 0.72).strut([t0, o, a + 7.3], [t1, o, z + 7.3], 0.62, 0.72).strut([t0, o, a + 0.5], [tm, o, m + 7.1], 0.5, 0.46).strut([tm, o, m + 7.1], [t1, o, z + 0.5], 0.5, 0.46).strut([t0, o, a + 0.7], [t0, o, a + 7], 0.46, 0.36); if (abs(tm - 224) > 236 || abs(tm - 224) < 212) M.box(tm - 0.42, o - 0.36, m + 7.66, tm + 0.42, o + 0.36, m + 8.15); } else M.use(S.web, inner ? 0.75 : 1).veil(t0, t1, o, [a, a + 7.66], [z, z + 7.66], u0, u1);
    // ropes from the cable to every node, and the cable itself
    const h0 = b.cable(t0), h1 = b.cable(t1), hm = b.cable(tm); M.use(S.ropes); if (big) for (let i = 0; i < big; i += 2) { const p = lerp(t0, t1, i / big), q = lerp(t0, t1, (i + 2) / big); M.veil(p, q, o, [at(p) + 7.6, b.cable(p)], [at(q) + 7.6, b.cable(q)], lerp(u0, u1, i / big), lerp(u0, u1, (i + 2) / big)); } else { M.veil(t0, tm, o, [a + 7.6, h0], [m + 7.6, hm], u0, u0 + P); M.veil(tm, t1, o, [m + 7.6, hm], [z + 7.6, h1], u0 + P, u1); }
    M.use(S.cable); const pts = big ? Array.from({ length: big / 2 + 1 }, (_, i) => { const t = lerp(t0, t1, (i * 2) / big); return [t, o, b.cable(t)]; }) : [[t0, o, h0], [tm, o, hm], [t1, o, h1]]; M.tube(pts, n ? 0.3 : 0.34, n ? 6 : 3); if (fine) for (const [t, h, g] of [[t0, h0, hm - h0], [tm, hm, h1 - hm]]) { const l = hypot(tm - t0, g), e = [(tm - t0) / l * 0.35, g / l * 0.35]; M.use(S.band).tube([[t - e[0], o, h - e[1]], [t + e[0], o, h + e[1]]], 0.42, 4); } }
  // the two upper roadways, over the tracks
  for (const e of BOTH) { const A = min(e * 6.5, e * 14.3), B = max(e * 6.5, e * 14.3); laid(M, t0, t1, U0, U1, A, B, UPPER.filter((r) => r[1] * e > 0), [], false); M.use(S.under, 0.4).run(t0, t1, A, B, [U0 - 0.5, U0], [U1 - 0.5, U1], 't01'); if (fine) for (const o of [6.7, 14.95]) M.use(S.rail).veil(t0, t1, e * o, [U0 + 0.15, U0 + 1.3], [U1 + 0.15, U1 + 1.3], u0, u1); else M.use(S.rail).veil(t0, t1, e * 14.95, [U0 + 0.15, U0 + 1.3], [U1 + 0.15, U1 + 1.3], u0, u1, false); }
  // lower deck: roadway in the middle, tracks on open ties beside it, the paths outside the trusses
  laid(M, t0, t1, c0, c1, -5.3, 5.3, LOWER, n ? [[-5.2, 's'], [5.2, 's']] : [], false); M.use(S.under, 0.5).run(t0, t1, -5.3, 5.3, [c0 - 0.3, c0], [c1 - 0.3, c1], 't01');
  for (const e of BOTH) { const A = min(e * 6.5, e * 14.2), B = max(e * 6.5, e * 14.2); M.use(S.ties, 0.7).sheet([t0, A, c0], [t1, A, c1], [t1, B, c1], [t0, B, c0], [[u0, 0], [u1, 0], [u1, 7.7], [u0, 7.7]]); if (fine) for (const o of [8.1, 12.4]) for (const g of [-0.72, 0.72]) M.use(S.band, 0.8).strut([t0, e * o + g, c0 + 0.1], [t1, e * o + g, c1 + 0.1], 0.08, 0.16, 'b');
    const w0 = min(e * 15, e * 18.2), w1 = max(e * 15, e * 18.2); M.use(S.walk).run(t0, t1, w0, w1, [c0 - 0.3, c0], [c1 - 0.3, c1], 'blr01'); M.use(S.under, 0.6).run(t0, t1, w0, w1, [c0 - 0.3, c0], [c1 - 0.3, c1], 'tlr01'); M.use(S.green).strut([t0, e * 18.25, c0 - 0.2], [t1, e * 18.25, c1 - 0.2], 0.16, 0.75, n ? '' : e > 0 ? 'tbr' : 'tbl'); M.use(S.fence).veil(t0, t1, e * 18.2, [c0 + 0.1, c0 + 2.4], [c1 + 0.1, c1 + 2.4], u0, u1); if (fine) M.veil(t0, t1, e * 15.05, [c0 + 0.1, c0 + 1.9], [c1 + 0.1, c1 + 1.9], u0, u1); }
  // floor beams, brackets of the paths, stringers and the wind bracing one sees from below
  if (n) for (const [t, q] of [[t0, a], [tm, m]]) { M.use(S.under, 0.8).strut([t, -14.6, q + 0.45], [t, 14.6, q + 0.45], 0.32, 0.92, 't'); if (t === t0) M.strut([t, -14.6, q - 0.02], [t, 14.6, q - 0.02], 0.6, 0.06, 't'); for (const e of BOTH) M.strut([t, e * 14.8, q + 0.25], [t, e * 16.6, q + 0.72], 0.34, 0.6, 't').strut([t, e * 16.6, q + 0.74], [t, e * 18.2, q + 0.92], 0.34, 0.34, 't'); }
  else M.use(S.under, 0.55).run(t0, t1, -14.8, 14.8, [a + 0.3, a + 0.35], [z + 0.3, z + 0.35], 'tlr01');
  if (n) { M.use(S.under, 0.7); if (fine) for (const o of [-12.4, -8.1, 8.1, 12.4]) M.strut([t0, o, a + 0.85], [t1, o, z + 0.85], 0.3, 0.5, 't'); const f = (k / 2) & 1 ? 1 : -1; M.strut([t0, f * -14.3, a + 0.1], [t1, 0, z + 0.1], 0.5, 0.3, 't').strut([t0, f * 14.3, a + 0.1], [t1, 0, z + 0.1], 0.5, 0.3, 't'); }
}

/** The stone anchorage: its river face at x = 0, the land behind it at len. A street runs through it at arch. top: under side of the deck, up: its upper roadway. */
function anchorM(M, { len, arch, top, up }) {
  const S = blue(), n = M.near, Y = 25.2, o1 = { x: 0, w: 17.6, z0: 0, z1: 8, arch: 'round' }, wall = up + 1.1; M.use(S.stone);
  for (const s of BOTH) { // the two long sides with the vault of the street
    const A = s < 0 ? [0, -Y, len, -Y] : [len, Y, 0, Y], x = s < 0 ? arch : len - arch, c = arch + (s < 0 ? -9.4 : 9.4), d = arch - (s < 0 ? -9.4 : 9.4); M.use(S.stone).pierced(...A, 0, top, [{ ...o1, x, d: 1 }], { seg: n ? 24 : 12 }); if (n) M.use(S.smooth).surround(...A, { ...o1, x }, 0.9, 0.25, { seg: 24 });
    M.use(S.stone).pierced(c, s * (Y - 1), d, s * (Y - 1), 0, 17.4, [{ x: 9.4, w: 14, z0: 0, z1: 7, arch: 'round', d: Y - 1, rs: S.dark }], { seg: n ? 24 : 12 }); if (n) M.use(S.smooth).surround(c, s * (Y - 1), d, s * (Y - 1), { x: 9.4, w: 14, z0: 0, z1: 7, arch: 'round' }, 1, 0.2, { seg: 24 }); }
  if (n) for (const y of [-20.5, -12.3, -4.1, 4.1, 12.3, 20.5]) { // ribs of the vault
    const N = 16, P = [[-7, 0], ...Array.from({ length: N + 1 }, (_, i) => [-7 * cos((PI * i) / N), 7 + 7 * sin((PI * i) / N)]), [7, 0]], q = (p, k) => [arch + p[0] * k, p[1] < 7 ? p[1] : 7 + (p[1] - 7) * k]; M.use(S.smooth); for (let i = 0; i + 1 < P.length; i++) { const a = q(P[i], 1), b = q(P[i + 1], 1), A = q(P[i], 0.945), B = q(P[i + 1], 0.945); M.quad([A[0], y - 0.75, A[1]], [B[0], y - 0.75, B[1]], [B[0], y + 0.75, B[1]], [A[0], y + 0.75, A[1]]); M.quad([a[0], y - 0.75, a[1]], [b[0], y - 0.75, b[1]], [B[0], y - 0.75, B[1]], [A[0], y - 0.75, A[1]]).quad([b[0], y + 0.75, b[1]], [a[0], y + 0.75, a[1]], [A[0], y + 0.75, A[1]], [B[0], y + 0.75, B[1]]); } }
  // river face: doors and slits between four buttresses that sweep out like roots
  const slit = (x, z) => ({ x, w: 0.8, z0: z, z1: z + 2.2, arch: 'round', d: 0.5, fill: S.hole }); M.use(S.stone).pierced(0, Y, 0, -Y, 0, top, [{ x: Y, w: 3.6, z0: 0, z1: 4.4, arch: 'round', d: 1.2, fill: S.hole }, ...(n ? [-13, 0, 13].flatMap((o) => [slit(Y + o - 0.8, 25), slit(Y + o + 0.8, 25)]) : [])]).wall(len, -Y, len, Y, 0, top); if (n) M.use(S.smooth).surround(0, Y, 0, -Y, { x: Y, w: 3.6, z0: 0, z1: 4.4, arch: 'round' }, 0.7, 0.25);
  const N = n ? 9 : 4, out = (z) => -0.7 - 11 * (1 - z / 30) ** 1.9; for (const y of [-19.4, -6.9, 6.9, 19.4]) { const w = 2.8; M.use(S.stone); for (let i = 0; i < N; i++) { const z0 = 1.6 + (28.4 * i) / N, z1 = 1.6 + (28.4 * (i + 1)) / N, a = out(z0), b = out(z1), v = (x, z) => [x, z]; M.quad([a, y + w, z0], [a, y - w, z0], [b, y - w, z1], [b, y + w, z1], { uv: [[0, z0], [w * 2, z0], [w * 2, z1], [0, z1]] }); M.quad([a, y - w, z0], [0, y - w, z0], [0, y - w, z1], [b, y - w, z1], { uv: [v(a, z0), v(0, z0), v(0, z1), v(b, z1)] }); M.quad([0, y + w, z0], [a, y + w, z0], [b, y + w, z1], [0, y + w, z1], { uv: [v(0, z0), v(-a, z0), v(-b, z1), v(0, z1)] }); }
    M.use(S.smooth).quad([-0.7, y + w, 30], [-0.7, y - w, 30], [0, y - w, 30.6], [0, y + w, 30.6]); M.box(-13.4, y - 3.5, 0, 0, y + 3.5, 1.2).box(-12.6, y - 3.15, 1.2, 0, y + 3.15, 1.9); }
  if (n) M.use(S.smooth).sweep(rect(0, -Y, len, Y), [[0, 23.4], [0.3, 23.6], [0.3, 24.1], [0, 24.3]], { closed: true }); M.use(S.smooth).sweep(rect(0, -Y, len, Y), [[0, top - 1.4], [0.5, top - 0.9], [0.7, top - 0.5], [0.7, top], [0, top + 0.1]], { closed: true }).cap(rect(0, -Y, len, Y), top);
  // on both sides of the roadways a high stone wall, and at the river end of it an open hall of columns
  for (const s of BOTH) { const a = min(s * 19, s * Y), b = max(s * 19, s * Y), R = rect(0, a, len, b); M.use(S.stone).walls(R, top, wall); M.use(S.smooth).sweep(R, [[0, wall - 0.5], [0.4, wall - 0.3], [0.4, wall], [0, wall + 0.1]], { closed: true }).cap(R, wall + 0.05); const C = rect(1, a + 0.2, 16, b - 0.2); M.use(S.stone).walls(C, wall, wall + 1.2).cap(C, wall + 1.2);
    for (let i = 0; i < 6; i++) for (const y of [a + 0.9, b - 0.9]) { M.use(S.smooth); n && !M.low ? M.turn([[0.56, 0], [0.56, 0.22], [0.44, 0.36], [0.38, 5.4], [0.56, 5.75]], 8, { x: 1.9 + i * 2.64, y, z: wall + 1.2, smooth: true }).box(1.3 + i * 2.64, y - 0.6, wall + 6.95, 2.5 + i * 2.64, y + 0.6, wall + 7.2, 't') : M.box(1.5 + i * 2.64, y - 0.4, wall + 1.2, 2.3 + i * 2.64, y + 0.4, wall + 7.2, 'bt'); } M.use(S.smooth).sweep(C, [[0, wall + 7.2], [0, wall + 7.9], [0.55, wall + 8.3], [0.55, wall + 8.7], [0, wall + 8.8]], { closed: true }).cap(C, wall + 7.2, true).cap(C, wall + 8.8); if (n) M.balustrade(1.2, a + 0.4, 15.8, a + 0.4, wall + 8.8, 0.9, { pitch: M.low ? 1.6 : 0.8, t: 0.4 }).balustrade(15.8, b - 0.4, 1.2, b - 0.4, wall + 8.8, 0.9, { pitch: M.low ? 1.6 : 0.8, t: 0.4 }); }
}
/** A length of the approach: two levels of roadway on girders. o: { bare: inside the anchorage, wall: on solid ground } */
function wayM(M, b, t0, t1, { bare = false, wall = false } = {}) {
  const S = blue(), n = M.near, fine = n && !M.low, c0 = b.deck(t0), c1 = b.deck(t1), d0 = b.up(t0), d1 = b.up(t1), U0 = c0 + d0, U1 = c1 + d1, R = b.rails, shut = t0 >= R.to || t1 <= R.from, tm = (t0 + t1) / 2, cm = b.deck(tm);
  laid(M, t0, t1, c0, c1, -5.4, 5.4, LOWER, n ? [[-5.25, 'c'], [5.25, 'c']] : []); if (!bare && !wall) M.use(S.under, 0.5).run(t0, t1, -15, 15, [c0 - 0.32, c0], [c1 - 0.32, c1], 'tlr01');
  for (const e of BOTH) {
    const side = (o0, o1) => [min(e * o0, e * o1), max(e * o0, e * o1)]; if (!shut) { M.use(S.road, 0.6).run(t0, t1, ...side(5.4, 15), [c0, c0], [c1, c1], 'blr01'); if (n) { if (fine) for (const o of [8.1, 12.4]) for (const g of [-0.72, 0.72]) M.use(S.band, 0.8).strut([t0, e * o + g, c0 + 0.12], [t1, e * o + g, c1 + 0.12], 0.08, 0.16, 'b'); M.use(S.ties, 0.7).sheet([t0, side(6.6, 13.9)[0], c0 + 0.06], [t1, side(6.6, 13.9)[0], c1 + 0.06], [t1, side(6.6, 13.9)[1], c1 + 0.06], [t0, side(6.6, 13.9)[1], c0 + 0.06], [[t0, 0], [t1, 0], [t1, 7], [t0, 7]], true); } }
    const w = side(15, 18.2); M.use(S.walk).run(t0, t1, ...w, [c0 - 0.3, c0], [c1 - 0.3, c1], 'blr01'); if (!wall && !bare) M.use(S.under, 0.6).run(t0, t1, ...w, [c0 - 0.3, c0], [c1 - 0.3, c1], 'tlr01'); if (!bare) { M.use(S.fence).veil(t0, t1, e * (wall ? 18.05 : 18.2), [c0 + 0.1, c0 + 2.4], [c1 + 0.1, c1 + 2.4]); if (!wall) M.use(S.green).strut([t0, e * 18.25, c0 - 0.2], [t1, e * 18.25, c1 - 0.2], 0.16, 0.75, n ? '' : e > 0 ? 'tbr' : 'tbl'); if (fine) M.use(S.fence).veil(t0, t1, e * 15.05, [c0 + 0.1, c0 + 1.9], [c1 + 0.1, c1 + 1.9]); }
    // upper roadway: a deck on posts, or between closed walls where the tracks have gone below
    if (d0 + d1 > 0.1) { const u = side(6.2, 14.9); laid(M, t0, t1, U0, U1, ...u, UPPER.filter((r) => r[1] * e > 0), n ? [[e * 14.65, 'c']] : [], false); if (!shut) { M.use(S.under, 0.4).run(t0, t1, ...u, [U0 - 0.5, U0], [U1 - 0.5, U1], 'tlr01'); for (const o of n ? [6.3, 14.8] : [14.8]) { M.use(S.brace).strut([t0, e * o, U0 - 0.45], [t1, e * o, U1 - 0.45], 0.3, 1, n ? 't' : e > 0 ? 'tbr' : 'tbl'); M.use(S.post).strut([t0 + 0.3, e * o, c0], [t0 + 0.3, e * o, U0 - 0.9], 0.42); } } else for (const o of [6.2, 14.9]) for (const f of BOTH) { M.use(bare ? S.stone : S.plate); const y = e * o, q = f * e > 0; const a = [[t0, y, c0 - 0.3], [t1, y, c1 - 0.3], [t1, y, U1 + 0.2], [t0, y, U0 + 0.2]]; const z = q ? [a[1], a[0], a[3], a[2]] : a; M.quad(...z, { uv: [[q ? t1 : t0, 0], [q ? t0 : t1, 0], [q ? t0 : t1, d0], [q ? t1 : t0, d0]] }); }
      for (const o of fine ? [6.4, 14.8] : [14.8]) M.use(S.rail).veil(t0, t1, e * o, [U0 + 0.15, U0 + 1.3], [U1 + 0.15, U1 + 1.3]); }
    const g = R.to > t0 && R.to <= t1 ? 1 : R.from >= t0 && R.from < t1 ? -1 : 0; if (g) { const T = g > 0 ? R.to : R.from, c = b.deck(T), h = c + b.up(T) - 0.5; for (const o of [8.1, 12.4]) { const y = e * o, W = 1.95, a = [[T - g * 0.05, y + g * W, c], [T - g * 0.05, y - g * W, c], [T - g * 0.05, y - g * W, min(h, c + 4.3)], [T - g * 0.05, y + g * W, min(h, c + 4.3)]]; M.use(S.hole).quad(...a); } M.use(S.stone).run(T, T + g * 0.6, ...side(6.2, 14.9), [c, h], [c, h], g > 0 ? 'tblr1' : 'tblr'); }
    // girders that carry it
    if (!bare && !wall) { M.use(S.girder); for (const o of n ? [5.6, 14.9] : [14.9]) M.strut([t0, e * o, c0 - 1.1], [t1, e * o, c1 - 1.1], 0.36, 2.3, n ? 't' : e > 0 ? 'tbr' : 'tbl'); if (n) { M.use(S.under, 0.8); for (const [t, c] of [[t0, c0], [tm, cm]]) M.strut([t, e * 14.9, c - 0.5], [t, e * 18.2, c - 0.36], 0.3, 0.45, 't'); } }
    if (wall) { const y = e * 18.4, q = (z0, z1, Z0, Z1, yy, f) => { const a = [[t0, yy, z0], [t1, yy, Z0], [t1, yy, Z1], [t0, yy, z1]]; f > 0 ? M.quad(a[1], a[0], a[3], a[2], { uv: [[t1, Z0], [t0, z0], [t0, z1], [t1, Z1]] }) : M.quad(...a, { uv: [[t0, z0], [t1, Z0], [t1, Z1], [t0, z1]] }); }; M.use(S.stone); q(-0.1, c0 + 0.5, -0.1, c1 + 0.5, y, e); q(c0 - 0.1, c0 + 0.5, c1 - 0.1, c1 + 0.5, e * 17.95, -e); M.use(S.smooth).run(t0, t1, ...side(17.85, 18.5), [c0 + 0.45, c0 + 0.7], [c1 + 0.45, c1 + 0.7], n ? '01' : 'b01'); }
  }
  if (!bare && !wall && n) for (const [t, c] of [[t0 + 0.01, c0], [tm, cm]]) M.use(S.under, 0.8).strut([t, -14.8, c - 0.75], [t, 14.8, c - 0.75], 0.34, 0.85, 't');
}
/** Four columns across, with their cross beam. */
function bentM(M, b, t, skip = []) {
  const S = blue(), n = M.near, c = b.deck(t), top = c - 2.2; M.use(S.girder).strut([t, -15.6, top - 0.65], [t, 15.6, top - 0.65], 1, 1.3); const O = [-14.6, -5.9, 5.9, 14.6].filter((o) => !skip.includes(o));
  for (const o of O) { M.use(S.post).box(t - 0.42, o - 0.42, n ? 0.9 : 0, t + 0.42, o + 0.42, top - 1.3, 'bt'); if (n) { M.use(S.foot).box(t - 0.95, o - 0.95, -0.1, t + 0.95, o + 0.95, 0.75).use(S.post).box(t - 0.7, o - 0.7, 0.75, t + 0.7, o + 0.7, 0.95); M.use(S.brace); for (const e of BOTH) M.strut([t, o + e * 0.3, top - 3.4], [t, o + e * 2.1, top - 1.3], 0.4, 0.4, ''); } }
  if (top > 9) for (const e of BOTH) if (O.includes(e * 5.9) && O.includes(e * 14.6)) { const z0 = max(5.5, top * 0.42), z1 = top - 1.6; M.use(S.brace).strut([t, e * 6.2, z0], [t, e * 14.3, z0], 0.4, 0.5); M.strut([t, e * 6.2, z0], [t, e * 14.3, z1], 0.26, 0.42).strut([t, e * 14.3, z0], [t, e * 6.2, z1], 0.26, 0.42); }
}
// columns stand where no street runs (test/bridges.test.js looks after that); [t, columns left out]
const BENTS_M = [[-640, []], [-612, []], [-574, []], [-540, []], [-498, []], [-468, []], [-410, []], [-385, []], [-330, []], [-311, []], [742, []], [784, []], [812, [5.9]], [838, [-5.9]], [858, [-14.6]], [896, []], [955, []], [1010, [5.9, 14.6]]];
/** All pieces of the Manhattan Bridge, near or far. */
function piecesM(b, n) {
  const P = [], way = (t0, t1, step, o) => { const k = max(1, round((t1 - t0) / step)); for (let i = 0; i < k; i++) { const a = lerp(t0, t1, i / k), z = lerp(t0, t1, (i + 1) / k); P.push([a, z, (M) => { wayM(M, b, a, z, o); if (!o?.bare && !o?.wall) for (const [t, s] of BENTS_M) if (t >= a && t < z) bentM(M, b, t, s); }, true]); } }, S = n ? 11 : 44;
  const hung = (t0, t1, panels) => { const s = n ? 2 : 8, k = panels / s; for (let i = 0; i < k; i++) { const a = lerp(t0, t1, i / k), z = lerp(t0, t1, (i + 1) / k); P.push([a, z, (M) => hungM(M, b, a, z, i * s, n ? 0 : s), false]); } };
  const anchor = (t0, t1, x, turn, arch) => P.push([t0, t1, (M) => { M.push(x, 0, 0, turn); anchorM(M, { len: t1 - t0, arch, top: min(b.deck(t0), b.deck(t1)) - 1.4, up: b.deck(x) + b.up(x) }); M.pop(); const k = n ? 6 : 2; for (let i = 0; i < k; i++) wayM(M, b, lerp(t0, t1, i / k), lerp(t0, t1, (i + 1) / k), { bare: true }); M.use(blue().cable); for (const o of b.cables) M.tube([[x, o, b.cable(x)], [x + (turn ? -26 : 26), o, 31]], 0.3, n ? 7 : 3); }, true]);
  const front = (t, e) => (M) => { const c = b.deck(t); M.use(blue().stone).run(min(t, t + e * 0.8), max(t, t + e * 0.8), -18.4, 18.4, [-0.1, c - 0.3], [-0.1, c - 0.3], 'tblr' + (e > 0 ? '1' : '0')); };
  way(-727, -676, S, { wall: true }); P[P.length - 1][2] = ((f) => (M) => { f(M); front(-676, -1)(M); })(P[P.length - 1][2]); way(-676, -293, S); anchor(-293, -221, -221, PI, 20); hung(-221, 0, 40); hung(0, 448, 80); hung(448, 669, 40); anchor(669, 728, 669, 0, 18); way(728, 1086, S); way(1086, 1137, S, { wall: true }); const last = P.length - round(51 / S); P[last][2] = ((f) => (M) => { f(M); front(1086, 1)(M); })(P[last][2]); return P;
}
/** The lamps of a bridge at night, eight numbers each (see lamps.js), in the frame of the bridge: the string of lights on the outer cables, those over the roadways, and what else shines. */
function shine(b, { gap, every, reach, tone, more = [] }) {
  const L = [], end = b.anchor.map((a) => (a[0] < 0 ? a[1] : a[0])), n = round((end[1] - end[0]) / gap), out = max(...b.cables), up = (t) => b.deck(t) + (b.path ? 0 : b.up(t));
  for (let i = 1; i < n; i++) { const t = lerp(end[0], end[1], i / n); for (const e of BOTH) L.push(t, e * (out + 0.5), b.cable(t) + 0.7, 1.3, ...tone, 2.6); }
  for (let t = b.from + 25; t < b.to - 20; t += every) for (const e of BOTH) if (min(abs(t), abs(t - b.L)) > 12) L.push(t, e * reach, up(t) + 8.2, 1.7, 1, 0.8, 0.55, 3.2); return [...L, ...more];
}
/** Lamps over the footways of the Williamsburg Bridge. */
const walkLamps = (b) => { const L = []; for (const [a, z, o0, o1] of b.walks) if (z - a > 20) for (let t = a + 9; t < z; t += 18) L.push(t, (o0 + o1) / 2, tread(b, t) + 3.1, 0.9, 1, 0.84, 0.6, 2); return L; };
/** Where the towers stand. */
const stops = (b) => b.stops || [0, b.L];
const KINDS = { manhattan: { pieces: piecesM, tower: towerM, fold: (b) => b.anchor.map(([a, z]) => [rect(a, -25, z, 25)]), lamps: (b) => shine(b, { gap: 11.2, every: 38, reach: 13.4, tone: [0.82, 0.92, 1], more: [0, b.L].flatMap((t) => COL.flatMap((o) => [t, o, 100.4, 1.6, 1, 0.86, 0.62, 1.6])) }) }, brooklyn: { pieces: piecesB, tower: towerB, fold: (b) => b.anchor.map(([a, z]) => [rect(a, -18, z, 18)]), lamps: (b) => shine(b, { gap: 9, every: 42, reach: 12.2, tone: [1, 0.96, 0.88], more: lampsB(b, b.from, b.to).flatMap(([t, e]) => [t, e * 1.87, tread(b, t) + 3.2, 1.2, 1, 0.84, 0.6, 3]) }) }, queensboro: { pieces: piecesQ, tower: towerQ, fold: () => [[rect(-262, -15, -140, 15)]], lamps: lampsQ }, williamsburg: { pieces: piecesW, tower: towerW, fold: (b) => b.anchor.map(([a, z]) => [rect(a, -24, z, 24)]), lamps: (b) => shine(b, { gap: 12.2, every: 36, reach: 17.4, tone: [1, 0.95, 0.86], more: walkLamps(b) }) } };

/** Under each of the four hang one or two platforms of the maintenance crews, [place, half width, lowest steel under the deck there]. */
const CREWS = { manhattan: [[62, 18.4, 1.45]], brooklyn: [[74, 13.1, 1.7], [404, 13.1, 1.7]], queensboro: [[66, 14.9, 2.25], [786, 14.9, 2.25]], williamsburg: [[70, 18.2, 1.85], [418, 18.2, 1.85]] };
for (const [key, spots] of Object.entries(CREWS)) { const k = KINDS[key], own = k.pieces; k.pieces = (b, near) => { const P = own(b, near); if (near) for (const [t, half, d] of spots) { const p = P.find((q) => q[0] <= t && q[1] > t), f = p[2]; p[2] = (M) => { f(M); if (!M.low) traveller(M, t, half, b.deck(t) - d); }; } return P; }; }

// ---------------------------------------------------------------- around the walker
export function createBridges({ low = false } = {}) {
  const group = new THREE.Group(), WIN = low ? 95 : 175, TOWER = low ? 170 : 520, list = BRIDGES.filter((b) => KINDS[b.key]).map((b) => ({ b, kind: KINDS[b.key], far: null, near: null, view: null, win: [1, 0], solid: null })), q = [0, 0]; let own = 0, on = null; const others = createCrossings({ low }), tram = createTram({ low }), all = [...BRIDGES, ...CROSSINGS]; group.name = 'bridges'; group.add(others.group, tram.group);
  /** Lamps, eight numbers each, at their true height. */
  const high = (L, b) => { if (!b.high) return L; const p = []; for (let i = 0; i < L.length; i += 8) p.push(L[i], L[i + 1], L[i + 2]); bridgeUp(p, b, place); for (let i = 0; i < L.length; i += 8) L[i + 2] = p[(i / 8) * 3 + 2]; return L; };
  const stand = (e, m, t = 0) => { place(e.b, t, 0, q); m.position.set(q[0], q[1], 0); m.rotation.z = e.b.turn; group.add(m); return m; };
  /** What one bumps into on it, in short pieces. */
  function* wall({ b, near: N }) { const idx = []; for (let i = 0; i < N.pieces.length; i++) if (N.pieces[i][3]) { for (let k = N.cuts[i][2]; k < N.cuts[i][3]; k++) idx.push(N.solid[1][k]); yield; } const o = [0, 0]; place(b, 0, 0, o); return yield* slicing(bridgeDown(N.solid[0], (t, o, w) => place(b, t, o, w)), idx, [o[0], o[1], b.turn]); }
  /** null: not finished yet, it goes on in the next picture. */
  const tower = (e, near) => { if (!e.rising) { const M = new Smith({ near, low }); e.kind.tower(M, e.b); e.rising = M.closing(); return null; } const end = performance.now() + (low ? 5 : 4); let r; while (!(r = e.rising.next()).done) if (performance.now() > end) return null; e.rising = null; const g = r.value, high = !!e.b.high, at = (t) => { if (!high) return g; const G = g.clone(); bridgeUp(G.attributes.position.array, e.b, place, t); G.boundingSphere = null; return G; }, m = stops(e.b).map((t) => stand(e, piece(at(t), low, `bridge ${e.b.key} tower ${near ? 'near' : 'far'}`, high), t)); for (const v of m) v.visible = false; return { m, g, tris: g.index.count / 3 }; };
  function range(m, [a, b]) { m.geometry.setDrawRange(a, b - a); m.visible = b > a; }
  /** The far model leaves a gap in which the near one stands. */
  const core = (b) => b.ends || [b.anchor[0][0], b.anchor[1][1]]; // from afar the ramps are hidden behind houses: only what stands over the water is drawn
  function windowed(e, t, near, d = 0) {
    const F = e.far, V = e.view; if (!near) { if (e.win[0] <= e.win[1]) { e.win = [1, 0]; } range(V.a, d > 1100 ? F.span(...core(e.b)) : [0, F.geo.index.count]); V.b.visible = false; if (V.n) V.n.visible = false; return; }
    const in0 = F.cuts.filter((c) => c[1] > t - WIN && c[0] < t + WIN); if (!in0.length) return windowed(e, t, false, d); const t0 = in0[0][0], t1 = in0[in0.length - 1][1]; if (V.n.visible && e.win[0] === t0 && e.win[1] === t1) return; e.win = [t0, t1];
    range(V.a, [0, in0[0][2]]); range(V.b, [in0[in0.length - 1][3], F.geo.index.count]); range(V.n, e.near.span(t0 + 0.01, t1 - 0.01));
  }
  const walls = (e, x, y, r) => { if (!e.solid) return null; along(e.b, x, y, q); return abs(q[1]) < 34 + r && q[0] > e.b.from - r && q[0] < e.b.to + r ? e.solid : null; };
  const lane = (b, x, y) => { if (!beside(b, x, y)) return false; along(b, x, y, q); for (const w of b.walks) if (q[0] > w[0] && q[0] < w[1] && q[1] > w[2] - 0.3 && q[1] < w[3] + 0.3) return true; return false; };
  const api = {
    group, walls: 0,
    update(x, y) {
      let busy = false; for (const e of list) {
        const { b } = e; along(b, x, y, q); const t = q[0], o = q[1], d = hypot(max(b.from - t, 0, t - b.to), o);
        if (!e.view) { if (busy || (hills.on && !b.high)) continue; busy = true; if (!e.towers) { const w = tower(e, false); if (w) e.towers = [null, w]; continue; } e.far ||= new Strip(e.kind.pieces(b, false), { near: false, low, up: rises(b, place) }); if (!e.far.step(low ? 6 : 5)) continue; const G = e.far.geo, m = (g, n) => stand(e, piece(g, low, `bridge ${b.key} ${n}`, !!b.high)); e.view = { a: m(G, 'far'), b: m(e.far.twin(), 'far'), n: null }; stand(e, lamps(high(e.kind.lamps(b), b), `bridge ${b.key} lamps`, !!b.high)); for (const v of e.towers[1].m) v.visible = true; windowed(e, t, false); }
        if (d < WIN + 260 && !e.near && known(b, place, b.from, b.to)) e.near = new Strip(e.kind.pieces(b, true), { near: true, low, up: rises(b, place) });
        if (e.near && !e.view.n && !busy) { busy = true; if (e.near.step(low ? 5 : 4)) { const N = e.near, end = performance.now() + (low ? 5 : 4); let r; e.walling ||= wall(e); while (!(r = e.walling.next()).done) if (performance.now() > end) break; if (r.done) { e.walling = null; e.view.n = stand(e, piece(N.geo, low, `bridge ${b.key} near`, !!b.high)); e.view.n.userData.cast = 0b1111; e.view.n.visible = false; e.solid = r.value; N.solid = null; own++; setCut('bridge:' + b.key, e.kind.fold(b).map((r) => r.map((ring) => { const w = new Float32Array(ring.length); for (let i = 0; i < ring.length; i += 2) { place(b, ring[i], ring[i + 1], q); w[i] = q[0]; w[i + 1] = q[1]; } return w; }))); } } }
        windowed(e, t, !!e.view.n && d < WIN * (e.view.n.visible ? 1.1 : 1), d);
        for (let k = 0; k < e.towers[1].m.length; k++) { const dt = hypot(t - stops(b)[k], o), nearT = dt < TOWER * (e.towers[0]?.m[k].visible ? 1.06 : 1); if (nearT && !e.towers[0] && !busy) { busy = true; e.towers[0] = tower(e, true); } const n = nearT && !!e.towers[0]; if (e.towers[0]) e.towers[0].m[k].visible = n; e.towers[1].m[k].visible = !n; }
      }
      if (!busy) { const had = tram.walls; busy = tram.update(x, y, low ? 5 : 4); if (tram.walls !== had) own++; } else tram.update(x, y, 0); others.update(x, y, busy ? 0 : low ? 5 : 4); api.walls = own + others.news;
    },
    collide(p, r) { let hit = false; for (const e of list) { const s = walls(e, p[0], p[1], r); if (s && press(s.body, p, r)) hit = true; } others.near(p[0], p[1], r, (s) => { if (press(s.body, p, r)) hit = true; }); { const s = tram.near(p[0], p[1], r); if (s && press(s.body, p, r)) hit = true; } return hit; },
    clear(ax, ay, bx, by) { let f = 1; for (const e of list) { const s = walls(e, ax, ay, 12); if (s) f = min(f, sight(s.view, ax, ay, bx, by)); } others.near(ax, ay, 12, (s) => { f = min(f, sight(s.view, ax, ay, bx, by)); }); { const s = tram.near(ax, ay, 12); if (s) f = min(f, sight(s.view, ax, ay, bx, by)); } return f; },
    around(x, y, r, o) { for (const e of list) { const s = walls(e, x, y, r); if (s) o.push(s); } others.near(x, y, r, (s) => o.push(s)); { const s = tram.near(x, y, r); if (s) o.push(s); } return o; },
    /** Who walks up a path of a bridge stands on its deck and not on the street below. Takes the place of the street in `world` as long as that lasts. */
    raise(world) {
      const { height, collide, clear, things } = world, none = { posts: [], boxes: [], hang: [] };
      world.height = (x, y, z) => { on = null; for (const b of all) { if (!lane(b, x, y)) continue; const h = aloft(b, q[0], x, y) + (b.path ? b.up(q[0]) : 0) + 0.02; if (abs((z ?? 0) - h) > 1.3) continue; if (h > 0.6) on = b; return h; } return height(x, y, z); };
      world.collide = (p, r) => { if (!on) return collide(p, r); along(on, p[0], p[1], q); const [t, o] = q; if (!keep(on, q, r) || abs(q[1] - o) + abs(q[0] - t) < 1e-6) return false; place(on, q[0], q[1], p); return true; };
      world.clear = (...a) => (on ? 1 : clear(...a)); if (things) world.things = (...a) => (on ? none : things(...a));
    },
    get aloft() { return !!on; },
    stats() { let t = 0, n = 0; [...group.children, ...others.group.children, ...(tram.group.visible ? tram.group.children : [])].forEach((m) => { if (m.visible && m.geometry) { n++; const g = m.geometry; t += min(g.drawRange.count, g.index.count) / 3; } }); return { triangles: round(t), draws: n }; },
    dispose() { LIFT.on = false; for (const e of list) setCut('bridge:' + e.b.key, null); others.dispose(); tram.dispose(); for (const m of [...group.children]) { m.removeFromParent(); m.geometry?.dispose(); } },
  };
  return api;
}
/** For the tests: the pieces of one bridge without a page round them. */
export const model = (key, near = true, low = false) => { const b = BRIDGES.find((q) => q.key === key), s = new Strip(KINDS[key].pieces(b, near), { near, low }), M = new Smith({ near, low }); while (!s.step(50)); KINDS[key].tower(M, b); return { b, deck: s, tower: M.done() }; };
export const BENTS = { manhattan: BENTS_M, queensboro: BENTS_Q, williamsburg: BENTS_W.map((t) => [t, []]) };
