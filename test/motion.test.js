import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as C from '../src/walk/people/capture.js';
import { createMotion, paceWalk, paceRun } from '../src/walk/people/motion.js';
import { createFace, say, track } from '../src/walk/people/face.js';
import { N, B, ROW, BODY, turns, use, spot, emit, fk, gait, still, solve, pose, duty, grab, shape, joint, loose, UP } from '../src/walk/people/rig.js';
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
/** The largest turn of a joint of the legs from one row to the next, in degrees, and which joint it was. */
const legs = (a, b) => { let far = 0, at = 0; for (let j = B.thighL; j <= B.toeR; j++) { const p = j === B.thighL || j === B.thighR ? 0 : j - 1; let q = 0; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { let u = 0, w = 0; for (let l = 0; l < 3; l++) { u += a[p * 12 + l * 4 + i] * a[j * 12 + l * 4 + k]; w += b[p * 12 + l * 4 + i] * b[j * 12 + l * 4 + k]; } q += u * w; } const d = (Math.acos(Math.max(-1, Math.min(1, (q - 1) / 2))) * 180) / Math.PI; if (d > far) { far = d; at = j; } } return [far, at]; };

/** Everything about moving is asked twice: of the computed movement, which people have until the recordings are here, and of the recorded one. */
const moving = (how) => {
test('an arm that holds something has its elbow beside the ribs, not in them', async () => {
  const R = await import('../src/walk/people/rig.js'), M = await import('../src/walk/people/moves.js'), { B } = R, out = new Float32Array(R.ROW), q = [0, 0, 0], both = ['photo', 'warm', 'pockets'], one = { warm: (P) => M.warm(P, 0.12), photo: (P) => M.photo(P), cup: (P) => M.cup(P), umbrella: (P) => M.umbrella(P), guitar: (P) => M.guitar(P, 1), pockets: (P) => R.pockets(P), bag: (P) => R.bag(P), hold: (P) => R.hold(P) };
  try { for (const b of ['m', 'f']) for (const n in one) { R.use(b); R.solve(one[n](R.still(0)), out, 0, true, b); for (const s of both.includes(n) ? [-1, 1] : [-1]) { R.joint(s > 0 ? B.foreL : B.foreR, q); assert.ok((q[0] / 0.13) ** 2 + (q[1] / 0.15) ** 2 > 1 && q[1] * s > 0.05, `${n}, ${b}: the elbow at ${q.map((v) => v.toFixed(2))}`); } } } finally { R.use('m'); }
});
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
const records = () => { if (!C.recorded.have) for (const f of ['moves.bin', 'moves2.bin']) { const b = zlib.gunzipSync(fs.readFileSync(new URL(`../public/data/walk/people/${f}`, import.meta.url))); assert.ok(C.take(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) > 50); } };
test('the recordings open: every clip for its body, no turn that is not one', () => {
  records();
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
// ---- the table the crowd is drawn from (createPoses in moves.js), made of the recordings opened above
const { createPoses, KINDS, HAS_PHONE, ARMS } = await import('../src/walk/people/moves.js'), tables = {}; const table = (low) => (tables[low] ||= (() => { const t = createPoses({ low }); let n = 0; while (t.left && n++ < 1e5) t.step(50); return t; })());
const each = (t, f) => { for (const k in t.T) for (const b of ['m', 'f']) for (let v = 0; v < t.T[k].many; v++) f(k, b, v, t.T[k].at + (b === 'f' ? t.rows / 2 : 0) + v * t.T[k].n, t.T[k]); }, turn = (D, a, b, k) => { let s = 0; for (let i = 0; i < 12; i += 4) for (let j = 0; j < 3; j++) s += D[a * ROW + k * 12 + i + j] * D[b * ROW + k * 12 + i + j]; return Math.acos(Math.min(1, Math.max(-1, (s - 1) / 2))) * 57.3; };
test('the table: every motion for both bodies, small enough, made in small steps', () => {
  for (const [low, most] of [[false, 12e6], [true, 5e6]]) { const t = table(low); assert.ok(t.data.length * 4 <= most, `${(t.data.length * 4 / 1e6).toFixed(2)} MB`); assert.ok(t.data.every(Number.isFinite)); assert.equal(t.left, 0); assert.equal(t.data.length / ROW - t.rows, low ? 5 : 16, 'rows for those who are worked out in every frame'); for (const [k] of KINDS) assert.ok(t.T[k].n > 0, k); assert.ok(t.fresh.length > 0 && t.fresh.every(([a, n]) => n > 0 && a + n <= t.rows)); }
  for (const k of ['walk', 'stroll', 'text', 'pocket', 'bag', 'run', 'stand', 'read', 'cold', 'hold', 'sit', 'talk', 'listen', 'work', 'sitread', 'ride', 'foot', 'photo', 'push', 'leash', 'umbrella', 'shelter', 'cup', 'cupstand', 'shop', 'shopstand', 'shuffle', 'hurry', 'smoke', 'hail', 'guide', 'gaze', 'guitar', 'lock', 'pose', 'rail', 'call', 'callstand']) assert.ok(table(false).T[k], `nobody can ${k}`);
});
test('the table: from row to row nothing jumps, and the end of a loop meets its beginning', () => {
  const t = table(false); each(t, (k, b, v, at, T) => { let most = 0; for (let i = 0; i + 1 < T.n; i++) for (let q = 0; q < 22; q++) most = Math.max(most, turn(t.data, at + i, at + i + 1, q)); assert.ok(most < 70, `${k} ${b} ${v}: ${most.toFixed(0)} degrees between two rows`); if (T.n > 1) for (let q = 0; q < 22; q++) { const c = turn(t.data, at + T.n - 1, at, q); assert.ok(c < 20, `${k} ${b} ${v}: bone ${q} turns ${c.toFixed(0)} degrees at the end of the loop`); } });
});
test('the table: whoever stands stands on the ground, whoever walks does not slide', () => {
  const t = table(false); each(t, (k, b, v, at, T) => {
    if (T.sit || k === 'ride' || k === 'foot') return; const g = BODY[b], pts = [1, -1].flatMap((s) => { const f = s > 0 ? B.footL : B.footR; return [[f, -g.heel], [f, g.ball], [f + 1, g.tip]].map(([f_, x]) => [f_, [x, s * g.half, 0]]); }), rows = Array.from({ length: T.n }, (_, i) => pts.map(([f, p]) => spot(t.data, f, p, (at + i) * ROW, b)));
    const low = rows.map((r) => Math.min(...r.map((p) => p[2]))); assert.ok(Math.min(...low) > -0.012, `${k} ${b} ${v}: ${(Math.min(...low) * 1000).toFixed(0)} mm in the ground`); if (!T.gait) { assert.ok(Math.max(...low) < 0.012, `${k} ${b} ${v} floats`); return; } if (k === 'run') return;
    const S = t.stride(k, b, v); let slide = 0, n = 0; for (let i = 0; i < T.n; i++) { const a = rows[i], c = rows[(i + 1) % T.n]; let j = 0; for (let q = 1; q < 6; q++) if (a[q][2] < a[j][2]) j = q; if (a[j][2] < 0.006 && c[j][2] < 0.006) { slide += Math.abs(c[j][0] - a[j][0] + S / T.n); n++; } } assert.ok(slide / n < 0.012, `${k} ${b} ${v} slides ${((slide / n) * 1000).toFixed(1)} mm a row`);
  });
});
test('the table: somebody is given two rows of his own body and goes on by himself', () => {
  const t = table(false), p = { move: 'walk', r: 0.37, female: true, speed: 1.4, h: 1, ph: 0.2 }; let rows = new Set(); for (let i = 0; i < 200; i++) { t.place(p, 1 / 30); assert.ok(p.ra >= t.rows / 2 && p.ra < t.rows && p.rb >= t.rows / 2 && p.rf >= 0 && p.rf < 1); rows.add(p.ra); } assert.equal(rows.size, t.T.walk.n, 'every row of his way of walking, and no other');
  const q = { move: 'talk', r: 0.61, female: false, h: 1 }, kinds = new Set(); for (let i = 0; i < 3000; i++) { t.place(q, 1 / 20); kinds.add(Math.floor((q.ra - t.T.talk.at) / t.T.talk.n)); assert.ok(q.ra < t.rows / 2); } assert.equal(kinds.size, t.T.talk.many, 'whoever talks for long does not repeat himself'); const o = { move: 'no such thing', r: 0.1, h: 1 }; t.place(o, 0.1); assert.ok(o.ra >= t.T.stand.at && o.ra < t.T.stand.at + t.T.stand.n * t.T.stand.many);
  const l = { move: 'sit', table: true, ph: 0.5, r: 0.2, h: 1 }; t.place(l, 1); assert.equal(l.ph, 0.5, 'somebody else moves him on');
});
test('things are where the hands are: cups and umbrellas upright, bags hang, a phone at the ear', () => {
  const t = table(false), H = {}; each(t, (k, b, v, at, T) => { for (let i = 0; i < T.n; i += 3) { const p = { female: b === 'f', ra: at + i, rb: at + i, rf: 0 }, side = (k === 'umbrella' || k === 'shelter') && v ? 1 : -1; t.hand(p, side, H); const w = spot(t.data, side > 0 ? B.handL : B.handR, null, (at + i) * ROW, b); assert.ok(Math.hypot(H.x - w[0], H.y - w[1], H.z - w[2]) < 0.13, `${k}: the fist is at the end of the arm`); for (const [x, y, z] of [[H.tx, H.ty, H.tz], [H.fx, H.fy, H.fz]]) assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 0.12);
    if (k === 'umbrella' || k === 'shelter') assert.ok(H.tz > 0.8 && H.x > 0.05, `${k} ${b} ${v}: the shaft stands up (${H.tz.toFixed(2)})`); if (k === 'cup') assert.ok(H.tz > 0.85, `${k} ${b}: nothing is spilled (${H.tz.toFixed(2)})`); if (k === 'shop' || k === 'shopstand') assert.ok(H.fz < -0.75 && H.z < 0.95, `${k} ${b}: the arm hangs`);
    if (k === 'call' || k === 'callstand') { const [x, y, z] = [H.x, H.y, H.z]; t.hand(p, 0, H); const d = Math.hypot(H.x - x, H.y - y, H.z - z); assert.ok(d < 0.085, `${k} ${b}: the hand is ${(d * 100).toFixed(0)} cm from the phone`); } } });
  for (const k in HAS_PHONE) assert.ok(ARMS[k] && t.T[k], k);
});

test('at the wheel he sits in the car, not in the street under it, his feet ahead on its floor', () => both(() => {
  const sit = (style, ground, seat) => { const m = createMotion({ seed: 0.3, build }), s = { x: 0, y: 0, z: 0.26, heading: 0, speed: 0, mode: 'idle', seat, style, near: 1, ground }; for (let i = 0; i < 240; i++) m.update(1 / 60, s, out); return [at(B.pelvis), ...SOLE().map(([b, x, y]) => at(b, [x, y, 0]))]; };
  const chair = sit('', null, true), car = sit('wheel', () => 0, { car: {} }); assert.ok(Math.abs(car[0][2] - chair[0][2]) < 0.03, `hips ${(chair[0][2] - car[0][2]).toFixed(2)} m too low`);
  for (let i = 1; i < 7; i++) { assert.ok(car[i][2] > -0.03, `${build}: a shoe ${car[i][2].toFixed(2)} m through the floor`); assert.ok(car[i][0] > chair[i][0] + 0.08, `${build}: a foot only ${(car[i][0] - chair[i][0]).toFixed(2)} m ahead`); }
}));
test('sitting down and getting up as recorded: he turns his back to the seat first, nothing jumps, planted feet stay, he ends where the seat is', () => both(() => {
  const go = (x, y, h, down, walk = 0) => {
    const m = createMotion({ seed: 0.3, build }), soles = SOLE(), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', seat: down ? null : true }, dt = 1 / 60, r = { jump: 0, slide: 0, planted: 0, T: 0 }; let last = null, feet = null, on = [false, false], end = 0; const hips = [];
    for (let t = 0; t < 5; t += dt) {
      if (t > 1 && !end) { s.seat = down ? true : null; s.x += x; s.y += y; s.heading += h; end = t; } if (walk && t > 1.1) { s.speed = Math.min(walk, s.speed + 4 * dt); s.x += Math.cos(s.heading) * s.speed * dt; s.y += Math.sin(s.heading) * s.speed * dt; } m.update(dt, s, out);
      const w = Array.from({ length: 19 }, (_, b) => world(s, at(b))), f = soles.map(([b, u, v]) => world(s, at(b, [u, v, 0]))); if (last && t > 0.1) w.forEach((p, b) => { const v = Math.hypot(p[0] - last[b][0], p[1] - last[b][1], p[2] - last[b][2]) / dt; if (v > r.jump) { r.jump = v; r.bone = b; r.at = t; } });
      if (feet) for (let i = 0; i < 2; i++) if (m.feet[i].on && on[i] && t > 0.1) { r.slide += Math.min(...[0, 1, 2].map((j) => Math.hypot(f[i * 3 + j][0] - feet[i * 3 + j][0], f[i * 3 + j][1] - feet[i * 3 + j][1]))); r.planted += dt; } on = m.feet.map((q) => q.on); last = w; feet = f; hips.push(w[0]); if (Math.abs(w[0][2] - hips[0][2]) < 0.25) r.T = t - 1;
    } r.rate = r.slide / r.planted; r.hips = hips.at(-1); r.from = hips[0]; r.s = s; return r;
  };
  for (const [name, x, y, h, down, walk] of [['a bench behind him', -0.42, 0, 0, 1], ['a bench he stands in front of', 0.55, 0.1, Math.PI, 1], ['a seat to his right', 0.1, -0.5, Math.PI / 2, 1], ['gets up', 0.42, 0, 0, 0], ['gets up and walks off', 0.42, 0, 0, 0, 1.5]]) {
    const r = go(x, y, h, down, walk), low = r.from[2] - r.hips[2]; assert.ok(r.jump < 8, `${build}, ${name}: joint ${r.bone} moves at ${r.jump.toFixed(1)} m/s after ${r.at.toFixed(2)} s`); assert.ok(r.rate < 0.02, `${build}, ${name}: feet slide ${r.rate.toFixed(3)} m/s`);
    if (down) { assert.ok(low > 0.38 && low < 0.52, `${build}, ${name}: hips ${low.toFixed(2)} m lower`); assert.ok(Math.hypot(r.hips[0] - r.s.x, r.hips[1] - r.s.y) < 0.12, `${build}, ${name}: sits ${Math.hypot(r.hips[0] - r.s.x, r.hips[1] - r.s.y).toFixed(2)} m from the seat`); } else assert.ok(low < -0.38, `${build}, ${name}: stays down`);
    assert.ok(r.T > 0.3 && r.T < 2.4, `${build}, ${name}: takes ${r.T.toFixed(1)} s`);
  }
}));
test('everything people do can follow everything else, standing, walking and sitting: no joint is torn round', async () => {
  await import('../src/walk/play/folk/poses.js'); const styles = [...Object.keys(ARMS), 'wait', ''], dt = 1 / 60; both(() => {
    let r = 0.42; const dice = () => (r = (r * 9301.37 + 0.49297) % 1); for (const mode of ['stand', 'walk', 'sit']) {
      const m = createMotion({ seed: 0.61, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', seat: mode === 'sit' || null, style: '', near: 1 }, old = new Float32Array(ROW); let most = 0, who = ''; for (let n = 0; n < 110; n++) {
        const was = s.style; s.style = styles[Math.floor(dice() * styles.length)]; if (mode === 'sit' && /^(guard|punch|shove|block|reel|fold|duckaside|hail|hurry|shuffle|push|leash|lock)$/.test(s.style)) s.style = 'sit'; if (mode === 'walk') s.speed = 1.3; for (let t = 0; t < 0.9 + dice(); t += dt) { s.x += s.speed * dt; m.update(dt, s, out); assert.ok(out.every(Number.isFinite), s.style); if (n || t > 0.1) for (const b of [B.pelvis, B.chest, B.head, B.armL, B.armR]) { let d = 0; for (let i = 0; i < 12; i += 4) for (let j = 0; j < 3; j++) d += out[b * 12 + i + j] * old[b * 12 + i + j]; const a = Math.acos(Math.min(1, Math.max(-1, (d - 1) / 2))) * 57.3; if (a > most) { most = a; who = `${was || 'nothing'} -> ${s.style || 'nothing'}, bone ${b} after ${t.toFixed(2)} s`; } } old.set(out); }
      } assert.ok(most < 26, `${build} ${mode}: ${most.toFixed(0)} degrees in one frame, ${who}`);
    } });
});
test('whoever waits at the kerb looks up and down the street, whoever is hurt limps', () => both(() => {
  const m = createMotion({ seed: 0.3, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style: 'wait', near: 1 }; let left = 0, right = 0; const head = () => Math.atan2(out[B.head * 12 + 4], out[B.head * 12]); for (let t = 0; t < 40; t += 1 / 30) { m.update(1 / 30, s, out); left = Math.max(left, head()); right = Math.min(right, head()); } assert.ok(left > 0.6 && right < -0.6, `${left.toFixed(2)} ${right.toFixed(2)}`);
  const lop = (style) => { const m = createMotion({ seed: 0.3, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 1.1, mode: 'walk', style, near: 0 }, H = [[], []]; for (let t = 0; t < 14; t += 1 / 60) { s.x += 1.1 / 60; m.update(1 / 60, s, out); if (t > 4) H[Math.floor(m.phase * 2)].push(at(B.chest)[0]); } const [a, b] = H.map((h) => h.reduce((x, y) => x + y, 0) / h.length); return { lean: (a + b) / 2, odd: Math.abs(a - b) }; }, ill = lop('hurt'), well = lop(''); assert.ok(ill.odd > well.odd + 0.003 || ill.lean > well.lean + 0.02, `hurt: ${JSON.stringify(ill)} well: ${JSON.stringify(well)}`);
}));

test('you may put on another figure while you walk: from then on the joints, the steps and the way of walking are hers', () => {
  for (const [a, b] of [['m', 'f'], ['f', 'm']]) {
    build = a; const m = createMotion({ seed: 0.3, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style: 'phone' }, bone = () => { const p = at(B.shinL), q = at(B.footL); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }, go = (T) => { let low = 9; for (let t = 0; t < T; t += 1 / 60) { speed(s, 1.4, 4, 1 / 60); s.x += s.speed / 60; m.update(1 / 60, s, out); if (t > 1) for (const [j, x, y] of SOLE()) low = Math.min(low, at(j, [x, y, 0])[2]); } return low; };
    go(3); assert.ok(Math.abs(bone() - BODY[a].LS) < 1e-3); const was = m.walk; m.build = build = b; m.walk = ''; const low = go(3); assert.equal(m.build, b); assert.ok(m.walk && typeof m.walk === typeof was); assert.ok(Math.abs(bone() - BODY[b].LS) < 1e-3, 'the shin of the other body'); assert.ok(low > -0.03 && low < 0.02, `soles ${low.toFixed(3)} m`);
  } build = 'm';
});
test('every foot keeps its own rhythm: no knee is torn round where a foot leaves the ground or comes down, on the flat, on stairs, with a limp', () => both(() => { records();
  const G = (up) => (x) => (x < 3 ? 0 : Math.min(9, Math.floor((x - 3) / 0.29) + 1) * 0.17 * up), slope = (up, x0 = 3) => (x) => Math.max(0, Math.min(3, x - x0)) * 0.5833 * up, D = 180 / Math.PI; // steps, and the plane through the steps of a station
  const most = (v, { style = '', ground = null, walk = '' } = {}) => { // the largest turn of a joint of the legs from one sixtieth of a second to the next, and how deep the toes are in a step
    const m = createMotion({ seed: 0.4, build, walk }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style, near: 1, ground }, dt = 1 / 60, a = new Float32Array(ROW), b = new Float32Array(ROW), g = BODY[build]; let far = 0, deep = 0, at = '';
    for (let n = 0; n < 60 * 7; n++) { speed(s, v, 5, dt); s.x += s.speed * dt; if (ground) s.z += (ground(s.x) - s.z) * (1 - Math.exp(-12 * dt)); m.update(dt, s, b); if (n > 60) { const [d, j] = legs(a, b); if (d > far) { far = d; at = `joint ${j} at ${(n / 60).toFixed(2)} s`; }
        if (ground) for (const y of [1, -1]) { const p = spot(b, y > 0 ? B.toeL : B.toeR, [g.tip, y * 0.092, 0], 0, build); const h = s.z + p[2] - ground(s.x + p[0]); if (h < deep) deep = h; } } a.set(b); }
    return { far, deep, at };
  };
  for (const [v, top, o] of [[0.6, 15], [1.4, 15], [1.9, 17], [3.2, 24], [5.4, 24], [1.1, 17, { style: 'hurt' }], [5.4, 28, { style: 'hurt' }], [0.79, 25, { ground: G(1) }], [0.95, 25, { ground: G(1) }], [0.79, 25, { ground: G(-1) }], [0.95, 25, { ground: G(-1) }], [0.95, 25, { ground: G(-1), walk: 'old' }], [0.79, 27, { ground: slope(1) }], [0.79, 27, { ground: slope(-1) }], [0.79, 27, { ground: slope(-1, 3.1) }], [0.79, 27, { ground: slope(-1, 3.3) }], [2.05, 34, { ground: slope(-1, 3.1) }]]) { const r = most(v, o); assert.ok(r.far < top, `${build} ${v} m/s ${JSON.stringify(o?.style || o?.walk || '')} ${o?.ground ? (o.ground(9) > 0 ? 'up' : 'down') : ''}: ${r.far.toFixed(1)} degrees, ${r.at}`); assert.ok(r.deep > -0.05, `${build}: ${(r.deep * 100).toFixed(1)} cm in the step`); }
  for (const v of [0.7, 1.1, 1.4]) { const w = C.createSteps(build, 'hurt').pick(v); assert.ok(w.half > 0.4 && w.half < 0.6, `${build} at ${v} m/s the right foot comes down at ${w.half}`); } // one round of steps in a recording, not two
}));
test('no knee snaps straight where somebody stops out of a run or starts to run', () => both(() => { records(); const dt = 1 / 60;
  for (let k = 0; k < 48; k += 6) { const m = createMotion({ seed: 0.4, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style: '', near: 1, ground: null }, a = new Float32Array(ROW), b = new Float32Array(ROW), T = 3.2 + k / 60; let far = 0, at = 0;
    for (let n = 0; n < 60 * (T + 2.4); n++) { const t = n * dt; speed(s, t > T && t < T + 1.5 ? 0 : 5.4, 9, dt); s.x += s.speed * dt; m.update(dt, s, b); if (t > T) { const d = legs(a, b)[0]; if (d > far) { far = d; at = t - T; } } a.set(b); }
    assert.ok(far < 31, `${build}, ${k} frames later: ${far.toFixed(1)} degrees ${at.toFixed(2)} s after the stop`); }
}));
test('on the steps of a station: whoever stops has his whole feet on them, and goes on without a jerk', () => both(() => { records(); const g = BODY[build], dt = 1 / 60;
  for (const up of [1, -1]) for (const x0 of [3, 3.12, 3.24]) {
    const steps = (x) => (x > x0 ? Math.min(17, Math.floor((x - x0) / 0.3) + 1) * 0.175 * up : 0), plane = (x) => Math.max(0, x - x0) * 0.58333 * up, m = createMotion({ seed: 0.4, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style: '', near: 1, ground: steps }, a = new Float32Array(ROW), b = new Float32Array(ROW), where = `${build} ${up > 0 ? 'up' : 'down'}, steps from ${x0}`; let far = 0, at = 0;
    for (let n = 0; n < 60 * 8.5; n++) { const t = n * dt; speed(s, t > 5.5 && t < 7 ? 0 : 0.79, 9, dt); s.x += s.speed * dt; s.z = plane(s.x); m.update(dt, s, b); if (n > 60) { const d = legs(a, b)[0]; if (d > far) { far = d; at = t; } } a.set(b);
      if (t > 6.6 && t < 7) for (const f of m.feet) if (f.on) { const z = steps(f.x + (g.tip - g.heel) / 2); assert.ok(Math.abs(z - f.z) < 0.01, `${where}: a foot stands ${((f.z - z) * 100).toFixed(1)} cm above its step`); /* the middle of the foot is on the step, a heel may hang over */ for (const e of [0.025 - g.heel, g.tip - 0.025]) assert.ok(steps(f.x + e) < f.z + 0.01, `${where}: ${e > 0 ? 'toes in the step before' : 'a heel in the step behind'} him`); } }
    assert.ok(far < 42, `${where}: ${far.toFixed(1)} degrees at ${at.toFixed(2)} s`);
  }
}));
test('hips point where they should again after walking all the way round, and a move by the game is not a step', () => both(() => { records();
  const yaw = (row) => { const L = loose(row, 0, build); return Math.atan2(L[B.pelvis * 12 + 4], L[B.pelvis * 12]); }, dt = 1 / 60;
  for (const v of [1.4, 2.2, 3.2]) { let own = 0; /* how far they swing when he walks straight on: 4 to 17 degrees */ for (const way of [0, 1, -1]) { const m = createMotion({ seed: 0.4, build }), s = { x: 0, y: 0, z: 0, heading: 0.3, speed: v, mode: 'walk', first: true }, row = new Float32Array(ROW); let end = 0; for (let t = 0; t < (way ? 7 : 4); t += dt) { const a = s.heading + way * Math.min(1, Math.max(0, t - 0.5) / 5) * Math.PI * 2; s.x += Math.cos(a) * v * dt; s.y += Math.sin(a) * v * dt; m.update(dt, s, row); if (t > (way ? 6.4 : 2)) end = Math.max(end, Math.abs(yaw(row))); } if (!way) { own = end; assert.ok(own < 0.32); continue; } assert.ok(end < own + 0.02, `${v} m/s, ${way > 0 ? 'left' : 'right'} round: hips ${(end * 57.3).toFixed(0)} degrees off`); } }
  for (const [dx, dy] of [[-1.45, 0.2], [0.3, 0.9], [0, -0.7]]) for (const v of [0, 1.75]) { const m = createMotion({ seed: 0.4, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: v, mode: v ? 'walk' : 'idle' }, row = new Float32Array(ROW); let most = 0; for (let i = 0; i < 180; i++) { if (i === 60) { s.x += dx; s.y += dy; } s.x += v * dt; m.update(dt, s, row); if (i >= 60) most = Math.max(most, Math.abs(yaw(row))); } assert.ok(most < 0.4, `moved by ${dx}, ${dy} at ${v} m/s: hips ${(most * 57.3).toFixed(0)} degrees off`); }
}));
test('words become shapes of the mouth: lips close for p, b and m, about fourteen letters a second, never longer than there is time', () => {
  const T = track('Maybe the best pizza in Brooklyn, my friend. PUSH!'), of = (t) => [...track(t).id]; assert.ok(T.T > 2 && T.T < 5.5, `${T.T.toFixed(1)} s`); assert.ok(T.n / T.T > 6 && T.n / T.T < 16, `${(T.n / T.T).toFixed(1)} shapes a second`); assert.equal(T.loud, 1);
  assert.equal(of('mom')[0], 1); assert.equal(of('mom').at(-1), 1); assert.deepEqual(of('time'), [4, 10, 12, 1]); assert.deepEqual(of('fish'), [2, 12, 6]); assert.deepEqual(of('you'), [12, 14]); assert.ok(of('42').length > 4); assert.ok(of('\u4f60\u597d').length >= 4); assert.equal(track('').n, 0); assert.ok(track('One very long sentence that has to be over soon, whatever it says.', 3.2).T < 3.4); for (let i = 1; i < T.n; i++) assert.ok(T.at[i] > T.at[i - 1]);
});
test('a face talks, blinks and looks: shapes flow into each other, the mouth is shut before and after, eyes stay on somebody while the head moves', () => {
  let r = 0.3; const dice = () => (r = (r * 9301.37 + 0.49297) % 1), f = createFace({ dice, seed: 0.4 }), o = new Float32Array(16), c = { yaw: 0, tilt: 0, to: 0, up: 0, moving: false, effort: 0, breath: 0, clip: '', u: 0, phone: false, glad: 0 }, s = { style: '', look: 0.2, words: null }, sum = () => o[5] + o[7] + o[9], dt = 1 / 60; let last = null, step = 0, wide = 0, shut = 0, off = 0, spoke = 0;
  const weight = (k) => [4, 6, 8, 10, 12, 14].reduce((w, i) => w + (o[i] === k ? o[i + 1] : 0), 0), go = (T) => { for (let t = 0; t < T; t += dt) { c.yaw = 0.25 * Math.sin(t * 3); c.tilt = 0.12 * Math.sin(t * 2.2); c.to = 0.2; f.update(dt, s, c, o, 0); assert.ok(o.every(Number.isFinite)); const now = Array.from({ length: 28 }, (_, k) => weight(k)); if (last) now.forEach((w, k) => (step = Math.max(step, Math.abs(w - last[k])))); last = now; wide = Math.max(wide, sum()); shut = Math.max(shut, o[0]); spoke += f.speaking ? dt : 0; if (!f.speaking) off = Math.max(off, Math.abs(c.yaw + o[1] - 0.2)); } };
  go(3); assert.ok(wide < 0.02, 'opens his mouth for nothing'); assert.ok(off < 0.16, `looks ${off.toFixed(2)} rad past the one he looks at`); say(s, 'Hey, I know this place, my mother works here. Beautiful!'); go(5); assert.ok(wide > 0.5 && wide < 1.5, `mouth ${wide.toFixed(2)}`); assert.ok(spoke > 2 && spoke < 4.6, `${spoke.toFixed(1)} s`); assert.ok(step < 0.34, `a shape jumps by ${step.toFixed(2)}`); wide = 0; go(2); assert.ok(wide < 0.05, 'does not stop talking'); go(20); assert.ok(shut > 0.9, 'never blinks');
  s.look = 0; s.words = null; s.style = 'talk'; spoke = 0; go(20); assert.ok(spoke > 10 && spoke < 19.5, `the crowd babbles ${spoke.toFixed(1)} of 20 s`); s.style = 'listen'; go(1); spoke = 0; go(5); assert.equal(spoke, 0); s.style = ''; s.mood = 'annoyed'; go(3); assert.ok(o[3] < -0.2 && weight(21) > 0.4, 'does not look annoyed'); s.mood = 'surprised'; go(1); assert.ok(weight(22) > 0.4 && weight(20) > 0.4); s.mood = ''; s.style = 'selfie'; go(3); assert.ok(o[3] > 0.5);
});
test('on a street that rises or falls the soles lie on it: they do not hang over the asphalt and do not sink in', () => both(() => { records();
  for (const g of [0.05, 0.1, 0.2, -0.1, -0.2]) for (const v of [1.4, 1.75]) { const m = createMotion({ seed: 0.4, build }), row = new Float32Array(ROW), G = (x) => x * g, s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style: '', near: 1, ground: G }, gaps = []; let deep = 0;
    for (let n = 0; n < 60 * 14; n++) { speed(s, v, 5, 1 / 60); s.x += s.speed / 60; s.z = G(s.x); m.update(1 / 60, s, row); if (n < 90) continue; const P = SOLE().map(([b, x, y]) => { const p = spot(row, b, [x, y, 0], 0, build); return s.z + p[2] - G(s.x + p[0]); }); m.feet.forEach((f, i) => { if (!f.on) return; const lo = Math.min(...P.slice(i * 3, i * 3 + 3)); gaps.push(lo); deep = Math.min(deep, lo); }); }
    gaps.sort((a, b) => a - b); const mid = gaps[gaps.length >> 1], most = gaps[Math.floor(gaps.length * 0.95)]; assert.ok(Math.abs(mid) < 0.003 && most < 0.008, `${g * 100} % at ${v} m/s: ${(mid * 1000).toFixed(1)} mm over the street, now and then ${(most * 1000).toFixed(1)}`); assert.ok(deep > -0.008, `${g * 100} %: ${(deep * -1000).toFixed(1)} mm in the street`); }
}));
test('whoever starts in the middle of a step, or is stopped and set going again, has his feet under him and not at the zero of the map', () => {
  const X = -335, Y = -1202; for (const z of [0.15, 6.2]) for (const v of [0.6, 1.3, 3.4]) for (const again of [false, true]) for (let ph = 0; ph < 1; ph += 0.05) {
    const m = createMotion({ h: 1, seed: 1 }), out = new Float32Array(ROW), s = { x: X, y: Y, z, heading: 0.7, speed: v, vz: 0, mode: '', style: 'walk', ground: () => z, near: 1 }, step = (dt) => { s.x += Math.cos(s.heading) * s.speed * dt; s.y += Math.sin(s.heading) * s.speed * dt; m.update(dt, s, out, 0); };
    if (again) { for (let i = 0; i < 20; i++) step(1 / 30); m.reset(); s.x += 40; } m.phase = ph; for (let i = 0; i < 40; i++) { step(1 / 30); if (again && i === 6) s.speed = 0; if (again && i === 22) s.speed = v; for (const f of m.feet) assert.ok(Math.hypot(f.x - s.x, f.y - s.y) < 1.3 && Math.abs(f.z - z) < 0.5, `phase ${ph.toFixed(2)}, ${v} m/s, picture ${i}${again ? ', started again' : ''}: a foot is ${Math.hypot(f.x - s.x, f.y - s.y).toFixed(1)} m away`); }
  }
});
test('whoever sits holds the head up: it neither drops on the shoulder of the neighbour nor hangs between the knees', () => {
  records(); both(() => { for (const style of ['sit', 'sittalk', 'sitlisten']) for (const look of [0, -1.2, 1.2]) for (const seed of [0.13, 2.4, 4.8]) { const m = createMotion({ seed, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', seat: true, style, look, pitch: 0, ground: () => 0 }; let side = 0, down = 0, over = 0, n = 0; for (let i = 0; i < 1200; i++) { m.update(1 / 30, s, out, 0); if (i < 60) continue; const o = B.head * 12, r = Math.abs(Math.asin(out[o + 9])), p = Math.asin(-out[o + 8]); n++; side = Math.max(side, r); down = Math.max(down, p); if (r > 0.27) over++; } assert.ok(side < 0.5 && over < n * 0.02, `${build} ${style} ${look}: ${side} to the side, ${over} of ${n} pictures`); assert.ok(down < 0.62, `${build} ${style} ${look}: ${down} down`); } });
});
test('a bumped shoulder is seen: it goes back, the body gives way, and a second later he walks as before', async () => {
  const { shock } = await import('../src/walk/people/motion.js'); records(); both(() => { for (const side of [1, -1]) {
    const run = (hit) => { const m = createMotion({ seed: 0.3, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 1.3, mode: '', ground: () => 0 }, p = { heading: 0 }, L = []; for (let i = 0; i < 240; i++) { s.x += 1.3 / 60; if (hit && i === 120) p.shock = { t: 0, k: 0.55, x: -0.75, y: -0.66 * side }; shock(p, 1 / 60); s.slide = p.shock ? p.jolt : null; s.twist = p.shock ? p.twist : 0; m.update(1 / 60, s, out, 0); const o = B.chest * 12, h = at(B.head, [0, 0, 1.6]), q = at(0, [0, 0, 1]); L.push([Math.atan2(out[o + 4], out[o]), h[1] - q[1], h[0] - q[0]]); } return L; }, a = run(false), b = run(true);
    let turn = 0, lean = 0, late = 0; for (let i = 0; i < 240; i++) { const d = (b[i][0] - a[i][0]) * side, l = (a[i][1] - b[i][1]) * side; if (i < 160) { turn = Math.max(turn, d); lean = Math.max(lean, l); } if (i > 205) late = Math.max(late, Math.abs(d), Math.abs(l)); } assert.ok(turn > 0.12 && turn < 0.6, `${build} the shoulders turn by ${turn}`); assert.ok(lean > 0.035 && lean < 0.2, `${build} the head goes ${lean} m aside`); assert.ok(late < 0.03, `${build} a second later still ${late}`);
  } });
});
