// Time for things that move. The screen shows pictures at even distances, but the time between two calls of the loop jumps (17, 33, 17, 50 ms): whoever moves everything by just that sees a walk that stumbles.
// Here one long picture is not made up for in one leap: the step stays near the average, and what is missing is paid back little by little, so that in the long run it is exactly the time of the wall.
const { min, max } = Math;
/** next(t): t is the time of the picture as the browser tells it (ms). → seconds to move by. most: no picture moves by more than this; a machine slower than that runs the city slower, as before. */
export function createStep({ most = 0.1, first = 0.016 } = {}) {
  let last = null, debt = 0, n = 0; const L = new Float64Array(8), S = new Float64Array(8);
  return {
    get debt() { return debt; }, reset() { last = null; debt = 0; n = 0; },
    next(t) {
      if (last === null) { last = t; return first; } let d = (t - last) / 1000; last = t; if (!(d > 0)) return 0.001; if (d > 0.5) { debt = 0; n = 0; return most; } // a pause: nobody wants it made up for
      d = min(d, most); L[n++ % 8] = d; const k = min(n, 8); for (let i = 0; i < k; i++) { let j = i; for (const v = L[i]; j > 0 && S[j - 1] > v; j--) S[j] = S[j - 1]; S[j] = L[i]; } const cap = S[k >> 1] * 2.2; let a = 0; for (let i = 0; i < k; i++) a += min(L[i], cap); a /= k; // the usual distance; a single long one hardly counts
      debt = max(-0.05, min(0.25, debt + d)); const s = max(0.001, min(most, a + max(-0.2 * a, min((0.2 + max(0, debt)) * a, (debt - a) * 0.1)))); debt -= s; return s;
    },
  };
}
/** The clock of the city (seconds, read whenever the loop gets its turn, in whole milliseconds) laid on the even times of the pictures: a train goes the same way in each of them. Follows real jumps of the clock at once. */
export function createClock({ slack = 0.12 } = {}) { let off = null; return (now, t) => { const o = now - t / 1000; if (off === null || Math.abs(o - off) > slack) off = o; else off += (o - off) * 0.03; return off + t / 1000; }; }
