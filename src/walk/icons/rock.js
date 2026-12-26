// Rockefeller Center on Fifth Avenue, 1933 to 1935: the International Building with Lee Lawrie's Atlas, the British Empire Building and La Maison Francaise with the Channel Gardens between them,
// and the sunken plaza with Prometheus, the flags and, in winter, the rink and the tree. Sizes: Landmarks Preservation Commission reports of 1985, published measures of the works of art; plans: city building footprints.
// One frame for all of them: origin on the sidewalk of Fifth Avenue in the middle between the two low buildings, x uptown, y towards Sixth Avenue, z up. Outside of a wall is on its right hand.
import * as THREE from 'three';
import { surface, sculpt, decal, letters, rect, grow, TAU, sunken } from './kit.js';
import { lamps } from './lamps.js';
import { year } from '../../year.js';

const { sin, cos, PI, hypot, max, min, round, abs } = Math, AT = [201.35, 2035.75, 1.07468], side = (r, i) => { const n = r.length / 2, j = (i + 1) % n; return [r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1]]; };
const world = (r) => { const c = cos(AT[2]), s = sin(AT[2]), o = []; for (let i = 0; i < r.length; i += 2) o.push(+(AT[0] + r[i] * c - r[i + 1] * s).toFixed(2), +(AT[1] + r[i] * s + r[i + 1] * c).toFixed(2)); return o; };
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
/** The tree stands from the middle of November to the middle of January, the ice lies from October to April. */
export const season = (d = year.date) => { const m = d.getMonth(), k = d.getDate(); return { tree: m === 11 || (m === 10 && k > 14) || (m === 0 && k < 16), ice: m > 8 || m < 4 }; };

/** Limestone with the center's grey aluminium spandrels, bronze shop fronts, gilded panels: the same for all houses. */
function stuff() {
  const L = { tone: 14, c: '#beb29a', layer: 3, relief: 0.6, rough: 0.9, soot: 0.3, joint: '#968c78', block: [1.5, 0.75], jw: 0.006 }, win = { strip: 1.5, d1: 0.24, n: 1, w: 1.5, h: 1.95, y0: 0.9, d: 0.16, my: 2, fw: 0.08, bw: 0.06, frame: '#3b3d3c', span: '#4b4a46', sm: 0.12, carve: ['reeds'], glass: '#5a666c', refl: 0.1, blind: 0.5, lit: 0.35 }, F = [0.34, 0, 26];
  return {
    wall: surface('rf wall', { ...L, win }), low: surface('rf low wall', { ...L, win: { ...win, strip: 1.7, w: 1.7 }, flood: F }), stone: surface('rf stone', { ...L, flood: F }), high: surface('rf stone above', L), plain: surface('rf plain', { ...L, block: [0, 0], jw: 0, flood: F }), rel: surface('rf relief', { ...L, block: [0, 0], jw: 0, carve: ['scales', 1.1, 1.3, 0.09], flood: F }),
    roof: surface('rf roof', { tone: 45 }), green: surface('rf green', { tone: 0, c: '#3c4a2c', layer: 6, soot: 0, relief: 1.6, rough: 0.95 }), gold: surface('rf gilt', { kind: 'paint', c: '#c9973a', metal: 0.8, rough: 0.34, flood: [0.8, 0, 14], tint: '#fff0cc' }), bronze: surface('rf bronze', { kind: 'paint', c: '#4b3f2d', metal: 0.55, rough: 0.5 }), patina: surface('rf patina', { kind: 'paint', c: '#4d5a4a', metal: 0.55, rough: 0.5, flood: [1.1, 0, 16], tint: '#fff0d8' }),
    shop: surface('rf shop', { kind: 'paint', c: '#8a7443', metal: 0.75, rough: 0.35, win: { shop: 1, w: 60, h: 60, y0: 0, d: 0, mx: 2, my: 2, fw: 0.1, bw: 0.06, frame: '#957e49', fm: 0.75, glass: '#66716f', refl: 0.06, blind: 0, lit: 1, room: 3.2 } }), hall: surface('rf hall', { kind: 'paint', c: '#8a7443', metal: 0.75, rough: 0.35, win: { w: 60, h: 60, y0: 0, d: 0, mx: 3, my: 7, fw: 0.09, bw: 0.06, frame: '#957e49', fm: 0.75, glass: '#b08c4c', refl: 0.06, blind: 0, lit: 1, room: 7 } }),
    granite: surface('rf granite', { tone: 14, kind: 'stone', c: '#6e665d', joint: '#48423b', block: [1.6, 0.8], jw: 0.005, rough: 0.5, relief: 0.25, soot: 0.15 }), text: surface('rf letters', { kind: 'decal', c: '#d5b160', metal: 0.8, rough: 0.35, glow: [0.35, 0] }), carved: surface('rf carved letters', { kind: 'decal', c: '#5d5444', rough: 0.9 }),
  };
}
const SERIF = '600 90px "Optima", "Gill Sans", "Trebuchet MS", sans-serif', word = (M, id, t, x, y, z, w, h) => M.use(id).picture(x - w / 2, y, z, w, h, decal('rf ' + t, min(1016, round((w / h) * 46)), 46, letters(t, SERIF, '#ffffff', 4)));
/** One storey block after another: walls with their run of windows, a plain band under the edge, the roof with its parapet. */
function tier(M, S, r, a, b, { id = S.wall, p = 2.95, H = 3.6, skip = [], band = 2.0, roof = S.roof } = {}) {
  for (let i = 0; i < r.length / 2; i++) { if (skip.includes(i)) continue; const q = side(r, i), l = hypot(q[2] - q[0], q[3] - q[1]), st = id === S.low ? S.stone : S.high; M.use(l < 3 ? st : id).wall(...q, a, b - band, { n: l < 3 ? 0 : max(1, round((l - 0.8) / p)), storey: H, fit: true, margin: 0.4 }); M.use(st).wall(...q, b - band, b); } M.use(id === S.low ? S.plain : S.high).terrace(r, b, { roof, inner: S.high, h: 1.3, cope: 0.05 });
}
/** Ground floor of a street front: tall bronze shop windows between limestone piers. ops: middle and width of every opening. */
function shops(M, S, q, z1, ops, top = 5.4) { M.use(S.stone).pierced(...q, 0, z1, ops.map(([x, w, h = top]) => ({ x, w, z0: 0, z1: h, d: 0.45, fill: h > 9 ? S.hall : S.shop, B: [w, h], rs: S.plain }))); if (M.near) { const l = hypot(q[2] - q[0], q[3] - q[1]); M.in(q[0], q[1], 0, Math.atan2(q[3] - q[1], q[2] - q[0]), () => { for (const [x, w, h = top] of ops) { if (h > 9) continue; M.use(S.granite).box(x - w / 2, 0.05, 0, x + w / 2, 0.45, 0.45, 'bn'); M.use(S.bronze).box(x - w / 2, 0.12, 3.35, x + w / 2, 0.45, 3.75, 'n'); } void l; }); } }
const evenly = (l, n, w, m = 0) => Array.from({ length: n }, (_, i) => [m + ((i + 0.5) * (l - 2 * m)) / n, w]);

