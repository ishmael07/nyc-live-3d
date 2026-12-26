// The view behind the player: it turns after whoever walks round a corner, leaves alone whoever looks round by hand, and has the lens of a film camera.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three';
const { createPlayer } = await import('../src/walk/player.js');
const world = { height: () => 0, collide: () => {}, clear: () => 1, things: () => ({ posts: [], boxes: [], hang: [] }) }, DT = 1 / 60;
/** Some seconds of play: keys(t) -> what is pressed, look(t) -> what the hand does with the view. Returns the player. */
function play(seconds, keys, look = () => ({})) { const cam = new THREE.PerspectiveCamera(), me = createPlayer({ cam }); cam.up.set(0, 0, 1); me.place(0, 0, 0, 0); for (let t = 0; t < seconds; t += DT) { const i = { x: 0, y: 0, run: false, dx: 0, dy: 0, zoom: 0, ...keys(t), ...look(t) }; me.look(i); me.walk(i, DT, world, false); me.camera(DT, world, 16 / 9, t); } return { me, cam }; }
test('keys or a thumb alone: the view comes round after the walker', () => {
  const r = play(5, () => ({ x: 0.7, y: 0.7 })).me; assert.ok(r.yaw < -0.5, `turned right by ${(-r.yaw).toFixed(2)}`); const l = play(5, () => ({ x: -0.7, y: 0.7 })).me; assert.ok(Math.abs(l.yaw + r.yaw) < 1e-6, 'the same to the left');
  assert.ok(Math.abs(play(1, () => ({ x: 1 })).me.yaw) < 0.12, 'not at once: a step aside is no turn');
});
test('straight on and straight back it stays as it is', () => { assert.equal(play(6, () => ({ y: 1 })).me.yaw, 0); assert.ok(Math.abs(play(6, () => ({ y: -1 })).me.yaw) < 1e-6); });
test('who holds the view with a finger or the mouse keeps it', () => {
  assert.equal(play(6, () => ({ x: 0.7, y: 0.7 }), () => ({ hold: true })).me.yaw, 0); const m = play(2.5, () => ({ x: 0.7, y: 0.7 }), () => ({ lock: true })).me; assert.equal(m.yaw, 0, 'a mouse that rests for a moment');
});
test('the lens: 50 degrees on foot, a little wider at a run and with eyes of one\'s own, higher on a tall phone', () => {
  const f = (o) => { const cam = new THREE.PerspectiveCamera(), me = createPlayer({ cam }); cam.up.set(0, 0, 1); me.place(0, 0, 0, 0); Object.assign(me, o.me); for (let t = 0; t < 4; t += DT) { me.look({ dx: 0, dy: 0 }); me.walk({ x: 0, y: o.y ?? 1, run: !!o.run }, DT, world, false); me.camera(DT, world, o.aspect ?? 16 / 9, t); } return cam.fov; };
  assert.ok(Math.abs(f({}) - 50) < 0.5); assert.ok(Math.abs(f({ run: true }) - 55) < 0.5); assert.ok(Math.abs(f({ me: { first: true } }) - 62) < 0.5); assert.ok(Math.abs(f({ aspect: 0.5 }) - 64) < 0.5);
});
test('a hand holds the camera: it is never quite still, and never shakes by more than a third of a degree', () => {
  const cam = new THREE.PerspectiveCamera(), me = createPlayer({ cam }), d = new THREE.Vector3(), first = new THREE.Vector3(); cam.up.set(0, 0, 1); me.place(0, 0, 0, 0); let most = 0; for (let t = 0; t < 12; t += DT) { me.look({ dx: 0, dy: 0 }); me.camera(DT, world, 1.7, t); cam.getWorldDirection(d); if (t < 3) first.copy(d); else most = Math.max(most, d.angleTo(first)); } assert.ok(most > 0.0008 && most < 0.012, `${((most * 180) / Math.PI).toFixed(3)} degrees`);
});
test('where the gap between two houses gets narrower than he is, he stops and is not pressed through the wall', () => {
  // each house pushes him out of its own wall only, one after the other, as in the city; the gap is 1.4 m wide at x = 0 and closed at x = 8
  const A = (x) => 0.7 - x * 0.0875, n = Math.hypot(1, 0.0875), out = (q, r, s) => { const d = (A(q[0]) - s * q[1]) / n; if (d < r && d > -1) { q[0] -= ((r - d) * 0.0875) / n; q[1] -= (s * (r - d)) / n; } }, gap = { ...world, collide(q, r) { out(q, r, 1); out(q, r, -1); } };
  for (const run of [false, true]) for (const aim of [0, 0.12, -0.12]) { const cam = new THREE.PerspectiveCamera(), me = createPlayer({ cam }); cam.up.set(0, 0, 1); me.place(0, 0, 0, aim); let far = 0, deep = 1; for (let t = 0; t < 9; t += DT) { me.walk({ x: 0, y: 1, run }, DT, gap, false); far = Math.max(far, me.x); deep = Math.min(deep, A(me.x) - Math.abs(me.y)); } assert.ok(far > 3 && deep > 0.22, `aim ${aim}, run ${run}: got ${far.toFixed(2)} m in, ${deep.toFixed(2)} m from the wall`); me.place(me.x, me.y, 0, Math.PI); for (let t = 0; t < 3; t += DT) me.walk({ x: 0, y: 1, run }, DT, gap, false); assert.ok(me.x < 1.5, `cannot get out again: ${me.x.toFixed(2)}`); }
});
