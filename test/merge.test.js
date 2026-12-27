// Where two streets run together into one, and where a wide one parts again: Grand Army Plaza in Brooklyn.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
test('who comes from the left takes the left lanes, and nobody turns across the row beside him at a fork', async () => { // before: those from the left into the two rightmost of six lanes, across all others, who together stood there for 1340 seconds in a quarter of an hour; and at the fork behind it cars swung round by up to 80 degrees and wedged each other in
  let seed = 7; const random = Math.random, now = Date.now; Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647; Date.now = () => 1.8e12; try {
    const W = await city(-73.9697, 40.6743); W.clock(14); const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), from = new Map(), lanes = { left: new Set(), right: new Set() }; let most = 0, forks = 0;
    for (let i = 0; i < 180 * 20; i++) {
      W.step(1 / 20); for (const c of W.traffic.cars) {
        if (!c.turn || !c.next || Math.hypot(c.x - 805, c.y + 7410) > 60) { from.delete(c); continue; } const g = W.traffic.roads.get(c.k), e = g.edges[c.e], f = g.edges[c.next.e], n = g.nodes[c.d > 0 ? e.b : e.a], own = e.ways[c.d > 0 ? 0 : 1].length, to = f.ways[c.next.d > 0 ? 0 : 1].length;
        if (to === 6 && Math.hypot(n.x - 805, n.y + 7409) < 6) { if (own === 2) lanes.left.add(c.next.lane); if (own === 4) lanes.right.add(c.next.lane); }
        if (own === 6 && Math.hypot(n.x - 809, n.y + 7423) < 6 && !(c.back > 0)) { if (!from.has(c)) { from.set(c, c.h); forks++; } most = Math.max(most, Math.abs(wrap(c.h - from.get(c)))); }
      } }
    if (process.env.SHOW) console.log([...lanes.left], [...lanes.right], most, forks); assert.ok(lanes.left.size && lanes.right.size && forks > 6, `${lanes.left.size} ${lanes.right.size} ${forks}`); assert.ok(Math.min(...lanes.left) > Math.max(...lanes.right), `from the left into ${[...lanes.left]}, from the right into ${[...lanes.right]} (0 is the rightmost)`); assert.ok(most < 0.7, `turned by ${((most * 180) / Math.PI).toFixed(0)} degrees at the fork`);
  } finally { Math.random = random; Date.now = now; }
});
