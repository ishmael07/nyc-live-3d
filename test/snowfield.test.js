// Snow with a thickness: what lies where, and the marks in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Marks, TILE, heaps, skin, sole } from '../src/walk/snowfield.js';
import { lie, sink } from '../src/walk/ground/snow.js';
const fresh = [{ x: 0.15, y: 0.15, z: 0.03, w: 0 }, { x: 2, y: 0.2, z: 0, w: 0.5 }], old = [{ x: 0.05, y: 0.09, z: 0.7, w: 0.62 }, { x: 120, y: 0.155, z: 0.2, w: 0.7 }], N = [0, 0, 0, 0], V = (q) => [[q[0].x, q[0].y, q[0].z, q[0].w], [q[1].x, q[1].y, q[1].z, q[1].w]];
const at = (kd, pd, gr, F, [p, q]) => lie(kd, pd, gr, F, p, q);
test('a lawn keeps it, a sidewalk is trodden and then cleared, the road has none', () => {
  assert.ok(Math.abs(at(9, 3, 1, N, fresh) - 0.155) < 0.02); assert.ok(at(2.5, 1, 0, N, fresh) < 0.09); assert.ok(at(2.5, 1, 0, N, old) < 0.005); assert.ok(at(9, 3, 1, N, old) > 0.04); assert.equal(at(-3, 1, 0, N, fresh), 0);
  assert.ok(at(9, 3, 1, [0, 0, 1, 0], old) > at(9, 3, 1, N, old) + 0.03, 'it stays longer in the shade'); assert.equal(at(9, 3, 1, [0, 0, 0, 1], fresh), 0, 'none under a roof'); });
test('the plough leaves a ridge at the kerb and heaps at corners, not where it is dug free', () => { assert.ok(at(-0.1, 1, 0, N, fresh) > 0.15); assert.equal(at(-0.1, 1, 0, [1, 0, 0, 0], fresh), 0); assert.ok(at(-0.5, 1, 0, [0, 1, 0, 0], fresh) > 0.8); });
test('fresh snow gives way, old snow bears', () => { assert.ok(Math.abs(sink(0.15, 0) - 0.12) < 0.01); assert.ok(sink(0.15, 1) < 0.04); });
test('a sole is pressed in, thrown up at its rim, and found again', () => {
  const M = new Marks(66, 6), put = (x, y) => M.paint(x - 0.2, y - 0.2, x + 0.2, y + 0.2, (X, Y, o) => { o[0] = sole(X - x, Y - y, 1); o[1] = o[0] ? 0 : 0.5; }); put(1, 1); assert.ok(M.read(1.06, 1) > 0.9); assert.ok(M.read(1, 1.3) < 0.01); assert.equal(M.n, 1);
  put(TILE, 0.5); assert.equal(M.n, 2); assert.ok(M.read(TILE - 0.08, 0.5) > 0.8 && M.read(TILE + 0.06, 0.5) > 0.8, 'over the edge of two tiles'); const T = M.T, a = M.at.get(M.key(0, 0)), b = M.at.get(M.key(1, 0)); let bad = 0; for (let j = 0; j < T; j++) { if (M.data[(T * (T * a + j) + T - 1) * 2] !== M.data[(T * (T * b + j) + 1) * 2]) bad++; if (M.data[(T * (T * b + j)) * 2] !== M.data[(T * (T * a + j) + T - 2) * 2]) bad++; } assert.equal(bad, 0, 'tiles share their rims, or a seam would show');
  M.fill(a, 0.5); assert.ok(M.read(1.06, 1) < 0.6); M.fill(a, 1); assert.equal(M.read(1.06, 1), 0); });
test('the oldest marks go first', () => { const M = new Marks(16, 3), put = (x) => M.paint(x, 1, x + 0.1, 1.1, (X, Y, o) => { o[0] = 1; }); for (const i of [0, 1, 2]) put(i * TILE + 1); put(1); put(3 * TILE + 1); assert.ok(M.read(1.05, 1.05) > 0.9); assert.equal(M.read(TILE + 1.05, 1.05), 0); assert.equal(M.at.size, 3); });
test('squares of the skin meet without holes', () => { const g = skin([[0.105, 1.26], [0.42, 5.04]]), p = g.attributes.place, I = g.index.array; let area = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], A = ((p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getX(c) - p.getX(a)) * (p.getY(b) - p.getY(a))) / 2; assert.ok(A > 0, 'all look up'); area += A; } assert.ok(Math.abs(area - 10.08 ** 2) < 0.01); });
test('heaps lie at the kerb beside a crossing', () => { const X = []; for (let i = 0; i < 40; i++) X.push(i * 30, 0.4, i * 30, 9.6, i, 0); const L = heaps({ cross: X }, (x, y, g) => { if (g) { g[0] = 0; g[1] = -1; } return -y; }); assert.ok(L.length > 40); for (const [, y, r, t] of L) { assert.ok(Math.abs(y) < 1.6 || Math.abs(y - 9.6) < 12, `${y}`); assert.ok(r > 0.6 && t > 0.4 && t <= 1); } });
