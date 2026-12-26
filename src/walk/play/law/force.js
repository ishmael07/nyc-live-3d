// The police in the street: pairs who walk their beat, cars that stand at corners, and what all of them do when somebody is wanted: look, follow, get out, run, block the road, give up.
// No guns. They talk, run, grab, block and box in. What counts as a crime and how long they remember is in heat.js; how a car finds its way in road.js.
import { onDuty } from './uniform.js';
import { OFFICERS, LINES, pick } from './lines.js';
import { heat as busy } from '../../people/places.js';
const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), { hypot, atan2, cos, sin, abs } = Math;
/** How many cars come for how many stars, how fast they drive (m/s), and where each of them wants to be: metres before (+) or behind (-) you. */
export const CARS = [0, 1, 2, 3, 4, 5], CARS_LOW = [0, 1, 1, 2, 2, 3], SPEED = [9, 13, 15.5, 17.5, 19, 20.5], SLOT = [-7, 7.5, -13, 15, -19], POLICE = 8;

/** G: { play, streets, traffic, roads, heat, me, low, rnd, night(), hidden(): below the street or indoors, talk(cop), pilot(car, plan) -> { stop() } }. */
export function createForce(G) {
  const { play, streets, traffic, roads, heat, me, low, rnd } = G, units = [], cops = [], q = [0, 0], prey = { x: 0, y: 0, h: 0, v: 0, len: 0.6, w: 0.6, foot: true }, MAXC = low ? 4 : 8, WANT = low ? CARS_LOW : CARS;
  let next = 3, blockT = 9, seen = false, by = null, peopleT = 0.5, radioT = 8, first = true, stands = 0, sayT = 0;
  const visible = (x, y) => { const dx = x - me.x, dy = y - me.y, d = hypot(dx, dy); if (d < 16) return true; if (d > 240) return false; if (abs(wrap(atan2(dy, dx) - me.yaw)) > 1.0) return false; return streets.clear(me.x, me.y, x, y) > 0.9; };
  const say = (c, L, ms) => { if (sayT > 0 || c.d > 26) return; sayT = 2.6; c.p.say(pick(L, rnd), ms); };

  // ---------------------------------------------------------------- officers on foot
  function addCop(x, y, h, o = {}) {
    if (cops.length >= MAXC) return null; const p = play.cast.add({ x, y, z: o.z ?? streets.height(x, y), heading: h, look: onDuty('police', o.female ?? rnd() < 0.3), seed: rnd(), name: `Officer ${pick(OFFICERS, rnd)}`, move: 'stand', street: o.street ?? true, under: !!o.under }); p.duty = 'police'; p.police = true;
    const c = { p, role: 'beat', unit: null, state: 'idle', t: 0, d: hypot(me.x - x, me.y - y), sees: false, eye: rnd() * 0.2, reel: 0, wait: 2 + rnd() * 6, lead: null, door: { x, y }, ...o }; cops.push(c); return c;
  }
  const looks = (x, y, h, reach, wide) => { const dx = me.x - x, dy = me.y - y, d = hypot(dx, dy); if (d > reach || (d > 5.5 && abs(wrap(atan2(dy, dx) - h)) > wide)) return false; return streets.clear(x, y, me.x, me.y) > 0.55; };
  const follow = (c, of, run, near) => { const g = c.p.goal; if (g?.of === of && g.run === run && g.near === near) return; c.p.follow(of, { run, near }); };
  /** Nobody runs through cars: out of the side of it, and on along it towards where he wants to be. */
  function aroundCars(p, dt, over = 0) {
    for (const o of traffic.near) { const dx = p.x - o.x, dy = p.y - o.y; if (dx * dx + dy * dy > 30) continue; const c = cos(o.h), s = sin(o.h), f = dx * c + dy * s, l = -dx * s + dy * c, L = (o.len || o.l || 4.8) / 2 + 0.28, W = o.w / 2 + 0.28; if (abs(f) >= L || abs(l) >= W) continue; if (over > 0) return abs(f) < L * 0.42 && o.w > 1.2 ? (o.h2 || 1.38) : 0.92; const g = p.goal?.of || p.goal; if (W - abs(l) < L - abs(f)) { const e = (l < 0 ? -1 : 1) * W, tf = g ? (g.x - o.x) * c + (g.y - o.y) * s : 0, tl = g ? -(g.x - o.x) * s + (g.y - o.y) * c : e, on = g && tl * e < 0 ? (abs(tf) > L ? Math.sign(tf) : f < 0 ? -1 : 1) * 3.4 * dt : 0; p.x = o.x + c * (f + on) - s * e; p.y = o.y + s * (f + on) + c * e; } else { const e = (f < 0 ? -1 : 1) * L, tl = g ? -(g.x - o.x) * s + (g.y - o.y) * c : 0, on = g ? Math.sign(tl - l) * 2.2 * dt : 0; p.x = o.x + c * e - s * (l + on); p.y = o.y + s * e + c * (l + on); } }
    return 0;
  }
  /** Whoever gets no nearer to the door tries the other side of the car, and if cars stand all around, goes over them. */
  function nearer(c, dt) {
    const p = c.p, d = hypot(c.door.x - p.x, c.door.y - p.y); if (c.over > 0) c.over -= dt; if (p.goal?.of === c.door && d > 0.9) { if ((c.try = (c.try || 0) + dt) > 1.1) { if ((c.was ?? 99) - d < 0.7) { c.tries = (c.tries || 0) + 1; if (c.tries % 2) c.flip = !c.flip; else c.over = 2.6; } else c.tries = 0; c.was = d; c.try = 0; } } else { c.try = 0; c.was = 99; }
    const h = aroundCars(p, dt, c.over || 0); if (h || c.hop > 0.01) { c.hop = (c.hop || 0) + (h - (c.hop || 0)) * Math.min(1, dt * 9); if (p.street) p.z = streets.height(p.x, p.y) + c.hop; }
  }

  /** A place on the sidewalk beside a street: side 1 left, -1 right of the drawn line. */
  function walkway(e, side, u) { const P = traffic.roads.at(e, 1, 0, u), x = P[0], y = P[1], nx = -sin(P[2]) * side, ny = cos(P[2]) * side; for (let o = e.w / 2 - 1; o < e.w / 2 + 7; o += 0.4) { const X = x + nx * o, Y = y + ny * o; if (streets.kerb(X, Y) > 1.35) return streets.blocked(X, Y) || play.walk.solids?.has?.(X, Y) ? null : { x: X, y: Y, h: P[2] }; } return null; }
  function beat(c, dt) {
    const p = c.p; if (c.lead) { const l = c.lead; if (l.p.dead || l.p.leave) { c.lead = null; return; } const a = l.p.heading; c.door.x = l.p.x + sin(a) * 0.78 - cos(a) * 0.12; c.door.y = l.p.y - cos(a) * 0.78 - sin(a) * 0.12; if (hypot(c.door.x - p.x, c.door.y - p.y) > 0.55) follow(c, c.door, false, 0.3); else if (l.p.speed < 0.2 && p.goal) { p.stop(); p.turn(l.p.heading + 0.5); } return; }
    if (p.goal) return; if ((c.wait -= dt) > 0) return; if (!c.edge) { c.wait = 9; return; } const E = c.edge, w = walkway(E.e, E.side, clamp(E.u + E.dir * 16, 4, E.e.len - 4)); E.u += E.dir * 16; if (!w || E.u < 5 || E.u > E.e.len - 5) { E.dir *= -1; c.wait = 9 + rnd() * 16; const P = traffic.roads.at(E.e, 1, 0, clamp(E.u, 1, E.e.len - 1)); p.turn({ x: P[0], y: P[1] }); return; } p.go(w.x, w.y, { near: 0.5 }).then((ok) => { if (!ok) { E.dir *= -1; c.wait = 3 + rnd() * 5; } else if (rnd() < 0.25) c.wait = 4 + rnd() * 9; });
  }
  function copStep(c, dt) {
    const p = c.p, V = play.vehicle, L = heat.level; c.t += dt; c.d = hypot(me.x - p.x, me.y - p.y); if (c.reel > 0) { c.reel -= dt; if (p.goal) p.stop(); return; } if (!c.under) nearer(c, dt); /* the cars of the street above do not push whoever stands in the station below */ if (G.over?.()) { if (c.d < 6) { if (p.goal) p.stop(); p.turn(me); } return; }
    const known = c.sees || (seen && c.d < 60) || heat.unseen < 2; if (L && known && !(G.hidden() && !c.under) && c.d < 90) {
      const slow = V ? abs(V.v || 0) < 1.8 : me.speed < 2; if (V) { const s = (V.kind === 'car') !== !!c.flip ? 1 : -1, w = (V.w || 1.9) / 2 + 0.5; c.door.x = V.x - sin(V.h) * w * s + cos(V.h) * 0.2; c.door.y = V.y + cos(V.h) * w * s + sin(V.h) * 0.2; } const of = V ? c.door : me;
      if (L === 1) { if (c.state !== 'stop') { c.state = 'stop'; c.t = 0; say(c, V && !slow ? LINES.pull : LINES.stop); } if (c.unit && V && !slow && c.d > 14) return board(c.unit); if (V && !slow) { p.stop(); p.turn(me); } else follow(c, of, c.d > 8 || c.t > 7, V ? 0.6 : 1.7); if (c.d < 2.9 && slow) { if (p.goal) p.stop(); p.turn(me); G.talk(c); } return; }
      if (c.state !== 'chase') { c.state = 'chase'; c.t = 0; } if (rnd() < dt * 0.22) say(c, V ? LINES.door : LINES.chase); if (c.unit && V && !slow && c.d > 16) return board(c.unit); follow(c, of, true, V ? 0.4 : 0.8); return;
    }
    if (c.state === 'stop' || c.state === 'chase') { c.state = 'lost'; c.t = 0; say(c, LINES.lost); p.go(heat.last.x + (rnd() - 0.5) * 6, heat.last.y + (rnd() - 0.5) * 6, { run: true, near: 1.2 }); return; }
    if (c.state === 'lost') { if (!p.goal && (c.wait -= dt) <= 0) { c.wait = 1.6 + rnd() * 1.5; if (rnd() < 0.45) p.turn(p.heading + (rnd() - 0.5) * 4); else p.go(p.x + (rnd() - 0.5) * 22, p.y + (rnd() - 0.5) * 22, { run: !!L, near: 0.6 }); } if (!L || (c.t > 16 && c.unit && c.d > 45)) { c.state = 'idle'; c.wait = 2; if (c.unit) board(c.unit); else c.edge = null; } return; }
    if (c.state === 'watch') { if (c.t > c.until) { c.state = 'idle'; c.wait = 1; p.stop(); if (c.unit) board(c.unit); } else if (!p.goal && c.wait > 0) { c.wait = 0; say(c, LINES.watch); } return; }
    if (c.role === 'beat') beat(c, dt); else if (c.role === 'post' && !p.goal && (c.wait -= dt) <= 0) { c.wait = 5 + rnd() * 9; p.turn(c.home.h + (rnd() - 0.5) * 1.6); if (hypot(p.x - c.home.x, p.y - c.home.y) > 1.5) p.go(c.home.x, c.home.y); }
  }
  function dropCop(c) { const i = cops.indexOf(c); if (i >= 0) cops.splice(i, 1); c.p.remove(); if (c.unit) c.unit.crew = c.unit.crew.filter((k) => k !== c); }

  // ---------------------------------------------------------------- cars
  function addUnit(car, kind, o = {}) { const u = { car, kind, state: 'idle', crew: [], seats: 2, t: 0, still: 0, bot: null, lights: false, key: '', aim: { x: 0, y: 0 }, aimT: 0, ...o }; car.unit = u; car.police = true; units.push(u); return u; }
  const light = (u, on, siren = false) => { u.lights = on; u.car.flash = on ? u.car.flash || 1 + rnd() * 9 : 0; u.car.siren = on && siren; u.car.on = 1; };
  function pilot(u, key, plan) { if (u.key === key && u.bot && !u.bot.dead) { if (plan.v) u.bot.plan && (u.bot.plan.v = plan.v); return; } u.bot?.stop?.(); u.key = key; u.bot = G.pilot(u.car, plan); u.still = 0; }
  const halt = (u) => { if (u.bot) { u.bot.stop?.(); u.bot = null; u.key = ''; } u.car.v = 0; u.car.brake = 1; };
  function dropUnit(u, far = true) { const i = units.indexOf(u); if (i >= 0) units.splice(i, 1); halt(u); for (const c of u.crew.slice()) dropCop(c); u.car.siren = false; u.car.flash = 0; const k = traffic.extra.indexOf(u.car); if (k >= 0 && far) traffic.extra.splice(k, 1); }
  /** Somebody else has it now, or it is far away: those who came in it go on without. */
  function lose(u) { const i = units.indexOf(u); if (i >= 0) units.splice(i, 1); u.bot?.stop?.(); u.bot = null; for (const c of u.crew) { c.unit = null; c.role = 'beat'; } u.crew = []; u.car.unit = null; u.car.siren = false; }
  /** Two of them get out. */
  function out(u, n = 2) { const c = u.car; halt(u); u.state = 'out'; u.t = 0; for (let i = u.crew.length; i < Math.min(n, u.seats); i++) { const s = i ? -1 : 1, w = c.w / 2 + 0.45, x = c.x - sin(c.h) * w * s + cos(c.h) * 0.35, y = c.y + cos(c.h) * w * s + sin(c.h) * 0.35, k = addCop(x, y, c.h + (s * Math.PI) / 2, { role: 'crew', unit: u, ...(c.lv >= 0 && Math.abs(c.z || 0) > 0.3 ? { z: c.z } : null) }); if (!k) break; u.crew.push(k); if (c.d < 40) play.sound('door-car', { x, y }, 0.7); } return u.crew.length; }
  /** Back into the car. */
  function board(u) { if (u.state === 'board') return; u.state = 'board'; u.t = 0; }
  function boarding(u) { const c = u.car; for (const [i, k] of u.crew.slice().entries()) { const s = i ? -1 : 1, w = c.w / 2 + 0.5, x = c.x - sin(c.h) * w * s + cos(c.h) * 0.35, y = c.y + cos(c.h) * w * s + sin(c.h) * 0.35, d = hypot(k.p.x - x, k.p.y - y); if (d < 0.9 || (u.t > 5 && !visible(k.p.x, k.p.y)) || u.t > 14) { dropCop(k); if (c.d < 40) play.sound('door-car', { x, y }, 0.6); } else { k.state = 'board'; if (k.p.goal?.x !== x) k.p.go(x, y, { run: d > 5 || heat.level > 0, near: 0.6 }); } } if (!u.crew.length) { u.state = 'go'; u.t = 0; return true; } return false; }
  const free = (x, y, r) => { for (const L of [traffic.cars, traffic.extra, traffic.buses]) for (const o of L) if (!o.off && !o.gone && hypot(o.x - x, o.y - y) < r) return false; return true; };
  /** A place on a street so far from the player, out of sight, for a car that comes towards him. */
  function birth(a, b, tries = 26) { const V = play.vehicle, flee = V && abs(V.v || 0) > 6; for (let i = 0; i < tries; i++) { const an = flee && i % 3 ? V.h + (rnd() - 0.5) * 2.2 : rnd() * TAU, d = a + rnd() * (b - a), n = roads.near(me.x + cos(an) * d, me.y + sin(an) * d, null, 25, V?.z ?? me.z ?? 0)[0]; if (!n || n.e.len < 20) continue; let p = null, best = -2; for (const dir of [1, -1]) { if (!n.e.ways[dir > 0 ? 0 : 1].length) continue; const u = clamp(dir === n.d ? n.u : n.e.len - n.u, 8, n.e.len - 8), W = n.e.ways[dir > 0 ? 0 : 1], P = traffic.roads.at(n.e, dir, W[W.length >> 1].o, u), k = cos(atan2(me.y - P[1], me.x - P[0]) - P[2]); if (k > best) { best = k; p = P.slice(); } } if (!p || hypot(p[0] - me.x, p[1] - me.y) < a * 0.8 || visible(p[0], p[1]) || !free(p[0], p[1], 8)) continue; return p; } return null; }
  function spawn(a, b, kind) { const p = birth(a, b); if (!p) return null; const c = traffic.make(POLICE, p[0], p[1], p[2]); c.on = 1; const lv = streets.levels?.at(p[0], p[1], play.vehicle?.z ?? me.z ?? 0); if (lv) { c.z = lv.z; c.lv = lv.key; } traffic.extra.push(c); return addUnit(c, kind, { state: 'go' }); }
  /** Who comes: whoever is near anyway, a police car out of the traffic, or one from round the corner. */
  function send() {
    let b = null, bd = 260; for (const u of units) if (u.kind === 'post') { const d = hypot(u.car.x - me.x, u.car.y - me.y); if (d < bd) { bd = d; b = u; } } if (b) { b.kind = 'chase'; if (b.crew.length) { b.state = 'board'; b.t = 0; } else b.state = 'go'; b.t = 0; return b; }
    let c = null; bd = 230; for (const o of traffic.cars) { if (o.t !== POLICE || o.gone || o.turn) continue; const d = hypot(o.x - me.x, o.y - me.y); if (d < bd) { bd = d; c = o; } } if (c) { const n = traffic.take(c); return addUnit(n, 'chase', { state: 'go' }); }
    return spawn(low ? 70 : 95, low ? 120 : 175, 'chase');
  }
  /** Cars across the road, some way ahead of somebody who flees by car, always with a gap on one side. */
  function roadBlock() {
    const V = play.vehicle, n = roads.near(V.x, V.y, V.h, 20, V.z || 0)[0]; if (!n || n.e.len < 5) return false; const L = roads.extend([{ k: n.k, g: n.g, i: n.i, e: n.e, d: n.d, u0: n.u, u1: Math.min(n.e.len, n.u + 1), hop: false }], low ? 135 : 185), W = roads.lay(L); if (!W) return false;
    for (let i = 0; i < W.n; i++) {
      if (W.S[i] < (low ? 85 : 105) || W.J[i] || W.J[Math.max(0, i - 3)] || W.J[Math.min(W.n - 1, i + 3)]) continue; const lo = W.A[i] - 1.1, hi = W.B[i] + 1.1, wide = hi - lo; if (wide < 6.2 || (visible(W.X[i], W.Y[i]) && W.S[i] < 135)) continue;
      const cars = Math.min(low ? 1 : 3, Math.max(1, Math.floor((wide - 3.3) / 4.6))), h = W.H[i], left = rnd() < 0.5, made = [], lv = streets.levels?.at(W.X[i], W.Y[i], V.z || 0), z0 = lv ? lv.z : 0; if (abs(z0 - (V.z || 0)) > 6) continue; if (!free(W.X[i], W.Y[i], 9)) continue;
      for (let k = 0; k < cars; k++) { const o = left ? hi - 2.3 - k * 4.7 : lo + 2.3 + k * 4.7, x = W.X[i] - sin(h) * o, y = W.Y[i] + cos(h) * o, c = traffic.make(POLICE, x, y, wrap(h + (left ? 1 : -1) * (1.32 + rnd() * 0.2))); if (lv) c.z = z0; traffic.extra.push(c); const u = addUnit(c, 'block', { state: 'block' }); light(u, true); made.push(u); }
      const u = made[0]; for (const s of low ? [0] : [-1, 1]) { const o = (left ? hi - 2.3 : lo + 2.3) + s * 1.4, k = addCop(W.X[i] + cos(h) * 2.6 - sin(h) * o, W.Y[i] + sin(h) * 2.6 + cos(h) * o, h + Math.PI, { role: 'block', unit: u, ...(lv ? { z: z0 } : null) }); if (k) u.crew.push(k); } return made;
    } return false;
  }
  function unitStep(u, dt, i) {
    const c = u.car, L = heat.level; u.t += dt; c.d = hypot(c.x - me.x, c.y - me.y); if (u.bot) u.still = abs(c.v) < 0.4 ? u.still + dt : 0;
    if (c === traffic.mine || c.gone) return lose(u); if (u.bot?.tick) u.bot.tick(dt); else G.shunt?.tick(c, null, dt);
    if (u.kind === 'post') { if (!G.calm && c.d > 230) dropUnit(u); return; }
    if (u.kind === 'block') { const V = play.vehicle, behind = cos(atan2(c.y - me.y, c.x - me.x) - (V ? V.h : me.yaw)) < 0; if (!L || (behind && c.d > 60) || c.d > 240) { u.kind = 'chase'; u.state = u.crew.length ? 'board' : 'go'; u.t = 0; } return; }
    if (u.state === 'board') { if (!boarding(u)) return; }
    if (!L) { light(u, false); if (u.crew.length && u.state !== 'board') return board(u); if (u.state !== 'leave') { u.state = 'leave'; u.t = 0; pilot(u, 'leave', { away: 420, v: 9, calm: true }); } if ((c.d > (low ? 110 : 190) || u.t > 12) && !visible(c.x, c.y)) dropUnit(u); return; }
    if (u.state === 'leave' || u.state === 'idle') { u.state = 'go'; u.t = 0; }
    u.lag = u.state === 'go' && !u.crew.length && c.d > (low ? 105 : 150) && !visible(c.x, c.y) ? (u.lag || 0) + dt : 0; if (u.lag > 5) { dropUnit(u); next = Math.min(next, 0.7); return; } // hopelessly behind: another car is nearer
    const fresh = heat.unseen < 2.5 && !G.hidden(); if (u.state === 'out') { u.lights || light(u, true); if (u.crew.length && !(play.vehicle && abs(play.vehicle.v || 0) > 5) && u.crew.some((k) => hypot(k.p.x - c.x, k.p.y - c.y) < 60)) return; if (!u.crew.length || u.t > 4) { if (u.crew.length) board(u); else u.state = 'go'; } return; }
    light(u, true, L >= 2 && c.d < 260 && (fresh || c.v > 7)); const slow = play.vehicle ? abs(play.vehicle.v || 0) < 1.8 : true;
    if (fresh) { if (c.d < (u.still > 5 && (stands > 3 || prey.foot) ? 32 : play.vehicle ? 13 : 21) && slow && abs(c.v) < 2.2 && cops.length < MAXC && (L > 1 || !cops.some((k) => k.role === 'crew'))) return out(u, L > 1 && !low ? 2 : 1); pilot(u, `chase${i}`, { chase: prey, v: SPEED[L], siren: true, wild: true, slot: prey.foot ? -5.5 - i * 5 : SLOT[i % SLOT.length], side: (i % 3) - 1, ram: L >= 4 && i < 2 }); return; }
    if ((u.aimT -= dt) <= 0 || u.bot?.arrived) { u.aimT = 13 + rnd() * 6; const a = rnd() * TAU, r = i ? heat.radius * (0.25 + 0.7 * rnd()) : 6; u.aim = { x: heat.last.x + cos(a) * r, y: heat.last.y + sin(a) * r }; u.key = ''; } pilot(u, 'look', { to: u.aim, v: c.d > 70 ? SPEED[L] : 8, siren: true, wild: true, gap: 3 });
    if (c.d > (low ? 210 : 330)) dropUnit(u);
  }

  // ---------------------------------------------------------------- who is about on a quiet day
  function people() {
    const hot = busy(me.x, me.y)[0], pairs = cops.filter((c) => c.role === 'beat' && !c.lead).length, want = G.hidden() ? pairs : hot > 0.5 ? (low ? 1 : 2) : hot > 0.12 ? 1 : 0; for (const c of cops.slice()) if ((c.role === 'beat' || (c.role === 'post' && !c.unit)) && c.d > (low ? 95 : 150) && !heat.level) dropCop(c); if (heat.level || cops.length > MAXC - 2) return;
    if (pairs < want) for (let k = 0; k < 8; k++) { const a = rnd() * TAU, d = first ? 18 + rnd() * 50 : 45 + rnd() * 55, n = roads.near(me.x + cos(a) * d, me.y + sin(a) * d, null, 22)[0]; if (!n || n.e.len < 45) continue; const side = rnd() < 0.5 ? 1 : -1, u = clamp(n.d > 0 ? n.u : n.e.len - n.u, 6, n.e.len - 6), w = walkway(n.e, side, u); if (!w || (!first && visible(w.x, w.y))) continue; const dir = rnd() < 0.5 ? 1 : -1, c = addCop(w.x, w.y, w.h + (dir < 0 ? Math.PI : 0), { edge: { e: n.e, side, u, dir }, wait: rnd() * 3 }); if (c) addCop(w.x + sin(w.h) * 0.8, w.y - cos(w.h) * 0.8, w.h, { lead: c }); break; }
    const posts = units.filter((u) => u.kind === 'post').length; if (hot > 0.2 && posts < 1) corner();
  }
  /** A car at the kerb near a corner, one officer beside it. Only where there is a gap between the parked ones. */
  function corner() {
    for (let k = 0; k < 6; k++) { const a = rnd() * TAU, d = first ? 25 + rnd() * 70 : 60 + rnd() * 90, n = roads.near(me.x + cos(a) * d, me.y + sin(a) * d, null, 25)[0]; if (!n || n.e.len < 40 || n.e.rank > 3) continue; const e = n.e, dir = e.ways[0].length ? 1 : -1, u = traffic.roads.stopAt(e, dir) - 9 - rnd() * 14, P = traffic.roads.at(e, dir, 0, u), side = e.one || rnd() < 0.7 ? -1 : -1; let o = e.w / 2 - 2.6; const nx = -sin(P[2]) * side, ny = cos(P[2]) * side; while (o < e.w / 2 + 2 && streets.kerb(P[0] + nx * o, P[1] + ny * o) < -1.3) o += 0.15; const x = P[0] + nx * o, y = P[1] + ny * o, h = P[2]; if (abs(streets.kerb(x, y) + 1.25) > 0.35 || (!first && visible(x, y)) || !free(x, y, 6.4)) continue; let ok = true; for (const L of traffic.parked.values()) for (const p of L) if (!p.off && hypot(p.x - x, p.y - y) < 5.6) ok = false; if (!ok) continue;
      const c = traffic.make(POLICE, x, y, h); traffic.extra.push(c); const un = addUnit(c, 'post', { state: 'post', seats: 1 }), w = { x: x + nx * 2.5, y: y + ny * 2.5 }; if (!streets.blocked(w.x, w.y)) { const f = addCop(w.x, w.y, h + 1.5 * side + Math.PI, { role: 'post', unit: un }); if (f) { f.home = { x: w.x, y: w.y, h: atan2(-ny, -nx) }; un.crew.push(f); } } return un; } return null;
  }

  return {
    units, cops, prey, visible, addCop, dropCop, addUnit, dropUnit, birth, free, light, walkway, get seen() { return seen; }, get by() { return by; },
    /** Does an officer see this place right now? */
    watched(x, y, reach = 42) { const r = reach * (1 - 0.3 * G.night()); for (const c of cops) { if (c.reel > 0) continue; const d = hypot(c.p.x - x, c.p.y - y); if (d < r && (d < 7 || abs(wrap(atan2(y - c.p.y, x - c.p.x) - c.p.heading)) < 1.35) && streets.clear(c.p.x, c.p.y, x, y) > 0.55) return c; } for (const u of units) { if (u.crew.length >= u.seats || u.kind === 'post') continue; const d = hypot(u.car.x - x, u.car.y - y); if (d < r + 6 && (d < 9 || abs(wrap(atan2(y - u.car.y, x - u.car.x) - u.car.h)) < 1.2) && streets.clear(u.car.x, u.car.y, x, y) > 0.55) return u; } for (const o of traffic.cars) if (o.t === POLICE && !o.gone) { const d = hypot(o.x - x, o.y - y); if (d < r && (d < 9 || abs(wrap(atan2(y - o.y, x - o.x) - o.h)) < 1.1) && streets.clear(o.x, o.y, x, y) > 0.55) return o; } return null; },
    /** Something happened to others: whoever is near goes and has a look. */
    call(x, y, r = 60) { let n = 0; for (const c of cops) { if (heat.level || c.state !== 'idle' || c.under || hypot(c.p.x - x, c.p.y - y) > r || n > 1) continue; n++; c.state = 'watch'; c.t = 0; c.until = 16 + rnd() * 8; c.wait = 1; c.p.go(x + (rnd() - 0.5) * 3, y + (rnd() - 0.5) * 3, { run: true, near: 2.2 }); } return n; },
    out, board, send, roadBlock, halt,
    update(dt) {
      sayT -= dt; const V = play.vehicle, L = heat.level, look = G.look(), reach = L ? heat.known(look, G.night()) : 0; prey.foot = !V; stands = V && abs(V.v || 0) < 1.8 ? stands + dt : 0; prey.x = V ? V.x : me.x; prey.y = V ? V.y : me.y; prey.h = V ? V.h : me.heading; prey.v = V ? V.v || 0 : 0; prey.len = V?.len || 0.6; prey.w = V?.w || 0.6;
      // eyes: every officer a few times a second
      seen = false; by = null; const hid = G.hidden(); for (const c of cops) { c.eye -= dt; if (c.eye <= 0) { c.eye = 0.16 + rnd() * 0.08; const h = c.p.heading; c.sees = !!L && (!hid || !!c.under) && (c.under ? abs(me.z - c.p.z) < 2 && hypot(me.x - c.p.x, me.y - c.p.y) < 30 : looks(c.p.x, c.p.y, h, reach, c.state === 'chase' ? 1.7 : 1.2)); } if (c.sees && c.reel <= 0) { seen = true; by = c; } }
      if (L && !hid) { for (const u of units) { if (u.seats <= u.crew.length || u.kind === 'post') continue; u.eye = (u.eye ?? 0) - dt; if (u.eye <= 0) { u.eye = 0.2 + rnd() * 0.08; u.sees = looks(u.car.x, u.car.y, u.car.h, reach * 1.2, 1.35); } if (u.sees) { seen = true; by = by || u; } } if (G.eye?.(reach)) { seen = true; by = by || { heli: true }; } }
      for (const c of cops.slice()) { if (c.p.dead || c.p.leave) { const i = cops.indexOf(c); if (i >= 0) cops.splice(i, 1); if (c.unit) c.unit.crew = c.unit.crew.filter((k) => k !== c); continue; } if (c.d > 170 && (c.role === 'beat' || c.role === 'post') && !c.unit && !visible(c.p.x, c.p.y)) { dropCop(c); continue; } copStep(c, dt); }
      let n = 0; for (const u of units.slice().sort((a, b) => (a.car.d ?? 1e9) - (b.car.d ?? 1e9))) unitStep(u, dt, u.kind === 'chase' ? n++ : 0);
      if (L) { const want = WANT[L]; if ((next -= dt) <= 0) { next = n < want && !hid ? 2.5 + rnd() * 3 : 1; if (n < want && !hid && heat.unseen < 9) send(); } if (L >= 3 && V && abs(V.v || 0) > 7 && heat.unseen < 4) { if ((blockT -= dt) <= 0) blockT = units.filter((u) => u.kind === 'block').length < (L > 4 ? 4 : 1) && roadBlock() ? 24 - L * 2 : 2.5; } if ((radioT -= dt) <= 0) { radioT = 11 + rnd() * 14; const c = cops.find((k) => k.d < 16 && !k.p.leave); if (c && L > 1) say(c, LINES.radio); } } else next = Math.max(next, 0);
      if (!L && (peopleT -= dt) <= 0) { peopleT = 1.1; if (!hid && streets.near >= 1) { people(); first = false; } }
    },
    /** How long until the first car comes: called when the first star lights up. */ alarm(t) { next = t; blockT = 6; },
    clear() { for (const u of units.slice()) dropUnit(u); for (const c of cops.slice()) { c.p.leave = true; } cops.length = 0; units.length = 0; seen = false; by = null; next = 3; first = true; },
  };
}
