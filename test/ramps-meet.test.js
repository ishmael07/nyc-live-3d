// Where broad roadways meet without a light (the ramps of Queens Plaza) cars let each other through by turns and none begins in another one.
import test from 'node:test'; import assert from 'node:assert/strict';
import { world } from '../scripts/check/world.mjs'; import { PLACES } from '../scripts/check/places.mjs'; import { watch } from '../scripts/check/rules.mjs'; import { player } from '../scripts/check/player.mjs';
test('the ramps of Queens Plaza do not lock: in a minute nobody stands for long in the middle of the junctions', async () => {
  const p = PLACES.queensplaza, W = await world(p[1], p[2], { seed: 41, hour: 14 }), V = watch(W); player(W, 'walk'); const seen = new Set(); let through = 0;
  for (let i = 0; i < 60 * 20; i++) { W.step(0.05); V.look(0.05); if (i % 100 === 0) await new Promise((r) => setTimeout(r, 0)); for (const c of W.traffic.cars) if (!seen.has(c) && c.v > 2 && Math.hypot(c.x - 3553, c.y - 1068) < 12) { seen.add(c); through++; } }
  const near = V.out.filter((f) => Math.hypot(f.x - 3553, f.y - 1068) < 24), locked = near.filter((f) => f.rule === 'T4'), stuck = near.filter((f) => f.rule === 'T1' && f.dt > 5);
  console.log({ through, locked: locked.length, near: near.map((f) => f.rule).join() }); assert.ok(locked.length < 2, `${locked.length} stood locked`); assert.ok(through > 12, `${through} came through`); assert.ok(stuck.length < 2);
});
test('round the tight turn from the Grand Concourse into 167th Street no car jumps', async () => {
  const W = await world(-73.91953, 40.83255, { seed: 41, hour: 14 }), V = watch(W); player(W, 'walk'); for (let i = 0; i < 50 * 20; i++) { W.step(0.05); V.look(0.05); if (i % 100 === 0) await new Promise((r) => setTimeout(r, 0)); }
  const bad = V.out.filter((f) => f.rule === 'T3' && /jumps/.test(f.who) && Math.hypot(f.x - 5250, f.y - 10518) < 40); console.log(bad.length, 'jumps'); assert.equal(bad.length, 0, bad.map((f) => f.who).join('; '));
});
