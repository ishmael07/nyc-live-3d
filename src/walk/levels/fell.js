// The city's list has the trees that stand on the ground beside and under a raised road, and the map plants more where it is green: what is taller than the deck came up through its lanes. Those are not drawn. No browser and no three.js in here.
import { GROUND, CUT, DEEP } from './net.js';
const { min, max, abs, floor, sqrt } = Math, CELL = 32;
/** How tall a tree of this trunk (inches) can be and how far its thick inner crown reaches, metres (trees.js, body); from number 40 on they are bushes. */
export const tall = (kind, dbh) => (kind >= 40 ? dbh / 6 : (5.8 + 2.6 * sqrt(max(1.5, min(42, dbh)))) * 1.1), inner = (kind, dbh) => (kind >= 40 ? 0.5 : max(2, (-3.3 + 3.2 * sqrt(max(1.5, min(42, dbh)))) / 4));
/** Which things of a list (x, y first, n numbers each) come up through a road: their places in the list. high, wide: functions of that place. */
export function pierced(edges, a, n, high, wide) {
  const grid = new Map(), hit = new Set(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < a.length; i += n) { const x = a[i], y = a[i + 1]; if (abs(x) > 1e6) continue; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); const q = floor(x / CELL) * 65536 + floor(y / CELL), c = grid.get(q); if (c) c.push(i); else grid.set(q, [i]); }
  for (const e of edges) { if (e.ghost || e.hall) continue; const m = e.w / 2 + 8; if (e.x0 > x1 + m || e.x1 < x0 - m || e.y0 > y1 + m || e.y1 < y0 - m) continue;
    for (let k = 0; k < e.f.length; k++) { const t = e.f[k] & 7, ground = t === GROUND; if (t > CUT || (ground && !e.hw)) continue; const ax = e.x[k], ay = e.y[k], bx = e.x[k + 1], by = e.y[k + 1], l = e.s[k + 1] - e.s[k] || 1, u = (bx - ax) / l, v = (by - ay) / l, z = min(e.z[k], e.z[k + 1]), i1 = floor((max(ax, bx) + m) / CELL), j1 = floor((max(ay, by) + m) / CELL); if (z - DEEP > 20) continue; /* no tree is that tall */
      for (let i = floor((min(ax, bx) - m) / CELL); i <= i1; i++) for (let j = floor((min(ay, by) - m) / CELL); j <= j1; j++) { const c = grid.get(i * 65536 + j); if (c) for (const q of c) { if (hit.has(q)) continue; const X = a[q] - ax, Y = a[q + 1] - ay, on = X * u + Y * v; if (on < -0.5 || on > l + 0.5) continue; if (abs(Y * u - X * v) < e.w / 2 + (ground ? 0.6 : wide(q)) && (ground || t === CUT || high(q) > z - (t === 1 ? DEEP : 0))) hit.add(q); } } }
  } return hit;
}
/** The same for the trees of a square of the map (x, y, kind, trunk), which are sent far away; true when there were any. */
export function fell(edges, a) { const H = pierced(edges, a, 4, (i) => tall(a[i + 2] & 63, a[i + 3]), (i) => inner(a[i + 2] & 63, a[i + 3])); for (const i of H) a[i] = 1e7; return H.size; }
