// Flushing, Main Street: a dozen stairs down to the subway close together. Nobody walks over an opening, nobody comes into being inside a house.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city, flights } from './fixtures/street.mjs';
import { local } from '../src/walk/ground/pits.js';

test('nobody stands over the steps of the subway or in a house at Main Street in Flushing', async () => {
  let seed = 11; const random = Math.random, now = Date.now; Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647; Date.now = () => 1.8e12;
  try {
    const W = await city(-73.8301, 40.7596), S = W.streets, g = [0, 0], q = [0, 0]; W.clock(14); W.me.x = 12673; W.me.y = 2113; /* fifty metres up the street: those stairs are out of the reach in which people go down */ let n = 0; const over = new Map(), house = new Map(), told = [];
    const deep = (x, y) => { for (let k = 0; k < 8; k++) if (!S.blocked(x + Math.cos(k * 0.785) * 1.7, y + Math.sin(k * 0.785) * 1.7)) return false; return S.blocked(x, y); }, near = flights.filter((f) => Math.hypot(f.x - W.me.x, f.y - W.me.y) < 100);
    W.run(60, (i) => { if (i % 6) return; for (const w of W.walkers.list) { if (w.leg?.kind === 'stairs') continue; n++; let a = false, b = false; for (const f of near) { local(f, w.x, w.y, q); if (q[0] > f.first && q[0] < f.end && Math.abs(q[1]) < f.half - 0.1) a = true; if (Math.hypot(f.x - w.x, f.y - w.y) < f.L / 2 + 1.6) b = true; }
      for (const [M, hit] of [[over, a], [house, !b && deep(w.x, w.y)]]) if (!hit) M.delete(w); else { const t = (M.get(w) || 0) + 0.1; M.set(w, t); if (Math.abs(t - 0.6) < 0.01) told.push(`${M === over ? 'over the steps' : 'in a house'} at ${w.x.toFixed(1)},${w.y.toFixed(1)}`); } } });
    assert.ok(near.length > 8, `${near.length} stairs`); assert.ok(n > 20000, `${n} looks`); assert.ok(told.length < 2, told.join('; ')); void g;
  } finally { Math.random = random; Date.now = now; }
});
