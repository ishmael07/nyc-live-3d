// The head: skull, muscles, eye sockets with lids, nose, lips, ears and neck as smooth blended solids (signed distances).
// Written in millimetres around the point between the eyes: x forward, y to the side, z up. Measures of an average adult; faces differ by morphs in skin.js.
const { min, max, abs, sqrt, hypot, exp, sin, cos } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? min(a, b) - (h * h) / (4 * k) : min(a, b); }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), k1 = sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2); return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1; };
const cone = (x, y, z, ax, ay, az, ra, bx, by, bz, rb) => { const dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ra - (rb - ra) * t; };
const bump = (x, w) => { const q = x / w; return q * q > 9 ? 0 : exp(-q * q); };

export const HX = -0.002, HZ = 1.652; // where the point between the eyes lies in the body
export const EYE = { x: 60.5, y: 32, z: 0, r: 12 }; // middle and size of an eyeball, mm
/** Edges of the open eye: height of the upper and the lower lid at y (mm from the middle of the face). skin.js draws with the same numbers. */
export const lids = (y) => { const u = clamp((y - 31.8) / 13.9, -1.2, 1.2), b = -0.3 + 1.3 * u, a = 1 - abs(u + 0.12 * (1 - u * u)) ** 2.3, c = 1 - abs(u - 0.14 * (1 - u * u)) ** 2.4; return [b + 4.6 * a, b - 4.8 * c]; };
export const LIPZ = (y) => -71.2 - 0.9 * bump(y, 4) + 0.5 * bump(y - 10, 5) - 0.2 * ss(18, 27, y); // where the lips meet

