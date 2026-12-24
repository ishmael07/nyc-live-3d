// What the streets are paved with: straight cuts where two streets meet, no steps in the wear, the right streets in granite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { paving, setts, rating, bearings } from '../src/walk/pave.js';
import { toLocal } from '../src/geo.js';

// an avenue of 18 m from south to north, a street of 9 m crossing it at the origin
function cross() {
  const n = { x: 0, y: 0, out: [] }, edge = (pts, w, name, r) => { const e = { pts, w, name, info: { rating: r } }; const first = pts[0] === 0 && pts[1] === 0; e.a = first ? n : { x: pts[0], y: pts[1], out: [{ e, end: 0 }] }; e.b = first ? { x: pts[2], y: pts[3], out: [{ e, end: 1 }] } : n; n.out.push({ e, end: first ? 0 : 1 }); return e; };
  const edges = [edge([0, -200, 0, 0], 18, 'Avenue', 9), edge([0, 0, 0, 200], 18, 'Avenue', 9), edge([-200, 0, 0, 0], 9, 'Street', 4), edge([0, 0, 200, 0], 9, 'Street', 4)]; return { edges, nodes: [n] };
}
const N = 97, H = 1.2, X = -58, Y = -58, S = paving(cross(), X, Y, N, H), at = (x, y, k) => S[(Math.round((y - Y) / H) * N + Math.round((x - X) / H)) * 4 + k];
test('the avenue runs through the junction and the street ends at its kerb line', () => {
  for (const [x, y] of [[0, 30], [7, 40], [0, 0], [5, 3], [-6, -3]]) assert.ok(Math.abs(at(x, y, 1) - 225) <= (y < 20 ? 14 : 2), `avenue at ${x},${y}: ${at(x, y, 1)}`); // in the junction a little of the other one shows
  for (const [x, y] of [[14, 0], [-20, 3], [40, -3]]) assert.ok(Math.abs(at(x, y, 1) - 100) <= 3, `street at ${x},${y}: ${at(x, y, 1)}`);
  let far = 0; for (let y = -3; y <= 3; y += 1.2) { let x = 0; while (at(x, y, 1) > 162) x += H; far = Math.max(far, Math.abs(x - 9.6)); } assert.ok(far <= 1.3, `the cut wanders ${far} m`); // straight, not a zigzag
  assert.equal(at(0, 0, 0), 128); assert.equal(at(0, 30, 0), 128); assert.equal(at(30, 0, 0) & 255, 0); assert.ok(at(0, 0, 2) > 250 && at(0, 50, 2) === 0);
});
test('a street nobody has rated is an ordinary one, not a ruin', () => { for (let i = 0; i < 50; i++) { const r = rating({ rating: 0 }, i * 31, i * 17); assert.ok(r >= 6 && r <= 8.1); } assert.equal(rating({ rating: 3 }), 3); assert.ok(rating(null) > 6); });
test('granite blocks lie in Crosby Street and in Dumbo, not on Broadway or in the Brooklyn part of a name', () => {
  assert.ok(setts('Crosby Street', ...toLocal(-73.9964, 40.7245))); assert.ok(setts('Water Street', ...toLocal(-73.9893, 40.7033))); assert.ok(!setts('Broadway', ...toLocal(-73.9985, 40.7235))); assert.ok(!setts('Bond Street', ...toLocal(-73.9833, 40.6892))); assert.ok(!setts(undefined, 0, 0));
});
test('a block with a wobbly outline has one direction, a bend keeps its own', () => { const a = bearings([0, 0, 50, 0.4, 100, -0.3, 150, 0]); assert.ok(a.every((v) => v === a[0])); const b = bearings([0, 0, 50, 0, 80, 40]); assert.notEqual(b[0], b[1]); });
