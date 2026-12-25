// Police cars, ambulances and fire engines follow the road by our own rule (road.js), without weight. Where the driving part is there, they can be rammed and pushed all the same: whoever is hit goes over to its physics for a moment, comes to rest, and finds his way again.
import { AMBULANCE, ENGINE } from './bodies.js';
const { hypot, cos, sin, min, max } = Math, HEAVY = { [AMBULANCE]: 5200, [ENGINE]: 15500 }, NAME = { [AMBULANCE]: 'ambulance', [ENGINE]: 'fire engine' };

export function createShunt(G) {
  const sim = () => G.play.drive?.sim; let named = null;
  /** Ours again. */
  function take(c, b) { const S = sim(); S?.loose?.delete(c); c.loose = c.kept = true; c.sat = false; c.shunt = 0; b.off = false; b.W = null; b.re = 0; b.px = undefined; b.idle = 3; b.v = max(0, min(14, c.v || 0)); if (c.b) { c.b.vx = c.sx = cos(c.h) * b.v; c.b.vy = c.sy = sin(c.h) * b.v; c.b.yr = 0; } }
  return {
    take,
    /** Every frame. b: who drives it (roads.bot), or null: it stands, and whoever hits it moves it. busy: somebody sits in it, so nobody else can get in. */
    tick(c, b, dt, busy = false) {
      c.busy = busy; const S = sim(); if (!S?.loose) return; const D = G.play.drive; if (named !== D) { named = D; if (D.NAMES) for (const t in NAME) D.NAMES[t] ??= NAME[t]; }
      c.loose = true; c.sat = false; c.locked ??= false; if (!b) { if (c.kept) { c.kept = false; c.asleep = !(c.shunt > 0); c.shunt = 0; } } const q = c.b; if (!q) { if (b) c.kept = true; return; } // nobody has touched it yet
      const m = HEAVY[c.t]; if (m && q.m !== m) { q.i *= m / q.m; q.m = m; } if (!b) return;
      if (c.shunt > 0) { c.shunt -= dt; if (c.shunt <= 0 || (c.shunt < 1.5 && hypot(q.vx, q.vy) < 0.8)) take(c, b); return; } if (b.off) return; c.kept = true;
      if (c.sx !== undefined && hypot(q.vx - c.sx, q.vy - c.sy) > 1.1) { c.shunt = 2.4; c.sx = undefined; b.off = true; c.kept = false; c.asleep = false; c.still = 0; S.loose.add(c); return; } q.vx = c.sx = cos(c.h) * b.v; q.vy = c.sy = sin(c.h) * b.v; q.yr = 0;
    },
  };
}
