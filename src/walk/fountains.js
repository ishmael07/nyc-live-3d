// The fountains in the round basins of the parks. The water of a basin is in the city's map, so its middle and its width come from there; here are the stone round it and the water that jumps.
// They run from the middle of April to the end of October. In winter the basins are let out and one sees their floor: that is how the parks department keeps them.
// A jet is a ribbon along the path a drop takes (its own weight and the wind, nothing else), always turned to the eye. Streaks run along it with the water and it tears into drops towards the end. All jets are one mesh and one call.
import * as THREE from 'three';
import { litSteam } from './gfx/steam.js';
import { W } from './shade.js';
import { Mason, material, surface, sculpt, carver } from './icons/kit.js';
import { FOUNTAINS } from './basins.js';
import { setCut } from './gfx/cut.js';
import { hills } from '../height.js';

const { PI, sqrt, sin, cos, hypot, min, max } = Math, TAU = PI * 2, KERB = 0.15, SUNK = -0.28, NEAR = 170, SEG = 13;
export { FOUNTAINS };
/** So many jets have room: the 99 of Columbus Circle are the most. */
export const MOST = 104;
/** Is the water on, on this day of the year? 105 = 15 April, 304 = 31 October. */
export const runs = (day) => day >= 105 && day < 305;
/** And in this basin, with so much snow on the ground? The one of Bryant Park is kept running all winter, which is why pictures of it frozen go round every January. */
export const running = (f, day, white) => !!f.always || (runs(day) && !(white > 0.3));
/** How long a drop is under way that leaves with w m/s upwards from h metres above the pool. */
export const flight = (w, h, g = 9.81) => (w + sqrt(w * w + 2 * g * max(0, h))) / g;

