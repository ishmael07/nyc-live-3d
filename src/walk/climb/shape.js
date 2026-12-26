// What stands on the hills between two heights: step streets with their cheeks and rails, retaining walls of stone and concrete. Corners in metres over the sea; climb/index.js takes the ground off again.
import { K } from '../levels/shape.js';
import { at, heightAt } from './flights.js';
const { max, min, abs, round, ceil, hypot, atan2, sin } = Math;
/** 0..1 out of a place, the same on every visit. */
export const dice = (x, y, k = 0) => { const s = sin(round(x) * 127.1 + round(y) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const ext = (q, w = 0) => [w, 0, atan2(q.uy, q.ux), 200];

/** Stairs. near: every step; otherwise an even slope, that far away nobody counts them. */
export function stairs(M, D, ground, near, low) {
  const half = D.w / 2, C = 0.26, P = (q, o, z) => [q.x - q.uy * o, q.y + q.ux * o, z], wide = D.w > 3.4, stone = D.stone, floorKind = () => M.kind(stone ? K.STONE : K.CONC, stone ? 1 : 8, 0, 0), sideKind = () => M.kind(stone ? K.STONE : K.CONC, stone ? 0 : 6, 2, 0);
  for (const p of D.parts) {
    const cuts = [p.a, ...(p.n ? [] : D.s.filter((s) => s > p.a + 0.3 && s < p.b - 0.3)), p.b], e = ext(at(D, (p.a + p.b) / 2), D.w); floorKind();
    if (!p.n || !near) for (let i = 0; i + 1 < cuts.length; i++) { const a = at(D, cuts[i] + 1e-4), b = at(D, cuts[i + 1] - 1e-4), za = p.za, zb = p.zb; M.quad(P(a, -half, za), P(b, -half, zb), P(b, half, zb), P(a, half, za), [[cuts[i], -half], [cuts[i + 1], -half], [cuts[i + 1], half], [cuts[i], half]], e); }
    else { const g = (p.b - p.a) / p.n, r = (p.zb - p.za) / p.n; for (let i = 0; i < p.n; i++) { const s = p.a + i * g, a = at(D, s + 1e-4), b = at(D, s + g + 0.004), f = at(D, s - 0.022), z0 = p.za + i * r, z1 = z0 + r; // the riser stands back under its nose
      M.quad(P(a, half, z0 - 0.02), P(a, -half, z0 - 0.02), P(a, -half, z1 - 0.045), P(a, half, z1 - 0.045), [[half, 0], [-half, 0], [-half, r - 0.03], [half, r - 0.03]], e); M.quad(P(f, half, z1 - 0.045), P(f, -half, z1 - 0.045), P(f, -half, z1), P(f, half, z1), [[half, 0], [-half, 0], [-half, 0.045], [half, 0.045]], e); M.quad(P(f, -half, z1), P(b, -half, z1), P(b, half, z1), P(f, half, z1), [[s, -half], [s + g, -half], [s + g, half], [s, half]], e); } }
  }
  // cheeks: a low wall on both sides that goes with the flight, down to the ground beside it
  const S = [], add = (s, z) => { const q = at(D, max(D.parts[0].a, min(D.L, s))); S.push({ ...q, s, z }); }; for (const p of D.parts) { add(p.a + 1e-4, p.za); if (!p.n) for (const s of D.s) if (s > p.a + 0.3 && s < p.b - 0.3) add(s, p.za); if (p.n && p.b - p.a > 3) add((p.a + p.b) / 2, (p.za + p.zb) / 2); add(p.b - 1e-4, p.zb); }
  const up = 0.2; for (const sg of [1, -1]) { const L = (k, o, z) => P(S[k], sg * o, z), low_ = S.map((q) => { const [x, y] = P(q, sg * (half + C + 0.3), 0); return min(ground(x, y), q.z) - 0.6; }); sideKind(); for (let k = 0; k + 1 < S.length; k++) { const a = S[k], b = S[k + 1]; if (b.s - a.s < 0.01) continue; const e = ext(a), quad = (p, q, r, t, uv) => (sg > 0 ? M.quad(p, q, r, t, uv, e) : M.quad(q, p, t, r, [uv[1], uv[0], uv[3], uv[2]], e)), za = a.z + up, zb = b.z + up;
      quad(L(k + 1, half + C, low_[k + 1]), L(k, half + C, low_[k]), L(k, half + C, za), L(k + 1, half + C, zb), [[b.s, low_[k + 1]], [a.s, low_[k]], [a.s, za], [b.s, zb]]); quad(L(k, half, a.z - 0.4), L(k + 1, half, b.z - 0.4), L(k + 1, half, zb), L(k, half, za), [[a.s, 0], [b.s, 0], [b.s, 0.6], [a.s, 0.6]]); quad(L(k, half, za), L(k + 1, half, zb), L(k + 1, half + C, zb), L(k, half + C, za), [[a.s, 0], [b.s, 0], [b.s, C], [a.s, C]]); }
    for (const [k, d] of [[0, -1], [S.length - 1, 1]]) { const e = ext(S[k]), a = L(k, half, low_[k]), b = L(k, half + C, low_[k]), c = L(k, half + C, S[k].z + up), t = L(k, half, S[k].z + up); (sg * d > 0 ? M.quad(a, b, c, t, [[0, 0], [C, 0], [C, 1], [0, 1]], e) : M.quad(b, a, t, c, [[C, 0], [0, 0], [0, 1], [C, 1]], e)); }
  }
  // pipe rails: on both cheeks, on wide stairs one more in the middle
  M.kind(K.RAIL, 0, 0, 0); const tube = (a, b, za, zb, o, r) => { const e = ext(a), q = [[-r, -r], [r, -r], [r, r], [-r, r]], l = hypot(b.x - a.x, b.y - a.y); for (let i = 0; i < 4; i++) { const [u, v] = q[i], [m, n] = q[(i + 1) % 4]; M.quad(P(a, o + m, za + n), P(a, o + u, za + v), P(b, o + u, zb + v), P(b, o + m, zb + n), [[0, 0], [0, 0.1], [l, 0.1], [l, 0]], e); } };
  const rows = [half + C / 2, -half - C / 2, ...(wide ? [0] : [])]; for (const o of rows) { const base = o ? up : 0; for (let k = 0; k + 1 < S.length; k++) { const a = S[k], b = S[k + 1]; if (b.s - a.s < 0.2 || !o && b.z - a.z < 0.1) continue; for (const h of near && !low && o ? [0.92, 0.52] : [0.92]) tube(a, b, a.z + h, b.z + h, o, h > 0.9 ? 0.024 : 0.017); if (!near && low) continue; const n = max(1, ceil((b.s - a.s) / 1.9)); for (let i = 0; i <= n; i++) { if (i === n && k + 2 < S.length && o) continue; const t = i / n, q = at(D, a.s + (b.s - a.s) * t), z = o ? a.z + (b.z - a.z) * t : heightAt(D, a.s + (b.s - a.s) * t, true) - 0.15; M.box(q.x - q.uy * o, q.y + q.ux * o, z + base - 0.02, a.z + (b.z - a.z) * t + 0.92, 0.021, 0.021, q.ux, q.uy, ext(q), 'abcd'); } } }
}
/** A retaining wall as the city drew it: p = [x, y, left, right, ...] in the world, the ground 2.5 m to both sides. -> pieces [{ ax, ay, bx, by, l, za, zb (top), fa, fb (foot), d (difference) }] */
export function planWall(p, ground, most = 9) {
  const o = [], n = p.length / 4, k = 0.32 + 0.55 * dice(p[0], p[1]), V = []; for (let i = 0; i < n; i++) { const [x, y, l, r] = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3]], here = ground(x, y), hi = max(l, r, here), lo = min(l, r, here); V.push({ x, y, hi: min(hi, lo + most), lo, d: l - r }); }
  for (let i = 0; i < n; i++) { const a = V[max(0, i - 1)], b = V[i], c = V[min(n - 1, i + 1)]; b.top = max(b.hi, (a.hi + b.hi + c.hi) / 3) + k; }
  for (let i = 0; i + 1 < n; i++) { const a = V[i], b = V[i + 1], l = hypot(b.x - a.x, b.y - a.y); if (l < 0.3 || max(abs(a.d), abs(b.d)) < 0.7) continue; o.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, l, za: a.top, zb: b.top, fa: a.lo - 0.7, fb: b.lo - 0.7, d: (a.d + b.d) / 2 }); } return o;
}
export const T = 0.24; // half as thick as a wall
export function wall(M, L, near) {
  let s = 0; const kind = dice(L[0].ax, L[0].ay, 3), conc = kind > 0.62; for (let i = 0; i < L.length; i++) { const w = L[i], ux = (w.bx - w.ax) / w.l, uy = (w.by - w.ay) / w.l, e = [0, 0, atan2(uy, ux), 200], P = (t, o, z) => [w.ax + ux * w.l * t - uy * o, w.ay + uy * w.l * t + ux * o, z]; const face = (o, up) => { const f = o > 0 ? [1, 0] : [0, 1], z = (t) => (t ? w.zb : w.za), b = (t) => (t ? w.fb : w.fa); void up; M.quad(P(f[0], o, b(f[0])), P(f[1], o, b(f[1])), P(f[1], o, z(f[1])), P(f[0], o, z(f[0])), [[s + f[0] * w.l, b(f[0])], [s + f[1] * w.l, b(f[1])], [s + f[1] * w.l, z(f[1])], [s + f[0] * w.l, z(f[0])]], e); };
    M.kind(conc ? K.CONC : K.STONE, conc ? 6 : 0, 0, 0); face(T); face(-T); const cap = near ? 0.06 : 0, t = T + cap, h = near ? 0.14 : 0; M.kind(conc ? K.CONC : K.STONE, conc ? 8 : 1, 0, 0); // the coping
    M.quad(P(0, -t, w.za + h), P(1, -t, w.zb + h), P(1, t, w.zb + h), P(0, t, w.za + h), [[s, 0], [s + w.l, 0], [s + w.l, 2 * t], [s, 2 * t]], e); if (near) { for (const o of [t, -t]) { const f = o > 0 ? [1, 0] : [0, 1], z = (q) => (q ? w.zb : w.za); M.quad(P(f[0], o, z(f[0])), P(f[1], o, z(f[1])), P(f[1], o, z(f[1]) + h), P(f[0], o, z(f[0]) + h), [[0, 0], [w.l, 0], [w.l, h], [0, h]], e); M.quad(P(f[1], o, z(f[1])), P(f[0], o, z(f[0])), P(f[0], o * 0.7, z(f[0])), P(f[1], o * 0.7, z(f[1])), [[0, 0], [w.l, 0], [w.l, 0.1], [0, 0.1]], e); } }
    for (const [q, on] of [[0, !L[i - 1] || hypot(L[i - 1].bx - w.ax, L[i - 1].by - w.ay) > 0.1], [1, !L[i + 1] || hypot(L[i + 1].ax - w.bx, L[i + 1].ay - w.by) > 0.1]]) if (on) { const z = q ? w.zb : w.za, f = q ? w.fb : w.fa, a = q ? -T : T; M.quad(P(q, a, f), P(q, -a, f), P(q, -a, z + h), P(q, a, z + h), [[0, f], [2 * T, f], [2 * T, z], [0, z]], e); } s += w.l; }
}
/** Rock that comes out where the land is steeper than earth can lie: the schist of the ridges, in ledges that run north-east. A net over the cells of the ground (4.8 m), finer near by; it grows out of the slope and dips under it at its edges.
 *  cells: [i, j, ...] of a lattice with this side; ground(x, y), steep(x, y): slope as a number, free(x, y): 0..1, how much of the rock may show there. */
