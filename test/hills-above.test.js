// The city seen from above on the hills: the place it is built around lies where one looks, not where the line of sight would meet the sea.
import './lib/hook.mjs'; import './lib/onhills.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { hills } = await import('../src/height.js'), { toLocal } = await import('../src/geo.js'), { groundOf, look, lookFrom } = await import('../src/near/lens.js'), { createAbove } = await import('../src/walk/above.js'), { pickWalls } = await import('../src/walk/city/lod.js');
const PLACES = [[-73.9371, 40.8549], [-73.979, 40.668], [-74.077, 40.643], [-73.911, 40.89]];
/** The camera of the map d metres from the ground at x, y, looking down at 30 degrees. */
const lens = (x, y, way, d = 190) => { const c = new THREE.PerspectiveCamera(37, 1.78, 0.2, 5000), z = hills.h(x, y), s = Math.sin(Math.PI / 3), k = Math.cos(Math.PI / 3); c.up.set(0, 0, 1); c.position.set(x - Math.cos(way) * s * d, y - Math.sin(way) * s * d, z + k * d); c.lookAt(x, y, z); c.updateMatrixWorld(true); return c; };
const over = (c, x, y) => new THREE.Vector3(x, y, hills.h(x, y)).project(c);
function world() { // the walk with nothing in it: only the foot, from which the houses are looked for, and the player
  const G = () => ({ visible: true, position: { z: 0 } }), no = () => {}, cam = new THREE.PerspectiveCamera(50, 1.6, 0.2, 9000), me = { x: 5, y: 6, z: 0.15, yaw: 1, heading: 1 }, solids = { group: G(), update(c) { this.eye = c.eye.clone(); }, known: () => true, forget: no }; cam.up.set(0, 0, 1);
  const view = { cam, enter: no, leave: no, snap: no, relight: no, ready: true, settled: true, prepare: no }, app = { env: {}, buildings: { setOverlay: no, setTrees: no }, entrances: { group: G(), look: no }, relight: no, cityVisible: no }, walk = { me, solids, lamps: {}, streets: { update: no, known: () => true, untold: 0, forget: no } };
  return { me, solids, above: createAbove({ walk, app, view, bits: { ctx: { gaze: { from: no }, weather: {}, eye: cam.position, camera: cam }, parts: [solids], outside: [], openings: null, land: { follow: no }, trail: null, pipe: no, clock: { t: 0 } } }) };
}
test('the lower edge and the middle of the picture are found on the slope, not at the level of the sea', async () => {
  for (const [lng, lat] of PLACES) { const [x, y] = toLocal(lng, lat); await hills.around(x, y, 900); for (let a = 0; a < 6.2; a += 0.7) { const c = lens(x, y, a), L = lookFrom(c, look()), g = groundOf(L, {}, hills.h), at = (d) => over(c, L.p.x + g.ux * d, L.p.y + g.uy * d); assert.ok(Math.abs(at(g.near).y + 1) < 0.08, `near ${at(g.near).y}`); assert.ok(Math.abs(at(g.mid).y) < 0.08, `mid ${at(g.mid).y}`); } }
});
test('no wall that looks at the lens is left out', async () => {
  let n = 0; for (const [lng, lat] of PLACES) { const [x, y] = toLocal(lng, lat); await hills.around(x, y, 900); for (let a = 0; a < 6.2; a += 0.7) {
    const w = world(), c = lens(x, y, a); w.above.dress(); w.above.step(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), 1000, 5); const e = w.solids.eye, ux = Math.cos(a), uy = Math.sin(a); assert.ok(over(c, w.me.x, w.me.y).y < 0.3 && over(c, w.me.x, w.me.y).y > -1, 'the place it is filled around is in the picture');
    for (let d = 0; d < 200; d += 10) { const X = x + ux * (d - 100), Y = y + uy * (d - 100), p = over(c, X, Y); if (p.y < -0.95 || p.y > 0.95) continue; const mesh = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(3), 1)); g.setDrawRange(0, 0); return new THREE.Mesh(g); }, m = [mesh(), mesh(), mesh()]; pickWalls({ x: X, y: Y, near: { on: () => true, runs: new Float32Array([0, 3, 0, 0, 0, 5, -ux, -uy]), idx: new Uint32Array([1, 2, 3]) } }, m, e, [ux, uy, 0.2], { x: 0, y: 0, z: 1 }, false); assert.equal(m[0].geometry.drawRange.count, 3, `a wall ${d - 100} m from the middle at ${lng}, towards ${a}`); n++; } } }
  assert.ok(n > 200, `${n}`);
});