// ---------------------------------------------------------------- the International Building, 630 Fifth Avenue: 156 m, 41 floors, two low wings round a forecourt
function intl(M) {
  const n = M.near, S = stuff();
  // the two wings on the avenue, seven floors, with roof gardens
  for (const s of [-1, 1]) {
    const X = (x) => 81 + s * (x - 81), R = (a, b, c, d) => (s > 0 ? rect(a, b, c, d) : rect(X(c), b, X(a), d)), out = R(89.6, -1.4, 109.8, 60), f = s > 0 ? 0 : 0, up = R(92.7, -1.4, 107.4, 60);
    const e = [...side(out, 0)], w = e[2] - e[0]; shops(M, S, side(out, 0), 7.2, [[w / 2, 3.6, 5.6], [w / 2 - 5.6, 5.2], [w / 2 + 5.6, 5.2]]); const inn = s > 0 ? 3 : 1, far = s > 0 ? 1 : 3; void f;
    for (const k of [inn, far]) { const q = side(out, k), l = 61.4, court = k === inn ? (s > 0 ? [l - 12.2, l] : [0, 12.2]) : [0, l], a = court[0], b = court[1], P = (t) => [q[0] + ((q[2] - q[0]) * t) / l, q[1] + ((q[3] - q[1]) * t) / l]; const m = max(1, round((b - a) / 6)); shops(M, S, [...P(a), ...P(b)], 7.2, evenly(b - a, m, (b - a) / m - 1.6)); if (k === inn) { const c = s > 0 ? [0, l - 12.2] : [12.2, l]; M.use(S.high).wall(...P(c[0]), ...P(c[1]), 0, 7.2); } } M.use(S.stone).wall(...side(out, 2), 0, 7.2);
    tier(M, S, out, 7.2, 20.4, { id: S.low, H: 3.5, roof: S.green }); tier(M, S, up, 20, 25, { id: S.low, H: 3.4, band: 1.4, roof: S.green });
    if (n) M.in((out[0] + out[2]) / 2, -1.4, 0, 0, () => { M.use(S.gold).box(-1.75, -0.22, 6.0, 1.75, 0, 9.6, 'n'); M.use(S.gold).figure(sculpt([['egg', -0.6, -0.3, 8.0, 0.42, 0.22, 1.0], ['egg', -0.6, -0.34, 9.1, 0.2, 0.18, 0.24], ['egg', 0.6, -0.3, 7.8, 0.42, 0.22, 1.0], ['egg', 0.6, -0.34, 8.9, 0.2, 0.18, 0.24], ['rod', -0.4, -0.35, 8.4, 0.4, -0.35, 8.7, 0.13, 0.1], ['rod', -0.8, -0.3, 7.2, -1.1, -0.3, 6.3, 0.18, 0.12], ['rod', 0.8, -0.3, 7.0, 1.2, -0.3, 6.3, 0.18, 0.12]], { n: 22, k: 0.12 })); });
    // the blocks behind them that climb to the tower
    tier(M, S, R(92.8, 28.8, 102, 68.7), 24, 29, { H: 3.4, band: 1.4 }); if (s > 0) tier(M, S, R(98.9, 60, 109.8, 93.8), 0, 12); else tier(M, S, rect(55, 60, 69, 69), 0, 24.6); tier(M, S, R(98.9, 68.7, 103.3, 93.8), 11, 35); tier(M, S, R(92.8, 35.9, 98.7, 42.2), 28, 60); tier(M, S, R(92.8, 42.2, 98.8, 48.4), 28, 110); tier(M, S, R(93.2, 48.4, 99, 93.9), 10, 145);
  }
  // the tower, narrow side to the avenue
  tier(M, S, rect(69.6, 21.7, 93, 94), 17, 156, { H: 3.62, p: 2.9, band: 3.2 }); M.use(S.high).box(74, 30, 154, 88.6, 82, 159.5, 'b');
  // the entrance: four pillars of limestone 14 m high in front of a glass wall and a hall of green marble and copper leaf
  { const x0 = 72.3, x1 = 89.7, y = 10.8, zt = 15.4; M.use(S.stone).pierced(x0, y, x1, y, 0, 17.2, evenly(x1 - x0, 5, 2.35, 0.55).map(([x, w]) => ({ x, w, z0: 0, z1: zt, d: 1.7, fill: S.hall, B: [w, zt], rs: S.plain }))); M.use(S.plain).terrace(rect(x0, y, x1, 21.8), 17.2, { roof: S.green, h: 0.9 }); word(M, S.carved, 'INTERNATIONAL BUILDING', 81, y - 0.03, 15.8, 10.5, 0.75); }
  if (n) M.use(S.granite).steps(72.4, 89.4, 1.6, 0.32, 2, 0.4, 0.16);
  atlas(M, S);
}
/** Atlas, 1937, by Lee Lawrie and Rene Chambellan: a bronze man of 4.6 m who carries the rings of the sky on a beam across his shoulders; with its granite foot 13.7 m high. */
function atlas(M, S) {
  const n = M.near, x = 81, y = 4.6; M.push(x, y, 0); M.use(S.granite).box(-2.3, -2.3, 0, 2.3, 2.3, 0.6, 'b').box(-1.35, -1.35, 0.6, 1.35, 1.35, 3.0, 'b'); M.use(S.patina);
  if (n) M.figure(sculpt([ // he steps forward on his left leg, back bent, both arms out along the beam
    ['rod', 0.42, -0.75, 3.1, 0.5, -0.85, 4.5, 0.2, 0.31], ['rod', 0.5, -0.85, 4.5, 0.2, 0.0, 5.55, 0.32, 0.42], ['egg', 0.42, -0.95, 3.08, 0.2, 0.42, 0.13], ['rod', -0.45, 0.95, 3.1, -0.42, 0.7, 4.3, 0.18, 0.28], ['rod', -0.42, 0.7, 4.3, -0.2, 0.05, 5.5, 0.3, 0.42], ['egg', -0.45, 0.8, 3.08, 0.2, 0.38, 0.13],
    ['egg', 0, 0.05, 5.6, 0.55, 0.42, 0.42], ['egg', 0, -0.1, 6.25, 0.56, 0.4, 0.62], ['egg', 0, -0.25, 6.95, 0.86, 0.46, 0.56], ['egg', 0.36, -0.5, 6.98, 0.36, 0.2, 0.3], ['egg', -0.36, -0.5, 6.98, 0.36, 0.2, 0.3], ['egg', 0, -0.78, 7.45, 0.27, 0.32, 0.36], ['egg', 0, -0.62, 7.68, 0.3, 0.32, 0.22],
    ['rod', 0.75, -0.2, 7.2, 1.55, -0.15, 6.95, 0.27, 0.22], ['rod', 1.55, -0.15, 6.95, 2.05, -0.1, 7.85, 0.21, 0.15], ['rod', -0.75, -0.2, 7.2, -1.6, -0.15, 7.15, 0.27, 0.22], ['rod', -1.6, -0.15, 7.15, -2.1, -0.1, 8.0, 0.21, 0.15]], { n: 44, k: 0.16 })); else M.box(-0.6, -0.4, 3, 0.6, 0.4, 7.6, 'b');
  const c = 10.3, R = 3.2, ring = (r, w, t, tilt, turn, seg) => { const g = n ? seg : 14; M.push(0, 0, c, turn, 0, tilt); for (let i = 0; i < g; i++) { const a = (i / g) * TAU, b = ((i + 1) / g) * TAU, p = (q, u, z) => [cos(q) * u, sin(q) * u, z]; M.quad(p(a, r + t, -w), p(b, r + t, -w), p(b, r + t, w), p(a, r + t, w)); M.quad(p(b, r, -w), p(a, r, -w), p(a, r, w), p(b, r, w)); if (n) M.quad(p(a, r, w), p(a, r + t, w), p(b, r + t, w), p(b, r, w)).quad(p(a, r + t, -w), p(a, r, -w), p(b, r, -w), p(b, r + t, -w)); } M.pop(); };
  ring(R, 0.36, 0.1, 0.62, 0.5, 40); ring(R - 0.14, 0.12, 0.1, 0.62 + 0.41, 0.5, 40); ring(R + 0.12, 0.12, 0.12, PI / 2, 0.35, 40); if (n) ring(R - 0.05, 0.08, 0.1, PI / 2, 0.35 + PI / 2, 36);
  // the beam: two curved arms from hand to hand behind his neck, holding the rings
  const arc = (k) => Array.from({ length: n ? 13 : 5 }, (_, i, A) => { const t = (i / ((n ? 13 : 5) - 1)) * 2 - 1; return [t * 3.15, k + 0.1, 7.55 + t * t * 2.5]; }); for (const k of [-0.16, 0.16]) M.tube(arc(k), 0.15, n ? 6 : 4); if (n) M.tube([[-0.9, 1.5, c - 3.1], [0, 0, c], [0.9, -1.5, c + 3.1]], 0.05, 5);
  M.pop();
}

