// Where the land ends: paths of the map run out past the bank here and there, and people once strolled over the river on them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';

const W = await city(-73.99265, 40.70455), S = W.streets; // the lawn under the Brooklyn Bridge
test('nobody walks, stands or strolls in the distance over open water', () => {
  W.clock(14); let all = 0, on = 0, near = 0; for (let i = 0; i < 45; i++) { W.run(1); for (const L of [W.walkers.list, W.scenes.list]) for (const p of L) { all++; const d = S.dry(p.x, p.y); if (S.wet(p.x, p.y) && d < -0.5) on++; for (let a = 0; a < 6.28; a += 0.52) if (S.wet(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14)) { near++; break; } } }
  assert.ok(all > 2000, `${all} looks at somebody`); assert.ok(near > 20, `${near} of them by the water`); assert.ok(on <= 4, `${on} times somebody over the river`);
});
test('the bank is told from the lawn, and a drive over a bridge is no water', () => {
  const { ground, me } = { ground: W.walkers.ground, me: W.me }; assert.ok(!ground.sea(me.x, me.y)); let wet = 0; for (let a = 0; a < 6.28; a += 0.1) for (let r = 10; r < 110; r += 5) { const x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r; if (!S.get(x, y)) continue; if (ground.sea(x, y, 0)) { wet++; assert.equal(ground.kind(x, y), 0); } } assert.ok(wet > 40, `${wet}`);
});
