// The next square of the map: what the cars need to know of it is worked out while it is still far off, a piece in every picture, and it comes out the same as in one go.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
test('a new square costs no picture more than a small piece of the work', async () => { // the whole of it in one picture before: 34 ms on the way north from Times Square, and a phone takes four times as long
  const W = await city(-73.9995, 40.7185); for (let i = 0; i < 30; i++) W.step(); const S = W.streets, R = W.traffic.roads, seen = new Set(S.tiles.keys()), rows = (g) => g.edges.map((e) => (e.ways || []).map((w) => w.map((l) => +l.o.toFixed(2))).concat([[...(e.stop || [])].map((v) => +v.toFixed(2))])); let met = 0;
  for (let i = 0; i < 2600 && met < 2; i++) {
    W.me.x += 0.6; W.me.y += 0.25; S.update(W.me.x, W.me.y); let k = 0; do await new Promise((r) => setTimeout(r, 0)); while (S.loading > 6 && ++k < 3000); /* counted in turns of the worker, not in seconds */
    for (const [k, g] of S.tiles) if (g && !seen.has(k)) { seen.add(k); if (g.edges.length < 60) continue; met++; const twin = R.prep(structuredClone(g)); assert.equal(R.get(k), undefined, `${k}: whoever asks for it now would have to do all of it at once, as the bicycles did`); let n = 0; while (!g.prep && n < 600) { W.step(); n++; } assert.ok(g.prep, `${k}: never through`); assert.ok(n >= 5, `${k}: ${g.edges.length} streets in ${n} pictures`); assert.ok(n < 200, `${k}: ${n} pictures`); assert.deepEqual(rows(g), rows(twin)); assert.deepEqual(g.out, twin.out); }
    W.step();
  }
  assert.ok(met >= 1, 'came into no new square');
});
