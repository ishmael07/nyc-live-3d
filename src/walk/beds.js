// What people plant round the street trees, by the time of the year: crocuses in the first warm days of March, daffodils and tulips in April, begonias from May to September, mums from the middle of September until the frost. About every fourth bed; the others stay earth and lilyturf.
//   beds = createBeds({ material, group, low })   beds.add(key, rows)   beds.drop(key)   beds.update(state)   state: year.state
// A row is one of trees.js' pits: [x, y, z, heading, size]; 2.7 m along the kerb, 1.4 m deep, the trunk in the middle.
import * as THREE from 'three';
import { Herd, Kit } from './kit.js';

const { sin, cos, hypot, PI, abs, round, max, min } = Math, rnd = (a, b, c = 0) => { const v = sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
const rgb = (r, g, b) => new THREE.Color(r, g, b), LEAF = [0.050, 0.092, 0.034];
/** A leaf or petal of four corners and a tip: from p along (dx, dy, dz), half as wide as w. */
const blade = (k, p, d, w, bend = 0) => { const l = hypot(d[0], d[1]) || 1, sx = -d[1] / l, sy = d[0] / l, at = (t, s) => k.vert(p[0] + d[0] * t + sx * w * s, p[1] + d[1] * t + sy * w * s, p[2] + d[2] * t - bend * t * t, d[0] * 0.5 + sx * s * 0.5, d[1] * 0.5 + sy * s * 0.5, 0.8), a = at(0, -0.5), b = at(0, 0.5), c = at(0.5, 1), e = at(0.5, -1), f = at(1, 0); k.i.push(a, b, c, a, c, e, e, c, f, c, b, a, e, c, a, f, c, e); };
const stem = (k, x, y, h, lx, ly) => { k.set(rgb(0.062, 0.108, 0.036), 0.7); for (const [u, v] of [[0.0035, 0], [0, 0.0035]]) { const a = k.vert(x - u, y - v, 0, v, -u, 0.4), b = k.vert(x + u, y + v, 0, v, -u, 0.4), c = k.vert(x + lx + u, y + ly + v, h, v, -u, 0.4), d = k.vert(x + lx - u, y + ly - v, h, v, -u, 0.4); k.i.push(a, b, c, a, c, d, c, b, a, d, c, a); } };
/** The cup of a tulip or crocus: rings, open at the top. */
const cup = (k, x, y, z, r, h, col, seg) => { const ring = [[0.46, 0], [1.0, 0.46], [0.74, 1]].map(([q, t], j) => { k.set(rgb(col[0] * (0.72 + 0.32 * t), col[1] * (0.72 + 0.32 * t), col[2] * (0.72 + 0.32 * t)), 0.55); return Array.from({ length: seg }, (_, i) => { const a = (i / seg) * 2 * PI, tip = j === 2 ? (i % 2 ? 0.80 : 1.08) : 1; return k.vert(x + cos(a) * r * q, y + sin(a) * r * q, z + h * t * tip, cos(a), sin(a), 0.35 - (1 - t) * 0.6); }); }); for (let j = 0; j < 2; j++) for (let i = 0; i < seg; i++) { const a = ring[j][i], b = ring[j][(i + 1) % seg], c = ring[j + 1][(i + 1) % seg], d = ring[j + 1][i]; k.i.push(a, b, c, a, c, d); if (j === 1) k.i.push(c, b, a, d, c, a); } /* of the inside one sees the rim and, a little lower, the dark */ const m = k.vert(x, y, z + h * 0.34, 0, 0, 1); for (let i = 0; i < seg; i += 2) k.i.push(m, ring[1][i], ring[1][(i + 2) % seg]); };
/** Places in the bed, in drifts on both sides of it, never at the trunk. */
const places = (n, seed) => { const o = []; for (let i = 0; o.length < n && i < n * 6; i++) { const c = i % 8, back = c % 2, cx = ((c >> 1) - 1.5) * 0.60 + (back ? 0.12 : -0.12) + (rnd(c, seed, 1) - 0.5) * 0.14, cy = (back ? 0.30 : -0.30) + (rnd(c, seed, 2) - 0.5) * 0.14, x = cx + (rnd(i, seed, 3) + rnd(i, seed, 4) - 1) * 0.36, y = cy + (rnd(i, seed, 5) + rnd(i, seed, 6) - 1) * 0.28; if (abs(x) < 1.2 && abs(y) < 0.6 && hypot(x, y) > 0.30) o.push([x, y]); } return o; };
const TULIP = [[0.46, 0.035, 0.030], [0.62, 0.34, 0.030], [0.60, 0.20, 0.26], [0.62, 0.58, 0.50], [0.20, 0.035, 0.12]], CROCUS = [[0.26, 0.14, 0.42], [0.58, 0.55, 0.60], [0.62, 0.38, 0.035]], MUM = [[0.55, 0.32, 0.030], [0.36, 0.060, 0.045], [0.52, 0.19, 0.030], [0.34, 0.10, 0.20]], BEGONIA = [[0.58, 0.10, 0.12], [0.62, 0.55, 0.53], [0.60, 0.24, 0.30]];
export const MAKE = {
  tulip(low) { const k = new Kit(); places(low ? 18 : 49, 3).forEach(([x, y], i) => { const h = 0.24 + 0.12 * rnd(i, 1), lx = (rnd(i, 2) - 0.5) * 0.06, ly = (rnd(i, 3) - 0.5) * 0.06; stem(k, x, y, h, lx, ly); for (let j = 0; j < 2; j++) { const a = rnd(i, 0, 4) * 6.283 + j * 2.6, t = 0.8 + 0.4 * rnd(i, j, 5); k.set(rgb(0.072 * t, 0.118 * t, 0.066 * t), 0.6); blade(k, [x, y, 0], [cos(a) * 0.09, sin(a) * 0.09, 0.20 + 0.05 * rnd(i, j, 6)], 0.023, 0.03); } if (i % 7 === 6) { k.set(rgb(0.60, 0.46, 0.03), 0.6); for (let j = 0; j < 6; j++) blade(k, [x + lx, y + ly, h], [cos(j * 1.047) * 0.034, sin(j * 1.047) * 0.034, 0.008], 0.011); cup(k, x + lx, y + ly, h, 0.011, 0.022, [0.62, 0.30, 0.02], 6); } else cup(k, x + lx, y + ly, h, 0.024, 0.052, TULIP[i % 5 < 3 ? 0 : (i * 3) % 5], low ? 5 : 6); }); return k.done(); },
  crocus(low) { const k = new Kit(); places(low ? 18 : 54, 8).forEach(([x, y], i) => { const h = 0.045 + 0.03 * rnd(i, 1); for (let j = 0; j < 3; j++) { const a = rnd(i, j, 4) * 6.283; k.set(rgb(0.060, 0.105, 0.040), 0.6); blade(k, [x, y, 0], [cos(a) * 0.05, sin(a) * 0.05, 0.07], 0.003, 0.02); } cup(k, x, y, h * 0.6, 0.013, 0.042, CROCUS[Math.floor(rnd(i, 7) * 3)], low ? 4 : 6); }); return k.done(); },
  mum(low) { return mound(low, MUM, 7, 0.205, 84, 0.0155, 34); },
  begonia(low) { return mound(low, BEGONIA, 9, 0.215, 38, 0.0155, 64); },
};
/** Round plants with many heads: leaves that stand out of a dome, flowers on top of them. */
function mound(low, C, n, R, heads, r, leaves) {
  const k = new Kit(), up = 0.165 / R, full = R / 0.165; for (let q = 0; q < n; q++) { const x = ((q * 0.618 + 0.1) % 1 - 0.5) * 2.2, y = ((q % 2) - 0.5) * 0.72 + (rnd(q, n, 1) - 0.5) * 0.12; if (hypot(x, y) < 0.34) continue; const s = R * (0.8 + 0.35 * rnd(q, n, 2)), col = C[q % C.length];
    const N = low ? 22 : leaves; for (let i = 0; i < N; i++) { const z = 1 - (i + 0.5) / N, a = i * 2.39996, c = Math.sqrt(1 - z * z), t = (0.55 + 0.6 * rnd(i, q, 3)) * (0.5 + 0.5 * z); k.set(rgb(LEAF[0] * t, LEAF[1] * t, LEAF[2] * t), 0.75); const ux = cos(a) * c, uy = sin(a) * c, big = (1 + 0.6 * rnd(i, q, 8)) * full; blade(k, [x + ux * s * 0.78, y + uy * s * 0.78, 0.01 + z * s * 0.72 * up], [(ux * 0.045 + cos(a + 1.3) * 0.022) * big, (uy * 0.045 + sin(a + 1.3) * 0.022) * big, 0.018 + z * 0.012], 0.019 * big, 0.012); }
    const H = low ? round(heads * 0.45) : heads; for (let i = 0; i < H; i++) { const z = min(1, max(0.12, 0.16 + 0.84 * (1 - (i + 0.5) / H) + (rnd(i, q, 9) - 0.5) * 0.16)), a = i * 2.39996 + 1 + (rnd(i, q, 10) - 0.5) * 0.7, c = Math.sqrt(max(0, 1 - z * z)), t = 0.60 + 0.55 * rnd(i, q, 5), px = x + cos(a) * c * s * 1.02, py = y + sin(a) * c * s * 1.02, pz = 0.022 + z * s * 0.92 * up; k.set(rgb(col[0] * t * 0.6, col[1] * t * 0.6, col[2] * t * 0.6), 0.7); const m = k.vert(px, py, pz + 0.004, cos(a) * c, sin(a) * c, z), id = []; k.set(rgb(col[0] * t, col[1] * t, col[2] * t), 0.7); const e = r * (0.75 + 0.95 * rnd(i, q, 6)) * (low ? 1.5 : 1); for (let j = 0; j < 6; j++) { const b = (j / 6) * 6.283 + i; id.push(k.vert(px + cos(b) * e * (0.35 + 0.65 * z), py + sin(b) * e * (0.35 + 0.65 * z), pz - (cos(b) * cos(a) + sin(b) * sin(a)) * e * c * 0.8, cos(a) * c + cos(b) * 0.4, sin(a) * c + sin(b) * 0.4, z + 0.2)); } for (let j = 0; j < 6; j++) k.i.push(m, id[j], id[(j + 1) % 6]); }
  } return k.done();
}
export function createBeds({ material, group, low }) {
  const herds = {}, all = new Map(); let now = '';
  const fill = (h, key, rows) => h.add(key, rows.map((r) => [...r.slice(0, 4), 1]));
  return {
    herds, get now() { return now; },
    /** pits: rows of trees.js. Which of them somebody looks after follows from the place. */
    add(key, pits) { const rows = pits.filter((r) => rnd(round(r[0]), round(r[1]), 7) < 0.26); if (!rows.length) return; all.set(key, rows); if (now) fill(herds[now], key, rows); },
    drop(key) { all.delete(key); for (const h of Object.values(herds)) h.drop(key); },
    /** What stands there on this day; nothing is made that is not wanted. */
    update(s) { const w = !s ? '' : s.crocus > 0.2 ? 'crocus' : s.tulip > 0.15 ? 'tulip' : s.beds === 'summer' ? 'begonia' : s.beds === 'mums' ? 'mum' : ''; if (w !== now) { if (now) for (const k of all.keys()) herds[now].drop(k); now = w; if (w) { herds[w] ||= new Herd(MAKE[w](low), material, group, { cast: false, max: 12 }); for (const [k, r] of all) fill(herds[w], k, r); } } for (const h of Object.values(herds)) h.flush(); },
  };
}
