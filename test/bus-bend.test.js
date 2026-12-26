// Where Halsey Street bends, the B26 measured the parked cars ahead by the way it looked itself just then, kept away from one it would never have touched, and drove a hand's breadth through one on the other side.
import test from 'node:test'; import assert from 'node:assert/strict'; import { world } from '../scripts/check/world.mjs'; const { boxes } = await import('../src/walk/drivers.js');
test('a bus passes the parked cars in a bend', async () => {
  const W = await world(-73.946127, 40.682258, { seed: 7, buses: 14 }), T = W.traffic; let hits = 0, passed = 0; for (let t = 0; t < 135; t += 0.05) { W.step(0.05); if (t < 2) continue;
    for (const s of T.buses) if (Math.hypot(s.x - W.me.x, s.y - W.me.y) < 90) for (const L of T.parked.values()) for (const p of L) { if (p.off || Math.abs(p.x - s.x) > 9 || Math.abs(p.y - s.y) > 9) continue; passed++; if (boxes(s.x, s.y, Math.cos(s.h), Math.sin(s.h), 6.1, 1.2, p.x, p.y, Math.cos(p.h), Math.sin(p.h), p.l / 2 - 0.1, p.w / 2 - 0.1)) hits++; } }
  console.log({ passed, hits }); assert.ok(passed > 300, 'buses go by'); assert.equal(hits, 0, 'looks at a bus in a parked car');
});
