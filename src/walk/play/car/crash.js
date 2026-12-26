// When metal meets something: walls, posts and trees, other cars, people. Everything is pushed out of everything, with the mass it has and at the place where it is hit, so that a car that is clipped at the tail spins.
import { body } from './physics.js';
const { min, max, abs, hypot, cos, sin, sign, ceil, exp, sqrt } = Math, clamp = (x, a, b) => max(a, min(b, x));

/** How much of a knock springs back: a touch while parking a third, at thirty miles an hour nothing, all of it has gone into the sheet. */
export const springy = (v) => 0.3 * exp(-0.3 * abs(v));
/** What a city bus weighs with some people in it, kg. It stays on its way, but it is no wall. */
export const BUS = 13500;
/** How deep the front of a car gives in at this change of speed, metres: sheet that holds 1.1 MN for each metre. 35 mph into a wall: a little under 60 cm. */
export const crush = (v, m) => v * sqrt(m / 1.1e6);
/** Circles that cover the outline of a car: x along it, y across, radius. Four small ones hold the corners. */
export function hull(c) {
  const b = c.b; if (b?.hull) return b.hull; const l = (c.len || c.l) / 2, w = c.w / 2, n = ceil((2 * (l - w)) / 0.8), H = []; for (let i = 0; i <= n; i++) H.push(-(l - w) + (2 * (l - w) * i) / n, 0, w - 0.02); for (const [s, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) H.push(s * (l - 0.4), q * (w - 0.38), 0.36); if (b) b.hull = H; return H;
}
const Q = [0, 0], blow = { speed: 0, x: 0, y: 0, nx: 0, ny: 0, rub: 0 };
/** Pushes one body with (jx, jy) at (rx, ry) from its middle. */
const shove = (b, jx, jy, rx, ry, im, ii) => { b.vx += jx * im; b.vy += jy * im; b.yr += (rx * jy - ry * jx) * ii; };
/** A car against everything that does not move. touch(q, r) pushes the point q out of the city and says whether it did. Returns null or the hardest knock: speed (m/s into the thing), x, y, nx, ny (away from it), rub (how fast it scrapes along). */
export function walls(c, touch, rough = 0.32) {
  const b = c.b || body(c), H = hull(c), im = 1 / b.m, ii = 1 / b.i; Q[0] = c.x; Q[1] = c.y; if (!touch(Q, hypot((c.len || c.l) / 2, c.w / 2) + 0.05)) return null; let any = false; blow.speed = blow.rub = 0;
  for (let it = 0; it < 2; it++) { let hit = false; for (let k = 0; k < H.length; k += 3) {
    const cs = cos(c.h), sn = sin(c.h), ox = H[k] * cs - H[k + 1] * sn, oy = H[k] * sn + H[k + 1] * cs, r = H[k + 2]; Q[0] = c.x + ox; Q[1] = c.y + oy; if (!touch(Q, r)) continue; const dx = Q[0] - c.x - ox, dy = Q[1] - c.y - oy, d = hypot(dx, dy); if (d < 1e-5) continue; hit = any = true; const nx = dx / d, ny = dy / d, rx = ox - nx * r, ry = oy - ny * r, cr = rx * ny - ry * nx, soft = im + cr * cr * ii;
    const p = min(d, 0.6) / soft; c.x += nx * p * im; c.y += ny * p * im; c.h += clamp(p * cr * ii, -0.015, 0.015); // out of it: partly by moving, partly by turning
    const ux = b.vx - b.yr * ry, uy = b.vy + b.yr * rx, vn = ux * nx + uy * ny; if (vn >= 0) continue; const e = vn < -0.8 ? springy(vn) : 0, j = (-(1 + e) * vn) / soft, tx = -ny, ty = nx, vt = ux * tx + uy * ty, ct = rx * ty - ry * tx, jt = clamp(-vt / (im + ct * ct * ii), -rough * j, rough * j);
    shove(b, nx * j + tx * jt, ny * j + ty * jt, rx, ry, im, ii); b.yr = clamp(b.yr, -5, 5); blow.rub = max(blow.rub, abs(vt)); if (-vn > blow.speed) { blow.speed = -vn; blow.x = c.x + rx; blow.y = c.y + ry; blow.nx = nx; blow.ny = ny; }
  } if (!hit) break; }
  return any ? blow : null;
}
const hit2 = { depth: 0, nx: 0, ny: 0, x: 0, y: 0, speed: 0, rub: 0 };
/** Do two turned boxes overlap? Then how deep, along which way (from b to a), and where. */
export function overlap(a, b, o = hit2) {
  const al = (a.len || a.l) / 2, aw = a.w / 2, bl = (b.len || b.l) / 2, bw = b.w / 2, ac = cos(a.h), as = sin(a.h), bc = cos(b.h), bs = sin(b.h), dx = a.x - b.x, dy = a.y - b.y; if (dx * dx + dy * dy > (al + bl + aw + bw) ** 2) return null; const q = abs(ac * bc + as * bs), z = abs(as * bc - ac * bs); let best = 1e9;
  for (let k = 0; k < 4; k++) { const nx = k === 0 ? ac : k === 1 ? -as : k === 2 ? bc : -bs, ny = k === 0 ? as : k === 1 ? ac : k === 2 ? bs : bc, d = dx * nx + dy * ny, R = k === 0 ? al + bl * q + bw * z : k === 1 ? aw + bl * z + bw * q : k === 2 ? bl + al * q + aw * z : bw + al * z + aw * q, p = R - abs(d); if (p <= 0) return null; if (p < best - (k > 1 ? 1e-4 : 0)) { best = p; const s = d < 0 ? -1 : 1; o.nx = nx * s; o.ny = ny * s; } }
  o.depth = best; let n = 0, X = 0, Y = 0; // where: the middle of all corners of one that lie inside the other
  for (let k = 0; k < 4; k++) { const l = k < 2 ? 1 : -1, w = k & 1 ? 1 : -1; let x = a.x + l * al * ac - w * aw * as, y = a.y + l * al * as + w * aw * ac, u = x - b.x, v = y - b.y; if (abs(u * bc + v * bs) < bl + 0.02 && abs(v * bc - u * bs) < bw + 0.02) { X += x; Y += y; n++; } x = b.x + l * bl * bc - w * bw * bs; y = b.y + l * bl * bs + w * bw * bc; u = x - a.x; v = y - a.y; if (abs(u * ac + v * as) < al + 0.02 && abs(v * ac - u * as) < aw + 0.02) { X += x; Y += y; n++; } }
  if (n) { o.x = X / n; o.y = Y / n; } else { o.x = a.x - o.nx * aw; o.y = a.y - o.ny * aw; } return o;
}
/** Two cars, or a car and a bus on its route (`fixed`: it is as heavy as it is, but its way is its own; how it was shoved stands in push). Returns null or the knock. */
export const push = { x: 0, y: 0 };
export function cars(a, b, fixed = false, rough = 0.35) {
  const o = overlap(a, b); if (!o) return null; const A = a.b || body(a), B = fixed ? null : b.b || body(b), ia = 1 / A.m, ja = 1 / A.i, ib = B ? 1 / B.m : 1 / BUS, jb = B ? 1 / B.i : 1 / (BUS * 13), { nx, ny } = o, ax = o.x - a.x, ay = o.y - a.y, bx = o.x - b.x, by = o.y - b.y, s = B ? ia + ib : ia, p = o.depth + 0.004; a.x += (nx * p * ia) / s; a.y += (ny * p * ia) / s; if (B) { b.x -= (nx * p * ib) / s; b.y -= (ny * p * ib) / s; }
  const bvx = B ? B.vx - B.yr * by : cos(b.h) * (b.v || 0), bvy = B ? B.vy + B.yr * bx : sin(b.h) * (b.v || 0), ux = A.vx - A.yr * ay - bvx, uy = A.vy + A.yr * ax - bvy, vn = ux * nx + uy * ny; o.speed = max(0, -vn); o.rub = 0; if (vn >= 0) return o;
  const ca = ax * ny - ay * nx, cb = bx * ny - by * nx, soft = ia + ib + ca * ca * ja + cb * cb * jb, j = (-(1 + (vn < -0.8 ? springy(vn) : 0)) * vn) / soft, tx = -ny, ty = nx, vt = ux * tx + uy * ty, cat = ax * ty - ay * tx, cbt = bx * ty - by * tx, jt = clamp(-vt / (ia + ib + cat * cat * ja + cbt * cbt * jb), -rough * j, rough * j), X = nx * j + tx * jt, Y = ny * j + ty * jt; o.rub = abs(vt);
  shove(A, X, Y, ax, ay, ia, ja); A.yr = clamp(A.yr, -5, 5); if (B) { shove(B, -X, -Y, bx, by, ib, jb); B.yr = clamp(B.yr, -5, 5); } else { push.x = -X * ib; push.y = -Y * ib; } return o;
}
/** Somebody in the way? Speed towards him, or 0. r: how wide he is. */
export function person(c, p, r = 0.28) {
  const cs = cos(c.h), sn = sin(c.h), dx = p.x - c.x, dy = p.y - c.y, u = dx * cs + dy * sn, v = dy * cs - dx * sn, l = (c.len || c.l) / 2 + r, w = c.w / 2 + r; if (abs(u) > l || abs(v) > w) return 0; const b = c.b, vx = b ? b.vx - b.yr * dy : cs * c.v, vy = b ? b.vy + b.yr * dx : sn * c.v, d = hypot(dx, dy) || 1; let nx, ny; if (l - abs(u) < w - abs(v)) { nx = sign(u) * cs; ny = sign(u) * sn; } else { nx = -sign(v) * sn; ny = sign(v) * cs; }
  return max(0.01, vx * nx + vy * ny, (vx * dx + vy * dy) / d);
}
/** What a knock does to a car: health, and scratches where it was hit: front, left, back, right, each 0 (as new) .. 1. */
export function hurt(c, k, tough = 1) {
  const b = c.b, d = (b.dents ||= [0, 0, 0, 0]), dx = k.x - c.x, dy = k.y - c.y, cs = cos(c.h), sn = sin(c.h), u = (dx * cs + dy * sn) / ((c.len || c.l) / 2), v = (dy * cs - dx * sn) / (c.w / 2), side = abs(u) > abs(v) * 0.92 ? (u > 0 ? 0 : 2) : v > 0 ? 1 : 3, s = k.speed, was = b.health;
  if (s > 1.2) { d[side] = min(1, d[side] + (s * s) / 190 + 0.03); b.health = max(0, b.health - (max(0, s - 2.2) ** 1.55 * 0.62) / tough); } else if (k.rub > 1.5) d[side] = min(0.45, d[side] + 0.006); return { side, u: clamp(u, -1, 1), v: clamp(v, -1, 1), lost: was - b.health };
}
/** Stuck: the gas is down and nothing moves for a while. Then the car is put back where there is room, towards the street. free(x, y, h): is there room? */
export function loose(c, free, towards = null) {
  for (let r = 0.4; r < 9; r += 0.6) for (let k = 0; k < 14; k++) { const a = (towards ?? c.h + Math.PI) + (k & 1 ? 1 : -1) * ceil(k / 2) * 0.45, x = c.x + cos(a) * r, y = c.y + sin(a) * r; if (free(x, y, c.h)) return [x, y, c.h]; if (r > 2 && free(x, y, a)) return [x, y, a]; } return null;
}
