// Coming to a place on foot: from the map, by cab, up from a station, off a bus. The street there may still be on its way, and what is known of it changes while it arrives.
// So the picture stays dark until the ground is there and the graphics card is ready for it, the visitor is then put on open ground, and as long as walls keep coming it is checked that nobody got shut in by them.
// Whoever has to wait for more than a moment gets the name of the place, how far it is, and something worth knowing.
import { createOpen } from './open.js';
import { onFlight } from '../ground/pits.js';

const DARK = 5000, SLOW = 7000, AGAIN = 20000, CARD = 450, MOST = 30000; // ms: at the latest then the picture is shown; when to say that the street is slow; and how often; when the card with the name comes; how long the graphics card may take
const KNOW = [['Hold Shift to run, press Space to jump', 'Push the stick further to run'], ['E does what the prompt says: doors, trains, shops, cars', 'Tap the prompt for doors, trains, shops and cars'], ['P opens your phone: map, rides, jobs, money', 'The phone has the map, rides, jobs and your money'], ['V changes between your own eyes and the view behind you', 'The eye button changes between your own eyes and the view behind you'], ['The trains and buses are the real ones, right where they are now', 'The trains and buses are the real ones, right where they are now'], ['Choose a place on the phone map to get a route on the street', 'Choose a place on the phone map to get a route on the street'], ['H stops a cab', 'Walk up to the kerb to stop a cab']];
/** Has everything that decides where one can stand arrived, or was it waited for long enough? */
export const settled = (open, streets, x, y, ms) => streets.known(x, y, 30) && (open.known(x, y, 30) || ms > 3500);
export const offline = () => globalThis.navigator?.onLine === false;

