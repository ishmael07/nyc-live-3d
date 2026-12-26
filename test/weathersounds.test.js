// What weather and season sound like: the beds follow the one wind, the leaves on the trees and the rain; shoes meet what lies there; animals keep their months and their warmth; thunder keeps its distance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bedOf, chirp, oddment, thunderOf, underfoot } from '../src/walk/play/weathersounds.js';
import { wildlife } from '../src/walk/play/sounds-rules.js';
import { HITS, LOOPS, hit } from '../src/audio/hits.js';
import { FLOORS, footfall } from '../src/audio/foley.js';
import { cityOn } from '../src/pheno.js';
const park = { trees: 24, lawn: 1, water: 99 }, day = (d) => cityOn(d, {}), rms = (d) => Math.sqrt(d.reduce((a, b) => a + b * b, 0) / d.length);
test('wind is heard as strong as it blows, leaves only while they hang', () => {
  const at = (v, d, more = {}) => bedOf({ wind: v, ...more }, day(d), park); assert.ok(at(0.5, 196).wind === 0 && at(4, 196).wind > 0.05 && at(10, 196).wind > 3 * at(4, 196).wind && at(40, 196).wind <= 0.6); assert.ok(at(4, 196).leaves > 0.15); assert.ok(at(4, 25).leaves < 0.03, 'bare trees do not rustle'); assert.ok(at(4, 196, { rain: 0.8, wet: 1 }).patter > 0.2 && at(4, 25, { rain: 0.8, wet: 1 }).patter < 0.03); assert.ok(at(2, 196, { rain: 0.8, wet: 1 }).gutter > 0.1 && at(2, 196).gutter === 0);
  for (let d = 1; d < 366; d++) for (const v of [0, 3, 15]) for (const x of Object.values(at(v, d, { rain: d % 2, wet: 1 }))) assert.ok(Number.isFinite(x) && x >= 0);
});
test('shoes: snow until it is cleared, slush when it thaws, wet stone, dry leaves in November', () => {
  const S = day(309), P = (since) => ({ shade: 0.1, since }), w = (temp, since, wet = 0) => ({ temp, wet, white: 1, pack: P(since) }); assert.equal(underfoot('stone', w(-3, 1), S), 'snow'); assert.equal(underfoot('road', w(-3, 5), S), 'road'); assert.equal(underfoot('stone', w(-3, 30), S, 0), 'stone'); assert.equal(underfoot('grass', w(-3, 90), S), 'snow'); assert.equal(underfoot('stone', w(2, 1), S), 'slush'); assert.equal(underfoot('stone', { wet: 0.9 }, S), 'wet'); assert.equal(underfoot('tile', w(-3, 1), S), 'tile');
  let n = 0; for (let i = 0; i < 100; i++) if (underfoot('stone', {}, S, 9, (i + 0.5) / 100) === 'leaves') n++; assert.ok(n > 15 && n < 65, `${n}`); assert.equal(underfoot('stone', {}, day(196), 9, 0.2), 'stone'); for (const k of ['snow', 'slush', 'wet', 'leaves']) { const d = footfall(k, 22050, 2); assert.ok(d.every(Number.isFinite) && rms(d) > 0.02 && Math.max(...d.map(Math.abs)) <= 0.91, k); assert.ok(FLOORS[k].grain); }
});
test('now and then: the plough in the first hours, shovels by day, drops after rain; every name is a sound', () => {
  const all = (w, h) => new Set(Array.from({ length: 200 }, (_, i) => oddment(w, h, (i + 0.5) / 200)?.[0])); const snow = { temp: -4, pack: { shade: 0.15, since: 2 } }; assert.ok(all(snow, 9).has('plough') && all(snow, 9).has('shovel') && !all(snow, 3).has('shovel')); assert.deepEqual([...all({ temp: 20 }, 12)], [undefined]); assert.deepEqual([...all({ temp: 20, wet: 0.9 }, 12)], ['drip']); assert.ok(all({ temp: 4, pack: { shade: 0.1, since: 40 } }, 12).has('slide'));
  for (const n of ['plough', 'shovel', 'drip', 'slide', 'thunder', 'thunder-near']) { assert.ok(HITS[n], n); const d = hit(n, 11025, 0); assert.ok(rms(d) > 0.004, n); } for (const n of ['wind', 'patter', 'gutter']) { const d = LOOPS[n](11025); assert.ok(d.every(Number.isFinite) && rms(d) > 0.03 && rms(d) < 0.08, n); }
});
test('thunder: a crack near by, a soft low roll from afar, nothing beyond sixteen kilometres', () => { assert.equal(thunderOf(600).name, 'thunder-near'); assert.equal(thunderOf(6000).name, 'thunder'); assert.equal(thunderOf(20000), null); let g = 9, c = 1e9; for (let d = 300; d < 16000; d += 100) { const q = thunderOf(d); assert.ok(q.gain <= g && q.cut <= c && q.gain > 0.1); g = q.gain; c = q.cut; } });
test('insects and birds by the date and the warmth', () => {
  const all = (d, h, T) => { const s = day(d), S = { ...s, T }; return new Set(Array.from({ length: 80 }, (_, i) => wildlife(1, h, park, (i + 0.5) / 80, 0.5, S)?.[0])); }; assert.ok(all(220, 14, 29).has('cicada') && !all(220, 14, 18).has('cicada') && !all(120, 14, 25).has('cicada')); assert.ok(all(235, 22, 22).has('katydid') && all(235, 22, 22).has('cricket')); assert.deepEqual([...all(25, 22, -3)], [undefined]); assert.ok(all(130, 8, 15).has('robin') && !all(10, 8, 0).has('robin')); assert.ok(chirp(28) > chirp(15));
});
