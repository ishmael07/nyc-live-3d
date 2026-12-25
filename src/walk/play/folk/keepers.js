// People whose place this is: the newsstand man in his box, the doorman before his door. They stand there every day, and they know the block.
import { borough } from './say.js';
import { toLngLat } from '../../../geo.js';
import { part } from '../../people/cast.js';
import { year } from '../../../year.js';
const { hypot, cos, sin, atan2, floor } = Math, hash = (x, y, k = 0) => { const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.7) * 43758.5453; return v - floor(v); };
const GRAND = /^(Park Av|5 Av|West End|Central Park [WS]|Riverside D|Sutton P|East End|Gramercy|Beekman)/i; // where most of the big houses have a doorman
const HOTEL = /^(hotel|theatre|luxury)$/;
export function createKeepers(F) {
  const { play, bodies } = F, { walk, me } = play, list = new Map(), R = play.low ? 26 : 44, MOST = play.low ? 2 : 5; let t = 0;
  function wants() { // where one would stand now: [key, x, y, z, heading, job]
    const L = [], N = F.here.now(), h = N.hour, some = GRAND.test(N.street) ? 0.42 : 0.09; if (h < 5.5 || h > 23.3) return L; for (const c of walk.streets.chunks.values()) { const S = c.props?.stands; if (S && h > 5.8 && h < 21.5) for (let i = 0; i < S.length; i += 4) { const x = S[i], y = S[i + 1], a = S[i + 2], d = hypot(x - me.x, y - me.y); if (d < R) L.push([d, `n${x.toFixed(1)},${y.toFixed(1)}`, x + cos(a) * 0.16, y + sin(a) * 0.16, 0.22 + 0.15, a + Math.PI, 'news']); } }
    for (const c of walk.solids?.chunks?.values?.() || []) { for (const s of c.near?.shops || []) if (HOTEL.test(s.kind)) door(c, s, s.w / 2 + 0.35, 1); for (const s of c.near?.doors || []) door(c, s, 1.05, 0); } return L.sort((a, b) => a[0] - b[0]);
    function door(c, s, off, sure) { const x0 = c.x + s.x, y0 = c.y + s.y, d = hypot(x0 - me.x, y0 - me.y); if (d > R) return; const q = hash(x0, y0, 5); if (!sure && (q > some || borough(...toLngLat(x0, y0)) !== 'manhattan')) return; if (sure && q > 0.6) return; const k = q * 50 % 1 < 0.5 ? 1 : -1, nx = s.ty, ny = -s.tx, x = x0 + s.tx * off * k + nx * 0.5, y = y0 + s.ty * off * k + ny * 0.5, G = walk.people.walkers.ground; if (G.blocked(x, y) || G.kerb(x, y) < 1.4) return; L.push([d, `d${x0.toFixed(1)},${y0.toFixed(1)}`, x, y, null, atan2(ny, nx) - k * 0.25, 'doorman']); }
  }
  return {
    list, wants, update(dt) {
      if (walk.inside || play.world || (t -= dt) > 0) return; t = 0.9; const L = wants().slice(0, MOST), keep = new Set(L.map((q) => q[1])); for (const [k, p] of list) if (p.dead) list.delete(k); else if (!keep.has(k) && !p.folk && (p.d > R + 8 || cos(atan2(p.y - me.y, p.x - me.x) - me.yaw) < 0)) { p.dead = true; list.delete(k); }
      for (const [, k, x, y, z, a, job] of L) { if (list.has(k) || list.size >= MOST) continue; const news = job === 'news', p = F.add({ seed: hash(x, y, 9), x, y, z: z ?? walk.streets.height(x, y), heading: a, job, fixed: news, small: news, stays: true, gone: 1, move: news ? 'work' : 'stand', look: news ? null : part('doorman', year.date.getMonth(), (l) => !l.bag && (l.shoes === 'dress' || l.top === 'coat') && !l.old) }); p.rest = p.move; list.set(k, p); }
    }, reset() { list.clear(); },
  };
}
