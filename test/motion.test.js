import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as C from '../src/walk/people/capture.js';
import { createMotion, paceWalk, paceRun } from '../src/walk/people/motion.js';
import { N, B, ROW, BODY, turns, use, spot, emit, fk, gait, still, solve, pose, duty, grab, shape, joint, UP } from '../src/walk/people/rig.js';
import { BUILD } from '../src/walk/people/bones.js';

let build = 'm'; const out = new Float32Array(ROW), at = (b, p) => spot(out, b, p, 0, build), both = (f) => { for (build of ['m', 'f']) f(); build = 'm'; }; // where a point of the rest pose is now: everything is asked of both bodies
const world = (s, p) => [s.x + Math.cos(s.heading) * p[0] - Math.sin(s.heading) * p[1], s.y + Math.sin(s.heading) * p[0] + Math.cos(s.heading) * p[1], s.z + p[2]];
const SOLE = () => [1, -1].flatMap((s) => { const g = BODY[build], f = s > 0 ? B.footL : B.footR; return [[f, -g.heel, s * 0.092], [f, g.ball, s * 0.092], [f + 1, g.tip, s * 0.092]]; }); // heel, ball and tip of both shoes
/** Runs script(t, s) for T seconds and measures: how far planted feet slide, how deep they sink, how jerky joints move. */
function play(T, script, { ground = () => 0, fps = 60 } = {}) {
  const m = createMotion({ seed: 0.3, build }), soles = SOLE(), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', ground }, dt = 1 / fps, last = {}, r = { slide: 0, planted: 0, jump: 0, deep: 0, gap: 0, steps: 0, knee: 0, hipLow: 9, hipHigh: 0 }; let on = [false, false], hist = [];
  for (let t = 0; t < T; t += dt) {
    script(t, s, dt); s.x += Math.cos(s.heading) * s.speed * dt; s.y += Math.sin(s.heading) * s.speed * dt; m.update(dt, s, out);
    for (let b = 0; b < N; b++) { const p = at(b), q = last[b]; assert.ok(p.every(Number.isFinite), `joint ${b} at ${t}`); if (q && t > 0.1) r.jump = Math.max(r.jump, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / dt); last[b] = p; }
    m.feet.forEach((f, i) => { const sole = soles.slice(i * 3, i * 3 + 3).map(([b, x, y]) => world(s, at(b, [x, y, 0]))), w = world(s, at(f.leg + 3)), k = `f${i}`; if (f.on && on[i] && last[k]) { let c = 0; for (let j = 1; j < 3; j++) if (sole[j][2] < sole[c][2]) c = j; r.slide += Math.hypot(sole[c][0] - last[k][c][0], sole[c][1] - last[k][c][1]); r.planted += dt; r.off = Math.max(r.off || 0, Math.abs(sole[c][2] - ground(sole[c][0], sole[c][1], s.z)) * (t > 0.3)); } if (f.on && !on[i] && t > 0.1) r.steps++; on[i] = f.on; last[k] = sole; const g = ground(w[0], w[1], s.z); if (f.on) r.gap = Math.max(r.gap, Math.abs(w[2] - g) * (t > 0.3)); r.deep = Math.min(r.deep, w[2] - g); });
    const hip = at(B.pelvis)[2]; r.hipLow = Math.min(r.hipLow, hip); r.hipHigh = Math.max(r.hipHigh, hip); hist.push(hip);
  }
  r.rate = r.planted ? r.slide / r.planted : 0; r.hist = hist; r.m = m; r.s = s; return r;
}
const speed = (s, to, a, dt) => { s.speed += Math.max(-a * dt, Math.min(a * dt, to - s.speed)); s.mode = s.speed > 2.4 ? 'run' : s.speed > 0.2 ? 'walk' : 'idle'; };

