// The way by car to a goal: the coloured line on the small map and on the phone, and what the next turn is. It finds a new way by itself when one takes another street.
import { Track } from './bot.js';
const { min, max, hypot } = Math, SAY = { ahead: 'Go straight', left: 'Turn left', right: 'Turn right', 'slight-left': 'Keep left', 'slight-right': 'Keep right', back: 'Make a U-turn', arrive: 'to your destination' };
const miles = (m) => { const ft = m * 3.28084; return ft < 1000 ? `${max(10, Math.round(ft / 50) * 50)} ft` : `${(m / 1609.34).toFixed(1)} mi`; };
export function createGuide({ way, at, emit = () => {}, color = '#b07cff' }) {
  let G = null, tick = 0, no = 0; const api = {
    /** What the screen shows: { icon, big, small, left, eta } or null. */ now: null, version: 0,
    get to() { return G?.to || null; }, get track() { return G?.track || null; }, get left() { return G?.track ? max(0, G.track.len - G.s) : G ? hypot(at().x - G.to.x, at().y - G.to.y) : 0; },
    /** to: { x, y, name, r: how near is near enough } or null. */
    /** w: a way that has been found already. */
    async set(to, w = null) { const n = ++no; api.version++; api.now = null; if (!to) { G = null; return true; } G = { to, track: null, s: 0, off: 0, late: 0, busy: true, w: null }; const g = G; if (w) { g.w = w; g.track = new Track(w); g.busy = false; } else await find(g); return n === no && !!g.track; },
    paths() { if (!G?.track) return []; const T = G.track; return [{ pts: T.pts.slice((T.seg(G.s) + 1) * 2), color, lead: true, car: true }]; },
    update(dt) {
      if (!G || (tick -= dt) > 0) return; const step = 0.2 - tick; tick = 0.2; const p = at(), d = hypot(p.x - G.to.x, p.y - G.to.y), T = G.track; if (d < (G.to.r || 26)) { const to = G.to; G = null; api.version++; api.now = null; if (!to.quiet) emit('there', { to }); return; }
      if (!T) { api.now = { icon: 'flag', big: miles(d), small: G.to.name || 'Straight ahead' }; if (!G.busy && (G.late += step) > 8) { G.late = 0; find(G); } return; }
      const n = T.near(p.x, p.y); if (n.d > 32) { G.off += step; if (G.off > 1.4 && !G.busy) { G.off = 0; find(G); } } else { G.off = 0; G.s = n.s; } if (n.d > 90) { const q = T.near(p.x, p.y, true); if (q.d < 25) G.s = q.s; }
      if (T.len - G.s < 6 && d < 90) { const to = G.to; G = null; api.version++; api.now = null; if (!to.quiet) emit('there', { to }); return; } // the street ends beside it
      const S = G.w.steps, k = S.find((q) => q.kind !== 'start' && q.at > G.s + 5 && !(q.kind === 'ahead' && q.at - G.s < 400)) || S[S.length - 1], left = T.len - G.s, m = k.at - G.s; api.now = k.kind === 'arrive' ? { icon: 'flag', big: miles(left), small: G.to.name ? `to ${G.to.name}` : SAY.arrive, left, eta: (G.w.time * left) / T.len, d: m } : { icon: k.kind, big: miles(m), small: `${SAY[k.kind]}${k.name ? ` on ${k.name}` : ''}`, left, eta: (G.w.time * left) / T.len, d: m };
    },
  };
  async function find(g) { g.busy = true; const p = at(); try { const w = await way([p.x, p.y], [g.to.x, g.to.y], p.v > 2 || g.track ? p.h : null); if (g === G && w) { g.w = w; g.track = new Track(w); g.s = 0; api.version++; } } catch { /* no map: the arrow to the goal stays */ } g.busy = false; }
  return api;
}
