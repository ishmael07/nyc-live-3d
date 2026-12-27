// Which shops stand in which house: the file of names, the words on the signs, who gets which front, the hours, December, and stoops that leave room to walk.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { KINDS, QUARTERS, LOOK, LIKELY, PANE, CHALK, namesOf, isPlain, open, served } from '../src/walk/city/trades.js';
import { readNames, writeNames, sumOf, setTile } from '../src/walk/city/names.js';
import { hourOf, festive, dressed, litShare } from '../src/walk/city/tenants.js';
import { TYPES, TRADES } from '../src/walk/city/grammar.js';
import { relate } from '../src/walk/city/lots.js';
import { plan, dress } from '../src/walk/city/walls.js';
import { buildChunk } from '../src/walk/city/chunk.js';
import { readSolids } from '../src/walk/city/solids.js';
import { chunkAt, chunkTile, SIZE } from '../src/walk/tile.js';
import { tongueAt } from '../src/walk/city/front/words.js';
import { footOf } from '../src/walk/city/front/uprights.js';
import { sign, kindOf, ADULT, INSIDE, person, alike, DEAD, COMPANY, SAYS } from '../scripts/shops/trade.mjs';
import { permit, filing, UP, LIT, DARK } from '../scripts/shops/permits.mjs';

const T = (t) => TYPES.indexOf(t), box = (x, y, w, d) => Float64Array.of(x, y + d, x, y, x + w, y, x + w, y + d);
const house = (o) => ({ bin: 4000001, type: T('TNL'), floors: 5, H: 17, gz: 5, g: 0, rise: 0, bays: 0, shops: 2, use: 0, wall: 1, trim: 13, corn: 20, roof: 0, year: 1900, flags: 1, front: 1, rings: [box(20, 20, 7.6, 22)], kinds: [0, 3, 0, 0], lows: [0, 0, 0, 0], names: [], solid: null, more: 0, num: 12, ox: 0, oy: 0, ...o });
const noon = new Date('2026-06-10T16:30:00Z'), night = new Date('2026-06-11T06:30:00Z'), xmas = new Date('2026-12-24T17:00:00Z');
const file = new URL('../public/data/walk/shops.pmtiles', import.meta.url).pathname;

