// The kind of a house within its type, as the record names it (block `form`, scripts/solids/pack.py): a CAPE and a RANCH are both small brick houses to the grammar, but not to anybody who walks past them.
// grammar.js and walls.js ask here for the measures of a house. This file must not import them: the measures of the type come in as A.
/** Numbers of the forms in the record. 0 = nobody has said. */
export const FORM = { CAPE: 1, BUNG: 2, RANCH: 3, SIT: 4, NEWV: 5, FED: 6, TUD: 7, PWB: 8, PWD: 9, BOW: 10, SUN: 11, ENG: 12, FRR: 13, FSQ: 14, GAB: 15, COL: 16, HIGH: 17, SPLIT: 18, TEN: 20, CARR: 21, BANK: 22, STAGE: 23, MANS: 24, NAVE: 30, SPIRE: 31 };
/** The `bits` of the record: a garage, it lies under the house, the top storey is half a storey, a church with a tower, a street with wooden poles. */
export const BITS = { garage: 1, under: 2, half: 4, tower: 8, poles: 16 };
const NAME = Object.fromEntries(Object.entries(FORM).map(([k, v]) => [v, k]));
/** Number that everything a row shares is drawn from: the seed of the row, or the house's own where it stands alone. */
export const kinOf = (b) => (b.kin ? 9000000 + b.kin * 131 + (b.form || 0) : b.bin || 0);
const coin = (s) => { let h = Math.imul((s >>> 0) ^ 0x5bd1e995, 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x297a2d39) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** The door is at the far end of the front (x = its length). In a pair the two doors lie side by side at the wall they share, in a row two and two together, and free houses of one series are all alike. */
export function mirrored(b) {
  const d = (b.more >> 3) & 3; if (d === 1 || d === 3) return d === 3; // an entrance was seen or recorded there
  const n = b.rings?.[0] ? b.rings[0].length / 2 : 0, f = b.front ?? -1; if (!b.kinds || f < 0 || f >= n) return coin(kinOf(b) * 7 + 3) < 0.5; const next = (s) => { let i = f + s; for (let q = 0; q < n && b.kinds[(i + n) % n] === 3; q++) i += s; return b.kinds[(i + n) % n] === 1; }, l = next(-1), r = next(1);
  return l !== r ? r : l && b.num ? ((b.num % 100 >> 1) & 1) === 1 : coin(kinOf(b) * 7 + 3) < 0.5;
}
// Measures that differ from those of the type. `row` = widths of the windows from the door outwards: over the door a small one, beside it a wide group; 1.3 to 2.1 m is a pair of sashes, wider goes by `sash`. s: which of the two looks of a form this series has.
const PAIR = { w: 1.8, h: 1.35, sill: 0.86, reveal: 0.09 }, BRICK = { edge: 1.42, bay: 2.7, win: PAIR, row: [0.86, 1.8], sash: 6, unit: 6.1, door: 'end', cornice: undefined };
const SHAPE = {
  CAPE: () => ({ g: 2.65, t: 2.4, edge: 1.5, bay: 2.55, door: 'centre', win: { ...PAIR, w: 1.65 }, row: 3, wide: 1.65, slim: 0.92, sash: 6, parapet: 0 }),
  BUNG: () => ({ g: 2.7, t: 2.4, edge: 1.35, bay: 2.7, win: { ...PAIR, w: 1.65 }, row: [0.86, 1.65], sash: 6 }),
  RANCH: () => ({ g: 2.6, t: 2.5, edge: 1.5, bay: 2.6, door: 'centre', win: { ...PAIR, w: 2.15 }, row: 3, wide: 2.15, slim: 0.92, sash: 5 }),
  SIT: () => ({ g: 2.6, t: 2.6, edge: 1.45, bay: 2.6, win: { ...PAIR, w: 1.75 }, row: [0.86, 1.75], sash: 6, sleeve: false, ac: 0.2, balcony: 0, plinth: 0.2 }),
  NEWV: () => ({ g: 2.95, t: 2.85, edge: 1.5, bay: 2.8, door: 'centre', win: { w: 1.4, h: 1.55, sill: 0.75, reveal: 0.09 }, sash: 4, sleeve: false, ac: 0.18, balcony: 0 }),
  FED: () => ({ edge: 1.45, bay: 2.7, win: { ...PAIR, w: 1.75 }, row: [0.86, 1.75], sash: 4, balcony: 0 }),
  TUD: () => ({ ...BRICK, win: { ...PAIR, w: 1.7 }, row: [0.8, 1.7], parapet: 0.2 }),
  PWB: () => ({ ...BRICK, parapet: 0.12 }),
  PWD: () => ({ edge: 1.5, bay: 2.7, door: 'centre', win: { ...PAIR, w: 1.7 }, row: 3, wide: 1.7, slim: 0.92, sash: 6 }),
  SUN: (s) => (s ? { edge: 1.35, bay: 2.8, win: { w: 2.3, h: 1.6, sill: 0.72, reveal: 0.1 }, row: [0.92, 2.3], sash: 7, winTop: undefined } : {}),
  ENG: () => ({ ...BRICK, win: { ...PAIR, w: 1.65 }, row: [0.86, 1.65], parapet: 0.2 }),
  FRR: () => ({ edge: 0.98, bay: 1.9, win: { w: 0.86, h: 1.6, sill: 0.68, reveal: 0.07 }, cornice: { h: 0.62, out: 0.42, rep: 0.62, bracket: 0.1, dent: 0 }, above: 0.4 }),
  FSQ: () => ({ g: 2.95, t: 2.7, edge: 1.35, bay: 2.8, win: { w: 0.95, h: 1.55, sill: 0.72, reveal: 0.07 } }),
  GAB: (s) => (s ? { edge: 1.32, bay: 2.6, win: { ...PAIR, w: 1.6, h: 1.4 }, row: [0.82, 1.6], sash: 6 } : { edge: 1.25, bay: 2.5, win: { w: 0.92, h: 1.48, sill: 0.75, reveal: 0.07 } }),
  COL: () => ({ g: 2.75, t: 2.65, edge: 1.4, bay: 2.6, door: 'centre', win: { w: 0.98, h: 1.4, sill: 0.8, reveal: 0.07 } }),
  HIGH: () => ({ g: 2.55, t: 2.6, edge: 1.5, bay: 2.6, door: 'centre', win: { ...PAIR, w: 2.15, h: 1.3 }, row: 3, wide: 2.15, slim: 0.92, sash: 5, balcony: 0, sleeve: false, ac: 0.18, unit: undefined }),
  SPLIT: () => ({ g: 2.6, t: 2.5, edge: 1.5, bay: 2.6, door: 'centre', win: { ...PAIR, w: 1.9, h: 1.3 }, row: 3, wide: 1.9, slim: 0.92, sash: 6, balcony: 0, sleeve: false, ac: 0.18, unit: undefined }),
};
const THRIFTY = new Set([FORM.CAPE, FORM.RANCH, FORM.COL, FORM.HIGH, FORM.SPLIT, FORM.FSQ]), made = new WeakMap(); // lawns that lie open to the street
/** The shader draws the windows of a front as wide, narrow, wide ... from the left. Where the narrow one comes first it is told of one column more, a pitch to the left of the wall where nobody sees it: so far the wall is moved along. 0 = as it is. */
export const ahead = (A, o, L) => (A.form && A.rhythm?.length === 2 && A.rhythm[0] < A.rhythm[1] && o.pitch > 0 && o.unit > L - 0.1 ? o.pitch : 0);
/** Measures of one house. b: the record (or what layout() is told about a wall): form, kin, bits, year ...; A: the measures of its type (DIM). Asked once for a house, so that near and far walls, storeys and windows all go by the same ones. Gives back A itself where nothing is different, else a copy of it with other numbers, one and the same copy for equal houses. */
export function shapeOf(b, A) {
  const f = SHAPE[NAME[b.form]]; if (!f) return A; const s = coin(kinOf(b) * 11 + 5) < 0.45 ? 1 : 0, m = mirrored(b) ? 1 : 0, e = coin(kinOf(b) * 17 + 9) < (THRIFTY.has(b.form) ? 0.2 : A.fence || 0) ? 1 : 0, r = b.rise0 > 0.6 ? 1 : 0, key = b.form * 16 + r * 8 + s * 4 + e * 2 + m; let c = made.get(A); if (!c) made.set(A, (c = new Map())); let o = c.get(key); if (o) return o;
  const { row, wide, slim, ...q } = f(s); o = { ...A, ...q, form: b.form, fence: e }; if (q.win) o.win0 = undefined; if (r) { o.cornice = undefined; o.above = 0; } /* no cornice under a gable */ if (row === 3) o.rhythm = [wide, slim]; else if (row) o.rhythm = m ? [row[1], row[0]] : row; c.set(key, o); return o; // the shader knows a rhythm as wide, narrow, wide ... from the left
}
