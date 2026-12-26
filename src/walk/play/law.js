// Police, how much they want you, hospital and precinct. The rules stand in law/heat.js, the officers and their cars in law/force.js, help for others in law/help.js; here it all comes together: what counts as a crime, who saw it, what an officer says, how it ends.
import { createHeat, CRIMES } from './law/heat.js';
import { createRoads } from './law/road.js';
import { createForce } from './law/force.js';
import { createLights } from './law/lights.js';
import { createHelp } from './law/help.js';
import { createShunt } from './law/shunt.js';
import { nearest } from './law/places.js';
import { LINES, WHY, EXCUSE, EXCUSES, PAID, FLEE, CALLER, TALKED, FIRE, MEDIC, pick } from './law/lines.js';
import { light, phase } from '../signals.js';
import { dollars } from './store.js';
const { hypot, atan2, cos, sin, min, max, abs, round } = Math, TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, BLUE = '#4d8dff', SHIELD = 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', CROSS = 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z';
/** The limit is 25 miles an hour; nobody gets a ticket for thirty. m/s */
export const LIMIT = 17;
/** How firmly they have you, 0..1. n: officers with a hand on you; still: you do not even try. Every press of Space takes PULL off. */
export const PULL = 0.1, grips = (g, dt, n, still) => (n ? min(1, (g || 0.3) + dt * (0.09 + 0.1 * n + (still ? 0.16 : 0))) : max(0, g - dt * 0.6));
/** What is left of the money: the city takes what is due, but never the fare home. All in cents. */
export const due = (cash, sum, keep = 290) => max(0, min(sum, cash - keep));
/** The bill of a hospital, before anybody haggles, and what they settle for. */
export function bill(cash, r = Math.random) { const L = [['The ride, eleven blocks', 128000 + round(r() * 40) * 1000], ['One aspirin', 8500], ['A form about the aspirin', 21000 + round(r() * 9) * 500], ['The gown (yours to keep)', 9600], ['Somebody looked in', 47500], ['Somebody else looked in', 47500]], A = L[0], B = L[1 + Math.floor(r() * 5) % 5], sum = L.reduce((q, l) => q + l[1], 0); return { lines: [A, B], sum, pays: due(cash, max(2500, min(60000, round((cash * 0.35) / 100) * 100))) }; }
/** Does a place always get the same draw? 0..1 */
export const lot = (x, y) => { const v = sin(round(x) * 12.9898 + round(y) * 78.233) * 43758.5453; return v - Math.floor(v); };

