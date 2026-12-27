// Lamps of the cars close by: whose light counts, how far it reaches, that nothing jumps, and that the far ones keep their light on the road.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { clearAhead, best, createBeams, lampsOf, warm, BRAKE, TAIL } from '../src/walk/gfx/beams.js';
import { NIGHT, whoStands } from '../src/walk/gfx/lamplight.js';
import { createLamps, frontOf } from '../src/walk/lamps.js';
import { readFileSync } from 'node:fs';
import { GLOW } from '../src/walk/gfx/passes.js';

const car = (x, y, h, o = {}) => ({ x, y, h, z: 0, t: 0, v: 8, brake: 0, id: 1, len: 4.9, w: 1.84, ...o }), ROW = [2.33, 0.66, 0.66, -2.44, 0.7, 0.88];
test('the light of a car ends at the next one in its way, not at one beside it or behind it', () => {
  const a = car(0, 0, 0); assert.equal(clearAhead(a, 2.33, [a, car(20, 3.4, 0), car(-9, 0, 0)]), 99); assert.ok(Math.abs(clearAhead(a, 2.33, [a, car(20, 0.4, 0), car(30, 0, 0)]) - (20 - 2.45 - 2.33)) < 0.01); assert.ok(Math.abs(clearAhead(a, 2.33, [car(12, 0, Math.PI / 2)]) - (12 - 0.92 - 2.33)) < 0.01, 'one that stands across'); assert.equal(clearAhead(a, 2.33, [car(12, 0, 0, { gone: true })]), 99);
});
test('the best of a list come first', () => { const L = [3, 9, 1, 7, 5].map((v) => [v, `${v}`]); assert.equal(best(L, 5, 3), 3); assert.deepEqual(L.slice(0, 3).map((q) => q[0]), [9, 7, 5]); assert.equal(best(L, 2, 3), 2); });
test('the nearest cars shine on everything, the others on the road; parked ones do not, a braking one turns red, and all of it goes out by day', () => {
  const lamps = createLamps({ low: false }), cars = [car(6, 2, 0), car(16, 2, 0, { brake: 1, off: -1.2 /* changes lanes */ }), car(5, -2, Math.PI, { stay: 9 })]; for (let i = 0; i < 12; i++) cars.push(car(30 + i * 9, 2, 0, { id: i + 2 })); lamps.add('s', [frontOf({ x: 0, y: 9, tx: 1, ty: 0, w: 7, h: 4, seed: 0.3 })]); let t = 1000; const real = performance.now; performance.now = () => t;
  const walk = { me: { x: 0, y: 6, z: 0.15 }, lamps, traffic: { group: new THREE.Group(), cars, buses: [{ x: 12, y: -2, h: 0, v: 5, len: 12.6, w: 2.7 }] }, people: { walkers: { list: [{ x: 1.5, y: 7.6, z: 0.15 }, { x: 60, y: 7.6, z: 0.15 }], still: [], crossing: [{ x: 14, y: 2.2, z: 0 }] } } }, B = createBeams({ walk, low: false, rowOf: () => ROW }), camera = new THREE.PerspectiveCamera(); camera.position.set(-4, 4, 1.7); const run = (n, dark = 1) => { for (let i = 0; i < n; i++) { t += 33; lamps.update(0, 5, 1.5); B.update({ dt: 0.033, camera }, 1, 0, dark); } };
  try { run(1); assert.ok(NIGHT.uCa.value[0].w < 0.4, 'comes in softly'); run(90); } finally { performance.now = real; } const N = NIGHT.uFrN.value; assert.equal(N.z, 6); assert.equal(N.y, 2, 'you and the one who walks past the window'); assert.ok(N.x >= 2 && NIGHT.uFr.value.some((v) => v.w % 2 === 1), 'the lit side of the bus'); assert.equal(NIGHT.uFr.value.find((v) => v.x === 0 && v.y === 9).w, 6, 'both of them stand before the shop'); NIGHT.uPp.value[1].set(0, 40, 0.25, 1.72); whoStands(); whoStands(); assert.equal(NIGHT.uFr.value.find((v) => v.x === 0 && v.y === 9).w, 2, 'one has gone across the street'); assert.ok(!B.cars.some((s) => s.o === cars[2]), 'who unloads has no beam');
  const at = B.cars.filter((s) => s.o).findIndex((s) => s.o === cars[1]), one = B.cars.filter((s) => s.o).findIndex((s) => s.o === cars[0]); assert.ok(Math.abs(NIGHT.uCc.value[at].y - BRAKE) < 1 && Math.abs(NIGHT.uCc.value[one].y - TAIL) < 0.3); const O = NIGHT.uCd.value[one]; assert.ok(Math.abs(O.z - 5.67) < 0.01 && O.y > 0.03, 'somebody crosses in its light'); assert.ok(B.mesh.geometry.instanceCount >= 7 && B.mesh.visible);
  run(2, 0); assert.equal(N.y + N.z, 0); assert.ok(!B.mesh.visible); B.dispose(); lamps.dispose(); assert.equal([1, 2, 3, 4, 5].filter((id) => warm({ id })).length, 2);
});
test('the lamps of a real model come from its table', () => {
  const L = lampsOf({ size: [5, 1.9, 1.5], plates: [[[2.5, 0, 0.5], 0], [[-2.45, 0, 0.6], 0]], boxes: { head: [0.62, 1.0, 0.63, 1.02], tail: [0.42, 0.8, 0.6, 0.92] } }); [2.38, 0.81, 0.825, -2.33, 0.61, 0.76].forEach((v, i) => assert.ok(Math.abs(L[i] - v) < 1e-9, `${i}: ${L[i]}`)); assert.equal(lampsOf({ size: [5, 2, 1] }), null); assert.equal(lampsOf(null), null);
});
test('light in the fog hangs at the lamp on a hill as well, and none of it stands in a road tunnel', () => {
  const G = GLOW.replace(/\/\/[^\n]*/g, ''), view = readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'); for (const [p, z] of [['p', 'uLz'], ['a', 'uCz']]) assert.ok(G.includes(`vec3 o=${p}.xyz-uEyeW; o.z+=${z}[i];`), `${z}: how much higher the ground lies there`);
  assert.ok(!/-uEyeW\.z\/v\.z/.test(G), 'a street that falls away goes on below the ground under the eye'); assert.match(view, /u\.uLz\.value\[i\] = i < W\.uLn\.value \? on \* \(hills\.h\(p\.x, p\.y\) - h0\)/); assert.match(view, /const haze = [^;]*\(1 - eyeDepth\(api\.tube, cam\.position\)\)/);
});
