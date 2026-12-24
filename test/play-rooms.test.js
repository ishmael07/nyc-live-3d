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

const front = (Wd, seed = 0.5) => { const m = Math.max(2, Math.round(Wd / 1.9)), q = Wd / m, dr = Wd < 5 ? Math.floor(seed * (m - 1)) : m >> 1; return { bays: Array.from({ length: m }, (_, i) => [i * q, (i + 1) * q, i === dr]), door: (dr + 0.5) * q }; };
const shop = (layout, Wd, D, o = {}) => ({ layout, W: Wd, D, H: 3.6, h: 3.05, P: 0.032, sill: 0.32, T: 0, niche: 0.76, seed: 0.5, low: true, rain: 0, ...front(Wd, o.seed), ...o });

test('every trade has a layout, wares with prices, a menu and something to say', () => {
  for (const k of KINDS) { if (!canEnter(k)) continue; const [l] = TRADE[k]; assert.ok(STYLE[l] || HOUSES[l], `${k}: ${l}`); } assert.equal(tradeOf('restaurant', 'Joe’s Pizza'), 'pizza'); assert.ok(TRADE[tradeOf('fast', '', 0.2)]);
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
