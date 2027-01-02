// Keeps the map fluid on slower devices: if its pictures take too long, fewer points are drawn; they come back when there is room again. On foot only the size of the canvas is set here; there the picture follows the card in finer steps (walk/gfx/govern.js).
// cap = the most points the canvas may have on foot (much more is drawn for each of them there), or a function that says so; size() = the canvas in points of the page.
/** Points of the canvas the map begins with, by what the card can do (power.js): it is easier to grow sharper unseen than to stutter first. was: where it had settled here last time. */
export const BEGIN = [1.3e6, 2.6e6, 6e6];
export const startOf = ({ ratio, kind = 1, w, h, was = 0 }) => Math.max(Math.min(ratio, 1), Math.min(ratio, was > 0 ? was : Math.floor(Math.sqrt(BEGIN[kind] / Math.max(1, w * h)) * 20) / 20));
export function createPace({ ratio, setRatio, start = ratio /* how sharp the map begins, see startOf */, kept = () => {} /* told where it has settled */, moving = () => false, busy = () => false, cap = Infinity, size = () => [1, 1] }) {
  const floor = Math.min(ratio, 1), STEP = 0.25; let mine = Math.max(floor, Math.min(ratio, start)) /* the map's sharpness: a walk leaves it alone */, need = mine < ratio - 0.005 ? 3 : 8 /* one who began carefully finds out soon whether there is room */, tired = false, good = 0, up = false, last = 0, n = 0, sum = 0, set = mine, long = 0, foot = false;
  const most = () => { const c = typeof cap === 'function' ? cap() : cap; if (!foot || c === Infinity) return ratio; const [a, b] = size(); return Math.min(ratio, Math.floor(Math.sqrt(c / Math.max(1, a * b)) * 100) / 100); };
  const apply = () => { const v = foot ? most() : mine; if (Math.abs(v - set) > 0.005) setRatio((set = v)); };
  /** Slower than it should be: narrower by as much as is missing, at least by one step, so that a slow device is right after one or two looks. */
  function less(avg) { if (up) { need = Math.min(64, need * 2); up = false; } good = 0; /* the last step up was too much: wait longer before the next try */ if (set <= floor || busy()) return; const v = Math.min(set - STEP, set * Math.sqrt(Math.min(1, 24 / avg))); mine = v < floor + 0.1 ? floor : v; apply(); kept(mine); }
  function more() { if (set >= ratio - 0.005 || ++good < need || busy() || moving()) return; good = 1; up = true; mine = Math.min(ratio, set + STEP); apply(); kept(mine); }
  return {
    get ratio() { return set; }, /** The map's pictures come late even so: what may rest should rest. */ get tired() { return tired; }, /** on foot (w) or on the map */ fit(w) { foot = !!w; n = sum = 0; apply(); },
    /** After every picture of the map, t in ms. */
    frame(t) { const d = t - last; last = t; if (foot) return; if (d > 250) { if (d > 4000 || ++long < 7) { if (d > 4000) long = 0; n = sum = 0; return; } } else long = 0; /* one long pause is a pause, seven in a row are a slow device */
      n++; sum += d; if (n < 90 && !(sum > 1600 && n >= (long ? 1 : 8) && sum / n > 40)) return; const avg = sum / n; n = sum = 0; tired = avg > (tired ? 19 : 25); if (avg > 25) less(avg); else if (avg < 18.5) more(); },
  };
}
