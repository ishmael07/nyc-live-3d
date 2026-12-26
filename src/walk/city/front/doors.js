// How people get into a house: what its stoop is made of, which door it has, and what hangs on the wall beside it. Pure rules, used by grammar.js.
// Houses that one builder put up as a row got the same iron and the same doors; since then one in four has been changed.
import { ROOM, roomBits, pack } from './rooms.js';
const { min, max, floor } = Math, LIT = 1 << 20, WIDTH = 4096;
const hash = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - floor(v); };
/** Numbers of a house for its entrance: get(i) is the same for the whole row, unless this house was changed; own(i) only for this one. */
export const taste = (seed, row) => { const changed = hash(seed * 0.37 + 11) < 0.26, k = row && !changed ? row : seed; return { get: (i) => hash((k % 9973) * 1.7 + i * 7.31), own: (i) => hash((seed % 99991) * 0.61 + i * 3.77) }; };
/** Sides and rails of the steps before a door (front/stoop.js). up: how high the door lies, real: a stoop, not just a step or two */
export function stoopOf(type, up, real, t) {
  if (!real) return up > 0.62 && !/FRM|GAR/.test(type) ? { side: 'open', rail: t.own(1) < 0.6 ? 'tube' : 'iron' } : { side: 'open' }; const u = t.get(1), high = up > 1;
  if (/CIV|CHU/.test(type)) return { side: high && u < 0.6 ? 'high' : 'low', cheek: high, rail: u < 0.6 ? '' : 'tube' }; if (type === 'SCH') return { side: 'low', cheek: high, rail: 'tube' };
  if (/RWB|BRH|FRM|INF/.test(type)) return { side: 'open', brick: type !== 'FRM' || u < 0.5, rail: up > 0.5 ? (t.own(2) < 0.86 ? 'iron' : 'tube') : '' };
  if (type === 'TOL' || type === 'TNL') return high && u < 0.2 ? { side: 'low', cheek: true, rail: 'iron' } : { side: 'open', rail: up < 0.5 ? '' : u < 0.42 ? 'cast' : u < 0.75 ? 'iron' : 'tube' };
  if (type === 'FED') return { side: 'open', rail: up > 0.45 ? 'iron' : '' }; if (type === 'GRK') return { side: 'open', rail: up < 0.45 ? '' : u < 0.45 ? 'cast' : 'iron' };
  return !high ? { side: 'open', rail: up < 0.5 ? '' : u < 0.5 ? 'cast' : 'iron' } : u < 0.4 ? { side: 'open', rail: 'cast' } : u < 0.58 ? { side: 'open', rail: 'iron' } : u < 0.70 ? { side: 'low', cheek: true, rail: 'cast' } : u < 0.84 ? { side: 'low', cheek: true, rail: 'iron' } : { side: 'high', cheek: true, rail: '' };
}
/** What stands behind the glass of a front door: a hall two metres wide, its lamp burns all night. metal: the leaves are of bronze or aluminium */
export const hallBits = (metal = false) => roomBits(ROOM.hall) + LIT + WIDTH * 20 + (metal ? 1 : 0);
const LEAF = 2.126; // height of a leaf, the light over the door begins above it
/** The leaves of a door and what lies over them. put as in grammar.js; q: { x, y, w, h, deep, double }. Returns the colour group of the door. */
export function doorway(put, type, q, t) {
  const { x, y, w, h, deep } = q, two = q.double && w > 1.35, u = t.get(3), metal = /WBA|NYB|INT|PMO|GLS/.test(type) || (type === 'INF' || type === 'HSP') && u < 0.6 || /PWA|PWT|LIM|SET|LFB/.test(type) && u < 0.7 || /TOL|TNL/.test(type) && t.own(3) > 0.72, c = metal ? 'sash' : type === 'CHU' && t.own(5) < 0.4 ? 'ribbon' : 'door'; // many a church has a red door
  put(two ? 'door2' : 'door1', x, y, 0, w, h, deep, c, hallBits(metal)); const over = /FED|GRK/.test(type) ? (u < 0.72 ? 0 : -1) : /BRH|FRM/.test(type) ? (t.own(4) < 0.6 ? 0 : -1) : /PWA|PWT|LIM|SET/.test(type) ? (u < 0.62 ? 3 : -1) : /TOL|TNL/.test(type) ? (!metal && t.own(3) < 0.34 ? 1 : metal && t.own(5) < 0.3 ? 3 : -1) : type === 'CHU' ? 2 : type === 'SCH' || type === 'GAR' || type === 'HSP' && !metal ? 1 : type === 'CIV' ? (u < 0.5 ? 0 : 3) : -1, k = (two ? ['doorLeaf2', 'doorSteel2', 'doorPlank', 'doorIron'] : ['doorLeaf', 'doorSteel', 'doorLeaf', ''])[over];
  if (k) put(k, x, y, 0, w - 0.138, LEAF - 0.012, deep - 0.067, over === 3 ? 'iron' : c, metal ? 1 : 0); return c;
}
/** Bells, a camera, a lamp, meters and pipes beside the door of a house. q: { x, y, w, h, side: thickness of the frame round the door, right: on which side they hang, L: length of the wall, res: flats */
export function fittings(put, type, q, t, floors) {
  const { x, y, w, h, surround, L } = q, s = q.right ? 1 : -1, flats = /TOL|TNL|PWA|PWT|WBA|HSP|NYB|INF/.test(type), z = surround ? 0.09 : 0, e = surround ? surround / 2 : 0.2, at = x + s * (w / 2 + e), k = flats ? min(1.25, 0.75 + floors * 0.05) : 0.62;
  if (at > 0.12 && at < L - 0.12 && !/CHU|CIV|GAR/.test(type)) put('bells', at, y + 1.42 - 0.17 * k, z, min(0.15 * k, max(0.09, (surround || 0.4) * 0.7)), 0.34 * k, 0.012, 'metal'); // names and buttons
  if (flats && t.own(6) < 0.45 && h > 2.2) put('eye', x - s * (w / 2 + e), y + h - 0.05, z, 0.12, 0.12, 0.24, 'white'); if (/RWB|BRH|FRM|INF/.test(type) && t.own(7) < 0.5) { const m = x > L / 2 ? 0.55 : L - 0.55; if (Math.abs(m - x) > w / 2 + 0.6) put('meter', m, 0, 0, 0.5, 1.15 + 0.3 * t.own(8), 0, 'ac0'); }
  if (/ITL|NGQ|GRK|FED|RWB|BRH/.test(type) && t.own(9) < 0.4) { const m = x > L / 2 ? 0.32 : L - 0.32; if (Math.abs(m - x) > w / 2 + 0.5) put('tap', m, 0.42, 0.0, 0.1, 0.1, 0.1, 'ribbon'); }
}
/** Cables along the front between the first two storeys, tubes with a box at the end of the wall: every tenement and most small shops have them, offices and landmarks hide them. y: height of the run, top: where the wall ends, low: how far down the tubes come (0: they start at the run) */
export function wires(put, { L, y, top, low, t }) {
  const w = Math.min(14, L - 0.3), n = Math.max(1, Math.round((L - 0.3) / 14)), l = (L - 0.3) / n; for (let i = 0; i < n; i++) put('cables', 0.15 + l * (i + 0.5), y, 0.002, Math.min(w, l), 0.13 + 0.09 * t(1 + i), 0.05, t(0) < 0.75 ? 'cable' : 'ac1', 0, t(2 + i));
  const e = t(5) < 0.5 ? 0.13 : L - 0.24; if (low > 0 && t(6) < 0.6) put('conduit', e, low, 0.002, 0.13 + 0.05 * t(7), y - low + 0.05, 0.075, t(8) < 0.6 ? 'ac1' : 'pipe', 0, t(9)); const up = top(L - e) - y; if (t(10) < 0.45 && up > 3) put('conduit', L - e, y + 0.2, 0.002, 0.11, up - 0.5, 0.06, t(11) < 0.5 ? 'cable' : 'ac1', 0, t(12));
}
const COOL = /deli|grocery|laundry|nails|hair|fast|restaurant|phone|tailor|post|smoke|discount|pets|hardware|spa/, SMOKE = /restaurant|fast|deli|bakery|laundry|bar/;
/** What hangs on the wall over a shop: an alarm box, a camera on an arm, the mouth of a kitchen; in the light over the door the machine that cools it. s: the shop as layout() lists it, kind: its trade, z: where bare wall begins above the sign (0: nowhere), t: numbers of its own from 0 to 1. */
export function services(put, s, kind, z, t) {
  const l = s.x + 0.32, r = s.x + s.w - 0.32, side = t(0) < 0.5; if (z && t(1) < 0.42) put('alarm', side ? l : r, z, 0, 0.24, 0.3, 0.1, t(2) < 0.45 ? 'ribbon' : t(2) < 0.75 ? 'white' : 'ac0');
  if (z && t(3) < 0.36) put('eye', side ? r : l, z + 0.12, 0, 0.12, 0.12, 0.3, 'white'); if (z && SMOKE.test(kind) && t(4) < 0.3 && s.w > 3) put('vent', s.x + s.w * (0.3 + 0.4 * t(5)), z - 0.04, 0, 0.62, 0.36, 0.09, 'ac1');
  if (!s.style && !s.awning && s.shut !== 2 && COOL.test(kind) && t(6) < 0.34 && s.h < 3.3) put('ac', s.door, s.h - 0.55, -0.03, 0.62, 0.42, 0.36, 'ac1');
}
/** Before the gate of a garage or a loading bay: posts that keep trucks off the wall, a lamp on an arm over it, the box of the electric company. x, w, h: the gate; e: a place on the pier beside it */
export function driveIn(put, x, w, h, e, t, sign = 0) {
  if (t(0) < 0.7) for (const s of [-1, 1]) put('bollard', x + s * (w / 2 + 0.13), 0, 0, 0.17, 0.92 + 0.12 * t(1), 0.24, t(2) < 0.6 ? 'yellow' : 'ac0'); if (t(6) < 0.45) { for (const s of [-1, 1]) put('stripe', x + s * (w / 2 + 0.125), 0, 0, 0.23, h, 0.014, 'yellow', 4); put('stripe', x, h + 0.015, 0, w + 0.38, 0.215, 0.058, 'yellow', 4); } // yellow and black round the mouth of a garage
  if (t(3) < 0.6 || sign) put('goose', x, h + 0.5 + sign, 0.05, 0.24, 0.3, 0.55, 'iron'); if (t(4) < 0.4) put('ebox', e, 1.0, 0, 0.34, 1.5, 0.15, 'ac0'); if (t(5) < 0.3) put('eye', x + w / 2 + 0.2, h + 0.1, 0, 0.12, 0.12, 0.3, 'white');
}
// what stands over the gates of the city: [board, letters] and the words; the second line in small letters
const LOT = { c: [['#f2c21a', '#1b1b1c'], ['#1c4f9c', '#ffffff'], ['#b3201a', '#ffffff'], ['#f3f1ea', '#b3201a'], ['#14613b', '#ffffff'], ['#1b1b1c', '#f2c21a']], t: ['Parking', 'Garage', 'Park', 'Public Parking', 'Parking Garage', '24 Hr Parking'], s: ['Open 24 Hours', 'Daily - Monthly', 'Entrance', 'Clearance 6 ft 8 in', 'Park & Lock', ''] };
const REPAIR = { c: [['#f2c21a', '#b3201a'], ['#f3f1ea', '#1c3f8c'], ['#1c3f8c', '#f2c21a'], ['#b3201a', '#ffffff'], ['#f3f1ea', '#b3201a'], ['#1b1b1c', '#f3f1ea']], t: ['Auto Repair', 'Auto Body', 'Collision', 'Flat Fix', 'Tires', 'Auto Glass', 'Transmissions', 'Mufflers & Brakes', 'Auto Service', 'Wheel Alignment'], s: ['Foreign & Domestic', 'All Work Guaranteed', 'Inspection Station', 'New & Used Tires', 'Brakes - Tune Ups - Batteries', 'Towing 24 Hours'] };
const GOODS = { c: [['#2f4a3a', '#e9e4d2'], ['#23324a', '#e9e4d2'], ['#e6e0cf', '#23324a'], ['#6b1f1a', '#efe6cf'], ['#d9d5c8', '#1b1b1c'], ['#3a3a38', '#d8b25a']], t: ['Lumber', 'Plumbing Supply', 'Electric Supply', 'Sheet Metal', 'Iron Works', 'Glass & Mirrors', 'Moving & Storage', 'Tile & Marble', 'Paper & Twine', 'Woodworking', 'Kitchen Cabinets', 'Restaurant Equipment', 'Printing', 'Upholstery', 'Stage Scenery'], s: ['Wholesale - Retail', 'To the Trade', 'Shipping & Receiving', 'Est. #', 'Factory Entrance', ''] };
/** What a garage, a workshop or a warehouse calls itself. use: 4 a garage by the city's lot records, 5 a workshop or a warehouse; city: is it in Manhattan, where a garage is a place to park and hardly ever one for repairs; x, w, h: its first gate; pier: how much wall is beside it, next: between it and the next gate; roof: where the wall ends. Returns the board over the gate and, for parking, a box of light on end (mast) and the place of the rates, which must be posted at the entrance by law */
export function tradeSign(use, city, { x, w, h, pier, next, roof }, t) {
  if (use !== 4 && use !== 5) return null; const park = use === 4 && (city ? t(0) < 0.88 : roof > 8.5 && t(0) < 0.6), K = park ? LOT : use === 4 ? REPAIR : GOODS; if (!park && t(1) > (use === 4 ? 0.92 : 0.5)) return null;
  const pick = (l, u) => l[floor(u * l.length)], y = h + 0.31, high = min(park ? 0.72 : 0.6, roof - y - 0.2); if (high < 0.4 || w < 2.4) return null; const text = pick(K.t, t(2)), [back, ink] = pick(K.c, t(3)).map(pack), z = h + 0.42, tall = min(1.9 + t(5) * 1.1, roof - z - 0.3);
  return { x, y, w: min(w + 0.5, max(2.2, 0.36 * text.length)), h: high, text, line: t(4) < 0.75 ? pick(K.s, t(6)).replace('#', 1908 + floor(t(9) * 68)) : '', back, ink, lit: park || t(7) < 0.25, trade: park ? 'park' : 'work', mast: park && tall > 1.25 && pier > 0.3 && t(8) < 0.85 ? { x: -w / 2 - min(0.36, pier * 0.6), z, h: tall } : null, rates: park && next > 0.86 ? w / 2 + next / 2 : 0 };
}
