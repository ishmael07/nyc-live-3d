// The stairs of the subway: the opening in the sidewalk, the steps, the walls round it
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flight, depth, stepAt, edges, foot, sides, onFlight, pierce, holesOf, local, world, RISER, SLAB, TOP, KERBW } from '../src/walk/ground/pits.js';
import { build, createStairs, papers, SHEET, PAPERS } from '../src/walk/stairs.js';

const E = [[100, 50, 0.7, 0, 1, 4.3, 1.93], [0, 0, 2, 0, 2, 0, 0], [-30, 12, 4.4, 10, 3, 7.5, 2.6], [5, 5, 1, 0, 4, 12, 5], [5, 5, 1, 0, 4, 2.6, 1.1]];
const areaOf = (p, I, a = 0, b = I.length) => { let s = 0; for (let k = a; k < b; k += 3) { const [i, j, l] = [I[k], I[k + 1], I[k + 2]]; s += ((p[j * 3] - p[i * 3]) * (p[l * 3 + 1] - p[i * 3 + 1]) - (p[l * 3] - p[i * 3]) * (p[j * 3 + 1] - p[i * 3 + 1])) / 2; } return s; };
/** A square of n x n cells, 1 m each, all facing up; the second half of the list is a layer of small pictures on top. */
function sheet(n = 24) {
  const pos = [], nor = [], kind = [], loc = [], tag = [], idx = []; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { pos.push(x, y, TOP); nor.push(0, 0, 127, 0); kind.push(3); loc.push(x * 2, y * 3); tag.push(1, 2, 3, 4); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = y * (n + 1) + x; idx.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } const ground = idx.length;
  for (let y = 0; y < n; y += 0.5) for (let x = 0; x < n; x += 0.5) { const q = pos.length / 3; for (const [a, b] of [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]]) { pos.push(x + a, y + b, TOP); nor.push(0, 0, 127, 0); kind.push(200); loc.push(a, b); tag.push(9, 9, 9, 9); } idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  return { pos: new Float32Array(pos), nor: new Int8Array(nor), kind: new Uint8Array(kind), loc: new Float32Array(loc), tag: new Uint8Array(tag), idx: new Uint16Array(idx), cuts: [ground, idx.length] };
}
const A = [['pos', 3, 'mix'], ['nor', 4, 'mix'], ['kind', 1, 'keep'], ['loc', 2, 'mix'], ['tag', 4, 'keep']];

