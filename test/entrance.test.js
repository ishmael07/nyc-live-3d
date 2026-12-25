// The ways into a house: doors, stoops, what hangs beside them; the parts they are made of; and what the glass of a shop needs to know about the room behind it.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { KIND, KID, SLOT, Geo, compile } from '../src/walk/city/parts.js';
import { DIM, TYPES, TRADES, layout, frontsOf } from '../src/walk/city/grammar.js';
import { taste, stoopOf, doorway, fittings, services, driveIn, tradeSign } from '../src/walk/city/front/doors.js';
import { ROOMS, ROOM, LAYERS, FILES, FIRST, FLIP, TABLE, BILLS, OPEN, WIDE, doorBits, roomBits, doorAt, roomAt } from '../src/walk/city/front/rooms.js';
import FIRE from '../src/walk/city/front/firehouses.json' with { type: 'json' };
import { LOOK, KINDS } from '../src/walk/city/trades.js';
import { lineOf, tongueAt, areaAt, TUBES, GONE } from '../src/walk/city/front/words.js';
const { join } = await import('../src/walk/city/front/glass.js'), { buildChunk } = await import('../src/walk/city/chunk.js'), { signsOf, numberOf } = await import('../src/walk/city/shopsigns.js');

const NEW = 'tread pale tube cast newel post1 grate stripe doorLeaf doorLeaf2 doorSteel doorSteel2 doorPlank doorIron doorTurn gateFire bells eye alarm meter ebox vent tap bollard hedge canopy door1 door2'.split(' ');
const list = () => { const parts = []; return [parts, (p, x, y, z, w, h, d, c, f = 0, s = 0) => parts.push({ p, x, y, z, w, h, d, c, f, s })]; };
const wall = (type, o = {}) => ({ type, L: 7.6, H: 16, floors: 4, t: DIM[type].t, g: DIM[type].g, up: 0, z0: 0, seed: 4000001, own: 0, main: true, front: 'street', kerb: 5, row: 0, ...o });

