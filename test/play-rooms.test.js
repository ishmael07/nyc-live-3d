// Rooms behind the doors: which doors open, that every kind of shop can be furnished in every size, that one gets from the door to the counter, and that stock, prices and pictures fit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readSolids } from '../src/walk/city/solids.js';
import { buildChunk } from '../src/walk/city/chunk.js';
import { relate } from '../src/walk/city/lots.js';
import { KINDS } from '../src/walk/city/trades.js';
import { doorsOf, planOf, into, out, nearest, depthOf } from '../src/walk/play/rooms/doors.js';
import { build, STYLE } from '../src/walk/play/rooms/build.js';
import { HOUSES } from '../src/walk/play/rooms/houses.js';
import { gridOf, pathOf, push, clearTo } from '../src/walk/play/rooms/path.js';
import { TRADE, canEnter, tradeOf, wares, menu, sheetOf, greet } from '../src/walk/play/rooms/stock.js';
import { lay, LIST, OWNS, SHEET, OWN, pics } from '../src/walk/play/rooms/pictures.js';
import { W } from '../src/walk/shade.js';
import { raster, placeOf, blocked, hold, sight, heightAt, ringPush, ringClear } from '../src/walk/play/rooms/roof.js';
import { DECKS, FLATS_TO_RENT, flatAt } from '../src/walk/play/rooms/places.js';
import { FLATS } from '../src/walk/play/rooms/houses.js';

const front = (Wd, seed = 0.5) => { const m = Math.max(2, Math.round(Wd / 1.9)), q = Wd / m, dr = Wd < 5 ? Math.floor(seed * (m - 1)) : m >> 1; return { bays: Array.from({ length: m }, (_, i) => [i * q, (i + 1) * q, i === dr]), door: (dr + 0.5) * q }; };
const shop = (layout, Wd, D, o = {}) => ({ layout, W: Wd, D, H: 3.6, h: 3.05, P: 0.032, sill: 0.32, T: 0, niche: 0.76, seed: 0.5, low: true, rain: 0, ...front(Wd, o.seed), ...o });

