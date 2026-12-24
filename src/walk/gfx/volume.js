// Light in street canyons. A grid of points around the player; each looks around in a height map of the real buildings and notes how much sky it sees
// and how much light comes back from sunny walls and ground. Result: light as an even part and a direction per colour, in one 3D texture.
export const N = 64, STEP = 4, LV = 6, SPAN = N * STEP, zOf = (k) => (k ? 2 * (2 ** k - 1) : 0.8);
const lin = (v) => { const x = v / 255; return x * x; };
/** Height map: `n` cells of `cell` metres a side, from building outlines (as readBuildings gives them). */
export function raster(list, x0, y0, n, cell) {
  const h = new Float32Array(n * n), id = new Int16Array(n * n).fill(-1), nx = new Int8Array(n * n), ny = new Int8Array(n * n), col = []; let cols = 0;
  for (const b of list) {
    if (b.x1 < x0 || b.y1 < y0 || b.x0 > x0 + n * cell || b.y0 > y0 + n * cell || b.base > 6 || b.top < 2.5) continue; const k = cols++, g = b.style === 3 || b.style === 5; { const q = b.col.map((c) => (g ? 0.05 + lin(c) * 0.35 : lin(c))), l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; q.forEach((c, i) => col.push(c * 0.3 + l * [0.74, 0.69, 0.62][i])); } /* the map's old colours are too red: only a trace of them, the rest as pale stone */
    const j0 = Math.max(0, Math.floor((b.y0 - y0) / cell)), j1 = Math.min(n - 1, Math.ceil((b.y1 - y0) / cell));
    for (let j = j0; j <= j1; j++) { const y = y0 + (j + 0.5) * cell, X = []; for (const r of b.rings) for (let i = 0, m = r.length / 2, q = m - 1; i < m; q = i++) { const ya = r[i * 2 + 1], yb = r[q * 2 + 1]; if (ya > y !== yb > y) X.push(((r[q * 2] - r[i * 2]) * (y - ya)) / (yb - ya) + r[i * 2]); } X.sort((a, c) => a - c); for (let i = 0; i + 1 < X.length; i += 2) { const a = Math.max(0, Math.round((X[i] - x0) / cell)), c = Math.min(n, Math.round((X[i + 1] - x0) / cell)); for (let x = a; x < c; x++) { const o = j * n + x; if (b.top > h[o]) { h[o] = b.top; id[o] = k; } } } }
    for (const r of b.rings) for (let i = 0, m = r.length / 2; i < m; i++) { const q = (i + 1) % m, ax = r[i * 2], ay = r[i * 2 + 1], dx = r[q * 2] - ax, dy = r[q * 2 + 1] - ay, l = Math.hypot(dx, dy); if (l < 1) continue; const ux = dy / l, uy = -dx / l; for (let s = 0.5; s < l; s += cell * 0.5) { const x = Math.floor((ax + (dx * s) / l - ux * cell * 0.6 - x0) / cell), y = Math.floor((ay + (dy * s) / l - uy * cell * 0.6 - y0) / cell); if (x >= 0 && y >= 0 && x < n && y < n && id[y * n + x] === k) { nx[y * n + x] = ux * 127; ny[y * n + x] = uy * 127; } } }
  }
  return { h, id, nx, ny, col: Float32Array.from(col), n, cell, x0, y0 };
}
/** What the houses hide from an eye in the street: for each of `n` directions the steepest view up to a roof, and how far off that roof is. Tall houses count as less than they are, because many step back. */
export const RAYS = 720;
export function horizon({ top, n, cell, hx, hy }, ex, ey, ez, up = new Float32Array(RAYS), off = new Float32Array(RAYS)) {
  const gx = (ex - hx) / cell, gy = (ey - hy) / cell; for (let a = 0; a < RAYS; a++) {
    const p = ((a + 0.5) / RAYS) * 2 * Math.PI, ux = Math.cos(p) / cell, uy = Math.sin(p) / cell; let m = 0, f = 1e9; for (let t = cell * 1.5; ; t += cell * (0.8 + t * 0.004)) { const x = (gx + ux * t) | 0, y = (gy + uy * t) | 0; if (x < 0 || y < 0 || x >= n || y >= n) break; let h = top[y * n + x] / 10; if (!h) continue; if (h > 24) h = 24 + (h - 24) * 0.5; const k = (h - ez) / (t + cell); if (k > m) { m = k; f = t + cell; } }
    up[a] = m; off[a] = f;
  } return { up, off, x: ex, y: ey, z: ez };
}
/** Is a box (middle and half size) wholly behind that? */
export function behind(H, x, y, z, hx, hy, hz) {
  const dx = x - H.x, dy = y - H.y, R = Math.hypot(hx, hy), D = Math.hypot(dx, dy); if (D <= R * 1.02) return false; const d = Math.hypot(Math.max(0, Math.abs(dx) - hx), Math.max(0, Math.abs(dy) - hy)); if (d < 12) return false; const k = (z + hz - H.z) / d, c = (Math.atan2(dy, dx) / (2 * Math.PI)) * RAYS, w = (Math.asin(R / D) / (2 * Math.PI)) * RAYS;
  for (let i = Math.floor(c - w), e = Math.ceil(c + w); i <= e; i++) { const a = ((i % RAYS) + RAYS) % RAYS; if (H.up[a] < 0.03 || H.up[a] <= k * 1.02 || H.off[a] > d) return false; } return true;
}
/** Height under which a point lies in the shadow of a building. */
export function sunShade(R, sun) {
  const { h, n, cell } = R, S = new Float32Array(n * n), l = Math.hypot(sun[0], sun[1]) || 1e-6, dx = sun[0] / l, dy = sun[1] / l, tan = Math.max(sun[2] / l, 0); let top = 0; for (const v of h) if (v > top) top = v; const far = Math.min(520, top / Math.max(tan, 0.02));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let m = 0; for (let t = cell; t < far; t += cell * (1 + t * 0.004)) { if (top - t * tan < m) break; const x = (i + 0.5 + (dx * t) / cell) | 0, y = (j + 0.5 + (dy * t) / cell) | 0; if (x < 0 || y < 0 || x >= n || y >= n) break; const v = h[y * n + x] - t * tan; if (v > m) m = v; } S[j * n + i] = m; } return S;
}
/** Directions with their share of the sphere: rows of [sine of the height, count, weight of the band]. */
function dirs() {
  const D = []; for (const [el, m, w] of [[-0.75, 8, 0.5], [-0.3, 12, 0.4], [0.06, 20, 0.16], [0.22, 20, 0.2], [0.45, 16, 0.26], [0.7, 12, 0.24], [0.91, 8, 0.18]]) for (let a = 0; a < m; a++) { const p = ((a + (m % 3) * 0.3) / m) * 2 * Math.PI, c = Math.sqrt(1 - el * el); D.push([Math.cos(p) * c, Math.sin(p) * c, el, (w * 2 * Math.PI) / m]); }
  for (const s of [1, -1]) { let t = 0; for (const d of D) if (d[2] * s > 0) t += d[3]; for (const d of D) if (d[2] * s > 0) d[3] *= (2 * Math.PI) / t; } return D; // each half of the sphere adds up to a half
}
/** skyL(direction) -> [r, g, b]; sunE, skyE: light of the sun and of the open sky. x0, y0: corner of the grid of points. data: N x N x (3 colours x LV heights), rgba = even part, slope to x, y, z. */
export function solve(R, { sun, sunE, skyL, skyE, x0, y0, ground = [0.17, 0.165, 0.16] }) {
  const { h, id, nx, ny, col, n, cell } = R, S = sunShade(R, sun), out = new Float32Array(N * N * LV * 3 * 4), ok = new Uint8Array(N * N * LV), D = dirs(), m = D.length, dv = new Float32Array(m * 7);
  D.forEach((d, i) => { const l = Math.hypot(d[0], d[1]), s = d[2] > 0 ? skyL(d) : ground.map((g, c) => (g * skyE[c]) / Math.PI); dv.set([d[0] / l, d[1] / l, d[2] / l, d[3], s[0], s[1], s[2]], i * 7); });
  const A = new Float64Array(12), PI1 = 1 / Math.PI; let rays = 0, probes = 0;
  for (let k = 0; k < LV; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const X = x0 + (i + 0.5) * STEP, Y = y0 + (j + 0.5) * STEP, z = zOf(k), gx = (X - R.x0) / cell, gy = (Y - R.y0) / cell; if (h[(gy | 0) * n + (gx | 0)] > z) continue; ok[(k * N + j) * N + i] = 1; probes++; A.fill(0);
    for (let q = 0; q < m; q++) {
      const o7 = q * 7, ux = dv[o7], uy = dv[o7 + 1], sl = dv[o7 + 2], w = dv[o7 + 3]; let L0 = dv[o7 + 4], L1 = dv[o7 + 5], L2 = dv[o7 + 6], hit = -1, hz = 0, gnd = false, t = cell * 0.8; rays++;
      for (; t < 190; t += cell * (1 + t * 0.006)) { const zz = z + t * sl, x = (gx + (ux * t) / cell) | 0, y = (gy + (uy * t) / cell) | 0; if (x < 0 || y < 0 || x >= n || y >= n) break; const o = y * n + x; if (zz <= 0) { gnd = true; hit = o; break; } if (h[o] > zz) { hit = o; hz = zz; break; } if (sl > 0 && zz > 330) break; }
      if (hit >= 0) {
        if (gnd || (sl < 0 && hz <= 0.01)) { const lit = S[hit] < 0.3 ? Math.max(0, sun[2]) : 0; L0 = ground[0] * (sunE[0] * lit + skyE[0] * 0.6) * PI1; L1 = ground[1] * (sunE[1] * lit + skyE[1] * 0.6) * PI1; L2 = ground[2] * (sunE[2] * lit + skyE[2] * 0.6) * PI1; }
        else {
          let ax = nx[hit] / 127, ay = ny[hit] / 127; if (!ax && !ay) { ax = -ux; ay = -uy; } const back = t - cell * 1.6, xb = (gx + (ux * back) / cell) | 0, yb = (gy + (uy * back) / cell) | 0, sh = S[Math.max(0, yb) * n + Math.max(0, xb)]; let c = ax * sun[0] + ay * sun[1]; c = c > 0 && hz > sh ? c : 0;
          const p = id[hit] * 3, amb = 0.34 + 0.24 * Math.min(1, hz / Math.max(8, h[hit])); L0 = col[p] * (sunE[0] * c + skyE[0] * amb) * PI1; L1 = col[p + 1] * (sunE[1] * c + skyE[1] * amb) * PI1; L2 = col[p + 2] * (sunE[2] * c + skyE[2] * amb) * PI1;
        }
      }
      const a = 0.25 * w, il = 1 / Math.sqrt(1 + sl * sl), b = 0.5 * w * il, bx = b * ux, by = b * uy, bz = b * sl; A[0] += L0 * a; A[1] += L0 * bx; A[2] += L0 * by; A[3] += L0 * bz; A[4] += L1 * a; A[5] += L1 * bx; A[6] += L1 * by; A[7] += L1 * bz; A[8] += L2 * a; A[9] += L2 * bx; A[10] += L2 * by; A[11] += L2 * bz;
    }
    for (let c = 0; c < 3; c++) { const o = (((c * LV + k) * N + j) * N + i) * 4; for (let q = 0; q < 4; q++) out[o + q] = A[c * 4 + q]; }
  }
  // points inside buildings take the value of open neighbours, so that walls do not read black
  const s = new Float64Array(12); for (let k = 0; k < LV; k++) for (let it = 0; it < 3; it++) { const was = ok.slice(k * N * N, (k + 1) * N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (was[j * N + i]) continue; let q = 0; s.fill(0); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N || !was[y * N + x]) continue; q++; for (let c = 0; c < 3; c++) for (let e = 0; e < 4; e++) s[c * 4 + e] += out[(((c * LV + k) * N + y) * N + x) * 4 + e]; } if (!q) continue; ok[(k * N + j) * N + i] = 1; for (let c = 0; c < 3; c++) for (let e = 0; e < 4; e++) out[(((c * LV + k) * N + j) * N + i) * 4 + e] = s[c * 4 + e] / q; } }
  return { data: out, S, probes, rays };
}
/** Light on a surface at grid point (i, j, height k) facing (x, y, z), for tests and for the white balance. */
export function lightAt(data, i, j, k, x, y, z) { return [0, 1, 2].map((c) => { const o = (((c * LV + k) * N + j) * N + i) * 4; return data[o] + data[o + 1] * x + data[o + 2] * y + data[o + 3] * z; }); }