test('A flight leads down far enough to pass under the sidewalk upright', () => {
  for (const e of E) {
    const f = flight(e); assert.ok(depth(f, f.end) - SLAB > 1.95 || f.L < 4, `head room ${depth(f, f.end) - SLAB}`); assert.ok(f.n * RISER > depth(f, f.end) - 0.3); assert.equal(edges(f).length, f.n); assert.ok(foot(f) > f.end - 0.6, 'the steps go on under the sidewalk');
    let was = 0; for (let u = -f.L / 2; u < foot(f) + 1; u += 0.02) { const d = depth(f, u); assert.ok(d >= was - 1e-9 && d - was < 0.02, 'no jump'); was = d; } assert.ok(Math.abs(was - f.n * RISER) < 1e-6);
  }
  assert.equal(flight([0, 0, 0, 1, 1]), null); assert.equal(flight([0, 0, 0, 13, 1]), null); assert.ok(flight([0, 0, 0, 10, 1]).exit);
});
test('The opening is cut out of the ground and nothing else', () => {
  for (const [i, h] of [0, 0.4, 1.2, 2.9].entries()) {
    const m = sheet(), f = flight([12.3 + i * 0.37, 11.6, h, 0, 1, 4.3, 1.93]), H = holesOf([f], 0, 0), o = pierce(m, A, H, m.cuts, (k) => m.kind[k] >= 128), hole = (H[0].b - H[0].a) * H[0].w * 2;
    assert.ok(Math.abs(areaOf(m.pos, m.idx, 0, m.cuts[0]) - areaOf(o.pos, o.idx, 0, o.ends[0]) - hole) < 1e-3, 'exactly the opening is missing'); assert.equal(o.ends[1], o.idx.length); const n = o.pos.length / 3; for (const [k, z] of A) assert.equal(o[k].length, n * z, k); assert.ok(o.idx.every((q) => q < n));
    for (let k = 0; k < o.ends[0]; k += 3) { // every piece looks up, lies outside, and what runs over it still fits its place
      const [a, b, c] = [o.idx[k], o.idx[k + 1], o.idx[k + 2]], P = o.pos, x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, y = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, [u, v] = local(f, x, y); assert.ok(areaOf(P, o.idx, k, k + 3) > 0); assert.ok(u < H[0].a + 1e-4 || u > H[0].b - 1e-4 || Math.abs(v) > H[0].w - 1e-4);
      for (const q of [a, b, c]) { assert.ok(Math.abs(o.loc[q * 2] - P[q * 3] * 2) < 1e-3 && Math.abs(o.loc[q * 2 + 1] - P[q * 3 + 1] * 3) < 1e-3); assert.equal(o.kind[q], 3); assert.ok(Math.abs(P[q * 3 + 2] - TOP) < 1e-6); }
    }
    for (let k = o.ends[0]; k < o.ends[1]; k += 3) { const a = o.idx[k], [u, v] = local(f, o.pos[a * 3] + 0.1, o.pos[a * 3 + 1] + 0.1); assert.ok(!(u > H[0].a + 0.2 && u < H[0].b - 0.2 && Math.abs(v) < H[0].w - 0.2), 'no picture hangs over the opening'); }
  }
  const m = sheet(), same = pierce(m, A, [], m.cuts); assert.equal(same.idx, m.idx); assert.deepEqual(same.ends, m.cuts);
});
test('Two openings in one piece, and a list longer than 16 bits', () => {
  const m = sheet(40), a = flight([10, 10, 0.3, 0, 1, 4.3, 1.9]), b = flight([28.5, 22.2, 5, 0, 1, 7.4, 3]), H = holesOf([a, b], 0, 0), o = pierce(m, A, H, m.cuts, (k) => m.kind[k] >= 128), miss = H.reduce((s, h) => s + (h.b - h.a) * h.w * 2, 0);
  assert.ok(Math.abs(areaOf(m.pos, m.idx, 0, m.cuts[0]) - areaOf(o.pos, o.idx, 0, o.ends[0]) - miss) < 2e-3);
});
test('Railings on three sides, the way in is free', () => {
  for (const e of E) {
    const f = flight(e), S = sides(f), cross = (ax, ay, bx, by) => { for (let k = 0; k < S.length; k += 4) { const ux = bx - ax, uy = by - ay, vx = S[k + 2] - S[k], vy = S[k + 3] - S[k + 1], d = ux * vy - uy * vx; if (Math.abs(d) < 1e-9) continue; const t = ((S[k] - ax) * vy - (S[k + 1] - ay) * vx) / d, w = ((S[k] - ax) * uy - (S[k + 1] - ay) * ux) / d; if (t > 0 && t < 1 && w > 0 && w < 1) return true; } return false; }, mid = world(f, 0, 0);
    assert.equal(S.length, f.ad ? 16 : 12); assert.ok(cross(...mid, ...world(f, f.L / 2 + 1, 0))); assert.ok(cross(...mid, ...world(f, 0, f.W / 2 + 1))); assert.ok(cross(...mid, ...world(f, 0, -f.W / 2 - 1))); assert.ok(!cross(...mid, ...world(f, -f.L / 2 - 2, 0)), 'one walks in from the front');
    assert.ok(onFlight(f, f.x, f.y)); assert.ok(!onFlight(f, ...world(f, 0, f.W / 2 + 0.5))); assert.ok(onFlight(f, ...world(f, -f.L / 2 - 1, 0), 0.3, 1.5)); assert.ok(!onFlight(f, ...world(f, -f.L / 2 - 1, 0), 0.3));
    const [u, v] = local(f, ...world(f, 1.2, -0.4)); assert.ok(Math.abs(u - 1.2) < 1e-9 && Math.abs(v + 0.4) < 1e-9);
  }
});