test('every trade has a layout, wares with prices, a menu and something to say', () => {
  for (const k of KINDS) { if (!canEnter(k)) continue; const [l] = TRADE[k]; assert.ok(STYLE[l] || HOUSES[l], `${k}: ${l}`); } assert.equal(tradeOf('restaurant', 'Joe’s Pizza'), 'pizza'); for (const [k, n, t] of [['deli', 'Corner Pharmacy', 'pharmacy'], ['restaurant', 'Big Burger', 'fast'], ['deli', 'Sunny Grocery', 'deli'], ['books', 'The Coffee Table Books', 'books'], ['fast', 'Snail Bar', 'fast']]) assert.equal(tradeOf(k, n, 0.6), t, n); assert.ok(TRADE[tradeOf('fast', '', 0.2)]);
  for (const k of Object.keys(TRADE)) { const L = wares(k, 0.37); assert.deepEqual(L, wares(k, 0.37)); for (const w of L) { assert.ok(Number.isInteger(w.price) && w.price >= 0 && w.price < 40000, `${k} ${w.name}`); assert.ok(w.name.length < 40); } assert.equal(menu(k, 0.3).length, 3); assert.ok(greet(TRADE[k][0], 0.4)); assert.ok(sheetOf(k, 'Name', ['8 am', '9 pm'], 0.2).menu); }
});
test('the pictures of the goods fit on their sheet and do not overlap', () => {
  for (const [list, size] of [[LIST, SHEET], [OWNS, OWN]]) { const A = [...lay(list, size)]; assert.equal(A.length, list.length); for (const [n, [x, y, w, h]] of A) { assert.ok(x >= 0 && y >= 0 && x + w <= size && y + h <= size, n); for (const [m, [a, b, c, d]] of A) if (m !== n) assert.ok(x + w <= a || a + c <= x || y + h <= b || b + d <= y, `${n} on ${m}`); } } assert.throws(() => pics('nonsense'));
});
test('every shop can be furnished, wide and narrow: finite corners, a budget, one counter one can walk to', () => {
  for (const l of Object.keys(STYLE)) for (const [w, d, low, seed] of [[2.8, 6, true, 0.2], [5.6, 12, true, 0.5], [9.5, 16, false, 0.8]]) {
    const r = build(shop(l, w, d, { low, seed })), what = `${l} ${w} m`; assert.ok(r.tris < (low ? 42000 : 75000), `${what}: ${r.tris} triangles`); assert.ok(r.solid.pos.every(Number.isFinite), what); assert.equal(r.solid.lit.length, r.solid.n * 4); assert.equal(r.leaves.length, 1); assert.ok(r.lamps.length > 0 && r.lamps.length <= 6);
    for (let i = 0; i < r.solid.pos.length; i += 3) { const x = r.solid.pos[i], y = r.solid.pos[i + 1], z = r.solid.pos[i + 2]; if (x < -0.12 || x > w + 0.12 || y < -0.05 || y > d + 0.12 || z < -0.05 || z > 3.75) assert.fail(`${what}: something sticks out at ${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`); }
    const room = { ...r, lo: r.niche }, g = { n: r.grid.n, m: r.grid.m, a: r.grid.a }, at = [r.door, r.niche + 0.6], till = r.marks.filter((m) => m.kind === 'counter'); assert.equal(till.length, 1, `${what}: ${till.length} counters`); assert.ok(pathOf(g, at, [till[0].x, till[0].y]), `${what}: no way to the counter`); assert.ok(r.boxes.every((b) => Math.hypot(b.x - r.door, b.y - 1.3) > 0.25), `${what}: something stands in the door`);
    for (const s of r.spots) assert.ok(s.x > 0 && s.x < w && s.y > 0 && s.y < d, `${what}: ${s.kind} outside`); const q = [r.door, r.niche + 0.6]; push(q, 0.27, room, r.boxes); assert.ok(Math.hypot(q[0] - r.door, q[1] - r.niche - 0.6) < 0.45, `${what}: no room to stand behind the door`);
  }
});
test('a wide shop is not empty in the middle, and nobody waits in the doorway', () => {
  for (const l of ['pizza', 'coffee', 'diner', 'bar', 'bakery', 'nails', 'phone', 'office', 'fast', 'jewelry', 'gallery']) { const r = build(shop(l, 13.5, 11, { low: false })), n = r.boxes.filter((b) => b.x > 3.5 && b.x < 10 && b.y > 2.5 && b.y < 9.5).length; assert.ok(n >= 4, `${l}: ${n} things in the middle`); assert.ok(r.tris < 50000, `${l}: ${r.tris}`); for (const [W, D] of [[7.5, 4], [4, 6]]) for (const s of build(shop(l, W, D)).spots) if (s.kind === 'line' || s.kind === 'look') assert.ok(Math.abs(s.x - build(shop(l, W, D)).door) > 0.8 || s.y > 1.7, `${l}: somebody stands in the door`); }
});
test('walls hold, the door lets through, and the eye stays inside', () => {
  const room = { W: 5, D: 8, F: 0.18, lo: 0.74 }, box = [{ x: 2, y: 4, h: 0.3, l: 1, w: 0.6, top: 1 }]; for (let i = 0; i < 400; i++) { const q = [Math.random() * 7 - 1, Math.random() * 10 - 1]; push(q, 0.3, room, []); assert.ok(q[0] >= 0.299 && q[0] <= 4.701 && q[1] >= 1.03 && q[1] <= 7.71); }
  const p = [2, 4.05]; push(p, 0.3, room, box); assert.ok(Math.hypot(p[0] - 2, p[1] - 4) > 0.55); const o = [2.5, 0.2]; push(o, 0.27, room, [], 0, { x: 2.5, w: 1, y0: -9 }); assert.ok(o[1] < 0.3); assert.ok(clearTo(room, 2.5, 4, 2.5, 9, 0.1, null, 1.5) < 0.8); assert.equal(clearTo(room, 2.5, 4, 2.5, 6, 0.1, null, 1.5), 1); assert.ok(clearTo(room, 2.5, 2, 2.5, -1, 0.1, null, 1.5) < 0.6); assert.equal(clearTo(room, 2.5, 2, 2.5, -1, 0.1, { x: 2.5, w: 1 }, 1.5), 1);
});
const CS = 926.6355772840939 / 8, load = (k) => { const j = JSON.parse(readFileSync(new URL(`fixtures/solids-${k}.json`, import.meta.url))), o = readSolids(new Uint8Array(gunzipSync(readFileSync(new URL(`fixtures/solids-${k}.bin`, import.meta.url)))), j.size); let at = 0; relate(o.list); return o.chunks.map((n, c) => { if (n < 0) return null; const l = o.list.slice(at, (at += n)); for (const b of l) { b.ox = (c % 8) * CS; b.oy = Math.floor(c / 8) * CS; } return l; }); };
test('real blocks: every open shop has a door that opens, at its place, with room behind it', () => {
  const now = new Date('2026-06-10T16:30:00Z'); let doors = 0, open = 0, lobbies = 0; for (const k of ['m', 'v']) load(k).forEach((l, c) => {
    if (!l || c % 5) return; const X = (c % 8) * CS, Y = Math.floor(c / 8) * CS, far = buildChunk(l, { now, X, Y }), near = buildChunk(l, { near: true, now, X, Y }), ch = { i: c % 8, j: c >> 3, x: X, y: Y, box: far.box, cut: far.cut, near }, L = doorsOf(ch); assert.equal(doorsOf(ch), L); open += near.shops.filter((s) => !s.wall && !s.shut).length;
    for (const d of L) { if (d.kind === 'shut') continue; if (d.kind === 'lobby') lobbies++; else doors++; assert.ok(d.door > 0.3 && d.door < d.W - 0.3, `${d.key}: door at ${d.door} of ${d.W}`); const p = out(d, 1.3, 2.4), q = into(d, ...p); assert.ok(Math.hypot(q[0] - 1.3, q[1] - 2.4) < 1e-6); const o = planOf(d); assert.ok(o.D >= 3 && o.D <= 26 && o.H >= 2.5 && o.H < 6 && o.H >= o.h, `${d.key}: ${o.D} x ${o.H}`); assert.ok(STYLE[o.layout] || HOUSES[o.layout], o.layout);
      const at = out(d, d.door, -1.2), n = nearest(new Map([[0, ch]]), at[0], at[1], 4); assert.ok(n && n.d <= 1.21, d.key); }
  }); assert.ok(doors > open * 0.9, `${doors} doors for ${open} open shops`); assert.ok(lobbies > 10, `${lobbies} lobbies`);
});
test('the depth of a lot is measured to its back wall and round a yard', () => { const r = [[0, 0, 10, 0, 10, 20, 0, 20]]; assert.ok(Math.abs(depthOf(r, 5, 0, 1, 0, 6) - 20) < 0.01); assert.ok(Math.abs(depthOf([...r, [3, 8, 3, 12, 7, 12, 7, 8]], 5, 0, 1, 0, 6) - 8) < 0.01); });
test('a room that is off changes nothing: the shared light knows the switch', () => { assert.equal(W.uRmS.value.y, 0); for (const k of ['uRmO', 'uRmZ', 'uRmW', 'uRmP', 'uRmG', 'uRmL', 'uRmC', 'uRmD']) assert.ok(W[k], k); });

