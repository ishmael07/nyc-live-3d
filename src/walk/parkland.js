// What stands in the parks, worked out from the map: benches and lamps along the paths, outcrops of the grey schist the island is made of, undergrowth. Runs in the worker, one tile at a time.
const { hypot, sin, cos, atan2, floor, abs, min, max, sqrt, PI } = Math, rnd = (a, b, k) => { const v = sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - floor(v); }, clamp = (v, a, b) => max(a, min(b, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const boxOf = (g) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const r = g.rings[0]; for (let i = 0; i < r.length; i += 2) { a = min(a, r[i]); c = max(c, r[i]); b = min(b, r[i + 1]); d = max(d, r[i + 1]); } return { g, a, b, c, d }; };
const within = (B, x, y) => { if (x < B.a || x > B.c || y < B.b || y > B.d) return false; let o = false; for (const r of B.g.rings) for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) if (r[i * 2 + 1] > y !== r[j * 2 + 1] > y && x < ((r[j * 2] - r[i * 2]) * (y - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) o = !o; return o; };
export const BENCH = 2.36; // one bench, end to end; they stand in rows without a gap

/** Benches and lamps along the paths of a tile: put(kind, x, y, heading, 2). at, path, green, wet: fields of the tile in metres or shares; busy(x, y, r): something stands there already. */
export function furnish(t, { at, path, green, plaza, wet, solid, taken }, put) {
  const parks = t.land.filter((g) => (g.k === 'park' || g.k === 'wood') && g.rings?.length).map(boxOf); if (!parks.length) return 0; const inPark = (x, y) => parks.some((B) => within(B, x, y)), mine = [], near = (x, y, r) => mine.some((q) => abs(q[0] - x) < r && abs(q[1] - y) < r && hypot(q[0] - x, q[1] - y) < r); const seats = [], crowded = (x, y, row) => seats.some((q) => q[2] !== row && hypot(q[0] - x, q[1] - y) < 5.2); let n = 0, wide = false, row = 0; /* rows of two walks that meet do not grow into each other */ // wide: a promenade such as the Mall
  const fits = (x, y, a, b) => { const p = path(x, y); return (p > a && p < b || wide && p > 0.6 && green(x, y) > 0.5) && at(x, y) > 1.6 && wet(x, y) < 0.02 && green(x, y) + plaza(x, y) > 0.45 && !solid(x, y) && !taken(x, y, 1.1); };
  const lines = [...t.roads.filter((r) => r.c === 'pedestrian' && !r.s), ...t.paths.filter((p) => (p.k === 'path' || p.k === 'bike') && p.s !== 't' && p.s !== 'b' && !(p.l < 0))].map((p) => { const s = [0]; for (let i = 2; i < p.pts.length; i += 2) s.push(s[s.length - 1] + hypot(p.pts[i] - p.pts[i - 2], p.pts[i + 1] - p.pts[i - 1])); return { p, s, L: s[s.length - 1] }; }).sort((a, b) => !!b.p.name - !!a.p.name || b.L - a.L), o = [0, 0, 0];
  const go = (q, d) => { const { s, p } = q; let i = 1; while (i < s.length - 1 && s[i] < d) i++; const f = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), k = i * 2; o[0] = p.pts[k - 2] + (p.pts[k] - p.pts[k - 2]) * f; o[1] = p.pts[k - 1] + (p.pts[k + 1] - p.pts[k - 1]) * f; o[2] = atan2(p.pts[k + 1] - p.pts[k - 1], p.pts[k] - p.pts[k - 2]); return o; };
  for (const q of lines) {
    if (q.L < 14) continue; wide = q.p.c === 'pedestrian'; const main = wide || !!q.p.name, half = wide ? (q.p.w || 6) / 2 : q.p.k === 'bike' ? 1.6 : 1.5, seed = floor(q.p.pts[0] * 3 + t.x0) + floor(q.p.pts[1] * 7 + t.y0) * 0.13;
    // lamps: every 28 m along the walks with a name, wider apart elsewhere, now on this side and now on that
    for (let d = main ? 6 : 12, k = 0; d < q.L - 3; d += main ? 28 : 41, k++) for (const sd of k & 1 ? [1, -1] : [-1, 1]) { go(q, d); const w = half + 0.42, x = o[0] - sin(o[2]) * w * sd, y = o[1] + cos(o[2]) * w * sd; if (!fits(x, y, 0.15, 1.1) || !inPark(x, y) || near(x, y, main ? 20 : 26)) continue; mine.push([x, y]); put('lamps', x, y, o[2] - (PI / 2) * sd, 2); n++; break; }
    // benches: rows of three to seven, facing the walk
    const every = main ? 24 : 46; for (let d = 5 + rnd(seed, 1, 1) * 8, k = 0; d < q.L - 5; d += every * (0.8 + 0.5 * rnd(seed, k, 5)), k++) for (const sd of [1, -1]) {
      if (rnd(seed, k, sd + 3) > (main ? 0.8 : 0.42)) continue; row++; const m = wide ? 8 : main ? 3 + floor(rnd(seed, k, sd + 7) * 4.99) : 1 + floor(rnd(seed, k, sd + 7) * 2.99);
      for (let i = 0; i < m && d + i * BENCH < q.L - 3; i++) { go(q, d + i * BENCH); const w = half + 0.62, x = o[0] - sin(o[2]) * w * sd, y = o[1] + cos(o[2]) * w * sd; let ok = fits(x, y, 0.3, 1.25) && inPark(x, y); for (const e of [-1, 1]) ok &&= path(x + cos(o[2]) * e * 1.05, y + sin(o[2]) * e * 1.05) > 0.12; if (!ok || near(x, y, 1.5) || crowded(x, y, row)) continue; seats.push([x, y, row]); put('benches', x, y, o[2] - (PI / 2) * sd, 2); n++; }
    }
  }
  return n;
}

// ---- rock: low, rounded by the ice on the side it came from (north-west), broken off steeply on the other, with layers that run north-east
const STEP = 0.8, hash2 = (i, j) => { const v = sin(i * 127.1 + j * 311.7) * 43758.5453; return v - floor(v); }, noise = (x, y) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v), a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
const GRAIN = 1.05, GX = cos(GRAIN), GY = sin(GRAIN); // direction of the layers, radians from east
export const rocksOf = (land) => land.filter((g) => g.k === 'rock' && g.rings?.length).map((g) => { const B = boxOf(g), r = g.rings[0]; let A = 0; for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) A += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1]; B.top = min(3.8, 0.5 + sqrt(abs(A) / 2) * 0.085); B.top *= 0.75 + 0.5 * rnd(floor(B.a), floor(B.b), 9); return B; });
/** Height of the rock over the lawn at a place inside a tile (X, Y: the same in the whole city, so that edges of tiles meet); below 0 where there is none. */
export function rockAt(R, x, y, X, Y) {
  let z = -0.3; for (const B of R) {
    if (x < B.a - 1 || x > B.c + 1 || y < B.b - 1 || y > B.d + 1) continue; let best = 1e9, nx = 0, ny = 0; for (const r of B.g.rings) for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) { const ax = r[j * 2], ay = r[j * 2 + 1], dx = r[i * 2] - ax, dy = r[i * 2 + 1] - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), ex = x - ax - dx * k, ey = y - ay - dy * k, d = ex * ex + ey * ey; if (d < best) { best = d; nx = ex; ny = ey; } }
    const d = sqrt(best); if (!within(B, x, y)) { z = max(z, -0.1 - d * 0.3); continue; }
    const lee = (nx * -0.8 + ny * 0.6) / (d || 1), wide = 1.0 + 2.4 * ease(-0.3, 0.8, -lee) + 1.1 * noise(X * 0.21, Y * 0.21), edge = ease(0, wide, d + (noise(X * 0.55 + 7, Y * 0.55) - 0.5) * 1.5), u = X * GX + Y * GY, v = Y * GX - X * GY;
    let h = B.top * edge * (0.45 + 0.7 * noise(X * 0.10 + 31, Y * 0.10)); const lay = v * 0.30 + noise(u * 0.09, v * 0.13) * 1.7, saw = lay - floor(lay), cut = u * 0.17 + noise(floor(lay) * 3.1, 5) * 4, k = noise(floor(cut) + 0.5, floor(lay) + 0.5); // slabs that lean on each other, each block a little higher or lower
    h += edge * ((0.5 - ease(0, 0.82, saw) + ease(0.86, 1, saw)) * 0.36 + (k - 0.5) * 0.44 + (noise(X * 0.9, Y * 0.9 + 50) - 0.5) * 0.22);
    z = max(z, h - 0.06);
  } return z;
}
/** The outcrops that begin in one chunk (its corner X0, Y0 in the tile, its side S): vertices, normals (127 = 1) and triangles. clear(x, y) 0..1: how much of it may show there (nothing on paths and roads). */
export function rockMesh(R, X0, Y0, S, x0, y0, clear, base) {
  const pos = [], nor = [], idx = [], hit = R.filter((B) => B.a < X0 + S && B.c > X0 && B.b < Y0 + S && B.d > Y0); if (!hit.length) return null;
  const n = Math.ceil(S / STEP) + 3, i0 = floor((X0 + x0) / STEP), j0 = floor((Y0 + y0) / STEP), P = new Float32Array(n * n * 3), at = (i, j) => (j * n + i) * 3; let any = false;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const I = i0 + i - 1, J = j0 + j - 1, X = (I + 0.5 * (hash2(I, J) - 0.5)) * STEP, Y = (J + 0.5 * (hash2(I + 71, J) - 0.5)) * STEP, x = X - x0, y = Y - y0, q = at(i, j); let h = rockAt(hit, x, y, X, Y); if (h > 0) { h = h * clear(x, y) - (1 - clear(x, y)) * 0.25; if (h > 0) any = true; } P[q] = x - X0; P[q + 1] = y - Y0; P[q + 2] = h; }
  if (!any) return null; const id = new Int32Array(n * n).fill(-1);
  const vert = (i, j) => { const k = j * n + i; if (id[k] >= 0) return id[k]; const a = at(max(0, i - 1), j), b = at(min(n - 1, i + 1), j), c = at(i, max(0, j - 1)), d = at(i, min(n - 1, j + 1)), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = hypot(nx, ny, nz) || 1; pos.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2] + base); nor.push((nx / l) * 127, (ny / l) * 127, (nz / l) * 127, 0); return (id[k] = pos.length / 3 - 1); };
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const I = i0 + i - 1, J = j0 + j - 1, cx = (I + 0.5) * STEP - x0, cy = (J + 0.5) * STEP - y0; if (cx < X0 || cy < Y0 || cx >= X0 + S || cy >= Y0 + S) continue; if (max(P[at(i, j) + 2], P[at(i + 1, j) + 2], P[at(i, j + 1) + 2], P[at(i + 1, j + 1) + 2]) <= 0) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); if (abs(P[at(i, j) + 2] - P[at(i + 1, j + 1) + 2]) < abs(P[at(i + 1, j) + 2] - P[at(i, j + 1) + 2])) idx.push(a, b, c, a, c, d); else idx.push(a, b, d, b, c, d); }
  return pos.length ? { pos, nor, idx } : null;
}
