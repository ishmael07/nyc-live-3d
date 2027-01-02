// The fast picture: it comes by itself only for graphics that are still late at the lightest rung, once, and it really is less work.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { createLean, LEAN } = await import('../src/lean.js'), { settings } = await import('../src/settings.js'), { canvasOf, drawn } = await import('../src/ultra.js'), { RUNGS } = await import('../src/walk/gfx/govern.js'), { createPace } = await import('../src/pace.js');
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; }, run = (L, gov, s, t0 = 0) => { let on = 0; for (let t = 0; t < s * 1000; t += 16.7) if (L.frame(t0 + t, gov)) on++; return on; };
const gov = (o) => ({ rungs: RUNGS.low, rung: RUNGS.low.length - 1, gear: 2, why: 'even', ...o });

test('it turns itself on when the lightest picture is too much for some seconds, and only then', () => {
  settings.set('lean', false); for (const o of [{ gear: 1 }, { rung: 4 }, { why: 'page' }]) assert.equal(run(createLean({ store: store() }), gov(o), 30), 0, JSON.stringify(o)); assert.equal(run(createLean({ may: false, store: store() }), gov(), 30), 0);
  let told = 0; const S = store(), L = createLean({ store: S, told: () => told++ }); assert.equal(run(L, gov(), 4), 0); assert.equal(run(L, gov(), 3, 4000), 1); assert.ok(L.on); assert.equal(told, 1);
  settings.set('lean', false); assert.equal(run(L, gov(), 30, 9000), 0, 'whoever turns it off is left alone'); assert.equal(run(createLean({ store: S }), gov(), 30), 0, 'the next time as well');
  settings.set('lean', true); assert.equal(L.level, 1); assert.equal(run(L, gov({ gear: 1 }), 30, 50000), 0); assert.equal(run(L, gov(), 30, 90000), 1, 'still too much: one step more, and that is all'); assert.equal(L.level, 2); assert.equal(createLean({ store: S }).level, 2, 'remembered'); settings.set('lean', false); assert.equal(L.level, 0);
});
test('the canvas gets half as large, and fewer points are drawn than at the lowest rung before', () => {
  const full = canvasOf('low', 0), less = canvasOf('low', 0, 1), k = RUNGS.low.at(-1)[0]; assert.equal(less, LEAN[0].points); assert.ok(less < 0.6 * full); const P = (p, lean) => p * drawn('low', k, p, 0, lean) ** 2; assert.ok(P(less, 1) < 0.9 * P(full, 0)); assert.ok(P(less, 1) > 2.8e5, 'but not a mosaic'); const least = canvasOf('low', 0, 2); assert.ok(least < 0.65 * less && P(least, 2) < 0.9 * P(less, 1) && P(least, 2) > 2.2e5);
  let on = 0, set = 0; const p = createPace({ ratio: 1, cap: () => canvasOf('low', 0, on), size: () => [1920, 1080], setRatio: (v) => (set = v) }); p.fit(true); assert.ok(set > 0.85); on = 1; p.fit(true); assert.ok(set > 0.6 && set < 0.7, `${set}`); on = 0; p.fit(true); assert.ok(set > 0.85);
});