test('every trade knows how it looks and the plain words for it, and nobody is made up', () => {
  for (const k of KINDS) { assert.ok(LOOK[k], k); assert.ok(TRADES.includes(LOOK[k].room), `${k}: ${LOOK[k].room}`); } assert.equal(new Set(KINDS).size, KINDS.length); assert.ok(KINDS.length < 128, 'seven bits in the file');
  for (const q of QUARTERS) for (const k of Object.keys(LIKELY[q])) assert.ok(KINDS.includes(k), `${q}: ${k}`); for (const k of KINDS) { const l = namesOf(k); assert.ok(l.length, `no word for ${k}`); for (const t of l) { assert.ok(t.length <= 28, t); assert.ok(k === 'empty' || isPlain(t), `${k}: ${t} is a name`); } } for (const t of ["Sal's Pizza", 'Golden Bowl', 'Rossi Bakery', 'Maison Aurelle']) assert.ok(!isPlain(t), t);
});
test('names written to the file come back the same', () => {
  const t = { sum: 4000000123, quarter: [0, 3, 8, 1], depth: [40, 0, 255, 31], shops: [[1, { fronts: 3, vacant: 1, names: [{ text: 'Café Élan', kind: 'cafe', all: false, x: 1, y: 0 }, { text: 'Joe’s Pizza', kind: 'fast', all: false, x: 0, y: 1 }] }], [3, { fronts: 1, vacant: 0, names: [{ text: 'Grand Store', kind: 'fashion', all: true, x: 0, y: 0 }] }]] };
  const r = readNames(writeNames(t)); assert.equal(r.sum, t.sum); assert.deepEqual([...r.quarter], t.quarter); assert.deepEqual([...r.depth], t.depth); assert.deepEqual([...r.shops], t.shops); const none = readNames(writeNames({ sum: 1, quarter: [0], depth: [0], shops: [] })); assert.equal(none.shops.size, 0);
});
test('signs carry names, not companies, branches, persons or practices', () => {
  assert.equal(sign('MAGNOLIA BAKERY', true), 'Magnolia Bakery'); assert.doesNotMatch(sign('Prince Street Pizza LLC') || '', /LLC/); assert.ok(!/Soho/i.test(sign('Blue Bottle Coffee - SoHo') || '')); assert.ok(INSIDE.test('ARAMARK AT 55 WATER ST') && INSIDE.test('NYSE CAFE')); assert.ok(ADULT.test('XXX Video')); assert.ok(!ADULT.test('Essex Street Market')); assert.ok(person('John Smith') || person('Maria Rodriguez'));
  assert.equal(kindOf(null, 'dental_clinic').plain, 'Dental'); assert.equal(kindOf(null, 'legal_service').plain, 'Law Office'); assert.equal(kindOf(null, 'thai_restaurant').kind, 'restaurant'); assert.equal(kindOf(null, 'zoo'), null);
});
const put = (b, info) => { const [i, j] = chunkAt(1, 1), [tx, ty] = chunkTile(i, j); setTile(tx, ty, { n: 1, sum: b.sum, quarter: Uint8Array.of(QUARTERS.indexOf(info.quarter || 'village')), depth: Uint8Array.of((info.depth ?? 5) * 10), shops: new Map(info.fronts ? [[0, info]] : []) }); return () => setTile(tx, ty, null); };
test('a house has the shops that are in the lists, each once and at its place', () => {
  const b = house({ shops: 0, flags: 0 }); relate([b]); assert.equal(b.at, 0); assert.equal(b.sum, sumOf([b])); const undo = put(b, { fronts: 2, vacant: 0, names: [{ text: 'East Side Books', kind: 'books', x: 0.9, y: 0 }, { text: 'West Side Shoes', kind: 'shoes', x: 0.1, y: 0 }] });
  const far = buildChunk([b], { now: noon }), c = buildChunk([b], { near: true, now: noon }), again = buildChunk([b], { near: true, now: noon }); undo(); assert.ok(far.mesh.n); const s = c.shops.filter((q) => !q.wall && q.text); assert.deepEqual(s.map((q) => q.text).sort(), ['East Side Books', 'West Side Shoes']); assert.ok(s.every((q) => q.real)); const at = (t) => s.find((q) => q.text === t).x; assert.ok(at('East Side Books') > at('West Side Shoes')); assert.deepEqual(c.shops, again.shops);
});
test('an empty front has no name and no light, and a house without shops in the lists gets none', () => {
  const b = house({}); relate([b]); let undo = put(b, { fronts: 2, vacant: 1, names: [{ text: 'Corner Books', kind: 'books', x: 0, y: 0 }] }); const c = buildChunk([b], { near: true, now: noon }); undo(); const s = c.shops.filter((q) => !q.wall); assert.equal(s.length, 2); const e = s.find((q) => !q.text); assert.ok(e && !e.lit && e.shut === 2);
});
test('shops shut by night and not by day; a light picture at night counts as day', () => {
  assert.ok(open('cafe', 12, 0.5)); assert.ok(!open('fashion', 3, 0.5)); assert.equal(hourOf(undefined, noon), 12.5); assert.equal(hourOf(undefined, night), 2.5); assert.equal(hourOf(0, night), 13); assert.ok(hourOf(1, noon) > 18);
  const L = Array.from({ length: 30 }, (_, i) => house({ bin: 4000100 + i * 7, rings: [box(20 + i * 8, 20, 7.6, 22)] })), shut = (now) => buildChunk(L, { near: true, now }).shops.filter((s) => !s.wall && s.shut === 1).length; assert.equal(shut(noon), 0, 'shutters at noon'); assert.ok(shut(night) > 8, 'nobody has pulled his shutter down'); const at = (hour) => buildChunk(L, { near: true, now: noon, hour }).shops.filter((s) => !s.wall && s.shut === 1).length; assert.ok(at(3.5) > 8, 'the game says it is half past three at night'); assert.ok(at(22) > 0 && at(22) < at(3.5), 'some are open late'); assert.equal(at(13), 0);
});
test('words on the panes belong to the trade and lie on a pane, and nobody is open behind a shutter', () => {
  for (const [k, v] of Object.entries(PANE)) { assert.ok(KINDS.includes(k), k); assert.equal(typeof v[v.length - 1], 'number'); assert.ok(v.length > 1 && v.slice(0, -1).every((t) => t.length < 28), k); }
  const L = Array.from({ length: 40 }, (_, i) => house({ bin: 4000900 + i * 7, rings: [box(20 + i * 8, 20, 7.6, 22)] })), S = (now) => buildChunk(L, { near: true, now }).shops.filter((s) => !s.wall), day = S(noon), some = day.filter((s) => s.words); assert.ok(some.length > 5 && some.length < day.length, `${some.length} of ${day.length}`);
  for (const s of day) { if (s.words) assert.ok(PANE[s.kind].includes(s.words), `${s.kind}: ${s.words}`); if (s.pw) assert.ok(Math.abs(s.pane) + s.pw / 2 <= s.w / 2 + 0.3, 'beside the front'); } assert.ok(S(night).every((s) => s.shut !== 1 || (!s.neon && !s.words)));
});
test('fruit, flowers, firs and boards stand under the window: beside the door, open shops only, 2.2 m stay free', () => {
  for (const k of Object.keys(CHALK)) assert.ok(KINDS.includes(k), k); const kinds = ['grocery', 'flowers', 'deli', 'cafe', 'bar'], day = new Date('2026-12-20T17:00:00Z'); const at = (now, depth) => { let n = 0; for (let i = 0; i < 40; i++) { const b = house({ bin: 4200000 + i * 13, rings: [box(20, 20, 7.6, 22)] }); relate([b]); const undo = put(b, { depth, fronts: 1, vacant: 0, names: [{ text: `Name ${i}`, kind: kinds[i % 5], x: 0.5, y: 0 }] }), c = buildChunk([b], { near: true, now }); undo(); const s = c.shops.find((q) => !q.wall && q.text);
    for (let k = 0; k < c.boxes.length; k += 5) { n++; const [x, y, , w, d] = c.boxes.slice(k, k + 5), out = 20 - (y - d / 2); assert.ok(out <= depth - 2.15, `${out} of ${depth} m`); assert.ok(x - w / 2 > 19.9 && x + w / 2 < 27.7); } if (s.chalk) assert.ok(CHALK[s.kind].includes(s.chalk)); } return n; };
  assert.ok(at(day, 4.6) > 20, 'nothing before the shops'); assert.equal(at(day, 3), 0); assert.ok(at(night, 4.6) < 6, 'only what is open all night');
});
test('every name can be read against its board or its cloth', () => {
  const bright = (v) => [0, 8, 16].reduce((a, k, i) => a + [0.21, 0.72, 0.07][i] * (((v >>> k) & 255) / 255) ** 2, 0); let n = 0;
  for (const quarter of QUARTERS) for (const kind of Object.keys(LOOK)) for (let i = 0; i < 40; i++) { const t = dressed({ text: 'Name', kind, real: true }, { b: { quarter, flags: 0 }, type: 'TNL' }, { w: 5, shut: 0 }, 14, (i * 0.6180339 + 0.01) % 1); if (t.board === 'm') continue; const a = bright(t.board === 'w' ? t.cloth : t.back), b = bright(t.ink); n++; assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) > 2, `${kind} on ${t.board}`); }
  assert.ok(n > 5000);
});
test('December: wreaths and lights from the first to the sixth of January', () => {
  for (const [d, y] of [['2026-11-30T17:00:00Z', 0], ['2026-12-01T06:00:00Z', 1], ['2026-12-24T17:00:00Z', 1], ['2027-01-06T17:00:00Z', 1], ['2027-01-07T17:00:00Z', 0], ['2026-06-10T16:00:00Z', 0]]) assert.equal(festive(new Date(d)), !!y, d);
  const L = Array.from({ length: 24 }, (_, i) => house({ type: T('ITL'), bin: 4000300 + i * 11, floors: 4, H: 14, shops: 0, flags: 0, rise: 1.6, rings: [box(20 + i * 7.4, 20, 7, 16)] })), n = (now) => buildChunk(L, { near: true, now }).inst.length / 16; assert.ok(n(xmas) > n(noon) - 40, 'decoration'); assert.deepEqual(buildChunk(L, { near: true, now: noon }).inst, buildChunk(L, { near: true, now: noon }).inst);
});
test('stoops leave 2.2 m of the sidewalk, on narrow ones they turn along the wall', () => {
  let n = 0, turned = 0; for (const kerb of [3.2, 3.8, 4.5, 6]) for (let i = 0; i < 40; i++) { const b = house({ type: T('ITL'), bin: 4100000 + i * 17, floors: 4, H: 14, shops: 0, flags: 0, rise: 1.2 + (i % 5) * 0.22, rings: [box(20, 20, 6.6, 16)] }); b.kerb = kerb; const h = plan(b, 0, 0, 46), w = h.walls.find((q) => q.main); buildChunk([b], { near: true, now: noon }); const o = dress(h, w); if (!o.stoops[0]) continue; n++; const c = buildChunk([b], { near: true, now: noon }).boxes; for (let k = 0; k < c.length; k += 5) assert.ok(c[k + 4] <= Math.max(kerb - 2.2, 0.85) + 0.45, `kerb at ${kerb} m, steps ${c[k + 4].toFixed(2)} m deep`); if (c[3] > 3.4) turned++; }
  assert.ok(n > 60, `${n} stoops`); assert.ok(turned > 5, `${turned} turned`);
});
test('the file of shops belongs to these houses', { skip: !fs.existsSync(file) }, async () => {
  const openFile = (p) => { const fd = fs.openSync(p); return new PMTiles({ getKey: () => p, getBytes: async (o, l) => { const b = Buffer.alloc(l), n = fs.readSync(fd, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + n) }; } }, undefined, async (b, c) => { if (c < 2) return b; const u = gunzipSync(Buffer.from(b)); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); }); }, read = async (f, x, y) => { const r = await f.getZxy(15, x, y); if (!r) return null; let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = new Uint8Array(gunzipSync(u)); return u; };
  assert.ok(fs.statSync(file).size < 6e6, `${fs.statSync(file).size} bytes`); const names = openFile(file), map = new URL('../public/data/map/', import.meta.url).pathname, solids = JSON.parse(fs.readFileSync(`${map}solids.json`)).files.map((f) => openFile(map + f.url)); const { toLocal } = await import('../src/geo.js'), { tileAt } = await import('../src/walk/tile.js'); let shops = 0;
  for (const [lng, lat] of [[-74.0047, 40.7348], [-73.9772, 40.7585], [-73.8912, 40.7466], [-73.9762, 40.6716]]) { const [x, y] = tileAt(...toLocal(lng, lat)); let u = null; for (const f of solids) u ||= await read(f, x, y); const { list } = readSolids(u, SIZE), t = readNames(await read(names, x, y)); assert.equal(t.n, list.length); assert.equal(t.sum, sumOf(list)); assert.equal(t.depth.length, list.length); for (const [id, s] of t.shops) { assert.ok(id < list.length); assert.ok(s.fronts >= 1 && s.names.length + s.vacant <= Math.max(s.fronts, 1) + 0.5, `${s.names.length}+${s.vacant} of ${s.fronts}`); shops += s.names.filter((q) => q.text).length; for (const q of s.names) { assert.ok(KINDS.includes(q.kind) && q.text.length <= 30, q.text); if (!q.text) continue; /* only its trade is in the registers */ assert.ok(!ADULT.test(q.text) && !/ARAMARK|SODEXO|CAFETERIA/i.test(q.text), q.text); } } }
  assert.ok(shops > 800, `${shops} real names in four squares`);
});
test('chains that serve over a counter have no white cloth behind their glass', () => {
  for (const n of ["McDonald's", 'Panda Express', "Raising Cane's Chicken Fingers", 'KFC', 'Popeyes Louisiana Kitchen', 'The Halal Guys', 'Crown Fried Chicken', 'Subway', "Gray's Papaya"]) { assert.equal(served(n, 'restaurant'), 'fast', n); assert.equal(LOOK[served(n, 'restaurant')].room, 'fast'); }
  for (const n of ['Starbucks Coffee', "Dunkin'", 'Blank Street Coffee']) assert.equal(served(n, 'restaurant'), 'cafe', n); for (const n of ['Balthazar', "Katz's Delicatessen", 'Lombardi Pizza', 'Digby Bistro', "Nathaniel's", '']) assert.equal(served(n, 'restaurant'), 'restaurant', n);
  for (const [n, k] of [['Duane Reade', 'pharmacy'], ['CVS/pharmacy', 'pharmacy'], ['Target Store T-3371', 'grocery'], ['Whole Foods Market', 'grocery'], ['Best Deli & Grill', 'deli']]) assert.equal(served(n, 'deli'), k, n); assert.equal(served('Subway Shoes', 'shoes'), 'shoes'); assert.equal(served("McDonald's Hardware", 'hardware'), 'hardware');
});