test('lobbies, flats, roofs and decks can be furnished, and everything in them can be reached', () => {
  const see = (o, kinds, from) => { const r = build(o), g = { n: r.grid.n, m: r.grid.m, a: r.grid.a }, what = `${o.layout} ${o.flat || o.edge || o.W}`; assert.ok(r.solid.pos.every(Number.isFinite), what); assert.ok(r.tris < (o.low ? 20000 : 32000), `${what}: ${r.tris}`); for (const k of kinds) { const m = r.marks.find((q) => q.kind === k); assert.ok(m, `${what}: no ${k}`); assert.ok(pathOf(g, from(r), [m.x, m.y]), `${what}: no way to ${k}`); } return r; };
  for (const [Wd, office, low] of [[2.9, false, true], [5.2, false, false], [6.4, false, false], [4.2, true, true], [8.4, true, false]]) see({ layout: 'lobby', W: Wd, D: 7, H: office ? 4 : 3.1, h: office ? 3.4 : 3.1, P: 0.032, sill: 0, T: 0, niche: office ? 0.76 : 0.3, F: office ? 0.18 : 0.38, seed: 0.3, low, office, top: 60, ...(office ? front(Wd) : { bays: null, door: Wd / 2, dw: 1.2, dh: 2.2 }) }, ['lift', 'desk'], (r) => [r.door, r.F + 1.1]);
  for (const [id, F] of Object.entries(FLATS)) for (const low of [true, false]) see({ layout: 'home', flat: id, W: F.W, D: F.D, H: F.H, F: 0.25, door: F.W - 0.9, seed: 0.37, low, finds: 5, win: [0.7, 2, 0.6, 2.3, 0.2] }, ['out', 'bed', 'kitchen', 'wardrobe', 'tv', 'shelf'], (r) => { const m = r.marks.find((q) => q.kind === 'out'); return [m.x, m.y]; });
  for (const free of [1.5, 2.6, 4]) see({ layout: 'roof', open: true, W: 12, D: 12, H: 3, F: 0, door: 6, seed: 0.4, low: false, free, far: 9 }, ['stairs'], () => [6, 4]);
  for (const D of DECKS) { const m = D.mid || [0, 0], mv = (L) => L?.map((p) => [p[0] - m[0], p[1] - m[1]]), r = see({ layout: 'deck', open: true, W: D.size[0], D: D.size[1], H: 4, F: 0, door: D.size[0] / 2, seed: 0.41, low: false, out: mv(D.out), core: mv(D.core), hole: mv(D.hole), skip: D.skip, lift: D.lift && [D.lift[0] - m[0], D.lift[1] - m[1], D.lift[2]], edge: D.edge, lean: D.lean, top: D.top }, ['down', 'viewer'], (q) => { const k = q.marks.find((n) => n.kind === 'down'); return [k.x, k.y]; });
    const ring = { out: mv(D.out), core: mv(D.core) }; for (const s of r.spots) { const q = [s.x - D.size[0] / 2, s.y - D.size[1] / 2], a = ringPush(ring, [...q], 0.2); assert.ok(Math.hypot(a[0] - q[0], a[1] - q[1]) < 0.5, `${D.name}: somebody stands beside the deck at ${q}`); } for (let i = 0; i < 300; i++) { const q = ringPush(ring, [(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60], 0.3); assert.ok(ringClear(ring, q[0], q[1], q[0], q[1]) === 1, `${D.name}: ${q}`); } }
});
test('the roof is the one that is drawn: one stands on it, not in a tank, and does not fall off', () => {
  let n = 0, none = 0; load('m').forEach((l, c) => { if (!l || c % 6) return; const X = (c % 8) * CS, Y = Math.floor(c / 8) * CS, now = new Date('2026-06-10T16:30:00Z'), far = buildChunk(l, { now, X, Y }), M = far.mesh; if (!M) return;
    for (let i = 0; i < far.n; i++) { const b = far.box, k = i * 8, top = b[k + 4]; if (top < 21 || !far.cut[i]) continue; const R = raster({ pos: M.pos, idx: M.idx, bld: M.bld }, i, [b[k], b[k + 1], b[k + 2], b[k + 3]], { to: M.parts[0], cell: 0.5 }), P = placeOf(R, top); n++; if (!P) { none++; continue; } assert.ok(!blocked(R, P.x, P.y, P.z), `house ${i}`); assert.ok(P.z > top * 0.5 && P.z < top + 1, `${P.z} of ${top}`);
      let at = [P.x, P.y], z = P.z; for (let s = 0; s < 260; s++) { const a = Math.floor(s / 20) * 1.7, q = [at[0] + Math.cos(a) * 0.12, at[1] + Math.sin(a) * 0.12]; hold(R, q, at, z); const h = heightAt(R, q[0], q[1]); assert.ok(Number.isFinite(h), 'off the roof'); assert.ok(Math.abs(h - z) < 0.95, 'a wall'); at = q; z = h; } } }); assert.ok(n > 30 && none < n * 0.08, `${none} of ${n} roofs without a place`);
  const R = { x0: 0, y0: 0, n: 20, m: 20, cell: 0.5, h: new Float32Array(400).fill(10) }; for (let j = 0; j < 20; j++) R.h[j * 20 + 12] = 12; assert.ok(sight(R, 1, 5, 9, 5, 11.5) < 0.75); assert.equal(sight(R, 1, 5, 5, 5, 11.5), 1); assert.ok(sight(R, 1, 5, 9, 5, 12.5) === 1);
});
test('a flat lies behind the real front of its house, on its floor', () => {
  for (const F of FLATS_TO_RENT) { const S = FLATS[F.id], h = { x: 100, y: 50, tx: 1, ty: 0, z: 0.4, row: 0, top: F.top[0] + 4, c: { cut: [[[96, 50, 104, 50, 104, 66, 96, 66]]] } }, d = flatAt(h, F, S.W, S.H); assert.ok(Math.abs(d.ox + S.W / 2 - 100) < 0.7, `${F.id}: ${d.ox}`); assert.equal(d.oy, 50); assert.ok(d.z > 2 && d.z + S.H < h.top, `${F.id} at ${d.z}`); assert.ok(F.rent > 0 && F.name && FLATS[F.id]); }
});

test('a player with real legs: in by the door, out by the door, up to the roof and down, up on a deck, home and out again', async () => {
  const { stage } = await import('./rooms-sim.mjs'), { createRooms } = await import('../src/walk/play/rooms.js'), { out } = await import('../src/walk/play/rooms/doors.js'), { DECKS, FLATS_TO_RENT } = await import('../src/walk/play/rooms/places.js');
  const now = new Date('2026-06-10T16:30:00Z'), chunks = new Map(), at4 = (a) => ({ array: a }); load('v').forEach((l, c) => { if (c > 1) return; const X = c * CS, Y = 0; for (const b of l) { b.ox = X; b.oy = Y; } const far = buildChunk(l, { now, X, Y }), M = far.mesh; chunks.set(c, { i: c, j: 0, x: X, y: Y, n: far.n, row: 0, box: far.box, cut: far.cut, near: buildChunk(l, { near: true, now, X, Y }), parts: M.parts, far: { geometry: { attributes: { position: at4(M.pos), aBld: at4(M.bld) }, index: at4(M.idx) } } }); });
  const S = stage({ chunks }), { me, play } = S, r = S.rooms = play.rooms = createRooms(play), L = [...chunks.values()].flatMap((c) => doorsOf(c)), turn = (d, x, y, back) => me.place(...out(d, x, y), d.z, Math.atan2(d.tx, -d.ty) + (back ? Math.PI : 0)); play.store.earn(5e6, 'test');
  try {
    const goIn = async (d) => { play.world = null; const p = out(d, d.door, -1.3); me.place(p[0], p[1], 0.15, Math.atan2(d.tx, -d.ty)); assert.ok(await S.until(() => r.now?.d === d && r.now.shown >= 1, 15), `${d.key} not furnished`); const o = r.offer(); assert.match(o.text, /^Go in/); o.run(); assert.ok(await S.until(() => r.room, 8), `${d.key}: not inside`); await S.run(1); }, goOut = async (d) => { turn(d, d.door, r.now.lo + 0.9, true); await S.run(2.5, 0, 1); assert.equal(r.room, null, `${d.key} (${d.trade}): no way out`); assert.equal(play.world, null); await S.run(0.6); };
    const shop = L.find((d) => d.kind === 'shop' && ['deli', 'cafe', 'pizza', 'restaurant', 'fast', 'bakery'].includes(d.trade)) || L.find((d) => d.kind === 'shop'); await goIn(shop); const m = r.now.r.marks.find((q) => q.kind === 'counter'), cash = play.store.cash; turn(shop, m.x, m.y); await S.step(); await r.offer().run(); assert.ok(play.store.cash < cash, 'nothing bought'); await goOut(shop);
    const house = L.find((d) => d.kind === 'lobby'); await goIn(house); const e = r.now.r.marks.find((q) => q.kind === 'lift'); turn(house, e.x, e.y); await S.step(); S.answers.push('roof'); await r.offer().run(); await S.until(() => me.z > 5 && r.room, 5); const z = me.z, x = me.x, y = me.y; assert.ok(z > 8, `roof at ${z}`); for (let k = 0; k < 8; k++) { me.yaw = k * 0.785; await S.run(2, 0, 1); assert.ok(Math.abs(me.z - z) < 4, 'fell off the roof'); } me.place(x, y, z, 0); await S.step(); assert.match(r.offer().text, /down/); await r.offer().run(); await S.until(() => me.z < 5 && r.room, 5); await goOut(house);
    const D = DECKS[1], g = r.places.gateOf(D); me.place(g[0], g[1], 0.15, 0); await S.run(1.2); S.answers.push(1); await r.offer().run(); await S.run(0.6); assert.ok(me.z > 200, `deck at ${me.z}`); const h = me.z; for (let k = 0; k < 6; k++) { me.yaw = k * 1.1; await S.run(3, 0, 1); assert.ok(Math.abs(me.z - h) < 3, 'fell off the deck'); } r.now.exit(); await S.run(0.6); assert.ok(me.z < 1 && !r.room);
    const F = FLATS_TO_RENT[0], b = [...chunks.values()].flatMap((c) => doorsOf(c).houses).find((q) => q.top > 15 && q.top < 40); me.place(b.x + b.ty * 1.5, b.y - b.tx * 1.5, 0.15, 0); S.answers.push(1, 1); await r.places.rent(F, b); await S.run(0.5); if (!r.room) { await r.places.goHome(F, b); await S.run(0.5); } assert.ok(r.home && r.room?.kind === 'home', JSON.stringify([r.home, r.room, S.asked.at(-1)?.options])); assert.ok(me.z > 6); r.reset(); assert.equal(r.room, null); assert.equal(play.world, null);
  } finally { S.end(); }
});
