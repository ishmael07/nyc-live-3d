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
test('a seat and a dashboard stay in the car when its door opens, the door keeps its own', async () => {
  const TABLE = (await import('../src/walk/cars/table.js')).default, of = (l, d) => { const s = new Set(), { a, k } = l.at.kit; for (const v of l.index) if (a[v * k] >> 5 === d) s.add(v); return [...s]; };
  for (const f of ['rx.mdl', 'rx.in.mdl', 'rdx.in.mdl', 'altima.in.mdl']) {
    const { doors } = TABLE[f.split('.')[0]], m = hinge(unpack(readFileSync(new URL(f, DIR))), doors), l = m.lods[0], P = l.at.position.a, y0 = Math.abs(doors[1][0][1]), low = of(l, 1).filter((v) => P[v * 3 + 2] < 0.6);
    assert.ok(of(l, 1).length > 50, f); for (const v of low) assert.ok(Math.abs(P[v * 3 + 1]) > y0 - 0.3, `${f}: nothing of the seat hangs on the door, ${P[v * 3 + 1]}`);
  }
});
