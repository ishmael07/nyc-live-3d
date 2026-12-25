// The city as its records say: entrances, bike share, traffic lights, new towers, humps, courts, doors. The lists come from scripts/12, 13, 17, 18 and 19.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const json = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url)));

test('every station in service has a way in from the street, and near it', () => {
  const L = json('stations.json'), N = json('subway.json').stops, by = new Map(); for (const e of L.entrances) { const s = N[L.ids[e[4]]]; assert.ok(s, `entrance of ${L.ids[e[4]]}`); assert.equal(e.length, 7); by.set(s.c, Math.min(by.get(s.c) ?? 1e9, Math.hypot(e[0] - s.x, e[1] - s.y))); }
  for (const id in N) { const s = N[id]; if (!s.r.length || s.r.every((r) => r === 'SI')) continue; assert.ok(by.has(s.c), `${s.n} has no entrance`); assert.ok(by.get(s.c) < 420, `${s.n}: ${by.get(s.c)}`); }
  assert.ok(L.entrances.length >= 2120); for (const id of ['A32', 'D20', 'A12', 'D13']) assert.ok(L.routes[id][1].length > L.routes[id][0].length, 'the sign at the street names the trains of both halves');
});
