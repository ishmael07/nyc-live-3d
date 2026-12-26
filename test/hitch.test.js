// Nothing long in a single picture: what used to be built in one go is built in pieces, begun before it is needed, and comes out the same.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
/** Runs a generator to its end: [what it gives back, how many pieces it was cut into]. */
const drain = (w) => { let n = 0; for (;;) { const r = w.next(); n++; if (r.done) return [r.value, n]; } };

test('the undersides of loose things are closed one model at a time, before anybody has touched one', async () => {
  const { unpack } = await import('../src/walk/assets/format.js'), { geometryOf } = await import('../src/walk/assets/index.js'), { closed, closing } = await import('../src/walk/phys/draw.js');
  const m = unpack(fs.readFileSync(new URL('../public/data/walk/things/things.high.mdl', import.meta.url))), g = m.lods.map(geometryOf)[0], a = closed(g), [b, n] = drain(closing(g));
  assert.ok(n > 40, `only ${n} pieces`); assert.deepEqual(b.at, a.at); assert.deepEqual(b.index, a.index);
});

test('a famous building comes out of the worker exactly as the page would build it, with its drawings and surfaces', async () => {
  globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { const w = this.width, h = this.height; return new Proxy({}, { get: (t, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(w * h * 4).fill(7) }) : k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) }); } };
  const K = await import('../src/walk/icons/kit.js'), { build } = await import('../src/walk/icons/worker.js'), { FILES } = await import('../src/walk/icons/files.js');
  for (const [file, key] of [['downtown', 'woolworth'], ['timessquare', 'duffy'], ['midtown', 'esb']]) {
    const e = (await FILES[file]()).MODELS.find((q) => q.key === key) || (await FILES[file]()).MODELS[0]; for (const near of [true, false]) {
      const had = K.pages.state(), [o, move] = await build({ file, bin: e.bin, near, low: false, sheet: had }), M = new K.Mason({ near }); assert.equal(o.had, had.cells.length); assert.ok(o.sheet.cells.every((c) => c.pix.data.length === c.w * c.h * 4 && !c.draw)); structuredClone(o); assert.equal(new Set(move).size, move.length);
      e.build(M); const g = M.done(), A = g.attributes; assert.deepEqual(o.pos, A.position.array); assert.deepEqual(o.aS, A.aS.array); assert.deepEqual(o.uv, A.uv.array); assert.deepEqual(o.idx, g.index.array); assert.equal(!!o.walls, near);
    } }
  // other numbers for the same surfaces: packed and unpacked again
  const s = Uint8Array.from([5, 255, 9, 254, 200, 128, 3, 21]), was = [K.sidOf(s, 0), K.sidOf(s, 4)]; K.renumber(s, new Map([[was[0], 777], [was[1], 3]])); assert.deepEqual([K.sidOf(s, 0), K.sidOf(s, 4)], [777, 3]); assert.deepEqual([s[2], s[3] >> 1, s[1] >> 1, s[7] >> 1], [9, 127, 127, 10]);
  // whoever has drawn something meanwhile gets the model once more
  const n = K.pages.size; assert.equal(K.pages.add({ cells: [], sky: [], foot: [0, 0] }, n - 1), false); assert.equal(K.pages.size, n);
});

test('the famous buildings are built by the worker, the nearest first, one at a time and before one stands in front of them', async () => {
  const { createIcons } = await import('../src/walk/icons/index.js'), { build } = await import('../src/walk/icons/worker.js'), log = []; let open = 0, most = 0; class ImageDataStub {} globalThis.ImageData ??= ImageDataStub;
  const crew = () => { const w = { onmessage: null, terminate() {}, postMessage(m) { most = Math.max(most, ++open); log.push([m.bin, m.near]); build(m).then(([o]) => { open--; w.onmessage({ data: { id: m.id, ...o } }); }); } }; return w; };
  const I = createIcons({ quality: 'high', crew }), wait = (ms) => new Promise((r) => setTimeout(r, ms)), list = (await import('../src/city/icons.json')).default.list, hall = list.find((e) => /City Hall/.test(e.name)), [x, y] = hall.at;
  for (let i = 0; i < 400 && !(I.known(x - 40, y, 60) && log.length > 4); i++) { I.update(x - 200, y); await wait(15); }
  assert.equal(most, 1); assert.ok(log.some(([b, near]) => b === hall.bin && near), 'the near model is asked for from 200 m on'); assert.ok(I.on.some((e) => e.bin === hall.bin)); I.dispose();
});
