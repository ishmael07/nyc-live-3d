// The map on slower devices, and the size of the canvas on foot. What the walk itself does about slow pictures is in test/govern.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPace, startOf } from '../src/pace.js';
const run = (p, clock, frames, ms) => { for (let i = 0; i < frames; i++) p.frame((clock.t += ms)); };
const make = (o = {}) => { const log = { ratio: [] }; return [createPace({ ratio: 2, setRatio: (v) => log.ratio.push(v), ...o }), log, { t: 1000 }]; };

test('a slow device draws fewer pixels, on the map only down to one per point', () => {
  const [p, log, c] = make(); run(p, c, 90 * 12, 40); assert.equal(p.ratio, 1); assert.ok(log.ratio.length <= 4 && log.ratio.every((v, i) => v < (log.ratio[i - 1] ?? 2)), `${log.ratio}`);
});
test('a fast device is left alone, and pauses do not count', () => {
  const [p, log, c] = make(); run(p, c, 900, 16.7); for (let i = 0; i < 40; i++) { run(p, c, 5, 600); run(p, c, 3, 16.7); run(p, c, 1, 60000); } assert.deepEqual(log.ratio, []);
});
test('on foot a large screen draws no more than the cap, and the map gets its sharpness back', () => {
  const [p, { ratio: set }] = make({ cap: 2.1e6, size: () => [1440, 900] });
  p.fit(true); assert.ok(set[0] * set[0] * 1440 * 900 <= 2.1e6 && set[0] > 1.25, `${set}`); p.fit(true); assert.equal(set.length, 1); p.fit(false); assert.equal(set[1], 2);
});
test('on foot the canvas keeps its size however slow the pictures come: another size is a jolt, and the walk has finer ways', () => {
  const [p, log, c] = make({ cap: 2.1e6, size: () => [1440, 900] }); p.fit(true); const foot = p.ratio; run(p, c, 90 * 20, 60); assert.equal(p.ratio, foot); assert.equal(log.ratio.length, 1); p.fit(false); assert.equal(p.ratio, 2, 'and the map is as sharp as before');
});
test('the map gets its sharpness back as well once it runs smoothly, and tries less often when that was too much', () => {
  const [p, , c] = make(); run(p, c, 91, 30); assert.equal(p.ratio, 1.75); run(p, c, 90 * 9, 12); assert.equal(p.ratio, 2);
  run(p, c, 90, 30); assert.equal(p.ratio, 1.75); run(p, c, 90 * 10, 12); assert.equal(p.ratio, 1.75); run(p, c, 90 * 8, 12); assert.equal(p.ratio, 2);
});
test('a very slow device is helped within seconds, however long its pictures take', () => { for (const ms of [120, 400]) { const [p, , c] = make(); let t = 0; while (p.ratio > 1 && t < 30000) { run(p, c, 1, ms); t += ms; } assert.ok(t < (ms > 250 ? 9000 : 6000), `${ms} ms: ${t} ms until it is as light as it gets`); } });
test('a stutter while the city loads is not a slow device', () => { const [p, , c] = make(); run(p, c, 30, 16.7); run(p, c, 5, 700); run(p, c, 200, 16.7); assert.equal(p.ratio, 2); });
test('the map begins with as many points as the card can surely do, and as it had settled last time', () => {
  const o = { ratio: 2, w: 1440, h: 900 }, px = (k) => (startOf({ ...o, kind: k }) ** 2) * o.w * o.h; assert.ok(px(1) <= 2.6e6 && px(1) > 2.2e6, `${px(1)}`); assert.equal(startOf({ ...o, kind: 2 }), 2); assert.equal(startOf({ ...o, kind: 0 }), 1); assert.equal(startOf({ ...o, was: 2 }), 2); assert.equal(startOf({ ...o, was: 9 }), 2); assert.equal(startOf({ ratio: 1, w: 3840, h: 2160 }), 1);
});
test('who began carefully gets all of the sharpness within seconds where there is room for it, but not while the map moves', () => {
  let still = false; const kept = [], [p, log, c] = make({ start: 1.4, moving: () => !still, kept: (v) => kept.push(v) }); assert.equal(p.ratio, 1.4); run(p, c, 900, 12); assert.equal(p.ratio, 1.4); still = true; run(p, c, 90 * 12, 12); assert.equal(p.ratio, 2); assert.equal(kept.at(-1), 2); assert.ok(log.ratio.length <= 3);
});
test('a map that is slow while it moves is helped while it moves', () => { const [p, , c] = make({ moving: () => true }); run(p, c, 90 * 8, 45); assert.equal(p.ratio, 1); assert.ok(p.tired); });
