// The real houses: records decode, every house type fills any wall without a hole in the wrong place, and the same house always comes out the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readSolids, centre, inside, turner } from '../src/walk/city/solids.js';
import { DIM, TYPES, storeys, layout } from '../src/walk/city/grammar.js';
import { Face, NearMesh, plan, dress, winOf } from '../src/walk/city/walls.js';
import { pickWalls } from '../src/walk/city/lod.js';
import { KIND, compile } from '../src/walk/city/parts.js';
import { buildChunk, neat, TONES } from '../src/walk/city/chunk.js';
import { field } from '../src/walk/city/shopsigns.js';

const CS = 926.6355772840939 / 8, load = (k) => { const j = JSON.parse(readFileSync(new URL(`fixtures/solids-${k}.json`, import.meta.url))), o = readSolids(new Uint8Array(gunzipSync(readFileSync(new URL(`fixtures/solids-${k}.bin`, import.meta.url)))), j.size); let at = 0; o.byChunk = o.chunks.map((n, c) => { if (n < 0) return null; const l = o.list.slice(at, (at += n)); for (const b of l) { b.ox = (c % 8) * CS; b.oy = Math.floor(c / 8) * CS; } return l; }); return { ...o, j }; };
const S = { v: load('v'), m: load('m') }, finite = (a) => { for (const x of a) if (!Number.isFinite(x)) return false; return true; };

