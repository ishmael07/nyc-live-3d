// Traffic lights as a plain function of time and place, so lamps, cars and people always agree. A 90 second cycle, like most of Manhattan.
export const CYCLE = 90, G0 = 44, G1 = 38; // green seconds of the two directions; 3 s yellow and 1 s all red follow each
/** Seconds into the cycle at a junction. Neighbours along an avenue follow each other as a green wave of about 40 km/h. */
export const phase = (x, y, t) => { const o = (Math.round(x / 8) * 8 * 0.0485 + Math.round(y / 8) * 8 * 0.0874) % CYCLE; return (((t - o) % CYCLE) + CYCLE) % CYCLE; };
/** 0 green, 1 yellow, 2 red for traffic of group 0 or 1. */
export function light(group, p) { const q = group ? p - G0 - 4 : p; const g = group ? G1 : G0; return q >= 0 && q < g ? 0 : q >= g && q < g + 3 ? 1 : 2; }
/** Seconds until a group turns green (0 while it is green). */
export const untilGreen = (group, p) => { const s = group ? G0 + 4 : 0, g = group ? G1 : G0; return p >= s && p < s + g ? 0 : (s - p + CYCLE) % CYCLE; };
/** People cross a street while its own traffic is held. Returns [state, seconds left]: 0 walk, 1 flashing hand, 2 hand. */
export function ped(group, p) { const o = group ? 0 : 1, s = o ? G0 + 4 : 0, g = o ? G1 : G0, q = p - s; if (q < 0 || q >= g) return [2, 0]; const flash = 15; return q < g - flash ? [0, g - q] : [1, g - q]; }