test('around Times Square the shops are open till after midnight, banks are not', () => {
  const at = (hour, awake, kind = 'fashion') => { let n = 0; for (let i = 0; i < 60; i++) if (dressed({ text: 'Name', kind, real: true }, { b: { quarter: 'main', flags: 0, awake }, type: 'TNL' }, { w: 6, shut: 0 }, hour, i / 60).shut) n++; return n; };
  assert.ok(at(23.2, false) > 10); assert.equal(at(23.2, true), 0); assert.ok(at(4, true) > 10); assert.equal(at(22, true, 'bank'), at(22, false, 'bank'));
});

// what the plan of the shops asks for: true names, signs as they are
const front = (o, k = 0) => { const b = house({ bin: 4300000 + k * 13, shops: 0, flags: 0, ...o.house }); relate([b]); const undo = put(b, { fronts: 1, vacant: 0, names: [], ...o }), c = buildChunk([b], { near: true, now: noon }); undo(); return { c, s: c.shops.filter((q) => !q.wall && !q.trade) }; };
test('chains and shops of two words keep their names, persons and firms do not get on a sign, dead chains are out', () => {
  for (const [n, k] of [['Foot Locker', 'shoes'], ['Kids Foot Locker', 'shoes'], ['Duane Reade', 'pharmacy'], ['Dollar Tree', 'discount'], ['Capital One', 'bank'], ['Crown Fried Chicken', 'fast'], ['Paris Baguette', 'cafe'], ['Flagstar Bank', 'bank'], ['GEM Pawnbrokers', 'pawn'], ['Church Deli', 'deli'], ["Yankee's Pizza", 'fast'], ['Hobby Lobby', 'gifts'], ['Floor & Decor', 'home'], ['Tower Cleaners', 'laundry']]) { const t = sign(n); assert.ok(t && !person(t, k), `${n}: ${t}`); }
  for (const [n, k] of [['Maria Lopez', 'hair'], ['Maria Lopez', 'deli'], ['John Smith', 'office'], ['Xiao Chen', 'spa'], ['David Cohen', 'medical'], ['J Rodriguez', 'deli']]) assert.ok(person(sign(n) || n, k), n);
  for (const n of ['Amazon Locker - Zenith', 'EV Charging Station', 'ARAMARK AT 55 WATER ST', 'Lincoln Hospital', 'Conference Center']) assert.equal(sign(n), '', n);
  for (const n of ['RadioShack', 'Payless ShoeSource', 'Sprint', "Modell's Sporting Goods", 'Party City', 'Boston Market', 'Rite Aid']) assert.ok(DEAD.test(n), n); for (const n of ['Sprinkles', 'Radio City', 'Partytime', 'Boston Shoes', 'Searsucker']) assert.ok(!DEAD.test(n), n);
  assert.ok(COMPANY.test('ADIL ENTERPRISES INC') && !SAYS.test(sign('ADIL ENTERPRISES INC', true) || '')); assert.equal(sign('NG MINI MARKET CORP', true), 'Ng Mini Market'); assert.ok(SAYS.test('Ng Mini Market')); assert.ok(alike('22 Pell Hair Salon', 'Pell 22 Hair Salon') && alike('Don Alex Meat Market', 'Don Alex Food Market', true) && !alike('New York Bagels', 'New York Pizza', false) && !alike('Golden Krust', 'Golden Nails', true)); assert.ok(alike('New Chinatown Restaurant', 'Chinatown Restaurant', true) && alike('Famous Original Sample Pizza', 'Original Sample Pizza', true) && alike('Tia Sample Restaurant', 'La Tia Sample', true) && !alike('Kids Foot Locker', 'Foot Locker', true) && !alike('New Deli', 'La Bodega', true) && !alike('New Sample Nails', 'Sample Nails', false)); assert.equal(sign('BANK OF AMERICA FINANCIAL CENTER', true), 'Bank of America');
});
test('a permit for a sign says whose it is, whether it is lit and whether it stands out', () => {
  const p = (t) => permit(t); assert.deepEqual(p('INSTALLATION OF ILLUMINATED ACCESSORY WALL SIGN - IN PROPERTY LINES - KEY FOOD.'), { name: 'KEY FOOD', f: LIT }); assert.equal(p('INSTALL NON-ILLUMINATED DOUBLE FACED PROJECTING SIGN (BLUE CAFE)').f, UP | DARK); assert.equal(p('INSTALL NON-ILLUMINATED DOUBLE FACED PROJECTING SIGN (BLUE CAFE)').name, 'BLUE CAFE'); assert.equal(p('REMOVAL OF EXISTING SIGN (OLD SHOP)'), null); assert.equal(p('INSTALL ILLUMINATED SIGN (SEE DRAWINGS)').name, ''); assert.equal(p('ERECT ILLUMINATED WALL SIGN AS PER PLAN, FOOT LOCKER STORE').name, 'FOOT LOCKER'); assert.equal(p(''), null);
  assert.deepEqual(filing({ job_status: 'R', sign_type: 'WALL', text_on_sign: 'PIZZA', sign_projection: '36', sign_illumination_type: 'DIRECT' }), { name: 'PIZZA', f: UP | LIT }); assert.equal(filing({ job_status: 'R', sign_type: 'ROOF' }), null);
});
test('a front without a name has a word for its trade when the registers know it, else a bare board', () => {
  let words = 0, retail = 0; for (let i = 0; i < 40; i++) { const a = front({ names: [{ text: '', kind: 'nails', x: 0, y: 0 }] }, i).s[0]; assert.equal(a.kind, 'nails'); assert.ok(isPlain(a.text), a.text); assert.ok(!a.real); words++; const b = front({}, i).s[0]; assert.equal(b.text, ''); assert.ok(!b.mark, 'light on a bare board'); assert.notEqual(b.kind, 'empty'); const c = front({ names: [{ text: '', kind: 'shop', x: 0, y: 0 }] }, i).s[0]; assert.ok(!c.text || isPlain(c.text)); if (c.text) retail++; assert.doesNotMatch(c.kind, /restaurant|office|medical|school|bank/); } assert.ok(words === 40 && retail > 24 && retail < 40, `${retail}`);
});
test('signs are lit as often as the permits say, less under protection, and as a permit says for its own shop', () => {
  const share = (bin, quarter, f = 0, held = false) => { let n = 0, m = 0; for (let i = 0; i < 1500; i++) for (const kind of ['deli', 'restaurant', 'fashion', 'nails', 'hair']) { const t = dressed({ text: 'Name', kind, real: true, f }, { bin, b: { quarter, flags: 0, tongue: { t: 'en', k: 0, held } }, type: 'TNL' }, { w: 5, shut: 0 }, 14, (i * 0.6180339 + 0.01) % 1); if (t.lit) { n++; if (t.mark) m++; } } return m / n; };
  const near = (v, a, b) => assert.ok(v > a && v < b, v.toFixed(2)); near(share(1000001, 'midtown'), 0.52, 0.7); near(share(3000001, 'main'), 0.7, 0.88); near(share(1000001, 'soho', 0, true), 0.2, 0.44); near(share(3000001, 'village'), 0.6, 0.88); assert.ok(tongueAt(-74.0, 40.724).held && !tongueAt(-73.9217, 40.701)?.held && tongueAt(-73.997, 40.7145).up > 0.3); assert.equal(share(3000001, 'main', LIT), 1); assert.equal(share(3000001, 'main', DARK), 0); assert.ok(litShare(3e6, false, 'l') > litShare(3e6, false, 'p'));
});
test('tall boards on end stand out over the shop, clear of the walkers, below the roof and beside the fire escapes', () => {
  let n = 0; for (let i = 0; i < 60; i++) { const { c, s } = front({ quarter: 'main', names: [{ text: 'Name', kind: 'deli', x: 0, y: 0, f: UP }] }, i), q = s[0]; if (q.hang !== 4) continue; n++; const z = footOf(q); assert.ok(z > 3, z); assert.ok(q.bladeH >= 2 && q.bladeH <= 7.01, q.bladeH); assert.ok(z + q.bladeH < 17, 'over the roof'); assert.ok(q.blade - 0.3 >= 0.7 && q.blade - 0.3 <= 1.2); assert.ok(Math.abs(q.bladeX) < q.w / 2); assert.ok(c.inst.length); } assert.ok(n > 25, `${n} of 60`);
});
test('a great store takes the whole front of its house, others keep to the usual width', () => {
  const wide = { rings: [box(20, 20, 40, 25)], type: T('TAX'), floors: 2, H: 9 }, w = (o) => front({ names: [{ text: 'Big Store', kind: 'grocery', x: 0.5, y: 0 }], house: wide, ...o }).s; assert.ok(Math.max(...w({ wide: true }).map((q) => q.w)) > 34); assert.ok(Math.max(...w({}).map((q) => q.w)) < 16);
  const t = { sum: 5, quarter: [0], depth: [1], shops: [[0, { fronts: 2, wide: true, vacant: 0, names: [{ text: '', kind: 'shop', all: false, x: 0, y: 0 }, { text: 'A', kind: 'deli', all: false, x: 1, y: 1, f: UP | LIT }] }]] }; assert.deepEqual([...readNames(writeNames(t)).shops], t.shops);
});
test('no private person gets her name on a sign because a list gives her first name as a brand', async () => {
  const { priv } = await import('../scripts/shops/trade.mjs');
  for (const [t, k, b] of [['Anna Example', 'hair', 'Anna'], ['Example Paula', 'beauty', 'Example'], ['Peter Sample', 'fashion', ''], ['Maria Sample', 'jewelry', ''], ['Robin Example', 'gallery', '']]) assert.ok(priv(t, k, b, 1), t);
  for (const [t, k, b, n] of [['Paul Stuart', 'fashion', 'Paul Stuart', 1], ['Kenneth Cole', 'shoes', '', 2], ['Heads Barbershop', 'hair', 'Heads', 1], ['Foot Locker', 'shoes', 'Foot Locker', 1], ["Rosa's Pizza", 'fast', '', 1]]) assert.ok(!priv(t, k, b, n), t);
});
