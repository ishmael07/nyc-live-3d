// Light between floor, walls and ceiling of a station.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from './lib/cost.mjs';
import { bounce, outline, NX, NZ, ROWS } from '../src/live/bounce.js';

const side = { lo: -10.3, hi: 6.2, bed: -0.2, floor: 1.06, top: 4.7, pl: [{ a: 1.62, b: 6.2, w: 1 }, { a: -10.3, b: -5.72, w: -1 }], white: 0.6, dark: 0.05, ground: 0.2, wall: 0.7, track: 0.07 }, rows = [[3.12, 4.36], [-7.22, 4.36]];
const at = (b, s, x, z) => { const i = Math.floor(((x - s.lo) / (s.hi - s.lo)) * NX), j = Math.floor(((z - s.bed) / (s.top - s.bed)) * NZ); return [...b.data.slice((j * NX + i) * 4, (j * NX + i) * 4 + 4)]; };
test('the outline closes: whatever way one looks from the air, something is seen', () => {
  const o = outline(side); assert.ok(o.length >= 10); const len = o.reduce((a, q) => a + Math.hypot(q.x1 - q.x0, q.z1 - q.z0), 0); assert.ok(Math.abs(len - (2 * 16.5 + 2 * 4.9 + 2 * 1.26)) < 1.3, `${len}`); // walls below the platforms do not count
});
test('light comes down from the white ceiling and off the wall, little of it from the tracks', () => {
  const [b, ms] = once(() => bounce(side, rows)); assert.equal(b.data.length, NX * ROWS * 4); assert.ok(b.data.every((v) => Number.isFinite(v) && v >= 0 && v < 2)); assert.ok(ms < 1500, `${ms} ms`);
  const [r, l, u, d] = at(b, side, 4, 2.6); assert.ok(r > l, 'the tiled wall gives more than the tracks'); assert.ok(u > 0.02 && d > 0.02); const pit = at(b, side, -2, 0.2); assert.ok(pit[2] < u * 1.2 && pit[0] < r, 'it is dim down on the tracks');
  const ceil = [...b.data.slice(NZ * NX * 4, (NZ + 1) * NX * 4)].filter((_, i) => i % 4 === 0); assert.ok(ceil[NX - 6] > 3 * ceil[Math.floor(NX * 0.5)], 'cream over the platform, black over the tracks');
});
test('both sides alike give the same light on both sides', () => {
  const s = { ...side, lo: -8, hi: 8, pl: [{ a: -3, b: 3, w: 0 }] }, b = bounce(s, [[-1.5, 4.36], [1.5, 4.36]]); for (const [x, z] of [[2, 2], [5, 0.5], [7, 3]]) { const p = at(b, s, x, z), q = at(b, s, -x, z); assert.ok(Math.abs(p[0] - q[1]) < 0.03 && Math.abs(p[2] - q[2]) < 0.03, `${p} ${q}`); }
});
test('brighter walls make a brighter station, and nothing gives back more than it gets', () => {
  const sum = (b) => b.data.slice(0, NX * NZ * 4).reduce((a, v) => a + v, 0), a = bounce({ ...side, wall: 0.3 }, rows), b = bounce({ ...side, wall: 0.8 }, rows); assert.ok(sum(b) > sum(a) * 1.05); for (const q of b.strips) assert.ok(q.b <= b.outline[q.i].a * 3 && q.b >= 0);
});
