// Who is out on the streets: which of the baked people (looks.js) go about at a place, a month and an hour, what colours their clothes come in, and the people you can be.
// A colour that stands twice in a list is worn twice as often: a New York winter is black, charcoal, navy, camel and olive, with now and then something bright.
import { LOOKS } from './looks.js';
import { DUTY } from '../play/law/uniform.js';
import { crew } from '../play/jobs/looks.js';
import { toLocal } from '../../geo.js';

const DENIM = ['#2c3b52', '#25344a', '#1f2a3b', '#46597a', '#1c212b', '#15171b', '#5d7390'], DARK = ['#16171a', '#1d1f23', '#24262b', '#2b2c30', '#35302b', '#232836', '#3b3a36', '#6b6250'], HOOD = ['#17181b', '#1f2126', '#6b7075', '#8b8f92', '#232c3d', '#3a4236', '#4c2529', '#a49c8b'], SWEAT = ['#17181b', '#2a2c31', '#6b7075', '#232c3d', '#3a3d42'];
const TEE = ['#dcdcd6', '#17181b', '#2a2d33', '#6d7378', '#33445c', '#5d6b53', '#8a3a2d', '#b79a55', '#8fa3b0'], SHIRT = ['#d8dbdd', '#a9bccf', '#b9c7d3', '#5f6f86', '#2b3140', '#7a3a35', '#3d4f41', '#c9bda6'], JACK = ['#141518', '#1d2330', '#26282d', '#34363b', '#3d4133', '#4c3a2a', '#2f3f55', '#6b5a43'], SUIT = ['#17181b', '#1c2230', '#2c2f35', '#3a3c41', '#4a4038'], KNIT = ['#2a2c31', '#4a4c50', '#8a7a5e', '#5a2327', '#33433a', '#252d40', '#a49a86'];
const COAT = ['#141518', '#1c2230', '#2c2f35', '#8d6d49', '#4a4038', '#6a675f', '#43232a'], SCARF = ['#17181b', '#4a4c50', '#7d7a73', '#9a8c75', '#252d40', '#5a2327', '#33433a'], BAG = ['#121111', '#1b1715', '#3d2618', '#5b3a24', '#4a2327', '#2a2f2a'], CAP = ['#121315', '#1a2234', '#2b2d31', '#3d4133', '#6e6452', '#5a2226'], SHOE = ['#d6d5cf', '#1a1a1c', '#6f7275', '#8d8878', '#2a3348'], BOOT = ['#120f0e', '#1a1513', '#2c1c13', '#4a3020', '#6d4a2b'];
const CLOTHES = ['coat', 'top', 'bottom', 'shoe', 'hat', 'scarf', 'bag', 'glove', 'fur'], WINTER = [10, 11, 0, 1, 2], MILD = [3, 9];
/** What a part of a look comes in; null: only as it is. */
const comes = (l, k) => l.tint?.[k] || { top: { tee: TEE, shirt: SHIRT, hoodie: HOOD, sweater: KNIT, blazer: SUIT, jacket: l.tint ? null : JACK }[l.top], bottom: { jeans: DENIM, slacks: DARK, skirt: DARK, sweat: SWEAT, shorts: DENIM, leggings: DARK }[l.bottom], shoe: l.shoes === 'sneaker' ? SHOE : BOOT, hat: l.hat === 'hard' || l.hat === 'helmet' || l.hat === 'kufi' ? null : CAP, scarf: SCARF, bag: BAG, coat: COAT }[k] || null;
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), hex = (c) => `#${c.map((v) => { const x = Math.max(0, Math.min(1, v)), s = x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055; return Math.round(s * 255).toString(16).padStart(2, '0'); }).join('')}`;
/** What the picture of a part has to be multiplied with to come out in a colour. Clothes made for it can go from black to red; in the library's own pictures folds are painted, a black shirt that becomes a white one would show them ten times as strong. */
export const tint = (l, k, to) => { const m = l.mean?.[k], most = l.tint?.[k] ? 26 : 4; if (!m || !to) return [1, 1, 1]; const a = lin(m), b = lin(to); return a.map((v, i) => Math.max(0.03, Math.min(most, (b[i] + 0.0012) / (v + 0.0012)))); };
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];
/** One set of clothes for a look: eight colours for whoever wants to know what somebody wears (skin, hair, top, legs, shoes, soles, hat or scarf, shirt; .bag; .face: [8] age, [15] glasses), .tint: factors for each part, .seed: a number of its own. */
export function colours(l, r) {
  const t = {}, w = {}, M = l.mean || {}; for (const k of CLOTHES) { if (!M[k]) continue; const L = comes(l, k), own = l.wear?.[k]; w[k] = own ? own : !L || l.wear || (!l.tint?.[k] && ((l.plain?.[k] ?? 1) < 0.5 || (l[k] !== 'jeans' && r() < 0.3))) ? M[k] : pick(L, r); if (w[k] !== M[k]) t[k] = tint(l, k, w[k]); }
  if (!l.wear) { const s = 0.955 + r() * 0.09, h = l.old ? 1 : 0.72 + r() * 0.5; t.skin = [s * 1.004, s, s * (0.985 + r() * 0.03)]; t.scalp = [h, h * (0.97 + r() * 0.04), h * (0.94 + r() * 0.08)]; } else if (l.wear.scalp) t.scalp = tint(l, 'hair', l.wear.scalp);
  const of = (k) => (M[k] && w[k]) || null, shown = (k) => { const m = M[k === 'scalp' ? 'hair' : k]; return m && hex(lin(m).map((v, i) => v * (t[k]?.[i] ?? 1))); }, rows = [[shown('skin') || '#b0866c'], [shown('scalp') || '#1a1513'], [of('coat') || of('top') || '#2a2c31'], [of('bottom') || '#1d1f23'], [of('shoe') || '#1a1513'], [l.shoes === 'sneaker' ? '#dcdbd5' : '#0e0d0d'], [of('hat') || of('scarf') || '#17181b'], [of('coat') ? of('top') || '#d8dbdd' : of('top') || '#d8dbdd']];
  rows.bag = [of('bag') || '#1b1715']; rows.face = new Array(20).fill(0); rows.face[8] = l.old ? 0.8 : l.wear ? 0.15 : r() * 0.3; rows.face[15] = l.glasses ? 1 : 0; rows.tint = t; rows.seed = l.wear ? 0.37 : r(); return rows;
}
const apart = (a, b) => { const v = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), p = v(a), q = v(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); };
/** n sets of colours for one look, as unlike each other as the season allows. */
export function wardrobe(l, n, r) {
  const out = []; for (let i = 0; i < n; i++) { let best = null, far = -1; for (let k = 0; k < 7; k++) { const c = colours(l, r); let d = 1e9; for (const o of out) d = Math.min(d, Math.min(60, apart(c[2][0], o[2][0])) * 2 + Math.min(40, apart(c[3][0], o[3][0])) + Math.min(30, apart(c[1][0], o[1][0])) + Math.min(40, apart(c[6][0], o[6][0])) + Math.min(30, apart(c.bag[0], o.bag[0]))); if (k && d <= far) continue; far = d; best = c; if (!out.length) break; } out.push(best); } return out;
}
const warmth = (l) => ({ tee: 0, shirt: 0, blouse: 0, dress: 0, sweater: 1, blazer: 1, vest: 1, hoodie: 2, jacket: 3, bomber: 3 })[l.top] ?? 4; // coats, parkas and quilted jackets stay at home from May to September, however few bodies there are
export const season = (month) => (WINTER.includes(month) ? 'w' : MILD.includes(month) ? 'm' : 's');
const crowds = new Map();
const PARTS = /^(vendor|doorman|santa|crossing|music)$/;
/** Everybody who can be met in a month (0 to 11), always in the same order: first those who are simply about, then people on duty and the eight of the story, who are only there when somebody asks for them. */
export function crowd(month) { let L = crowds.get(month); if (!L) { const s = season(month); L = LOOKS.filter((l) => l.share > 0 && !l.duty && l.season.includes(s)).map((l) => ({ ...l })); if (L.length < 6) for (const l of [...LOOKS].sort((a, b) => warmth(a) - warmth(b))) if (l.share > 0 && !l.duty && L.length < 8 && (s === 'w' || warmth(l) < 4) && !L.some((o) => o.id === l.id)) L.push({ ...l }); crowds.set(month, (L = L.concat(DUTY, crew(month), LOOKS.filter((l) => PARTS.test(l.duty) && l.season.includes(s))))); } return L; }
/** People with a part in the street: the man at the cart in his apron, the doorman in his livery, a Santa on the square. They come when somebody asks for them, in the months their clothes are for. */
export const part = (duty, month, other = null) => (duty && crowd(month).some((l) => l.duty === duty) ? Object.assign((l) => l.duty === duty, { duty }) : other);
/** Every look there is, for tests and trials. */
export const ALL = () => LOOKS;

