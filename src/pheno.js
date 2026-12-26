// What a day of the year does to trees, lawns, flower beds, insects and air in New York. Pure numbers of the day: no date, no weather, no three.js. Everybody asks through year.js:
//
//   year.state              the city on the shown day (year.day, so it runs with the four seconds of a change). One object, filled again when the day has moved; read it, do not keep parts of it:
//     day, season
//     leaf 0..1             mean crown of the city's street trees: 0 bare, 1 full;  bare = 1 - leaf;  fallen: share of this year's leaves that has come down
//     young 1..0            how fresh the leaves are: 1 at bud (small, light, yellow-green), 0 full grown;  colour 0..1 autumn colour;  dry 0..1 brown and curled
//     blossom 0..1          the early white and pink ones (pear, cherry, crab apple, magnolia);  petals 0..1 what of it lies on the ground
//     litter 0..1           leaves lying in the streets after the brooms, 1 = the worst weeks of November
//     grass { green 0..1, dry 0..1, height m, grow 0..1, clover, dandelion 0..1 }
//     beds                  'bulbs' | 'summer' | 'mums' | 'greens' | 'bare': what stands in planters;  crocus, tulip 0..1: in the pits of the street trees
//     heat, high, low       C, the normal of the day;  hot 0..1: how much of a summer day it is;  cold 0..1: how much of a winter day
//     cicada, cricket, katydid 0..1 (their weeks; hour and warmth are for whoever plays them);  birds 0..1 song at dawn;  haze 0..1 damp summer air
//   year.tree(no, x, y, out)   one tree: number of its species in the data (scripts/7_streets.py SPECIES; more than 63: the same tree at the kerb), where it stands. Fills and gives back
//     [leaf, young, colour, dry, blossom, lying, petals, row]   0..1 each. leaf: share of its leaves that hangs (what stays brown all winter counts); lying: of its leaves on the ground around it. row: number of its row in ROWS (a cherry becomes one of three kinds)
//   treeAt(row, day, shift)    the same without year.js: workers and tests
//
// Where the days come from. Asked for on 26 December 2026. Read in published pages: saucer and star magnolia open within a week of the equinox, redbud in the middle of April, crab apples from the middle to the end of April (NYC Parks, "Flowering trees", "Signs of spring"); the Kwanzan cherries of the Brooklyn
// Botanic Garden at their peak on 24 April 2024, just opening on 27 April 2021 and 23 April 2025 (Time Out, Brooklyn Magazine, bbg.org); cherries from late March to the middle of May (Central Park Conservancy); the park's colours in the last days of October and the first half of November (Conservancy, NBC);
// willows, lilacs and apples come into leaf early, oaks and honey locusts last (Panchen and others 2014). Days inside those bounds are set by hand: no table of measured days for each street tree could be reached. Air temperatures: Central Park 1991-2020. Springs and autumns of 2025 and 2026 were within a day of the mean of 2013-2026
// by the temperatures measured in Central Park, so no year is moved.
const { min, max, cos, sqrt, log, floor } = Math, S = (a, b, d) => { const t = d <= a ? 0 : d >= b ? 1 : (d - a) / (b - a); return t * t * (3 - 2 * t); }, bump = (a, b, c, e, d) => S(a, b, d) * (1 - S(c, e, d));
//            bloom: from, peak, to | bud, full leaf | first colour, peak, bare | share kept brown over the winter
const row = (b, bud, full, first, peak, bare, kept = 0, more) => ({ b, bud, full, first, peak, bare, kept, ...more });
/** By the number of the species. 50, 51, 52: the three kinds of cherry, for the data know only one. */
export const ROWS = {
  0: row(null, 109, 137, 284, 306, 324), 1: row(null, 110, 142, 285, 315, 342), 2: row(null, 120, 150, 272, 290, 308), 3: row([94, 101, 108], 99, 124, 300, 322, 343), 4: row(null, 112, 140, 292, 316, 348, 0.12), 5: row(null, 108, 135, 298, 314, 320, 0, { drop: 3 }),
  6: row([200, 212, 226], 118, 148, 295, 312, 330), 7: row(null, 105, 134, 288, 313, 330), 8: row([164, 171, 179], 105, 130, 274, 299, 318), 9: row([164, 171, 179], 105, 130, 274, 299, 318), 10: row([100, 107, 115], 108, 130, 296, 312, 326), 11: row([78, 87, 97], 104, 131, 278, 297, 314), 12: row([78, 87, 97], 104, 131, 278, 297, 314),
  13: row([96, 101, 107], 104, 128, 284, 304, 320), 14: row(null, 113, 142, 292, 314, 342, 0.08), 15: row([78, 85, 93], 104, 132, 286, 306, 322), 16: row(null, 116, 143, 268, 286, 301), 17: row(null, 110, 138, 282, 311, 336), 18: row([108, 115, 124], 100, 125, 280, 300, 316), 19: row(null, 122, 150, 270, 288, 305), 20: row([154, 162, 172], 98, 124, 280, 300, 316),
  21: row([99, 104, 110], 100, 126, 270, 292, 312), 22: row([112, 121, 134], 110, 134, 268, 290, 312), 23: row([138, 145, 152], 121, 150, 272, 290, 308), 24: row([138, 146, 156], 106, 130, 276, 296, 314), 25: row(null, 100, 126, 278, 296, 314), 26: row(null, 0, 0, 0, 0, 0, 1, { ever: true }), 27: row(null, 0, 0, 0, 0, 0, 1, { ever: true }), 28: row(null, 108, 138, 296, 316, 334), 29: row(null, 108, 138, 296, 316, 334),
  30: row(null, 0, 0, 0, 0, 0, 1, { ever: true }), 31: row([80, 88, 98], 104, 132, 284, 302, 318), 32: row(null, 104, 130, 288, 308, 326, 0.06), 33: row(null, 106, 134, 284, 304, 320), 34: row([102, 110, 120], 112, 136, 284, 302, 318), 35: row([86, 92, 100], 90, 116, 300, 320, 338), 36: row(null, 104, 130, 280, 300, 318), 37: row(null, 122, 152, 290, 304, 316),
  40: row(null, 98, 124, 290, 312, 332), 41: row(null, 0, 0, 0, 0, 0, 1, { ever: true }), 50: row([96, 101, 107], 104, 128, 284, 304, 320), 51: row([108, 115, 124], 106, 130, 286, 307, 322), 52: row([91, 96, 102], 98, 122, 284, 305, 322, 0, { purple: true }),
};
/** Light that a leaf gives back, linear red, green, blue, one leaf on its upper side: young, and in autumn [the usual, another that some trees of the kind turn]. What is not named: as 0. Blossom: open flower. A leaf on the ground goes 60 % towards LYING within ten days; a wet one gives back .55 of it. */
export const LEAF = {
  young: [0.17, 0.24, 0.06], lying: [0.15, 0.1, 0.06], youngOf: { 51: [0.2, 0.1, 0.06], 52: [0.13, 0.045, 0.05], 11: [0.22, 0.12, 0.06] },
  autumn: { 0: [[0.4, 0.27, 0.07]], 1: [[0.27, 0.19, 0.07]], 2: [[0.52, 0.38, 0.07]], 3: [[0.23, 0.035, 0.035], [0.42, 0.13, 0.04]], 4: [[0.21, 0.075, 0.035], [0.17, 0.1, 0.05]], 5: [[0.6, 0.45, 0.05]], 6: [[0.48, 0.38, 0.08]], 7: [[0.35, 0.12, 0.05], [0.42, 0.22, 0.05]], 8: [[0.46, 0.36, 0.08]], 9: [[0.46, 0.36, 0.08]], 10: [[0.54, 0.38, 0.06]], 11: [[0.38, 0.05, 0.03], [0.55, 0.24, 0.04]], 12: [[0.5, 0.38, 0.08]], 13: [[0.45, 0.16, 0.05]],
    14: [[0.21, 0.075, 0.035], [0.17, 0.1, 0.05]], 15: [[0.44, 0.33, 0.08]], 16: [[0.44, 0.33, 0.08]], 17: [[0.24, 0.02, 0.05], [0.42, 0.07, 0.03], [0.52, 0.3, 0.05]], 18: [[0.4, 0.2, 0.05]], 19: [[0.5, 0.38, 0.08]], 21: [[0.45, 0.14, 0.04]], 22: [[0.3, 0.04, 0.05]], 24: [[0.55, 0.42, 0.06]], 25: [[0.55, 0.4, 0.07]], 28: [[0.3, 0.13, 0.06]], 29: [[0.3, 0.13, 0.06]], 34: [[0.5, 0.38, 0.08]], 50: [[0.45, 0.16, 0.05]], 51: [[0.48, 0.2, 0.06]], 52: [[0.25, 0.05, 0.05]] },
  blossom: { 3: [0.76, 0.75, 0.7], 6: [0.66, 0.66, 0.5], 10: [0.42, 0.5, 0.12], 11: [0.4, 0.06, 0.05], 12: [0.4, 0.06, 0.05], 15: [0.3, 0.14, 0.09], 18: [0.78, 0.6, 0.63], 20: [0.72, 0.7, 0.56], 21: [0.78, 0.77, 0.74], 22: [0.8, 0.76, 0.72], 23: [0.76, 0.75, 0.68], 24: [0.5, 0.52, 0.2], 31: [0.78, 0.58, 0.64], 34: [0.48, 0.16, 0.36], 35: [0.5, 0.5, 0.12], 13: [0.8, 0.67, 0.7], 50: [0.8, 0.67, 0.7], 51: [0.72, 0.36, 0.46], 52: [0.74, 0.52, 0.58], bud50: [0.72, 0.38, 0.46] },
};
const roll = (a, b, k) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 77 * k, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const bell = (a, b, k) => max(-2.2, min(2.2, sqrt(-2 * log(1 - roll(a, b, k) * 0.9999)) * cos(6.2831853 * roll(a, b, k + 1))));
/** Which cherry stands here: the same kind for a whole side of a block. */
export const cherry = (x, y) => { const r = roll(floor(x / 90), floor(y / 90), 9); return r < 0.4 ? 50 : r < 0.75 ? 51 : 52; };
const fallOf = (q, d) => (q.drop ? S(q.peak + 1, q.peak + 1 + q.drop, d) : S(q.first + 0.45 * (q.peak - q.first), q.bare, d) ** 1.4);
/**
 * One tree of a row on a day: spring, colour, fall: days by which this one is later than its kind. Fills out: [leaf, young, colour, dry, blossom, lying, petals].
 */