/** Everything about moving is asked twice: of the computed movement, which people have until the recordings are here, and of the recorded one. */
const moving = (how) => {
test(how + 'planted feet do not slide: standing, walking, starting, stopping, running', () => both(() => {
  const walk = play(8, (t, s, dt) => speed(s, t > 1 && t < 6 ? 1.5 : 0, 4, dt)); assert.ok(walk.rate < 0.01, `walk slides ${walk.rate.toFixed(3)} m/s`); assert.ok(walk.off < 0.012, `a foot with weight hangs ${walk.off.toFixed(3)} m over the ground`); assert.ok(walk.steps >= 8, `${walk.steps} steps`);
  const run = play(6, (t, s, dt) => speed(s, t > 0.5 && t < 5 ? 4.8 : 0, 6, dt)); assert.ok(run.rate < 0.02, `run slides ${run.rate.toFixed(3)} m/s`);
}));
test(how + 'no part of the body jumps', () => both(() => { const r = play(9, (t, s, dt) => speed(s, t < 1 ? 0 : t < 4 ? 1.5 : t < 6.5 ? 4.8 : 0, 5, dt)); assert.ok(r.jump < 16, `${r.jump.toFixed(1)} m/s`); }));
test(how + 'turning on the spot is done with steps', () => both(() => { const r = play(4, (t, s, dt) => { speed(s, 0, 4, dt); if (t > 1 && t < 2) s.heading += 2.2 * dt; }); assert.ok(r.steps >= 4, `${r.steps} steps`); assert.ok(r.rate < 0.02, `slides ${r.rate.toFixed(3)}`); for (const f of r.m.feet) assert.ok(Math.abs(f.dyaw) < 0.65); }));
test(how + 'stairs: feet meet the steps and the hips rise evenly', () => both(() => {
  const g = (x) => (x < 2 ? 0 : Math.min(10, Math.floor((x - 2) / 0.29) + 1) * 0.17), r = play(7, (t, s, dt) => { speed(s, t > 0.5 ? 0.95 : 0, 4, dt); s.z += (g(s.x) - s.z) * (1 - Math.exp(-12 * dt)); }, { ground: g });
  const level = play(7, (t, s, dt) => speed(s, t > 0.5 ? 1.5 : 0, 4, dt)); // the ball of a foot is off the ground when the heel comes down
  assert.ok(r.gap < level.gap + 0.01, `foot ${r.gap.toFixed(3)} m off the step`); assert.ok(r.deep > -0.1, `foot ${r.deep.toFixed(3)} m inside a step`);
}));
test(how + 'a landing bends the knees and comes back up', () => both(() => { let vz = 0; const r = play(3, (t, s, dt) => { speed(s, 0, 4, dt); if (t > 1 && t - dt <= 1) { vz = 3.5; s.mode = 'jump'; s.air = true; } if (s.air) { s.mode = 'jump'; vz -= 11.5 * dt; s.z += vz * dt; s.vz = vz; if (s.z <= 0) { s.z = 0; s.air = false; } } }); const end = r.hist.at(-1); assert.ok(r.hipLow < end - 0.08, `sinks ${(end - r.hipLow).toFixed(3)}`); assert.ok(Math.abs(end - r.hist[30]) < 0.04); }));
test(how + 'gait looks like people: knees, cadence, time in the air', () => both(() => {
  const ang = (a, b, c) => { const u = [0, 1, 2].map((i) => b[i] - a[i]), w = [0, 1, 2].map((i) => c[i] - b[i]); return (Math.acos(Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / Math.hypot(...u) / Math.hypot(...w))) * 180) / Math.PI; };
  const knees = (kind, size) => Array.from({ length: 40 }, (_, i) => { use(build); const P = gait(kind, i / 40, pose(), { size }); solve(P, out); return ang(at(B.thighL), at(B.shinL), at(B.footL)); }), w = knees('walk', 1);
  assert.ok(w[0] < 14 && Math.max(...w.slice(2, 8)) > 14 && Math.max(...w.slice(2, 8)) < 28, 'the knee gives when the weight comes'); assert.ok(Math.min(...w.slice(10, 16)) < 12, 'and is nearly straight before the heel lifts'); assert.ok(Math.max(...w) > 56 && Math.max(...w) < 72, `swing ${Math.max(...w)}`);
  const r = knees('run', 1.6); assert.ok(r[0] < 26 && Math.max(...r.slice(2, 8)) > 38 && Math.max(...r) > 95, 'running bends more'); assert.ok(duty('walk') > 0.58 && duty('walk') < 0.66 && duty('run') < 0.4);
  for (const [v, pace, a, b] of [[1.0, paceWalk, 90, 110], [1.4, paceWalk, 108, 122], [2.9, paceRun, 160, 176], [5.4, paceRun, 174, 192]]) { const steps = (120 * v) / pace(v); assert.ok(steps > a && steps < b, `${v} m/s: ${steps.toFixed(0)} steps a minute`); }
}));
test(how + 'strafing, walking backwards and turning round at a run: feet keep still, nothing jumps', () => both(() => {
  const go = (vx, vy) => play(5, (t, s, dt) => { const k = t > 0.5 && t < 4 ? 1 : 0; s.x += k * vx * dt; s.y += k * vy * dt; s.go = Math.hypot(vx, vy) * k; }); for (const [x, y] of [[0, 1.2], [0, -1.2], [-1.1, 0], [0.8, 0.8]]) { const r = go(x, y); assert.ok(r.rate < 0.03, `${x},${y} slides ${r.rate.toFixed(3)}`); assert.ok(r.steps > 6); assert.ok(r.jump < 16, `${x},${y}: ${r.jump.toFixed(1)}`); }
}));
test(how + 'hands that hold on stay where they are while the body sways', () => both(() => { const m = createMotion({ seed: 0.7, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: '', style: 'hold', slide: [0, 0] }; let a = null, far = 0, hip = [9, -9]; for (let t = 0; t < 8; t += 1 / 60) { s.slide[0] = 2 * Math.sin(t * 1.7); s.slide[1] = 1.5 * Math.sin(t); m.update(1 / 60, s, out); if (t < 1.5) continue; const h = at(B.handR); a ||= h; far = Math.max(far, Math.hypot(h[0] - a[0], h[1] - a[1], h[2] - a[2])); hip = [Math.min(hip[0], at(B.pelvis)[0]), Math.max(hip[1], at(B.pelvis)[0])]; } assert.ok(far < 0.025, `the hand moves ${far.toFixed(3)} m`); assert.ok(hip[1] - hip[0] > 0.05, 'the hips do sway'); }));
};
moving('computed: ');
test('the recordings open: every clip for its body, no turn that is not one', () => {
  for (const f of ['moves.bin', 'moves2.bin']) { const b = zlib.gunzipSync(fs.readFileSync(new URL(`../public/data/walk/people/${f}`, import.meta.url))); assert.ok(C.take(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) > 50); }
  const Q = turns(), M = new Float32Array(6); for (const b of ['m', 'f']) for (const n of C.names(b)) { const c = C.clip(n, b); assert.equal(c.b, b); for (const u of [0, 0.37, 0.99]) { c.at(u, Q, M); for (let i = 0; i < N; i++) { const l = Math.hypot(Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]); assert.ok(Math.abs(l - 1) < 1e-3, `${n}: bone ${i} has length ${l}`); } } }
});
moving('recorded: ');
test('a pose does not remember the one before it: the crowd is drawn from rows that are made one after the other', async () => {
  const { KINDS } = await import('../src/walk/people/moves.js'), used = pose(), a = new Float32Array(ROW), b = new Float32Array(ROW); for (let round = 0; round < 2; round++) for (const [k, , f, whole] of KINDS) for (const t of [0.1, 0.6]) { const fresh = pose(); if (whole) { f(t, used, a, 0); f(t, fresh, b, 0); } else { f(t, used); solve(used, a); f(t, fresh); solve(fresh, b); } let d = 0; for (let i = 0; i < N * 12; i++) d = Math.max(d, Math.abs(a[i] - b[i])); assert.ok(d < 1e-6, `${k}: ${d}`); }
});
test('rows are made for the pose the meshes are stored in: the rest pose gives T(O) Ct T(-J)', () => both(() => {
  const { J, O, C } = BUILD[build]; fk(pose(), build); emit(out); let far = 0; for (let b = 0; b < N; b++) for (let i = 0; i < 3; i++) { let t = O[b * 3 + i]; for (let q = 0; q < 3; q++) { const c = C[b * 9 + q * 3 + i]; t -= c * J[b * 3 + q]; far = Math.max(far, Math.abs(out[b * 12 + i * 4 + q] - c)); } far = Math.max(far, Math.abs(out[b * 12 + i * 4 + 3] - t)); } assert.ok(far < 1e-5, `off by ${far}`);
  for (const [b, x] of [[B.toeL, 0], [B.footL, BODY[build].ank]]) assert.ok(Math.abs(at(b)[2] - x) < 1e-3);
}));
test('hands reach their goals, shoulders and collar bones help, fingers close', () => both(() => {
  use(build); for (const [x, y, z] of [[0.42, -0.1, 1.3], [0.1, -0.2, 1.88], [0.36, -0.05, 1.1], [0.05, -0.3, 0.95]]) { const P = still(0); grab(P, -1, x, y, z); solve(P, out, 0, true, build); const h = at(B.handR); assert.ok(Math.hypot(h[0] - x, h[1] - y, h[2] - z) < 0.012, `${build} ${x},${y},${z}: ${h.map((v) => v.toFixed(3))}`); }
  const high = still(0); grab(high, -1, 0.1, -0.2, 1.88); solve(high, out, 0, true, build); const up = at(B.armR)[2]; solve(still(0), out, 0, true, build); assert.ok(up > at(B.armR)[2] + 0.025, 'the shoulder rises with the arm');
  const tip = (P) => { solve(P, out, 0, true, build); const a = at(B.fingL + 8), b = at(B.handL); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }, open = pose(), fist = pose(); fist[N * 3 + 3] = 1; const o = tip(open), f = tip(fist); assert.ok(f < o * 0.62, `the middle finger folds: ${o.toFixed(3)} to ${f.toFixed(3)}`);
  const point = shape(pose(), 1, 'point'); solve(point, out, 0, true, build); const i = at(B.fingL + 5), m = at(B.fingL + 8), w = at(B.handL); assert.ok(Math.hypot(i[0] - w[0], i[1] - w[1], i[2] - w[2]) > Math.hypot(m[0] - w[0], m[1] - w[1], m[2] - w[2]) + 0.05, 'pointing: only the index finger stays out');
}));
