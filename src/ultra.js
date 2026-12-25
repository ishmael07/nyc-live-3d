// The three pictures one can choose, and when the finest is worth asking about. Only measured time decides; the name of the graphics card is a hint where the browser does not tell the time.
export const PICTURES = [['low', 'Phone', 'Light and quick, for phones and older computers.'], ['high', 'Laptop', 'Real shadows, mirror images and light that bounces.'], ['ultra', 'Ultra', 'Every point drawn, longer rays, finer shadows. For strong graphics cards.']];
export const CAP = { low: 1e6, high: 2.1e6, ultra: 8.3e6 }; // the most points a picture on foot may have
export const EASE = { ultra: { least: 0.8, slow: 25 } }; // coarser than that is no longer Ultra: whoever stays below 40 pictures a second then is better off with the other picture (src/pace.js)
const STRONG = /RTX|Radeon.*(RX ?[679]\d{3}|Pro W[67])|Arc.*[AB][57]\d\d|Apple M\d+ (Pro|Max|Ultra)/i, MORE = 1.6 /* what a point costs in Ultra, against one of the other picture */, FINE = 0.65 ** 2 /* the share of points that is drawn there */, ROOM = 11 /* ms: with everything else sixty pictures a second */;
/** How sharp the canvas is: in Ultra never less than 1440 lines' worth of points, even on a plain screen, and at most two a point. */
export function sharpness(quality, dpr, w, h) { if (quality !== 'ultra') return Math.min(dpr || 1, quality === 'low' ? 1.75 : 2); return Math.min(2, Math.max(dpr || 1, Math.sqrt((2560 * 1440) / Math.max(1, w * h)))); }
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
