// The one flat mirror (src/walk/gfx/planar.js): the eye behind the glass, the near plane laid into it, and which shop front it is.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { behind, lay, faced, few } from '../src/walk/gfx/planar.js';
import { CUTS } from '../src/walk/gfx/govern.js';

const eyeAt = (p, to) => { const c = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 300); c.up.set(0, 0, 1); c.position.set(...p); c.lookAt(...to); c.updateMatrixWorld(); return c; };
const at = (c, p) => new THREE.Vector4(...p, 1).applyMatrix4(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
const see = (cam, n, d) => { const e = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 300); e.updateProjectionMatrix(); return lay(behind(cam, n, d, e), n, d); };

test('a point of the glass and what is seen in it lie on the same spot of the picture, whichever way one follows the ray', () => {
  for (const [n, d, p, to] of [[new THREE.Vector3(-1, 0, 0), -4, [0, 0, 1.7], [4, 1.5, 1.4]], [new THREE.Vector3(0, 0, 1), 0.3, [0, 0, 1.9], [30, 8, 0.3]]]) {
    const cam = eyeAt(p, to), e = see(cam, n, d), E = cam.position; for (const o of [[1, 2, 1.2], [2, -1, 4], [-3, 1, 1.7]]) {
      const O = new THREE.Vector3(...o), I = O.clone().addScaledVector(n, -2 * (n.dot(O) - d)), r = I.clone().sub(E), t = (d - n.dot(E)) / n.dot(r), H = E.clone().addScaledVector(r, t), q = at(e, O.toArray()), h = at(e, H.toArray()); if (t < 0) continue;
      assert.ok(Math.hypot(q.x / q.w - h.x / h.w, q.y / q.w - h.y / h.w) < 1e-4, 'the thing and the spot of the glass where one sees it');
    } }
});
test('what lies behind the glass is not drawn, what stands before it is', () => {
  const n = new THREE.Vector3(-1, 0, 0), e = see(eyeAt([0, 0, 1.7], [4, 0.5, 1.6]), n, -4), inside = (p) => { const q = at(e, p); return q.z > -q.w && q.z < q.w; };
  assert.ok(inside([3.5, 0, 1.5])); assert.ok(inside([-20, 3, 1.5])); assert.ok(!inside([4.5, 0, 1.5])); assert.ok(!inside([9, 0, 1.5]));
});
test('the image is not turned inside out: what faces one goes on facing one', () => { const n = new THREE.Vector3(-1, 0, 0), e = see(eyeAt([0, 0, 1.7], [4, 0.5, 1.6]), n, -4); assert.ok(e.matrixWorld.determinant() > 0.99); });
test('the front one stands before and looks at, not the one behind the back or far down the street', () => {
  const S = [{ x: 4, y: 0, nx: -1, ny: 0, k: 'near' }, { x: 4, y: 7, nx: -1, ny: 0, k: 'side' }, { x: -4, y: 0, nx: 1, ny: 0, k: 'back' }, { x: 40, y: 0, nx: -1, ny: 0, k: 'far' }];
  assert.equal(faced(S, 0, 0, 1, 0).k, 'near'); assert.equal(faced(S, 0, 0, -1, 0).k, 'back'); assert.equal(faced(S, 0, 0, 0, 1), null); assert.equal(faced([S[3]], 0, 0, 1, 0), null); assert.equal(faced([S[0]], 5, 0, 1, 0), null, 'from inside the shop there is no such mirror');
});
test('it rests before anything else does', () => assert.ok(CUTS.planar <= Math.min(...Object.values(CUTS))));
test('of many things only the largest in the mirror are drawn, what it cannot see is not, and lights stay', () => {
  const cam = eyeAt([0, 0, 1.7], [10, 0, 1.7]), look = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), box = new THREE.BoxGeometry(1, 1, 1), put = (x, s = 1) => { const m = new THREE.Mesh(box); m.position.set(x, 0, 1.7); m.scale.setScalar(s); m.updateMatrixWorld(); return m; };
  const near = [5, 6, 7].map((x) => put(x)), small = put(40), tower = put(60, 30), back = put(-5), L = [new THREE.PointLight(), small, back, ...near], F = [tower]; assert.equal(few([L, F], look, cam.position, 4), 5); assert.deepEqual([L.length, F.length], [4, 1]); assert.ok(L[0].isLight && !L.includes(back) && !L.includes(small) && near.every((o) => L.includes(o)));
  const card = put(30, 6), leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 5), undefined, 90), P = [leaves, card, ...near]; leaves.frustumCulled = false; few([P], look, cam.position, 60, 50000); assert.deepEqual(P, [card, ...near], 'the leaves of the next tree are dearer than the whole far shore');
});
