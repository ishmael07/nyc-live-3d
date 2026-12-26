// The open stairs of the subway and the houses beside them: whoever keeps to the left or to the right gets down as well as whoever walks in the middle.
import test from 'node:test';
import assert from 'node:assert/strict';
await import('./lib/onhills.mjs'); const { createTown, flights, close } = await import('./lib/town.mjs'), { depth, local, world } = await import('../src/walk/ground/pits.js'), { hypot } = Math;
const PLACES = (process.env.AT ? process.env.AT.split(' ') : ['2407,-3145', '-1077,1431', '-1029,-1049']).map((q) => q.split(',').map(Number)); // Metropolitan Av, 34 St-Penn Station, 8 St-NYU
test('no house stands in the stairs', async () => {
  const town = createTown({ quality: 'low' }), S = town.streets, bad = []; for (const [x, y] of PLACES) { const f = flights.filter((q) => !q.exit).sort((a, b) => hypot(a.x - x, a.y - y) - hypot(b.x - x, b.y - y))[0]; assert.ok(await town.load(f.x, f.y, 90000), 'the street does not come');
    for (const v of [0, f.half * 0.5, -f.half * 0.5]) { const q = world(f, -f.L / 2 - 0.9, v), to = world(f, f.end - 0.2, v); for (let i = 0; i < 260; i++) { const d = hypot(to[0] - q[0], to[1] - q[1]); if (d < 0.1) break; q[0] += ((to[0] - q[0]) / d) * 0.05; q[1] += ((to[1] - q[1]) / d) * 0.05; town.collide(q); S.bank(q, 0.32); } const u = local(f, ...q, [0, 0])[0]; if (u < f.end - 0.5) bad.push(`${f.id} at ${f.x}, ${f.y}, ${v.toFixed(1)} m aside: no farther than ${depth(f, u).toFixed(1)} m down`); } }
  await close(); assert.deepEqual(bad, []);
});
