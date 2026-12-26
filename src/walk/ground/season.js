// What the day of the year does to the ground: how many of the fallen leaves lie, which colour they have, how green the lawns are, what flowers in them. Set once a day by tell(), read by the ground (glsl.js), the blades (../grass.js) and the leaves in the air (../leaves.js).
//   uLie   leaves lying in the streets by kind of tree, 0..1 each: x locusts, lindens, elms: early; y maples, cherries, gums; z planes and oaks: late; w ginkgos: all at once
//   uLieC  xyz what lies now, linear: bright in November, brown in January; w how much of it in the parks
//   uLawn  xyz the green of a lawn, w how much of it is straw
//   uBloom x share of dandelions, y clover, z petals on the ground, w height of the grass in metres
import { lawn } from '../wear.js';
import { LEAF, cityOn, treeAt } from '../../pheno.js';

export const SEASON = { uLie: { value: [0, 0, 0, 0] }, uLieC: { value: [0.2, 0.12, 0.06, 0] }, uLawn: { value: [0.05, 0.08, 0.026, 0.1] }, uBloom: { value: [0, 0, 0, 0] } };
/** Kinds of trees (numbers in the data) by when their leaves come down; the group of a tree by its number, 1..4. */
export const GROUPS = [[2, 8, 15], [10, 17, 3], [1, 4, 14], [5]];
export const groupOf = (k) => { const n = k > 63 ? k & 63 : k; return n === 5 ? 4 : n === 1 || n === 4 || n === 14 || (n > 27 && n < 30) || n === 7 ? 3 : n >= 10 && n <= 13 || n === 17 || n === 24 || n === 3 || n === 18 || (n >= 20 && n <= 22) ? 2 : 1; };
const put = (u, ...v) => { for (let i = 0; i < 4; i++) u.value[i] = v[i]; }; // plain lists: the workers read this file too
const T = [], C = {}, SPREAD = [-9, -4, 0, 4, 9], { min, max } = Math;
/** Of the leaves of these kinds, how many lie: 0..1, after rakes and brooms, 1 = the worst days. A few always do. */
export const lying = (kinds, day) => { let s = 0; for (const k of kinds) for (const d of SPREAD) { treeAt(k, day, 0, d, d, T); s += T[5]; } return min(1, 0.05 + (s / (kinds.length * SPREAD.length)) * 1.5); };
export function tell(day, U = SEASON) {
  const v = GROUPS.map((g) => lying(g, day)), s = cityOn(day, C), L = lawn(day), all = v[0] * 0.4 + v[1] * 0.25 + v[2] * 0.3 + v[3] * 0.05, old = day < 180 ? 1 : max(0, min(1, (day - 318) / 32)); put(U.uLie, ...v);
  const bright = [0.235, 0.150, 0.045], brown = LEAF.lying; put(U.uLieC, ...bright.map((b, i) => b * (1 - old) + brown[i] * old), all); put(U.uLawn, ...L.colour, L.straw); put(U.uBloom, s.grass.dandelion, s.grass.clover, s.petals, L.height); return U;
}
