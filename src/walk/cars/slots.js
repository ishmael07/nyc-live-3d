// Which models are in memory: never more than so many at once, however many the city knows. Who is wanted near by gets a place, those first of whom there are most and nearest; when all are taken, somebody has to go.
// Cars without a place are drawn as their nearest likeness that has one, and nobody changes into another car while one looks at it (fleet.js). No three.js in here: numbers in, names out.
import { MODELS, sortOf, unlike } from './models.js';

/** most: how many at once. spare: of these, places that only those who work (vans, trucks, police) may take. keep: seconds a model stays at least. swap: seconds between two exchanges. gone: seconds unseen before it may go. */
export const PLACES = { high: { most: 22, spare: 4, keep: 40, swap: 10, gone: 4 }, low: { most: 13, spare: 3, keep: 50, swap: 14, gone: 5 } };
/** M (one for each model, made by the fleet): { name, near: square of the distance of the nearest car that wants to be it, pull: how much it is asked for, the more cars and the nearer the more, slot: has a place, since, last: when it was last drawn as itself, close: when one of its cars was last near by, seen or not, leaves: is on its way out }. */
export function createSlots({ low, reach, let: go }) {
  const P = PLACES[low ? 'low' : 'high'], works = (M) => MODELS[M.name]?.cls === 'work'; const fame = (M) => { const m = MODELS[M.name]; return !m ? 1 : m.rare ? 20 : m.cls === 'coupe' || m.fine ? 6 : 1; } /* a sports car that is drawn as a family car is missed, one family car more or less is not */, pull = (M) => (M.pull || 1e-9 / (1 + M.near)) * fame(M); let swapped = -1e9, leaving = null;
  const api = {
    P, count: 0, /** Is there a place, or a model that has one? For the traffic: it sends cars that can be shown as what they are. */
    open: (M) => (M ? M.slot : false) || api.count < P.most - P.spare,
    /** Gives and takes places. models: all that have been asked for. All distances are squares. */
    deal(models, time, idle, stays) {
      let n = 0, own = 0; const has = {}; for (const M of models) if (M.slot) { n++; if (!works(M)) own++; has[sortOf(M.name)] = 1; } const limit = idle ? 1e9 : reach;
      for (;;) { // the first of a sort before the third of another, a rare one before a common one
        let best = null, bk = -1; for (const M of models) { if (M.slot || M.near >= limit || time < M.wait) continue; if (n >= P.most || (!works(M) && own >= P.most - P.spare)) continue; const k = pull(M) * (has[sortOf(M.name)] || works(M) ? 1 : 50); if (k > bk) { bk = k; best = M; } } if (!best) break; best.slot = true; best.since = time; best.last = best.close = time; n++; if (!works(best)) own++; has[sortOf(best.name)] = 1;
      }
      api.count = n; if (time - swapped < P.swap * 0.3) return;
      let want = null; for (const M of models) if (!M.slot && M.near < reach && time >= M.wait && (!want || pull(M) > pull(want))) want = M; if (leaving && (!leaving.slot || !want || stays(leaving))) { leaving.leaves = false; leaving = null; } if (!want || time - swapped < P.swap * (fame(want) > 1 ? 0.3 : 1)) return;
      // Somebody has to go: the one that is asked for least, and only for one that is asked for more. From now on no car takes its shape any more; those that wear it keep it until they are out of sight, and only then it is thrown away.
      if (!leaving) { for (const M of models) if (M.slot && M.ready && !stays(M) && time - M.since > P.keep * (fame(want) > 1 ? 0.4 : 1) && (works(want) || !works(M)) && pull(M) * 2 < pull(want) && (!leaving || pull(M) < pull(leaving))) leaving = M; if (!leaving) return; leaving.leaves = true; }
      if (time - leaving.last < P.gone || time - leaving.close < P.gone) return; swapped = time; go(leaving); leaving = null; // its place is dealt out in the next picture
    },
    /** The nearest likeness among those that can be drawn. fits(M): may it stand in here? */
    like(name, models, fits) { let best = null, bd = 5; for (const M of models) { if (!M.ready || M.leaves || !fits(M)) continue; const d = unlike(name, M.name); if (d < bd) { bd = d; best = M; } } return best; },
  };
  return api;
}
