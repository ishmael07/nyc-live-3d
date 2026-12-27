// Which real models stand for each kind of car in traffic (TYPES in ../cars.js), and how often. The number a car carries (0..255) decides, so a car stays the same car for ever, on every device.
import TABLE from './table.js';

/** kind → [model, share]. The shares count among the models that are in table.js; one with a share next to nothing only stands in where the others are missing. */
export const LINES = {
  0: [['mkz', 0.42], ['tesla', 0.24], ['prius', 0.18], ['charger', 0.16]], // private sedans
  1: [['suv', 0.3], ['wagon', 0.2], ['crv', 0.34], ['explorer', 0.16]], // compact crossovers
  2: [['suv', 1]], // the yellow cab of today
  3: [['mkz', 0.5], ['prius', 0.34], ['crown', 0.16]], // yellow sedans, the old kind among them
  4: [['van', 1]], 5: [['truck', 1]], // deliveries
  6: [['tahoe', 0.46], ['explorer', 0.2], ['rangerover', 0.18], ['patrol', 0.16]], // the big ones, most of them black
  7: [['suv', 1]], // yellow, with a high roof
  8: [['cop', 1]],
  9: [['f150', 0.52], ['pickup', 0.33], ['cybertruck', 0.15], ['patrol', 1e-6]],
  10: [['wagon', 0.5], ['suv', 0.5]],
  11: [['mini', 1], ['suv', 1e-6]],
  12: [['wagon', 0.45], ['suv', 0.3], ['crv', 0.25]], // low crossovers
  13: [['jeep', 1], ['patrol', 1e-6]],
  14: [['crown', 0.7], ['impala', 0.3]], // the old ones
  15: [['medic', 1]],
};
/** Far away, where a car is a few dozen pixels, one model stands in for its likes: that saves draws. */
export const LIKE = { tesla: 'mkz', prius: 'mkz', charger: 'mkz', impala: 'crown', wagon: 'suv', crv: 'suv', jeep: 'patrol', pickup: 'patrol', tahoe: 'patrol', explorer: 'suv', rangerover: 'patrol' };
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
/** Not painted at all: the angular pickup is bare steel; one in five is wrapped in a colour. */
export const isSteel = (t, no) => modelOf(t, no) === 'cybertruck' && Math.floor(no) % 5 > 0;
export { TABLE };
