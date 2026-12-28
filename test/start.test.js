// Getting onto the street and staying there when the network is weak: open ground, the bank of the river, workers and files that fail to load.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { PMTiles } from 'pmtiles';
import { readFileSync } from 'node:fs';
import { createWork } from '../src/walk/work.js';
import { Forgetful } from '../src/city/source.js';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

test('a worker whose script does not load is made again and hears all it has missed', async () => {
  const made = [], news = []; const was = globalThis.dispatchEvent; globalThis.dispatchEvent = (e) => news.push(e.type);
  const make = () => { const w = { got: [], dead: false, postMessage(m) { this.got.push(m); }, terminate() { this.dead = true; } }; made.push(w); return w; }, heard = [], w = createWork(make, { wait: 10 }); w.onmessage = ({ data }) => heard.push(data);
  w.postMessage('base'); w.postMessage(1); made[0].onerror({}); assert.ok(made[0].dead); w.postMessage(2); await pause(40); assert.equal(made.length, 2); assert.deepEqual(made[1].got, ['base', 1, 2]); assert.deepEqual(news, ['newversion'], 'the page looks whether it has been published again');
  made[1].onerror({}); await pause(60); assert.deepEqual(made[2].got, ['base', 1, 2]); made[2].onmessage({ data: 'one' }); w.postMessage(3); assert.deepEqual(heard, ['one']); assert.deepEqual(made[2].got, ['base', 1, 2, 3]);
  const warn = console.warn; console.warn = () => {}; made[2].onerror({ message: 'later' }); console.warn = warn; await pause(40); assert.equal(made.length, 3, 'a mistake inside a running worker does not start it again'); w.terminate(); assert.ok(made[2].dead); globalThis.dispatchEvent = was;
});
test('a map file whose first piece fails is asked for again', async () => {
  const file = readFileSync(new URL('../public/data/map/basemap.pmtiles', import.meta.url)); let broken = 2, asked = 0;
  const source = { getKey: () => 'x', async getBytes(o, l) { asked++; if (broken-- > 0) throw new Error('offline'); return { data: file.buffer.slice(file.byteOffset + o, file.byteOffset + o + l) }; } }, t = new PMTiles(source, new Forgetful());
  await assert.rejects(t.getHeader()); await assert.rejects(t.getZxy(15, 9649, 12315)); assert.ok(await t.getZxy(15, 9649, 12315)); const n = asked; await t.getHeader(); assert.equal(asked, n, 'a good answer is kept');
});

