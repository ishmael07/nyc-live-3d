// Steam, smoke, breath and spray wear one picture of billows, and what they may cover of the picture is counted.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ||= { baseURI: 'http://localhost/' };
const { billows, createBalls } = await import('../src/walk/gfx/steam.js'), { createFx } = await import('../src/walk/play/car/fx.js'), THREE = await import('three');
test('four different balls, each empty at its rim, with folds inside', () => {
  const { data, width } = billows().image, S = width / 2, at = (k, i, j, c = 0) => data[(((k >> 1) * S + j) * width + (k & 1) * S + i) * 4 + c]; assert.equal(billows(), billows());
  for (let k = 0; k < 4; k++) { let rim = 0, full = 0, sum = 0, turn = 0; for (let i = 0; i < S; i++) { rim = Math.max(rim, at(k, i, 0), at(k, 0, i), at(k, i, S - 1), at(k, S - 1, i)); for (let j = 0; j < S; j++) { full = Math.max(full, at(k, i, j)); sum += at(k, i, j); turn += Math.abs(at(k, i, j, 1) - 127); } } assert.ok(rim < 12, `ball ${k} is cut off at its edge: ${rim}`); assert.ok(full > 150 && sum / S / S > 15 && sum / S / S < 130, `ball ${k}: ${full}, ${sum / S / S}`); assert.ok(turn / S / S > 8, 'its lobes look different ways'); }
  let same = 0; for (let i = 0; i < S; i++) if (Math.abs(at(0, i, 64) - at(1, i, 64)) < 4) same++; assert.ok(same < S * 0.7, 'no two alike');
});
test('smoke of tyres: one draw call, and never more of it than one picture is large', () => {
  for (const low of [false, true]) {
    const group = new THREE.Group(), fx = createFx({ group, low }), cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 100); cam.position.set(0, 0, 1.6); cam.updateMatrixWorld(); const mesh = group.children.find((o) => o.geometry.attributes.look), e = cam.projectionMatrix.elements; assert.ok(mesh);
    for (let i = 0; i < 90; i++) { for (let n = 0; n < 4; n++) fx.smoke(3 + Math.random(), Math.random(), 0.1, 0, 0, 0.4, { r: 0.25, grow: 2.3, a: 0.34, T: 2 }); fx.update(1 / 30, cam); const n = mesh.geometry.instanceCount, A = mesh.geometry.attributes.seat.array; let all = 0; for (let k = 0; k < n; k++) all += (e[0] * e[5] * A[k * 4 + 3] ** 2) / Math.max(1.2, Math.hypot(A[k * 4], A[k * 4 + 1], A[k * 4 + 2] - 1.6)) ** 2; assert.ok(all < (low ? 0.4 : 1.15), `${all} pictures`); if (i > 20) assert.ok(n > 0); }
    for (let i = 0; i < 90; i++) fx.update(1 / 30, cam); assert.equal(mesh.visible, false, 'it is gone after a while');
  }
});
test('smoke in a road tunnel is there on a phone too: its ground lies below 0', () => { const m = createBalls({ n: 1, low: true }).mesh.material; assert.match(m.vertexShader, /p\.z<-1\.\?1\.:/); });
test('a pool of balls takes no more than it has', () => { const B = createBalls({ n: 5, low: true }); for (let i = 0; i < 9; i++) B.put(i, 0, 0, 1, 1, 0, 1, 0); B.done(); assert.equal(B.mesh.geometry.instanceCount, 5); B.done(); assert.equal(B.mesh.visible, false); });
test('cars: spray behind wheels only on a wet road and above 20 km/h, vapour only in the cold and never from an electric car', async () => {
  const { createRoadAir, thrown, vapour } = await import('../src/walk/gfx/roadair.js'); assert.equal(thrown(5, 1), 0); assert.equal(thrown(14, 0.2), 0); assert.ok(thrown(12, 1) > thrown(7, 1)); assert.equal(vapour(12), 0); assert.ok(vapour(-4) > vapour(4));
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 100), run = (low, weather, cars) => { const R = createRoadAir({ low, traffic: { cars, extra: [], buses: [] }, view: { weather } }); let most = 0; for (let i = 0; i < 150; i++) { for (const c of cars) { c.x += Math.cos(c.h) * c.v / 30; c.y += Math.sin(c.h) * c.v / 30; } R.update({ t: i / 30, dt: 1 / 30, eye: { x: 0, y: 0, z: 1.6 }, camera: cam }, false); if (R.group.visible) most = Math.max(most, R.group.geometry.instanceCount); } return [most, R]; };
  const at = (v, o = {}) => ({ x: v ? -20 : 8, y: 3, z: 0, h: 0, v, len: 4.7, w: 1.85, t: 2, no: 4, ...o }), wet = { wet: 1, white: 0, temp: 15 }, cold = { wet: 0, white: 0, temp: -2 };
  assert.ok(run(false, wet, [at(12)])[0] > 6); assert.equal(run(false, wet, [at(3)])[0], 0); assert.equal(run(false, { ...wet, wet: 0 }, [at(12)])[0], 0); assert.ok(run(false, cold, [at(0)])[0] > 6); assert.equal(run(false, { ...cold, temp: 14 }, [at(0)])[0], 0); assert.equal(run(false, cold, [at(4)])[0], 0, 'no string of puffs behind a car that drives on'); assert.ok(run(false, cold, [at(1)])[0] > 3, 'one that creeps along still has some'); assert.equal(run(false, cold, [at(0, { z: -5 })])[0], 0, 'none from a tunnel');
  assert.ok(run(false, wet, [at(12, { off: 0.4 })])[0] > 6, 'a car that changes its lane throws spray as well'); assert.equal(run(false, wet, [at(12, { off: true })])[0], 0, 'one that is not drawn throws none');
  const many = Array.from({ length: 40 }, (_, i) => at(12, { x: -30 + i, y: i % 4 })); assert.ok(run(false, wet, many)[0] <= 120); assert.ok(run(true, wet, many)[0] <= 30);
});