// ---------------------------------------------------------------- who goes where: own estimates. How many more than elsewhere of each kind of people
const AT = [[-73.9855, 40.7580, 430, { tour: 3.4, young: 1.3, home: 0.6, old: 0.5 }], [-73.9800, 40.7590, 420, { tour: 2.4, office: 1.6, rich: 1.4 }], [-73.9772, 40.7527, 420, { office: 2.4, tour: 1.4, home: 0.7 }], [-73.9740, 40.7635, 420, { rich: 2.6, tour: 2, office: 1.3, home: 0.6 }], [-73.9857, 40.7484, 380, { office: 1.6, tour: 1.8 }], [-74.0105, 40.7070, 480, { office: 2.8, tour: 1.5, home: 0.5 }], [-74.0120, 40.7120, 380, { office: 2, tour: 2 }],
  [-73.9973, 40.7308, 520, { young: 2.8, tour: 1.2, office: 0.7 }], [-73.9985, 40.7235, 420, { rich: 1.6, young: 1.8, tour: 1.8 }], [-73.9870, 40.7270, 480, { young: 2.2, home: 1.2, office: 0.6 }], [-73.9875, 40.7205, 420, { young: 2.4, home: 1.2, office: 0.6 }], [-73.9630, 40.7780, 700, { rich: 2, old: 1.8, home: 1.2, tour: 0.8 }], [-73.9760, 40.7850, 700, { home: 1.8, old: 1.6, rich: 1.2 }], [-73.9637, 40.8075, 420, { young: 2.6, home: 1.2 }],
  [-73.9490, 40.8090, 700, { home: 1.9, young: 1.4, office: 0.6, tour: 0.6 }], [-73.9685, 40.7850, 600, { sport: 3, home: 1.5, tour: 1.4, office: 0.4 }], [-73.9730, 40.7720, 500, { sport: 2.2, tour: 2.2, rich: 1.2 }], [-73.9573, 40.7175, 600, { young: 2.6, home: 1.2, office: 0.5 }], [-73.9845, 40.6910, 420, { office: 1.4, young: 1.4, home: 1.4 }], [-73.9969, 40.7061, 420, { tour: 3, sport: 1.6 }]].map(([lng, lat, r, k]) => [...toLocal(lng, lat), r, k]);