export function createArrival({ me, streets, solids, icons, app, root, view = null, title = null, touch = () => false, flights = [] }) {
  const open = createOpen({ streets, solids, icons, flights }), veil = document.createElement('div'); veil.className = 'wk-veil'; veil.setAttribute('style', 'opacity:0;visibility:hidden'); veil.innerHTML = '<div><b></b><span></span><i><u></u></i><p></p></div>'; root.prepend(veil);
  const [name, area, bar, tip] = ['b', 'span', 'u', 'p'].map((q) => veil.querySelector?.(q) || {}); let known = 0, way = 0;
  let L = null, look = true, fresh = false, wait = 0, moving = false, told = -1e9, off = 0;
  const cover = (on) => { clearTimeout(off); if (!on && !veil.classList.contains('on')) veil.style.transitionDuration = '.35s'; veil.style.transition = on ? 'none' : 'opacity .35s'; veil.style.opacity = on ? 1 : 0; if (on) veil.style.visibility = 'visible'; else off = setTimeout(() => { veil.style.visibility = 'hidden'; veil.classList.remove('on'); }, 400); };
  /** The card with the name of the place, for whoever has to wait. part: 0 to 1, never goes back. */
  function card(ms, part) {
    if (ms < CARD) return; if (!veil.classList.contains('on')) { veil.classList.add('on'); way = 0; tip.textContent = KNOW[known++ % KNOW.length][touch() ? 1 : 0]; } const t = title?.(L.x, L.y) || []; if (name.textContent !== (t[0] || 'New York')) name.textContent = t[0] || 'New York'; if (area.textContent !== (t[1] || '')) area.textContent = t[1] || '';
    way = Math.max(way, Math.min(1, part)); if (bar.style) bar.style.transform = `scaleX(${way.toFixed(3)})`;
  }
  /** Puts the visitor somewhere else. Someone who would see the jump gets a short fade over it. */
  function move(p, heading, seen) {
    if (!p || Math.hypot(p[0] - me.x, p[1] - me.y) < 0.02) { if (heading != null) me.heading = me.yaw = heading; return; } const go = () => { moving = false; look = true; me.place(p[0], p[1], streets.height(p[0], p[1]), heading ?? me.heading); };
    if (!seen) return go(); const at = L; moving = true; app.dip(() => { if (moving && L === at) go(); });
  }
  /** Looks where it is meant to, unless there is a wall right in front of the nose: then to the side with the long view. */
  const aim = (p, a) => { const far = open.sees(p[0], p[1]); if (Math.min(far(a), far(a - 0.1), far(a + 0.1)) >= 12) return a; let b = a, most = -1; for (let k = -36; k <= 36; k++) { const q = a + (k * Math.PI) / 36, d = Math.min(far(q), far(q - 0.12), far(q + 0.12), 45) * (1 - Math.abs(k) / 100); if (d > most) { most = d; b = q; } } return b; };
  const place = (x, y, how) => { const p = open.find(x, y, how); if (p) return p; const s = streets.dry(x, y) < 0.3 && streets.shore(x, y); return s ? open.find(s[0], s[1], { how: 'walk' }) || s : null; };
  /** He is on his way down to the subway, in a tunnel or up on a deck: whatever is found out about the sidewalk is no reason to put him there. */
  const away = () => me.z < -0.12 || me.z > 1 || flights.some((f) => Math.abs(f.x - me.x) < 7 && Math.abs(f.y - me.y) < 7 && onFlight(f, me.x, me.y, 0.05));
  return {
    open, get waiting() { return !!L; },
    /** The ground is not there yet: nobody can walk on it. */
    get hold() { return !!L && !streets.get(me.x, me.y); },
    /** to: what one has come to see (looks there from wherever one ends up). stay: this very place is meant, if one can stand there. */
    begin({ x, y, heading, to = null, stay = true, up }) { L = { x, y, heading, to, stay, up, t: performance.now(), dark: true }; wait = 0; told = -1e9; look = true; moving = false; cover(true); },
    end() { L = null; moving = false; look = true; cover(false); },
    /** Every frame on the street. */
    frame(dt) {
      if (moving || (wait -= dt) > 0 || (!L && icons?.aloft)) return; const now = performance.now(); wait = L ? 0.08 : 0.4;
      if (L) {
        const ms = now - L.t, ground = settled(open, streets, L.x, L.y, ms), lit = !view || view.ready || ms > MOST; if (!ground || !lit) {
          if (L.dark) card(ms, (ground ? 0.5 : streets.known(L.x, L.y, 30) ? 0.35 : 0.08) + 0.5 * (lit ? 1 : view.share)); if (ms > DARK && lit && L.dark) { L.dark = false; cover(false); } if (!ground && ms > SLOW && now - told > AGAIN) { told = now; app.toast(offline() ? 'No connection. The street appears as soon as you are online again.' : 'The street is still loading. The connection is slow.', 9000); } return;
        }
        const gone = Math.hypot(me.x - L.x, me.y - L.y) > 0.5, { heading, to } = L; if (gone && away()) { L = null; fresh = !open.known(me.x, me.y, 30); look = true; cover(false); return; } const [x, y] = gone ? [me.x, me.y] : [L.x, L.y]; let p = place(x, y, { how: 'walk', stay: gone || L.stay, inside: true }) || [x, y]; // gone: the visitor has already walked on
        if (!gone && L.stay && streets.kerb(p[0], p[1]) < -1.5) { const q = open.find(p[0], p[1], { how: 'walk' }); if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 15) p = q; } // stairs or a bus door in the middle of the roadway: over to the sidewalk
        const up = L.up, turn = gone ? null : L.stay && !to ? heading : aim(p, to ? Math.atan2(to[1] - p[1], to[0] - p[0]) : heading); L = null; fresh = !open.known(x, y, 30); move(p, turn); if (up != null && !gone) me.pitch = up; look = true; cover(false); return;
      }
      if (away()) { look = true; return; } const all = fresh && open.known(me.x, me.y, 30); if (open.changed(me.x, me.y) || all) look = true; if (!look || !streets.known(me.x, me.y, 20)) return; look = false; const inside = fresh; if (all) fresh = false; // new walls: still free? And until the first time that everything stands: is this the inside of a house after all?
      move(place(me.x, me.y, { how: 'walk', stay: true, inside }), null, true);
    },
    dispose() { clearTimeout(off); veil.remove(); },
  };
}
