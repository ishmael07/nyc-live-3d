// What stands round the player and what a body can do with it: over it, onto it, across it, sit on it, lean against it. Reads the lists the streets, the houses and the traffic keep anyway. No three.js: tested in node.
import { clamp, wrap } from './pose.js';
import { TIDE } from '../../water.js';
const { hypot, cos, sin, abs, min, max } = Math;
export const HOOD = 0.96, TRUNK = 1.06, LOW = 0.35, VAULT = 1.32, REACH = 2.1; // metres: a sedan's hood and trunk; lower things are stepped over; higher ones are climbed; as far as hands get from the street
/** A thing: { x, y, h, l (along h), w, top (above the street's zero), kind, q (the vehicle), round }. How high a vehicle is at u metres ahead of its middle: hood, roof, trunk. */
export function over(o, u) { if (o.kind !== 'car') return o.top; const L = o.l / 2, sedan = o.top < 1.6 && o.l < 5.3; if (u > L - 1.32) return o.top > 2.2 ? o.top : HOOD + max(0, o.top - 1.52) * 0.35; if (sedan && u < -L + 0.95) return TRUNK; return o.top; }
/** The way of a ray through a thing's footprint, metres: writes o[0], o[1]; false when it misses. */
export function cut(b, x, y, dx, dy, o, grow = 0) { const c = cos(b.h), s = sin(b.h), X = x - b.x, Y = y - b.y, p = [X * c + Y * s, Y * c - X * s], d = [dx * c + dy * s, dy * c - dx * s]; let a = -1e9, e = 1e9; for (let k = 0; k < 2; k++) { const h = (k ? b.w : b.l) / 2 + grow; if (abs(d[k]) < 1e-6) { if (abs(p[k]) > h) return false; continue; } const m = (-h - p[k]) / d[k], n = (h - p[k]) / d[k]; a = max(a, min(m, n)); e = min(e, max(m, n)); } if (a >= e || e < 0) return false; o[0] = a; o[1] = e; return true; }
const local = (b, x, y, o) => { const c = cos(b.h), s = sin(b.h), X = x - b.x, Y = y - b.y; o[0] = X * c + Y * s; o[1] = Y * c - X * s; return o; };

