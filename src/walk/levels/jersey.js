// The Holland and the Lincoln Tunnel lead to New Jersey, and there the city of this map ends. Whoever drives past the state line sees the light of the far mouth, it gets dark for a moment, and he comes back through the tube of the other direction, as far from the mouth as he was.
import { TUBE, mouth } from './net.js';
import { settle } from '../play/car/physics.js';
const { hypot, cos, sin, atan2, abs, max } = Math, WEST = { 2: -2000, 3: -3000 }, NEAR = 170; // west of this x (metres, src/geo.js) lies the New Jersey half
/** The place a car goes on at when it reaches the far mouth: { x, y, z, h, key } or null. r: what levels.at says about where it is, way: 1 along the edge, -1 against it. */
export function back(edges, r, way) {
  const e = r?.e, w = WEST[e?.tag]; if (!w || r.kind !== TUBE || (e.x[r.k] ?? 0) > w) return null; const d = mouth(e, r.k, r.s); if (d > NEAR || d < 20) return null; // does he go towards the mouth?
  const n = e.x.length - 1, i = way > 0 ? n : 0, out = max(0, r.s + way * 12), k2 = atEdge(e, Math.min(e.len, out)); if (mouth(e, k2, Math.min(e.len, out)) >= d || e.x[i] > w) return null; let best = null;
  for (const q of edges) { if (q.tag !== e.tag || q.ghost || !q.far || q.x0 > w) continue; for (const dir of q.one ? [1] : [1, -1]) { if (q === e && dir === way) continue; for (let k = 0; k < q.f.length; k++) { if ((q.f[k] & 7) !== TUBE) continue; const a = q.far[k], b = q.far[k + 1]; if (dir > 0 ? !(a <= d && b > d) : !(b <= d && a > d)) continue; const t = (d - a) / (b - a), l = q.s[k + 1] - q.s[k] || 1, ux = ((q.x[k + 1] - q.x[k]) / l) * dir, uy = ((q.y[k + 1] - q.y[k]) / l) * dir; if (ux < 0.1) continue; /* towards the city */ const o = q.lanes > 1 ? -q.w / 4 : 0, x = q.x[k] + (q.x[k + 1] - q.x[k]) * t - uy * o, y = q.y[k] + (q.y[k + 1] - q.y[k]) * t + ux * o, score = hypot(x - e.x[r.k], y - e.y[r.k]) + (q === e ? 200 : 0); if (!best || score < best.score) best = { x, y, z: q.z[k] + (q.z[k + 1] - q.z[k]) * t, h: atan2(uy, ux), key: q.i, score }; } } }
  return best;
}
const atEdge = (e, s) => { let k = 0; while (k < e.f.length - 1 && e.s[k + 1] < s) k++; return k; };
/** The short dark cut. car(): the car the player sits in, or null. */
export function createTurn({ me, net, car, view = null }) {
  let veil = null, T = 0, to = null; const say = 'New Jersey. The map ends here, so you turn round.';
  function show(on) { if (typeof document === 'undefined' || !document.body) return; if (!veil) { veil = document.createElement('div'); veil.setAttribute('role', 'status'); veil.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000;color:#cfcfca;font:500 15px/1.4 Inter,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;opacity:0;transition:opacity .3s;pointer-events:none'; document.body.append(veil); } veil.textContent = say; veil.style.opacity = on ? '1' : '0'; }
  return {
    get busy() { return T > 0; },
    update(dt, r) {
      if (T > 0) { T -= dt; if (to && T < 0.75) { const c = car(), p = to; to = null; if (c) { const v = max(6, hypot(c.b?.vx || 0, c.b?.vy || 0)); c.x = p.x; c.y = p.y; c.z = p.z; c.h = p.h; c.lv = p.key; if (c.safe) c.safe.on = false; if (c.b) { settle(c, p.z); c.b.vx = cos(p.h) * v; c.b.vy = sin(p.h) * v; c.b.yr = c.b.vz = 0; } } me.x = p.x; me.y = p.y; me.z = p.z; me.heading = me.yaw = p.h; view?.snap?.(); } if (T <= 0.3) show(false); return; }
      if (!r) return; const c = car(), h = c ? c.h : me.heading, v = c ? hypot(c.b?.vx || 0, c.b?.vy || 0) : me.speed || 0; if (v < 0.5) return; const a = cos(h) * r.ux + sin(h) * r.uy; if (abs(a) < 0.4) return; const p = back(net().edges, r, a > 0 ? 1 : -1); if (p) { to = p; T = 1.15; show(true); }
    },
    dispose() { veil?.remove(); veil = null; },
  };
}
