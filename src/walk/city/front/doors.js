// How people get into a house: what its stoop is made of, which door it has, and what hangs on the wall beside it. Pure rules, used by grammar.js.
// Houses that one builder put up as a row got the same iron and the same doors; since then one in four has been changed.
import { ROOM, roomBits } from './rooms.js';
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
const COOL = /deli|grocery|laundry|nails|hair|fast|restaurant|phone|tailor|post|smoke|discount|pets|hardware|spa/, SMOKE = /restaurant|fast|deli|bakery|laundry|bar/;
/** What hangs on the wall over a shop: an alarm box, a camera on an arm, the mouth of a kitchen; in the light over the door the machine that cools it. s: the shop as layout() lists it, kind: its trade, z: where bare wall begins above the sign (0: nowhere), t: numbers of its own from 0 to 1. */
export function services(put, s, kind, z, t) {
  const l = s.x + 0.32, r = s.x + s.w - 0.32, side = t(0) < 0.5; if (z && t(1) < 0.42) put('alarm', side ? l : r, z, 0, 0.24, 0.3, 0.1, t(2) < 0.45 ? 'ribbon' : t(2) < 0.75 ? 'white' : 'ac0');
  if (z && t(3) < 0.36) put('eye', side ? r : l, z + 0.12, 0, 0.12, 0.12, 0.3, 'white'); if (z && SMOKE.test(kind) && t(4) < 0.3 && s.w > 3) put('vent', s.x + s.w * (0.3 + 0.4 * t(5)), z - 0.04, 0, 0.62, 0.36, 0.09, 'ac1');
  if (!s.style && !s.awning && s.shut !== 2 && COOL.test(kind) && t(6) < 0.34 && s.h < 3.3) put('ac', s.door, s.h - 0.55, -0.03, 0.62, 0.42, 0.36, 'ac1');
}
/** Before the gate of a garage or a loading bay: posts that keep trucks off the wall, a lamp on an arm over it, the box of the electric company. x, w, h: the gate; e: a place on the pier beside it */
export function driveIn(put, x, w, h, e, t) {
  if (t(0) < 0.7) for (const s of [-1, 1]) put('bollard', x + s * (w / 2 + 0.13), 0, 0, 0.17, 0.92 + 0.12 * t(1), 0.24, t(2) < 0.6 ? 'yellow' : 'ac0'); if (t(6) < 0.45) { for (const s of [-1, 1]) put('stripe', x + s * (w / 2 + 0.125), 0, 0, 0.23, h, 0.014, 'yellow', 4); put('stripe', x, h + 0.015, 0, w + 0.38, 0.215, 0.058, 'yellow', 4); } // yellow and black round the mouth of a garage
  if (t(3) < 0.6) put('goose', x, h + 0.5, 0.05, 0.24, 0.3, 0.55, 'iron'); if (t(4) < 0.4) put('ebox', e, 1.0, 0, 0.34, 1.5, 0.15, 'ac0'); if (t(5) < 0.3) put('eye', x + w / 2 + 0.2, h + 0.1, 0, 0.12, 0.12, 0.3, 'white');
}
