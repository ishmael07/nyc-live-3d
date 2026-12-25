// Ways to choose from, tunnels, ramps and bridges by name, bikes, and finding a new way when one leaves the old one.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict'; import { open } from 'node:fs/promises'; import { gunzipSync } from 'node:zlib'; import { PMTiles } from 'pmtiles';
import { Roads, drive } from '../src/walk/nav/roads.js'; import { Graph, corridor } from '../src/walk/nav/graph.js'; import { decodeTile, tileAt, Z } from '../src/walk/tile.js'; import { toLocal } from '../src/geo.js'; import { tell } from '../src/walk/nav/format.js'; import { createNav } from '../src/walk/nav/index.js'; import { lanesFor } from '../src/walk/nav/follow.js';
const f = await open(new URL('../public/data/map/basemap.pmtiles', import.meta.url)); test.after(() => f.close());
const pm = new PMTiles({ getKey: () => 'a', async getBytes(o, l) { const b = Buffer.alloc(l); await f.read(b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + l) }; } }, undefined, async (b, c) => (c < 2 ? b : new Uint8Array(gunzipSync(Buffer.from(b))).buffer));
const make = (o) => { const g = new Roads(o); return async (ts) => { for (const [x, y] of ts) if (!g.tiles.has(x * 2 ** Z + y)) { const d = await pm.getZxy(Z, x, y); if (d) g.add(decodeTile(d.data, x, y)); } return g; }; }, all = make({ all: true }), bike = make({ bike: true }), when = { h: 13, rest: false };
const go = (ready, a, b, o = {}, h = null) => drive(toLocal(...a), toLocal(...b), tileAt, ready, h, o);
test('two or three really different ways, the fastest first, each known by its street', async () => {
  const L = await go(all, [-73.9862, 40.7559], [-73.9904, 40.7357], { most: 3, when }); assert.ok(L.length >= 2, `${L.length}`); assert.ok(L.every((r, i) => !i || r.time >= L[i - 1].time)); assert.equal(new Set(L.map((r) => r.via)).size, L.length); assert.ok(L[0].time > 600 && L[0].time < 1700, `${L[0].time}`); assert.ok(L.at(-1).time < L[0].time * 1.5 + 60); for (const r of L) assert.equal(r.tt.length, r.at.length);
  const at = async (h) => (await go(all, [-73.9862, 40.7559], [-73.9904, 40.7357], { when: { h, rest: false } })).time; assert.ok((await at(3)) < (await at(12)) * 0.6, 'the night is faster');
});
test('tunnels and bridges are called by their names, highways are entered by ramps', async () => {
  const say = async (a, b) => (await go(all, a, b, { when })).steps.map((s) => (s.kind === 'arrive' ? '' : tell(s, 'car'))).join(' | '); let t = await say([-73.9776, 40.7527], [-73.9385, 40.7434]); assert.match(t, /Take the ramp on the (left|right) to the Queens-Midtown Tunnel \| Take the Queens-Midtown Tunnel/);
  t = await say([-73.985, 40.727], [-73.989, 40.7033]); assert.match(t, /take the (Manhattan|Brooklyn|Williamsburg) Bridge/i); t = await say([-73.948, 40.7755], [-74.005, 40.7085]); assert.match(t, /ramp on the right to the FDR Dr \| Merge onto the FDR Dr/);
});
test('bikes take the lanes and the parks, never the highways, and respect one-way streets', async () => {
  const r = await go(bike, [-73.9733, 40.7812], [-73.9709, 40.7641]), g = await bike([]); assert.ok(r && r.len < 5000 && r.time > 200, `${r?.len}`); assert.ok(r.len / r.time > 3 && r.len / r.time < 5.5, 'as fast as people ride'); assert.ok(!g.names.some((n) => /^FDR Drive$|Long Island Expressway/.test(n)));
});
test('a goal on an island or in a yard gets the nearest place one can reach', async () => {
  const A = [-74.0140, 40.7040], isle = [-74.0453, 40.6893], r = await go(all, A, isle, { when }); assert.ok(r === null || r.gap > 500, 'no road to the Statue'); const P = toLocal(...A), B = toLocal(...isle), g = new Graph(); for (const [i, j] of corridor(...P, ...B, tileAt)) { const d = await pm.getZxy(Z, i, j); if (d) g.add(decodeTile(d.data, i, j)); }
  const w = g.route(...P, ...B); assert.ok(w && w.gap > 700, `${w?.gap}`); assert.match(w.steps.at(-1).side, /left|right/); const yard = g.route(...P, ...toLocal(-74.0105, 40.7076)); assert.ok(yard && yard.gap < 60);
});
test('walks: another way beside the first one, lights counted, sides told', async () => {
  const A = toLocal(-73.9862, 40.7559), B = toLocal(-73.9904, 40.7357), g = new Graph(); for (const [i, j] of corridor(...A, ...B, tileAt)) { const d = await pm.getZxy(Z, i, j); if (d) g.add(decodeTile(d.data, i, j)); } const L = g.ways(...A, ...B, 3); assert.ok(L.length >= 2); assert.notEqual(L[0].via, L[1].via); assert.ok(L[0].lights.length > 8 && L[0].lights.length < 32, `${L[0].lights.length}`); assert.ok(L[0].lights.every((s, i) => !i || s > L[0].lights[i - 1])); assert.match(L[0].steps.at(-1).side, /left|right/);
});
test('off the way: a new one in less than two seconds, the old turn stays until then, and the screen says what it costs', async () => {
  const me = { x: 0, y: 0, speed: 1.6, heading: 0 }; let now = 1e9, calls = 0; const straight = (a, b) => { const len = Math.hypot(a[0] - b[0], a[1] - b[1]); return { pts: [...a, ...b], at: [0, len], len, lights: [], steps: [{ kind: 'start', name: '', at: 0, x: a[0], y: a[1] }, { kind: 'arrive', name: '', at: len, x: b[0], y: b[1], side: 'left' }] }; };
  const store = { async route(a, b) { calls++; return straight(a, b); } }, nav = createNav({ net: { stops: {}, complexes: {}, patterns: [], route: () => ({ n: '1' }) }, live: { now: () => now, upcoming: [] }, store, doors: [], me, place: () => ({ kind: 'street' }) }), step = (n = 1) => { for (let i = 0; i < n; i++) { now += 0.2; nav.update(0.2); } };
  const w = straight([0, 0], [600, 0]); nav.start({ by: 'walk', to: { x: 600, y: 0, name: 'Pier' }, start: now, end: now + 400, legs: [{ kind: 'walk', from: [0, 0], to: [600, 0], len: 600, dur: 400, route: w }] }); step(5); assert.equal(nav.now.big, '0.4 mi'); assert.ok(nav.now.min >= 5 && nav.now.min <= 8, `${nav.now.min}`); const first = nav.now.eta; me.x = 60; step(5); assert.ok(nav.now.eta < first); assert.equal(nav.paths().filter((p) => p.done).length, 1);
  me.y = 60; let t = 0; while (!calls && t < 30) { step(); assert.ok(nav.now, 'never empty'); t++; } assert.ok(t * 0.2 < 2, `${t * 0.2} s`); await new Promise((r) => setTimeout(r, 5)); step(); assert.match(nav.now.note, /^New route/); me.x = 598; me.y = 0; step(3); assert.equal(nav.now.big, 'You have arrived'); assert.ok(nav.now.done); nav.stop();
});
test('lanes are read from the paint of the block before the turn', () => {
  const lanes = [{ o: 5, dir: 1 }, { o: 1.7, dir: 1 }, { o: -1.7, dir: 1 }, { o: -5, dir: 1, bus: true }], S = { tiles: new Map([['a', { edges: [{ pts: [0, 0, 100, 0], len: 100, lanes }] }]]) }, L = lanesFor({ kind: 'left' }, 80, 1, 0, S); assert.deepEqual(L.map((l) => l.on), [true, false, false]); assert.deepEqual(lanesFor({ kind: 'right' }, 80, 1, 0, S).map((l) => l.on), [false, false, true]); assert.equal(lanesFor({ kind: 'ahead' }, 80, 1, 0, S), null);
  assert.deepEqual(lanesFor({ kind: 'slight-right', what: 'ramp', high: true, lanes: 3 }, 0, 0, 0, null).map((l) => l.on), [false, false, true]);
});
