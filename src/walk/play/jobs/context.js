// J: everything a job may touch. The engine and the steps know the city only through this, so that a test can put a small made-up city behind it.
import { createGround, dist, local, clamp } from './ground.js';
import { createRides } from './rides.js';
import { createActors } from './actors.js';
import { PEOPLE, nameOf } from './people.js';
import { SIGHTS, sees } from './photo.js';
import { reading } from './scene.js';
/** What the parts of the game must be able to do before a job that needs it is offered. */
const NEED = { car: (p) => !!(p.drive?.enter && p.drive?.spawn), cab: (p) => !!(p.drive?.enter && p.drive?.spawn), bike: (p) => !!(p.wheels?.mount && p.wheels?.spawn), room: (p) => !!p.rooms?.enter, law: (p) => !!p.law?.crime, goods: (p) => !!p.goods?.counter, talk: (p) => !!p.folk?.talk, bot: (p) => !!(p.drive?.bot && p.drive?.path && p.drive?.spawn), boat: (p) => !!p.walk.streets?.wet, train: (p) => !!p.app?.live?.arrivals, phone: (p) => !!p.walk.phone };
/** What a counter without goods.js has: enough for a first morning. */
const PLAIN = { coffee: ['Coffee, regular', 225, 'drink', 10, 'Milk and two sugars. That is what regular means.'], black: ['Coffee, black', 200, 'drink', 8, 'For the brave.'], bagel: ['Bagel with a schmear', 425, 'food', 25, 'Do not toast it. Trust the bagel.'], roll: ['Egg and cheese on a roll', 575, 'food', 35, 'Breakfast of the five boroughs.'], water: ['Water', 150, 'drink', 6, 'From a bottle. The one from the tap is better.'] };
/** The taxi meter as the city sets it, cents. metres, seconds spent slow or standing, hour, weekday, where from and to. */
export function fare({ metres = 0, slow = 0, hour = 12, weekday = true, south96 = false, south60 = false, jfk = false, lga = false }) {
  const rush = weekday && hour >= 16 && hour < 20, night = hour >= 20 || hour < 6; if (jfk) return 7000 + (rush ? 500 : 0) + 150 + (south96 ? 250 : 0) + (south60 ? 75 : 0); const units = Math.floor(metres / 321.87) + Math.floor(slow / 60); return 300 + units * 70 + 150 + (rush ? 250 : night ? 100 : 0) + (south96 ? 250 : 0) + (south60 ? 75 : 0) + (lga ? 500 : 0);
}
export const inManhattan = (x, y) => { const lat = 40.74 + y / 111050, lng = -73.98 + x / 84390; return lat > 40.7 && lng > -74.02 && lng < -73.9335 && lng < -74.0 + (lat - 40.7) * 0.72 + 0.004 && !(lat < 40.71 && lng > -73.995); };

