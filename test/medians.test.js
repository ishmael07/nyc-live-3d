// Medians: the green strips in the middle of the Grand Concourse, Park Avenue and Broadway. On foot they come from the survey of the city; the map from above has them out of the same holes in the same roadways, as a layer of its base map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toLocal } from '../src/geo.js';
import { tileAt, SIZE } from '../src/walk/tile.js';
import { swallowed } from './lib/comments.mjs';
const { file, cornerOf } = await import('../scripts/20_map_houses.mjs'), { readKerbs } = await import('../src/city/record.js'), { VectorTile } = await import('@mapbox/vector-tile'), { PbfReader } = await import('pbf');
const base = await file('basemap.pmtiles'), kerbs = await file('kerbs.pmtiles'), style = readFileSync(new URL('../src/city/style.js', import.meta.url), 'utf8');
const tileOf = async (lng, lat) => { const [x, y] = tileAt(...toLocal(lng, lat)); return { x, y, t: new VectorTile(new PbfReader(new Uint8Array((await base.getZxy(15, x, y)).data))) }; };
const inside = (R, x, y) => { let on = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > y !== r[j].y > y && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) on = !on; return on; };

for (const [name, lng, lat, m2, trees] of [['Grand Concourse', -73.9175, 40.8330, 5000, 60], ['Park Avenue', -73.9665, 40.7680, 5000, 20], ['Broadway on the Upper West Side', -73.9760, 40.7885, 4000, 40]]) test(`${name}: the map has its medians, and trees stand on them`, async () => {
  const { x, y, t } = await tileOf(lng, lat), L = t.layers.isle; assert.ok(L, 'a layer of medians'); const k = SIZE / L.extent, R = L.feature(0).loadGeometry(); let a = 0; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y; assert.ok((Math.abs(a) / 2) * k * k > m2, `${Math.round((Math.abs(a) / 2) * k * k)} square metres`);
  const K = readKerbs(new Uint8Array((await kerbs.getZxy(15, x, y)).data)); let on = 0; for (const q of K.trees) if (inside(R, q[0] / k, (SIZE - q[1]) / k)) on++; assert.ok(on >= trees, `${on} trees on them`);
});
test('the file says what the survey says: outlines made again are the same, and every other layer of the tile is as it was', async () => {
  const { islesOf, layerOf, without, rewritten } = await import('../scripts/25_map_medians.mjs'), S = await file('streets.pmtiles'), [x, y] = tileAt(...toLocal(-73.9760, 40.7885)), d = new Uint8Array((await base.getZxy(15, x, y)).data), q = islesOf(x, y, { ground: d.buffer, survey: (await S.getZxy(15, x, y)).data, homes: [] });
  const area = (r) => r.reduce((a, c, i) => { const e = r[(i + 1) % r.length]; return a + c[0] * e[1] - e[0] * c[1]; }, 0) / 2; assert.ok(q.isles.reduce((a, r) => a + area(r), 0) > 4000); assert.ok(q.isles.filter((r) => area(r) > 0).every((r) => { let w = 0; for (let i = 0; i < r.length; i++) w += Math.hypot(r[i][0] - r[(i + 1) % r.length][0], r[i][1] - r[(i + 1) % r.length][1]); return (2 * area(r)) / w < 17; }), 'none is a block of houses');
  const old = without(d), again = Buffer.concat([old, layerOf(q)]), a = new VectorTile(new PbfReader(d)), b = new VectorTile(new PbfReader(again)); assert.deepEqual(Object.keys(b.layers).sort(), Object.keys(a.layers).sort()); assert.ok(!new VectorTile(new PbfReader(old)).layers.isle); assert.deepEqual(without(again), old, 'a second run takes the first one out');
  for (const n in a.layers) if (n !== 'isle') { assert.equal(b.layers[n].length, a.layers[n].length, n); assert.deepEqual(b.layers[n].feature(0).loadGeometry(), a.layers[n].feature(0).loadGeometry(), n); } assert.equal(typeof rewritten, 'function'); assert.equal(cornerOf(15, x, y).length, 2);
});
test('the file lists every layer that the map draws from it: MapLibre reports an error for one that is missing', async () => {
  const listed = new Set((await base.getMetadata()).vector_layers.map((l) => l.id)); assert.ok(listed.has('isle'));
  for (const [, , l] of style.matchAll(/\bL\('([\w-]+)', '[\w-]+', '([\w-]+)'/g)) assert.ok(listed.has(l), l);
});
test('they are drawn over the roadway and under the crossings, the green on them as green as the lawns, and only from near by', () => {
  const at = (id) => style.indexOf(`L('${id}'`); assert.ok(at('isle') > at('road-major') && at('isle') < at('crosswalk') && at('isle') < at('railbed')); assert.match(style, /L\('isle', 'fill', 'isle', \{ min: 15/); assert.match(style, /isle: \(e\) => \(\{ 'fill-color': \['case', \['has', 'g'\], tint\('grass', e\), tint\('sidewalk', e\)\]/); assert.deepEqual(swallowed(style), []);
});
