// The hands and feet of whoever sits at the wheel. Keys only know all or nothing; a driver does not: he turns the wheel in one smooth movement, only as far as the road and the speed ask for, more when he keeps turning, and at once as much as an everyday car can hold on a fast road: a ramp is a bend at forty, and he squeezes the pedals instead of kicking them.
// Between the keys and the car (physics.js): keys, thumbs and gamepads in, { gas, brake, steer } out. It is asked at every step of the car and not at every picture, so that a slow computer drives like a quick one. No browser in here.
import { locked } from './physics.js';
const { min, max, abs, sign, atan, sin, cos, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI)), G = 9.81;
/** Towards a goal without a corner in the way (a spring that never swings over): k[a] where it is, k[v] how fast it goes, tau: about the seconds it takes. The same way at any length of step. */
export const glide = (k, a, v, to, tau, dt) => { const w = 2 / max(1e-3, tau), e = Math.exp(-w * dt), c = k[a] - to, t = (k[v] + w * c) * dt; k[v] = (k[v] - w * t) * e; k[a] = to + (c + t) * e; };
/** What a key may ask of the tyres, in g to the side: as in everyday driving at first, much more for who keeps it down. */
export const EASY = 0.6, FIRM = 1.02;
/** Share of the way the wheel can go (see locked() in physics.js) that pulls the car to the side with g at u m/s. */
export function share(K, u, g, mu = K.grip) { const v = abs(u), road = atan((K.L * g * G) / max(6, v * v)) + 0.045 * (g / max(0.2, mu)) * ease(3, 10, v); return clamp(road / locked(K, v, mu), 0.05, 1); }
/** How far the gas goes down at first: enough for a brisk start of about 0.3 g, whatever the engine; a strong car is not a catapult. */
export const first = (K, u) => { const can = min((K.hp * 746 * 0.8 * K.pace) / max(4.2, abs(u)) / (K.m * G), K.bite); return clamp(0.32 / max(0.05, can), 0.34, 0.8); };
const BACK = 0.2; // the wheel comes home a little quicker than it went
export function createHands() {
  const s = { wheel: 0, turn: 0, gas: 0, gasV: 0, brake: 0, brakeV: 0, held: 0, way: 0, onGas: 0, onBrake: 0, help: 0, helpV: 0, back: false, line: null, sure: false, off: 0, free: 0 }, out = { gas: 0, brake: 0, steer: 0, hand: false, park: false };
  const api = {
    s, out, reset() { for (const k in s) s[k] = k === 'line' ? null : k === 'sure' || k === 'back' ? false : 0; out.gas = out.brake = out.steer = 0; },
    /** One step of dt seconds. c: the car. w, what the player asks for: { x: -1 left .. 1 right, keys: they say only all or nothing, touch, gas, brake: 0..1, kick: all of it at once, hand, feet: the pedals are keys too }; o: { steer, pedals: 0.5 (calm) .. 1.5 (quick), help: keeps the lane with him, line: { h: the way the road goes, o: metres to its left, k: how it bends, 1/m } or null }. */
    step(c, w, dt, o = {}) {
      const b = c.b, K = b.K, u = b.vx * cos(c.h) + b.vy * sin(c.h), v = abs(u), q = o.steer ?? 1, p = o.pedals ?? 1, x = clamp(w.x || 0, -1, 1);
      // ---- the wheel
      const on = abs(x) > 0.01, side = on ? sign(x) : 0; if (side !== s.way) { s.way = side; s.held = 0; } else if (on) s.held += dt; let want = 0;
      if (on) { const g = (EASY + (FIRM - EASY) * ease(0.1, 0.62, s.held)) * clamp(K.grip, 0.8, 1.15) * (1 - 0.12 * ease(18, 36, v)) /* a little calmer at sixty */ * q; want = w.hand ? x : w.keys ? x * share(K, u, g) : x * share(K, u, max(g, FIRM * q) * (0.7 + 0.3 * abs(x))); }
      // nobody turns it: it goes along with the road, as softly as a hand that only rests on it
      const L = o.help && !on && !w.hand && v > 4 && !b.back && b.ground === 'road' && abs(b.slide) < 0.14 ? o.line : null; s.free = on ? 0 : s.free + dt; let to = 0;
      if (L) { const e = wrap(L.h - c.h); if (!s.line) { s.line = true; s.sure = false; } if (!s.sure) { s.off = L.o; s.sure = abs(e) < 0.012; } /* it keeps the place where he comes to drive straight, not the one where he let go */ else if (abs(L.o - s.off) > 1.2) s.sure = false; /* another street */ if (abs(e) < 0.3) { const near = ease(0.3, 0.2, abs(e)) * ease(0.15, 0.6, s.free), rate = clamp(e * 1.1 + (clamp(s.off - L.o, -1, 1) * 0.3) / v /* less at speed, or it would swing from side to side */ + (L.k || 0) * u, -0.28 * G / v, 0.28 * G / v) /* turns of the car, rad/s */; to = (-atan((K.L * rate) / v) * (1 + v * v * 0.0011)) / locked(K, u, K.grip) * near; } else s.line = null; } else s.line = null; glide(s, 'help', 'helpV', to, 0.35, dt);
      const fast = ease(4, 30, v), tau = w.keys || !on ? (abs(want) > abs(s.wheel) && want * s.wheel >= 0 ? 0.29 - 0.05 * fast : 0.25 + 0.03 * fast - BACK * 0.3 * (on ? 1 : 0)) : 0.14 + 0.08 * fast; glide(s, 'wheel', 'turn', want, (w.hand ? 0.22 : tau) / clamp(q, 0.7, 1.4), dt); out.steer = clamp(s.wheel + s.help, -1, 1);
      // ---- the pedals. In reverse the brake is the gas, and the gas the brake
      const back = !!b.back, go = back ? w.brake : w.gas, stop = back ? w.gas : w.brake; if (back !== s.back) { s.back = back; const g = s.gas; s.gas = min(s.brake, 0.3); s.brake = min(g, 0.3); s.gasV = s.brakeV = s.onGas = s.onBrake = 0; } /* the foot that was on the brake is now the one on the gas: left where it was, it would count as the other pedal and throw the reverse gear out again at once */ s.onGas = go > 0.02 ? s.onGas + dt : 0; s.onBrake = stop > 0.02 ? s.onBrake + dt : 0;
      const g0 = clamp(first(K, u) * p, 0.15, 1), gas = !go || (stop > 0.05 && v > 1) /* who brakes does not push at the same time */ ? 0 : w.kick ? go : w.feet ? go * (g0 + (max(g0, back ? 0.55 : 1) - g0) * ease(0.5, 2.4 / p, s.onGas)) : go ** 1.3; glide(s, 'gas', 'gasV', max(0, gas), gas > s.gas ? (w.kick ? 0.1 : 0.22) : 0.12, dt);
      const brake = !stop ? 0 : w.feet ? stop * (clamp(0.5 * p, 0.3, 0.9) + (1 - clamp(0.5 * p, 0.3, 0.9)) * ease(0.1, 0.55, s.onBrake)) : stop ** 1.2; if (brake > s.brake && s.brake < 0.3 * brake) s.brake = 0.3 * brake; /* there at once */ glide(s, 'brake', 'brakeV', brake, brake > s.brake ? 0.1 : 0.12, dt);
      const A = s.gas < 0.01 && !gas ? 0 : clamp(s.gas, 0, 1), B = s.brake < 0.02 && !brake ? 0 : clamp(s.brake, 0, 1); out.gas = back ? B : A; out.brake = back ? A : B; out.hand = !!w.hand; out.park = !!w.park; return out;
    },
  };
  return api;
}
const A = [0, 0], B = [0, 0], C = [0, 0];
/** The road under a car, for the help above: the middle line that runs its way, from the squares of the map (each with `big`: edges with pts and box2). → { h, o, k } or null. */
export function lineOf(list, x, y, h, v = 0, r = 9, o = {}) {
  const ux = cos(h), uy = sin(h); let best = 1e9, E = null, J = 0; for (const big of list) for (const q of big) { const e = q[1] || q, B = e.box2; if (B && (x < B[0] - r || x > B[2] + r || y < B[1] - r || y > B[3] + r)) continue; const P = e.pts; for (let i = 0; i + 3 < P.length; i += 2) { const ax = P[i], ay = P[i + 1], dx = P[i + 2] - ax, dy = P[i + 3] - ay, l2 = dx * dx + dy * dy; if (l2 < 0.25) continue; const t = ((x - ax) * dx + (y - ay) * dy) / l2; if (t < -0.02 || t > 1.02) continue; const l = Math.sqrt(l2), c = abs(dx * ux + dy * uy) / l; if (c < 0.94) continue; const d = abs((x - ax) * dy - (y - ay) * dx) / l + (1 - c) * 60; if (d < best && d < r + 3.6) { best = d; E = P; J = i; } } } if (!E) return null;
  return along(E, J, x, y, h, v, o);
}
/** The same for a line that is known already: point i of P ([x, y, x, y ..]) is where it is nearest. The lines of the map tremble by a few degrees from point to point, most of all at the corners; nobody steers after that. So it looks along two long pieces, one from behind the car to a little ahead and the next one beyond: where the first goes is where the road goes, and how the second turns away from it is the bend. */
export function along(P, i, x, y, h, v, o = {}) {
  const dx = P[i + 2] - P[i], dy = P[i + 3] - P[i + 1], l = Math.hypot(dx, dy) || 1, f = dx * cos(h) + dy * sin(h) < 0 ? -1 : 1, n = P.length, t = clamp(((x - P[i]) * dx + (y - P[i + 1]) * dy) / (l * l), 0, 1), px = P[i] + dx * t, py = P[i + 1] + dy * t;
  /** The point d metres on along the line (behind, if d < 0); where the line ends it goes straight on. */
  const on = (d, q) => { const s = d < 0 ? -f : f; let j = s > 0 ? i + 2 : i, ax = px, ay = py, left = abs(d); for (; j >= 0 && j < n; j += 2 * s) { const bx = P[j], by = P[j + 1], e = Math.hypot(bx - ax, by - ay); if (e >= left) { const m = left / (e || 1); q[0] = ax + (bx - ax) * m; q[1] = ay + (by - ay) * m; return 0; } left -= e; ax = bx; ay = by; } q[0] = ax; q[1] = ay; return left; };
  const near = 7 + abs(v) * 0.35, s1 = on(-7, A), s2 = on(near, B); on(near + 9 + abs(v) * 0.6, C); const a = Math.atan2(B[1] - A[1], B[0] - A[0]); if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 4) { o.h = Math.atan2(dy * f, dx * f); o.k = 0; } else { const b = Math.hypot(C[0] - B[0], C[1] - B[1]), g = b > 4 ? wrap(Math.atan2(C[1] - B[1], C[0] - B[0]) - a) : 0, k = g / (0.5 * (7 + near - s1 - s2 + b)); o.h = wrap(a - k * (near - s2 - 7 + s1) * 0.5) /* there where the car is */; o.k = clamp(k, -0.05, 0.05) * ease(0.001, 0.006, abs(k)); }
  o.o = (y - A[1]) * cos(o.h) - (x - A[0]) * sin(o.h); return o;
}