/** All ribbons of a fountain: [x, y, z, number, vx, vy, vz, half width in metres]. few: half as many (phones). */
export function jetsOf(f, few = false) {
  const o = [], [X, Y] = f.at, POOL = f.pool ?? SUNK, put = (x, y, z, vx, vy, vz, w) => o.push(X + x, Y + y, z, (o.length / 8) % 997, vx, vy, vz, w), up = (h) => sqrt(2 * 9.81 * h), k = few ? 2 : 1; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (f.jets === 'plume') { // a thick one in the middle that falls back on itself, and a ring of thin ones that lean inwards
    for (let i = 0; i < 26; i += k) { const a = rnd() * TAU, e = rnd(), h = f.top * (1 - 0.62 * e - 0.1 * rnd()), t = flight(up(h), 0.2), d = (0.2 + 1.5 * e) / t; put(cos(a) * 0.12, sin(a) * 0.12, POOL + 0.2, cos(a) * d, sin(a) * d, up(h), 0.07 + 0.06 * rnd()); }
    const n = few ? 10 : 20, R = f.r * 0.42; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, h = f.top * 0.34, v = up(h), d = (R - 1.5) / flight(v, 0.1); put(cos(a) * R, sin(a) * R, POOL + 0.1, -cos(a) * d, -sin(a) * d, v, 0.045); }
  } else if (f.jets === 'low') for (let i = 0; i < 18; i += k) { const a = rnd() * TAU, e = rnd(), h = f.top * (1 - 0.6 * e), t = flight(up(h), 0.1); put(cos(a) * 0.3 * e, sin(a) * 0.3 * e, POOL + 0.1, (cos(a) * 0.7 * e) / t, (sin(a) * 0.7 * e) / t, up(h), 0.09); }
  else if (f.jets === 'ring') { // a ring of straight ones, waist high, round a thick sheaf
    const n = few ? 18 : 40, R = f.r * 0.7; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, h = 1.5 + 0.12 * sin(i * 2.4), t = flight(up(h), 0.1); put(cos(a) * R, sin(a) * R, POOL + 0.04, (cos(a) * 0.12) / t, (sin(a) * 0.12) / t, up(h), 0.055); }
    for (let i = 0; i < 24; i += k) { const a = rnd() * TAU, e = rnd(), h = f.top * (1 - 0.55 * e), t = flight(up(h), 0.1); put(cos(a) * 0.5 * e, sin(a) * 0.5 * e, POOL + 0.04, (cos(a) * 0.7 * e) / t, (sin(a) * 0.7 * e) / t, up(h), 0.08 + 0.05 * rnd()); }
  } else if (f.jets === 'bowl' || f.jets === 'square') { // threads over the rim of a bowl; from the sides of the square pool jets lean in towards it
    const b = f.jets === 'bowl', R = b ? 2.02 : 1.56, z = b ? 2.36 : 1.5, n = few ? 18 : b ? 44 : 30; for (let i = 0; i < n; i++) { const a = ((i + 1.6 * rnd()) / n) * TAU, d = 0.22 + 0.16 * rnd(); put(cos(a) * R, sin(a) * R, z, cos(a) * d, sin(a) * d, 0.02, 0.025 + 0.12 * rnd() ** 2); }
    if (b) for (let i = 0; i < 12; i += k) { const a = rnd() * TAU, h = 0.9 * (1 - 0.4 * rnd()), t = flight(up(h), 0.2); put(cos(a) * 0.05, sin(a) * 0.05, z + 0.12, (cos(a) * 0.5) / t, (sin(a) * 0.5) / t, up(h), 0.05); }
    else for (let i = 0; i < 24; i += k) { const a = (i / 24) * TAU + 0.13, h = 1.15, t = flight(up(h), 0.05); put(cos(a) * 3.75, sin(a) * 3.75, POOL + 0.05, (-cos(a) * 1.7) / t, (-sin(a) * 1.7) / t, up(h), 0.04); }
  } else if (f.arcs) { // 33 in each of the three pools, from the back towards the benches
    const n = few ? 11 : 33; for (const [a0, a1] of f.arcs) for (let i = 0; i < n; i++) { const a = a0 + 0.06 + ((a1 - a0 - 0.12) * (i + 0.5)) / n, h = 1.7, t = flight(up(h), 0.05), v = 2.4 / t; put(cos(a) * (f.r - 1.9), sin(a) * (f.r - 1.9), POOL + 0.05, -cos(a) * v, -sin(a) * v, up(h), 0.05); }
  } else { // over the rim of the upper bowl a thin curtain that has torn: veils and threads, close together here and a gap there, never the bars of a cage
    const n = few ? 24 : 56; for (let i = 0; i < n; i++) { const a = ((i + 2.4 * rnd() + 1.3 * sin(i * 1.7)) / n) * TAU, d = 0.3 + 0.2 * rnd(); put(cos(a) * 3.02, sin(a) * 3.02, 2.98, cos(a) * d, sin(a) * d, 0.02, 0.03 + 0.24 * rnd() ** 2.2); }
  }
  return o;
}
/** The stone: a round kerb that covers the bank of the basin, its floor in winter, and what stands in it. M: Mason */
export function stoneOf(M, f, dry) {
  if (f.pool || f.arcs || f.half) { raised(M, f, dry); return; } const POOL = SUNK;
  const n = M.near, lo = M.low, r = f.r, G = surface('fo ' + f.name, { tone: 14, kind: 'stone', c: f.stone, joint: '#6d675d', block: [1.5, 0.5], jw: 0.006, relief: 0.45, rough: 0.82, soot: 0.4 }), m = n ? (lo ? 40 : 56) : 20;
  M.use(G).turn(n ? [[r + 0.5, -0.05], [r + 0.5, 0.14], [r + 0.3, 0.14], [r + 0.3, 0.4], [r + 0.36, 0.44], [r + 0.36, 0.56], [r - 0.52, 0.56], [r - 0.52, 0.5], [r - 0.44, 0.46], [r - 0.44, POOL - KERB - 0.2]] : [[r + 0.36, 0], [r + 0.36, 0.56], [r - 0.52, 0.56], [r - 0.52, POOL - KERB]], m, {});
  if (dry) M.use(surface('fo floor', { tone: 14, kind: 'stone', c: '#77736a', joint: '#4b4841', block: [2.4, 2.4], jw: 0.012, relief: 0.6, rough: 0.9, soot: 0.7 })).turn([[r - 0.4, POOL - KERB + 0.05], [0.01, POOL - KERB + 0.09]], m, {});
  if (f.jets !== 'angel') { M.use(G).turn([[0.42, POOL - KERB], [0.42, POOL - KERB + 0.14], [0.2, POOL - KERB + 0.18], [0, POOL - KERB + 0.18]], n ? 14 : 6, {}); return; }
  // eight sides, a bowl of three metres, a drum with four small figures' niches, and the angel of dark bronze, 2.4 m
  const t = n ? (lo ? 18 : 32) : 10; M.turn([[2.1, -0.5], [2.1, 0.15], [1.75, 0.3], [1.7, 0.55], [1.25, 0.8], [1.15, 1.1], [1.15, 1.9], [1.4, 2.1]], 8, {}).turn([[1.2, 2.0], [2.0, 2.2], [2.75, 2.55], [3.0, 2.78], [3.0, 2.86], [2.72, 2.86], [2.5, 2.72]], t, { smooth: true });
  M.use(dry ? G : surface('fo bowl', { kind: 'glass', c: '#35474a', rough: 0.06 })).turn([[2.6, 2.76], [0, 2.76]], t, {}); M.use(G).turn([[1.05, 2.7], [1.05, 2.95], [0.72, 3.1], [0.6, 3.3], [0.6, 4.3], [0.78, 4.5], [0.86, 4.55], [0.86, 4.7], [0.55, 4.82], [0.42, 5.05], [0, 5.05]], n ? 16 : 8, {});
  M.use(surface('fo bronze', { kind: 'paint', c: '#4b5147', metal: 0.55, rough: 0.5 }));
  if (!n) { M.turn([[0.34, 5.0], [0.2, 6.2], [0.22, 6.7], [0, 7.25]], 6); return; }
  M.push(0, 0, 5.0, f.face ?? -2.6).figure(sculpt([ // she steps down, robe blown back, the left hand with the lily, the right one held out over the water
    ['rod', 0.02, 0.08, 0.02, 0.03, 0.03, 1.05, 0.25, 0.17], ['rod', 0.16, -0.1, 0.02, 0.05, -0.05, 1.0, 0.14, 0.16], ['rod', -0.12, 0, 0.75, -0.42, 0.02, 0.06, 0.18, 0.17], ['egg', 0.04, 0, 1.36, 0.16, 0.2, 0.32], ['egg', 0.03, 0, 1.6, 0.13, 0.22, 0.12], ['rod', 0.04, 0, 1.64, 0.07, 0, 1.92, 0.095, 0.085], ['egg', 0.1, 0, 2.03, 0.135, 0.12, 0.165], ['egg', 0.01, 0, 2.08, 0.13, 0.125, 0.12],
    ['rod', 0.04, -0.2, 1.6, 0.26, -0.36, 1.36, 0.075, 0.066], ['rod', 0.26, -0.36, 1.36, 0.56, -0.4, 1.44, 0.064, 0.058], ['rod', 0.04, 0.2, 1.6, 0.1, 0.34, 1.26, 0.07, 0.055], ['rod', 0.1, 0.34, 1.26, 0.34, 0.26, 1.2, 0.055, 0.045],
    ...[1, -1].flatMap((s) => [['egg', -0.28, s * 0.38, 1.66, 0.1, 0.42, 0.17, s * 0.35, 0.25], ['egg', -0.38, s * 0.44, 1.38, 0.07, 0.2, 0.4, s * 0.35, 0.2], ['egg', -0.43, s * 0.68, 1.34, 0.065, 0.18, 0.56, s * 0.35, 0.2]])], { n: lo ? 20 : 34, k: 0.07 })).tube([[0.34, 0.26, 1.16], [0.4, 0.3, 1.5], [0.36, 0.3, 1.86]], 0.02, 4).pop();
}

