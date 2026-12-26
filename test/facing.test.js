// Where the ramps meet the great bridges, two raised roads lie half over each other on the map, one coming towards the other. Nobody drives on a lane on which others come towards him, as long as his road has another one. (Still wrong and not asked here: near the Harlem River span of the Robert F. Kennedy Bridge and on the Henry Hudson Bridge a whole road lies on the other.)
import test from 'node:test'; import assert from 'node:assert/strict'; import { world } from '../scripts/check/world.mjs'; import { PLACES } from '../scripts/check/places.mjs';
test('raised roads: no lane lies on one that comes towards it', async () => {
  const W = await world(PLACES.cityhall[1], PLACES.cityhall[2], { seed: 7 }), T = W.traffic.roads, up = T.get('up'), p = [0, 0, 0, 0, 0], q = [0, 0, 0, 0, 0]; W.traffic.cars.length = 0; const bad = {}, empty = [];
  for (const [name, x, y] of [['Verrazzano-Narrows Bridge', -4498, -14425], ['Brooklyn Bridge', -1959, -3199], ['Brooklyn-Queens Expressway', -1130, -4292]]) {
    up.around(0, 0, 1); up.around(x, y, 120); while (T.facing?.(up) === false); let n = 0; const P = []; for (const [i, e] of up.big) { if (!e.ways[0].length && !e.ways[1].length) empty.push(i); for (const d of [1, -1]) for (const l of e.ways[d > 0 ? 0 : 1]) for (let s = 4; s < e.len - 4; s += 3) { T.at(e, d, l.o, s, q); if (Math.hypot(q[0] - x, q[1] - y) < 60) P.push([...q.slice(0, 4), i]); } }
    for (const a of P) if (P.some((b) => b[4] !== a[4] && Math.abs(b[3] - a[3]) < 2 && Math.cos(b[2] - a[2]) < -0.9 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 2.8 && Math.abs((b[1] - a[1]) * Math.cos(a[2]) - (b[0] - a[0]) * Math.sin(a[2])) < 1.9)) n += 3; bad[name] = n;
  }
  console.log(bad); assert.deepEqual(empty, [], 'every road keeps a lane'); for (const [k, n] of Object.entries(bad)) assert.ok(n <= 9, `${k}: ${n} m of lanes on lanes that come towards them`);
});
