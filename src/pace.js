// Keeps the map fluid on slower devices: if its pictures take too long, fewer points are drawn; they come back when there is room again. On foot only the size of the canvas is set here; there the picture follows the card in finer steps (walk/gfx/govern.js).
// cap = the most points the canvas may have on foot (much more is drawn for each of them there); size() = the canvas in points of the page.
export function createPace({ ratio, setRatio, busy = () => false, cap = Infinity, size = () => [1, 1] }) {
  const floor = Math.min(ratio, 1), STEP = 0.25; let mine = ratio /* the map's sharpness: a walk leaves it alone */, need = 8, good = 0, up = false, last = 0, n = 0, sum = 0, set = ratio, long = 0, foot = false;
  const most = () => { if (!foot || cap === Infinity) return ratio; const [a, b] = size(); return Math.min(ratio, Math.floor(Math.sqrt(cap / Math.max(1, a * b)) * 100) / 100); };
  const apply = () => { const v = foot ? most() : mine; if (Math.abs(v - set) > 0.005) setRatio((set = v)); };
  /** Slower than it should be: narrower by as much as is missing, at least by one step, so that a slow device is right after one or two looks. */
  function less(avg) { if (up) { need = Math.min(64, need * 2); up = false; } good = 0; /* the last step up was too much: wait longer before the next try */ if (set <= floor || busy()) return; const v = Math.min(set - STEP, set * Math.sqrt(Math.min(1, 24 / avg))); mine = v < floor + 0.1 ? floor : v; apply(); }
  function more() { if (set >= ratio - 0.005 || ++good < need || busy()) return; good = 1; up = true; mine = Math.min(ratio, set + STEP); apply(); }
  return {
    get ratio() { return set; }, /** on foot (w) or on the map */ fit(w) { foot = !!w; n = sum = 0; apply(); },
    /** After every picture of the map, t in ms. */
    frame(t) { const d = t - last; last = t; if (foot) return; if (d > 250) { if (d > 4000 || ++long < 7) { if (d > 4000) long = 0; n = sum = 0; return; } } else long = 0; /* one long pause is a pause, seven in a row are a slow device */
      n++; sum += d; if (n < 90 && !(sum > 1600 && n >= (long ? 1 : 8) && sum / n > 40)) return; const avg = sum / n; n = sum = 0; if (avg > 25) less(avg); else if (avg < 18.5) more(); },
  };
}