export function createLaw(play, rnd = Math.random) {
  const { me, walk, ui, store, low, cast } = play, { streets, traffic } = walk; if (!streets || !traffic) return { level: 0, crime() { return null; }, calm() {} };
  let night = 0, now = 0, t = 0, grip = 0, held = 0, doorT = 0, freeT = 0, talking = false, talkT = 0, excused = false, seq = null, shown = '', starKey = '', shoves = 0, shoveT = -99, starT = 0, quiet = false, under = null, orderT = 0, line = null, camT = -99, fastT = 0, paidT = -99, tookT = 0, warned = false; const done = {}, calls = new Map(), tickets = new Map(), marks = {}, sirens = [], blinkers = [], W = [];
  const say = (who, text, at) => ui.say(who, text, 0, at), P = (c) => c?.p || c, inside = () => !!walk.ins?.state || !!play.world || !!play.rooms?.room, vkey = () => { const V = play.vehicle; if (!V) return null; const c = play.drive?.car; return c ? `${c.t}/${c.no}` : V.kind || 'car'; };
  const look = { car: null, worn: null }, seenIn = {}, looks = () => { look.car = vkey(); const w = store.data?.worn; if (!w || typeof w !== 'object') look.worn = w || null; else if (w.coat !== seenIn.coat || w.hat !== seenIn.hat || w.eyes !== seenIn.eyes || look.worn == null) { seenIn.coat = w.coat; seenIn.hat = w.hat; seenIn.eyes = w.eyes; look.worn = `${w.coat || ''}|${w.hat || ''}|${w.eyes || ''}`; } return look; }; // the same coat, hat and glasses are the same person
  const heat = createHeat({ rnd, tell }), roads = createRoads({ streets, traffic, rnd, now: () => now, seen: (x, y) => hypot(x - me.x, y - me.y) < 90 && !!G.force?.visible(x, y) }), shunt = createShunt({ play }), G = { shunt, play, streets, traffic, roads, heat, me, low, rnd, night: () => night, hidden: inside, look: looks, talk, over: () => !!seq, pilot, eye };
  /** Who holds the wheel: in a chase the physics of the driving part, if it is there (such a car can miss a bend like you), else and for everything that needs an exact place our own way of following the road. */
  function pilot(car, plan) {
    const own = roads.bot(car, plan), B = !low && plan.chase && !plan.chase.foot && play.drive?.bot;
    const w = { plan, own, phys: null, bad: 0, get dead() { return !w.phys && own.dead; }, get arrived() { return own.arrived; }, stop() { own.stop(); if (w.phys) { w.phys.stop(); w.phys = null; shunt.take(car, own); } }, tick(dt) {
      if (!w.phys) shunt.tick(car, own, dt, true); if (!B || car.shunt > 0) return; const q = plan.chase, d = hypot(q.x - car.x, q.y - car.y), ahead = cos(atan2(q.y - car.y, q.x - car.x) - car.h); if (w.phys) { w.bad = car.v < 1 && abs(q.v || 0) > 3 ? w.bad + dt : 0; if (d > 60 || w.bad > 1.2 || w.phys.on === false) { w.phys.stop(); w.phys = null; shunt.take(car, own); w.bad = -4; } else w.phys.brain && (w.phys.brain.plan.v = plan.v); return; } if (w.bad < 0) { w.bad += dt; return; }
      if (d < 42 && d > 7 && ahead > 0.6 && own.v > 3 && abs(q.v || 0) > 4 && streets.clear(car.x, car.y, q.x, q.y) > 0.9) try { if (car.b) { car.b.vx = cos(car.h) * own.v; car.b.vy = sin(car.h) * own.v; } w.phys = B(car, { chase: q, v: plan.v, siren: plan.siren, ram: plan.ram, wild: true, slot: plan.side || 0 }); own.off = true; } catch (e) { console.error(e); w.phys = null; } } }; return w;
  }
  const force = (G.force = createForce(G)), lights = createLights(G), help = createHelp(G); play.group?.add(lights.group, help.group); const cop = () => force.cops.find((c) => c.d < 14 && c.reel <= 0) || null;

  // ---------------------------------------------------------------- what the rules have to tell
  function tell(what, d) {
    if (what === 'level') { if (!d.was && d.level) starT = t; /* the first seconds are for getting away */
      if (d.level > d.was) { if (!d.was) { force.alarm(low ? 5 : 3.5 + rnd() * 3); excused = false; } play.sound(d.level > 1 ? 'wanted' : 'whistle', me, 0.8); if (!warned && d.level === 1) { warned = true; ui.note('An officer wants a word. Stop and talk, or get out of sight.', { title: 'You have been noticed', icon: ui.icon?.(SHIELD) || '', ms: 6500 }); } else if (d.level === 2 && d.was < 2) ui.note('They want to hold you. Out of sight, off the street, another car, other clothes: it all helps.', { title: 'Wanted', icon: ui.icon?.(SHIELD) || '', ms: 6500 }); store.add?.('stars', d.level - d.was); if (d.level === 5) store.flag?.('five', true); }
      else if (!d.level && !quiet) { ui.note(pick(LINES.clear, rnd), { title: 'They have lost you', icon: ui.icon?.(SHIELD) || '' }); store.add?.('away', 1); } play.emit('wanted', d);
    } else if (what === 'call') { calls.set(d, d.who); const w = d.who; if (!w.t && hypot(w.x - me.x, w.y - me.y) < 24) say('', pick(CALLER, rnd), w); play.sound('phone', w, 0.5); }
    else if (what === 'called' || what === 'hush') { calls.delete(d); play.mark(`law-call-${d.id}`, null); }
  }
  // ---------------------------------------------------------------- who saw it
  /** Everybody who could have seen it: those close by with nothing in between, and the drivers next to it. The one it happened to first. */
  function witnesses(x, y, who) {
    W.length = 0; const all = [], add = (w, r) => { if (w === who || w.dead || w.gone > 0.5 || w.leave || w.duty || w.folk?.T || w === me) return; const d = hypot(w.x - x, w.y - y); if (d < r) all.push([d, w]); }; if (!inside()) { const Q = walk.people; for (const L of [Q?.walkers?.list, Q?.scenes?.list]) for (const w of L || []) add(w, 26); for (const c of traffic.cars) add(c, 17); } for (const w of cast?.list || []) add(w, inside() ? 14 : 26);
    all.sort((a, b) => a[0] - b[0]); if (who && who !== me && !who.dead && !who.folk?.T && who.x != null) for (let i = 0; i < 3; i++) W.push(who); for (const [d, w] of all) { if (W.length > 7) break; if (inside() || d < 4 || streets.clear(x, y, w.x, w.y) > 0.55) W.push(w); } return W;
  }
  /** Something against the law has happened. at: { x, y, who: whom it hurt, speed: how hard }. Gives back 'seen' (by an officer), 'call' (somebody is on the phone) or null. */
  function crime(kind, at = me) {
    const C = CRIMES[kind]; if (!C || seq || t - (done[kind] ?? -9) < 0.4) return null; const who = at.who || null, x = at.x ?? me.x, y = at.y ?? me.y; done[kind] = t; if (kind === 'fare' && who) kind = 'cab'; if ((kind === 'shove' || kind === 'fight' || kind === 'hit') && (who?.duty === 'police' || who?.police)) { done.police = t; kind = 'police'; }
    if (kind === 'crash' && at.speed != null && at.speed < 6) return null; if (kind === 'hit' && at.speed != null && at.speed < 2) return null; if (kind === 'shove') { if (t - shoveT > 40) shoves = 0; shoveT = t; if (++shoves < 2) return null; } // everybody bumps into somebody once
    const c = who?.duty === 'police' ? who : watched(x, y), L = looks(); return heat.crime(kind, { x, y, car: L.car, worn: L.worn }, { people: CRIMES[kind].cop ? [] : witnesses(x, y, who), cop: !!c });
  }
  const watched = (x, y) => { if (under) { for (const c of force.cops) if (c.under && c.reel <= 0 && hypot(c.p.x - x, c.p.y - y) < 26) return c; return null; } return inside() ? null : force.watched(x, y); };
  const mine = (c) => !!c && (c === play.drive?.car || c === play.vehicle || c === traffic.mine);
  play.on('car-in', (e) => { const c = e.car; if (e.stolen && c) { const k = c.police || c.t === 8 ? 'police' : 'car'; crime(k, { x: c.x, y: c.y, who: e.driver || null }); done.car = done.police = t; } const k = c && tickets.get(c); if (k?.due) { tickets.delete(c); if (c.owned) { const s = due(store.cash, 11500, 0); store.pay(s, 'Parking ticket'); ui.note(`${k.why}. ${dollars(11500)}. It was under the wiper.`, { title: 'Parking ticket' }); } else ui.note(`There is a ticket under the wiper: ${k.why.toLowerCase()}. It is not in your name.`, { title: 'Parking ticket' }); play.sound('paper', me, 0.7); } else if (c) tickets.delete(c); });
  play.on('car-out', (e) => { const c = e.car; if (!c || c.police) return; const why = parked(c); if (why) { if (tickets.size > 12) tickets.delete(tickets.keys().next().value); tickets.set(c, { t: 0, why, due: false }); } });
  play.on('crash', (e) => { const v = e.speed || 0; if (!mine(e.car)) { if (v > 6) { force.call(e.x, e.y, 75); } return; } const at = { x: e.x ?? me.x, y: e.y ?? me.y, who: e.who || null, speed: v }; if (e.with === 'person') { crime(e.who?.duty === 'police' ? 'police' : 'hit', at); done.hit = t; } else if (e.with === 'car' && e.who?.police) { if (v > 3) crime('ram', at); done.crash = t; } else if (e.with === 'car' || e.with === 'bus') { crime('crash', at); done.crash = t; } else if (v > 11 && watched(at.x, at.y)) crime('crash', at); });
  play.on('fall', (e) => { if (e.who && e.who !== me && (e.hard || 0) > 1) force.call(e.who.x, e.who.y, 60); }); play.on('ambulance', (e) => help.ambulance(e.who, e)); play.on('down', (e) => finish('down', e)); play.on('room-in', () => { grip = doorT = 0; });
  /** What is wrong with where this car stands, or null. */
  function parked(c) {
    if (streets.chunks) for (const q of streets.chunks.values()) { const H = q.props?.hydrants; if (H) for (let i = 0; i + 1 < H.length; i += 4) if (hypot(H[i] - c.x, H[i + 1] - c.y) < 4.2) return 'Fire hydrant'; } const k = streets.kerb(c.x, c.y); return k > 0.2 ? 'Parked on the sidewalk' : k < -3.1 && roads.near(c.x, c.y, null, 14).length ? 'Double parked' : null;
  }

  // ---------------------------------------------------------------- everyday order
  function order(dt) {
    for (const [c, k] of tickets) { k.t += dt; if (!k.due && k.t > 45 && hypot(c.x - me.x, c.y - me.y) > 18) k.due = true; if (c.gone) tickets.delete(c); }
    const V = play.vehicle; if (!V || inside() || V.kind === 'boat') { line = null; fastT = 0; return; } const v = abs(V.v || 0), motor = V.kind === 'car' || V.kind === 'moped'; if (motor && v > LIMIT) { fastT += dt; if (fastT > 1.1 && t - (done.speed ?? -99) > 30 && watched(V.x, V.y)) { crime('speed', V); fastT = 0; } } else fastT = max(0, fastT - dt * 2);
    if ((orderT -= dt) > 0) return; orderT = 0.1; const N = roads.near(V.x, V.y, V.h, 10), end = (q) => q.g.nodes[q.d > 0 ? q.e.b : q.e.a]; let n = N[0]; if (!n) { line = null; return; } if (!end(n)?.signal) n = N.find((q) => end(q)?.signal && hypot(end(q).x - end(n).x, end(q).y - end(n).y) < 3) || n; /* where two tiles meet a junction is there twice, and only one of the two knows its lights */ const e = n.e, node = end(n), left = traffic.roads.stopAt(e, n.d) - n.u - (V.len || 2) / 2, right = cos(V.h - traffic.roads.at(e, n.d, 0, n.u)[2]) > 0.7;
    if (line && line.left > 0 && right && v > 2.2 && ((line.e === e && line.d === n.d && left <= 0) || (line.e !== e && line.left < 5)) && line.red) { line.left = -1; ran(line.node, motor); } if (node?.signal && !e.inner && right && left < 30) { const S = (line && line.e === e && line.d === n.d ? line : (line = { e, d: n.d, node, left, red: false })); S.left = left; S.red = left > -0.5 && light(n.d > 0 ? e.gb : e.ga, phase(node.x, node.y, now)) === 2; } else if (!line || line.e === e) line = null;
  }
  /** Over the line on red. One junction in five has a camera. */
  function ran(node, motor) { if (watched(me.x, me.y)) { if (t - (done.red ?? -99) > 25) crime('red', me); } else if (motor && lot(node.x, node.y) < 0.2 && t - camT > 60) { camT = t; play.sound('camera', node, 0.8); flash(); const s = due(store.cash, 5000, 0); store.pay(s, 'Red light camera'); ui.note(`${walk.hud?.streetAt?.(me.x, me.y)?.name || 'This corner'} has a camera. ${dollars(5000)}. Not a good picture of you, either.`, { title: 'Red light' }); } }
  function flash() { const c = canvas(); if (!c || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return; c.style.transition = 'none'; c.style.filter = 'brightness(1.6)'; setTimeout(() => { if (seq) return; c.style.transition = 'filter .35s'; c.style.filter = ''; }, 60); }
  /** Over the turnstile instead of through it (called by inside.js). True: that was a jump, nobody has paid. */
  function leap() { store.add?.('leaps', 1); const c = watched(me.x, me.y); app().toast?.(c ? 'Over the top. In front of an officer.' : 'Over the top. You saved $3.'); if (c) { c.p.turn(me); crime('fare', me); } return true; }
  const app = () => play.app || {}, canvas = () => app().map?.getCanvas?.() || null;

  // ---------------------------------------------------------------- a word with an officer
  async function talk(c, asked = false) {
    if (talking || seq || play.busy || (!asked && t < talkT) || heat.level !== 1) return; talking = true; const p = P(c), V = play.vehicle, kind = heat.worst || 'shove', fine = heat.fine, cash = store.cash, can = cash >= fine, why = pick(WHY[kind] || WHY.shove, rnd), O = []; p.turn?.(me); if (can) O.push({ text: 'Pay it', value: 'pay', note: dollars(fine) }); else O.push({ text: cash > 290 ? 'This is all I have' : 'I am broke', value: 'some', note: cash > 290 ? dollars(due(cash, fine)) : '' }); if (!excused) O.push({ text: `"${pick(EXCUSES, rnd)}"`, value: 'excuse' }); O.push({ text: V ? 'Drive off' : 'Run', value: 'run', note: 'They will come after you' });
    let r = null; try { r = await ui.ask({ who: p.name || 'Officer', at: p, text: `${why} ${dollars(fine)} for ${CRIMES[kind].name}.`, options: O }); } finally { talking = false; } if (seq || heat.level !== 1) return;
    if (r === 'pay' || r === 'some') settle(c, r === 'pay' ? fine : due(cash, fine), kind); else if (r === 'excuse') { excused = true; if (rnd() < 0.35) { say(p.name, pick(EXCUSE.yes, rnd), p); store.add?.('excused', 1); peace(); } else { say(p.name, pick(EXCUSE.no, rnd), p); settle(c, due(store.cash, fine + 2500), kind, true); } } else if (r === 'run') { say(p.name, pick(FLEE, rnd), p); c.reel = max(c.reel || 0, 1.1); heat.crime('flee', { x: me.x, y: me.y, ...looks() }, { cop: true }); talkT = t + 4; } else talkT = t + 5;
  }
  /** Paid is paid: the matter is over. A car that is not yours stays here. */
  function settle(c, sum, kind, mute) { const p = P(c); store.pay(sum, `Ticket: ${CRIMES[kind].name}`); play.sound('paper', p, 0.8); if (!mute) say(p.name, pick(PAID, rnd), p); if (heat.sheet.has('car') && play.vehicle) { const b = play.wheels?.bike; getOut(); if (b && !b.share) b.owned = false; ui.note('The car goes back to its owner. She says thank you, more or less.', { title: 'Nice car, though' }); } store.add?.('tickets', 1); paidT = t; peace(); }
  function peace() { quiet = true; heat.clear(); quiet = false; grip = doorT = 0; talkT = t + 6; for (const c of force.cops) { c.state = 'idle'; c.wait = 3; c.p.stop(); } }
  function getOut() { try { const c = play.drive?.car; if (c && play.drive.leave) play.drive.leave(); else if (play.vehicle) play.wheels?.off?.(); } catch (e) { console.error(e); } }

  // ---------------------------------------------------------------- hands on you
  function hands(dt) {
    const L = heat.level, V = play.vehicle, hid = inside() && !under; held = 0; if (L < 2 || seq || hid || freeT > 0) { freeT -= dt; if (L < 2 || hid) { grip = max(0, grip - dt); doorT = 0; } if (shown === 'free' && (grip <= 0 || freeT > 0)) unshow(); return; }
    const soft = min(1, 0.4 + (t - starT) * 0.075); let door = 0; for (const c of force.cops) { if (c.reel > 0 || c.p.leave) continue; if (V) { const dx = c.p.x - V.x, dy = c.p.y - V.y, f = dx * cos(V.h) + dy * sin(V.h), l = -dx * sin(V.h) + dy * cos(V.h); if (abs(f) < (V.len || 2) / 2 + 0.7 && abs(l) < (V.w || 0.8) / 2 + 0.95) door++; } else if (c.d < 1.35 && abs((c.p.z || 0) - me.z) < 1.2) held++; }
    if (V) { doorT = door && abs(V.v || 0) < 1.3 ? doorT + dt * soft * (0.8 + 0.2 * door) : max(0, doorT - dt * 2); if (doorT > 2.4) { doorT = 0; tookT = t; say('', pick(LINES.door, rnd), force.cops[0]?.p); getOut(); if (play.vehicle) { grip = 1; } else grip = 0.42; } } else if (held && !(grip > 0)) { const c = force.cops.find((q) => q.d < 1.4); if (c) c.p.say(pick(LINES.grab, rnd)); play.sound('shove', me, 0.7); }
    const was = grip; if (!V) grip = grips(grip, dt * soft, held, me.speed < 0.6 && !talking); if (grip > 0 && held) { shown = 'free'; ui.goal(ctlTouch() ? 'Break free: tap jump' : 'Break free: Space', { of: grip }); } else if (shown === 'free' && grip <= 0) unshow(); if (grip >= 1) return finish('busted'); if (was > 0 && grip <= 0 && held) loose();
  }
  const ctlTouch = () => !!play.ctl?.st?.touch, unshow = () => { shown = ''; if (!ui.goalNow || /^Break free/.test(ui.goalNow.text || '')) ui.goal(null); };
  /** Torn away: they stumble, and there is a moment to run. */
  function loose() { grip = 0; freeT = 1.5; unshow(); let n = 0; for (const c of force.cops) if (c.d < 2.6) { c.reel = 1.9 + rnd() * 0.7; const a = atan2(c.p.y - me.y, c.p.x - me.x); c.p.x += cos(a) * 0.35; c.p.y += sin(a) * 0.35; if (!n++) c.p.say(pick(LINES.reel, rnd)); } play.sound('shove', me, 1); store.add?.('slips', 1); }

  // ---------------------------------------------------------------- how it ends
  /** kind 'busted': they have you; 'down': your health is used up. Slow and grey. Then an arrest is written up on the spot and you go on from where you are (nobody is carried across the city for getting out of a car), and whoever is out cold wakes up in front of the nearest hospital. */
  function finish(kind, o = {}) {
    if (seq) return; const V = play.vehicle, at = { x: me.x, y: me.y }, H = kind === 'busted' ? null : nearest('hospital', at.x, at.y), S = (seq = { kind, H, t: 0, spot: undefined, moving: false, fine: round((heat.fine * (o.off ?? 1)) / 100) * 100 + (o.off ? 0 : max(0, heat.level - 1) * 4000), why: o.why || '' }); ui.close?.(); unshow(); for (const id of [...play.marks.keys()]) if (/^law/.test(id)) play.mark(id, null); if (V) getOut();
    const c = canvas(); if (c) { c.style.transition = 'filter 1.3s ease-out'; c.style.filter = 'grayscale(1) contrast(1.12) brightness(.82)'; } walk.pace = 0.32; if (kind === 'busted') { ui.card('Busted', o.off ? 'You came quietly. That is worth something.' : pick(['You have the right to remain silent. Try it.', 'Mind your head getting in.', 'That was a nice run. It really was.', 'Somebody call your mother.'], rnd), 'lost', 4600); play.sound('busted', me, 1); play.emit('busted', {}); store.add?.('busted', 1); } else { ui.card('Out cold', pick(['The city keeps going. You need a minute.', 'Somebody already moved your hat out of the bike lane.', 'Everybody walked around you. Politely.'], rnd), 'lost', 4600); play.sound('lost', me, 1); store.add?.('out', 1); }
    if (H) Promise.resolve().then(() => walk.drop?.({ x: H.x, y: H.y, name: H.name }, 60)).then((s) => { S.spot = s || null; }, () => { S.spot = null; }); else S.spot = null;
  }
  function sequence(rdt) {
    const S = seq; S.t += rdt; if (S.moving || S.t < 3.6 || (S.spot === undefined && S.t < 10)) { if (S.moving && S.t > 24) after(S); return; } S.moving = true; if (S.kind === 'busted') return after(S); const s = S.spot, name = S.H ? `${S.H.name}, ${S.H.address}` : ''; if (!s || !play.move) { play.hooks?.reset?.(); return after(S); }
    const a = Math.atan2(s.spot ? -s.spot.nx : 0, s.spot ? s.spot.ny : 1); Promise.resolve(play.move({ ...s, stay: false, heading: s.heading ?? a }, name)).then(() => after(S), () => after(S));
  }
  function after(S) {
    if (S.ended) return; S.ended = true; seq = null; clean(); if (S.kind === 'busted') peace(); /* they get back into their cars */ else { quiet = true; heat.clear(); quiet = false; force.clear(); } grip = doorT = 0; talkT = t + 8; const cash = store.cash; if (S.kind === 'busted') { if (store.health <= 0) store.heal(100); const s = due(cash, S.fine); store.pay(s, 'Fine'); ui.note(s < S.fine ? `The fine was ${dollars(S.fine)}. They took ${dollars(s)} and left you the train fare.` : `${dollars(s)}, a long talk and a longer form. You are free to go.`, { title: 'Released', icon: ui.icon?.(SHIELD) || '', ms: 9000 }); }
    else { const b = bill(cash, rnd); store.heal(100); store.pay(b.pays, 'Hospital'); ui.note(`${b.lines.map(([n, c]) => `${n}: ${dollars(c)}`).join('. ')}. In total ${dollars(b.sum)}. You settled for ${dollars(b.pays)}.`, { title: S.H?.name || 'Hospital', icon: ui.icon?.(CROSS) || '', ms: 11000 }); }
  }
  function clean() { walk.pace = 1; const c = canvas(); if (c) { c.style.transition = 'filter .7s'; c.style.filter = ''; } }

  // ---------------------------------------------------------------- the officers in a station
  function station() {
    const S = walk.ins?.state, h = S?.kind === 'hall' ? S.hall : null; if (under && (!h || under.id !== S.id)) { for (const c of force.cops.slice()) if (c.under) { c.p.dead = true; force.dropCop(c); } under = null; } if (!h || under) return; under = { id: S.id, n: 0 }; const u = lot((S.id || '').split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973, 3); if (u > 0.42 && !heat.level) return;
    const free = (l, s) => h.boxes.every((b) => l < b[0] - 0.4 || l > b[1] + 0.4 || s < b[2] - 0.4 || s > b[3] + 0.4), z = me.z; let n = 0; for (const s of [3.0, 3.8, 4.8, 2.2]) for (const l of [2.6, 3.5, -2.6, -3.5, 1.6, -1.6, 4.4, -4.4]) { if (n >= (low ? 1 : 2) || !free(l, s) || s > h.S1 - 1) continue; if (n && hypot(l - under.l, s - under.s) > 1.6) continue; if (n && hypot(l - under.l, s - under.s) < 0.7) continue; const c = force.addCop(h.X + l, h.Y + s, -Math.PI / 2 + (rnd() - 0.5) * 0.6, { role: 'post', under: true, street: false, z }); if (c) { c.home = { x: c.p.x, y: c.p.y, h: c.p.heading }; c.wait = 4 + rnd() * 6; if (!n) { under.l = l; under.s = s; } n++; } } under.n = n;
  }
  /** The light from above by night, the eyes from above by day. */
  function eye() { const H = lights.heli; if (!(H.on > 0) || inside()) return false; const d = hypot(H.x - me.x, H.y - me.y); return d < 120 && hypot(H.aim.x - me.x, H.aim.y - me.y) < (night > 0.25 ? 8 : 15) && streets.clear(H.x, H.y, me.x, me.y) > 0.5; }
  const above = { x: 0, y: 0 }, aim = { x: 0, y: 0, fast: false }; let heliT = 0, sweep = 0;
  function sky(dt) {
    const up = heat.level >= 4 && t - starT > (heat.level > 4 ? 0 : 5) && !low || (low && heat.level >= 5); if (!up) { lights.fly(dt, null, null, night); return; } const c = force.prey, s = inside() ? heat.last : force.seen ? c : heat.last; if ((heliT -= dt) <= 0) { heliT = 0.6; const n = roads.near(s.x, s.y, null, 40)[0]; if (n) { let b = null, bd = 1e9; for (const o of [34, -34]) { const p = traffic.roads.at(n.e, n.d, 0, n.u + o), q = hypot(p[0] - lights.heli.x, p[1] - lights.heli.y); if (q < bd) { bd = q; b = [p[0], p[1]]; } } above.x = b[0]; above.y = b[1]; } else { above.x = s.x + 20; above.y = s.y; } }
    sweep += dt * 0.42; if (force.seen && !inside()) { aim.x = c.x; aim.y = c.y; aim.fast = true; } else { const r = heat.radius * 0.42 * (0.55 + 0.45 * sin(sweep * 0.61)); aim.x = heat.last.x + cos(sweep) * r; aim.y = heat.last.y + sin(sweep) * r; aim.fast = false; } lights.fly(dt, above, aim, night);
  }

  // ---------------------------------------------------------------- the screen
  function screen() {
    const L = heat.level, s = L && heat.state === 'search', k = `${L}${s}`; if (k !== starKey) { starKey = k; ui.stars(L, !!s); }
    if (L && !inside() || L && s) { const m = (marks.ring ||= { color: BLUE, small: true, name: 'They are looking here', ring: 1 }); m.x = heat.last.x; m.y = heat.last.y; m.ring = s ? heat.radius * (1 - 0.35 * heat.cooled) : 0; m.color = BLUE; m.map = !!s; if (!play.marks.has('law')) play.mark('law', m); } else if (play.marks.has('law')) play.mark('law', null);
    let i = 0; if (L) for (const u of force.units) { if (i >= 6 || !u.lights || u.car.d > 230) continue; const m = (marks[i] ||= { color: BLUE, small: true, name: 'Police' }); m.x = u.car.x; m.y = u.car.y; if (!play.marks.has(`law-u${i}`)) play.mark(`law-u${i}`, m); i++; } if (L) for (const c of force.cops) { if (i >= 6 || c.unit || c.d > 90) continue; const m = (marks[i] ||= { color: BLUE, small: true, name: 'Police' }); m.x = c.p.x; m.y = c.p.y; if (!play.marks.has(`law-u${i}`)) play.mark(`law-u${i}`, m); i++; } for (; i < 6; i++) if (play.marks.has(`law-u${i}`)) play.mark(`law-u${i}`, null);
    for (const [c, w] of calls) { const id = `law-call-${c.id}`; const m = (c.mark ||= { color: '#ffb020', icon: '!', name: 'Calling the police' }); m.x = w.x; m.y = w.y; if (!play.marks.has(id)) play.mark(id, m); }
  }

  let trouble = 0;
  function update(dt, in_, ctx = {}) {
    t += dt; now = (ctx.now ?? play.now ?? 0) / 1000; night = ctx.env?.night ?? night; const real = dt / (walk.pace || 1); if (seq) sequence(real); const hid = inside(), L = looks();
    station(); heat.update(dt, { seen: force.seen, x: me.x, y: me.y, car: L.car, worn: L.worn, under: hid && !under }); for (const w of calls.values()) { if (w.t != null && w.len) continue; w.mad = 0.5; if (w.goal) w.stop?.(); }
    force.update(dt); if (!in_) { roads.update(dt); sirens.length = blinkers.length = 0; for (const c of traffic.extra) { if (c.flash) blinkers.push(c); if (c.siren && !c.off) { const b = roads.bots.find((q) => q.car === c); sirens.push({ x: c.x, y: c.y, h: c.h, stuck: !!b && b.idle > 1.2 }); } } roads.yieldTo(sirens, dt); if (ctx.camera) { help.update(dt, ctx.camera, night); sky(dt); lights.update(dt, blinkers, night, ctx.camera); } else help.update(dt, null, night); order(dt); } hands(dt); screen();
  }
  const law = {
    /** 0..5: how much they want you. */ get level() { return heat.level; }, get state() { return heat.state; }, get heat() { return heat; }, /** Have they somebody in sight? */ get seen() { return force.seen; },
    crime, /** Everything is forgotten. */ calm() { peace(); }, /** Somebody lies on the ground and needs help. */ ambulance: (who, at) => help.ambulance(who, at || who), leap,
    /** The helicopter, while it is there: { x, y, z }. */ get heli() { return lights.heli.on > 0 ? lights.heli : null; }, sirens, /** They have you (or you have given up). */ bust: (o) => finish('busted', o), get over() { return !!seq; }, /** What they would describe you by: { car, worn }. */ look: looks, /** 0..1: how firmly they hold you. */ get grip() { return grip; }, force, roads, help, lights,
    update(dt, in_, ctx) { try { update(dt, in_, ctx); trouble = 0; } catch (e) { if (!trouble++) console.error('law', e); if (trouble === 40) law.reset(); } },
    /** While they have you, your feet do little; while it is over, nothing. */
    move(inp, dt, jump) { if (seq) { inp.x = inp.y = 0; return true; } if (grip > 0 && held) { if (jump) { grip = max(0, grip - PULL); if (grip <= 0) loose(); } inp.x *= 0.3; inp.y *= 0.3; inp.run = false; } return false; },
    offer() {
      if (seq || talking) return null; const L = heat.level, V = play.vehicle; if (!V) for (const [c, w] of calls) { if (w.len) continue; const d = hypot(w.x - me.x, w.y - me.y); if (d < 2.7) return { text: 'Talk them out of it: $20', d: d * 0.5, run() { if (store.cash < 2000) return say('', 'You have less than I do.', w); if (!store.pay(2000, 'A misunderstanding')) return; if (rnd() < 0.72) { say('', pick(TALKED.yes, rnd), w); heat.hush(w); } else say('', pick(TALKED.no, rnd), w); } }; }
      let b = null, bd = L ? 5 : 2.5; for (const c of force.cops) if (c.d < bd && c.reel <= 0) { bd = c.d; b = c; } if (L >= 2 && b && force.seen && !V) return { text: 'Give up', d: bd + 1, run() { finish('busted', { off: 0.6 }); } }; if (L === 1 && b && bd < 3.4 && !V) return { text: 'Talk to the officer', d: bd, run() { talk(b, true); } };
      if (L || V) return null; if (b) return { text: 'Ask the officer', d: bd, run() { b.p.stop(); b.p.turn(me); b.wait = max(b.wait, 4); b.p.say(pick(under ? LINES.beat.slice(1) : LINES.beat, rnd)); } }; for (const j of help.jobs) for (const p of j.crew || []) { const d = hypot(p.x - me.x, p.y - me.y); if (d < 2.4) return { text: p.duty === 'fire' ? 'Ask what is burning' : 'Ask if they are all right', d, run() { p.turn(me); p.say(pick(p.duty === 'fire' ? FIRE : MEDIC.slice(2), rnd)); j.line = 14; } }; } return null;
    },
    reset() { const S = seq; quiet = true; heat.clear(); quiet = false; force.clear(); help.clear(); roads.clear(); lights.clear(); tickets.clear(); calls.clear(); for (const id of [...play.marks.keys()]) if (/^law/.test(id)) play.mark(id, null); grip = doorT = held = freeT = 0; under = line = null; talking = false; unshow(); ui.stars(0, false); starKey = ''; clean(); if (S && !S.moving) seq = null; if (!seq && store.health <= 0) store.heal(100); },
  };
  return law;
}
