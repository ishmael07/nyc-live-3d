// Trips: what one can choose from (walk, subway, car, cab, bike), following along, and saying what to do next. The drive itself is followed by play/car/guide.js, with the same rules (follow.js).
import { plan, patternTrips } from './transit.js';
import { miles, mins, tell as words } from './format.js';
import { Follow, Clock, here, say, lanesFor, changed, choose, saidAgo, iconOf } from './follow.js';
import { Pace, fare, cabWait, hourOf, partOf, LIGHT } from './eta.js';
import { createMemory } from './memory.js';
import { legsLeft } from './climb.js';
import { pace as uphill } from '../feel.js';
export const WALKC = '#b07cff', DONEC = '#7d8693';
export { miles, mins };
const { hypot, max, min } = Math, GUESS = { walk: 1.4, bike: 3.9, car: 3.2 };

/** doors: street entrances { x, y, h, k, id }. place(): where the player is: { kind: 'street' | 'station' | 'train' | 'bus', id, train } */
export function createNav({ net, live, store, doors, me, place }) {
  let trip = null, tick = 0, said = '', busy = 0, guess = null, pace = null, clk = null, note = null, had = null, spot = null, spotT = 0, wrong = 0; const mem = createMemory(); here.mem = mem; pace = new Pace(mem.pace);
  const routeOf = (l) => net.route(l.live || l.route), same = (a, b) => net.stops[a]?.c === net.stops[b]?.c, ride = () => { const v = here.app?.walkPlay?.()?.vehicle; return v && v.x != null ? v : null; }, at = () => ride() || me, bikes = (v) => v && /bike|scooter/.test(v.kind), motor = (v) => v && /car|moped/.test(v.kind), indoors = () => !!here.app?.walkPlay?.()?.world;
  const trips = () => { const l = live.upcoming?.length > 60 ? live.upcoming : null; if (l) return l; const now = live.now(); if (!guess || now - guess.at > 1200) guess = { at: now, l: patternTrips(net, now) }; return guess.l; };
  const line = (l) => { const o = []; for (let i = 1; i < l.stops.length; i++) { const h = net.hop(l.stops[i - 1], l.stops[i], l.dir); if (!h) { const s = net.stops[l.stops[i]]; if (s) o.push(s.x, s.y); continue; } for (const e of h) for (let k = 0; k < e.f.length; k += 3) o.push(e.f[k], e.f[k + 1]); } return o; };
  /** How long a walk takes this player: his own pace and the lights on the way. */
  const afoot = (r) => legsLeft(r) / pace.v + (r.lights ? r.lights.length * LIGHT : 0), eff = () => 1 / (1 / pace.v + 0.045);
  const straight = (a, b) => { const len = hypot(a[0] - b[0], a[1] - b[1]); return { pts: [...a, ...b], at: [0, len], len, bare: true, steps: [{ kind: 'start', name: '', at: 0, x: a[0], y: a[1] }, { kind: 'arrive', name: '', at: len, x: b[0], y: b[1] }] }; };
  const walkLeg = async (l) => { // a station has several entrances: the shortest way really is measured along the streets, not guessed
    const d = l.enter || l.exit, end = l.enter ? l.from : l.to; let r = null; if (d) { const near = doors.filter((q) => q.id === d.id).map((q) => [q === d ? -1 : hypot(q.x - end[0], q.y - end[1]), q]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((q) => q[1]);
      for (const [i, w] of (await Promise.all(near.map((q) => store.route(l.enter ? end : [q.x, q.y], l.enter ? [q.x, q.y] : end).catch(() => null)))).entries()) if (w && (!r || w.len < r.len - 5)) { r = w; const q = near[i]; if (l.enter) { l.enter = q; l.to = [q.x, q.y]; } else { l.exit = q; l.from = [q.x, q.y]; } } } else r = await store.route(l.from, l.to).catch(() => null);
    if (r) { l.route = r; l.dur += afoot(r) - l.len / eff(); l.len = r.len; } else l.route = straight(l.from, l.to); return l; };
  const sum = (o) => { o.end = o.start; for (const l of o.legs) { if (l.kind === 'ride') { l.wait = max(0, l.dep - o.end); o.end = max(o.end, l.arr); } else o.end += l.dur; } o.dur = o.end - o.start; o.walk = o.legs.reduce((s, l) => s + (l.kind === 'walk' ? l.len : 0), 0); o.mode = o.legs.some((l) => l.kind === 'ride') ? 'subway' : 'walk'; o.by ||= o.mode; return o; };
  const start0 = () => { const p = place(); if (p.kind === 'station' || p.kind === 'train') { const s = net.stops[p.id]; if (s) return [s.x, s.y]; } const v = at(); return [v.x, v.y]; };
  /** What a trip to { x, y, name } on foot and by train could look like. */
  async function options(to, from = start0()) {
    const all = plan({ net, trips: trips(), doors, from, to: [to.x, to.y], now: live.now(), pace: eff() }), walk = all.find((o) => o.legs.length === 1), rail = all.filter((o) => o !== walk), out = [];
    if (walk && walk.legs[0].len < 9000) out.push(walk); for (const o of rail) if (out.filter((q) => q !== walk).length < 2) out.push(o); if (!out.length && walk) out.push(walk);
    await Promise.all(out.flatMap((o) => o.legs.filter((l) => l.kind === 'walk').map(walkLeg))); for (const o of out) { sum(o); o.to = to; } return out.sort((a, b) => a.dur - b.dur);
  }
  const single = (by, w, to, from) => ({ by, mode: by, to, start: live.now(), via: w.via, len: w.len, gap: w.gap || 0 });
  let mine = null; const dockList = async () => { const D = here.app?.walkPlay?.()?.wheels?.docks; await D?.start?.(); return D?.all || []; };
  /** The parked car of the player, if there is one: { x, y }. */
  const parked = () => { const c = mine; return c && !c.gone && hypot(c.x - me.x, c.y - me.y) < 4000 ? c : null; };
  /** Everything one can choose from: [{ by: 'walk' | 'subway' | 'drive' | 'cab' | 'bike', ways: [option, ...] }], in a fixed order, with the fastest marked. An option: { by, via, dur: seconds, len: metres, legs, fare?, wait?, gap: how far from the goal the streets end }. got(list) is called each time another kind of trip is ready. */
  async function choices(to, got = () => {}) {
    const from = start0(), P = [to.x, to.y], v = ride(), D = hypot(from[0] - P[0], from[1] - P[1]), now = live.now(), when = hourOf(now * 1000), part = partOf(...from), out = new Map(), z = v?.z ?? null, h = v && v.v > 2 ? v.h : null, order = ['walk', 'subway', 'drive', 'cab', 'bike'];
    const list = () => { const L = order.filter((k) => out.get(k)?.length).map((k) => ({ by: k, ways: out.get(k) })); let b = null; const cost = (l) => Math.round(l.ways[0].dur / 60) + (l.ways[0].gap > 60 ? 60 : 0); /* one that ends in front of the water is not the fastest */ for (const l of L) if (!b || cost(l) < cost(b)) b = l; for (const l of L) l.best = l === b; return L; }, put = (k, w) => { for (const o of w) { o.end = o.start + o.dur; } out.set(k, w.sort((a, b) => a.dur - b.dur)); got(list()); };
    const foot = async () => { if (D > 11000 || !store.ways) return; const W = await store.ways('walk', from, P, { most: 3 }); put('walk', W.filter((w) => w.len < 14000).map((w) => ({ ...single('walk', w, to), mode: 'walk', dur: afoot(w), walk: w.len, legs: [{ kind: 'walk', from, to: P, len: w.len, dur: afoot(w), route: w }] }))); };
    const rail = async () => { const o = (await options(to, from)).filter((q) => q.mode === 'subway'); for (const q of o) { q.by = 'subway'; q.len = q.walk; { const e = q.legs[q.legs.length - 1].route; q.gap = e?.bare ? 0 : e?.gap || 0; } const r = q.legs.find((l) => l.kind === 'ride'); q.via = net.stops[r.from].n; } const w = out.get('walk')?.[0]; put('subway', o.filter((q) => !w || q.dur < w.dur * 1.8 + 300)); };
    const car = async () => { if (D < 150 && !motor(v)) return; const W = await store.ways('car', from, P, { h, z, at: now * 1000, most: 3 }), k = mem.k.car, own = motor(v) ? null : parked(); if (!W.length || W[0].gap > 600) return;
      let first = []; if (own && !v) { const l = { kind: 'walk', from, to: [own.x, own.y], len: 0, dur: 0, car: true }; l.route = await store.route(from, l.to).catch(() => null) || straight(from, l.to); l.len = l.route.len; l.dur = afoot(l.route); first = [l]; const A = await store.ways('car', l.to, P, { at: now * 1000, most: 3 }); if (A.length) W.splice(0, W.length, ...A); }
      const lead = first.reduce((s, l) => s + l.dur, 0) + (motor(v) ? 0 : 20); put('drive', W.map((w) => ({ ...single('drive', w, to), dur: lead + w.time * k, legs: [...first, { kind: 'car', from: first[0]?.to || from, to: P, len: w.len, dur: w.time * k, route: w }] })));
    };
    const taxi = async () => { if (D < 150 || motor(v)) return; const W = await store.ways('cab', from, P, { at: now * 1000, most: 1 }), w0 = cabWait(part, when); if (!W.length || W[0].gap > 600) return; put('cab', W.slice(0, 1).map((w) => ({ ...single('cab', w, to), wait: w0, dur: w0 + w.time, fare: fare(w.len, { time: w.time, when, from, to: P }), legs: [{ kind: 'car', cab: true, from, to: P, len: w.len, dur: w.time, route: w }] }))); };
    const bike = async () => { if ((D < 250 && !bikes(v)) || D > 26000) return; let a = from, first = []; if (!bikes(v)) { const L = await dockList(); let d = null, bd = 900; for (const s of L) { const q = hypot(s.x - from[0], s.y - from[1]) + hypot(s.x - P[0], s.y - P[1]) * 0.15 - D * 0.15; if (q < bd) { bd = q; d = s; } } if (!d) return; a = [d.x, d.y]; const l = { kind: 'walk', from, to: a, len: 0, dur: 0, dock: d }; l.route = await store.route(from, a).catch(() => null) || straight(from, a); l.len = l.route.len; l.dur = afoot(l.route) + 40; /* unlocking it */ first = [l]; }
      const W = await store.ways('bike', a, P, { h: bikes(v) ? h : null, most: 3 }), k = mem.k.bike; if (!W.length || W[0].gap > 600) return; const lead = first.reduce((s, l) => s + l.dur, 0); put('bike', W.map((w) => ({ ...single('bike', w, to), dur: lead + w.time * k, legs: [...first, { kind: 'bike', from: a, to: P, len: w.len, dur: w.time * k, route: w }] }))); };
    if (motor(v)) { await car().catch(() => {}); return list(); } if (bikes(v)) { await bike().catch(() => {}); return list(); } // whoever sits in a car is told the way for cars
    await foot().catch(() => {}); await Promise.all([rail(), ...(store.ways ? [car(), taxi(), bike()] : [])].map((p) => p?.catch?.(() => {}))); return list();
  }
  const leg = () => trip?.legs[trip.i];
  function start(o) { trip = { ...o, legs: o.legs.map((l) => ({ ...l })), i: 0, prog: 0, seg: 0, end0: o.end }; had = null; said = ''; clk = null; wrong = 0; const l = o.legs[o.legs.length - 1]; if (l?.kind === 'car') choose(o.to, l.route); api.version++; skip(); tick = 0; }
  function stop() { trip = null; note = null; had = null; api.version++; tick = 0; }
  // when already in the station or on the train, the way there is behind us
  function skip() { const p = place(); if (!trip) return; if ((p.kind === 'station' || p.kind === 'train') && leg()?.kind === 'walk' && trip.legs[trip.i + 1]?.kind === 'ride') trip.i++; const v = ride(), k = trip.legs.findIndex((l) => l.kind === 'bike'); if (bikes(v) && k > trip.i) trip.i = k; }
  const follow = (l) => { if (!had || had.way !== l.route) { const f = new Follow(l.route, l.kind === 'bike' ? 'bike' : 'walk', l.enter ? `the ${net.stops[l.station].n} entrance` : l.dock ? 'the bikes' : l.car ? 'your car' : trip.to.name === 'Dropped pin' ? 'your pin' : trip.to.name); f.caller.key = had?.caller.key; f.caller.done = had?.caller.done || 0; had = f; } return had; };
  /** Another way from here to the end of this part of the trip. The old one stays on the screen until the new one is there. */
  async function again(why = '') { if (busy || !trip) return; busy = 1; const T = trip, l = leg(), v = at(); try { const r = l.kind === 'bike' ? await store.drive([v.x, v.y], l.to, v.v > 2 ? v.h : null, true) : await store.route([me.x, me.y], l.to); if (r && trip === T && leg() === l) { const was = clk?.count.left; l.route = r; l.len = r.len; trip.prog = trip.seg = 0; follow(l).see(v.x, v.y); api.version++; const left = rest(); const d = was == null ? 0 : left - was; clk?.fresh(left); tell(why || changed(d)); wrong = 0; } } catch { /* try again later */ } busy = 0; }
  const tell = (t, s = 6) => { note = { t, until: live.now() + s }; };
  // the next train that does what this leg needs, even if the planned one is gone. from: the earliest moment one can be on the platform
  function next(l, from = live.now()) { const now = live.now(); let b = null; for (const u of live.upcoming?.length ? live.upcoming : trips()) { if (u.dir !== l.dir) continue; const s = u.stops, a = s.findIndex((q) => q.id === l.from); if (a < 0) continue; const e = s.findIndex((q, i) => i > a && q.id === l.to); if (e < 0) continue; const t = s[a].dep || s[a].arr; const stand = Math.abs(t - now) < 90 && stands(u.id, l.from, now); if (t < from - 5 && !(stand && from <= now + 1)) continue; if (!b || t < b.t) b = { t, u, here: stand, route: u.route, head: net.stops[s[s.length - 1].id]?.n, arr: s[e].arr || s[e].dep }; } return b; }
  // a train whose time has passed can still stand there with its doors open
  const stands = (id, stop, now) => { const T = live.trains?.get?.(id), w = T?.where?.(now); return !!w?.at && same(T.path?.ids[w.i], stop); };
  /** Seconds from now to the goal, with the trains that really run. */
  function rest() {
    const now = live.now(), p = place(); let t = now; trip.legs.forEach((l, i) => { if (i < trip.i) return; const cur = i === trip.i; if (l.kind === 'walk') { if (cur && had?.way === l.route && p.kind === 'street') t += had.rest(pace.v) + (l.enter ? 95 : 0); else t += (l.route ? afoot(l.route) : l.dur) + (l.enter ? 95 : l.exit ? 75 : 0); } else if (l.kind === 'bike') t += cur && had?.way === l.route ? had.rest(0, clk?.by === 'bike' ? clk.k : mem.k.bike) : l.dur; else if (l.kind === 'car') t += l.dur; else if (l.kind === 'change') t += l.dur * 0.8;
      else if (cur && p.kind === 'train') { const T = p.train, k = T.path.ids.findIndex((id, q) => q >= T.where(now).i && same(id, l.to)); t = k >= 0 ? max(t, T.times[k][0]) : t + l.dur; } else { const u = next(l, t); if (u) { l.next = u; t = max(t, u.arr); } else t = max(t, l.arr); } }); return t - now;
  }
  const other = () => (trip.legs.some((l) => l.kind === 'ride') ? 'subway' : leg()?.kind === 'bike' ? 'bike' : 'walk');
  function guide(dt) {
    const l = leg(), p = place(), now = live.now(); if (!l) return null; const v = ride(), last = trip.i === trip.legs.length - 1;
    if (l.kind === 'car') return v && !motor(v) ? { icon: 'car', big: 'Park the bike', small: 'Then take any car at the curb' } : { icon: 'car', big: 'Get in a car', small: v ? '' : 'Any car at the curb', turn: null };
    if (l.kind === 'walk' || l.kind === 'bike') {
      if (p.kind === 'bus') return { icon: 'out', big: 'Get off the bus', small: `to ${trip.to.name}` };
      if (p.kind !== 'street') { const s = net.stops[l.station] || net.stops[p.id]; return { icon: 'up', big: p.kind === 'train' ? 'Get off at the next stop' : 'Take an exit to the street', small: s ? s.n : '' }; }
      if (indoors()) return { icon: 'out', big: 'Go outside', small: 'The way starts at the door' };
      if (l.kind === 'bike' && !v) { trip.lost = (trip.lost || 0) + dt; if (trip.lost > 25) { onFoot(); return api.now; } return { icon: 'bike', big: 'Get on a bike', small: 'Any bike from the dock' }; } trip.lost = 0;
      const r = l.route; if (!r) return null; const f = follow(l), was = f.s, q = f.see(at().x, at().y); trip.prog = q.s; trip.seg = q.i; trip.off = q.d; const left = r.len - q.s, target = l.enter ? net.stops[l.station].n : l.dock ? l.dock.name || 'Citi Bike' : l.car ? 'your car' : trip.to.name, to = l.to, away = hypot(at().x - to[0], at().y - to[1]), speed = v ? Math.abs(v.v || 0) : me.speed || 0;
      trip.back = q.s < was - 0.05 && speed > 0.5 ? (trip.back || 0) + dt : max(0, (trip.back || 0) - dt * 2);
      if (left < (v ? 22 : 14) && last && away < 45 || last && away < 9) return { icon: 'flag', big: 'You have arrived', small: trip.to.name, deed: sideNow(to) ? `On your ${sideNow(to)}` : '', side: sideNow(to), done: true, d: 0, left: 0 };
      if (left < 14 && last && (r.gap || 0) > 45) return { icon: 'flag', big: 'End of the way', small: `${miles(away)} ${over(to)}`, done: true, far: true, d: 0, left: 0 };
      if (left < 14 && l.enter) return { icon: 'down', big: `Enter ${target}`, small: 'Go down to the platform', near: true, turn: to };
      if (left < 14 && l.dock) return { icon: 'bike', big: 'Take a bike', small: l.dock.name || 'Citi Bike', near: true, turn: to }; if (left < 14 && l.car) return { icon: 'car', big: 'Get in your car', small: '', near: true, turn: to };
      const n = f.tells(l.enter ? `the ${target} entrance` : target, speed); if (n.icon === 'flag' && l.enter) n.icon = 'station'; if (n.icon === 'flag' && l.dock) n.icon = 'bike'; if (n.icon === 'flag' && l.car) n.icon = 'car'; if (trip.back > 5 && l.kind === 'walk' && q.d < 25) { n.icon = 'back'; n.small = 'Turn around'; n.name = ''; n.deed = ''; n.words = 'Turn around'; n.then = null; } n.words_ = f.words(speed); return n;
    }
    if (l.kind === 'change') return { icon: 'change', big: 'Change trains', small: `at ${net.stops[l.to].n}` };
    const s0 = net.stops[l.from], s1 = net.stops[l.to], head = net.stops[l.head]?.n || '';
    if (p.kind === 'train') {
      l.live = p.train.route;
      const t = p.train, ids = t.path.ids, w = t.where(now), i = ids.findIndex((id, k) => k >= w.i && same(id, l.to)); if (i < 0) return { icon: 'change', big: 'Wrong train', small: `Get off and take the ${routeOf(l).n} to ${s1.n}`, warn: true };
      const left = i - w.i + (w.at ? 0 : 1); if (!left) return t.speed < 0.3 ? { icon: 'out', big: 'Get off here', small: s1.n, near: true } : { icon: 'out', big: `Arriving at ${s1.n}`, small: 'Get off here' }; return { route: t.route ?? l.route, big: left <= 1 ? 'Get off at the next stop' : `${left} stops to go`, small: `Get off at ${s1.n}`, near: left <= 1 };
    }
    const u = next(l), wait = u ? max(0, u.t - now) : 0; l.live = u?.route; // the train that comes now can be another one than planned
    if (p.kind === 'station') return { route: u?.route || l.route, big: `${routeOf(l).n} to ${u?.head || head}`, small: u ? (u.here ? 'Get on, it is here' : wait < 40 ? 'Arriving now' : `In ${mins(wait)}`) : 'Next train not listed yet', platform: l.dir };
    return { icon: 'down', big: `Enter ${s0.n}`, small: `Take the ${routeOf(l).n} to ${u?.head || head}` };
  }
  const sideNow = (to) => { const v = at(), h = v.heading ?? v.h ?? 0, dx = to[0] - v.x, dy = to[1] - v.y; const g = [trip.to.x - v.x, trip.to.y - v.y], x = hypot(...g) > 5 ? g : [dx, dy]; if (hypot(...x) < 5) return ''; const s = (Math.cos(h) * x[1] - Math.sin(h) * x[0]) / hypot(...x); return Math.abs(s) < 0.35 ? '' : s > 0 ? 'left' : 'right'; };
  /** The goal lies off the streets: which way it is from here. */
  const over = (to) => { const s = sideNow(to); return s ? `to the ${s}` : 'straight ahead'; };
  /** The bike is gone: the rest of the way on foot. */
  async function onFoot() { if (busy || !trip) return; busy = 1; const T = trip, v = me, to = [T.to.x, T.to.y]; try { const r = await store.route([v.x, v.y], to); if (r && trip === T) { T.legs = [{ kind: 'walk', from: [v.x, v.y], to, len: r.len, dur: afoot(r), route: r }]; T.by = T.mode = 'walk'; T.i = 0; T.lost = 0; clk = null; api.version++; tell('On foot from here'); } } catch { T.lost = 0; } busy = 0; }
  /** Somebody who walked has taken a bike: the same goal by the ways for bikes. */
  async function onBike(v) { if (busy || !trip) return; busy = 1; const T = trip, to = [T.to.x, T.to.y]; try { const r = await store.drive([v.x, v.y], to, null, true); if (r && trip === T) { T.legs = [{ kind: 'bike', from: [v.x, v.y], to, len: r.len, dur: r.time, route: r }]; T.by = T.mode = 'bike'; T.i = 0; clk = null; api.version++; } } catch { /* the way on foot will do */ } busy = 0; }
  function advance() { // has this part of the trip been done?
    const l = leg(), p = place(), v = ride(); if (!l) return; const go = () => { trip.i++; trip.prog = trip.seg = 0; had = null; api.version++; };
    if (l.kind === 'walk' && bikes(v)) { const k = trip.legs.findIndex((q, i) => i > trip.i && q.kind === 'bike'); if (k > 0) { while (trip.i < k) go(); if (hypot(v.x - leg().from[0], v.y - leg().from[1]) > 60) again('New route'); } else if (trip.i === trip.legs.length - 1) onBike(v); }
    else if (l.kind === 'walk' && l.car && trip.off != null && hypot(me.x - l.to[0], me.y - l.to[1]) < 7) go();
    else if (l.kind === 'walk' && trip.legs[trip.i + 1] && p.kind === 'station' && same(p.id, l.station)) go();
    else if (l.kind === 'change') { if (p.kind === 'station') go(); }
    else if (l.kind === 'ride') { if (p.kind === 'train') l.on = true; else if (p.kind === 'station' && l.on) { if (same(p.id, l.to)) go(); else { l.on = false; if (!same(p.id, l.from)) replan(); } } else if (p.kind === 'street' && l.on) replan(); }
  }
  async function replan() { if (busy || !trip) return; busy = 1; const T = trip; try { if (T.by === 'bike' || T.by === 'drive') { busy = 0; return again(); } const o = await options(T.to); if (trip === T && o[0]) { const by = T.mode; start(o.find((q) => q.mode === by) || o[0]); tell('New route'); } } catch { /* keep the old plan */ } busy = 0; }
  /** Learns the pace: every step on foot counts, with a goal or without one. */
  function pacing(dt) { const v = ride(), p = place(); if (v || p.kind !== 'street' || indoors() || me.mode === 'down') { spot = null; return; } if (!spot) { spot = [me.x, me.y]; spotT = 0; return; } spotT += dt; if (spotT < 1) return; pace.add(hypot(me.x - spot[0], me.y - spot[1]) / uphill(me.incline || 0), spotT); spot[0] = me.x; spot[1] = me.y; spotT = 0; }
  let drawn = { key: '', trip: null, list: [] }, road = null, roadT = 0, asking = false, saveT = 20, over25 = 0; const lost = () => { road = null; };
  /** While driving: the street, its limit, and whether one goes against it. */
  function streetWatch(dt) { const v = ride(); if (v?.kind === 'car') mine = v; if (!motor(v) || !store.where || place().kind !== 'street') { lost(); api.road = null; return; } if ((roadT -= dt) < 0 && !asking) { roadT = 0.6; asking = true; store.where([v.x, v.y], v.h, v.z ?? null).then((r) => { asking = false; road = r; if (r) { r.v = v.v; over25 = r.wrong && Math.abs(v.v || 0) > 1.5 ? over25 + 1 : 0; r.against = over25 > 1; } api.road = r; }, () => { asking = false; }); } }
  const api = {
    version: 0, options, choices, start, stop, replan, line, mem, fare, get trip() { return trip; }, /** The way of this part, or of the drive, with the place on it (follow.js), or null. */ get following() { return trip && had && leg()?.route === had.way ? had : here.guide?.follow || null; }, get leg() { return leg(); }, get pace() { return pace.v; }, now: null, road: null, /** "You have arrived", after a drive has ended: for some seconds. */ get bye() { return here.bye && Date.now() < here.bye.until ? here.bye : null; }, get voice() { return here.voice; }, set voice(v) { here.voice = v; }, say, saidAgo, lanesFor,
    /** The rest of the game, once it is there: { app, streets }. */
    wire(o) { Object.assign(here, o); },
    /** The car the player got out of last, as long as it stands there. */ get car() { return parked(); }, afoot,
    update(dt) {
      streetWatch(dt); pacing(dt); if ((saveT -= dt) < 0) { saveT = 30; if (Math.abs(mem.pace - pace.v) > 0.03) { mem.pace = pace.v; mem.save(); } }
      if ((tick -= dt) > 0) return; const step = 0.2 - tick; tick = 0.2; if (!trip) { api.now = null; return; } advance(); const g = guide(step); if (!g || !trip) { api.now = g; return; } api.now = g; const l = leg(), now = live.now();
      if (g.done) { g.eta = 0; g.arrive = now; } else if (l.kind !== 'car') { const by = other(); if (!clk || clk.by !== by) { clk = new Clock(by, mem.k[by] || 1); } if (by === 'bike' && had) { clk.learn(had.planned(), step, Math.abs(ride()?.v || 0)); mem.k.bike = clk.k; } const raw = rest(); if (by === 'subway' && clk.count.left != null && raw - clk.count.left > 200) { const d = Math.round((raw - clk.count.left) / 60); if ((trip.slip = (trip.slip || 0) + step) > 4) { clk.fresh(raw); trip.slip = 0; tell(`Next train, ${d} min later`); } } else trip.slip = 0; const c = clk.out(raw, step, now); g.eta = c.left; g.min = c.min; g.arrive = c.at; g.mode = by; if (g.left == null) g.left = trip.legs.reduce((s, q, i) => s + (i < trip.i ? 0 : i === trip.i && had && q.route === had.way ? max(0, had.way.len - had.s) : q.kind === 'walk' ? q.len : 0), 0); }
      if (note && now < note.until) g.note = note.t; else note = null;
      if (l.kind === 'bike' || (l.kind === 'walk' && place().kind === 'street' && !indoors())) { const f = had, end = f && f.way.len - f.s < 14 && hypot(at().x - l.to[0], at().y - l.to[1]) > 70 && (f.way.gap || 0) < 45, far = l.kind === 'bike' ? 26 : 34; wrong = f && (f.d > far || end) && !f.way.bare ? wrong + step : max(0, wrong - step); if (wrong > (l.kind === 'bike' ? 0.6 : 0.8) + (busy ? 1 : 0)) { wrong = -5; again(); } }
      if (g.done && !trip.doneAt) { trip.doneAt = now; const T = trip; setTimeout(() => { if (trip === T) stop(); }, 7000); }
      if (g.words_) { say(g.words_); said = g.words_; } else { const key = g.done ? 'done' : g.d == null || g.near ? `${trip.i}|${g.big}` : ''; if (key && key !== said) { said = key; say(g.done ? `${g.big}${g.side ? `. ${trip.to.name === 'Dropped pin' ? 'Your pin' : trip.to.name} is on your ${g.side}` : g.small ? `. ${g.small}` : ''}.` : `${g.big}. ${g.small}`); } }
    },
    /** The turns still ahead, for the list on the phone: [{ icon, text, d: metres from here }]. */
    ahead() { const f = api.following; if (!f) return []; return f.way.steps.filter((s) => s.kind !== 'start' && s.at > f.s + 4 && !(s.kind === 'ahead' && s.stay)).slice(0, 14).map((s) => ({ icon: iconOf(s), text: s.kind === 'arrive' ? `Arrive${s.side ? `, on your ${s.side}` : ''}` : words(s, f.by), d: s.at - f.s })); },
    /** What to draw on a map: [{ pts, color, lead, ride, done }]. */
    paths() { if (!trip) return []; const key = `${api.version}|${trip.i}|${had ? had.i : -1}|${had?.s > 5}|${leg()?.live}`; if (drawn.key === key && drawn.trip === trip) return drawn.list; const o = []; drawn = { key, trip, list: o }; /* asked for with every picture of the small map, made anew only when a corner has been passed */ trip.legs.forEach((l, i) => { if (l.kind === 'ride') { if (i >= trip.i) o.push({ pts: (l.pts ||= line(l)), color: routeOf(l).c, ride: true }); return; } if (!l.route) return; const cur = i === trip.i && had?.way === l.route; if (i < trip.i) return; if (cur && had.s > 5) o.push({ pts: l.route.pts.slice(0, had.i * 2 + 2), color: DONEC, done: true }); o.push({ pts: cur ? l.route.pts.slice(had.i * 2 + 2) : l.route.pts, color: WALKC, lead: cur }); }); return o; },
  };
  return api;
}
