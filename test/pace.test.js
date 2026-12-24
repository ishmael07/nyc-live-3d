import test from 'node:test';
import assert from 'node:assert/strict';
import { createPace } from '../src/pace.js';
const run = (p, clock, frames, ms, walking) => { for (let i = 0; i < frames; i++) p.frame((clock.t += ms), walking); };
const make = () => { const log = { ratio: [], scale: [], tired: 0 }; return [createPace({ ratio: 2, setRatio: (v) => log.ratio.push(v), setScale: (v) => log.scale.push(v), tired: () => log.tired++ }), log, { t: 1000 }]; };

test('a slow device draws fewer pixels, on the map only down to one per point', () => {
  const [p, log, c] = make(); run(p, c, 90 * 12, 40, false); assert.equal(p.ratio, 1); assert.equal(p.scale, 1); assert.deepEqual(log.ratio, [1.75, 1.5, 1.25, 1]); assert.equal(log.tired, 0);
});
test('on foot it goes further, stops at a limit and says so once', () => {
  const [p, log, c] = make(); run(p, c, 90 * 20, 40, true); assert.equal(p.ratio, 1); assert.equal(p.scale, 0.6); assert.equal(log.tired, 1);
});
test('it recovers when frames are quick again, but does not flip back and forth', () => {
  const [p, log, c] = make(); run(p, c, 90 * 6 + 1, 30, true); const low = p.scale; assert.equal(low, 0.8); run(p, c, 90 * 9, 16.7, true); assert.equal(p.scale, 0.9); // one frame more: the first only starts the clock
  const up = log.scale.length; run(p, c, 90, 30, true); run(p, c, 90 * 9, 16.7, true); assert.equal(log.scale.length, up + 1);
});
test('a fast device is left alone, and pauses do not count', () => {
  const [p, log, c] = make(); run(p, c, 900, 16.7, true); run(p, c, 200, 600, true); assert.deepEqual([log.ratio, log.scale, log.tired], [[], [], 0]);
});
test('walking keeps to a number of pixels, follows a new window size and gives the ratio back', () => {
  const log = []; let size = [1440, 900]; const p = createPace({ ratio: 2, setRatio: (v) => log.push(v), setScale() {}, cap: 2.1e6, area: () => size }), c = { t: 1000 }; run(p, c, 5, 16.7, false); assert.equal(log.length, 0);
  run(p, c, 5, 16.7, true); assert.equal(log.length, 1); assert.ok(Math.abs(1440 * 900 * p.ratio ** 2 - 2.1e6) < 1); size = [600, 400]; run(p, c, 5, 16.7, true); assert.equal(p.ratio, 2); size = [1440, 900]; run(p, c, 5, 16.7, true); run(p, c, 5, 16.7, false); assert.equal(p.ratio, 2); assert.equal(log.at(-1), 2);
});
