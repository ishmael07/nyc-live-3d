// The car one drives against the real one: the time to sixty and the way to a stop as they were measured with the real cars, a brake that bites at once and holds straight, and no way back that nobody asked for.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, body, drive, made, slick, turnTo, STEP } from '../src/walk/play/car/physics.js';
import { MODELS } from '../src/walk/cars/models.js';
import { carOf } from '../src/walk/cars/kinds.js';

const MPH = 0.44704, G = 9.81, DRY = { slick: 1 }, WET = { slick: slick({ wet: 1 }) }, SNOW = { slick: slick({ white: 1 }) };
const car = (name, mph = 0) => { const [t, no] = carOf(name), M = MODELS[name], c = { t, no, x: 0, y: 0, h: 0, v: mph * MPH, len: M.size[0], w: M.size[1], steer: 0, r: 0.34 }; body(c).on = true; c.b.vx = c.v; return c; };
const sixty = (name) => { const c = car(name); for (let k = 1; k < 2400; k++) { drive(c, { gas: 1 }, STEP, DRY); if (c.v > 60 * MPH) return k / 60; } return 99; };
const stop = (name, w = DRY, mph = 60, steer = 0) => { const c = car(name, mph + 0.6); for (let k = 0; k < 20; k++) drive(c, { gas: 0.12 }, STEP, w); const v = c.v, x = c.x, y = c.y; let bite = 0, k = 0, skew = 0; for (; k < 3000 && Math.hypot(c.b.vx, c.b.vy) > 0.02; k++) { const u = c.v; drive(c, { brake: 1, steer }, STEP, w); if (!bite && (u - c.v) * 60 > ((w === SNOW ? 0.24 : w === WET ? 0.6 : 0.85) * (v * v)) / (2 * MODELS_STOP(name))) bite = (k + 1) / 60; skew = Math.max(skew, Math.abs(c.b.slide)); } return { way: Math.hypot(c.x - x, c.y - y) * ((mph * MPH) / v) ** 2, c, bite, skew, side: c.y - y, s: k / 60 }; };
const MODELS_STOP = (n) => REAL[n]?.[1] || 38;
/** seconds to sixty, metres from sixty to a stop */
const REAL = { camry: [7.5, 37.5], crv: [8.5, 38], m4: [3.9, 32], p911: [3.7, 31], huracan: [3, 30.5], tahoe: [7.4, 41], van: [10.5, 46], truck: [18, 50], tesla: [5.3, 37], f150: [6.2, 42], cop: [6.2, 39], crown: [8.7, 43] };

