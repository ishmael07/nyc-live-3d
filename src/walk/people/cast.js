// Who is out on the streets: meshes (body and clothes) and, for each, sets of colours. The season decides what people wear.
// A colour that stands twice in a list is worn twice as often: a New York winter is black, charcoal, navy, camel and olive, with now and then something bright.
import { uniform } from '../play/law/uniform.js';
const SKIN = ['#dcbfae', '#cfab96', '#c0967e', '#ab8069', '#8e6752', '#715040', '#573c2e', '#412d24'], HAIR = ['#0d0b0a', '#15110f', '#241b16', '#382a22', '#4c3b30', '#6e5b48', '#93836b', '#6f6c68', '#9c9995'];
const DENIM = ['#2c3b52', '#25344a', '#1f2a3b', '#46597a', '#1c212b', '#15171b', '#15171b', '#5d7390'], DARK = ['#16171a', '#16171a', '#1d1f23', '#24262b', '#2b2c30', '#35302b', '#232836', '#3b3a36'];
const COAT = ['#141518', '#141518', '#17181b', '#1c2230', '#2c2f35', '#3a3c41', '#8d6d49', '#a07b52', '#4a4038', '#6a675f', '#232a22', '#43232a'], PUFF = ['#0f1012', '#0f1012', '#121316', '#15171b', '#191f2c', '#1d2638', '#2c3027', '#3a4031', '#34363b', '#54483a', '#4a2024', '#a89f8e'], PARKA = ['#121315', '#17181b', '#1b202b', '#343829', '#40442f', '#2c2e32', '#5a4d38'], JACK = ['#141518', '#1a1b1f', '#1d2330', '#26282d', '#34363b', '#3d4133', '#4c3a2a', '#2f3f55', '#6b5a43'];
const HOOD = ['#17181b', '#17181b', '#1f2126', '#6b7075', '#8b8f92', '#232c3d', '#3a4236', '#4c2529', '#a49c8b', '#c4beb2'], TEE = ['#e4e4e0', '#dcdcd6', '#17181b', '#17181b', '#2a2d33', '#6d7378', '#33445c', '#5d6b53', '#8a3a2d', '#b79a55', '#8fa3b0'], SHIRT = ['#e0e3e6', '#d8dbdd', '#a9bccf', '#b9c7d3', '#5f6f86', '#2b3140', '#7a3a35', '#3d4f41', '#c9bda6'];
const SCARF = ['#17181b', '#2a2c31', '#4a4c50', '#7d7a73', '#9a8c75', '#b9ad98', '#252d40', '#5a2327', '#7c2f2c', '#33433a'], KNIT = ['#121315', '#121315', '#1b1d21', '#34363b', '#5d5f62', '#1d2536', '#3b4032', '#57262a', '#8a6b3a', '#b8b2a5'], CAP = ['#121315', '#121315', '#1a2234', '#2b2d31', '#3d4133', '#6e6452', '#c9c5ba', '#5a2226'];
const PACK = ['#111214', '#111214', '#16181c', '#1c2230', '#2a2d32', '#33392c', '#4a4c50', '#50352a'], BAG = ['#121111', '#121111', '#1b1715', '#3d2618', '#5b3a24', '#7c5534', '#4a2327', '#b5a78c', '#2a2f2a'], SHOE = ['#dddcd6', '#d6d5cf', '#c9c7c0', '#131315', '#131315', '#1a1a1c', '#6f7275', '#8d8878', '#2a3348', '#5d2a28'], BOOT = ['#120f0e', '#120f0e', '#1a1513', '#2c1c13', '#4a3020', '#6d4a2b'], TROU = ['#1d1f23', '#26282d', '#6b6250', '#8a7d64', '#33363b', '#232a38'];
const VEIL = ['#23262d', '#6d5d50', '#8f7f70', '#4b2c36', '#bfb4a5', '#30484a', '#39405c'];
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];
/** What makes a face somebody's own, 20 numbers around 0 (see morph() in skin.js): jaw, nose width, nose length, lips | cheeks, brow, eyes, head width | age 0..1, freckles, beard (0 shaved, 1 stubble, 2 short, 3 full), redness | colour of the eyes 0..1, thick brows, lipstick, glasses (0, 1, 2) | tilt of the eyes, crookedness, chin, length */
export function faceOf(l, s, r, o = {}) {
  const g = () => (r() + r() + r()) * 2 / 3 - 1, F = !!l.female, dark = s / 7, age = o.age ?? (r() < 0.6 ? r() * 0.2 : r() * 0.55), b = o.beard ?? (F ? 0 : [0, 1, 2, 3][Math.floor(r() ** 1.3 * 4)]), eye = s > 3 ? r() * 0.4 : s > 1 ? r() * 0.7 : r();
  const f = [g() * 1.1 - (F ? 0.35 : 0), g() * 0.9 + (dark - 0.35) * 1.3 - (F ? 0.3 : 0), g() * 1.1 - (F ? 0.35 : 0), g() * 0.8 + (dark - 0.3) * 1.1 + (F ? 0.25 : 0), g() * 1.1 + (l.wide ? 1 : 0), g() * 0.8 + (F ? -0.8 : 0.1), g() * 0.9 + (F ? 0.4 : 0), g() * 0.9, age, s < 3 && r() < 0.18 ? 0.25 + r() * 0.5 : 0, b, s < 4 ? r() * 0.8 : 0.1, eye, r() * (F ? 0.7 : 1), F && r() < 0.55 ? 0.3 + r() * 0.6 : 0, r() < 0.2 ? 1 + Math.floor(r() * 2) : 0, g(), (r() < 0.5 ? -1 : 1) * (0.3 + 0.6 * r()), g() - (F ? 0.4 : 0), g() - (F ? 0.2 : 0)];
  return o.set ? f.map((v, i) => o.set[i] ?? v) : f;
}
/** rows of colours for a look: skin, hair, top, bottom, shoe, sole, what sits on head or neck, shirt; rows.bag, rows.face. The second number is the kind of cloth, see garment() and paint() in skin.js:
 * tops 0 T-shirt, 1 sweatshirt, 2 checked shirt, 4 wool coat, 5 down, 6 jacket, 7 open jacket, 8 shirt, 9 parka, 10 open coat; legs 1 denim, 2 leggings, 4 sweatpants; 3 is leather everywhere; bags 0 leather, 1 canvas */
