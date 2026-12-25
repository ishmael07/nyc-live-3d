// The rooms behind the shop windows: their names in the order of the pictures (scripts/shops/pack.py reads this line), which trade has which, and what else the shader wants to know about each.
export const ROOMS = 'clothes luxury food fast cafe bakery bar wine deli grocery pharmacy hair nails laundry phone hardware books flowers home gallery office gym lobby empty hall'.split(' ');
export const ROOM = Object.fromEntries(ROOMS.map((r, i) => [r, i]));
/** Layers of the array: one of stickers, one of what people paint on shutters (four big pieces and four quick ones), then three for each room: the window, the middle of the room, and its walls, floor and ceiling. */
export const STICKERS = 0, GRAFFITI = 1, FIRST = 2, LAYERS = FIRST + ROOMS.length * 3;
/** How many layers each file holds, one after the other. */
export const FILES = [20, 18, 18, 21];
const set = (s) => s.split(' ').reduce((a, r) => { if (!(r in ROOM)) throw Error(`no room ${r}`); return a + 2 ** ROOM[r]; }, 0);
/** Bits by room: may be seen the other way round (nothing is written in the picture), eats and drinks are served, bills and notes hang on the glass, steam on the panes in winter, no ledge behind the glass. */
export const FLIP = set('clothes luxury food bar hair flowers home gallery office gym lobby empty'), TABLE = set('food fast cafe bakery bar deli'), BILLS = set('fast cafe bakery bar deli grocery pharmacy hair nails laundry phone hardware books'), STEAM = set('food fast bakery laundry deli cafe'), OPEN = set('lobby office hall');
// ---- a shop bay in the 24 bits of its flags: 0 metal front, 1 the upper bit of the room, 2-6 where the door is, 8-11 the lower bits of the room, 12-19 width in 10 cm, 20 lamps on, 21 paper on the glass
export const WIDE = 255; // as wide as this or wider: no side walls to be seen
/** Bits that tell the shader where the door of the shop is, so that no goods stand in front of it. at: metres from the left end, w: width of the shop. 0 = no door. */
export const doorBits = (at, w) => (at == null || !(w > 0) || w >= WIDE / 10 ? 0 : 4 * (1 + Math.max(0, Math.min(29, Math.round((29 * at) / w)))));
/** This very bay holds the door of a front that is too wide for the rule above. */
export const HERE = 4 * 31;
export const roomBits = (i) => 256 * (i & 15) + 2 * (i >> 4);
export const doorAt = (f, w) => { const k = (f >> 2) & 31; return k && k < 31 ? ((k - 1) * w) / 29 : null; }, roomAt = (f) => ((f >> 8) & 15) + 16 * ((f >> 1) & 1);
/** A colour '#rrggbb' as the signs take it: one number with red in the lowest byte, every part the root of its light. */
export const pack = (s) => { const v = parseInt(s.slice(1), 16), f = (c) => { c = (c & 255) / 255; return Math.round(Math.sqrt(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * 255); }; return f(v >> 16) | (f(v >> 8) << 8) | (f(v) << 16); };
