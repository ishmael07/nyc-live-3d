// The hands between the keys and the car: a tap is a small correction at any speed, holding gives more, nothing jumps, and the car follows the street while nobody steers.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { body, drive, STEP } from '../src/walk/play/car/physics.js';
import { createHands, glide, lineOf } from '../src/walk/play/car/hands.js';
import { MODELS } from '../src/walk/cars/models.js';
import { carOf } from '../src/walk/cars/kinds.js';

const MPH = 0.44704, G = 9.81, W = { slick: 1 }, abs = Math.abs, KEYS = { x: 0, keys: true, feet: true, gas: 0, brake: 0, kick: false, hand: false };
const car = (name, mph = 0, x = 0, y = 0, h = 0) => { const [t, no] = carOf(name), M = MODELS[name], c = { t, no, x, y, h, v: mph * MPH, len: M.size[0], w: M.size[1], steer: 0, r: 0.34 }; body(c).on = true; c.b.vx = c.v * Math.cos(h); c.b.vy = c.v * Math.sin(h); return c; };
/** Drives s seconds; ask(t) → what the keys say, o: as in step(). gas: keeps the speed. Returns the hardest pull to the side in g, and how suddenly it came in g/s. */
const go = (c, H, s, ask, o = {}, each) => { const v0 = c.v; let side = 0, jerk = 0, was = (c.b.yr * c.v) / G; for (let t = 0; t < s; t += STEP) { const i = H.step(c, { ...KEYS, ...ask(t) }, STEP, o); drive(c, { ...i, gas: i.gas || (c.v < v0 ? 0.3 : 0) }, STEP, W); const a = (c.b.yr * c.v) / G; side = Math.max(side, abs(a)); jerk = Math.max(jerk, abs(a - was) / STEP); was = a; each?.(c, t); } return { side, jerk }; };
const tap = (name, mph, hold, x = -1) => { const c = car(name, mph), r = go(c, createHands(), hold + 2, (t) => ({ x: t < hold ? x : 0 })); return { ...r, h: c.h, yr: c.b.yr, y: c.y }; };