export function colours(l, r) {
  const [lo, hi] = l.skin || [0, 7], s = Math.min(hi, lo + Math.floor(r() ** 0.95 * (hi - lo + 1))), old = l.old ?? r() < 0.13, hair = old ? HAIR[r() < 0.5 ? 7 : 8] : s > 3 ? HAIR[Math.floor(r() * 3)] : pick(HAIR.slice(0, 7), r), k = l.female ? 1 : [0, 2, 2, 4][Math.floor(r() * 4)], t = l.top, low = l.bottom;
  const top = t === 'coat' ? [pick(COAT, r), l.open ? 10 : 4] : t === 'puffer' ? [pick(PUFF, r), 5] : t === 'parka' ? [pick(PARKA, r), 9] : t === 'hoodie' ? [pick(HOOD, r), 1] : t === 'jacket' ? [pick(JACK, r), l.open ? 7 : 6] : t === 'shirt' ? [pick(SHIRT, r), r() < 0.3 ? 2 : 8] : [pick(TEE, r), 0];
  const rows = [[SKIN[s], k], [hair], top, low === 'jeans' || (low === 'shorts' && r() < 0.4) ? [pick(DENIM, r), 1] : low === 'leggings' ? [r() < 0.8 ? '#121315' : '#2a2c31', 2] : low === 'sweat' ? [pick(HOOD.slice(0, 6), r), 4] : [r() < 0.7 ? pick(DARK, r) : pick(TROU, r)], l.shoes === 'sneaker' ? [pick(SHOE, r)] : [l.shoes === 'dress' ? BOOT[Math.floor(r() * 4)] : pick(BOOT, r), 3], [l.shoes === 'sneaker' ? (r() < 0.75 ? '#dcdbd5' : '#1a1a1b') : '#0e0d0d'],
    [l.hat === 'hijab' ? pick(VEIL, r) : l.scarf ? pick(SCARF, r) : l.hat === 'cap' ? pick(CAP, r) : l.phones ? '#131314' : pick(KNIT, r)], [pick(low === 'skirt' ? ['#16171a'] : l.hood ? HOOD : ['#e2e0da', '#c9ced6', '#17181b', '#17181b', '#2a2d33', '#4c2529', '#8f8778'], r)]];
  rows.bag = l.bag === 'tote' ? [pick(BAG, r), r() < 0.35 ? 1 : 0] : [pick(PACK, r), 1];
  rows.face = faceOf(l, s, r, { beard: k === 4 ? 3 : k === 2 ? 1 + Math.floor(r() * 2) : 0, age: old ? 0.6 + r() * 0.4 : undefined }); return l.own ? l.own(rows) : l.duty ? uniform(l, rows) : rows;
}
const apart = (a, b) => { const v = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), p = v(a), q = v(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); };
/** n sets of colours for one look, as unlike each other as the season allows. */
export function wardrobe(l, n, r) {
  const out = []; for (let i = 0; i < n; i++) { let best = null, far = -1; for (let k = 0; k < 7; k++) { const c = colours(l, r); let d = 1e9; for (const o of out) d = Math.min(d, Math.min(60, apart(c[2][0], o[2][0])) * 2 + Math.min(60, apart(c[0][0], o[0][0])) + Math.min(50, apart(c[1][0], o[1][0])) + Math.min(40, apart(c[3][0], o[3][0])) + (c[6][0] !== o[6][0] ? 15 : 0)); if (k && d <= far) continue; far = d; best = c; if (!out.length) break; } out.push(best); } return out;
}
const M = (top, bottom, shoes, hair, o = {}) => ({ top, bottom, shoes, hair, ...o }), F = (top, bottom, shoes, hair, o = {}) => ({ female: 1, top, bottom, shoes, hair, ...o });
// every place has one or more looks; which one is out today is drawn once per visit. skin: from which to which tone a cut is common. The phone takes the first eight
const COLD = [
  [M('jacket', 'jeans', 'sneaker', 'short', { open: 1, hood: 1 }), M('jacket', 'jeans', 'boot', 'swept', { open: 1, hood: 1, skin: [0, 4] })],
  [F('coat', 'leggings', 'boot', 'long', { bag: 'tote', scarf: 1, leather: 1, skin: [0, 5] })],
  [M('puffer', 'slacks', 'boot', null, { hat: 'beanie' })],
  [F('puffer', 'leggings', 'boot', 'braids', { long: 1, bag: 'tote', skin: [4, 7] }), F('puffer', 'jeans', 'boot', 'long', { long: 1, bag: 'tote', skin: [0, 5] })],
  [M('coat', 'slacks', 'dress', 'crop', { scarf: 1 }), M('coat', 'slacks', 'dress', 'swept', { scarf: 1, skin: [0, 4] })],
  [F('jacket', 'jeans', 'boot', 'bob', { bag: 'tote', leather: 1, skin: [0, 4] })],
  [M('hoodie', 'sweat', 'sneaker', 'afro', { bag: 'backpack', skin: [4, 7] }), M('hoodie', 'sweat', 'sneaker', 'curly', { bag: 'backpack' })],
  [F('coat', 'slacks', 'boot', null, { hat: 'hijab', skin: [1, 6] }), F('parka', 'leggings', 'boot', 'long', { hat: 'beanie', skin: [0, 5] })],
  [M('parka', 'jeans', 'boot', 'crop', { hat: 'cap', wide: 1 })],
  [F('puffer', 'jeans', 'sneaker', 'bun', { bag: 'backpack' }), F('puffer', 'jeans', 'sneaker', 'braids', { bag: 'backpack', skin: [4, 7] })],
  [M('puffer', 'sweat', 'sneaker', 'cornrows', { phones: 1, skin: [4, 7] }), M('puffer', 'jeans', 'sneaker', 'short', { phones: 1 })],
  [F('coat', 'jeans', 'sneaker', 'tail', { open: 1, loose: 1, bag: 'tote' }), F('coat', 'slacks', 'boot', 'bob', { open: 1, loose: 1, skin: [0, 4] })],
  [M('coat', 'jeans', 'boot', 'bald', { open: 1, old: true }), M('jacket', 'slacks', 'dress', 'crop', { wide: 1, old: true, hat: 'cap' })],
  [F('parka', 'jeans', 'boot', null, { hat: 'beanie', scarf: 1 }), F('coat', 'slacks', 'boot', 'bob', { old: true, scarf: 1, skin: [0, 4] })],
  [M('parka', 'jeans', 'sneaker', 'curly', { bag: 'backpack' }), M('parka', 'slacks', 'boot', null, { hat: 'beanie', bag: 'backpack' })],
  [F('hoodie', 'sweat', 'sneaker', 'tail', { phones: 1 }), F('jacket', 'jeans', 'sneaker', 'afro', { open: 1, hood: 1, loose: 1, skin: [4, 7] })],
];
const WARM = [
  [M('tee', 'jeans', 'sneaker', 'short'), M('tee', 'jeans', 'sneaker', 'swept', { skin: [0, 4] })],
  [F('shirt', 'skirt', 'dress', 'long', { bag: 'tote', leather: 1, skin: [0, 5] })],
  [M('shirt', 'slacks', 'dress', 'crop')],
  [F('tee', 'jeans', 'sneaker', 'braids', { bag: 'backpack', neckline: 1, skin: [4, 7] }), F('tee', 'jeans', 'sneaker', 'bun', { bag: 'backpack', neckline: 1 })],
  [M('tee', 'shorts', 'sneaker', null, { hat: 'cap' })],
  [F('tee', 'shorts', 'sneaker', 'tail', { neckline: 1 })],
  [M('hoodie', 'jeans', 'sneaker', 'afro', { bag: 'backpack', skin: [4, 7] }), M('hoodie', 'jeans', 'sneaker', 'curly', { bag: 'backpack' })],
  [F('shirt', 'slacks', 'dress', null, { hat: 'hijab', bag: 'tote', skin: [1, 6] }), F('shirt', 'slacks', 'dress', 'bob', { bag: 'tote', skin: [0, 4] })],
  [M('shirt', 'shorts', 'sneaker', 'bald', { wide: 1 }), M('tee', 'shorts', 'sneaker', 'cornrows', { wide: 1, skin: [4, 7] })],
  [F('tee', 'leggings', 'sneaker', 'bob', { neckline: 1, skin: [0, 4] }), F('tee', 'leggings', 'sneaker', 'tail', { neckline: 1, phones: 1 })],
  [M('tee', 'sweat', 'sneaker', 'cornrows', { phones: 1, skin: [4, 7] }), M('tee', 'jeans', 'sneaker', 'curly', { phones: 1 })],
  [F('shirt', 'jeans', 'sneaker', 'tail', { loose: 1, bag: 'tote' })],
  [M('shirt', 'slacks', 'dress', 'bald', { old: true }), M('shirt', 'slacks', 'sneaker', 'crop', { old: true, wide: 1, hat: 'cap' })],
  [F('shirt', 'slacks', 'dress', 'bob', { old: true, loose: 1, bag: 'tote', skin: [0, 4] })],
  [M('tee', 'shorts', 'sneaker', 'curly', { bag: 'backpack' }), M('shirt', 'jeans', 'sneaker', 'short', { bag: 'backpack' })],
  [F('tee', 'skirt', 'sneaker', 'afro', { neckline: 1, skin: [4, 7] }), F('tee', 'skirt', 'sneaker', 'long', { neckline: 1, skin: [0, 5] })],
];
/** Who is out in a month (0 to 11): sixteen looks, the first eight already mixed. r: 0..1, for the draw. */
export function crowd(month, r = Math.random) {
  const cold = COLD.map((p) => pick(p, r)), warm = WARM.map((p) => pick(p, r)); if (month >= 4 && month <= 8) return warm; if (month !== 3 && month !== 9) return cold;
  return cold.map((l, i) => (i % 2 ? l : { ...warm[i], ...(warm[i].top === 'tee' ? { top: 'hoodie' } : {}), neckline: 0 }));
}
/** Every look there is, for tests and trials. */
export const ALL = () => [...COLD.flat(), ...WARM.flat()];
/** The people you can be. */
export const YOU = [
  { name: 'Jacket', look: M('jacket', 'jeans', 'sneaker', 'swept', { open: 1, beard: 0, glasses: 0 }), cols: [['#c0967e', 2], ['#1d1613'], ['#1c1e22', 7], ['#2c3b52', 1], ['#d8d7d1'], ['#e4e3dd'], ['#2a2a2a'], ['#b9bab6']] },
  { name: 'Coat', look: F('coat', 'leggings', 'boot', 'long', { scarf: 1, glasses: 0 }), cols: [['#d2ae9b', 1], ['#3a2a21'], ['#9a774f', 4], ['#16171a', 2], ['#1d1513', 3], ['#121010'], ['#5a2327'], ['#e2ded6']] },
  { name: 'Hoodie', look: M('hoodie', 'jeans', 'sneaker', 'curly', { bag: 'backpack', beard: 0, glasses: 0 }), cols: [['#6f4d3d', 0], ['#0d0b0a'], ['#4d574b', 1], ['#1c212b', 1], ['#d6d5cf'], ['#e4e3dd'], ['#1a1b1e'], ['#cccccc']] },
  { name: 'Puffer', look: F('puffer', 'jeans', 'sneaker', 'bun', { glasses: 0 }), cols: [['#8e6752', 1], ['#13100e'], ['#1d2638', 5], ['#25344a', 1], ['#d8d7d1'], ['#e8e7e2'], ['#333333'], ['#cccccc']] },
  { name: 'Suit', look: M('coat', 'slacks', 'dress', 'crop', { scarf: 1 }), cols: [['#d9baa8', 4], ['#4a3829'], ['#1c2230', 4], ['#24262b'], ['#141212', 3], ['#0c0b0b'], ['#55585c'], ['#e6e4df']] },
  { name: 'T-shirt', look: F('tee', 'shorts', 'sneaker', 'tail', { neckline: 1, glasses: 0 }), cols: [['#ab8069', 1], ['#241b16'], ['#a33f2c', 0], ['#25344a', 1], ['#d8d7d1'], ['#f0efea'], ['#333333'], ['#cccccc']] },
];
[ // their faces, see faceOf(): jaw, nose width, nose length, lips | cheeks, brow, eyes, head width | age, freckles, beard, redness | colour of the eyes, thick brows, lipstick, glasses | tilt of the eyes, crookedness, chin, length
  [0.5, 0.1, 0.1, 0.1, -0.2, 0.5, 0.1, 0, 0.16, 0, 1, 0.2, 0.3, 0.9, 0, 0, 0.1, 0.5, 0.4, 0.1], [-0.5, -0.4, -0.3, 0.3, 0.2, -0.5, 0.5, -0.2, 0.08, 0.5, 0, 0.25, 0.74, 0.4, 0.45, 0, 0.4, -0.4, -0.2, -0.1],
  [0.2, 0.9, -0.1, 0.8, 0.1, 0.2, 0.2, 0.1, 0.1, 0, 1, 0, 0.12, 0.8, 0, 0, 0.3, 0.4, 0.1, 0.2], [-0.3, 0.4, -0.4, 0.7, 0.4, -0.3, 0.5, 0, 0.06, 0, 0, 0.1, 0.2, 0.6, 0.6, 0, 0.6, -0.5, -0.1, -0.2],
  [0.7, -0.3, 0.7, -0.5, -0.4, 0.7, -0.4, -0.1, 0.55, 0, 2, 0.6, 0.93, 0.6, 0, 1, -0.4, 0.6, 0.6, 0.4], [-0.1, 0, 0, 0.4, 0.1, -0.2, 0.3, 0.1, 0.12, 0.2, 0, 0.3, 0.45, 0.5, 0, 0, 0.2, 0.4, 0, 0]].forEach((f, i) => { YOU[i].cols.face = f; });
