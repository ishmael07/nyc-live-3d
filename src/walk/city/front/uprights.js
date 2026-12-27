// The tall boards on end that stand out from the walls over the shops, between the board of the shop and the roof: 0.7 to 1.2 m wide, 2 to 7 m high, printed on both sides.
const { max, min } = Math;
/** Where such a board has its foot, over the board of the shop. s: a front with h (top of the glass) and fascia. */
export const footOf = (s) => s.h + s.fascia + 0.34;
/** Hangs one on a front: S gets its size and place, the box itself is one part, so it is seen from as far as every other part of the wall; the words are laid on it from near by (shopsigns.js). fe: the fire escapes, [from, to]; top: the highest it may reach; free: is there a wall it can hang on. Where there is no room S keeps the small board in an iron frame. */
export function upright(S, t, { put, last, fe, top, free }) {
  const r = (k) => (S.seed * k) % 1, y = footOf(S), w = 0.7 + 0.5 * r(311.7), room = top - y, ends = r(31) < 0.5 ? [0.3, S.w - 0.3] : [S.w - 0.3, 0.3], x = ends.map((d) => S.x + d).find((q) => !(fe || []).some(([a, z]) => q > a - 0.25 && q < z + 0.25)); S.hang = 3; if (!free || room < 2 || x === undefined) return false;
  const h = min(room, 2 + 5 * r(173.3) ** 1.5, max(2.4, w * 7)); Object.assign(S, { hang: 4, bladeX: x, blade: w + 0.3, bladeH: h }); put('blade', x, y, 0, 0.17, h, S.blade, 'iron'); last[last.length - 1].tint = t?.back; return true;
}
