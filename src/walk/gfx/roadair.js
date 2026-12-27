// What the traffic near by does to the air: on a wet road a grey veil of drops behind the wheels, in the cold white vapour from the tailpipes of whoever waits or creeps along. One pool of balls (gfx/steam.js), one draw call.
// It only reads where the cars are (traffic.js: cars, extra, buses) and keeps nothing about them but when each of them gives the next ball.
import { createBalls } from './steam.js';
import { wind } from './wind.js';
import { modelOf } from '../cars/kinds.js';

const { min, max, cos, sin, hypot, sqrt } = Math, clamp = (x) => max(0, min(1, x));
/** How much water a wheel throws up, 0 to 1. v: m/s, wet: how wet the road is. Below 20 km/h there is none. */
export const thrown = (v, wet) => clamp((Math.abs(v) - 5.5) / 9) ** 0.7 * clamp((wet - 0.35) / 0.4);
/** How much of the vapour of an engine one sees, 0 to 1. c: degrees Celsius. */
export const vapour = (c) => clamp((8 - c) / 12);
export function createRoadAir({ low, traffic, view }) {
  const N = low ? 30 : 120, FAR = low ? 16 : 32, SCREENS = low ? 0.12 : 0.5, B = createBalls({ n: N, low, order: 9 }), P = Array.from({ length: N }, () => ({ t: 1, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, grow: 0, a: 0, from: 0, own: 0 })), next = new WeakMap(), air = [0, 0]; let at = 0, live = 0;
  const give = (x, y, z, vx, vy, vz, T, r, grow, a, from) => { const p = P[at]; at = (at + 1) % N; p.t = 0; p.T = T; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = r; p.grow = grow; p.a = a; p.from = from; p.own = Math.random(); live = max(live, T); };
  function car(c, l, w, t, dt, wet, cold, cam) {
    const v = c.v || 0, d = hypot(c.x - cam.x, c.y - cam.y); if (d > FAR || (c.z || 0) < -1.5 || c.off === true /* a number: how far beside the middle of its lane a car drives */ || c.gone || c.b?.air > 0.1) return; const k = thrown(v, wet), slow = clamp(1 - Math.abs(v) / 2.4) /* whoever drives on leaves his vapour behind in single puffs, like a string of cotton balls: the air tears them up at once */, go = slow > 0.05 && cold > 0.03; if (k < 0.03 && !go) return;
    let due = next.get(c); if (due === undefined || due < t - 1) due = t + Math.random() * 0.3; if (due > t) { next.set(c, due); return; } const cs = cos(c.h), sn = sin(c.h), z = c.z || 0, r = Math.random, fade = clamp((FAR - d) / 6);
    if (k >= 0.03) { const s = r() < 0.5 ? -1 : 1, f = -l * (r() < 0.75 ? 0.36 : -0.24), o = s * (w * 0.5 - 0.12); give(c.x + cs * f - sn * o, c.y + sn * f + cs * o, z + 0.16, cs * v * 0.22 - sn * s * r() * 0.35, sn * v * 0.22 + cs * s * r() * 0.35, 0.35 + r() * 0.6 * k, 0.6 + r() * 0.4, 0.13, 0.42 + 0.5 * k, 0.15 * k * fade, 0.24); /* a thin low veil that stays behind, no smoke */ due = t + 0.042 / (0.4 + k); }
    else if (c.t !== undefined && modelOf(c.t, c.no) === 'tesla') due = t + 9; // no engine, no vapour
    else { const s = (c.no || 0) & 1 ? -1 : 1; give(c.x - cs * (l * 0.5 + 0.05) - sn * s * w * 0.3, c.y - sn * (l * 0.5 + 0.05) + cs * s * w * 0.3, z + 0.3, cs * (v * 0.6 - 0.55), sn * (v * 0.6 - 0.55), 0.10 + 0.25 * r(), 1.2 + 0.8 * cold, 0.10, 0.44 + 0.30 * cold, (0.05 + 0.09 * cold) * slow * fade, 0.20); due = t + 0.10 + r() * 0.05; }
    next.set(c, due);
  }
  return {
    group: B.mesh, pool: P,
    update({ t, dt, eye, camera }, inside) {
      const w = view.weather, wet = w.wet * (1 - min(1, w.white * 0.6)), cold = vapour(w.temp ?? 12); if (inside) { B.mesh.visible = false; return; }
      if (dt > 0 && (wet > 0.35 || cold > 0.03)) { for (const c of traffic.cars) car(c, c.len || c.l, c.w, t, dt, wet, cold, eye); for (const c of traffic.extra) car(c, c.len || c.l, c.w, t, dt, wet, cold, eye); for (const c of traffic.buses || []) car(c, 12.2, 2.55, t, dt, wet, cold, eye); }
      if (live <= 0) { B.mesh.visible = false; return; } live -= dt; wind.at(eye.x, eye.y, air); const e = camera.projectionMatrix.elements, q = e[0] * e[5], f = 1 - Math.exp(-dt * 2.6); let left = SCREENS;
      for (let i = 1; i <= N; i++) { const p = P[(at - i + N) % N]; if (p.t >= p.T) continue; p.t += dt; const u = min(1, p.t / p.T); p.vx += (air[0] * 0.5 - p.vx) * f; p.vy += (air[1] * 0.5 - p.vy) * f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.from > 0.05) p.vz -= 2.2 * dt; const s = p.r + p.grow * sqrt(u), d = max(1.5, hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z)); if ((left -= (q * s * s) / (d * d)) < 0) continue; B.put(p.x, p.y, max(p.z, s * 0.3), s, p.a * min(1, u * 8) * (1 - u), p.from + 0.42 * u, 1, p.own); }
      B.done();
    },
    dispose() { B.dispose(); },
  };
}
