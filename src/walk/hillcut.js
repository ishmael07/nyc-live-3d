// The ground of a block is made of large pieces: a flat street needs no more. On a hill only the corners of a piece get their height, and between far corners the ground would run straight through the hill. Here every piece is cut along the triangles in which the heights are given (hills.h: squares with a line from the south-east to the north-west corner), so that the ground one sees is, to the millimetre, the ground one stands on.
// No browser and no three.js in here.
import earcut from 'earcut';
import { CELL } from '../height.js';
import { K } from './ground/kinds.js';
import { square, block, PART, FINE, UNIT } from './climb/earth.js';
import { CELLS } from '../height.js';
const { ceil, floor, max, min, abs } = Math, EPS = 1e-4;
/** m: { pos, idx, ... }, A: [[name, numbers per corner, how]], how 'mix' for what runs on between the corners, 'keep' for what belongs to a piece (as in ground/pits.js). step: side of the squares, whose lines go through the corner of the mesh.
 * ends: ends of the parts of the list of corners, returned anew. whole(k): the piece of corner k is never cut. plain(k): the piece of corner k is bare ground, level and without marks of its own: what lies in one triangle of the heights becomes one piece again.
 * leave(a, b, c): this piece stays as it is.
 * Two pieces with a common edge get the same new corner on it: nothing gapes. */
