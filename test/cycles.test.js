// Riders fit their bicycles: feet on the pedals through the whole turn, hands on the grips, hips on the saddle; the models hold together.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/walk/people/rig.js';
import { frame, wheel, crank, pedal, helmet, KIND } from '../src/walk/cycles.js';

const { BIKE, B } = R, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a.toFixed(3)} not ${b.toFixed(3)}`);
test('a rider keeps feet, hands and hips where the bicycle has them', () => {
  const P = R.pose(), out = new Float32Array(R.N * 12);
  for (let i = 0; i < 32; i++) {
    const w = (i / 32) * Math.PI * 2, up = R.ride(i / 32, P, out); assert.ok(out.every(Number.isFinite));
    for (const [leg, s, q] of [[B.thighL, 1, w], [B.thighR, -1, w + Math.PI]]) { const a = R.joint(leg + 2), t = R.joint(leg + 3), x = BIKE.crank[0] + Math.sin(q) * BIKE.crank[2], z = BIKE.crank[1] + Math.cos(q) * BIKE.crank[2]; near(t[0], x, 0.05, 'ball of the foot along the bike'); assert.ok(t[2] + up > z - 0.01 && t[2] + up < z + 0.09, `ball of the foot ${(t[2] + up - z).toFixed(3)} above the pedal`); near(a[1], s * BIKE.pedal, 0.01, 'foot beside the crank'); assert.ok(a[2] + up > 0.1, 'ankle over the ground'); }
    for (const [arm, s] of [[B.armL, 1], [B.armR, -1]]) { const h = R.joint(arm + 2); assert.ok(Math.hypot(h[0] - BIKE.grip[0], h[1] - s * BIKE.grip[1], h[2] + up - BIKE.grip[2]) < 0.13, `wrist ${h.map((v) => v.toFixed(2))} by the grip`); }
    near(R.joint(B.pelvis)[2] + up, BIKE.seat[1] + 0.085, 0.03, 'hips over the saddle');
  }
  const up = R.ride(0.75, P, out, 0, true), a = R.joint(B.footL); assert.ok(a[2] + up < 0.16 && a[1] > 0.28, `left foot down: ${a.map((v) => v.toFixed(2))} + ${up}`);
});
test('bicycles stand on the ground and get cheaper with distance', () => {
  for (const t of [0, 1, 2]) { const n = [0, 1].map((l) => { const f = frame(l, t), w = wheel(l, t); for (const g of [f, w]) for (const k of ['position', 'normal']) assert.ok(g.attributes[k].array.every(Number.isFinite), k); w.computeBoundingBox(); f.computeBoundingBox(); near(w.boundingBox.max.z, KIND[t][2], 0.012, 'wheel radius'); assert.ok(f.boundingBox.min.z > 0.1 && f.boundingBox.max.z < 1.45); return (f.index.count + 2 * w.index.count) / 3; }); assert.ok(n[0] < 7000 && n[1] < n[0] * 0.6, `${t}: ${n}`); }
  for (const g of [crank(0), crank(1), pedal(), helmet(0), helmet(1)]) assert.ok(g.attributes.position.array.every(Number.isFinite));
});
