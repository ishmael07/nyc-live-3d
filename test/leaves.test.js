// Leaves in the air: as many as the crown loses, and they come down onto the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fly, petals, shed } from '../src/walk/leaves.js';
import { treeAt } from '../src/pheno.js';
test('over an autumn a tree lets go what it carried', () => { for (const k of [1, 5, 10]) { let n = 0; for (let d = 240; d < 364; d++) n += shed(treeAt(k, d, 0, 0, 0, []), treeAt(k, d + 1, 0, 0, 0, []), 14, 1) * 86400; assert.ok(Math.abs(n / 26000 - 1) < 0.06, `${k}: ${n}`); } });
test('a gust takes more, summer none, petals only while there are flowers', () => { const a = treeAt(1, 325, 0, 0, 0, []), b = treeAt(1, 326, 0, 0, 0, []); assert.ok(shed(a, b, 14, 2.5) > 5 * shed(a, b, 14, 1)); assert.equal(shed(treeAt(1, 190, 0, 0, 0, []), treeAt(1, 191, 0, 0, 0, []), 14, 3), 0); assert.equal(petals(treeAt(3, 200, 0, 0, 0, [])), 0); });
test('a leaf comes down in its time, swings, and lies on the ground', () => { for (const z of [0, 0.15]) { const L = { x: 0, y: 0, z: 8, vx: 0, vy: 0, v: 1.3, a: 0, w: 1.1, r: 0.6, h: 0.4 }; let t = 0; while (!fly(L, 1 / 60, 1, 0, z) && t < 30) t += 1 / 60; assert.ok(t > 5 && t < 14, `${t} s`); assert.ok(L.z >= z && L.z < z + 0.02); assert.ok(L.x > 2 && L.x < 14, `${L.x} m down the wind`); } });