// ---------------------------------------------------------------- the two low houses, six floors on the avenue, and nine behind: mirror images of each other
function low(M, s) {
  const n = M.near, S = stuff(), X = (x) => s * x, R = (a, b, c, d) => (s > 0 ? rect(a, b, c, d) : rect(-c, b, -a, d)), a = 8.65, b = 30.75, out = R(a, 0, b, 59.3); // the frame is moved so that x = 0 is the middle of the gardens
  M.push(1.75, 0, 0); const f = side(out, 0), l = f[2] - f[0]; shops(M, S, f, 7.6, [[l / 2, 3.4, 5.8], [l / 2 - 6.6, 5.4], [l / 2 + 6.6, 5.4]]); for (const k of [1, 3]) shops(M, S, side(out, k), 7.6, evenly(59.3, 10, 4.3)); M.use(S.stone).wall(...side(out, 2), 0, 7.6);
  tier(M, S, out, 7.6, 20.6, { id: S.low, H: 3.4, p: 3.1, roof: S.green }); tier(M, S, R(12.1, 0, 27.3, 31), 20, 25.2, { id: S.low, H: 3.3, band: 1.5, roof: S.green }); tier(M, S, R(12.2, 31, 27.3, 59.3), 20, 30, { H: 3.4, band: 1.5 }); tier(M, S, R(15, 31.1, 24.4, 59.2), 29, 35, { H: 3.4, band: 1.5 });
  M.push(X(19.7), 0, 0); // over the door a gilded bronze panel of figures three by three, above it the carved coat of arms on the parapet
  M.use(S.gold).box(-1.7, -0.2, 5.8, 1.7, 0, 11.4, 'n'); if (n) { const g = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = (j - 1) * 1.05, z = 6.4 + i * 1.75, o = (i + j) % 2 ? 1 : -1; g.push(['egg', x, -0.25, z + 0.6, 0.27, 0.16, 0.5], ['egg', x + 0.05 * o, -0.28, z + 1.22, 0.13, 0.13, 0.16], ['rod', x, -0.28, z + 0.9, x + 0.42 * o, -0.3, z + 0.65 + 0.2 * o, 0.09, 0.06], ['rod', x - 0.08, -0.24, z + 0.3, x - 0.14 * o, -0.24, z - 0.15, 0.12, 0.08]); } M.use(S.gold).figure(sculpt(g, { n: 34, k: 0.07 })); }
  M.use(S.rel).box(-2.4, -0.25, 21.4, 2.4, 0.1, 25.9, 'n'); word(M, S.carved, s > 0 ? 'BRITISH EMPIRE BUILDING' : 'LA MAISON FRANCAISE', 0, -0.03, 12.1, 8.2, 0.55); M.pop(); M.pop();
}

