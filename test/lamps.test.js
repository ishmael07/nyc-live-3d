// The light map of the street: a lamp lights a round patch, a wall of screens lights the whole width of the street in front of it and nothing behind, and it is marked as screen light.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLamps } from '../src/walk/lamps.js';
import { W } from '../src/walk/shade.js';

const read = (L, x, y) => { const t = W.uLamp.value, b = W.uLampB.value, n = t.image.width, i = Math.floor((x - b.x) * b.z * n), j = Math.floor((y - b.y) * b.z * n), q = (j * n + i) * 4; return [0, 1, 2, 3].map((c) => THREE.DataUtils.fromHalfFloat(t.image.data[q + c])); };
const settle = (L) => { for (let i = 0; i < 400; i++) L.update(0, 0, 1); };

test('a lamp lights its surroundings and is not screen light', () => {
  const L = createLamps({ low: true }); L.add('a', [[0, 0, 20, 3, 2.6, 2, 0, 0]]); settle(L); const near = read(L, 1, 1), out = read(L, 25, 0); assert.ok(near[0] > 2, `${near}`); assert.equal(out[0], 0); assert.equal(near[3], 0); L.dispose();
});
test('a wall of screens lights the street in front of it, far and softly, in its own colour', () => {
  const L = createLamps({ low: false }); L.add('b', [[0, 0, 46, 0.5, 0.2, 3, 1, 0, 8]]); settle(L); const a = read(L, 10, 0), side = read(L, 10, 7), far = read(L, 30, 0), behind = read(L, -8, 0), off = read(L, 60, 0);
  assert.ok(a[2] > 1, `${a}`); assert.ok(a[2] > 5 * a[0], 'blue stays blue'); assert.ok(side[2] > a[2] * 0.9, 'as bright all along the wall'); assert.ok(far[2] > a[2] * 0.08 && far[2] < a[2], 'it reaches over the street'); assert.equal(behind[2], 0); assert.equal(off[2], 0); assert.ok(a[3] > 0.95, 'marked as light of a screen'); L.dispose();
});
test('screen light and lamp light mix', () => { const L = createLamps({ low: true }); L.add('a', [[8, 0, 20, 3, 3, 3, 0, 0]]); L.add('b', [[0, 0, 46, 1, 1, 1, 1, 0, 6]]); settle(L); const m = read(L, 9, 0); assert.ok(m[3] > 0.05 && m[3] < 0.8, `${m}`); L.drop('a'); settle(L); assert.ok(read(L, 9, 0)[3] > 0.95); L.dispose(); });
