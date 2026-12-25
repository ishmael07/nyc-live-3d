// People on the stairs of the subway: groups come up when a train has come in, others go down, all of them on the steps and between the walls
import test from 'node:test';
import assert from 'node:assert/strict';
import { city, flights } from './fixtures/street.mjs';
import { toLngLat } from '../src/geo.js';
import { local, depth, foot, TOP } from '../src/walk/ground/pits.js';

const f0 = flights.reduce((a, f) => (Math.hypot(f.x + 1104.5, f.y - 347.1) < Math.hypot(a.x + 1104.5, a.y - 347.1) ? f : a)), W = await city(...toLngLat(f0.x - 9, f0.y + 1)), { walkers, streets } = W; // 23 St, Sixth Avenue: eight flights at one crossing
test('they come up, go down, and stay on the steps', () => {
  W.clock(17.5); const up = new Set(), down = new Set(), out = new Set(), gone = new Set(), bad = new Map(); let most = 0, last = new Map();
  W.run(150, (i) => {
    if (i % 6) return; let n = 0; const now = new Map(); for (const w of walkers.list) {
      const L = w.leg; if (L?.kind === 'stairs') {
        now.set(w, L); n++; (L.up ? up : down).add(w); const f = L.f, [u, v] = local(f, w.x, w.y), on = (L.up || L.i > 0) && u > f.a + 0.1 && u < Math.max(foot(f), f.end) + 2.2; if (on && Math.abs(v) > f.half - 0.2) bad.set(`beside the steps ${v.toFixed(2)} of ${f.half.toFixed(2)}`, 1);
        if (on && w.age > 0.5 && Math.abs(w.z - TOP + depth(f, u)) > 0.3) bad.set(`${(w.z - TOP + depth(f, u)).toFixed(2)} m off the steps at ${u.toFixed(1)}`, 1);
      } else { if (w.z < -0.3) bad.set(`under the street without stairs: ${L?.kind} ${w.z.toFixed(2)}`, 1); if (up.has(w)) out.add(w); if (w.age > 1 && w.d < 40) for (const f of flights) if (Math.abs(f.x - w.x) < 5 && Math.abs(f.y - w.y) < 5) { const [u, v] = local(f, w.x, w.y); if (u > f.first && u < f.end && Math.abs(v) < f.half - 0.1) bad.set(`walks over the opening of ${f.id}`, 1); } }
    }
    for (const [w, L] of last) if (!now.has(w) && !walkers.list.includes(w) && !L.up) gone.add(w); last = now; most = Math.max(most, n);
  });
  assert.deepEqual([...bad.keys()].slice(0, 6), []); assert.ok(up.size >= 12, `${up.size} came up`); assert.ok(out.size >= 8, `${out.size} went on along the street`); assert.ok(down.size >= 3, `${down.size} went down`); assert.ok(gone.size >= 1, `${gone.size} are gone below`); assert.ok(most <= 40, `${most} at once`);
  console.log(`up ${up.size}, on the street ${out.size}, down ${down.size}, gone ${gone.size}, at most ${most} at once`);
});