test('every flight in the city can be walked down as far as the station', () => {
  const data = JSON.parse(readFileSync(new URL('../public/data/stations.json', import.meta.url))), list = data.entrances.map(([x, y, h, k, i, l, w]) => flight([x, y, h, k, data.ids[i], l, w])).filter(Boolean); assert.ok(list.length > 1000);
  const S = createStairs({ list, net: { stops: {} }, data });
  for (const f of list) {
    const edge = f.L / 2 - 0.1 - 0.3; let last = 0.15, deep = 0; // the closed end stops a body of 0.3 m
    for (let u = f.a + 0.01; u < edge; u += 0.05) { const [x, y] = world(f, u, 0), z = S.floor(x, y); if (z === null) assert.fail(`no step at ${u} of ${f.x},${f.y}`); assert.ok(z <= last + 1e-9 && last - z < 0.05, 'the steps lead evenly down'); last = z; deep = 0.15 - z; }
    for (const [u, z] of edges(f)) { assert.ok(Math.abs(stepAt(f, u + 0.01) - z - RISER) < 1e-9 && Math.abs(stepAt(f, u - 0.01) - z) < 1e-9, 'the feet find the steps that are drawn'); const g = depth(f, u + 0.001); assert.ok(g > z - 0.01 && g < z + RISER, `${u}: ${g} for ${z}`); } assert.ok(deep > 1.8, `${f.x},${f.y}: ${deep.toFixed(2)} m`); const [x, y] = world(f, -f.L / 2 - 0.4, 0), near = list.some((g) => g !== f && Math.hypot(g.x - x, g.y - y) < 6); if (!near) assert.equal(S.floor(x, y), null, 'the sidewalk before the steps is the sidewalk');
  }
});

test('the model of a flight stays inside its outline and has no broken corners', () => {
  for (const [l, w] of [[0, 0], [3.7, 1.8], [6.5, 1.8], [8, 3.3]]) for (const low of [false, true]) {
    const f = flight([100, 50, 1, 0, 'x', l, w]), g = build(f, low), P = g.attributes.position.array, N = g.attributes.normal.array, n = g.index.count / 3; assert.ok(n < (low ? 3200 : 6500), `${n} triangles`);
    for (let i = 0; i < P.length; i += 3) { assert.ok(Number.isFinite(P[i] + P[i + 1] + P[i + 2] + N[i] + N[i + 1] + N[i + 2])); if (P[i + 2] > 0.2) assert.ok(Math.abs(P[i]) < f.L / 2 + 0.12 && Math.abs(P[i + 1]) < f.W / 2 + 0.5, `${P[i]},${P[i + 1]},${P[i + 2]}`); }
  }
});

test('at the closed end hang posters, not a black board: inside their frame, side by side, each another one', () => {
  for (const e of E) { const f = flight(e), L = papers(f), half = Math.min(f.half - 0.05, 0.82); assert.ok(L.length >= 1 && L.length <= 3); if (f.half > 0.87) assert.equal(L.length, 3); assert.equal(new Set(L.map((p) => p[2])).size, L.length); for (const [v, h, i] of L) { assert.ok(Math.abs(v) + (h * SHEET) / 2 <= Math.max(half, 0.27) + 1e-6, `${v} in ${half}`); assert.ok(i >= 0 && i < PAPERS); } for (let i = 1; i < L.length; i++) assert.ok(Math.abs(L[i][0] - L[i - 1][0]) >= L[i][1] * SHEET, 'none lies over another'); }
  const f = flight(E[0]), g = build(f), T = g.attributes; let n = 0; const kinds = Object.values(T).find((a) => a.itemSize === 4); for (let i = 0; i < kinds.count; i++) if (Math.round(kinds.getW(i)) === 12) n++; assert.equal(n, papers(f).length * 4, 'four corners each');
});
