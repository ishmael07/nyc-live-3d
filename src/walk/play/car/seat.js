// Getting in and out: round the car to a door, the door, sitting down; and out again on the side where there is room. What a person needs a second for takes a second here, never more, and nobody ends up in a wall.
import { layout } from './cabin.js';
import { wrap } from './physics.js';
const { min, max, abs, hypot, cos, sin, atan2, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), ease = (k) => k * k * (3 - 2 * k);
/** A point of the car in the street. */
export const place = (c, u, v, o = [0, 0]) => { const cs = cos(c.h), sn = sin(c.h); o[0] = c.x + u * cs - v * sn; o[1] = c.y + u * sn + v * cs; return o; };
export const local = (c, x, y, o = [0, 0]) => { const cs = cos(c.h), sn = sin(c.h), dx = x - c.x, dy = y - c.y; o[0] = dx * cs + dy * sn; o[1] = dy * cs - dx * sn; return o; };
/** Where one stands beside a door: row 0 front, 1 back; side 1 left, -1 right. */
export const beside = (c, row, side) => { const L = layout(c), d = L.doors[min(L.doors.length - 1, row * 2 + (side > 0 ? 0 : 1))], u = d[0] + (d[1] - d[0]) * 0.42; return [u, side * L.out]; };
/** Where one stands while the door swings: a step further back, clear of its edge, or it would go right through him. */
export const clearOf = (c, row, side) => { const L = layout(c), d = L.doors[min(L.doors.length - 1, row * 2 + (side > 0 ? 0 : 1))]; return [d[0] - 0.14, side * (L.out + 0.1)]; };
/** From a to b in a bend round m: in by the opening and not through the pillar behind it. */
const bend = (a, m, b, k, i) => m ? (1 - k) * (1 - k) * a[i] + 2 * k * (1 - k) * m[i] + k * k * b[i] : a[i] + (b[i] - a[i]) * k;
/** The hip of whoever sits there. */
export const sits = (c, row, side) => { const L = layout(c); return row && L.back ? [L.back.x, side * L.back.y, L.back.z] : [L.seat[0], side * L.y, L.hip]; };
/** How somebody has to sit there. low: how far he leans back and sinks into the seat so that his head fits under the roof (0 .. 1.5); ahead: how far the seat is pushed forward so that his hands reach the wheel, metres. */
export const fit = (c, row) => { const L = layout(c), hip = row && L.back ? L.back.z : L.hip, low = clamp((1.35 + 0.03 - ((L.room || L.high - 0.07) - hip + 0.42)) / 0.19, 0, 1.5); return { low, ahead: row ? 0 : clamp(L.wheel.x - L.seat[0] - 0.37 + 0.1 * low, 0, 0.24) }; };
/** The way on foot round the car to a door, as points in its frame. */
export function round(c, from, to) {
  const a = local(c, ...from), half = (c.len || c.l) / 2 + 0.5, w = c.w / 2; if (a[1] * to[1] > 0 && abs(a[1]) > w * 0.6) return [to]; if (abs(a[0]) > half - 0.25) return [[clamp(a[0], -half, half), to[1]], to]; const y = (a[1] < 0 ? -1 : 1) * (w + 0.45), F = abs(half - a[0]) + abs(half - to[0]), B = abs(half + a[0]) + abs(half + to[0]), u = F < B ? half : -half; return [[u, y], [u, to[1]], to];
}
export function createSeat({ me, blocked, height }) {
  let S = null; const q = [0, 0], free = (c, d) => { place(c, d[0], d[1], q); return !blocked(q[0], q[1], c); }, /** The place beside that door, clear of it if there is room. */ stand = (c, r, s) => { const d = clearOf(c, r, s); return free(c, d) ? d : beside(c, r, s); }, seatAt = (c, k = 1) => { const s = sits(c, S.row, S.side); place(c, s[0], s[1], q); return s; };
  const api = {
    get on() { return S; }, get busy() { return !!S && S.st !== 'sit'; },
    /** o: row, side (0: the better one), door(): when it is opened, done(): when one sits. */
    enter(c, o = {}) {
      const row = o.row || 0, L = local(c, me.x, me.y), ok = (s) => free(c, beside(c, row, s)); let side = o.side || (row ? (L[1] >= 0 ? 1 : -1) : 1); if (!ok(side) && ok(-side)) side = -side; const d = stand(c, row, side); S = { c, at: d, st: 'go', row, side: row ? side : 1, by: side, way: round(c, [me.x, me.y], d), t: 0, o }; return true;
    },
    /** Out again. prefer: side. Returns false when there is no room anywhere: then one stays. */
    leave(prefer = 0) {
      if (!S || S.st !== 'sit') return false; const c = S.c, first = prefer || S.side, list = [[S.row, first], [S.row, -first], [1 - S.row, first], [1 - S.row, -first]].flatMap(([r, s]) => { const m = beside(c, r, s), d = clearOf(c, r, s); d.by = m; /* past the opening, then back out of the way of the door */ return free(c, m) ? [d, m] : [m]; }); const h = (c.len || c.l) / 2 + 0.55; list.push([-h, 0], [h, 0], [0, first * (c.w / 2 + 1.1)], [0, -first * (c.w / 2 + 1.1)], [-h - 1, 0], [h + 1, 0]);
      for (const d of list) { place(c, d[0], d[1], q); if (blocked(q[0], q[1], c)) continue; S.st = 'out'; S.t = 0; S.to = d; S.u = d.by || null; S.o.away?.(); return true; } return false;
    },
    /** One frame. True while it has the player in its hands. */
    step(dt) {
      if (!S) return false; const c = S.c; S.t += dt;
      if (S.st === 'go') { const w = S.way[0], p = place(c, w[0], w[1], q), dx = p[0] - me.x, dy = p[1] - me.y, d = hypot(dx, dy), v = S.way.length > 1 || d > 1.6 ? 3.6 : 2.2; me.mode = v > 3 ? 'run' : 'walk'; if (d < v * dt + 0.06 || S.t > 3.4) { me.x = p[0]; me.y = p[1]; S.way.shift(); if (!S.way.length || S.t > 3.4) { const e = S.at; place(c, e[0], e[1], q); me.x = q[0]; me.y = q[1]; S.st = 'door'; S.t = 0; S.o.door?.(); } } else { me.x += (dx / d) * v * dt; me.y += (dy / d) * v * dt; me.speed += (v - me.speed) * min(1, dt * 10); } if (d > 0.1) turn(atan2(dy, dx), dt * 9); me.vx = me.vy = 0; me.z += (height(me.x, me.y) - me.z) * min(1, dt * 14); }
      else if (S.st === 'door') { me.speed *= 1 - min(1, dt * 12); me.mode = 'idle'; turn(c.h - S.by * PI * 0.38, dt * 9); const e = S.at; place(c, e[0], e[1], q); me.x = q[0]; me.y = q[1]; if (S.t > (S.o.wait || 0.4)) { S.st = 'in'; S.t = 0; S.x = me.x; S.y = me.y; S.z = me.z; me.seat = { car: c, ...fit(c, S.row) }; me.speed = 0; S.o.sit?.(); } }
      else if (S.st === 'in') { const k = ease(min(1, S.t / 0.62)), s = sits(c, S.row, S.side), m = beside(c, S.row, S.by); place(c, bend(S.at, m, s, k, 0), bend(S.at, m, s, k, 1), q); me.x = q[0]; me.y = q[1]; me.z = S.z + (c.z + s[2] - 0.42 - S.z) * k; turn(c.h, dt * 9); me.speed = 0; if (S.t >= 0.62) { S.st = 'sit'; S.t = 0; me.heading = c.h; S.o.done?.(); } }
      else if (S.st === 'sit') { const s = seatAt(c); me.x = q[0]; me.y = q[1]; me.z = (c.z || 0) + s[2] - 0.42 + s[1] * (c.lean || 0) - s[0] * ((c.dip || 0) + (c.b?.nose || 0)); me.heading = c.h; me.speed = abs(c.v || 0); me.vx = me.vy = me.vz = 0; me.mode = 'idle'; me.grounded = true; }
      else if (S.st === 'out') { const T = 0.85, k = ease(clamp((S.t - 0.12) / (T - 0.12), 0, 1)) /* the door goes first */, s = sits(c, S.row, S.side), e = S.to, g = height(...place(c, e[0], e[1], [0, 0])); place(c, bend(s, S.u, e, k, 0), bend(s, S.u, e, k, 1), q); if (S.t > T * 0.45) me.seat = null; me.x = q[0]; me.y = q[1]; me.z = (c.z + s[2] - 0.42) * (1 - k) + g * k; const a = abs(e[1]) > 0.3 ? c.h + (e[1] > 0 ? 1 : -1) * PI * 0.3 : c.h + PI; turn(a, dt * 7); me.speed = 0; if (S.t >= T) { const o = S.o; S = null; api.free(g); o.out?.(c); } }
      return true;
    },
    /** The player has his legs back. */
    free(z = null) { S = null; me.seat = null; me.vx = me.vy = me.vz = 0; me.speed = 0; me.mode = 'idle'; me.grounded = true; if (z != null) me.z = z; me.landT = 9; },
    drop() { S = null; me.seat = null; },
  };
  function turn(to, k) { const e = wrap(to - me.heading); me.heading = wrap(me.heading + clamp(e, -k, k)); }
  return api;
}
