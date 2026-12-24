// Street furniture and sidewalk sheds: sane sizes, falling cost with distance, posts that stay off the roadway.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FURN, levels } from '../src/walk/furniture.js';
import { plan, build } from '../src/walk/sheds.js';
import { Kit, Flock } from '../src/walk/kit.js';

const SIZE = { cobra: 9.3, bishop: 7.95, hydrant: 0.77, basket: 0.95, better: 0.98, belly: 1.26, mail: 1.26, link: 2.9, shelter: 2.72, newsstand: 2.56, hoop: 0.89, meter: 1.67, standpipe: 0.87, bench: 0.9, benchlow: 0.5, drain: 0.16, alarm: 1.55, cart: 2.85, refuse: 1.05 };
test('furniture has its published height, no broken numbers, and gets cheaper with distance', () => {
  for (const [name, h] of Object.entries(SIZE)) {
    const g = levels(name), tris = g.map((q) => q.index.count / 3); assert.ok(tris[0] >= tris[1] && tris[1] >= tris[2], `${name} ${tris}`); assert.ok(tris[0] < 4200 && tris[2] < 420, `${name} ${tris}`);
    for (const q of g) { for (const k of ['position', 'normal']) assert.ok(q.attributes[k].array.every(Number.isFinite), `${name} ${k}`); q.computeBoundingBox(); assert.ok(Math.abs(q.boundingBox.max.z - h) < 0.17, `${name} is ${q.boundingBox.max.z} high`); assert.ok(q.boundingBox.min.z > -0.02, name); }
  }
  for (const arm of [0, 1]) for (const q of levels('signal', arm)) assert.ok(q.attributes.position.array.every(Number.isFinite)); assert.ok(FURN.panes().index.count > 0);
});
test('a shed fits between the wall and the kerb', () => {
  const kerb = (x, y) => 5 - y; // wall along y = 0, kerb at y = 5, road beyond
  for (const [ax, bx] of [[0, 18], [18, 0], [0, 4]]) { const P = plan(ax, 0, bx, 0, kerb); assert.ok(P); assert.ok(P.ny > 0.99, 'faces the road'); for (const [x, y] of P.posts) { assert.ok(kerb(x, y) > 0.3 && y > 0.2, `post at ${y}`); assert.ok(x >= 0 && x <= 18); } const g = build(new Kit(), ax, 0, P, 0, 0, true).done(); assert.ok(g.attributes.position.array.every(Number.isFinite)); assert.ok(g.index.count / 3 < 300 + P.n * 520, `${g.index.count / 3}`);
    // the green wall must be visible from the road: its front triangles look that way
    const p = g.attributes.position.array, I = g.index.array; let road = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; if (Math.min(p[a + 1], p[b + 1], p[c + 1]) < P.depth + 0.325) continue; const ny = (p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]); road += ny / 2; } assert.ok(road > P.L * 0.9, `front faces ${road} for ${P.L} m`); }
  assert.equal(plan(0, 0, 18, 0, (x, y) => 1.4 - y), null, 'too narrow a sidewalk has none');
});
test('a flock shows each piece once, in the level for its distance', () => {
  const geo = new THREE.BoxGeometry(), f = new Flock([geo, geo, geo], new THREE.MeshBasicMaterial(), new THREE.Group(), { far: [10, 30, 100] }); f.add('a', [[5, 0, 0, 0, 1], [20, 0, 0, 0, 1], [80, 0, 0, 0, 1], [200, 0, 0, 0, 1]]);
  assert.equal(f.flush(0, 0), true); assert.deepEqual(f.counts, [1, 1, 1]); assert.equal(f.flush(1, 0), false); f.flush(195, 0); assert.deepEqual(f.counts, [1, 0, 0]); f.drop('a'); f.flush(195, 0); assert.deepEqual(f.counts, [0, 0, 0]);
});
