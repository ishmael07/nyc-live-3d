// The surveyed ground: true kerb lines in, a closed sheet of road and pavement out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { readSurvey, outline, kerbField, chunkGround, KIND, PT } from '../src/walk/survey.js';
import { decodeTile, SIZE, CS, CH } from '../src/walk/tile.js';
import { tileField, dress, lanesOf, TN, H } from '../src/walk/build.js';

const root = new URL('../public/data/map/', import.meta.url), open = (f) => { const b = readFileSync(new URL(f, root)); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) }, undefined, async (d) => (d.byteLength && new Uint8Array(d)[0] === 31 ? new Uint8Array(gunzipSync(Buffer.from(d))).slice().buffer : d)); };
const files = {}, tile = async (f, x, y) => { const d = await (files[f] ??= open(f)).getZxy(15, x, y); return d && new Uint8Array(d.data); };
const VILLAGE = [9648, 12318];

test('a tile of surveyed streets decodes to sane numbers', async () => {
  const sv = readSurvey(await tile('streets.pmtiles', ...VILLAGE)); assert.ok(sv.polys.length > 50 && sv.trees.length > 300 && sv.poles.length > 200);
  for (const t of sv.trees) assert.ok(t.x >= 0 && t.y >= 0 && t.x <= SIZE && t.y <= SIZE && t.dbh > 0); for (const p of sv.poles) for (const q of p.plates) assert.match(q.t, /^[^|]*\|\d+\|\d+\|[LRU]?\|/); assert.ok(sv.points.some((p) => p.kind === PT.hydrant));
});
test('road and pavement fill the tile without holes or overlaps', async () => {
  const sv = readSurvey(await tile('streets.pmtiles', ...VILLAGE)), o = outline(sv); let road = 0, land = 0;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const m = chunkGround(o, sv, i, j, 0.15), P = m.pos; for (let k = 0; k < m.idx.length; k += 3) { const [a, b, c] = [m.idx[k] * 3, m.idx[k + 1] * 3, m.idx[k + 2] * 3], q = m.kind[m.idx[k]]; if (q !== KIND.road && q !== KIND.walk) continue; const s = ((P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a])) / 2; assert.ok(s > -1e-3, 'a triangle faces down'); if (q === KIND.road) road += s; else land += s; } }
  assert.ok(road > 5e4 && Math.abs(road + land - SIZE * SIZE) < 1200, `road ${road} land ${land}`);
});
test('the distance field agrees with the kerb outlines', async () => {
  const sv = readSurvey(await tile('streets.pmtiles', ...VILLAGE)), o = outline(sv), f = kerbField(o, sv, TN, H, 14); let bad = 0, n = 0;
  for (let k = 0; k < o.edges.length; k += 40) { const x = (o.edges[k] + o.edges[k + 2]) / 2, y = (o.edges[k + 1] + o.edges[k + 3]) / 2, i = Math.round(x / H), j = Math.round(y / H); if (i < 0 || j < 0 || i >= TN || j >= TN) continue; n++; if (Math.abs(f[j * TN + i]) > H) bad++; } assert.ok(n > 50 && bad === 0, `${bad} of ${n}`);
});
test('lanes fit between the kerbs', async () => {
  const sv = readSurvey(await tile('streets.pmtiles', ...VILLAGE)), t = decodeTile(await tile('basemap.pmtiles', ...VILLAGE), ...VILLAGE), F = tileField(t, sv), bins = dress(t, F, () => false);
  assert.ok(F.net.edges.filter((e) => e.real).length > 60); for (const e of F.net.edges) { const L = lanesOf(e), w = L.strips.reduce((s, q) => s + q.w, 0); assert.ok(L.lanes.length > 0 && Math.abs(w - e.w) < 0.05, `${e.name} ${w} ${e.w}`); for (const q of L.lanes) assert.ok(Math.abs(q.o) < e.w / 2); }
  assert.ok([...bins.values()].reduce((s, b) => s + (b?.hydrants.length || 0), 0) > 40);
});
