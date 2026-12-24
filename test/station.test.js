import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh3 } from '../src/live/under.js';
import { createFittings, GOING, RISE, PITCH, FIRST } from '../src/live/fittings.js';
import { TILES } from '../src/live/walls.js';

const S = Object.fromEntries(['floor', 'flat', 'white', 'gloss', 'plaster', 'glow', 'wood', 'steel'].map((k) => [k, k])), fit = createFittings(S), P0 = 1.06, TOP = 4.7, N = 21;
const at = (sg = 1, s0 = 24) => (o) => [{ s: s0 + sg * o, x: 0, y: s0 + sg * o, z: 0, rx: 1, ry: 0 }, 0], stair = (own, sides = [[-1, true], [1, true]], sg = 1) => { const M = new Mesh3(); M.rows = [-1.5, 1.5, 999, 999]; M.st = 44.5; fit.platformStair(M, at(sg), own, { x: 0, w: 2, sides, n: N, P0, TOP }); return M; };
const count = (M) => [...M.b.values()].reduce((n, q) => n + q.i.length / 6, 0), faces = (M, m) => { const q = M.b.get(m), o = []; for (let k = 0; k < q.p.length / 12; k++) o.push({ p: [0, 1, 2, 3].map((i) => q.p.slice((k * 4 + i) * 3, (k * 4 + i) * 3 + 3)), n: q.n.slice(k * 12, k * 12 + 3), c: q.c.slice(k * 12, k * 12 + 3) }); return o; };

test('the platform stair stands where the player climbs it, and only its first and last step have yellow edges', () => {
  const M = stair(() => true), climb = (o) => P0 + (o + 0.25) * PITCH; // src/walk/inside.js
  const treads = faces(M, 'floor').filter((f) => f.n[2] > 0.99 && Math.abs(f.p[2][1] - f.p[0][1]) < GOING + 0.01); assert.ok(treads.length >= N);
  for (const f of treads) { const o = (f.p[0][1] + f.p[2][1]) / 2 - 24, h = f.p[0][2]; if (h < P0 + N * RISE - 0.01) assert.ok(Math.abs(h - climb(o)) < 0.05, `${o} ${h} ${climb(o)}`); }
  const yellow = faces(M, 'flat').filter((f) => f.n[2] > 0.99 && f.c[0] > 0.6 && f.c[2] < 0.1).map((f) => Math.round((f.p[0][2] - P0 - 0.005) / RISE)); assert.deepEqual([...new Set(yellow)].sort((a, b) => a - b), [1, N]);
  for (const q of M.b.values()) assert.ok(q.p.every(Number.isFinite) && q.n.every(Number.isFinite));
});
test('a stair that lies across two stretches of the line is built once, on either side of the platform', () => {
  for (const sg of [1, -1]) for (const sides of [[[-1, true], [1, true]], [[-1, true], [1, false]]]) for (const cut of [0.7, 2.31, 5.9]) assert.equal(count(stair((o) => o < cut, sides, sg)) + count(stair((o) => o >= cut, sides, sg)), count(stair(() => true, sides, sg)));
});
test('nobody hits their head on the way up', () => {
  const { from, to, top } = fit.well(P0, TOP, N), line = (o) => P0 + RISE + (o - FIRST) * PITCH; assert.ok(TOP - 0.2 - line(from) > 2.1); for (let o = from; o < to; o += 0.1) assert.ok(top(o) - line(o) > 2.1, `${o}`); assert.ok(to > from + 3);
});
test('wall tiles come out even over the painted wall', () => { for (const k of ['ind', 'irt', 'bmt']) { const [w, h] = TILES[k]; for (const n of [12 / w, 3.64 / h]) assert.ok(Math.abs(n - Math.round(n)) < 1e-6); } });
