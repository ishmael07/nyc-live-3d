// The timetables are built anew every week. What did not change must stay on the device of whoever has been here before.
import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.__DATA__ = { v: 'all2', of: { 'stations.json': 's2', 'walk/cars': 'c1', bus: 'b2', 'map/height-far.bin': 'h1', 'audio/voice': 'a1' }, map: { 'x.pmtiles': { v: 'x1', size: 1000 } } };
const boxes = new Map(), box = (n) => { if (!boxes.has(n)) boxes.set(n, new Map()); const m = boxes.get(n); return { match: async (k) => m.get(k)?.clone(), put: async (k, r) => void m.set(k, r), keys: async () => [...m.keys()].map((url) => ({ url })), delete: async (r) => m.delete(r.url) }; };
globalThis.caches = { open: async (n) => box(n), keys: async () => [...boxes.keys()], delete: async (n) => boxes.delete(n) };
const { dataUrl, RangeSource, tidy } = await import('../src/city/source.js');

test('a file keeps its address until it changes itself', () => {
  assert.equal(dataUrl('./data/walk/cars/sedan.glb'), './data/walk/cars/sedan.glb?v=c1'); assert.equal(dataUrl('https://a.b/data/stations.json'), 'https://a.b/data/stations.json?v=s2');
  assert.equal(dataUrl('/data/bus/M15.json'), '/data/bus/M15.json?v=b2'); assert.equal(dataUrl('/data/map/height-far.bin'), '/data/map/height-far.bin?v=h1'); assert.equal(dataUrl('./audio/voice/next.mp3'), './audio/voice/next.mp3?v=a1'); assert.equal(dataUrl('/data/new.json'), '/data/new.json?v=all2', 'whatever nobody knows changes with everything');
});
test('pieces of a map file that did not change stay when something else is published, old ones go', async () => {
  globalThis.fetch = async () => new Response(new Uint8Array(10), { status: 206, headers: { 'content-range': 'bytes 0-9/1000' } }); boxes.set('map-all1', new Map());
  await new RangeSource('http://h/data/map/x.pmtiles').getBytes(0, 10); await new Promise((r) => setTimeout(r, 5)); const [name] = [...boxes.keys()].filter((n) => boxes.get(n).size); assert.ok(!name.includes('all2'), 'the store does not hang on the version of everything');
  boxes.get(name).set('http://h/data/map/x.pmtiles?v=x0&r=0-10', new Response('old')); await tidy(); assert.deepEqual([...boxes.keys()], [name]); assert.deepEqual([...boxes.get(name).keys()], ['http://h/data/map/x.pmtiles?v=x1&r=0-10']);
});
