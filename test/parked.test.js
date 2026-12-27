// What is parked stands beside its neighbour, not in it.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs'; import { createCycles } from '../src/walk/cycles.js'; import { overlap } from '../src/walk/play/car/crash.js'; import { PLACES } from '../scripts/check/places.mjs';
test('no parked car stands in another one, and no locked bicycle in the next', async () => { // Canal Street and east of it: four pairs of cars before, one of them 2.7 m in each other, and three of bicycles
  const p = PLACES.canal, W = await city(p[1], p[2]), S = W.streets, C = createCycles({ streets: S, traffic: W.traffic, people: { walkers: W.walkers, scenes: W.scenes, others: [], make: () => ({}) }, quality: 'high', env: W.env }), wait = () => new Promise((r) => setTimeout(r, 0)), seen = { cars: 0, bikes: 0 };
  for (let i = 0; i < 700; i++) { W.me.x += 0.9; S.update(W.me.x, W.me.y); await wait(); if (i % 25 === 0) W.step(); } for (let i = 0; i < 4000 && (S.loading || S.untold); i++) { S.update(W.me.x, W.me.y); await wait(); }
  const look = (L, kind) => { seen[kind] = L.length; const bad = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (Math.abs(a.x - b.x) > 9 || Math.abs(a.y - b.y) > 9 || (a.rack !== undefined && a.rack === b.rack && Math.hypot(a.x - b.x, a.y - b.y) < 0.4)) continue; const o = overlap(a, b); if (o && o.depth > 0.05) bad.push(`${o.depth.toFixed(2)} m at ${a.x.toFixed(0)},${a.y.toFixed(0)}`); } assert.equal(bad.length, 0, `${kind}: ${bad.join('; ')}`); };
  look([...W.traffic.parked.values()].flat().filter((q) => !q.off), 'cars'); look([...C.racked.values()].flat().map((q) => ({ x: q.x, y: q.y, h: q.h, rack: q.rack, l: 1.7, w: 0.3 })), 'bikes'); assert.ok(seen.cars > 900 && seen.bikes > 30, JSON.stringify(seen));
});
