// Which doors of the city's houses open, where exactly they are, and how much room there is behind them. Works on the chunks of src/walk/city; pure, so the tests can ask it about real blocks.
import { KID } from '../../city/parts.js';
import { inside } from '../../city/lots.js';
import { LOOK } from '../../city/trades.js';
import { hills } from '../../../height.js';
import { TRADE, canEnter, tradeOf } from './stock.js';
const { min, max, abs, hypot, round, floor } = Math;
export const KERB = 0.15, SHOPS = new Set([KID.shopDoor, KID.shopDoorT]), PANES = new Set([KID.shopGlass, KID.shopGlassT]), HOUSE = new Set([KID.door1, KID.door2]), TALL = 21; // from this height on a house has a lobby with somebody in it
const memo = new WeakMap(), hash = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - floor(s); };

/** The free depth behind a front: rays from the front line into the house until they meet its outline. x, y: middle of the front in the ring's metres; n: into the house. */
export function depthOf(rings, x, y, tx, ty, w, most = 26) {
  const ix = -ty, iy = tx; let d = most; for (const f of [-0.46, -0.2, 0.05, 0.3, 0.46]) { const ox = x + tx * w * f + ix * 0.5, oy = y + ty * w * f + iy * 0.5; let b = most; for (const r of rings) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const ax = r[j] - ox, ay = r[j + 1] - oy, ex = r[i] - r[j], ey = r[i + 1] - r[j + 1], q = ix * ey - iy * ex; if (abs(q) < 1e-9) continue; const t = (ax * ey - ay * ex) / q, s = (ax * iy - ay * ix) / q; if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && t < b) b = t; } d = min(d, b + 0.5); } return d;
}
/** All doors of a near chunk: shops, and the entrances of tall houses. Worked out once for a chunk. */
export function doorsOf(c) {
  const N = c.near; if (!N) return []; let o = memo.get(N); if (o) return o; memo.set(N, (o = [])); o.houses = []; const I = N.inst, S = N.spans, fronts = [], entries = [], use = (id) => (SHOPS.has(id) ? 1 : PANES.has(id) ? 2 : HOUSE.has(id) ? 3 : 0);
  for (let k = 0; k < S.length; k += 3) { const u = use(S[k]); if (!u) continue; for (let i = S[k + 1], e = i + S[k + 2]; i < e; i++) { const a = i * 16, q = { x: I[a], y: I[a + 1], z: I[a + 2], seed: I[a + 3], tx: I[a + 4], ty: I[a + 5], w: I[a + 6], h: I[a + 7], row: I[a + 10], flags: I[a + 11], door: u === 1, thin: S[k] === KID.shopDoorT || S[k] === KID.shopGlassT, two: S[k] === KID.door2, deep: I[a + 8] }; (u === 3 ? entries : fronts).push(q); } }
  const taken = new Set(), ring = (row, x, y) => { const R = c.cut, ok = (r) => r && inside(r[0], c.x + x, c.y + y) && !r.slice(1).some((h) => inside(h, c.x + x, c.y + y)); if (ok(R[row])) return R[row]; return R.find(ok) || null; };
  const make = (row, cx, cy, tx, ty, W, B, m) => { // bays -> the room's own metres
    const x0 = cx - (tx * W) / 2, y0 = cy - (ty * W) / 2, r = ring(row, cx - ty * 1.2, cy + tx * 1.2); if (!r) return null; const D = depthOf(r, c.x + cx, c.y + cy, tx, ty, W), bays = B.map((q) => { const u = (q.x - x0) * tx + (q.y - y0) * ty; return [max(0, u - q.w / 2), min(W, u + q.w / 2), q.door]; }).sort((a, b) => a[0] - b[0]), d = bays.find((q) => q[2]); if (!d || D < 3.4) return null;
    return { ox: c.x + x0, oy: c.y + y0, tx, ty, W, deep: D, bays, door: (d[0] + d[1]) / 2, row, top: c.box[row * 8 + 4] || 0, ...m, z: KERB + 0.012 + m.z }; /* a finger above the land, which the street draws under the houses too */ };
  N.shops.forEach((s, i) => {
    if (s.wall || s.shut || !canEnter(s.kind)) { if (s.shut === 1 && s.text) { const g = fronts.find((q) => q.door && q.row === s.row && abs(q.seed - s.seed) < 1e-5); if (g) o.push({ key: `${c.i},${c.j}:c${i}`, kind: 'shut', trade: s.kind, name: s.text, seed: s.seed, ox: c.x + g.x, oy: c.y + g.y, tx: s.tx, ty: s.ty, z: KERB, W: s.w, door: 0, row: s.row }); } if (!s.wall) fronts.forEach((q, j) => { if (q.row === s.row && abs(q.seed - s.seed) < 1e-5) taken.add(j); }); return; } const B = []; fronts.forEach((q, j) => { if (q.row !== s.row || abs(q.seed - s.seed) > 1e-5 || abs(q.tx * s.tx + q.ty * s.ty) < 0.99) return; const u = (q.x - s.x) * s.tx + (q.y - s.y) * s.ty, v = (q.x - s.x) * s.ty - (q.y - s.y) * s.tx; if (abs(u) < s.w / 2 + 0.1 && abs(v) < 0.4) { B.push(q); taken.add(j); } });
    const g = B.find((q) => q.door); if (!g || s.w < 2.6) return; const trade = tradeOf(s.kind, s.text || '', s.seed), r = make(s.row, s.x, s.y, s.tx, s.ty, s.w, B, { key: `${c.i},${c.j}:s${i}`, kind: 'shop', lit: s.lit, trade, name: s.text || '', seed: s.seed, z: g.z, h: g.h, fascia: s.fascia || 0, thin: g.thin, sill: g.thin ? 0.5 : 0.32, P: g.thin ? 0.05 : 0.032, T: g.thin ? g.h - 0.62 : 0, tint: s.tint, shop: s, real: s.real }); if (r) o.push(r);
  });
  // glass fronts without a shop: the lobby of an office house. The bays beside the door belong to it, up to nine metres of them
  fronts.forEach((q, j) => { if (!q.door || taken.has(j) || (c.box[q.row * 8 + 4] || 0) < TALL) return; const B = fronts.filter((p, i) => !taken.has(i) && p.row === q.row && abs(p.seed - q.seed) < 1e-5 && abs((p.x - q.x) * q.ty - (p.y - q.y) * q.tx) < 0.3 && abs((p.x - q.x) * q.tx + (p.y - q.y) * q.ty) < q.w * 1.6), W = q.w * B.length, m = B.reduce((a, p) => [a[0] + p.x / B.length, a[1] + p.y / B.length], [0, 0]); const r = make(q.row, m[0], m[1], q.tx, q.ty, W, B, { key: `${c.i},${c.j}:l${j}`, kind: 'lobby', lit: true, trade: 'lobby', name: '', seed: hash(q.x * 3 + q.y * 7 + c.i), z: q.z, h: q.h, fascia: 0, thin: false, sill: 0.32, P: 0.032, T: 0, office: true }); if (r) o.push(r); });
  for (const q of entries) o.houses.push({ x: c.x + q.x, y: c.y + q.y, tx: q.tx, ty: q.ty, w: q.w, z: q.z, row: q.row, top: c.box[q.row * 8 + 4] || 0, c });
  // the entrance of an apartment house: a door in the wall, no window
  entries.forEach((q, j) => { const top = c.box[q.row * 8 + 4] || 0; if (top < TALL || q.w < 1 || o.some((d) => d.row === q.row && d.kind === 'lobby')) return; const W = q.w > 1.7 ? 6.4 : 5.2, x0 = q.x, y0 = q.y, r = ring(q.row, x0 - q.ty * 1.2, y0 + q.tx * 1.2); if (!r) return; let e = W; const near = (s) => { for (let u = 0.6; u < W; u += 0.4) if (!inside(r[0], c.x + x0 + q.tx * u * s - q.ty * 0.8, c.y + y0 + q.ty * u * s + q.tx * 0.8)) return u - 0.5; return W; }, a = near(-1), b = near(1); let l = min(a, W / 2), k = min(b, W / 2); if (l + k < 2.6) return; e = l + k; const D = depthOf(r, c.x + x0 + (q.tx * (k - l)) / 2, c.y + y0 + (q.ty * (k - l)) / 2, q.tx, q.ty, e * 0.9); if (D < 4) return;
    o.push({ key: `${c.i},${c.j}:h${j}`, kind: 'lobby', lit: 0.4, trade: 'lobby', name: '', seed: hash(q.x * 3 + q.y * 7 + c.i), ox: c.x + x0 - q.tx * l, oy: c.y + y0 - q.ty * l, tx: q.tx, ty: q.ty, z: KERB + 0.012 + q.z, W: e, deep: D, bays: null, door: l, row: q.row, top, h: min(q.h, 2.6), dw: q.w, dh: q.h, recess: q.deep, two: q.two || q.w > 1.35, fascia: 0 }); });
  if (hills.on && c.foot) for (const d of o) if (d.kind !== 'shut') { const [x, y] = out(d, d.door, -0.4), lift = hills.true(x, y); d.z += c.foot[d.row * 4] - lift; d.lift = lift; } // on a hill: the room stands level on the ground before its own door
  return o;
}
const DEEP = { deli: 13, grocery: 22, pizza: 12, coffee: 11, diner: 13, restaurant: 15, bar: 15, bakery: 10, pharmacy: 16, clothes: 15, shoes: 11, books: 15, flowers: 9, barber: 10, nails: 12, laundry: 14, phone: 10, hardware: 17, bank: 13, gym: 18, gallery: 15, jewelry: 9, gifts: 13, office: 11, fast: 12, cleaners: 11 }; // metres a shop of this kind likes to be deep
/** The plan of the room behind a door: what build() needs, without the things that change from day to day. */
export function planOf(d, { low = false } = {}) {
  if (d.kind === 'lobby') { const D = max(4.2, min(d.deep - 0.5, d.office ? 10 : 7.5)), H = d.office ? max(3.2, min(5.2, d.h + 0.35), d.h + 0.08) : 3.1; return { layout: 'lobby', W: d.W, D, H, h: d.bays ? d.h : H, P: d.P || 0.03, sill: d.sill || 0, T: 0, bays: d.bays, door: d.door, niche: d.bays ? 0.76 : max(0.24, d.recess || 0.28), F: d.bays ? 0.18 : max(0.24, d.recess || 0.28) + 0.08, ledge: false, seed: d.seed, low, office: !!d.office, top: d.top, dw: d.dw, dh: d.bays ? 2.15 : d.dh, two: d.two, paint: 0x3a3d40 }; }
  const [layout, o = {}] = TRADE[d.trade] || TRADE.gifts, r = hash(d.seed * 91.7 + 3), deep = min((DEEP[layout] || 12) * (0.82 + 0.3 * r), low ? 12 : 26, 5.2 + d.W * 1.6), D = max(3.2, min(d.deep - 0.4, deep)), H = max(d.h + 0.08, min(4.6, d.h + min(d.fascia * 0.75, 0.6)));
  return { layout, W: d.W, D, H, h: d.h, P: d.P, sill: d.sill, T: d.T, bays: d.bays, door: d.door, niche: 0.76, F: 0.18, seed: d.seed, low, cat: o.cat ? hash(d.seed * 13.7) < o.cat : false, coat: [0xc8762e, 0x2a2624, 0x8d8a84, 0xe9e2d2, 0x6b4a2e][floor(hash(d.seed * 5.1) * 5)], fine: o.fine, hotel: o.hotel, theatre: o.theatre, types: o.types, eyes: o.eyes, pawn: o.pawn, salon: o.salon, style: o.style, paint: d.tint && d.tint !== 0 ? 0x26282b : 0x2a2c2e };
}
export const hoursOf = (trade, kind, seed) => { const k = LOOK[kind] || LOOK.shop; return [round((k.early + (seed - 0.5) * 1.6) * 2) / 2, round((k.late + (((seed * 7) % 1) - 0.5) * 2) * 2) / 2]; };
/** World -> room and back. */
export const into = (d, x, y) => { const u = x - d.ox, v = y - d.oy; return [u * d.tx + v * d.ty, -u * d.ty + v * d.tx]; };
export const out = (d, x, y) => [d.ox + d.tx * x - d.ty * y, d.oy + d.ty * x + d.tx * y];
/** The door nearest to a place, within r metres, seen from the street side. */
export function nearest(chunks, x, y, r = 6, ok = null) {
  let b = null, bd = r; for (const c of chunks.values()) { if (!c.near) continue; if (x < c.x - 60 || y < c.y - 60 || x > c.x + 190 || y > c.y + 190) continue; for (const d of doorsOf(c)) { const [u, v] = into(d, x, y); if (v > 1.2 || v < -r) continue; const q = hypot(u - d.door, v); if (q < bd && (!ok || ok(d))) { bd = q; b = d; } } } return b && { door: b, d: bd };
}
