// The lens behind the player beside the real retaining walls: from below a wall holds it on his side, from above it looks over the parapet. (Riverdale, beside the cut of the Henry Hudson Parkway: the lens hung in the stone.)
import './lib/hook.mjs';
import './lib/onhills.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
const { hills, CELL, CELLS, OFFSET } = await import('../src/height.js'), { wallsOf } = await import('../src/walk/climb/earth.js'), { createEye, createSight } = await import('../src/walk/eye.js'), { floor, hypot, cos, sin, max } = Math, S = CELL * CELLS;
const streets = { around: () => [], kerb: () => 9 }, near = (x, y, r) => (wallsOf(floor((x + OFFSET[0]) / S), floor((y + OFFSET[1]) / S)) || []).flat().filter((q) => hypot((q.ax + q.bx) / 2 - x, (q.ay + q.by) / 2 - y) < r + q.l);
/** Turns once round at a place that is `off` metres from the wall q, on its low (off > 0) or high side; how many pictures have the lens in the stone or see him through it. */
function turn(q, off, T) {
  const ux = (q.bx - q.ax) / q.l, uy = (q.by - q.ay) / q.l, low = q.la + q.lb < q.ra + q.rb ? 1 : -1 /* on the left it is lower */, x = (q.ax + q.bx) / 2 - uy * off * low, y = (q.ay + q.by) / 2 + ux * off * low, g = hills.land(x, y), W = near(x, y, 9), E = createEye(), L = createSight({ streets, solids: null, icons: null, traffic: () => [] }), world = { height: () => 0, clear: (...a) => L.clear(...a), things: (a, b, D) => L.things(a, b, D) }; let bad = 0, n = 0, least = 9;
  L.things(x, y); for (let t = 0; t < 8; t += 1 / 30) { const yaw = t * 0.8, e = E.update(1 / 30, world, { x, y, z: 0, h: 1.55, lagX: 0, lagY: 0, yaw, pitch: -0.1, D: 4.15 }); if (t < 0.3) continue; n++; least = Math.min(least, e.dist); let hit = false;
    for (const p of W) { const vx = (p.bx - p.ax) / p.l, vy = (p.by - p.ay) / p.l; for (let k = 0; k <= 12 && !hit; k++) { const f = k / 12, X = x + (e.x - x) * f, Y = y + (e.y - y) * f, Z = 1.5 + (e.z - 1.5) * f + g, s = (X - p.ax) * vx + (Y - p.ay) * vy, d = Math.abs(-(X - p.ax) * vy + (Y - p.ay) * vx); if (s > 0 && s < p.l && d < 0.24 && Z < p.za + ((p.zb - p.za) * s) / p.l) hit = true; } } if (hit) bad++; }
  return { bad, n, least };
}
test('below a retaining wall the lens stays on his side of it, above it the wall is no hindrance', async () => {
  await hills.around(6068, 17150, 1300); const q = near(6068.9, 17150, 1).find((p) => Math.abs(p.la - p.ra) > 2.5); assert.ok(q);
  for (const off of [1.1, 2, 3.2]) { const r = turn(q, off); assert.ok(r.bad < r.n * 0.01, `${off} m before the wall: ${r.bad} of ${r.n} pictures through the stone`); }
  const r = turn(q, -2.2); assert.ok(r.bad < r.n * 0.02 && r.least > 2, `above: ${r.bad} of ${r.n}, ${r.least.toFixed(2)} m`);
});
