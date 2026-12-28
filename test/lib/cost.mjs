// What a piece of work costs, measured so that a busy machine gives the same answer as a quiet one: in slices so short that some of them are not interrupted, the best of many, and in turns with a yardstick - some reckoning that is always the same.
// Where the yardstick takes longer than on the machine the limits were set on, the work is counted shorter by as much; a faster machine changes nothing. By two and a half times at the most: what is slower than that is told as it is.
const wall = () => Number(process.hrtime.bigint()) / 1e6; // not performance.now: many tests put a clock of their own there (steady.mjs)
/** Milliseconds this thread has worked, not counting what others did on its processor. The system tells it only every four of them, so it is good for what takes a hundred. */
const worked = process.threadCpuUsage ? () => { const u = process.threadCpuUsage(); return (u.user + u.system) / 1000; } : null;
const N = 8192 /* small enough for the memory every core has to itself: what the others do there does not slow it down */, A = new Float64Array(N), I = new Int32Array(N); for (let k = 0, s = 7; k < N; k++) { s = (s * 48271) % 2147483647; A[k] = s / 2147483647; I[k] = s % N; }
let keep = 0; const yard = () => { let a = 0, i = 1; for (let k = 0; k < 30000; k++) { i = (I[i] + k) & (N - 1); a += Math.sqrt(A[i] * 3 + 1) - Math.floor(a * 0.01); if (a > 1e6) a = 0; } keep += a; return keep; };
const time = (f) => { const t = wall(); f(); return wall() - t; };
/** Milliseconds the yardstick takes on the machine where the limits were set, when nobody else is at work there. */
export const YARD = 0.17; const fair = (ms, y) => ms * Math.max(0.4, Math.min(1, YARD / y));
const stick = (n) => { let best = 1e9; for (let k = 0; k < n; k++) best = Math.min(best, time(yard)); return best; }; stick(60);
/** Milliseconds for work(0), work(1) ... work(parts - 1) together. Every part is a slice of a millisecond or two and is done `rounds` times; its best counts. */
export function cost(work, { parts = 1, rounds = 9 } = {}) {
  const best = new Float64Array(parts).fill(1e9); let y = 1e9; for (let r = 0; r < rounds; r++) for (let k = 0; k < parts; k++) { if (k % 8 === 0) y = Math.min(y, stick(1)); best[k] = Math.min(best[k], time(() => work(k))); } return fair(best.reduce((a, b) => a + b, 0), Math.min(y, stick(40)));
}
/** Milliseconds for work that takes long and can be done only once. Returns [what it gave, milliseconds]. */
export function once(work) {
  const y0 = stick(40), c0 = worked?.() ?? 0, t0 = wall(), got = work(), ms = Math.min(wall() - t0, worked ? worked() - c0 + 4 : 1e9), y = (y0 + stick(40)) / 2; return [got, fair(ms, y)];
}