/** The basins that are no round hole in the ground: their wall, their floor or, where the map has no water, their own, and what stands in them. */
function raised(M, f, dry) {
  const n = M.near, lo = M.low, r = f.r, q = (f.pool ?? SUNK) - KERB, dark = f.jets === 'ring', G = surface('fo ' + f.name, { tone: 14, kind: 'stone', c: f.stone, joint: dark ? '#1c1d1e' : '#6d675d', block: dark ? [2.4, 0.9] : [1.5, 0.5], jw: dark ? 0.003 : 0.006, relief: dark ? 0.12 : 0.45, rough: dark ? 0.24 : 0.8, soot: dark ? 0.1 : 0.4, flood: [0.35, 0, 6], tint: '#ffe2b8' }), pool = dry ? surface('fo floor', { tone: 14, kind: 'stone', c: '#77736a', joint: '#4b4841', block: [2.4, 2.4], jw: 0.012, relief: 0.6, rough: 0.9, soot: 0.7 }) : surface('fo bowl', { kind: 'glass', c: '#35474a', rough: 0.06 }), z = dry ? q - 0.18 : q, m = n ? (lo ? 32 : 48) : 18;
  if (f.arcs) { // Columbus Circle: three pools round the island with a bench of stone on their inner side, and the monument in the middle
    const I = f.inner; for (const [a0, a1] of f.arcs) { const o = { a0, a1 }, s = n ? 24 : 7; M.use(G).turn(n ? [[r + 0.3, -0.05], [r + 0.3, 0.42], [r + 0.34, 0.46], [r + 0.34, 0.52], [r - 0.4, 0.52], [r - 0.4, 0.04], [r - 1.2, 0.02], [r - 1.2, q - 0.2]] : [[r + 0.3, 0], [r + 0.3, 0.52], [r - 0.4, 0.52], [r - 0.4, 0.04], [r - 1.2, 0.02], [r - 1.2, q]], s, o).turn([[I + 1.2, q - 0.2], [I + 1.2, 0.02], [I + 0.4, 0.04], [I + 0.4, 0.42], [I - 0.3, 0.42], [I - 0.3, -0.05]], s, o); if (dry) M.use(pool).turn([[r - 0.4, q + 0.06], [I + 0.4, q + 0.06]], s, o); for (const [a, k] of [[a0, 1], [a1, -1]]) M.use(G).push(0, 0, 0, a).box(I - 0.3, min(k * -0.45, k * 0.3), q - 0.1, r + 0.3, max(k * -0.45, k * 0.3), 0.5, 'b').box(I + 0.3, min(k * 0.3, k * 1.2), q - 0.1, r - 0.3, max(k * 0.3, k * 1.2), 0.025, 'b').pop(); } // the lower step hides the bank: the ground slopes down to the water of the map over a good metre
    M.push(-0.4, -0.5, 0); column(M, G); M.pop(); return;
  }
  if (f.side != null) { // City Hall Park: a square pool with a round bay in each side and a lamp at each corner, a bowl in the middle and a post with lamps over it
    const h = f.half, b = f.bay, iron = surface('fo iron', { kind: 'paint', c: '#20241f', metal: 0.4, rough: 0.55 }), lamp = surface('fo lamp', { kind: 'paint', c: '#f3e6c8', rough: 0.3, flood: [3, 0, 8], tint: '#ffcf8e' }), globe = (x, y, z) => M.use(lamp).turn([[0.05, z], [0.17, z + 0.1], [0.19, z + 0.26], [0.12, z + 0.42], [0, z + 0.46]], n ? 10 : 5, { x, y, smooth: true }), path = [], k = n ? 10 : 5; M.push(0, 0, 0, f.side);
    for (let i = 0; i < 4; i++) { const c = cos((i * PI) / 2), s = sin((i * PI) / 2), at = (u, v) => path.push([u * c - v * s, u * s + v * c]), d = r - b; at(h, -h); at(h, -b); for (let j = 0; j <= k; j++) { const a = -PI / 2 + (PI * j) / k; at(d + cos(a) * b, sin(a) * b); } at(h, b); }
    M.use(G).sweep(path.filter((p, i) => !i || hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) > 0.02), [[0.36, 0], [0.36, 0.46], [-0.42, 0.46], [-0.42, q - 0.2]], { closed: true }); if (dry) M.use(pool).cap(path.flat(), q + 0.06);
    for (const x of [-h, h]) for (const y of [-h, h]) { M.use(G).box(x - 0.42, y - 0.42, 0, x + 0.42, y + 0.42, 0.95, 'b'); M.use(iron).turn(n ? [[0.26, 0.95], [0.24, 1.1], [0.1, 1.3], [0.07, 1.6], [0.055, 3.0], [0.1, 3.1], [0.05, 3.2]] : [[0.12, 0.95], [0.06, 3.2]], n ? 10 : 5, { x, y }); globe(x, y, 3.2); }
    M.use(G).turn(n ? [[1.1, q - 0.2], [1.0, 0.35], [0.6, 0.55], [0.55, 0.85], [1.2, 1.12], [1.5, 1.24], [1.52, 1.34], [1.36, 1.34], [1.3, 1.26]] : [[0.9, q], [0.6, 0.8], [1.52, 1.3]], n ? (lo ? 16 : 26) : 9, {}); M.use(pool).turn([[1.34, 1.27], [0, 1.27]], n ? 20 : 9, {}); M.use(iron).turn(n ? [[0.3, 1.27], [0.28, 1.6], [0.13, 1.8], [0.1, 3.5], [0.2, 3.62], [0.08, 3.8], [0.05, 4.0]] : [[0.2, 1.27], [0.08, 4.0]], n ? 12 : 5, {});
    if (n) for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, x = cos(a) * 0.52, y = sin(a) * 0.52; M.use(iron).tube([[0, 0, 3.4], [x * 0.6, y * 0.6, 3.3], [x, y, 3.42], [x, y, 3.56]], 0.03, 5); globe(x, y, 3.56); } globe(0, 0, 4.0); M.pop(); return;
  }
  M.use(G).turn(n ? [[r + 0.5, -0.05], [r + 0.5, dark ? 0.1 : 0.12], [r + 0.38, dark ? 0.12 : 0.2], [r + 0.42, 0.4], [r + 0.46, 0.44], [r + 0.46, 0.53], [r, 0.53], [r - 0.04, z - 0.02]] : [[r + 0.46, 0], [r + 0.46, 0.53], [r, 0.53], [r, z]], m, {}); M.use(pool).turn([[r, z], [0.01, z]], m, {});
  if (f.jets === 'bowl') M.use(G).turn(n ? [[1.15, z - 0.02], [1.1, 0.5], [0.6, 0.72], [0.46, 1.0], [0.42, 1.55], [0.7, 1.78], [1.5, 1.98], [1.96, 2.12], [2.0, 2.2], [1.84, 2.2], [1.76, 2.1]] : [[0.9, z], [0.45, 0.8], [0.45, 1.6], [2.0, 2.2]], n ? (lo ? 18 : 30) : 10, {}).use(pool).turn([[1.8, 2.12], [0, 2.12]], n ? 24 : 10, {}).use(G).turn([[0.22, 2.1], [0.2, 2.3], [0.08, 2.34], [0, 2.34]], n ? 10 : 5, {});
  else if (!dark) M.use(G).turn([[0.42, z], [0.42, q + 0.1], [0.2, q + 0.14], [0, q + 0.14]], n ? 14 : 6, {});
}
/** The monument of 1892 on Columbus Circle: 76 feet of grey granite with ships' bows of bronze on the shaft and a figure of marble that looks south. */
function column(M, G) {
  const n = M.near, B = surface('fo bronze', { kind: 'paint', c: '#4b5147', metal: 0.55, rough: 0.5 }), W1 = surface('fo marble', { tone: 14, kind: 'stone', c: '#cfcac0', block: [0, 0], jw: 0, relief: 0.2, rough: 0.7, soot: 0.3 }), sq = (h) => [-h, -h, h, -h, h, h, -h, h]; M.push(0, 0, 0, -2.08).use(G);
  for (let i = 0; i < 4; i++) { const h = 3.7 - i * 0.42; M.box(-h, -h, i ? i * 0.34 : -0.7, h, h, i * 0.34 + 0.34, 'b'); }
  M.sweep(sq(1.75), [[0, 1.36], [0.35, 1.36], [0.35, 1.7], [0.1, 1.95], [0, 2.1], [0, 6.2], [0.12, 6.35], [0.4, 6.6], [0.42, 6.85], [0.1, 7.1]], { closed: true }).cap(sq(1.75), 7.1).box(-1.25, -1.25, 7.1, 1.25, 1.25, 8.1, 'b');
  M.turn(n ? [[1.2, 8.1], [1.2, 8.35], [1.02, 8.5], [0.98, 8.75], [0.86, 8.85], [0.76, 16.6], [0.86, 16.7], [0.8, 16.85], [1.08, 17.35], [1.15, 17.5]] : [[1.1, 8.1], [0.88, 8.8], [0.76, 16.6], [1.15, 17.5]], n ? 20 : 8, {}).box(-1.2, -1.2, 17.5, 1.2, 1.2, 17.85, 'b').turn([[0.8, 17.85], [0.72, 18.7], [0.8, 18.75], [0, 18.75]], n ? 14 : 6, {});
  M.use(B); for (const z of [10.6, 12.9, 15.2]) for (const s of [1, -1]) { M.push(0, 0, z, s > 0 ? 0 : PI); if (n) M.tri([1.75, 0, 0.42], [0.7, 0.42, 0.3], [0.7, -0.42, 0.3]).tri([1.75, 0, 0.42], [0.7, 0, -0.42], [0.7, 0.42, 0.3]).tri([1.75, 0, 0.42], [0.7, -0.42, 0.3], [0.7, 0, -0.42]); else M.box(0.6, -0.2, -0.2, 1.5, 0.2, 0.3, 'b'); M.pop(); }
  M.use(W1); if (!n) { M.turn([[0.55, 18.75], [0.42, 21], [0.5, 22.2], [0, 23.1]], 6).pop(); return; }
  M.push(0, 0, 18.75).figure(sculpt([['rod', 0.05, 0.25, 0.05, 0.02, 0.2, 2.1, 0.26, 0.3], ['rod', 0.3, -0.28, 0.05, 0.08, -0.2, 2.1, 0.24, 0.3], ['rod', -0.3, 0, 0.2, -0.12, 0, 3.0, 0.34, 0.4], ['egg', 0.02, 0, 2.6, 0.36, 0.44, 0.62], ['egg', 0, 0, 3.15, 0.3, 0.56, 0.24], ['rod', 0.02, 0, 3.2, 0.05, 0, 3.6, 0.17, 0.16], ['egg', 0.08, 0, 3.86, 0.25, 0.21, 0.3], ['egg', 0.02, 0, 4.12, 0.28, 0.3, 0.1], ['rod', 0, 0.55, 3.1, 0.12, 0.72, 2.4, 0.15, 0.13], ['rod', 0.12, 0.72, 2.4, 0.42, 0.5, 2.15, 0.13, 0.1], ['rod', 0, -0.55, 3.1, 0.1, -0.68, 2.35, 0.15, 0.13], ['rod', 0.1, -0.68, 2.35, 0.36, -0.62, 1.8, 0.12, 0.1]], { n: M.low ? 16 : 24, k: 0.12 })).pop().pop();
}

