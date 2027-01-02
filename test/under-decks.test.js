// No shed of the city's list stands across the lanes of a raised highway.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
import { UNDER } from '../src/walk/city/skin/known.js';
test('the sheds under the FDR, the Henry Hudson and the Bruckner stay below the road', () => {
  const o = execFileSync(process.execPath, [new URL('../scripts/27_under_decks.mjs', import.meta.url).pathname], { encoding: 'utf8', env: { ...process.env, SHOW: '999', NODE_OPTIONS: '' } }), L = o.split('\n').filter((l) => l[0] === '{').map((l) => JSON.parse(l)); assert.ok(L.length > 5, 'the count finds nothing any more');
  assert.deepEqual(L.filter((q) => UNDER[q.bin]), []); const left = L.filter((q) => /Drive|Parkway|Expressway/.test(q.road) && q.low > 1.5 && q.area < 5000 && q.H - q.low < 6); assert.deepEqual(left, []);
});
