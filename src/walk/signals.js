// Traffic lights as a plain function of time and place, so lamps, cars and people always agree. A 90 second cycle, like most of Manhattan.
export const CYCLE = 90, G0 = 44, G1 = 38; // green seconds of the two directions; 3 s yellow and 1 s all red follow each
/** What the city has at a crossing: 0 the plain two greens, 1 people set off some seconds before the cars, 2 a time of its own in which everybody walks and all cars wait. */
export const PLAIN = 0, EARLY = 1, ALL = 2, AHEAD = 7;
const A0 = 30, A1 = 24, FREE = A0 + A1 + 8, plans = new Map(), spot = (x, y) => (Math.round(x / 8) + 8192) * 16384 + Math.round(y / 8) + 8192, wave = (x, y) => (Math.round(x / 8) * 8 * 0.0485 + Math.round(y / 8) * 8 * 0.0874) % CYCLE;
/** Tells what is known of a crossing. mx, my: the middle of the whole junction, so that all crossings of a divided avenue there change together. */
export const plan = (x, y, kind, mx = x, my = y) => { plans.set(spot(x, y), kind * 100 + (wave(mx, my) + CYCLE) % CYCLE); };
/** Seconds into the cycle at a junction, plus a hundred for each kind of plan. Neighbours along an avenue follow each other as a green wave of about 40 km/h. Only the functions below need to know what is in it. */
export const phase = (x, y, t) => { const e = plans.get(spot(x, y)), k = e === undefined ? 0 : Math.floor(e / 100) * 100, o = e === undefined ? wave(x, y) : e - k; return k + (((t - o) % CYCLE) + CYCLE) % CYCLE; };
const start = (group, k) => (group ? (k === ALL ? A0 : G0) + 4 : 0), long = (group, k) => (k === ALL ? (group ? A1 : A0) : group ? G1 : G0);
/** 0 green, 1 yellow, 2 red for traffic of group 0 or 1. */
export function light(group, p) { const k = Math.floor(p / 100), q = p - k * 100 - start(group, k), g = long(group, k); return q >= (k === EARLY ? AHEAD : 0) && q < g ? 0 : q >= g && q < g + 3 ? 1 : 2; }
/** Seconds until a group turns green (0 while it is green). */
export const untilGreen = (group, p) => { const k = Math.floor(p / 100), s = start(group, k) + (k === EARLY ? AHEAD : 0), q = p - k * 100; return q >= s && q < start(group, k) + long(group, k) ? 0 : (s - q + CYCLE) % CYCLE; };
/** People cross a street while its own traffic is held. Returns [state, seconds left]: 0 walk, 1 flashing hand, 2 hand. */
export function ped(group, p) { const l = crossing(group, p); return [l <= 0 ? 2 : l > FLASH ? 0 : 1, l]; }
export const FLASH = 15;
/** The seconds that are left to get over a street of this group, 0 while the hand stands. */
export function crossing(group, p) { const k = Math.floor(p / 100), o = group ? 0 : 1, s = k === ALL ? FREE : start(o, k), g = k === ALL ? CYCLE - 1 - FREE : long(o, k), q = p - k * 100 - s; return q < 0 || q >= g ? 0 : g - q; }
