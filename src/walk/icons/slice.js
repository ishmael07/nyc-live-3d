// Walls of a famous building, taken from its own model: the lines in which it cuts the plane at knee, chest and eye height.
// So one stops at the lowest steps, walks between columns and through an open arch, without a list of boxes made by hand.
const CELL = 6;
/** pos: x, y, z ...; idx: triangles; at: [x, y, turn] of the model. heights are above the pavement. -> { body: walls one bumps into, view: walls that stop the camera } */
export function slice(...a) { const g = slicing(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** The same in short pieces, for the deck of a great bridge. */
export function* slicing(pos, idx, at, body = [0.3, 1.1], view = 1.55) {
  const c = Math.cos(at[2]), s = Math.sin(at[2]), cut = function* (heights) {
    const seg = [], seen = new Set(), grid = new Map(), q = [0, 0, 0, 0];
    for (const h of heights) for (let t = 0; t < idx.length; t += 3) {
      if (t % 12288 === 12285) yield; const a = idx[t] * 3, b = idx[t + 1] * 3, d = idx[t + 2] * 3, A = pos[a + 2] - h, B = pos[b + 2] - h, D = pos[d + 2] - h; if ((A < 0) === (B < 0) && (B < 0) === (D < 0)) continue;
      let n = 0; for (const [i, j, I, J] of [[a, b, A, B], [b, d, B, D], [d, a, D, A]]) if (I < 0 !== J < 0 && n < 4) { const f = I / (I - J), x = pos[i] + (pos[j] - pos[i]) * f, y = pos[i + 1] + (pos[j + 1] - pos[i + 1]) * f; q[n++] = at[0] + x * c - y * s; q[n++] = at[1] + x * s + y * c; }
      if (n < 4) continue; const l = Math.hypot(q[2] - q[0], q[3] - q[1]); if (l < 0.04) continue; // slivers: their neighbours are there too
      const r = (v) => Math.round(v * 12), k1 = `${r(q[0])},${r(q[1])}`, k2 = `${r(q[2])},${r(q[3])}`, key = k1 < k2 ? `${k1}/${k2}` : `${k2}/${k1}`; if (seen.has(key)) continue; seen.add(key);
      const m = seg.length; seg.push(...q); for (let i = Math.floor(Math.min(q[0], q[2]) / CELL); i <= Math.floor(Math.max(q[0], q[2]) / CELL); i++) for (let j = Math.floor(Math.min(q[1], q[3]) / CELL); j <= Math.floor(Math.max(q[1], q[3]) / CELL); j++) { const g = `${i},${j}`; if (!grid.has(g)) grid.set(g, []); grid.get(g).push(m); }
    }
    return { seg: Float32Array.from(seg), grid };
  };
  return { body: yield* cut(body), view: yield* cut([view]) };
}
/** Pushes a circle out of the walls. */
export function press({ seg, grid }, p, r) {
  let hit = false; for (let it = 0; it < 4; it++) {
    let moved = false; const i0 = Math.floor((p[0] - r) / CELL), i1 = Math.floor((p[0] + r) / CELL), j0 = Math.floor((p[1] - r) / CELL), j1 = Math.floor((p[1] + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const k of grid.get(`${i},${j}`) || []) {
      const dx = seg[k + 2] - seg[k], dy = seg[k + 3] - seg[k + 1], t = Math.max(0, Math.min(1, ((p[0] - seg[k]) * dx + (p[1] - seg[k + 1]) * dy) / (dx * dx + dy * dy || 1))), ex = p[0] - seg[k] - dx * t, ey = p[1] - seg[k + 1] - dy * t, d = Math.hypot(ex, ey); if (d >= r || d < 1e-6) continue; p[0] += (ex / d) * (r - d); p[1] += (ey / d) * (r - d); moved = hit = true;
    }
    if (!moved) break;
  }
  return hit;
}
/** How far along a -> b before a wall stands in the way (0..1). */
export function sight({ seg, grid }, ax, ay, bx, by) {
  let best = 1; const ux = bx - ax, uy = by - ay;
  for (let i = Math.floor(Math.min(ax, bx) / CELL); i <= Math.floor(Math.max(ax, bx) / CELL); i++) for (let j = Math.floor(Math.min(ay, by) / CELL); j <= Math.floor(Math.max(ay, by) / CELL); j++) for (const k of grid.get(`${i},${j}`) || []) best = Math.min(best, cross(ax, ay, ux, uy, seg[k], seg[k + 1], seg[k + 2], seg[k + 3]));
  return best;
}
/** Where the line a + f·u meets the wall p -> q: f, or 1 when it does not. */
export function cross(ax, ay, ux, uy, px, py, qx, qy) { const vx = qx - px, vy = qy - py, den = ux * vy - uy * vx; if (Math.abs(den) < 1e-9) return 1; const X = px - ax, Y = py - ay, f = (X * vy - Y * vx) / den, h = (X * uy - Y * ux) / den, e = Math.min(0.01, 0.15 / (Math.abs(vx) + Math.abs(vy))) /* closes the corner to the next wall: by centimetres, not by a share of a long wall */; return f >= 0 && f < 1 && h >= -e && h <= 1 + e ? f : 1; }
