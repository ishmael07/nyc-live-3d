// Turning the head: the list of house parts that is drawn always holds what the picture shows, or walls stand there for some frames without windows.
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module'; import { readFileSync } from 'node:fs';
registerHooks({ resolve(s, c, n) { return /\?(url|worker)/.test(s) ? { url: 'data:text/javascript,export default ""', shortCircuit: true } : n(s, c); }, load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } });
const { covers, widthOf, leadOf, turnOf } = await import('../src/walk/city/index.js');
const wide = 0.72; // half of what a wide screen covers
/** Turns the head with `speed(t)`; the new list needs `need` pictures. Returns how often a picture had to wait for a list and how many lists were made. */
function look(speed, { need = 3, fps = 60, secs = 4 } = {}) {
  let a = 0, last = 0, rate = 0, drawn = { a: 0, w: widthOf(wide) }, shown = drawn, job = 0, waits = 0, made = 0, bare = 0;
  for (let f = 0; f < secs * fps; f++) { a += speed(f / fps) / fps; const d = turnOf(a, last); rate += (d * fps - rate) * 0.5; last = a; let now = !covers(drawn, a, wide); if (now && job && !covers(shown, a, wide)) job = 0;
    if (!job && (now || !covers(shown, a, wide, 0.16))) { shown = { a: a + leadOf(rate), w: widthOf(wide, rate) }; job = need; made++; } if (job && now) { job = 1; waits++; } if (job && !--job) drawn = shown; if (!covers(drawn, a, wide)) bare++; }
  return { waits, made, bare };
}
test('a calm turn never waits for a list', () => { for (const v of [0.5, 1.5, 3, -3]) { const q = look((t) => v * Math.min(1, t * 4)); assert.equal(q.bare, 0, `${v}`); assert.equal(q.waits, 0, `${v}: ${JSON.stringify(q)}`); assert.ok(q.made < Math.abs(v) * 4 * 6 + 2, `${v}: ${JSON.stringify(q)}`); } });
test('a flick of the head may cost one longer picture, but shows no bare wall', () => { for (const v of [8, 14, 25]) { const q = look((t) => (t % 1 < 0.15 ? v : 0)); assert.equal(q.bare, 0, `${v}`); assert.ok(q.waits <= 12, `${v}: ${JSON.stringify(q)}`); } });
test('the list is not made much wider than before for who stands still', () => { assert.ok(widthOf(wide) < 1.2); assert.equal(widthOf(3), Math.PI); assert.ok(covers({ a: 3.1, w: 1.3 }, -3.1, 0.7), 'over the back of the circle'); });

// ---- the kerbs: seen in Mott Street as a black strip along 25 m, open to the sky below
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { readSurvey } from '../src/walk/survey.js';
import { decodeTile, CS, CH } from '../src/walk/tile.js';
import { tileField, dress, chunkMesh, surveyed } from '../src/walk/build.js';
test('what belongs to a block of ground lies within the ball by which it is left out of the picture', async () => {
  const root = new URL('../public/data/map/', import.meta.url), open = (f) => { const b = readFileSync(new URL(f, root)); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) }, undefined, async (d) => (d.byteLength && new Uint8Array(d)[0] === 31 ? new Uint8Array(gunzipSync(Buffer.from(d))).slice().buffer : d)); };
  const get = async (f, x, y) => new Uint8Array((await open(f).getZxy(15, x, y)).data), tx = 9648, ty = 12320, t = decodeTile(await get('basemap.pmtiles', tx, ty), tx, ty), F = tileField(t, readSurvey(await get('streets.pmtiles', tx, ty))); dress(t, F, () => false);
  const src = readFileSync(new URL('../src/walk/streets.js', import.meta.url), 'utf8'), ball = /boundingSphere = new THREE\.Sphere\(new THREE\.Vector3\(CS \/ 2, CS \/ 2, [^)]*\), CS \* ([\d.]+)/.exec(src); assert.ok(ball, 'the ball of a block'); const R = CS * +ball[1]; let far = 0, n = 0, len = 0;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { if (!surveyed(F, i, j)) continue; const m = chunkMesh(F, i, j), used = new Set(m.idx); n++; for (const k of used) if (m.kind[k] === 1) far = Math.max(far, Math.hypot(m.pos[k * 3] - CS / 2, m.pos[k * 3 + 1] - CS / 2)); }
  for (const run of F.geo.kerbs) for (let i = 1; i < run.length; i++) len += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
  assert.ok(n > 40, `${n} blocks`); assert.ok(len > 9000, `${len} m of kerbs`); assert.ok(far < R, `a kerb reaches ${far.toFixed(0)} m from the middle, the ball ${R.toFixed(0)} m`);
});
