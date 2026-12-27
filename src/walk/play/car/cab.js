// A real cab: hold out an arm (H), one that is free pulls over, you sit in the back, say where to, and it drives there through the streets while you look out of the window. Or you skip the ride.
import { Track, createBrain } from './bot.js';
import { local, place } from './seat.js';
import { fare } from '../../phone.js';
const { min, max, abs, hypot, cos, sin } = Math, pick = (L) => L[Math.floor(Math.random() * L.length)];
export const isCab = (t) => t === 2 || t === 3 || t === 7;
const HELLO = ['Where to?', 'Hop in. Where we going?', 'Where to, my friend?', 'Yeah. Where to?', 'Evening. Morning. Whatever. Where to?'], OFF = ['You got it.', 'Okay. Not the bridge, I hope.', 'Sure. I know a way.', 'Buckle up. City says I gotta say it.', 'No problem.'], TALK = ['Nobody lets you in anymore. Look at this guy.', 'My cousin says take the tunnel. My cousin does not drive.', 'You see that? Double-parked. For a bagel.', 'Twenty-two years I drive. Still no bathroom.', 'They fixed this street in March. And in April. And in May.', 'You mind if I open the window? Thank you.', 'I had a senator once. Bad tipper.', 'This light. I could raise a child at this light.', 'Everybody is in a hurry. Then they all stand here with me.'], THERE = ['Here you go.', 'This is you. Watch the bikes.', 'Right here good?', 'And we are here. Door side, please.'], BROKE = ['Hey! That is not enough! Hey!', 'Sir. Sir! The meter!'];
export function createCab({ play, sim, seat, bot, way, hero, chase, guide, free, soon, road, lamps }) {
  const { me, walk, ui, store } = play; let S = null, driver = null, tick = 0, chat = 14; const T = () => walk.traffic, say = (t) => driver && ui.say('Driver', t, 0, driver), q = [0, 0];
  const off = (c) => abs((c.z || 0) - me.z) > 3; // on another level
  /** A free cab that comes this way: near, in the same street, not past yet. */
  function look(any) { let b = null, bs = 1e9; for (const c of T().cars) { if (!isCab(c.t) || c.gone || c.turn || (!c.hire && !any) || c.stay > 6 || off(c)) continue; const l = local(c, me.x, me.y, q); if (l[0] < 7 || l[0] > 78 || abs(l[1]) > 17) continue; const s = l[0] + abs(l[1]) * 2; if (s < bs) { bs = s; b = c; } } return b; }
  /** Nobody comes: one starts out round the corner or behind the player's back, on a street from where the way is short. Nobody sees where it came from. */
  async function conjure() {
    const mine = S, L = [], n = T().make(3, 0, 0, 0, { hire: 1 }), free = sim.room(n); S.st = 'ask-way'; const far = 1 + (S.no || 0) * 0.45; for (let k = 0; k < 26 && L.length < 7; k++) { const a = me.yaw + Math.PI + (k & 1 ? -1 : 1) * k * 0.115, d = (42 + (k * 17) % 34) * far, x = me.x + cos(a) * d, y = me.y + sin(a) * d, r = road(x, y, 16); if (!r || hypot(r.x - me.x, r.y - me.y) < 32 || (cos(a - me.yaw) > 0.3 && walk.streets.clear(me.x, me.y, r.x, r.y) > 0.95) || L.some((q) => hypot(q.x - r.x, q.y - r.y) < 9) || !free(r.x, r.y, r.h) || !free(r.x + cos(r.h) * 6, r.y + sin(r.h) * 6, r.h)) continue; L.push(r); }
    let best = null; for (const r of L) { try { const w = await way([r.x, r.y, 0], [me.x, me.y, me.z], r.h); if (!w || w.len > 260 * far) continue; const cost = w.len + 90 * lamps(w); if (!best || cost < best.cost) best = { r, w, cost }; } catch { /* the next one */ } if (S !== mine) return; } if (!best) { S.st = 'hail'; S.no = (S.no || 0) + 1; return; }
    n.x = best.r.x; n.y = best.r.y; n.h = best.r.h; n.on = 1; T().extra.push(n); come(n, best.w);
  }
  /** So far to the side that the wheels stand by the real kerb, not on it. */
  const edge = (w, k, wide) => { const t = new Track(w), s = max(0, t.len - 1); let o = 0; for (let q = 0; q <= wide + 0.5; q += 0.25) { const p = t.pos(s, k * q); if (walk.streets.kerb(p[0], p[1]) > -1.25) break; o = q; } return k * o; };
  async function come(c, w = null) { const own = !!w;
    S.st = 'ask-way'; const n = T().extra.includes(c) ? c : sim.free(c); n.kept = true; n.sat = true; n.hire = 1; n.on = 1; S.car = n; const mine = S; if (!w) try { w = await way([n.x, n.y, n.z || 0], [me.x, me.y, me.z], n.h); } catch { /* then it drives past */ } if (S !== mine) { away(n); return; } const d = hypot(n.x - me.x, n.y - me.y);
    if (!w || (!own && w.len > d * 1.7 + 70)) { away(n); S.st = 'hail'; S.car = null; S.no = (S.no || 0) + 1; return; }
    S.st = 'come'; S.t = 0; n.sig = -1; const e = w.pts.length, wide = w.wide[w.wide.length - 1] || 4, a = Math.atan2(w.pts[e - 1] - w.pts[e - 3], w.pts[e - 2] - w.pts[e - 4]), right = (me.x - w.pts[e - 2]) * sin(a) - (me.y - w.pts[e - 1]) * cos(a) > 0; S.kerb = right ? -1 : 1; S.bot = bot(n, { path: w, v: 9, calm: true, stay: true, side: edge(w, w.one?.[w.one.length - 1] && !right ? -1 : 1, wide), done: () => { if (S === mine) { S.st = 'wait'; S.t = 0; me.act = null; n.sig = 2; play.sound('horn', n, 0.35); } } }); play.sound('whistle', me, 0.6);
  }
  /** It goes back to work and is forgotten once it is far off. */
  function away(c) { c.sig = 0; c.kept = false; c.loose = true; c.sat = true; c.hire = 1; const a = c.h + (Math.random() - 0.5), to = { x: c.x + cos(a) * 420, y: c.y + sin(a) * 420, z: c.z || 0 }; bot(c, { to, v: 11, calm: true, done: () => sim.remove(c) }); sim.loose.add(c); }
  function man(c) { if (driver) return; const s = place(c, 0, 0, q); driver = play.cast.add({ x: s[0], y: s[1], z: 0, heading: c.h, move: 'sit', seed: (c.no * 0.6180339) % 1, name: 'Driver', street: false }); driver.held = true; driver.go = () => Promise.resolve(false); }
  function end(st = null) { if (driver) { driver.remove(); driver.dead = true; driver = null; } S = st; me.act = null; if (guide.to?.quiet) guide.set(null); }
  async function ask() {
    if (!S || S.asking) return; S.asking = true; const mine = S, trip = walk.nav?.trip?.to, opts = []; if (trip) opts.push({ text: `To ${trip.name || 'the place on my phone'}`, value: trip }); for (const m of play.marks.values()) if (opts.length < 3 && m.name && hypot(m.x - me.x, m.y - me.y) > 150) opts.push({ text: `To ${m.name}`, value: m }); opts.push({ text: 'I will show you on the map', value: 'map' }, { text: 'Never mind, I will walk', value: 'out' }); const v = await ui.ask({ who: 'Driver', text: S.said ? 'So, where to?' : pick(HELLO), options: opts }); if (S !== mine) return; S.asking = false; S.said = true; if (S.picked) { S.picked = false; return; }
    if (v === 'map') { S.st = 'map'; S.t = 0; try { walk.phone.open('maps'); } catch { S.st = 'back'; } } else if (v && v !== 'out') go(v); else { S.st = 'back'; if (v === 'out') out(); }
  }
  async function go(p) {
    const c = S.car, mine = S; S.st = 'ask-way'; let w = null; try { w = await way([c.x, c.y, c.z || 0], [p.x, p.y], c.h); } catch { /* below */ } if (S !== mine) return; if (!w) { say('Not from here, not by car. Somewhere else?'); S.st = 'back'; return; }
    S.cost = Math.round(fare(w.len) * 100); S.to = p; S.st = 'ride'; S.t = 0; S.still = 0; S.len = w.len; c.sig = 0; c.hire = 0; say(store.cash < S.cost ? `That is about $${(S.cost / 100).toFixed(0)}. You got that, right?` : `${pick(OFF)} About $${(S.cost / 100).toFixed(0)}.`); guide.set({ x: p.x, y: p.y, name: p.name, quiet: true, r: 1 }, w); const e = w.wide[w.wide.length - 1] || 4; S.bot = bot(c, { path: w, to: p, v: 13, calm: true, stay: true, side: undefined, done: () => { if (S === mine) arrive(); } }); S.e = e; if (walk.nav?.trip) walk.nav.stop?.();
  }
  function pay() { const have = store.cash; if (have >= S.cost) { store.pay(S.cost, 'Cab ride'); store.add?.('cabs', 1); return true; } if (have > 0) store.pay(have, 'Cab ride'); return false; }
  function arrive() { const ok = pay(); S.st = 'there'; S.t = 0; S.car.sig = 2; say(ok ? pick(THERE) : pick(BROKE)); if (!ok) play.law?.crime?.('fare', { x: me.x, y: me.y, who: driver }); play.emit('there', { to: S.to, cab: true }); soon(ok ? 1.1 : 0.3, () => { if (S?.st === 'there') out(); }); }
  function out() { if (!S?.car) return; const c = S.car; S.bot?.stop(); c.brakeHold = true; if (!seat.leave(-1)) { if (!S.shut) ui.note('No room to open the door here.'); S.shut = true; return; } S.st = 'out'; }
  async function skip() {
    const s0 = S; if (!s0 || s0.skipping) return; s0.skipping = true; let s = null; try { s = await walk.drop(s0.to); } catch { /* no map */ } if (S !== s0) return; if (!s) { s0.skipping = false; ui.note('The driver shrugs. There is no street there to stop at.'); return; } const ok = pay(), sum = `$${(s0.cost / 100).toFixed(2)}`, name = s0.to.name || 'You are here'; await play.move({ ...s, to: s.look || [s0.to.x, s0.to.y] }, ok ? `${name}. That was ${sum}.` : `${name}. The driver took what you had.`); play.emit('there', { to: s0.to, cab: true });
  }
  return {
    get on() { return !!S; }, get inside() { return !!S && ['in', 'ask', 'map', 'back', 'ride', 'there', 'ask-way', 'out'].includes(S.st) && !!me.seat; }, get state() { return S; }, get driver() { return driver; },
    /** H on foot. */
    hail() { if (S?.st === 'hail') { end(); return; } if (S) return; S = { st: 'hail', t: 0, car: null }; me.act = 'hail'; },
    /** A place chosen on the phone while one sits in the back. */
    pick(p) { if (!S || !me.seat || !['map', 'back', 'ask', 'ride'].includes(S.st)) return false; if (S.asking) { S.picked = true; ui.close(); } if (S.st === 'ride') { S.bot?.stop(); store.pay(min(store.cash, Math.round(S.cost * min(1, max(0.15, 1 - guide.left / (S.len || 1))))), 'Cab ride'); } go(p); return true; },
    offer() {
      if (!S) return null; const c = S.car; if (S.st === 'wait' || (S.st === 'come' && abs(c.v) < 0.6 && S.t > 2)) { const d = hypot(c.x - me.x, c.y - me.y); return d < 9 && !off(c) ? { text: 'Get in the cab', d: 0.2, run: () => { if (S.st === 'come') { S.bot?.stop(); } S.st = 'in'; man(c); const l = local(c, me.x, me.y, q); hero.show(c, { keep: true }); play.wheels?.foot?.reset(true); seat.enter(c, { row: 1, side: l[1] >= 0 ? 1 : -1, door: () => { play.sound('door-car', c); hero.door(c, 1, seat.on.by, 1); }, sit: () => { c.kind = 'cab'; play.vehicle = c; T().mine = c; chase.reset(c, walk.view.cam); }, away: () => hero.door(c, 1, seat.on.to[1] < 0 ? -1 : 1, 1), done: () => { hero.shut(c); play.sound('door-car', c, 0.8); S.st = 'back'; S.t = 0.9; c.sig = 0; ask(); }, out: () => { hero.shut(c); play.vehicle = null; c.kind = 'car'; T().mine = null; play.sound('door-car', c); const o = S; end(); c.brakeHold = false; if (o) soon(1.6, () => !c.gone && c !== play.vehicle && away(c)); } }); } } : null; }
      if (S.st === 'ride' && !S.skipping) return { text: 'Skip the ride', d: 0.4, run: skip }; if (S.st === 'back' && !S.asking && me.seat) return { text: 'Tell the driver where to', d: 0.4, run: ask }; return null;
    },
    /** Escape. */
    back() { if (!S) return false; if (S.st === 'hail') { end(); return true; } if (S.st === 'ride' || S.st === 'back' || S.st === 'map') { out(); return true; } if (S.st === 'there') { out(); return S.st !== 'there'; } return S.st !== 'come' && S.st !== 'wait'; },
    out, skip,
    update(dt) {
      if (!S) return; S.t += dt; const c = S.car; if (c && driver && !driver.dead) { const L = hero.seatOf(c, 0, 1); driver.x = L[0]; driver.y = L[1]; driver.z = L[2]; driver.heading = c.h; driver.speed = 0; driver.d = hypot(L[0] - me.x, L[1] - me.y); }
      if (S.st === 'hail') { if (hypot(me.vx, me.vy) > 2.6 || !free()) { end(); return; } if ((tick -= dt) < 0) { tick = 0.3; const n = look(S.t > 6); if (n) come(n); else if (S.t > 7 && (S.no || 0) < 5 && abs(me.z) < 3) conjure(); /* only from the streets */ else if (S.t > 26) { ui.note('No cab in sight. Try an avenue, or the phone.', { title: 'Cab' }); end(); } } }
      else if (S.st === 'come') { const d = hypot(c.x - me.x, c.y - me.y); me.act = d > 13 && hypot(me.vx, me.vy) < 1 && !me.seat ? 'hail' : null; // the arm stays up until he has surely seen it
        if (c.gone || c.b.health <= 0 || d > 190 || S.t > 75 || (S.t > 34 && d > 24 && !S.bot?.brain.st.red)) { S.bot?.stop(); if (!c.gone) away(c); if ((S.no = (S.no || 0) + 1) > 2) { ui.note('The cab is stuck in traffic. Try an avenue, or the phone.', { title: 'Cab' }); end(); } else { S.st = 'hail'; S.t = 7; S.car = null; me.act = 'hail'; } return; } if (d < 10 && abs(c.v) < 0.3 && S.t > 3 && (S.idle = (S.idle || 0) + dt) > 1.2) { S.bot?.stop(); S.st = 'wait'; S.t = 0; me.act = null; c.sig = 2; } }
      else if (S.st === 'wait') { if (S.t > 0.4 && !S.told) { S.told = true; } if (hypot(c.x - me.x, c.y - me.y) > 40 || S.t > 45) { away(c); end(); } }
      else if (S.st === 'there') { if (S.t > 2.5) { S.t = 1.5; out(); } } else if (S.st === 'map') { if (!walk.phone.on && S.t > 0.6) { S.st = 'back'; S.t = 0; } } else if (S.st === 'ride') { if ((chat -= dt) < 0) { chat = 26 + Math.random() * 30; say(pick(TALK)); } if (c.b.health <= 0) { say('That is it. She is dead. Out, please.'); S.cost = 0; out(); } S.still = abs(c.v) < 0.4 ? S.still + dt : 0; }
    },
    /** The player has changed his mind and takes a car himself. */
    drop(c) { const q = S?.car; end(); if (q && q !== c && !q.gone) away(q); },
    reset() { S = null; if (driver) { driver.dead = true; driver = null; } },
  };
}
