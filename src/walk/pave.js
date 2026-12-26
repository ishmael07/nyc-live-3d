// What the streets are paved with: which ones still have their granite blocks, how worn each roadway is, and how one street passes into the next.
import { toLocal } from '../geo.js';

// Streets with granite blocks (setts) today: name, west, south, east, north. From the landmark districts of the city and its street works.
const SETTS = [
  ['Crosby Street', -74.0010, 40.7185, -73.9940, 40.7262], ['Mercer Street', -74.0030, 40.7192, -73.9966, 40.7258], ['Greene Street', -74.0035, 40.7200, -73.9970, 40.7259], ['Wooster Street', -74.0040, 40.7208, -73.9982, 40.7268], ['Bond Street', -73.9955, 40.7258, -73.9920, 40.7278], // SoHo, NoHo
  ['Gansevoort Street', -74.0100, 40.7385, -74.0040, 40.7402], ['Little West 12th Street', -74.0095, 40.7392, -74.0060, 40.7412], ['West 13th Street', -74.0090, 40.7395, -74.0054, 40.7420], ['9th Avenue', -74.0070, 40.7388, -74.0045, 40.7413], ['Washington Street', -74.0092, 40.7392, -74.0070, 40.7411], // Meatpacking
  ['Bank Street', -74.0100, 40.7355, -74.0062, 40.7372], ['Jane Street', -74.0105, 40.7375, -74.0066, 40.7392], ['West 12th Street', -74.0100, 40.7370, -74.0066, 40.7380], ['Weehawken Street', -74.0105, 40.7320, -74.0092, 40.7335], // West Village
  ['Harrison Street', -74.0108, 40.7180, -74.0084, 40.7196], ['Jay Street', -74.0104, 40.7172, -74.0084, 40.7186], ['Laight Street', -74.0125, 40.7210, -74.0080, 40.7230], ['Vestry Street', -74.0124, 40.7220, -74.0078, 40.7234], ['Desbrosses Street', -74.0115, 40.7230, -74.0085, 40.7240], ['Watts Street', -74.0112, 40.7230, -74.0088, 40.7245], // Tribeca
  ['Stone Street', -74.0130, 40.7034, -74.0092, 40.7050], ['Front Street', -74.0046, 40.7060, -74.0008, 40.7087], ['Water Street', -74.0040, 40.7066, -73.9996, 40.7096], ['Peck Slip', -74.0030, 40.7068, -74.0004, 40.7092], ['Beekman Street', -74.0040, 40.7060, -74.0020, 40.7083], ['Fulton Street', -74.0048, 40.7058, -74.0022, 40.7080], // the old port
  ['Water Street', -73.9935, 40.7018, -73.9795, 40.7046], ['Plymouth Street', -73.9912, 40.7028, -73.9795, 40.7048], ['John Street', -73.9890, 40.7034, -73.9795, 40.7055], ['Washington Street', -73.9905, 40.7016, -73.9885, 40.7048], ['Adams Street', -73.9896, 40.7018, -73.9874, 40.7046], ['Pearl Street', -73.9886, 40.7012, -73.9866, 40.7046], ['Jay Street', -73.9874, 40.7012, -73.9854, 40.7050], ['Bridge Street', -73.9860, 40.7012, -73.9836, 40.7050], ['Main Street', -73.9916, 40.7020, -73.9896, 40.7040], ['Front Street', -73.9836, 40.7012, -73.9795, 40.7032], ['Hudson Avenue', -73.9822, 40.7016, -73.9796, 40.7048], // DUMBO and Vinegar Hill
  ['Joralemon Street', -74.0005, 40.6920, -73.9950, 40.6950], ['College Place', -73.9955, 40.6952, -73.9935, 40.6975], ['Grace Court Alley', -73.9972, 40.6932, -73.9948, 40.6946], ['Hunts Lane', -73.9955, 40.6928, -73.9930, 40.6942], // Brooklyn Heights
  ['Beard Street', -74.0170, 40.6718, -74.0105, 40.6765], ['Van Dyke Street', -74.0188, 40.6745, -74.0140, 40.6785], ['Reed Street', -74.0176, 40.6742, -74.0155, 40.6760], ['Coffey Street', -74.0188, 40.6764, -74.0152, 40.6795], ['Conover Street', -74.0186, 40.6742, -74.0150, 40.6768], // Red Hook
].map(([n, w, s, e, k]) => [n, ...toLocal(w, s), ...toLocal(e, k)]);
/** Is this street, at this place (local metres), paved with granite blocks? */
export const setts = (name, x, y) => !!name && SETTS.some((q) => q[0] === name && x >= q[1] && y >= q[2] && x <= q[3] && y <= q[4]);

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** State of a roadway, 0 (broken) to 10 (new). The city writes 0 where it has not rated a street: that is no ruin, just an ordinary one. */
export const rating = (info, x = 0, y = 0) => { const r = info?.rating || 0; return r > 0 ? Math.min(10, r) : 6.2 + 1.8 * hash(Math.round(x / 9), Math.round(y / 9)); };

