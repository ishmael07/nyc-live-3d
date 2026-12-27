// The one flat mirror (src/walk/gfx/planar.js): standing water in the road shows the city that stands above the edge of the picture.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { behind, crop, lay, rows, level, few, cost, createPlanar, PLANE, MOST, WIDE } from '../src/walk/gfx/planar.js';
import { MIRROR } from '../src/walk/gfx/rays.js';
import { CUTS } from '../src/walk/gfx/govern.js';
import { W } from '../src/walk/shade.js';
import fs from 'node:fs';
import { unpack } from '../src/walk/assets/format.js';
import { geometryOf } from '../src/walk/assets/index.js';
import { createThings } from '../src/walk/things/index.js';
import { FADE } from '../src/walk/things/batch.js';

const V = (...a) => new THREE.Vector3(...a), UP = V(0, 0, 1);
const eyeAt = (p, to, fov = 60) => { const c = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 6000); c.up.set(0, 0, 1); c.position.set(...p); c.lookAt(...to); c.updateMatrixWorld(); return c; };
const at = (c, p) => { const q = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); return [q.x / q.w, q.y / q.w, q.z / q.w, q.w]; };
const see = (cam, n, d) => { const e = new THREE.PerspectiveCamera(cam.fov, cam.aspect, 0.1, 6000), s = [0, 0]; e.updateProjectionMatrix(); behind(cam, n, d, e); assert.ok(rows(cam, n, s)); crop(e, s[0], s[1], WIDE); return lay(e, n, d); };

