// The maps of the shadows are drawn anew with every small step of the sun. The grid of their points must not slide under the feet of whoever stands there, however far from the middle of the city that is.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { relay } from '../src/walk/gfx/atlas.js';

test('a step of the sun leaves the grid of the shadows where it lay around the eye', () => {
  const eye = { x: 8000, y: -5200, z: 1.7 }, tx = 0.009, g = { on: false, ox: 0, oy: 0 }, lx = new THREE.Vector3(), ly = new THREE.Vector3(), lz = new THREE.Vector3(), part = (v) => { const f = v / tx; return f - Math.round(f); }, hop = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 1 - d); };
  let was = null, most = 0, old = 0; for (let i = 0; i < 200; i++) {
    const a = 0.6 + i * 0.00052, h = 0.5 + i * 0.00021; lz.set(Math.cos(a) * Math.cos(h), Math.sin(a) * Math.cos(h), Math.sin(h)); lx.set(-lz.y, lz.x, 0).normalize(); ly.crossVectors(lz, lx); relay(g, lx, ly, eye); const x = lx.dot(eye), y = ly.dot(eye), now = [part(x - g.ox), part(y - g.oy), part(x), part(y)];
    if (was) { most = Math.max(most, hop(now[0], was[0]), hop(now[1], was[1])); old = Math.max(old, hop(now[2], was[2]), hop(now[3], was[3])); } was = now;
  }
  assert.ok(old > 0.4, `a grid that begins in the middle of the city hops by up to ${old.toFixed(2)} of a point`); assert.ok(most < 0.001, `${most}`);
});
