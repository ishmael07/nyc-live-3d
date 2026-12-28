// Times Square: walls of moving signs. The great screens stand where the real ones stand (SCREENS); between them every free piece of wall gets smaller ones. The adverts are for things that do not exist (posters.js).
// Every screen sits deep in a dark frame. Some run round a corner or a drum, and no two near each other show the same picture.
import * as THREE from 'three';
import { toLocal } from '../geo.js';
import { W } from './shade.js';
import { POSTERS, RECTS, loadPosters } from './posters.js';
import MAPPED from '../city/screens.json' with { type: 'json' };
const A = toLocal(-73.98690, 40.75540), B = toLocal(-73.98475, 40.75935), REACH = 105, DOWN = 150; // the bow tie, from 42 St to 47 St; down the side streets the signs get smaller and end
const near = (x, y) => { const dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - A[0] - dx * t, y - A[1] - dy * t); };
const AX = [(B[0] - A[0]) / Math.hypot(B[0] - A[0], B[1] - A[1]), (B[1] - A[1]) / Math.hypot(B[0] - A[0], B[1] - A[1])], hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- which picture hangs where
export const NEWS = 3, ASPECT = [1, 2, 0.5, 0, 4]; // shapes: square, twice as wide as high, twice as high as wide, a band of running news, four times as wide as high
/** Two pictures take turns on a screen. The pairs of one shape share no picture, so two screens with different pairs can never show the same. */
export const PAIRS = [[1, 1], [2, 1], [1, 2], [0, 0], [4, 1]].map(([w, h]) => { const l = POSTERS.map((p, i) => i).filter((i) => POSTERS[i][0] === w && POSTERS[i][1] === h), n = l.length >> 1; return l.slice(0, n).map((a, i) => [a, l[n + ((i + (n >> 1)) % n)]]); });
const names = (b) => PAIRS[b.shape][b.pair]?.map((i) => POSTERS[i][3]) || [];
/** Gives a new screen the pair that is farthest from being seen next to itself, and rather one of a brand that is not next door in another shape. */
export function choose(b, all) {
  const L = PAIRS[b.shape], by = [], size = Math.sqrt(b.w * b.H); for (const o of all) if (o !== b && o.shape !== NEWS) { const d = Math.hypot(o.x - b.x, o.y - b.y, (o.z - b.z) * 0.8), far = 1 - d / (40 + 5 * (size + Math.sqrt(o.w * o.H))); if (far > 0) by.push(o.shape === b.shape ? [o.pair, 900 / (d * d + 30) + 0.5 * far, null] : [-1, 0.3 * far * far, (o.brands ||= names(o))]); } // a large picture is seen from further away than a small one
  let best = 0, bs = 1e9; for (let i = 0; i < L.length; i++) { let s = hash(b.seed, i) * 0.02; const p = POSTERS[L[i][0]][3], q = POSTERS[L[i][1]][3]; for (const [k, v, n] of by) if (k === i || n?.includes(p) || n?.includes(q)) s += v; if (s < bs) { bs = s; best = i; } } b.pair = best; b.look = b.seed; b.flip = false;
  // there are more screens than pictures: where a pair comes back, the two keep the same time and show the opposite picture of the pair, so one never sees the same twice side by side
  let votes = 0, dm = 240; for (const o of all) if (o !== b && o.look != null && o.shape === b.shape && o.pair === best) { const d = Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z); if (d > 240) continue; votes += (o.flip ? -1 : 1) / (d * d + 100); if (d < dm) { dm = d; b.look = o.look; } } b.flip = votes > 0; return b;
}

// The map from above shows one picture of every screen (src/city/screens.json, chosen for the whole square at once). Here the same screen hangs up the same: in whatever order the blocks arrive, and at every visit
const PLACES = new Map(), cell = (x, y) => `${Math.floor(x / 4)},${Math.floor(y / 4)}`; for (const q of MAPPED.rows) { const k = cell(q[0], q[1]); PLACES.has(k) ? PLACES.get(k).push(q) : PLACES.set(k, [q]); }
/** Gives a screen the pair, the clock and the turn that the map knows for its place. False: the map has none there. */
export function asMapped(b) {
  let best = null, dm = 0.7; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of PLACES.get(cell(b.x + i * 4, b.y + j * 4)) || []) { const d = Math.hypot(q[0] - b.x, q[1] - b.y, q[2] - b.z) + Math.abs(q[4] - b.w) + Math.abs(q[5] - b.H); if (d < dm) { dm = d; best = q; } } if (!best) return false;
  const pair = PAIRS[b.shape].findIndex((p) => p.includes(best[11])); if (pair < 0) return false; b.pair = pair; b.flip = PAIRS[b.shape][pair][1] === best[11]; b.look = 0.07 + ((b.shape * 37 + pair) * 0.618034) % 1; return true; // two screens with one pair keep the same time: beside each other they never show the same
}

