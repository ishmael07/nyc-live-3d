// The furniture of the city's parks: benches with hoops of iron as arm rests (the pattern of the 1939 fair) and the lamp post with its lantern of glass and ribs. Three levels each: l = 0 at arm's length, 1 across the lawn, 2 far off.
import { Kit } from './kit.js';

const IRON = [0x171b19, 0.55, 0.35], WOOD = [0x54493d, 0x4a3f35, 0x5c5144, 0x504539];
export const PARK = {
  /** Looks along +x; 2.36 m wide, so that a row of them has no gaps. */
  bench(l) {
    const k = new Kit(), Y = l < 2 ? [-1.14, -0.34, 0.34, 1.14] : [-1.14, 1.14], slat = (i, x0, z0, x1, z1, t) => { k.set(WOOD[i & 3], 0.82); if (l > 1) k.col.multiplyScalar(0.62); /* the gaps between the slats */ const dx = x1 - x0, dz = z1 - z0, q = Math.hypot(dx, dz), nx = (-dz / q) * t, nz = (dx / q) * t, a = [x0, z0], b = [x1, z1], c = [x1 + nx, z1 + nz], d = [x0 + nx, z0 + nz], y0 = -1.175, y1 = 1.175; for (const [p, r] of l < 2 ? [[a, b], [b, c], [c, d], [d, a]] : [[c, d], [a, b]]) k.quad([p[0], y0, p[1]], [p[0], y1, p[1]], [r[0], y1, r[1]], [r[0], y0, r[1]]); if (!l) for (const y of [y0, y1]) { const P = y < 0 ? [a, b, c, d] : [d, c, b, a]; k.quad(...P.map((p) => [p[0], y, p[1]])); } };
    const seat = l < 2 ? 5 : 1, back = l < 2 ? 4 : 1; for (let i = 0; i < seat; i++) { const w = 0.46 / seat, x = -0.17 + i * w; slat(i, x, 0.405 + i * 0.4 * w * 0.12, x + w * 0.86, 0.405 + (i + 1) * 0.4 * w * 0.12, 0.034); } // front edge a little higher
    for (let i = 0; i < back; i++) { const h = 0.40 / back, z = 0.50 + i * h; slat(i + 1, -0.215 - (z - 0.5) * 0.22, z, -0.215 - (z + h * 0.84 - 0.5) * 0.22, z + h * 0.84, 0.032); }
    k.set(...IRON); for (const y of Y) {
      const leg = (P, r) => k.tube(P, r, l ? 4 : 6); if (l < 2) { leg([[0.27, y, 0], [0.25, y, 0.2], [0.20, y, 0.40]], 0.018); leg([[-0.30, y, 0], [-0.24, y, 0.2], [-0.19, y, 0.40], [-0.225, y, 0.55], [-0.31, y, 0.90]], 0.018); leg([[-0.20, y, 0.392], [0.29, y, 0.408]], 0.016); } else { k.box(-0.28, y - 0.02, 0, 0.26, y + 0.02, 0.4); k.box(-0.30, y - 0.02, 0.4, -0.24, y + 0.02, 0.88); }
      const n = [18, 10, 6][l], m = l ? 3 : 6, R = 0.185, t = l < 2 ? 0.0145 : 0.018, b = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n) * Math.PI * 2, e = (j / m) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), u = Math.cos(e), v = Math.sin(e); b.push(k.vert(0.045 + c * (R + u * t), y + v * t, 0.61 + q * (R + u * t), c * u, v, q * u)); } // the hoop
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = b[i * (m + 1) + j], c = b[i * (m + 1) + j + 1], d = b[(i + 1) * (m + 1) + j], e = b[(i + 1) * (m + 1) + j + 1]; k.i.push(a, c, e, a, e, d); }
    }
    return k.done();
  },
  /** 3.9 m high, cast iron and a lantern that throws its light down and around. */
  lamp(l) {
    const k = new Kit(), s = [16, 10, 6][l]; k.set(...IRON);
    k.turn(l < 2 ? [[0.235, 0], [0.235, 0.09], [0.235, 0.09], [0.20, 0.13], [0.175, 0.17], [0.165, 0.42], [0.165, 0.42], [0.185, 0.45], [0.18, 0.50], [0.12, 0.58], [0.092, 0.72], [0.092, 0.72], [0.105, 0.75], [0.09, 0.79]] : [[0.23, 0], [0.18, 0.45], [0.09, 0.75]], s);
    if (!l) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); k.tube([[c * 0.074, q * 0.074, 0.8], [c * 0.052, q * 0.052, 3.0]], [0.013, 0.010], 4); } // flutes
    k.turn([[0.077, 0.78], [0.054, 3.02]], s); if (l < 2) k.turn([[0.054, 2.98], [0.085, 3.02], [0.085, 3.05], [0.06, 3.09], [0.07, 3.14], [0.115, 3.24], [0.15, 3.28], [0.15, 3.31]], s); else k.turn([[0.054, 3.0], [0.15, 3.3]], s);
    k.set(0xf1ead6, 0.28, 0, 1.5).turn(l < 2 ? [[0.135, 3.31], [0.175, 3.42], [0.185, 3.52], [0.165, 3.66], [0.12, 3.75]] : [[0.14, 3.31], [0.185, 3.52], [0.12, 3.75]], s); k.set(...IRON);
    if (l < 2) for (let i = 0, n = l ? 4 : 8; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); k.tube([[0.142, 3.31], [0.183, 3.42], [0.193, 3.52], [0.172, 3.66], [0.125, 3.76]].map(([r, z]) => [c * r, q * r, z]), 0.007, l ? 3 : 4); }
    k.turn(l < 2 ? [[0.17, 3.735], [0.175, 3.76], [0.13, 3.82], [0.06, 3.86], [0.025, 3.875], [0.03, 3.92], [0, 3.98]] : [[0.17, 3.74], [0, 3.92]], s); return k.done();
  },
};
/** The three levels, the nearest first; plain: the phone starts with the middle one. */
export const parkLevels = (name, plain) => (plain ? [1, 2, 2] : [0, 1, 2]).map((l) => PARK[name](l));

/** Round obstacles along the foot of the rocks in a piece of ground: [x, y, radius, ...] in metres of the chunk. They stand where the rock is knee-high, on every edge of the mesh that
 *  passes this height, so that the ring has no gap however steep the flank is. pos, kind, idx: attributes and index of its mesh; kind 9 is rock. */
export function rockPosts(pos, kind, idx, z = 0.62) {
  const out = [], seen = new Set(), edge = (a, b) => { const p = pos[a * 3 + 2] - z, q = pos[b * 3 + 2] - z; if (p > 0 === q > 0) return; const f = p / (p - q), x = pos[a * 3] + (pos[b * 3] - pos[a * 3]) * f, y = pos[a * 3 + 1] + (pos[b * 3 + 1] - pos[a * 3 + 1]) * f, k = Math.round(x / 0.6) * 1024 + Math.round(y / 0.6); if (seen.has(k)) return; seen.add(k); out.push(x, y, 0.55); };
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if (kind[a] !== 9 || kind[b] !== 9 || kind[c] !== 9) continue; edge(a, b); edge(b, c); edge(c, a); } return out;
}
