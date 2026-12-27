// Which model a car of the traffic is. Two numbers say it: its kind (TYPES in ../cars.js) and the number it carries (0..255). They decide for ever and on every device; which kinds and numbers turn up in a street is a matter of the place (mix.js).
import TABLE from './table.js';
import { MODELS, here } from './models.js';
import { shares } from './mix.js';

const LAST = 1e-6; // only stands in where the others are missing
/** kind → [model, share]. The shares count among the models that are in table.js. */
export function lines(have = here()) {
  const S = shares(have), L = {
    2: [['rav4', 1], ['suv', LAST]], // the yellow cab of today, a small hybrid SUV
    3: [['camry', 9], ['mkz', 0.5], ['prius', 0.34], ['crown', 0.16]], // yellow sedans, a few of the old kind among them
    4: [['van', 1]], 5: [['truck', 1]], // deliveries
    7: [['suv', 1]], // yellow, with a high roof
    8: [['cop', 1]],
    10: [['wagon', 0.5], ['suv', 0.5]], 17: [['medic', 1]],
  }; for (const n of have) { const t = MODELS[n].t; if (MODELS[n].cls !== 'work') (L[t] ||= []).push([n, Math.max(1e-4, S[n])]); }
  for (const [t, n] of [[1, 'suv'], [6, 'patrol'], [9, 'pickup'], [9, 'patrol'], [11, 'mini'], [11, 'suv'], [12, 'suv'], [13, 'jeep'], [13, 'patrol'], [15, 'charger'], [15, 'mkz'], [16, 'charger'], [16, 'mkz']]) if (!(L[t] ||= []).some(([q]) => q === n)) L[t].push([n, LAST]); return L;
}
/** For every kind 256 numbers, each a model: those with a larger share have more of them, everybody has at least a few, and neighbours are not alike. */
export function dealt(L, have = here()) {
  L = (L || []).filter(([n]) => have.includes(n)); if (L.some(([, w]) => w > LAST)) L = L.filter(([, w]) => w > LAST); else L = L.slice(0, 1); if (!L.length) return null; const T = L.reduce((s, [, w]) => s + w, 0), least = Math.min(8, Math.floor(200 / L.length)), free = 256 - least * L.length, order = Array.from({ length: 256 }, (_, i) => i).sort((a, b) => spin(a) - spin(b)), O = new Array(256); let k = 0, w0 = 0;
  L.forEach(([n, w], i) => { w0 += w; const to = i === L.length - 1 ? 256 : least * (i + 1) + Math.round((free * w0) / T); while (k < to) O[order[k++]] = n; }); return O;
}
const spin = (no) => (no * 0.7548777 + 0.137) % 1, HAVE = here(), LINES = lines(HAVE), deal = new Map(), of = (t) => { let O = deal.get(t); if (O === undefined) deal.set(t, (O = dealt(LINES[t], HAVE))); return O; }, glow = new Map(), own = new Map();
/** Name of the model for car number `no` of kind `t`, or null: then the computed body is all there is. */
export const modelOf = (t, no = 0) => of(t)?.[Math.floor(no) & 255] ?? null;
/** Not painted at all: the angular pickup is bare steel; one in five is wrapped in a colour. */
export const isSteel = (t, no) => modelOf(t, no) === 'cybertruck' && Math.floor(no) % 5 > 0;
/** The numbers a model has among the cars of a kind. */
export function numbersOf(name, t = MODELS[name].t) { const k = `${t} ${name}`; let L = own.get(k); if (!L) own.set(k, (L = (of(t) || []).flatMap((n, i) => (n === name ? [i] : [])))); return L; }
const PAIR = [0, 0], CABS = [2, 3, 7];
/** Kind and number of a car of that model; r (0..1): which of them. A cab (t) stays a cab. */
export function carOf(name, r = 0, t) { let L = t === undefined ? [] : numbersOf(name, t); if (!L.length && CABS.includes(t)) for (const q of CABS) if (!L.length && (L = numbersOf(name, q)).length) t = q; if (!L.length) { t = MODELS[name].t; L = numbersOf(name, t); } PAIR[0] = t; PAIR[1] = L[Math.min(L.length - 1, Math.floor(r * L.length))] ?? 0; return PAIR; }
/** What is known of the model of a car: { size: [length, width, height], hub, r, doors, … } or null. */
export const rowOf = (t, no) => TABLE[modelOf(t, no)] || null;
/** How it drives and sounds, see models.js; null for a computed body. */
export const specOf = (t, no) => (no === undefined ? null : MODELS[modelOf(t, no)] || null);
/** Where the left ones of its lamps are, for the glow around them: [ahead, to the side, up] of the head lamp, then of the tail lamp (metres from the middle of the car on the road); null for a computed body. */
export function lampsOf(t, no) {
  const n = modelOf(t, no); let g = glow.get(n); if (g === undefined) { const a = TABLE[n]?.lamps, b = a?.low, c = a?.tail || a?.brake; glow.set(n, (g = b && c ? [b[0] + 0.05, b[1], b[2], c[0] - 0.05, c[1], c[2]] : null)); } return g;
}
export { TABLE };