// ---------------------------------------------------------------- the great screens
const arc = (x, y, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }).flat(); // seen from outside, left to right
const OTS = [-542.03, 1826.41, 2.63719], ots = (...p) => { const c = Math.cos(OTS[2]), s = Math.sin(OTS[2]), o = []; for (let i = 0; i < p.length; i += 2) o.push(OTS[0] + c * p[i] - s * p[i + 1], OTS[1] + s * p[i] + c * p[i + 1]); return o; }; // One Times Square has its own axes (icons/midtown.js)
/** [where, points on the wall from left to right as one sees them from the street, foot in metres, height (0: as the picture asks), more]. Several numbers for foot and height are a stack. From the plans of the houses and what is known of the signs. */
export const SCREENS = [
  ['One Times Square, the narrow front', ots(-5.1, -0.95, 5.1, -0.95), 8.1, [10.2, 5.1, 20.4, 10.2, 5.1, 10.2, 20.4, 2.6], { gap: 0.45, D: 0.7 }],
  ['One Times Square, towards 7 Av', ots(3.6, 1.2, 4.35, 23.4), 8.2, [11, 2.6], { gap: 0.5 }], ['', ots(3.6, 1.2, 4.0, 11.8), 23.2, [21.2]], ['', ots(4.05, 13, 4.4, 23.4), 23.2, [10.4, 10.4], { gap: 0.4 }],
  ['One Times Square, towards Broadway', ots(-13.9, 41, -3.7, 1.4), 8.2, [10.2], {}], ['', ots(-13.9, 41, -9, 21.9), 19, [9.9, 19.8], { gap: 0.5 }], ['', ots(-8.7, 20.8, -3.7, 1.4), 19, [20, 10], { gap: 0.5 }],
  ['Nasdaq, the drum on 4 Times Square', arc(-499.6, 1813.6, 12.9, 52, 204, 11), 8.4, [34], { D: 0.45 }], ['', arc(-499.6, 1813.6, 13.1, 52, 204, 11), 6.1, [1.7], { news: 1, D: 0.4 }],
  ['3 Times Square, the drum at 42 St', arc(-597.9, 1822, 12.9, 196, 372, 12), 9, [10.2], { D: 0.45 }], ['3 Times Square, corner of 43 St', [-570.9, 1843.9, -563.9, 1856.4], 7.6, [28.6, 14.3], { gap: 0.6 }], ['', [-584.6, 1825.6, -573.7, 1845.1], 7.2, [11.2, 11.2], { gap: 0.5 }],
  ['1501 Broadway, corner of 43 St', [-563, 1881.2, -553.5, 1875.9, -545.6, 1890.3], 7.4, [13.6]], ['', [-545, 1891.5, -533.3, 1912.7], 7.4, [6, 12], { gap: 0.6 }], ['1501 Broadway, corner of 44 St', [-532.6, 1914.1, -523.9, 1929.8, -533.6, 1935.1], 7.4, [14.2]],
  ['1515 Broadway', [-511.7, 1951.2, -488.5, 1993.8], 12.6, [12.1]], ['', [-511.7, 1951.2, -488.5, 1993.8], 25.5, [2.2], { news: 1 }], ['', [-511.7, 1951.2, -500.5, 1971.8], 6.4, [5.7]], ['', [-499.7, 1973.3, -488.5, 1993.8], 6.4, [5.7]],
  ['Marriott Marquis, a whole block', [-497.3, 2027.1, -480, 2017.5, -461.6, 2076.7, -478.6, 2086.2], 8, [24], { D: 0.8 }], ['', [-480, 2017.5, -461.6, 2076.7], 5.6, [1.5], { news: 1, D: 0.7 }],
  ['1551 Broadway, the tower of signs at 46 St', [-471.4, 2102.6, -461.3, 2096.6, -457.1, 2111.2], 7, [23.8, 12], { gap: 0.7 }], ['1557 Broadway', [-456.6, 2112.8, -449.9, 2137.4], 7, [12.7, 12.7], { gap: 0.6 }],
  ['1567 Broadway, corner of 47 St', [-449.6, 2139, -444.2, 2158, -455.6, 2164.3], 7, [16.3]], ['', [-449.2, 2140.6, -444.7, 2156.4], 24, [32.8]],
  ['2 Times Square, the wall at the end', [-412.9, 2162.3, -399.2, 2154.6], 9.2, [15.4, 7.8, 15.4, 7.8, 15.4, 7.8], { gap: 0.5, D: 0.8 }], ['2 Times Square, towards 7 Av', [-400.3, 2156, -390.5, 2173.7], 9.2, [10, 40.4], { gap: 0.6 }], ['2 Times Square, towards Broadway', [-405.5, 2181.5, -411.4, 2162.6], 9.2, [19.6, 9.8, 19.6], { gap: 0.6 }],
  ['TSX Broadway, round the corner of 47 St', [-361.2, 2112.6, -369.6, 2117.4, -374.6, 2121.2, -379.6, 2122.4, -384.3, 2120.1, -387.5, 2115.2, -396.7, 2098.2], 14, [26], { D: 0.7 }], ['', [-387.5, 2115.2, -396.7, 2098.2], 6.6, [6.4]],
  ['1560 Broadway', [-397.3, 2097, -406, 2081.4], 7, [17.8, 8.9, 17.8], { gap: 0.6 }], ['1552 Broadway, corner of 46 St', [-405.6, 2081, -410.5, 2076.5, -410.4, 2069.6, -399.4, 2063.5], 6.8, [12.9, 12.9], { gap: 0.6 }],
  ['1550 Broadway', [-410.4, 2049.2, -420.8, 2054.9, -424, 2048.9], 6.6, [9.4, 18.7], { gap: 0.6 }], ['1540 Broadway', [-424.4, 2047.6, -449.6, 2000.6], 6.4, [13.3]], ['', [-424.4, 2047.6, -436.6, 2024.9], 20.4, [12.9], { D: 0.9 }], ['', [-437.2, 2023.7, -442, 2014.8], 20.4, [20.2], { D: 0.9 }], ['', [-442.6, 2013.6, -449.6, 2000.6], 20.4, [14.8], { D: 0.9 }],
  ['1514 Broadway, corner of 45 St', [-441.4, 1974.7, -453.4, 1981.3, -457.2, 1979.6, -466, 1954.8], 6.2, [22.2], { D: 0.7 }], ['1514 Broadway, towards 44 St', [-466.5, 1953.4, -473.6, 1933.6, -471.2, 1921.1, -459.6, 1914.7], 6.2, [11.8, 11.8], { gap: 0.6, D: 0.7 }],
  ['1500 Broadway, corner of 44 St', [-469.8, 1899.4, -482.7, 1906.5, -493.7, 1875.5], 10.6, [12.2]], ['', [-469.8, 1899.4, -482.7, 1906.5, -496.6, 1867.1], 5.6, [1.3, 1.3, 1.3], { gap: 0.35, news: 1, D: 0.6 }], ['1500 Broadway, corner of 43 St', [-491.3, 1861.8, -500.2, 1845.4, -488.2, 1838.8], 7, [15.9]], ['', [-491.8, 1861, -499.4, 1847], 23.6, [31.8]],
  ['20 Times Square, corner of 47 St', [-361.7, 2162.3, -375.1, 2139.2, -352, 2126.3], 8.6, [26.4], { D: 0.7 }],
  ['1585 Broadway, the figures', [-458.6, 2187.9, -447.2, 2181.4, -441.3, 2182.3, -436.7, 2185.8, -425, 2228], 7.2, [1.9, 1.9, 1.9], { gap: 1.6, news: 1 }], ['', [-436.4, 2186.9, -425.3, 2227.3], 18.4, [10.4]],
];
/** Pieces of one screen along a line of points: they share the picture and meet edge to edge in front of the corners. */
function along(P, z, H, o = {}) {
  const S = []; let L = 0; for (let i = 0; i + 3 < P.length; i += 2) { const l = Math.hypot(P[i + 2] - P[i], P[i + 3] - P[i + 1]); S.push({ ax: P[i], ay: P[i + 1], tx: (P[i + 2] - P[i]) / l, ty: (P[i + 3] - P[i + 1]) / l, l, u: L }); L += l; }
  const D = o.D ?? Math.min(0.75, 0.38 + L * 0.018), out = [], a = L / H, seed = hash(P[0], P[1], z), shape = o.news ? NEWS : [0, 1, 2, 4].reduce((p, q) => (Math.abs(Math.log(a / ASPECT[q])) < Math.abs(Math.log(a / ASPECT[p])) ? q : p));
  let wide = S[0]; for (const s of S) if (s.l > wide.l) wide = s; const flat = S.length > 6 ? [0.2, 0.8] : [wide.u / L, (wide.u + wide.l) / L]; // the words stand on the longest straight piece
  S.forEach((s, i) => { const turn = (q) => (q ? D * Math.tan(Math.acos(Math.max(-1, Math.min(1, s.tx * q.tx + s.ty * q.ty))) / 2) * Math.sign(q === S[i + 1] ? s.tx * q.ty - s.ty * q.tx : q.tx * s.ty - q.ty * s.tx) : 0), e0 = turn(S[i - 1]), e1 = turn(S[i + 1]), m = (s.l + e1 - e0) / 2, nx = s.ty, ny = -s.tx;
    const b = { x: s.ax + s.tx * m, y: s.ay + s.ty * m, z: z + H / 2, tx: s.tx, ty: s.ty, nx, ny, w: s.l + e0 + e1, H, D, shape, seed, u0: s.u / L, u1: (s.u + s.l) / L, joint: (i ? 1 : 0) + (i < S.length - 1 ? 2 : 0), pair: 0, side: Math.abs(nx * AX[0] + ny * AX[1]) > 0.6, len: L, flat, great: true }; if (i) b.twin = out[0]; out.push(b); });
  if (S.length > 6) { const m = out[out.length >> 1], x0 = P[0], y0 = P[1], x1 = P.at(-2), y1 = P.at(-1), w = Math.min(L * 0.62, 2 * Math.hypot(x1 - x0, y1 - y0)); for (const b of out) b.part = true; m.whole = { ...m, w, z: m.z, u0: 0.19, u1: 0.81, of: m }; } // light and streaks take a drum as one flat screen before it
  return out;
}
/** All pieces of the great screens. */
export const great = () => SCREENS.flatMap(([, P, z0, H, o = {}]) => { let z = z0; return [H].flat().flatMap((h) => { const l = along(P, z, h, o); z += h + (o.gap ?? 0.5); if (o.news) l.forEach((b) => { b.pair = Math.floor(hash(P[0], z) * 4); }); return l; }); });

