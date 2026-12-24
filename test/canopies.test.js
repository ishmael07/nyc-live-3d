// The roofs on posts: the list is sound, and every one of them can be built.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Kit } from '../src/walk/kit.js';
import { build } from '../src/walk/canopies.js';
import { createGaze } from '../src/walk/kit.js';
import * as THREE from 'three';

const L = JSON.parse(fs.readFileSync(new URL('../public/data/canopies.json', import.meta.url)));
test('every roof has posts under it and becomes a shape without holes in the numbers', () => {
  assert.ok(L.length > 800 && L.filter((q) => q[2] === 1).length > 100); let t = 0;
  for (const q of L) {
    const n = q[4].length / 2, cx = q[4].reduce((s, v, i) => s + (i & 1 ? 0 : v), 0) / n / 10, cy = q[4].reduce((s, v, i) => s + (i & 1 ? v : 0), 0) / n / 10, k = new Kit(); assert.ok(q[0] < q[1] && q[5].length >= 2 && q[0] >= 20); build(k, q, cx, cy, false);
    assert.ok(k.p.every(Number.isFinite) && k.n.every(Number.isFinite), `${cx},${cy}`); assert.equal(k.i.length % 3, 0); t += k.i.length / 3; for (let i = 0; i < k.p.length; i += 3) assert.ok(Math.hypot(k.p[i], k.p[i + 1]) < 130 && k.p[i + 2] < 12);
  }
  assert.ok(t / L.length < 900, `${t / L.length} triangles for one`);
});
test('the gaze takes in what the camera sees, what is close by, and nothing behind it', () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9); cam.up.set(0, 0, 1); cam.position.set(10, 20, 1.7); cam.lookAt(110, 20, 1.7); cam.updateMatrixWorld(true); const g = createGaze({ near: 30 }).from(cam), v = g.v;
  assert.ok(g.has(110, 20) && g.has(110, 70) && g.has(-10, 20)); assert.ok(!g.has(-60, 20) && !g.has(20, 120) && !g.has(20, -90));
  g.from(cam); assert.equal(g.v, v); cam.lookAt(10, 120, 1.7); cam.updateMatrixWorld(true); g.from(cam); assert.equal(g.v, v + 1); assert.ok(g.has(20, 120) && !g.has(110, 20)); cam.lookAt(11, 20, 40); cam.updateMatrixWorld(true); g.from(cam); assert.ok(g.has(-300, 20)); // straight up: all around
});
test('the roofs stand where they do in the city: the domes over the stairs at Union Square', () => {
  const at = L.filter((q) => q[2] === 2).map((q) => { const n = q[4].length / 2; return [q[4].reduce((s, v, i) => s + (i & 1 ? 0 : v), 0) / n / 10, q[4].reduce((s, v, i) => s + (i & 1 ? v : 0), 0) / n / 10]; });
  assert.ok(at.some(([x, y]) => Math.hypot(x + 867, y + 522) < 8)); // seen there hanging in the air before it had posts
});
