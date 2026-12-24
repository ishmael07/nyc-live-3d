import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { slice, press, sight } from '../src/walk/icons/slice.js';

const walk = (body, from, to, r = 0.32) => { const p = [...from], n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.15), dx = (to[0] - from[0]) / n, dy = (to[1] - from[1]) / n; for (let i = 0; i < n; i++) { p[0] += dx; p[1] += dy; press(body, p, r); } return p; };

test('a model is its own wall: closed sides stop, a gate is open, the camera sees over low steps', () => {
  const g = new THREE.BoxGeometry(4, 6, 5); g.translate(-5, 0, 2.5); const h = g.clone(); h.translate(10, 0, 0); const lid = new THREE.BoxGeometry(14, 6, 2); lid.translate(0, 0, 6); const step = new THREE.BoxGeometry(30, 2, 0.6); step.translate(0, -12, 0.3);
  const pos = [], idx = []; for (const q of [g, h, lid, step]) { const o = pos.length / 3; pos.push(...q.attributes.position.array); for (const i of q.index.array) idx.push(o + i); }
  const S = slice(pos, idx, [100, 50, Math.PI / 2]); // the arch now stands along y, its way runs along x
  assert.ok(walk(S.body, [90, 50], [110, 50])[0] > 109); // through the gate, under the lid
  assert.ok(walk(S.body, [90, 55], [110, 55])[0] < 97); // a pier
  assert.ok(walk(S.body, [120, 50], [108, 50])[0] > 113); // the step stands at x = 111..113
  assert.equal(sight(S.view, 120, 50, 108, 50), 1); assert.ok(Math.abs(sight(S.view, 90, 55, 110, 55) - 0.35) < 1e-6);
});
