// Lists that are kept for a while instead of being made in every picture: they may hold more than is needed, never less, and nothing old.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { unpack } from '../src/walk/assets/format.js';
import { geometryOf } from '../src/walk/assets/index.js';
import { createThings, kinds } from '../src/walk/things/index.js';
import { FADE, List, Pool, look } from '../src/walk/things/batch.js';
import { createField } from '../src/walk/gfx/field.js';
import { createMarkers } from '../src/live/markers.js';

const m = unpack(fs.readFileSync(new URL('../public/data/walk/things/things.high.mdl', import.meta.url))), M = { info: m.info, lods: m.lods.map(geometryOf) }, tex = () => new THREE.Texture();
const spread = (n, w) => Array.from({ length: n }, (_, i) => [((i * 7.31) % w) - w / 2, ((i * 3.77) % w) - w / 2, 0.15, i, 1]);

test('the list of a map of the sun is kept for some steps and then still holds everything that throws a shadow into it', async () => {
  const group = new THREE.Group(), T = createThings({ quality: 'high', group, load: async () => [M, { a: tex(), n: tex(), g: tex() }] }), S = T.sort('basket'), L = T.sort('lamp'); await T.ready; S.add('a', spread(1500, 160)); L.add('a', spread(700, 500)); T.update(0, 0);
  const solid = group.children.find((o) => o.name === 'things solid') || group.children.find((o) => o.isBatchedMesh && o.layer === 0), eye = new THREE.PerspectiveCamera(60, 1.7, 0.1, 900), pass = (cam) => { solid.customDepthMaterial.onBeforeRender(null, null, cam, null, solid); return solid._indirectTexture; }, held = (t, n) => new Set([...t.image.data.slice(0, n)].map((c) => c % 2 ** FADE));
  for (const r of [14, 50, 180]) {
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, 0, 900); let made = 0, last = -1, short = 0; for (let k = 0; k < 120; k++) {
      const x = k * 0.05, tip = k * 0.03; T.update(x, 0); eye.position.set(x, 0, 1.7); eye.lookAt(x + 9, 1, 1.6); eye.updateMatrixWorld(); solid.onBeforeRender(null, null, eye); cam.position.set(x + 200, tip + 90, 260); cam.up.set(0, 0, 1); cam.lookAt(x, tip, 0); cam.updateMatrixWorld(); const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), real = cam.projectionMatrix.clone(); cam.projectionMatrix.copy(pv); // as gfx/atlas.js hands it over
      const t = pass(cam), have = held(t, solid._multiDrawCount); if (t.version !== last) made++; last = t.version; const l = look(T.pool, new List(), pv.elements, { x, y: 0, z: 1.7 }, { from: r < 20 ? 1 : 2, bits: r < 20 ? 1 : r < 70 ? 2 : r < 200 ? 4 : 8, fade: false, scale: 1.3 }), need = held(l.layers[0].ids, l.layers[0].n); short += [...need].filter((i) => !have.has(i)).length; if (k === 60) assert.ok(need.size > 3, `something is there at ${r}: ${need.size}`); cam.projectionMatrix.copy(real);
    }
    assert.ok(short <= 2, `${short} shadows were missing at ${r}`); assert.ok(made >= 1 && made < 30, `made ${made} times in 120 pictures`);
  }
  const before = solid._multiDrawCount; S.add('b', spread(300, 20)); T.update(0, 0); const cam = new THREE.OrthographicCamera(-14, 14, 14, -14, 0, 900); cam.position.set(200, 90, 260); cam.up.set(0, 0, 1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.projectionMatrix.multiply(cam.matrixWorldInverse); pass(cam); assert.ok(solid._multiDrawCount > 100 && solid._multiDrawCount !== before, 'what is new is there at once');
});
test('the light field finds the same street things from its short list as from all of them', () => {
  const K = kinds(M), pool = new Pool(16), names = ['basket', 'lamp', 'parkbench', 'news0']; pool.add(null, spread(900, 90).map(([x, y, z, h], i) => ({ kind: K[names[i % 4]], x, y, z, h }))); const o = { isBatchedMesh: true, pool, layer: 0, geometry: M.lods[0], userData: {} }, F = createField({ low: false }); F.ms = 1e9; let some = 0;
  for (let k = 0; k < 90; k++) { if (k === 40) pool.add(null, [{ kind: K.basket, x: 3, y: 0, z: 0.15, h: 0 }]); const G = k % 9 ? null : createField({ low: false }), x = k * 0.21, y = k * -0.13; if (G) G.ms = 1e9; for (let i = 0; i < F.sets.length; i++) { const s = F.aim(i, [o, 31], x, y, 64); if (!G) continue; const q = G.aim(i, [o, 31], x, y, 64); assert.equal(s.n, q.n); some += s.n; s.B.forEach((b, j) => assert.deepEqual(b.array.slice(0, s.n * 4), q.B[j].array.slice(0, s.n * 4))); } }
  assert.ok(some > 100, `${some} boxes`);
});
test('without labels nothing goes to the graphics card, with some only those', () => {
  const m = createMarkers({ index: new Map([['a', 1]]), texture: null, tex: null, grid: 8 }), B = Object.values(m.group.geometry.attributes).filter((a) => a.isInstancedBufferAttribute), v = () => B.map((a) => a.version); assert.equal(B.length, 3); const v0 = v(); for (let k = 0; k < 5; k++) { m.begin(9, 9); m.end(); } assert.deepEqual(v(), v0); assert.equal(m.group.geometry.instanceCount, 0);
  m.begin(9, 9); m.add('a', 1, 2, 3, 0, 9, '#fff', 'dot'); m.end(); assert.ok(v().every((x, i) => x > v0[i])); assert.deepEqual(B.map((a) => [a.updateRanges.length, a.updateRanges[0].count / a.itemSize]), B.map(() => [1, 1]));
});
test('the list of the eye is made anew every twelve centimetres or when the head turns, and misses nothing in between', async () => {
  const group = new THREE.Group(), T = createThings({ quality: 'high', group, load: async () => [M, { a: tex(), n: tex(), g: tex() }] }), S = T.sort('basket'); await T.ready; S.add('a', spread(2500, 120)); T.update(0, 0); const solid = group.children.find((o) => o.isBatchedMesh && o.layer === 0), eye = new THREE.PerspectiveCamera(60, 1.7, 0.1, 900), held = (t, n) => new Set([...t.image.data.slice(0, n)].map((c) => c % 2 ** FADE));
  for (const turn of [0, 0.02]) { let made = 0, last = -1, short = 0; for (let k = 0; k < 200; k++) {
    const x = -20 + k * 0.023, a = k * turn; T.update(x, 0); eye.position.set(x, 0, 1.7 + 0.01 * Math.sin(k)); eye.up.set(0, 0, 1); eye.lookAt(x + Math.cos(a), Math.sin(a), 1.6); eye.updateMatrixWorld(); solid.onBeforeRender(null, null, eye); const t = solid._indirectTexture, have = held(t, solid._multiDrawCount); if (t.version !== last) made++; last = t.version;
    const l = look(T.pool, new List(), new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).elements, eye.position, {}); for (const i of held(l.layers[0].ids, l.layers[0].n)) if (!have.has(i) && Math.hypot(T.pool.at[i * 4] - x, T.pool.at[i * 4 + 1]) < 20) short++; }
    assert.equal(short, 0); if (turn) assert.ok(made > 150, `${made} while turning`); else assert.ok(made > 25 && made < 100, `${made} while walking straight on`); }
});
