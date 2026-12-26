// How it feels to have a body: sticks without a jump, the head goes with the steps the figure takes, a landing is one soft dip, hills slow people down, and every movement of the camera can be switched off.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three';
const { stick, stroll, sweep, pace, bob, Knock } = await import('../src/walk/feel.js'), { createPlayer } = await import('../src/walk/player.js'), { settings } = await import('../src/settings.js'), { hills } = await import('../src/height.js'), { buzz } = await import('../src/walk/play/buzz.js');
const world = { height: () => 0, collide: () => {}, clear: () => 1, things: () => ({ posts: [], boxes: [], hang: [] }) }, DT = 1 / 60, len = (a) => Math.hypot(...a);
const born = () => { const cam = new THREE.PerspectiveCamera(), me = createPlayer({ cam }); cam.up.set(0, 0, 1); me.place(0, 0, 0, 0); return { cam, me }; };

test('a stick has slack in the middle, no jump where that ends, and its full range at the rim in every direction', () => {
  assert.equal(len(stick(0.1, 0.05)), 0); assert.ok(len(stick(0.13, 0)) < 0.02, 'it begins softly'); let last = 0; for (let v = 0; v <= 1; v += 0.01) { const l = len(stick(v * 0.6, v * 0.8)); assert.ok(l >= last && l - last < 0.02); last = l; } assert.ok(last > 0.999); assert.equal(len(stick(1, 1)), 1);
  const [x, y] = stick(0.5, 0.5); assert.ok(Math.abs(x - y) < 1e-12, 'slantwise stays slantwise');
  assert.ok(sweep(0.2) < 0.25 && sweep(1) > 3.1 && sweep(1, 1) > 4.1);
});
test('a stick strolls, walks and jogs; its button runs; keys walk as before', () => {
  const go = (i, s = 4) => { const { me } = born(); for (let t = 0; t < s; t += DT) me.walk({ x: 0, y: 1, ...i }, DT, world, false); return me.speed; };
  const at = (r, more) => go({ y: r, soft: r, ...more }); assert.ok(Math.abs(at(0.3) - stroll(0.3)) < 0.03 && at(0.3) < 1.15, `${at(0.3)}`); assert.ok(at(0.75) > 1.55 && at(0.75) < 1.8); assert.ok(at(1) > 3 && at(1) < 3.4); assert.ok(at(1, { run: true }) > 5.3); assert.ok(Math.abs(go({}) - 1.75) < 0.01);
});
test('the head is lowest when a foot has just come down and highest over it, twice a cycle; the faster the more, never more than 3.5 cm', () => {
  for (const [v, near] of [[1.1, 8], [1.75, 14], [3, 24], [5.4, 32]]) { let lo = 9, hi = -9, at = 0; for (let ph = 0; ph < 0.5; ph += 0.005) { const z = bob(ph, v)[0]; if (z < lo) { lo = z; at = ph; } hi = Math.max(hi, z); } assert.ok(Math.abs((hi - lo) * 500 - near) < 2, `${v} m/s: ${((hi - lo) * 500).toFixed(1)} mm`); assert.ok(at < 0.18, `lowest at ${at}`); for (let ph = 0; ph < 0.5; ph += 0.07) assert.ok(Math.abs(bob(ph, v)[0] - bob(ph + 0.5, v)[0]) < 1e-9); }
});
test('in the first person the picture goes with the feet of the figure, not with a clock of its own; standing still it rests', () => {
  const { me, cam } = born(), z = []; me.first = true; me.gait = { phase: 0, stride: 1.4, h: 1 }; for (let t = 0; t < 6; t += DT) { me.walk({ x: 0, y: 1 }, DT, world, false); me.gait.phase = (me.gait.phase + (me.speed * DT) / 1.4) % 1; me.camera(DT, world, 1.7, t); if (t > 3) z.push([(me.gait.phase + (me.speed * DT) / 1.4) % 0.5, cam.position.z]); }
  const low = z.reduce((a, b) => (b[1] < a[1] ? b : a)), top = z.reduce((a, b) => (b[1] > a[1] ? b : a)); assert.ok(low[0] < 0.1, `lowest at ${low[0]}`); assert.ok(top[1] - low[1] > 0.02 && top[1] - low[1] < 0.035, `${top[1] - low[1]}`);
  settings.set('cam', 'none'); let a = 9, b = -9; for (let t = 0; t < 3; t += DT) { me.walk({ x: 0, y: 1 }, DT, world, false); me.gait.phase += 0.02; me.camera(DT, world, 1.7, t); if (t > 1.5) { a = Math.min(a, cam.position.z); b = Math.max(b, cam.position.z); } } settings.set('cam', 'some'); assert.ok(b - a < 1e-4, 'switched off it rests');
});
test('coming down: one dip that grows with the height, at most 13 cm, over within half a second, the same at 24 and at 120 frames a second', () => {
  const dip = (v, fps) => { const k = new Knock(); k.land(v); let lo = 0, hi = 0, end = 0; for (let t = 0; t < 1.2; t += 1 / fps) { k.update(1 / fps); lo = Math.min(lo, k.z); hi = Math.max(hi, k.z); if (Math.abs(k.z) > 0.012) end = t; } return [lo, hi, end]; };
  const a = dip(3.5, 60), b = dip(7, 60); assert.ok(-a[0] > 0.04 && -a[0] < 0.07, `${a}`); assert.ok(b[0] < a[0] * 1.6 && -dip(20, 60)[0] < 0.135); assert.ok(a[1] < -a[0] * 0.3, 'it does not bounce'); assert.ok(a[2] < 0.5 && b[2] < 0.5); assert.ok(Math.abs(dip(7, 24)[0] - dip(7, 120)[0]) < 0.006);
});
test('hills: slower up, a little faster down a gentle one, slower down a steep one; on flat ground nothing changes', () => {
  assert.equal(pace(0), 1); assert.ok(pace(0.05) > 0.9 && pace(0.1) < 0.9 && pace(0.1) > 0.8 && pace(0.15) < 0.83); assert.ok(pace(-0.05) > 1 && pace(-0.15) < 1 && pace(-0.15) > 0.88); for (let s = -0.7; s < 0.7; s += 0.01) assert.ok(pace(s) >= 0.45 && pace(s) <= 1.06 && Math.abs(pace(s + 0.01) - pace(s)) < 0.03);
  const was = { on: hills.on, grade: hills.grade }; const run = (g) => { hills.on = g !== 0; hills.grade = (x, y, o) => { o[0] = g; o[1] = 0; return o; }; const { me } = born(); for (let t = 0; t < 5; t += DT) { me.walk({ x: 0, y: 1 }, DT, world, false); me.camera(DT, world, 1.7, t); } return me; };
  try { const up = run(0.1), flat = run(0), down = run(-0.05); assert.ok(Math.abs(flat.speed - 1.75) < 0.005); assert.ok(Math.abs(up.speed / 1.75 - 0.87) < 0.02, `${up.speed}`); assert.ok(down.speed > 1.8); assert.ok(up.incline > 0.09 && flat.incline === 0); } finally { hills.on = was.on; hills.grade = was.grade; }
});
test('the motor: short, not twice within 120 ms, and never when it is switched off', () => { assert.ok(buzz('land', 1, 1000)); assert.ok(!buzz('land', 1, 1080)); assert.ok(buzz('wall', 1, 1200)); settings.set('buzz', false); assert.ok(!buzz('land', 1, 5000)); settings.set('buzz', true); assert.ok(!buzz('nothing of the kind', 1, 9000)); });
const R = await import('../src/walk/people/rig.js'), { createMotion } = await import('../src/walk/people/motion.js');
/** Seconds of one figure: at(t, s) sets where it is; every frame goes to look(m, row, s, t). */
const live = (sec, build, at, look, ground = () => 0) => { const m = createMotion({ seed: 0.4, build }), s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style: '', near: 1, ground }, row = new Float32Array(R.ROW); for (let t = 0; t < sec; t += DT) { at(t, s); m.update(DT, s, row); look?.(m, row, s, t); } return m; };
test('soles lie on a slope: ahead, across and standing; the same whether the slope is a ramp or a hill of the city', () => {
  const soles = (g, h, v, hill) => { const plane = (x) => g * x, was = { on: hills.on, h: hills.h }; let far = 0, n = 0; if (hill) { hills.on = true; hills.h = plane; } try { live(6, 'm', (t, s) => { s.heading = h; s.speed = v; s.mode = v ? 'walk' : 'idle'; s.x += Math.cos(h) * v * DT; s.y += Math.sin(h) * v * DT; s.z = hill ? 0 : plane(s.x); }, (m, row, s, t) => { assert.ok(!hill || s.z === 0, 'the height is only borrowed'); if (t < 3) return; const L = R.loose(row, 0, 'm'); m.feet.forEach((f, i) => { if (!f.on || (v && Math.abs(f.f) > 0.03)) return; const b = (i ? R.B.footR : R.B.footL) * 12, nx = L[b + 2], ny = L[b + 6], nz = L[b + 10], c = Math.cos(s.heading), q = Math.sin(s.heading), wx = c * nx - q * ny, k = Math.hypot(g, 1); far = Math.max(far, Math.acos(Math.min(1, (-g * wx + nz) / k))); n++; }); }, hill ? () => 0 : (x) => plane(x)); } finally { hills.on = was.on; hills.h = was.h; } assert.ok(n > 20); return (far * 180) / Math.PI; };
  for (const [g, h] of [[0.12, 0], [-0.12, 0], [0.12, Math.PI / 2]]) for (const hill of [false, true]) { assert.ok(soles(g, h, 0, hill) < 3, `standing on ${g}, turned ${h.toFixed(1)}`); assert.ok(soles(g, h, 1.4, hill) < 4, `walking on ${g}, turned ${h.toFixed(1)}`); }
});
test('whoever stands has his weight on one leg, a foot ahead and turned out, and shifts now and then; nothing trembles while he does', () => {
  for (const build of ['m', 'f']) { let side = [], old = null, worst = 0; live(90, build, () => {}, (m, row, s, t) => { const L = R.loose(row, 0, build), b = R.B.pelvis * 12; if (t > 3) side.push(L[b + 6] * 0.95 + L[b + 7]); const p = [L[b + 6] * 0.95 + L[b + 7], L[b + 10] * 0.95 + L[b + 11]]; /* where the hips are */ if (old && t > 1) worst = Math.max(worst, Math.abs(p[0] - old[0]), Math.abs(p[1] - old[1])); old = p; }); assert.ok(Math.max(...side) - Math.min(...side) > 0.05, `${build}: the hips stay in the middle`); assert.ok(worst < 0.004, `${build}: ${(worst * 1000).toFixed(1)} mm in a frame`); }
});