export const LEDGE = 0.72;
const swell = (x, y, f, k) => { const u = x * f, v = y * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (dice(i, j, k) * (1 - s) + dice(i + 1, j, k) * s) * (1 - t) + (dice(i, j + 1, k) * (1 - s) + dice(i + 1, j + 1, k) * s) * t; };
/** How far the rock stands over the ground at a place, [metres, 0..1 how much of it is rock]: the same for the picture and for feet. s: slope, w: how much may show. */
export function ledge(x, y, s, w, out = [0, 0]) { w *= max(0, min(1, (s - LEDGE * 0.8) / 0.32)); out[1] = w; const u = x * 0.4976 + y * 0.8674, v = y * 0.4976 - x * 0.8674; out[0] = w ? w * (0.12 + 1.15 * swell(u * 0.28, v, 0.42, 5) * (0.35 + swell(x, y, 0.13, 6)) + 0.35 * swell(x, y, 0.8, 7)) - 0.3 * (1 - w) : -0.3; return out; }
export function rock(...a) { for (const _ of rocks(...a)) void _; }
/** The same bit by bit: gives way after every few cells. */
export function* rocks(M, cells, side, ground, steep, free, fine) {
  const n = fine ? 5 : 2, at_ = new Map(), o = [0, 0];
  const point = (I, J) => { const k = I * 65537 + J; let p = at_.get(k); if (p) return p; const h = side / n, jx = (dice(I, J, 1) - 0.5) * h * 0.55, jy = (dice(I, J, 2) - 0.5) * h * 0.55, x = I * h + jx, y = J * h + jy, s = steep(x, y); ledge(x, y, s, s > LEDGE * 0.8 ? free(x, y) : 0, o); at_.set(k, (p = [x, y, ground(x, y) + o[0], o[1]])); return p; };
  for (let c = 0; c < cells.length; c += 2) { if (c % 8 === 6) yield 0; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const I = cells[c] * n + a, J = cells[c + 1] * n + b, p = point(I, J), q = point(I + 1, J), r = point(I + 1, J + 1), t = point(I, J + 1); if (p[3] + q[3] + r[3] + t[3] < 0.05) continue; for (const [A, B, C] of (I + J) & 1 ? [[p, q, r], [p, r, t]] : [[p, q, t], [q, r, t]]) { const X = B[0] - A[0], Y = B[1] - A[1], Z = B[2] - A[2], O = C[0] - A[0], P = C[1] - A[1], Q = C[2] - A[2], nx = Y * Q - Z * P, ny = Z * O - X * Q, nz = X * P - Y * O, l = hypot(nx, ny, nz) || 1; M.kind(K.STONE, 3, 0, 0); const i = M.c; for (const v of [A, B, C]) M.v(v[0], v[1], v[2], nx / l, ny / l, nz / l, v[0], v[1], [0, 0, 0, 200]); M.i.push(i, i + 1, i + 2); } } }
}
