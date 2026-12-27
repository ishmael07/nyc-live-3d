// Out of the way of a car, a wall or each other people go in quick steps, not in one leap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
let dice = 202; Math.random = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
const { createWalkers } = await import('../src/walk/people/walkers.js'), W = await city(-73.9987, 40.7230), DT = 1 / 30;
const crowd = (cars) => { let n = 0, t = 1e9; const G = createWalkers({ streets: W.streets, me: W.me, traffic: { cars, bodies: [], phase: W.traffic.phase, crossing: W.traffic.crossing }, env: W.env, make: () => ({ look: n % 40, base: 'f' + (n % 40), set: n++, r: Math.random(), ph: 0, style: 'walk', move: 'walk', h: 1 }) }); G.clock = 13; return { G, step: () => G.update({ dt: DT, now: (t += DT * 1000), env: W.env, weather: {} }) }; };
test('a car stops across his way: he is out from under it in a few quick steps', () => {
  const cars = [], { G, step } = crowd(cars); for (let i = 0; i < 500; i++) step(); let tried = 0, most = 0; for (let k = 0; k < 900 && tried < 6; k++) { step(); const w = G.list.find((p) => p.cross && p.speed > 0.8 && !p.leave && p.d < 60); if (!w) continue; cars.length = 0; cars.push({ x: w.x, y: w.y, z: w.z, h: w.heading + 1.4, len: 4.8, w: 1.85, v: 0, id: 1 }); tried++; for (let i = 0; i < 40; i++) { const x = w.x, y = w.y, v = w.speed; step(); if (w.dead) break; most = Math.max(most, Math.hypot(w.x - x, w.y - y) / DT - v); } cars.length = 0; step(); }
  assert.ok(tried > 1, `${tried} people on the road`); assert.ok(most < 3.4, `${most.toFixed(1)} m/s faster than he walks`);
});