const T = await import('./lib/town.mjs'), { createOpen } = await import('../src/walk/nav/open.js'), { createArrival } = await import('../src/walk/nav/arrive.js'); test.after(() => T.close());
const town = T.createTown(), S = town.streets, open = createOpen(town);
test('nobody is put down where he cannot get away: famous buildings, a yard, a statue, a station', async () => {
  const me = { x: 0, y: 0, heading: 0, place(x, y, z, h) { Object.assign(this, { x, y, z, heading: h }); } }, A = createArrival({ me, streets: S, solids: town.solids, icons: town.icons, app: { dip: (f) => f(), toast() {} }, root: { prepend() {} } });
  for (const [name, lng, lat, exit] of [['Empire State Building', -73.9857, 40.7484], ['Statue of Liberty', -74.0445, 40.6892], ['a yard in the Village', -74.0008, 40.7337], ['Far Rockaway-Mott Av', -73.75417, 40.60467, true], ['a fence at Queens Plaza', -73.9385189, 40.7486628, true], ['W 4 St, stairs in the roadway', -74.000511, 40.732338, true]]) {
    const [x, y] = T.geo.toLocal(lng, lat); let P = [x, y], shut = false; if (!exit) { const s = await town.store.spot([x, y]); assert.ok(s, name); P = [s.x + s.nx * 7.5, s.y + s.ny * 7.5]; }
    me.place(...P, 0.15, 0); town.tick(...P); A.begin({ x: P[0], y: P[1], heading: 1, to: exit ? null : [x, y], stay: !!exit }); assert.ok(A.waiting && A.hold !== undefined);
    for (let i = 0; A.waiting && i < 8000; i++) { town.tick(me.x, me.y); A.frame(0.1); await pause(4); } await town.load(me.x, me.y); for (let i = 0; i < 6; i++) { town.tick(me.x, me.y); A.frame(0.5); } // and once more when everything stands
    shut = !T.escape(town, me.x, me.y).ok; assert.ok(!shut, `${name}: shut in at ${me.x.toFixed(1)}, ${me.y.toFixed(1)}`); assert.ok(!open.taken(me.x, me.y), `${name}: inside a house`); assert.ok(S.dry(me.x, me.y) > 0.3, `${name}: in the water`); assert.ok(S.kerb(me.x, me.y) > -1.5, `${name}: in the roadway`); assert.ok(Math.hypot(me.x - P[0], me.y - P[1]) < 60, name); if (!exit) { const a = Math.atan2(y - me.y, x - me.x), far = open.sees(me.x, me.y); assert.ok(far(a) >= 12.5 ? Math.cos(me.heading - a) > 0.99 || far(me.heading) >= 12 : far(me.heading) >= 12, `${name}: looks at it, or at least not at a wall: ${far(me.heading).toFixed(1)} m free`); }
  }
});
test('with a weak network the whole street stands in the end', async () => {
  process.env.FLAKY = '3'; const weak = T.createTown(), [x, y] = T.geo.toLocal(-73.9973, 40.7309); delete process.env.FLAKY; assert.ok(await weak.load(x, y)); const sum = (t) => [t.streets.around(x, y, 60).reduce((n, c) => n + c.walls.length + c.posts.length, 0), t.solids.around(x, y, 60).reduce((n, c) => n + c.walls.length, 0)];
  await town.load(x, y); assert.deepEqual(sum(weak), sum(town), 'the same walls as with a good one'); const s = await weak.store.spot([x, y]); assert.ok(s, 'the way finder answers too');
});
test('the middle of a house is not open ground, the sidewalk in front of it stays as it is', async () => {
  const [x, y] = T.geo.toLocal(-73.9857, 40.7484); await town.load(x, y); assert.equal(T.escape(town, x, y).ok, false, 'inside the Empire State Building one is shut in'); const p = open.find(x, y, { stay: true, inside: true, how: 'walk' }); assert.ok(p && Math.hypot(p[0] - x, p[1] - y) > 10); assert.ok(T.escape(town, ...p).ok); assert.ok(S.kerb(...p) > 0.5, 'on the sidewalk');
  for (let i = 0; i < 40; i++) { town.tick(x + 1100, y); await pause(4); } assert.ok(await town.load(x, y), 'who comes back from a kilometre away finds all walls again'); assert.equal(T.escape(town, x, y).ok, false);
  assert.deepEqual(open.find(...p, { stay: true, inside: true, how: 'walk' }), p); open.changed(...p); assert.ok(!open.changed(...p)); for (let k = 0; k < 60; k++) assert.ok(!open.changed(p[0] + k, p[1]), 'walking up to houses that stand already is no change'); assert.ok(await town.load(...p) && open.known(...p));
});
test('one does not walk onto the river, but can leave it', async () => {
  const [x, y] = T.geo.toLocal(-73.9905, 40.7045); await town.load(x, y); let wet = 0, met = 0; for (let k = 0; k < 24; k++) { // from a street in Dumbo in all directions, running for 200 m
    const s = open.find(x, y, { how: 'walk' }), p = [...s], a = (k / 24) * 2 * Math.PI; S.bank(p, 0.32); for (let i = 0; i < 1200; i++) { p[0] += Math.cos(a) * 0.17; p[1] += Math.sin(a) * 0.17; town.collide(p, 0.32); S.bank(p, 0.32); const d = S.dry(p[0], p[1]); if (d < 0.5) met++; if (d < 0) wet++; }
  } assert.equal(wet, 0); assert.ok(met > 0, 'some of them came to the water');
  let q = null; for (let r = 0; r < 150 && !q; r += 3) for (let a = 0; a < 6.28 && !q; a += 0.2) { const u = x + r * Math.cos(a), v = y + r * Math.sin(a); if (S.get(u, v) && S.dry(u, v) < -0.55) q = [u, v]; } assert.ok(q); const land = S.shore(...q); for (let i = 0; i < 3000 && S.dry(...q) < 0.3; i++) { const l = Math.hypot(land[0] - q[0], land[1] - q[1]); q[0] += ((land[0] - q[0]) / l) * 0.17; q[1] += ((land[1] - q[1]) / l) * 0.17; S.bank(q, 0.32); } assert.ok(S.dry(...q) >= 0.3, 'back on land');
});
test('a wish that is given up is not carried out, and a slow street is spoken of', async () => {
  const said = [], me = { x: 0, y: 0, heading: 0, place(x, y) { this.x = x; this.y = y; } }, none = { known: () => false, around: () => [], get: () => null, dry: () => -9, shore: () => null, height: () => 0 }, was = performance.now; let now = 1000; performance.now = () => now;
  try { const A = createArrival({ me, streets: none, app: { dip() {}, toast: (t) => said.push(t) }, root: { prepend() {} } }); A.begin({ x: 5, y: 5, heading: 0 }); assert.ok(A.hold, 'no walking where there is no ground'); for (let i = 0; i < 90; i++) { now += 100; A.frame(0.1); } assert.equal(said.length, 1); assert.match(said[0], /still loading/); A.end(); for (let i = 0; i < 300; i++) { now += 100; A.frame(0.1); } assert.equal(said.length, 1); assert.ok(!A.waiting && !A.hold); } finally { performance.now = was; }
});
test('the street runs on milliseconds, the page on seconds: the lights change; nothing but stay.js keeps the corner', async () => {
  const walk = readFileSync(new URL('../src/walk/index.js', import.meta.url), 'utf8'), { Live } = await import('../src/live/feeds.js'), { light, phase } = await import('../src/walk/signals.js');
  const code = /ctx\.now = ([^;]+);/.exec(walk)[1], ms = new Function('now', `return ${code}`), page = Live.prototype.now.call({ skew: 0 }); assert.ok(Math.abs(ms(page) - Date.now()) < 5000, 'ctx.now is a time in milliseconds');
  const seen = new Set(); for (let s = 0; s < 90; s++) seen.add(light(0, phase(0, 0, ms(page + s) / 1000))); assert.ok(seen.size >= 3, 'green, amber and red within one cycle'); assert.ok(!walk.includes('walk-at'));
});
test('one arrives with a view: at a famous place it can be seen, elsewhere no wall stands right in front of the nose', async () => {
  const { viewOf } = await import('../src/walk/nav/views.js'), me = { x: 0, y: 0, heading: 0, pitch: -0.1, place(x, y, z, h) { Object.assign(this, { x, y, z, heading: h, pitch: -0.1 }); } }, A = createArrival({ me, streets: S, solids: town.solids, icons: town.icons, app: { dip: (f) => f(), toast() {} }, root: { prepend() {} } });
  const go = async (o) => { me.place(o.x, o.y, 0.15, 0); town.tick(o.x, o.y); await town.load(o.x, o.y); A.begin(o); for (let i = 0; A.waiting && i < 4000; i++) { town.tick(me.x, me.y); A.frame(0.1); await pause(4); } return open.sees(me.x, me.y)(me.heading); };
  for (const [name, lng, lat, most] of [['Empire State Building', -73.9857, 40.7484, 15], ['Grand Central Terminal', -73.9772, 40.7527, 22], ['Madison Square Garden', -73.9934, 40.7505, 32], ['Penn Station', -73.9935, 40.7506, 32], ['Times Square', -73.9855, 40.758, 32]]) {
    const v = viewOf(...T.geo.toLocal(lng, lat)); assert.ok(v, name); const d = await go({ ...v, to: v.look }); if (process.env.TELL) console.log(name, me.x.toFixed(1), me.y.toFixed(1), "from", v.x.toFixed(1), v.y.toFixed(1), "sees", d.toFixed(1)); assert.ok(d > 14, `${name}: ${d.toFixed(1)} m of free view`); assert.ok(Math.hypot(me.x - v.x, me.y - v.y) < most, `${name}: put down ${Math.hypot(me.x - v.x, me.y - v.y).toFixed(0)} m away`); assert.ok(Math.abs(me.pitch - v.up) < 1e-6);
  }
  const [x, y] = T.geo.toLocal(-73.9852, 40.7524), s = await town.store.spot([x, y]), d = await go({ x: s.x + s.nx * 7.5, y: s.y + s.ny * 7.5, heading: 0, to: [x, y], stay: false }); assert.ok(d >= 12, `a pin inside a block: ${d.toFixed(1)} m`); assert.equal(viewOf(x, y), null);
});
test('whoever goes down to the subway by himself is left alone when late walls come up beside him; on the sidewalk he is still brought out of a house', async () => {
  const me = { x: 0, y: 0, z: 0.15, heading: 0, pitch: 0, moved: 0, place(x, y, z, h) { Object.assign(this, { x, y, z, heading: h }); this.moved++; } }, { world, depth } = await import('../src/walk/ground/pits.js'), [X, Y] = T.geo.toLocal(-73.9897, 40.7414), f = T.flights.filter((q) => Math.hypot(q.x - X, q.y - Y) < 900).sort((a, b) => Math.hypot(a.x - X, a.y - Y) - Math.hypot(b.x - X, b.y - Y))[0]; assert.ok(f);
  const streets = { ...S, known: (...a) => S.known(...a) }, A = createArrival({ me, streets, solids: town.solids, icons: town.icons, flights: T.flights, app: { dip: (g) => g(), toast() {} }, root: { prepend() {} } }); await town.load(f.x, f.y); const top = world(f, -f.L / 2 - 1.2, 0);
  me.place(...top, 0.15, f.h); A.begin({ x: top[0], y: top[1], heading: f.h, stay: true }); for (let i = 0; A.waiting && i < 4000; i++) { town.tick(me.x, me.y); A.frame(0.1); await pause(2); } assert.ok(!A.waiting);
  // he walks down; meanwhile a block of streets nearby gets one more post, as if it had just arrived
  for (const u of [f.first + 0.2, f.first + 1.2, f.first + 2.4]) { const p = world(f, u, 0.1); me.moved = 0; me.x = p[0]; me.y = p[1]; me.z = 0.15 - depth(f, u); const c = S.get(p[0], p[1]); c.posts.push(1e7, 0, 0); for (let i = 0; i < 8; i++) A.frame(0.5); assert.equal(me.moved, 0, `taken off the stairs at ${u.toFixed(1)} m to ${me.x.toFixed(1)}, ${me.y.toFixed(1)}`); }
  // the same while the place he was sent to is still arriving: he has walked on and is on the stairs already
  const p = world(f, f.first + 1.5, 0); A.begin({ x: top[0], y: top[1], heading: f.h, stay: true }); me.moved = 0; me.x = p[0]; me.y = p[1]; me.z = 0.15 - depth(f, f.first + 1.5); for (let i = 0; i < 40; i++) A.frame(0.5); assert.ok(!A.waiting); assert.equal(me.moved, 0, 'set down again although he is on his way');
  // back on the sidewalk the rule holds again
  const house = T.geo.toLocal(-73.9857, 40.7484); await town.load(...house); A.begin({ x: house[0], y: house[1], heading: 0, stay: true }); me.x = house[0]; me.y = house[1]; me.z = 0.15; me.moved = 0; for (let i = 0; A.waiting && i < 4000; i++) { town.tick(me.x, me.y); A.frame(0.1); await pause(2); } assert.ok(me.moved > 0 && !open.taken(me.x, me.y), 'out of the house');
});
test('who has gone down some steps of the subway stairs is left alone there', async () => {
  const me = { x: 0, y: 0, z: 0.15, heading: 0, pitch: 0, place(x, y, z) { Object.assign(this, { x, y, z }); this.moved = true; } }, A = createArrival({ me, streets: S, solids: town.solids, icons: town.icons, flights: T.flights, app: { dip: (f) => f(), toast() {} }, root: { prepend() {} } }), P = T.geo.toLocal(-73.9845, 40.7550);
  const f = T.flights.map((q) => [Math.hypot(q.x - P[0], q.y - P[1]), q]).sort((a, b) => a[0] - b[0])[0][1]; await town.load(f.x, f.y); me.place(f.x + 6, f.y + 6, 0.15); A.begin({ x: f.x + 6, y: f.y + 6, heading: 0 }); for (let i = 0; A.waiting && i < 12000; i++) { town.tick(me.x, me.y); A.frame(0.1); await pause(3); } assert.ok(!A.waiting);
  me.place(f.x, f.y, -1.6); me.moved = false; A.begin({ x: f.x, y: f.y, heading: 0 }); for (let i = 0; A.waiting && i < 12000; i++) { town.tick(me.x, me.y); A.frame(0.1); await pause(3); } assert.ok(!A.waiting && !me.moved, 'who comes up out of the station begins on the stairs');
  const own = performance.now; let now = own.call(performance); /* the walls are looked over a millisecond in every picture, and on a slow machine thirty pictures were too few: on this clock no picture takes any time, so a look is done at once */ const look = async (z) => { performance.now = () => now; try { Object.assign(me, { x: f.x, y: f.y, z, moved: false }); for (let i = 0; i < 30 && !me.moved; i++) { now += 500; town.tick(me.x, me.y); A.frame(0.5); await pause(2); } return me.moved; } finally { performance.now = own; } }; assert.equal(await look(-1.6), false, 'taken out of the stairwell'); assert.equal(await look(0.15), true, 'on the sidewalk over the stairs nobody can stand');
});
