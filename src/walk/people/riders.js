// People in the subway and on buses: they wait on the platforms, get on and off at the open doors, sit and stand in the vehicles close to you.
import { POLE } from './rig.js';
import { createMotion } from './motion.js';
import { RAIL, complete } from './moves.js';

const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 100003) / 100003; };
/** Where people stand in a car. Everybody has 0.7 m to the next one: two at a pole, turned so that the right hand closes on it, one with his back to the panel beside the door, in a bus along the rail
 *  under the ceiling. F: the places of the model: along, across, floor, heading, number, sits, drives. */
export function places(F) {
  const side = F.reduce((m, f) => Math.max(m, f[5] && !f[6] ? Math.abs(f[1]) : 0), 0) + 0.24, at = new Map(), S = F.filter((f) => f[5]).map((f) => ({ u: f[0], w: f[1], h: f[2], t: f[3], sit: true, driver: !!f[6] })), free = (q) => S.every((o) => Math.hypot(o.u - q.u, o.w - q.w) > (o.sit ? 0.47 : 0.58)), R0 = Math.hypot(POLE[0], POLE[1]), A0 = Math.atan2(POLE[1], POLE[0]);
  for (const f of F) {
    if (f[5]) continue; const w = f[1], add = (q) => (free(q) ? S.push({ ...q, h: f[2] }) : 0); if (f[4] === 200 || f[4] === 202) { const s = f[4] === 200 ? 1 : -1; add({ u: f[0] + s * 0.12, w: s * (side - 0.62 - RAIL[0]), t: (s * Math.PI) / 2, move: 'rail' }); continue; }
    const off = Math.abs(w - 0.16) < 0.03 ? 0.22 : Math.abs(w + 0.18) < 0.03 ? -0.3 : Math.abs(w - 0.36) < 0.03 ? 0.55 : Math.abs(w + 0.3) < 0.03 ? -0.62 : null; if (off == null) { add({ u: f[0], w, t: f[3], move: 'stand' }); continue; }
    const x = f[0] - off, k = Math.round(x * 10), n = at.get(k) || 0; at.set(k, n + 1);
    if (n < 2) for (let i = 0; i < 6; i++) { const a = 0.75 + ((Math.abs(k) * 0.37) % 0.9) + n * Math.PI + i * 0.5; if (add({ u: x + R0 * Math.cos(a), w: R0 * Math.sin(a), t: wrap(a + Math.PI - A0), move: 'hold', x })) break; }
    else for (let i = 0; i < 4; i++) { const s = (k + i) % 2 ? 1 : -1, d = i < 2 === (k % 3 > 0) ? 1 : -1; if (add({ u: x + d * 0.5, w: s * (side - 0.2), t: -s * (Math.PI / 2) - d * s * 0.35, move: 'lean' })) break; }
  }
  return S;
}
export function createRiders({ make, me, low, tunnel, vehicles, inside, moves }) {
  const wait = new Map(), out = [], list = [], cars = new Map(), rnd = Math.random, seen = new Set(); let frame = 0, last = null;
  // ---------------------------------------------------------------- in the vehicles
  // the floor under them moves: their steps are worked out on it, and it pushes when the car speeds up, brakes, bends and rattles
  const plan = new WeakMap(), floor = () => 0; complete(moves);
  function carry(p, v) { let m = null; const push = [0, 0], mine = { s: {}, phase: p.ph, update(dt, s, out, at) { const q = p.place, c = Math.cos(q.t), n = Math.sin(q.t); s.x = q.u; s.y = q.w; s.z = 0; s.heading = q.t; s.speed = 0; s.ground = floor; push[0] = -(v.a * c + v.b * n); push[1] = v.a * n - v.b * c; s.slide = push; return (m ||= createMotion({ h: p.h, wide: p.wide, seed: p.r * 6, build: p.build || (p.female ? 'f' : 'm'), walk: p.way })).update(dt, s, out, at); } }; Object.defineProperty(p, 'live', { get: () => mine, set(x) { if (!x) m?.reset(); } }); }
  function feel(v, x, y, a) { const now = performance.now() / 1000, d = now - (v.now || 0); if (d < 0.004) return; if (d < 0.3) { const g = (v.x - x) * Math.cos(a) + (v.y - y) * Math.sin(a), s = clamp(-g / d, -40, 40), v0 = v.v || 0, k = Math.min(1, d * 5), turn = wrap(a - v.h) / d; v.v = v0 + (s - v0) * k; v.a += (clamp((v.v - v0) / d, -2.5, 2.5) - v.a) * Math.min(1, d * 6); const r = Math.min(1, Math.abs(v.v) / 9); v.b += (clamp(v.v * turn, -2.5, 2.5) + r * (0.5 * Math.sin(now * 2.3 + v.o) + 0.35 * Math.sin(now * 5.1 + v.o * 2)) - v.b) * k; } else { v.a = v.b = 0; v.v = 0; } v.now = now; v.x = x; v.y = y; v.h = a; }
  const folk = { r: low ? 15 : 27, fill(key, F, x, y, z, c, s, sp, driver) {
    let v = cars.get(key); if (!v) { const o = hash(key), S = plan.get(F) || places(F); plan.set(F, S); v = { people: [], a: 0, b: 0, o: o * 9 }; S.forEach((q, i) => { if (q.driver ? !driver : hash(`${key}.${i}`) > 0.6) return; const p = make((o * 7.3 + i * 0.1373) % 1, q.move === 'hold' || q.move === 'rail' ? (l) => !l.bag : null); p.place = q; p.move = q.sit ? (q.driver ? 'sit' : p.r < 0.4 ? 'sitread' : 'sit') : q.move === 'lean' ? (p.r < 0.6 ? 'read' : 'cold') : q.move; if (q.move === 'rail') p.h = Math.max(p.h, 0.97 + p.r * 0.05); carry(p, v); v.people.push(p); }); cars.set(key, v); }
    v.t = frame; const cp = Math.sqrt(1 - sp * sp), a = Math.atan2(s, c); feel(v, x, y, a); for (const p of v.people) { const q = p.place, k = q.move === 'hold' ? (1 - p.h) * 0.42 : 0, u = q.u + Math.cos(q.t - 0.314) * k, w = q.w + Math.sin(q.t - 0.314) * k; p.x = x + c * cp * u - s * w - c * sp * q.h; p.y = y + s * cp * u + c * w - s * sp * q.h; p.z = z + sp * u + cp * q.h; p.heading = a + q.t; p.near = !q.sit && Math.hypot(p.x - me.x, p.y - me.y) < 0.42; }
  } };
  // ---------------------------------------------------------------- on the platforms
  function go(p, tx, ty, v, dt, stop = 0.12) { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (d < stop) { p.speed *= 0.8; return true; } p.speed += (v - p.speed) * Math.min(1, dt * 4); const m = Math.min(d, p.speed * dt); p.x += (dx / d) * m; p.y += (dy / d) * m; p.heading = wrap(p.heading + clamp(wrap(Math.atan2(dy, dx) - p.heading), -5 * dt, 5 * dt)); p.move = p.style === 'text' ? 'walk' : p.style; return false; }
  const doorAt = (g, k) => { const c = Math.cos(g.h), s = Math.sin(g.h), v = g.sg * (g.hw + k); return [g.x + g.u * c - v * s, g.y + g.u * s + v * c]; };
  const idle = (p) => (p.r < 0.38 ? 'read' : p.r < 0.6 ? 'cold' : p.r < 0.68 ? 'folded' : 'wait'); // most who look at nothing look down the tunnel now and then
  function platforms(dt) {
    const spots = tunnel.folk, live = new Set(); for (const c of spots) for (const s of c) { live.add(s.id); let p = wait.get(s.id); if (!p) { p = make(hash(s.id)); p.home = s; p.move = idle(p); p.x = s.x; p.y = s.y; p.z = s.z; p.face = s.h + (p.r - 0.5) * 1.6; p.heading = p.face; p.state = 'wait'; p.ph = p.r; wait.set(s.id, p); } }
    for (const k of wait.keys()) if (!live.has(k)) wait.delete(k);
    const S = inside.state, gates = S?.kind === 'plat' ? inside.gates : [], T = inside.track; if (S !== last) { last = S; out.length = 0; seen.clear(); }
    if (S?.kind === 'plat') { // a train has just opened its doors: some get off
      const open = new Set(); for (const g of gates) { const k = `${g.tr.id}/${g.i}/${g.u.toFixed(1)}/${S.i}`; open.add(k); g.key = k; if (seen.has(k)) continue; seen.add(k); if (out.length > (low ? 14 : 46)) continue; const n = rnd() < 0.25 ? 0 : rnd() < 0.6 ? 1 : 2; for (let j = 0; j < n; j++) { const p = make(), [x, y] = doorAt(g, -1); Object.assign(p, { x, y, z: S.z + S.floor, g, state: 'off', delay: 0.4 + j * 0.9 + rnd() * 0.5, v: 1.15 + rnd() * 0.4, side: (rnd() - 0.5) * 1.1, heading: g.h + (g.sg > 0 ? Math.PI / 2 : -Math.PI / 2), move: 'stand' }); out.push(p); } }
      for (const k of seen) if (!open.has(k)) seen.delete(k);
    }
    for (const p of wait.values()) {
      if (p.folk) continue; // somebody else tells him what to do for now (src/walk/play/folk)
      if (p.state === 'wait') { p.speed = 0; p.heading = wrap(p.heading + clamp(wrap(p.face - p.heading), -2.5 * dt, 2.5 * dt)); p.move = idle(p); if (gates.length && p.r > 0.16) { let b = null, bd = 13; for (const g of gates) { const [x, y] = doorAt(g, 0.7), d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; b = g; } } if (b) { p.g = b; p.state = 'on'; p.delay = 2 + p.r * 2.5; p.v = 1.1 + p.r * 0.4; } } }
      else if (p.state === 'on') { const g = gates.find((q) => q.key === p.g.key); if (!g) { p.state = 'back'; continue; } if ((p.delay -= dt) > 0) { const [x, y] = doorAt(g, 1.5), a = g.h, e = (p.r > 0.58 ? 1 : -1) * (1 + p.r * 0.6); if (go(p, x + Math.cos(a) * e, y + Math.sin(a) * e, p.v, dt, 0.3)) p.move = 'stand'; } else { const [x, y] = doorAt(g, p.in ? -0.9 : 0.5); if (go(p, x, y, p.v, dt, 0.2)) { if (p.in) { p.state = 'gone'; p.in = false; p.wait = 20 + p.r * 50; } else p.in = true; } } }
      else if (p.state === 'back') { p.in = false; if (go(p, p.home.x, p.home.y, 1.1, dt, 0.3)) p.state = 'wait'; }
      else if ((p.wait -= dt) <= 0 && !gates.length && Math.hypot(p.home.x - me.x, p.home.y - me.y) > 14) { p.x = p.home.x; p.y = p.home.y; p.state = 'wait'; p.heading = p.face; }
    }
    for (let i = out.length - 1; i >= 0; i--) { // off the train, along the platform, up the stairs
      const p = out[i]; if (!T || S?.kind !== 'plat') { out.splice(i, 1); continue; } if ((p.delay -= dt) > 0) continue;
      if (p.state === 'off') { const [x, y] = doorAt(p.g, 1.3); if (go(p, x, y, p.v, dt, 0.25)) { const f = T.frame(S.path, p.x, p.y, S.s, {}); p.s = f.s; p.l = f.l; p.state = 'leave'; const a = p.s - S.at; p.sg = Math.abs(a) < 14 ? (rnd() < 0.5 ? -1 : 1) : Math.sign(a); } continue; }
      const t = T.stairs(p.s), a = p.s - S.at, end = S.at + p.sg * (S.open ? 24.5 : 23.2), mid = t ? t.x : p.l, up = p.up; let ts, tl; if (up) { ts = S.at + p.sg * 30; tl = mid; } else if (Math.abs(p.s - end) > 1.2) { ts = p.s + clamp(end - p.s, -1.6, 1.6); tl = p.l + clamp(T.walk(p.s, p.side) - p.l, -0.6, 0.6); } else { ts = end; tl = mid; if (Math.abs(p.l - mid) < 0.35) { if (S.open || !t) { out.splice(i, 1); continue; } p.up = true; } } void a;
      const w = T.place(S.path, ts, tl), x0 = p.x, y0 = p.y; go(p, w.x, w.y, up ? 0.85 : p.v, dt, 0.02); const f = T.frame(S.path, p.x, p.y, p.s, {}); p.s = f.s; p.l = f.l; if (up) { const k = Math.abs(p.s - S.at) - 23.9; p.z = S.z + S.floor + Math.max(0, k) * 0.583; if (k > 3.8) { out.splice(i, 1); continue; } } p.stuck = Math.hypot(p.x - x0, p.y - y0) < 0.1 * dt ? (p.stuck || 0) + dt : 0; if (p.stuck > 3) out.splice(i, 1);
    }
  }
  return {
    list, wait, out, cars, folk, set on(v) { vehicles.setFolk(v ? folk : null); tunnel.stations.simple(!v); if (!v) { cars.clear(); wait.clear(); out.length = 0; } },
    update(dt) { frame++; if (tunnel.group.visible) platforms(dt); if (frame % 60 === 0) for (const [k, v] of cars) if (v.t < frame - 240) cars.delete(k); },
    /** After the vehicles have been placed: everybody who can be seen now. */
    gather() { list.length = 0; if (tunnel.group.visible) { for (const p of wait.values()) if (p.state !== 'gone') list.push(p); for (const p of out) list.push(p); } for (const v of cars.values()) if (v.t === frame) for (const p of v.people) if (!p.near) list.push(p); return list; }, moves,
  };
}