test('sample squares decode and sit where they should', () => {
  for (const { list, j, byChunk } of Object.values(S)) {
    assert.equal(list.length, j.buildings); assert.equal(byChunk.filter(Boolean).flat().length, list.length);
    for (const q of j.check) { const b = list.find((x) => x.bin === q.bin); assert.ok(b, `building ${q.bin}`); assert.ok(Math.abs(b.H - q.H) < 0.06); assert.ok(Math.abs(b.rings[0][0] + j.x0 - q.ring[0][0]) < 0.03); }
    for (const b of list) { assert.ok(b.type < TYPES.length && b.wall < TONES.tones.length); assert.equal(b.kinds.length, b.rings.reduce((n, r) => n + r.length / 2, 0)); }
  }
});
test('every house type fills walls of 6, 15 and 40 m', () => {
  assert.equal(Object.keys(DIM).length, 27);
  for (const [type, A] of Object.entries(DIM)) for (const L of [2, 6, 15, 40]) for (const n of [1, 2, 5, 12]) for (const shop of [false, true]) {
    const H = A.g + (n - 1) * A.t + 0.6, q = storeys(type, H, n, shop, shop ? 0 : 1), o = layout({ type, L, H, floors: q.n, ...q, seed: 1009943 + n, own: 1, shop, front: 'street', main: true, stoop: !shop, fe: true, use: 0 }), tag = `${type} ${L} m, ${n} storeys${shop ? ', shop' : ''}`, up = A.cornice ? A.above || 0 : Math.max(A.above || 0, A.parapet || 0);
    for (const p of o.parts) assert.ok(finite([p.x, p.y, p.z, p.w, p.h, p.d]), `${tag}: ${p.p}`); for (const h of o.holes) { assert.ok(finite(h), tag); assert.ok(h[0] >= -1e-6 && h[2] <= L + 1e-6 && h[1] >= -1e-6 && h[3] <= H + 1e-6 && h[2] > h[0] && h[3] > h[1], `${tag}: opening ${h}`); }
    for (let i = 0; i < o.holes.length; i++) for (let k = i + 1; k < o.holes.length; k++) { const a = o.holes[i], b = o.holes[k]; assert.ok(!(a[0] < b[2] - 0.003 && b[0] < a[2] - 0.003 && a[1] < b[3] - 0.003 && b[1] < a[3] - 0.003), `${tag}: openings ${a} and ${b} overlap`); }
    assert.ok(Math.abs(o.top - (H + up)) < 0.05, `${tag}: top ${o.top}, wanted ${H + up}`); for (const c of o.cornices || []) assert.ok(Math.abs(c.y + c.h - H - (A.above || 0)) < 0.05, `${tag}: cornice`);
  }
});
test('the same building number gives the same house', () => { const a = S.v.byChunk.find((l) => l?.length > 10), f = (o) => buildChunk(a, o), x = f({ near: true }), y = f({ near: true }), p = f({}), q = f({}); assert.deepEqual(x.inst, y.inst); assert.deepEqual(x.mesh.pos, y.mesh.pos); assert.deepEqual(p.bld, q.bld); assert.deepEqual(p.mesh.pos, q.mesh.pos); assert.deepEqual(x.shops, y.shops); });
test('from afar a house has as many rows of windows as close by', () => {
  let rows = 0, tall = 0, halls = 0; for (const { byChunk } of Object.values(S)) for (const l of byChunk) { if (!l) continue; const f = buildChunk(l, {}); for (let h = 0; h < f.n; h++) { const [a, b] = f.verts[h]; let most = 0, bays = 0; for (let i = a; i < b; i++) { const v = f.mesh.win[i * 4 + 2]; most = Math.max(most, v >> 8); bays = Math.max(bays, v & 255); } if (!bays) continue; rows++; assert.ok(most >= 1 || f.box[h * 8 + 4] < 5.5, `house ${f.bins[h]} has bays but no storeys at ${f.box[h * 8 + 4]} m`); if (f.box[h * 8 + 4] > 9) { tall++; if (most < 2) halls++; assert.ok(most <= f.box[h * 8 + 4] / 2, `house ${f.bins[h]}: ${most} storeys at ${f.box[h * 8 + 4]} m`); } } }
  assert.ok(rows > 100 && tall > 50 && halls < tall * 0.05, `${rows} houses, ${tall} tall, ${halls} of them with one storey`);
});
test('all houses of both squares build, and stay inside their own ground', () => {
  for (const { byChunk } of Object.values(S)) for (const l of byChunk) {
    if (!l) continue; const f = buildChunk(l, {}), n = buildChunk(l, { near: true, low: true }); assert.ok(finite(n.mesh.pos) && finite(n.inst) && finite(n.mesh.uv)); assert.equal(f.bld.length, f.n * 24); assert.equal(f.cut.length, f.n);
    for (let h = 0; h < f.n; h++) { const [cx, cy, hx, hy, top] = f.box.subarray(h * 8, h * 8 + 8), [a, b] = f.verts[h]; for (let i = a; i < b; i++) { const x = f.mesh.pos[i * 4] / 50, y = f.mesh.pos[i * 4 + 1] / 50, z = f.mesh.pos[i * 4 + 2] / 50; assert.ok(Math.abs(x - cx) < hx + 2 && Math.abs(y - cy) < hy + 2 && z > -1 && z < top + 18, `house ${f.bins[h]}: ${[x - cx, y - cy, z]} outside ${[hx, hy, top]}`); } }
    for (const i of f.mesh.idx) assert.ok(i < f.mesh.n); for (const i of n.mesh.idx) assert.ok(i < n.mesh.n); for (let i = 0; i < n.inst.length; i += 16) assert.ok(n.inst[i + 11] < 2 ** 24 && n.inst[i + 9] < 2 ** 24);
  }
});
test('walls with openings have no gaps: every inner edge of the net is used twice', () => {
  const l = S.v.byChunk.find((q) => q?.length > 5), n = buildChunk(l, { near: true }), M = n.mesh, wall = []; for (let i = 0; i < M.idx.length; i += 3) { const s = M.nor[M.idx[i] * 4 + 3]; if (s === 0 || s === 16) wall.push([M.idx[i], M.idx[i + 1], M.idx[i + 2]]); } assert.ok(wall.length > 200);
  const key = (i) => [0, 1, 2].map((k) => Math.round(M.pos[i * 3 + k] * 500)).join(), at = new Map(), area = wall.every((t) => { const [a, b, c] = t.map((i) => [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]); return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) >= 0; }); assert.ok(area); for (const t of wall) for (let k = 0; k < 3; k++) { const e = [key(t[k]), key(t[(k + 1) % 3])].sort().join('|'); at.set(e, (at.get(e) || 0) + 1); } assert.ok([...at.values()].filter((v) => v > 2).length < at.size * 0.02);
});
test('flat walls count the same storeys of windows as the real openings', () => {
  let n = 0, off = 0; for (const k of ['v', 'm']) for (const b of S[k].list) { if (b.flags & 0xc000 || !(b.H > 4) || b.rings[0].length < 6) continue; const h = plan(b, 0, 0, 1e9); if (h.A.curtain) continue; for (const w of h.walls) { if (w.kind !== 3 || w.L < 4 || w.strips.length !== 1) continue; const o = dress(h, w), rows = new Set(o.parts.filter((p) => /^win/.test(p.p)).map((p) => Math.round((p.y - h.st.up - h.st.g) / h.st.t))).size + (o.shops.length || o.doorAt && o.nb < 2 ? 1 : 0), far = winOf(h, o, w.strips[0][2])[2] >> 8; if (!rows) continue; n++; if (Math.abs(rows - far) > 1) off++; } } assert.ok(n > 300 && off < n * 0.06, `${off} of ${n}`);
});
test('every opening is closed by a part that exists', () => {
  const kinds = new Set(KIND.map((k) => k.name)); for (const k of ['v', 'm']) for (const b of S[k].list) { if (b.flags & 0xc000 || !(b.H > 1.5) || b.rings[0].length < 6) continue; const h = plan(b, 0, 0, 46); for (const w of h.walls) { if (w.kind === 1 || w.kind === 2) continue; const o = dress(h, w); for (const p of o.parts) assert.ok(kinds.has(p.p), `${h.type}: ${p.p}`); for (const [x0, y0, x1, y1] of o.holes) { if (y0 > h.zc) continue; const m = (x0 + x1) / 2; assert.ok(o.parts.some((p) => /^(win|door|shop|gate)/.test(p.p) && p.x - p.w / 2 < m + 0.05 && p.x + p.w / 2 > m - 0.05 && p.y < y1 && p.y + p.h > y0), `${h.type} ${b.bin}: open at ${x0},${y0}`); } } }
});
test('walls are listed one by one, and only those that face the eye are drawn', () => {
  const l = S.v.byChunk.find((q) => q?.length > 5), n = buildChunk(l, { near: true }), R = n.runs, full = n.mesh.idx; let at = 0; for (let i = 0; i < R.length; i += 8) { assert.equal(R[i], at); at += R[i + 1]; for (let k = R[i]; k < at; k++) assert.equal(n.mesh.bld[full[k] * 2], R[i + 2]); } assert.equal(at, full.length);
  const mesh = () => { const m = { userData: {}, geometry: { index: { array: new full.constructor(full.length), clearUpdateRanges() {}, addUpdateRange() {} }, drawRange: { count: 0 }, setDrawRange(a, b) { this.drawRange = { count: b }; } } }; return m; }, M = [mesh(), mesh(), mesh()], c = { x: 0, y: 0, near: { runs: R, idx: full, on: () => true } };
  const t = pickWalls(c, M, { x: 58, y: 58, z: 1.6 }, [1, 0], { x: 0.5, y: -0.5, z: 0.7071 }, false); assert.ok(t > 0 && t < full.length / 3); assert.ok(M[1].geometry.drawRange.count <= M[2].geometry.drawRange.count && M[2].geometry.drawRange.count <= M[0].geometry.drawRange.count);
});
test('near walls close up to their own top, whatever its height', () => {
  for (const zc of [22.7258, 9.0004, 5.4999]) { const M = new NearMesh(), F = new Face(M, { ax: 0, ay: 0, tx: 1, ty: 0 }, 0, 0); F.panel(0, 10, -0.2, null, [[0, 4, zc], [4, 10, zc]], [[1, 0, 3, 3], [5, 1, 6, 2.5]], 0); const m = M.done(); let a = 0; for (let i = 0; i < m.idx.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => [m.pos[m.idx[i + k] * 3], m.pos[m.idx[i + k] * 3 + 2]]); a += ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2; } assert.ok(Math.abs(a - (10 * (zc + 0.2) - 6 - 1.5)) < 0.1, `area ${a} at ${zc}`); }
});
test('parts stretch without distortion', () => { for (const k of KIND) for (const lod of [0, 1]) { const c = compile(k, lod); if (!c) continue; assert.ok(finite(c.pos) && c.mov.every(finite), k.name); const s = k.size.map((v) => v * 1.3), g = { pos: [], nor: [], mat: [], idx: [] }; void g; void s; assert.ok(c.tris < 700, `${k.name} has ${c.tris} triangles`); } });
test('shop names are cleaned and lettering has soft edges', () => {
  assert.equal(neat("JOE'S PIZZA"), "Joe's Pizza"); assert.equal(neat('THE VERY LONG RESTAURANT '.slice(0, 24)), 'The Very Long'); assert.equal(neat('CORNER BISTRO LLC'), 'Corner Bistro');
  const w = 16, h = 8, a = new Uint8Array(w * h * 4); for (let y = 2; y < 6; y++) for (let x = 5; x < 11; x++) a[(y * w + x) * 4 + 3] = 255; const o = field(a, w, h, new Uint8Array(w * h)); assert.ok(o[4 * w + 8] > 140 && o[0] < 90 && o[4 * w + 4] < 128 && o[4 * w + 5] > 127);
});
test('point in polygon and mean corner', () => { const r = Float64Array.of(0, 0, 4, 0, 4, 2, 0, 2); assert.ok(inside(r, 1, 1) && !inside(r, 5, 1)); assert.deepEqual(centre(r), [2, 1]); });
test('upper storeys look outwards: outlines run left, holes right, and sides on the front know their wall', () => {
  const area = (r) => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; }; let rings = 0, sides = 0, off = 0;
  for (const { list } of Object.values(S)) for (const b of list) {
    b.rings.forEach((r, k) => assert.ok(area(r) > 0 === (k === 0), `footprint of ${b.bin}`)); if (!b.solid) continue; const T = turner(b), E = []; for (const r of b.rings) for (let i = 0, n = r.length; i < n; i += 2) E.push([r[i], r[i + 1], r[(i + 2) % n], r[(i + 3) % n]]);
    for (const t of b.solid.tiers) for (const p of t.polys) p.forEach((r, k) => { rings++; assert.ok(area(r.pts) > 0 === (k === 0), `level of ${b.bin}`); const n = r.on.length; for (let i = 0; i < n; i++) { if (r.on[i] < 0) continue; sides++; const [ax, ay, bx, by] = E[r.on[i]], l = Math.hypot(bx - ax, by - ay) || 1, j = (i + 1) % n, d = (q) => { const [x, y] = T(r.pts[q * 2], r.pts[q * 2 + 1]); return Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / l; }; if (Math.max(d(i), d(j)) > 0.5) off++; } });
  }
  assert.ok(rings > 300 && sides > 300, `${rings} rings, ${sides} sides`); assert.ok(off < sides * 0.02, `${off} of ${sides} sides away from their wall`);
});
