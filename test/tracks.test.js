// Tracks that lie on the ground: the map draws them, and whoever walks there sees the same ones, with ballast, sleepers and rails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { toLocal } from '../src/geo.js';
import { readSurvey } from '../src/walk/survey.js';
import { decodeTile, tileAt, SIZE } from '../src/walk/tile.js';
import { tileField, dress, sampler, KERB, TN } from '../src/walk/build.js';
import { K } from '../src/walk/ground/kinds.js';
import { works, FREE } from '../src/walk/ground/pieces.js';

const root = new URL('../public/data/map/', import.meta.url), open = (f) => { const b = readFileSync(new URL(f, root)); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) }, undefined, async (d) => (d.byteLength && new Uint8Array(d)[0] === 31 ? new Uint8Array(gunzipSync(Buffer.from(d))).slice().buffer : d)); };
const base = open('basemap.pmtiles'), streets = open('streets.pmtiles');
async function make(lng, lat) { const [x, y] = tileAt(...toLocal(lng, lat)), t = decodeTile((await base.getZxy(15, x, y)).data, x, y), F = tileField(t, readSurvey(new Uint8Array((await streets.getZxy(15, x, y)).data))); return { t, F }; }
const YARDS = [['Hudson Yards', -74.0025, 40.7540, 1.5], ['Woodside', -73.9030, 40.7450, 3.5], ['Sunnyside Yard', -73.925, 40.7475, 14]];

for (const [name, lng, lat, km] of YARDS) test(`${name}: every track of the map that lies on the ground has a bed and rails on foot`, async () => {
  const { t, F } = await make(lng, lat), { clearTracks } = await import('../src/walk/ground/tracks.js'), mask = clearTracks(t, F), at = sampler(F.road), W = works(t, F, dress(t, F, () => false), {}); let beds = 0, rails = 0; assert.ok(mask);
  const pts = []; for (const w of W.values()) for (let i = 0; i < w.free.length; i += FREE) { const q = w.free.slice(i, i + FREE), len = q[9] - q[8]; if (q[12] !== K.track && q[12] !== K.rails) continue; const x = (q[0] + q[2] + q[4] + q[6]) / 4, y = (q[1] + q[3] + q[5] + q[7]) / 4; if (q[12] === K.track) beds += len; else rails += len; assert.ok(q[13] & 8, 'lies on the ground beside the streets'); assert.equal(q[14], KERB); assert.ok(at(x, y) > 0.3, `a track in the roadway at ${x.toFixed(0)}, ${y.toFixed(0)}`); assert.ok(x > -9 && y > -9 && x < SIZE + 9 && y < SIZE + 9 && len < 9.1); pts.push(x, y); }
  assert.ok(beds > km * 1000, `${(beds / 1000).toFixed(1)} km of track`); assert.ok(Math.abs(beds - rails) < 1, 'every bed has its rails'); assert.ok(beds < 24000, 'and no more than there are');
  for (let i = 0; i < pts.length; i += 2) { const q = Math.round(pts[i + 1] / (SIZE / (TN - 1))) * TN + Math.round(pts[i] / (SIZE / (TN - 1))); if (pts[i] > 0 && pts[i + 1] > 0 && pts[i] < SIZE && pts[i + 1] < SIZE) assert.equal(F.green[q], 0, 'no lawn between the rails'); }
});
test('no track where the map has none on the ground: tunnels, bridges, and streets that cross', async () => {
  const { tracksOf } = await import('../src/walk/ground/tracks.js'), line = (o) => ({ pts: Float64Array.from([-20, 50, 200, 50]), ...o }); assert.deepEqual(tracksOf([line({ s: 't' }), line({ s: 'b', l: 1 }), line({ l: -1 })], () => true), []); assert.deepEqual(tracksOf(undefined, () => true), []);
  const L = tracksOf([line({})], (x) => x < 90 || x > 110); assert.equal(L.length, 2); assert.equal(L[0][0][0], 0, 'cut at the edge of the tile'); assert.ok(L[0].at(-1)[0] < 95 && L[1][0][0] > 105 && L[1].at(-1)[0] === 200);
});
test('the ground knows how to draw them, on the low setting too', async () => { const { BODY } = await import('../src/walk/ground/glsl.js'); for (const low of [false, true]) assert.match(BODY(low), /else if\(vKind<29\.5\)/); assert.ok(K.track === 28 && K.rails === 29); });
test('in snow the rails stay bare and the bed is only half covered, so that a yard does not turn into a white field', () => {
  const g = readFileSync(new URL('../src/walk/ground/glsl.js', import.meta.url), 'utf8'), q = /if\(vKind>27\.5&&vKind<29\.5\) sn\*=vKind>28\.5\?([.\d]+):mix\(([.\d]+),([.\d]+),exp\(/.exec(g); assert.ok(q); assert.ok(+q[1] < 0.4 && +q[3] < 0.5 && +q[2] < 0.9); assert.equal(K.track, 28); assert.equal(K.rails, 29);
});
