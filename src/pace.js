// Keeps motion fluid on slower devices: if frames take too long, draw fewer pixels. On foot it can go further than on the
// map, comes back up when there is room again, and says once when even that is not enough.
export function createPace({ ratio, setRatio, setScale, busy = () => false, tired = () => {} }) {
  const floor = Math.min(ratio, 1), LOW = 0.6; let pr = ratio, scale = 1, last = 0, n = 0, sum = 0, good = 0, need = 8, told = false;
  return {
    get ratio() { return pr; }, get scale() { return scale; },
    frame(t, walking) {
      const d = t - last; last = t; if (d > 250) { n = sum = 0; return; } n++; sum += d; if (n < 90) return; const avg = sum / n; n = sum = 0;
      if (avg > 25) {
        if (good && scale < 1) need = Math.min(64, need * 2); // the last step up was too much: wait longer before the next try
        good = 0; if (pr > floor) { if (!busy()) setRatio((pr = Math.max(floor, pr - 0.25))); } else if (walking && scale > LOW) setScale((scale = Math.max(LOW, Math.round((scale - 0.1) * 10) / 10))); else if (walking && avg > 34 && !told) { told = true; tired(); }
      } else if (walking && avg < 18.5 && scale < 1) { if (++good >= need) { good = 1; setScale((scale = Math.min(1, Math.round((scale + 0.1) * 10) / 10))); } }
    },
  };
}