// ---------------------------------------------------------------- the smaller ones between them
/** The screens of a row of fronts, five numbers each: both ends, seen from the street left and right, and the height. fixed: the great screens, which nothing may cover. */
export function arrange(F, fixed = []) {
  const S = [], out = [], bands = []; for (let i = 0; i < F.length; i += 5) {
    const ax = F[i], ay = F[i + 1], bx = F[i + 2], by = F[i + 3], top = F[i + 4], l = Math.hypot(bx - ax, by - ay); if (l < 4.6 || top < 8) continue; const tx = (bx - ax) / l, ty = (by - ay) / l, nx = ty, ny = -tx, side = Math.abs(nx * AX[0] + ny * AX[1]) > 0.6, far = near((ax + bx) / 2, (ay + by) / 2); if (far > (side ? DOWN : REACH)) continue;
    const f = { ax, ay, bx, by, l, tx, ty, nx, ny, top, side, far, a: 0.2, b: l - 0.2, s: hash(Math.round(ax), Math.round(ay)), no: [] }; S.push(f);
    for (const b of fixed) { const v = (b.x - ax) * nx + (b.y - ay) * ny; if (b.nx * nx + b.ny * ny < 0.6 || v < -4 || v > 6) continue; const u = (b.x - ax) * tx + (b.y - ay) * ty, w = (b.w * Math.abs(b.tx * tx + b.ty * ty)) / 2 + 0.4; if (u + w > 0 && u - w < l) f.no.push([u - w, u + w, b.z - b.H / 2 - 0.45, b.z + b.H / 2 + 0.45]); }
  }
  const put = (f, u, w, z, H, shape, o = {}) => { const m = u + w / 2, D = Math.min(0.75, 0.38 + w * 0.018); out.push({ x: f.ax + f.tx * m, y: f.ay + f.ty * m, z: z + H / 2, tx: f.tx, ty: f.ty, nx: f.nx, ny: f.ny, w, H, D, shape, seed: hash(f.ax + u, f.ay, z), u0: 0, u1: 1, joint: 0, pair: 0, side: f.side, ...o }); return out.at(-1); };
  // one screen round a corner: the picture runs on from one side to the other
  for (const f of S) for (const g of S) { if (f === g || Math.hypot(f.bx - g.ax, f.by - g.ay) > 0.8 || f.tx * g.ty - f.ty * g.tx < 0.6 || f.l < 9 || g.l < 9 || f.round || g.round || (f.side && g.side) || f.no.length || g.no.length || f.top < 12 || g.top < 12 || f.far > REACH || g.far > REACH || hash(f.bx | 0, f.by | 0) < 0.3) continue; const top = Math.min(f.top, g.top) - 1.5, z = 6.6; let W2 = Math.min(f.l * 0.75, 17) + Math.min(g.l * 0.75, 17); const H = Math.min(W2 / 2, top - z, 13); if (H < 5) continue; W2 = H * 2; const wf = Math.min(f.l * 0.75, Math.max(W2 - g.l * 0.75, W2 * 0.5)), wg = W2 - wf, seed = hash(f.bx, f.by), D = 0.6; f.round = g.round = true;
    const p = put(f, f.l - wf, wf + D, z, H, 1, { D, seed, u1: wf / W2, joint: 2 }), q = put(g, -D, wg + D, z, H, 1, { D, seed, u0: wf / W2, joint: 1, twin: p }); p.b = q; f.b = f.l - wf - 0.6; g.a = wg + 0.6; if (top - z - H > 9) for (const [e, a, w] of [[f, f.l - wf, wf], [g, 0, wg]]) if (w > 7) { const h = Math.min(w * 0.96, top - z - H - 1); if (h > 5) put(e, a + (w - h / 0.96) / 2, h / 0.96, z + H + 0.6, h, 0); } }
  /** Fills a free piece of wall with columns of different widths. */
  const fill = (f, a, b, z0, lim) => {
    let u = a, k = Math.floor(a); while (b - u > 4.4) { const r = hash(f.s * 91, k++), left = b - u; let w = r < 0.28 ? 9.5 : r < 0.62 ? 13.5 : r < 0.86 ? 19 : 27; if (left - w < 7) w = left > 32 ? left / 2 : left; const c = Math.min(w - 0.5, w * 0.965), x = u + (w - c) / 2, foot = z0 > 6.1 ? z0 : z0 + hash(f.s, k, 3) * 1.1; let z = foot, j = 0;
      while (j < 7) { const room = lim - z, q = hash(f.s * 7, k, j), can = [c <= room + 0.3 && c < 23, c / 2 <= room + 0.2 && c > 6.4, c * 2 <= room && c < 15, 0, c / 4 <= room && c > 12 && (room < c / 2 || q > 0.93)]; let shape = q < 0.42 ? 0 : q < 0.66 ? 1 : q < 0.93 ? 2 : 4; if (!can[shape]) shape = [0, 1, 2, 4].find((s) => can[s]) ?? -1; if (shape < 0) break; const H = Math.min(room, c / ASPECT[shape]); put(f, x, c, z, H, shape); z += H + 0.42; j++; }
      const room = lim - z; if (room > 2.6 && c > 4) { const H = Math.min(room, c * 0.5), n = Math.max(1, Math.floor((c + 0.4) / (H * 2 + 0.4))), e = (c + 0.4) / n; for (let i = 0; i < n; i++) put(f, x + i * e + (e - 0.4 - H * 2) / 2, H * 2, z, H, 1); z += H; j++; } // what is left on top is filled with low ones side by side
      if (j) bands.push([f.ax + f.tx * x, f.ay + f.ty * x, f.ax + f.tx * (x + c), f.ay + f.ty * (x + c), foot, z]); u += w; }
  };
  for (const f of S) {
    if (f.far > (f.side ? 66 : REACH)) { // down the side street: here a blade that stands out over the sidewalk, there a small screen, fewer and fewer
      const p = 0.95 - (f.far - 66) / 150; for (let u = f.a + 2.6 + f.s * 6; u < f.b - 1.3; u += 11 + hash(f.s, u) * 14) { const q = hash(f.ax, u); if (q > p) continue; if (q < p * 0.62) { const w = 1.3 + hash(u, f.s) * 1.3, H = Math.min(w * 2, f.top - 5.4), z = 4.7 + hash(u, f.s, 2), o = { x: f.ax + f.tx * u + f.nx * (0.3 + w / 2), y: f.ay + f.ty * u + f.ny * (0.3 + w / 2), z: z + H / 2, w, H, D: 0.17, shape: 2, u0: 0, u1: 1, joint: 0, pair: 0, side: true, blade: true }; if (H < 2.2) continue; const a = { ...o, tx: -f.nx, ty: -f.ny, nx: f.tx, ny: f.ty, x: o.x + f.tx * 0.02, y: o.y + f.ty * 0.02, seed: hash(u, f.ax) }; out.push(a, { ...o, tx: f.nx, ty: f.ny, nx: -f.tx, ny: -f.ty, x: o.x - f.tx * 0.02, y: o.y - f.ty * 0.02, seed: a.seed, mate: a }); }
        else { const w = Math.min(5 + hash(u, f.s, 4) * 4, f.b - u - 0.2), H = w / 2; if (w > 4 && f.top - 5.6 > H) put(f, u, w, 5.2, H, 1); } } continue; }
    const low = f.top < 22 && !f.side, lim = low ? f.top + 8 : Math.min(f.top - 0.8, 27 + hash(f.s, 1) * 26), z0 = 6, cut = [...new Set([f.a, f.b, ...f.no.flatMap((n) => [n[0], n[1]])].filter((u) => u >= f.a && u <= f.b))].sort((p, q) => p - q), pieces = [];
    for (let i = 0; i + 1 < cut.length; i++) { const m = (cut[i] + cut[i + 1]) / 2, free = []; let z = z0; for (const n of f.no.filter((n) => n[0] < m && n[1] > m).sort((p, q) => p[2] - q[2])) { if (n[2] - z > 2.6) free.push([z, Math.min(n[2], lim)]); z = Math.max(z, n[3]); } if (lim - z > 2.6) free.push([z, lim]); const key = free.join('|'), l = pieces.at(-1); if (l?.key === key) l.b = cut[i + 1]; else pieces.push({ a: cut[i], b: cut[i + 1], free, key }); }
    for (const p of pieces) for (const [z, e] of p.free) if (e - z > 2.6) fill(f, p.a, p.b, z, e);
    if (!f.side && !f.no.length && f.l > 15 && f.top > 12 && hash(f.s, 5) < 0.5) put(f, 0.3, f.l - 0.6, 4.75, 1.05, NEWS, { D: 0.36, pair: Math.floor(hash(f.s, 8) * 4) }); // news runs along under them
  }
  for (const b of out) if (b.joint) bands.push(back(b)); return { boards: out, bands };
}
/** The wall behind a screen, which needs no windows. */
const back = (b) => [b.x - (b.tx * b.w) / 2, b.y - (b.ty * b.w) / 2, b.x + (b.tx * b.w) / 2, b.y + (b.ty * b.w) / 2, b.z - b.H / 2, b.z + b.H / 2];