const HOUR = { office: (h) => (h > 6.5 && h < 19.5 ? 1.35 : h < 23 && h > 6 ? 0.6 : 0.2), young: (h) => (h > 20 || h < 4 ? 1.9 : 1), tour: (h) => (h > 9 && h < 23.5 ? 1.2 : 0.3), old: (h) => (h > 7 && h < 19 ? 1.2 : 0.3), rich: () => 1, home: (h) => (h < 6 ? 0.7 : 1.1), sport: (h) => (h > 6 && h < 20 ? 0.8 : 0.3), work: (h) => (h > 5 && h < 17 ? 1 : 0.15), faith: (h) => (h > 6 && h < 22 ? 1 : 0.4) };
/** How likely somebody with this look is to come by at (x, y) at an hour. */
export function likely(l, x, y, h) { if (!(l.share > 0) || l.duty) return 0; const K = (l.kind || 'home').split(' '); let w = 0; for (const k of K) { let f = HOUR[k]?.(h) ?? 1; for (const [ax, ay, r, m] of AT) { const d = Math.hypot(x - ax, y - ay); if (d < r * 1.5) f *= 1 + ((m[k] ?? 1) - 1) * Math.max(0, Math.min(1, (r * 1.5 - d) / (r * 0.6))); } w += f; } return (l.share * w) / K.length; }
/** Draws n numbers of looks for a place: nobody with the face of another one, about as many women as men. keep: numbers that stay; not: faces that must not come. */
export function rota(L, n, { x = 0, y = 0, hour = 13 } = {}, r = Math.random, keep = [], not = []) {
  const out = [...keep], face = new Set([...out.map((i) => L[i].base || L[i].id), ...not]); let women = out.filter((i) => L[i].female).length; const W = L.map((l) => likely(l, x, y, hour)); while (out.length < n) {
    let sum = 0; const w = W.map((v, i) => { const l = L[i]; if (!v || face.has(l.base || l.id)) return 0; const more = l.female ? women - out.length / 2 : out.length / 2 - women; return v * (more > 1.4 ? 0.12 : more > 0.6 ? 0.5 : 1); }); for (const v of w) sum += v; if (!sum) break; let q = r() * sum, i = 0; while (i < w.length - 1 && (q -= w[i]) >= 0) i++; if (!w[i]) i = w.findIndex((v) => v > 0); out.push(i); face.add(L[i].base || L[i].id); if (L[i].female) women++; } return out;
}

