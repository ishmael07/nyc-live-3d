// Down to the subway on foot, in the real streets with all their walls: the way in is free, the railings hold, whoever comes up gets away, and nobody is put down on the steps
import test from 'node:test';
import assert from 'node:assert/strict';
const T = await import('./lib/town.mjs'), { createOpen } = await import('../src/walk/nav/open.js'), { world, local, depth } = await import('../src/walk/ground/pits.js'); test.after(() => T.close());
const town = T.createTown(), S = town.streets, open = createOpen(town), pick = (x, y) => town.flights.reduce((a, f) => (Math.hypot(f.x - x, f.y - y) < Math.hypot(a.x - x, a.y - y) ? f : a));
/** Walks towards a place with the player's own steps; where he ends up. */
const walk = (from, to, n = 260) => { const p = [...from]; for (let i = 0; i < n; i++) { const dx = to[0] - p[0], dy = to[1] - p[1], d = Math.hypot(dx, dy); if (d < 0.1) break; const k = Math.min(0.05, d) / d; p[0] += dx * k; p[1] += dy * k; town.collide(p); } return p; };
const far = town.flights.filter((f, i) => i % 97 === 5), some = [['23 St', -1104.5, 347.1], ['34 St, a wide one', -684.9, 1121.7], ['Union Sq', -815.7, -641.0], ['Times Sq', -607.4, 1691.2], ['50 St, a narrow one', -564.0, 1577.3]].map(([n, x, y]) => [n, pick(x, y)]).concat(far.map((f) => [`${f.id} at ${f.x}, ${f.y}`, f]));
test('stairs of the subway in the real streets', { timeout: 900000 }, async () => {
  const bad = []; let n = 0;
  for (const [name, f] of some) {
    if (!(await town.load(f.x, f.y, 90000))) { bad.push(`${name}: the street does not come`); continue; } n++;
    const front = world(f, -f.L / 2 - 1.1, 0), low = f.first + 1.75 / 0.6778 + (f.turn && f.first + 1.75 / 0.6778 > f.first + f.turn * 0.27 ? f.rest : 0), p = walk(front, world(f, Math.min(low, f.end - 0.35), 0)), [u] = local(f, p[0], p[1]); if (depth(f, u) < 1.68) bad.push(`${name}: one gets only ${depth(f, u).toFixed(2)} m down`);
    for (const s of [1, -1]) { const q = walk(world(f, 0.2, s * (f.W / 2 + 0.6)), world(f, 0.2, 0), 120), [, v] = local(f, q[0], q[1]); if (Math.abs(v) < f.half + 0.2) bad.push(`${name}: through the railing on side ${s} (${v.toFixed(2)})`); }
    const e = walk(world(f, f.L / 2 + 0.7, 0), world(f, 0, 0), 120), [w] = local(f, e[0], e[1]); if (w < f.L / 2) bad.push(`${name}: through the closed end`);
    const up = walk(world(f, f.first + 1.2, 0), front), [a] = local(f, up[0], up[1]); if (a > -f.L / 2 - 0.9) bad.push(`${name}: one cannot come up (${a.toFixed(2)})`); else if (!T.escape(town, up[0], up[1], 60).ok) bad.push(`${name}: shut in at the top of the stairs`);
    const at = open.find(f.x, f.y, { stay: true, how: 'walk' }); if (!at) bad.push(`${name}: no place to stand near by`); else for (const g of town.flights) { const [b, c] = local(g, at[0], at[1]); if (Math.abs(b) < g.L / 2 + 0.2 && Math.abs(c) < g.W / 2 + 0.2) bad.push(`${name}: put down on the steps`); }
  }
  assert.deepEqual(bad, [], `${n} places`);
});
