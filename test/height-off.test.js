// The height of the ground is one file for everybody (src/height.js). While it is switched off it says 0 everywhere, at once, and fetches nothing: so it can be asked from any file already.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hills } from '../src/height.js';
test('switched off the ground is flat, and nothing is loaded', async () => {
  const had = globalThis.fetch; let asked = 0; globalThis.fetch = () => { asked++; throw new Error('nothing to load'); };
  try { assert.equal(hills.on, false); const g = [9, 9]; for (const [x, y] of [[0, 0], [8123.4, -5210.7], [-22000, 24000]]) { assert.equal(hills.h(x, y), 0); assert.equal(hills.true(x, y), 0); assert.equal(hills.grade(x, y, g), g); assert.deepEqual(g, [0, 0]); assert.deepEqual(hills.grade(x, y), [0, 0]); }
    assert.equal(await hills.load(9647, 12315), null); assert.deepEqual(await hills.around(0, 0), []); assert.equal(await hills.feet(9647, 12315), null); assert.equal(hills.plain().on, false); assert.equal(asked, 0); } finally { globalThis.fetch = had; }
});
