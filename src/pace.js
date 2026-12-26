// Keeps motion fluid on slower devices: if frames take too long, draw fewer pixels. On foot it can go further than on the
// map. What was given up comes back when there is room again, the last thing first; and it says once when even all that is not enough.
// cap = the most pixels a picture may have on foot (much more is drawn per pixel there); size() = the canvas in points; least, slow = the coarsest scale it may take there, and the ms a picture that are still too many then.
export function createPace({ ratio, setRatio, setScale, busy = () => false, tired = () => {}, cap = Infinity, size = () => [1, 1], least = 0.6, slow = 34 }) {
  const floor = Math.min(ratio, 1), LOW = least, STEP = 0.25, mine = [ratio, ratio] /* the map's sharpness and the walk's: a slow street must not blur the map */, need = [8, 8], good = [0, 0], up = [false, false]; let scale = 1, last = 0, n = 0, sum = 0, told = false, set = ratio, long = 0, weary = 0, tried = Infinity, until = 0 /* on foot: the size that was too much last time, and the moment from which it may be tried again */;
  const most = (w) => { if (!w || cap === Infinity) return ratio; const [a, b] = size(); return Math.min(ratio, Math.floor(Math.sqrt(cap / Math.max(1, a * b)) * 100) / 100); };
  const apply = (walking) => { const v = Math.min(mine[+!!walking], most(walking)); if (Math.abs(v - set) > 0.005) setRatio((set = v)); };
  const rescale = (d) => setScale((scale = Math.max(LOW, Math.min(1, Math.round((scale + d) * 10) / 10))));
  /** Slower than it should be: narrower by as much as is missing, at least by one step, so that a slow device is right after one or two looks. */
  function less(w, avg) {
    const i = +w; if (up[i]) { if (w) { tried = set * scale; until = last + 300000; } need[i] = Math.min(64, need[i] * 2); up[i] = false; } good[i] = 0; // the last step up was too much: wait longer before the next try
    let f = Math.sqrt(Math.min(1, 24 / avg)); if (set > floor) { if (busy()) return; const was = set, v = Math.min(Math.min(mine[i], set) - STEP, set * f); mine[i] = v < floor + 0.1 ? floor : v; apply(w); f = Math.min(1, (f * was) / set); if (!w || f > 0.94) return; }
    if (w && scale > LOW) rescale(Math.min(-0.1, scale * f - scale)); else if (w && avg > slow) { if (++weary > 3 && !told) { told = true; tired(); } return; } weary = 0; // four looks in a row, not one stutter while the city loads
  }
  function more(w) {
    const i = +w, sharp = set < most(w) - 0.005; if (!(w && scale < 1) && !sharp) return; if (++good[i] < need[i] || (!(w && scale < 1) && busy())) return; good[i] = 1; up[i] = true;
    if (w && last < until && (scale < 1 ? set * (scale + 0.1) : Math.min(ratio, set + STEP)) > tried - 0.01) { up[i] = false; return; } if (w && scale < 1) rescale(0.1); else { mine[i] = Math.min(ratio, set + STEP); apply(w); }
  }
  return {
    get ratio() { return set; }, get scale() { return scale; }, fit(w) { n = sum = 0; apply(w); },
    frame(t, walking) { const d = t - last; last = t; if (d > 250) { if (d > 4000 || ++long < 7) { if (d > 4000) long = 0; n = sum = 0; return; } } else long = 0; /* one long pause is a pause, seven in a row are a slow device */
      n++; sum += d; if (n < 90 && !(sum > 1600 && n >= (long ? 1 : 8) && sum / n > 40)) return; const avg = sum / n; n = sum = 0; if (avg > 25) less(!!walking, avg); else { weary = 0; if (avg < 18.5) more(!!walking); } },
  };
}
