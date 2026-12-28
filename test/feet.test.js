// Feet stay where they were put, in quick turns too: the player walks and runs with real keys, and the sole that carries the weight is watched. A sole may turn on its ball or on its heel, whichever touches the ground; it may not scrape.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib';
import * as THREE from 'three';
const C = await import('../src/walk/people/capture.js'), { createMotion } = await import('../src/walk/people/motion.js'), { B, BODY, ROW, spot } = await import('../src/walk/people/rig.js'), { createPlayer } = await import('../src/walk/player.js');
for (const f of ['moves.bin', 'moves2.bin']) { const b = zlib.gunzipSync(fs.readFileSync(new URL(`../public/data/walk/people/${f}`, import.meta.url))); C.take(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
const { hills } = await import('../src/height.js'), rise = (s, x, y) => (hills.on ? hills.h(x, y) - hills.h(s.x, s.y) : 0); if (hills.on) await hills.around(0, 0, 60); // on a hill (HILLS=1) what touches the ground is what lies on the slope, not what is lowest over the sea
const world = { height: () => 0, collide() {}, clear: () => 1 }, out = new Float32Array(ROW);
/** 24 seconds for each of three people: how many millimetres a second the loaded sole goes over the ground, and how often more than a centimetre from one picture to the next. */
function watch(keys, build, aim = false, fps = 60) {
  let slide = 0, time = 0, jerks = 0; for (const seed of [0.4, 0.13, 0.77]) {
    const me = createPlayer({ cam: new THREE.PerspectiveCamera() }), m = createMotion({ seed, build }), s = { style: '', near: 1, ground: () => 0 }, on = [false, false], last = [null, null], g = BODY[build], dt = 1 / fps; me.place(0, 0, 0, 0); me.aim = aim;
    for (let t = 0; t < 24; t += dt) {
      const k = keys(t); if (k.yaw) me.look({ dx: -k.yaw * dt, dy: 0 }); me.walk({ ...k, lock: true }, dt, world, false); s.x = me.x; s.y = me.y; s.z = me.z; s.heading = me.heading; s.speed = me.speed; s.mode = me.mode; m.update(dt, s, out); const c = Math.cos(s.heading), q = Math.sin(s.heading);
      m.feet.forEach((f, k) => { const b = k ? B.footR : B.footL, y = k ? -0.092 : 0.092, P = [[b, -g.heel], [b, g.ball], [b + 1, g.tip]].map(([j, x]) => { const p = spot(out, j, [x, y, 0], 0, build); const X = s.x + c * p[0] - q * p[1], Y = s.y + q * p[0] + c * p[1]; return [X, Y, p[2] - rise(s, X, Y)]; });
        if (f.on && on[k]) { const low = Math.min(...P.map((p) => p[2])); let d = 9; P.forEach((p, j) => { if (p[2] < low + 0.012) d = Math.min(d, Math.hypot(p[0] - last[k][j][0], p[1] - last[k][j][1])); }); slide += d; time += dt; if (d > 0.01) jerks++; } on[k] = f.on; last[k] = P; });
    }
  } return [(slide / time) * 1000, jerks];
}
const FOUR = [[0, 1], [1, 0], [0, -1], [-1, 0]], way = (k, run) => ({ x: FOUR[k][0], y: FOUR[k][1], run });
for (const [name, keys, most, jerks, aim] of [
  ['turning round while he walks', (t) => way(t % 3.2 < 1.6 ? 0 : 2), 14, 16], ['turning round while he runs', (t) => way(t % 4 < 2 ? 0 : 2, true), 28, 20], ['square corners', (t) => way(Math.floor(t / 1.6) % 4), 16, 10], ['bends to the left and to the right with the mouse', (t) => ({ ...way(0), yaw: 3 * Math.sign(Math.sin(t * 1.3)) }), 45, 12], ['zigzag', (t) => ({ x: t % 1.4 < 0.7 ? 1 : -1, y: 1 }), 28, 35], ['a step to the right, a step to the left', (t) => way(t % 4 < 2 ? 1 : 3), 30, 45, true], ['starting and stopping', (t) => (t % 2.5 < 1.2 ? way(0) : { x: 0, y: 0 }), 4, 2], ['a run and a stop', (t) => (t % 3.5 < 2 ? way(0, true) : { x: 0, y: 0 }), 8, 2],
]) test(`the foot that carries him does not slide: ${name}`, () => { for (const build of ['m', 'f']) { const [v, n] = watch(keys, build, aim); assert.ok(v < most && n <= jerks, `${build}: ${v.toFixed(1)} mm a second, ${n} jerks`); } });
/** The same walk over an even slope, `a` metres up for each metre to the east and `b` to the north, whatever the city is like at that place. */
function tilted(a, b, f) { const was = {}, now = { on: true, h: (x, y) => x * a + y * b, grade: (x, y, o) => { o[0] = a; o[1] = b; return o; }, drop: () => 0 }; for (const k in now) { was[k] = Object.getOwnPropertyDescriptor(hills, k); Object.defineProperty(hills, k, { value: now[k], configurable: true, writable: true, enumerable: true }); } try { return f(); } finally { for (const k in now) { delete hills[k]; if (was[k]) Object.defineProperty(hills, k, was[k]); } } }
for (const [name, keys, most, jerks, aim] of [
  ['square corners', (t) => way(Math.floor(t / 1.6) % 4), 16, 15], ['a run and a stop', (t) => (t % 3.5 < 2 ? way(0, true) : { x: 0, y: 0 }), 8, 2], ['starting and stopping', (t) => (t % 2.5 < 1.2 ? way(0) : { x: 0, y: 0 }), 4, 2], ['zigzag', (t) => ({ x: t % 1.4 < 0.7 ? 1 : -1, y: 1 }), 28, 35], ['bends to the left and to the right with the mouse', (t) => ({ ...way(0), yaw: 3 * Math.sign(Math.sin(t * 1.3)) }), 45, 40], ['turning round while he walks', (t) => way(t % 3.2 < 1.6 ? 0 : 2), 18, 26],
]) test(`on a street of eight in a hundred it does not slide either: ${name}`, () => { for (const [a, b] of [[0.08, 0], [0, 0.08]]) tilted(a, b, () => { for (const build of ['m', 'f']) { const [v, n] = watch(keys, build, aim); assert.ok(v < most && n <= jerks, `${build}, ${a} ${b}: ${v.toFixed(1)} mm a second, ${n} jerks`); } }); });
