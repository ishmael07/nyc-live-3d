// Coming to a place on foot: from the map, by cab, up from a station, off a bus. The street there may still be on its way, and what is known of it changes while it arrives.
// So the picture stays dark until the ground is there, the visitor is then put on open ground, and as long as walls keep coming it is checked that nobody got shut in by them.
import { createOpen } from './open.js';

const DARK = 5000, SLOW = 7000, AGAIN = 20000; // ms: at the latest then the picture is shown; when to say that the street is slow; and how often
/** Has everything that decides where one can stand arrived, or was it waited for long enough? */
export const settled = (open, streets, x, y, ms) => streets.known(x, y, 30) && (open.known(x, y, 30) || ms > 3500);
export const offline = () => globalThis.navigator?.onLine === false;

export function createArrival({ me, streets, solids, icons, app, root }) {
  const open = createOpen({ streets, solids, icons }), veil = document.createElement('div'); veil.className = 'wk-veil'; veil.setAttribute('style', 'position:absolute;inset:0;background:#000;pointer-events:none;opacity:0;visibility:hidden'); root.prepend(veil);
  let L = null, look = true, fresh = false, wait = 0, moving = false, told = -1e9, off = 0;
  const cover = (on) => { clearTimeout(off); veil.style.transition = on ? 'none' : 'opacity .35s'; veil.style.opacity = on ? 1 : 0; if (on) veil.style.visibility = 'visible'; else off = setTimeout(() => (veil.style.visibility = 'hidden'), 400); };
  /** Puts the visitor somewhere else. Someone who would see the jump gets a short fade over it. */
  function move(p, heading, seen) {
    if (!p || Math.hypot(p[0] - me.x, p[1] - me.y) < 0.02) { if (heading != null) me.heading = me.yaw = heading; return; } const go = () => { moving = false; look = true; me.place(p[0], p[1], streets.height(p[0], p[1]), heading ?? me.heading); };
    if (!seen) return go(); const at = L; moving = true; app.dip(() => { if (moving && L === at) go(); });
  }
  /** Looks where it is meant to, unless there is a wall right in front of the nose: then to the side with the long view. */
  const aim = (p, a) => { const far = open.sees(p[0], p[1]); if (Math.min(far(a), far(a - 0.1), far(a + 0.1)) >= 12) return a; let b = a, most = -1; for (let k = -36; k <= 36; k++) { const q = a + (k * Math.PI) / 36, d = Math.min(far(q), far(q - 0.12), far(q + 0.12), 45) * (1 - Math.abs(k) / 100); if (d > most) { most = d; b = q; } } return b; };
  const place = (x, y, how) => { const p = open.find(x, y, how); if (p) return p; const s = streets.dry(x, y) < 0.3 && streets.shore(x, y); return s ? open.find(s[0], s[1], { how: 'walk' }) || s : null; };
  return {
    open, get waiting() { return !!L; },
    /** The ground is not there yet: nobody can walk on it. */
    get hold() { return !!L && !streets.get(me.x, me.y); },
    /** to: what one has come to see (looks there from wherever one ends up). stay: this very place is meant, if one can stand there. */
    begin({ x, y, heading, to = null, stay = true, up }) { L = { x, y, heading, to, stay, up, t: performance.now(), dark: true }; wait = 0; told = -1e9; look = true; moving = false; cover(true); },
    end() { L = null; moving = false; look = true; cover(false); },
    /** Every frame on the street. */
    frame(dt) {
      if (moving || (wait -= dt) > 0) return; const now = performance.now(); wait = L ? 0.08 : 0.4;
      if (L) {
        const ms = now - L.t; if (!settled(open, streets, L.x, L.y, ms)) {
          if (ms > DARK && L.dark) { L.dark = false; cover(false); } if (ms > SLOW && now - told > AGAIN) { told = now; app.toast(offline() ? 'No connection. The street appears as soon as you are online again.' : 'The street is still loading. The connection is slow.', 9000); } return;
        }
        const gone = Math.hypot(me.x - L.x, me.y - L.y) > 0.5, { heading, to } = L, [x, y] = gone ? [me.x, me.y] : [L.x, L.y]; let p = place(x, y, { how: 'walk', stay: gone || L.stay, inside: true }) || [x, y]; // gone: the visitor has already walked on
        if (!gone && L.stay && streets.kerb(p[0], p[1]) < -1.5) { const q = open.find(p[0], p[1], { how: 'walk' }); if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 15) p = q; } // stairs or a bus door in the middle of the roadway: over to the sidewalk
        const up = L.up, turn = gone ? null : L.stay && !to ? heading : aim(p, to ? Math.atan2(to[1] - p[1], to[0] - p[0]) : heading); L = null; fresh = !open.known(x, y, 30); move(p, turn); if (up != null && !gone) me.pitch = up; look = true; cover(false); return;
      }
      const all = fresh && open.known(me.x, me.y, 30); if (open.changed(me.x, me.y) || all) look = true; if (!look || !streets.known(me.x, me.y, 20)) return; look = false; const inside = fresh; if (all) fresh = false; // new walls: still free? And until the first time that everything stands: is this the inside of a house after all?
      move(place(me.x, me.y, { how: 'walk', stay: true, inside }), null, true);
    },
    dispose() { clearTimeout(off); veil.remove(); },
  };
}
