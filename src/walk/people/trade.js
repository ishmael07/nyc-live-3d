// Who sells at the small carts, fruit stands and tables of the street, and who stands before them. props.js says in c.trade what is put up at this hour: rows [x, y, z, heading, ..., { kind }]; a stand looks at the walk (its -x), the road is behind it (+x).
const { cos, sin, atan2, floor, min } = Math, hash = (a, b, c = 0) => { const v = sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - floor(v); };
/** For each kind: [where the seller stands across and along, how high, how he is turned, how tall he may be], [how deep and wide the stand is], how many wait or look on a quiet street, how many more on a busy one, in a line or side by side. */
export const TRADES = {
  hotdog: { at: [0.76, 0.06, 0, 0, 1], size: [0.40, 0.95], some: 2.2, more: 2.4, line: 0.35, apron: 0.7 }, coffee: { at: [-0.10, 0.66, 0.30, 0, 0.9], size: [0.68, 1.15], some: 2.4, more: 3.2, line: 0.66, apron: 0.6 }, nuts: { at: [0.66, -0.06, 0, 0, 1], size: [0.34, 0.62], some: 1.5, more: 1.6, line: 0.0, apron: 0.5 },
  fruit: { at: [0.90, 0.22, 0, 0, 1], size: [0.60, 1.25], some: 1.7, more: 1.8, apron: 0.5 }, table0: { at: [-0.06, 1.28, 0, 0.55, 1], size: [0.38, 0.92], some: 1.8, more: 1.8 }, table1: { at: [0.26, 1.30, 0, 0.45, 1], size: [0.38, 0.92], some: 2.1, more: 1.6 }, table2: { at: [-0.04, 1.26, 0, 0.60, 1], size: [0.38, 0.92], some: 1.6, more: 1.8 },
};
/** The people of one stand, in the form of scenes.js plan(). free(x, y): may somebody stand there? */
export function tradesmen(t, free, hot = 0) {
  const T = TRADES[t[9].kind], out = []; if (!T) return out; const [x, y, z, a] = t, c = cos(a), s = sin(a), at = (u, v) => [x + c * u - s * v, y + s * u + c * v], add = (p, heading, move, need, more) => out.push({ x: p[0], y: p[1], z, heading, move, need, seed: hash(p[0], p[1], heading), stand: true, ...more }), side = hash(x, y, 9) < 0.5 ? 1 : -1;
  const [u, v, up, turn, tall] = T.at; add(at(u, v), a + Math.PI + turn, 'work', 0.05, { z: z + up, fixed: true, sells: true, raised: up > 0, tall, as: T.apron > hash(x, y, 6) ? 'vendor' : null }); const n = floor(hash(x, y, 3) * T.some + hot * T.more), front = -T.size[0] - 0.62;
  if (T.line !== undefined) { let px = 0, py = 0; for (let k = 0; k < n; k++) { const q = hash(x, y, k + 21), m = Math.max(0, k - 1), p = at(front - 0.74 * min(k, 1) - 0.1 * min(1, m), T.line + (q - 0.5) * 0.16 + side * 0.72 * m); if (!free(p[0], p[1])) break; add(p, (k ? atan2(py - p[1], px - p[0]) : a) + (q - 0.5) * 0.5, k ? ['read', 'stand', 'cold', 'folded', 'read'][floor(q * 5)] : 'stand', 0.3 + k * 0.12); [px, py] = p; } }
  else for (let k = 0; k < min(n, 3); k++) { const q = hash(x, y, k + 31), p = at(front - q * 0.16, side * (k - 0.9) * 0.74 + (q - 0.5) * 0.2); if (free(p[0], p[1])) add(p, a + (q - 0.5) * 0.5, q > 0.72 ? 'folded' : q > 0.36 ? 'shopstand' : 'stand', 0.3 + k * 0.16 + q * 0.2, { fair: true }); } // side by side, looking at what lies there
  return out;
}
