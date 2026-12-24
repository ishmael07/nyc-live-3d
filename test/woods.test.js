import test from 'node:test';
import assert from 'node:assert/strict';
import { plant } from '../src/walk/woods.js';
const sq = (k, x, y, w) => ({ k, rings: [Float64Array.from([x, y, x + w, y, x + w, y + w, x, y + w])] }), on = (l, x, y, w) => { let n = 0; for (let i = 0; i < l.length; i += 4) if (l[i] >= x && l[i] < x + w && l[i + 1] >= y && l[i + 1] < y + w) n++; return n; };
test('parks fill up, woods more so, lawns stay open', () => {
  const land = [sq('park', 0, 0, 900), sq('wood', 100, 100, 200), sq('grass', 500, 500, 200)], t = plant(land, [], (x) => x < 860, 926), wood = on(t, 100, 100, 200), park = on(t, 300, 100, 200), all = t.length / 4;
  assert.ok(wood > 500 && wood < 900, `${wood} in the wood`); assert.ok(park > 90 && park < 300, `${park} in the park`); assert.equal(on(t, 500, 500, 200), 0); assert.equal(on(t, 860, 0, 900), 0); assert.ok(all < 6000);
  assert.deepEqual(t, plant(land, [], (x) => x < 860, 926));
});
test('where trees stand already, none are added on top', () => {
  const have = []; for (let x = 4; x < 300; x += 9) for (let y = 4; y < 300; y += 9) have.push(x, y, 1, 10); const land = [sq('park', 0, 0, 900)], t = plant(land, have, () => true, 926); assert.equal(on(t, 0, 0, 280), 0); assert.ok(on(t, 400, 0, 280) > 100); assert.equal(plant([sq('plaza', 0, 0, 900)], [], () => true, 926).length, 0);
  for (let i = 0; i < t.length; i += 4) for (let k = 0; k < i; k += 4) assert.ok(Math.hypot(t[i] - t[k], t[i + 1] - t[k + 1]) > 4);
});