test('to sixty and back to a stop like the real car; longer in the rain, three times as long on snow', () => {
  for (const [n, [s, m]] of Object.entries(REAL)) { const a = sixty(n), d = stop(n), w = stop(n, WET).way / d.way, i = stop(n, SNOW).way / d.way; if (process.env.SHOW) console.log(n.padEnd(8), `0-60 ${a.toFixed(1)} s (${s}), 60-0 ${d.way.toFixed(1)} m (${m}), wet x${w.toFixed(2)}, snow x${i.toFixed(2)}, bites after ${d.bite.toFixed(2)} s`); assert.ok(Math.abs(a - s) < s * 0.07, `${n}: ${a.toFixed(1)} s to sixty, really ${s}`); assert.ok(Math.abs(d.way - m) < m * 0.05, `${n}: ${d.way.toFixed(1)} m to a stop, really ${m}`); assert.ok(w > 1.2 && w < 1.45, `${n}, wet: ${w}`); assert.ok(i > 2.6 && i < 3.5, `${n}, snow: ${i}`); assert.ok(d.bite > 0 && d.bite <= 0.15, `${n} bites after ${d.bite} s`); }
});
test('no model is out of its class: every one stops in 29 to 51 m and gets to sixty', () => { for (const n of Object.keys(MODELS)) { const d = stop(n).way, a = sixty(n); assert.ok(d > 29 && d < 51, `${n}: ${d.toFixed(1)} m`); assert.ok(a > 2.7 && a < 19, `${n}: ${a.toFixed(1)} s`); } });
test('on the brakes it stays straight, and it can still be steered', () => {
  for (const n of Object.keys(REAL)) for (const w of [DRY, WET, SNOW]) { const a = stop(n, w); assert.ok(Math.abs(a.side) < 0.3 && Math.abs(a.c.h) < 0.03, `${n}: ${a.side.toFixed(2)} m to the side, turned by ${a.c.h.toFixed(3)}`); const b = stop(n, w, 45, -0.5); assert.ok(b.side > (w === SNOW ? 2 : 2.5), `${n} goes round something: ${b.side.toFixed(1)} m`); assert.ok(b.skew < 0.5, `${n} does not spin: ${b.skew.toFixed(2)}`); }
});
test('it comes to rest once: a small nod, then nothing moves any more', () => {
  for (const n of Object.keys(REAL)) { const c = car(n, 30); let t = 0, x = 0, low = 0, far = 0; for (let k = 0; k < 400; k++) { drive(c, { brake: 1, park: true }, STEP, DRY); if (!t && c.v < 0.01) { t = k; x = c.x; } if (t && k > t) { low = Math.min(low, c.dip); assert.ok(Math.abs(c.x - x) < 0.02, `${n} creeps ${(c.x - x).toFixed(3)} m`); } if (t && k > t + 130) far = Math.max(far, Math.abs(c.dip)); } assert.ok(t > 60 && t < 150); assert.ok(low < -0.006 && low > -0.05, `${n} nods by ${low.toFixed(3)}`); assert.ok(far < 0.008, `${n} still sways by ${far.toFixed(3)}`); }
});
test('the brake is the way back only for who asks for it: let go and pressed again, or held down for a while', () => {
  const c = car('camry', 30); let t = 0, back = 0; for (let k = 0; k < 400 && !back; k++) { drive(c, { brake: 1 }, STEP, DRY); if (!t && c.v < 0.01) t = k; if (c.v < -0.1) back = k; } assert.ok((back - t) / 60 > 0.55 && (back - t) / 60 < 1.3, `goes back ${(back - t) / 60} s after it stood`);
  const d = car('camry', 30); while (d.v > 0.01) drive(d, { brake: 1 }, STEP, DRY); for (let k = 0; k < 12; k++) drive(d, { brake: 1 }, STEP, DRY); for (let k = 0; k < 600; k++) { drive(d, {}, STEP, DRY); } assert.ok(Math.abs(d.v) < 0.001, 'nobody on a pedal'); for (let k = 0; k < 24; k++) drive(d, { brake: 1 }, STEP, DRY); assert.ok(d.v < -0.3, `pressed again: ${d.v}`); for (let k = 0; k < 120; k++) drive(d, { gas: 1 }, STEP, DRY); assert.ok(d.v > 1, 'and forward again');
  const e = car('camry', 30); for (let k = 0; k < 900; k++) { drive(e, { brake: 0.5, park: true }, STEP, DRY); assert.ok(e.v > -0.01, 'never while something else has the keys'); } const f = car('camry', 30); for (let k = 0; k < 600; k++) { drive(f, { brake: k % 30 < 24 ? 1 : 0, hand: false }, STEP, DRY); if (f.v > 1.5) assert.ok(!f.b.back); }
});
test('off the gas the engine holds back, gears change one after the other with a short dip', () => {
  const c = car('camry', 50); for (let k = 0; k < 120; k++) drive(c, {}, STEP, DRY); const lost = 50 * MPH - c.v; assert.ok(lost > 1 && lost < 2.6, `${lost.toFixed(2)} m/s in two seconds`); const e = car('tesla', 30); for (let k = 0; k < 120; k++) drive(e, {}, STEP, DRY); assert.ok(30 * MPH - e.v > 2.8, 'an electric one brakes with its motor');
  const a = car('camry'); let g = 1, dips = 0, was = 0; for (let k = 0; k < 600; k++) { const v = a.v; drive(a, { gas: 1 }, STEP, DRY); const n = a.b.gear; assert.ok(n - g <= 1 && n >= g); if (n > g) dips++; g = n; if (k > 30) { assert.ok(a.v > v - 1e-6, 'never slower on full gas'); } was = a.v; } assert.ok(dips >= 2 && was > 26);
});
test('keys turn the wheel at once at a walk and calmly on a fast road', () => {
  const go = (v) => { let s = 0, t = 0; while (s > -0.99 && t < 200) { s = turnTo(s, -1, v, STEP); t++; } return t / 60; }; assert.ok(go(2) < 0.2); assert.ok(go(27) > 0.45 && go(27) < 0.8); let s = -1, t = 0; while (s < 0) { s = turnTo(s, 0, 27, STEP); t++; } assert.ok(t / 60 < go(27), 'back quicker than it went'); assert.equal(turnTo(0.4, 0.4, 20, STEP), 0.4);
  const c = car('camry', 60); let q = 0; for (let k = 0; k < 9; k++) { q = turnTo(q, -1, c.v, STEP); drive(c, { gas: 0.3, steer: q }, STEP, DRY); } const ay = Math.abs(c.b.yr * c.v) / G; for (let k = 0; k < 90; k++) { q = turnTo(q, 0, c.v, STEP); drive(c, { gas: 0.3, steer: q }, STEP, DRY); } assert.ok(ay < 0.5, `a tap at sixty: ${ay.toFixed(2)} g`); assert.ok(c.h > 0.01 && c.h < 0.16, `turns it by ${c.h.toFixed(3)}`); assert.ok(Math.abs(c.b.yr) < 0.02, 'and then it goes straight on');
});
