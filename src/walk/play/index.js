// The game in the city: driving, riding, going inside, talking, buying, working, trouble with the law. Each part lives in its own file and plugs in here.
// The parts know each other only through what stands in this file: `play.<part>`, the events, and the shared pieces (store, ui, cast, marks).
//
// A part: export function createX(play) returning any of
//   update(dt, inside)          every frame, after the player has moved
//   move(inp, dt, jump) -> true when it moves the player itself (driving, riding, swimming); nobody else does then
//   camera(dt, world, aspect, t) -> true when it sets the camera itself (play.walk.view.cam)
//   offer() -> null or { text, d: metres (the nearest one wins), run() }: what the E key could do here
//   back() -> true when Escape means "leave this" and nothing more
//   reset()                     the player has been put somewhere else, or walk mode ends: tidy up at once, without animations
//   prepare(renderer)           before the picture is drawn, if something has to be rendered for it
// Events (play.on(name, fn), play.emit(name, data)):
//   car-in {car, stolen, driver}  car-out {car}  crash {car, speed, with: 'car'|'wall'|'post'|'person'|'bus', x, y, who}  horn {car, on}
//   bike-in {bike}  bike-out {bike}  room-in {room}  room-out {room}  talk {who}  shove {who}  fall {who, by}
//   cash {sum, why}  bag {id, n}  use {id}  health {by, why}  down {why}  wanted {level, was}  busted {}  job {id, state: 'start'|'step'|'won'|'lost'}  sound {name, x, y, gain}
import './play.css';
import { createStore } from './store.js';
import { createUi } from './ui.js';
import { createCast } from './cast.js';
import { createDrive } from './drive.js';
import { createWheels } from './wheels.js';
import { createRooms } from './rooms.js';
import { createFolk } from './folk.js';
import { createLaw } from './law.js';
import { createGoods } from './goods.js';
import { createJobs } from './jobs.js';
import { createSounds } from './sounds.js';
import { createPhys } from '../phys/index.js';

export const PARTS = { phys: createPhys, drive: createDrive, wheels: createWheels, rooms: createRooms, folk: createFolk, law: createLaw, goods: createGoods, jobs: createJobs, sounds: createSounds };
export function events() { const L = new Map(); return { on(n, f) { let s = L.get(n); if (!s) L.set(n, (s = new Set())); s.add(f); return () => s.delete(f); }, emit(n, d = {}) { for (const f of L.get(n) || []) try { f(d); } catch (e) { console.error(n, e); } } }; }
/** deps: { app, walk, ctl, me, low, root, group: what is seen in the street and through the windows, set(name, text) ... } */
export function createPlay(deps) {
  const { app, walk, ctl, me, low, root, group } = deps, E = events(), store = createStore({ emit: E.emit }), marks = new Map(), parts = []; let saveT = 5;
  const play = {
    app, walk, ctl, me, low, group, store, marks, on: E.on, emit: E.emit, ui: null, cast: null,
    /** The ground and the walls the player moves in, when it is not the street: { height(x, y, z), collide(q, r), clear(ax, ay, az, bx, by, bz), things(x, y), room: camera distance or 0, top }. Set by rooms. */
    world: null,
    /** What the player sits on or in: { kind: 'car' | 'bike' | 'moped' | 'boat', x, y, z, h, v, len, w, ... } or null. Set by drive and wheels. */
    vehicle: null,
    /** Is a screen open that takes the keys? */ get busy() { return play.ui.busy; },
    /** The player's own feet do nothing: in a vehicle, in a screen, on the ground after a fall. */ get tied() { return !!play.vehicle || play.busy || me.mode === 'down'; },
    sound(name, at = me, gain = 1) { E.emit('sound', { name, x: at.x, y: at.y, gain }); },
    /** Something the map shows: marks.set('job', { x, y, color, icon, name, ring: metres }) */
    mark(id, m) { if (m) marks.set(id, m); else marks.delete(id); },
    /** Puts the player somewhere else, behind a dip to black. to: { x, y, heading } anywhere on a street. */
    move: (to, text) => new Promise((ok) => app.dip(() => { if (walk.active === false) return ok(); walk.enter({ stay: false, heading: 0, ...to }); if (text) app.toast(text); ok(); })),
    hooks: {
      steer(inp, dt, jump) { if (play.busy) { inp.x = inp.y = 0; } if (play.jobs?.first?.(inp, dt)) return true; for (const p of parts) if (p.move?.(inp, dt, jump)) return true; return me.mode === 'down'; },
      camera(dt, world, aspect, t) { if (play.jobs?.film?.(dt, world, aspect, t)) return true; for (const p of parts) if (p.camera?.(dt, world, aspect, t)) return true; return false; },
      back() { if (play.ui.back()) return true; for (const p of parts) if (p.back?.()) return true; return false; },
      reset() { play.ui.close(); for (const p of parts) p.reset?.(); play.world = play.vehicle = null; play.cast.clear(); },
      prepare(r) { for (const p of parts) p.prepare?.(r); },
      update(ctx, inside) { const dt = ctx.dt; play.now = ctx.now; play.t = ctx.t; play.cast.update(dt); for (const p of parts) p.update?.(dt, inside, ctx); play.ui.update(dt); if ((saveT -= dt) < 0) { saveT = 5; store.save(); } },
      leave() { play.hooks.reset(); store.save(); },
    },
  };
  play.ui = createUi({ root, ctl, me, play, app }); play.cast = createCast({ people: walk.people, streets: walk.streets, me, ui: play.ui });
  for (const [k, make] of Object.entries(PARTS)) { const p = make(play) || {}; play[k] = p; parts.push(p); if (p.offer) walk.offers.push(() => (play.busy ? null : p.offer())); }
  addEventListener('pagehide', () => store.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) store.save(); });
  return play;
}