/** White on a screen at night, 1 = 4 cd/m2. The real ones are dimmed to some 400 cd/m2 after dark; the picture shows them at a thirteenth of that, so that their colours stay full, or they would be white patches beside a black street: a camera cannot do what an eye does. Their light on the street is that of 300 cd/m2: 80 lux on the ground of the square in the mean, by the exact sum over all screens, and the street lamps on top. */
const SHINE = 5.6, GAIN = 23.5, FAR = 80; // FAR: how many metres it reaches
export const SCREEN = /* glsl */ `uniform sampler2D map; uniform vec4 uR[${RECTS.length}], uC[${RECTS.length}]; uniform float uTime, uSet, uLod; uniform vec2 uHi; float hs(float a){ return fract(sin(a*91.7)*4375.5); }
float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
/** Which two pictures, how far the change from one to the other has come (x new, y old, z 0..1) and how long the new one stands already (0..1). */
vec4 turn(vec4 s){ float T=uTime/(9.+7.*hs(s.x))+hs(s.x*3.1)*2., i=floor(T); bool k=mod(i,2.)<1.; return vec4(k?s.y:s.z,k?s.z:s.y,mix(smoothstep(0.,.075,fract(T)),k?1.:0.,uHi.x),mix(fract(T),1.,uHi.x)); } // from above every screen keeps the first of its two, the one that the map shows
/** A screen out of focus. s, w, f: what show() writes for it; u: where on it. */
vec3 blur(vec4 s,vec4 w,vec4 f,vec2 u){ vec4 t=turn(s), a=uR[int(t.x+.5)], b=uR[int(t.y+.5)]; u.x=mix(w.x,w.y,u.x); u=(u-.5)*f.xy*.92+.5; return mix(textureLod(map,b.xy+u*b.zw,uLod).rgb,textureLod(map,a.xy+u*a.zw,uLod).rgb,t.z)*uSet; }`;
const PIC = /* glsl */ `/** A picture on the move with its words standing still before it. fit: share of the picture the screen shows, and how much smaller the words are; at: where they stand. */
vec3 pic(int i,vec2 u,vec4 fit,float at,float age,float sd){ vec4 r=uR[i], k=uC[i]; vec2 p=(u-.5)*fit.xy; float z=.87+.10*(hs(sd+float(i))<.5?age:1.-age), a=0.; vec2 go=vec2(hs(sd*3.+float(i))-.5,hs(sd*5.+float(i))-.5)*(1.-z)*.9; int m=int(k.w+.5);
  p=p*z+go*(age*2.-1.)+.5; if(m==2){ float d=smoothstep(.52,.62,p.y); p.x+=(sin(p.y*90.-uTime*2.2)+sin(p.y*53.+p.x*20.+uTime*1.3))*.0035*d; p.y+=sin(p.x*40.+uTime*1.7)*.003*d; } else if(m==3) p+=.022*vec2(sin(p.y*5.+uTime*.55),cos(p.x*4.+uTime*.43)); else if(m==5) p.x+=(age-.5)*.07;
  vec2 dx=dFdx(u),dy=dFdy(u); vec4 s=textureGrad(map,r.xy+clamp(p,.004,.996)*r.zw,dx*fit.xy*z*r.zw,dy*fit.xy*z*r.zw); vec3 c=s.rgb; if(m==4) c*=.86+.5*step(.55,hh(floor(p*vec2(64.,48.))+floor(uTime*1.6+hh(floor(p*vec2(64.,48.)))*9.))); 
  vec2 t=(u-vec2(at,.5))*fit.zw+.5; vec2 e=abs(t-.5); if(max(e.x,e.y)<.498){ vec2 gx=dx*fit.zw*r.zw, gy=dy*fit.zw*r.zw; a=textureGrad(map,r.xy+t*r.zw,gx,gy).a; float w=clamp(length(vec2(length(gx),length(gy))*vec2(textureSize(map,0)))*.36,.10,.5); a=smoothstep(.5-w,.5+w,a)*smoothstep(0.,.12,(age-.035)*4.-t.x*.45); } return mix(c,k.rgb,a); }`;
