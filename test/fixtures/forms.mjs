// Houses of every form, made by hand: what the records will hold once scripts/8_solids.py names the forms, without any file. For the tests, and to look at while a form is being built.
//   row('GAB')            the houses of one row as the reader gives them (src/walk/city/solids.js), standing side by side along a street that runs to the right; their fronts look down (-y)
//   row('PWB', { n: 6, kin: 9, year: 1962 })     more of them, or any field of the record set by hand
//   every()               [name, houses] for each form; each list is one chunk's worth for buildChunk(houses, { near })
//   slope(houses, 0.06)   the same houses in a street that climbs 6 %: [houses, ground] for buildChunk(houses, { near, ground })
// Metres. H in the record is the eave where a roof is pitched; `ridge` below is the height that the city's list gives.
import { TYPES } from '../../src/walk/city/grammar.js';
import { FORM } from '../../src/walk/city/forms.js';
import { relate } from '../../src/walk/city/lots.js';
const { tan, PI, min, abs } = Math;
/** t type, W street width, D depth, ridge, floors (a half storey counts as one, bits 4), y year, n houses side by side, gap metres between them (0 attached; pairs: two attached, then a gap), roof [kind, degrees]: flat, gable (its triangle to the street), long (ridge along the street), hip; rise = first floor over the sidewalk; two and split as in the record */
export const SPEC = {
  CAPE: { t: 'BRH', W: 8, D: 12.2, ridge: 7.2, floors: 2, y: 1940, n: 3, gap: 3, roof: ['gable', 42], rise: 0.6, wall: 1, bits: 4 },
  BUNG: { t: 'FRM', W: 6.7, D: 11, ridge: 5.5, floors: 1, y: 1922, n: 3, gap: 1.2, roof: ['gable', 30], rise: 0.7, wall: 27 },
  RANCH: { t: 'BRH', W: 8.3, D: 13, ridge: 6.2, floors: 1, y: 1955, n: 3, gap: 2.4, roof: ['hip', 24], rise: 1.2, wall: 1, bits: 3 },
  SIT: { t: 'INF', W: 6, D: 12.6, ridge: 8.5, floors: 2, y: 1988, n: 4, gap: 3, pairs: true, roof: ['long', 17], rise: 0.6, wall: 27, two: 1, split: 2.9, bits: 1 },
  NEWV: { t: 'INF', W: 8.7, D: 14.3, ridge: 8.8, floors: 2, y: 2002, n: 2, gap: 2.4, roof: ['hip', 22], rise: 0.6, wall: 17, two: 1, split: 3.1 },
  FED: { t: 'INF', W: 6.4, D: 12.2, ridge: 9.8, floors: 3, y: 1999, n: 4, gap: 0, roof: ['hip', 18], rise: 0.3, wall: 7 },
  TUD: { t: 'BRH', W: 6.1, D: 12, ridge: 7.9, floors: 2, y: 1930, n: 5, gap: 0, roof: ['flat'], rise: 0.95, wall: 1 },
  PWB: { t: 'BRH', W: 6.2, D: 12.5, ridge: 7.9, floors: 2, y: 1955, n: 4, gap: 0, roof: ['flat'], rise: 1.6, wall: 1, bits: 3 },
  PWD: { t: 'BRH', W: 8.7, D: 13.9, ridge: 8.1, floors: 2, y: 1955, n: 2, gap: 3, roof: ['hip', 21], rise: 0.6, wall: 28, two: 6, split: 3 },
  BOW: { t: 'RWB', W: 6.1, D: 16, ridge: 9.1, floors: 2, y: 1910, n: 5, gap: 0, roof: ['flat'], rise: 1.4, wall: 8, bow: true },
  SUN: { t: 'RWB', W: 6.1, D: 18, ridge: 8, floors: 2, y: 1925, n: 5, gap: 0, roof: ['flat'], rise: 1.1, wall: 5 },
  ENG: { t: 'BRH', W: 6.4, D: 12, ridge: 8.4, floors: 2, y: 1938, n: 4, gap: 0, roof: ['gable', 33], rise: 0.9, wall: 1 },
  FRR: { t: 'FRM', W: 5.9, D: 16.9, ridge: 8, floors: 2, y: 1905, n: 4, gap: 0, roof: ['flat'], rise: 0.9, wall: 28 },
  FSQ: { t: 'FRM', W: 8.5, D: 11.2, ridge: 9.4, floors: 3, y: 1912, n: 2, gap: 3.4, roof: ['hip', 33], rise: 0.8, wall: 27, bits: 4 },
  GAB: { t: 'FRM', W: 5.6, D: 14.1, ridge: 9, floors: 3, y: 1915, n: 4, gap: 1.5, roof: ['gable', 40], rise: 0.8, wall: 29, bits: 4 },
  COL: { t: 'FRM', W: 8, D: 10.5, ridge: 8.8, floors: 2, y: 1938, n: 2, gap: 3, roof: ['long', 33], rise: 0.6, wall: 27, two: 1, split: 3 },
  HIGH: { t: 'INF', W: 8.6, D: 13.5, ridge: 7.9, floors: 2, y: 1968, n: 2, gap: 3, roof: ['long', 18], rise: 0.35, wall: 27, two: 1, split: 2.8, bits: 1 },
  SPLIT: { t: 'INF', W: 11.5, D: 8.6, ridge: 7.4, floors: 2, y: 1958, n: 2, gap: 4, roof: ['long', 22], rise: 0.4, wall: 27, two: 1, split: 2.8, bits: 1 },
  TEN: { t: 'TNL', W: 15, D: 26, ridge: 13.6, floors: 4, y: 1926, n: 3, gap: 0, roof: ['flat'], rise: 0.4, wall: 4 },
  CARR: { t: 'GAR', W: 7.6, D: 24, ridge: 8.6, floors: 2, y: 1893, n: 3, gap: 0, roof: ['flat'], wall: 1, use: 4 },
  BANK: { t: 'CIV', W: 18, D: 28, ridge: 13, floors: 2, y: 1912, n: 1, gap: 0, roof: ['flat'], wall: 13, use: 1 },
  STAGE: { t: 'CIV', W: 24, D: 45, ridge: 16, floors: 2, y: 1925, n: 1, gap: 0, roof: ['flat'], wall: 14, use: 8 },
  MANS: { t: 'NGQ', W: 13.5, D: 22, ridge: 16.5, floors: 4, y: 1901, n: 1, gap: 4, roof: ['flat'], rise: 0.8, wall: 13 },
  NAVE: { t: 'CHU', W: 13, D: 32, ridge: 16, floors: 1, y: 1898, n: 1, gap: 4, roof: ['gable', 48], rise: 0.8, wall: 1, use: 7 },
  SPIRE: { t: 'CHU', W: 15, D: 34, ridge: 17, floors: 1, y: 1890, n: 1, gap: 4, roof: ['gable', 48], rise: 1, wall: 15, use: 7, bits: 8 },
};
/** The roof over the outline: the measures of rules.pitched and pack.flat, in the frame of the first corner. */
function roof([kind, deg], W, D, ridge) {
  if (kind === 'flat') return { H: ridge, solid: null }; const k = tan((deg * PI) / 180), side = kind === 'gable' || kind === 'hip' && W <= D, e = ridge - (k * (side ? W : D)) / 2, across = [[k, 0, e], [-k, 0, e + k * W]], along = [[0, k, e], [0, -k, e + k * D]];
  return { H: e, solid: { ang: 0, parapet: 0, tiers: [], wings: [{ box: [0, 0, W, D], eave: e, planes: kind === 'hip' ? (side ? [...across, ...along] : [...along, ...across]) : side ? across : along }], objects: [] } };
}
export function row(name, o = {}) {
  const S = { ...SPEC[name], ...o }, { W, D, n, gap } = S, list = [], first = 4100000 + 1000 * (FORM[name] || 0), touch = (i, j) => j >= 0 && j < n && (!gap || S.pairs && i >> 1 === j >> 1); let x = 30;
  for (let i = 0; i < n; i++) {
    if (i && !touch(i, i - 1)) x += gap; const y = 40, { H, solid } = roof(S.roof, W, D, S.ridge), l = touch(i, i - 1) ? 1 : 0, r = touch(i, i + 1) ? 1 : 0;
    const face = S.bow ? [[0, 0], [2, 0], [2.6, -1], [4.8, -1], [5.4, 0]] : [[0, 0]], ring = [...face, [W, 0], [W, D], [0, D]].flatMap(([a, b]) => [x + a, y + b]), m = ring.length / 2;
    list.push({ bin: first + i, type: TYPES.indexOf(S.t), floors: S.floors, H, gz: 5, g: 0, rise: S.rise || 0, bays: 0, shops: 0, use: S.use || 0, wall: S.wall, trim: 13, corn: 20, roof: solid ? 4 : 0, year: S.y, flags: (S.rise > 0.55 ? 32 : 0) | (S.fe ? 2 : 0), front: 0, rings: [Float64Array.from(ring)], kinds: Array.from({ length: m }, (_, k) => (k < m - 3 ? 3 : k === m - 3 ? r : k === m - 1 ? l : 0)), lows: Array(m).fill(0), names: [], solid, more: 0, num: 100 + i * 2,
      kin: n > 1 ? 1 + ((FORM[name] * 37) % 255) : 0, form: FORM[name] || 0, two: S.two || 0, split: S.split || 0, bits: S.bits || 0, ridge: S.ridge, ox: 0, oy: 0, ...Object.fromEntries(Object.entries(o).filter(([k]) => /^(kin|year|wall|trim|corn|flags|names|shops|use|more|num)$/.test(k))) }); x += W;
  } return relate(list);
}
export const every = () => Object.keys(SPEC).map((k) => [k, row(k)]);
/** Houses stand level at the height of their own door; the sidewalk does not. */
export function slope(list, grade) { const ground = (x) => (x - 30) * grade + 5; for (const b of list) { const r = b.rings[0], x0 = r[0], x1 = min(1e9, Math.max(...r.filter((_, i) => i % 2 === 0))), base = ground((x0 + x1) / 2); b.foot = { base, low: -abs(grade) * (x1 - x0) / 2, high: abs(grade) * (x1 - x0) / 2, floor: null, cellar: null }; } return [list, ground]; }
