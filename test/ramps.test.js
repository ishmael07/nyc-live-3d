// The ramps at the corners: cut into the sidewalk, never wedges in the roadway, and their plates lie on top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { readSurvey, outline, KIND } from '../src/walk/survey.js';
import { decodeTile, CH } from '../src/walk/tile.js';
import { tileField, chunkMesh, mendRamps } from '../src/walk/build.js';

const root = new URL('../public/data/map/', import.meta.url), open = (f) => { const b = readFileSync(new URL(f, root)); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) }, undefined, async (d) => (d.byteLength && new Uint8Array(d)[0] === 31 ? new Uint8Array(gunzipSync(Buffer.from(d))).slice().buffer : d)); };
const tile = async (f, x, y) => { const d = await open(f).getZxy(15, x, y); return d && new Uint8Array(d.data); }, VILLAGE = [9648, 12318];
const deep = ({ A, B, D }) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]); return ((D[0] - A[0]) * (B[1] - A[1]) - (D[1] - A[1]) * (B[0] - A[0])) / l; };
test('every ramp goes from the kerb line into its block, and mending twice changes nothing', async () => {
  const buf = await tile('streets.pmtiles', ...VILLAGE), sv = mendRamps(readSurvey(buf)), o = outline(sv); assert.ok(o.ramps.length > 200); for (const r of o.ramps) assert.ok(deep(r) > 0.9 && deep(r) < 1.6, `${deep(r)}`);
  const before = sv.polys.map((g) => g.rings.map((r) => Array.from(r.p))); mendRamps(sv); assert.deepEqual(sv.polys.map((g) => g.rings.map((r) => Array.from(r.p))), before); assert.equal(o.ramps.length, outline(readSurvey(buf)).ramps.length);
});
test('the plates with the domes lie above the road, on the ramp', async () => {
  const F = tileField(decodeTile(await tile('basemap.pmtiles', ...VILLAGE), ...VILLAGE), readSurvey(await tile('streets.pmtiles', ...VILLAGE))); let n = 0; for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const m = chunkMesh(F, i, j); for (let k = 0; k < m.kind.length; k++) if (m.kind[k] === KIND.pad) { n++; assert.ok(m.pos[k * 3 + 2] > 0.01 && m.pos[k * 3 + 2] < 0.16, `${m.pos[k * 3 + 2]}`); } } assert.ok(n > 400, `${n / 4} plates`);
});