const RIM = [[5, -2, 1.6, -2], [-1, 5, 2.4, 1], [-3, 15, 2.6, 2.5], [1, 26, 2.8, 3.4], [10, 32.5, 3, 4], [20, 31, 3, 4.4], [26.5, 22, 2.8, 4.6], [28, 10, 2.6, 4.4], [25.5, -2, 2.4, 3.8], [19.5, -13, 2.2, 3], [13, -21, 2.4, 2]], ANTI = [[11, 23, 2.2, 0.5], [17.5, 13, 2.8, 2.2], [18.5, 2, 2.8, 3], [13.5, -9, 2.6, 2.8], [6.5, -14, 2.7, 2.6]], PH = 0.5, TA = 0.2, EC = [-9, 70.5, -13];
const round = (L) => { const o = []; for (let i = 0; i < L.length - 1; i++) { const p = [L[max(0, i - 1)], L[i], L[i + 1], L[min(L.length - 1, i + 2)]]; for (let j = 0; j < 3; j++) { const t = j / 3; o.push(p[0].map((_, c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t))); } } o.push(L[L.length - 1]); return o; }, RIMS = round(RIM), ANTIS = round(ANTI);
const chain = (L, u, v, n) => { let d = 99; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; d = min(d, cone(u, v, n, a[0], a[1], a[3], a[2], b[0], b[1], b[3], b[2])); } return d; };
/** One ear in its own frame: u back and out, v up, n out of the bowl. */
function ear(x, y, z, k) {
  x -= EC[0]; y -= EC[1]; z -= EC[2]; const cp = cos(PH), sp = sin(PH), b = -x * cp + y * sp, n = (x * sp + y * cp) / k, u = (b * cos(TA) - z * sin(TA)) / k, v = (z * cos(TA) + b * sin(TA)) / k; if (u < -16 || u > 42 || v < -42 || v > 46) return 99;
  const bowl = 5.2 * exp(-(((u - 7.5) / 7.5) ** 4) - ((v + 0.5) / 11) ** 4), dish = 2.2 * exp(-(((u - 13) / 12) ** 4) - ((v - 6) / 25) ** 4);
  let d = ell(u - 12.5, v - 5, n - 1 + bowl + dish * 0.6, 15.5, 28, 2.4); d = smin(d, ell(u - 7, v + 20, n - 1.4, 8.6, 9.6, 2.9), 4); d = smin(d, chain(RIMS, u, v, n), 2.2); d = smin(d, chain(ANTIS, u, v, n), 3); d = smin(d, ell(u + 1.5, v + 3.5, n - 3, 3, 5.4, 2.4), 2.5); return d * k;
}
/** The distance to the skin in millimetres. full = false: leave out what a coarse grid cannot show. */
export function face(F) {
  const jw = F ? 0.9 : 1, L = F ? 1.12 : 0.86, nr = F ? 47 : 56;
  return (x, s, z, full = true) => {
    const y = abs(s); let d = ell(x + 15, y, z - 33, 97, 74.5, 84); d = smin(d, ell(x - 25, y, z - 38, 54, 56, 48), 26); if (z > 40) return d; // skull, forehead
    const lo = ss(40, 22, z), e0 = d; // everything of the face fades in below the forehead
    d = smin(d, ell(x - 22, y, z + 32, 58, 55 * (0.5 + 0.5 * jw), 64), 24); // upper jaw
    d = smin(d, ell(x - 52.5, y, z + 68, 34.5, 34 * (0.6 + 0.4 * jw), 29), 14); // teeth and the ring of muscle around the mouth
    d = smin(d, cone(x, y, z, -4, 48 * jw, -70, 11 * jw, 67, 16 * jw, -101, 12 * jw), 20); d = smin(d, cone(x, y, z, -4, 48 * jw, -68, 11 * jw, 0, 60, -20, 9), 16); d = smin(d, ell(x - 71, y, z + 102, 14.5, F ? 15 : 20, F ? 13 : 14.5), 13); // jaw, its angle, chin
    d = smin(d, ell(x - 18, y - 48.5 * jw, z + 43, 30, 13.5, 37), 20); d = smin(d, ell(x - 43, y - 34, z + 45, 28, F ? 23 : 21, 32), 22); // chewing muscle, cheek
    d = smin(d, ell(x - 50, y - 44, z + 22, 16, 14, 11), 20); d = smin(d, cone(x, y, z, 40, 52, -20, 5, -4, 63, -14, 3), 24); // cheekbone and its arch
    d = smin(d, ell(x - 34, y, z + 96, 40, 32 * jw, 17), 16); // floor of the mouth
    let k = cone(x, y, z, -17, 0, -50, nr, -35, 0, -212, nr + 3); k = smin(k, cone(x, y, z, -22, 57 * (F ? 0.9 : 1), -50, 8, 6, 13, -192, 8), 14); if (!F) k = smin(k, ell(x - 24.5, y, z + 147, 8, 8, 13), 18); d = smin(d, k, F ? 15 : 13); // neck with the muscle from behind the ear to the breastbone
    if (z > 0) d = min(e0, e0 + (d - e0) * lo);
    { const t = clamp((y - 8) / 42, 0, 1), bx = (F ? 75.5 : 78) - 16 * t * t, bz = (F ? 15.5 : 13.5) + 8 * t - 7.5 * t * t, r = hypot(x - bx, max(0, y - 48), (z - bz) * 0.8) - (F ? 5 : 6.6) * (1 - 0.35 * t); d = smin(d, r, F ? 13 : 14); } // brow
    d = smax(d, -ell(x - 89, y - 33, z + 0.5, 17, 19.5, 12.5), 14); // eye socket
    if (x > 50 && z > -62 && y < 42) { // nose
      let n = cone(x, y, z, F ? 75 : 77, 0, 9, F ? 5.2 : 6.2, F ? 97 : 98.5, 0, -31, F ? 6.4 : 7.2); n = smin(n, cone(x, y, z, 70, 4, 4, 6.5, 89, 5, -33, 9.4), 8); n = smin(n, cone(x, y, z, 68, 9.5, 2, 5, 82, 10.2, -32, 6.4), 9); n = smin(n, ell(x - 100.6, y - 3.2, z + 34.6, 8.4, F ? 5.8 : 6.8, 7.4), 5);
      if (full) { n = smin(n, ell(x - 90 - 0.25 * (z + 38), y - 11.8, z + 37.6, 9.6, F ? 4.2 : 5, 6.4), 3.8); n = smin(n, ell(x - 95, y, z + 42.2, 9.8, 3.6, 5.4), 5); } d = smin(d, n, 9 - 4 * ss(-26, -36, z)); if (full) d = smax(d, -ell(x - 96 + (y - 7) * 0.5, y - 7.2, z + 45.8, 6.6, 3.1, 5.6), 1.8); }
    if (x > 50 && z < -44 && z > -102 && y < 44) { // lips, the groove under the nose, the fold beside the mouth
      const t = min(1, y / 25), q = 1 - t * t, u = hypot(x - 83.8 + 9.6 * t * t + (F ? 0 : 0.4), z + 67.2 + 3.8 * t * t - 0.6 * bump(y - 5, 4)) - (0.9 + 3.7 * L * q ** 0.8), l = hypot(x - 82.4 + 9 * t * t, z + 75.6 - 4.2 * t * t) - (0.8 + 4.3 * L * q ** 0.8), end = max(0, y - 25);
      d = smin(d, u + end, 5.5); d = smin(d, l + end, 6); if (full) { d += 2.0 * bump(z - LIPZ(y), 1.0) * ss(28, 23, y); d += 0.9 * bump(y, 3.4) * ss(-65, -61, z) * ss(-46, -51, z); d -= 0.5 * bump(y - 5.6, 2.2) * ss(-66, -62, z) * ss(-47, -53, z); d -= 0.9 * bump(hypot((y - 29) * 0.9, z + 72), 4); } d += 1.9 * bump(z + 86.5, 4.6) * ss(26, 8, y); }
    if (full && x > 55 && y > 12 && y < 42 && z < -28 && z > -84) { const t = clamp(((y - 17) * 14 + (z + 38) * -30) / 1096, 0, 1), e = (y - 17 - 14 * t) * 0.906 + (z + 38 + 30 * t) * 0.42; d += (F ? 0.45 : 0.75) * (bump(e, 2.8) - 0.6 * bump(e - 6.5, 5)) * ss(0, 0.25, t + 0.05) * ss(1, 0.7, t); }
    if (x > 40 && z < 24 && z > -24 && y > 8 && y < 56) { // lids: skin over the ball, a slit for the eye, the fold above
      const r = hypot(x - EYE.x, y - EYE.y, z); if (!full) d = smin(d, r - 13, 5); else {
        d = smin(d, r - 13.6, 5.5); const [a, b] = lids(y), fold = z - a - 3.4 + 1.2 * ss(38, 46, y), on = ss(52, 44, y) * ss(13, 20, y); d += (F ? 0.95 : 0.75) * bump(fold, 1.0) * on * ss(-2, 0.5, z - a) - 0.7 * bump(fold - 3.2, 2.6) * on; d += 0.5 * bump(z - b + 5.5, 1.6) * on; // the bag under the eye begins with a soft line
        const open = min(a - z, z - b), back = 66.5 - 11.5 * clamp((y - 18) / 28, 0, 1); d = smax(d, min(open, r - 11, x - back), 0.7); d = smin(d, ell(x - 69.2, y - 18.8, z + 1.4, 2.6, 2.0, 1.7), 1.2); } }
    if (full && y > 52 && x > -60 && x < 14 && z > -60 && z < 34) d = smin(d, ear(x, y, z, F ? 0.93 : 1), 4);
    return d; };
}
