// Coming to a place on foot: from the map, by cab, up from a station, off a bus. The street there may still be on its way, and what is known of it changes while it arrives.
// So the picture stays dark until the ground is there and the graphics card is ready for it, the visitor is then put on open ground, and as long as walls keep coming it is checked that nobody got shut in by them.
// Whoever has to wait for more than a moment gets the name of the place, how far it is, and something worth knowing.
import { createOpen } from './open.js';
import { onFlight, depth, local } from '../ground/pits.js';

const FULL = 10000, BARE = 20000, SLOW = 7000, AGAIN = 20000, CARD = 450, MOST = 30000, LAST = 40000, NONE = 120000, AFAR = 60; // ms: so long one waits for everything near by; and so long for the houses (the ground itself is waited for until it is there); when to say that the street is slow; and how often; when the card with the name comes; how long the graphics card may take for the things of the street, and how long for its own passes, without which there is nothing but white; after that long the ground under the feet alone will do, and who has not even that is offered the way back to the map; m: who is that far from where he was to arrive (somebody carried him on) arrives where he is
const KNOW = [['Hold Shift to run, press Space to jump', 'Push the stick further to run'], ['E does what the prompt says: doors, trains, shops, cars', 'Tap the prompt for doors, trains, shops and cars'], ['P opens your phone: map, rides, jobs, money', 'The phone has the map, rides, jobs and your money'], ['V changes between your own eyes and the view behind you', 'The eye button changes between your own eyes and the view behind you'], ['The trains and buses are the real ones, right where they are now', 'The trains and buses are the real ones, right where they are now'], ['Choose a place on the phone map to get a route on the street', 'Choose a place on the phone map to get a route on the street'], ['H stops a cab', 'Walk up to the kerb to stop a cab']];
/** What has to stand before the picture is shown: [how much of it is there, 0 to 1; how much of the bar it is]. The ground under the feet, the ground around it, the houses, whatever else is near (near(), 0 to 1), the programs of the graphics card. */
export const stock = (open, streets, x, y, { near = null, lit = 1 } = {}) => {
  const of = (r) => { const [n, all] = streets.ring?.(x, y, r) || [streets.known(x, y, r) ? 1 : 0, 1]; return n / Math.max(1, all); }, ground = streets.known(x, y, RINGS[0]) ? 1 : Math.min(0.95, of(RINGS[0]));
  return { ground, foot: !!streets.get?.(x, y), wide: of(RINGS[1]), houses: open.known(x, y, 60) ? 1 : open.known(x, y, 30) ? 0.6 : 0, near: Math.min(near?.() ?? 1, streets.painted === false ? 0.5 : 1), lit };
};
const RINGS = [60, 110], PART = { ground: 0.3, wide: 0.2, houses: 0.15, near: 0.1, lit: 0.25 }; // m; the shares of the bar
export const partOf = (s) => Object.keys(PART).reduce((n, k) => n + PART[k] * s[k], 0);
/** Enough for a picture? Never without the ground; the rest is waited for as long as that makes sense. */
export const enough = (s, ms) => (s.ground === 1 || (ms > LAST && !!s.foot)) && (s.lit === 1 || ms > MOST) && (!s.blank || ms > NONE) && ((s.wide === 1 && s.houses === 1 && s.near === 1) || (ms > FULL && s.houses >= 0.6) || ms > BARE);
export const offline = () => globalThis.navigator?.onLine === false;

