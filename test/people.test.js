// People: their bodies are whole and stay within the budget, everybody gets a face of their own, eyes, lids and hands live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { build, MAT } from '../src/walk/people/shape.js';
import { crowd, colours, faceOf, ALL, YOU } from '../src/walk/people/cast.js';
import { createMotion } from '../src/walk/people/motion.js';
import { face, lids, EYE } from '../src/walk/people/head.js';
import * as R from '../src/walk/people/rig.js';

const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const NEAR = { body: 0.017, fine: 0.0068, hair: 3 }, FAR = { body: 0.05, fine: 0.028 };

function whole(m, name) {
  const n = m.pos.length / 3; assert.ok(m.pos.every(Number.isFinite), `${name}: places`); let top = -9, low = 9; for (let i = 2; i < m.pos.length; i += 3) { top = Math.max(top, m.pos[i]); low = Math.min(low, m.pos[i]); } assert.ok(low > -0.03 && low < 0.02, `${name} stands at ${low}`); assert.ok(top > 1.74 && top < 1.95, `${name} is ${top} m tall`);
  let most = 0; for (const i of m.idx) most = Math.max(most, i); assert.ok(most < n, `${name}: corners`); for (const [k, w] of [['nor', 3], ['mat', 1], ['ao', 1], ['shell', 1], ['hair', 4], ['tan', 4], ['bones', 4], ['weights', 4]]) assert.equal(m[k].length, n * w, `${name}: ${k}`);
  for (let i = 0; i < n; i++) { const s = m.weights[i * 4] + m.weights[i * 4 + 1] + m.weights[i * 4 + 2] + m.weights[i * 4 + 3]; if (Math.abs(s - 255) > 3) assert.fail(`${name}: corner ${i} hangs on its bones with ${s}`); }
}
test('every look is one whole body and stays cheap far away', () => { for (const l of ALL()) { const m = build(l, FAR); whole(m, `${l.top} ${l.hair || l.hat}`); assert.ok(m.idx.length / 3 < 6000, `${m.idx.length / 3} triangles`); } });
test('close up there are eyeballs, strands of hair and lashes, within the budget', () => {
  for (const l of [ALL()[0], ALL().find((q) => q.hair === 'braids'), ALL().find((q) => q.hat === 'hijab')]) { const m = build(l, NEAR), t = m.idx.length / 3, count = (f) => m.mat.reduce((s, v, i) => s + f(v, i), 0); whole(m, l.hair || l.hat); assert.ok(t > 40000 && t < 105000, `${t} triangles`); assert.ok(count((v) => v === MAT.eye) > 100, 'eyeballs'); if (l.hair) assert.ok(count((v, i) => v === MAT.hair && m.hair[i * 4 + 3] > 0) > 2000, 'strands'); }
});
test('the lids lie on the ball of the eye and close', () => {
  for (const F of [false, true]) { const f = face(F); for (let y = 24; y < 42; y += 3) { const [up, lo] = lids(y); assert.ok(up > lo + 3, `open at ${y}`); assert.ok(f(EYE.x + 20, y, 0) > 0, 'air in front'); } assert.ok(f(0, 0, 0) < -40, 'inside the skull'); assert.ok(f(200, 0, 0) > 50); }
});
test('ten looks for every month, the first six already mixed, cuts fit the people', () => {
  for (let m = 0; m < 12; m++) for (let k = 0; k < 6; k++) { const L = crowd(m, rng(k * 77 + 5)); assert.equal(L.length, 10); const six = L.slice(0, 6); assert.ok(six.some((l) => l.female) && six.some((l) => !l.female)); assert.ok(new Set(six.map((l) => l.hair || l.hat)).size >= 5); }
  const r = rng(4242), tones = new Set(), faces = new Set(); for (const l of ALL()) for (let k = 0; k < 12; k++) { const c = colours(l, r); assert.equal(c.length, 8); assert.equal(c.face.length, 20); assert.ok(c.face.every(Number.isFinite)); for (const [col] of c) assert.match(col, /^#[0-9a-f]{6}$/); tones.add(c[0][0]); faces.add(c.face.map((v) => v.toFixed(1)).join()); if (l.female) assert.equal(c.face[10], 0, 'no beard'); if (l.skin) assert.ok(c.face[10] >= 0); }
  assert.equal(tones.size, 8, 'all tones of skin'); assert.ok(faces.size > ALL().length * 11, 'nobody twice'); for (const y of YOU) assert.equal(y.cols.face.length, 20); assert.equal(faceOf(YOU[0].look, 2, r).length, 20);
});
test('eyes jump, lids fall, hands close with effort', () => {
  const N = R.N * 12, out = new Float32Array(N + 8), go = (T, s, seen) => { const m = createMotion({ seed: 1.7 }), q = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: '', ground: () => 0, ...s }; for (let t = 0; t < T; t += 1 / 60) { q.x += q.speed / 60; m.update(1 / 60, q, out); seen?.(t); } return [...out.slice(N)]; };
  let shut = 0, left = 0, right = 0; const idle = go(40, {}, () => { shut = Math.max(shut, out[N]); left = Math.max(left, out[N + 1]); right = Math.min(right, out[N + 1]); assert.ok(out[N] >= 0 && out[N] <= 1 && Math.abs(out[N + 1]) <= 0.51 && Math.abs(out[N + 2]) <= 0.4 && out[N + 3] >= -0.3 && out[N + 3] <= 1); for (const k of [4, 5]) assert.ok(out[N + k] > -0.1 && out[N + k] < 1.1); });
  assert.ok(shut > 0.8, 'blinks'); assert.ok(left > 0.08 && right < -0.08, 'looks around'); const run = go(3, { speed: 4.5 }); assert.ok(run[4] > idle[4] + 0.2, 'fists when running'); const look = []; go(0.25, {}); const m = createMotion({ seed: 0.2 }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: '', ground: () => 0, look: 0 }; for (let t = 0; t < 2; t += 1 / 60) m.update(1 / 60, s, out); s.look = 0.9; for (let k = 0; k < 6; k++) { m.update(1 / 60, s, out); look.push(out[N + 1]); } assert.ok(look.at(-1) > 0.3, 'the eyes are there before the head');
  const short = new Float32Array(N); createMotion({}).update(1 / 60, { x: 0, y: 0, z: 0, heading: 0, speed: 1, mode: '' }, short); assert.ok(short.every(Number.isFinite), 'works without the two extra texels');
});
test('arms swing against the legs, elbows bend forward only, hands stay clear of the body', () => {
  const J = [0, 0, 0], at = (b) => { R.joint(b, J); return [...J]; }; for (const [kind, reach] of [['walk', 0.2], ['run', 0.3]]) { let far = 0; for (let i = 0; i < 32; i++) { const P = R.gait(kind, i / 32); R.fk(P); const hand = at(R.B.handL), foot = at(R.B.footL), other = at(R.B.handR), e = P[R.B.foreL * 3 + 1]; assert.ok(e < 0, 'elbow'); assert.ok(hand[1] > 0.09 && other[1] < -0.09, `${kind}: hand at ${hand[1].toFixed(2)}`); far = Math.max(far, Math.abs(hand[0] - other[0])); if (Math.abs(foot[0]) > 0.25 && kind === 'walk') assert.ok(foot[0] * (hand[0] - 0.05) < 0.02, 'arm and leg of one side go opposite ways'); } assert.ok(far > reach, `${kind}: ${far}`); }
  const P = R.still(3, R.pose()); assert.equal(P.length, R.N * 3 + 5);
});