export function createContext(play, { scene, boat, props = null, screen = null }) {
  const me = play.me, W = play.walk, ground = createGround(play), rides = createRides(play, { ground, boat }), actors = createActors(play, { ground }), stat = {}, Q = []; let chatT = 0, chatDone = null, guided = null, token = 0, mine = false, tips = {};
  /** Before a scene the player takes the one step that a film would have asked for: off the roadway, not nose to nose, not across the street. */
  function step(p) { if (!p || p.pose || !J.street || play.vehicle || !W.streets.kerb) return; const d = dist(me, p), k = W.streets.kerb(me.x, me.y); if (d > 6 || (d > 1.05 && d < 2.5 && k > 0.3)) return; const a = d > 0.1 ? Math.atan2(me.y - p.y, me.x - p.x) : me.heading; for (let i = 0; i < 16; i++) { const b = a + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8, x = p.x + Math.cos(b) * 1.55, y = p.y + Math.sin(b) * 1.55; if (ground.free(x, y, 0.35, 1e9, 0.3)) { me.x = x; me.y = y; me.z = ground.height(x, y); return; } } }
  const J = {
    play, me, walk: W, app: play.app, ground, rides, actors, scene, boat, props, stat, data: {}, hold: false, shutter: null, engine: null, local, dist,
    get street() { return !W.inside && (W.place?.kind ?? 'street') === 'street' && !play.world; },
    can: (k) => (NEED[k] ? !!NEED[k](play) : true), nameOf: (k) => nameOf(k) || actors.rec(k)?.o.name || J.data.names?.[k] || '', person: (k) => PEOPLE[k] || { seed: 0.5, short: J.nameOf(k) }, live(n) { const N = J.engine?.notes; return N === n || !!N?.list?.some((o) => o.n === n); },
    fresh() { for (const k of ['crash', 'law', 'hit', 'fall', 'fast', 'photos', 'train', 'shove']) stat[k] = 0; stat.t = 0; stat.top = 0; Q.length = 0; chatDone = null; },
    /** A place that jobs may name in many ways: a person of the job, coordinates, local metres. Better known as soon as the street is there. */
    where(p, o = {}) { if (typeof p === 'string') return actors.rec(p) || { ...me }; const q = local(p) || me, r = { x: q.x, y: q.y, z: q.z ?? 0.15, h: q.h, name: o.name || q.name || '', rough: true, o }; if (!o.exact) J.settle(r); else r.rough = false; if (r.rough) loose.add(r); return r; },
    settle(r) { const o = r.o || {}; if (!ground.known(r.x, r.y)) return false; const s = o.road ? ground.road(r.x, r.y) : ground.stand(r.x, r.y, { edge: o.edge }); r.rough = false; if (s) { r.x = s.x; r.y = s.y; r.z = o.road ? ground.height(s.x, s.y, 0) : s.z; if (s.h != null) r.h = s.h; } return true; },
    /** Which way: the line for cars in a car, the phone's directions on foot when it is far. */
    guide(to, s = {}) { token++; if (!to) { guided = null; if (mine && W.nav?.trip) W.nav.stop(); mine = false; play.drive?.guide?.(null); return; } guided = { to, s }; J.lead(); },
    async lead() {
      const g = guided, my = token; if (!g) return; const { to, s } = g, V = play.vehicle; if (V && V.kind !== 'boat') { if (mine && W.nav?.trip) { W.nav.stop(); mine = false; } play.drive?.guide?.(to); return; } if (V) return; play.drive?.guide?.(null); const d = dist(me, to), nav = W.nav; if (!nav?.options || (d < 130 && !s.train)) return; if (nav.trip && !mine) return;
      try { const O = await nav.options({ x: to.x, y: to.y, name: to.name || s.name || 'the mark' }); if (my !== token || play.vehicle || !O?.length) return; const o = (s.train && O.find((q) => q.mode === 'subway')) || O[0]; nav.start(o); mine = true; } catch { /* the map shows where it is */ }
    },
    bodyOf: (k) => actors.body(k) || J.roofed?.people.find((p) => p.who === k) || null,
    /** A scene with a camera. */
    talk(lines, p, s = {}) { Q.length = 0; play.ui.hush(); if (play.vehicle && Math.abs(play.vehicle.v || 0) > 2) { return new Promise((ok) => J.chat(lines, ok)); } step(p); const cast = [...new Set(lines.map((l) => l[0]))].filter((k) => k && k !== 'you'); return scene.play({ lines, shots: s.shots, with: p, talkers: cast.map(J.bodyOf).filter((q) => q && !q.pose), people: J.bodyOf, name: J.nameOf, at: s.at || p || me }); },
    /** Words while the job goes on: lines [[who, text], ...]; done() after the last one. */
    chat(lines, done = null) { if (!lines) return done?.(); for (const l of lines) Q.push(l); if (done) { const f = chatDone; chatDone = f ? () => { f(); done(); } : done; } if (!Q.length) { const f = chatDone; chatDone = null; f?.(); } }, get talking() { return Q.length > 0 || chatT > 0; }, hush() { Q.length = 0; chatT = 0; chatDone = null; },
    carry(id) { if (props) props.carry(id && props.has(id) ? id : null); J.arms = id || null; play.goods?.hold?.(null); }, lay: (id, at) => props?.lay(id, at), lift: (o) => props?.lift(o),
    isA(id, want, item) { const q = play.goods?.ITEMS?.[id], P = PLAIN[id]; return item ? id === item : !want || (q ? q.kind === want || (want === 'coffee' && /coffee|latte|espresso|cappuc/i.test(`${id} ${q.name}`)) : P ? P[2] === want || (want === 'coffee' && /coffee|black/.test(id)) : false); },
    counter(s) { if (play.goods?.counter) return play.goods.counter({ title: s.title || 'Coffee cart', sub: s.sub || '', trade: s.trade || 'coffeecart', seed: 7 }); const items = Object.entries(PLAIN).map(([id, [name, price, , , note]]) => ({ id, name, price, note })); return play.ui.shop({ title: s.title || 'Coffee cart', sub: s.sub || '', items, buy(q) { if (!play.store.pay(q.price, q.name)) return false; play.sound('cash'); play.store.heal?.(PLAIN[q.id][3]); play.store.give(q.id); return q.name; } }); },
    sight: (of) => (typeof of === 'string' ? SIGHTS[of] : of.live ? of : { high: 2, low: 0, wide: 2, far: 160, ...of }), seen: (T, P) => sees(T, P, { clear: W.streets?.clear ? (a, b, c, d) => Math.min(W.streets.clear(a, b, c, d), W.solids?.clear?.(a, b, c, d) ?? 1) : null }), clear: (a, b) => (W.streets?.clear ? Math.min(W.streets.clear(a.x, a.y, b.x, b.y), W.solids?.clear?.(a.x, a.y, b.x, b.y) ?? 1) > 0.97 : true),
    get camera() { return !!W.phone?.on && W.phone.app === 'camera'; }, openCamera() { W.phone?.open('camera'); }, closeCamera() { if (J.camera) W.phone.close(); }, snap() { W.phone?.el?.querySelector?.('[data-snap]')?.click(); if (!W.phone?.el) play.emit('photo', {}); },
    station(id) { const s = play.app.net.stops[id], d = J.door(id, me); return { id, name: s.n, x: d.x, y: d.y, z: 0.15, r: s.r }; }, door(id, p = me) { const s = play.app.net.stops[id]; let b = null, bd = 1e9; for (const q of W.doors?.of?.(s.c) || []) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; b = q; } } return b ? { x: b.x, y: b.y } : { x: s.x, y: s.y }; }, same(a, b) { const S = play.app.net.stops; return a === b || (!!S[a] && !!S[b] && S[a].c === S[b].c); },
    /** The police want something from the player, for the story. */
    wanted(level) { const L = play.law; if (!L?.crime) return; for (let i = 0; i < 2 && (L.level || 0) < Math.min(level, 2); i++) if (L.heat?.crime) L.heat.crime('police', { x: me.x, y: me.y }, { cop: true }); else L.crime('police', me); }, // the story says an officer saw it
    take: (k) => play.ctl.take(k), pulse: (n, s) => screen?.pulse(n, s), meter: (v, name, bad) => screen?.meter(v, name, bad),
    /** A hint, once in a lifetime. */
    tip(k) { if (tips[k] || play.store.flag?.(`tip-${k}`)) return; tips[k] = 1; play.store.flag?.(`tip-${k}`, 1); const t = TIPS[k]?.(!!play.ctl?.st?.touch); if (t) play.ui.note(t, { ms: 9000 }); },
    hour: () => { const h = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(Date.now()); return h; }, weekday: () => !/S/.test(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'narrow' }).format(Date.now())),
    clean(how) { J.hush(); play.ui.hush(); J.guide(null); J.hold = false; J.shutter = null; J.closeCamera(); actors.clean(how); rides.clean(); props?.clean(); J.arms = null; screen?.clear(); if (scene.on) scene.skip(); for (const f of J.after || []) try { f(how); } catch (e) { console.error(e); } J.after = []; loose.clear(); }, after: [],
    /** Everybody and everything vanishes when the player is put somewhere else; what is still wanted comes back near its place. */
    moved() { if (scene.on) scene.skip(); for (const r of actors.all.values()) r.p = null; },
    update(dt) {
      if ((slow -= dt) < 0) { slow = 0.4; for (const r of loose) if (dist(r, me) < 170 && J.settle(r)) { loose.delete(r); if (guided?.to === r) J.lead(); } } actors.update(dt); props?.update((p) => (p.rough ? null : p)); props?.hold(me, J.street && !play.vehicle && !me.first && me.mode !== 'down'); if ((props?.arms || J.arms) && !play.vehicle) me.act = 'hold'; else if (me.act === 'hold') me.act = null;
      if (scene.on) return; if (chatT > 0) { chatT -= dt; if (chatT > 0) return; } const l = Q.shift(); if (l) { const p = J.bodyOf(l[0]); chatT = reading(l[1]) + 0.25; play.ui.say(J.nameOf(l[0]) || l[0], l[1], (chatT + 0.3) * 1000, p || me); if (p && p.move === 'stand') { p.move = 'talk'; setTimeout(() => { if (p.move === 'talk') p.move = p.rest; }, chatT * 1000); } } else if (chatDone) { const f = chatDone; chatDone = null; f(); }
    },
  };
  const loose = new Set(); let slow = 0; actors.where = (p) => (typeof p === 'string' ? actors.rec(p) || me : local(p)); J.clamp = clamp; return J;
}
const TIPS = {
  photo: (t) => (t ? 'Open the camera with the button, aim by dragging, press the round button.' : 'E gets the camera out. Aim with the mouse, press the round button or Enter.'), tail: () => 'Stay behind him, not on his heels. When he looks back: stand still.', jobs: (t) => (t ? 'The app Jobs on the phone shows what there is to do.' : 'J shows what there is to do.'),
  hail: (t) => (t ? 'Drive slowly past people who wave.' : 'People at the kerb who raise an arm want a ride. Stop next to them.'), run: (t) => (t ? 'Push the stick all the way to run.' : 'Shift runs.'), enter: (t) => (t ? 'The button at the right gets you in.' : 'E gets you in, E gets you out.'),
};
