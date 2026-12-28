// What a picture of the map costs: nothing is reckoned for pixels where it cannot be seen, and nothing is drawn that is empty.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUILD_FS } from '../src/city/shaders.js';
import { LEVELS } from '../src/city/record.js';
const { file, sizeOf } = await import('../scripts/20_map_houses.mjs'), { build } = await import('../src/city/buildings.worker.js'), read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), main = read('main.js'), city = read('city/buildings.js');

test('the walls of the map know two ways of being drawn, that of its house and plain stone: a third one that no wall asks for is not carried along', async () => {
  const H = await file('houses.pmtiles'), PLACES = [[9649, 12314], [9650, 12325], [9667, 12318], [9655, 12305]]; let walls = 0; const odd = new Map();
  for (const [li, L] of LEVELS.entries()) for (const [x, y] of PLACES) { const s = 15 - L.z, d = await H.getZxy(L.z, x >> s, y >> s); if (!d) continue; const { mesh: m } = build(new Uint8Array(d.data), { size: sizeOf(L.z), extent: L.extent, low: false }); if (!m) continue; for (let i = 0; i < m.n; i++) { if (m.home[i * 4] % 32) continue; const k = (m.look[i * 4 + 3] & 127) % 32; if (k >= 14 || m.nor[i * 4 + 2] > 57) continue; walls++; if (k) odd.set(k, (odd.get(k) || 0) + 1); } }
  assert.ok(walls > 1000, `${walls} corners of walls without a house of their own`); assert.deepEqual([...odd], [], 'their styles, except plain');
  assert.ok(!/float box\(/.test(BUILD_FS), 'the old windows of the map, which no wall asks for');
});
test('single windows are lit only where one can tell them apart', () => {
  for (const guard of ['if(sharp>0.)', 'lampK>0.', 'farX<1.', 'min(w.x,w.y)<1.1?burns(']) assert.ok(BUILD_FS.includes(guard), guard);
});
test('the way of a bus takes no part in the picture while none is chosen', () => {
  for (const id of ['busroute-case', 'busroute']) assert.match(main, new RegExp(`addLayer\\(\\{ id: '${id}', type: 'line', source: 'busroute', layout: \\{ visibility: 'none'`)); assert.match(main, /for \(const l of \['busroute-case', 'busroute'\]\) map\.setLayoutProperty\(l, 'visibility', id \? 'visible' : 'none'\)/);
});
test('seen from the north the cells of a tile are drawn from north to south, seen from the south as they lie', () => {
  const src = /function nearFirst\(g, t\) \{.*\}/.exec(city); assert.ok(src, 'nearFirst'); const run = (y) => { const g = { groups: [1, 2, 3] }; new Function('spot', 'g', 't', `${src[0]}; nearFirst(g, t);`)([0, 0, 0, y], g, { cy: 100 }); return g.groups; };
  assert.deepEqual(run(50), [1, 2, 3]); assert.deepEqual(run(150), [3, 2, 1]);
});
test('the layers of one file follow each other: each change of file costs a mask of every tile in the picture', async () => {
  const was = globalThis.document; globalThis.document = { baseURI: 'http://localhost/' }; try {
    const { buildStyle } = await import('../src/city/style.js'), { env } = await import('../src/env.js'), L = buildStyle(env).layers.filter((l) => l.type === 'fill' || l.type === 'line').map((l) => l.source), turns = L.filter((s, i) => s !== L[i - 1]); assert.deepEqual(turns, ['far', 'city']);
  } finally { if (was === undefined) delete globalThis.document; else globalThis.document = was; }
});
