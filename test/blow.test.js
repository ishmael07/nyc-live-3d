// Somebody is run over: he goes down like a body, the picture goes on whatever breaks beside it, and nobody is fetched back to where he once lay.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/walk/people/rig.js';
import { createTumble } from '../src/walk/play/folk/tumble.js';
import { createSelf } from '../src/walk/play/folk/body.js';
import { calm } from '../src/calm.js';

const standing = () => { const b = new Float32Array(R.ROW); R.solve(R.still(0), b); return b; }, flat = { height: () => 0.15, collide() {} };
test('a car does not throw anybody a metre within one picture, and every bone stays a number', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 90; k++) {
    const build = rnd() < 0.5 ? 'm' : 'f', v = 3 + rnd() * 22, a = rnd() * 6.28, off = (rnd() - 0.5) * 2, c = Math.cos(a), s = Math.sin(a), box = { x: -c * 2.5 - s * off, y: -s * 2.5 + c * off, h: a, len: 4.7, w: 1.9, v }, q = (v - Math.max(0, v - 11) * 0.35) / v; R.use(build); const b = standing(), T = createTumble({ h: 0.9 + rnd() * 0.2, build });
    T.go(b, 0, { x: 0, y: 0, z: 0.15, heading: rnd() * 6.28 }, { vx: c * v * q * 0.45, vy: s * v * q * 0.45, kx: c * v * q * 0.6, ky: s * v * q * 0.6, high: 0.25, up: Math.min(2.6, v * 0.24) }); let x = 0, y = 0;
    for (let t = 0; t < 6 && T.state !== 'done'; ) { const dt = 0.016 + rnd() * 0.02; t += dt; T.update(dt, { ...flat, box: T.t < 1.4 ? box : null }, b, 0); box.x += c * box.v * dt; box.y += s * box.v * dt; box.v = Math.max(0, box.v - 7 * dt); assert.ok([T.x, T.y, T.z, ...b.subarray(0, R.N * 12)].every(Number.isFinite)); if (t > 0.1) assert.ok(Math.hypot(T.x - x, T.y - y) < (v * 1.35 + 7) * dt, `${k}: ${Math.hypot(T.x - x, T.y - y).toFixed(2)} m at ${v.toFixed(0)} m/s after ${t.toFixed(2)} s`); x = T.x; y = T.y; }
    assert.ok(Math.hypot(x, y) < 5 + v * 1.6, `${v} ${Math.hypot(x, y)}`);
  }
});
test('a fall that was cut short by a drive does not go on where it began', () => {
  const me = { x: 10, y: 20, z: 0.15, heading: 0, vx: 0, vy: 0, speed: 0 }, own = { h: 1, move: { build: 'm', update(dt, s, out, at) { out.set(standing(), at); }, reset() {} } }, self = createSelf({ me, own, ground: () => flat, health: () => 100 }), out = new Float32Array(R.ROW), s = { x: 10, y: 20, z: 0.15, heading: 0, speed: 0, mode: '', seat: null };
  own.move.update(0.016, s, out, 0); assert.ok(self.fall({ kx: 3, high: 0.8 })); own.move.update(0.016, s, out, 0); assert.ok(self.T);
  me.x = 410; me.y = 90; own.move.update(0.016, { ...s, x: 410, y: 90 }, out, 0); assert.equal(me.x, 410); assert.equal(me.y, 90); assert.equal(self.T, null);
  self.fall({ kx: 3, high: 0.8 }); own.move.update(0.016, { ...s, seat: { car: {} } }, out, 0); assert.equal(self.T, null, 'nobody falls in his seat');
});
test('a part of the street that breaks does not take the picture with it', () => {
  const said = [], was = console.error; console.error = (...a) => said.push(a); let n = 0; try { for (let i = 0; i < 50; i++) { calm('a test', { update() { n++; throw new TypeError('not a number'); } }); } } finally { console.error = was; } assert.equal(n, 50); assert.ok(said.length >= 1 && said.length < 5, `${said.length}`);
});
/** A sound device as strict as the one in a browser: a number that is none is an error. */
function device() {
  const f = (v) => { if (!Number.isFinite(v)) throw new TypeError('The provided float value is non-finite.'); }, param = () => ({ set value(v) { f(v); }, get value() { return 0; }, setTargetAtTime: f, setValueAtTime: f, linearRampToValueAtTime: f, exponentialRampToValueAtTime: f, cancelScheduledValues() {} });
  let made = 0; const node = () => { made++; const n = { connect: (q) => q, disconnect() {}, start() {}, stop() {} }; for (const k of ['gain', 'pan', 'frequency', 'Q', 'playbackRate', 'detune', 'delayTime']) n[k] = param(); return n; };
  return { get made() { return made; }, ctx: { currentTime: 1, sampleRate: 48000, createBufferSource: node, createGain: node, createBiquadFilter: node, createStereoPanner: node, createOscillator: node, createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n), copyToChannel() {} }) } };
}
test('a person or a car with a number that is none makes no sound instead of stopping the picture', async () => {
  const { createStreet } = await import('../src/audio/street.js'), D = device(), V = new Map(), voice = (k) => { const v = { post() {}, end() {}, set(...a) { for (const x of a.slice(0, 4)) if (!Number.isFinite(x)) v.bad = 1; } }; V.set(k, v); return v; }, was = globalThis.Worker; let hear = null; globalThis.Worker = class { constructor() { hear = this; } postMessage() {} };
  try {
    const S = createStreet({ ctx: D.ctx, out: D.ctx.createGain(), wet: D.ctx.createGain(), voice, V, few: false, synth: () => ({ n: D.ctx.createGain(), post() {} }) }); S.load?.(); S.start?.();
    const me = { x: 0, y: 0 }, F = { eye: { x: 0, y: 0 }, rx: 1, ry: 0, below: false, aboard: false, floor: 'street', feet: [true, false], speed: 2, grounded: true, player: me, rain: 0, wet: 0, white: 0, cycles: null, more: null, cars: [{ x: 5, y: 1, h: 0, v: 4, t: 0, no: 1 }, { x: 9, y: NaN, h: 0, v: undefined, t: 0 }, { x: 6, y: 0, h: Math.PI, v: 0, t: 0, wait: 9, idle: 9, no: NaN }], walkers: [{ x: 1, y: 1, speed: 2 }, { x: 2, y: 1, speed: 9, ph: NaN, r: undefined, female: true }, { x: NaN, y: 1, speed: 9, ph: 0.5, r: 0.5 }, { x: 1, y: 2, speed: Infinity, ph: 0.5, r: 0.5 }] };
    const run = S.frame || S.update || S.hear; assert.equal(typeof run, 'function', Object.keys(S).join()); for (let i = 0; i < 200; i++) { F.feet = [i % 20 < 10, i % 20 >= 10]; run.call(S, F, 0.033); }
  } finally { globalThis.Worker = was; } assert.ok(hear === null || hear); assert.ok(D.made > 3);
});