/** How a picture sits on a screen of another shape: it fills it, and its words stay whole and stand on the flat piece from a to b. */
export function fit(shape, aspect, [a, b] = [0, 1]) { const P = ASPECT[shape], w = Math.min(P, (b - a) * aspect); return [Math.min(1, aspect / P), Math.min(1, P / aspect), aspect / w, P / w, (a + b) / 2]; }

/** What the shader has to know of a screen, written into rows of four numbers. */
const rows = (b) => { const news = b.shape === NEWS, a = b.twin || b.mate || b, p = news ? [POSTERS.length + b.pair, POSTERS.length + b.pair] : PAIRS[b.shape][b.pair], [i, j] = a.flip ? [p[1], p[0]] : p, f = news ? [1, 1, 1, 1, 0.5] : fit(b.shape, (b.len || b.w / (b.u1 - b.u0)) / b.H, b.flat); return [[a.look ?? b.seed, i, j, news ? 1 : 0], [b.u0, b.u1, (b.len || b.w) / b.H / 64, f[4]], f.slice(0, 4)]; };
/** Writes a screen into slot i of the streaks on wet ground. */
export function fillScreen(b, k, U, i) { const [s, u, f] = (b.rows ||= rows(b.of || b)); U.b0.value[i].set(b.x + b.nx * b.D, b.y + b.ny * b.D, b.z, b.w); U.b1.value[i].set(b.tx, b.ty, b.H, k); U.b2.value[i].set(...s); U.b3.value[i].set(b.of ? b.u0 : u[0], b.of ? b.u1 : u[1], 0, 0); U.b4.value[i].set(...f); }

