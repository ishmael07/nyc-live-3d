import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotion } from '../src/walk/people/motion.js';
import { N, B, JOINT } from '../src/walk/people/rig.js';

const out = new Float32Array(N * 12), at = (b, p = JOINT[b]) => [0, 1, 2].map((i) => out[b * 12 + i * 4] * p[0] + out[b * 12 + i * 4 + 1] * p[1] + out[b * 12 + i * 4 + 2] * p[2] + out[b * 12 + i * 4 + 3]);
const world = (s, p) => [s.x + Math.cos(s.heading) * p[0] - Math.sin(s.heading) * p[1], s.y + Math.sin(s.heading) * p[0] + Math.cos(s.heading) * p[1], s.z + p[2]];
/** Runs script(t, s) for T seconds and measures: how far planted feet slide, how deep they sink, how jerky joints move. */
function play(T, script, { ground = () => 0, fps = 60 } = {}) {
  const m = createMotion({ seed: 0.3 }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', ground }, dt = 1 / fps, last = {}, r = { slide: 0, planted: 0, jump: 0, deep: 0, gap: 0, steps: 0, knee: 0, hipLow: 9, hipHigh: 0 }; let on = [false, false], hist = [];
  for (let t = 0; t < T; t += dt) {
    script(t, s, dt); s.x += Math.cos(s.heading) * s.speed * dt; s.y += Math.sin(s.heading) * s.speed * dt; m.update(dt, s, out);
    for (let b = 0; b < N; b++) { const p = at(b), q = last[b]; assert.ok(p.every(Number.isFinite), `joint ${b} at ${t}`); if (q && t > 0.1) r.jump = Math.max(r.jump, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / dt); last[b] = p; }
    m.feet.forEach((f, i) => { const w = world(s, at(f.leg + 3)), k = `f${i}`; if (f.on && on[i] && last[k]) { r.slide += Math.hypot(w[0] - last[k][0], w[1] - last[k][1]); r.planted += dt; } if (f.on && !on[i] && t > 0.1) r.steps++; on[i] = f.on; last[k] = w; const g = ground(w[0], w[1], s.z); if (f.on) r.gap = Math.max(r.gap, Math.abs(w[2] - 0.03 - g) * (t > 0.3)); r.deep = Math.min(r.deep, w[2] - 0.03 - g); });
    const hip = at(B.pelvis)[2]; r.hipLow = Math.min(r.hipLow, hip); r.hipHigh = Math.max(r.hipHigh, hip); hist.push(hip);
  }
  r.rate = r.planted ? r.slide / r.planted : 0; r.hist = hist; r.m = m; r.s = s; return r;
}
const speed = (s, to, a, dt) => { s.speed += Math.max(-a * dt, Math.min(a * dt, to - s.speed)); s.mode = s.speed > 2.4 ? 'run' : s.speed > 0.2 ? 'walk' : 'idle'; };

test('planted feet do not slide: standing, walking, starting, stopping, running', () => {
  const walk = play(8, (t, s, dt) => speed(s, t > 1 && t < 6 ? 1.5 : 0, 4, dt)); assert.ok(walk.rate < 0.02, `walk slides ${walk.rate.toFixed(3)} m/s`); assert.ok(walk.steps >= 8, `${walk.steps} steps`);
  const run = play(6, (t, s, dt) => speed(s, t > 0.5 && t < 5 ? 4.8 : 0, 6, dt)); assert.ok(run.rate < 0.08, `run slides ${run.rate.toFixed(3)} m/s`);
});
test('no part of the body jumps', () => { const r = play(9, (t, s, dt) => speed(s, t < 1 ? 0 : t < 4 ? 1.5 : t < 6.5 ? 4.8 : 0, 5, dt)); assert.ok(r.jump < 16, `${r.jump.toFixed(1)} m/s`); });
test('turning on the spot is done with steps', () => { const r = play(4, (t, s, dt) => { speed(s, 0, 4, dt); if (t > 1 && t < 2) s.heading += 2.2 * dt; }); assert.ok(r.steps >= 4, `${r.steps} steps`); assert.ok(r.rate < 0.02, `slides ${r.rate.toFixed(3)}`); for (const f of r.m.feet) assert.ok(Math.abs(f.dyaw) < 0.65); });
test('stairs: feet meet the steps and the hips rise evenly', () => {
  const g = (x) => (x < 2 ? 0 : Math.min(10, Math.floor((x - 2) / 0.29) + 1) * 0.17), r = play(7, (t, s, dt) => { speed(s, t > 0.5 ? 0.95 : 0, 4, dt); s.z += (g(s.x) - s.z) * (1 - Math.exp(-12 * dt)); }, { ground: g });
  const level = play(7, (t, s, dt) => speed(s, t > 0.5 ? 1.5 : 0, 4, dt)); // the ball of a foot is off the ground when the heel comes down
  assert.ok(r.gap < level.gap + 0.01, `foot ${r.gap.toFixed(3)} m off the step`); assert.ok(r.deep > -0.1, `foot ${r.deep.toFixed(3)} m inside a step`);
});
test('a landing bends the knees and comes back up', () => { let vz = 0; const r = play(3, (t, s, dt) => { speed(s, 0, 4, dt); if (t > 1 && t - dt <= 1) { vz = 3.5; s.mode = 'jump'; s.air = true; } if (s.air) { s.mode = 'jump'; vz -= 11.5 * dt; s.z += vz * dt; s.vz = vz; if (s.z <= 0) { s.z = 0; s.air = false; } } }); const end = r.hist.at(-1); assert.ok(r.hipLow < end - 0.08, `sinks ${(end - r.hipLow).toFixed(3)}`); assert.ok(Math.abs(end - r.hist[30]) < 0.04); });
