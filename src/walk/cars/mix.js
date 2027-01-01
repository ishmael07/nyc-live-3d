// Who drives what, and where: most cars of a street follow what is registered there (registry.js, counts of the State by make and body). The State does not say which model a car is, so for every make and body it is written here which of ours stands for it.
import REGISTRY from './registry.js';
import { MODELS, here, likeness } from './models.js';
import { borough } from '../borough.js';
import { toLocal, toLngLat } from '../../geo.js';

/** Make and body (S tail gate, D four doors, C coupe or open, P pickup, V van) → models with their shares. An assumption, nothing counted: by what sells most in the region, and by who comes closest where a model of its own is missing. */
export const STAND = Object.fromEntries(`HONDA S: crv 72 mdx 18 wagon 10|HONDA D: civic 52 accord 48|HONDA C: civic|HONDA P: pickup|TOYOT S: rav4 50 highlander 30 wagon 14 prius 6|TOYOT D: camry 60 civic 21 prius 19|TOYOT C: mustang 40 civic 60|TOYOT P: pickup 60 f150 40|NISSA S: rogue 72 wagon 16 patrol 12|NISSA D: altima 72 civic 28|NISSA C: nsx 40 mustang 60|NISSA P: pickup
FORD S: suv 48 explorer 42 tahoe 10|FORD D: mkz 72 crown 28|FORD C: mustang|FORD P: f150|FORD V: van|JEEP S: jeep 30 explorer 36 suv 34|JEEP P: pickup|SUBAR S: forester 62 wagon 38|SUBAR D: civic 55 accord 45|LEXUS S: q5 30 rx 50 patrol 8 wagon 12|LEXUS D: camry 62 tlx 38|LEXUS C: cclass|ME/BE S: gle 50 q5 40 gwagen 10|ME/BE D: cclass|ME/BE C: cclass 85 p911 15|ME/BE V: van
HYUND S: suv 70 highlander 30|HYUND D: sonata 62 civic 38|HYUND C: civic|BMW S: x5 56 q5 44|BMW D: bmw3|BMW C: m4|CHEVR S: suv 46 tahoe 36 highlander 18|CHEVR D: sonata 45 civic 30 impala 25|CHEVR C: corvette 60 mustang 40|CHEVR P: pickup|CHEVR V: van|MAZDA S: suv 60 rogue 40|MAZDA D: civic|MAZDA C: mustang|KIA S: suv 60 highlander 40|KIA D: sonata 55 civic 45|ACURA S: mdx 60 rdx 40|ACURA D: tlx 60 integra 40
AUDI S: q5 74 wagon 26|AUDI D: bmw3 40 cclass 30 tlx 30|AUDI C: cclass 70 r8 30|VOLKS S: q5 50 highlander 50|VOLKS D: civic 60 altima 40|VOLKS C: mini|DODGE S: explorer 55 wagon 45|DODGE D: charger|DODGE C: mustang|DODGE P: pickup|VOLVO S: q5 58 gle 42|VOLVO D: cclass|LA/RO S: rangerover 84 gwagen 16|INFIN S: mdx 56 q5 28 patrol 16|INFIN D: tlx 60 altima 40|INFIN C: mustang|TESLA S: tesla|TESLA D: tesla|TESLA P: cybertruck
GMC S: tahoe 66 suv 34|GMC P: pickup|CADIL S: tahoe 52 mdx 48|CADIL D: mkz 50 charger 50|CHRYS S: wagon|CHRYS D: charger|RAM P: pickup 60 f150 40|RAM S: pickup|LINCO S: explorer 55 tahoe 45|LINCO D: mkz 80 crown 20|PORSC S: cayenne|PORSC D: p911|PORSC C: p911|MITSU S: suv|MITSU D: civic|BUICK S: suv|BUICK D: impala|GENES S: gle|GENES D: cclass|MINI C: mini|MINI S: mini|MINI D: mini|FIAT C: mini|SMART C: mini|JAGUA S: q5|JAGUA D: cclass|AL/RO S: q5
RIVIA S: rangerover|MERCU D: crown|MERCU S: explorer|PONTI C: mustang|MASER S: cayenne|MASER D: tlx|MASER C: m4 50 p911 50|FERRA C: f488|MCLAR C: m720|LAMBO C: huracan|LAMBO S: urus|LOTUS C: p911|AS/MA C: p911|AS/MA S: urus|BENTL C: p911|BENTL S: urus 40 rangerover 60|BENTL D: cclass|RO/RO D: cclass|RO/RO S: rangerover|RO/RO C: cclass|FISKE S: tesla`
  .split(/[|\n]/).map((l) => { const [k, v] = l.split(': '), w = v.trim().split(' '), L = []; for (let i = 0; i < w.length; i += 2) L.push([w[i], +(w[i + 1] ?? 100)]); return [k.trim(), L]; }));
