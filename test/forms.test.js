// The kinds of houses within a type (`form` of the record): made by hand in fixtures/forms.mjs, so that nothing has to be baked first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FORM, BITS, shapeOf } from '../src/walk/city/forms.js';
import { DIM, TYPES } from '../src/walk/city/grammar.js';
import { KIND, KID } from '../src/walk/city/parts.js';
import { HOUSE } from '../src/walk/city/parts-house.js';
import { FRONT } from '../src/walk/city/parts-front.js';
import { SHOP } from '../src/walk/city/parts-shop.js';
import { buildChunk, TONES } from '../src/walk/city/chunk.js';
import { SPEC, every, row, slope } from './fixtures/forms.mjs';

const finite = (a) => { for (const x of a) if (!Number.isFinite(x)) return false; return true; }, zone = (o, i) => (o.bld[i * 24 + 8] >>> 16) / 50;
test('every form has a number of its own and a house in the fixture', () => { const n = Object.values(FORM); assert.equal(new Set(n).size, n.length); assert.deepEqual(Object.keys(SPEC).sort(), Object.keys(FORM).sort()); assert.ok(Math.max(...n) < 256 && Object.values(BITS).reduce((a, v) => a + v) === 31); });
test('the measures of a form are complete, and one and the same for equal houses', () => { for (const [, l] of every()) { const b = l[0], D = DIM[TYPES[b.type]], A = shapeOf(b, D); for (const k of ['g', 't']) assert.ok(A[k] > 2, k); assert.equal(shapeOf({ ...b }, D), A); assert.equal(shapeOf({ ...b, form: 0 }, D), D, 'without a form a house is what its type says'); } });
test('the lists of parts join behind the old ones, no name twice', () => { const own = [HOUSE, FRONT, SHOP].map(Object.keys), all = own.flat(); assert.equal(new Set(all).size, all.length); const first = KIND.length - all.length; assert.equal(KIND[0].name, 'win0'); all.forEach((k, i) => assert.equal(KID[k], first + i, `${k} is there already`)); });
test('every form stands, near and far, on level ground and on a slope, with a way in', () => {
  for (const [name, list] of every()) for (const hill of [0, 0.07, -0.07]) for (const low of [false, true]) {
    const [l, ground] = hill ? slope(list.map((b) => ({ ...b })), hill) : [list, null], near = buildChunk(l, { near: true, low, ground }), far = buildChunk(l, { low, ground }), tag = `${name} on ${hill}`; assert.equal(near.n, l.length); assert.equal(far.n, l.length);
    assert.ok(near.mesh.idx.length > 300 && far.mesh.idx.length > 60 && finite(near.mesh.pos) && finite(near.inst) && finite(far.box), tag); const doors = new Set(), panes = new Set(); for (let i = 0; i < near.spans.length; i += 3) for (let k = near.spans[i + 1]; k < near.spans[i + 1] + near.spans[i + 2]; k++) { const at = near.inst[k * 16 + 10], p = KIND[near.spans[i]].name; if (/^(door|gate)/.test(p)) doors.add(at); if (/^win/.test(p)) panes.add(at); }
    l.forEach((b, i) => { assert.ok(doors.has(i), `${tag}: house ${i} has no door`); if (name !== 'CARR') assert.ok(panes.has(i), `${tag}: house ${i} has no window`); });
  }
});
test('two walls by the record: brick or stone up to the height it names, the other one above', () => {
  for (const [wall, two, bricks] of [[27, 1, 1], [17, 1, 1], [1, 13, 0], [4, 13, 0]]) for (const name of ['SIT', 'TEN', 'CAPE']) {
    const l = row(name, { wall }).map((b) => ({ ...b, two, split: 2.9 })), plain = row(name, { wall }).map((b) => ({ ...b, two: 0, split: 0 })); const o = buildChunk(l), q = buildChunk(plain); l.forEach((b, i) => {
      assert.ok(Math.abs(zone(o, i) - 2.9) < 0.02, `${name} ${zone(o, i)}`); assert.equal((o.bld[i * 24 + 14] >>> 28) & 1, bricks); assert.equal(o.bld[i * 24] >>> 24, q.bld[i * 24] >>> 24, 'the wall above stays what it is'); if (!bricks) assert.equal(o.bld[i * 24 + 7] >>> 24, TONES.tones[two].layer);
    });
  }
});
