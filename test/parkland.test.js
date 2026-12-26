// The parks: benches face their path, lamps keep their distance, rocks leave the paths free, the far map says where trees stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { furnish, rocksOf, rockMesh, BENCH } from '../src/walk/parkland.js';
import { rockPosts, parkLevels } from '../src/walk/parks-set.js';
import { farTrees } from '../src/walk/far.js';
const sq = (k, x, y, w) => ({ k, rings: [Float64Array.from([x, y, x + w, y, x + w, y + w, x, y + w])] }), line = (y) => (x, v) => Math.min(3, Math.abs(v - y) - 1.5);
test('a walk in a park gets rows of benches that look at it, and lamps', () => {
  const t = { x0: 0, y0: 0, land: [sq('park', 0, 0, 600)], roads: [], paths: [{ k: 'path', name: 'Walk', pts: Float64Array.from([20, 300, 580, 300]) }] }, out = [], F = { at: () => 50, path: line(300), green: () => 1, plaza: () => 0, wet: () => 0, solid: () => false, taken: (x) => x > 500 }; const n = furnish(t, F, (...a) => out.push(a));
  const B = out.filter((q) => q[0] === 'benches'), L = out.filter((q) => q[0] === 'lamps'); assert.equal(n, out.length); assert.ok(B.length > 40 && B.length < 260, `${B.length} benches`); assert.ok(L.length >= 14 && L.length <= 20, `${L.length} lamps`);
  for (const [, x, y, th] of out) { assert.ok(x <= 500); assert.ok(Math.sin(th) * (300 - y) > 0.9, 'looks at the path'); assert.ok(Math.abs(y - 300) > 1.75); }
  for (let i = 1; i < B.length; i++) for (let k = 0; k < i; k++) assert.ok(Math.hypot(B[i][1] - B[k][1], B[i][2] - B[k][2]) > BENCH - 0.9);
  assert.equal(furnish({ ...t, land: [sq('yard', 0, 0, 600)] }, F, () => assert.fail()), 0);
});
test('where walks meet and run side by side no bench stands in another', () => {
  const path = (k, a, b, c, d) => ({ k: 'path', name: k, pts: Float64Array.from([a, b, c, d]) }), t = { x0: 0, y0: 0, land: [sq('park', 0, 0, 600)], roads: [], paths: [path('A', 20, 300, 580, 300), path('B', 20, 302, 580, 340), path('C', 300, 20, 310, 580)] }, out = [], all = { at: () => 50, path: () => 0.8, green: () => 1, plaza: () => 0, wet: () => 0, solid: () => false, taken: () => false };
  furnish(t, all, (...q) => out.push(q)); const B = out.filter((q) => q[0] === 'benches'); assert.ok(B.length > 30); for (let i = 1; i < B.length; i++) for (let k = 0; k < i; k++) assert.ok(Math.hypot(B[i][1] - B[k][1], B[i][2] - B[k][2]) > BENCH - 0.9);
});
test('outcrops rise from the lawn, stay off the path, meet at the edges of the chunks', () => {
  const R = rocksOf([sq('rock', 90, 20, 50)]), clear = (x, y) => (Math.abs(y - 45) < 2 ? 0 : 1), a = rockMesh(R, 0, 0, 116, 1000, 2000, clear, 0.15), b = rockMesh(R, 116, 0, 116, 1000, 2000, clear, 0.15); assert.ok(a && b); assert.equal(rockMesh(R, 232, 0, 116, 1000, 2000, clear, 0.15), null);
  let top = 0; for (const m of [a, b]) { assert.ok(m.pos.every(Number.isFinite)); for (let i = 0; i < m.pos.length; i += 3) { top = Math.max(top, m.pos[i + 2]); if (Math.abs(m.pos[i + 1] - 45) < 1.4) assert.ok(m.pos[i + 2] < 0.15); } assert.ok(Math.max(...m.idx) < m.pos.length / 3); } assert.ok(top > 1.5 && top < 6.5, `${top}`);
  const key = (m, dx) => new Set([...Array(m.pos.length / 3).keys()].map((i) => `${(m.pos[i * 3] + dx).toFixed(2)},${m.pos[i * 3 + 1].toFixed(2)},${m.pos[i * 3 + 2].toFixed(2)}`)), A = key(a, 0), B = key(b, 116); let shared = 0; for (const k of A) if (B.has(k)) shared++; assert.ok(shared > 25, `${shared} shared points`);
  const n = a.pos.length / 3, posts = rockPosts(a.pos, new Uint8Array(n).fill(9), a.idx); assert.ok(posts.length > 60 && posts.length < 1200, `${posts.length / 3}`); assert.equal(rockPosts(a.pos, new Uint8Array(n).fill(2), a.idx).length, 0);
  // no way in: whoever walks towards the rock from any side meets a post before the stone is higher than the waist
  const high = []; for (let i = 0; i < n; i++) if (a.pos[i * 3 + 2] > 1.6) high.push([a.pos[i * 3], a.pos[i * 3 + 1]]); assert.ok(high.length); let into = 0, ways = 0;
  for (const [x, y] of high.filter((_, i) => i % 7 === 0)) for (let k = 0; k < 8; k++) { const c = Math.cos(k * 0.785), s = Math.sin(k * 0.785); let hit = false; ways++; for (let d = 0; d < 60 && !hit; d += 0.1) for (let i = 0; i < posts.length; i += 3) if (Math.hypot(posts[i] - x - c * d, posts[i + 1] - y - s * d) < posts[i + 2] + 0.3) { hit = true; break; } if (!hit && x + c * 60 < 116 && x + c * 60 > 0 && y + s * 60 < 116 && y + s * 60 > 0) into++; } assert.equal(into, 0, `${into} of ${ways}`);
});
test('bench and lamp: true size, cheaper with distance', () => {
  for (const [k, h, most] of [['bench', 0.94, 1700], ['lamp', 3.98, 2300]]) { const L = parkLevels(k), n = L.map((g) => g.index.count / 3); L[0].computeBoundingBox(); assert.ok(Math.abs(L[0].boundingBox.max.z - h) < 0.12, `${k} ${L[0].boundingBox.max.z}`); assert.ok(n[0] < most && n[1] < n[0] * 0.6 && n[2] < 130, `${k} ${n}`); for (const g of L) assert.ok(g.attributes.position.array.every(Number.isFinite)); }
});
test('far trees: only in the ring, only where the map has them, the same every time', () => {
  const tree = (x) => (x > 0 ? 1 : 0), a = farTrees(tree, 5, 5, 420, 900, 4000), b = farTrees(tree, 5, 5, 420, 900, 4000); assert.deepEqual(a, b); assert.ok(a.length > 1500); for (const [x, y, r, , d] of a) { assert.ok(x > 0 && d >= 420 && d < 900 && r >= 0 && r < 1); void y; } assert.equal(farTrees(tree, 5, 5, 420, 900, 100).length, 100);
});
