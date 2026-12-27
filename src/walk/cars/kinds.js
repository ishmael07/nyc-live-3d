// Which real models stand for each kind of car in traffic (TYPES in ../cars.js), and how often. The number a car carries (0..255) decides, so a car stays the same car for ever, on every device.
import TABLE from './table.js';

/** kind → [model, share]. The shares count among the models that are in table.js; one with a share next to nothing only stands in where the others are missing. */
export const LINES = {
  0: [['mkz', 0.42], ['tesla', 0.24], ['prius', 0.18], ['charger', 0.16], ['camry', 0.5], ['sonata', 0.22]], // private sedans
  1: [['suv', 0.36], ['wagon', 0.24], ['crv', 0.4], ['rav4', 0.46], ['forester', 0.2], ['highlander', 0.26]], // compact crossovers
  2: [['suv', 1], ['rav4', 0.8]], // the yellow cab of today
  3: [['mkz', 0.5], ['prius', 0.34], ['crown', 0.16], ['camry', 0.7]], // yellow sedans, the old kind among them
  4: [['van', 1]], 5: [['truck', 1]], // deliveries
  6: [['patrol', 1]], // the big black ones
  7: [['suv', 1]], // yellow, with a high roof
  8: [['cop', 1]],
  9: [['pickup', 1], ['patrol', 1e-6]],
  10: [['wagon', 0.5], ['suv', 0.5], ['highlander', 0.4]],
  11: [['mini', 1], ['suv', 1e-6]],
  12: [['wagon', 0.45], ['suv', 0.3], ['crv', 0.25], ['forester', 0.25], ['rav4', 0.25]], // low crossovers
  13: [['jeep', 1], ['patrol', 1e-6]],
  14: [['crown', 0.7], ['impala', 0.3]], // the old ones
  15: [['medic', 1]],
};
/** Far away, where a car is a few dozen pixels, one model stands in for its likes: that saves draws. */
export const LIKE = { tesla: 'mkz', prius: 'mkz', charger: 'mkz', impala: 'crown', wagon: 'suv', crv: 'suv', jeep: 'patrol', pickup: 'patrol', camry: 'mkz', sonata: 'mkz', rav4: 'suv', highlander: 'suv', forester: 'suv' };
const spin = (no, k) => (((no * k + 0.137) % 1) + 1) % 1, memo = new Map(), glow = new Map();
/** Name of the model for car number `no` of kind `t`, or null: then the computed body is all there is. */
export function modelOf(t, no = 0) {
  const k = t * 4096 + (Math.floor(no) & 4095); let m = memo.get(k); if (m !== undefined) return m; const L = (LINES[t] || []).filter(([n]) => TABLE[n]); m = null;
  if (L.length) { let r = spin(Math.floor(no) & 255, 0.7548777) * L.reduce((s, [, w]) => s + w, 0); m = L[L.length - 1][0]; for (const [n, w] of L) if ((r -= w) < 0) { m = n; break; } } memo.set(k, m); return m;
}
/** What is known of the model of a car: { size: [length, width, height], hub, r, doors, … } or null. */
export const rowOf = (t, no) => TABLE[modelOf(t, no)] || null;
/** Where the left ones of its lamps are, for the glow around them: [ahead, to the side, up] of the head lamp, then of the tail lamp (metres from the middle of the car on the road); null for a computed body. */
export function lampsOf(t, no) {
  const n = modelOf(t, no); let g = glow.get(n); if (g === undefined) { const a = TABLE[n]?.lamps, b = a?.low, c = a?.tail || a?.brake; glow.set(n, (g = b && c ? [b[0] + 0.05, b[1], b[2], c[0] - 0.05, c[1], c[2]] : null)); } return g;
}
export { TABLE };
