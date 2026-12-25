// Cars in the real street: each step moves one, keeps it out of walls, posts, water, parked and moving cars, buses, and tells what was hit and how hard.
// Whatever is hit leaves the traffic and becomes a thing with a mass that slides until it lies still. No drawing in here.
import { body, drive, STEP, slick, COAST } from './physics.js';
import { walls, cars, person, hurt, hull, loose as wayOut, overlap } from './crash.js';
const { min, max, abs, hypot, cos, sin, sign, ceil } = Math, clamp = (x, a, b) => max(a, min(b, x));

/** Where the sheet gives in: up to seven places per car, metres in its own frame, k: how deep 0..1. And which lamps are gone: front left, front right, back left, back right. */
export function mark(c, side, k, speed) {
  if (speed < 3.2) { c.scars = (c.scars || 0) + (speed > 1.2 || (c.scarT || 0) > 30 ? 1 : 0); c.scarT = ((c.scarT || 0) + 1) % 32; return; } const dx = k.x - c.x, dy = k.y - c.y, cs = cos(c.h), sn = sin(c.h), u = dx * cs + dy * sn, v = dy * cs - dx * sn, nx = side === 0 ? -1 : side === 2 ? 1 : 0, ny = side === 1 ? -1 : side === 3 ? 1 : 0, q = clamp((speed - 2.4) / 17, 0.06, 1), H = (c.hits ||= []), old = H.find((h) => hypot(h.u - u, h.v - v) < 0.55 && h.nx === nx); if (old) old.k = min(1, old.k + q * 0.6); else if (H.length < 7) H.push({ u, v, nx, ny, k: q }); c.scars = (c.scars || 0) + 1;
  if (speed > 5.5 && (side === 0 || side === 2 || abs(u) > (c.len || c.l) * 0.38)) { const l = (c.lost ||= [0, 0, 0, 0]), at = u > 0 ? 0 : 2; if (v > -0.3 || speed > 17) l[at] = 1; if (v < 0.3 || speed > 17) l[at + 1] = 1; }
}
const SAT = { gas: 0, brake: 0.8, steer: 0 };
export function createSim({ streets, traffic, solids = null, icons = null, folks = () => [], weather = null, on = {} }) {
  const loose = new Set(), slope = [0, 0], near = [], boxes = [], out = { with: '', a: null, b: null, speed: 0, x: 0, y: 0, nx: 0, ny: 0, rub: 0, side: 0, lost: 0 }, W = { slick: 1, ground: null, height: null };
  /** The river: nobody drives into it, and no further than the ground is there. */
  function shore(q, r) { let d = streets.dry(q[0], q[1], slope); if (d >= r || d < -8) return false; let hit = false; for (let k = 0; k < 3 && d < r; k++) { const l = hypot(slope[0], slope[1]); if (l < 1e-3) break; q[0] += (slope[0] / l) * (r - d); q[1] += (slope[1] / l) * (r - d); hit = true; d = streets.dry(q[0], q[1], slope); } return hit; }
  const touch = (q, r) => { const a = streets.collide(q, r, boxes.length ? boxes : null), b = solids?.collide(q, r), c = icons?.collide(q, r); return shore(q, r * 0.7) || a || b || c || false; };
  const grounds = (x, y) => (streets.kerb(x, y) < 0 ? 'road' : streets.lawn(x, y) ? 'grass' : 'walk'); W.ground = grounds; W.height = (x, y) => streets.height(x, y);
  const boxesAt = (x, y) => { boxes.length = 0; const o = solids?.near?.(x, y); if (o) for (const b of o) boxes.push(b); };
  /** All cars and buses within r metres, without c itself. */
  function around(c, r, o = near) {
    o.length = 0; const X = c.x, Y = c.y, far = (q) => q.x - X > r || X - q.x > r || q.y - Y > r || Y - q.y > r; for (const q of traffic.cars) if (q !== c && !q.gone && !far(q)) o.push(q); for (const L of traffic.parked.values()) for (const q of L) if (!q.off && !far(q)) o.push(q); for (const q of traffic.extra) if (q !== c && !q.off && !q.gone && !far(q)) o.push(q); for (const q of traffic.buses) if (!far(q)) { q.fixed = true; o.push(q); } return o;
  }
  const tell = (a, b, kind, k, side, lost) => { out.with = kind; out.a = a; out.b = b; out.speed = k.speed; out.x = k.x; out.y = k.y; out.nx = k.nx; out.ny = k.ny; out.rub = k.rub; out.side = side; out.lost = lost; on.hit?.(out); };
  /** Takes a car out of the traffic, so that it can be pushed. */
  function free(o) { const n = traffic.take(o); body(n); n.loose = true; n.sat = !!n.driven; n.still = 0; loose.add(n); return n; }
  const pushed = (q) => { if (q.loose) { loose.add(q); q.still = q.rest = 0; q.asleep = false; } };
  /** One frame of one car. i: gas, brake, steer, hand. o.people: does it meet people? */
  function move(c, i, dt, o = {}) {
    const b = body(c), v = hypot(b.vx, b.vy), n = max(1, Math.round(dt / STEP), ceil((v * dt) / 0.25)), h = dt / n; W.slick = slick(weather?.() || null); c.z ??= 0; const half = (c.len || c.l) / 2; boxesAt(c.x, c.y); around(c, half + 9 + v * dt); c.rub = 0;
    for (let s = 0; s < n; s++) {
      drive(c, i, h, W); const w = walls(c, touch); if (w) { c.rub = max(c.rub, w.rub); if (w.speed > 0.7) { const d = hurt(c, w, b.K.tough); mark(c, d.side, w, w.speed); tell(c, null, 'wall', w, d.side, d.lost); } else if (w.rub > 2) { const d = hurt(c, w, b.K.tough); mark(c, d.side, w, 0); } }
      for (let q = 0; q < near.length; q++) {
        let t = near[q]; const dx = t.x - c.x, dy = t.y - c.y; if (dx * dx + dy * dy > 90 || !overlap(c, t)) continue; if (!t.fixed && !t.b && !traffic.extra.includes(t)) near[q] = t = free(t); const fixed = !!t.fixed, k = cars(c, t, fixed); if (!k) continue; pushed(t); c.rub = max(c.rub, k.rub * 0.8); if (k.speed <= 0.4) continue;
        const mb = fixed ? 9e3 : t.b.m, sa = k.speed, ma = b.m, sx = k.x, sy = k.y, fa = min(1.35, (2 * mb) / (ma + mb)), fb = min(1.35, (2 * ma) / (ma + mb)); k.speed = sa * fa * 0.8; const d = hurt(c, k, b.K.tough); mark(c, d.side, k, k.speed); let lostB = 0; if (!fixed) { k.speed = sa * fb * 0.8; const e = hurt(t, k, t.b.K.tough); mark(t, e.side, k, k.speed); lostB = e.lost; } k.speed = sa; k.x = sx; k.y = sy; out.lostB = lostB; tell(c, t, fixed ? 'bus' : 'car', k, d.side, d.lost);
      }
    }
    if (o.people && (v > 0.8 || abs(b.yr) > 0.5)) for (const L of folks()) for (const p of L) { const dx = p.x - c.x, dy = p.y - c.y; if (dx > 5 || dx < -5 || dy > 5 || dy < -5 || p.leave || p.held) continue; const s = person(c, p); if (s <= 0) continue; const now = o.now || 0; if (s > 0.9 && now - (p.carT || -9e9) > 1400) { p.carT = now; const f = 1 - min(0.12, 80 / b.m); b.vx *= f; b.vy *= f; on.person?.(c, p, s); } }
    return c;
  }
  /** Is there room for the car at this place? */
  const room = (c) => (x, y, h) => { const q = { x, y, h, len: (c.len || c.l) + 0.3, w: c.w + 0.3 }, H = hull(c), cs = cos(h), sn = sin(h), p = [0, 0]; if (streets.kerb(x, y) > 2.5 || streets.dry(x, y) < 1.5) return false; boxesAt(x, y); for (let k = 0; k < H.length; k += 3) { p[0] = x + H[k] * cs - H[k + 1] * sn; p[1] = y + H[k] * sn + H[k + 1] * cs; if (touch(p, H[k + 2])) return false; } for (const o of around(c, 26, [])) if (overlap(q, o)) return false; return true; };
  const api = {
    loose, move, around, touch, free, room, ground: grounds, W,
    /** Pushes a point out of walls and posts wherever it is. */
    push(q, r) { boxesAt(q[0], q[1]); return touch(q, r); },
    /** Wedged in: lifts it to the nearest place with room, towards the roadway. */
    rescue(c) { const g = [0, 0], k = streets.kerb(c.x, c.y, g), to = k > -0.5 && hypot(g[0], g[1]) > 1e-3 ? Math.atan2(-g[1], -g[0]) : null, p = wayOut(c, room(c), to); if (!p) return false; const b = body(c); [c.x, c.y, c.h] = p; b.vx = b.vy = b.yr = 0; c.v = 0; return true; },
    /** What was hit slides on, comes to rest and sleeps. P: the player, to forget what is far away. */
    update(dt, P, most = 24) {
      let n = 0; for (const c of loose) {
        const d = hypot(c.x - P.x, c.y - P.y); n++; if (c.gone || c.mine || !traffic.extra.includes(c)) { loose.delete(c); continue; } if (c.bot || c.kept) continue; if (d > 190 || (n > most && d > 60)) { api.remove(c); continue; }
        if (c.asleep) { c.rest = (c.rest || 0) + dt; continue; } const b = body(c); if (hypot(b.vx, b.vy) < 0.07 && abs(b.yr) < 0.06) { c.still += dt; if (c.still > 0.5) { c.asleep = true; b.vx = b.vy = b.yr = 0; c.v = 0; c.brake = 0; } } else c.still = 0; if (c.still < 0.5) { SAT.brake = hypot(b.vx, b.vy) > 1.8 ? 0.8 : 0.16; move(c, c.sat ? SAT : COAST, dt); } /* a foot on the brake while it slides; after that it can be shoved aside */ if (b.back) { b.back = false; }
      }
    },
    remove(c) { loose.delete(c); c.gone = true; c.off = true; const i = traffic.extra.indexOf(c); if (i >= 0) traffic.extra.splice(i, 1); if (traffic.mine === c) traffic.mine = null; },
    clear() { for (const c of [...traffic.extra]) if (c.b || c.loose) api.remove(c); loose.clear(); },
  };
  return api;
}