export function cutCells(m, A, step, { ends = [m.idx.length], whole = () => false, plain = () => false, small = 0.15, leave = null } = {}) {
  const I = m.idx, P = m.pos, n0 = P.length / 3, X = [[], [], []], Z = [], S = A.map(([k, z, how]) => ({ k, z, mix: how === 'mix', src: m[k], add: [] })), known = new Map(), out = [], stops = []; let n = n0, at = 0;
  for (let i = 0; i < n0; i++) { const x = P[i * 3], y = P[i * 3 + 1]; X[0].push(x); X[1].push(y); X[2].push(x + y); Z.push(P[i * 3 + 2]); }
  const get = (s, v, e) => (v < n0 ? s.src[v * s.z + e] : s.add[(v - n0) * s.z + e]);
  const corner = (a, b, axis, k) => {
    if (a > b) { const t = a; a = b; b = t; } const id = (a * 262144 + b) * 1024 + axis * 256 + k + 64, had = known.get(id); if (had !== undefined) return had; const C = X[axis], t = (k * step - C[a]) / (C[b] - C[a]); let x = X[0][a] + (X[0][b] - X[0][a]) * t, y = X[1][a] + (X[1][b] - X[1][a]) * t; if (axis === 0) x = k * step; else if (axis === 1) y = k * step; X[0].push(x); X[1].push(y); X[2].push(x + y);
    for (const s of S) for (let e = 0; e < s.z; e++) { const u = get(s, a, e); s.add.push(s.mix ? u + (get(s, b, e) - u) * t : u); } known.set(id, n); return n++;
  };
  /** A convex piece into its strips along one axis; the third one is x + y. */
  const strips = (Q, axis, f) => {
    const C = X[axis]; let lo = 1e9, hi = -1e9; for (const v of Q) { if (C[v] < lo) lo = C[v]; if (C[v] > hi) hi = C[v]; } const k1 = floor((hi - EPS) / step);
    for (let k = ceil((lo + EPS) / step); k <= k1; k++) { const L = k * step, below = [], above = []; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[i + 1 < Q.length ? i + 1 : 0], d = C[p] - L, e = C[q] - L, sd = d < -EPS ? -1 : d > EPS ? 1 : 0, se = e < -EPS ? -1 : e > EPS ? 1 : 0; if (sd <= 0) below.push(p); if (sd >= 0) above.push(p); if (sd * se < 0) { const c = corner(p, q, axis, k); below.push(c); above.push(c); } } if (below.length > 2) f(below); Q = above; if (Q.length < 3) return; }
    f(Q);
  };
  const fan = (Q) => { for (let e = 1; e + 1 < Q.length; e++) out.push(Q[0], Q[e], Q[e + 1]); };
  // bare ground: the slivers that lie in one triangle of the heights, put together again
  const weld = new Map(), same = (v) => { const k = `${Math.round(X[0][v] * 500)},${Math.round(X[1][v] * 500)},${Math.round(Z[v] * 500)},${m.kind ? m.kind[v] : 0}`, w = weld.get(k); if (w !== undefined) return w; weld.set(k, v); return v; }; let field = new Map();
  const lay = (Q) => { let x = 0, y = 0, s = 0; for (const v of Q) { x += X[0][v]; y += X[1][v]; } x /= Q.length; y /= Q.length; const i = floor(x / step), j = floor(y / step); if (x / step - i + y / step - j > 1) s = 1; const id = `${i},${j},${s},${Z[Q[0]] ?? get(S[0], Q[0], 2)},${kindOf(Q[0])}`, L = field.get(id); if (L) L.push(Q); else field.set(id, [Q]); };
  const kindOf = (v) => { const s = S.find((q) => q.k === 'kind'); return s ? get(s, v, 0) : 0; }, cross = (a, b, c) => (X[0][b] - X[0][a]) * (X[1][c] - X[1][a]) - (X[0][c] - X[0][a]) * (X[1][b] - X[1][a]);
  const join = () => { for (const L of field.values()) {
    if (L.length === 1) { fan(L[0]); continue; } const next = new Map(); let ok = true; for (const Q of L) for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[i + 1 < Q.length ? i + 1 : 0]; if (p === q) continue; const b = next.get(q); if (b?.delete(p)) { if (!b.size) next.delete(q); } else { let a = next.get(p); if (!a) next.set(p, (a = new Set())); if (a.has(q)) ok = false; a.add(q); } }
    for (const a of next.values()) if (a.size > 1) { ok = false; break; } const rings = []; while (ok && next.size) { const R = [], s = next.keys().next().value; let v = s; do { const a = next.get(v); if (!a) { ok = false; break; } R.push(v); next.delete(v); v = a.values().next().value; } while (v !== s); if (!ok) break;
      let R2 = R; for (let again = true; again && R2.length > 3; ) { again = false; const K = []; for (let i = 0; i < R2.length; i++) { const a = K.length ? K[K.length - 1] : R2[R2.length - 1], b = R2[i], c = R2[(i + 1) % R2.length], l = max(abs(X[0][c] - X[0][a]), abs(X[1][c] - X[1][a])); if (R2.length - (i - K.length) > 3 && abs(cross(a, b, c)) < 2e-4 * l + 1e-7) { again = true; continue; } K.push(b); } R2 = K; }
      let ar = 0; for (let i = 1; i + 1 < R2.length; i++) ar += cross(R2[0], R2[i], R2[i + 1]); if (ar < -1e-6) { ok = false; break; } /* a hole */ if (ar > 1e-6) rings.push(R2); }
    const from = out.length; if (ok) for (const R of rings) { if (R.length === 3) { out.push(...R); continue; } const t = earcut(R.flatMap((v) => [X[0][v], X[1][v]]), null); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [R[t[i]], R[t[i + 1]], R[t[i + 2]]]; if (cross(a, b, c) > 0) out.push(a, b, c); else out.push(a, c, b); } }
    let gone = 0; for (const Q of L) for (let i = 1; i + 1 < Q.length; i++) gone += cross(Q[0], Q[i], Q[i + 1]); for (let i = from; i < out.length; i += 3) gone -= cross(out[i], out[i + 1], out[i + 2]); if (abs(gone) > 2e-3) { out.length = from; L.forEach(fan); } // where something would be missing the slivers stay as they are
  } field = new Map(); };
  const wide = (a, b, c) => max(max(X[0][a], X[0][b], X[0][c]) - min(X[0][a], X[0][b], X[0][c]), max(X[1][a], X[1][b], X[1][c]) - min(X[1][a], X[1][b], X[1][c])) > small;
  /** Two triangles side by side as one piece of four corners: half as many pieces when it is cut. null where they do not make one. */
  const four = (t, a, b, c) => {
    for (let i = 0; i < 3; i++) { const p = t[i], q = t[i < 2 ? i + 1 : 0], o = t[i ? i - 1 : 2], d = q === a && p === b ? c : q === b && p === c ? a : q === c && p === a ? b : -1; if (d < 0) continue; const Q = [p, d, q, o], w = [0, 1, 2, 3].map((k) => cross(Q[k], Q[(k + 1) & 3], Q[(k + 2) & 3])); if (w.every((v) => v > 0) || w.every((v) => v < 0) || w.every((v) => abs(v) < 1e-3)) return Q; /* the last: it stands upright */ return null; } return null;
  };
  for (const e of ends) { for (; at < e; at += 3) { let t = [I[at], I[at + 1], I[at + 2]]; if (leave?.(...t)) { out.push(...t); continue; } const bare = plain(t[0]) && Z[t[0]] === Z[t[1]] && Z[t[0]] === Z[t[2]]; if (bare) { t = t.map(same); if (cross(...t) <= 1e-7) continue; } if (!bare && (whole(t[0]) || !wide(...t))) out.push(...t); else { if (!bare && at + 5 < e && !leave?.(I[at + 3], I[at + 4], I[at + 5])) { const q = four(t, I[at + 3], I[at + 4], I[at + 5]); if (q) { t = q; at += 3; } } strips(t, 0, (p) => strips(p, 1, (q) => strips(q, 2, bare ? lay : fan))); } } join(); stops.push(out.length); }
  // corners nobody asks for any more are left out
  const now = new Int32Array(n).fill(-1), used = []; const idx = new Uint32Array(out.length); for (let i = 0; i < out.length; i++) { const v = out[i]; if (now[v] < 0) { now[v] = used.length; used.push(v); } idx[i] = now[v]; }
  const o = { ...m, ends: stops, idx: used.length < 65536 ? new Uint16Array(idx) : idx }; for (const s of S) { const t = new s.src.constructor(used.length * s.z); used.forEach((v, i) => { for (let e = 0; e < s.z; e++) t[i * s.z + e] = get(s, v, e); }); o[s.k] = t; } return o;
}
/** The ground of a block with all that lies on it (ground/lay.js): leaves and litter are too small to be cut, rocks have corners enough. */
export function onCells(mesh, wide = null) {
  const [g, m, n, f] = mesh.cuts, o = twice(mesh, [['pos', 3, 'mix'], ['nor', 4, 'mix'], ['kind', 1, 'keep'], ['loc', 2, 'mix'], ['tag', 4, 'keep'], ['ext', 4, 'keep']], wide, (q) => ({ ends: q.ends || [f, g, m, n], whole: (v) => q.kind[v] >= K.litter || q.kind[v] === K.rock, plain: (v) => q.kind[v] === K.road || q.kind[v] === K.walk })), e = o.ends; delete o.ends; return { ...o, cuts: [e[1], e[2], e[3], e[0], e[1] - e[0]] };
}
/** Rubber, oil and wet patches over it. */
export function overCells(over, wide = null) { const o = twice(over, [['pos', 3, 'mix'], ['loc', 2, 'mix'], ['tag', 4, 'keep']], wide, (q) => (q.ends ? { ends: q.ends } : {})); delete o.ends; return o; }
/** First along every second line, then, where the four cells are not one flat piece (height.js, ease), along all of them. wide(x, y): is it one, metres in the block. */
function twice(mesh, A, wide, with_) { if (!wide) return cutCells(mesh, A, CELL, with_(mesh)); const q = cutCells(mesh, A, CELL * 2, with_(mesh)), P = q.pos; return cutCells(q, A, CELL, { ...with_(q), leave: (a, b, c) => wide((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3) }); }
/** For a block: t: the square of heights (hills.square), E: its walls (climb/earth.js) or null, bx, by: the first cell of the block. */
export function wideAt(t, E, bx, by) { const H = CELLS / 2; return t?.wide ? (x, y) => { const i = max(0, min(H - 1, floor((x / CELL + bx) / 2))), j = max(0, min(H - 1, floor((y / CELL + by) / 2))), k = j * 2 * CELLS + i * 2; return t.wide[j * H + i] === 1 && !(E?.born && (E.of[k] || E.of[k + 1] || E.of[k + CELLS] || E.of[k + CELLS + 1])); } : null; }

/** Round the retaining walls of a block (climb/earth.js) the ground is cut once more, along the finer grid and along the wall itself, and every corner learns how far the ground lies there over (or under) the bare grid: `rise`, metres. A corner on the wall is there twice, once for each side.
 *  m: as above, with onCells or overCells behind it; E: the square of the block, bx, by: its first cell in there. */
export function atWalls(m, A, E, bx, by, { ends = [m.idx.length], whole = () => false, plain = () => false } = {}) {
  const none = !E?.born, flat = () => ({ ...m, ends, rise: new Float32Array(m.pos.length / 3) }); if (none) return flat(); const P0 = m.pos, cellOf = (x, y) => { const i = max(0, min(CELLS - 1, floor(x / CELL) + bx)), j = max(0, min(CELLS - 1, floor(y / CELL) + by)); return j * CELLS + i; } /* blocks lap over each other by a centimetre: that belongs to the last cell */, free = (P, a, b, c) => { const k = cellOf((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3); return !E.of[k]; }, even = (P, a, b, c) => { const k = cellOf((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3); if (E.of[k] === 65535) block(E, k % CELLS, floor(k / CELLS)); return E.flat[k] === 1; }; // even: the earth is flat in that cell, no finer cut is needed
  let any = false; for (let i = 0; i < m.idx.length && !any; i += 3) if (!free(P0, m.idx[i], m.idx[i + 1], m.idx[i + 2])) any = true; if (!any) return flat();
  const q = cutCells(m, A, FINE, { ends, whole, plain, leave: (a, b, c) => free(P0, a, b, c) || even(P0, a, b, c) }), I = q.idx, P = q.pos, n0 = P.length / 3, S = A.map(([k, z, how]) => ({ k, z, mix: how === 'mix', src: q[k], add: [] })), R = [], out = [], stops = [], first = new Int32Array(n0 * 2).fill(-1), cut = new Map(), pts = [new Float64Array(3), new Float64Array(3), new Float64Array(3)]; let n = 0, at = 0; const from = [];
  const read = (u, v, o) => { const s = square(E.X + floor(u / (CELLS * PART)), E.Y + floor(v / (CELLS * PART))); o[0] = o[1] = o[2] = 0; if (!s) return; u -= (s.X - E.X) * CELLS * PART; v -= (s.Y - E.Y) * CELLS * PART; const b = block(s, u >> 2, v >> 2); if (b < 0) return; const k = (b * PART * PART + (v & 3) * PART + (u & 3)) * 4; o[0] = s.a[k]; o[1] = s.a[k + 1]; o[2] = s.a[k + 2]; };
  /** A corner of before, on one side of the wall (n1: its height there); or, new, on the wall between two of them. */
  const old = (v, side, h) => { const k = v * 2 + side; if (first[k] < 0) { first[k] = n++; from.push(v, v, 0); R.push(h); } return first[k]; }, fresh = (a, b, t, side, h) => { const s = a < b, k = (s ? a * n0 + b : b * n0 + a) * 2 + side; let v = cut.get(k); if (v === undefined) { cut.set(k, (v = n++)); from.push(a, b, t); R.push(h); } return v; };
  for (const e of q.ends) { for (; at < e; at += 3) { const a = I[at], b = I[at + 1], c = I[at + 2]; if (free(P, a, b, c)) { out.push(old(a, 0, 0), old(b, 0, 0), old(c, 0, 0)); continue; }
    const T = even(P, a, b, c) ? PART : 1, G = FINE * T, cx = (P[a * 3] + P[b * 3] + P[c * 3]) / (3 * G), cy = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / (3 * G), i = floor(cx), j = floor(cy), lo = cx - i + cy - j < 1; read(bx * PART + (i + (lo ? 0 : 1)) * T, by * PART + (j + (lo ? 0 : 1)) * T, pts[0]); read(bx * PART + (i + 1) * T, by * PART + j * T, pts[1]); read(bx * PART + i * T, by * PART + (j + 1) * T, pts[2]);
    const plane = (x, y, k) => { const f = x / G - i, g = y / G - j, s = lo ? f : 1 - g, t = lo ? g : 1 - f; return pts[0][k] + (pts[1][k] - pts[0][k]) * s + (pts[2][k] - pts[0][k]) * t; }, V = [a, b, c], D = V.map((v) => plane(P[v * 3], P[v * 3 + 1], 2)), H = (v, k) => plane(P[v * 3], P[v * 3 + 1], k) * UNIT, m1 = min(...D), m2 = max(...D);
    if (whole(a) || m1 > -0.6 || m2 < 0.6 || (pts[0][0] === pts[0][1] && pts[1][0] === pts[1][1] && pts[2][0] === pts[2][1])) { const s = m1 + m2 + D[0] + D[1] + D[2] > 0 ? 0 : 1; for (const v of V) out.push(old(v, s, H(v, s))); continue; }
    for (const s of [0, 1]) { const Q = []; for (let k = 0; k < 3; k++) { const p = V[k], r = V[(k + 1) % 3], d = s ? -D[k] : D[k], g = s ? -D[(k + 1) % 3] : D[(k + 1) % 3]; if (d >= 0) Q.push(old(p, s, H(p, s))); if (d * g < 0) { const t = d / (d - g), x = P[p * 3] + (P[r * 3] - P[p * 3]) * t, y = P[p * 3 + 1] + (P[r * 3 + 1] - P[p * 3 + 1]) * t; Q.push(fresh(p, r, t, s, plane(x, y, s) * UNIT)); } } for (let k = 1; k + 1 < Q.length; k++) out.push(Q[0], Q[k], Q[k + 1]); }
  } stops.push(out.length); }
  const o = { ...m, ends: stops, idx: n < 65536 ? new Uint16Array(out) : new Uint32Array(out), rise: Float32Array.from(R) }; for (const s of S) { const t = new s.src.constructor(n * s.z); for (let v = 0; v < n; v++) { const a = from[v * 3], b = from[v * 3 + 1], w = from[v * 3 + 2]; for (let e = 0; e < s.z; e++) { const p = s.src[a * s.z + e]; t[v * s.z + e] = s.mix ? p + (s.src[b * s.z + e] - p) * w : p; } } o[s.k] = t; } return o;
}
const GROUND = [['pos', 3, 'mix'], ['nor', 4, 'mix'], ['kind', 1, 'keep'], ['loc', 2, 'mix'], ['tag', 4, 'keep'], ['ext', 4, 'keep']];
/** Both for the ground of a block, with its cuts, and for what is spilt on it. */
export function groundAt(mesh, E, bx, by) { const [g, m, n, f] = mesh.cuts, k = mesh.kind, o = atWalls(mesh, GROUND, E, bx, by, { ends: [f, g, m, n], whole: (v) => k[v] >= K.litter || k[v] === K.rock, plain: (v) => k[v] === K.road || k[v] === K.walk }), e = o.ends; delete o.ends; return { ...o, cuts: [e[1], e[2], e[3], e[0], e[1] - e[0]] }; }
export function overAt(over, E, bx, by) { const o = atWalls(over, [['pos', 3, 'mix'], ['loc', 2, 'mix'], ['tag', 4, 'keep']], E, bx, by); delete o.ends; return o; }
/** The water of ponds and pools: one row of cells after the other, each as long as the water is wide there. What lies in one triangle of the heights becomes one piece: a lake has thousands of rows. */
export function waterCells(pond) { const o = cutCells(pond, [['pos', 3, 'mix']], CELL, { plain: () => true }); delete o.ends; return o; }
/** How deep a place lies in a cutting: so many metres the ground rises on both sides of it within 28 m, 0 on a mere slope. ground(x, y): metres over the sea. */
export const AXES = [0, 1, 2, 3].map((k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]), DEEP = 2.4;
export function sunk(ground, x, y) { const z = ground(x, y); let b = 0; for (const [c, s] of AXES) { let l = -1e9, r = -1e9; for (const d of [10, 18, 28]) { l = max(l, ground(x + c * d, y + s * d)); r = max(r, ground(x - c * d, y - s * d)); } b = max(b, min(l, r) - z); } return b; }
/** The bed and the banks of a railway or a highway in a cutting are earth and grass: the maps of the city know no surface there, and the ground took it for a paved yard. tex: the picture of the surfaces of a block (build.js, chunkTexture), n points a side, h metres apart, four numbers each: distance to the road, to a path, green, square. Whoever stands nearer to a road than its sidewalk is wide keeps what he has. half(v): the number as the picture stores it, road(k): the distance to the road of point k, 0 where a path or a square is known. */
export function overgrow(tex, n, h, ox, oy, ground, road, half) {
  const S = 4, m = ceil((n - 1) / S) + 1, D = new Float32Array(m * m); let any = 0; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) if ((D[j * m + i] = sunk(ground, ox + i * S * h, oy + j * S * h)) > DEEP - 1) any++; if (!any) return 0; let o = 0; const green = half(1), none = half(0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (road(k) < 2.4) continue; const a = min(m - 2, floor(i / S)), b = min(m - 2, floor(j / S)), u = i / S - a, v = j / S - b, q = b * m + a; if ((D[q] * (1 - u) + D[q + 1] * u) * (1 - v) + (D[q + m] * (1 - u) + D[q + m + 1] * u) * v < DEEP) continue; tex[k * 4 + 2] = green; tex[k * 4 + 3] = none; o++; } return o;
}