/** One direction for a whole block when it is as good as straight: map outlines wobble a little, and every wobble would shift all joints and lanes. */
export function bearings(p) {
  const n = p.length, dx = p[n - 2] - p[0], dy = p[n - 1] - p[1], L = Math.hypot(dx, dy), o = []; let off = 0; if (L > 1) for (let k = 2; k < n - 2; k += 2) off = Math.max(off, Math.abs((p[k] - p[0]) * dy - (p[k + 1] - p[1]) * dx) / L);
  const one = L > 1 && off < Math.max(1.2, L * 0.012); for (let k = 0; k + 3 < n; k += 2) o.push(one ? Math.atan2(dy, dx) : Math.atan2(p[k + 3] - p[k + 1], p[k + 2] - p[k])); return o;
}
/**
 * Paving of a square of n x n points, `h` metres apart, whose corner lies at X, Y: four bytes per point.
 * 0: direction of the street (256 = half a turn), 1: rating x 25, blended where streets meet, 2: junction (no lanes to follow), 3: 255 = granite blocks.
 * The wider street runs through a junction and the other one ends at its kerb line, with a straight cut, as crews lay it.
 * own: filled for the caller with the street each point belongs to (e = its number + 1), how far along it lies (s), how far beside its middle (o, positive = left) and whether the street was drawn against the direction in 0 (t = -1).
 */
export function paving(net, X, Y, n, h, x0 = 0, y0 = 0, own = null) {
  const side = new Uint8Array(n * n * 4), sum = new Float64Array(n * n), val = new Float64Array(n * n), top = new Float64Array(n * n), best = new Float64Array(n * n).fill(1e9), S = (n - 1) * h, on = (v) => Math.max(0, Math.min(n - 1, v)); for (let k = 0; k < n * n; k++) side[k * 4 + 1] = 200;
  const cap = (q, e) => { let c = 0; if (q?.out) for (const o of q.out) if (o.e !== e && !same(o.e, e, q)) c = Math.max(c, o.e.w / 2); return c; };
  for (let no = 0; no < net.edges.length; no++) {
    const e = net.edges[no], p = e.pts, m = p.length, R = e.w / 2 + 34; let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9; for (let k = 0; k < m; k += 2) { a0 = Math.min(a0, p[k]); a1 = Math.max(a1, p[k]); b0 = Math.min(b0, p[k + 1]); b1 = Math.max(b1, p[k + 1]); } if (a0 > X + S + R || a1 < X - R || b0 > Y + S + R || b1 < Y - R) continue;
    const mx = p[(m >> 2) * 2] + x0, my = p[(m >> 2) * 2 + 1] + y0, w = rating(e.info, mx, my) * 25, g = setts(e.name, (p[0] + p[m - 2]) / 2 + x0, (p[1] + p[m - 1]) / 2 + y0) ? 255 : 0, B = bearings(p), ends = [cap(e.a, e), cap(e.b, e)], big = e.w * 0.25;
    for (let k = 0, s = 0, run = 0, L = 0; k + 3 < m; k += 2, s++, run += L) {
      const ax = p[k] - X, ay = p[k + 1] - Y, dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1]; L = Math.hypot(dx, dy); if (L < 0.1) continue; const ux = dx / L, uy = dy / L, i0 = on(Math.ceil((Math.min(ax, ax + dx) - R) / h)), i1 = on(Math.floor((Math.max(ax, ax + dx) + R) / h)), j0 = on(Math.ceil((Math.min(ay, ay + dy) - R) / h)), j1 = on(Math.floor((Math.max(ay, ay + dy) + R) / h)), th = ((B[s] % Math.PI) + Math.PI) % Math.PI, a = Math.round((th / Math.PI) * 256) & 255, turn = Math.cos((a * Math.PI) / 256) * ux + Math.sin((a * Math.PI) / 256) * uy < 0 ? -1 : 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * h - ax, y = j * h - ay, u = x * ux + y * uy, v = Math.abs(y * ux - x * uy), out = u < 0 ? -u : u > L ? u - L : 0, q = j * n + i, d = Math.sqrt(out * out + v * v) - e.w / 2;
        const key = d > 0 ? d : -e.w; if (key < best[q]) { best[q] = key; side[q * 4] = a; if (own) { own.e[q] = no + 1; own.s[q] = run + Math.max(0, Math.min(L, u)); own.o[q] = y * ux - x * uy; own.t[q] = turn; } } // the nearest street gives the paving its direction, on the roadway the widest
        const f = out && ((u < 0 && k === 0) || (u > L && k + 5 > m)) ? Math.max(v - e.w / 2, out - ends[u < 0 ? 0 : 1]) : d; if (f > 9) continue; const z = Math.exp(big - Math.max(0, f) * 2.6); sum[q] += z; val[q] += z * w; if (z > top[q]) { top[q] = z; side[q * 4 + 3] = g; }
      }
    }
  }
  for (let q = 0; q < n * n; q++) if (sum[q] > 0) side[q * 4 + 1] = Math.round(val[q] / sum[q]);
  for (const q of net.nodes) { if (q.out.length < 3) continue; const R = Math.max(...q.out.map((e) => e.e.w)) * 0.62 + 1.5, x = q.x - X, y = q.y - Y; if (x < -R - 6 || y < -R - 6 || x > S + R + 6 || y > S + R + 6) continue; // inside junctions there are no lanes to follow
    for (let j = Math.max(0, Math.floor((y - R - 5) / h)); j <= Math.min(n - 1, (y + R + 5) / h); j++) for (let i = Math.max(0, Math.floor((x - R - 5) / h)); i <= Math.min(n - 1, (x + R + 5) / h); i++) { const v = Math.max(0, Math.min(1, (R + 5 - Math.hypot(i * h - x, j * h - y)) / 5)) * 255, k = (j * n + i) * 4 + 2; if (v > side[k]) side[k] = v; } }
  return side;
}
// does street o carry on where e ends? Then there is no kerb line between them
function same(o, e, q) { const d = (g) => { const p = g.pts, m = p.length, first = g.a === q; const x = first ? p[2] - p[0] : p[m - 4] - p[m - 2], y = first ? p[3] - p[1] : p[m - 3] - p[m - 1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, a = d(o), b = d(e); return a[0] * b[0] + a[1] * b[1] < -0.8; }
