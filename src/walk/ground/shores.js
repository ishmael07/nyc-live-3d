// Blocks with water. A fountain in a park once made its whole block come out of the grid: kerbs with steps, no ramps and no gratings along the streets beside it. Now only the cells that touch the water do, everything else keeps the outlines of the city.
import { KIND } from '../survey.js';
const { min, max } = Math;

/** The cells (n x n, 1: they touch water) of the block that begins at point i0, j0 of the tile's grid; null when it has no water, or when a street runs so close to it that the grid has to draw both. */
export function wetCells(wet, road, TN, i0, j0, n, far = 3.2) {
  let o = null; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const q = (j0 + j) * TN + i0 + i; if (!(wet[q] > 0)) continue; if (road[q] < far) return null; o ||= new Uint8Array(n * n); for (let v = max(0, j - 1); v <= min(n - 1, j); v++) for (let u = max(0, i - 1); u <= min(n - 1, i); u++) o[v * n + u] = 1; }
  return o;
}
/** The cells that are left as few rectangles: runs of a row, together with the same run in the rows above. */
export function dryRects(cells, n) {
  const R = []; let open = new Map(); for (let j = 0; j <= n; j++) { const now = new Map(); if (j < n) for (let i = 0, s = -1; i <= n; i++) { const dry = i < n && !cells[j * n + i]; if (dry && s < 0) s = i; else if (!dry && s >= 0) { const k = s * 1024 + i; now.set(k, open.get(k) ?? j); s = -1; } } for (const [k, from] of open) if (!now.has(k)) R.push([k >> 10, from, k & 1023, j]); open = now; }
  return R;
}
function clip(p, r) { // convex polygon against a rectangle
  let a = p; for (let s = 0; s < 4 && a.length; s++) { const k = s & 1, lim = r[s], g = s < 2 ? 1 : -1, o = []; for (let i = 0, n = a.length; i < n; i += 2) { const j = (i + 2) % n, d0 = (a[i + k] - lim) * g, d1 = (a[j + k] - lim) * g; if (d0 >= 0) o.push(a[i], a[i + 1]); if (d0 >= 0 !== d1 >= 0) { const t = d0 / (d0 - d1); o.push(a[i] + (a[j] - a[i]) * t, a[i + 1] + (a[j + 1] - a[i + 1]) * t); } } a = o; }
  return a;
}
/** The ground of a block (from its south-west corner) with the walk cut out of these cells, joined with what the grid made there. */
export function withShore(m, cells, n, H, w) {
  const pos = [], nor = [], kind = [], loc = [], idx = [], own = new Int32Array(m.kind.length).fill(-1), e = 0.01, R = dryRects(cells, n).map((r) => [r[0] * H - e, r[1] * H - e, r[2] * H + e, r[3] * H + e]), box = [n, n, 0, 0]; cells.forEach((c, k) => { if (c) { const i = k % n, j = (k / n) | 0; box[0] = min(box[0], i); box[1] = min(box[1], j); box[2] = max(box[2], i + 1); box[3] = max(box[3], j + 1); } });
  const put = (x, y, z, a, k, u = 0, v = 0) => { pos.push(x, y, z); nor.push(a[0], a[1], a[2], 0); kind.push(k); loc.push(u, v); return kind.length - 1; }, keep = (v) => (own[v] >= 0 ? own[v] : (own[v] = put(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2], [m.nor[v * 4], m.nor[v * 4 + 1], m.nor[v * 4 + 2]], m.kind[v], m.loc[v * 2], m.loc[v * 2 + 1]))), UP = [0, 0, 127];
  for (let q = 0; q < m.idx.length; q += 3) { const t = [m.idx[q], m.idx[q + 1], m.idx[q + 2]], P = t.flatMap((v) => [m.pos[v * 3], m.pos[v * 3 + 1]]), x0 = min(P[0], P[2], P[4]), x1 = max(P[0], P[2], P[4]), y0 = min(P[1], P[3], P[5]), y1 = max(P[1], P[3], P[5]);
    if (m.kind[t[0]] !== KIND.walk || x1 < box[0] * H || x0 > box[2] * H || y1 < box[1] * H || y0 > box[3] * H) { idx.push(keep(t[0]), keep(t[1]), keep(t[2])); continue; }
    for (const r of R) { if (x1 < r[0] || x0 > r[2] || y1 < r[1] || y0 > r[3]) continue; const c = clip(P, r); if (c.length < 6) continue; const z = m.pos[t[0] * 3 + 2], a = put(c[0], c[1], z, UP, KIND.walk); for (let k = 2; k < c.length; k += 2) put(c[k], c[k + 1], z, UP, KIND.walk); for (let k = 1; k + 1 < c.length / 2; k++) idx.push(a, a + k, a + k + 1); } }
  const v0 = kind.length; for (const v of w.pos) pos.push(v); for (const v of w.nor) nor.push(v); for (const v of w.kind) { kind.push(v); loc.push(0, 0); } for (const v of w.idx) idx.push(v + v0);
  return { ...w, pos: new Float32Array(pos), nor: new Int8Array(nor), kind: new Uint8Array(kind), loc: new Float32Array(loc), idx: kind.length < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), ramps: m.ramps };
}
