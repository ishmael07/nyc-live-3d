// The trees: every species grows, a street tree leaves room for the traffic, bare wood is grey and mostly sky, and a wood too big for its budget is thinned evenly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, buildTree, twigs, girth, thin } from '../src/walk/treegen.js';

const big = Object.entries(SPECIES).filter(([, S]) => S.h > 3), sound = (q, n) => { for (const v of [q.p, q.n, q.u]) for (const x of v) assert.ok(Number.isFinite(x)); for (const i of q.i) assert.ok(i < n); };
test('every species grows at every level, within its size and its budget', () => {
  for (const [name, S] of Object.entries(SPECIES)) for (let lod = 0; lod < 3; lod++) for (const leafy of [false, true]) {
    const T = buildTree(S, 3, lod, { street: false, leafy }); sound(T.wood, T.wood.p.length / 3); sound(T.fine, T.fine.w.length); assert.ok(T.cards > 0, name); assert.ok(T.up > S.h * 0.7 && T.up < S.h * 1.9, `${name} ${lod} is ${T.up} high`); assert.ok(T.tris < [7000, 4000, 1400][lod], `${name} ${lod} has ${T.tris}`);
  }
});
test('the same seed gives the same tree', () => { const a = buildTree(SPECIES.plane, 7, 1), b = buildTree(SPECIES.plane, 7, 1), c = buildTree(SPECIES.plane, 8, 1); assert.deepEqual(a.fine.p, b.fine.p); assert.notDeepEqual(a.fine.p, c.fine.p); });
test('a street tree is pruned: its crown starts higher than in a park', () => {
  const low = (T, S) => { let z = 1e9; for (let i = 0; i < T.fine.p.length; i += 3) if (Math.hypot(T.fine.p[i], T.fine.p[i + 1]) > 1.5) z = Math.min(z, T.fine.p[i + 2]); return z / S.h; };
  for (const name of ['plane', 'locust', 'maple', 'pinoak', 'zelkova']) { const S = SPECIES[name], st = low(buildTree(S, 3, 1, { street: true }), S), pk = low(buildTree(S, 3, 1), S); assert.ok(st > 0.27, `${name}: ${st}`); assert.ok(st > pk, name); }
});
test('twigs in winter are thin and grey-brown, never orange', () => { // those of a pagoda tree are a little green
  for (const [name, S] of big) { if (S.ever) continue; const t = twigs(S, 'bare', 256); assert.ok(t.cover > 0.004 && t.cover < 0.06, `${name} covers ${t.cover}`); let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < t.data.length; i += 4) if (t.data[i + 3] > 128) { r += t.data[i]; g += t.data[i + 1]; b += t.data[i + 2]; n++; } assert.ok(r / n < 150 && (r - b) / r < 0.32 && r >= g - 3 * n && g >= b, `${name}: ${[r / n, g / n, b / n].map(Math.round)}`); }
});
test('a limb gets thicker with its length', () => { assert.ok(girth(1) < girth(2) && girth(6) < 0.09 && girth(1) > 0.002); });
test('thinning: all of the near ones, an even share of the far ones, and the budget is kept', () => {
  assert.deepEqual(thin(100, 200), [100, 1]); const [from, chance] = thin(5000, 2000); assert.equal(from, 1100); assert.ok(Math.abs(from + (5000 - from) * chance - 2000) < 1);
});
