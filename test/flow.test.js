// Traffic at the lights that came with the city's own list, and on streets that the map draws in pieces shorter than a car: everybody gets on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';

test('nobody stands for good on New Dorp Lane, where the street is cut into short pieces beside a light', async () => {
  let seed = 5; const random = Math.random, now = Date.now; Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647; Date.now = () => 1.8e12;
  try {
    const W = await city(-74.1165, 40.5735), S = W.streets, g = [0, 0]; let ok = false; for (let r = 0; r < 60 && !ok; r++) for (let q = 0; q < 6.28 && !ok; q += 0.3) { const x = W.me.x + r * Math.cos(q), y = W.me.y + r * Math.sin(q), d = S.kerb(x, y, g); if (d > 1.2 && d < 2.6) { W.me.x = x; W.me.y = y; ok = true; } }
    assert.ok(ok); W.clock(17); const stand = new Map(), was = new Map(); let longest = 0, passed = 0;
    W.run(200, (i) => { if (i % 6) return; for (const c of W.traffic.cars) { if (c.turn && !was.get(c)) passed++; was.set(c, !!c.turn); if (c.stay > 0 || c.gone || c.v >= 0.15) { stand.delete(c); continue; } const s = (stand.get(c) || 0) + 0.1; stand.set(c, s); longest = Math.max(longest, s); } });
    assert.ok(longest < 95, `one car has stood for ${longest.toFixed(0)} s`); assert.ok(passed > 150, `${passed} ways through a junction in 200 s`);
  } finally { Math.random = random; Date.now = now; }
});
