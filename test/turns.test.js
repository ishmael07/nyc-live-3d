// On foot only what is near moves in every picture and the rest of the city takes turns. Whoever comes back into view must stand where he belongs and go on smoothly.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Network } from '../src/live/network.js';
import { Train } from '../src/live/trains.js';
import { Timetable } from '../src/live/timetable.js';
import { Buses } from '../src/live/buses.js';
import { toLngLat } from '../src/geo.js';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
test('a train that is only looked at now and then stands where its timetable puts it, and then moves on smoothly', () => {
  const net = new Network(J('subway.json')), tt = new Timetable(J('timetable.json'), net), t0 = Date.UTC(2026, 11, 21, 22, 30) / 1000; let n = 0;
  for (const u of tt.running(t0).slice(0, 80)) {
    const a = new Train(net, u.id), b = new Train(net, u.id); a.update(u, t0); b.update(u, t0); a.step(t0); b.step(t0); for (let t = 0; t <= 40; t += 1 / 30) a.step(t0 + t); for (let t = 0; t <= 40; t += 4) b.step(t0 + t); // one drawn in every picture, one in every hundredth
    assert.ok(Math.abs(a.dist - b.dist) < 12, `${u.id}: ${a.dist} ${b.dist}`); let p = b.dist; for (let t = 40; t < 60; t += 1 / 30) { b.step(t0 + t + 1 / 30); assert.ok(b.dist - p < 1.1 && b.dist - p > -0.01, `${u.id} jumps ${b.dist - p} m`); p = b.dist; } n++;
  } assert.ok(n > 60);
});
test('the row of buses is the same as the list of buses; one that is seldom stepped keeps up with the others', () => {
  const mk = () => new Buses({ routes: {}, order: [] }, ''), A = mk(), B = mk(), at = (x) => { const [lng, lat] = toLngLat(x, 0); return { lng, lat }; }, feed = (t) => ['a', 'b', 'c'].map((id, i) => ({ vehicleId: id, ...at(t * 6 + i * 400), ts: 1000 + t, trip: { routeId: '' } }));
  for (const S of [A, B]) S.apply(feed(0), 1000); let k = 0; for (let t = 0; t < 56; t += 1 / 30, k++) { if (k % 900 === 0) for (const S of [A, B]) S.apply(feed(t), 1000 + t); for (const b of A.list) A.step(b, 1000 + t, 1 / 30, false); if (k % 120 === 0) for (const b of B.list) B.step(b, 1000 + t, 4, false); }
  assert.deepEqual(A.list, [...A.map.values()]); for (let i = 0; i < 3; i++) assert.ok(Math.abs(A.list[i].x - B.list[i].x) < 45, `${A.list[i].x} ${B.list[i].x}`); A.apply(feed(60).slice(1), 1060); assert.equal(A.list.length, 2); A.clear(); assert.equal(A.list.length, 0);
});
test('the sign inside a bus says that it will stop, until it stands at the stop', () => {
  const B = new Buses({ routes: {}, order: [] }, ''), f = [], len = []; for (let i = 0; i < 60; i++) { f.push(i * 25, 0); len.push(i * 25); } const s = { f, len, lane: new Float32Array([0]), near: [[300, -4], [700, -4]] }; B.loadShape = () => ({ list: [s] });
  const at = (x) => { const [lng, lat] = toLngLat(x, 0); return { lng, lat }; }; let stops = 0, rung = 0, was = 0, k = 0; for (let t = 0; t < 130; t += 1 / 30, k++) { if (k % 900 === 0) B.apply([{ vehicleId: 'a', ...at(40 + t * 6), ts: 1000 + t, trip: { routeId: 'M1' } }], 1000 + t); const b = B.list[0]; B.step(b, 1000 + t, 1 / 30, true); if (b.dwell > 0 && was <= 0) { stops++; assert.ok(rung > 1, `rang ${rung} s before the stop`); rung = 0; } if (b.bell) rung += 1 / 30; was = b.dwell; if (b.dwell > 0 && b.dwell < 5) assert.equal(b.bell, false); }
  assert.ok(stops >= 1, `${stops} stops`);
});
