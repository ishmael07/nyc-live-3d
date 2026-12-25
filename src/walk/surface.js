// Small tileable pictures made with numbers instead of files. Runs in the streets worker, once.
// 0 clouds: four soft noises, 4, 9, 19 and 41 blobs a side   1 cracks: metres / tile to a wide and to a narrow net of cracks, chewing gum, flakes of paint
// 2 grass, 3 granite setts: rg = slope, b = lightness, a = roughness (setts: the number of the block)   4 stains for what lies over the street: rubber, oil, drips, the edge of a puddle
export const LAYERS = 5;
/** How far from a crack layer 1 still counts, as a share of the tile's side: r and g go from 0 on the crack to 1 there. */
export const NEAR = [0.024, 0.006];
const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function noise(n, cells, seed) { // tileable value noise, `cells` per side
  const g = Float32Array.from({ length: cells * cells }, random(seed));
  const o = new Float32Array(n * n), I = new Int32Array(n), I1 = new Int32Array(n), F = new Float32Array(n); for (let x = 0; x < n; x++) { const u = (x / n) * cells, i = u | 0, a = u - i; I[x] = i; I1[x] = (i + 1) % cells; F[x] = a * a * (3 - 2 * a); }
  for (let y = 0; y < n; y++) { const a = I[y] * cells, b = I1[y] * cells, f = F[y], q = y * n; for (let x = 0; x < n; x++) { const i = I[x], i1 = I1[x], k = F[x], u = g[a + i] + (g[a + i1] - g[a + i]) * k, v = g[b + i] + (g[b + i1] - g[b + i]) * k; o[q + x] = u + (v - u) * f; } }
  return o;
}
/** Like noise(), but made of slopes instead of heights: no squares to be seen in it. Values about -0.7..0.7. */
function waves(n, cells, seed) {
  const r = random(seed), gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells), o = new Float32Array(n * n), I = new Int32Array(n), I1 = new Int32Array(n), F = new Float32Array(n), G = new Float32Array(n);
  for (let i = 0; i < gx.length; i++) { const a = r() * 6.2832; gx[i] = Math.cos(a); gy[i] = Math.sin(a); } for (let x = 0; x < n; x++) { const u = (x / n) * cells, i = u | 0, a = u - i; I[x] = i; I1[x] = (i + 1) % cells; F[x] = a; G[x] = a * a * a * (a * (a * 6 - 15) + 10); }
  for (let y = 0; y < n; y++) { const a = I[y] * cells, b = I1[y] * cells, v = F[y], g = G[y], q = y * n; for (let x = 0; x < n; x++) { const i = I[x], j = I1[x], u = F[x], k = G[x], s = gx[a + i] * u + gy[a + i] * v, t = gx[a + j] * (u - 1) + gy[a + j] * v, c = gx[b + i] * u + gy[b + i] * (v - 1), d = gx[b + j] * (u - 1) + gy[b + j] * (v - 1), e = s + (t - s) * k; o[q + x] = e + (c + (d - c) * k - e) * g; } }
  return o;
}
/** Several of them laid over each other, about `cells` blobs a side, spread out so that the values fill 0..1 evenly around a half. */
function cloud(n, blobs, seed, steps = 3) {
  const o = new Float32Array(n * n), cells = Math.max(3, Math.round(blobs * 0.62)); let a = 0.5; for (let k = 0; k < steps; k++) { const q = waves(n, Math.min(n >> 1, cells * 2 ** k + k), seed + k * 7); for (let i = 0; i < o.length; i++) o[i] += q[i] * a; a *= 0.55; }
  let v = 0; for (let i = 0; i < o.length; i++) v += o[i] * o[i]; const g = 0.235 / Math.sqrt(v / o.length), wx = noise(n, cells + 1, seed + 91), wy = noise(n, cells + 1, seed + 97), W = (0.16 * n) / cells, p = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = y * n + x; p[q] = Math.max(0, Math.min(1, 0.5 + g * o[((y + Math.round((wy[q] - 0.5) * W) + n) % n) * n + ((x + Math.round((wx[q] - 0.5) * W) + n) % n)])); } return p; // pulled about a little: edges with bays and tongues
}
/** A net of cracks: distance to the nearest one in pixels. `m` cells a side, their borders bent; a share `gone` of the borders is missing, so that cracks end and fork. */
function net(n, m, gone, bend, seed, wx, wy) {
  const rnd = random(seed), X = new Float32Array(m * m), Y = new Float32Array(m * m), o = new Float32Array(n * n), c = n / m; for (let i = 0; i < m * m; i++) { X[i] = (i % m) + 0.12 + 0.76 * rnd(); Y[i] = ((i / m) | 0) + 0.12 + 0.76 * rnd(); }
  const nx = new Float32Array(9), ny = new Float32Array(9), id = new Int32Array(9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const q = y * n + x, u = x / c + (wx[q] - 0.5) * bend, v = y / c + (wy[q] - 0.5) * bend, i = Math.floor(u), j = Math.floor(v); let k = 0, b = 0, bd = 1e9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = (i + di + m) % m, e = (j + dj + m) % m, w = e * m + a, px = X[w] - a + i + di - u, py = Y[w] - e + j + dj - v, d = px * px + py * py; nx[k] = px; ny[k] = py; id[k] = w; if (d < bd) { bd = d; b = k; } k++; }
    let r = 9; for (let h = 0; h < k; h++) { if (h === b) continue; const dx = nx[h] - nx[b], dy = ny[h] - ny[b], l2 = dx * dx + dy * dy; if (l2 > 7) continue; const d = (dx * (nx[h] + nx[b]) + dy * (ny[h] + ny[b])) / (2 * Math.sqrt(l2)); if (d < r) { const p = Math.min(id[h], id[b]), t = Math.max(id[h], id[b]); if (((Math.imul(p + 7, 73856093) ^ Math.imul(t + 3, 19349663)) >>> 6) % 100 >= gone * 100) r = d; } }
    o[q] = r * c;
  }
  return o;
}
/** All of them, n pixels a side, one after the other. */
export function surfaces(n) {
  const out = new Uint8Array(n * n * 4 * LAYERS); const rnd = random(9), fit = n / 512, put = (k, ch, f) => { const o = k * n * n * 4 + ch; for (let i = 0; i < n * n; i++) out[o + i * 4] = Math.max(0, Math.min(255, f(i) * 255 + 0.5)); };
  const layer = (k, h, light, rough, amp) => { const o = k * n * n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, q = o + i * 4, dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; out[q] = Math.max(0, Math.min(255, 128 - dx * amp * 127)); out[q + 1] = Math.max(0, Math.min(255, 128 - dy * amp * 127)); out[q + 2] = Math.max(0, Math.min(255, light(i, x, y) * 255)); out[q + 3] = Math.max(0, Math.min(255, rough(i, x, y) * 255)); } };
  const n12 = noise(n, 13, 7), n128 = noise(n, 128, 13), n256 = noise(n, 256, 17), C = [4, 9, 19, 41].map((c, i) => cloud(n, c, 5 + i * 31)); C.forEach((c, i) => put(0, i, (q) => c[q]));
  { const w1 = cloud(n, 23, 211, 4), w2 = cloud(n, 23, 307, 4), w3 = cloud(n, 97, 401, 2), w4 = cloud(n, 97, 503, 2), a = net(n, 7, 0.40, 0.30, 71, w1, w2), b = net(n, 43, 0.14, 0.42, 73, w3, w4); put(1, 0, (i) => a[i] / (NEAR[0] * n)); put(1, 1, (i) => b[i] / (NEAR[1] * n)); }
  { // gum, trodden flat, two to five centimetres: 460 a tile, each with a number of its own, so that the shader can keep as many as belong there; and flakes: cells with ragged edges, one value each
    const g = new Float32Array(n * n); for (let k = 0; k < 460; k++) { const X = rnd() * n, Y = rnd() * n, r = Math.max(0.8, (1.15 + rnd() * rnd() * 1.9) * fit), no = 0.1 + 0.9 * rnd(), a = rnd() * 6, b = rnd() * 6; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const px = Math.floor(X) + x, py = Math.floor(Y) + y, ux = px - X, uy = py - Y, t = Math.atan2(uy, ux), d = Math.hypot(ux, uy) / (r * (1 + 0.16 * Math.sin(2 * t + a) + 0.09 * Math.sin(3 * t + b))); if (d > 1.35) continue; const i = ((py + n) % n) * n + ((px + n) % n), v = no * Math.min(1, (1.35 - d) / 0.5); if (v > g[i]) g[i] = v; } } put(1, 2, (i) => g[i]);
    const m = 58, V = Array.from({ length: m * m * 3 }, rnd), c = n / m, w1 = cloud(n, 83, 601, 2), w2 = cloud(n, 83, 701, 2), f = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = y * n + x, u = x / c + (w1[q] - 0.5) * 1.1, v = y / c + (w2[q] - 0.5) * 1.1, i = Math.floor(u), j = Math.floor(v); let bd = 9, t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = (((j + b + m) % m) * m + ((i + a + m) % m)) * 3, d = Math.hypot(i + a + V[k] - u, j + b + V[k + 1] - v); if (d < bd) { bd = d; t = V[k + 2]; } } f[q] = t; } put(1, 3, (i) => f[i] * 0.62 + n256[i] * 0.2 + n128[i] * 0.18); }
  stains(n, fit, put, rnd, C, n12);
  { // grass: many short blades
    const h = new Float32Array(n * n), c = new Float32Array(n * n).fill(0.25); for (let k = 0; k < 15000; k++) { let X = rnd() * n, Y = rnd() * n; const a = rnd() * 6.3, l = (8 + rnd() * 15) * fit, t = 0.35 + rnd() * 0.6, z = rnd(); for (let s = 0; s < l; s++) { X += Math.cos(a + s * 0.03); Y += Math.sin(a + s * 0.03); const i = ((Y + 9 * n) % n | 0) * n + ((X + 9 * n) % n | 0), v = z * (s / l); if (v > h[i]) { h[i] = v; c[i] = t * (0.5 + (0.5 * s) / l); } } }
    layer(2, h, (i) => c[i] * 0.75 + n12[i] * 0.3, () => 0.95, 0.55); }
  { // granite setts: courses of worn blocks, no two alike, their corners rounded by two centuries of wheels. One tile is 24 courses high; a = a number per block, which gives it its tone
    const h = new Float32Array(n * n), id = new Float32Array(n * n), R = 24; let y0 = 0; const rows = Array.from({ length: R }, () => 0.86 + rnd() * 0.28), sum = rows.reduce((a, b) => a + b, 0);
    for (let r = 0; r < R; r++) {
      const H = (rows[r] / sum) * n, m = 11 + Math.floor(rnd() * 3), W = Array.from({ length: m }, () => 0.72 + rnd() * 0.56), w0 = W.reduce((a, b) => a + b, 0); let x0 = rnd() * n;
      for (let k = 0; k < m; k++) {
        const w = (W[k] / w0) * n, cx = x0 + w / 2, cy = y0 + H / 2, a = w / 2 - (0.7 + rnd() * 0.9) * fit, b = H / 2 - (0.6 + rnd() * 0.9) * fit, tilt = (rnd() - 0.5) * 0.10, sx = (rnd() - 0.5) * 0.4, sy = (rnd() - 0.5) * 0.4, top = 0.75 + rnd() * 0.25, no = (Math.floor(rnd() * 254) + 1) / 255, ph = rnd() * 6;
        for (let y = Math.floor(y0 - 1); y <= y0 + H + 1; y++) for (let x = Math.floor(x0 - 1); x <= x0 + w + 1; x++) {
          let u = x - cx, v = y - cy; v += u * tilt * 0.35; const g = Math.max(Math.abs(u) / (a + Math.sin(v * 0.5 + ph) * 0.5), Math.abs(v) / (b + Math.sin(u * 0.35 + ph) * 0.45)), q = Math.pow(Math.pow(Math.abs(u) / a, 5) + Math.pow(Math.abs(v) / b, 5), 0.2) * 0.6 + g * 0.4, i = (((y % n) + n) % n) * n + (((x % n) + n) % n), d = q < 1 ? Math.min(1, (1 - q) * 5.5) ** 0.6 * top * (1 + (sx * u) / a * 0.3 + (sy * v) / b * 0.3) : 0; if (d > h[i]) { h[i] = d; id[i] = no; }
        }
        x0 += w;
      }
      y0 += H;
    }
    layer(3, h.map((v, i) => v * 1.7 + n128[i] * 0.22 + n256[i] * 0.12), (i) => Math.min(1, h[i] * 1.15) * 0.72 + (n128[i] - 0.5) * 0.24 + (n256[i] - 0.5) * 0.16 + 0.06, (i) => id[i], 0.42); }
  return out;
}
/** What lies over everything: r rubber in streaks along x, g oil that dripped and ran, b soft water stains and drips, a a patch of water with the hard edge it dries with. */
function stains(n, fit, put, rnd, C, n12) {
  const streak = new Float32Array(n * n), rows = new Float32Array(n); for (let y = 0; y < n; y++) rows[y] = rnd(); const along = cloud(n, 7, 811, 3), fine = cloud(n, 61, 853, 2);
  for (let y = 0; y < n; y++) { const r = rows[y] * 0.5 + rows[(y + 1) % n] * 0.3 + rows[(y + 2) % n] * 0.2, u = ((y / n) * 5) % 1, rib = Math.min(1, Math.min(u, 1 - u) * 9), v = y >> 2; for (let x = 0; x < n; x++) { const i = y * n + x, f = along[((v + (x >> 5)) % n) * n + x]; streak[i] = Math.min(1, (0.35 + 0.65 * rib) * (0.55 + 0.45 * r) * (0.30 + 1.0 * f) * (0.72 + 0.5 * fine[i])); } } put(4, 0, (i) => streak[i]);
  const oil = new Float32Array(n * n); for (let k = 0; k < 420; k++) { const X = rnd() * n, Y = rnd() * n, big = rnd() < 0.09, r = (big ? 9 + rnd() * 20 : 1 + rnd() * rnd() * 6) * fit, v = 0.35 + 0.65 * rnd(), R = Math.ceil(r * 1.4), a = rnd() * 6, b = rnd() * 6; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const t = Math.atan2(y, x), d = Math.hypot(x, y) / (r * (1 + 0.18 * Math.sin(2 * t + a) + 0.12 * Math.sin(5 * t + b))); if (d > 1.25) continue; const i = ((Math.floor(Y) + y + n) % n) * n + ((Math.floor(X) + x + n) % n), w = v * Math.min(1, (1.25 - d) / (big ? 0.7 : 0.4)); oil[i] = 1 - (1 - oil[i]) * (1 - w * 0.8); } } put(4, 1, (i) => oil[i]);
  const soft = cloud(n, 6, 907, 4), dr = new Float32Array(n * n); for (let k = 0; k < 70; k++) { const X = rnd() * n, Y = rnd() * n, r = (3 + rnd() * rnd() * 17) * fit, v = 0.25 + 0.6 * rnd(), R = Math.ceil(r * 1.35), a = rnd() * 6, b = rnd() * 6; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const t = Math.atan2(y, x), d = Math.hypot(x, y) / (r * (1 + 0.16 * Math.sin(2 * t + a) + 0.10 * Math.sin(3 * t + b) + 0.05 * Math.sin(7 * t + a))); if (d > 1) continue; const i = ((Math.floor(Y) + y + n) % n) * n + ((Math.floor(X) + x + n) % n); dr[i] = Math.max(dr[i], v * Math.min(1, (1 - d) * 4) * (0.4 + 0.6 * d * d)); } } put(4, 2, (i) => Math.max(dr[i], (soft[i] - 0.5) * 1.6));
  put(4, 3, (i) => C[0][i] * 0.55 + C[1][i] * 0.27 + C[2][i] * 0.12 + n12[i] * 0.06);
}
