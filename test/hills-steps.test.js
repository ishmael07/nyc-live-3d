// A street is a line along which the ground runs evenly: nowhere on the way does a roadway of the map jump from one level to the other (scripts/roads). And the tracks know how high they lie over the ground.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { OX, OY, MERC_PER_M } from '../src/geo.js';
import { hills } from '../src/height.js';
import { join } from '../src/walk/climb/earth.js';
import { decodeTile } from '../src/walk/tile.js';
import { isStreet } from '../src/walk/build.js';
import { parse, whole, createNet, link, GROUND } from '../src/walk/levels/net.js';
import { central } from '../src/walk/levels/central.js';
import { give, trueRails } from '../src/walk/levels/true.js';
import { decks } from '../src/city/spans.js';
import { Network } from '../src/live/network.js';

const { truly } = await import('../src/walk/levels/index.js');
const { abs, hypot, max, min, floor } = Math, at = (p) => new URL(`../public/data/${p}`, import.meta.url), S = 1 / 32768 / MERC_PER_M, AX = OX / MERC_PER_M, AY = (1 - OY) / MERC_PER_M;
class Disk { constructor(f) { this.f = fs.openSync(f, 'r'); this.n = f.href; } getKey() { return this.n; } async getBytes(o, n) { const b = Buffer.alloc(n), k = fs.readSync(this.f, b, 0, n, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }
hills.start({ on: true, files: { 'height.pmtiles': new PMTiles(new Disk(at('map/height.pmtiles'))) }, far: fs.readFileSync(at('map/height-far.bin')) }); join();
const D = give(gunzipSync(fs.readFileSync(at('map/decks.bin')))), E = await truly(whole(await parse(gunzipSync(fs.readFileSync(at('walk/levels.bin')))), decks(), central())); await link(E); const net = await createNet(E), maps = new PMTiles(new Disk(at('map/basemap.pmtiles')));
const deck = (x, y) => { let on = false; net.all(x, y, 1, (e, k, z) => { if (!e.ghost && (e.f[k] & 7) !== GROUND && abs(z) > 0.04) on = true; }); return on; };
/** The steps of more than 35 cm in a metre along the middle of the streets of one square, where the street lies on the ground: [x, y, how high, name]. Where a flight of steps belongs to the street it is none. */
const known = new Map(); async function steps(tx, ty) {
  const key = `${tx}/${ty}`; if (known.has(key)) return known.get(key); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) await hills.load(tx + i, ty + j); const T = decodeTile(new Uint8Array((await maps.getZxy(15, tx, ty)).data), tx, ty), x0 = tx * S - AX, y0 = (32767 - ty) * S - AY, stairs = hills.tile(tx, ty).lines().stairs, out = []; let metres = 0;
  const climbs = (u, v) => stairs.some((q) => { for (let i = 0; i + 3 < q.p.length; i += 3) { const ax = q.p[i], ay = q.p[i + 1], dx = q.p[i + 3] - ax, dy = q.p[i + 4] - ay, t = max(0, min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1))); if (hypot(ax + dx * t - u, ay + dy * t - v) < q.w / 2 + 4) return true; } return false; });
  for (const r of T.roads) { if (!isStreet(r) || !r.pts) continue; const p = r.pts; let last = NaN; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = hypot(dx, dy); for (let q = 0; q < l; q++) { const u = p[i] + (dx * q) / l, v = p[i + 1] + (dy * q) / l, x = x0 + u, y = y0 + v; if (u < 0 || v < 0 || u >= S || v >= S || net.hole(x, y, 1) || deck(x, y)) { last = NaN; continue; } const h = hills.h(x, y); metres++; if (abs(h - last) > 0.35 && !climbs(u, v)) out.push([x, y, h - last, r.name || r.c]); last = h; } } }
  known.set(key, { out, metres }); return known.get(key);
}
const square = (x, y) => [floor((x + AX) / S), 32767 - floor((y + AY) / S)];
/** [name, x, y, steps that may still be left within 60 m]: here streets jumped by metres. */
const PLACES = [['the ramps at the Alexander Hamilton Bridge', 4021, 11854, 0], ['East 161st Street at the Macombs Dam Bridge', 4337, 9939, 0], ['207th Street in Queens', 16977, 2526, 1], ['Sheridan Boulevard', 7937, 9758, 0], ['Riverdale Avenue', 6101, 16100, 1], ['Riverdale Avenue, at its south end', 6060, 15960, 2]];
test('no roadway jumps from one level to the other where the map has two above each other', async (t) => {
  for (const [name, x, y, most] of PLACES) { const { out } = await steps(...square(x, y)), L = out.filter((q) => hypot(q[0] - x, q[1] - y) < 60); t.diagnostic(`${name}: ${L.length}`); assert.ok(L.length <= most, `${name}: ${L.length} steps, ${L.slice(0, 5).map((q) => `${q[3]} ${q[2].toFixed(1)} m at ${q[0] | 0},${q[1] | 0}`).join('; ')}`); }
});
test('in the twelve squares where a quarter of all steps lay (411), only a few are left', async (t) => {
  let n = 0, metres = 0; const L = []; for (const [tx, ty] of [[9656, 12299], [9654, 12305], [9668, 12314], [9659, 12304], [9649, 12311], [9663, 12320], [9654, 12306], [9658, 12297], [9656, 12300], [9659, 12302], [9671, 12315], [9667, 12328]]) { const r = await steps(tx, ty); n += r.out.length; metres += r.metres; L.push(`${tx}/${ty} ${r.out.length}`); } t.diagnostic(`${n} steps in ${(metres / 1000).toFixed(0)} km of street (${L.join('; ')})`); assert.ok(metres > 100000); assert.ok(n <= 40, `${n}`);
});
test('the ground lies where the city measured it: the sunken way to the Lincoln Tunnel, both roadways of Riverdale Avenue', async () => {
  for (const [x, y] of [[-1436, 3010], [-1476, 2930], [-1476, 3010], [-1436, 3050]]) { await hills.around(x, y, 1000); assert.ok(abs(hills.land(x, y) - 9.1) < 0.4, `Lincoln Tunnel ${x},${y}: ${hills.land(x, y).toFixed(1)}`); }
  const bad = []; for (const [x, y, z] of [[6015, 15878, 18.8], [6035, 15912, 22.4], [6069, 15963, 28.4], [6086, 16021, 33.2], [6101, 16081, 36.9], [6115, 16140, 40.5], [6125, 16179, 42.5], [6066, 15932, 19.2], [6091, 15988, 24], [6105, 16047, 27.6], [6117, 16095, 30.2]]) { await hills.around(x, y, 1000); if (abs(hills.land(x, y) - z) > 0.6) bad.push(`${x},${y}: ${hills.land(x, y).toFixed(1)} for ${z}`); } assert.equal(bad.length, 0, bad.join('; '));
});
test('every point of a track says rightly how high it lies over the ground', async () => {
  const R = await trueRails(new Network(JSON.parse(fs.readFileSync(at('subway.json'))))), by = new Map(); for (const e of R.edges.values()) if (e.F) for (let i = 0; i < e.F.length; i++) { const x = e.f[i * 3], y = e.f[i * 3 + 1], k = `${floor((x + AX) / S)},${floor((y + AY) / S)}`; (by.get(k) || by.set(k, []).get(k)).push([x, y, e.f[i * 3 + 2], e.F[i]]); }
  let n = 0, off = 0, most = 0; for (const [k, P] of by) { const [a, b] = k.split(',').map(Number); await hills.around((a + 0.5) * S - AX, (b + 0.5) * S - AY, S * 0.6); for (const [x, y, z, F] of P) { const d = abs(F - hills.true(x, y) - z); n++; if (d > 0.3) off++; most = max(most, d); } } assert.ok(n > 40000); assert.ok(off < n * 0.002, `${off} of ${n} points, by up to ${most.toFixed(1)} m`);
});
