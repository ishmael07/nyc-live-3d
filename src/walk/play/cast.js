// People with a part to play: shopkeepers, drivers who get out, officers, whoever gives you a job. They look and move like everybody else (src/walk/people), only that somebody tells them what to do.
const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export function createCast({ people, streets, me, ui }) {
  const list = [], q = [0, 0]; people.others.push(list);
  /** To and fro did not help: he keeps to the wall and goes along it, round its corners, till the way is free and he is nearer than ever; after a while the other way, twice as far. n: the way out of the wall, null: he does not touch it. */
  function along(g, n, a0, d, dt) { if (n !== null) g.dir = n + g.side * 1.9; /* a little into it */ else { g.dir += g.side * 3 * dt; if (d < g.best - 0.5 && Math.abs(wrap(g.dir - a0)) < 0.3) g.wall = 0; } if (g.wall && (g.wall -= dt) <= 0) g.wall = 0; if (!g.wall) { g.bend = 0; g.turns = 3; } }
  function step(p, dt) {
    const g = p.goal; if (!g) { p.speed = 0; return; } const tx = g.of ? g.of.x : g.x, ty = g.of ? g.of.y : g.y, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (d <= g.near) { p.speed = 0; p.move = p.rest; if (!g.of) { p.goal = null; if (g.face != null) p.turnTo = g.face; g.done?.(true); } return; }
    // round what stands in the way: straight on, or a little to one side for as long as that is blocked
    const v = g.run ? 4.2 : 1.35, a0 = Math.atan2(dy, dx); if (g.bend) { g.hold -= dt; if (g.hold <= 0) g.bend = 0; } const a = g.wall ? g.dir : a0 + (g.bend || 0), e = wrap(a - p.heading); p.heading = wrap(p.heading + Math.max(-7 * dt, Math.min(7 * dt, e))); const s = v * Math.max(0.15, Math.cos(e)) * dt; q[0] = p.x + Math.cos(p.heading) * s; q[1] = p.y + Math.sin(p.heading) * s; const wx = q[0], wy = q[1], L = p.street ? streets.levels : null, on = L?.at(p.x, p.y, p.z); /* on a raised road or in a tunnel its barriers hold him, not the houses of the street */ if (on && Math.abs(on.z) > 0.3) L.keep(q, 0.26, p.z); else if (p.street) streets.collide(q, 0.26);
    const hit = Math.hypot(q[0] - wx, q[1] - wy); if (g.wall) along(g, hit > s * 0.1 ? Math.atan2(q[1] - wy, q[0] - wx) : null, a0, d, dt); else if (hit > s * 0.5 && !g.bend) { if (d < (g.best ?? 1e9) - 1.5) { g.best = d; g.turns = 0; } if (!g.of && ++g.turns > 3) { const n = Math.atan2(q[1] - wy, q[0] - wx); g.side = g.long ? -g.side : Math.cos(n + Math.PI / 2 - a0) > 0 ? 1 : -1; g.wall = g.long = (g.long || 6) * 2; g.dir = n + (g.side * Math.PI) / 2; } else { g.side = -(g.side || (p.r < 0.5 ? 1 : -1)); g.bend = g.side * 1.1; g.hold = 0.9; } } const moved = Math.hypot(q[0] - p.x, q[1] - p.y); g.t += dt; if (moved < s * 0.2) g.stuck = (g.stuck || 0) + dt; else g.stuck = 0; p.x = q[0]; p.y = q[1]; if (p.street) { const f = L?.at(p.x, p.y, p.z); p.z = f && Math.abs(f.z) > 0.02 ? f.z : streets.height(p.x, p.y, p.z); } p.speed += (moved / Math.max(dt, 1e-3) - p.speed) * Math.min(1, dt * 8); p.move = g.run ? 'run' : p.style;
    if (g.stuck > 3 && !g.of) { p.goal = null; p.speed = 0; p.move = p.rest; g.done?.(false); }
  }
  return {
    list,
    /** A person. o: { x, y, z, heading, move: what they do while they stand ('stand', 'talk', 'work', 'sit' ... see KINDS in people/index.js), seed: always the same person, look(l): which looks fit, name, street: false inside a room }
     * Afterwards: p.goal = p.go(x, y, { run, near, face }) -> Promise<arrived>, p.follow(thing, { run, near }), p.stop(), p.turn(angle or thing), p.say(text), p.remove(). Everything else (x, y, z, heading, move, speed, pitch) may be set directly. */
    add(o) {
      const p = people.make(o.seed, o.look, o.street === false); Object.assign(p, { v: 0, gone: 0, leave: false, on: true, seed: o.seed ?? p.r, rest: o.move || 'stand', street: true, z: 0.15, goal: null, turnTo: null, name: '' }, o, { look: p.look, seed: o.seed ?? p.r }); p.move = p.rest;
      p.go = (x, y, g = {}) => new Promise((done) => { p.goal?.done?.(false); p.goal = { x, y, near: 0.25, t: 0, ...g, done }; }); p.follow = (of, g = {}) => { p.goal = { of, near: 1.6, t: 0, ...g }; }; p.stop = () => { const g = p.goal; p.goal = null; p.move = p.rest; p.speed = 0; g?.done?.(false); };
      p.turn = (to) => { p.turnTo = typeof to === 'number' ? to : Math.atan2(to.y - p.y, to.x - p.x); }; p.say = (text, ms) => ui.say(p.name, text, ms, p); p.remove = () => { p.leave = true; }; list.push(p); return p;
    },
    update(dt) {
      let n = 0; for (const p of list) {
        if (p.leave && (p.gone >= 1 || Math.hypot(p.x - me.x, p.y - me.y) > 60)) { p.dead = true; p.goal?.done?.(false); continue; } list[n++] = p; p.d = Math.hypot(p.x - me.x, p.y - me.y); if (p.held) continue; if (p.goal) step(p, dt); else if (p.turnTo != null) { const e = wrap(p.turnTo - p.heading), k = 5 * dt; if (Math.abs(e) < k) { p.heading = p.turnTo; p.turnTo = null; } else p.heading = wrap(p.heading + Math.sign(e) * k); }
      } list.length = n;
    },
    near(x, y, r = 2, ok = null) { let b = null, bd = r; for (const p of list) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd && !p.leave && (!ok || ok(p))) { bd = d; b = p; } } return b; },
    clear() { for (const p of list) { p.dead = true; p.goal?.done?.(false); } list.length = 0; },
  };
}