// ---------------------------------------------------------------- the Channel Gardens, the plaza, the flags; the pit with the rink is a mesh of its own, see below
const PIT = [-16.6, 68.6, 21.8, 94], ZP = -5.3, TREE = [2.6, 99.2, 1.6], [PX0, PY0, PX1, PY1] = PIT, MX = (PX0 + PX1) / 2;
/** Places round the plaza where a flag stands. */
const POLES = (() => { let a = 0, b = 0; const o = [], x0 = PX0 - 3.4, x1 = PX1 + 3.4, y0 = PY0 - 3.0, y1 = PY1 + 2.6; for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 20) { if (abs(x - 1.75) > 7) o.push([x, y0, a++]); if (abs(x - TREE[0]) > 8.5) o.push([x, y1, b++]); } for (let i = 1; i < 13; i++) for (const x of [x0, x1]) o.push([x, y0 + ((y1 - y0) * i) / 13, i]); return o; })();
function plaza(M) {
  const n = M.near, lo = M.low, S = stuff(), now = season(), Q = rnd(77);
  const F = { pole: surface('rf pole', { kind: 'paint', c: '#c9cdd0', metal: 1, rough: 0.3 }), needle: surface('rf needles', { tone: 0, c: '#26371f', layer: 6, soot: 0, relief: 2.2, rough: 0.95, flood: [0.16, 0, 30], tint: '#ffd9a0' }), bough: surface('rf boughs', { tone: 0, c: '#35502c', layer: 6, soot: 0, relief: 0.8, rough: 0.95, carve: ['needles', 0.3], flood: [0.2, 0, 30], tint: '#ffd9a0' }), core: surface('rf inner boughs', { tone: 0, c: '#141d11', layer: 6, soot: 0, relief: 2.2, rough: 1 }), wire: surface('rf angels', { kind: 'paint', c: '#e9e2cf', metal: 0.6, rough: 0.3, flood: [2.3, 0, 8] }), pool: surface('rf pool', { kind: 'glass', c: '#2b3a3c', rough: 0.08 }), silver: surface('rf flag silver', { kind: 'paint', c: '#c6cace', metal: 0.85, rough: 0.35 }), golden: surface('rf flag gold', { kind: 'paint', c: '#b98f45', metal: 0.8, rough: 0.42 }) };
  const flags = now.tree ? [F.silver, F.golden] : ['#b8232f', '#1f4fa3', '#e8e6df', '#1f7a45', '#e2b32c', '#d7682a'].map((c) => surface('rf flag ' + c, { kind: 'paint', c, rough: 0.8 }));
  // gardens: six beds down the middle of the passage, each with a pool and a bronze fountain head, evergreens and, at Christmas, twelve angels of wire who blow their horns towards the tree
  for (let i = 0; i < 6; i++) { const y0 = 9.6 + i * 8.15, y1 = y0 + 6.5, x0 = -1.5, x1 = 5; M.use(S.granite); const A = rect(x0, y0, x1, y1), B = grow(A, -0.45); M.walls(A, 0, 0.55); for (let k = 0; k < 4; k++) { const p = side(A, k), q = side(B, k); M.quad([p[0], p[1], 0.55], [p[2], p[3], 0.55], [q[2], q[3], 0.55], [q[0], q[1], 0.55]); } M.use(S.green).cap(B, 0.42); M.use(F.pool).cap(rect(0.2, y0 + 3.6, 3.3, y1 - 0.8), 0.46); if (!n) continue;
    M.use(F.needle); for (const [x, y, r, h] of [[-0.6, y0 + 1.2, 0.55, 1.7], [4.1, y0 + 1.2, 0.55, 1.7], [1.75, y0 + 1.3, 0.8, 2.3], [-0.5, y1 - 1.2, 0.45, 1.1], [4.0, y1 - 1.2, 0.45, 1.1]]) M.turn([[r, 0.35], [r * 0.95, 0.35 + h * 0.2], [r * 0.45, 0.35 + h * 0.65], [0, 0.35 + h]], lo ? 5 : 9, { x, y, smooth: true }); M.use(S.bronze).figure(sculpt([['egg', 1.75, y1 - 0.75, 0.85, 0.3, 0.5, 0.3], ['egg', 1.75, y1 - 1.35, 1.05, 0.16, 0.2, 0.2], ['rod', 1.75, y1 - 0.4, 0.8, 1.75, y1 + 0.05, 1.15, 0.14, 0.03]], { n: 12, k: 0.1 }));
    if (now.tree) for (const s of [-1, 1]) M.in(1.75 + s * 2.55, y0 + 3.1, 0.5, 0, () => { M.use(F.wire); const g = sculpt([['rod', 0, 0, 0.1, 0, 0, 1.45, 0.42, 0.16], ['egg', 0, 0.02, 1.7, 0.2, 0.17, 0.3], ['egg', 0, 0.05, 2.08, 0.12, 0.13, 0.15], ['rod', 0.1, 0.1, 1.8, 0.05, 0.6, 2.05, 0.06, 0.05], ['rod', -0.1, 0.1, 1.8, -0.05, 0.6, 2.05, 0.06, 0.05]], { n: lo ? 9 : 16, k: 0.08 }); M.figure(g); M.tube([[0, 0.18, 2.08], [0, 0.75, 2.12], [0, 1.45, 2.3]], 0.025, 4); M.turn([[0.03, 0], [0.07, 0.2], [0.17, 0.32]], 7, { x: 0, y: 1.42, z: 2.24, smooth: true }); for (const e of [-1, 1]) { M.quad([e * 0.08, -0.1, 1.5], [e * 0.75, -0.35, 0.95], [e * 0.95, -0.4, 2.3], [e * 0.1, -0.1, 1.95]).quad([e * 0.1, -0.1, 1.95], [e * 0.95, -0.4, 2.3], [e * 0.75, -0.35, 0.95], [e * 0.08, -0.1, 1.5]); } });
  }
  if (n) { M.use(S.granite); for (const e of [-6.2, 9.7]) for (let i = 0; i < 7; i++) M.box(e - 0.25, 8 + i * 8, 0, e + 0.25, 10 + i * 8, 0.45, 'b'); }
  // the glass pavilions over the stairs on both streets, with planted roofs
  for (const r of [rect(-28.1, 65.2, -20.6, 95), rect(26, 64.9, 33.4, 95.2)]) { M.use(S.bronze); const k = 7; for (let i = 0; i < 4; i++) { const q = side(r, i), l = hypot(q[2] - q[0], q[3] - q[1]); M.use(S.shop).wall(...q, 0, 3.4, { n: max(1, round(l / 4.2)), rows: 1 }); } void k; M.use(S.bronze).walls(grow(r, 0.12), 3.4, 3.95).cap(grow(r, 0.12), 3.4, true); M.use(S.plain).terrace(r, 4.1, { roof: S.green, h: 0.35, cope: 0.1 }); }
  // the parapet round the pit: granite with a bronze rail; the stairs go down on the side of the gardens
  { const w = 0.45, r = PIT, gap = 3.1; const run = (x0, y0, x1, y1) => { M.use(S.granite).box(min(x0, x1), min(y0, y1), 0, max(x0, x1), max(y0, y1), 0.95, 'b'); if (n) M.use(S.bronze).tube([[(x0 + (abs(x1 - x0) < 1 ? x1 : x0)) / 2, (y0 + (abs(y1 - y0) < 1 ? y1 : y0)) / 2, 1.1], [(x1 + (abs(x1 - x0) < 1 ? x0 : x1)) / 2, (y1 + (abs(y1 - y0) < 1 ? y0 : y1)) / 2, 1.1]], 0.05, 6); };
    run(r[0] - w, r[1] - w, 1.75 - gap, r[1]); run(1.75 + gap, r[1] - w, r[2] + w, r[1]); run(r[0] - w, r[3], r[2] + w, r[3] + w); run(r[0] - w, r[1], r[0], r[3]); run(r[2], r[1], r[2] + w, r[3]); M.use(S.bronze).box(1.75 - gap, r[1] - 0.2, 0, 1.75 + gap, r[1] - 0.1, 1.05, 'b'); } // in winter the stairs are closed towards the street
  // the flags
  for (const [i, [x, y, turn]] of POLES.entries()) { M.use(F.pole).turn([[0.055, 0], [0.04, 7.2], [0.09, 7.25], [0, 7.4]], n && !lo ? 6 : 3, { x, y }); M.use(flags[turn % flags.length]); const a = 0.35 + Q() * 0.3, W = 1.9, H = 1.25, m = n && !lo ? 6 : 2, c = cos(a), s = sin(a), P = (t, z) => { const b = sin(t * 5 + i) * 0.13 * t; return [x + c * t * W - s * b, y + s * t * W + c * b, z - 0.28 * t * t]; }, N = (t) => { const b = cos(t * 5 + i) * 0.65 * t * 0.13 * 5; const l = hypot(1, b); return [(-s - c * b * 0.5) / l, (c - s * b * 0.5) / l, 0]; };
    for (const f of [1, -1]) { let q = -1; for (let k = 0; k <= m; k++) { const t = k / m, o = N(t), A = P(t, 7.1 - H), B = P(t, 7.1), u = M.v(...A, -o[0] * f, -o[1] * f, 0, t * W, 0, -0.02 - t * 0.35, i * 0.7); M.v(...B, -o[0] * f, -o[1] * f, 0, t * W, H, -0.02 - t * 0.35, i * 0.7); if (k) f > 0 ? M.i.push(q, u, u + 1, q, u + 1, q + 1) : M.i.push(u, q, q + 1, u, q + 1, u + 1); q = u; } } }
  if (now.tree) spruce(M, F, S);
}
/** The Christmas tree: a Norway spruce of 23 m, 13 m wide. Whorls of boughs that hang at their tips, each with a drooping fan of needles. */
function spruce(M, F, S) {
  const n = M.near, lo = M.low, [x, y, z] = TREE, Q = rnd(5), rows = n ? (lo ? 16 : 27) : 9; M.push(x, y, 0); M.use(S.granite).box(-2.2, -2.2, 0, 2.2, 2.2, 0.9, 'b'); M.use(S.bronze).turn([[0.42, 0.9], [0.3, 6]], 8, {}); M.use(F.core, 0.5).turn([[4.4, z + 1.1], [2.9, z + 9], [0.8, z + 19], [0, z + 22]], n ? 14 : 8, { smooth: true });
  for (let r = 0; r < rows; r++) { const k = r / rows, h = z + 0.9 + 21.2 * k ** 0.92, R = 6.9 * (1 - k) ** 0.74 + 0.3, m = n ? max(5, round((lo ? 11 : 19) * (1 - k) + 5)) : 9, step = TAU / m, off = Q() * 6; for (let i = 0; i < m; i++) { const a = off + i * step + (Q() - 0.5) * 0.25, l = R * (0.86 + Q() * 0.24), w = max(0.5, l * step * 0.74), c = cos(a), s = sin(a), dz = -l * 0.24 - 0.35, P = (u, v, t) => [c * u - s * v, s * u + c * v, h + t], ao = 0.75 + Q() * 0.25; M.use(F.bough, ao);
      const p0 = P(l * 0.12, 0, l * 0.12), p1 = P(l * 0.62, -w, dz * 0.45 - 0.25), p2 = P(l, 0, dz), p3 = P(l * 0.62, w, dz * 0.45 - 0.25), md = P(l * 0.66, 0, dz * 0.42 + 0.22), nr = (px, py, pz) => { const q = [c * px - s * py, s * px + c * py, pz], d = hypot(...q); return q.map((v) => v / d); }, b = M.p.length / 3; for (const [q, o, u, v, e] of [[p0, nr(0.35, 0, 1), 0.12, 0, 0.7], [p1, nr(0.6, -1, 0.5), 0.62, -1, 0], [p2, nr(1, 0, 0.35), 1, 0, 0], [p3, nr(0.6, 1, 0.5), 0.62, 1, 0], [md, nr(0.6, 0, 1), 0.66, 0, 1]]) M.v(...q, ...o, (u * l) / w + i * 3.7, v, 0, e); M.i.push(b, b + 1, b + 4, b + 1, b + 2, b + 4, b + 2, b + 3, b + 4, b + 3, b, b + 4); } }
  M.use(S.gold); const st = surface('rf star', { kind: 'paint', c: '#fff4dc', metal: 0.5, rough: 0.15, flood: [7, 0, 60] }); M.use(st); M.push(0, 0, z + 23.3); for (let i = 0; i < (n ? 12 : 6); i++) { const a = (i / (n ? 12 : 6)) * TAU, l = i % 2 ? 1.05 : 1.5, p = [cos(a) * l, 0, sin(a) * l], q = [-sin(a) * 0.17, 0, cos(a) * 0.17]; for (const e of [-1, 1]) { const o = [0, e * 0.24, 0]; e < 0 ? M.tri([-q[0], 0, -q[2]], p, o).tri(p, q, o) : M.tri(p, [-q[0], 0, -q[2]], o).tri(q, p, o); } } M.pop(); M.pop();
}
/** 50,000 small lamps of five colours in truth: here as many as one can tell apart, on the tips of the boughs. */
function bulbs(low) {
  const o = [], Q = rnd(9), C = [[1, 0.16, 0.08], [0.12, 0.9, 0.2], [0.14, 0.3, 1], [1, 0.62, 0.12], [1, 0.9, 0.7], [1, 0.2, 0.75]], n = low ? 420 : 1500; for (let i = 0; i < n; i++) { const k = 1 - Math.sqrt(1 - Q() * 0.985), a = Q() * TAU, h = TREE[2] + 0.4 + 21.4 * k, R = (6.9 * (1 - k) ** 0.74 + 0.25) * (0.82 + Q() * 0.2), c = C[Math.floor(Q() * 6)]; o.push(TREE[0] + cos(a) * R, TREE[1] + sin(a) * R, h, 0.34, ...c, -0.75); }
  o.push(TREE[0], TREE[1] - 0.4, TREE[2] + 23.3, 3.4, 1, 0.94, 0.8, 1.1); for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) o.push(-1.3 + Q() * 6.1, 9.9 + i * 8.15 + Q() * 6, 0.7 + Q() * 1.1, 0.26, 1, 0.8, 0.5, 0.55); return o;
}

