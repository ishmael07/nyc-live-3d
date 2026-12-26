// Light in street canyons. The houses around the player lie in a height map of one metre. Points in the open look around in it and note what they see in each direction: sky, a piece of wall, a piece of ground.
// Every piece of wall and ground knows how much sun falls on it; how much light it gets from the others is asked from the points themselves, a few times over, so that light wanders from house to house.
// What a point keeps are sixteen numbers: for the brightness and for the warmth (red less blue) an even part, a direction and three numbers for the shape, which say how much of it comes from above and below or along one
// line, as between tall houses (the second band of spherical harmonics, Ramamoorthi and Hanrahan 2001); for the green an even part and an upward one. A wide grid of points reaches over the whole neighbourhood, a fine one lies around the player.
const { min, max, floor, hypot, abs, sqrt } = Math;
export const N = 64, STEP = 4, LV = 6, SPAN = N * STEP, RISE = 2.2, zOf = (k) => (k ? 2 * (RISE ** k - 1) : 0.8), levelOf = (z) => min(LV - 1.001, Math.log2(1 + max(z, 0) * 0.5) / Math.log2(RISE)); // the wide grid: points a side, metres between them, heights (0.8 to 101 m)
export const NEAR = 1, NLV = 5, NSPAN = N * NEAR, nzOf = (k) => (k ? 2 ** k - 1 : 0.3); // the fine one
export const TILE = N - 2, MIR = 2 * TILE, MSTEP = 1.5, MAT = 4 * (LV + NLV); // windows that throw the sun back: a map of so many cells a side, metres, its first slice (four for each of two directions)
export const PARTS = 4, DEPTH = MAT + 8; // four numbers each: brightness (even, x, y, z), warmth (the same), shape of the brightness and green (zz, xx-yy, xy, green), shape of the warmth and green from above; for each level of each grid one slice of the texture
const WIN = 512, MSK = WIN - 1, FAR = 128, BANDS = [0, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78, 92, 110, 140, 1e3], NB = BANDS.length - 1, BLK = WIN / 2; // the height map: cells of 1 m a side, kept in place while the player walks; how far a ray goes; heights at which the pieces of a wall end

/** What the houses hide from an eye in the street: for each of `n` directions the steepest view up to a roof, and how far off that roof is. Tall houses count as less than they are, because many step back. */
export const RAYS = 720;
export function horizon({ top, n, cell, hx, hy, land = null, ln = 0 }, ex, ey, ez, up = new Float32Array(RAYS), off = new Float32Array(RAYS)) {
  const gx = (ex - hx) / cell, gy = (ey - hy) / cell; for (let a = 0; a < RAYS; a++) {
    const p = ((a + 0.5) / RAYS) * 2 * Math.PI, ux = Math.cos(p) / cell, uy = Math.sin(p) / cell; let m = 0, f = 1e9; for (let t = cell * 1.5; ; t += cell * (0.8 + t * 0.004)) { const x = (gx + ux * t) | 0, y = (gy + uy * t) | 0; if (x < 0 || y < 0 || x >= n || y >= n) break; let h = top[y * n + x] / 10; if (!h) continue; if (h > 24) h = 24 + (h - 24) * 0.5; if (land) h += land[((y + 4) >> 3) * ln + ((x + 4) >> 3)]; const k = (h - ez) / (t + cell); if (k > m) { m = k; f = t + cell; } }
    up[a] = m; off[a] = f;
  } return { up, off, x: ex, y: ey, z: ez };
}
/** Between two answers the mirrored suns follow the sun. G: as in uGl, toward each of them and the way its walls look by turns; s: toward the sun. */
export function follow(G, s) { for (let k = 0; k < 4; k += 2) { const n = G[k + 1], c = 2 * (s.x * n.x + s.y * n.y); if (n.x || n.y) { G[k].x = s.x - c * n.x; G[k].y = s.y - c * n.y; G[k].z = s.z; } } }
/** How much of the sun reaches a point over the roofs around it: 0 to 1, with the half degree the sun is wide. sun: the direction towards it. */
export function sunAt({ top, n, cell, hx, hy }, x, y, z, sun) {
  const s = Math.hypot(sun[0], sun[1]); if (sun[2] <= 0) return 0; if (s < 1e-4) return 1; const ux = sun[0] / s, uy = sun[1] / s, k = sun[2] / s; let see = 1;
  for (let t = cell * 0.5; t < n * cell; t += cell * (0.5 + t * 0.002)) { const i = ((x + ux * t - hx) / cell) | 0, j = ((y + uy * t - hy) / cell) | 0; if (i < 0 || j < 0 || i >= n || j >= n || z + k * t > 420) break; const h = top[j * n + i] / 10; if (h) see = Math.min(see, (z + k * t - h) / (t * 0.0093 + 0.4) + 0.5); if (see <= 0) return 0; } return see;
}
/** Is a box (middle and half size) wholly behind that? */
export function behind(H, x, y, z, hx, hy, hz) {
  const dx = x - H.x, dy = y - H.y, R = Math.hypot(hx, hy), D = Math.hypot(dx, dy); if (D <= R * 1.02) return false; const d = Math.hypot(Math.max(0, Math.abs(dx) - hx), Math.max(0, Math.abs(dy) - hy)); if (d < 12) return false; const k = (z + hz - H.z) / d, c = (Math.atan2(dy, dx) / (2 * Math.PI)) * RAYS, w = (Math.asin(R / D) / (2 * Math.PI)) * RAYS;
  for (let i = Math.floor(c - w), e = Math.ceil(c + w); i <= e; i++) { const a = ((i % RAYS) + RAYS) % RAYS; if (H.up[a] < 0.03 || H.up[a] <= k * 1.02 || H.off[a] > d) return false; } return true;
}

