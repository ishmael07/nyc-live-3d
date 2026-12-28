// No hill runs into a sidewalk: across, from the kerb to the wall, it lies as level as flags are laid. The points of the grid of heights stand 4.82 m apart, so a bank behind a sidewalk of three metres began at its kerb (scripts/17_height_walks.mjs put that right).
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PMTiles } from 'pmtiles';
const { toLocal } = await import('../src/geo.js'), { hills } = await import('../src/height.js'), { readSurvey } = await import('../src/walk/survey.js'), { decodeTile, chunkAt, chunkTile } = await import('../src/walk/tile.js'), { tileField, sampler } = await import('../src/walk/build.js'), { join } = await import('../src/walk/climb/earth.js');
const root = new URL('../public/data/map/', import.meta.url), disk = (f) => { const d = fs.openSync(new URL(f, root), 'r'); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => { const b = Buffer.alloc(l), k = fs.readSync(d, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }); };
const maps = disk('basemap.pmtiles'), survey = disk('streets.pmtiles'); hills.start({ on: true, files: { 'height.pmtiles': disk('height.pmtiles') }, far: fs.readFileSync(new URL('height-far.bin', root)) }); join();

test('a sidewalk on a hill climbs along the street, not across', async (t) => {
  const edge = [0, 0, 0, 0], g = [0, 0]; for (const [name, lng, lat] of [['Morningside Heights', -73.959, 40.8066], ['Park Slope', -73.979, 40.668], ['Lenox Hill', -73.964, 40.769], ['Murray Hill', -73.977, 40.749], ['Bay Ridge', -74.029, 40.634], ['Tremont', -73.896, 40.848]]) {
    const [x, y] = toLocal(lng, lat); await hills.around(x, y, 900); const [tx, ty] = chunkTile(...chunkAt(x, y)), F = tileField(decodeTile(new Uint8Array((await maps.getZxy(15, tx, ty)).data), tx, ty), readSurvey(new Uint8Array((await survey.getZxy(15, tx, ty)).data))), S = sampler(F.road), wet = sampler(F.wet); let n = 0, bad = 0, along = 0;
    for (let v = 12; v < 910; v += 2) for (let u = 12; u < 910; u += 2) {
      const k = S(u, v, g), l = Math.hypot(g[0], g[1]); if (k < 0.9 || k > 2.3 || l < 0.8 || wet(u, v) > 0) continue; const nx = g[0] / l, ny = g[1] / l, X = F.x0 + u, Y = F.y0 + v; if ([[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([a, b]) => hills.edge(X + a, Y + b, edge, 0, 1.7))) continue; // a retaining wall stands on the sidewalk itself
      n++; if (Math.abs(hills.h(X + nx * 0.9, Y + ny * 0.9) - hills.h(X - nx * 0.9, Y - ny * 0.9)) / 1.8 > 0.15) bad++; if (Math.abs(hills.h(X - ny * 2, Y + nx * 2) - hills.h(X + ny * 2, Y - nx * 2)) / 4 > 0.04) along++;
    }
    assert.ok(n > 5000, `${name}: ${n} places looked at`); assert.ok(bad / n < 0.007, `${name}: ${((bad / n) * 100).toFixed(2)} % of the sidewalks lie aslant by more than 15 %`); assert.ok(along / n > 0.02, `${name}: the hill itself is still there`); t.diagnostic(`${name}: ${((bad / n) * 100).toFixed(2)} % of ${n} places aslant, ${((along / n) * 100).toFixed(0)} % climb along the street`);
  }
});