/** The sunken plaza, 5.3 m below the street: the ice, the glass fronts of the restaurants under the sidewalk, red granite with the words of Aeschylus and Prometheus over his fountain; skaters go round. */
function pit(M) {
  const n = !M.low, S = stuff(), now = season(), R = PIT, G = { ice: surface('rf ice', { kind: 'paint', c: '#a9bac4', rough: 0.16, layer: 4, flood: [0.55, -6, 4], tint: '#dcecff' }), red: surface('rf red granite', { tone: 14, kind: 'stone', c: '#6b3f33', joint: '#40241d', block: [1.9, 1.3], jw: 0.005, rough: 0.3, relief: 0.15, flood: [0.75, -6, 6] }), glass: S.shop, floor: surface('rf pit floor', { tone: 14, c: '#7d766c', block: [1.2, 1.2], jw: 0.008, soot: 0.2, flood: [0.3, -6, 4] }), board: surface('rf boards', { kind: 'paint', c: '#b9b7b0', rough: 0.5, flood: [0.6, -6, 4] }), gold: surface('rf prometheus', { kind: 'paint', c: '#e0a838', metal: 0.88, rough: 0.25, flood: [1.5, -6, 12], tint: '#fff0cc' }), foam: surface('rf foam', { kind: 'paint', c: '#e6eef2', rough: 0.4, flood: [0.9, -6, 12], tint: '#e8f2ff' }), water: surface('rf pool', { kind: 'glass', c: '#2b3a3c', rough: 0.08 }) };
  M.use(S.plain); const inner = [R[2], R[1], R[0], R[1], R[0], R[3], R[2], R[3]]; // walls seen from inside: glass doors under a stone band on three sides
  M.use(G.floor).cap(rect(...R), ZP); for (const k of [0, 1, 3]) { const q = side(inner, k), l = hypot(q[2] - q[0], q[3] - q[1]); M.use(G.glass).wall(...q, ZP, ZP + 3.5, { n: round(l / 4), rows: 1 }); M.use(G.floor).wall(...q, ZP + 3.5, 0.15); } M.use(G.red).wall(...side(inner, 2), ZP, 0.15);
  if (now.ice) { const rx = 18.3, ry = 8.9, cx = MX, cy = 80.2, O = (gx, gy, m = n ? 10 : 5) => { const o = [], r = 5.2; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, 1.5 * PI]]) for (let i = 0; i <= m; i++) { const a = a0 + (i / m) * (PI / 2); o.push(cx + sx * (gx - r) + cos(a) * r, cy + sy * (gy - r) + sin(a) * r); } return o; }; const a = O(rx, ry), b = O(rx + 0.15, ry + 0.15); M.use(G.ice).cap(a, ZP + 0.12); const rev = []; for (let i = a.length / 2 - 1; i >= 0; i--) rev.push(a[i * 2], a[i * 2 + 1]); M.use(G.board).walls(rev, ZP + 0.12, ZP + 1.15).walls(b, ZP, ZP + 1.15); if (n) M.sweep(b, [[-0.17, ZP + 1.15], [0.04, ZP + 1.17], [0.04, ZP + 1.22], [-0.17, ZP + 1.22]], { closed: true });
    for (let i = 0; i < (n ? 22 : 9); i++) skater(M, i); }
  // the fountain: basin, mountain, ring of the zodiac and the gilded god who brings the fire
  M.push(MX, R[3], ZP); M.use(S.granite).box(-9, -3.4, 0, 9, 0, 0.8, 'bn'); M.use(G.water).cap(rect(-8.7, -3.1, 8.7, -0.1), 0.85); M.use(S.granite).turn([[2.1, 0.8], [1.5, 1.7], [0.7, 2.7], [0.35, 3.2]], n ? 9 : 5, { x: 0, y: -1.5 });
  M.use(G.foam); for (const x of [-7, -5, -3.2, 3.2, 5, 7]) M.turn([[0.32, 0.85], [0.13, 1.3], [0.1, 2.5 - abs(x) * 0.12], [0.02, 2.75 - abs(x) * 0.12]], 6, { x, y: -1.6, smooth: true });
  M.use(G.gold); { const seg = n ? 40 : 16, r0 = 2.15, w = 0.3, c = [0.3, -1.5, 3.9]; M.push(...c, 0, 0, 0.12); for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, b = ((i + 1) / seg) * TAU, p = (q, u, v) => [cos(q) * u, v, sin(q) * u]; M.quad(p(a, r0, -0.12), p(b, r0, -0.12), p(b, r0 + w, -0.12), p(a, r0 + w, -0.12)).quad(p(b, r0, 0.12), p(a, r0, 0.12), p(a, r0 + w, 0.12), p(b, r0 + w, 0.12)).quad(p(b, r0, -0.12), p(a, r0, -0.12), p(a, r0, 0.12), p(b, r0, 0.12)).quad(p(a, r0 + w, -0.12), p(b, r0 + w, -0.12), p(b, r0 + w, 0.12), p(a, r0 + w, 0.12)); } M.pop(); }
  M.figure(sculpt([ // he hangs in the air on his side: head and the hand with the fire on the left, legs bent and trailing to the right
    ['egg', -1.35, -1.75, 4.75, 0.52, 0.38, 0.6, 0, -0.75], ['egg', -0.75, -1.72, 4.25, 0.45, 0.34, 0.52, 0, -0.85], ['egg', -0.3, -1.7, 3.95, 0.44, 0.36, 0.4], ['egg', -2.0, -1.8, 5.4, 0.27, 0.28, 0.34], ['egg', -1.92, -1.7, 5.55, 0.32, 0.3, 0.26],
    ['rod', -1.55, -1.85, 5.05, -2.35, -2.1, 5.05, 0.2, 0.15], ['rod', -2.35, -2.1, 5.05, -2.95, -2.2, 5.75, 0.15, 0.11], ['egg', -3.02, -2.2, 6.0, 0.26, 0.26, 0.34], ['rod', -1.05, -1.7, 5.0, -0.2, -1.6, 5.55, 0.2, 0.14], ['rod', -0.2, -1.6, 5.55, 0.65, -1.6, 5.75, 0.14, 0.09],
    ['rod', -0.2, -1.8, 3.85, 0.95, -2.2, 3.55, 0.33, 0.23], ['rod', 0.95, -2.2, 3.55, 1.55, -1.7, 2.7, 0.21, 0.12], ['rod', -0.1, -1.6, 3.95, 1.2, -1.55, 4.2, 0.33, 0.22], ['rod', 1.2, -1.55, 4.2, 2.45, -1.5, 3.75, 0.21, 0.11], ['egg', 2.65, -1.52, 3.68, 0.26, 0.11, 0.1], ['egg', 1.7, -1.72, 2.55, 0.24, 0.12, 0.1],
    ['rod', 0.1, -1.45, 4.3, 1.1, -1.35, 4.75, 0.2, 0.1], ['egg', -0.1, -1.95, 3.7, 0.5, 0.25, 0.22]], { n: n ? 46 : 26, k: 0.17 })); M.pop();
  word(M, S.text, 'PROMETHEUS, TEACHER IN EVERY ART, BROUGHT THE FIRE THAT HATH PROVED TO MORTALS A MEANS TO MIGHTY ENDS', MX, R[3] - 0.05, -0.75, 34, 0.42);
  // stairs from the gardens
  if (n) M.in(1.75, R[1], 0, PI, () => M.use(S.granite).steps(-3, 3, -0.2, 0.15, 30, 0.29, 0.18));
}
const COAT = ['#7c1f2a', '#1d2a44', '#e3ddcf', '#2f4b3a', '#30323a', '#b9552b', '#8f97a3', '#c9a23f'];
/** One skater: feet at the origin, looking along x. aB = -(2 + number), height: the vertex program moves each on its own round (see SKATE in kit.js). */
function skater(M, i) {
  const c = surface('rf coat ' + (i % 8), { kind: 'paint', c: COAT[i % 8], rough: 0.85, flood: [0.5, -6, 4] }), d = surface('rf trousers', { kind: 'paint', c: '#23262e', rough: 0.9, flood: [0.5, -6, 4] }), h = surface('rf skin', { kind: 'paint', c: '#b98a6c', rough: 0.7, flood: [0.5, -6, 4] }), k = 0.88 + ((i * 7) % 5) * 0.045, seg = M.low ? 5 : 8, b0 = M.p.length / 3;
  const L = (P, r, id) => { M.use(id); M.tube(P.map((p) => p.map((v) => v * k)), r * k, seg - 2); }, B = (P, sx, sy, x, z, id) => { M.use(id); M.turn(P.map(([r, h]) => [r * k, h * k]), seg, { smooth: true, x: x * k, z: z * k, sx, sy }); };
  for (const s of [-1, 1]) { L([[s * 0.12, s * 0.09, 0.02], [s * 0.1 + 0.06, s * 0.1, 0.48], [0, s * 0.09, 0.92]], 0.075, d); L([[0.02, s * 0.2, 1.42], [-0.06 + s * 0.12, s * 0.34, 1.16], [0.12 + s * 0.14, s * 0.36, 0.98]], 0.055, c); } B([[0.15, 0.82], [0.2, 1.0], [0.19, 1.25], [0.2, 1.4], [0.09, 1.5], [0.06, 1.54]], 0.75, 1.05, 0.02, 0, c); B([[0.03, 1.5], [0.1, 1.58], [0.105, 1.68], [0, 1.78]], 1, 0.85, 0.05, 0, h); B([[0.115, 1.66], [0.1, 1.76], [0, 1.83]], 1, 0.9, 0.04, 0, i % 3 ? c : d);
  for (let v = b0; v < M.p.length / 3; v++) { M.b[v * 2] = -(2 + i); M.b[v * 2 + 1] = 0; }
}
/** Meshes that go with the plaza: the pit, seen through the ground, and the lamps of the tree. */
function more({ low, near, Mason }) {
  const o = season().tree ? [lamps(bulbs(low), 'lamps of the tree')] : []; if (!near) return o; const M = new Mason({ near: true, low }); pit(M); const g = M.done(), m = new THREE.Mesh(g, sunken({ low, rect: PIT, rink: [MX, 80.2, ZP + 0.13] })); m.name = 'sunken plaza'; m.receiveShadow = true; m.castShadow = false; m.userData.cast = 0; o.push(m); return o;
}
const K1 = [133.5, 2110.4, 128.4, 2101.2, 155, 2086.4, 160.1, 2095.5], K0 = [104.4, 2056.4, 130.5, 2041.9, 135.9, 2051.7, 109.8, 2066.2];
export const pitOf = { build: pit, rect: PIT, floor: ZP };
export const MODELS = [
  { key: 'intl', bin: 1083860, name: 'International Building', at: AT, top: 159.5, yard: [[70, -3, 92, 24]], rings: [[world([52, -1.4, 72.2, -1.4, 72.2, 10.8, 89.6, 10.8, 89.6, -1.4, 109.8, -1.4, 110.8, 89.5, 106.8, 93.8, 59.6, 94.2, 59.4, 69, 55, 69, 54.9, 59.4, 52.2, 59.4])]], build: intl },
  { key: 'britain', bin: 1075692, name: 'British Empire Building', at: AT, top: 35.2, rings: [[world([10.4, 0, 32.5, 0, 32.5, 59.3, 10.4, 59.3])]], build: (M) => low(M, 1) },
  { key: 'france', bin: 1082656, name: 'La Maison Francaise', at: AT, top: 35.2, rings: [[world([-29, 0, -6.9, 0, -6.9, 59.3, -29, 59.3])]], build: (M) => low(M, -1) },
  { key: 'plaza', bin: 1090167, name: 'Rockefeller Plaza', at: AT, get when() { const s = season(); return `${s.tree}${s.ice}`; }, get top() { return season().tree ? 26.4 : 7.4; }, yard: [[-29, 0, 34, 112]], rings: [[K1], [K0]], build: plaza, more },
];