/** More of the very rare ones than are registered there, an assumption: many belong to firms and to people with an address in another state, and come over the bridge on Saturday night. */
const VISIT = { uppereast: 1.6, downtown: 1.3, williamsburg: 6, manhattan: 1.6 }, RARE = new Set(['LAMBO', 'FERRA', 'MCLAR']);
/** Neighbourhoods as thick lines: [from, to, half as wide, metres]. Where none fits the borough counts. */
const AREAS = [
  ['uppereast', 'manhattan', -73.9660, 40.7640, -73.9490, 40.7850, 720], ['upperwest', 'manhattan', -73.9845, 40.7715, -73.9690, 40.7965, 760], ['downtown', 'manhattan', -74.0095, 40.7140, -74.0040, 40.7350, 640], ['uptown', 'manhattan', -73.9450, 40.8070, -73.9280, 40.8680, 2100],
  ['williamsburg', 'brooklyn', -73.9600, 40.7130, -73.9530, 40.7290, 950], ['brownstone', 'brooklyn', -73.9950, 40.6960, -73.9780, 40.6690, 950], ['southshore', 'brooklyn', -73.9800, 40.5800, -73.9400, 40.5900, 1700], ['flushing', 'queens', -73.8300, 40.7600, -73.7750, 40.7650, 2400], ['foresthills', 'queens', -73.8620, 40.7300, -73.8440, 40.7190, 1000], ['riverdale', 'bronx', -73.9060, 40.8850, -73.9080, 40.9050, 1300],
].map(([n, b, x0, y0, x1, y1, r]) => [REGISTRY.columns.indexOf(n), b, ...toLocal(x0, y0), ...toLocal(x1, y1), r]), COLUMN = Object.fromEntries(REGISTRY.columns.map((c, i) => [c, i])), at = new Map();
/** The column of registry.js that counts for a place, asked once for every 128 metres. */
export function columnAt(x, y) {
  const i = Math.floor(x / 128), j = Math.floor(y / 128), k = i * 65536 + j; let c = at.get(k); if (c !== undefined) return c; const px = (i + 0.5) * 128, py = (j + 0.5) * 128, b = borough(...toLngLat(px, py)); c = COLUMN[b] ?? 0;
  for (const [n, of, x0, y0, x1, y1, r] of AREAS) { if (of !== b) continue; const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy))); if (Math.hypot(px - x0 - dx * t, py - y0 - dy * t) < r) { c = n; break; } } if (at.size > 4000) at.clear(); at.set(k, c); return c;
}
const sum = (L) => L.reduce((s, q) => s + q[1], 0), made = new WeakMap();
/** With the models that are there: rows of [make, share, [[model, share]...]], one list for each column and one for the cars one calls. Who is missing leaves its share to its nearest likeness. */
export function lists(have = here()) {
  let q = made.get(have); if (q) return q; const own = (k) => { const m = new Map(); for (const [n, w] of STAND[k] || []) { const r = have.includes(n) ? n : likeness(n, have); if (r && w) m.set(r, (m.get(r) || 0) + w); } return [...m]; };
  const rows = Object.keys(REGISTRY.cars).map((k) => [k, own(k)]).filter(([, L]) => L.length), of = (share, L) => L.map(([k, m]) => [k.split(' ')[0], share(k), m]).filter((r) => r[1] > 0);
  q = { at: REGISTRY.columns.map((c, i) => of((k) => REGISTRY.cars[k][i] * (RARE.has(k.split(' ')[0]) ? VISIT[c] || 1 : 1), rows)), hire: of((k) => REGISTRY.hire[k], Object.keys(REGISTRY.hire).map((k) => [k, own(k)]).filter(([, L]) => L.length)), old: have.filter((n) => MODELS[n].t === 14) }; made.set(have, q); return q;
}
/** The street of a game and not of a register: beside those everybody has there are those one turns round for. Of a hundred private cars so many are drawn from SPICE, the rest from the counts above; more where the money is. One row: who, its share, whose paint. */
export const FLAIR = { manhattan: 0.36, uppereast: 0.42, upperwest: 0.34, downtown: 0.44, uptown: 0.28, brooklyn: 0.3, williamsburg: 0.36, brownstone: 0.3, southshore: 0.34, queens: 0.3, flushing: 0.32, foresthills: 0.32, bronx: 0.28, riverdale: 0.3, statenisland: 0.32 };
export const SPICE = [['integra', 10, 'ACURA'], ['tlx', 8, 'ACURA'], ['mdx', 4, 'ACURA'], ['nsx', 5, 'ACURA'], ['m4', 9, 'BMW'], ['bmw3', 5, 'BMW'], ['x5', 3, 'BMW'], ['mustang', 8, 'FORD'], ['corvette', 8, 'CHEVR'], ['charger', 7, 'DODGE'], ['p911', 8, 'PORSC'], ['cayenne', 3, 'PORSC'], ['huracan', 6, 'LAMBO'], ['urus', 5, 'LAMBO'], ['f488', 6, 'FERRA'], ['gwagen', 5, 'ME/BE'], ['cclass', 3, 'ME/BE'], ['cybertruck', 4, 'TESLA'], ['tesla', 5, 'TESLA'], ['altima', 4, 'NISSA'], ['mini', 2, 'MINI'], ['m720', 5, 'MCLAR'], ['r8', 6, 'AUDI'], ['rdx', 4, 'ACURA'], ['rangerover', 4, 'LA/RO'], ['q5', 2, 'AUDI'], ['rx', 2, 'LEXUS']];
const low = (n) => { const c = MODELS[n].cls; return c === 'small' || c === 'large' ? false : c === 'sedan' || c === 'coupe' || c === 'sports' ? true : null; };
const flair = REGISTRY.columns.map((c) => FLAIR[c]), spice = new WeakMap(), spiced = (have) => { let L = spice.get(have); if (!L) spice.set(have, (L = SPICE.filter(([n]) => have.includes(n)))); return L; };
const all = here(), drawn = (L, r) => { r *= sum(L); for (const q of L) if ((r -= q[1]) < 0) return q; return L[0]; }, fract = (x) => x - Math.floor(x);
const OUT = [null, null];
/** A private car of that place → [model, make]. r, q: two throws of 0..1, which always give the same car. kerb: it stands in the street, where nobody leaves a supercar for long. */
export function privateCar(column, r, q, { kerb = false, have = all } = {}) {
  const Z = spiced(have), extra = Z.length > 0 && fract(r * 389.7 + q * 53.3) < (flair[column] ?? flair[0]); if (extra && !kerb) { const z = drawn(Z, fract(r * 6151.3 + q * 17.9)); OUT[0] = z[0]; OUT[1] = z[2]; return OUT; }
  const G = lists(have), L = G.at[column] || G.at[0]; if (G.old.length && q < REGISTRY.age[column][0] * 0.0022) { OUT[0] = G.old[Math.floor(fract(q * 9973.1) * G.old.length)]; OUT[1] = 'FORD'; return OUT; } // of those built before 2008 every fifth is one of the big old sedans
  let row = drawn(L, r); if (kerb && RARE.has(row[0]) && fract(q * 77.7) > 0.4) row = L[Math.floor(q * 12)]; OUT[0] = drawn(row[2], fract(q * 613.7))[0]; OUT[1] = row[0];
  if (extra) { const l = low(OUT[0]), K = l === null || (!l && fract(q * 311.9) > 0.45) /* few tall ones to choose from */ ? [] : Z.filter(([n]) => low(n) === l); if (K.length) OUT[0] = drawn(K, fract(r * 6151.3 + q * 17.9))[0]; } /* at the kerb it takes the place of one of its own height and has the paint of that one: so it stands on the map from above, whose file knows shapes and paints only */ return OUT;
}
/** A car somebody has called: the same all over the city. */
export function hiredCar(r, q, { have = all } = {}) { const row = drawn(lists(have).hire, r); OUT[0] = drawn(row[2], fract(q * 613.7))[0]; OUT[1] = row[0]; return OUT; }
/** Of all private cars of the city, how many a model stands for (0..1): for whoever wants any car of a kind. */
export function shares(have = all) { const S = Object.fromEntries(have.map((n) => [n, 0])), G = lists(have), Z = spiced(have), z = sum(Z), T = REGISTRY.size.reduce((a, b) => a + b); G.at.forEach((L, i) => { const t = sum(L); for (const [, w, M] of L) { const m = sum(M); for (const [n, u] of M) S[n] += ((1 - (Z.length ? flair[i] : 0)) * (w / t) * (u / m) * REGISTRY.size[i]) / T; } for (const [n, w] of Z) S[n] += (flair[i] * (w / z) * REGISTRY.size[i]) / T; }); return S; }
export { REGISTRY };
