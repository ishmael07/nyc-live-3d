// The people of the city as people: they talk, know the way, react to what you do, fall and get up again, have their own small scenes, and now and then a small job for you.
// Each file in folk/ does one thing; what they share is the object F below. Everybody in it is an ordinary passer-by of src/walk/people, taken by the hand for a while (body.js).
import { EVERYBODY } from '../people/cast.js';
import { createBodies, createSelf } from './folk/body.js';
import { createBook } from './folk/say.js';
import { createHere, stories } from './folk/here.js';
import { createVoice } from './folk/voice.js';
import { createReact } from './folk/react.js';
import { createFight } from './folk/fight.js';
import { createLife } from './folk/life.js';
import { createKeepers } from './folk/keepers.js';
import { createFavours } from './folk/favours.js';
import { createTalk } from './folk/talk.js';

export function createFolk(play) {
  const { walk, me, store, low } = play, people = walk.people; if (!people) return {}; let timers = [], saveT = 20, beat = 0, drop = 0;
  const F = { play, last: { ran: -999, fell: -999, wreck: -999, shoved: -999, fought: -999 } }, ground = (p) => (p.leg || p.ox != null || p.out ? walk.streets : play.world || walk.ins?.world || walk.streets), below = () => play.world || walk.inside || !!walk.ins?.state; let where = '';
  /** Calls f in so many seconds of the game; forgotten when the player is put somewhere else. */
  F.after = (sec, f) => { timers.push({ t: sec, f }); }; F.wait = (sec) => new Promise((ok) => { timers.push({ t: sec, f: () => ok(true), no: () => ok(false) }); }); F.lookOf = (p) => EVERYBODY[p.look] || {};
  F.bodies = createBodies({ me, ground, low, now: () => play.t || 0 }); people.others.push(F.bodies.own); people.walkers.more = F.bodies.own; F.self = createSelf({ me, own: people.own, ground: () => play.world || walk.ins?.world || walk.streets, health: () => store.health });
  F.book = createBook({ kept: store.flag('said') }); F.book.extra = stories();
  F.here = createHere(play, () => { const t = play.t || 0, L = F.last, o = []; if (t - L.wreck < 300) o.push('wreck'); if (store.health < 45) o.push('hurt'); if ((play.law?.level || 0) > 0) o.push('wanted'); if (t - L.fought < 240) o.push('fought'); if (t - L.fell < 120) o.push('fell'); if (t - L.ran < 40) o.push('ran'); if (store.data.worn) o.push('wear'); if (store.cash > 200000) o.push('rich'); if (store.cash < 500) o.push('broke'); return o; });
  F.voice = createVoice(play, F);
  /** Everybody one could walk up to: in the street, or down in the station. */
  F.everyone = function* () { if (play.world) { /* in a room: only who belongs there */ } else if (below()) { yield* people.riders.list; } else { yield* people.walkers.list; yield* people.scenes.list; } yield* F.bodies.own; for (const p of play.cast?.list || []) if (!p.mute) yield p; };
  /** Gone for good, whoever he belongs to: the stream forgets him, and the bench or the platform stays empty. */
  F.vanish = (p) => { p.dead = true; if (p.ox != null) p.x = p.ox = 1e6; else if (p.home) { p.state = 'gone'; p.wait = 60; p.dead = false; } };
  /** A new person who is nobody's: { x, y, z, heading, look(l), seed, move, ... } */
  F.add = (o) => { const p = people.make(o.seed, o.look, !!play.world); Object.assign(p, { v: 0, gone: 0, leave: false, on: true, open: 0, style: 'walk', cup: false, out: !below() }, o, { look: p.look }); F.bodies.own.push(p); return p; };
  F.react = createReact(F); F.fight = createFight(F); F.favours = createFavours(F); F.talk = createTalk(F); F.life = createLife(F); F.keepers = createKeepers(F);

  play.on('crash', (e) => { if ((e.speed || 0) > 7) F.last.wreck = play.t; if (e.with === 'person') F.last.wreck = play.t; }); play.on('car-in', (e) => { if (e.stolen) { const c = e.car; if (c) F.react.scare(c.x, c.y, 14, 'siren'); } }); play.on('fight', (e) => { if (!e.on) F.last.fought = play.t; });
  play.on('down', () => { if (me.mode !== 'down') F.fight.knockdown(0, 0, 'down', 3); F.after(6.5, () => { if (store.health <= 0) store.heal(20); }); }); // whoever takes care of him comes sooner
  const separate = () => { if (play.vehicle || me.mode === 'down') return; for (const p of F.bodies.own) { const dx = me.x - p.x, dy = me.y - p.y, d = Math.hypot(dx, dy); if (d < 0.5 && d > 1e-3 && Math.abs(me.z - p.z) < 1 && !p.folk?.T) { const k = (0.5 - d) / d; me.x += dx * k; me.y += dy * k; } } };
  return {
    F, /** Starts a talk with somebody. */ talk: (p) => F.talk.start(p),
    /** Somebody is hit by something that moves: v in m/s, by: the car, the bike, a person. The caller tells the law. */ struck: (p, v) => F.react.struck(p, v),
    scare: (x, y, r, how) => F.react.scare(x, y, r, how),
    /** A sentence this person would say: a topic of folk/lines.js ('angry', 'thanks', 'run' ...). */ line(topic, p) { const q = p ? F.voice.who(p) : null, S = F.here.for(q); return F.book.pick(topic, S.T, S.V, { loose: true }) || ''; },
    /** One line out loud, if nobody else speaks. */ say: (p, topic, o) => F.voice.say(p, topic, o),
    /** Whatever was left of a fall of the player ends here: he sits in a car or has just got out of one. */ steady() { if (F.self.T) F.self.stop(); },
    /** The player himself goes down and gets up again. */ fall: (vx, vy, why, stay) => F.fight.knockdown(vx, vy, why, stay),
    /** Takes somebody by the hand: see hold() in folk/body.js. */ hold: (p, why) => F.bodies.hold(p, why), get fighting() { return F.fight.on; },
    offer() { if (F.fight.on || play.vehicle || me.mode === 'down') return null; const a = F.life.offer(), b = F.talk.offer(); return a && b ? ((a.d || 0) <= (b.d || 0) ? a : b) : a || b; },
    move(inp, dt, jump) { if (store.health < 34 && !play.vehicle) { inp.run = false; const m = Math.hypot(inp.x, inp.y); if (m > 0.62) { inp.x *= 0.62 / m; inp.y *= 0.62 / m; } } if (me.speed > 4.6) F.last.ran = play.t; return F.fight.move(inp, dt, jump); },
    camera: (dt, world, aspect, t) => F.fight.camera(dt, world, aspect, t) || F.talk.camera(dt, world, aspect, t),
    back() { if (F.talk.open) { F.talk.finish(true); return true; } return false; },
    update(dt) {
      beat++; if (timers.length) { const L = timers; timers = []; for (const q of L) if ((q.t -= dt) <= 0) { try { q.f(); } catch (e) { console.error('folk', e); } } else timers.push(q); }
      const S = walk.ins?.state, now = play.world ? 'room' : S ? S.kind + (S.id || '') : ''; if (now !== where) { where = now; F.talk.reset(); F.life.reset(); for (const p of F.bodies.own) if (!p.keep) p.dead = true; for (const H of [...F.bodies.all]) if (H.kind !== 'own') { H.T = null; H.free(); } F.here.forget(); }
      { const v = me.vz || 0; if (me.grounded && drop < -8 && !play.vehicle && me.mode !== 'down') { store.hurt(Math.min(70, (-drop - 7) * 9), 'fall'); F.fight.knockdown(me.vx, me.vy, 'height', 1.6); } drop = me.grounded ? 0 : Math.min(v, drop); }
      if (walk.ctl.take('talk')) F.talk.hail(); F.fight.update(dt); F.react.update(dt); F.talk.update(dt); F.life.update(dt); F.favours.update(dt); F.keepers.update(dt); F.bodies.update(dt); F.voice.update(dt); separate(); if ((saveT -= dt) < 0) { saveT = 20; store.flag('said', F.book.keep()); }
      if (beat % 60 === 0) for (const p of F.bodies.own) if (p.d > 95) p.dead = true;
    },
    reset() { const L = timers; timers = []; F.talk.reset(); F.fight.reset(); F.voice.reset(); F.favours.reset(); F.life.reset(); F.keepers.reset(); F.bodies.clear(); F.here.forget(); for (const q of L) q.no?.(); },
  };
}