export function treeAt(n, d, spring = 0, colour = 0, fall = 0, out = []) {
  const q = ROWS[n] || ROWS[0]; if (q.ever) { out[0] = 1; out[1] = bump(110, 135, 150, 185, d) * 0.5; for (let i = 2; i < 7; i++) out[i] = 0; return out; }
  const s = d - spring, c = d - colour, f = d - fall, F = fallOf(q, f), up = S(q.bud, q.full, s), left = d < 180 ? q.kept * (1 - S(20, 84, d)) : 0; // left: the brown leaves of last year
  out[0] = max(up * (1 - F * (1 - q.kept)), left); out[1] = up < left ? 0 : 1 - S(q.bud, q.full + 12, s); out[2] = left > up ? 1 : S(q.first, q.peak, c); out[3] = left > up ? 1 : S(q.peak, q.bare + 6, c); out[4] = 0; out[6] = 0;
  if (q.b) { const [a, p, e] = q.b; out[4] = S(a, p, s) * (1 - S(p + 0.35 * (e - p), e, s)); out[6] = S(p + 0.35 * (e - p), e, s) * (1 - S(e + 1, e + 9, s)); }
  out[5] = d < 180 ? 0.12 * (1 - S(0, 95, d)) : F * (1 - 0.88 * fallOf(q, f - 15)); return out; // rakes and brooms: most of it is gone two weeks later
}
/** The tree that stands at x, y. */
export function treeOf(no, x, y, d, out = []) {
  const n = no > 63 ? no - 64 : no, i = floor(x * 4), j = floor(y * 4), r = n === 13 ? cherry(x, y) : ROWS[n] ? n : 0; treeAt(r, d, 4 * bell(i, j, 1), 6 * bell(i, j, 3), (ROWS[r].drop ? 4 : 6) * bell(i, j, 5), out); out[7] = r; return out;
}
// how many of them stand at the streets, in thousands (Forestry Tree Points, NYC Parks, December 2026)
const MANY = [[1, 97], [2, 75], [4, 66], [3, 52], [7, 37], [10, 28], [8, 27], [5, 23], [11, 21], [6, 19], [17, 18], [15, 16], [16, 15], [50, 12], [51, 9], [52, 9], [34, 9], [18, 7], [20, 6], [29, 5], [0, 90]], FLOWERS = [[3, 52], [50, 12], [51, 9], [52, 9], [34, 9], [18, 7]], SPREAD = [-9, -4.5, 0, 4.5, 9], WEIGHT = [0.1, 0.23, 0.34, 0.23, 0.1];
// Central Park, 1991-2020, F
const MEAN = [33.7, 35.9, 42.8, 53.7, 63.2, 72, 77.5, 76.1, 69.2, 57.9, 48, 39.1], HIGH = [39.5, 42.2, 49.9, 61.8, 71.4, 79.7, 84.9, 83.3, 76.2, 64.5, 54, 44.3], LOW = [27.9, 29.5, 35.8, 45.5, 55, 64.4, 70.1, 68.9, 62.3, 51.4, 42, 33.8], MID = [16, 45, 75, 105.5, 136, 166.5, 197, 228, 258.5, 289, 319.5, 350];
/** A list of twelve months on a day of the year, flowing from the middle of one to the middle of the next. */
export function monthly(L, d) { let i = 11; for (let k = 0; k < 12; k++) if (d >= MID[k]) i = k; const a = d < MID[0] ? MID[11] - 365 : MID[i], b = i === 11 ? MID[0] + (d < MID[0] ? 0 : 365) : MID[i + 1], f = (d - a) / (b - a); return L[i] + (L[(i + 1) % 12] - L[i]) * f; }
/** Normal warmth of a day, C: [mean, highest, lowest]. */
export const warmth = (d) => [MEAN, HIGH, LOW].map((L) => (monthly(L, d) - 32) / 1.8);
const T = [];
/** The city on day d (1..366). */
export function cityOn(d, o = {}) {
  let n = 0, leaf = 0, young = 0, colour = 0, dry = 0, fallen = 0, litter = 0, k = 0, blossom = 0, petals = 0; const add = (L, f) => { for (const [r, many] of L) for (let i = 0; i < 5; i++) { treeAt(r, d, SPREAD[i] * 0.6, SPREAD[i], SPREAD[i], T); f(many * WEIGHT[i]); } };
  add(MANY, (w) => { n += w; leaf += w * T[0]; young += w * T[0] * T[1]; colour += w * T[0] * T[2]; dry += w * T[0] * T[3]; litter += w * T[5]; }); add(FLOWERS, (w) => { k += w; blossom += w * T[4]; petals += w * T[6]; }); const l = max(leaf, 1e-6);
  Object.assign(o, { day: d, leaf: leaf / n, bare: 1 - leaf / n, young: d < 180 ? young / l : 0, colour: colour / l, dry: dry / l, blossom: min(1, (blossom / k) * 1.45), petals: min(1, (petals / k) * 1.6), litter: min(1, (litter / n) * 2.2) }); fallen = d < 180 ? 0 : 1 - o.leaf; o.fallen = fallen;
  const heat = warmth(d), g = (o.grass ||= {}); o.heat = heat[0]; o.high = heat[1]; o.low = heat[2]; o.hot = S(18, 29, heat[1]); o.cold = 1 - S(3, 12, heat[1]);
  g.grow = S(80, 125, d) * (1 - 0.4 * bump(172, 200, 225, 255, d)) * (1 - S(290, 332, d)); g.green = 0.16 + 0.84 * S(74, 112, d) * (1 - 0.72 * S(318, 362, d)); if (d < 74) g.green = 0.16 + 0.84 * 0.28 * (1 - S(-10, 60, d)); g.dry = 0.32 * bump(178, 205, 232, 262, d); g.height = 0.045 + 0.04 * g.grow; g.dandelion = bump(105, 118, 128, 142, d); g.clover = bump(148, 165, 235, 258, d);
  o.beds = d >= 330 || d < 10 ? 'greens' : d >= 262 ? 'mums' : d >= 135 ? 'summer' : d >= 78 ? 'bulbs' : 'bare'; o.crocus = bump(62, 72, 86, 96, d); o.tulip = bump(98, 107, 120, 132, d);
  o.cicada = bump(186, 204, 245, 266, d); o.katydid = bump(203, 218, 262, 288, d); o.cricket = bump(196, 215, 275, 300, d); o.birds = bump(62, 105, 172, 215, d); o.haze = bump(140, 185, 238, 272, d);
  o.season = d < 60 || d >= 335 ? 'winter' : d < 152 ? 'spring' : d < 244 ? 'summer' : 'autumn'; return o;
}
