// The short way to the length of a line gives what the browser's own gives.
import test from 'node:test';
import assert from 'node:assert/strict';
const own = Math.hypot; const { hypot } = await import('../src/quick.js');
test('the same length as before for two, three and any other number of sides, to the last digit but one', () => {
  let a = 3; const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5) * 10 ** ((a % 11) - 5); assert.equal(Math.hypot, hypot);
  for (let i = 0; i < 20000; i++) for (const q of [[r(), r()], [r(), r(), r()], [r()], [r(), r(), r(), r()], [0, r()], [0, 0]]) { const w = own(...q), h = hypot(...q); assert.ok(Math.abs(w - h) <= 1e-15 * w, `${q}`); }
  assert.equal(hypot(), 0); assert.equal(hypot(-3), 3); assert.ok(Number.isNaN(hypot(undefined, 1))); assert.ok(Number.isNaN(hypot(1, 2, undefined))); assert.equal(hypot('3', 4), 5); assert.equal(hypot(1e9, 1e9), own(1e9, 1e9));
});