test('a spot of the water and what is seen in it lie on the same place of the picture, on a level street and on a slope', () => {
  for (const [n, d] of [[UP, 0], [UP, 0.3], [V(-0.03, 0.02, 1).normalize(), 0.1]]) { const cam = eyeAt([0, 0, 2.1], [10, 1, 0.9]), e = see(cam, n, d), E = cam.position;
    for (const o of [V(25, 3, 18), V(9, -2, 6), V(60, 12, 70)]) { const I = o.clone().addScaledVector(n, -2 * (n.dot(o) - d)), r = I.sub(E), t = (d - n.dot(E)) / n.dot(r), hit = E.clone().addScaledVector(r, t), a = at(e, o), b = at(e, hit); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3, `${a} ${b}`); } }
});
test('the sign above the edge of the picture, which no ray can find, is in the mirror', () => {
  const cam = eyeAt([0, 0, 2.1], [10, 0, 0.9], 50), sign = V(20, 1, 9.5), own = at(cam, sign), q = at(see(cam, UP, 0), sign); assert.ok(own[1] > 1.05, 'it is not in the picture itself'); assert.ok(Math.abs(q[0]) < 1 && Math.abs(q[1]) < 1 && q[2] < 1, String(q));
});
test('what lies under the road is not drawn, what stands on it is', () => {
  const e = see(eyeAt([0, 0, 1.7], [10, 0, 1]), UP, 0), inside = (p) => { const q = at(e, p); return q[2] > -1 && q[2] < 1; };
  assert.ok(inside(V(6, 0, 0.1))); assert.ok(inside(V(300, 20, 200))); assert.ok(!inside(V(6, 0, -0.1))); assert.ok(!inside(V(30, 0, -4)), 'a station under the street');
});
test('the image is not turned inside out: what faces one goes on facing one', () => assert.ok(see(eyeAt([0, 0, 1.7], [4, 0.5, 1.2]), UP, 0).matrixWorld.determinant() > 0.99));
test('only the rows of the picture that ground can fill are drawn, and nothing when one looks up', () => {
  const s = [0, 0]; assert.ok(rows(eyeAt([0, 0, 1.7], [10, 0, 1.7]), UP, s, 0.1)); assert.ok(Math.abs(s[1] - 0.1) < 0.01 && s[0] === -1.1, String(s)); assert.ok(!rows(eyeAt([0, 0, 1.7], [10, 0, 9.7]), UP, s)); assert.ok(rows(eyeAt([0, 0, 1.7], [1, 0, -4]), UP, s)); assert.equal(s[1], 1.1, 'straight down it is all of it');
});
test('no mirror where the street falls or bends away', () => {
  const hill = (h) => ({ h, grade: (x, y, o) => { o[0] = (h(x + 0.5, y) - h(x - 0.5, y)); o[1] = (h(x, y + 0.5) - h(x, y - 0.5)); return o; } });
  assert.equal(level(hill(() => 7), 0, 0, 1, 0), 1); assert.ok(level(hill((x) => 0.02 * x), 3, 4, 1, 0) > 0.95); const mid = level(hill((x) => 0.045 * x), 0, 0, 1, 0); assert.ok(mid > 0.2 && mid < 0.8); assert.equal(level(hill((x) => 0.09 * x), 0, 0, 1, 0), 0); assert.equal(level(hill((x) => 0.004 * x * x), 0, 0, 1, 0), 0, 'the ground bends away'); assert.equal(level(hill((x) => (x > 5 ? 3 : 0)), 0, 0, 1, 0), 0, 'a wall ahead');
});
const box = new THREE.BoxGeometry(1, 1, 1), put = (x, z = 1.7, s = 1, g = box) => { const m = new THREE.Mesh(g); m.position.set(x, 0, z); m.scale.setScalar(s); m.updateMatrixWorld(); return m; };
test('the budget: the largest and cheapest first, never more than allowed, and lights stay', () => {
  const e = see(eyeAt([0, 0, 1.7], [10, 0, 1]), UP, 0), look = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse)), all = () => true, a = [], b = [];
  const near = [5, 6, 7].map((x) => put(x)), small = put(90, 1.7, 0.2), tower = put(60, 30, 40), back = put(-5), L = [new THREE.PointLight(), small, back, ...near], T = [tower]; assert.equal(few([L, T], [a, b], look, e.position, 4, 1e6, all), 4); assert.deepEqual([a.length, b.length], [4, 1]); assert.ok(a[0].isLight && !a.includes(small) && !a.includes(back) && b[0] === tower); assert.equal(L.length, 6, 'the lists of the picture itself stay as they are');
  const card = put(30, 4, 6), leaves = put(8, 3, 3, new THREE.IcosahedronGeometry(1, 60)); few([[leaves, card, ...near], []], [a, b], look, e.position, 60, 50000, all); assert.ok(cost(leaves) > 50000 && !a.includes(leaves) && a.includes(card), 'the leaves of the next tree are dearer than a house');
  const screens = put(300, 0, 1, box.clone()); screens.frustumCulled = false; screens.userData.mirror = true; few([Array.from({ length: 90 }, (_, i) => put(3 + i * 0.05)), [screens]], [a, b], look, e.position, 20, 1e6, all); assert.ok(b.includes(screens), 'what is one drawing for the whole square is never the first to go: it would take all the lit screens out of the water');
  const crowd = Array.from({ length: 900 }, (_, i) => put(4 + (i % 80), 1 + (i % 7), 0.5 + (i % 5), new THREE.SphereGeometry(1, 24, 16))); for (const [n, t] of Object.values(MOST)) { few([crowd, []], [a, b], look, e.position, n, t, all); assert.ok(a.length > 0 && a.length <= n); assert.ok(a.reduce((q, o) => q + cost(o), 0) <= t); }
});
test('what stands at the limit of the budget does not come and go with every car that passes', () => {
  const e = see(eyeAt([0, 0, 1.7], [10, 0, 1]), UP, 0), look = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse)), a = [], b = [], big = put(20, 9, 9), row = Array.from({ length: 5 }, (_, i) => put(60 + i, 4, 3)), cars = [5, 6, 7].map((x) => put(x)), run = (held) => { let swaps = 0, was = null; for (let k = 0; k < 40; k++) { few([[big, ...row, ...cars.slice(0, k % 2 ? 3 : 2)], []], [a, b], look, e.position, 8, 1e6, () => true, held); const there = a.includes(row[0]); if (was !== null && there !== was) swaps++; was = there; assert.ok(a.length <= 8 && a.includes(big)); } return swaps; };
  assert.ok(run(null) > 30, 'without a memory it blinks'); assert.ok(run({ s: 0 }) <= 1); const calm = { s: 0 }; few([[big, ...cars, ...row], []], [a, b], look, e.position, 8, 1e6, () => true, calm); assert.ok(!a.includes(row[0])); few([[big, ...row], []], [a, b], look, e.position, 8, 1e6, () => true, calm); assert.ok(a.includes(row[0]), 'with room to spare it is back');
});
const stage = (o = {}) => { const log = [], r = { info: { render: { calls: 3, triangles: 40 } }, getClearColor: (c) => c, getClearAlpha: () => 1, setRenderTarget() {}, setClearColor() {}, clear() {}, render(s, c) { log.push([s, c, s.children.length]); o.render?.(s, c); } }, view = { tier: 'high', off: {}, ...o.view }, me = { x: 0, y: 0, z: 0, grounded: true }, p = createPlanar({ streets: { kerb: () => -3 }, me, view, away: () => !!view.away }), scene = new THREE.Scene(), citys = new THREE.Scene(), heaven = new THREE.Scene(), cam = eyeAt([0, 0, 1.7], [10, 0, 1]); W.uWet.value = 1; W.uSnow.value = 0; let frame = 0;
  return { log, me, p, view, cam, go: (q = {}) => { log.length = 0; p.update(r, { scene, citys, heaven, cam, flat: { solid: [put(8)] }, flatC: { solid: [put(40, 20, 30)] }, count() {}, soft: 1, inside: false, fresh: false, frame: frame++, ...q }); return log.length; } }; };
