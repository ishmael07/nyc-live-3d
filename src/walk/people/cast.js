// Who is out on the streets: meshes (body and clothes) and, for each, a few sets of colours. The season decides what people wear.
const SKIN = ['#dfbfac', '#d3ab93', '#c4977d', '#ae8067', '#91674f', '#734f3c', '#573a2d', '#402a21'], HAIR = ['#0d0b0a', '#15110f', '#241b16', '#382a22', '#543f31', '#80664c', '#ab9272', '#77736e', '#a9a6a1'];
const DENIM = ['#33465f', '#25344a', '#4c617b', '#1c212b', '#15171b'], DARK = ['#1b1d22', '#24262b', '#2f3136', '#3a3530', '#2b2f3b'], COAT = ['#1c1d21', '#a37f55', '#3b3f47', '#5a4a3c', '#20293a', '#6e6a62', '#4a2426'], PUFF = ['#17181b', '#23304a', '#4b5136', '#7a2a2a', '#c9a23a', '#d8d5cd', '#3b3f45'], HOOD = ['#6e7478', '#1e2024', '#31425c', '#5f6a5c', '#7c2f33', '#c9c4b8'], TEE = ['#e8e8e4', '#1d1f23', '#c7492e', '#3d5a80', '#6b7f5e', '#d9b64a'], BAG = ['#1a1b1e', '#5b3a26', '#33463d', '#8e2f2a', '#2c3a57', '#b39b74'], SHOE = ['#e2e2de', '#1b1b1d', '#7a7d80', '#9c2b2b', '#2c3a57'];
const VEIL = ['#23262d', '#6d5d50', '#8f7f70', '#4b2c36', '#bfb4a5', '#30484a', '#39405c'];
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];
/** What makes a face somebody's own, 20 numbers around 0 (see morph() in skin.js): jaw, nose width, nose length, lips | cheeks, brow, eyes, head width | age 0..1, freckles, beard (0 shaved, 1 stubble, 2 short, 3 full), redness | colour of the eyes 0..1, thick brows, lipstick, glasses (0, 1, 2) | tilt of the eyes, crookedness, chin, length */
export function faceOf(l, s, r, o = {}) {
  const g = () => (r() + r() + r()) * 2 / 3 - 1, F = !!l.female, dark = s / 7, age = o.age ?? (r() < 0.55 ? r() * 0.25 : r() * 0.9), b = o.beard ?? (F ? 0 : [0, 1, 2, 3][Math.floor(r() ** 1.3 * 4)]), eye = s > 3 ? r() * 0.4 : s > 1 ? r() * 0.7 : r();
  const f = [g() * 1.1 - (F ? 0.35 : 0), g() * 0.9 + (dark - 0.35) * 1.3 - (F ? 0.3 : 0), g() * 1.1 - (F ? 0.35 : 0), g() * 0.8 + (dark - 0.3) * 1.1 + (F ? 0.25 : 0), g() * 1.1 + (l.wide ? 1 : 0), g() * 0.8 + (F ? -0.8 : 0.1), g() * 0.9 + (F ? 0.4 : 0), g() * 0.9, age, s < 3 && r() < 0.25 ? 0.4 + r() * 0.6 : 0, b, s < 4 ? r() * 0.8 : 0.1, eye, r() * (F ? 0.7 : 1), F && r() < 0.55 ? 0.3 + r() * 0.6 : 0, r() < 0.2 ? 1 + Math.floor(r() * 2) : 0, g(), (r() < 0.5 ? -1 : 1) * (0.3 + 0.6 * r()), g() - (F ? 0.4 : 0), g() - (F ? 0.2 : 0)];
  return o.set ? f.map((v, i) => o.set[i] ?? v) : f;
}
/** rows of colours for a look: skin, hair, top, bottom, shoe, sole, extra, shirt */
export function colours(l, r) {
  const [lo, hi] = l.skin || [0, 7], s = Math.min(hi, lo + Math.floor(r() ** 0.95 * (hi - lo + 1))), hair = s > 3 ? (r() < 0.13 ? HAIR[7] : HAIR[Math.floor(r() * 3)]) : pick(HAIR, r), k = l.female ? 1 : [0, 2, 2, 4][Math.floor(r() * 4)], t = l.top, top = t === 'coat' ? [pick(COAT, r), 4] : t === 'puffer' || t === 'parka' ? [pick(PUFF, r), 6] : t === 'hoodie' ? [pick(HOOD, r), 1] : t === 'jacket' ? [pick(r() < 0.3 ? COAT : DARK, r), l.open ? 7 : 6] : t === 'shirt' ? [pick(['#e3e6ea', '#b9cadd', '#6f7f95', '#8d3b36', '#3f5746'], r), r() < 0.35 ? 2 : 8] : [pick(TEE, r), 0];
  const rows = [[SKIN[s], k], [hair], top, l.bottom === 'jeans' || (l.bottom === 'shorts' && r() < 0.4) ? [pick(DENIM, r), 1] : [pick(DARK, r)], l.shoes === 'sneaker' ? [pick(SHOE, r)] : [pick(['#141212', '#3a2417', '#1d1a19'], r), 3], [l.shoes === 'sneaker' ? '#dcdcd8' : '#0e0d0d'], [pick(l.hat === 'hijab' ? VEIL : BAG, r), l.hat === 'beanie' ? 1 : 0], [pick(l.bottom === 'skirt' ? ['#1b1c20'] : ['#e6e4df', '#c9ced6', '#1e2024', '#7a2f2c'], r)]];
  rows.face = faceOf(l, s, r, { beard: k === 4 ? 3 : k === 2 ? 1 + Math.floor(r() * 2) : 0, age: hair === '#77736e' || hair === '#a9a6a1' ? 0.6 + r() * 0.4 : undefined }); return rows;
}
const M = (top, bottom, shoes, hair, o = {}) => ({ top, bottom, shoes, hair, ...o }), F = (top, bottom, shoes, hair, o = {}) => ({ female: 1, top, bottom, shoes, hair, ...o });
// every place has one or more looks; which one is out today is drawn once per visit. skin: from which to which tone a cut is common
const COLD = [
  [M('jacket', 'jeans', 'sneaker', 'short', { open: 1 }), M('jacket', 'jeans', 'boot', 'swept', { open: 1, skin: [0, 4] })],
  [F('coat', 'leggings', 'boot', 'long', { bag: 'tote', scarf: 1, skin: [0, 5] })],
  [M('puffer', 'slacks', 'boot', null, { hat: 'beanie' })],
  [F('puffer', 'jeans', 'sneaker', 'braids', { bag: 'backpack', skin: [4, 7] }), F('puffer', 'jeans', 'sneaker', 'bun', { bag: 'backpack' })],
  [M('coat', 'slacks', 'dress', 'crop', { scarf: 1 }), M('coat', 'slacks', 'dress', 'swept', { scarf: 1, skin: [0, 4] }), M('coat', 'jeans', 'boot', 'bald', { scarf: 1 })],
  [F('jacket', 'jeans', 'boot', 'bob', { bag: 'tote', skin: [0, 4] })],
  [M('hoodie', 'sweat', 'sneaker', 'afro', { bag: 'backpack', skin: [4, 7] }), M('hoodie', 'sweat', 'sneaker', 'curly', { bag: 'backpack' })],
  [F('coat', 'slacks', 'boot', null, { hat: 'hijab', skin: [1, 6] }), F('parka', 'leggings', 'boot', 'long', { hat: 'beanie', skin: [0, 5] })],
  [M('parka', 'jeans', 'boot', 'crop', { hat: 'cap', wide: 1 })],
  [F('hoodie', 'leggings', 'sneaker', 'tail'), F('hoodie', 'jeans', 'sneaker', 'afro', { skin: [4, 7] })],
];
const WARM = [
  [M('tee', 'jeans', 'sneaker', 'short'), M('tee', 'jeans', 'sneaker', 'swept', { skin: [0, 4] })],
  [F('shirt', 'skirt', 'dress', 'long', { bag: 'tote', skin: [0, 5] })],
  [M('shirt', 'slacks', 'dress', 'crop')],
  [F('tee', 'jeans', 'sneaker', 'braids', { bag: 'backpack', neckline: 1, skin: [4, 7] }), F('tee', 'jeans', 'sneaker', 'bun', { bag: 'backpack', neckline: 1 })],
  [M('tee', 'shorts', 'sneaker', null, { hat: 'cap' })],
  [F('tee', 'shorts', 'sneaker', 'tail', { neckline: 1 })],
  [M('hoodie', 'jeans', 'sneaker', 'afro', { bag: 'backpack', skin: [4, 7] }), M('hoodie', 'jeans', 'sneaker', 'curly', { bag: 'backpack' })],
  [F('shirt', 'slacks', 'dress', null, { hat: 'hijab', bag: 'tote', skin: [1, 6] }), F('shirt', 'slacks', 'dress', 'bob', { bag: 'tote', skin: [0, 4] })],
  [M('shirt', 'shorts', 'sneaker', 'bald', { wide: 1 }), M('tee', 'shorts', 'sneaker', 'cornrows', { wide: 1, skin: [4, 7] })],
  [F('tee', 'leggings', 'sneaker', 'bob', { neckline: 1, skin: [0, 4] }), F('tee', 'leggings', 'sneaker', 'tail', { neckline: 1 })],
];
/** Who is out in a month (0 to 11): ten looks. r: 0..1, for the draw. */
export function crowd(month, r = Math.random) {
  const cold = COLD.map((p) => pick(p, r)), warm = WARM.map((p) => pick(p, r)); if (month >= 4 && month <= 8) return warm; if (month !== 3 && month !== 9) return cold;
  return cold.map((l, i) => (i % 2 ? l : { ...warm[i], ...(warm[i].top === 'tee' ? { top: 'hoodie' } : {}), neckline: 0 }));
}
/** Every look there is, for tests and trials. */
export const ALL = () => [...COLD.flat(), ...WARM.flat()];
/** The people you can be. */
export const YOU = [
  { name: 'Jacket', look: M('jacket', 'jeans', 'sneaker', 'swept', { open: 1, beard: 0, glasses: 0 }), cols: [['#c4977d', 2], ['#1d1613'], ['#26282d', 7], ['#33465f', 1], ['#dcdcd8'], ['#eeeeea'], ['#333333'], ['#cfd0ce']] },
  { name: 'Coat', look: F('coat', 'leggings', 'boot', 'long', { scarf: 1, glasses: 0 }), cols: [['#d6b09a', 1], ['#3a2a21'], ['#a37f55', 4], ['#1b1c20'], ['#1d1513', 3], ['#121010'], ['#7c2f33'], ['#e2ded6']] },
  { name: 'Hoodie', look: M('hoodie', 'jeans', 'sneaker', 'curly', { bag: 'backpack', beard: 0, glasses: 0 }), cols: [['#6f4b39', 0], ['#0d0b0a'], ['#5f6a5c', 1], ['#1c212b', 1], ['#9c2b2b'], ['#e8e8e4'], ['#1a1b1e'], ['#cccccc']] },
  { name: 'Puffer', look: F('puffer', 'jeans', 'sneaker', 'bun', { glasses: 0 }), cols: [['#91674f', 1], ['#13100e'], ['#23304a', 6], ['#25344a', 1], ['#e2e2de'], ['#f0f0ee'], ['#333333'], ['#cccccc']] },
  { name: 'Suit', look: M('coat', 'slacks', 'dress', 'crop', { scarf: 1 }), cols: [['#dcbaa6', 4], ['#4a3829'], ['#20293a', 4], ['#24262b'], ['#141212', 3], ['#0c0b0b'], ['#6e7478'], ['#e6e4df']] },
  { name: 'T-shirt', look: F('tee', 'shorts', 'sneaker', 'tail', { neckline: 1, glasses: 0 }), cols: [['#b0846a', 1], ['#241b16'], ['#c7492e', 0], ['#25344a', 1], ['#e2e2de'], ['#f2f2f0'], ['#333333'], ['#cccccc']] },
];
[ // their faces, see faceOf(): jaw, nose width, nose length, lips | cheeks, brow, eyes, head width | age, freckles, beard, redness | colour of the eyes, thick brows, lipstick, glasses | tilt of the eyes, crookedness, chin, length
  [0.5, 0.1, 0.1, 0.1, -0.2, 0.5, 0.1, 0, 0.16, 0, 1, 0.2, 0.3, 0.9, 0, 0, 0.1, 0.5, 0.4, 0.1], [-0.5, -0.4, -0.3, 0.3, 0.2, -0.5, 0.5, -0.2, 0.08, 0.5, 0, 0.25, 0.74, 0.4, 0.45, 0, 0.4, -0.4, -0.2, -0.1],
  [0.2, 0.9, -0.1, 0.8, 0.1, 0.2, 0.2, 0.1, 0.1, 0, 1, 0, 0.12, 0.8, 0, 0, 0.3, 0.4, 0.1, 0.2], [-0.3, 0.4, -0.4, 0.7, 0.4, -0.3, 0.5, 0, 0.06, 0, 0, 0.1, 0.2, 0.6, 0.6, 0, 0.6, -0.5, -0.1, -0.2],
  [0.7, -0.3, 0.7, -0.5, -0.4, 0.7, -0.4, -0.1, 0.55, 0, 2, 0.6, 0.93, 0.6, 0, 1, -0.4, 0.6, 0.6, 0.4], [-0.1, 0, 0, 0.4, 0.1, -0.2, 0.3, 0.1, 0.12, 0.2, 0, 0.3, 0.45, 0.5, 0, 0, 0.2, 0.4, 0, 0]].forEach((f, i) => { YOU[i].cols.face = f; });
