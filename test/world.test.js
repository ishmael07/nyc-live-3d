// A minute of the living city at one place, watched by the rules of the checker (scripts/check): the quick guard that the street stays free of faults. The long looks are run by hand: node scripts/check/run.mjs quick
import test from 'node:test';
import assert from 'node:assert/strict';
import { one } from '../scripts/check/slice.mjs';
test('a minute and a half on Canal Street', async () => {
  const { counts, text, W } = await one('canal', { seed: 7, min: 1.5, mode: 'walk' }); assert.ok(W.traffic.cars.length > 40 && W.walkers.list.length > 90, 'the street is alive'); assert.ok(counts.passed > 150, `the cars get on: ${counts.passed} came into another street`);
  assert.equal(counts.N1 || 0, 0, text);
  const bad = ['T1', 'T2', 'T3', 'T4', 'T6', 'B1'].reduce((n, k) => n + (counts[k] || 0), 0); assert.ok(bad <= 16, `${bad} faults of cars (6 to 8 when this was written, about 30 in the traffic before that)\n${text}`); // the machine may be busy, but not the dice: they are seeded
});
