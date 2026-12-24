import test from 'node:test';
import assert from 'node:assert/strict';
import { railing, PANEL } from '../src/walk/rail.js';
test('a railing follows the quay without gaps, on the land side, and not around ponds', () => {
  const S = []; for (let i = 0; i < 60; i++) S.push(i, Math.sin(i / 9) * 3, i + 1, Math.sin((i + 1) / 9) * 3, 0); const cut = []; for (const k of [3, 0, 1, 2]) cut.push(...S.slice(k * 75, (k + 1) * 75)); // pieces come in any order
  const R = railing(cut, () => true); let end = null; for (let k = 0; k < R.length; k += 4) { const [x, y, a, l] = R.slice(k, k + 4), c = (Math.cos(a) * l) / 2, s = (Math.sin(a) * l) / 2; assert.equal(l, PANEL); assert.ok(y > Math.sin(x / 9) * 3 + 0.2, 'on the left hand of the edge'); if (end && k + 4 < R.length) assert.ok(Math.hypot(x - c - end[0], y - s - end[1]) < 0.02); end = [x + c, y + s]; }
  assert.ok(end[0] > 59); assert.ok(R.length / 4 > 27 && R.length / 4 < 34); assert.equal(railing(S.map((v, i) => (i % 5 === 4 ? 1 : v)), () => true).length, 0); assert.equal(railing(S, () => false).length, 0);
});
