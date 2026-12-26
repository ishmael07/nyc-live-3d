import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import './lib/hook.mjs';
// The looks of the crowd are those of the month in which one started; a scene asks by the month of today. After a change of season nobody may be there for a part, and every frame ended in an error.
test('some part is only played in another month, so whoever picks a person must cope with nobody', async () => {
  const { crowd } = await import('../src/walk/people/cast.js'), has = (m) => new Set(crowd(m).map((l) => l.duty).filter(Boolean));
  const all = [...Array(12).keys()].map(has); let missing = 0; for (const a of all) for (const b of all) for (const d of b) if (!a.has(d)) missing++; assert.ok(missing > 0, 'the case is real');
  const src = readFileSync(new URL('../src/walk/people/index.js', import.meta.url), 'utf8'), i = src.indexOf('LOOKS[i].duty === pickLook.duty) : plain));'), j = src.indexOf('const one = some['); assert.ok(i > 0 && j > i); assert.match(src.slice(i, j), /if \(!some\.length\) some\.push\(\.\.\.plain\)/);
});
