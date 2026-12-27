// The great flights of steps, platforms, columns and blocks before the famous houses (skin/tops.js), for feet and shoulders: what bears whoever walks there, and what holds him. The same measures as the pictures, written down while those are made.
// Ten numbers each: kind, middle x, y (metres of the chunk), direction, length along the wall, depth away from it, two heights, row of the house, the foot of a flight.
//   0 a flight: how many steps, how high it is at its back  1 a block or a platform: its foot, its top  2 a column (radius twice): foot, top
import { hills } from '../../height.js';
const { abs, cos, sin, min, max, hypot, floor, sign } = Math, KERB = 0.15, UP = 0.55, TALL = 1.75;
export const HOLD = 10;
/** Writes one down. B(u, v): the place u metres along the wall and v before it; a..b along, c..d away from it. */
export function hold(R, kind, B, a, b, c, d, z0, z1, row, low = 0) { if (!R || (kind && z0 > 9)) return; const p = B((a + b) / 2, (c + d) / 2), q = B((a + b) / 2 + 1, (c + d) / 2); R.push(kind, p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]), b - a, d - c, z0, z1, row, low); }
/** How high a flight is v metres from its middle, away from the wall: the tread, or the slope over the edges of the steps as one walks it. */
const flight = (R, k, v, tread) => { const n = R[k + 6], D = R[k + 5], t = min(1, max(0, (D / 2 - v) / D)); return R[k + 9] + (R[k + 7] - R[k + 9]) * (tread ? min(n, floor(t * n + 1e-6) + 1) / n : min(1, t + 0.5 / n)); };
/** The highest place that bears a foot at x, y for one who stands z metres over the ground there: metres over the ground, or null. c: a chunk of the city with its `holds`. */
export function heightOn(c, x, y, z, tread = false) {
  const R = c.holds; let best = null; for (let k = 0; k < R.length; k += HOLD) { if (R[k] === 2) continue; const dx = x - c.x - R[k + 1], dy = y - c.y - R[k + 2], l = R[k + 4] / 2, w = R[k + 5] / 2; if (abs(dx) > l + w || abs(dy) > l + w) continue; const s = sin(R[k + 3]), q = cos(R[k + 3]), v = dx * s - dy * q; if (abs(dx * q + dy * s) > l + 0.02 || abs(v) > w + 0.02) continue;
    const h = KERB + foot(c, k) + (R[k] ? R[k + 7] : flight(R, k, v, tread)) - (hills.on ? hills.land(x, y) : 0); if (h > 0.02 && (!R[k] /* steps are solid down to the ground: nobody and no lens is under them */ || h < z + UP + 0.1) && (best === null || h > best)) best = h; } return best;
}
const foot = (c, k) => (c.foot ? c.foot[c.holds[k + 8] * 4] : 0);
/** Pushes a circle out of whatever is higher than a step for one who stood z metres over the ground at x0, y0. */
export function holdOff(c, p, r, z, x0, y0) {
  const R = c.holds; let hit = false, H = z + (hills.on ? hills.land(x0, y0) : 0); const on = heightOn(c, p[0], p[1], z); if (on !== null) H = max(H, on + (hills.on ? hills.land(p[0], p[1]) : 0)); // on the steps he is about to be as high as they are under him
  for (let it = 0; it < 2; it++) { let moved = false; for (let k = 0; k < R.length; k += HOLD) {
    const kind = R[k], l = R[k + 4] / 2, w = R[k + 5] / 2, dx = p[0] - c.x - R[k + 1], dy = p[1] - c.y - R[k + 2]; if (abs(dx) > l + w + r || abs(dy) > l + w + r) continue; const base = KERB + foot(c, k), top = base + R[k + 7]; if (top <= H + UP) continue; if (kind && base + R[k + 6] > H + TALL) continue;
    if (kind === 2) { const d = hypot(dx, dy), D = w + r; if (d >= D || d < 1e-6) continue; p[0] += (dx / d) * (D - d); p[1] += (dy / d) * (D - d); moved = true; continue; }
    const s = sin(R[k + 3]), q = cos(R[k + 3]), u = dx * q + dy * s, v = dx * s - dy * q, eu = max(-l, min(l, u)), ev = max(-w, min(w, v)); if (!kind && base + flight(R, k, ev, false) <= H + UP) continue; let gu = 0, gv = 0; const d = hypot(u - eu, v - ev); if (d >= r) continue;
    if (d > 1e-6) { gu = ((u - eu) / d) * (r - d); gv = ((v - ev) / d) * (r - d); } else if (l - abs(u) < w - v) gu = (sign(u) || 1) * (l - abs(u) + r); else gv = w - v + r; /* within: out at the nearer side, or to the street */ p[0] += gu * q + gv * s; p[1] += gu * s - gv * q; moved = true; } if (!moved) break; hit = true; } return hit;
}
