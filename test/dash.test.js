// The instruments of the car one drives: what they say, and that the page is only touched where something has changed.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { reading, createDash, along, topOf } from '../src/walk/play/car/dash.js';
import { body, drive, STEP } from '../src/walk/play/car/physics.js';
import { MODELS } from '../src/walk/cars/models.js';
import { carOf } from '../src/walk/cars/kinds.js';
const car = (name, mph = 0) => { const [t, no] = carOf(name), M = MODELS[name], c = { t, no, x: 0, y: 0, h: 0, v: mph / 2.23694, len: M.size[0], w: M.size[1], steer: 0 }; body(c).on = true; c.b.vx = c.v; return c; };

test('speed in whole miles an hour, the gear, and which lamps are on', () => {
  const c = car('camry', 24.6); let o = reading(c, { gas: 1 }, { limit: 25 }); assert.equal(o.mph, 25); assert.equal(o.gear, 'D'); assert.equal(o.over, 0); assert.equal(o.lamp, 0); c.on = 1; c.sig = 1; o = reading(c, {}, { blink: true }); assert.ok(o.left && !o.right && o.lamp === 1); c.sig = 2; c.beam = true; o = reading(c, {}, { blink: true }); assert.ok(o.left && o.right && o.lamp === 2); assert.ok(!reading(c, {}, { blink: false }).left);
  c.v = -2; c.b.back = true; assert.equal(reading(c).gear, 'R'); assert.equal(reading(c).mph, 4); c.v = 0; c.b.back = false; assert.equal(reading(c, { hand: true }).gear, 'P'); assert.ok(reading(c, { hand: true }).hand); c.b.health = 20; assert.equal(reading(c).sick, 1); c.b.health = 0; assert.equal(reading(c).sick, 2); assert.equal(reading(c).gear, 'P');
});
test('the limit: a word of warning above it, red from more than ten over', () => { for (const [mph, l, over] of [[20, 25, 0], [25, 25, 0], [30, 25, 1], [35, 25, 1], [36, 25, 2], [60, 0, 0], [61, 50, 2], [58, 50, 1]]) assert.equal(reading(car('crv', mph), {}, { limit: l }).over, over, `${mph} where ${l} is allowed`); });
test('the arc: grows with the speed, has room for town, ends where the car does', () => { let was = -1; for (let v = 0; v <= 140; v += 5) { const k = along(v, 140); assert.ok(k > was && k <= 1); was = k; } assert.ok(along(25, 140) > 0.25); for (const n of Object.keys(MODELS)) { const K = car(n).b.K; assert.ok(topOf(K) >= 100 && topOf(K) <= 200 && topOf(K) % 20 === 0); } assert.equal(reading(car('huracan', 240)).arc, 1); });
test('revolutions climb and fall with the gears; an electric car shows power, and what the brakes win back', () => {
  const c = car('camry'); let high = 0, falls = 0, was = 0; for (let k = 0; k < 480; k++) { drive(c, { gas: 1 }, STEP, { slick: 1 }); const r = reading(c, { gas: 1 }).rev; if (k % 15 === 0) { if (r < was - 0.08) falls++; was = r; } high = Math.max(high, r); assert.ok(r >= 0 && r <= 1); } assert.ok(high > 0.8 && falls >= 1); assert.ok(reading(c).step >= 3);
  const e = car('tesla'); for (let k = 0; k < 240; k++) drive(e, { gas: 1 }, STEP, { slick: 1 }); assert.ok(reading(e, { gas: 1 }).ev && reading(e, { gas: 1 }).rev > 0.8); assert.equal(reading(e, { gas: 1 }).step, 0); for (let k = 0; k < 20; k++) drive(e, { brake: 1 }, STEP, { slick: 1 }); assert.ok(reading(e, { brake: 1 }).rev < -0.6); assert.ok(reading(e, {}).rev < 0);
});
/** As much of a page as it needs: every change is counted. */
const page = () => { let n = 0; const made = new Map(), node = () => { const o = { hidden: false, style: {}, offsetWidth: 1, className: '', set innerHTML(v) {}, set textContent(v) { o.text = String(v); n++; }, get textContent() { return o.text; }, setAttribute(k, v) { o[k] = v; n++; }, append() {}, classList: { set: new Set(), add(c) { this.set.add(c); n++; }, remove(c) { this.set.delete(c); n++; }, toggle(c, v) { v ? this.set.add(c) : this.set.delete(c); n++; } }, querySelector(q) { if (!made.has(q)) made.set(q, node()); return made.get(q); } }; return o; }; globalThis.document = { createElement: node }; return { get n() { return n; }, hud: node(), made }; };
test('the page is only touched where something has changed', () => {
  const P = page(), D = createDash(P.hud), c = car('camry', 30); D.show(c, {}, { limit: 25 }); assert.equal(P.made.get('.da-n').text, '30'); assert.equal(P.made.get('.da-lim b').text, '25'); const a = P.n; for (let k = 0; k < 100; k++) D.show(c, {}, { limit: 25 }); assert.equal(P.n, a, 'nothing has changed'); c.v += 0.45; D.show(c, {}, { limit: 25 }); assert.ok(P.n > a && P.n <= a + 4); assert.ok(D.el.classList.set.has('on')); D.hide(); assert.ok(!D.on && !D.el.classList.set.has('on'));
  let most = 0; D.show(c, {}, {}); for (let k = 0; k < 600; k++) { drive(c, { gas: 1 }, STEP, { slick: 1 }); const b = P.n; D.show(c, { gas: 1 }, { limit: 25 }); most = Math.max(most, P.n - b); } assert.ok(most <= 12, `${most} changes in one picture`); delete globalThis.document;
});
