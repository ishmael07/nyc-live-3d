// The kinds of houses within a type (`form` of the record): made by hand in fixtures/forms.mjs, so that nothing has to be baked first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FORM, BITS, shapeOf, ahead } from '../src/walk/city/forms.js';
import { DIM, TYPES } from '../src/walk/city/grammar.js';
import { KIND, KID } from '../src/walk/city/parts.js';
import { HOUSE } from '../src/walk/city/parts-house.js';
import { FRONT } from '../src/walk/city/parts-front.js';
import { SHOP } from '../src/walk/city/parts-shop.js';
import { plan, dress } from '../src/walk/city/walls.js';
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
const SMALLS = Object.keys(SPEC).filter((k) => /FRM|BRH|INF|RWB/.test(SPEC[k].t)), planned = (l) => l.map((b) => plan(b, 0, 0, 46)), main = (h) => h.walls.find((w) => w.main);
test('a row agrees: one kin has one roof, one porch, one strip of slate; another kin may have others', () => {
  const kinds = new Map(); for (const name of SMALLS) for (let kin = 1; kin < 41; kin++) { const H = planned(row(name, { kin, n: 4 })), say = (h) => JSON.stringify([h.wish?.porch && [h.wish.porch.sort, h.wish.porch.depth, h.wish.porch.gable, h.wish.porch.craft], !!h.b.look?.crown, !!h.b.look?.pent, !!h.b.look?.bay, !!h.b.look?.balcony, h.A.win, h.A.fence, h.st.n]); for (const h of H) assert.equal(say(h), say(H[0]), `${name}, kin ${kin}`); if (!kinds.has(name)) kinds.set(name, new Set()); kinds.get(name).add(say(H[0])); }
  for (const k of ['PWB', 'SUN', 'GAB', 'SIT', 'TUD', 'CAPE', 'FSQ']) assert.ok(kinds.get(k).size > 2, `${k}: all rows alike`);
});
test('two houses of a pair or a row have their doors side by side', () => { for (const name of ['PWB', 'SIT', 'TUD', 'GAB']) { const H = planned(row(name)), at = (h) => { const w = main(h), d = dress(h, w).doorAt; return w.ax + w.tx * d.x; }; if (SPEC[name].gap && !SPEC[name].pairs) { const s = H.map((h) => dress(h, main(h)).doorAt.x > main(h).L / 2); assert.ok(s.every((v) => v === s[0]), name); } else assert.ok([1, 2].some((i) => Math.abs(at(H[i]) - at(H[i - 1])) < 3.4), name); } });
test('door and windows stand on every front, whatever the row has drawn; the porch covers the front and nothing sticks out of the wall it belongs to', () => {
  for (const name of SMALLS) for (let kin = 1; kin < 31; kin++) for (const b of row(name, { kin, n: 2 })) { const h = plan(b, 0, 0, 46), w = main(h), o = dress(h, w), tag = `${name}, kin ${kin}`, p = o.porch, door = o.parts.filter((q) => /^door[12]$/.test(q.p)); assert.ok(door.length === 1 || name === 'SPLIT', `${tag}: ${door.length} doors`); assert.ok(o.parts.filter((q) => /^(win|attic)/.test(q.p)).length > 0, `${tag}: windows`); for (const q of o.holes) assert.ok(q[0] > -0.01 && q[2] < w.L + 0.01 && q[2] > q[0] && q[3] > q[1], tag); for (const a of o.holes) for (const c of o.holes) if (a !== c) assert.ok(a[0] >= c[2] || c[0] >= a[2] || a[1] >= c[3] || c[1] >= a[3], `${tag}: two openings in one place`); if (p && /room|vest/.test(p.sort)) assert.ok(Math.abs(door[0].z - p.D) < 0.01 && door[0].x > p.x0 && door[0].x < p.x1 && !o.holes.some((q) => q[1] < p.yF - 0.1 && q[3] > b.rise + 0.1 && q[2] > p.x0 && q[0] < p.x1), `${tag}: the door is in the porch room`); }
});
test('the roof ends where the city says it does, and nobody builds two storeys where there is room for one', () => { for (const name of SMALLS) for (const b of row(name)) { const h = plan(b, 0, 0, 46); assert.ok(h.st.n < 2 || (h.top - h.st.up) / h.st.n > 2.29, `${name}: ${h.st.n} storeys in ${h.top - h.st.up} m`); const w = h.b.solid?.wings[0]; if (!w) continue; const [x0, y0, x1, y1] = w.box; let z = 0; for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) z = Math.max(z, Math.min(...w.planes.map((q) => q[0] * (x0 + ((x1 - x0) * i) / 40) + q[1] * (y0 + ((y1 - y0) * j) / 40) + q[2]))); assert.ok(Math.abs(z - b.ridge) < 0.3, `${name}: ridge ${z}, city ${b.ridge}`); } });
test('from afar the narrow window stands where it stands near by', () => {
  for (const name of ['PWB', 'TUD', 'SIT', 'GAB']) for (const kin of [1, 2, 3, 4]) for (const num of [100, 102]) for (const b of row(name, { kin, num, n: 2 })) { const h = plan(b, 0, 0, 46), w = main(h), o = dress(h, w), R = h.A.rhythm; if (!R || R.length !== 2 || o.unit < w.L - 0.1) continue; const sh = ahead(h.A, o, w.L), first = o.first, unit = o.unit + sh; for (const c of o.cols) { const i = Math.round((((c.x + sh) % unit) - first) / o.pitch); assert.equal(i % 2 ? 'narrow' : 'wide', R[c.i % 2] < 1 ? 'narrow' : 'wide', `${name} ${kin}`); } }
});
test('nobody walks through the walls of a porch room, however low it stands', () => { let n = 0; for (let kin = 1; kin < 60 && n < 5; kin++) { const l = row('TUD', { kin, n: 2 }).map((b) => ({ ...b, rise: 0.2 })), h = plan(l[0], 0, 0, 46), p = dress(h, main(h)).porch; if (p?.sort !== 'vest') continue; n++; const c = buildChunk(l, { near: true }).boxes; let hit = 0; for (let k = 0; k < c.length; k += 5) if (Math.abs(c[k + 3] - (p.x1 - p.x0)) < 0.01 && c[k + 4] > 0.9 && c[k + 1] < 40) hit++; assert.ok(hit > 0, `kin ${kin}`); } assert.ok(n > 2); });
