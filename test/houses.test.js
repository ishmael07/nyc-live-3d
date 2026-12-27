// What makes a house look like the real one beside it: windows above a lower neighbour, estates without made-up shops, cottages with roofs and porches, shops that do not share a name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES } from '../src/walk/city/grammar.js';
import { relate } from '../src/walk/city/lots.js';
import { pitched } from '../src/walk/city/cottage.js';
import { plan, dress } from '../src/walk/city/walls.js';
import { trade, buildChunk } from '../src/walk/city/chunk.js';
import { isPlain } from '../src/walk/city/trades.js';

const T = (t) => TYPES.indexOf(t), box = (x, y, w, d) => Float64Array.of(x, y + d, x, y, x + w, y, x + w, y + d); // sides: west, front (south), east, back
const house = (o) => ({ bin: 4000001, type: T('FRM'), floors: 2, H: 8, gz: 5, g: 0, rise: 0.5, bays: 0, shops: 0, use: 0, wall: 28, trim: 27, corn: 27, roof: 4, year: 1925, flags: 0, front: 1, rings: [box(20, 20, 7.5, 12)], kinds: [0, 3, 0, 0], lows: [0, 0, 0, 0], names: [], solid: null, more: 0, num: 12, ox: 0, oy: 0, ...o });
const wins = (h, w) => dress(h, w).parts.filter((p) => /^(win|arch)/.test(p.p));