export function createBillboards({ streets, lamps, low, solids = null, renderer = null }) {
  const group = new THREE.Group(), MAX = 720, tiles = new Map(), light = POSTERS.map((p) => new THREE.Color(p[2])), GREAT = great(); let tex = null, mesh = null, dirty = false, stock = [], asked = false;
  const U = { map: { value: null }, uR: { value: RECTS.map((r) => new THREE.Vector4(...r)) }, uC: { value: RECTS.map((r, i) => { const p = POSTERS[i], c = new THREE.Color(p?.[4] || '#fff'); return new THREE.Vector4(c.r, c.g, c.b, p?.[5] || 0); }) }, uSet: { value: 0 }, uLod: { value: low ? 4 : 5 }, uTime: W.uTime, uHi: W.uHi, uDark: W.uDark, uShine: { value: SHINE }, uHaze: W.uHaze, uHazeK: W.uHazeK };
  function begin() { // built the first time somebody comes near
    // a frame as deep as an arm and the screen a hand's breadth inside it. Corners are given as sides (-1, 1) and how far in from the edge they lie.
    const P = [], N = [], Q = [], I = [], quad = (c, n, part) => { const b = P.length / 3; for (const [x, y, z, e] of c) { P.push(x, y, z); N.push(...n); Q.push(e, part); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }; // y: 0 the wall, 1 the front, 2 the screen
    for (const [n, a, b] of [[[1, 0, 0], [1, -1], [1, 1]], [[-1, 0, 0], [-1, 1], [-1, -1]], [[0, 0, 1], [1, 1], [-1, 1]], [[0, 0, -1], [-1, -1], [1, -1]]]) { quad([[a[0], 0, a[1], 0], [b[0], 0, b[1], 0], [b[0], 1, b[1], 0], [a[0], 1, a[1], 0]], n, 0); quad([[a[0], 1, a[1], 0], [b[0], 1, b[1], 0], [b[0], 1, b[1], 1], [a[0], 1, a[1], 1]], [0, 1, 0], 1); quad([[a[0], 1, a[1], 1], [b[0], 1, b[1], 1], [b[0], 2, b[1], 1], [a[0], 2, a[1], 1]], n.map((v) => -v), 2); } quad([[-1, 2, -1, 1], [1, 2, -1, 1], [1, 2, 1, 1], [-1, 2, 1, 1]], [0, 1, 0], 3); quad([[1, 0, -1, 0], [-1, 0, -1, 0], [-1, 0, 1, 0], [1, 0, 1, 0]], [0, -1, 0], 4);
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); geo.setIndex(I); for (const k of ['aP', 'aQ', 'aS', 'aU', 'aF']) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); // middle and direction; width, height, depth, open sides; seed, pictures, news; share of the picture, repeat of the news, middle of the words; how the picture fits
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: `attribute vec4 aP,aQ,aS,aU,aF; varying vec2 q; varying vec3 n; flat varying vec4 vQ,vS,vU,vF; flat varying float vPart; varying float vD; void main(){ float c=cos(aP.w),s=sin(aP.w), side=position.x<0.?1.:2., open=mod(floor(aQ.w/side),2.), b=clamp(.034*min(aQ.x,aQ.y),.05,.26)*uv.x; vec2 h=vec2(aQ.x*.5-b*(1.-open),aQ.y*.5-b);
        bool corner=aQ.w>.5; vec3 p=vec3(position.x*h.x,position.y<.5?0.:position.y<1.5||corner?aQ.z:aQ.z-min(.24,.35*aQ.z),position.z*h.y); q=vec2(position.x,-position.z)*.5+.5; vQ=aQ; vS=aS; vU=aU; vF=aF; vPart=uv.y; n=vec3(c*normal.x+s*normal.y,s*normal.x-c*normal.y,normal.z); vec4 w=vec4(aP.x+c*p.x+s*p.y,aP.y+s*p.x-c*p.y,aP.z+p.z,1.); vec4 v=viewMatrix*w; vD=length(v.xyz); /*hill:stand aP.xy*/gl_Position=projectionMatrix*v; if(open>.5&&uv.y<.5&&abs(normal.x)>.5) gl_Position=vec4(2.,2.,2.,1.); }`, // two screens that meet at a corner have no side there
      fragmentShader: `${SCREEN} ${PIC} uniform float uDark,uShine; uniform vec4 uHaze,uHazeK; varying vec2 q; varying vec3 n; flat varying vec4 vQ,vS,vU,vF; flat varying float vPart; varying float vD;
        void main(){ vec3 c; vec2 u=vec2(mix(vU.x,vU.y,q.x),q.y); vec4 t=turn(vS); int a=int(t.x+.5), b=int(t.y+.5); float day=1.-uDark;
          if(vPart>2.5&&vPart<3.5){
            if(vS.w>.5){ u.x=u.x*vU.z+uTime*.05; vec2 dx=dFdx(u),dy=dFdy(u); vec4 r=uR[int(vS.y+.5)]; c=textureGrad(map,vec2(u.x,r.y+clamp(u.y,.03,.97)*r.w),dx*r.zw,dy*r.zw).rgb*1.5; }
            else { float f=t.z, w=hs(vS.x*5.)<.5?u.x:u.y; c=pic(a,u,vF,vU.w,t.w,vS.x); if(f<.999) c=mix(pic(b,u,vF,vU.w,1.,vS.x),c,smoothstep(w-.04,w+.04,f*1.08)); }
            vec2 g=fract(q*vQ.xy*26.)-.5; float px=max(fwidth(q.x)*vQ.x,fwidth(q.y)*vQ.y)*26.; c*=mix(1.5*smoothstep(.64,.18,length(g)),1.,smoothstep(.22,.7,px)); vec2 e=min(q,1.-q)*vQ.xy, o=mod(floor(vQ.ww/vec2(1.,2.)),2.); if(o.x>.5) e.x=(1.-q.x)*vQ.x; if(o.y>.5) e.x=o.x>.5?9.:q.x*vQ.x; c*=.82+.18*smoothstep(0.,.3,min(e.x,e.y)); c=max(c,vec3(.004))*mix(1.3,uShine,uDark)*uSet+vec3(.006); }
          else { vec3 m=textureLod(map,uR[a].xy+clamp(u,.1,.9)*uR[a].zw,uLod).rgb*uSet; c=vec3(.012)+vec3(.085,.09,.1)*day*(.55+.45*max(n.z,0.)+.25*max(dot(n.xy,vec2(.4,-.6)),0.)); if(vPart>3.5){ vec2 g=abs(fract(q*vQ.xy/vec2(1.4,2.1))-.5); c*=.5+.9*step(.44,max(g.x,g.y)); } else c+=m*(vPart>1.5?.42:vPart>.5?.045:.0); } // dark metal with ribs behind, and inside the frame the glow of the picture
          float h=max(0.,(vD-uHazeK.x)*uHazeK.y); c=mix(c,uHaze.rgb,1.-exp(-h*sqrt(h)-h*.35)); gl_FragColor=vec4(c,1.); }` });
    mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.userData.mirror = true; /* gfx/planar.js */ group.add(mesh); mesh.onBeforeRender = ask;
  }
  // asked for as soon as houses with boards are known: whoever looks up at once would see black screens otherwise
  function ask(r) { if (asked || !r) return; asked = true; loadPosters({ renderer: r, low }).then((t) => { tex = U.map.value = t; }); }
  // The boards hang on the street fronts of the real houses; where there are none (plain walls), on the fronts of the map. F: five numbers a front, both ends and the height.
  /** A front of many small steps and corners gets one plane before it, as wide screens do. t runs along the square, v away from its middle. */
  function bridge(F) {
    const S = [[], []], big = [], out = [], T = (x, y) => (x - A[0]) * AX[0] + (y - A[1]) * AX[1], V = (x, y) => (x - A[0]) * AX[1] - (y - A[1]) * AX[0];
    for (let i = 0; i < F.length; i += 5) { const t0 = T(F[i], F[i + 1]), t1 = T(F[i + 2], F[i + 3]), v0 = V(F[i], F[i + 1]), v1 = V(F[i + 2], F[i + 3]), q = { a: Math.min(t0, t1), b: Math.max(t0, t1), v: (v0 + v1) / 2, near: Math.min(Math.abs(v0), Math.abs(v1)), top: F[i + 4] }; if (F[i + 4] < 12) continue; if (Math.hypot(t1 - t0, v1 - v0) < 6.5) S[q.v > 0 ? 1 : 0].push(q); else if (q.b - q.a > 5) big.push(q); }
    for (const [side, l] of S.entries()) { l.sort((p, q) => p.a - q.a); let run = []; const end = () => { if (run.length > 2) { const a = run[0].a, b = Math.max(...run.map((q) => q.b)), v = (side ? 1 : -1) * (Math.min(...run.map((q) => q.near)) - 0.1), top = run.map((q) => q.top).sort((p, q) => p - q)[run.length >> 1]; if (b - a > 8 && Math.abs(v) < REACH && !big.some((q) => q.v > 0 === side > 0 && Math.min(q.b, b) - Math.max(q.a, a) > (b - a) * 0.4 && Math.abs(q.v) < Math.abs(v) + 14)) { const at = (t) => [A[0] + AX[0] * t + AX[1] * v, A[1] + AX[1] * t - AX[0] * v], p = at(a), q = at(b); out.push(...(side ? [...q, ...p] : [...p, ...q]), top); } } run = []; };
      for (const q of l) { if (run.length && (q.a - Math.max(...run.map((r) => r.b)) > 8 || Math.abs(q.near - run.at(-1).near) > 7)) end(); run.push(q); } end(); }
    return out;
  }
  function hang(key, F0, ox = 0, oy = 0) {
    const F = []; for (let i = 0; i < F0.length; i += 5) F.push(F0[i] + ox, F0[i + 1] + oy, F0[i + 2] + ox, F0[i + 3] + oy, F0[i + 4]); if (!solids) F.push(...bridge(F)); const { boards, bands } = arrange(F, solids ? GREAT : []);
    if (solids) { const mine = GREAT.filter((b) => { const l = b.twin || b; return l.x >= ox && l.x < ox + 116 && l.y >= oy && l.y < oy + 116; }); boards.unshift(...mine); for (const b of mine) if (b.shape !== NEWS && b.w > 5) bands.push(back(b)); } if (!boards.length) return;
    const G = new Map(); for (const b of boards) { if (b.shape === NEWS) continue; if (b.twin || b.mate) b.pair = (b.twin || b.mate).pair; else if (!asMapped(b)) choose(b, stock); stock.push(b); if (b.blade) continue; const [i, j] = PAIRS[b.shape][b.pair], k = `${Math.round(b.x / 2)},${Math.round(b.y / 2)}`, area = b.w * b.H; let g = G.get(k); if (!g) G.set(k, (g = { b, a: 0, r: 0, g: 0, b2: 0, z: 0, w: 0 })); const p = light[i], q = light[j], me = b.twin || b.mate || b; (g.all ||= []).push([area, me.look ?? me.seed, ...(me.flip ? [q, p] : [p, q])]); g.z += b.z * area; g.a += area; g.r += (p.r + q.r) * area; g.g += (p.g + q.g) * area; g.b2 += (p.b + q.b) * area; g.w = Math.max(g.w, b.w); }
    // every column of screens lights the street as one tall bright wall, in the mean colour of its pictures (a mean of light, see sheet.py)
    const L = []; for (const g of G.values()) { const k = (GAIN * Math.min(2.2, 0.35 + g.a / 240)) / (2 * g.a), c = (v) => v * k; L.push([g.b.x + g.b.nx, g.b.y + g.b.ny, FAR, c(g.r), c(g.g), c(g.b2), g.b.nx, g.b.ny, g.w / 2, g.z / g.a]); L.at(-1).pics = g.all; }
    ask(renderer); tiles.set(key, boards); lamps.add(`b${key}`, L); backs.set(key, bands); dirty = true;
  }
  const backs = new Map(), hung = new Set(), drop = (key) => { const L = tiles.get(key); if (!L) return; tiles.delete(key); const gone = new Set(L); stock = stock.filter((b) => !gone.has(b)); lamps.drop(`b${key}`); backs.delete(key); dirty = true; }; let wait = 0;
  if (!solids) { streets.on.add.push((c) => { const F = []; for (let i = 0; i < c.fronts.length; i += 11) F.push(...c.fronts.slice(i, i + 5)); hang(`${c.i},${c.j}`, F); }); streets.on.drop.push((c) => drop(`${c.i},${c.j}`)); }
  function watch(dt) { if (!solids || (wait -= dt) > 0) return; wait = 0.4; for (const k of hung) if (!solids.chunks.has(k)) { hung.delete(k); drop(k); } for (const [k, c] of solids.chunks) if (!hung.has(k)) { hung.add(k); if (c.fronts?.length && near(c.x + 58, c.y + 58) < DOWN + 60) { hang(k, c.fronts, c.x, c.y); wait = 0; return; } /* one square of the city in a picture */ } }
  function show() {
    const { aP, aQ, aS, aU, aF } = mesh.geometry.attributes; let n = 0; for (const L of tiles.values()) for (const b of L) if (n < MAX) { const [s, u, f] = (b.rows = rows(b)); aP.setXYZW(n, b.x, b.y, b.z, Math.atan2(b.ty, b.tx)); aQ.setXYZW(n, b.w, b.H, b.D, b.joint); aS.setXYZW(n, ...s); aU.setXYZW(n, ...u); aF.setXYZW(n++, ...f); }
    mesh.geometry.instanceCount = n; mesh.visible = n > 0; for (const a of [aP, aQ, aS, aU, aF]) a.needsUpdate = true;
  }
  /** The screens that count most for somebody at x, y who looks along fx, fy: the strongest first. */
  const best = []; let seenAt = -1; function shine(x, y, fx, fy) {
    if (Math.abs(W.uTime.value - seenAt) < 0.25) return best; seenAt = W.uTime.value; best.length = 0; if (!mesh?.visible) return best;
    for (const L of tiles.values()) for (let b of L) { if (b.shape === NEWS || b.blade) continue; if (b.part) { if (!b.whole) continue; b = b.whole; } const dx = b.x - x, dy = b.y - y, D = Math.hypot(dx, dy) || 1, face = -(dx * b.nx + dy * b.ny) / D; if (D > 190 || face < 0.05 || (D > 25 && (dx * fx + dy * fy) / D < 0.3)) continue; b.see = ((b.w * b.H * (face + 0.15)) / (D * D + 60)) * (b.z < 40 ? 1 : 0.6); if (b.see > 0.004) best.push(b); }
    best.sort((p, q) => q.see - p.see); let n = 0; for (let i = 0; i < best.length && i < 28 && n < 14; i++) { const b = best[i]; if (streets.clear(x, y, b.x + b.nx * 3, b.y + b.ny * 3) < 0.96) continue; if (b.cr == null) { const [p, q] = PAIRS[b.shape][(b.of || b).pair], c = light[p], d = light[q]; b.cr = (c.r + d.r) / 2; b.cg = (c.g + d.g) / 2; b.cb = (c.b + d.b) / 2; b.R = b.w * 0.78; } best[n++] = b; } best.length = n; return best;
  }
  return { group, tiles, uniforms: U, shine, update(ctx) { watch(ctx?.dt ?? 0.016); if (tex) U.uSet.value = Math.min(1, U.uSet.value + (ctx?.dt ?? 0.016)); if (dirty) { dirty = false; solids?.setPanels([...backs.values()].flat()); if (tiles.size || mesh) { if (!mesh) begin(); show(); } } } };
}
