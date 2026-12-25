// The model files of scripts/assets/model.py come out of the page's reader as they went in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpack, buffers } from '../src/walk/assets/format.js';

const m = unpack(readFileSync(new URL('./fixtures/things.mdl', import.meta.url))), [a, b] = m.lods, near = (x, y, e) => assert.ok(Math.abs(x - y) < e, `${x} is not ${y}`);
test('levels, parts and kinds of numbers', () => {
  assert.equal(m.info.name, 'things'); assert.equal(m.lods.length, 2); assert.deepEqual(a.parts, [['paint', 0, 60], ['glass', 60, 40]]); assert.equal(a.index.length, 300); assert.equal(b.index.length, 30); assert.ok(a.index instanceof Uint16Array);
  assert.deepEqual(Object.entries(a.at).map(([k, q]) => [k, q.k, q.unit, q.a.constructor.name]), [['position', 3, false, 'Float32Array'], ['normal', 4, true, 'Int8Array'], ['uv', 2, false, 'Float32Array'], ['bone', 4, false, 'Uint8Array'], ['weight', 4, true, 'Uint8Array'], ['wind', 2, false, 'Float32Array']]);
});
test('the numbers themselves', () => {
  const at = (k, corner, c) => a.at[k].a[a.index[corner] * a.at[k].k + c], [x, v, bone, wind] = m.info.sum; near(at('position', 0, 0), x, 2e-4); near(at('uv', 5, 1), v, 1e-4); assert.equal(at('bone', 7, 2), bone); near(at('wind', 9, 1), wind, 1e-5);
  for (let i = 0; i < a.n; i++) near(Math.hypot(a.at.normal.a[i * 4], a.at.normal.a[i * 4 + 1], a.at.normal.a[i * 4 + 2]) / 127, 1, 0.02); for (const i of a.index) assert.ok(i < a.n);
});
test('nothing is shared, so everything can be handed over', () => { const l = buffers(m); assert.equal(new Set(l).size, l.length); assert.ok(l.every((x) => x instanceof ArrayBuffer)); });

test('a picture leaves the memory once it is on the card and comes back when the card lost it', async () => {
  const THREE = await import('three'), { lean } = await import('../src/walk/assets/index.js'), make = () => new THREE.CompressedTexture([{ data: new Uint8Array(32).fill(5), width: 8, height: 8 }, { data: new Uint8Array(8).fill(6), width: 4, height: 4 }], 8, 8); let asked = 0;
  const t = lean(make(), async () => { asked++; return make(); }), v = t.version; t.onUpdate(t); assert.equal(t.mipmaps[0].data.length + t.mipmaps[1].data.length, 0); assert.ok(!t.source.dataReady && !asked); assert.equal(t.mipmaps[0].width, 8, 'its size stays known');
  t.onUpdate(t); t.onUpdate(t); await new Promise((r) => setTimeout(r, 5)); assert.equal(asked, 1); assert.ok(t.source.dataReady && t.version > v && t.mipmaps[0].data[0] === 5 && t.mipmaps[1].data.length === 8); t.onUpdate(t); assert.equal(t.mipmaps[0].data.length, 0);
});
