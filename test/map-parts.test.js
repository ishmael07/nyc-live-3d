// The map draws the elevated lines and stations of the whole city from three big meshes. Of these only the squares in the picture may cost anything, and nothing that is in the picture may be missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createStructure } from '../src/live/structure.js';
import { Network } from '../src/live/network.js';
import { createSceneLayer } from '../src/scene.js';
import { toLocal } from '../src/geo.js';

const J = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url))), S = createStructure({ data: { ...J('structure'), viaducts: null } /* the places below are numbers of corners of the lines alone: test/high-line.test.js has the rest */, net: new Network(J('subway')), env: { night: 0 } }), [deck, posts, , , plat, roof] = S.group.children, big = [deck, plat, roof], own = big.map((m) => [m.geometry, m.material]);
/** The camera of the map: everything in the one matrix, `dist` metres from the place, 60 degrees off the vertical. */
function eye([x, y], dist) { const P = new THREE.PerspectiveCamera(36.87, 16 / 9, dist / 40, dist * 12), c = new THREE.Camera(); P.up.set(0, 0, 1); P.position.set(x, y - dist * Math.sin(Math.PI / 3), dist * 0.5); P.lookAt(x, y, 0); P.updateMatrixWorld(true); c.projectionMatrix.multiplyMatrices(P.projectionMatrix, P.matrixWorldInverse); return c; }
const drawn = () => big.map((m) => (Array.isArray(m.material) ? m.geometry.groups.reduce((n, g) => n + g.count, 0) / 3 : m.geometry.index.count / 3)), all = drawn();
S.group.updateMatrixWorld(true); S.update({ zoom: 16.5, dt: 0.016 });

test('far from every elevated line nothing of them is drawn, and afterwards the meshes are what they were', () => {
  assert.ok(all[0] + all[1] > 300000, 'these are the big ones'); S.parts(eye(toLocal(-73.7882, 40.7285), 250)); assert.deepEqual(drawn(), [0, 0, 0]); S.whole(); big.forEach((m, i) => { assert.equal(m.geometry, own[i][0]); assert.equal(m.material, own[i][1]); }); assert.deepEqual(drawn(), all);
});
test('beside a line every triangle with a corner in the picture is drawn, and a small part of the rest', () => {
  const D = own[0][0].attributes.position; for (const [part, dist] of [[0.1, 250], [0.45, 800], [0.8, 120]]) {
    const i0 = Math.floor(D.count * part), c = eye([D.getX(i0), D.getY(i0)], dist), v = new THREE.Vector3(); let met = 0; S.parts(c); big.forEach((m, k) => {
      const have = new Set(), key = (I, i) => `${I[i]},${I[i + 1]},${I[i + 2]}`, A = m.geometry.index.array; for (const g of m.geometry.groups) for (let i = g.start; i < g.start + g.count; i += 3) have.add(key(A, i));
      const g = own[k][0], I = g.index.array, P = g.attributes.position; for (let i = 0; i < I.length; i += 3) { let hit = false; for (let q = 0; q < 3 && !hit; q++) { v.fromBufferAttribute(P, I[i + q]).applyMatrix4(c.projectionMatrix); hit = Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1; } if (hit) { met++; assert.ok(have.has(key(I, i)), `mesh ${k}, triangle ${i / 3} is missing`); } }
      assert.ok(m.geometry.groups.length < 40, `${m.geometry.groups.length} calls`);
    }); const n = drawn().reduce((a, b) => a + b, 0), whole = all.reduce((a, b) => a + b, 0); assert.ok(met > 200, `${met} in the picture`); assert.ok(n < whole * 0.35, `${n} of ${whole}`); S.whole();
  }
});
test('of the posts only those of the squares in the picture are drawn, each where it stands', () => {
  const E = posts.instanceMatrix, N = posts.count, D = own[0][0].attributes.position, v = new THREE.Vector3(), id = (A, i) => `${A[i * 16 + 12]},${A[i * 16 + 13]},${A[i * 16 + 10]}`; S.parts(eye(toLocal(-73.7882, 40.7285), 250)); assert.equal(posts.count, 0); S.whole(); assert.equal(posts.count, N); assert.equal(posts.instanceMatrix, E);
  for (const [part, dist] of [[0.1, 250], [0.45, 800], [0.8, 120], [0.8, 121]]) { const i0 = Math.floor(D.count * part), c = eye([D.getX(i0), D.getY(i0)], dist); S.parts(c); const have = new Set(); for (let i = 0; i < posts.count; i++) have.add(id(posts.instanceMatrix.array, i)); let met = 0; for (let i = 0; i < N; i++) { v.set(E.array[i * 16 + 12], E.array[i * 16 + 13], 4).applyMatrix4(c.projectionMatrix); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1) { met++; assert.ok(have.has(id(E.array, i)), `post ${i}`); } } assert.ok(met > 0); assert.ok(posts.count < N * 0.35, `${posts.count} of ${N}`); S.whole(); assert.equal(posts.instanceMatrix, E); }
});
test('the scene asks for it around every picture of the map, also when a picture fails', () => {
  const api = createSceneLayer({ env: {} }), did = []; api.addModule({ parts: (c) => did.push(c === api.camera ? 'parts' : 'wrong camera'), whole: () => did.push('whole') }); const r = { resetState() {}, render() { did.push('picture'); throw new Error('lost'); } };
  assert.throws(() => api.draw(api.scene, r), /lost/); assert.deepEqual(did, ['parts', 'picture', 'whole']);
});
