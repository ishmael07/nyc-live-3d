// Driving: every type of car behaves like the car it is, nothing goes through anything, and what meets loses speed the way it should.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, body, drive, STEP, COAST, slick, wrap } from '../src/walk/play/car/physics.js';
import { walls, cars, overlap, person, hurt, hull, loose } from '../src/walk/play/car/crash.js';

const NAMES = ['sedan', 'suv', 'cab', 'cab2', 'van', 'truck', 'big', 'cab3', 'police', 'pickup', 'mini', 'hatch', 'wagon', 'boxer', 'old'], T = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const make = (t, o = {}) => { const c = { t, x: 0, y: 0, h: 0, v: 0, len: t === 5 ? 7 : 4.8, w: t === 5 ? 2.38 : 1.88, steer: 0, ...o }; body(c).on = true; return c; }, W = { slick: 1 }, run = (c, s, i, w = W) => { for (let k = 0; k < s * 60; k++) drive(c, typeof i === 'function' ? i(k / 60, c) : i, STEP, w); return c; };
const to60 = (t) => { const c = make(t); for (let k = 0; k < 2400; k++) { drive(c, { gas: 1 }, STEP, W); if (c.v > 26.8) return k / 60; } return 99; };

test('weight and power: each type pulls, brakes and turns like what it is', () => {
  const s = Object.fromEntries(NAMES.map((n, i) => [n, to60(i)])); for (const n of NAMES) assert.ok(s[n] > 4 && s[n] < 22, `${n}: ${s[n]} s to sixty`); assert.ok(s.truck > s.sedan * 1.6 && s.police < s.sedan * 0.85 && s.big < s.suv);
  const stop = (t, w = W) => { const c = make(t); body(c); c.b.vx = 20; c.v = 20; run(c, 12, { brake: 1 }, w); assert.ok(abs(c.v) < 0.3 || c.b.back); return c; }, abs = Math.abs; const way = (t, w) => { const c = make(t); c.b.vx = 20; let n = 0; while (c.b.vx > 0.4 && n++ < 1200) drive(c, { brake: 1 }, STEP, w || W); return c.x; }; stop(0);
  assert.ok(way(T.sedan) < way(T.van) && way(T.van) < way(T.truck)); assert.ok(way(T.sedan, { slick: slick({ white: 1 }) }) > way(T.sedan) * 1.4, 'snow'); assert.ok(way(T.sedan, { slick: slick({ wet: 1 }) }) > way(T.sedan) * 1.2, 'rain');
  const bend = (t) => { const c = make(t, {}); c.b.vx = 12; run(c, 1.2, { gas: 0.3, steer: -1 }); return c.h; }; assert.ok(bend(T.hatch) > bend(T.truck) * 1.2); assert.ok(bend(T.hatch) > 0.7, 'left on the stick is left on the road');
});
test('the car stands still when nobody touches it, goes back on the brake, and never gains speed from nothing', () => {
  const c = make(0); run(c, 5, {}); assert.ok(Math.hypot(c.x, c.y) < 0.01); run(c, 3, { brake: 1 }); assert.ok(c.v < -2 && c.x < -2, 'backwards'); run(c, 2, { gas: 1 }); assert.ok(c.v > 2, 'and forward again');
  for (let t = 0; t < KINDS.length; t++) { const d = make(t); d.b.vx = 22; d.b.vy = 6; d.b.yr = 2.4; let e = Infinity; for (let k = 0; k < 600; k++) { drive(d, COAST, STEP, W); const E = d.b.m * (d.b.vx ** 2 + d.b.vy ** 2) + d.b.i * d.b.yr ** 2; assert.ok(E <= e * 1.0005 + 1, `${NAMES[t]} at ${k}: ${E} after ${e}`); e = E; } assert.ok(e < 5, `${NAMES[t]} comes to rest`); }
});
test('the hand brake throws the back out, the wheel catches it again', () => {
  const c = make(T.sedan); c.b.vx = 15; let out = 0; run(c, 0.8, (t, q) => { out = Math.max(out, Math.abs(q.b.slide)); return { steer: -1, hand: true }; }); assert.ok(out > 0.25, `slides by ${out}`); assert.ok(c.b.skid > 0.2, 'the tyres cry'); run(c, 2, { gas: 0.6 }); assert.ok(Math.abs(c.b.slide) < 0.12, 'straight again'); assert.ok(c.v > 4);
});
test('the body dips on the brakes, leans out of the bend, and the gears go up one after the other', () => {
  const c = make(T.old); c.b.vx = 18; run(c, 0.4, { brake: 1 }); assert.ok(c.dip > 0.03); const d = make(T.big); d.b.vx = 13; run(d, 0.6, { gas: 0.3, steer: -1 }); assert.ok(d.lean > 0.04, 'to the right in a left bend'); const e = make(T.sedan); let last = 1; run(e, 14, () => { assert.ok(e.b.gear - last <= 1); last = e.b.gear; return { gas: 1 }; }); assert.ok(e.b.gear >= 4 && e.b.rpm > 2000);
});
/** A street of the simplest kind: walls to both sides, one across, a post. */
const LINES = [[-50, 6, 200, 6], [-50, -6, 200, -6], [60, -6, 60, 6]], POST = [30, 0, 0.2];
const touch = (q, r) => { let hit = false; for (const [ax, ay, bx, by] of LINES) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - ay) * dy) / (dx * dx + dy * dy))), ex = q[0] - ax - dx * t, ey = q[1] - ay - dy * t, d = Math.hypot(ex, ey); if (d < r && d > 1e-6) { q[0] += (ex / d) * (r - d); q[1] += (ey / d) * (r - d); hit = true; } } const ex = q[0] - POST[0], ey = q[1] - POST[1], d = Math.hypot(ex, ey), R = r + POST[2]; if (d < R && d > 1e-6) { q[0] += (ex / d) * (R - d); q[1] += (ey / d) * (R - d); hit = true; } return hit; };
const corners = (c) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [c.x + a * (c.len / 2) * Math.cos(c.h) - b * (c.w / 2) * Math.sin(c.h), c.y + a * (c.len / 2) * Math.sin(c.h) + b * (c.w / 2) * Math.cos(c.h)]);
test('no wall and no post lets a car through, at any speed and angle', () => {
  for (let k = 0; k < 160; k++) { const t = k % KINDS.length, h = ((k * 37) % 100) / 100 - 0.5, c = make(t, { x: -20 + (k % 7), y: ((k * 13) % 5) - 2, h, r: 0.3 }); c.b.vx = Math.cos(h) * (10 + (k % 9) * 4); c.b.vy = Math.sin(h) * (10 + (k % 9) * 4); let worst = 0;
    for (let s = 0; s < 240; s++) { const n = Math.max(1, Math.ceil(Math.hypot(c.b.vx, c.b.vy) * STEP / 0.25)); for (let q = 0; q < n; q++) { drive(c, { gas: 1, steer: Math.sin(s / 40 + k) }, STEP / n, W); const o = walls(c, touch); if (o) worst = Math.max(worst, o.speed); } if (s % 5 === 0) for (const [x, y] of corners(c)) assert.ok(Math.abs(y) < 6.35 && x < 60.35, `${NAMES[t]} ${k}: a corner at ${x.toFixed(1)}, ${y.toFixed(1)}`); }
    assert.ok(worst > 0.5, 'it did hit something'); }
});
test('two cars: the light one flies, nothing is gained, and a clip at the tail spins', () => {
  const a = make(T.truck, { h: 0 }), b = make(T.hatch, { x: 6.1, h: 0, w: 1.77, len: 4.08 }); a.b.vx = 12; let hit = null; for (let k = 0; k < 60 && !hit; k++) { drive(a, {}, STEP, W); drive(b, {}, STEP, W); hit = cars(a, b); } assert.ok(hit && hit.speed > 9); assert.ok(b.b.vx > 9 && a.b.vx > 7.5, 'the truck hardly notices'); assert.ok(!overlap(a, b), 'apart again'); const p = a.b.m * a.b.vx + b.b.m * b.b.vx; assert.ok(p < a.b.m * 12.1);
  const c = make(0, { x: 0, y: 0, h: Math.PI / 2 }), d = make(0, { x: -2, y: -6 }); c.h = 0; d.h = Math.PI / 2; d.b.vx = 0; d.b.vy = 11; d.b.yr = 0; hit = null; for (let k = 0; k < 90 && !hit; k++) { drive(d, {}, STEP, W); hit = cars(d, c); } assert.ok(hit); assert.ok(Math.abs(c.b.yr) > 0.6, `spins: ${c.b.yr}`);
});
test('a person in front feels the car, one beside it does not', () => { const c = make(0); c.b.vx = 9; assert.ok(person(c, { x: 2.5, y: 0.3 }) > 8); assert.equal(person(c, { x: 0, y: 2 }), 0); assert.ok(person(c, { x: 0, y: 1.1 }) < 2, 'brushed by the flank'); });
test('damage: a tap costs nothing, a wall at forty does, and four of those are the end', () => {
  const c = make(0), k = (speed) => hurt(c, { x: 2.4, y: 0, speed, rub: 0 }, c.b.K.tough); k(1.5); assert.equal(c.b.health, 100); const one = k(18); assert.equal(one.side, 0); assert.ok(one.lost > 20 && one.lost < 70); k(18); k(18); k(18); k(18); assert.equal(c.b.health, 0); c.b.on = true; run(c, 2, { gas: 1 }); assert.ok(c.v < 0.1, 'a dead engine pulls nothing');
});
test('wedged in: there is always a way out', () => { const c = make(0, { y: 5.6, h: 1.2 }), free = (x, y, h) => Math.abs(y) < 3 && x < 55; const p = loose(c, free); assert.ok(p && free(...p)); assert.ok(hull(c).length > 20); });