/** W: { streets, solids, cars(): vehicles near the player, own: more things } */
export function createWays({ streets, solids = null, icons = null, cars = () => [], own = [] }) {
  const list = [], blocks = [], ab = [0, 0], uv = [0, 0], keep = new Map(); let at = [1e9, 0], when = -1e9;
  const thing = (kind, x, y, h, l, w, top, more) => ({ kind, x, y, h, l, w, top, q: null, ...more });
  /** Everything lower than 2.3 m within some metres; the still ones are looked up again after a step or a while. */
  function near(x, y, now = 0) {
    if (hypot(x - at[0], y - at[1]) > 1.2 || now - when > 1.2 || now < when) {
      at = [x, y]; when = now; list.length = 0; for (const c of streets.around(x, y, 7, blocks)) { if (!c) continue; const B = c.props?.benches || [], R = c.rails || [], Q = c.guards || [], bench = (px, py) => { for (let i = 0; i < B.length; i += 4) if (hypot(B[i] - px, B[i + 1] - py) < 1) return true; return false; };
        for (let k = 0, i = 0; k < c.posts.length; k += 3, i++) { const px = c.posts[k], py = c.posts[k + 1], r = c.posts[k + 2], top = c.tops[i] ?? 4; if (top > 2.3 || top < LOW || hypot(px - x, py - y) > 7 || bench(px, py)) continue; list.push(thing(r < 0.2 ? 'post' : 'block', px, py, 0, r * 1.7, r * 1.7, top + 0.12, { round: r })); }
        for (let i = 0; i < B.length; i += 4) if (hypot(B[i] - x, B[i + 1] - y) < 7) { const e = B[i + 3]; list.push(thing('bench', B[i], B[i + 1], B[i + 2], 0.56, e === 2 ? 2.3 : 1.7, e === 1 ? 0.62 : 0.98, { seat: 0.6 })); }
        for (let i = 0; i < R.length; i += 4) if (hypot(R[i] - x, R[i + 1] - y) < 7 + R[i + 3] / 2) list.push(thing('rail', R[i], R[i + 1], R[i + 2], R[i + 3], 0.08, 1.2)); for (let i = 0; i < Q.length; i += 5) if (hypot(Q[i] - x, Q[i + 1] - y) < 7 + Q[i + 3] / 2) list.push(thing('rail', Q[i], Q[i + 1], Q[i + 2], Q[i + 3], 0.12, Q[i + 4])); }
      if (solids?.near) for (const b of solids.near(x, y)) if (hypot(b.x - x, b.y - y) < 9) list.push(thing('yard', b.x, b.y, b.h, b.l, b.w, 9)); for (const b of own) if (hypot(b.x - x, b.y - y) < 9) list.push(b);
    }
    const all = near.all; all.length = 0; for (const b of list) all.push(b); for (const q of cars()) { if (q.w < 1.2 || q.off || hypot(q.x - x, q.y - y) > 9) continue; let b = keep.get(q); if (!b) { if (keep.size > 60) keep.clear(); keep.set(q, (b = thing('car', 0, 0, 0, q.l || q.len, q.w, (q.top ?? 1.52) + 0.0, { q }))); } b.x = q.x; b.y = q.y; b.h = q.h; b.top = q.top ?? b.top; all.push(b); } return all;
  }
  near.all = [];
  /** What the legs could do with the thing ahead. a: the way of going; v: speed; z: the feet; fit(x, y, z): can a body stand there; must: climb instead of vaulting. */
  function ahead(x, y, z, a, v, fit, { must = false, now = 0 } = {}) {
    const dx = cos(a), dy = sin(a), reach = 0.95 + min(1.5, v * 0.24); let best = null; for (const b of near(x, y, now)) {
      if (!cut(b, x, y, dx, dy, ab, b.kind === 'post' ? 0.1 : b.round ? 0.12 : 0)) continue; let t0 = max(0, ab[0]), t1 = ab[1]; if (ab[0] < -0.1 && b.kind === 'car') { t0 = 9; for (let t = 0; t < min(reach, t1); t += 0.12) { local(b, x + dx * t, y + dy * t, uv); if (over(b, uv[0]) - z > LOW) { t0 = t; break; } } } /* on the hood already: the windshield is next */ if (t0 > reach || (ab[0] < -0.4 && b.kind !== 'car') || (best && t0 >= best.t0)) continue; local(b, x + dx * (t0 + 0.15), y + dy * (t0 + 0.15), uv); const top = over(b, uv[0]), rel = top - z; if (rel < LOW) continue; best = { b, t0, t1, top, rel, u: uv[0] }; }
    if (!best) return null; const { b, t0, t1, top, rel, u } = best, deep = t1 - t0, X = x + dx * t0, Y = y + dy * t0, end = t1 + 0.5; if (b.kind === 'yard' || (b.kind === 'post' && rel > 1.1)) return null; const speed = abs(b.q?.v || 0); if (speed > 4) return null;
    if (b.kind === 'car' && rel < 1.15 && v > 2.4 && !must) { const cross = abs(sin(wrap(a - b.h))); if (cross > 0.75 && deep < 2.9 && u > 0 && fit(x + dx * (t1 + 0.55), y + dy * (t1 + 0.55), z)) return { how: 'slide', b, top, x: X, y: Y, d0: t0, d1: t1, to: [x + dx * (t1 + 0.55), y + dy * (t1 + 0.55)], a }; }
    if (rel <= VAULT && deep < 1.5 && !must && fit(x + dx * end, y + dy * end, z)) return { how: 'vault', b, top, x: X, y: Y, d0: t0, d1: t1, to: [x + dx * end, y + dy * end], a };
    if (b.kind === 'rail' && !must) return null;
    if (rel <= REACH && (must || min(b.l, b.w) > 0.3)) { const on = min(0.42, deep / 2), tx = X + dx * on, ty = Y + dy * on; if (b.kind === 'rail') { local(b, tx, ty, uv); const c = cos(b.h), s = sin(b.h); return { how: 'climb', b, top, x: X, y: Y, d0: t0, d1: t1, to: [b.x + c * uv[0], b.y + s * uv[0]], a }; } if (fit(tx, ty, top)) return { how: 'climb', b, top, x: X, y: Y, d0: t0, d1: t1, to: [tx, ty], a }; } return null;
  }
  /** How high the ground is for feet at height z: tops of things count when the feet are above them. On which thing: ground.on */
  function ground(x, y, z, base, now = 0) { let h = base; ground.on = null; for (const b of near(x, y, now)) { local(b, x, y, uv); if (abs(uv[0]) > b.l / 2 + 0.12 || abs(uv[1]) > b.w / 2 + 0.12 || b.kind === 'yard') continue; const t = over(b, uv[0]); if (t <= z + 0.5 && t > h) { h = t; ground.on = b; } } return h; }
  /** Pushes a body at height z out of what is higher than its knees, and out of the walls of houses. */
  function press(q, r, z, now = 0) {
    let hit = false; for (let n = 0; n < 2; n++) { let moved = false; for (const b of near(q[0], q[1], now)) { local(b, q[0], q[1], uv); const t = b.kind === 'yard' ? 1.2 : over(b, clamp(uv[0], -b.l / 2, b.l / 2)); if (t <= z + 0.36) continue; const R = r * 0.8, a = b.l / 2 + R, w = b.w / 2 + R; if (abs(uv[0]) >= a || abs(uv[1]) >= w) continue; let [u, v] = uv; if (b.kind === 'car' && over(b, uv[0] - 0.7) !== t && uv[0] > 0) u = b.l / 2 - 1.32 + R; else if (a - abs(u) < w - abs(v)) u = Math.sign(u || 1) * a; else v = Math.sign(v || 1) * w; const c = cos(b.h), s = sin(b.h); q[0] = b.x + u * c - v * s; q[1] = b.y + u * s + v * c; moved = hit = true; }
      for (const c of streets.around(q[0], q[1], 1, blocks)) { if (!c) continue; const L = c.walls, m = c.high ?? c.tall ?? L.length; for (let k = 0; k < m; k += 4) { const ax = L[k], ay = L[k + 1], bx = L[k + 2], by = L[k + 3]; if (min(ax, bx) - r > q[0] || max(ax, bx) + r < q[0] || min(ay, by) - r > q[1] || max(ay, by) + r < q[1]) continue; const dx = bx - ax, dy = by - ay, t = clamp(((q[0] - ax) * dx + (q[1] - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), ex = q[0] - ax - dx * t, ey = q[1] - ay - dy * t, d = hypot(ex, ey); if (d >= r || d < 1e-6) continue; q[0] += (ex / d) * (r - d); q[1] += (ey / d) * (r - d); moved = hit = true; }
        for (let k = 0, i = 0; k < c.posts.length; k += 3, i++) { if ((c.tops[i] ?? 4) + 0.12 <= z + 0.36 || (c.tops[i] ?? 4) <= 2.3) continue; const ex = q[0] - c.posts[k], ey = q[1] - c.posts[k + 1], R = c.posts[k + 2] + r, d = hypot(ex, ey); if (d < R && d > 1e-6) { q[0] += (ex / d) * (R - d); q[1] += (ey / d) * (R - d); moved = hit = true; } } }
      if (solids?.collide?.(q, r)) moved = hit = true; if (icons?.collide?.(q, r)) moved = hit = true; if (!moved) break; } return hit;
  }
  /** The nearest place to sit: { x, y, z, h, out: where one stands up, kind }. */
  function seat(x, y, z, now = 0) {
    let best = null, bd = 1.5; const put = (sx, sy, sz, h, kind, step) => { const d = hypot(sx - x, sy - y); if (d < bd) { bd = d; best = { x: sx, y: sy, z: sz, h, kind, d, out: [sx + cos(h) * step, sy + sin(h) * step] }; } };
    for (const b of near(x, y, now)) if (b.kind === 'bench') { local(b, x, y, uv); const v = clamp(uv[1], -b.w / 2 + 0.38, b.w / 2 - 0.38), low = b.top < 0.7, back = low && uv[0] < -0.1, h = back ? b.h + Math.PI : b.h; put(b.x - sin(b.h) * v + cos(h) * 0.03, b.y + cos(b.h) * v + sin(h) * 0.03, 0.15, h, 'bench', 0.62); }
    for (const c of solids?.chunks?.values?.() || []) { const n = c.near; if (!n?.doors) continue; const B = n.boxes; if (abs(c.x + 24 - x) > 90 || abs(c.y + 24 - y) > 90) continue; for (let i = 0; i < B.length; i += 5) { const bx = c.x + B[i], by = c.y + B[i + 1]; if (hypot(bx - x, by - y) > 5 || B[i + 3] > 3 || B[i + 4] < 1.5) continue; const h = B[i + 2], tx = cos(h), ty = sin(h), nx = ty, ny = -tx; let door = false; for (const q of n.doors) if (hypot(c.x + q.x - bx + nx * B[i + 4] * 0.5, c.y + q.y - by + ny * B[i + 4] * 0.5) < 0.9) door = true; if (!door) continue; const t = clamp((x - bx) * tx + (y - by) * ty, -B[i + 3] / 2 + 0.5, B[i + 3] / 2 - 0.5), o = B[i + 4] / 2 - 0.62; put(bx + tx * t + nx * o, by + ty * t + ny * o, 0.27, Math.atan2(ny, nx), 'stoop', 1.15); } }
    return best;
  }
  /** A flat wall within reach: { x, y, h: away from it }. touch(q, r): pushes a point out of the walls. */
  function wall(x, y, touch) {
    const q = [0, 0]; let best = null, bd = 9; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; for (let d = 0.2; d <= 0.75; d += 0.11) { q[0] = x + cos(a) * d; q[1] = y + sin(a) * d; const px = q[0], py = q[1]; if (!touch(q, 0.3)) continue; const nx = q[0] - px, ny = q[1] - py, l = hypot(nx, ny); if (l < 1e-3 || d > bd) break; const h = Math.atan2(ny, nx); let ok = true; for (const s of [-0.45, 0.45]) { const e = [q[0] - sin(h) * s - cos(h) * 0.06, q[1] + cos(h) * s - sin(h) * 0.06], ex = e[0], ey = e[1]; if (!touch(e, 0.3) || abs(wrap(Math.atan2(e[1] - ey, e[0] - ex) - h)) > 0.25) ok = false; } if (ok) { bd = d; best = { x: q[0], y: q[1], h, d }; } break; } } return best;
  }
  /** Ladders on the quays, about thirty metres apart: the same ones every time a block comes. add(c) looks for them, they go with drop(c). */
  const ladders = new Map(); function add(c) { // streets.dry() knows no more than half a cell of its grid, 0.6 m to either side
    if (!c.wet || !streets.dry) return; const L = c.walls, from = c.high ?? c.tall, end = L.length - (c.rails ? c.rails.length : 0) - (c.guards ? (c.guards.length / 5) * 4 : 0), g = [0, 0], out = [], all = [...ladders.values()].flat();
    for (let k = from; k < end; k += 4) { const mx = (L[k] + L[k + 2]) / 2, my = (L[k + 1] + L[k + 3]) / 2; let free = true; for (const q of all) if (hypot(q.x - mx, q.y - my) < 30) { free = false; break; } if (!free) continue; streets.dry(mx, my, g); let l = hypot(g[0], g[1]); if (l < 0.2) continue; const nx = g[0] / l, ny = g[1] / l; let x = mx, y = my; for (let n = 0; n < 12; n++) { const d = streets.dry(x, y, null); if (abs(d) < 0.02) break; x -= nx * clamp(d, -0.3, 0.3); y -= ny * clamp(d, -0.3, 0.3); }
      const sea = streets.dry(x - nx * 1.5, y - ny * 1.5); if (streets.dry(x + nx * 1.6, y + ny * 1.6) < 0.45 || streets.blocked?.(x + nx * 1.4, y + ny * 1.4) || sea > -0.45 || sea < -8 /* not loaded */ || hypot(x - mx, y - my) > 2) continue; const q = { x, y, h: Math.atan2(ny, nx), rail: false }; for (let i = 0; i < (c.rails?.length || 0); i += 4) if (hypot(c.rails[i] - x, c.rails[i + 1] - y) < c.rails[i + 3] / 2 + 0.8) q.rail = true; all.push(q); out.push(q); }
    if (out.length) ladders.set(c, out);
  }
  return { near, ahead, ground, press, seat, wall, ladders, add, drop: (c) => ladders.delete(c), own, TIDE,
    ladder(x, y, r = 200) { let b = null, bd = r; for (const L of ladders.values()) for (const q of L) { const d = hypot(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } } if (b) b.d = bd; return b; } };
}