test('a tap is a small correction, whatever the car and the speed; then it goes straight on', () => {
  for (const n of ['camry', 'huracan', 'crown', 'truck', 'f150']) for (const mph of [20, 30, 45, 60, 75]) { const a = tap(n, mph, 0.15), b = tap(n, mph, 0.3), at = `${n} at ${mph}`; assert.ok(a.h > 0.002, `${at} does answer: ${a.h}`); assert.ok(b.h > a.h && b.h < (mph < 25 ? 0.36 : 0.27), `${at}: ${b.h.toFixed(3)}`); assert.ok(b.side < 1.1, `${at}: ${b.side.toFixed(2)} g`); assert.ok(b.jerk < 6, `${at}: ${b.jerk.toFixed(1)} g/s`); assert.ok(abs(b.yr) < 0.03, `${at} still turns: ${b.yr}`); }
  const l = tap('camry', 30, 0.3, -1), r = tap('camry', 30, 0.3, 1); assert.ok(abs(l.h + r.h) < 1e-4, 'the same to both sides');
});
test('whoever keeps it down gets round a street corner, and never slides off a fast road', () => {
  for (const n of ['camry', 'huracan', 'crown', 'f150']) { const c = car(n, 15), H = createHands(); let t90 = 0; go(c, H, 4, () => ({ x: -1 }), {}, (q, t) => { if (!t90 && abs(q.h) > Math.PI / 2) t90 = t; }); assert.ok(t90 > 0.8 && t90 < 2.8, `${n}: round after ${t90.toFixed(1)} s`); for (const mph of [45, 70]) { const d = car(n, mph), r = go(d, createHands(), 2.5, () => ({ x: 1 })); assert.ok(r.side < 1.14 * d.b.K.grip, `${n} at ${mph}: ${r.side.toFixed(2)} g`); assert.ok(abs(d.b.slide) < 0.2, `${n} at ${mph} slides ${d.b.slide}`); } }
});
test('on a ramp: who holds the key at 40 or 55 mph is round a bend within a second, not after two', () => {
  for (const [mph, deg, m] of [[40, 15, 1.6], [55, 11, 1.4], [70, 8, 1.2]]) { const c = car('camry', mph); go(c, createHands(), 1, () => ({ x: -1 })); assert.ok(abs(c.h) * 57.3 > deg, `${mph} mph: ${(abs(c.h) * 57.3).toFixed(1)} degrees`); assert.ok(abs(c.y) > m, `${mph} mph: ${abs(c.y).toFixed(1)} m`); }
});
test('from one side to the other the wheel goes through the middle without a jump, and it always comes back to it', () => {
  const c = car('camry', 40), H = createHands(); let was = 0, v0 = 0, dv = 0; go(c, H, 6, (t) => ({ x: t < 1 ? -1 : t < 2 ? 1 : 0 }), {}, () => { const v = (H.out.steer - was) / STEP; dv = Math.max(dv, abs(v - v0)); v0 = v; was = H.out.steer; }); assert.ok(dv < 1.3, `the speed of the wheel jumps by ${dv.toFixed(2)}`); assert.ok(abs(H.out.steer) < 1e-3);
});
test('the gas is squeezed: a brisk start, not a catapult; held it gives all there is, with Shift at once', () => {
  const at = (n, s, w = {}) => { const c = car(n), H = createHands(); for (let t = 0; t < s; t += STEP) drive(c, H.step(c, { ...KEYS, gas: 1, ...w }, STEP), STEP, W); return [c.v / MPH, H.out.gas]; };
  for (const n of ['camry', 'huracan', 'tesla', 'truck']) { const [v, g] = at(n, 1); assert.ok(v > 2.5 && v < 11, `${n}: ${v.toFixed(1)} mph after a second`); assert.ok(g < 0.85 || n === 'truck', `${n} ${g}`); assert.ok(at(n, 3.5)[1] > 0.97); } assert.ok(at('huracan', 1, { kick: true })[0] > 1.6 * at('huracan', 1)[0]); assert.ok(at('camry', 9.6)[0] > 55);
});
test('the brake bites in the same moment and wins over the gas; let go, both are off', () => {
  const c = car('camry', 40), H = createHands(); H.step(c, { ...KEYS, brake: 1 }, STEP); assert.ok(H.out.brake > 0.14); go(c, H, 0.15, () => ({ brake: 1 })); assert.ok(H.out.brake > 0.35); go(c, H, 0.6, () => ({ brake: 1, gas: 1 })); assert.ok(H.out.brake > 0.97 && H.s.gas < 0.02); go(c, H, 0.5, () => ({})); assert.ok(H.out.brake === 0 && H.out.gas === 0);
  for (const [mph, m] of [[25, 9.5], [40, 21], [60, 44]]) { const d = car('camry', mph), Q = createHands(); for (let t = 0; t < 8 && d.v > 0.2; t += STEP) drive(d, Q.step(d, { ...KEYS, brake: 1 }, STEP), STEP, W); assert.ok(d.x < m, `from ${mph}: ${d.x.toFixed(1)} m`); }
});
test('a slow computer moves the wheel the same way as a quick one', () => {
  const at = (dt) => { const k = { a: 0, v: 0 }; for (let n = 0; n < Math.round(0.3 / dt); n++) glide(k, 'a', 'v', 1, 0.34, dt); return k.a; }; for (const dt of [1 / 30, 1 / 10]) assert.ok(abs(at(dt) - at(1 / 120)) < 1e-9); const k = { a: 0, v: 0 }; let top = 0; for (let n = 0; n < 400; n++) { glide(k, 'a', 'v', 1, 0.3, 1 / 60); top = Math.max(top, k.a); } assert.ok(top <= 1, 'never swings over');
});
/** A street: straight for 60 m, then a bend with a radius of r metres, as points. */
const street = (r, side = 1) => { const P = []; for (let x = -40; x <= 60; x += 20) P.push(x, 0); for (let a = 0.1; a < 1.6; a += 0.1) P.push(60 + r * Math.sin(a), side * r * (1 - Math.cos(a))); const e = { pts: P, box2: [1e9, 1e9, -1e9, -1e9] }; for (let i = 0; i < P.length; i += 2) { e.box2[0] = Math.min(e.box2[0], P[i]); e.box2[1] = Math.min(e.box2[1], P[i + 1]); e.box2[2] = Math.max(e.box2[2], P[i]); e.box2[3] = Math.max(e.box2[3], P[i + 1]); } return e; };
const along = (c, big, s, ask = () => ({}), each) => { const H = createHands(), o = { help: true, line: null }, L = {}; let k = 0; return go(c, H, s, ask, o, (q, t) => { if (k++ % 8 === 0) o.line = lineOf([big], q.x, q.y, q.h, q.v, 9, L); each?.(q, t, H); }); };
test('the help: nobody steers and the car stays in its lane round the bend, both ways, left and right; off, it goes straight on', () => {
  for (const side of [1, -1]) for (const way of [1, -1]) { const big = [[0, street(120, side)]]; if (way < 0) { const P = big[0][1].pts, Q = []; for (let i = P.length - 2; i >= 0; i -= 2) Q.push(P[i], P[i + 1]); big[0][1].pts = Q; } const c = car('camry', 28, 0, -2, 0.02); let off = 0; const r = along(c, big, 13, undefined, (q) => { if (q.x > 60) off = Math.max(off, abs(abs(Math.hypot(q.x - 60, q.y - side * 120) - 120) - 2)); }); assert.ok(abs(c.h) > 0.75 && Math.sign(c.h) === side, `turned by ${c.h.toFixed(2)}`); assert.ok(off < 1.7, `${off.toFixed(2)} m out of its lane`); assert.ok(r.side < 0.3); }
  const c = car('camry', 28, 0, -2, 0.02); go(c, createHands(), 6, () => ({}), { help: false }); assert.ok(abs(c.h) < 0.05);
});
test('the help never fights: a change of lane stays changed, a turn into another street is his own, and a crossing street does not pull', () => {
  const S = { pts: [-60, 0, 0, 0, 40, 0, 300, 0], box2: [-60, 0, 300, 0] }, c = car('camry', 30, -30, -2); let y1 = 0; along(c, [[0, S]], 7, (t) => ({ x: t < 0.25 ? -1 : 0 }), (q, t) => { if (t < 1.6) y1 = q.y; }); assert.ok(y1 > -1.7, `went over: ${y1.toFixed(1)}`); assert.ok(c.y > y1 - 0.6 && abs(c.h) < 0.03, `stays there: ${c.y.toFixed(1)}, ${c.h.toFixed(3)}`);
  const cross = { pts: [0, -80, 0, 80], box2: [0, -80, 0, 80] }; assert.equal(lineOf([[[0, cross]]], 0.5, 0, 0, 12), null); const d = car('camry', 15, -30, -2), r = along(d, [[0, S]], 3.2, () => ({ x: -1 })); assert.ok(d.h > 1.4 || d.h < -1.4, `${d.h}`); assert.ok(r.side < 0.9);
});
test('the keys by their own clock: a tap between two pictures of a slow computer counts for as long as it was, and is not lost', async () => {
  const on = {}, el = () => ({ append() {}, addEventListener() {}, style: {}, firstChild: { style: {} } }), was = {}; let now = 1000; const clock = performance.now; for (const [k, v] of Object.entries({ matchMedia: () => ({ matches: false }), addEventListener: (k, f) => (on[k] ||= f), document: { createElement: el, activeElement: null, body: {} } })) { was[k] = globalThis[k]; globalThis[k] = v; } performance.now = () => now;
  try {
    const { createControls } = await import('../src/walk/controls.js'), root = el(), c = createControls(root), key = (n, code, t, o = {}) => on[n]({ code, target: root, timeStamp: t, preventDefault() {}, stopImmediatePropagation() {}, ...o }), read = (t) => { now = t; c.read({}, 0.1); return c.part('left'); }; c.set(true); read(1000);
    key('keydown', 'KeyA', 1020); key('keyup', 'KeyA', 1050); assert.ok(abs(read(1100) - 0.3) < 1e-9, '30 of 100 ms'); assert.equal(read(1200), 0);
    key('keydown', 'KeyA', 1280); assert.ok(abs(read(1300) - 0.2) < 1e-9); key('keydown', 'KeyA', 1350, { repeat: true }); assert.equal(read(1400), 1); key('keyup', 'KeyA', 1450); assert.ok(abs(read(1500) - 0.5) < 1e-9); assert.equal(read(1600), 0);
    key('keydown', 'ArrowLeft', 1600); on.blur(); assert.equal(read(1700), 0, 'another window has the keys');
  } finally { performance.now = clock; for (const k in was) if (was[k] === undefined) delete globalThis[k]; else globalThis[k] = was[k]; }
});
test('S stops the car and then takes it backwards, and W takes it forwards again; the gear goes in once and stays in', () => {
  for (const n of ['camry', 'huracan', 'tesla', 'truck', 'crown']) for (const mph of [0, 20, 45]) { const c = car(n, mph), H = createHands(); let turns = 0, was = false; const run = (s, w) => { for (let t = 0; t < s; t += STEP) { drive(c, H.step(c, { ...KEYS, ...w }, STEP), STEP, W); if (c.b.back !== was) { was = c.b.back; turns++; } } };
    run(mph ? 7 : 2, { brake: 1 }); assert.ok(c.b.back && c.b.vx < -1, `${n} from ${mph}: ${c.b.vx.toFixed(2)} m/s`); assert.equal(turns, 1, `${n} from ${mph}`); run(3.5, { gas: 1 }); assert.ok(!c.b.back && c.b.vx > 1, `${n} forwards: ${c.b.vx.toFixed(2)}`); assert.equal(turns, 2); run(6, { brake: 1 }); run(2, {}); assert.ok(!c.b.back || c.b.vx < 0); }
  const c = car('camry'), H = createHands(); for (let t = 0; t < 2; t += STEP) drive(c, H.step(c, { ...KEYS, brake: 0.7, feet: false }, STEP), STEP, W); assert.ok(c.b.vx < -0.8, 'with a trigger too');
});
