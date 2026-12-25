// Which sidewalk and which kerb lies where. The city's own rule is plain concrete, five feet square; landmark districts keep their old stone, Midtown and the business districts pay for dark concrete or granite.
import { toLocal } from '../../geo.js';

export const WALK = { flag: 0, dark: 1, blue: 2, granite: 3, pebble: 4, hex: 5 }, KERBS = { granite: 0, steel: 1, plain: 2 };
const turn = (x, y) => [x * 0.8746 - y * 0.4848, x * 0.4848 + y * 0.8746]; // along the streets and the avenues of Manhattan
const box = (w, s, e, n) => [...toLocal(w, s), ...toLocal(e, n)], grid = (w, s, e, n) => { const a = turn(...toLocal(w, s)), b = turn(...toLocal(e, n)); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
const inside = (B, x, y) => x >= B[0] && y >= B[1] && x <= B[2] && y <= B[3];
const MIDTOWN = grid(-73.9937, 40.7526, -73.9655, 40.7616), FIDI = box(-74.0170, 40.7030, -74.0015, 40.7125), SOHO = box(-74.0050, 40.7188, -73.9945, 40.7268), TRIBECA = box(-74.0125, 40.7135, -74.0035, 40.7235), DUMBO = box(-73.9935, 40.7012, -73.9795, 40.7056);
const OLD = [box(-74.0095, 40.7285, -73.9900, 40.7400), box(-74.0015, 40.6835, -73.9890, 40.7020), box(-73.9860, 40.6610, -73.9690, 40.6815), box(-73.9790, 40.6830, -73.9540, 40.6935), box(-73.9560, 40.8000, -73.9380, 40.8200), grid(-73.9870, 40.7710, -73.9500, 40.7850), box(-73.9560, 40.6700, -73.9150, 40.6900)]; // the Village, Brooklyn Heights, Park Slope, Fort Greene, Harlem, the side streets by Central Park, Stuyvesant
const PARKSIDE = [grid(-73.9830, 40.7680, -73.9490, 40.7975), box(-73.9810, 40.6500, -73.9600, 40.6750)]; // round Central Park and Prospect Park: hexagons of pressed asphalt
const GRAND = /^(5th|Madison|Park|Lexington|6th) Avenue$|^Avenue of the Americas$|^(East|West) (34th|42nd|57th|50th) Street$|^Vanderbilt Avenue$|^Broadway$/;
export const zone = (x, y) => { const [u, v] = turn(x, y); return inside(MIDTOWN, u, v) ? 'midtown' : inside(SOHO, x, y) ? 'soho' : inside(FIDI, x, y) ? 'fidi' : inside(TRIBECA, x, y) ? 'tribeca' : inside(DUMBO, x, y) ? 'dumbo' : OLD.some((b, i) => (i === 5 ? inside(b, u, v) : inside(b, x, y))) ? 'old' : ''; };
/** Kind of sidewalk in front of one lot. r: a number 0..1 that belongs to the lot, q: one that belongs to the whole side of the block. */
export function walkOf(z, name, rank, r, q) {
  if (z === 'midtown') return GRAND.test(name) ? (q < 0.72 ? WALK.dark : r < 0.35 ? WALK.granite : WALK.flag) : q < 0.22 ? WALK.dark : r < 0.14 ? WALK.granite : WALK.flag;
  if (z === 'fidi') return q < 0.30 ? WALK.dark : r < 0.42 ? WALK.granite : WALK.flag;
  if (z === 'soho' || z === 'tribeca') return r < 0.34 ? WALK.granite : r < 0.46 ? WALK.blue : WALK.flag;
  if (z === 'dumbo') return r < 0.10 ? WALK.granite : r > 0.86 ? WALK.pebble : WALK.flag;
  if (z === 'old') return rank < 2 && r < 0.12 + 0.45 * q ? WALK.blue : r > 0.94 ? WALK.pebble : WALK.flag;
  return r > 0.80 + 0.12 * q ? WALK.pebble : WALK.flag;
}
/** Kerb of one side of a block: granite where it was laid a hundred years ago or paid for lately, else concrete, with a steel face where lorries turn. */
export const kerbOf = (z, rank, q) => (z === 'soho' || z === 'fidi' || z === 'tribeca' || z === 'dumbo' ? KERBS.granite : z === 'old' ? (q < 0.7 ? KERBS.granite : KERBS.steel) : z === 'midtown' ? (q < 0.45 ? KERBS.granite : KERBS.steel) : rank >= 2 ? (q < 0.8 ? KERBS.steel : KERBS.plain) : q < 0.45 ? KERBS.steel : KERBS.plain);
const RIM = /^(Central Park (West|South|North)|5th Avenue|Prospect Park (West|Southwest|South)|Parkside Avenue|Ocean Avenue|Flatbush Avenue|Riverside Drive|Fort Washington Avenue)$/;
/** A street along a great park: the sidewalk on the park's side is laid with hexagons. */
export const parkside = (name, x, y) => { if (!RIM.test(name)) return false; const [u, v] = turn(x, y); return name[0] === 'R' || inside(PARKSIDE[0], u, v) || inside(PARKSIDE[1], x, y); };
/** How many feet pass here, 0..1: gum, stains and litter go with them. */
export const crowdOf = (z, rank, x, y) => Math.min(1, (z === 'midtown' ? 0.75 : z === 'soho' || z === 'fidi' ? 0.6 : 0.22) + rank * 0.07 + (inside(CHINA, x, y) || inside(JACKSON, x, y) ? 0.3 : 0));
const CHINA = box(-74.0012, 40.7125, -73.9915, 40.7192), JACKSON = box(-73.8960, 40.7445, -73.8790, 40.7500);
