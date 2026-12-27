// The vehicle a job is about: somebody puts it at the kerb, looks after it, says how to get back to it. Cars belong to drive.js, bikes to wheels.js, the boat to boat.js.
import * as THREE from 'three';
import { dist } from './ground.js';
import { MODELS } from '../../cars/models.js'; import { carOf } from '../../cars/kinds.js';
const KIND = { car: /^car$/, cab: /^car$/, bike: /^(bike|moped|scooter)$/, boat: /^boat$/ }, WORD = { car: 'Get in the car', cab: 'Get in the cab', bike: 'Get on the bike', boat: 'Get on the boat' };
/** Body types as traffic.js counts them; 2, 3 and 7 are cabs. */
export const TYPE = { sedan: 0, suv: 1, cab: 2, van: 4, truck: 5, big: 6, pickup: 9, mini: 10, hatch: 11, wagon: 12, boxer: 13, old: 14, coupe: 15, sports: 16 };
/** Is it still there? The other parts clear away what is far off. */
export const alive = (t) => !!t && !t.dead && !t.gone && !t.sunk;
const taxi = (c) => c.t === 2 || c.t === 3 || c.t === 7;
const PAINT = new Map();
/** A car of the driving part; it wants the paint as a colour, the jobs write a number. type: a body, then it is any car of that kind, or the name of a model (cars/models.js). */
export function spawnCar(play, type, x, y, h, o = {}) { let col = o.col; if (typeof col === 'number') { if (!PAINT.has(col)) PAINT.set(col, new THREE.Color(col)); col = PAINT.get(col); } let t = TYPE[type] ?? type ?? 0, no = o.no; if (MODELS[t]) [t, no] = carOf(t, o.r || 0); return play.drive?.spawn?.(t, x, y, h ?? 0, { ...o, ...(no === undefined ? {} : { no }), col }) || null; }
export function createRides(play, { ground, boat }) {
  let T = null, by = '', wait = 0, want = null, asked = 0; const old = [];
  const ridden = () => play.vehicle?.bike || play.vehicle, live = () => alive(T) && (by !== 'bike' || !play.wheels?.bikes || play.wheels.bikes.includes(T)), me = play.me;
  function make(k, o, p) {
    o = o || {}; if (k === 'boat') return boat.spawn(p.x, p.y, p.h ?? 0, o); if (k === 'bike') { const b = play.wheels?.spawn?.(o.kind || 'ebike', p.x, p.y, p.h ?? 0, o); return b && Object.assign(b, { job: true, owned: true, keep: true }); }
    const c = spawnCar(play, o.type, p.x, p.y, p.h, { owned: true, locked: false, ...o }); return c && Object.assign(c, { job: true });
  }
  /** What was left behind may be cleared away once one is far from it; until then it is nobody's theft to get in again. */
  function tidy() { for (let i = old.length - 1; i >= 0; i--) { const t = old[i]; if (!alive(t)) old.splice(i, 1); else if (t !== ridden() && t !== T && dist(t, me) > 120) { t.owned = t.kept = t.keep = false; old.splice(i, 1); } } }
  const api = {
    get thing() { return live() ? T : null; }, get by() { return by; },
    on(k) { const V = play.vehicle; return !!V && (KIND[k] || KIND.car).test(V.kind) && (k !== 'cab' || V === T || taxi(V)); }, // kind 'cab' is somebody else's: there one is the guest
    miss: (k) => (live() && dist(T, me) > 26 ? `Go back to the ${k === 'bike' ? (T.kind === 'moped' ? 'moped' : 'bike') : k}` : WORD[k] || WORD.car),
    /** Makes sure there is one: near `at`, or near the player. */
    ensure(k, o, at) {
      if (live() && by === k && dist(T, me) < 260) return T; if (!play.jobs?.J?.street) return null; const now = play.t || 0; if (now - asked < 0.5) return null; asked = now; tidy(); by = k; want = o; const c = at && dist(at, me) < 230 ? at : me; if (at && c !== at) return null;
      const V = play.vehicle; if (V && !at) return null; let p; if (k === 'boat') p = boat.berth(c.x, c.y); else { const s = c === me ? 9 : 0; p = ground.road(c.x + Math.cos(me.heading) * s, c.y + Math.sin(me.heading) * s); if (p && k === 'bike') { const q = ground.stand(p.x, p.y, { edge: true, far: 16 }); if (q) p = { ...q, h: p.h }; } else if (!p && k === 'bike') { const q = ground.stand(c.x + Math.cos(me.heading) * 3, c.y + Math.sin(me.heading) * 3, {}); if (q) p = { ...q, h: me.heading }; } } // on a path through the park there is no kerb
      if (!p) { if ((wait += 0.5) > 20) wait = 0; return null; } wait = 0; T = make(k, o, p) || null; return T;
    },
    set(t, k) { T = t; by = k; }, keep: () => (by && live() ? { by, o: want, x: T.x, y: T.y, h: T.h, in: !!play.vehicle && ridden() === T } : { by, o: want }),
    back(s) { if (!s?.by) return; by = s.by; want = s.o; },
    /** Takes the player's vehicle for the one the job is about, whatever it is. */
    adopt() { const V = play.vehicle, t = ridden(); if (V && T !== t && (by !== 'cab' || taxi(V))) for (const k in KIND) if (k !== 'cab' && KIND[k].test(V.kind)) { T = t; by = by === 'cab' && k === 'car' ? 'cab' : k; } },
    clean() { const t = T; T = null; by = ''; want = null; if (t?.job) { if (t.kind !== 'boat') old.push(t); else if (t !== ridden()) boat.remove(t); } tidy(); },
  };
  return api;
}