// A point looks around in 32 directions and notes how high the houses reach in each; in every second one also what is seen in six bands above eye level and two below. Neighbours look a little past each other's directions.
const AZ = 32, UP = [0, 0.12, 0.35, 0.65, 0.88, 0.975, 1], NU = UP.length - 1, DN = [-0.12, -0.55], NBIN = NU + 2, ND = (AZ / 2) * NBIN, HZ = 160, PH = 4, C = PARTS * 4;
const sinOf = (e) => 1 - (1 - e / (HZ - 1)) ** 2; // the heights of the horizon that are told apart lie closest near the zenith: between tall houses little sky is left
const azOf = (ph, a) => ((a + ph / PH) / AZ) * 2 * Math.PI, phase = (i, j) => ((i & 1) * 2 + (j & 1)) & 3;
/** What light of strength 1 from direction d (share w of the sphere, in steradians) adds to the numbers of a point: even part, direction, shape. */
const share = (x, y, z, w) => [0.25 * w, 0.5 * w * x, 0.5 * w * y, 0.5 * w * z, 0.785398 * 0.315392 ** 2 * w * (3 * z * z - 1), 0.785398 * 0.546274 ** 2 * w * (x * x - y * y), 0.785398 * 1.092548 ** 2 * w * x * y];
/** Red, green, blue to brightness, warmth, green, and back. */
const toY = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, toG = (r, g, b) => g - 0.5 * (r + b), back = (y, w, g, out) => { out[0] = y + 0.405 * w - 0.59 * g; out[1] = y - 0.095 * w + 0.41 * g; out[2] = y - 0.595 * w - 0.59 * g; return out; };
/** How the green goes with brightness and warmth at a point: out of its even part and its upward one. Where the light has two colours (a red wall in the sun, the blue sky) this is exact, and what is not kept of the green, its share from the sides and
 *  its shape, follows from the other two. Without it shaded walls across from a red one lose a quarter of their blue. */
export function tied(y0, w0, g0, y3, w3, g3, out = [0, 0]) {
  const l = 1e-3 * (y0 * y0 + w0 * w0 + y3 * y3 + w3 * w3) + 1e-20, a = y0 * y0 + y3 * y3 + l, b = y0 * w0 + y3 * w3, d = w0 * w0 + w3 * w3 + l, p = y0 * g0 + y3 * g3, q = w0 * g0 + w3 * g3, D = a * d - b * b; out[0] = max(-1, min(1, (p * d - q * b) / D)); out[1] = max(-1, min(1, (q * a - p * b) / D)); return out;
}
const TY = [0, 0];
/** Light on a surface that looks along (x, y, z) from the numbers of one point; volE in daylight.js does the same. */
export function read(v, o, x, y, z, out = [0, 0, 0]) {
  const a = 3 * z * z - 1, b = x * x - y * y, c = x * y; back(v[o], v[o + 4], v[o + 11], out); const r = 0.05 * out[0], g = 0.05 * out[1], u = 0.05 * out[2]; tied(v[o], v[o + 4], v[o + 11], v[o + 3], v[o + 7], v[o + 15], TY); const k0 = TY[0], k1 = TY[1];
  back(v[o] + v[o + 1] * x + v[o + 2] * y + v[o + 3] * z + v[o + 8] * a + v[o + 9] * b + v[o + 10] * c, v[o + 4] + v[o + 5] * x + v[o + 6] * y + v[o + 7] * z + v[o + 12] * a + v[o + 13] * b + v[o + 14] * c, v[o + 11] + v[o + 15] * z + k0 * (v[o + 1] * x + v[o + 2] * y + v[o + 8] * a + v[o + 9] * b + v[o + 10] * c) + k1 * (v[o + 5] * x + v[o + 6] * y + v[o + 12] * a + v[o + 13] * b + v[o + 14] * c), out); out[0] = max(out[0], r); out[1] = max(out[1], g); out[2] = max(out[2], u); return out;
}

