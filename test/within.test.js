// Nothing hangs: a way finder that never answers, a talk that never ends, a passenger who never gets in. The city's own clock runs out, and the player can go on.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { within, tick, LATE, waiting } from '../src/walk/play/within.js';
import { createEngine } from '../src/walk/play/jobs/engine.js';
import { KINDS } from '../src/walk/play/jobs/steps.js';
const never = () => new Promise(() => {}), beat = () => new Promise((ok) => setImmediate(ok));
console.warn = () => {};
test('who answers in time is heard, who does not is not waited for; a card on the screen stops the clock', async () => {
  assert.equal(await within(Promise.resolve(4), 5), 4); await assert.rejects(within(Promise.reject(new Error('no')), 5)); assert.equal(waiting(), 0); let shown = true; const p = within(never(), 10, 'x', () => shown); for (let k = 0; k < 40; k++) tick(1); assert.equal(waiting(), 1); shown = false; for (let k = 0; k < 11; k++) tick(1); assert.equal(await p, LATE); assert.equal(waiting(), 0);
});
const world = (o = {}) => { const lost = [], J = { stat: { t: 0 }, scene: { on: false }, me: { x: 0, y: 0, heading: 0 }, street: true, play: { ui: { ask: never, card() {} }, sound() {} }, actors: { body: () => null }, can: () => true, fresh() {}, clean() {}, guide() {}, nameOf: () => '', live: (n) => J.engine.notes === n, talk: never, carry() {}, ...o }; J.engine = createEngine(J, { on: { lost: (r, why) => lost.push(why), end() {}, won: () => lost.push('won') } }); return { J, E: J.engine, lost }; };
test('a plan that never comes: the job does not start, and another one can', async () => { const { E } = world(), a = E.start({ id: 'a', kind: 'work', plan: never, steps: [] }); for (let k = 0; k < 25; k++) tick(1); assert.equal(await a, false); assert.equal(await E.start({ id: 'b', kind: 'work', steps: [{ do: 'scene', lines: [] }] }), true); });
test('a scene that never ends, a passenger who never gets in, a question nobody saw', async () => {
  const { J, E, lost } = world(); await E.start({ id: 's', kind: 'work', steps: [{ do: 'scene', lines: [['a', 'b']] }, { do: 'plan', run: async (j) => { j.hold = true; await never(); return true; } }] }); for (let k = 0; k < 92; k++) { tick(1); E.update(1); } await beat(); E.update(0.1); assert.equal(E.step.do, 'plan'); assert.equal(J.hold, true); for (let k = 0; k < 31; k++) tick(1); await beat(); assert.equal(J.hold, false, 'the player can walk again'); E.update(0.1); assert.equal(E.job, null); assert.match(lost[0], /Called off/);
  const w = world(), n = { t: 0 }; Object.defineProperty(w.J, 'live', { value: () => true }); const s = { who: 'x', ask: { text: '?', options: [{ text: 'a', value: 1 }] } }; KINDS.talk.open(s, w.J, n); await beat(); assert.equal(n.busy, true); for (let k = 0; k < 61; k++) tick(1); await beat(); await beat(); assert.equal(n.busy, false, 'it can be asked again'); assert.ok(!n.done);
});
