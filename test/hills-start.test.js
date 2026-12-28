// The start with the hills on waits for little more than without them: a first far ground of a seventh of the bytes, the tracks without the roads. The rest comes when the picture stands: src/height.js, src/walk/levels/true.js, scripts/25_first_pieces.mjs.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { gunzipSync } from 'node:zlib';
const { hills } = await import('../src/height.js'), { trueLines, trueHeights, readDecks } = await import('../src/walk/levels/true.js'), { stale } = await import('../scripts/25_first_pieces.mjs');
const MAP = new URL('../public/data/map/', import.meta.url), was = hills.on, fetched = [], real = globalThis.fetch, { abs } = Math;
const serve = async (u) => { const f = String(u).split('/').pop().split('?')[0]; fetched.push(f); const b = fs.readFileSync(new URL(f, MAP)); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; }, size = (l) => l.reduce((a, f) => a + fs.statSync(new URL(f, MAP)).size, 0);
test('the pieces are cut from the files as they are now', () => assert.deepEqual(stale(), [], 'node --import ./test/lib/hook.mjs scripts/25_first_pieces.mjs'));
test('before the first picture the hills ask for a fifth of a megabyte, not for a whole one; the rest comes later, once', async () => {
  globalThis.fetch = serve; hills.clear(); hills.start({ base: 'http://h/data/map/', on: true }); try {
    await Promise.all([hills.far(), hills.far(), trueLines(), trueLines()]); assert.deepEqual(fetched.slice().sort(), ['decks-lines.bin', 'height-first.bin']); assert.ok(size(fetched) < 220e3, `${size(fetched)}`); const D = await trueLines(); assert.ok(D.rails.size > 400 && D.bridges.size > 30 && !D.roads.size);
    const a = hills.region; let n = 0, off = []; const P = []; for (let y = -20000; y < 20000; y += 730) for (let x = -20000; x < 22000; x += 730) P.push([x, y, hills.wide(x, y)]); fetched.length = 0; const t = hills.turn; await Promise.all([hills.sharpen(), hills.sharpen()]); await hills.sharpen(); assert.deepEqual(fetched, ['height-far.bin']); assert.ok(hills.region !== a && hills.region.n > 3 * a.n - 5 && hills.turn !== t); assert.equal(await hills.far(), hills.region);
    for (const [x, y, h] of P) { const v = hills.wide(x, y); off.push(abs(v - h)); if (v > 5) n++; } off.sort((p, q) => p - q); assert.ok(n > 1000); assert.ok(off[off.length >> 1] < 0.5 && off[Math.floor(off.length * 0.95)] < 4, `half within ${off[off.length >> 1]} m, 95 % within ${off[Math.floor(off.length * 0.95)]}`); // more than a kilometre away
  } finally { globalThis.fetch = real; }
});
test('who walks gets the roads as well, and both together are the whole file', async () => {
  globalThis.fetch = serve; fetched.length = 0; try { const D = await trueHeights(), W = readDecks(new Uint8Array(gunzipSync(fs.readFileSync(new URL('decks.bin', MAP))))); assert.deepEqual(fetched, ['decks-roads.bin']); for (const k of ['roads', 'rails', 'bridges']) assert.deepEqual([...D[k]].sort((a, b) => (a[0] < b[0] ? -1 : 1)), [...W[k]].sort((a, b) => (a[0] < b[0] ? -1 : 1)), k); assert.deepEqual(D.streets, W.streets); } finally { globalThis.fetch = real; }
});
test('in the flat city none of it is asked for', async () => { globalThis.fetch = serve; fetched.length = 0; hills.on = false; try { assert.equal(await trueLines(), null); assert.equal(await trueHeights(), null); await hills.sharpen(); await hills.far(); assert.deepEqual(fetched, []); } finally { globalThis.fetch = real; hills.clear(); hills.on = was; } });
