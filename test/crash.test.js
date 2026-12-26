// Crashes: what is lost and what goes on. Momentum is never made and never lost, the sheet eats what a hard knock had, a row of cars passes the blow on, a bus is heavy but no wall.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { body, drive, STEP } from '../src/walk/play/car/physics.js';
import { cars, overlap, springy, crush, push, BUS } from '../src/walk/play/car/crash.js';
const make = (t, o = {}) => { const c = { t, x: 0, y: 0, h: 0, v: 0, len: t === 5 ? 7 : 4.8, w: t === 5 ? 2.38 : 1.88, steer: 0, ...o }; body(c).on = true; return c; };
test('a row of three passes the blow on, and the sum of what moves stays the same', () => {
  const L = [make(0, { v: 13 }), make(0, { x: 5.4 }), make(0, { x: 10.6 })], P = () => L.reduce((s, c) => s + c.b.m * c.b.vx, 0), p0 = P(); let most = 0; for (let k = 0; k < 90; k++) { for (const c of L) { c.x += c.b.vx * STEP; } for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) cars(L[i], L[j]); most = Math.max(most, Math.abs(P() - p0)); for (const c of L) assert.ok(Math.abs(c.b.vy) < 1e-6); }
  assert.ok(most < p0 * 1e-9, 'nothing made, nothing lost'); assert.ok(L[2].b.vx > 3.5 && L[2].b.vx > L[0].b.vx - 0.01, `the last one goes first: ${L.map((c) => c.b.vx.toFixed(1))}`); const E = L.reduce((s, c) => s + c.b.m * c.b.vx ** 2, 0); assert.ok(E < L[0].b.m * 169 * 0.42, 'the rest is in the sheet'); assert.ok(!overlap(L[0], L[1]) && !overlap(L[1], L[2]));
});
test('hard knocks do not spring back, soft ones do a little; 35 mph into a wall is some sixty centimetres', () => { assert.ok(springy(0.8) > 0.2 && springy(13) < 0.01); assert.ok(crush(15.6, 1500) > 0.5 && crush(15.6, 1500) < 0.62); });
test('into the side of a bus: the car stops, the bus is shoved by a hand', () => { const c = make(0, { v: 14, x: -4 }), b = { x: 0, y: 1, h: Math.PI / 2, v: 0, len: 12.4, w: 2.6 }; let k = null; for (let n = 0; n < 60 && !k; n++) { c.x += c.b.vx * STEP; k = cars(c, b, true); } assert.ok(k && k.speed > 12); assert.ok(c.b.vx < 2.2 && c.b.vx > -1); assert.ok(push.x > 0.8 && push.x < 2, `${push.x}`); assert.ok(Math.abs(push.x * BUS + c.b.m * c.b.vx - c.b.m * 14) < 1, 'the bus has what the car lost'); });
test('clipped at the tail it spins, hit in the middle it does not', () => { const hit = (y) => { const a = make(0, { x: 0, h: Math.PI / 2 }), d = make(0, { x: -6, y, v: 11 }); for (let n = 0; n < 60; n++) { drive(d, {}, STEP, { slick: 1 }); if (cars(d, a)) break; } return Math.abs(a.b.yr); }; assert.ok(hit(-1.9) > 1.2); assert.ok(hit(0) < 0.2); });
