// Where the floodlights at the foot of a building reach. They shine steeply up, so every ledge keeps the wall above it dark: seen from the lamps the model is drawn into small
// depth pictures, one for each side of the house and two slopes, and every corner of the mesh asks how much of the light gets past what stands below it. Done once, when the model is built.
const { max, min, floor, ceil, hypot } = Math;

/** pos, nor (127 = 1), idx: the mesh in the frame of the house. lit(v): does the surface of this corner take floodlight, solid(v): does it stop light. Returns 0 to 127 for every corner. */
export function bakeFlood(...a) { const g = flooding(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** The same in short pieces: the deck of a great bridge takes a tenth of a second. */
export function* flooding(pos, nor, idx, lit, solid, { low = false } = {}) {
  const nv = pos.length / 3, out = new Uint8Array(nv).fill(127), ask = []; for (let i = 0; i < nv; i++) if ((i & 16383) === 16383 && (yield), lit(i) && nor[i * 4 + 2] < 100) ask.push(i); if (!ask.length) return out;
  const sum = new Float32Array(nv), wgt = new Float32Array(nv), N = low ? 176 : 320, G = new Float32Array(N * N), T = []; yield; for (let t = 0; t < idx.length; t += 3) if (t % 49152 === 49149 && (yield), solid(idx[t])) T.push(idx[t], idx[t + 1], idx[t + 2]);
  for (const el of low ? [1] : [0.72, 1.12]) for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2, cx = Math.round(Math.cos(a)), cy = Math.round(Math.sin(a)), ce = Math.cos(el), se = Math.sin(el), rx = cx * ce, ry = cy * ce, rz = -se, ux = -cy, uy = cx, vx = cx * se, vy = cy * se, vz = ce; // r: towards the lamps, u and v: the picture
    yield; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const i of ask) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], u = x * ux + y * uy, v = x * vx + y * vy + z * vz; u0 = min(u0, u); u1 = max(u1, u); v0 = min(v0, v); v1 = max(v1, v); }
    const s = (N - 3) / max(u1 - u0, v1 - v0, 1); G.fill(-1e9); const P = (i) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; return [(x * ux + y * uy - u0) * s + 1, (x * vx + y * vy + z * vz - v0) * s + 1, x * rx + y * ry + z * rz]; };
    yield; for (let t = 0; t < T.length; t += 3) { if (t % 6144 === 6141) yield; const A = P(T[t]), B = P(T[t + 1]), C = P(T[t + 2]), d = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (d > -1e-6 && d < 1e-6) continue;
      const x0 = max(0, ceil(min(A[0], B[0], C[0]) - 0.5)), x1 = min(N - 1, floor(max(A[0], B[0], C[0]) - 0.5)), y0 = max(0, ceil(min(A[1], B[1], C[1]) - 0.5)), y1 = min(N - 1, floor(max(A[1], B[1], C[1]) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + 0.5 - A[0], Y = y + 0.5 - A[1], b = (X * (C[1] - A[1]) - Y * (C[0] - A[0])) / d, c = (Y * (B[0] - A[0]) - X * (B[1] - A[1])) / d; if (b < 0 || c < 0 || b + c > 1) continue; const z = A[2] + (B[2] - A[2]) * b + (C[2] - A[2]) * c; if (z > G[y * N + x]) G[y * N + x] = z; } }
    yield; let some = 0; for (const i of ask) { if ((++some & 4095) === 0) yield; const nx = nor[i * 4] / 127, ny = nor[i * 4 + 1] / 127, nz = nor[i * 4 + 2] / 127, f = max(0, nx * cx + ny * cy) + max(0, -nz) * 0.4; if (f < 0.12) continue; const x = pos[i * 3] + nx * 0.25, y = pos[i * 3 + 1] + ny * 0.25, z = pos[i * 3 + 2] + nz * 0.25, u = floor((x * ux + y * uy - u0) * s + 1), v = floor((x * vx + y * vy + z * vz - v0) * s + 1), r = x * rx + y * ry + z * rz + 0.1 + (min(5, (Math.abs(nx * vx + ny * vy + nz * vz) + Math.abs(nx * ux + ny * uy)) / max(0.15, Math.abs(nx * rx + ny * ry + nz * rz))) * 1.6 + 0.6) / s; // a slanting face reaches deeper within one pixel of the picture
      let k = 0, n = 0; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const X = u + c, Y = v + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; n++; if (G[Y * N + X] <= r) k++; } sum[i] += (n ? k / n : 1) * f; wgt[i] += f; }
  }
  for (const i of ask) if (wgt[i] > 0) out[i] = Math.round((sum[i] / wgt[i]) * 127); return out;
}
