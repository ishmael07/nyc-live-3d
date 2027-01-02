// The lamps of the car one drives: what each of them tells the light on the road, and the lever for the indicator.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBeams, warm } from '../src/walk/gfx/beams.js';
import { NIGHT, LAMPS, BEAM } from '../src/walk/gfx/lamplight.js';
import { body, drive, STEP } from '../src/walk/play/car/physics.js';
import { MODELS } from '../src/walk/cars/models.js';
import { readFileSync } from 'node:fs';
const src = (f) => readFileSync(new URL(`../src/walk/${f}`, import.meta.url), 'utf8'), ROW = [2.33, 0.66, 0.66, -2.44, 0.7, 0.88], bit = (w, q) => Math.floor(w / q) % 2;
function night(c, now = 0) { // what the light on the road is told about one car
  const walk = { me: { x: 0, y: 6, z: 0 }, lamps: null, traffic: { group: new THREE.Group(), cars: [], extra: [c], buses: [] }, people: null }, B = createBeams({ walk, low: false, rowOf: () => ROW }), camera = new THREE.PerspectiveCamera(); camera.position.set(-4, 0, 1.7); for (let i = 0; i < 40; i++) B.update({ dt: 0.033, now, camera }, 1, 0, 1); const r = { w: NIGHT.uCd.value[0].w, red: NIGHT.uCc.value[0].y }; B.dispose(); return r;
}
const car = (o = {}) => ({ x: 0, y: 0, h: 0, z: 0, t: 0, v: 8, brake: 0, id: 2, len: 4.9, w: 1.84, on: 1, sig: 0, ...o });
test('high beam, reversing lamp and indicators reach the road, each as its own bit, and the warm lamps stay what they were', () => {
  const base = night(car()).w; assert.equal(base, warm(car())); assert.equal(bit(night(car({ beam: true })).w, 2), 1); assert.equal(bit(night(car({ rev: true, v: -2 })).w, 4), 1);
  const on = 0, off = 1000 * 0.8 / 1.45; assert.equal(night(car({ sig: 1 }), on).w - base, 8, 'left'); assert.equal(night(car({ sig: -1 }), on).w - base, 16, 'right'); assert.equal(night(car({ sig: 2 }), on).w - base, 24, 'all four'); assert.equal(night(car({ sig: 2 }), off).w, base, 'dark between two flashes');
});
test('who backs up does not show his brake lamps for it, who brakes shows them in full', () => { const r = night(car({ rev: true, v: -2 })).red, b = night(car({ brake: 0.1 })).red; assert.ok(r < 5, `${r}`); assert.ok(b > 35, `${b}`); });
test('the gearbox lights the reversing lamps and the pedal the brake lamps', () => {
  const M = MODELS.camry, c = { t: M.t, as: 'camry', model: 'camry', no: 3, x: 0, y: 0, h: 0, v: 0, len: 4.9, w: 1.84, steer: 0 }; body(c).on = true; const go = (i, s) => { for (let k = 0; k < s * 60; k++) drive(c, i, STEP, { slick: 1 }); }; go({ gas: 1 }, 3); assert.ok(!c.rev && !c.brake); go({ brake: 0.2 }, 0.3); assert.equal(c.brake, 1); go({ brake: 1 }, 6); assert.ok(c.v < -0.5 && c.rev, 'backs up'); assert.equal(c.brake, 0); go({ gas: 1 }, 0.25); assert.equal(c.brake, 1, 'the gas stops a car that rolls back'); go({ gas: 1 }, 3); assert.ok(!c.rev && c.v > 1);
});
test('the low beam has its edge and the high beam goes over it', () => {
  const g = (u, v, hi) => { const e = Math.exp, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, cut = -0.01 + 0.24 * Math.min(0.11, Math.max(0, -u)), q = (a, b, c, d) => e(-0.5 * (((u - a) / c) ** 2 + ((v - b) / d) ** 2)); return step(cut + 0.014, cut - 0.01, v) * (q(-0.03, -0.03, 0.085, 0.022) + 0.3 * q(-0.02, -0.06, 0.26, 0.055) + 0.1 * q(0, -0.14, 0.55, 0.13)) + 0.004 + (hi ? 0.95 * q(0, 0.004, 0.07, 0.028) + 0.28 * q(0, -0.005, 0.24, 0.06) : 0); };
  assert.ok(g(0.05, 0.02, false) < 0.02, 'an oncoming driver is not blinded'); assert.ok(g(0, 0.01, true) > 0.9); assert.ok(g(-0.03, -0.03, false) > 0.9); for (const k of ['.070,.028', '.24,.060', '.95*exp', '.28*exp']) assert.ok(BEAM.includes(k), `the same curve as in the shader: ${k}`); assert.ok(LAMPS.includes('far2(u)'));
});
test('the lever: a key sets it, the same key or the end of the bend takes it back', () => {
  const s = src('play/drive.js'), from = s.indexOf('function byHand'), to = s.indexOf('const LEVER'), f = new Function('ctl', 'play', 'inp', 'LEVER', 'abs', `${s.slice(from, to)}; return byHand;`), keys = new Set(), inp = { steer: 0 }, c = {}, hand = f({ take: (k) => keys.delete(k) }, { sound() {} }, inp, [['sigl', 1], ['sigr', -1], ['shove', 2]], Math.abs), press = (k) => { keys.add(k); return hand(c); };
  assert.equal(hand(c), 0); assert.equal(press('sigl'), 1); assert.equal(press('sigl'), 0); assert.equal(press('sigr'), -1); inp.steer = 0.8; assert.equal(hand(c), -1); inp.steer = 0.02; assert.equal(hand(c), 0, 'it jumps back after the bend'); assert.equal(press('sigl'), 1); assert.equal(press('sigr'), -1); inp.steer = -0.8; hand(c); inp.steer = 0; assert.equal(hand(c), -1, 'a bend to the other side leaves it'); assert.equal(press('shove'), 2); inp.steer = 0.8; hand(c); inp.steer = 0; assert.equal(hand(c), 2);
  const k = src('controls.js'); for (const [a, b] of [['Comma', 'sigl'], ['Period', 'sigr'], ['KeyX', 'shove'], ['KeyL', 'lights']]) assert.ok(k.includes(`${a}: '${b}'`));
});
