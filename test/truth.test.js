// The city as its records say: entrances, bike share, traffic lights, new towers, humps, courts, doors. The lists come from scripts/12, 13, 17, 18 and 19.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const json = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url)));

test('every station in service has a way in from the street, and near it', () => {
  const L = json('stations.json'), N = json('subway.json').stops, by = new Map(); for (const e of L.entrances) { const s = N[L.ids[e[4]]]; assert.ok(s, `entrance of ${L.ids[e[4]]}`); assert.equal(e.length, 7); by.set(s.c, Math.min(by.get(s.c) ?? 1e9, Math.hypot(e[0] - s.x, e[1] - s.y))); }
  for (const id in N) { const s = N[id]; if (!s.r.length || s.r.every((r) => r === 'SI')) continue; assert.ok(by.has(s.c), `${s.n} has no entrance`); assert.ok(by.get(s.c) < 420, `${s.n}: ${by.get(s.c)}`); }
  assert.ok(L.entrances.length >= 2120); for (const id of ['A32', 'D20', 'A12', 'D13']) assert.ok(L.routes[id][1].length > L.routes[id][0].length, 'the sign at the street names the trains of both halves');
});
test('cars and people never have the street at the same time, and both get their turn', async () => {
  const { plan, phase, light, ped, untilGreen, CYCLE } = await import('../src/walk/signals.js');
  for (const kind of [0, 1, 2]) { const x = 5000 + kind * 300, y = 200; plan(x, y, kind); const green = [0, 0], walk = [0, 0]; for (let t = 0; t < CYCLE; t += 0.5) { const p = phase(x, y, t), a = [light(0, p), light(1, p)], w = [ped(0, p), ped(1, p)]; assert.ok(a[0] === 2 || a[1] === 2, 'both ways green'); for (const g of [0, 1]) { if (a[g] < 2) assert.equal(w[g][0], 2, `plan ${kind}: people walk before moving cars`); if (a[g] === 0) green[g]++; if (w[g][0] === 0) walk[g]++; if (untilGreen(g, p) < 0.01) assert.equal(a[g], 0); } } for (const g of [0, 1]) { assert.ok(green[g] >= 40, `plan ${kind}: ${green[g] / 2} s green`); assert.ok(walk[g] >= 14); } }
  plan(9000, 9000, 1, 9010, 9010); plan(9020, 9020, 1, 9010, 9010); for (let t = 0; t < 90; t += 7) assert.equal(phase(9000, 9000, t), phase(9020, 9020, t), 'both halves of an avenue change together');
});
test('lights, humps, courts, gardens and tables stand where the lists have them, and in nobody’s way', async () => {
  await import('./lib/hook.mjs'); const { openTiles } = await import('../src/city/source.js'), T = await import('../src/walk/tile.js'), B = await import('../src/walk/build.js'), S = await import('../src/walk/survey.js'), F = await import('../src/walk/facts.js'), { toLocal } = await import('../src/geo.js'), { works } = await import('../src/walk/ground/pieces.js'), { SHAPES } = await import('../src/walk/facts-set.js');
  const file = Object.fromEntries(['basemap', 'streets', 'facts'].map((k) => [k, openTiles(`http://x/data/map/${k}.pmtiles`)])), get = async (k, x, y) => { const d = await file[k].getZxy(15, x, y); return d && new Uint8Array(d.data); }; let lit = 0, dark = 0, humps = 0, hoops = 0, beds = 0;
  for (const ll of [[-73.9215, 40.7665], [-73.9455, 40.808], [-73.9768, 40.6735]]) {
    const [tx, ty] = T.tileAt(...toLocal(...ll)), t = T.decodeTile(await get('basemap', tx, ty), tx, ty); t.facts = F.readFacts(await get('facts', tx, ty)); const D = B.tileField(t, S.readSurvey(await get('streets', tx, ty))); F.pads(t, D); const bins = B.dress(t, D, () => false), W = works(t, D, bins), L = F.lay(t, D, bins, W, () => false, { month: 6 }), road = B.sampler(D.road), heads = new Map();
    for (const b of bins.values()) for (let i = 0; i < b.signals.length; i += 6) heads.set(b.signals[i + 4], (heads.get(b.signals[i + 4]) || 0) + 1); for (const n of D.net.nodes) { if (n.listed && n.listed.bits & 1 && n.ways > 2) n.signal ? lit++ : dark++; if (n.signal && n.x > 30 && n.y > 30 && n.x < T.SIZE - 30 && n.y < T.SIZE - 30) assert.ok(heads.get(n.id) >= 1, `a light without a head at ${n.x},${n.y}`); }
    const walks = []; for (const e of D.net.edges) for (const w of e.walks || []) walks.push(B.along(e, w.s, [0, 0, 0]).slice()); const points = D.sv.points.filter((p) => p.kind === 1);
    for (const c of L.values()) {
      for (let i = 0; i < c.bumps.length; i += 6) { const [x, y, th, w, kind] = c.bumps.slice(i, i + 5); humps++; assert.ok(road(x, y) < -1, 'a hump beside the road'); assert.ok(w > 1.9 && w < 12); assert.ok(F.rise(c.bumps, x, y) > 0.07 && F.rise(c.bumps, x + Math.cos(th) * 4, y + Math.sin(th) * 4) < 0.13); if (!kind) for (const q of walks) assert.ok(Math.hypot(q[0] - x, q[1] - y) > 3.5, 'a hump under a crossing'); }
      for (let i = 0; i < c.rows.length; i += 6) { const [n, x, y, z] = c.rows.slice(i, i + 4); assert.ok(SHAPES[n], n); if (n === 'basket') { hoops++; assert.ok(road(x, y) > 0.5); } if (n.startsWith('bed')) { beds++; assert.equal(z, B.KERB); assert.ok(road(x, y) > 0.6 && road(x, y) < 2); } if (n === 'dineout') for (const p of points) assert.ok(Math.hypot(p.x - x, p.y - y) > 4.5, 'tables at a hydrant'); }
    }
  }
  assert.ok(lit > 60 && dark <= lit * 0.05, `${dark} of ${lit + dark} listed lights are missing`); assert.ok(humps > 50 && hoops > 25 && beds > 10, `${humps} humps, ${hoops} hoops, ${beds} beds`);
});
test('each door has the number that the city gives it there', async () => {
  await import('./lib/hook.mjs'); const { fetchNumbers, numbers, readNumbers, setNumbers } = await import('../src/walk/city/numbers.js'), { toLocal } = await import('../src/geo.js'), T = await import('../src/walk/tile.js');
  const x = [2, 1, 2, 10, 20, 2, 3, 4, 4], m = readNumbers(Uint8Array.from([1, 5, 2, ...x.slice(3, 5), 24, ...x.slice(6, 9)])); assert.deepEqual([...m], [[5, [0.5, 1, 12, 0.3, 1.2, 14]]]);
  const at = toLocal(-73.9995, 40.7235), [i, j] = T.chunkAt(...at), [tx, ty] = T.chunkTile(i, j), [ox, oy] = T.chunkOrigin(i, j); await fetchNumbers(tx, ty, 'http://x/data/walk/shops.pmtiles'); const { gunzipSync } = await import('node:zlib'), { openTiles } = await import('../src/city/source.js'), r = await openTiles('http://x/data/walk/numbers.pmtiles').getZxy(15, tx, ty); let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = gunzipSync(u);
  const all = readNumbers(u), own = numbers(i, j), [x0, y0] = T.chunkOrigin(...T.chunkAt(...toLocal((tx / T.N) * 360 - 180 + 1e-7, (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + 1)) / T.N))) * 180) / Math.PI + 1e-7))); let n = 0; assert.ok(all.size > 200); for (const [bin, L] of all) for (let k = 0; k < L.length; k += 3) { n++; assert.ok(L[k + 2] > 0 && L[k + 2] < 200000); assert.equal(own(bin, L[k] + x0 - ox, L[k + 1] + y0 - oy), L[k + 2]); }
  assert.ok(n > 500); assert.equal(own(1, 0, 0, 99), 0); setNumbers(tx, ty, null); assert.equal(own.length, 3); assert.equal(numbers(i, j)(1, 0, 0), 0);
});
