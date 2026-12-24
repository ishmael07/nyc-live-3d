// Small tileable surface textures made with numbers instead of files: asphalt, concrete, grass, stone setts.
// rg = slope, b = lightness, a = roughness (setts: the number of the block). Runs in the streets worker.
export const TEX = 512;
function noise(n, cells, seed) { // tileable value noise, `cells` per side
  const g = new Float32Array(cells * cells); let s = seed; for (let i = 0; i < g.length; i++) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; g[i] = (s >>> 8) / 0x7fffff; } const o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) { const v = (y / n) * cells, j = v | 0, b = v - j, fy = b * b * (3 - 2 * b), j1 = (j + 1) % cells; for (let x = 0; x < n; x++) { const u = (x / n) * cells, i = u | 0, a = u - i, fx = a * a * (3 - 2 * a), i1 = (i + 1) % cells; o[y * n + x] = (g[j * cells + i] * (1 - fx) + g[j * cells + i1] * fx) * (1 - fy) + (g[j1 * cells + i] * (1 - fx) + g[j1 * cells + i1] * fx) * fy; } }
  return o;
}
export function surfaces() {
  const n = TEX, out = new Uint8Array(n * n * 4 * 4); let seed = 9; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >>> 8) / 0x7fffff;
  const layer = (k, h, light, rough, amp) => { const o = k * n * n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, q = o + i * 4, dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; out[q] = Math.max(0, Math.min(255, 128 - dx * amp * 127)); out[q + 1] = Math.max(0, Math.min(255, 128 - dy * amp * 127)); out[q + 2] = Math.max(0, Math.min(255, light(i, x, y) * 255)); out[q + 3] = Math.max(0, Math.min(255, rough(i, x, y) * 255)); } };
  const n4 = noise(n, 4, 5), n12 = noise(n, 13, 7), n48 = noise(n, 47, 11), n128 = noise(n, 128, 13), n256 = noise(n, 256, 17);
  { // asphalt: stones of 4 to 9 mm in dark binder
    const h = new Float32Array(n * n), c = new Float32Array(n * n).fill(0.32); for (let k = 0; k < 15000; k++) { const X = rnd() * n, Y = rnd() * n, r = 1.1 + rnd() * 2.1, t = 0.3 + rnd() * 0.5 + (rnd() < 0.05 ? 0.35 : 0); for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d > r) continue; const i = ((Y + y + n) % n | 0) * n + ((X + x + n) % n | 0), v = Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) * 0.8 + 0.2; if (v > h[i]) { h[i] = v; c[i] = t; } } }
    layer(0, h, (i) => 0.5 + (c[i] - 0.5) * 0.55 + (n12[i] - 0.5) * 0.22 + (n4[i] - 0.5) * 0.18, (i) => 0.86 - h[i] * 0.16 + n48[i] * 0.06, 0.5); }
  { // concrete: broom finish, speckles, stains
    const h = new Float32Array(n * n); for (let i = 0; i < h.length; i++) h[i] = n256[i] * 0.45 + n128[i] * 0.3 + n48[i] * 0.4; const spots = new Float32Array(n * n); for (let k = 0; k < 900; k++) { const X = rnd() * n, Y = rnd() * n, r = 0.6 + rnd() * 1.6; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) < r) spots[((Y + y + n) % n | 0) * n + ((X + x + n) % n | 0)] = 0.16; }
    layer(1, h, (i) => 0.5 + (n256[i] - 0.5) * 0.2 + (n48[i] - 0.5) * 0.12 + (n12[i] - 0.5) * 0.16 + (n4[i] - 0.5) * 0.14 - spots[i], (i) => 0.82 + n48[i] * 0.12, 0.32); }
  { // grass: many short blades
    const h = new Float32Array(n * n), c = new Float32Array(n * n).fill(0.25); for (let k = 0; k < 15000; k++) { let X = rnd() * n, Y = rnd() * n; const a = rnd() * 6.3, l = 8 + rnd() * 15, t = 0.35 + rnd() * 0.6, z = rnd(); for (let s = 0; s < l; s++) { X += Math.cos(a + s * 0.03); Y += Math.sin(a + s * 0.03); const i = ((Y + 9 * n) % n | 0) * n + ((X + 9 * n) % n | 0), v = z * (s / l); if (v > h[i]) { h[i] = v; c[i] = t * (0.5 + (0.5 * s) / l); } } }
    layer(2, h, (i) => c[i] * 0.75 + n12[i] * 0.3, () => 0.95, 0.55); }
  { // granite setts: courses of worn blocks, no two alike, their corners rounded by two centuries of wheels. One tile is 24 courses high; a = a number per block, which gives it its tone
    const h = new Float32Array(n * n), id = new Float32Array(n * n), R = 24; let y0 = 0; const rows = Array.from({ length: R }, () => 0.86 + rnd() * 0.28), sum = rows.reduce((a, b) => a + b, 0);
    for (let r = 0; r < R; r++) {
      const H = (rows[r] / sum) * n, m = 11 + Math.floor(rnd() * 3), W = Array.from({ length: m }, () => 0.72 + rnd() * 0.56), w0 = W.reduce((a, b) => a + b, 0); let x0 = rnd() * n;
      for (let k = 0; k < m; k++) {
        const w = (W[k] / w0) * n, cx = x0 + w / 2, cy = y0 + H / 2, a = w / 2 - 0.7 - rnd() * 0.9, b = H / 2 - 0.6 - rnd() * 0.9, tilt = (rnd() - 0.5) * 0.10, sx = (rnd() - 0.5) * 0.4, sy = (rnd() - 0.5) * 0.4, top = 0.75 + rnd() * 0.25, no = (Math.floor(rnd() * 254) + 1) / 255, ph = rnd() * 6;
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
