// Keeps motion fluid on slower devices: if frames take too long, draw fewer pixels. On foot it can go further than on the
// map. What was given up comes back when there is room again, the last thing first; and it says once when even all that is not enough.
// cap = the most pixels a picture may have on foot (much more is drawn per pixel there); size() = the canvas in points.
export function createPace({ ratio, setRatio, setScale, busy = () => false, tired = () => {}, cap = Infinity, size = () => [1, 1] }) {
  const floor = Math.min(ratio, 1), LOW = 0.6, STEP = 0.25, mine = [ratio, ratio] /* the map's sharpness and the walk's: a slow street must not blur the map */, need = [8, 8], good = [0, 0], up = [false, false]; let scale = 1, last = 0, n = 0, sum = 0, told = false, set = ratio;
  const most = (w) => { if (!w || cap === Infinity) return ratio; const [a, b] = size(); return Math.min(ratio, Math.floor(Math.sqrt(cap / Math.max(1, a * b)) * 100) / 100); };
  const apply = (walking) => { const v = Math.min(mine[+!!walking], most(walking)); if (Math.abs(v - set) > 0.005) setRatio((set = v)); };
  const rescale = (d) => setScale((scale = Math.max(LOW, Math.min(1, Math.round((scale + d) * 10) / 10))));
  function less(w, avg) {
    const i = +w; if (up[i]) { need[i] = Math.min(64, need[i] * 2); up[i] = false; } good[i] = 0; // the last step up was too much: wait longer before the next try
    if (set > floor) { if (!busy()) { const v = Math.min(mine[i], set) - STEP; mine[i] = v < floor + 0.1 ? floor : v; apply(w); } }
    else if (w && scale > LOW) rescale(-0.1); else if (w && avg > 34 && !told) { told = true; tired(); }
  }
  function more(w) {
    const i = +w, sharp = set < most(w) - 0.005; if (!(w && scale < 1) && !sharp) return; if (++good[i] < need[i] || (!(w && scale < 1) && busy())) return; good[i] = 1; up[i] = true;
    if (w && scale < 1) rescale(0.1); else { mine[i] = Math.min(ratio, set + STEP); apply(w); }
  }
  return {
    get ratio() { return set; }, get scale() { return scale; }, fit(w) { n = sum = 0; apply(w); },
    frame(t, walking) { const d = t - last; last = t; if (d > 250) { n = sum = 0; return; } n++; sum += d; if (n < 90) return; const avg = sum / n; n = sum = 0; if (avg > 25) less(!!walking, avg); else if (avg < 18.5) more(!!walking); },
  };
}
