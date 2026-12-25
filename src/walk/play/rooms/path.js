// Where one can walk in a room, and the way from one place to another round the furniture. Pure; the frame is that of shape.js.
const { cos, sin, abs, max, min, floor, ceil, hypot } = Math;
/** Pushes a circle out of the walls and the boxes. q = [x, y] is changed. door: { x, w, y0 }: an opening in the front, through which y may go down to y0. */
export function push(q, r, room, boxes, z = 0, door = null) {
  const W = room.W, D = room.D, F = room.lo ?? room.F; if (!room.free) { q[1] = min(q[1], D - r); if (q[1] < F + r) { if (door && abs(q[0] - door.x) < door.w / 2 + 0.05) { const m = max(0.02, door.w / 2 - r); q[0] = min(max(q[0], door.x - m), door.x + m); q[1] = max(q[1], door.y0); } else q[1] = F + r; } q[0] = min(max(q[0], r), W - r); } // `free`: no walls, only what stands about
  for (let k = 0; k < 2; k++) for (const b of boxes) { if (b.top < z + 0.12) continue; const c = b.c ?? (b.c = cos(b.h)), s = b.s ?? (b.s = sin(b.h)), dx = q[0] - b.x, dy = q[1] - b.y; if (dx * dx + dy * dy > (b.l + b.w + r * 2) ** 2) continue; const u = dx * c + dy * s, v = -dx * s + dy * c, ex = b.l / 2, ey = b.w / 2, nu = max(-ex, min(ex, u)), nv = max(-ey, min(ey, v)), pu = u - nu, pv = v - nv, d = hypot(pu, pv); if (d >= r) continue; let gu, gv; if (d > 1e-5) { const f = r / d; gu = nu + pu * f; gv = nv + pv * f; } else { const a = ex + r - abs(u), e = ey + r - abs(v); if (a < e) { gu = u < 0 ? -ex - r : ex + r; gv = v; } else { gu = u; gv = v < 0 ? -ey - r : ey + r; } } q[0] = b.x + gu * c - gv * s; q[1] = b.y + gu * s + gv * c; }
  return q;
}
const G = 0.2;
/** Cells one may stand on. */
export function gridOf(room, r = 0.22) {
  const n = ceil(room.W / G), m = ceil(room.D / G), a = new Uint8Array(n * m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * G, y = (j + 0.5) * G; let ok = x > r && x < room.W - r && y > (room.lo ?? room.F) + r * 0.6 && y < room.D - r; if (ok) for (const b of room.boxes) { if (b.top < 0.12) continue; const c = cos(b.h), s = sin(b.h), dx = x - b.x, dy = y - b.y, u = abs(dx * c + dy * s) - b.l / 2, v = abs(-dx * s + dy * c) - b.w / 2; if (hypot(max(u, 0), max(v, 0)) < r) { ok = false; break; } } a[j * n + i] = ok ? 1 : 0; } return { n, m, a };
}
const near = (g, x, y) => { let b = -1, bd = 1.2; for (let j = max(0, floor(y / G) - 5); j < min(g.m, floor(y / G) + 6); j++) for (let i = max(0, floor(x / G) - 5); i < min(g.n, floor(x / G) + 6); i++) if (g.a[j * g.n + i]) { const d = hypot((i + 0.5) * G - x, (j + 0.5) * G - y); if (d < bd) { bd = d; b = j * g.n + i; } } return b; };
const sight = (g, a, b) => { const L = hypot(b[0] - a[0], b[1] - a[1]), k = ceil(L / 0.1); for (let i = 1; i < k; i++) { const x = a[0] + ((b[0] - a[0]) * i) / k, y = a[1] + ((b[1] - a[1]) * i) / k; if (!g.a[floor(y / G) * g.n + floor(x / G)]) return false; } return true; };
/** Corners of a way from a to b ([x, y]), the goal last; null if there is none. */
export function pathOf(g, a, b) {
  const s = near(g, a[0], a[1]), t = near(g, b[0], b[1]); if (s < 0 || t < 0) return null; const { n, a: A } = g, from = new Int32Array(A.length).fill(-1), Q = [t]; from[t] = t; // from the goal outwards, so that the way reads forwards
  for (let h = 0; h < Q.length && from[s] < 0; h++) { const c = Q[h], i = c % n; for (const [d, ok] of [[-1, i > 0], [1, i < n - 1], [-n, c >= n], [n, c + n < A.length], [-n - 1, i > 0 && c >= n && A[c - 1] && A[c - n]], [-n + 1, i < n - 1 && c >= n && A[c + 1] && A[c - n]], [n - 1, i > 0 && c + n < A.length && A[c - 1] && A[c + n]], [n + 1, i < n - 1 && c + n < A.length && A[c + 1] && A[c + n]]]) if (ok && A[c + d] && from[c + d] < 0) { from[c + d] = c; Q.push(c + d); } }
  if (from[s] < 0) return null; const P = []; for (let c = s; ; c = from[c]) { P.push([((c % n) + 0.5) * G, (floor(c / n) + 0.5) * G]); if (c === t) break; } const o = []; let p = P[0], i = 1; while (i < P.length) { let k = i; while (k + 1 < P.length && sight(g, p, P[k + 1])) k++; o.push(P[k]); p = P[k]; i = k + 1; } if (o.length) o.pop(); o.push([b[0], b[1]]); return o;
}
/** How far a line from a to b gets (0..1) before it leaves the room; through the open door it may go. */
export function clearTo(room, ax, ay, bx, by, m, door, z) {
  let f = 1; const go = (p, q, lo, hi) => { if (q < lo) f = min(f, (p - lo) / max(1e-6, p - q)); else if (q > hi) f = min(f, (hi - p) / max(1e-6, q - p)); }; const F = (room.lo ?? room.F) + m; if (by < F && !(door && z < 2.05 && abs(ax + ((bx - ax) * (F - ay)) / min(-1e-6, by - ay) - door.x) < door.w / 2 - 0.06 && abs(bx - door.x) < 1.6)) go(ay, by, F, 1e9); if (by > room.D - m) go(ay, by, -1e9, room.D - m); if (by >= F || ay >= F) go(ax, bx, m, room.W - m); return max(0, min(1, f));
}
