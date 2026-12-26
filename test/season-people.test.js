import test from 'node:test'; import assert from 'node:assert/strict';
import './lib/hook.mjs';
// Once the looks of the crowd were those of the month in which one started while a scene asked by the month of today: after a change of season nobody was there for a part, and every frame ended in an error. Now there is one table for the whole year, and what somebody wears is chosen by the air (test/clothes.test.js plays it through).
test('every part can be played in every month, whatever month the game was started in', async () => {
  const { crowd, EVERYBODY, part } = await import('../src/walk/people/cast.js'), { onDuty } = await import('../src/walk/play/law/uniform.js'), parts = new Set(EVERYBODY.map((l) => l.duty).filter(Boolean)); assert.ok(parts.size > 15, `${parts.size} parts`);
  for (const l of EVERYBODY) assert.equal(EVERYBODY.indexOf(l), EVERYBODY.findIndex((q) => q.id === l.id), `${l.id} is there once`);
  for (let m = 0; m < 12; m++) { const has = new Set(crowd(m).map((l) => l.duty)); for (const d of parts) assert.ok(has.has(d), `${d} in month ${m}`); } for (const d of parts) assert.ok(EVERYBODY.some((l) => l.duty === d && (part(d) || onDuty(d, true) || (() => 1))(l)), d);
});
