// What a tyre holds: from how much it slips and what lies on the road. The usual curve (the magic formula): it grows quickly, has a top, and falls when the wheel slides. No browser in here.
const { min, max, sin, atan } = Math;
/** How well the road holds: B how soon, C how far it falls after the top, D the top itself, E its shape. Dry, wet, packed snow, ice. */
const ROADS = [[0.1, 4, 2, 1], [0.25, 5, 2, 1], [0.72, 12, 2.3, 1], [1, 10, 1.9, 0.97]];
/** How much of the road is ice, 0 .. 1. In the weather of the page `ice` means the clouds of ice high up; what has frozen on the ground is in its pack, and lies in patches. Whoever has no pack (tests) says it with `ice`. */
export const iced = (w) => min(1, max(0, (w?.pack ? 0.7 * w.pack.ice : w?.ice) || 0));
/** Grip of the road itself, 1 dry .. 0.1 bare ice, from the weather: wet, white (snow that lies), ice: 0 .. 1 each. The traffic asks the same number (drivers.js). */
export function slick(w) { const wet = min(1, (w?.wet || 0) * 1.25), white = min(1, max(0, w?.white || 0)), ice = iced(w); let d = 1 - 0.28 * wet; d += (0.25 - d) * white; return d + (0.1 - d) * ice; }
/** The curve for a road that holds this well, kept for the last few that were asked: { B, C, E, top (the slip at which it holds most), abs (where the brakes keep the wheel) }. */
const kept = new Map();
export function curve(d) {
  const key = Math.round(min(1, max(0.1, d)) * 100); let q = kept.get(key); if (q) return q; const D = key / 100; let i = 0; while (i < 2 && D > ROADS[i + 1][0]) i++; const a = ROADS[i], b = ROADS[i + 1], t = min(1, (D - a[0]) / (b[0] - a[0])), m = (k) => a[k] + (b[k] - a[k]) * t; q = { B: m(1), C: m(2), E: m(3), top: 0.1, abs: 0.12, tc: 0.15 }; let best = 0; for (let s = 0.02; s < 0.8; s += 0.005) { const f = hold(q, s); if (f > best + 1e-5) { best = f; q.top = s; } } q.abs = max(0.075, min(0.22, q.top * 0.8 + 0.01)); q.tc = q.abs * 1.25; kept.set(key, q); return q;
}
/** Share of the top that is there at slip s, 0 .. 1. A wheel that spins on the spot does not get any smoother than one that is locked. */
export const hold = (q, s) => { const x = q.B * min(s, 1.1); return sin(q.C * atan(x - q.E * (x - atan(x)))); };
/** A wheel with more weight on it holds more, but not as much more: 8 % less for each doubling. share: weight on it against its usual one. */
export const loaded = (share) => 1 - 0.115 * Math.log(max(0.25, min(4, share)));
