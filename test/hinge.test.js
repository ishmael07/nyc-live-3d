// Cars whose doors open: no triangle may hang on a door and on the body at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { unpack, hinge } from '../src/walk/assets/format.js';

const DIR = new URL('../public/data/walk/cars/', import.meta.url), torn = (l) => { const { a, k } = l.at.kit, I = l.index; let n = 0; for (let t = 0; t < I.length; t += 3) { const d = (j) => a[I[t + j] * k] >> 5; if (d(0) !== d(1) || d(1) !== d(2)) n++; } return n; };
test('an opening door pulls no strips out of the body, and the shut car is the same as before', () => {
  let before = 0; for (const f of readdirSync(DIR).filter((f) => f.endsWith('.mdl') && !f.endsWith('.in.mdl'))) {
    const m = unpack(readFileSync(new URL(f, DIR))), was = m.lods.map((l) => ({ n: l.n, torn: torn(l), I: l.index.slice(), P: l.at.position.a })); hinge(m);
    m.lods.forEach((l, i) => { const w = was[i], P = l.at.position.a; before += w.torn; assert.equal(torn(l), 0, f); assert.ok(l.n - w.n <= w.torn * 2); for (const q of Object.values(l.at)) assert.equal(q.a.length, l.n * q.k);
      let off = 0; for (let j = 0; j < w.I.length; j++) for (let c = 0; c < 3; c++) if (P[l.index[j] * 3 + c] !== w.P[w.I[j] * 3 + c]) off++; assert.equal(off, 0, `${f}: every corner is where it was`); });
  } assert.ok(before > 500, 'there was something to mend');
});
