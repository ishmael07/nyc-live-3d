// Painted islands: striped areas where nobody may drive, as the city has surveyed them. Bars at an angle and a line around, laid like all other paint, so that they wear with it and the asphalt goes on below. What the rule of the lanes would draw across them is left out.
import { POLY } from '../survey.js';
const { hypot, abs, min, max, ceil, floor, SQRT1_2 } = Math;

/** Where the line through x, y along ux, uy (a unit vector) crosses the rings: distances along it in order; from the first to the second it is inside, and so on. */
export function crossings(rings, x, y, ux, uy) {
  const o = []; for (const p of rings) for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) {
    const a = (p[j] - x) * uy - (p[j + 1] - y) * ux, b = (p[i] - x) * uy - (p[i + 1] - y) * ux; if ((a > 0) === (b > 0)) continue; const f = a / (a - b); o.push((p[j] + (p[i] - p[j]) * f - x) * ux + (p[j + 1] + (p[i + 1] - p[j + 1]) * f - y) * uy); }
  return o.sort((a, b) => a - b);
}
/** The islands of a tile with their boxes and the direction of their longest side. */
export function islandsOf(sv) {
  const o = []; for (const g of sv?.polys || []) if (g.kind === POLY.paint) { const rings = g.rings.map((r) => r.p), p = rings[0], b = { rings, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, ux: 1, uy: 0 }; let best = 0; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) { b.x0 = min(b.x0, p[i]); b.x1 = max(b.x1, p[i]); b.y0 = min(b.y0, p[i + 1]); b.y1 = max(b.y1, p[i + 1]); const dx = p[i] - p[j], dy = p[i + 1] - p[j + 1], l = hypot(dx, dy); if (l > best) { best = l; b.ux = dx / l; b.uy = dy / l; } } if (best > 1) o.push(b); } return o;
}
const minus = (L, a, b) => { const o = []; for (const [p, q] of L) { if (b <= p || a >= q) o.push([p, q]); else { if (a > p) o.push([p, a]); if (b < q) o.push([b, q]); } } return o; };
export const within = (isles, x, y) => isles.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && crossings(b.rings, x, y, 1, 0).filter((t) => t > 0).length % 2 === 1);
/** What is left of a mark (its middle, direction and length) outside the islands, as pieces along it; null when it touches none. pad: a line that runs so close beside one is left out too, the island has its own; centre: it is the yellow line between the two directions, so the island is yellow as well. */
export function outside(isles, x, y, ux, uy, l, pad = 0, centre = false) {
  let L = null; const h = l / 2, ax = abs(ux) * h + pad, ay = abs(uy) * h + pad; for (const b of isles) if (x + ax > b.x0 && x - ax < b.x1 && y + ay > b.y0 && y - ay < b.y1) for (const o of pad ? [-pad, 0, pad] : [0]) { const t = crossings(b.rings, x - uy * o, y + ux * o, ux, uy); for (let i = 0; i + 1 < t.length; i += 2) if (t[i] < h && t[i + 1] > -h) { L = minus(L || [[-h, h]], t[i], t[i + 1]); if (centre) b.yellow = true; } }
  return L && L.filter(([a, b]) => b - a > 0.12);
}
/** Paints them. cross: the crossings [x0, y0, x1, y1] of the tile, which stay free; ox, oy: where the tile lies, so that bars go on in the next one; mark: see build.js. */
export function paintIslands(isles, cross, ox, oy, mark, white, yellow, hash) {
  const free = (x, y, ux, uy, L) => { for (const [x0, y0, x1, y1] of cross) { // the part of a line that lies in the way of those who walk
    const dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy); if (l < 1) continue; let a = -1e9, b = 1e9; for (const [p, v, lo, hi] of [[((x - x0) * dx + (y - y0) * dy) / l, (ux * dx + uy * dy) / l, -1, l + 1], [((x - x0) * -dy + (y - y0) * dx) / l, (ux * -dy + uy * dx) / l, -2.6, 2.6]]) { if (abs(v) < 1e-6) { if (p < lo || p > hi) a = 1e9; } else { const s = (lo - p) / v, e = (hi - p) / v; a = max(a, min(s, e)); b = min(b, max(s, e)); } } if (a < b) L = minus(L, a, b); } return L; };
  for (const g of isles) {
    const ink = g.yellow ? yellow : white, no = Math.round((g.x0 + ox) * 3) ^ Math.round((g.y0 + oy) * 5), wear = 0.12 + 0.5 * hash(no, 1), long = max(g.x1 - g.x0, g.y1 - g.y0), step = long > 34 ? 3.2 : 2.3, k = hash(no, 2) < 0.5 ? 1 : -1, ux = (g.ux - g.uy * k) * SQRT1_2, uy = (g.uy + g.ux * k) * SQRT1_2, nx = -uy, ny = ux; let lo = 1e9, hi = -1e9; const p = g.rings[0]; for (let i = 0; i < p.length; i += 2) { const d = (p[i] + ox) * nx + (p[i + 1] + oy) * ny; lo = min(lo, d); hi = max(hi, d); }
    for (let q = ceil((lo + 0.2) / step); q * step < hi - 0.2; q++) { const d = q * step - ox * nx - oy * ny, x = nx * d, y = ny * d, t = crossings(g.rings, x, y, ux, uy), bar = floor(q); let L = []; for (let i = 0; i + 1 < t.length; i += 2) if (t[i + 1] - t[i] > 0.5) L.push([t[i] + 0.17, t[i + 1] - 0.17]); L = free(x, y, ux, uy, L); for (const [a, b] of L) if (b - a > 0.25) mark(x + ux * (a + b) / 2, y + uy * (a + b) / 2, ux, uy, b - a, 0.3, ink, wear + 0.25 * (hash(no, bar, 3) - 0.4)); }
    for (const r of g.rings) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], l = hypot(dx, dy); if (l < 0.35) continue; const c = dx / l, s = dy / l; for (let u = 0; u < l; u += 12) { const m = min(l, u + 12), x = r[j] + c * (u + m) / 2, y = r[j + 1] + s * (u + m) / 2, h = (m - u) / 2 + 0.03; for (const [a, b] of free(x, y, c, s, [[-h, h]])) if (b - a > 0.2) mark(x + c * (a + b) / 2, y + s * (a + b) / 2, c, s, b - a, 0.13, ink, wear); } }
  }
}
