// Which real models stand for each kind of car in traffic (TYPES in ../cars.js), and how often. The number a car carries (0..255) decides, so a car stays the same car for ever, on every device.
import TABLE from './table.js';

/** kind → [model, share]. A share that is missing in the sum falls to the computed body. Models that are not in table.js (not baked yet) are passed over. */
export const LINES = {
  3: [['crown', 1]],
};
const spin = (no, k) => (((no * k + 0.137) % 1) + 1) % 1;
const memo = new Map();
/** Name of the model for car number `no` of kind `t`, or null: then the computed body is all there is. */
export function modelOf(t, no = 0) {
  const k = t * 4096 + (Math.floor(no) & 4095); let m = memo.get(k); if (m !== undefined) return m; const L = (LINES[t] || []).filter(([n]) => TABLE[n]), sum = L.reduce((s, [, w]) => s + w, 0); m = null;
  if (L.length) { let r = spin(Math.floor(no) & 255, 0.7548777) * Math.max(1, sum); for (const [n, w] of L) if ((r -= w) < 0) { m = n; break; } } memo.set(k, m); return m;
}
/** What is known of the model of a car: { size: [length, width, height], hub, r, doors, … } or null. */
export const rowOf = (t, no) => TABLE[modelOf(t, no)] || null;
export { TABLE };
