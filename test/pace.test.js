import test from 'node:test';
import assert from 'node:assert/strict';
import { createPace } from '../src/pace.js';
import { CAP, EASE, sharpness } from '../src/ultra.js';
const run = (p, clock, frames, ms, walking) => { for (let i = 0; i < frames; i++) p.frame((clock.t += ms), walking); };
const make = () => { const log = { ratio: [], scale: [], tired: 0 }; return [createPace({ ratio: 2, setRatio: (v) => log.ratio.push(v), setScale: (v) => log.scale.push(v), tired: () => log.tired++ }), log, { t: 1000 }]; };

test('a slow device draws fewer pixels, on the map only down to one per point', () => {
  const [p, log, c] = make(); run(p, c, 90 * 12, 40, false); assert.equal(p.ratio, 1); assert.equal(p.scale, 1); assert.ok(log.ratio.length <= 4 && log.ratio.every((v, i) => v < (log.ratio[i - 1] ?? 2)), `${log.ratio}`); assert.equal(log.tired, 0);
});
test('on foot it goes further, stops at a limit and says so once', () => {
  const [p, log, c] = make(); run(p, c, 90 * 20, 40, true); assert.equal(p.ratio, 1); assert.equal(p.scale, 0.6); assert.equal(log.tired, 1);
});
test('it recovers when frames are quick again, but does not flip back and forth', () => {
  const [p, log, c] = make(); run(p, c, 90 * 6 + 1, 30, true); const low = p.scale; assert.equal(low, 0.8); run(p, c, 90 * 9, 16.7, true); assert.equal(p.scale, 0.9); // one frame more: the first only starts the clock
  const up = log.scale.length; run(p, c, 90, 30, true); run(p, c, 90 * 9, 16.7, true); assert.equal(log.scale.length, up + 1);
});
test('a fast device is left alone, and pauses do not count', () => {
  const [p, log, c] = make(); run(p, c, 900, 16.7, true); for (let i = 0; i < 40; i++) { run(p, c, 5, 600, true); run(p, c, 3, 16.7, true); run(p, c, 1, 60000, true); } assert.deepEqual([log.ratio, log.scale, log.tired], [[], [], 0]);
});

test('on foot a large screen draws no more than the cap, and the map gets its sharpness back', () => {
  const set = []; const p = createPace({ ratio: 2, setRatio: (v) => set.push(v), setScale: () => {}, cap: 2.1e6, size: () => [1440, 900] });
  p.fit(true); assert.ok(set[0] * set[0] * 1440 * 900 <= 2.1e6 && set[0] > 1.25, `${set}`); p.fit(true); assert.equal(set.length, 1); p.fit(false); assert.equal(set[1], 2);
});
test('a slow moment on foot leaves the map as sharp as before, and the walk gets its own sharpness back', () => {
  const [cap, size] = [2.1e6, () => [1440, 900]], p = createPace({ ratio: 2, setRatio: () => {}, setScale: () => {}, cap, size }), c = { t: 1000 };
  p.fit(true); const foot = p.ratio; run(p, c, 91, 28, true); assert.ok(p.ratio < foot && p.ratio >= 1, `${p.ratio}`);
  p.fit(false); assert.equal(p.ratio, 2); p.fit(true); assert.ok(p.ratio < foot); run(p, c, 90 * 40, 12, true); assert.equal(p.ratio, foot); assert.equal(p.scale, 1);
});
test('the map gets its sharpness back as well once it runs smoothly, and tries less often when that was too much', () => {
  const [p, log, c] = make(); run(p, c, 91, 30, false); assert.equal(p.ratio, 1.75); run(p, c, 90 * 9, 12, false); assert.equal(p.ratio, 2);
  run(p, c, 90, 30, false); assert.equal(p.ratio, 1.75); run(p, c, 90 * 10, 12, false); assert.equal(p.ratio, 1.75); run(p, c, 90 * 8, 12, false); assert.equal(p.ratio, 2); assert.equal(log.scale.length, 0);
});
test('a very slow device is helped within seconds, however long its pictures take', () => {
  for (const ms of [120, 400]) { const [p, log, c] = make(); let t = 0; while ((p.ratio > 1 || p.scale > 0.61) && t < 30000) { run(p, c, 1, ms, true); t += ms; } assert.ok(t < (ms > 250 ? 9000 : 6000), `${ms} ms: ${t} ms until it is as light as it gets`); assert.equal(log.tired, 0); run(p, c, Math.ceil(16000 / ms), ms, true); assert.equal(log.tired, 1, 'then it says so'); }
});
test('a stutter while the city loads is not a slow device', () => {
  const [p, log, c] = make(); run(p, c, 30, 16.7, true); run(p, c, 5, 700, true); run(p, c, 200, 16.7, true); assert.equal(p.ratio, 2); assert.equal(p.scale, 1); assert.equal(log.tired, 0);
});
test('Ultra: a slow spell while the street loads throws nobody out, a computer that stays too slow is sent back', () => {
  for (const [w, h, dpr] of [[1920, 1080, 1], [2560, 1440, 1], [3840, 2160, 1], [1728, 1117, 2]]) { const go = (spells) => { const log = { tired: 0, scale: [1] }, c = { t: 1000 }, p = createPace({ ...EASE.ultra, cap: CAP.ultra, size: () => [w, h], ratio: sharpness('ultra', dpr, w, h), setRatio() {}, setScale: (v) => log.scale.push(v), tired: () => log.tired++ }); p.fit(true); for (const [ms, s] of spells) run(p, c, Math.ceil((s * 1000) / ms), ms, true); return { ...log, p }; };
    for (const spell of [[50, 4], [80, 1.7], [100, 2], [400, 4]]) { const r = go([spell, [8, 60]]); assert.equal(r.tired, 0, `${w}x${h}: ${spell}`); assert.equal(r.p.scale, 1); } for (const ms of [27, 32, 50, 120]) { const r = go([[ms, 40]]); assert.equal(r.tired, 1, `${w}x${h}: ${ms} ms a picture for good`); assert.ok(Math.min(...r.scale) >= 0.8); } }
});
test('on foot a size that was too much is not tried again for five minutes: no picture that goes up and down all the time', () => {
  const [p, log, c] = make(); run(p, c, 91, 26, true); const less = p.ratio * p.scale; let ups = 0, was = less; // a laptop that manages this size and not the next one
  for (let i = 0; i < 90 * 180; i++) { const now = p.ratio * p.scale; if (now > was + 0.001) ups++; was = now; run(p, c, 1, now > less + 0.001 ? 27 : 16, true); } assert.equal(ups, 1, `${ups} times up in ${(c.t / 60000).toFixed(1)} minutes`);
  for (let i = 0; i < 90 * 120; i++) { const now = p.ratio * p.scale; if (now > was + 0.001) ups++; was = now; run(p, c, 1, now > less + 0.001 ? 27 : 16, true); } assert.equal(ups, 2, 'after five minutes once more: the street may be lighter now');
});
