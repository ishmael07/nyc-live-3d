// Cars you drive: take one, sit at the wheel, feel its weight, wreck it, get out. Also the cars that drive by themselves for others (police, races), the way to a goal by car, and the cab that stops when you hold out an arm.
// The parts: car/physics (how it moves), crash (what meets), sim (both in the real street), camera, hero (the car one sees from near, with an inside), seat (in and out), bot (somebody else at the wheel), guide (the line to a goal), cab, fx.
import { TYPES } from '../cars.js';
import { MODELS } from '../cars/models.js'; import { specOf } from '../cars/kinds.js';
import { phase, light } from '../signals.js';
import { tileAt } from '../tile.js';
import { WHEEL } from '../people/moves.js';
import { settings } from '../../settings.js';
import { body, slick, locked, wrap } from './car/physics.js'; import { createHands, lineOf, along } from './car/hands.js';
import { createSim } from './car/sim.js';
import { createChase } from './car/camera.js'; import { moves } from '../feel.js';
import { createHeroes } from './car/hero.js';
import { createSeat, local, place, beside, sits } from './car/seat.js';
import { layout } from './car/cabin.js';
import { Track, createBrain, lights, past, WINTER } from './car/bot.js';
import { createGuide } from './car/guide.js';
import { createCab, isCab } from './car/cab.js';
import { createFx } from './car/fx.js'; import { createDash } from './car/dash.js';
import { buzz as thrum } from './buzz.js';
const { min, max, abs, hypot, cos, sin, sign, atan2, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), pick = (L) => L[Math.floor(Math.random() * L.length)];
/** What people call it: the button says "Take the cab". */
export const NAMES = ['sedan', 'SUV', 'cab', 'cab', 'van', 'box truck', 'big SUV', 'cab', 'police car', 'pickup', 'minivan', 'hatchback', 'wagon', 'off-roader', 'old sedan', 'coupe', 'sports car'];
/** The word for this very car: "compact SUV", never its maker. A car that wears the shape of another one is called what it looks like. */
export const callIt = (c) => { const T = TYPES[c.t], q = !T?.taxi && !T?.police && (MODELS[c.as] || specOf(c.t, c.no)); return q && q.cls !== 'work' ? q.word : NAMES[c.t]; };
const ROBBED = ['Hey! That is my car!', 'Are you kidding me? In this traffic?', 'My coffee is in there!', 'I just paid it off! Yesterday!', 'Take it. The brakes are shot anyway.', 'Unbelievable. I had eleven payments left.', 'You could have asked!', 'My kid drew on that dashboard!', 'Somebody call somebody!'], CABBIE = ['The meter is running, genius!', 'My cab! Twelve hours I sit in there, and now this!', 'You want a cab, you raise your hand, like a person!'], ANGRY = ['Do you have eyes? Two of them?', 'Look at this bumper! Look at it!', 'Where did you learn to drive, a carousel?', 'Oh, beautiful. Just beautiful.', 'You are paying for that. In cash.', 'I have a dash cam, buddy!', 'It is a rental!'], TAP = ['Hey, watch it!', 'Easy!', 'That is what the brake is for!', 'You break it, you buy it!'];
const quiet = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)'), DIE = 'The engine is dead. Time for another one.';

