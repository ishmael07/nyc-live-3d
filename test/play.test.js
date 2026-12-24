// The shared base of the game: money that cannot be spent twice, a save that survives a reload, events that do not stop each other, and a part that takes the player over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, dollars } from '../src/walk/play/store.js';

const box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
test('money: whole cents, never below nothing, and every change is told', () => {
  const told = [], s = createStore({ emit: (n, d) => told.push([n, d]), box: box() }), c0 = s.cash; assert.ok(s.pay(500, 'coffee')); assert.equal(s.cash, c0 - 500); assert.equal(s.pay(1e9, 'a tower'), false); assert.equal(s.cash, c0 - 500); assert.equal(s.pay(-5), false); s.earn(1250.4, 'tip'); assert.equal(s.cash, c0 + 750); assert.deepEqual(told.map((t) => t[1].sum), [-500, 1250]); assert.equal(s.data.log[0][2], 'tip');
});
test('things: taken only when they are there, gone when used up', () => { const s = createStore({ box: box() }); s.give('coffee', 2); assert.equal(s.take('coffee', 3), false); assert.ok(s.take('coffee', 2)); assert.ok(!('coffee' in s.bag)); assert.equal(s.count('coffee'), 0); });
test('a save outlives the page, a broken one does not break the game', () => {
  const b = box(), s = createStore({ box: b }); s.give('umbrella'); s.earn(100); s.flag('met-rosa', 1); s.save(); const t = createStore({ box: b }); assert.equal(t.cash, s.cash); assert.ok(t.has('umbrella')); assert.equal(t.flag('met-rosa'), 1); b.setItem('nyc-play', '{nonsense'); assert.equal(createStore({ box: b }).cash, 12000);
  assert.equal(createStore({ box: { getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } } }).cash, 12000);
});
test('health: down once, not again and again', () => { let n = 0; const s = createStore({ emit: (e) => e === 'down' && n++, box: box() }); s.hurt(60, 'car'); s.hurt(60, 'car'); s.hurt(60, 'car'); assert.equal(n, 1); assert.equal(s.health, 0); s.heal(500); assert.equal(s.health, 100); });
test('amounts read like prices', () => { assert.equal(dollars(123456700), '$1,234,567'); assert.equal(dollars(-275), '−$2.75'); assert.equal(dollars(500, true), '+$5'); });
