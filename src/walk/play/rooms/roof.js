// The real roof of a house as ground to walk on: a grid of heights taken from the mesh the city draws (city/roofs.js), so every setback, tank, vent and parapet stands where one sees it. Pure.
const { min, max, floor, ceil, abs, hypot, round, cos, sin, PI } = Math;
/** mesh: { pos (x y z _ in units of 2 cm), idx, bld (row, flags) }, row: which house, box: [cx, cy, hx, hy], all in the metres of the chunk. NaN = no roof there. */
export function raster(mesh, row, box, { cell = 0.4, from = 0, to = mesh.idx.length } = {}) {
  const x0 = box[0] - box[2] - cell, y0 = box[1] - box[3] - cell, n = ceil((box[2] * 2) / cell) + 2, m = ceil((box[3] * 2) / cell) + 2, h = new Float32Array(n * m).fill(NaN), { pos: P, idx: I, bld: B } = mesh, S = 0.02;
  for (let t = from; t + 2 < to; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2]; if (B[a * 2] !== row) continue; const ax = P[a * 4] * S, ay = P[a * 4 + 1] * S, az = P[a * 4 + 2] * S, bx = P[b * 4] * S, by = P[b * 4 + 1] * S, bz = P[b * 4 + 2] * S, cx = P[c * 4] * S, cy = P[c * 4 + 1] * S, cz = P[c * 4 + 2] * S, D = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (D < 1e-4 || max(az, bz, cz) < 2.5) continue; // only what looks up
    const i0 = max(0, floor((min(ax, bx, cx) - x0) / cell)), i1 = min(n - 1, floor((max(ax, bx, cx) - x0) / cell)), j0 = max(0, floor((min(ay, by, cy) - y0) / cell)), j1 = min(m - 1, floor((max(ay, by, cy) - y0) / cell)), thin = i1 - i0 < 2 || j1 - j0 < 2, e = thin ? -0.35 : -1e-3; // a parapet is thinner than a cell and still counts
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + 0.5) * cell, y = y0 + (j + 0.5) * cell, u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / D, v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / D; if (u < e || v < e || u + v > 1 - e) continue; const z = min(max(az, bz, cz), max(min(az, bz, cz), az + (bz - az) * u + (cz - az) * v)), k = j * n + i; if (!(h[k] >= z)) h[k] = z; }
  } return { x0, y0, n, m, cell, h };
}
/** The level one steps out on: the widest flat part near the top. And the freest place on it for the stair house, looking at the longest free way. */
export function placeOf(R, top) {
  const { h, n, m, cell } = R, A = new Map(); for (const z of h) if (z > top * 0.55) { const k = round(z * 4); A.set(k, (A.get(k) || 0) + 1); } let level = 0, best = 0; for (const [k, a] of A) { const area = (a + (A.get(k - 1) || 0) * 0.5 + (A.get(k + 1) || 0) * 0.5) * cell * cell, w = min(area, 400) * (0.4 + k / 4 / top); if (area > 14 && w > best) { best = w; level = k / 4; } } if (!best) return null;
  const flat = (i, j) => i >= 0 && j >= 0 && i < n && j < m && abs(h[j * n + i] - level) < 0.22, d = new Uint8Array(n * m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (flat(i, j)) d[j * n + i] = min(200, 1 + min(i ? d[j * n + i - 1] : 0, j ? d[(j - 1) * n + i] : 0, i && j ? d[(j - 1) * n + i - 1] : 0, j && i < n - 1 ? d[(j - 1) * n + i + 1] : 0)); for (let j = m - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; if (d[k]) d[k] = min(d[k], 1 + min(i < n - 1 ? d[k + 1] : 0, j < m - 1 ? d[k + n] : 0, i < n - 1 && j < m - 1 ? d[k + n + 1] : 0, j < m - 1 && i ? d[k + n - 1] : 0)); }
  let b = 0, at = 0, mx = 0, my = 0, q = 0; for (let k = 0; k < d.length; k++) if (d[k]) { mx += k % n; my += floor(k / n); q++; } mx /= q || 1; my /= q || 1; for (let k = 0; k < d.length; k++) { const w = min(d[k] * cell, 4) - hypot((k % n) - mx, floor(k / n) - my) * cell * 0.03; if (d[k] && w > b) { b = w; at = k; } } if (d[at] * cell < 1.3) return null; const i = at % n, j = floor(at / n), x = R.x0 + (i + 0.5) * cell, y = R.y0 + (j + 0.5) * cell; let a = 0, far = -1; for (let t = 0; t < 16; t++) { const w = (t / 16) * PI * 2; let s = 0; while (s < 40 && flat(floor((x + cos(w) * s - R.x0) / cell), floor((y + sin(w) * s - R.y0) / cell))) s += cell; if (s > far) { far = s; a = w; } }
  return { x, y, z: level, a, free: d[at] * cell, far };
}
export const heightAt = (R, x, y) => { const i = floor((x - R.x0) / R.cell), j = floor((y - R.y0) / R.cell); return i < 0 || j < 0 || i >= R.n || j >= R.m ? NaN : R.h[j * R.n + i]; };
const RING = Array.from({ length: 8 }, (_, k) => [cos((k * PI) / 4), sin((k * PI) / 4)]);
/** May one stand at x, y with his feet at z? Steps of half a metre up or down are fine; tanks, parapets and the edge are not. */
export function blocked(R, x, y, z, r = 0.28) { const ok = (a, b) => { const h = heightAt(R, a, b); return h <= z + 0.5 && h >= z - 0.9; }; if (!ok(x, y)) return true; for (const [c, s] of RING) if (!ok(x + c * r, y + s * r)) return true; return false; }
/** Moves q = [x, y] back so far that it stands freely; from = where one stood before. */
export function hold(R, q, from, z, r = 0.28) { if (!blocked(R, q[0], q[1], z, r)) return false; if (!blocked(R, q[0], from[1], z, r)) q[1] = from[1]; else if (!blocked(R, from[0], q[1], z, r)) q[0] = from[0]; else { q[0] = from[0]; q[1] = from[1]; } return true; }
/** How far one sees from a to b at height z before something on the roof is in the way (0..1). */
export function sight(R, ax, ay, bx, by, z) { const L = hypot(bx - ax, by - ay), n = max(1, ceil(L / 0.3)); for (let i = 1; i <= n; i++) { const t = i / n; if (heightAt(R, ax + (bx - ax) * t, ay + (by - ay) * t) > z + 0.05) return max(0, (i - 1.2) / n); } return 1; }

// ---------------------------------------------------------------- a platform: a convex outline with a core one walks round (the observation decks)
/** P: { out: [[x, y] ...] anticlockwise, core: [[x, y] ...] or null }. Pushes q inside the one and out of the other. */
export function ringPush(P, q, r = 0.3) {
  const side = (L, sign) => { let best = -1e9, bx = 0, by = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, d = (q[0] - a[0]) * nx + (q[1] - a[1]) * ny; if (sign > 0) { if (d > -r) { q[0] -= nx * (d + r); q[1] -= ny * (d + r); } } else if (d > best) { best = d; bx = nx; by = ny; } } if (sign < 0 && best < r) { q[0] += bx * (r - best); q[1] += by * (r - best); } };
  for (let k = 0; k < 40; k++) { const x = q[0], y = q[1]; if (P.core) side(P.core, -1); side(P.out, 1); if (abs(q[0] - x) + abs(q[1] - y) < 1e-3) break; } return q; // a sharp corner takes a few turns
}
const within = (L, x, y) => { let d = -1e9; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1; d = max(d, ((x - a[0]) * dy - (y - a[1]) * dx) / l); } return d; };
/** How far from a to b before the edge or the core is in the way. */
export function ringClear(P, ax, ay, bx, by) { const n = 16; for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (within(P.out, x, y) > -0.12 || (P.core && within(P.core, x, y) < 0.12)) return max(0, (i - 1) / n); } return 1; }
