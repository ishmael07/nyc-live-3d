// The fast picture: for graphics that cannot give an even picture even in "Smooth". There a third of the time and more goes into finishing every point of the canvas, however few of them were drawn, and no rung of walk/gfx/govern.js takes anything off that. So the canvas itself gets smaller.
// It turns itself on once, when the lightest rung has been too much for some seconds, and is remembered; whoever turns it off again is not asked twice.
import { settings } from './settings.js';
/** The most points of the canvas then (about 1300 by 730), and the share of the usual least that is drawn. */
export const LEAN = { points: 9.5e5, least: 0.72 };
settings.register({ key: 'lean', label: 'Fast picture', kind: 'switch', default: false, group: 'Picture', note: 'Softer, and only half the work for the graphics. Turns itself on when "Smooth" is still too much for this computer.' });
/** may: is this the light picture? told: it has just turned itself on. */
export function createLean({ may = true, store = null, told = () => {}, after = 5000 } = {}) {
  let bad = 0, last = 0, mine = false, asked = false; try { asked = !!store?.getItem('lean-asked'); } catch { /* then once in every visit */ }
  const api = {
    get on() { return settings.get('lean') === true; },
    /** Every turn of the screen on foot or at the wheel. t: ms, gov: gfx/govern.js. */
    frame(t, gov) {
      const d = t - last; last = t; if (!may || asked || api.on || !(d > 0 && d < 250)) return false; const late = gov.rung === gov.rungs.length - 1 && gov.gear > 1 && gov.why !== 'page'; bad = late ? bad + d : Math.max(0, bad - d * 2); if (bad < after) return false;
      asked = mine = true; try { store?.setItem('lean-asked', '1'); } catch { /* only for this visit */ } settings.set('lean', true); told(); return true;
    },
  };
  return api;
}
