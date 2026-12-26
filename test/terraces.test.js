// Paved squares inside parks: the map says park for the whole of it and plaza for the square. What is paved is not a lawn, and the lawns that lie in a square stay lawns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { readSurvey } from '../src/walk/survey.js';
import { decodeTile, chunkAt, chunkTile } from '../src/walk/tile.js';
import { tileField, sampler } from '../src/walk/build.js';
import { basins, edges, terraces, BASINS, TERRACES, BRICK } from '../src/walk/ground/terraces.js';
await import('./lib/hook.mjs'); const { FOUNTAINS } = await import('../src/walk/fountains.js');
const root = new URL('../public/data/map/', import.meta.url), open = (f) => { const b = readFileSync(new URL(f, root)); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) }, undefined, async (d) => (d.byteLength && new Uint8Array(d)[0] === 31 ? gunzipSync(Buffer.from(d)).buffer : d)); };
const files = {}, tile = async (f, x, y) => { const d = await (files[f] ??= open(f)).getZxy(15, x, y); if (!d) return null; const u = new Uint8Array(d.data); return u[0] === 31 ? new Uint8Array(gunzipSync(u)) : u; }, T = new Map();
const at = async (x, y) => { const [tx, ty] = chunkTile(...chunkAt(x, y)), k = `${tx}/${ty}`; if (!T.has(k)) { const t = decodeTile(await tile('basemap.pmtiles', tx, ty), tx, ty), F = tileField(t, readSurvey(await tile('streets.pmtiles', tx, ty))); terraces(t, F); basins(t, F); if (!process.env.RAW) edges(F); T.set(k, { t, g: sampler(F.green), p: sampler(F.plaza), w: sampler(F.wet) }); } const q = T.get(k), a = x - q.t.x0, b = y - q.t.y0; return { green: q.g(a, b), plaza: q.p(a, b), wet: q.w(a, b) }; };

test('round the fountains of the parks lies stone, not grass', async () => {
  for (const f of FOUNTAINS) { let lawn = 0, n = 0; for (let i = 0; i < 48; i++) for (const d of [1.2, 2.4]) { const a = (i / 48) * 2 * Math.PI, q = await at(f.at[0] + Math.cos(a) * (f.r + d), f.at[1] + Math.sin(a) * (f.r + d)); if (q.wet > 0.3 || q.plaza < 0.9) continue; n++; if (q.green > 0.3) lawn++; } if (!f.arcs && f.name !== 'Bowling Green') /* those two lie among beds */ assert.ok(n > 80, `${f.name}: ${n} paved`); assert.equal(lawn, 0, `${f.name}: grass on ${lawn} of ${n} paved places`); }
});
test('the lower terrace of Bethesda is laid with brick, other squares are not', async () => {
  const [x, y] = FOUNTAINS.find((f) => f.name.startsWith('Bethesda')).at; let brick = 0; for (let i = 0; i < 32; i++) { const a = (i / 32) * 2 * Math.PI, q = await at(x + Math.cos(a) * 19, y + Math.sin(a) * 19); if (q.plaza > BRICK - 0.1 && q.green < 0.1) brick++; } assert.ok(brick >= 30, `${brick} of 32`);
  const w = FOUNTAINS[0]; assert.ok((await at(w.at[0] + w.r + 6, w.at[1])).plaza <= 1); assert.ok(TERRACES.length >= 1);
});
test('a lawn that lies in a square stays a lawn, and so does the meadow beside it', async () => {
  for (const [x, y, n] of [[-1436, -1015, 'Washington Square'], [-680, 313, 'Madison Square'], [-642, 313, 'Madison Square'], [750, 3850, 'by the lake']]) { const q = await at(x, y); assert.ok(q.green > 0.8 && q.plaza < 0.2, `${n}: ${JSON.stringify(q)}`); }
});
test('a round basin is water up to its stone all the way round, without a corner of grass', async () => {
  const ROUND = FOUNTAINS.filter((f) => !f.pool && !f.arcs && f.side == null); /* the others rise from the pavement or have a shape of their own */ assert.deepEqual(BASINS, ROUND.map((f) => [...f.at, f.r])); const bad = []; for (const f of ROUND) for (let i = 0; i < 72; i++) for (const d of [-3, -1.5, -0.6, -0.2, 0.4]) { const a = (i / 72) * 2 * Math.PI, q = await at(f.at[0] + Math.cos(a) * (f.r + d), f.at[1] + Math.sin(a) * (f.r + d)); if (q.green > 0.02 || (d < -0.5 && q.wet < 0.5)) bad.push(`${f.name} ${d}: ${q.green.toFixed(1)} ${q.wet.toFixed(1)}`); } assert.equal(bad.length, 0, `${bad.length} places, ${bad[0]}`);
});
test('the terrace goes down to the lake in stone, the meadow beside it in grass', async () => {
  let n = 0, lawn = 0, meadow = 0; for (let x = 752; x <= 800; x += 1) for (let y = 3838; y <= 3856; y += 0.5) { const q = await at(x, y); if (!(q.wet > 0.3 && q.wet < 0.75)) continue; let paved = false, grass = false; for (const [u, v] of [[0, -1.6], [-1.6, 0], [1.6, 0], [0, 1.6]]) { const p = await at(x + u, y + v); if (p.wet < 0.2) { if (p.plaza > 0.9 && p.green < 0.1) paved = true; else if (p.green > 0.9) grass = true; } } if (paved) { n++; if (q.green > 0.3) lawn++; } else if (grass && q.green > 0.9) meadow++; } assert.ok(n > 20, `${n} places`); assert.equal(lawn, 0, `lawn on ${lawn} of ${n}`); assert.ok(meadow > 3, `${meadow} on the meadow`);
});
