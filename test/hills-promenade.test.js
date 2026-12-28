// Brooklyn Heights on the hills: the Promenade lies on the wall over the two roadways of the BQE, the gardens lie level behind it. In the grid the cliff ran ten metres behind the wall: a trench full of teeth, and whoever walked out to the railing fell in.
import './lib/hook.mjs';
import './lib/onhills.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decks } from '../src/city/spans.js';
import { central } from '../src/walk/levels/central.js';
const { hills } = await import('../src/height.js'), { parse, whole, createNet } = await import('../src/walk/levels/net.js'), { truly, besides } = await import('../src/walk/levels/index.js'), { Bag, build, stations, shelf, promenadeAt, behindWall } = await import('../src/walk/levels/shape.js');
let b = readFileSync(new URL('../public/data/walk/levels.bin', import.meta.url)); if (b[0] === 31) b = gunzipSync(b); const E = await truly(whole(await parse(new Uint8Array(b).buffer), decks(), central())), up = E.filter((e) => shelf(e) === 'up'), at = (q, o) => [q.x + q.uy * o, q.y - q.ux * o]; await hills.around(-1520, -4850, 1000);
test('no trench between the slab and the gardens', () => {
  let n = 0; for (const e of up) for (const q of behindWall(stations(e, 0, e.len, 4)).slice(1, -1)) for (let o = 16; o <= 26; o += 1) { const [x, y] = at(q, o), d = hills.true(x, y) - promenadeAt(q); assert.ok(abs(d) < 1.2, `${o.toFixed(0)} m behind the roadway at ${q.x.toFixed(0)}, ${q.y.toFixed(0)}: ${d.toFixed(1)} m`); n++; } assert.ok(n > 1000);
});
const { abs } = Math;
test('the roadways below keep their room', () => { for (const e of up) for (const q of behindWall(stations(e, 0, e.len, 4))) for (const o of [-4, 0, 4]) { const [x, y] = at(q, o); const Z = q.z + hills.true(q.x, q.y); assert.ok(promenadeAt(q) - 0.95 - Z > 2.7, `${q.y.toFixed(0)}: ${(promenadeAt(q) - 0.95 - Z).toFixed(1)} m of room`); assert.ok(hills.true(x, y) < q.z + hills.true(q.x, q.y) - 1, `${q.x.toFixed(0)}, ${q.y.toFixed(0)}, ${o}: ${hills.true(x, y).toFixed(1)}`); } });
test('one walks from the gardens to the railing on the level, and not over it; Furman Street below stays the street', async () => {
  const net = await createNet(E); for (const e of up) for (const q of behindWall(stations(e, 0, e.len, 20)).slice(1, -1)) {
    let z = 0, had = null, g0 = null; for (let o = 20; o > -2.2; o -= 0.05) { const [x, y] = at(q, o), g = hills.h(x, y); if (g0 !== null) z += g0 - g; g0 = g; const r = net.at(x, y, max(0, z)); z = r && r.z > 0.02 && r.z < z + 1.3 ? r.z : 0; const Z = g + z; if (had !== null) assert.ok(abs(Z - had) < 0.35, `${o.toFixed(1)} m: a step of ${(Z - had).toFixed(2)}`); had = Z; }
    assert.ok(abs(had - promenadeAt(q)) < 0.2, `at the railing ${q.x.toFixed(0)}, ${q.y.toFixed(0)}: ${had}, ${promenadeAt(q)}`); const p = at(q, -2.8); assert.equal(net.keep(p, 0.3, promenadeAt(q) - hills.h(...p)), 2, 'the railing holds'); const f = at(q, -1), low = net.at(...f, 0); assert.ok(!low || low.z < 1, 'below one stands on the street'); }
});
const { max } = Math;
test('the slab reaches the ground behind it', () => {
  for (const e of up) { const bags = { road: new Bag(), deep: new Bag(), lights: [], shafts: [] }; const T = behindWall(stations(e, 0, e.len, 10)).slice(1, -1); build(bags, e, 0, e.len, true, false); const P = bags.road.p, N = P.length / 3; for (const q of T) { let far = -1e9; for (let i = 0; i < N; i++) { const x = P[i * 3] - q.x, y = P[i * 3 + 1] - q.y; if (abs(x * q.ux + y * q.uy) < 6) far = max(far, x * q.uy - y * q.ux); } assert.ok(far > 15.5 && far < 17, `${far}`); } }
});
test('no rock of the bank under it breaks through the slab', async () => {
  const net = await createNet(E), open = besides(() => 1, () => net), later = besides(() => 1, () => null); assert.equal(besides(() => 1, () => null)(0, 0), 1); for (const e of up) for (const q of behindWall(stations(e, 0, e.len, 10)).slice(1, -1)) { for (let o = -2; o < 18; o += 2) assert.equal(open(...at(q, o)), 0, `${o}`); assert.equal(open(...at(q, 24)), 1); assert.equal(later(...at(q, 10)), null); }
  const { ledge, LEDGE } = await import('../src/walk/climb/shape.js'), o = [0, 0], h = 3.4; let n = 0; for (const e of up) for (const q of behindWall(stations(e, 0, e.len, 2)).slice(5, -5)) for (let u = 9; u < 16; u++) { const [x, y] = at(q, u), s = Math.hypot(hills.h(x + h, y) - hills.h(x - h, y), hills.h(x, y + h) - hills.h(x, y - h)) / (2 * h); if (s > LEDGE * 0.8) { ledge(x, y, s, open(x, y), o); assert.ok(o[0] < 0.02 && o[1] < 0.01, `${o}`); n++; } } assert.ok(n > 50, `${n}`);
});