/** Columbus Circle is wide and lies on a slope: on the hills its walls follow the ground they stand on (the monument in the middle stands 0.6 m higher), or they would hang over the water. P: x, y, z of every corner, from the middle. */
export function bed(P, f) {
  const [X, Y] = f.at, mid = hills.true(X, Y); for (let i = 0; i < P.length; i += 3) { const d = hypot(P[i], P[i + 1]); if (d < f.inner - 1) continue; const k = d > f.inner + 0.7 && d < f.r - 0.7 ? 1 : (d > (f.inner + f.r) / 2 ? max(d, f.r + 0.2) : min(d, f.inner)) / d; P[i + 2] += hills.true(X + P[i] * k, Y + P[i + 1] * k) - mid; } return P;
}

/** Where the falling water makes foam: [how far it reaches, how far round the middle, middle of a ring of its own], metres. */
const FOAM = { plume: [4.4, 3.4, -9], low: [2.4, 1.8, -9], angel: [6, 0.01, 3.4], ring: [4.2, 1.6, 3.35], bowl: [4.1, 0.01, 2.3], square: [4.2, 0.01, 1.9], arcs: [0, 0.01, -9] };
const VERT = `attribute vec4 seat, way; uniform float uTime, uPool; uniform vec3 uBlow, uEye; uniform vec2 uMid; varying vec2 vU; varying vec4 vA;
    void main(){ float s=position.y, h=seat.z-uPool, T=(way.z+sqrt(way.z*way.z+19.62*h))/9.81, t=s*T, b=.9+.2*sin(uTime*2.3+seat.w*1.7)*sin(uTime*.71+seat.w); vec3 c=way.xyz*vec3(b,b,1.)*t-vec3(0.,0.,4.905*t*t), d=vec3(way.xy,way.z-9.81*t); c.xy+=uBlow.xy*t*t; d.xy+=2.*uBlow.xy*t;
      vec3 p=seat.xyz+c, e=normalize(cross(d+vec3(1e-3,0.,0.),p-uEye)); float top=way.z>1.?smoothstep(.02,.34,abs(d.z)/way.z):1.; vec3 q=p+e*position.x*way.w*(.55+1.9*s*s+.35*t)*(.3+.7*top); vA.w=top; /* where it turns over it is torn into drops and no longer a ribbon with a flat end */ vec4 v=viewMatrix*vec4(q,1.); vU=vec2(position.x,t); vA.xyz=vec3(s,seat.w,way.w); p=q; /*hill:stand uMid*/gl_Position=projectionMatrix*v; }`,
  FRAG = `uniform vec3 uC, uGlow; uniform float uTime; varying vec2 vU; varying vec4 vA; float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ float e=1.-vU.x*vU.x, s=vA.x, t=(vU.y-uTime)*5.5, k=vA.z*30.; vec2 p=vec2(vU.x*k*.55+vA.y*3.1,t+vA.y*7.7); float n=vn(p)*.45+vn(p*vec2(2.7,3.1))*.33+vn(p*vec2(6.,7.))*.22, a=smoothstep(.16+.34*s+.30*(1.-vA.w),.52+.30*s+.22*(1.-vA.w),n+e*.42-.16)*smoothstep(0.,.35,e)*smoothstep(1.,.93,s); if(a<.01) discard; gl_FragColor=vec4(uC,a*(.62-.26*s)); gl_FragColor.rgb=gl_FragColor.rgb*(.62+1.15*n)*(.72+.42*e)+uGlow*(1.-.6*s); }`,
  FOAMV = `uniform vec3 uFoam; uniform float uPool; varying vec2 vU; void main(){ vU=position.xy; vec3 p=vec3(uFoam.xy+position.xy*uFoam.z,uPool+.03); vec4 v=viewMatrix*vec4(p,1.); /*hill:stand uFoam.xy*/gl_Position=projectionMatrix*v; }`,
  FOAMF = `uniform vec3 uC, uFoam, uGlow; uniform vec2 uRing; uniform float uTime; varying vec2 vU; float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ float r=length(vU)*uFoam.z; vec2 d=vU/max(length(vU),1e-3), p=vU*uFoam.z-d*uTime*.35; float n=vn(p*3.)*.4+vn(p*9.+uTime)*.35+vn(p*23.-uTime*1.7)*.25, k=max(1.-smoothstep(.2,1.,r/uRing.x),.0)+.7*exp(-pow((r-uRing.y)*2.6,2.)), a=smoothstep(.62-.5*k,1.-.42*k,n)*min(1.,k*1.6); if(a<.01) discard; gl_FragColor=vec4(uC,a*.8); gl_FragColor.rgb=gl_FragColor.rgb*1.35+uGlow; }`;

