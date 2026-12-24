// People as people: how they fall and get up, what they say and to whom, the way they show, the fight, and what must never happen to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/walk/people/rig.js';
import { createTumble, UP, key } from '../src/walk/play/folk/tumble.js';

const flat = { height: () => 0.15 }, bones = (P = R.still(0)) => { const b = new Float32Array(R.N * 12 + 8); R.solve(P, b); return b; };
/** Where every joint of a figure is, in metres on the map. */
const joints = (t, b, h = 1) => { const c = Math.cos(t.heading), s = Math.sin(t.heading), out = []; for (let i = 0; i < R.N; i++) { const j = R.JOINT[i], m = i * 12, l = [0, 1, 2].map((a) => (b[m + a * 4] * j[0] + b[m + a * 4 + 1] * j[1] + b[m + a * 4 + 2] * j[2] + b[m + a * 4 + 3]) * h); out.push([t.x + c * l[0] - s * l[1], t.y + s * l[0] + c * l[1], t.z + l[2]]); } return out; };
function drop({ h = 1, push = {}, world = flat, dt = 1 / 60, P, sec = 9, each, box }) { const b = bones(P), t = createTumble({ h }), w = { ...world, box }; t.go(b, 0, { x: 0, y: 0, z: 0.15, heading: 0 }, push); let T = 0; for (; T < sec && t.state !== 'done'; T += dt) { t.update(dt, w, b, 0); if (box) { box.x += Math.cos(box.h) * box.v * dt; box.v = Math.max(0, box.v - 6 * dt); } each?.(t, b, T); } return { t, b, T }; }

test('a fall: down within a second and a half, never through the ground, never up in the air, and on the feet again', () => {
  for (const [name, push, P] of [['shoved', { kx: -2.6, high: 0.9 }], ['tripped', { vx: 2.5, kx: 1.6, high: 0.95 }, R.gait('walk', 0.2)], ['running', { vx: 5, kx: 1.6, high: 0.95 }, R.gait('run', 0.4)], ['from the side', { ky: 4, high: 0.4, up: 0.5, spin: 1 }], ['turned round', { kx: -1.7, ky: 1, high: 1, spin: 2 }]]) for (const dt of [1 / 60, 1 / 20]) {
    let high = 0, low = 9, down = 0; const { t, T } = drop({ push, P: P && Float64Array.from(P), dt, each: (t, b, T) => { for (const j of joints(t, b)) { assert.ok(j.every(Number.isFinite), name); high = Math.max(high, j[2]); low = Math.min(low, j[2]); } if (!down && t.state !== 'fall') down = T; } });
    assert.equal(t.state, 'done', `${name} is on the feet again`); assert.ok(high < 2.05, `${name}: ${high.toFixed(2)} m high`); assert.ok(low > 0.02, `${name}: ${low.toFixed(2)} m low`); assert.ok(down > 0.4 && down < 5.2, `${name}: at rest after ${down.toFixed(2)} s`); assert.ok(T < 11); assert.ok(Math.hypot(t.x, t.y) < 6);
  }
});
test('a body stays a body: no bone longer or shorter while it falls and gets up', () => {
  const rest = R.JOINT, len = (a, i) => Math.hypot(...[0, 1, 2].map((k) => a[i][k] - a[R.PARENT[i]][k])); drop({ push: { kx: 3, ky: 2, high: 0.3, up: 1.5 }, h: 0.95, each: (t, b) => { const J = joints(t, b, 0.95); for (let i = 1; i < R.N; i++) if (R.PARENT[i] >= 0) assert.ok(Math.abs(len(J, i) - len(rest, i) * 0.95) < 0.03, `bone ${i}: ${len(J, i)} for ${len(rest, i) * 0.95}`); } });
});
test('hit by a car: thrown the way it goes, over the hood when it is quick', () => {
  const box = { x: -3, y: 0.2, h: 0, len: 4.7, w: 1.9, v: 8 }; let top = 0; const { t } = drop({ box, push: { kx: 4, high: 0.2, up: 1 }, each: (t) => (top = Math.max(top, t.X[2])) }); assert.ok(t.x > 2 && t.x < 12, `${t.x}`); assert.ok(Math.abs(t.y) < 3); assert.ok(top > 1.1, 'the hips are on the hood'); assert.equal(t.state, 'done');
});
test('a wall stops him', () => { const { t } = drop({ push: { vx: 4, kx: 2.6, high: 0.95 }, P: R.gait('run', 0.2), world: { ...flat, collide: (q, r) => { if (q[0] > 1.2 - r) q[0] = 1.2 - r; } } }); assert.ok(t.x < 1.25, `${t.x}`); assert.equal(t.state, 'done'); });
test('sitting down on the kerb and hiding under the arms: he stays there until he is told to get up', () => {
  for (const [down, up] of [['kerb', 'rise'], ['duck', 'unduck'], ['sit', 'rise']]) { const b = bones(), t = createTumble({}); t.begin(b, 0, { x: 5, y: 5, z: 0.15, heading: 1 }, down); for (let i = 0; i < 200; i++) t.update(1 / 60, flat, b, 0); assert.equal(t.state, 'hold'); assert.ok(joints(t, b)[1][2] < 0.75, `the hips are low: ${joints(t, b)[1][2]}`); assert.ok(Math.hypot(t.x - 5, t.y - 5) < 0.7); t.play(up); for (let i = 0; i < 200; i++) t.update(1 / 60, flat, b, 0); assert.equal(t.state, 'done'); assert.ok(joints(t, b)[1][2] > 0.95); }
  for (const l of Object.values(UP)) for (const [k] of l) assert.ok(key(k).q.every(Number.isFinite));
});
