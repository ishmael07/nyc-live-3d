// The water of a broken hydrant spreads, stays while it runs and dries afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HYD, flow, heard } from '../src/walk/ground/hydrant.js';
test('a puddle grows where the hydrant sprays and dries after it', () => {
  const v = HYD.uHyd.value, run = (s, T = 20) => { for (let i = 0; i < s * 10; i++) flow(0.1, T); }; run(5); assert.equal(v.w, 0, 'none without water');
  heard({ x: -100, y: 5000, on: true }); run(3); const r3 = v.z; assert.ok(v.w === 1 && r3 > 2 && r3 < 4, `${r3}`); assert.ok(Math.abs(v.x - 3996) < 1e-6 && Math.abs(v.y - 904) < 1e-6); run(30); assert.ok(v.z > 7 && v.z <= 11); run(300); assert.equal(v.z, 11);
  heard({ x: -100, y: 5000, on: false }); run(15); assert.equal(v.w, 1); run(300); assert.ok(v.w > 0.3 && v.w < 0.8, `${v.w}`); run(500); assert.equal(v.w, 0);
  heard({ x: 10, y: 10, on: true }); run(1); assert.ok(v.x === 10 && v.z < 2.6); heard({ on: false }); run(2000, 0); assert.equal(v.w, 0);
});