/** The outline within which the plain blocks of the old city go. */
export const foldOf = (f) => Float32Array.from({ length: 24 }, (_, i) => f.at[i & 1] + f.fold * (i & 1 ? sin : cos)(((i >> 1) / 12) * TAU));
export function createFountains({ low = false } = {}) {
  for (const f of FOUNTAINS) if (f.fold) setCut(`fountain ${f.name}`, [[foldOf(f)]]); // at Columbus Circle: a plain block as high as the monument
  const group = new THREE.Group(), list = FOUNTAINS.map((f) => ({ f, mesh: null, dry: null, jobs: null, kind: -1 })), jobs = [];
  const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let i = 0; i <= SEG; i++) { P.push(-1, i / SEG, 0, 1, i / SEG, 0); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const store = new THREE.InstancedInterleavedBuffer(new Float32Array(8 * MOST), 8); g.setAttribute('seat', new THREE.InterleavedBufferAttribute(store, 4, 0)); g.setAttribute('way', new THREE.InterleavedBufferAttribute(store, 4, 4)); g.instanceCount = 0;
  const m = litSteam(new THREE.ShaderMaterial({ name: 'fountains', side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: W.uTime, uPool: { value: SUNK }, uEye: { value: new THREE.Vector3() }, uBlow: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector2() } /* the stone stands where its middle stands, and the water with it */, uC: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } }, vertexShader: VERT, fragmentShader: FRAG })), water = new THREE.Mesh(g, m); water.frustumCulled = false; water.renderOrder = 21; water.visible = false; group.add(water); const fm = litSteam(new THREE.ShaderMaterial({ name: 'fountain foam', transparent: true, depthWrite: false, uniforms: { uTime: W.uTime, uPool: m.uniforms.uPool, uC: m.uniforms.uC, uGlow: m.uniforms.uGlow, uFoam: { value: new THREE.Vector3() }, uRing: { value: new THREE.Vector2(2, -9) } }, vertexShader: FOAMV, fragmentShader: FOAMF })), foam = new THREE.Mesh(new THREE.CircleGeometry(1, 24), fm); foam.frustumCulled = false; foam.renderOrder = 20; foam.visible = false; group.add(foam); let on = null, wait = 0;
  const free = (e) => { if (e.mesh) { e.mesh.removeFromParent(); e.mesh.geometry.dispose(); e.mesh = null; } e.jobs = e.last = null; e.kind = -1; };
  /** One level of the stone: what has to be carved first a few milliseconds a frame, as with the famous buildings. */
  function build(e, kind, dry) {
    if (e.f.arcs && hills.on && !hills.settled(...e.f.at, 40)) return false;
    const near = kind === 0; if (near && !e.jobs) { const M = new Mason({ near, low }); carver.jobs = e.jobs = []; try { stoneOf(M, e.f, dry); } finally { carver.jobs = null; } e.keys = e.jobs.map((q) => q[0]); if (e.jobs.length) return false; }
    if (near && e.jobs.length) { const t = performance.now(); while (e.jobs.length && performance.now() - t < 3) if (carver.step(e.jobs[0])) e.jobs.shift(); return false; }
    if (e.last?.kind !== kind || e.last.dry !== dry) { const N = new Mason({ near, low }); stoneOf(N, e.f, dry); e.last = { kind, dry, work: N.closing() }; return false; } const t1 = performance.now(); let z; while (!(z = e.last.work.next()).done) if (performance.now() - t1 > 3) return false; // laid, then finished a little in every picture
    e.last = null; if (near) { for (const q of e.keys) carver.done.delete(q); e.jobs = null; } const g1 = z.value; if (e.f.arcs && hills.on) { bed(g1.attributes.position.array, e.f); g1.computeBoundingSphere(); g1.computeBoundingBox(); } const q = new THREE.Mesh(g1, material({ low })); q.position.set(e.f.at[0], e.f.at[1], KERB); q.castShadow = q.receiveShadow = true; q.userData.cast = 0b0011; q.name = `fountain ${e.f.name}`; const old = e.mesh; e.mesh = q; e.kind = kind; e.dry = dry; group.add(q); if (old) { old.removeFromParent(); old.geometry.dispose(); } return true;
  }
  return {
    group, mat: m, list, get jets() { return g.instanceCount; },
    /** x, y: the player; eye: the camera; day: of the year; white: snow on the ground 0..1; blow: metres a second at two metres, dir: where to; night: 0..1 */
    update(dt, x, y, eye, day, white, blow, dir, night) {
      const run = !!on && running(on.f, day, white); m.uniforms.uEye.value.copy(eye); const k = min(2.2, blow * 0.09); m.uniforms.uBlow.value.set(dir[0] * k, dir[1] * k, 0); m.uniforms.uGlow.value.setRGB(1, 0.8, 0.55).multiplyScalar(0.09 * night); water.visible = run; foam.visible = run && !on.f.arcs;
      if ((wait -= dt) > 0 && !jobs.busy) return; wait = 0.4; let best = null, bd = NEAR; jobs.busy = false;
      for (const e of list) { const d = hypot(e.f.at[0] - x, e.f.at[1] - y); if (d > 900) { if (e.mesh) free(e); continue; } if (d < bd) { bd = d; best = e; } const dry = !running(e.f, day, white), want = d < (e.kind === 0 ? 120 : 105) ? 0 : 1; if (!jobs.busy && (e.kind !== want || e.dry !== dry)) jobs.busy = !build(e, want, dry); }
      if (best !== on) { on = best; if (on) { const J = jetsOf(on.f, low); store.array.set(J); store.needsUpdate = true; g.instanceCount = J.length / 8; m.uniforms.uMid.value.set(...on.f.at); const q = FOAM[on.f.jets]; m.uniforms.uPool.value = on.f.pool ?? SUNK; fm.uniforms.uFoam.value.set(on.f.at[0], on.f.at[1], q[0]); fm.uniforms.uRing.value.set(q[1], q[2]); } else g.instanceCount = 0; }
      water.visible = !!on && running(on.f, day, white); foam.visible = water.visible && !on.f.arcs;
    },
    dispose() { for (const e of list) free(e); g.dispose(); m.dispose(); foam.geometry.dispose(); fm.dispose(); },
  };
}