test('it is drawn at every second picture, in rain only, and rests before anything else does', () => {
  assert.ok(CUTS.planar <= Math.min(...Object.values(CUTS))); const s = stage(), K = PLANE.uPlaneK.value; assert.equal(s.go({ fresh: true }), 3); assert.equal(K.x, 1); assert.deepEqual([s.go(), s.go(), s.go(), s.go()], [0, 3, 0, 3]); assert.equal(K.x, 1, 'the picture of the last time goes on being shown');
  assert.equal(s.go({ soft: 0 }), 0); assert.equal(K.x, 0); s.go({ soft: 0.5 }); assert.ok(Math.abs(K.x - 0.5) < 1e-6); assert.equal(s.go({ inside: true }), 0); assert.equal(K.x, 0); s.view.off.planar = true; assert.equal(s.go(), 0); s.view.off.planar = false; assert.equal(s.go(), 3);
  W.uWet.value = 0.05; assert.equal(s.go(), 0); assert.equal(K.x, 0); W.uWet.value = 1; W.uSnow.value = 0.6; assert.equal(s.go(), 0, 'snow lies in the puddles'); W.uSnow.value = 0; s.cam.position.z = 30; s.cam.updateMatrixWorld(); assert.equal(s.go(), 0, 'from a roof nobody looks into a puddle'); W.uWet.value = 0;
});
test('none in a shop, on a train or on a bus: the floor there is no road, and the city would be drawn for nothing', () => { const s = stage(); W.uWet.value = 1; assert.equal(s.go({ fresh: true }), 3); s.view.away = true; assert.equal(s.go(), 0); assert.equal(PLANE.uPlaneK.value.x, 0); s.view.away = false; assert.equal(s.go(), 3, 'outside again it is drawn at once'); W.uWet.value = 0; });
test('the eye of the street is given back after the mirror was drawn', () => { const s = stage(); W.uEyeW.value.set(1, 2, 3); s.go({ fresh: true }); assert.deepEqual(W.uEyeW.value.toArray(), [1, 2, 3]); assert.ok(s.log[0][1].position.z < 0, 'it was drawn from under the road'); W.uWet.value = 0; });
test('between two drawings the last one is asked from where the eye is now: what stands still keeps its place', () => {
  const s = stage(), o = V(30, 4, 12), M = PLANE.uPlaneM.value, ask = () => { const q = o.clone().sub(s.cam.position), k = new THREE.Vector4(q.x, q.y, q.z, 1).applyMatrix4(M); return [k.x / k.w, k.y / k.w, k.z / k.w]; }; W.uWet.value = 1; s.go({ fresh: true }); const a = ask(); s.cam.position.x += 0.4; s.cam.position.z += 0.05; s.cam.updateMatrixWorld(); assert.equal(s.go(), 0); const b = ask(); assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-4), `${a} ${b}`); W.uWet.value = 0;
});
test('on low there is none', () => assert.equal(createPlanar({ streets: {}, me: {}, view: { tier: 'low', off: {} } }), null));
test('a ray that found something keeps it, the mirror fills only what is missing, and rough asphalt is left to the streaks', () => { assert.match(MIRROR, /asPlane\(/); assert.match(MIRROR, /\(1\.-s\.a\)\*v\.a/); assert.ok(PLANE.uPlaneK.value.z < 0.2, 'wet asphalt has 0.20'); });
test('the street things of the picture are those its own eye sees, whatever the mirror has drawn before', async () => {
  const m = unpack(fs.readFileSync(new URL('../public/data/walk/things/things.high.mdl', import.meta.url))), group = new THREE.Group(), tex = () => new THREE.Texture(), T = createThings({ quality: 'high', group, load: async () => [{ info: m.info, lods: m.lods.map(geometryOf) }, { a: tex(), n: tex(), g: tex() }] }); await T.ready; T.sort('basket').add('a', Array.from({ length: 900 }, (_, i) => [((i * 7.31) % 60) - 30, ((i * 3.77) % 60) - 30, 0.15, i, 1])); T.update(0, 0);
  const s = stage({ render: (sc, c) => { for (const o of sc.children) o.onBeforeRender(null, sc, c, o.geometry, o); } }), M = group.children.filter((o) => o.isBatchedMesh), seen = () => { M[0].onBeforeRender(null, null, s.cam); const t = M[0]._indirectTexture.image.data.slice(0, M[0]._multiDrawCount); return [...t].map((c) => c % 2 ** FADE).sort((a, b) => a - b); }; s.cam.position.z = 2.1; s.cam.lookAt(10, 0, -3); s.cam.updateMatrixWorld(); W.uWet.value = 1;
  const alone = seen(); assert.ok(alone.length > 20); T.update(0, 0); assert.ok(s.go({ fresh: true, flat: { solid: [put(8), ...M.map((o) => { const q = Object.create(o); q.onBeforeRender = o.onBeforeRender; return q; })] } }) > 0); assert.deepEqual(seen(), alone); const eye = s.p.eye; T.update(0, 0); M[0].onBeforeRender(null, null, eye); assert.deepEqual(seen(), alone, 'and also when something asks for the eye of the mirror'); W.uWet.value = 0;
});