export function createSolver() {
  const h = new Uint16Array(WIN * WIN), wall = new Uint16Array(WIN * WIN), S = new Float32Array(WIN * WIN), near = new Uint8Array(WIN * WIN); let ox = 0, oy = 0, empty = true, high = 0, sun = null; // height in decimetres, number of the piece of wall, under what height it is in shade, metres to the next house
  let cap = 0, used = 1, W = null; const free = []; // pieces of wall one metre wide: direction, colour, share of it in the ground storey, distance of its plane from the middle of the world, share of glass
  const room = () => { const n = cap ? cap * 2 : 8192, q = new Float32Array(n * 8); if (W) q.set(W); W = q; cap = n; };
  const slot = (x, y) => (y & MSK) * WIN + (x & MSK);
  const grid = (step, lv, z) => ({ step, lv, z, I: 0, J: 0, on: false, ok: new Uint8Array(N * N * lv), hor: new Uint8Array(N * N * lv * AZ), hit: new Uint32Array(N * N * lv * ND), part: new Uint8Array(N * N * lv * ND), v: new Float32Array(N * N * lv * C) }), wide = grid(STEP, LV, zOf), fine = grid(NEAR, NLV, nzOf);
  let rad = new Float32Array(0); const G0 = 8, W0 = G0 + BLK * BLK; // light that comes back: 0 a wall nobody knows, 1 roofs, 2 the ground far away, ground in squares of 2 m, walls

  /** Draws houses into the cells x0..x1, y0..y1. list: outlines with a roof height and a colour (0..1, linear), the ground storey's share of it */
  function paint(list, x0, y0, x1, y1) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const s = slot(x, y); h[s] = 0; if (wall[s]) { free.push(wall[s]); wall[s] = 0; } }
    const mine = new Map(), X = []; for (let k = 0; k < list.length; k++) {
      const b = list[k]; if (b.x1 < x0 || b.y1 < y0 || b.x0 > x1 || b.y0 > y1) continue; const H = min(65000, max(1, Math.round(b.top * 10)));
      for (let j = max(y0, floor(b.y0)), e = min(y1 - 1, Math.ceil(b.y1)); j <= e; j++) { const y = j + 0.5; X.length = 0; for (const r of b.rings) for (let i = 0, m = r.length / 2, q = m - 1; i < m; q = i++) { const ya = r[i * 2 + 1], yb = r[q * 2 + 1]; if (ya > y !== yb > y) X.push(((r[q * 2] - r[i * 2]) * (y - ya)) / (yb - ya) + r[i * 2]); } X.sort((a, c) => a - c); for (let i = 0; i + 1 < X.length; i += 2) for (let x = max(x0, Math.round(X[i])), c = min(x1, Math.round(X[i + 1])); x < c; x++) { const s = slot(x, j); if (H >= h[s]) { h[s] = H; mine.set(s, k); } } }
      for (const r of b.rings) for (let i = 0, m = r.length / 2; i < m; i++) { const q = (i + 1) % m, ax = r[i * 2], ay = r[i * 2 + 1], dx = r[q * 2] - ax, dy = r[q * 2 + 1] - ay, l = hypot(dx, dy); if (l < 0.6) continue; const ux = dy / l, uy = -dx / l; for (let t = 0.25; t < l; t += 0.5) { const px = ax + (dx * t) / l, py = ay + (dy * t) / l, x = floor(px - ux * 0.6), y = floor(py - uy * 0.6); if (x < x0 || y < y0 || x >= x1 || y >= y1) continue; const s = slot(x, y); if (mine.get(s) !== k) continue; if (h[slot(floor(px + ux * 0.9), floor(py + uy * 0.9))] >= H) continue; /* it touches the next house */ let w = wall[s]; if (!w) { w = free.pop() || used++; if (w >= cap) room(); if (w > 65000) { used--; continue; } wall[s] = w; } const o = w * 8; W[o] = ux; W[o + 1] = uy; W[o + 2] = b.col[0]; W[o + 3] = b.col[1]; W[o + 4] = b.col[2]; W[o + 5] = b.shop ? 0.5 : 1; W[o + 6] = ux * ax + uy * ay; W[o + 7] = b.pane ?? 0.24; } }
    }
  }
  /** Moves the height map so that it lies around (x, y); houses(x0, y0, x1, y1) gives those that touch a rectangle. */
  async function around(x, y, houses) {
    const nx = floor((x - WIN / 2) / 8) * 8, ny = floor((y - WIN / 2) / 8) * 8, dx = nx - ox, dy = ny - oy; if (!empty && !dx && !dy) return false; const R = []; if (empty || abs(dx) >= WIN || abs(dy) >= WIN) R.push([nx, ny, nx + WIN, ny + WIN]); else { if (dx) R.push([dx > 0 ? ox + WIN : nx, ny, dx > 0 ? nx + WIN : ox, ny + WIN]); if (dy) R.push([max(nx, ox), dy > 0 ? oy + WIN : ny, min(nx, ox) + WIN, dy > 0 ? ny + WIN : oy]); }
    const L = []; for (const r of R) L.push(await houses(...r)); R.forEach((r, i) => paint(L[i], ...r)); if (empty || abs(dx) >= WIN || abs(dy) >= WIN) wide.on = fine.on = false; ox = nx; oy = ny; empty = false; high = 0; for (let i = 0; i < h.length; i++) if (h[i] > high) high = h[i]; sun = null; side(); across(); return true;
  }
  /** How far it is to the next house, up to 9 m: the sidewalk is brighter than the road. */
  function side() { near.fill(9); for (let i = 0; i < h.length; i++) if (h[i]) near[i] = 0; for (let k = 0; k < 2; k++) for (let j = 0; j < WIN; j++) for (let i = 0; i < WIN; i++) { const y = k ? MSK - j : j, x = k ? MSK - i : i, s = y * WIN + x, d = k ? 1 : -1; if (!near[s]) continue; near[s] = min(near[s], near[y * WIN + ((x + d) & MSK)] + 1, near[((y + d) & MSK) * WIN + x] + 1); } }
  /** Under what height a place in the open lies in the shadow of a house. */
  function shadows(d) {
    if (sun && sun[0] === d[0] && sun[1] === d[1] && sun[2] === d[2]) return; sun = [...d]; const l = hypot(d[0], d[1]) || 1e-6, dx = d[0] / l, dy = d[1] / l, tan = max(d[2] / l, 0), top = high / 10, far = min(500, top / max(tan, 0.02));
    for (let y = oy; y < oy + WIN; y++) for (let x = ox; x < ox + WIN; x++) { const s = slot(x, y); if (h[s]) { S[s] = 0; continue; } let m = 0; for (let t = 1; t < far; t += 1 + t * 0.012) { if (top - t * tan < m) break; const px = floor(x + 0.5 + dx * t), py = floor(y + 0.5 + dy * t); if (px < ox || py < oy || px >= ox + WIN || py >= oy + WIN) break; const v = h[slot(px, py)] / 10 - t * tan; if (v > m) m = v; } S[s] = m; }
  }
  /** Lets the points of a grid that are new look around. */
  function look(g, x, y) {
    const I = floor(x / g.step) - N / 2, J = floor(y / g.step) - N / 2, all = !g.on; let n = 0; for (let j = J; j < J + N; j++) for (let i = I; i < I + N; i++) { if (!all && i >= g.I && j >= g.J && i < g.I + N && j < g.J + N) continue; for (let k = 0; k < g.lv; k++) { const p = (k * N + (j & 63)) * N + (i & 63), px = (i + 0.5) * g.step, py = (j + 0.5) * g.step, z = g.z(k); g.ok[p] = h[slot(floor(px), floor(py))] / 10 <= z ? 1 : 0; if (g.ok[p]) { trace(g, p, px, py, z, phase(i, j)); n++; } } }
    g.I = I; g.J = J; g.on = true; return n;
  }
  const UX = new Float32Array(AZ * PH), UY = new Float32Array(AZ * PH), DT = DN.map((u) => u / Math.sqrt(1 - u * u)), best = new Float32Array(NU); for (let f = 0; f < PH; f++) for (let a = 0; a < AZ; a++) { UX[f * AZ + a] = Math.cos(azOf(f, a)); UY[f * AZ + a] = Math.sin(azOf(f, a)); }
  /** The piece of wall at a cell, z metres up. */
  const piece = (x, y, z) => { let w = wall[slot(x, y)]; if (!w) for (let q = 0; q < 4 && !w; q++) w = wall[slot(x + (q === 0) - (q === 1), y + (q === 2) - (q === 3))]; if (!w) return 0; let e = 0; while (BANDS[e + 1] <= z) e++; return W0 + w * NB + e; };
  function trace(g, p, X, Y, z, f) {
    const { hor, hit, part } = g, top = high / 10 - z; for (let a = 0; a < AZ; a++) {
      const ux = UX[f * AZ + a], uy = UY[f * AZ + a], ids = !(a & 1), o = (p * AZ / 2 + (a >> 1)) * NBIN; let mx = 0, us = 0, last = 0, t = 0.6, d0 = !ids, d1 = !ids; if (ids) { best.fill(0); for (let b = 0; b < NBIN; b++) part[o + b] = b < NU ? 0 : 255; hit[o + NU] = hit[o + NU + 1] = 2; }
      const t0 = z / -DT[0], t1 = z / -DT[1]; for (;;) {
        if (!d0 && t >= t0) { d0 = true; hit[o + NU] = land(X + ux * t0, Y + uy * t0); } if (!d1 && t >= t1) { d1 = true; hit[o + NU + 1] = land(X + ux * t1, Y + uy * t1); } if (t > FAR || (mx * t > top && d0 && d1)) break;
        const v = h[slot(floor(X + ux * t), floor(Y + uy * t))] / 10; if (v) {
          if (!d0 && v > z + DT[0] * t) { d0 = true; hit[o + NU] = z + DT[0] * last > v ? 1 : piece(floor(X + ux * t), floor(Y + uy * t), z + DT[0] * t); } if (!d1 && v > z + DT[1] * t) { d1 = true; hit[o + NU + 1] = z + DT[1] * last > v ? 1 : piece(floor(X + ux * t), floor(Y + uy * t), z + DT[1] * t); }
          if (v - z > mx * t) { let r = t; if (t - last > 1.3) { let q = last; for (let k = 0; k < 2; k++) { const m = (q + r) / 2; if (h[slot(floor(X + ux * m), floor(Y + uy * m))] / 10 - z > mx * m) r = m; else q = m; } } // back to its face
            const x = floor(X + ux * r), y = floor(Y + uy * r), s = (h[slot(x, y)] / 10 - z) / r, u = s / Math.sqrt(1 + s * s); if (u > us) { if (ids) for (let b = 0; b < NU; b++) { const lo = max(us, UP[b]), hi = min(u, UP[b + 1]); if (hi - lo > best[b]) { best[b] = hi - lo; const m = (lo + hi) / 2; hit[o + b] = piece(x, y, z + (r * m) / Math.sqrt(1 - m * m)); } } us = u; mx = s; } } }
        last = t; t += 1 + t * 0.03; }
      hor[p * AZ + a] = Math.round((1 - Math.sqrt(max(0, 1 - us))) * (HZ - 1)); if (ids) for (let b = 0; b < NU; b++) part[o + b] = 255 * min(1, max(0, (us - UP[b]) / (UP[b + 1] - UP[b])));
    }
  }
  /** The cell in the open before a piece of wall: where the wall runs through the middle of a cell, the next one still belongs to the house. */
  const before = (x, y, ux, uy) => { const f = slot(floor(x + 0.5 + ux * 1.3), floor(y + 0.5 + uy * 1.3)); return h[f] + 5 < h[slot(x, y)] ? f : slot(floor(x + 0.5 + ux * 2.2), floor(y + 0.5 + uy * 2.2)); };
  const land = (x, y) => G0 + ((floor(y) >> 1) & (BLK - 1)) * BLK + ((floor(x) >> 1) & (BLK - 1));
  const T8 = new Float32Array(C);
  /** The numbers of the wide grid at a place, from the points around it that stand in the open. False: outside of it or no such point. */
  function at(x, y, z) {
    const fx = x / STEP - 0.5, fy = y / STEP - 0.5, i = floor(fx), j = floor(fy), fz = levelOf(z), k = floor(fz); if (i < wide.I || j < wide.J || i + 1 >= wide.I + N || j + 1 >= wide.J + N) return false; let sum = 0; T8.fill(0);
    for (let q = 0; q < 8; q++) { const a = q & 1, b = (q >> 1) & 1, c = q >> 2, p = ((k + c) * N + ((j + b) & 63)) * N + ((i + a) & 63); if (!wide.ok[p]) continue; const w = (a ? fx - i : 1 - fx + i) * (b ? fy - j : 1 - fy + j) * (c ? fz - k : 1 - fz + k) + 1e-4; sum += w; for (let e = 0; e < C; e++) T8[e] += wide.v[p * C + e] * w; }
    if (!sum) return false; for (let e = 0; e < C; e++) T8[e] /= sum; return true;
  }
  const w4 = new Float32Array(PH * ND * 7), open = new Float32Array(PH * AZ * HZ * C); for (let f = 0, k = 0; f < PH; f++) for (let a = 0; a < AZ; a += 2) for (let b = 0; b < NBIN; b++, k += 7) { const lo = b < NU ? UP[b] : b === NU ? -0.25 : -1, hi = b < NU ? UP[b + 1] : b === NU ? 0 : -0.25, z = b < NU ? (lo + hi) / 2 : DN[b - NU], c = Math.sqrt(1 - z * z); w4.set(share(UX[f * AZ + a] * c, UY[f * AZ + a] * c, z, ((hi - lo) * 2 * Math.PI) / (AZ / 2)), k); }
  /** The light of the open sky above every height in every direction, ready to be added up. */
  function heaven(skyL) {
    for (let f = 0; f < PH; f++) for (let a = 0; a < AZ; a++) { const ux = UX[f * AZ + a], uy = UY[f * AZ + a], o = (f * AZ + a) * HZ * C; open.fill(0, o, o + HZ * C); let L = null; for (let e = HZ - 2; e >= 0; e--) { const z = (sinOf(e) + sinOf(e + 1)) / 2, c = sqrt(1 - z * z); if (!L || e % 5 === 2 || e < 8) L = skyL([ux * c, uy * c, z]); add(open, o + e * C, open, o + e * C + C, share(ux * c, uy * c, z, ((sinOf(e + 1) - sinOf(e)) * 2 * Math.PI) / AZ), 0, toY(...L), L[0] - L[2], toG(...L)); } }
  }
  /** to = from + light (y, w, g) times its shares s. */
  const add = (to, o, from, q, s, k, y, w, g) => { for (let e = 0; e < 4; e++) { to[o + e] = from[q + e] + y * s[k + e]; to[o + 4 + e] = from[q + 4 + e] + w * s[k + e]; } for (let e = 0; e < 3; e++) { to[o + 8 + e] = from[q + 8 + e] + y * s[k + 4 + e]; to[o + 12 + e] = from[q + 12 + e] + w * s[k + 4 + e]; } to[o + 11] = from[q + 11] + g * s[k]; to[o + 15] = from[q + 15] + g * s[k + 3]; };
  const A = new Float64Array(C); function gather(g) {
    const { v, hit, part, hor, ok } = g; for (let k = 0; k < g.lv; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const p = (k * N + j) * N + i; if (!ok[p]) continue; const f = phase(i, j); A.fill(0); for (let a = 0; a < AZ; a++) { const o = ((f * AZ + a) * HZ + hor[p * AZ + a]) * C; for (let e = 0; e < C; e++) A[e] += open[o + e]; }
      let y0 = A[0], y1 = A[1], y2 = A[2], y3 = A[3], w0 = A[4], w1 = A[5], w2 = A[6], w3 = A[7], s0 = A[8], s1 = A[9], s2 = A[10], g0 = A[11], t0 = A[12], t1 = A[13], t2 = A[14], g3 = A[15];
      for (let q = 0, a = p * ND, s = f * ND * 7; q < ND; q++, a++, s += 7) { const c = part[a]; if (!c) continue; const e = hit[a] * 3, k = c / 255, y = rad[e] * k, w = rad[e + 1] * k, gr = rad[e + 2] * k, x0 = w4[s], x1 = w4[s + 1], x2 = w4[s + 2], x3 = w4[s + 3], x4 = w4[s + 4], x5 = w4[s + 5], x6 = w4[s + 6]; y0 += y * x0; y1 += y * x1; y2 += y * x2; y3 += y * x3; s0 += y * x4; s1 += y * x5; s2 += y * x6; w0 += w * x0; w1 += w * x1; w2 += w * x2; w3 += w * x3; t0 += w * x4; t1 += w * x5; t2 += w * x6; g0 += gr * x0; g3 += gr * x3; }
      const o = p * C; v[o] = y0; v[o + 1] = y1; v[o + 2] = y2; v[o + 3] = y3; v[o + 4] = w0; v[o + 5] = w1; v[o + 6] = w2; v[o + 7] = w3; v[o + 8] = s0; v[o + 9] = s1; v[o + 10] = s2; v[o + 11] = g0; v[o + 12] = t0; v[o + 13] = t1; v[o + 14] = t2; v[o + 15] = g3;
    }
  }
  /** How much light every piece of ground and wall gives back. first: nothing is known yet, so only the sun counts */
  const E = [0, 0, 0], put = (o, r, g, b) => { rad[o] = toY(r, g, b); rad[o + 1] = r - b; rad[o + 2] = toG(r, g, b); };
  function shine({ sun: d, sunE, skyE, road, walk }, first) {
    const n = W0 + (used + 1) * NB; if (rad.length < n * 3) { const q = new Float32Array((n + 20000) * 3); q.set(rad); rad = q; } const I = 1 / Math.PI, up = max(0, d[2]), M = [0, 0, 0]; let c0 = 0;
    if (!first) { const m = [0, 0, 0]; for (let p = N * N, e = N * N * 3; p < e; p++) if (wide.ok[p]) { c0++; m[0] += wide.v[p * C]; m[1] += wide.v[p * C + 4]; m[2] += wide.v[p * C + 11]; } if (c0) back(m[0] / c0, m[1] / c0, m[2] / c0, M); else for (let c = 0; c < 3; c++) M[c] = skyE[c] * 0.5; } // beyond the grid: what its points get in the middle
    put(0, ...M.map((v, c) => 0.25 * I * (v + sunE[c] * 0.1))); put(3, ...skyE.map((v, c) => 0.16 * I * (sunE[c] * up * 0.8 + v * 0.85))); put(6, ...skyE.map((v, c) => road[c] * I * (sunE[c] * up * 0.4 + v * 0.6)));
    for (let y = oy; y < oy + WIN; y += 2) for (let x = ox; x < ox + WIN; x += 2) { let open = 0, lit = 0, s = 0; for (let k = 0; k < 4; k++) { const c = slot(x + (k & 1), y + (k >> 1)); if (h[c]) continue; open++; if (S[c] < 0.3) lit++; if (near[c] <= 4) s++; } const o = (G0 + ((y >> 1) & (BLK - 1)) * BLK + ((x >> 1) & (BLK - 1))) * 3; if (!open) { rad[o] = rad[o + 1] = rad[o + 2] = 0; continue; } lit *= up / open; s /= open; if (first) E.fill(0); else if (at(x + 1, y + 1, 0)) read(T8, 0, 0, 0, 1, E); else for (let c = 0; c < 3; c++) E[c] = M[c] * 1.3; put(o, (road[0] + (walk[0] - road[0]) * s) * I * (E[0] + sunE[0] * lit), (road[1] + (walk[1] - road[1]) * s) * I * (E[1] + sunE[1] * lit), (road[2] + (walk[2] - road[2]) * s) * I * (E[2] + sunE[2] * lit)); }
    for (let y = oy; y < oy + WIN; y++) for (let x = ox; x < ox + WIN; x++) {
      const s = slot(x, y), w = wall[s]; if (!w) continue; const o = w * 8, ux = W[o], uy = W[o + 1], H = h[s] / 10, wx = x + 0.5, wy = y + 0.5, f = before(x, y, ux, uy), under = max(S[f], h[f] / 10), k = max(0, ux * d[0] + uy * d[1]);
      for (let e = 0; e < NB && BANDS[e] < H; e++) { const lo = BANDS[e], hi = min(BANDS[e + 1], H), lit = k * min(1, max(0, (hi - max(lo, under)) / (hi - lo))), a = (e ? 1 : W[o + 5]) * I; if (first) E.fill(0); else if (at(wx + ux * 2.2, wy + uy * 2.2, (lo + hi) / 2)) { read(T8, 0, ux, uy, 0, E); const c = over[w * NB + e]; if (c) for (let q = 0; q < 3; q++) E[q] = max(E[q] + skyE[q] * c, 0.1 * E[q]); } else { E[0] = M[0]; E[1] = M[1]; E[2] = M[2]; } put((W0 + w * NB + e) * 3, W[o + 2] * a * (E[0] + sunE[0] * lit), W[o + 3] * a * (E[1] + sunE[1] * lit), W[o + 4] * a * (E[2] + sunE[2] * lit)); }
    }
  }
  /** The points lie far apart in height, and near the roofs the sky opens fast: how much more or less of it each piece of wall sees across the street than the points above and below it say, as a share of the open sky. */
  const seen = (H, z, t, m) => { const s = H - z; return s > m * t ? s / t : m; }, V7 = new Float32Array(LV), ZS = Array.from({ length: LV }, (_, k) => zOf(k)); let over = new Float32Array(0);
  function across() {
    if (over.length < cap * NB) over = new Float32Array(cap * NB); const mid = new Float32Array(NB);
    for (let y = oy; y < oy + WIN; y++) for (let x = ox; x < ox + WIN; x++) { const s = slot(x, y), w = wall[s]; if (!w) continue; const o = w * 8, ux = W[o], uy = W[o + 1], H = h[s] / 10; V7.fill(0); mid.fill(0); let n = 0; while (n < NB && BANDS[n] < H) n++;
      for (let t = 2.5; t < 90; t += 1 + t * 0.05) { const v = h[slot(floor(x + 0.5 + ux * t), floor(y + 0.5 + uy * t))] / 10; if (!v) continue; for (let k = 0; k < LV; k++) V7[k] = seen(v, ZS[k], t, V7[k]); for (let e = 0; e < n; e++) mid[e] = seen(v, (BANDS[e] + min(BANDS[e + 1], H)) / 2, t, mid[e]); }
      for (let k = 0; k < LV; k++) V7[k] = 1 - V7[k] / sqrt(1 + V7[k] * V7[k]); for (let e = 0; e < n; e++) { const m = mid[e], fz = levelOf((BANDS[e] + min(BANDS[e + 1], H)) / 2), k = floor(fz); over[w * NB + e] = 0.5 * (1 - m / sqrt(1 + m * m) - V7[k] - (V7[k + 1] - V7[k]) * (fz - k)); } }
  }
  /** Neighbours of a grid look around in directions of their own, four kinds by turns: each takes the mean of all four, or walls show upright stripes. */
  const calm = new Float32Array(N * N * LV * C); function soften(g) {
    const { v, ok, I, J } = g; for (let k = 0; k < g.lv; k++) for (let j = J; j < J + N; j++) for (let i = I; i < I + N; i++) {
      const p = (k * N + (j & 63)) * N + (i & 63), o = p * C; if (!ok[p]) continue; for (let e = 0; e < C; e++) calm[o + e] = 0; let sum = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < I || y < J || x >= I + N || y >= J + N) continue; const q = (k * N + (y & 63)) * N + (x & 63); if (!ok[q]) continue; const w = (a ? 1 : 2) * (b ? 1 : 2); sum += w; for (let e = 0, f = q * C; e < C; e++) calm[o + e] += w * v[f + e]; }
      for (let e = 0; e < C; e++) calm[o + e] /= sum; }
    return calm;
  }
  /** Points inside houses take the numbers of the open ones beside them, so that walls do not read black. out: floats, slice by slice as the texture has them. first: its first slice */
  function pack(g, out, first, v = g.v) {
    const n2 = N * N, know = new Uint8Array(n2); for (let k = 0; k < g.lv; k++) {
      const put = (i, j, p, v) => { for (let c = 0; c < PARTS; c++) { const o = (((first + c * g.lv + k) * N + j) * N + i) * 4; for (let e = 0; e < 4; e++) out[o + e] = v[p * C + c * 4 + e]; } }, zero = new Float32Array(C);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = (k * N + ((g.J + j) & 63)) * N + ((g.I + i) & 63); know[j * N + i] = g.ok[p]; if (g.ok[p]) put(i, j, p, v); else put(i, j, 0, zero); }
      for (let it = 0; it < 3; it++) { const was = know.slice(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (was[j * N + i]) continue; let q = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N || !was[y * N + x]) continue; q++; for (let c = 0; c < PARTS; c++) { const s = (first + c * g.lv + k) * n2, o = (s + j * N + i) * 4, f = (s + y * N + x) * 4; for (let e = 0; e < 4; e++) out[o + e] += out[f + e]; } } if (!q) continue; know[j * N + i] = 1; for (let c = 0; c < PARTS; c++) { const o = ((first + c * g.lv + k) * n2 + j * N + i) * 4; for (let e = 0; e < 4; e++) out[o + e] /= q; } } } }
  }
  /** Sunny windows throw the sun back across the street. Most walls around stand in two directions, so two mirrored suns are enough. For each and for every place on the ground: which wall one sees looking toward
   *  the mirrored sun (how far its plane is from the middle of the map), between which heights the sun lies on that wall (the upper one is negative for a wall that is mostly glass), and whether there is one at all.
   *  The side wall that looks over a lower neighbour is bare brick. The first three are kept times the fourth, so that the texture filter mixes neighbours rightly; four pieces of TILE cells and a seam lie one behind the other. The shader works out the panes from that (gleam in daylight.js).
   *  Gives for each direction: toward the mirrored sun x, y, z and its strength; the way the wall looks x, y and the distance that is taken off. */
  let ways = []; const map = new Float32Array(MIR * MIR * 4); function mirrors(x, y, d, out) {
    const o0 = MAT * N * N * 4, mid = (MIR / 2) * MSTEP, l = hypot(d[0], d[1]), R = 100, bin = new Float32Array(72 * 3), mx = floor(x / MSTEP) - MIR / 2, my = floor(y / MSTEP) - MIR / 2, res = { x: mx * MSTEP, y: my * MSTEP, d: [] }; out.fill(0, o0); if (d[2] < 0.06 || l < 0.15) return res;
    for (let q = floor(y) - R; q < y + R; q++) for (let p = floor(x) - R; p < x + R; p++) { const w = wall[slot(p, q)]; if (!w) continue; const o = w * 8, ux = W[o], uy = W[o + 1], k = ux * d[0] + uy * d[1]; if (k < 0.1) continue; const f = before(p, q, ux, uy); if (h[f] > 25 && W[o + 7] < 0.55) continue; const lit = h[slot(p, q)] / 10 - max(S[f], h[f] / 10); if (lit < 3) continue; const slant = sqrt(max(0, (l * l) / (k * k) - 1)), deep = W[o + 7] > 0.55 ? 1 : min(1, (0.36 - 0.13 * slant) / 0.22); if (deep <= 0) continue; /* sun from the side does not get past the reveal of a window */ const v = min(lit, 40) * k * deep * W[o + 7], b = ((Math.round((Math.atan2(uy, ux) / 6.2831853) * 72) + 72) % 72) * 3; bin[b] += v; bin[b + 1] += v * ux; bin[b + 2] += v * uy; }
    const sum = (b, e) => bin[((b + 71) % 72) * 3 + e] + bin[b * 3 + e] + bin[((b + 1) % 72) * 3 + e], found = []; for (let k = 0; k < 2; k++) { let at = -1, most = found.length ? found[0][2] * 0.08 : 60; for (let b = 0; b < 72; b++) { if (found.length && abs(((b - found[0][3] + 108) % 72) - 36) < 5) continue; const v = sum(b, 0) * (ways.some((u) => u[0] * sum(b, 1) + u[1] * sum(b, 2) > 0.996 * hypot(sum(b, 1), sum(b, 2))) ? 1.5 : 1); if (v > most) { most = v; at = b; } } if (at < 0) break; const a = sum(at, 1), c = sum(at, 2), r = hypot(a, c); let u = [a / r, c / r]; u = ways.find((q) => q[0] * u[0] + q[1] * u[1] > 0.996) || u; found.push([u[0], u[1], most, at]); }
    ways = found; const know = new Uint8Array(MIR * MIR), tan = d[2] / l; found.forEach(([nx, ny], k) => {
      const c = d[0] * nx + d[1] * ny, m = [d[0] - 2 * c * nx, d[1] - 2 * c * ny, d[2]], hx = m[0] / l, hy = m[1] / l, back = nx * hx + ny * hy, off = nx * (res.x + mid) + ny * (res.y + mid), f = 0.043 + 0.957 * (1 - max(0, c)) ** 5; if (back > -0.05) return; res.d.push([...m, (0.88 * 4 * f) / (1 + 3 * f)], [nx, ny, off, 0]); const put = (i, j) => (j * MIR + i) * 4; map.fill(0); know.fill(0); // both panes of a window mirror with both sides
      for (let j = 0; j < MIR; j++) for (let i = 0; i < MIR; i++) { const X = (mx + i + 0.5) * MSTEP, Y = (my + j + 0.5) * MSTEP; if (h[slot(floor(X), floor(Y))] > 15) continue; know[j * MIR + i] = 1;
        for (let t = 1; t < 130; t++) { const px = floor(X + hx * t), py = floor(Y + hy * t), v = h[slot(px, py)] / 10; if (!(v > 1.5 + t * tan)) continue; let w = 0; for (let q = 0; q < 5; q++) { const e = wall[slot(px + (q === 1) - (q === 2), py + (q === 3) - (q === 4))]; if (e && W[e * 8] * nx + W[e * 8 + 1] * ny > 0.985) { w = e * 8; break; } } if (!w) break;
          const b0 = W[w] * hx + W[w + 1] * hy, s = (W[w + 6] - W[w] * X - W[w + 1] * Y) / b0; if (b0 > -0.05 || abs(s - t) > 2.5) break; const g = slot(floor(X + hx * s + nx * 1.3), floor(Y + hy * s + ny * 1.3)), low = max(S[g], h[g] / 10); if (low > v - 1 || W[w + 7] < 0.04 || (h[g] > 25 && W[w + 7] < 0.55)) break; const o = put(i, j); map[o] = nx * X + ny * Y + back * s - off; map[o + 1] = low; map[o + 2] = W[w + 7] > 0.55 ? -v : v; map[o + 3] = min(1, W[w + 7] * 5); break; } }
      for (let it = 0; it < 2; it++) { const was = know.slice(); for (let j = 1; j < MIR - 1; j++) for (let i = 1; i < MIR - 1; i++) { if (was[j * MIR + i]) continue; let b = -1; for (let q = 0; q < 4; q++) { const a = i + (q === 0) - (q === 1), e = j + (q === 2) - (q === 3); if (!was[e * MIR + a]) continue; const o = put(a, e); if (b < 0 || map[o + 3] > map[b + 3]) b = o; } if (b < 0) continue; const o = put(i, j); for (let e = 0; e < 4; e++) map[o + e] = map[b + e]; know[j * MIR + i] = 1; } } // walls ask from just outside
      for (let q = 0; q < 4; q++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (q & 1) * TILE - 1 + i, b = (q >> 1) * TILE - 1 + j; if (a < 0 || b < 0 || a >= MIR || b >= MIR) continue; const from = put(a, b), to = o0 + ((((res.d.length / 2 - 1) * 4 + q) * N + j) * N + i) * 4, w = map[from + 3]; if (!w) continue; for (let e = 0; e < 3; e++) out[to + e] = map[from + e] * w; out[to + 3] = w; }
    }); return res;
  }
  const data = new Float32Array(N * N * DEPTH * 4); let lit = '', heavens = '', mir = null;
  return {
    data, wide, fine, get origin() { return [ox, oy]; }, get mir() { return mir; }, h, S, wall, WIN, slot, get walls() { return { n: used, list: W }; }, near,
    /** Everything for a place and a light. o: sun, sunE, skyE, skyL(direction), key (changes with the light), snow and wet 0..1 */
    async solve(x, y, o, houses, t = {}) {
      const now = () => performance.now(), t0 = now(), far = !wide.on || abs(x / STEP - wide.I - N / 2) > 6 || abs(y / STEP - wide.J - N / 2) > 6; let fresh = !wide.on; if (far) { if (await around(x, y, houses)) fresh ||= !wide.on; } const t1 = now(); if (far) t.wide = look(wide, x, y); const t2 = now(); const nx = floor(x), ny = floor(y); if (!fine.on || abs(nx - fine.I - N / 2) > 3 || abs(ny - fine.J - N / 2) > 3) t.fine = look(fine, x, y); const t3 = now(), key = `${o.key}|${ox}|${oy}`;
      if (far || key !== lit) { shadows(o.sun); if (o.key !== heavens) { heaven(o.skyL); heavens = o.key; } const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), wet = 1 - 0.4 * (o.wet || 0), L = { ...o, road: mix((o.ground || ROAD).map((v) => v * wet), SNOW, o.snow || 0), walk: mix((o.ground || WALK).map((v) => v * wet), SNOW, o.snow || 0) }; for (let k = 0, n = fresh ? 5 : 2; k < n; k++) { shine(L, fresh && !k); gather(wide); } shine(L, false); lit = key; } gather(fine); const t4 = now(); pack(wide, data, 0, soften(wide)); pack(fine, data, PARTS * LV, soften(fine)); mir = max(...o.sunE) > 0.3 ? mirrors(x, y, o.sun, data) : { x: 0, y: 0, d: [] }; Object.assign(t, { map: t1 - t0, wideMs: t2 - t1, fineMs: t3 - t2, light: t4 - t3, pack: now() - t4 }); return this;
    },
    /** the light at a place from the nearest point of the wide grid */
    even(x, y, k = 1) { const i = floor(x / STEP), j = floor(y / STEP), p = (k * N + (j & 63)) * N + (i & 63); return back(wide.v[p * C], wide.v[p * C + 4], wide.v[p * C + 11], [0, 0, 0]); },
  };
}
export const ROAD = [0.13, 0.127, 0.122], WALK = [0.28, 0.27, 0.255], SNOW = [0.74, 0.77, 0.82];
/** Light on a surface at grid point (i, j, height k) of the wide grid facing (x, y, z), for tests and for the white balance. */
const G16 = new Float32Array(C); export function lightAt(data, i, j, k, x, y, z) { for (let c = 0; c < PARTS; c++) { const o = (((c * LV + k) * N + j) * N + i) * 4; for (let e = 0; e < 4; e++) G16[c * 4 + e] = data[o + e]; } return x || y || z ? read(G16, 0, x, y, z) : back(G16[0], G16[4], G16[11], [0, 0, 0]); }
