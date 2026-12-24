// People in the subway and on buses: they wait on the platforms, get on and off at the open doors, sit and stand in the vehicles close to you.
const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 100003) / 100003; };
export function createRiders({ make, me, low, tunnel, vehicles, inside, moves }) {
  const wait = new Map(), out = [], list = [], cars = new Map(), rnd = Math.random, seen = new Set(); let frame = 0, last = null;
  // ---------------------------------------------------------------- in the vehicles
  const folk = { r: low ? 15 : 27, fill(key, F, x, y, z, c, s, sp, driver) {
    let v = cars.get(key); if (!v) { const h = hash(key); v = { people: [] }; F.forEach((f, i) => { if (f[6] ? !driver : hash(`${key}.${i}`) > 0.6) return; const p = make((h * 7.3 + i * 0.1373) % 1), sit = f[5]; p.f = f; p.move = sit ? (f[6] ? 'sit' : p.r < 0.4 ? 'sitread' : 'sit') : f[4] % 2 === 0 ? 'hold' : p.r < 0.5 ? 'read' : 'stand'; v.people.push(p); }); cars.set(key, v); }
    v.t = frame; const cp = Math.sqrt(1 - sp * sp), a = Math.atan2(s, c); for (const p of v.people) { const [u, w, h, t, , sit] = p.f; p.x = x + c * cp * u - s * w - c * sp * h; p.y = y + s * cp * u + c * w - s * sp * h; p.z = z + sp * u + cp * h; p.heading = a + t; p.near = !sit && Math.hypot(p.x - me.x, p.y - me.y) < 0.42; }
  } };
  // ---------------------------------------------------------------- on the platforms
  function go(p, tx, ty, v, dt, stop = 0.12) { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (d < stop) { p.speed *= 0.8; return true; } p.speed += (v - p.speed) * Math.min(1, dt * 4); const m = Math.min(d, p.speed * dt); p.x += (dx / d) * m; p.y += (dy / d) * m; p.heading = wrap(p.heading + clamp(wrap(Math.atan2(dy, dx) - p.heading), -5 * dt, 5 * dt)); p.move = p.style === 'text' ? 'walk' : p.style; return false; }
  const doorAt = (g, k) => { const c = Math.cos(g.h), s = Math.sin(g.h), v = g.sg * (g.hw + k); return [g.x + g.u * c - v * s, g.y + g.u * s + v * c]; };
  const idle = (p) => (p.r < 0.38 ? 'read' : p.r < 0.6 ? 'cold' : 'stand');
  function platforms(dt) {
    const spots = tunnel.folk, live = new Set(); for (const c of spots) for (const s of c) { live.add(s.id); let p = wait.get(s.id); if (!p) { p = make(hash(s.id)); p.home = s; p.move = idle(p); p.x = s.x; p.y = s.y; p.z = s.z; p.face = s.h + (p.r - 0.5) * 1.6; p.heading = p.face; p.state = 'wait'; p.ph = p.r; wait.set(s.id, p); } }
    for (const k of wait.keys()) if (!live.has(k)) wait.delete(k);
    const S = inside.state, gates = S?.kind === 'plat' ? inside.gates : [], T = inside.track; if (S !== last) { last = S; out.length = 0; seen.clear(); }
    if (S?.kind === 'plat') { // a train has just opened its doors: some get off
      const open = new Set(); for (const g of gates) { const k = `${g.tr.id}/${g.i}/${g.u.toFixed(1)}/${S.i}`; open.add(k); g.key = k; if (seen.has(k)) continue; seen.add(k); if (out.length > (low ? 14 : 46)) continue; const n = rnd() < 0.25 ? 0 : rnd() < 0.6 ? 1 : 2; for (let j = 0; j < n; j++) { const p = make(), [x, y] = doorAt(g, -1); Object.assign(p, { x, y, z: S.z + S.floor, g, state: 'off', delay: 0.4 + j * 0.9 + rnd() * 0.5, v: 1.15 + rnd() * 0.4, side: (rnd() - 0.5) * 1.1, heading: g.h + (g.sg > 0 ? Math.PI / 2 : -Math.PI / 2), move: 'stand' }); out.push(p); } }
      for (const k of seen) if (!open.has(k)) seen.delete(k);
    }
    for (const p of wait.values()) {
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
