// The ground under the water of the map lies at the level of the sea, also beyond the city line, where the heights are those of the region (scripts/17_height_wet.mjs).
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PMTiles } from 'pmtiles';
import { hills, CELL, CELLS, OFFSET } from '../src/height.js';
import { readSurvey } from '../src/walk/survey.js';
import { decodeTile } from '../src/walk/tile.js';
import { tileField, sampler } from '../src/walk/build.js';
const MAP = new URL('../public/data/map/', import.meta.url).pathname, SIZE = CELL * CELLS, disk = (n) => { const d = fs.openSync(MAP + n, 'r'); return new PMTiles({ getKey: () => n, getBytes: async (o, l) => { const b = Buffer.alloc(l), k = fs.readSync(d, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }); };
test('no hill stands in the Sound or in the bays with the water drawn over it', async () => {
  hills.start({ on: true, files: { 'height.pmtiles': disk('height.pmtiles') }, far: fs.readFileSync(`${MAP}height-far.bin`) }); const maps = disk('basemap.pmtiles'), survey = disk('streets.pmtiles'), high = []; let n = 0;
  for (const [tx, ty, name] of [[9667, 12299, 'Pelham'], [9667, 12302, 'City Island'], [9667, 12308, 'Fort Schuyler'], [9668, 12333, 'Rockaway'], [9671, 12334, 'Far Rockaway']]) {
    const m = await maps.getZxy(15, tx, ty), s = await survey.getZxy(15, tx, ty), wet = sampler(tileField(decodeTile(new Uint8Array(m.data), tx, ty), readSurvey(new Uint8Array(s.data))).wet), x0 = tx * SIZE - OFFSET[0], y0 = (32767 - ty) * SIZE - OFFSET[1]; await hills.load(tx, ty);
    for (let v = 12; v < SIZE - 12; v += CELL) for (let u = 12; u < SIZE - 12; u += CELL) { let all = true; for (const [a, b] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) if (wet(u + a, v + b) < 0.98) { all = false; break; } if (!all) continue; n++; const z = hills.true(x0 + u, y0 + v); if (z > 3) high.push(`${name} ${(x0 + u) | 0},${(y0 + v) | 0}: ${z.toFixed(1)} m`); }
  }
  assert.ok(n > 40000, `${n}`); assert.ok(high.length < n * 0.001, `${high.length} of ${n}: ${high.slice(0, 5).join('; ')}`);
});
