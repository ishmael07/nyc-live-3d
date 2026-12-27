// What a wall that is drawn flat has to know to look like the real one next door: piers, spandrels, belts, columns and the cornice of its house type.
// The type itself does not reach the graphics card. It is found again by the size of its windows, which no two types share.
import { DIM } from './grammar.js';
import { makes } from './fronts.js';
import { style } from './skin/style.js';
import { MADE, CAST, frontOf } from './skin/known.js';
const { max, min, round } = Math, b8 = (v) => max(0, min(255, round(v)));
const key = (w) => `${b8(w.w * 50)},${b8(w.h * 50)},${b8(w.sill * 100)},${b8((w.reveal || 0.1) * 200)}`, KEY = new Map(), GLASS = [null, 'INT', 'PMO', 'GLS'];
for (const [t, A] of Object.entries(DIM)) if (A.win) for (const M of [A, ...makes(t, A).map((q) => q[1])]) KEY.set(key(M.win), { type: t, iron: false, A: M });
/** Type of the house whose words start at o, whether its front is of cast iron, and its measures A where a row has some of its own (fronts.js). Null for churches of the old data and whatever else is not in the table. */
export function typeAt(W, o) {
  const c = (W[o + 14] >>> 26) & 3, w = W[o + 11]; if (c) return { type: GLASS[c], iron: false }; const t = KEY.get(`${w & 255},${(w >>> 8) & 255},${(w >>> 16) & 255},${w >>> 24}`); if (t) return t;
  return (w >>> 24) === b8(DIM.LFT.win.reveal * 200) && ((w >>> 16) & 255) === 42 ? { type: 'LFT', iron: true } : null; // ironWin(): glass from column to column
}
/** Colour of a wall as New York has it: masonry is never green or blue. Copper and painted fronts keep their colour on low houses only; glass may be a little blue. Pale stone and paint are never cleaner than the air lets them be: over 0.42 only half counts, or the sun burns them white and their relief is gone. */
export function calm(c, glass, high) {
  let r = (c & 255) ** 2, g = ((c >>> 8) & 255) ** 2, b = ((c >>> 16) & 255) ** 2; const l = 0.3 * r + 0.59 * g + 0.11 * b, cold = max(g, b) - r, L = l / 65025, dim = L > 0.42 && !glass ? (0.42 + (L - 0.42) * 0.5) / L : 1; if ((!high || cold <= l * 0.06) && dim === 1) return c;
  if (dim < 1) { r *= dim; g *= dim; b *= dim; } const l1 = l * dim, cools = high && cold > l * 0.06; if (cools) { const k = glass ? 0.75 : 0.12, w = glass ? 0 : 0.05; r = l1 + (r - l1) * k + l1 * w; g = l1 + (g - l1) * k; b = l1 + (b - l1) * k - l1 * w; } const q = (v) => b8(Math.sqrt(max(0, v))); return ((c & 0xff000000) | q(r) | (q(g) << 8) | (q(b) << 16)) >>> 0;
}
const hex = (s) => { const n = parseInt(s.slice(1), 16); return ((n >> 16) | (n & 0xff00) | ((n & 255) << 16)) >>> 0; }, tint = (W, i, c) => { W[i] = ((W[i] & 0xff000000) | hex(c)) >>> 0; };
/** The colours that a well-known house has in fact (skin/known.js): walls on all sides, trim, cornice, frames. */
export function known(W, o, k) { if (k.c) for (let i = 0; i < 3; i++) { tint(W, o + i, k.c[i]); tint(W, o + 16 + i, k.c[i]); } if (k.tc) { tint(W, o + 4, k.tc); tint(W, o + 7, k.tc); } if (k.cc) tint(W, o + 5, k.cc); if (k.sash) tint(W, o + 6, k.sash); }
/** Fills words 20 to 23 of the house at o: pier width and depth, height of the spandrel, round column, floor where they begin | belt every n floors, its height and depth | cornice height, depth, spacing of the brackets, how far it stands over the roof | colour of the fire escapes, if the worker gives one, and whether they stand close together */
export function relief(W, o, own = null) {
  const made = own?.type && MADE[own.type] ? own.type : null; if (made) W[o + 14] = ((W[o + 14] & ~(3 << 26)) | (frontOf(made) << 26)) >>> 0; if (own) known(W, o, own);
  const T = made ? { type: made, iron: false } : CAST[own?.type] ? { type: CAST[own.type], iron: false, A: DIM[own.type] } : typeAt(W, o), high = (W[o + 8] & 65535) / 50 > 20 && !own?.c, kind = W[o] >>> 24; for (let i = 0; i < 3; i++) W[o + i] = calm(W[o + i], kind === 7, high); W[o + 20] = W[o + 21] = W[o + 22] = 0; const row = W[o + 23] >>> 24; W[o + 23] &= 0xffffff; style(W, o, T, own, row); if (!T) return;
  const A = T.A || DIM[T.type], p = T.iron ? { w: 0.27, out: 0.2 } : A.curtain ? { w: A.curtain.mull, out: A.curtain.out } : A.pier || { w: 0, out: 0 }, t = (W[o + 9] >>> 16) / 1000, B = A.band, K = A.cornice;
  W[o + 20] = (b8(p.w * 100) | (b8(p.out * 200) << 8) | (b8(A.spand && !T.iron ? min(1.3, t - A.win.h - 0.1) * 50 : 0) << 16) | ((T.iron ? 1 : 0) << 24) | (max(1, min(A.baseF || 1, (W[o + 10] & 255) - 1)) << 25)) >>> 0;
  if (A.fe?.every) W[o + 23] |= 1 << 24; if (B) W[o + 21] = (B.every | (b8(B.h * 200) << 8) | (b8(B.out * 200) << 16)) >>> 0;
  if (K) W[o + 22] = (b8(K.h * 100) | (b8(K.out * 100) << 8) | (b8((K.bracket ? K.rep : K.dent ? 0.42 : 0) * 100) << 16) | (b8((A.above || 0) * 100) << 24)) >>> 0;
}
