// What the streets are paved with: straight cuts where two streets meet, no steps in the wear, the right streets in granite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { paving, setts, rating, bearings } from '../src/walk/pave.js';
import { toLocal } from '../src/geo.js';
import { pave, paveFronts, TN, H as GH } from '../src/walk/build.js';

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
// a street along x at y = 100: the kerb runs at y = 100, everything above is mapped as a yard, one house 9 m behind the kerb
function plot(house) {
  const road = new Float32Array(TN * TN), green = new Float32Array(TN * TN); for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { road[j * TN + i] = j * GH - 100; green[j * TN + i] = j * GH > 103.8 ? 1 : 0; }
  const F = { road, green }, h = { rings: [[60, 109, 72, 109, 72, 121, 60, 121]], hide: [], base: 0, top: 8, shop: 0, x0: 60, y0: 109, x1: 72, y1: 121, ...house }; paveFronts(F, [h], 0, 0); return (x, y) => green[Math.round(y / GH) * TN + Math.round(x / GH)];
}
test('in front of a shop everything is sidewalk, the yard behind it stays green', () => { const g = plot({ shop: 1 }); for (const y of [104.5, 106, 108.4]) for (const x of [60.5, 66, 71.5]) assert.equal(g(x, y), 0); assert.equal(g(66, 124), 1); assert.equal(g(50, 106), 1); });
test('a detached house keeps its front lawn, a tall one has none', () => { assert.equal(plot({})(66, 106), 1); assert.equal(plot({ top: 24 })(66, 106), 0); });
test('the houses of a row have paved stoops or a small garden, always the same', () => { let paved = 0; for (let k = 0; k < 40; k++) { const o = { hide: [0, 1, 0, 1], top: 11, x0: 60 + k }, a = plot(o)(66, 106); assert.equal(a, plot(o)(66, 106)); if (!a) paved++; } assert.ok(paved > 16 && paved < 36, `${paved}`); });
test('the small garden of a row house ends in a straight line before the sidewalk', () => { let n = 0; for (let k = 0; k < 40; k++) { const g = plot({ hide: [0, 1, 0, 1], top: 11, x0: 60 + k }); if (!g(66, 106.6)) continue; n++; for (let x = 61; x <= 71; x += GH) { assert.ok(g(x, 105) < 0.2); assert.ok(g(x, 107) > 0.8); assert.ok(Math.abs(g(x, 106) - g(66, 106)) < 0.02); } } assert.ok(n > 3); });
test('the edge of a lawn along a slanting street is straight, not a row of waves', () => { // the ground asks between the points of the grid
  const M = 97, c = Math.cos(0.5), d = Math.sin(0.5), road = new Float32Array(M * M), green = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { road[j * M + i] = (j - 40) * GH * c - (i - 40) * GH * d; green[j * M + i] = road[j * M + i] > 0 && road[j * M + i] < 14 ? 1 : 0; }
  pave(green, road, M, GH); const at = (x, y) => { const i = Math.floor(x / GH), j = Math.floor(y / GH), a = x / GH - i, b = y / GH - j, G = (p, q) => green[q * M + p]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; };
  let lo = 99, hi = 0; for (let u = -12; u < 12; u += 0.3) for (let o = 1; o < 7; o += 0.02) if (at(40 * GH + u * c - o * d, 40 * GH + u * d + o * c) >= 0.5) { lo = Math.min(lo, o); hi = Math.max(hi, o); break; } assert.ok(lo > 3.7 && hi < 4.3 && hi - lo < 0.2, `${lo} ${hi}`);
});