// ---------------------------------------------------------------- you
const find = (...ids) => { for (const id of ids) { const l = LOOKS.find((q) => q.id === id); if (l) return l; } return LOOKS[0]; }, plainly = ({ id, file, build, base, mean, plain, kind, season: s, share, kb, tint: t, ...l }) => l; // what wear.js may change
const be = (name, l, wear = {}) => { const one = { ...l, wear }, cols = colours(one, () => 0.5); return { name, look: { ...plainly(l) }, cols, body: l }; };
/** The people you can be. */
export const YOU = [
  be('Jacket', find('you-jacket-m', 'm-leather-hoodie', 'm-jacket', 'Male_Adult_07')), be('Coat', find('you-coat-f', 'f-belted-camel')), be('Parka', find('you-parka-m', 'Male_Adult_20', 'm-duck')), be('Puffer', find('you-puffer-f', 'f-puffer-orange')), be('Overcoat', find('you-coat-m', 'm-camel', 'm-overcoat-charcoal', 'Business_Male_01', 'Male_Adult_07')), be('T-shirt', find('you-summer-f', 'Female_Adult_17', 'Female_Adult_01')),
];
const NEAR = { coat: ['coat', 'parka'], parka: ['parka', 'coat'], puffer: ['puffer', 'parka', 'jacket'], jacket: ['jacket', 'hoodie', 'blazer'], hoodie: ['hoodie', 'sweater', 'jacket'], tee: ['tee', 'shirt', 'sweater'], shirt: ['shirt', 'blazer', 'tee'], blazer: ['blazer', 'jacket'], sweater: ['sweater', 'hoodie'] };
/** What has to be drawn for one of YOU in what he has on now: the file of his head, the file of a body in such clothes (his own if he has not changed), and what each is multiplied with. */
export function dressed(Y) {
  const L = Y.look, own = Y.body, was = plainly(own), C = Y.cols, same = L.top === was.top && !!L.scarf === !!was.scarf && (L.bag || '') === (was.bag || ''); let body = own; if (!same) {
    const want = NEAR[L.top] || [L.top]; let best = -1e9; for (const l of LOOKS) { if (l.build !== own.build || l.hood === 2 || (l.duty && l !== own)) continue; const t = want.indexOf(l.top); if (t < 0) continue; const s = -t * 8 + (!!l.scarf === !!L.scarf ? 3 : l.scarf ? -3 : -2) + ((l.bag || '') === (L.bag || '') ? 4 : l.bag ? -5 : -3) + (l.bottom === L.bottom ? 1 : 0) + (l.hat ? 0 : 0.5) + (l === own ? 2 : 0); if (s > best) { best = s; body = l; } }
  }
  const t = {}, over = body.mean?.coat ? 'coat' : 'top', put = (k, c) => { if (c && body.mean?.[k] && c !== body.mean[k]) t[k] = tint(body, k, c); }; put(over, C[2]?.[0]); if (L.scarf) put('scarf', C[6]?.[0]); if (L.bag) put('bag', C.bag?.[0]); if (body !== own) t.skin = tint(body, 'skin', own.mean?.skin); if (body === own) Object.assign(t, Object.fromEntries(Object.entries(C.tint || {}).filter(([k]) => !t[k] && k !== over)));
  return { head: own.file, body: body.file, base: own.base, build: own.build, tint: t, own: C.tint || {}, hat: !!L.hat && L.hat !== was.hat, bare: !!body.hat && (body !== own || L.hat !== was.hat), cloth: body.cloth }; // hat: one of play/goods/wear.js sits on the hair; bare: the hat of the body stays at home
}
