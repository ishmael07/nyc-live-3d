// Where Halsey Street bends, the B26 measured the parked cars ahead by the way it looked itself just then, kept away from one it would never have touched, and drove a hand's breadth through one on the other side.
import test from 'node:test'; import assert from 'node:assert/strict'; import { world } from '../scripts/check/world.mjs'; const { boxes } = await import('../src/walk/drivers.js');
test('a bus passes the parked cars in a bend', async () => {
  const W = await world(-73.946127, 40.682258, { seed: 7, buses: 14 }), T = W.traffic; let hits = 0, passed = 0; for (let t = 0; t < 135; t += 0.05) { W.step(0.05); if (t < 2) continue;
    for (const s of T.buses) if (Math.hypot(s.x - W.me.x, s.y - W.me.y) < 90) for (const L of T.parked.values()) for (const p of L) { if (p.off || Math.abs(p.x - s.x) > 9 || Math.abs(p.y - s.y) > 9) continue; passed++; if (boxes(s.x, s.y, Math.cos(s.h), Math.sin(s.h), 6.1, 1.2, p.x, p.y, Math.cos(p.h), Math.sin(p.h), p.l / 2 - 0.1, p.w / 2 - 0.1)) hits++; } }
  console.log({ passed, hits }); assert.ok(passed > 300, 'buses go by'); assert.equal(hits, 0, 'looks at a bus in a parked car');
});
test('nobody is parked where a bus pulls in to stop, unless the player looks at it', async () => {
  const W = await world(-73.9372, 40.7489, { seed: 23, buses: 14 }), T = W.traffic, P = [0, 0], in0 = new Set(), of = new Set(); for (let t = 0; t < 45; t += 0.05) { W.step(0.05); if (t < 5) continue; for (const s of T.buses) {
    const b = s.bus, S = b.ss, d = S?.st?.[b.nx]; if (d == null || b.sd == null || d - b.sd > 14 || d - b.sd < 0 || Math.hypot(b.x - W.me.x, b.y - W.me.y) > 190) continue; let i = 0; while (i < S.len.length - 2 && S.len[i + 1] < d) i++; const u = (d - S.len[i]) / (S.len[i + 1] - S.len[i] || 1); for (const k of [0, 1]) P[k] = S.f[i * 2 + k] + (S.f[i * 2 + 2 + k] - S.f[i * 2 + k]) * u;
    of.add(`${b.id}/${b.nx}`); for (const L of T.parked.values()) for (const p of L) { const dx = p.x - P[0], dy = p.y - P[1], c = Math.cos(b.h), n = Math.sin(b.h), l = -dx * n + dy * c; if (!p.off && Math.abs(dx * c + dy * n) < 8 && l < -1 && l > -6 && Math.hypot(p.x - W.me.x, p.y - W.me.y) > 100) in0.add(p); }
  } } console.log({ stops: of.size, parked: in0.size }); assert.ok(of.size > 0, 'buses stop'); assert.ok(in0.size <= 1, `${in0.size} cars parked at stops where a bus pulls in`);
});
