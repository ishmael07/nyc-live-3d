// What the green of the city wears on a day of the year: shapes and leaf colours of the trees, and the colours of the lawns. The days themselves (who blooms, turns and falls when) are in ../pheno.js. Plain numbers, for the workers and the tests too.
//
//   today()                    the day of the year that everything that grows goes by (1..365.99): the one place to ask
//   shape(kind)                the shape a species grows in (treegen.js)
//   tree(kind, x, y, day, out) one tree on a day, as pheno.js tells it: [leaf, young, colour, dry, blossom, lying, petals, row]
//   dress(row, r, state)       its colours on that day { green, turned, petal }, linear: leaves that have not turned, those that have, flowers. r 0..1 picks among the colours the species can turn to
//   lawn(day)                  { green 0..1, grow 0..1, straw 0..1, height m, colour }: what a lawn of New York looks like
//   season(day)                'bare' | 'flower' | 'leaf' | 'autumn'
import { year } from '../year.js';
import { LEAF, ROWS, treeAt, treeOf, cityOn } from '../pheno.js';

export const today = () => year.day;
const { min, max, floor, sin, abs } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), S = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const hash = (x, y, k) => abs(sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453) % 1;
// species number in the data (scripts/7_streets.py) -> shape; the rest grow like a maple
const SHAPE = { 1: 'plane', 2: 'locust', 3: 'pear', 4: 'pinoak', 5: 'ginkgo', 6: 'pagoda', 7: 'zelkova', 8: 'linden', 9: 'linden', 13: 'cherry', 14: 'pinoak', 15: 'elm', 17: 'gum', 18: 'cherry', 19: 'pagoda', 20: 'cherry', 21: 'cherry', 22: 'cherry', 23: 'pagoda', 24: 'gum', 25: 'linden', 26: 'conifer', 27: 'conifer', 28: 'redwood', 29: 'redwood', 30: 'conifer', 31: 'cherry', 32: 'linden', 33: 'elm', 34: 'cherry', 35: 'locust', 36: 'linden', 37: 'pagoda', 40: 'shrub', 41: 'laurel' };
export const shape = (kind) => SHAPE[kind] || 'maple';
export const tree = treeOf;
// light that a full grown leaf gives back in June, by species; the others as a maple's. A leaf seen from above is dark: 5 to 9 % of the red, 9 to 14 % of the green
const GREEN = { 0: [0.060, 0.104, 0.032], 1: [0.084, 0.124, 0.036], 2: [0.104, 0.150, 0.034], 3: [0.044, 0.086, 0.024], 4: [0.058, 0.102, 0.028], 5: [0.088, 0.138, 0.040], 6: [0.058, 0.106, 0.032], 7: [0.060, 0.104, 0.030], 8: [0.062, 0.110, 0.034], 9: [0.062, 0.110, 0.034], 10: [0.050, 0.090, 0.026], 14: [0.056, 0.098, 0.028], 15: [0.054, 0.100, 0.030], 17: [0.060, 0.108, 0.032], 18: [0.054, 0.096, 0.030], 19: [0.078, 0.126, 0.036], 23: [0.078, 0.126, 0.036], 24: [0.070, 0.120, 0.036], 28: [0.080, 0.130, 0.040], 29: [0.080, 0.130, 0.040], 31: [0.068, 0.116, 0.034], 26: [0.030, 0.050, 0.026], 27: [0.030, 0.052, 0.030], 30: [0.032, 0.050, 0.024], 40: [0.060, 0.106, 0.032], 41: [0.024, 0.044, 0.020], 50: [0.062, 0.110, 0.030], 51: [0.066, 0.108, 0.030], 52: [0.056, 0.022, 0.030] };
const calm = (c, k, l) => { const m = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]; return c.map((v) => (v + (m - v) * k) * l); }; // a leaf is less green than one thinks: red is two thirds of the green, blue four tenths
const USUAL = [0.42, 0.28, 0.07];
/** Do its flowers sit on the twigs in bunches (drawn), or are they only a haze of colour round them? By shape. */
export function dress(row, r, s) {
  const g = GREEN[row] || GREEN[0], A = LEAF.autumn[row] || [USUAL], q = r * A.length, i = min(A.length - 1, floor(q)), own = mix(A[i], A[(i + 1) % A.length], (q - i) * 0.45).map((v, k) => v * (0.88 + 0.24 * ((r * 7.31 + k * 0.13) % 1)));
  const young = LEAF.youngOf[row] || LEAF.young, green = mix(mix(g, young, clamp(s[1]) * 0.8), [0.12, 0.128, 0.034], S(0, 1, s[2]) * 0.2), turned = mix(own, LEAF.lying, s[3] * (ROWS[row]?.drop ? 0.08 : 0.55)); return { green: calm(green, ROWS[row]?.ever ? 0.05 : 0.24, 0.92), turned: calm(turned, 0.14, 1), petal: LEAF.blossom[row] || [0.76, 0.75, 0.7] };
}

// Lawns are fescue, rye and bluegrass, which grow in the cool: dull and thin in January though never without green, fresh in April, deep in May, tired and tipped with straw in the heat, green again in October.
// Measured on photographs of the lawns of Brooklyn Bridge Park, Washington Square and the Sheep Meadow, the green of a lawn is always the strongest of the three: red is .60 (May) to .88 (January) of it, blue .22 to .42
const FRESH = [0.062, 0.104, 0.024], DEEP = [0.044, 0.078, 0.020], COLD = [0.056, 0.064, 0.027], STRAW = [0.135, 0.118, 0.062], C = {};
export function lawn(day) {
  const g = cityOn(day, C).grass, flush = S(84, 106, day) * (1 - S(130, 165, day)), cold = clamp(1 - S(76, 104, day) + S(318, 356, day)), straw = clamp(0.30 * cold + g.dry * 0.75 * (1 - cold));
  return { green: g.green, grow: g.grow, straw, height: g.height * (1 - 0.3 * cold), flowers: max(g.dandelion, g.clover), colour: mix(mix(mix(DEEP, FRESH, flush), COLD, cold), STRAW, straw * 0.35) };
}
export const STRAWS = STRAW;
const O = {};
export function season(day) { const s = cityOn(day, O); return s.leaf < 0.3 && s.blossom > 0.25 ? 'flower' : s.leaf < 0.1 ? 'bare' : s.colour > 0.35 ? 'autumn' : 'leaf'; }
// The crowns seen from far off, all of the city's trees as one: [r, g, b of the green, how full] and [r, g, b of autumn, share that has turned].
const MANY = [[1, 0.24], [2, 0.12], [3, 0.12], [4, 0.10], [7, 0.08], [10, 0.10], [8, 0.10], [14, 0.08], [5, 0.06]], P1 = [];
export function crowns(day) {
  const a = [0, 0, 0, 0], b = [0, 0, 0, 0]; for (const [kind, w] of MANY) { const s = treeAt(kind, day, 0, 0, 0, P1), d = dress(kind, 0.5, s); for (let k = 0; k < 3; k++) { a[k] += w * d.green[k] * 0.86; b[k] += w * d.turned[k] * 0.8; } a[3] += w * s[0]; b[3] += w * clamp(s[2] + s[3]); }
  return [a, b];
}
