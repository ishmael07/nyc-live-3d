// The banks and the bed of a railway in a cutting are earth and grass on the hills, not the paved yard that the ground takes every unknown place for: walk/hillcut.js, overgrow.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { PMTiles } from 'pmtiles';
const { hills } = await import('../src/height.js'), { sunk, overgrow, DEEP } = await import('../src/walk/hillcut.js');
class Disk { constructor(f) { this.f = fs.openSync(f, 'r'); this.n = f.href; } getKey() { return this.n; } async getBytes(o, n) { const b = Buffer.alloc(n), k = fs.readSync(this.f, b, 0, n, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }
const at = (p) => new URL(`../public/data/map/${p}`, import.meta.url), half = (v) => v;
test('a cutting is known by the ground on both sides of it; a street on a hillside, a hilltop and level ground are none', () => {
  const trench = (x) => 12 - Math.max(0, 6 - Math.max(0, Math.abs(x) - 5)); assert.ok(sunk(trench, 0, 0) > 5); assert.ok(sunk(trench, 40, 0) < 0.01); assert.ok(Math.abs(sunk((x, y) => x * 0.3 + y * 0.1, 7, 9)) < 1e-6, 'a mere slope'); assert.equal(sunk((x) => -Math.abs(x) * 0.2, 0, 0), 0, 'a hilltop');
  const n = 97, h = 1.2, tex = new Float32Array(n * n * 4).fill(0.7), road = (k) => (k % n < 30 ? -2 : 9), o = overgrow(tex, n, h, -58, 0, trench, road, half); assert.ok(o > 500); for (let i = 0; i < n; i++) { const k = 40 * n + i, x = -58 + i * h, v = tex[k * 4 + 2]; if (Math.abs(x) < 6 && i >= 30) assert.equal(v, 1); if (Math.abs(x) > 14 || i < 30) assert.ok(Math.abs(v - 0.7) < 1e-6, 'left as it was'); assert.ok(Math.abs(tex[k * 4] - 0.7) < 1e-6 && Math.abs(tex[k * 4 + 1] - 0.7) < 1e-6); }
  assert.equal(overgrow(tex.slice(), n, h, 0, 0, () => 5, () => 9, half), 0);
  const flags = (r, house) => overgrow(new Float32Array(n * n * 4), n, h, -58, 0, trench, () => r, half, () => house); const all = flags(8, false); assert.ok(flags(2, false) === 0); assert.ok(flags(4.5, false) < all * 0.6, 'a wide sidewalk down there keeps its flags'); assert.ok(flags(8, true) < all * 0.6, 'and the yard between it and a shop'); assert.ok(flags(8, true) > 0, 'but not on the bank itself'); assert.ok(flags(8, false) > 500 && flags(14, true) > 500);
});
test('the real cuttings: Brighton, Sea Beach and Staten Island are green down there, the streets of Harlem and of the Heights stay as they are', async () => {
  const was = hills.on; hills.start({ on: true, files: { 'height.pmtiles': new PMTiles(new Disk(at('height.pmtiles'))) }, far: fs.readFileSync(at('height-far.bin')) });
  const share = async (x, y, w = 40) => { await hills.around(x, y, 150); let n = 0, k = 0; for (let a = -w; a <= w; a += 5) for (let b = -w; b <= w; b += 5) { n++; if (sunk(hills.true, x + a, y + b) >= DEEP) k++; } return k / n; };
  for (const [x, y] of [[1545, -12340], [-2590, -11725], [-11575, -18520]]) assert.ok((await share(x, y)) > 0.12, `${x},${y}: ${await share(x, y)}`); for (const [x, y] of [[2300, 9900], [2700, 5600], [1880, 8020], [0, 0], [3200, 12900]]) assert.ok((await share(x, y)) < 0.02, `${x},${y}: ${await share(x, y)}`); hills.on = was;
});
