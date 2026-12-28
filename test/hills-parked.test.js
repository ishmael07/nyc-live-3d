// Where the map draws a kerb down the bank to a highway, or over the edge of its cut, cars were parked on ground as steep as a roof (over the cut of the Trans-Manhattan Expressway, 178th Street).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.HILLS ||= '1';
const { city } = await import('./fixtures/street.mjs'), { hills } = await import('../src/height.js');
const lean = (p) => { const c = Math.cos(p.h), s = Math.sin(p.h), z = (u, v) => hills.land(p.x + c * u - s * v, p.y + s * u + c * v); return Math.max(Math.abs(z(1.4, 0) - z(-1.4, 0)) / 2.8, Math.abs(z(0, 0.8) - z(0, -0.8)) / 1.6); };
test('no car is parked where no car could stand, and hardly one is missing', async () => {
  const W = await city(-73.9333, 40.8473); await hills.around(W.me.x, W.me.y, 1300); for (let i = 0; i < 8; i++) W.step(); let all = 0, hang = 0, gone = 0, level = 0;
  for (const L of W.traffic.parked.values()) for (const p of L) { if (Math.hypot(p.x - W.me.x, p.y - W.me.y) > 150) continue; all++; const l = lean(p); if (l > 0.3 && !p.off) hang++; if (l < 0.2) { level++; if (p.off) gone++; } }
  assert.ok(all > 100, `${all}`); assert.equal(hang, 0, `${hang} of ${all} on a bank`); assert.ok(gone < level * 0.35, `${gone} of ${level} on level ground are missing`);
});