test('new parts are pulled long and wide without bending, by day and from afar, and stay light', () => {
  for (const n of NEW) { const k = KIND[KID[n]]; assert.ok(k, `no part ${n}`); for (const lod of [0, 1]) { const c = compile(k, lod); if (!c) { assert.equal(lod, 1, n); continue; }
    for (const f of [[0.83, 1.21, 1.4], [1.3, 0.77, 0.6]]) { const s = k.size.map((v, i) => v * f[i]), g = new Geo(); k.f(g, ...s, lod); assert.equal(g.pos.length, c.pos.length, `${n}: other corners`); for (let i = 0; i < g.pos.length; i++) assert.ok(Math.abs(c.pos[i] + c.mov[0][i] * s[0] + c.mov[1][i] * s[1] + c.mov[2][i] * s[2] - g.pos[i]) < 2e-3, `${n} bends`); }
    assert.ok(c.tris < (lod ? 170 : 620), `${n}, ${lod}: ${c.tris} triangles`); for (const m of new Set(Array.from({ length: c.nor.length / 4 }, (_, i) => c.nor[i * 4 + 3]))) assert.ok(Object.values(SLOT).includes(m), `${n}: slot ${m}`); } }
});
test('every kind of house has a door that exists, and rails, sides and bells that suit it', () => {
  const doors = new Set(), rails = new Set(), sides = new Set(); for (const type of TYPES.slice(1)) for (let i = 0; i < 60; i++) { const t = taste(4000000 + i * 37, 0), [parts, put] = list(); for (const double of [false, true]) doorway(put, type, { x: 3, y: 1, w: double ? 1.5 : 1.1, h: 2.8, deep: 0.3, double }, t); fittings(put, type, { x: 3, y: 1, w: 1.1, h: 2.8, surround: 0.2, right: true, L: 7 }, t, 5);
    for (const p of parts) { assert.ok(KID[p.p] !== undefined, `${type}: ${p.p}`); assert.ok(p.w > 0 && p.h > 0, `${type}: ${p.p} has no size`); if (/^door/.test(p.p)) doors.add(p.p); } assert.equal(parts.filter((p) => /^door[12]$/.test(p.p)).length, 2, `${type}: the game opens door1 and door2`);
    for (const [up, real] of [[0.3, false], [0.7, true], [1.8, true]]) { const s = stoopOf(type, up, real, t); assert.ok(['open', 'low', 'high'].includes(s.side), type); assert.ok(!s.rail || ['cast', 'iron', 'tube'].includes(s.rail), type); sides.add(s.side); rails.add(s.rail || ''); if (real && up < 0.45 && type !== 'SCH') assert.ok(!s.rail); } }
  assert.ok(doors.size >= 8, [...doors].join()); assert.equal(rails.size, 4); assert.equal(sides.size, 3);
});
test('houses built as one row share their iron, most of them', () => {
  const same = (row) => { const a = Array.from({ length: 40 }, (_, i) => stoopOf('ITL', 1.85, true, taste(4000000 + i * 11, row)).rail); return Math.max(...['cast', 'iron', ''].map((r) => a.filter((q) => q === r).length)); }; for (const row of [1889123, 1871040, 1902077]) assert.ok(same(row) >= 26, `${same(row)} of 40`); assert.ok(same(0) < 34);
});
test('lofts and offices have a way up between their shops, and the great ones a wide one', () => {
  for (const [type, L, wide] of [['LFT', 7.6, false], ['LFB', 22, false], ['LIM', 12, false], ['LIM', 30, true], ['SET', 24, true], ['TNL', 7.6, false]]) { const b = wall(type, { L, H: 40, floors: 9, shop: true, shops: 2 }), f = frontsOf(b, L), o = layout(b), d = o.parts.filter((p) => /^door[12]$/.test(p.p)); assert.equal(d.length, 1, `${type}: ${d.length} doors`); assert.equal(f.way > 2, wide); assert.ok(d[0].w >= (wide ? 1.8 : 1) && d[0].w < f.way);
    for (const q of f.list) assert.ok(q.x + q.w <= f.door + 0.01 || q.x >= f.door + f.way - 0.01, `${type}: a shop lies over the door`); assert.ok(o.holes.some(([a, , z]) => Math.abs((a + z) / 2 - d[0].x) < 1e-6 && Math.abs(z - a - d[0].w) < 1e-6), `${type}: no hole for the door`); }
  assert.equal(frontsOf(wall('LFT', { main: false }), 20).door, -1, 'no door round the corner');
});
test('revolving doors stand beside the swing door of an office lobby, not in it', () => {
  const o = layout(wall('INT', { L: 45, H: 120, floors: 30 })), at = (n) => o.parts.filter((p) => p.p === n), [d] = at('shopDoor'); assert.equal(at('shopDoor').length, 1); assert.equal(at('doorTurn').length, 2); for (const r of at('doorTurn')) assert.ok(Math.abs(r.x - d.x) > d.w * 1.6, 'the lobby one can enter takes the panes beside its door'); assert.equal(layout(wall('GLS', { L: 9, H: 60, floors: 18 })).parts.filter((p) => p.p === 'doorTurn').length, 0);
});
test('an office tower keeps its lobby between its shops, in the middle, with its number on it', () => {
  for (const [L, turns] of [[14, 0], [24, 0], [32, 0], [48, 2]]) for (const type of ['INT', 'GLS', 'PMO']) { const b = wall(type, { L, H: 120, floors: 30, shop: true, shops: 4, known: 4 }), f = frontsOf(b, L), o = layout(b), D = o.parts.filter((p) => p.p === 'shopDoor' && p.c === 'sash'), T = o.parts.filter((p) => p.p === 'doorTurn'), P = o.parts.filter((p) => p.c === 'sash' && /^(shopGlass|shopDoor|doorTurn)$/.test(p.p)); assert.equal(D.length, 1, `${type} ${L}`); assert.equal(T.length, turns, `${type} ${L}`); assert.ok(o.doorAt.big && Math.abs(o.doorAt.x - D[0].x) < 1e-6);
    for (const p of P) assert.ok(p.x - p.w / 2 > f.door && p.x + p.w / 2 < f.door + f.way, 'glass of the lobby in a shop'); assert.ok(f.list.length > 0 && f.list.every((q) => q.x + q.w <= f.door + 0.01 || q.x >= f.door + f.way - 0.01)); assert.ok(P.every((p) => Math.abs(p.s - D[0].s) < 1e-9), 'one lobby, one seed'); }
  assert.equal(frontsOf(wall('GLS', { L: 9, shop: true }), 9).way, 0); const o = layout(wall('PWA', { L: 24, H: 45, floors: 14, shop: true, shops: 4, known: 4, kerb: 5 })); assert.ok(o.parts.filter((p) => p.p === 'door2').length === 1 && o.parts.some((p) => p.p === 'portal'), 'a great apartment house has a wide door between its shops');
});
test('the rail of a porch is open where the steps come up', () => {
  const posts = (x0, x1, gaps) => { const o = [x0 + 0.14, x1 - 0.14]; for (const [a, b] of gaps) o.push(a, b); return o.sort((a, b) => a - b); }; let rails = 0;
  for (const type of ['RWB', 'BRH', 'FRM', 'NGQ']) for (const kind of ['full', 'door']) for (let i = 0; i < 12; i++) { const o = layout(wall(type, { seed: 1000001 + i * 17, L: 5.4 + i * 0.2, H: 9, floors: 2, up: 1.1, stoop: true, porch: { kind, depth: 1.2, posts } })), s = o.stoops[0]; if (!s || !o.porch) continue;
    for (const p of o.parts) if (p.p === 'baluster' && !p.turn) { rails++; assert.ok(p.w > 0.2); assert.ok(p.x + p.w <= s.x - s.w / 2 + 0.05 || p.x >= s.x + s.w / 2 - 0.05, `${type} ${kind}: rail ${p.x.toFixed(2)} to ${(p.x + p.w).toFixed(2)}, steps ${(s.x - s.w / 2).toFixed(2)} to ${(s.x + s.w / 2).toFixed(2)}`); } } assert.ok(rails > 20, `${rails}`);
});
test('half of the lofts for goods have a freight entrance at their end, beside the shops', () => {
  let n = 0; for (let i = 0; i < 80; i++) { const o = layout(wall('LFB', { seed: 1000001 + i * 17, L: 22, H: 40, floors: 10, shop: true, shops: 3, known: 3 })), G = o.parts.filter((p) => p.p === 'gate' && p.c === 'gate'); if (!o.dock) continue; n++; assert.equal(G.length, 1); assert.equal(o.shops.length, 3); assert.ok(o.shops.every((s) => s.x + s.w < G[0].x - G[0].w / 2 - 0.2)); assert.ok(G[0].x + G[0].w / 2 < 21.9); } assert.ok(n > 25 && n < 55, `${n} of 80`);
  assert.ok(!layout(wall('LFB', { L: 12, H: 40, floors: 10, shop: true, shops: 2, known: 2 })).dock, 'none in a narrow house');
});
test('fire houses are where the city says, with red doors under the names of their companies', () => {
  const bins = Object.keys(FIRE); assert.ok(bins.length > 200 && bins.every((b) => /^[1-5]\d{6}$/.test(b))); assert.equal(FIRE[1000867], 'Engine 4  Ladder 15'); assert.ok(Object.values(FIRE).every((t) => /^((Engine|Ladder|Squad|Rescue) \d+( {2}|$))*$/.test(t)));
  for (const [L, n] of [[5.2, 1], [7.6, 1], [12.4, 2], [20, 3]]) for (const doorEnd of [false, true]) { const o = layout(wall('NGQ', { L, H: 13, floors: 3, g: 4.8, engine: 'Engine 4  Ladder 15', noShop: true, doorEnd })), G = o.parts.filter((p) => p.p === 'gateFire'), D = o.parts.filter((p) => /^door[12]$/.test(p.p)); assert.equal(G.length, n, `${L} m`); assert.equal(D.length, L > 6.2 ? 1 : 0); const all = [...G, ...D].sort((a, b) => a.x - b.x); all.forEach((p, i) => { assert.ok(p.x - p.w / 2 > 0.1 && p.x + p.w / 2 < L - 0.1, 'beside the house'); if (i) assert.ok(all[i - 1].x + all[i - 1].w / 2 < p.x - p.w / 2 - 0.2, 'two doors in one place'); }); assert.ok(G.every((p) => p.h > 3.5 && p.h < 4.8)); assert.equal(o.shops.length, 0); assert.equal(o.marks.length, 1); assert.ok(o.marks[0].y > G[0].h && o.marks[0].y < 4.8 && o.marks[0].w < L); }
});
test('a garage has posts at its gate, a shop its alarm and camera above the sign', () => {
  const [a, put] = list(); driveIn(put, 5, 3, 3.3, 0.3, () => 0.1); assert.deepEqual(a.filter((p) => p.p === 'bollard').map((p) => +p.x.toFixed(2)), [3.37, 6.63]); assert.ok(a.some((p) => p.p === 'goose') && a.some((p) => p.p === 'ebox')); assert.equal(a.filter((p) => p.p === 'stripe').length, 3);
  const [b, put2] = list(), s = { x: 1, w: 5, h: 3, door: 2, style: 0, awning: 0, shut: 0 }; services(put2, s, 'deli', 4.1, () => 0.1); assert.deepEqual(b.map((p) => p.p).sort(), ['ac', 'alarm', 'eye', 'vent']); for (const p of b) assert.ok(p.x - p.w / 2 > 1 && p.x + p.w / 2 < 6, p.p); assert.ok(b.filter((p) => p.p !== 'ac').every((p) => p.y > 4)); const [c, put3] = list(); services(put3, { ...s, awning: 1 }, 'books', 0, () => 0.1); assert.equal(c.length, 0);
  for (const p of [...a, ...b]) assert.ok(KID[p.p] !== undefined, p.p);
});
test('garages and workshops say what they are, on a board that fits their wall and hangs above all heads', () => {
  let park = 0, rates = 0, masts = 0, n = 0; for (const boro of [1, 3]) for (const use of [0, 4, 5]) for (const [L, H, floors] of [[5.2, 4.4, 1], [7.6, 5.4, 1], [15, 9.5, 2], [23, 19, 5]]) for (let i = 0; i < 25; i++) { const o = layout(wall('GAR', { L, H, floors, use, seed: boro * 1e6 + 90001 + i * 37 })), S = o.marks.filter((m) => m.trade); if (!use) { assert.equal(S.length, 0, 'nobody knows what it is'); continue; } n += S.length; assert.ok(S.length < 2); if (boro === 3 && H < 8.5) assert.ok(S.every((m) => m.trade === 'work'), 'low garages of Brooklyn mend cars'); if (use === 5) assert.ok(S.every((m) => m.trade === 'work'));
    for (const m of S) { const G = o.parts.filter((p) => p.p === 'gate'); assert.ok(m.text.length > 3 && m.h > 0.35); assert.ok(m.y > G[0].h + 0.25 && m.y + m.h < H - 0.1, `${m.text} at ${m.y} on a wall of ${H} m`); assert.ok(m.x - m.w / 2 > 0 && m.x + m.w / 2 < L, 'wider than the house'); if (m.trade === 'park') park++; if (m.mast) { masts++; assert.ok(m.mast.z > 3 && m.mast.z + m.mast.h < H, 'the box hangs too low or too high'); assert.ok(m.x + m.mast.x > 0.05); } if (m.rates) { rates++; assert.ok(G.every((p) => Math.abs(p.x - m.x - m.rates) > p.w / 2 + 0.33), 'the rates hang in the gate'); assert.ok(!o.parts.some((p) => p.p === 'ebox' && Math.abs(p.x - m.x - m.rates) < 0.5), 'the rates hang on the meters'); } } }
  assert.ok(park > 60 && masts > 25 && rates > 20 && n > 200, [park, masts, rates, n].join()); assert.equal(tradeSign(4, true, { x: 1, w: 1.5, h: 3, pier: 0.4, next: 0, roof: 9 }, () => 0.1), null, 'a door is no garage');
});
test('a corner house whose front is too narrow for a shop has the one round the corner, with a name and a door', () => {
  const box = (x, y, w, d) => [x, y, x + w, y, x + w, y + d, x, y + d]; for (const w of [2.2, 2.8, 3.2, 3.6, 4.2]) { const b = { bin: 3063632, type: TYPES.indexOf('TNL'), floors: 4, H: 15.6, gz: 5, g: 0, rise: 0, bays: 0, shops: 1, use: 2, wall: 1, trim: 13, corn: 20, roof: 0, year: 1900, flags: 1, front: 2, rings: [box(20, 20, w, 22)], kinds: [0, 3, 3, 0], lows: [0, 0, 0, 0], names: ['Corner Thrift'], tenants: { names: [{ text: 'Corner Thrift', kind: 'thrift', all: false, x: 0, y: 0 }], vacant: 0 }, solid: null, more: 0, num: 300, ox: 0, oy: 0 }; const S = buildChunk([b], { near: true, now: new Date('2026-12-22T18:00:00Z') }).shops.filter((s) => !s.wall); assert.ok(S.length >= 1, `${w} m`); assert.ok(S.some((s) => s.text === 'Corner Thrift'), `${w} m: ${S.map((s) => s.text)}`); }
});
test('the room and the door of a shop survive in the bits of its panes', () => {
  assert.deepEqual(TRADES, ROOMS); assert.equal(LAYERS, FIRST + ROOMS.length * 3); assert.equal(FILES.reduce((a, b) => a + b, 0), LAYERS); assert.equal((FILES[0] - FIRST) % 3, 0, 'a room is in one file'); for (const n of FILES.slice(1)) assert.equal(n % 3, 0); for (const k of KINDS) assert.ok(LOOK[k].room in ROOM, k);
  for (let r = 0; r < ROOMS.length; r++) for (const at of [null, 0.4, 2.7, 6]) { const f = 1 + roomBits(r) + doorBits(at, 6) + 4096 * 60 + (1 << 20); assert.ok(f < 2 ** 24); assert.equal(roomAt(f), r); assert.equal((f >> 12) & 255, 60); const d = doorAt(f, 6); if (at == null) assert.equal(d, null); else assert.ok(Math.abs(d - at) < 0.11, `${d} for ${at}`); } assert.equal(doorBits(3, WIDE / 10), 0); for (const s of [FLIP, TABLE, BILLS, OPEN]) assert.ok(s > 0 && s < 2 ** ROOMS.length);
});
test('the files of pictures are put together layer by layer, and a wrong one is refused', () => {
  const file = (n, v, w = 8) => ({ format: 1, type: 2, image: { depth: n }, mipmaps: [w, w / 2].map((s) => ({ width: s, height: s, data: new Uint8Array(s * s * n).map((_, i) => v + Math.floor(i / (s * s))) })) }); let room = null, at = 0; for (const [i, n] of FILES.entries()) { room = join(room, file(n, at), at, n); assert.ok(room, `file ${i}`); at += n; } for (const m of room.mipmaps) for (let l = 0; l < LAYERS; l++) assert.equal(m.data[l * m.width * m.height + 1], l); assert.equal(join(room, file(3, 0, 16), 0, 3), null, 'another size'); assert.equal(join(room, file(4, 0), 0, 3), null, 'another number of layers');
});
test('the pictures of the rooms are there for both settings and not too heavy', () => {
  for (const [q, most] of [['high', 8e6], ['low', 2.5e6]]) { let n = 0; for (let i = 0; i < FILES.length; i++) { const f = new URL(`../public/data/walk/shops/rooms${i}.${q}.ktx2`, import.meta.url); assert.ok(existsSync(f), `${f.pathname} is missing`); const b = readFileSync(f); assert.equal(b.readUInt32LE(32), FILES[i], `rooms${i}.${q}: layers`); n += statSync(f).size; } assert.ok(n < most, `${q}: ${n} bytes`); }
});
test('second lines of a sign are in the tongue of the quarter, telephones in its area', () => {
  assert.equal(tongueAt(-73.9975, 40.7155)?.t, 'zh'); assert.equal(tongueAt(-73.8303, 40.7596)?.t, 'zh'); assert.equal(tongueAt(-73.9772, 40.7582), null); assert.match(areaAt(-73.98, 40.76, 0.5), /^(212|646|332|917)$/); assert.match(areaAt(-73.98, 40.67, 0.2), /^(718|347|929|917)$/); assert.ok(typeof lineOf('deli', '', 0.1, 0.5) === 'string'); assert.ok(GONE.length > 5); for (const [k, v] of Object.entries(TUBES)) { assert.ok(KINDS.includes(k), k); assert.ok(typeof v[0] === 'number' && v.length > 1); }
});
test('every number, company and shop asks for letters that exist, told apart as the picture does it', () => {
  const box = (x, y, w, d) => [x, y, x + w, y, x + w, y + d, x, y + d], T = (t) => TYPES.indexOf(t), house = (o) => ({ bin: 1090001, type: T('INT'), floors: 30, H: 120, gz: 5, g: 0, rise: 0, bays: 0, shops: 2, use: 0, wall: 1, trim: 13, corn: 20, roof: 0, year: 1965, flags: 1, front: 1, rings: [box(20, 20, 46, 30)], kinds: [0, 3, 0, 0], lows: [0, 0, 0, 0], names: [], solid: null, more: 0, num: 300, ox: 0, oy: 0, ...o });
  let big = 0, texts = 0; const letters = { cells: 192, size: [0.25, 1 / 48], get(t, f) { texts++; assert.ok(typeof t === 'string' && t.length, 'no text'); assert.ok(Number.isInteger(f) && f >= 0 && f < 12, `"${t}" in face ${f}`); return { x: 0, y: 0, w: 200, h: 40, cell: 0 }; } };
  for (const b of [house({}), house({ bin: 1000867, type: T('NGQ'), floors: 3, H: 13, year: 1900, shops: 0, flags: 0, num: 42, rings: [box(20, 20, 15, 25)] }), house({ bin: 1090777, type: T('LFB'), floors: 9, H: 40, year: 1910, rings: [box(20, 20, 23, 30)] })]) { const c = buildChunk([b], { near: true, now: new Date('2026-12-22T18:00:00Z') });
    for (const s of [...c.shops, ...c.doors]) { const out = []; (s.w ? signsOf : numberOf)(s, letters, out, 0, 0, 5); assert.equal(out.length % 20, 0); assert.ok(out.every(Number.isFinite), s.text); if (s.trade === 'fire') { big++; assert.match(s.text, /^(Engine|Ladder)/); assert.ok(out.length === 20 && out[7] === s.h && out[2] === s.y0, 'one board'); } } for (const s of c.doors) { assert.ok(!s.w, 'a door is no shop'); if (s.size) { big++; const out = []; numberOf(s, letters, out, 0, 0); assert.equal(out[7], s.size[1]); assert.equal(out[6], s.size[0]); } } }
  assert.ok(big >= 2, `${big} big numerals or companies`); assert.ok(texts > 6);
});