test('a housing estate has windows on every side, also above a low neighbour, and only the shops that have a name', () => {
  const estate = house({ bin: 4004600, type: T('HSP'), floors: 6, H: 17.4, rise: 0.4, rings: [box(20, 20, 40, 12)], kinds: [0, 3, 2, 2], lows: [0, 0, 4, 4], year: 1939, num: 41 }), store = house({ bin: 4004601, type: T('RWB'), floors: 1, H: 4, rise: 0, flags: 1, shops: 3, rings: [box(60.1, 20, 23, 12)], kinds: [1, 3, 0, 0], year: 1939, num: 41, names: ['NEW CHAMPION WOK'] });
  relate([estate, store]); assert.ok(store.estate && !estate.estate); const h = plan(estate, 0, 0, 46); assert.ok(!h.shop);
  for (const w of h.walls) { assert.ok(w.face, `side ${w.i} is blank`); const o = wins(h, w), n = o.length; assert.ok(n >= (w.L > 20 ? 30 : 6), `side ${w.i}: ${n} windows`); for (const p of o) if (w.kind === 2) assert.ok(p.y > w.low + 0.3, 'a window behind the roof of the neighbour'); }
  const s = plan(store, 0, 0, 46), d = dress(s, s.walls.find((w) => w.main)); assert.equal(d.shops.length, 1); assert.ok(d.shops[0].w <= 9);
  const bare = plan({ ...store, names: [], shops: 2 }, 0, 0, 46); assert.ok(!bare.shop, 'no name, no shop');
});
test('old row houses keep their party walls without windows', () => { let n = 0; for (let i = 0; i < 60; i++) { const h = plan(house({ bin: 1000100 + i, type: T('NGQ'), floors: 4, H: 14, kinds: [2, 3, 1, 0], lows: [6, 0, 0, 0], room: undefined }), 0, 0, 46); if (h.walls[0].face) n++; } assert.ok(n < 15, `${n} of 60`); });
test('a wall behind the upper storeys of its neighbour is hidden, one above the low part is not', () => {
  const tier = (x0, x1) => ({ ang: 0, parapet: 0, wings: [], objects: [], tiers: [{ dz: 15, parapet: 0, polys: [[{ pts: Float64Array.of(x0, 0, x0, -12, x1, -12, x1, 0), on: [-1, -1, -1, -1] }]] }] }), pair = (x0, x1) => { const a = house({ bin: 1000001, type: T('TNL'), H: 15, floors: 5, kinds: [2, 3, 0, 0], lows: [4, 0, 0, 0] }), b = house({ bin: 1000002, type: T('WBA'), H: 4, floors: 6, rings: [box(9.9, 20, 10, 12)], solid: tier(x0, x1) }); relate([a, b]); return a; };
  assert.deepEqual([pair(0, 10).kinds[0], pair(0, 10).lows[0]], [1, 19]); assert.deepEqual([pair(0, 6).kinds[0], pair(0, 6).lows[0]], [2, 4]);
});
/** Highest point of a pitched roof. */
const ridgeOf = (p) => { const [x0, y0, x1, y1] = p.solid.wings[0].box; let z = 0; for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 20) for (let y = y0; y <= y1 + 0.01; y += (y1 - y0) / 20) z = Math.max(z, Math.min(...p.solid.wings[0].planes.map((q) => q[0] * x + q[1] * y + q[2]))); return z; };
test('nobody throws dice for the roof of a house: the record says it; a garage in the yard has its ridge at the height in the record', () => {
  let porches = 0, garages = 0; for (let i = 0; i < 300; i++) for (const [H, floors] of [[4.6, 1], [5.4, 1], [6.6, 2], [8, 2]]) {
    const b = house({ bin: 5000000 + i, H, floors, rise: (i % 5) * 0.25, year: 1905 + (i % 8) * 10, room: [2.5, 3] }), p = pitched(b, 'FRM', 90); assert.equal(p.solid, null); assert.equal(p.H, H);
    const h = plan(b, 0, 0, 46), w = h.walls.find((q) => q.main), o = dress(h, w), k = `${b.bin} H ${H} rise ${b.rise}`; assert.ok(o.parts.some((q) => /^door/.test(q.p)), `${k}: no door`); assert.ok(o.parts.some((q) => /^(win|arch)/.test(q.p)), `${k}: no window`); if (h.wish?.porch) porches++; if (h.wish?.garage) garages++; }
  assert.ok(porches > 400 && porches < 1000, `${porches} porches`); assert.ok(garages > 20, `${garages} garages`);
  let roofs = 0; for (let i = 0; i < 200; i++) { const b = house({ bin: 4200000 + i, type: T('GAR'), yard: true, floors: 1, H: 3.4, rise: 0, rings: [box(28, 40, 3.4, 6)] }), p = pitched(b, 'GAR', 20.4); if (p === b) continue; roofs++; assert.ok(Math.abs(ridgeOf(p) - 3.4) < 0.15); assert.ok(p.H > 1.8); } assert.ok(roofs > 100, `${roofs} roofs`);
});
test('no two full storeys in a house that is hardly higher than one: the upper one lies under the roof', () => {
  for (const [ridge, eave, floors, want] of [[7.2, 3.6, 2, 1], [6.8, 4.4, 2, 1], [9, 6.3, 3, 2], [8.8, 5.6, 2, 2]]) { const k = (ridge - eave) / 3.75, b = house({ H: eave, floors, room: [2, 2], form: 15, solid: { ang: 0, parapet: 0, tiers: [], wings: [{ box: [0, -12, 7.5, 0], eave, planes: [[k, 0, eave], [-k, 0, eave + k * 7.5]] }], objects: [] } }), h = plan(b, 0, 0, 46); assert.equal(h.st.n, want, `${floors} storeys under an eave of ${eave} m`); assert.ok(Math.abs(ridgeOf(h.b) - ridge) < 0.3, `ridge ${ridgeOf(h.b)}`); }
});
test('a garage behind the house gets a driveway beside it, and the house then has none of its own', () => {
  const home = house({}), garage = house({ bin: 4000002, type: T('GAR'), floors: 1, H: 3, rise: 0, rings: [box(28.6, 40, 3.4, 6)], kinds: [0, 0, 0, 0] }), next = house({ bin: 4000003, rings: [box(33, 20, 7.5, 12)] }); relate([home, garage, next]);
  assert.ok(garage.yard && garage.drive > 15, `driveway of ${garage.drive} m`); assert.ok(home.yardGarage || next.yardGarage); assert.deepEqual(home.room.map((v) => Math.round(v)), [6, 5]); assert.equal(plan(home, 0, 0, 46).wish.garage, false);
  const c = buildChunk([home, garage, next], { near: true }); for (const v of c.mesh.pos) assert.ok(Number.isFinite(v));
});
test('shops next to each other have other words over the door and sell other things, and nobody gets a made-up name', () => {
  let same = 0, alike = 0, all = 0; for (let block = 0; block < 40; block++) { const used = []; let last = null; for (let i = 0; i < 12; i++) { const h = { bin: 1000000 + block * 100 + (i >> 1), b: { names: [], num: 200 + i, use: 0 } }, t = trade({ w: 6 }, i & 1, h, used, i * 7, 0, -1, 'shop'); all++; if (t.text && used.slice(0, -1).some((u) => u[2] === t.text)) same++; assert.ok(!t.text || isPlain(t.text), t.text); if (last && last.kind === t.kind) alike++; last = t; } }
  assert.equal(same, 0); assert.ok(alike < all * 0.02, `${alike} of ${all} next to their own kind`);
  const two = [new Set(), new Set()]; for (let i = 0; i < 4000; i++) { const h = { bin: 1000 + i, b: { names: [], num: 7, use: i % 5 ? 0 : 3 } }, k = ['nails', 'hair', 'deli', 'restaurant', 'laundry'][i % 5], t = trade({ w: 6 }, 0, h, [], 0, 0, i & 1, k); assert.equal(t.kind, k); two[i & 1].add(t.text); assert.equal(trade({ w: 6 }, 0, h, [], 0, 0, i & 1).text, '', 'a name for a shop nobody knows'); } for (const t of two[0]) assert.ok(!two[1].has(t), `${t} on both sides of the edge of a chunk`); assert.ok(two[0].size > 10 && two[1].size > 10);
  assert.equal(trade({ w: 6 }, 0, { bin: 1, b: { names: ['JOES PIZZA'], num: 5 } }).text, 'Joes Pizza');
});
test('nobody walks through a raised porch', () => {
  let n = 0; for (let i = 0; i < 40 && n < 6; i++) { const b = house({ bin: 5000100 + i, room: [3, 3], H: 8.5, rise: 0.6 }), h = plan(b, 0, 0, 46), o = dress(h, h.walls.find((w) => w.main)); if (!o.porch || o.porch.x1 - o.porch.x0 < 6) continue; n++; const c = buildChunk([b], { near: true }).boxes; let wide = 0; for (let k = 0; k < c.length; k += 5) if (c[k + 3] > 6 && c[k + 1] < 20) wide++; assert.ok(wide > 0, `${b.bin}: the porch does not stop you`); }
  assert.ok(n >= 3);
});
test('the number of the house hangs beside its door', () => {
  const m = buildChunk([house({})], { near: true }); assert.ok(m, 'a chunk'); const d = m.doors; assert.ok(d?.length, 'a door with a number'); for (const q of d) { for (const k of ['x', 'y', 'z', 'tx', 'ty']) assert.ok(Number.isFinite(q[k]), k); assert.equal(q.text, '12'); }
});
