// The three pictures one can choose, and when the finest is worth asking about. Only measured time decides; the name of the graphics card is a hint where the browser does not tell the time.
import { LEAN } from './lean.js';
export const PICTURES = [['low', 'Smooth', 'Light and quick, for phones and older computers.'], ['high', 'Balanced', 'Real shadows, mirror images and light that bounces.'], ['ultra', 'Best', 'Every point drawn, longer rays, finer shadows. For strong graphics cards.']];
export const CAP = { low: 2.3e6, high: 3.7e6, ultra: 8.3e6 }; // the most points a picture on foot may have: as many as the screen shows, or nearly. What is drawn is less (finer below), the rest comes out of the pictures before (gfx/upscale.js)
const WORK = { low: 1.5e6, high: 2.6e6, ultra: 8.3e6 } /* the lines in gfx/govern.js are shares of a canvas of this size: a larger one gets more points put together, not more drawn, and a smaller one is drawn finer for the same work */, LEAST = { low: 4.2e5, high: 6e5, ultra: 1e6 } /* and never fewer than these (860 by 490): below, every edge is a staircase however it is put together. Who is still too slow gets less to draw and an even 30 */;
/** Most points of the canvas for this card. kind: power.js. The weakest pay for the finishing of each point, too. lean: lean.js, 0 to 2. */
export const canvasOf = (quality, kind = 1, lean = 0) => (lean ? LEAN[lean - 1].points : kind < 1 && quality !== 'ultra' ? (quality === 'low' ? 1.65e6 : 2.6e6) : CAP[quality] || CAP.high);
/** Share of the lines of a canvas with so many points that is really drawn, from what the governor says. */
export const drawn = (quality, lines, points, kind = 1, lean = 0) => { const q = WORK[quality] ? quality : 'high', p = Math.max(1, points); return Math.min(q === 'ultra' ? 1 : 0.9, Math.max(lines * (q === 'ultra' ? 1 : Math.sqrt(WORK[q] / p)), Math.sqrt((LEAST[q] * (lean ? LEAN[lean - 1].least : kind < 1 ? 0.85 : 1)) / p))); };
export const nameOf = (q) => PICTURES.find((p) => p[0] === q)?.[1] || q;
const STRONG = /RTX|Radeon.*(RX ?[679]\d{3}|Pro W[67])|Arc.*[AB][57]\d\d|Apple M\d+ (Pro|Max|Ultra)/i, MORE = 1.6 /* what a point costs in Ultra, against one of the other picture */, FINE = 0.65 ** 2 /* the share of points that is drawn there */, ROOM = 11 /* ms: with everything else sixty pictures a second */;
/** How sharp the canvas is: in Ultra never less than 1440 lines' worth of points, even on a plain screen, and at most two a point. */
export function sharpness(quality, dpr, w, h) { if (quality !== 'ultra') return Math.min(dpr || 1, quality === 'low' ? 1.9 : 2); return Math.min(2, Math.max(dpr || 1, Math.sqrt((2560 * 1440) / Math.max(1, w * h)))); }
/** Is there room for Ultra? gpu: ms the card worked on one picture (0: unknown), now, then: points of the canvas now and in Ultra; step: ms from picture to picture; name: of the card. */
export function room({ gpu = 0, now, then, step = 99, name = '' }) { if (gpu > 0) return (gpu * then * MORE) / (now * FINE) < ROOM; return step < 7.5 && STRONG.test(name); }
/** Watches a walk in the picture for laptops and says once when Ultra would run well. ask() starts it; gauge(n) lets the view measure n pictures and gives what it knows: { gpu, points }. */
export function createRoom({ store, gauge, then, name = () => '', ask, after = 45000 }) {
  const KEY = 'ultra-asked'; let t0 = 0, last = 0, n = 0, sum = 0, state = 0; try { if (store.getItem(KEY)) state = 3; } catch { state = 3; }
  const never = () => { state = 3; try { store.setItem(KEY, '1'); } catch { /* only for this visit */ } };
  return { never, get done() { return state === 3; },
    frame(t, walking, eased) { // eased: the picture had to be made coarser already
      if (state === 3) return; if (eased) { t0 = 0; state = 0; return; } const d = t - last; last = t; if (!walking || d > 200) { t0 = 0; n = sum = 0; return; } if (!t0) { t0 = t; state = 0; } if (t - t0 < after) return;
      if (!state) { state = 1; n = sum = 0; gauge(120); } n++; sum += d; if (n < 240) return; const g = gauge(0) || {}; const fits = room({ gpu: g.gpu, now: g.points || 1, then: then(), step: sum / n, name: name() }); t0 = t + 240000; state = 0; n = sum = 0; if (fits) { never(); ask(); } // no room now: another look in some minutes, it may have been a busy corner
    } };
}