export function createDrive(play) {
  const { walk, me, ctl, ui, low, app } = play, T = () => walk.traffic, streets = walk.streets, folkLists = [], ear = {};
  const folks = () => { folkLists.length = 0; const p = walk.people; if (p?.walkers?.list) folkLists.push(p.walkers.list); if (p?.scenes?.list) folkLists.push(p.scenes.list); if (T()?.cycles) folkLists.push(T().cycles); if (play.cast?.list.length) folkLists.push(play.cast.list); return folkLists; };
  settings.register({ key: 'grip', label: 'Slippery roads', kind: 'switch', default: true, group: 'Driving', note: 'Off: your own car always finds some hold in snow and on ice.' });
  settings.register({ key: 'steer', label: 'Steering', kind: 'range', default: 1, options: { min: 0.6, max: 1.6, step: 0.05 }, group: 'Driving', note: 'Left: calm. Right: quick, for practised hands.' });
  settings.register({ key: 'pedals', label: 'Gas and brake', kind: 'range', default: 1, options: { min: 0.6, max: 1.6, step: 0.05 }, group: 'Driving', note: 'How hard a key pushes at first. The longer you hold it, the more it gives; with Shift the gas goes to the floor at once.' });
  settings.register({ key: 'lanes', label: 'Steering help', kind: 'switch', default: true, group: 'Driving', note: 'While you do not steer, the car follows the bends of the street by itself. Your own hand always comes first.' });
  const sim = createSim({ streets, solids: walk.solids, icons: walk.icons, folks, weather: () => walk.view?.weather, on: { hit, person: struck }, traffic: walk.traffic });
  const chase = createChase(), hero = createHeroes({ group: play.group, low, shown: (o) => walk.view?.warm?.done?.(o) ?? true }), fx = createFx({ group: play.group, low }), probe = [0, 0], bots = new Set(), inp = { gas: 0, brake: 0, steer: 0, hand: false, park: false }, grip = createHands(), ask = { x: 0, keys: false, feet: false, gas: 0, brake: 0, kick: false, hand: false, still: false }, feel = { steer: 1, pedals: 1, help: true, line: null }, lane = { h: 0, o: 0, k: 0 }, look = { dx: 0, dy: 0, zoom: 0, back: false }, out = { near: true, people: true, now: 0 };
  walk.view?.moves?.(hero.leaves);
  const dash = ui.hud ? createDash(ui.hud) : null, seen = { limit: 0, blink: false }, blinks = () => ((play.now || 0) / 1000 * 1.45) % 1 < 0.52; // the instruments on the screen; the lamps of all cars blink in one beat
  let soonHero = null; // hit hard: drawn from near as soon as its inside is made
  let car = null, wasBack = false, lampKey = null, stuck = 0, leaving = 0, blend = 0, tutor = 0, knockT = 0, scrapeT = 0, scareT = 0, steamT = 0, hornOn = false, padOn = '', gpA = [], later = [], idleHint = 0; const from = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, fov: 60 };
  /** Somebody stands there: is it a wall, a car, the river? The car he comes from does not count. */
  function blocked(x, y, c) { probe[0] = x; probe[1] = y; if (sim.push(probe, 0.3, c?.z || 0)) { if (hypot(probe[0] - x, probe[1] - y) > 0.12) return true; } for (const o of sim.around({ x, y }, 9, [])) { if (o === c) continue; const l = local(o, x, y, probe); if (abs(l[0]) < (o.len || o.l) / 2 + 0.3 && abs(l[1]) < o.w / 2 + 0.3) return true; } if (walk.levels?.at(x, y, c?.z || 0)) return false; const a = place(c, 0, 0, [0, 0]); return streets.clear(a[0], a[1], x, y) < 1; }
  const seat = createSeat({ me, blocked, height: (x, y) => walk.levels?.at(x, y, me.z || 0)?.z ?? streets.height(x, y) }), way = (a, b, h = null) => walk.store.drive(a, b, h);
  const guide = createGuide({ way, at: () => (play.vehicle && play.vehicle.h != null ? play.vehicle : { x: me.x, y: me.y, h: me.heading, v: 0 }), emit: play.emit }), red = lights(null, streets.tiles, (x, y) => { const [i, j] = tileAt(x, y); return [`${i}/${j}`]; }, { phase, light }, () => (T()?.clock != null ? play.now || Date.now() : play.now || Date.now()) / 1000);
  const watched = (x, y) => { const dx = x - me.x, dy = y - me.y, d = hypot(dx, dy); return d < 16 || (d < 150 && cos(atan2(dy, dx) - me.yaw) > 0.5 && streets.clear(me.x, me.y, x, y) > 0.9); };
  const TILT = [0, 0], env = { around: sim.around, folks, red, way, clear: streets.clear, slick: () => max(WINTER, slick(walk.view?.weather)), hill: (c) => { TILT[0] = TILT[1] = 0; sim.W.hill(c, TILT); return TILT[0] + sim.W.slope(c); } /* how steeply the road climbs ahead of him */, rescue(c, T, st) {
    // somebody who drives himself is put a little further along his own way, straight and in the lane that is free: behind a dip to black when the player rides along, else only where the player does not see it
    const room = sim.room(c); if (play.vehicle === c) { if (st.dip) return false; st.dip = true; app.dip(() => { st.dip = false; if (!c.gone) past(c, T, st, room) || sim.rescue(c); }); return true; }
    if (watched(c.x, c.y) && (hypot(c.x - me.x, c.y - me.y) < 60 || (st.shy = (st.shy || 0) + 1) < 4)) return false; st.shy = 0; return past(c, T, st, (x, y, h) => room(x, y, h) && !watched(x, y)) || sim.rescue(c); }, horn: (c) => { if (hypot(c.x - me.x, c.y - me.y) < 90) play.sound('horn', c, 0.6); }, turn(c, g) { const k = streets.kerb(c.x, c.y, g); if (hypot(g[0], g[1]) < 1e-3 || k < -3) return -sign(c.steer || 1) * -1; const l = -g[0] * sin(c.h) + g[1] * cos(c.h); return l > 0 ? -1 : 1; } };
  // the drivers of the traffic honk by themselves (temper.js); whoever honks behind somebody wakes him up
  if (T()) T().onHorn = (c, s, who, why) => { if (hypot(c.x - me.x, c.y - me.y) > 85) return; c.toot = s; play.sound('horn', c, why === 'near' ? 0.8 : 0.55); if (why === 'near' || s > 0.5) play.folk?.scare?.(c.x + cos(c.h) * 5, c.y + sin(c.h) * 5, 6, 'horn'); }; play.on('horn', (e) => { const c = e.car; if (e.on !== false && !e.bell && c && c.h != null) T()?.hear?.(c); });
  /** How many traffic lights lie on a way. */
  const lamps = (w) => { let n = 0, lx = 1e9, ly = 0; const t = new Track(w), T0 = streets.tiles; for (let s = 9; s < w.len - 4; s += 7) { const p = t.pos(s); for (const g of T0.values()) if (g) for (const q of g.nodes) if (q?.signal && hypot(q.x - p[0], q.y - p[1]) < 7 && hypot(q.x - lx, q.y - ly) > 14) { n++; lx = q.x; ly = q.y; } } return n; };
  const cab = createCab({ play, sim, seat, bot, way, hero, chase, guide, road: (...a) => api.road(...a), lamps, free: outside, soon: (t, f) => later.push({ t, f }) });
  function outside() { return walk.active !== false && !walk.inside && !walk.ins?.state && !play.world; }
  // the line and the next turn: shown by the same small map, phone and sign as the way on foot
  { const nav = walk.nav; if (nav?.paths) { const paths = nav.paths, update = nav.update; nav.paths = () => (guide.to ? [...paths(), ...guide.paths()] : paths()); nav.update = (dt) => { update(dt); if (guide.now && !(nav.trip && !play.vehicle)) nav.now = guide.now; else if (nav.now && !nav.trip) nav.now = null; }; } }

  // ================================================================ which car, and may one
  const isLocked = (c) => c.locked ?? (!c.driven && !c.owned && !T().cars.includes(c) && !c.used && ((c.no * 0.618034 + c.t * 0.137) % 1) < 0.24);
  function near(r = 2.4) {
    let b = null, bd = r; const see = (c) => { const dx = c.x - me.x, dy = c.y - me.y; if (dx * dx + dy * dy > 49 || abs((c.z || 0) - me.z) > 3 /* on another level */ || abs(c.v || 0) > 2.8 || c.gone || c.busy) return; const l = local(c, me.x, me.y, probe), d = hypot(max(0, abs(l[0]) - (c.len || c.l) / 2), max(0, abs(l[1]) - c.w / 2)) + (cos(atan2(dy, dx) - me.heading) < 0 ? 0.7 : 0); if (d < bd) { bd = d; b = c; } };
    for (const c of T().cars) see(c); for (const L of T().parked.values()) for (const c of L) if (!c.off) see(c); for (const c of T().extra) if (!c.off) see(c); if (b) near.d = bd; return b;
  }
  const label = (c) => (c.owned ? `Get in your ${callIt(c)}` : isLocked(c) ? `Try the ${callIt(c)}` : (T().cars.includes(c) || c.sat) ? `Take the ${callIt(c)}` : `Get in the ${callIt(c)}`);
  function offer() { const g = cab.offer(); if (g) return g; if (play.vehicle) return car && !seat.busy && !(ctl.st.touch && padOn) /* there is a button with a door */ && hypot(car.b.vx, car.b.vy) < 1.5 ? { text: 'Get out', d: 3, run: leave } : null; if (seat.on || cab.on || !outside() || me.mode === 'down' || me.mode === 'jump') return null; const c = near(); if (c) hero.warm(c); return c ? { text: label(c), d: 0.6 + near.d, run: () => enter(c) } : ctl.st.touch && me.grounded && me.speed < 0.3 && abs(streets.kerb(me.x, me.y)) < 4 ? { text: 'Hail a cab', d: 5, run: () => cab.hail() } : null; }

  // ================================================================ in and out
  function claim(c) { T().fix?.(c); if (T().extra.includes(c)) return body(c), c; const n = sim.free(c); n.used = false; if (c.locked != null) n.locked = c.locked; else if (!n.driven) n.locked = isLocked(c); return n; }
  function enter(c0) {
    if (play.vehicle || seat.on || !c0 || me.mode === 'down') return false; const c = claim(c0); if (isLocked(c)) { if (!c.tried) { c.tried = true; play.sound('lock', c); ui.note('Locked. Try again and the window pays for it.', { title: callIt(c)[0].toUpperCase() + callIt(c).slice(1) }); return false; } c.locked = false; c.alarm = 13; c.glass = true; play.sound('glass', c); play.emit('crash', { car: c, speed: 1, with: 'glass', x: c.x, y: c.y, who: null }); }
    const stolen = !c.owned && !c.used, sat = !!(c.sat || c.driven && !c.used); cab.drop(c); car = c; c.busy = true; c.kept = true; c.asleep = true; c.gone = false; let who = null; for (const b of [...bots]) if (b.car === c) b.stop();
    play.wheels?.foot?.reset(true); /* a hop or a climb that is not over yet would go on after the drive, back where it began */ seat.enter(c, { row: 0, wait: sat ? 0.7 : 0.4,
      door: () => { play.sound('door-car', c); hero.show(c, { keep: true }); hero.door(c, 0, seat.on.by, 1); if (sat) { who = eject(c, seat.on.by); c.sat = false; } },
      sit: () => { hero.show(c, { keep: true }); c.kind = 'car'; c.stolen = stolen || c.stolen; play.vehicle = c; T().mine = c; chase.reset(c, aimOf()); lampKey = null; me.act = 'wheel'; },
      done: () => { hero.shut(c); play.sound('door-car', c, 0.8); c.busy = c.asleep = false; body(c); if (c.b.health > 0) { c.b.on = true; if (!sat) play.sound('engine-start', c); } else ui.note(DIE); c.used = true; c.driven = false; stuck = leaving = 0; grip.reset(); feel.line = null; play.emit('car-in', { car: c, stolen, driver: who }); if (stolen) { play.law?.crime?.(c.t === 8 ? 'police' : 'car', { x: c.x, y: c.y, who }); play.store.add?.('taken', 1); } teach(c); },
      away: () => { play.sound('door-car', c); hero.door(c, 0, seat.on.to[1] < 0 ? -1 : 1, 1); }, out: () => { hero.shut(c); gotOut(c); },
    }); return true;
  }
  /** Where the lens is and what it looks at, so that the next camera starts from there. */
  const aimOf = () => { const q = walk.view.cam, e = q.matrixWorld.elements; return { x: q.position.x, y: q.position.y, z: q.position.z, tx: q.position.x - e[8] * 6, ty: q.position.y - e[9] * 6, tz: q.position.z - e[10] * 6 }; };
  function leave() { if (cab.inside) { cab.out(); return true; } if (!car || seat.busy) return false; if (hypot(car.b.vx, car.b.vy) > 1.6) { leaving = 3; return false; } leaving = 0; car.b.vx = car.b.vy = car.b.yr = 0; car.v = 0; if (!seat.leave()) { ui.note('No room to open a door here.'); return false; } car.busy = true; setHorn(false); me.act = null; hold(walk.view.cam); return true; }
  function hold(q) { Object.assign(from, { x: q.position.x, y: q.position.y, z: q.position.z, qx: q.quaternion.x, qy: q.quaternion.y, qz: q.quaternion.z, qw: q.quaternion.w, fov: q.fov }); }
  function gotOut(c) { play.folk?.steady?.(); play.sound('door-car', c, 0.8); c.busy = false; c.b.on = false; c.on = c.lights ? 1 : 0; c.sig = 0; c.brake = 0; c.loose = true; c.kept = !!c.owned; c.asleep = false; c.still = 0; sim.loose.add(c); play.vehicle = null; T().mine = null; car = null; play.wheels?.foot?.reset(true); me.yaw = chase.k.yaw; me.pitch = -0.12; blend = 1; ui.gauge(null); dash?.hide(); pads(null); play.emit('car-out', { car: c }); }
  /** The driver stands in the street all of a sudden, and has something to say. */
  function eject(c, side, words = null, angry = false) {
    if (!play.cast) return null; const d = beside(c, 0, 1), a = place(c, d[0] - 0.5, side > 0 ? d[1] + 0.55 : d[1] + 0.1, [0, 0]), p = play.cast.add({ x: a[0], y: a[1], z: walk.levels?.at(a[0], a[1], c.z || 0)?.z ?? streets.height(a[0], a[1]), heading: c.h + PI / 2, move: 'talk', seed: (c.no * 0.6180339 + 0.21) % 1, name: '' }); p.driver = c; const line = words || play.folk?.line?.('robbed', p) || pick(isCab(c.t) && Math.random() < 0.6 ? CABBIE : ROBBED);
    const back = c.h + PI + (Math.random() - 0.5) * 0.8; later.push({ t: 0.15, f: () => p.say(line) }); if (angry) { p.follow(me, { near: 2.2 }); later.push({ t: 7, f: () => p.say(pick(ANGRY)) }, { t: 13, f: () => { p.stop(); p.remove(); } }); } else p.go(a[0] + cos(back) * 2.6 - sin(c.h) * 1.2, a[1] + sin(back) * 2.6 + cos(c.h) * 1.2, { run: true }).then(() => { p.turn(c); later.push({ t: 3.5, f: () => { if (hypot(p.x - me.x, p.y - me.y) < 9) p.say(pick(['Go on, then! Go!', 'I am calling this in!', 'I know your face!'])); } }, { t: 9, f: () => { p.go(p.x + cos(back) * 30, p.y + sin(back) * 30); } }, { t: 30, f: () => p.remove() }); }); return p;
  }
  function teach(c) { if (play.store.flag?.('drove')) return; tutor = 0.01; if (ctl.st.touch) ui.note('Left thumb steers. The big pedals are on the right.', { title: 'Driving' }); else ui.note('W gas, S brake and reverse, A and D steer: tap for a little, hold for more. Shift with W is full gas, Space the hand brake.', { title: 'Driving', ms: 9000 }); play.store.flag?.('drove', true); }

  // ================================================================ knocks
  function hit(k) {
    const c = k.a, now = play.now || 0, mine = !!car && c === car, other = k.b, his = !!car && other === car, v = k.speed; if (his) chase.jolt(v, -k.nx, -k.ny);
    const D = hypot(k.x - me.x, k.y - me.y); if (D < 70 && now - (c.noiseT || -9e9) > 140) { c.noiseT = now; if (v > 1.6) play.sound('crash', k, clamp(v / 9, 0.12, 1.6)); if (v > 9) play.sound('glass', k, 0.7); } if (v > 3 && D < 60) { const z = c.z || 0; fx.spark(k.x, k.y, z + 0.55, k.nx, k.ny, v, min(8, 2 + v * 0.4)); if (v > 4 && now - (c.crumbT || -9e9) > 350) { c.crumbT = now; fx.crumbs(k.x, k.y, 0.62, z, (c.b?.vx || 0) * 0.5 + k.nx * v * 0.2, (c.b?.vy || 0) * 0.5 + k.ny * v * 0.2, v, Math.round(min(low ? 16 : 54, (v - 3) * 5)), c.col); } if (v > 6) for (let i = 0; i < 4; i++) fx.smoke(k.x, k.y, z + 0.5, k.nx + (Math.random() - 0.5) * 2, k.ny + (Math.random() - 0.5) * 2, 0.5, { r: 0.2, grow: 1.3, a: 0.2, c: 0.5, T: 0.9 }); }
    if (v > 4.5 && other && !other.fixed && D < 60 && (mine || his)) soonHero = mine ? other : c; if (v > 0.9 && D < 90 && (mine || his) || v > 4) play.emit('crash', { car: c, speed: v, with: k.with, x: k.x, y: k.y, who: other });
    if (mine || his) {
      if (mine) chase.jolt(v, k.nx, k.ny); knockT = now; if (v > 2) buzz(min(180, 25 + v * 9), min(1, v / 12)); if (v > 10 && now - (car.painT || -9e9) > 900) { car.painT = now; play.store.hurt?.(Math.round((v - 9) * 1.5), 'crash'); } if (v > 6) play.folk?.scare?.(k.x, k.y, 12, 'crash'); if (car.b.health <= 0 && !car.dead) { car.dead = true; play.sound('engine-dead', car); ui.note(DIE); }
      const o = mine ? other : c; if (o && !o.fixed && o.sat && !(o.react > 0)) { o.react = 1; o.sig = 2; const hard = v > 6.5; later.push({ t: 0.5 + Math.random() * 0.5, f: () => { if (o.gone) return; play.emit('horn', { car: o, on: true }); play.sound('horn', o, 0.6); later.push({ t: 0.5, f: () => play.emit('horn', { car: o, on: false }) }); if (!hard && hypot(o.x - me.x, o.y - me.y) < 14) ui.say('Driver', pick(TAP), 0, o); } }); if (hard) later.push({ t: 1.8, f: () => { if (o.gone || !o.sat || hypot(o.x - me.x, o.y - me.y) > 45 || abs(o.v) > 1) return; o.sat = false; o.on = 0; play.sound('door-car', o); eject(o, 1, pick(ANGRY), true); } }); else later.push({ t: 9, f: () => { if (!o.gone && o.sat && !o.bot && o.b.health > 25) drivesOff(o); } }); }
      if (o && (o.sat || o.fixed) && v > 3 && mine) play.law?.crime?.('crash', { x: k.x, y: k.y, who: o });
    }
  }
  /** Whoever was only touched goes on his way in the end. */
  function drivesOff(c) { c.sig = 0; const a = c.h; bot(c, { to: { x: c.x + cos(a) * 500, y: c.y + sin(a) * 500, z: c.z || 0 }, v: 10, calm: true, done: () => sim.remove(c) }); }
  function struck(c, p, v) {
    const b = c.b, d = { vx: b.vx, vy: b.vy, by: c === car ? me : c, car: c }; if (c === car) { chase.jolt(min(4, v * 0.5)); buzz(60, 0.4); } play.sound('thud', p, min(1, v / 8)); play.emit('crash', { car: c, speed: v, with: 'person', x: p.x, y: p.y, who: p }); if (play.folk?.struck) play.folk.struck(p, d); else { p.hit = v > 3 ? 1.2 : 0.6; p.hx = (b.vx || 0) * 0.35; p.hy = (b.vy || 0) * 0.35; p.mad = 3; }
    if (c === car && v > 1.6) play.law?.crime?.('hit', { x: p.x, y: p.y, who: p });
  }
  function buzz(ms, k) { thrum(ms, k); } // play/buzz.js: one motor for everything, and one switch

  // ================================================================ others at the wheel
  function bot(c0, plan = {}) {
    let c = c0; if (!T().extra.includes(c)) { c = sim.free(c0); } body(c); c.loose = true; c.sat = true; c.asleep = false; const p = { ...plan }; if (p.path) p.path = Array.isArray(p.path) ? { pts: typeof p.path[0] === 'number' ? p.path : p.path.flatMap((q) => (Array.isArray(q) ? q : [q.x, q.y])) } : p.path; const user = p.done; const B = { car: c, on: true, brain: null, get done() { return !this.on; }, stop() { if (!B.on) return; B.on = false; bots.delete(B); if (c.bot === B) c.bot = null; c.siren = false; sim.loose.add(c); c.still = 0; } };
    p.done = (ok) => { B.stop(); user?.(ok); }; if (c.bot) c.bot.stop(); c.bot = B; c.siren = !!p.siren; if (p.siren) { c.sig = 2; play.emit('siren', { car: c, on: true }); } B.brain = createBrain(c, p, env); if (p.to && !p.path) way([c.x, c.y, c.z || 0], [p.to.x, p.to.y, p.to.z], c.h).then((w) => { if (B.on) { if (w) B.brain.st.track = new Track(w); else p.done(false); } }, () => p.done(false)); bots.add(B); return B;
  }
  /** A driver who carries on by himself, straight ahead through the traffic, until nobody sees him any more. */
  function carryOn(n) { let some = 0; for (const B of bots) if (B.waved) some++; if (some > 3) return false; n.on = 1; const on = () => { if (n === car || n.kept || n.gone) return; if (hypot(n.x - me.x, n.y - me.y) > 90) { sim.remove(n); return; } const a = n.h; bot(n, { to: { x: n.x + cos(a) * 260, y: n.y + sin(a) * 260, z: n.z || 0 }, v: 10, calm: true, done: (ok) => ok && on() }).waved = true; }; on(); return true; }
  /** A car of the traffic that has slept through its green light and blocks a bot: from here on its driver looks for himself. */
  env.wave = (q) => { if (T().cars.includes(q)) carryOn(sim.free(q)); };
  let ran = false; // the car one is driven in moves before the camera is placed, or the view trails behind by a frame
  function carry(dt) { out.now = play.now || 0; out.least = WINTER; for (const B of bots) if (B.car === play.vehicle && B.car !== car && !B.car.gone && B.brain) { ran = true; sim.move(B.car, B.brain.think(dt), dt, out); return; } }
  function runBots(dt) { const did = ran; ran = false; out.now = play.now || 0; out.least = WINTER; for (const B of bots) { const c = B.car; if (did && c === play.vehicle) continue; if (c.gone || c === car) { B.stop(); continue; } const D = hypot(c.x - me.x, c.y - me.y); if (D > 330 && !B.brain.plan.chase) { B.stop(); if (!c.kept) sim.remove(c); continue; } const i = B.brain.think(dt); sim.move(c, i, dt, out); if (c.b.skid > 0.25 && D < 50) trail(c, dt); } }

  // ================================================================ the wheel in the player's hands
  function move(i, dt, jump) {
    if (!seat.on) { if (ctl.take('hail') && outside() && !play.busy && me.mode !== 'down' && me.grounded) cab.hail(); return false; }
    look.dx = i.dx; look.dy = i.dy; look.zoom = i.zoom; const bk = ctl.held('back'); if (play.vehicle) { if (bk && !wasBack) me.first = !me.first; look.back = bk || ctl.held('behind'); } wasBack = bk; ctl.take('hail'); ctl.take('shove'); i.x0 = i.x;
    if (cab.inside || play.vehicle?.kind === 'cab') { ctl.take('lights'); carry(dt); seat.step(dt); return true; }
    const c = car; if (!c) { seat.step(dt); return true; } if (seat.busy) { inp.gas = inp.steer = 0; inp.brake = 1; inp.hand = true; if (hypot(c.b.vx, c.b.vy) > 0.02) sim.move(c, { ...inp, brake: 0.9 }, dt); setHorn(false); seat.step(dt); return true; }
    // ---- keys, stick, thumbs
    const touch = ctl.st.touch, g = pad(), part = ctl.part || ((n) => (ctl.held(n) ? 1 : 0)), up = part('up'), down = part('down'), L = part('left'), R = part('right'), x = i.x, digital = L > 0 || R > 0 || ctl.held('left') || ctl.held('right'); ask.feet = up > 0 || down > 0 || ctl.held('gas') || ctl.held('brake'); inp.gas = max(i.gas || 0, up); inp.brake = max(i.brake || 0, down); ask.keys = digital; ask.x = digital ? R - L : sign(x) * min(1, abs(x) ** 1.35 * (touch ? 1.12 : 1)); ask.kick = ctl.held('run') && up > 0; inp.park = false; inp.hand = ctl.held('jump') || ctl.held('hand') || g.hand; if ((play.phoneDrive || walk.phone?.on) && touch) ask.x = 0; if (play.busy) { ask.x = inp.gas = 0; inp.brake = 0.5; inp.park = true; /* it stops and waits; the brake must not become reverse */ }
    if (ctl.take('use')) { if (hypot(c.b.vx, c.b.vy) < 1.5) leave(); else leaving = 3; } if (seat.busy) { seat.step(dt); return true; } if (leaving > 0) { leaving -= dt; if (inp.gas > 0.3) leaving = 0; else { inp.gas = 0; inp.brake = 1; inp.park = true; if (hypot(c.b.vx, c.b.vy) < 1.4) { inp.brake = inp.gas = 0; inp.hand = true; leave(); } } }
    if (g.behind) look.back = true; if (ctl.take('lights') || held.lamp) { held.lamp = false; const lit = c.lights ?? night(); if (!lit || c.beam) { c.lights = !lit; c.beam = false; } else { c.lights = true; c.beam = true; } /* off, low beam, high beam, off */ play.sound('switch', c, 0.5); } setHorn(!!(ctl.held('hail') || g.horn) && !play.busy);
    // ---- the ground ahead has to be there
    const v = hypot(c.b.vx, c.b.vy); if (v > 7 && !streets.get(c.x + c.b.vx * 1.3, c.y + c.b.vy * 1.3)) { inp.gas = 0; const f = 1 - min(0.5, dt * 1.6); c.b.vx *= f; c.b.vy *= f; }
    out.now = play.now || 0; out.least = settings.get('grip') ? 0 : 0.5; hold2(c, dt); inp.each = turn; sim.move(c, inp, dt, out); inp.each = null; out.least = 0; after(c, dt, v); seat.step(dt); return true;
  }
  /** What the player asks for becomes what his hands and feet do, at every step of the car. */
  const turn = (c, h) => { const o = grip.step(c, ask, h, feel); inp.gas = o.gas; inp.brake = o.brake; inp.steer = o.steer; };
  let laneT = 0; function hold2(c, dt) {
    ask.gas = inp.gas; ask.brake = inp.brake; ask.hand = inp.hand; feel.steer = settings.get('steer') ?? 1; feel.pedals = settings.get('pedals') ?? 1; feel.help = settings.get('lanes') !== false && !play.busy; if (!feel.help) { feel.line = null; return; } if ((laneT -= dt) > 0) return; laneT = 0.07; const lv = streets.levels?.at(c.x, c.y, c.z || 0, c.lv ?? -1) || null;
    if (lv && lv.e?.x && c.lv >= 0) { const e = lv.e, a = max(0, lv.k - 6), b = min(e.x.length - 1, lv.k + 7), P = (lane.P ||= []); P.length = 0; for (let q = a; q <= b; q++) P.push(e.x[q], e.y[q]); const k = min(lv.k, e.x.length - 2); feel.line = cos(atan2(e.y[k + 1] - e.y[k], e.x[k + 1] - e.x[k]) - c.h) ** 2 > 0.88 ? along(P, (k - a) * 2, c.x, c.y, c.h, c.v, lane) : null; return; }
    const B = (lane.B ||= []); B.length = 0; for (const g of streets.tiles.values()) if (g?.prep && g.big) B.push(g.big); feel.line = abs(c.v) > 3.5 ? lineOf(B, c.x, c.y, c.h, c.v, 9, lane) : null;
  }
  /** The lever at the wheel: , left, . right, X all four. It jumps back when the wheel comes back out of the bend. 1 left, -1 right, 2 all. */
  function byHand(c) { for (const [k, s] of LEVER) if (ctl.take(k)) { c.lever = c.lever === s ? 0 : s; c.bent = false; play.sound('switch', c, 0.35); } const s = c.lever || 0; if (s && s !== 2) { if (inp.steer * s < -0.22) c.bent = true; else if (c.bent && abs(inp.steer) < 0.08) c.lever = 0; } return c.lever || 0; }
  const LEVER = [['sigl', 1], ['sigr', -1], ['shove', 2]];
  const night = () => (play.app.env?.night ?? walk.view?.env?.night ?? 0) > 0.25 || (walk.view?.weather?.rain || 0) > 0.3, held = { hand: false, horn: false };
  function pad() { const g = [...(navigator.getGamepads?.() || [])].find((q) => q); held.hand = !!g?.buttons[0]?.pressed || !!g?.buttons[5]?.pressed; held.horn = !!g?.buttons[3]?.pressed || !!g?.buttons[10]?.pressed; held.behind = !!g?.buttons[4]?.pressed; const side = !!g?.buttons[15]?.pressed; if (side && !held.side) held.lamp = true; held.side = side; return held; }
  function setHorn(on) { if (on === hornOn) return; hornOn = on; const c = car || play.vehicle; if (!c) return; c.horn = on; play.emit('horn', { car: c, on }); if (on) { play.sound('horn', c); play.folk?.scare?.(c.x + cos(c.h) * 7, c.y + sin(c.h) * 7, 9, 'horn'); for (const o of T().cars) { const l = local(c, o.x, o.y, probe); if (l[0] > 1 && l[0] < 16 && abs(l[1]) < 2.4 && o.stay > 0.6) o.stay = 0.6; } } }
  /** What follows from having moved: lamps, tyres, steam, fear, a way out of a corner. */
  function after(c, dt, v0) {
    const b = c.b, v = hypot(b.vx, b.vy), lit = c.lights ?? night(); c.on = lit && !(c.lost?.[0] && c.lost?.[1]) ? 1 : lit ? 0.6 : 0; const n = guide.now; c.beam = !!c.beam && lit; c.sig = c.alarm > 0 ? 2 : byHand(c) || n && guide.track && n.d < 55 && /left/.test(n.icon) ? 1 : n && guide.track && n.d < 55 && /right|back/.test(n.icon) ? -1 : abs(inp.steer) > 0.45 && v < 7 && v > 0.6 && (c.turnT = (c.turnT || 0) + dt) > 0.7 ? -sign(inp.steer) : (abs(inp.steer) < 0.25 && (c.turnT = 0), 0);
    if (b.skid > 0.12 || b.ground === 'grass' && v > 5) trail(c, dt); if (c.rub > 2 && (scrapeT -= dt) < 0) { scrapeT = 0.3; play.sound('scrape', c, min(1, c.rub / 14)); chase.jolt(1.8); } if (c.rub > 4 && Math.random() < dt * 24) { const s = place(c, (Math.random() - 0.5) * 3, c.w / 2 * (Math.random() < 0.5 ? 1 : -1), probe); fx.spark(s[0], s[1], (c.z || 0) + 0.5, 0, 0, c.rub, 2); } if (b.hop > 0.35 && !c.bumped) { c.bumped = true; play.sound('thud', c, min(1, b.hop)); buzz(40, 0.35); } else if (b.hop < 0.1) c.bumped = false;
    if (v > 7.5 && b.ground !== 'road' && (scareT -= dt) < 0) { scareT = 0.45; play.folk?.scare?.(c.x + cos(c.h) * (4 + v * 0.55), c.y + sin(c.h) * (4 + v * 0.55), 7, 'car'); } /* on the roadway each looks after himself: folk/react.js */
    if (b.on && (ask.gas > 0.5 || b.back && ask.brake > 0.5) && v < 0.35 && b.health > 0) { stuck += dt; if (stuck > 2.4) { stuck = 0; if (sim.rescue(c)) { chase.jolt(3); } } } else stuck = 0;
    nag(c, dt); if (tutor && (tutor += dt) > 14) { tutor = 0; if (!ctl.st.touch) ui.note('H horn, L lights and high beam, comma and period signal, X hazard lights, V camera, C looks back. E stops and gets out. M sets a goal.', { title: 'Driving', ms: 9000 }); }
  }
  /** Whoever stands in the way of a New Yorker hears about it. At a red light nobody minds. */
  let nagT = 3; const NAG = ['Move it!', 'Any day now!', 'It does not get greener!', 'You parked there or what?', 'Some of us have jobs!', 'Hello? Gas is on the right!'];
  function nag(c, dt) {
    if ((nagT -= dt) > 0) return; nagT = 1; if (hypot(c.b.vx, c.b.vy) > 0.6 || streets.kerb(c.x, c.y) > 0) { c.block = 0; return; } let o = null, bd = 20; for (const q of T().cars) { if (q.v > 0.4 || q.stay > 0) continue; const l = local(c, q.x, q.y, probe); if (l[0] < -4 && l[0] > -bd && abs(l[1]) < 2.3 && cos(q.h - c.h) > 0.7) { bd = -l[0]; o = q; } }
    if (!o || red(ahead(c), 0, 2.4, 0) != null) { c.block = 0; return; } c.block = (c.block || 0) + 1; if (c.block < 4 || Math.random() > 0.45) return; nagT = 1.6 + Math.random() * 3; play.sound('horn', o, 0.5 + Math.random() * 0.4); if (c.block > 7 && Math.random() < 0.4) { c.block = 4; ui.say('', pick(NAG), 0, o); }
  }
  /** The next 40 metres straight ahead, as a way. */
  const ahead = (c) => { const L = (c.fore ||= new Track({ pts: [0, 0, 1, 0] })), cs = cos(c.h), sn = sin(c.h); L.pts[0] = c.x; L.pts[1] = c.y; L.pts[2] = c.x + cs * 40; L.pts[3] = c.y + sn * 40; L.at[1] = L.len = 40; L.lampT = -9; return L; };
  /** Smoke and black marks where tyres slide; dirt and snow where they dig. */
  function trail(c, dt) {
    const b = c.b, L = layout(c), w = walk.view?.weather, wet = max(w?.wet || 0, w?.white || 0), soft = b.ground === 'grass', dirtOnly = soft || wet > 0.5, way2 = atan2(b.vy, b.vx), front = b.slipF > 1.4 || (b.skid > 0.3 && c.brake > 0.5 && b.slipR < 2); for (let k = 0; k < 4; k++) { if (k < 2 && !front && !(soft)) { fx.mark(c, k, 0, 0, 0, 0, 0); continue; } const p = place(c, L.S.ax[k < 2 ? 0 : 1], (L.W - 0.14) * (k & 1 ? -1 : 1), probe), z = walk.levels?.at(p[0], p[1], c.z || 0)?.z ?? streets.height(p[0], p[1]); fx.mark(c, k, p[0], p[1], z, hypot(b.vx, b.vy) > 1 ? way2 : c.h, soft ? 0.35 : (1 - wet * 0.8) * clamp(b.skid * 1.3 - 0.1, 0, 1), c.t === 5 ? 0.42 : 0.2); if (Math.random() < dt * (low ? 9 : 22) * b.skid + (soft ? dt * 3 : 0)) fx.smoke(p[0], p[1], z + 0.08, b.vx * 0.18 + (Math.random() - 0.5), b.vy * 0.18 + (Math.random() - 0.5), 0.35 + Math.random() * 0.5, dirtOnly ? { r: 0.15, grow: 0.9, a: 0.26, c: soft ? 0.22 : 0.85, T: 0.6 } : { r: 0.25, grow: 2.3, a: 0.1 + 0.24 * b.skid, c: 0.82, T: 1.1 + Math.random() * 0.9 }); }
    if (b.skid > 0.3 && (c.skidT = (c.skidT || 0) - dt) < 0) { c.skidT = 0.35; play.sound('skid', c, b.skid * (dirtOnly ? 0.25 : 1)); }
  }
  /** Steam and smoke from a car that has had enough; an alarm that nobody listens to. */
  function sick(dt) { steamT -= dt; const go = steamT < 0; if (go) steamT = 0.09;
    for (const c of sim.loose) if (c.rest > 6 && c.sat && !c.bot && !c.kept && !c.busy && c !== car) { c.rest = 0; if (c.b.health > 34) carryOn(c); else if (hypot(c.x - me.x, c.y - me.y) < 60) { c.sat = false; c.sig = 2; eject(c, 1, pick(ANGRY)); } } // hit, looked at the damage, drives on. Or stands beside what is left of his car
    for (const c of T().extra) { if (c.off || !c.b) continue; if (c.alarm > 0) { c.alarm -= dt; c.sig = 2; if ((c.alarmT = (c.alarmT || 0) - dt) < 0) { c.alarmT = 0.8; play.sound('horn', c, 0.5); } if (c.alarm <= 0) c.sig = 0; } const h = c.b.health; if (go && h < 38 && !(c.cold > 60) && hypot(c.x - me.x, c.y - me.y) < 70) { c.cold = (c.cold || 0) + (h <= 0 ? 0.09 : 0); const L = layout(c), p = place(c, L.S.xf - 0.55, (Math.random() - 0.5) * 0.9, probe); if (Math.random() < 0.35 + (38 - h) / 45) fx.smoke(p[0], p[1], (c.z || 0) + 0.95, c.b.vx * 0.55 + (Math.random() - 0.5) * 0.3, c.b.vy * 0.55 + (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 0.5, h < 14 ? { r: 0.2, grow: 1.9, a: 0.34, c: 0.09, T: 2.2 } : { r: 0.14, grow: 1.5, a: 0.22, c: 0.95, T: 1.6 }); } } }

  // ================================================================ the picture
  const world = () => play.world || walk.outdoors || { height: streets.height, clear: streets.clear };
  function camera(dt, w, aspect) {
    const cam = walk.view.cam, c = play.vehicle; if (seat.on?.st === 'out') { hold(cam); blend = 1; return true; } /* it waits until he stands beside the car, and only then goes to him: halfway out he has no seat any more, and it must not jump there and back */ if (c && me.seat && (c === car || c.kind === 'cab')) {
      const L = layout(c); c.high = L.high; const o = { aspect, calm: quiet?.matches, much: moves() }, first = me.first && seat.on?.st === 'sit'; let R; if (first) { const s = seat.on.row ? [sits(c, 1, seat.on.side)[0] - 0.02, sits(c, 1, seat.on.side)[1], sits(c, 1, 1)[2] + 0.7] : hero.eyeOf(c); R = chase.seat(dt, c, s, look, o); } else R = chase.update(dt, c, w || world(), look, o);
      cam.position.set(R.x, R.y, R.z); cam.up.set(0, 0, 1); cam.lookAt(R.tx, R.ty, R.tz); if (first && R.roll) cam.rotateZ(R.roll); cam.fov = R.fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); me.camNear = false; me.yaw = look.back ? c.h : chase.k.yaw + chase.k.ox; me.pitch = first ? -0.34 : -0.12; look.dx = look.dy = look.zoom = 0; return true;
    }
    if (blend > 0) { me.camera(dt, w, aspect, play.t || 0); blend = max(0, blend - dt / 0.75); const q = blend * blend * (3 - 2 * blend); cam.position.set(cam.position.x + (from.x - cam.position.x) * q, cam.position.y + (from.y - cam.position.y) * q, cam.position.z + (from.z - cam.position.z) * q); FQ.set(from.qx, from.qy, from.qz, from.qw); cam.quaternion.slerp(FQ, q); cam.fov += (from.fov - cam.fov) * q; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); return true; }
    return false;
  }
  const FQ = walk.view?.cam ? walk.view.cam.quaternion.clone() : null;
  const I = { gas: 'M8 3h8l1 18H7zM9 8h6M9 12h6M9 16h6', brake: 'M4 7h16v9H4zM8 7v9M12 7v9M16 7v9', hand: 'M5 19h14M9 19 17 5M15.500 4 18 5.500', horn: 'M4 10v4h3l7 4V6L7 10zM17 9a4 4 0 0 1 0 6M19.500 6.500a8 8 0 0 1 0 11', door: 'M5 21V4l10-1v18zM15 5h4v16M11.500 12h.5', cam: 'M3 8h4l2-3h6l2 3h4v11H3zM12 10a3.500 3.500 0 1 0 .01 0' };
  function pads(kind) { if (!kind || !ctl.st.touch) { if (padOn) { padOn = ''; ui.pads(null); } return; } if (padOn === kind) return; padOn = kind; const p = (k, d, label, o) => ({ k, icon: ui.icon(d), label, ...o }); ui.pads(kind === 'drive' ? [p('use', I.door, 'Get out'), p('view', I.cam, 'Camera'), p('hail', I.horn, 'Horn', { hold: true }), p('gas', I.gas, 'Gas', { hold: true, big: true }), p('brake', I.brake, 'Brake', { hold: true, big: true }), p('hand', I.hand, 'Hand brake', { hold: true })] : [p('use', I.door, 'Get out or skip'), p('view', I.cam, 'Camera')]); }
  /** Hands on the wheel. */
  function hands(c) { const L = layout(c), w = L.wheel; WHEEL.x = w.x - L.seat[0]; WHEEL.z = w.z - L.hip + 0.42; WHEEL.r = w.r; WHEEL.tilt = w.tilt; WHEEL.turn = clamp((c.steer || 0) * 4.6, -4, 4); }

  { const q = (c) => document.querySelector(c), now = { map: null, station: '', song: '', clock: '', street: '', dark: false }; /* what the screen in the dashboard shows: the small map of the page, the radio, the time; asked for twice a second while one looks at it */
    hero.info = () => { const r = play.sounds?.radio, st = r?.on && r.station, it = st && r.now; if (!now.map?.isConnected) now.map = q('.wk-map'); now.station = st ? `${st.name} ${st.freq}` : ''; now.song = it?.title ? `${it.title}${it.band ? ', ' + it.band : ''}` : st ? st.what : ''; now.clock = q('.wk-time')?.textContent || ''; now.street = q('.wk-where b')?.textContent || ''; return now; }; }
  const api = {
    get car() { return play.vehicle?.kind === 'car' && !seat.busy ? car : null; }, get inside() { return !!me.seat && !!play.vehicle; }, guideNow: () => guide.now, sim, hero, cab, chase, fx, seat, NAMES, input: inp,
    /** A car of one's own making: type: number in TYPES or its name. */
    spawn(type, x, y, h, o = {}) { const t = typeof type === 'number' ? type : max(0, TYPES.findIndex((q) => q.name === type)), c = T().make(t, x, y, h, o); c.owned = !!o.owned; c.locked = o.locked ?? false; c.kept = !!(o.owned || o.kept); body(c); c.loose = true; c.asleep = true; T().extra.push(c); sim.loose.add(c); return c; },
    enter, leave, near, bot, remove: (c) => { if (c !== car) sim.remove(c); },
    /** The nearest place on a street as traffic drives it: { x, y, h, edge }. */
    road(x, y, r = 60) { const R = T().roads; let b = null, bd = r; for (const g of streets.tiles.values()) { if (!g) continue; R.prep(g); for (const [i, e] of g.big) { const P = e.pts; for (let k = 0; k + 3 < P.length; k += 2) { const ax = P[k], ay = P[k + 1], dx = P[k + 2] - ax, dy = P[k + 3] - ay, l2 = dx * dx + dy * dy || 1, t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), px = ax + dx * t, py = ay + dy * t, d = hypot(x - px, y - py); if (d < bd) { const l = Math.sqrt(l2), side = ((x - ax) * dy - (y - ay) * dx) / l; let best = null; for (const [w, dir] of [[e.ways?.[0], 1], [e.ways?.[1], -1]]) for (const q of w || []) { const z = abs(q.o - side); if (!best || z < best.z) best = { z, o: q.o, dir }; } if (!best) continue; bd = d; b = { x: px + (dy / l) * best.o, y: py - (dx / l) * best.o, h: atan2(dy * best.dir, dx * best.dir), edge: e }; } } } } return b; },
    path: (a, b) => { const p = (q) => (Array.isArray(q) ? q : [q.x, q.y]); return way(p(a), p(b), a.h ?? null).catch(() => null); },
    /** The line to a goal: { x, y, name } or null. */
    guide: (to) => guide.set(to), get goal() { return guide.to; }, get now() { return guide.now; },
    /** Somebody has chosen a place on the phone. True: it is dealt with by car. */
    pick(p) { if (!p) return false; if (cab.inside) return cab.pick(p); if (!car) return false; guide.set({ x: p.x, y: p.y, name: p.name }).then((ok) => { if (ok === false && guide.to) ui.note('No way there by car. The line shows the direction.'); }); if (walk.nav?.trip) walk.nav.stop?.(); return true; },
    move, camera, offer,
    back() { if (cab.on && cab.back()) return true; if (seat.busy) return true; if (car) { leave(); return true; } return false; },
    prepare() { hero.update(me, blinks(), ear.dt || 0.016); fx.update(ear.dt || 0.016, walk.view.cam); },
    update(dt, inside) {
      if (soonHero && (soonHero.gone || hero.warm(soonHero))) { if (!soonHero.gone) hero.show(soonHero); soonHero = null; }
      ear.dt = dt; for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) { const f = later.splice(i, 1)[0].f; try { f(); } catch (e) { console.warn('drive', e); } } if (inside) return;
      if (car?.gone) { seat.free(walk.levels?.at(me.x, me.y, me.z || 0)?.z ?? streets.height(me.x, me.y)); play.vehicle = null; T().mine = null; car = null; me.act = null; } runBots(dt); sim.update(dt, me); cab.update(dt); sick(dt); if (walk.nav?.trip && car && !guide.to) { const t = walk.nav.trip.to; walk.nav.stop?.(); guide.set({ x: t.x, y: t.y, name: t.name }); } guide.update(dt);
      const c = car && play.vehicle === car && !seat.busy ? car : null; if (c) { hands(c); me.act = 'wheel'; if (dash) { seen.limit = walk.nav?.road?.limit || 0; seen.blink = blinks(); dash.show(c, inp, seen); } else ui.gauge(c.v, c.b.back ? 'R' : ''); pads('drive'); } else if (cab.inside && cab.state?.st === 'ride') { ui.gauge(play.vehicle?.v || 0, `$${((cab.state.cost || 0) * clamp(1 - guide.left / (cab.state.len || 1), 0, 1) / 100 + 3).toFixed(2)}`); pads('ride'); } else if (padOn || cab.inside) { pads(null); ui.gauge(null); } else if (seat.busy) pads(null); if (!c) dash?.hide();
    },
    reset() { soonHero = null; for (const B of [...bots]) B.stop(); cab.reset(); setHorn(false); if (seat.on || me.seat?.car) seat.free(); if (play.vehicle && (play.vehicle === car || play.vehicle.kind === 'cab')) play.vehicle = null; car = null; me.act = null; later.length = 0; blend = 0; ui.gauge(null); dash?.hide(true); pads(null); guide.set(null); hero.clear(); fx.clear(); if (T()) { T().mine = null; sim.clear(); } },
  };
  return api;
}
