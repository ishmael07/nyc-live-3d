// Nothing is fetched twice: the page and its workers ask for the same pieces of the map at the same moment.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.__DATA__ = { v: 'abc', map: { 'x.pmtiles': { v: 'x1', size: 1000 } } };
const box = new Map(), later = () => new Promise((r) => setTimeout(r, 3)); globalThis.caches = { open: async () => ({ match: async (k) => { await later(); const b = box.get(k); return b && new Response(b.slice(0)); }, put: async (k, r) => { const b = await r.arrayBuffer(); await later(); box.set(k, b); } }) };
let asked = 0, fail = 0; globalThis.fetch = async (u, o) => { asked++; await later(); if (fail-- > 0) throw new TypeError('no connection'); const [, a, b] = /bytes=(\d+)-(\d+)/.exec(o.headers.range).map(Number); return new Response(new Uint8Array(b - a + 1).fill(7), { status: 206, headers: { 'content-range': `bytes ${a}-${b}/1000` } }); };
const line = new Map(); const locks = { request(k, o, f) { const p = (line.get(k) || Promise.resolve()).then(f, f); line.set(k, p.catch(() => {})); return p; } }; Object.defineProperty(globalThis, 'navigator', { value: { locks }, configurable: true });
const { RangeSource } = await import('../src/city/source.js');

test('three who want the same piece at once fetch it once, and all get it', async () => {
  const L = [1, 2, 3].map(() => new RangeSource('http://x/data/map/x.pmtiles')); const got = await Promise.all(L.map((s) => s.getBytes(100, 50))); assert.equal(asked, 1); for (const g of got) assert.equal(g.data.byteLength, 50);
  await Promise.all([L[0].getBytes(0, 10), L[1].getBytes(10, 10)]); assert.equal(asked, 3, 'different pieces are different');
});
test('whoever comes after one who failed asks for himself, and who no longer wants it is not in the way', async () => {
  asked = 0; const stop = new AbortController(), a = new RangeSource('http://x/data/map/x.pmtiles'), b = new RangeSource('http://x/data/map/x.pmtiles'), p = a.getBytes(300, 20, stop.signal), q = b.getBytes(300, 20); stop.abort(); await assert.rejects(p); assert.equal((await q).data.byteLength, 20);
});
test('a file of data/ has one address, whoever asks for it', () => {
  const root = new URL('../src/', import.meta.url), bad = []; for (const f of readdirSync(root, { recursive: true })) if (/\.js$/.test(f) && !/dev/.test(f)) { const s = readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8'); for (const m of s.matchAll(/fetch\(([^;]{0,60}?data\/(stations|areas|places|subway|bus|platforms|structure|timetable|canopies)\.json)/g)) if (!/dataUrl\(/.test(m[1])) bad.push(`${f}: ${m[1]}`); }
  assert.deepEqual(bad, []);
});
test('whatever is fetched from data/ or audio/ has the version of its contents in its address', () => {
  // without one it is asked for again on every visit: the picture of the shores alone weighs 565 KB, the materials of the ground more
  const root = new URL('../src/', import.meta.url), bad = []; for (const f of readdirSync(root, { recursive: true })) if (/\.js$/.test(f) && !/dev/.test(f)) { const s = readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8'); for (const m of s.matchAll(/(?:fetch|loadAsync|\.load)\((?!kept\(|dataUrl\(|address\()([^;]{0,70}?\.(?:json|png|bin|ktx2|mp3)[`'"])/g)) if (!/^https:/.test(m[1].slice(1)) && !/^load\w*\(|FEED/.test(m[1])) bad.push(`${f}: ${m[1]}`); }
  assert.deepEqual(bad, []);
});
test('one decoder of pictures for the whole page', () => {
  const root = new URL('../src/', import.meta.url), L = readdirSync(root, { recursive: true }).filter((f) => /\.js$/.test(f) && /new KTX2Loader\(/.test(readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8'))); assert.deepEqual(L, ['walk/assets/index.js'], 'every other one fetches its program again and starts workers of its own');
});