export function createArrival({ me, streets, solids, icons, app, root, view = null, title = null, near = null, touch = () => false, flights = [], out = null, riding = () => !!me.seat }) {
  const open = createOpen({ streets, solids, icons, flights }), veil = document.createElement('div'); veil.className = 'wk-veil'; veil.setAttribute('style', 'opacity:0;visibility:hidden'); veil.innerHTML = '<div><b></b><span></span><i><u></u></i><p></p><button type="button" hidden>Back to the map</button></div>'; root.prepend(veil); const gate = veil.querySelector?.('button') || null; if (gate?.addEventListener) { gate.addEventListener('click', () => { gate.hidden = true; out?.(); }); for (const e of ['pointerdown', 'mousedown', 'touchstart']) gate.addEventListener(e, (q) => q.stopPropagation(), { passive: true }); }
  const [name, area, bar, tip] = ['b', 'span', 'u', 'p'].map((q) => veil.querySelector?.(q) || {}); let known = 0, way = 0;
  let L = null, look = true, asked = null, fresh = false, wait = 0, moving = false, told = -1e9, off = 0, calm = 0;
  const cover = (on) => { clearTimeout(off); if (gate) gate.hidden = true; if (!on && !veil.classList.contains('on')) veil.style.transitionDuration = '.35s'; veil.style.transition = on ? 'none' : 'opacity .35s'; veil.style.opacity = on ? 1 : 0; if (on) veil.style.visibility = 'visible'; else off = setTimeout(() => { veil.style.visibility = 'hidden'; veil.classList.remove('on'); }, 400); };
  /** The card with the name of the place, for whoever has to wait. part: 0 to 1, never goes back. */
  function card(ms, part) {
    if (ms < CARD) return; if (!veil.classList.contains('on')) { veil.classList.add('on'); way = 0; tip.textContent = KNOW[known++ % KNOW.length][touch() ? 1 : 0]; } const t = title?.(L.x, L.y) || []; if (name.textContent !== (t[0] || 'New York')) name.textContent = t[0] || 'New York'; if (area.textContent !== (t[1] || '')) area.textContent = t[1] || '';
    way = Math.max(way, Math.min(1, part)); if (bar.style) bar.style.transform = `scaleX(${way.toFixed(3)})`;
  }
  /** Puts the visitor somewhere else. Someone who would see the jump gets a short fade over it. */
  function move(p, heading, seen) {
    if (!p || Math.hypot(p[0] - me.x, p[1] - me.y) < 0.02) { if (heading != null) me.heading = me.yaw = heading; return; } const go = () => { moving = false; look = true; me.place(p[0], p[1], streets.height(p[0], p[1]), heading ?? me.heading); };
    if (!seen) return go(); const at = L, x0 = me.x, y0 = me.y; moving = true; app.dip(() => { if (!moving || L !== at) return; if (riding() || Math.hypot(me.x - x0, me.y - y0) > 3) { moving = false; look = true; return; } /* meanwhile he has gone on: the place that was found is no longer his */ go(); });
  }
  /** Looks where it is meant to, unless there is a wall right in front of the nose: then to the side with the long view. */
  const aim = (p, a) => { const far = open.sees(p[0], p[1]); if (Math.min(far(a), far(a - 0.1), far(a + 0.1)) >= 12) return a; let b = a, most = -1; for (let k = -36; k <= 36; k++) { const q = a + (k * Math.PI) / 36, d = Math.min(far(q), far(q - 0.12), far(q + 0.12), 45) * (1 - Math.abs(k) / 100); if (d > most) { most = d; b = q; } } return b; };
  const place = (x, y, how) => { const p = open.find(x, y, how); if (p) return p; const s = streets.dry(x, y) < 0.3 && streets.shore(x, y); return s ? open.find(s[0], s[1], { how: 'walk' }) || s : null; };
  /** He is on his way down to the subway, in a tunnel or up on a deck: whatever is found out about the sidewalk is no reason to put him there. */
  const away = () => me.z < -0.12 || me.z > 1 || flights.some((f) => Math.abs(f.x - me.x) < 7 && Math.abs(f.y - me.y) < 7 && onFlight(f, me.x, me.y, 0.05) && Math.abs(0.15 - depth(f, local(f, me.x, me.y, spot)[0]) - me.z) < 0.3), spot = [0, 0]; // at the height of the steps there: who floats over the opening is not on his way down
  return {
    open, get waiting() { return !!L; },
    /** Is the picture still covered, and there is not even ground yet? Then nothing has to be drawn. And where drawing is slow, the loading gets as much time in between as a picture took, until everything is there. */
    get blind() { return !!L?.dark && (!L.ground || (calm === 0 && performance.now() < L.rest)); },
    /** The ground is not there yet: nobody can walk on it. */
    get hold() { return !!L && !streets.get(me.x, me.y); },
    /** to: what one has come to see (looks there from wherever one ends up). stay: this very place is meant, if one can stand there. */
    begin({ x, y, heading, to = null, stay = true, up }) { L = { x, y, heading, to, stay, up, t: performance.now(), dark: true, ground: false, rest: 0 }; calm = 0; wait = 0; told = -1e9; look = true; moving = false; cover(true); },
    end() { L = null; moving = false; look = true; cover(false); },
    /** Every frame on the street. */
    frame(dt) {
      if (L) { const t = performance.now(), took = t - (L.last ?? t); if (L.drew && took > 100) L.rest = t + Math.min(took, 1500); L.last = t; L.drew = !this.blind; }
      if (L || moving) asked = null; if (!L && riding()) { asked = null; look = true; return; } /* a car keeps itself out of walls: nobody is lifted out of it, and the picture does not go dark; whoever gets out is looked at then */
      if (asked) { const o = away() ? null : asked(1); if (o === undefined) return; asked = null; if (o === null) look = true; else if (!o) move(place(me.x, me.y, { how: 'walk', stay: true }), null, true); return; }
      if (moving || (wait -= dt) > 0 || (!L && (icons?.aloft || me.z < -0.3 /* on the way down some stairs, or in an underpass */))) return; const now = performance.now(); wait = L ? 0.08 : 0.4;
      if (L) {
        if (Math.hypot(me.x - L.x, me.y - L.y) > AFAR) { L.x = me.x; L.y = me.y; L.heading = me.heading; L.to = null; L.up = undefined; L.stay = true; } /* the street is made round the player: where he is no longer it never comes */
        const ms = now - L.t, s = stock(open, streets, L.x, L.y, { near, lit: !view || view.ready ? 1 : Math.min(0.98, view.share) }); s.blank = view?.warm?.ready === false; L.ground = s.ground === 1; if (enough(s, ms)) calm++; else calm = 0; if (calm < (near ? 3 : 1)) { // three looks in a row: whatever is only just there wants to be drawn once, and that asks for its programs
          card(ms, partOf(s)); if (gate && out && ms > LAST && gate.hidden) gate.hidden = false; if (!L.ground && ms > SLOW && now - told > AGAIN) { told = now; app.toast(offline() ? 'No connection. The street appears as soon as you are online again.' : 'The street is still loading. The connection is slow.', 9000); } return;
        }
        const gone = Math.hypot(me.x - L.x, me.y - L.y) > 0.5, { heading, to } = L; if (gone && away()) { L = null; fresh = !open.known(me.x, me.y, 30); look = true; cover(false); return; } const [x, y] = gone ? [me.x, me.y] : [L.x, L.y]; let p = place(x, y, { how: 'walk', stay: gone || L.stay, inside: true }) || [x, y]; // gone: the visitor has already walked on
        if (!gone && L.stay && streets.kerb(p[0], p[1]) < -1.5) { const q = open.find(p[0], p[1], { how: 'walk' }); if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 15) p = q; } // stairs or a bus door in the middle of the roadway: over to the sidewalk
        const up = L.up, turn = gone ? null : L.stay && !to ? heading : aim(p, to ? Math.atan2(to[1] - p[1], to[0] - p[0]) : heading); L = null; fresh = !open.known(x, y, 30); if (me.z < -0.3) { look = true; cover(false); return; } /* he comes up the stairs of the subway and is still on them */ if (Math.hypot(p[0] - me.x, p[1] - me.y) > 0.3 || turn != null) view?.snap?.(true); /* what was drawn under the cover was seen from elsewhere */ move(p, turn); if (up != null && !gone) me.pitch = up; look = true; cover(false); return;
      }
      if (away()) { look = true; return; } const all = fresh && open.known(me.x, me.y, 30); if (open.changed(me.x, me.y) || all) look = true; if (!look || !streets.known(me.x, me.y, 20)) return; look = false; const inside = fresh; if (all) fresh = false; // new walls: still free? And until the first time that everything stands: is this the inside of a house after all?
      if (!inside || !open.taken(me.x, me.y)) { asked = open.look(me); return; } /* it takes some pictures: walls come up all the time while one walks, and nearly always one is still free */
      move(place(me.x, me.y, { how: 'walk', stay: true, inside }), null, true);
    },
    dispose() { clearTimeout(off); veil.remove(); },
  };
}
