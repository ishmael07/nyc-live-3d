// What lies on the streets: cuts, covers, paint, leaves. Every piece belongs to the road or the sidewalk it is on, is the same each time, and the mesh that joins them is sound.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { toLocal } from '../src/geo.js';
import { readSurvey } from '../src/walk/survey.js';
import { decodeTile, SIZE, CS, CH } from '../src/walk/tile.js';
import { tileField, dress, chunkMesh, chunkTexture, sampler, surveyed, GN, KERB } from '../src/walk/build.js';
import { CELLS, PAGE, MARKS } from '../src/walk/ground/cells.js';
import { K, INK, GLYPH, LAY } from '../src/walk/ground/kinds.js';
import { works, BOX, FREE, OVER } from '../src/walk/ground/pieces.js';
import { trim, layOut, layOver } from '../src/walk/ground/lay.js';
import { crossings, islandsOf, outside, within, paintIslands } from '../src/walk/ground/islands.js';
import { dryRects } from '../src/walk/ground/shores.js';
import { GROUPS, groupOf, lying } from '../src/walk/ground/season.js';
import { litter, leavesOf, BIT, NAMES } from '../src/walk/ground/litter.js';
import { WALK, KERBS, zone, walkOf, kerbOf, crowdOf } from '../src/walk/ground/where.js';

const root = new URL('../public/data/map/', import.meta.url), open = (f) => { const b = readFileSync(new URL(f, root)); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) }, undefined, async (d) => (d.byteLength && new Uint8Array(d)[0] === 31 ? new Uint8Array(gunzipSync(Buffer.from(d))).slice().buffer : d)); };
const files = {}, tile = async (f, x, y) => { const d = await (files[f] ??= open(f)).getZxy(15, x, y); return d && new Uint8Array(d.data); };
async function make(tx, ty, low = false) { const sv = readSurvey(await tile('streets.pmtiles', tx, ty)), t = decodeTile(await tile('basemap.pmtiles', tx, ty), tx, ty), F = tileField(t, sv), bins = dress(t, F, () => false), listed = []; for (const q of sv.trees) listed.push(q.x + t.x0, q.y + t.y0, q.kind, q.dbh); return { t, F, bins, W: works(t, F, bins, { low }), listed, grown: [], solid: () => false }; }
const SQUARE = await make(9649, 12314), DUMBO = await make(9649, 12321), all = (T, k = 'box', n = BOX) => { const o = []; for (const w of T.W.values()) for (let i = 0; i < w[k].length; i += n) o.push(w[k].slice(i, i + n)); return o; };

test('the pictures lie inside their page and not on each other', () => {
  const by = {}; for (const [n, [p, x0, y0, x1, y1, l, w]] of Object.entries(CELLS)) { assert.ok(p >= PAGE.covers && p <= PAGE.trash && x0 >= 0 && y0 >= 0 && x1 <= 512 && y1 <= 512 && x1 > x0 && y1 > y0 && l > 0 && w > 0, n); for (const q of (by[p] ||= [])) assert.ok(x0 >= q[2] || x1 <= q[0] || y0 >= q[3] || y1 <= q[1], `${n} lies on ${q[4]}`); by[p].push([x0, y0, x1, y1, n]); }
  assert.equal(MARKS.length, GLYPH.spray - INK.glyph + 12); for (const m of MARKS) assert.ok(CELLS[m], m);
});
test('a piece is cut at the border of its block', () => {
  const sq = [0, 0, 4, 0, 4, 4, 0, 4], area = (p) => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return a / 2; };
  assert.equal(area(trim(sq, -1, -1, 9, 9)), 16); assert.equal(area(trim(sq, 1, 2, 9, 9)), 6); assert.equal(trim(sq, 5, 5, 9, 9).length, 0);
});
test('long lines go on over the borders of blocks', () => {
  const area = (p) => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return Math.abs(a / 2); }; let n = 0, over = 0;
  const has = new Map(), seen = new Map(); for (const [k, w] of SQUARE.W) for (let i = 0; i < w.box.length; i += BOX) { const q = w.box.slice(i, i + BOX); if (q[7] < K.paint || q[7] >= K.iron || q[14] !== 1) continue; const id = `${q[0].toFixed(3)},${q[1].toFixed(3)},${q[7]},${q[8]}`; if (!has.has(id)) { has.set(id, new Set()); seen.set(id, q); } has.get(id).add(k); }
  for (const [id, q] of seen) { const [x, y, c, s, hx, hy] = q, p = []; for (const [f, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(x + f * hx * c - g * hy * s, y + f * hx * s + g * hy * c); let parts = 0; n++;
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const r = trim(p, i * CS, j * CS, (i + 1) * CS, (j + 1) * CS); if (r.length < 6 || area(r) < 0.02) continue; parts++; assert.ok(has.get(id).has(j * CH + i), `a line at ${id} ends at the border of block ${i},${j}`); } if (parts > 1) over++; }
  assert.ok(n > 300 && over > 20, `${n} long marks, ${over} cross a border`);
});
test('kerbs have no gaps, not even beside a block that makes its own out of the grid', () => {
  const F = DUMBO.F, near = new Set(), key = (x, y) => Math.floor(x) * 4096 + Math.floor(y); let own = 0, n = 0; const miss = []; for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { if (!surveyed(F, i, j)) { own++; continue; }
    const m = chunkMesh(F, i, j); for (let q = 0; q < m.idx.length; q += 3) { if (m.kind[m.idx[q]] !== K.kerb) continue; for (let a = 0; a < 3; a++) { const u = m.idx[q + a] * 3, v = m.idx[q + ((a + 1) % 3)] * 3, dx = m.pos[v] - m.pos[u], dy = m.pos[v + 1] - m.pos[u + 1], s = Math.ceil(Math.hypot(dx, dy) / 0.5) || 1; for (let k = 0; k <= s; k++) near.add(key(m.pos[u] + (dx * k) / s + i * CS, m.pos[u + 1] + (dy * k) / s + j * CS)); } } }
  for (const run of F.geo.kerbs) for (let i = 1; i < run.length; i++) { const [ax, ay] = run[i - 1], [bx, by] = run[i], s = Math.ceil(Math.hypot(bx - ax, by - ay) / 2) || 1; for (let k = 0; k < s; k++) { const f = (k + 0.5) / s, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, ci = Math.floor(x / CS), cj = Math.floor(y / CS); if (ci < 0 || cj < 0 || ci >= CH || cj >= CH || !surveyed(F, ci, cj)) continue; n++; let ok = false; for (let v = -1; v <= 1 && !ok; v++) for (let u = -1; u <= 1 && !ok; u++) ok = near.has(key(x + u, y + v)); if (!ok) miss.push(`${x.toFixed(0)},${y.toFixed(0)}`); } }
  assert.ok(own > 0 && n > 3000, `${own} blocks out of the grid, ${n} points`); assert.equal(miss.length, 0, `${miss.length} points of kerb are missing: ${miss.slice(0, 6).join(' ')}`);
});
test('a pond takes only its own cells out of the ground of the city: no hole, nothing twice, kerbs and ramps stay', () => {
  const n = 12, cells = new Uint8Array(n * n); for (const [i, j] of [[4, 5], [5, 5], [5, 6], [9, 2]]) cells[j * n + i] = 1; const R = dryRects(cells, n), hit = new Uint8Array(n * n); for (const [a, b, c, d] of R) for (let j = b; j < d; j++) for (let i = a; i < c; i++) hit[j * n + i]++; assert.ok(R.length < 14, `${R.length} rectangles`); for (let k = 0; k < n * n; k++) assert.equal(hit[k], 1 - cells[k], `cell ${k}`);
  const F = DUMBO.F, TN = CH * GN + 1, shore = []; for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { let wet = 0; for (let v = 0; v <= GN; v++) for (let u = 0; u <= GN; u++) if (F.wet[(j * GN + v) * TN + i * GN + u] > 0) wet++; if (wet && surveyed(F, i, j)) shore.push([i, j]); } assert.ok(shore.length > 1, `${shore.length} blocks with water keep the outlines of the city`);
  for (const [i, j] of shore) { const m = chunkMesh(F, i, j), sum = new Map(); assert.equal(m.water, true); assert.ok(m.idx.every((v) => v < m.kind.length) && m.loc.length === m.kind.length * 2 && m.nor.length === m.kind.length * 4); // the area of the walk in cells without water: once, and nothing missing but the roadway
    for (let q = 0; q < m.idx.length; q += 3) { const [a, b, c] = [m.idx[q] * 3, m.idx[q + 1] * 3, m.idx[q + 2] * 3], k = m.kind[m.idx[q]]; if (k !== K.walk && k !== K.road) continue; const s = ((m.pos[b] - m.pos[a]) * (m.pos[c + 1] - m.pos[a + 1]) - (m.pos[b + 1] - m.pos[a + 1]) * (m.pos[c] - m.pos[a])) / 2; assert.ok(s > -1e-4, 'every piece looks up'); sum.set(k, (sum.get(k) || 0) + s); }
    let water = 0; for (let v = 0; v < GN; v++) for (let u = 0; u < GN; u++) { const q = (j * GN + v) * TN + i * GN + u; water += (F.wet[q] + F.wet[q + 1] + F.wet[q + TN] + F.wet[q + TN + 1]) / 4; } const dry = (GN * GN - water) * (CS / GN) ** 2, land = (sum.get(K.walk) || 0) + (sum.get(K.road) || 0); assert.ok(Math.abs(land - dry) < 0.03 * CS * CS, `${i},${j}: ${land.toFixed(0)} m² of ground, ${dry.toFixed(0)} m² are not water`); }
});
test('painted islands: bars and a line around, free crossings, no lanes across', () => {
  const ring = [Float64Array.from([10, 10, 50, 10, 50, 13, 10, 13])], isles = islandsOf({ polys: [{ kind: 2, rings: [{ p: ring[0] }] }, { kind: 0, rings: [{ p: ring[0] }] }] }); assert.equal(isles.length, 1); assert.deepEqual(crossings(ring, 0, 11, 1, 0), [10, 50]); assert.ok(within(isles, 30, 12) && !within(isles, 30, 14) && !within(isles, 9, 12));
  assert.equal(outside(isles, 30, 20, 1, 0, 60), null); assert.deepEqual(outside(isles, 30, 11, 1, 0, 60), [[-30, -20], [20, 30]]); assert.deepEqual(outside(isles, 30, 11, 1, 0, 8), []); assert.equal(outside(isles, 30, 13.3, 1, 0, 8), null); assert.deepEqual(outside(isles, 30, 13.3, 1, 0, 8, 0.5), []);
  const M = [], hash = (a, b, c = 0) => { const v = Math.sin(a * 1.3 + b * 7.7 + c * 3.1) * 999; return v - Math.floor(v); }; paintIslands(isles, [[30, 0, 30, 25]], 0, 0, (...m) => M.push(m), 0, 1, hash); const bars = M.filter((m) => m[5] === 0.3), rim = M.filter((m) => m[5] === 0.13); assert.ok(bars.length > 6 && bars.length < 30 && rim.length >= 6, `${bars.length} bars, ${rim.length} lines`);
  for (const [x, y, c, s, l] of M) for (const f of [-0.5, 0, 0.5]) { const u = x + c * l * f, v = y + s * l * f; assert.ok(u > 9.9 && u < 50.1 && v > 9.9 && v < 13.1, `${u} ${v} is outside`); assert.ok(Math.abs(u - 30) > 2.55, `${u} lies in the way of those who walk`); }
  assert.ok(M.every((m) => m[6] === 0)); outside(isles, 30, 11, 1, 0, 8, 0.5, true); M.length = 0; paintIslands(isles, [], 0, 0, (...m) => M.push(m), 0, 1, hash); assert.ok(M.length > 12 && M.every((m) => m[6] === 1), 'yellow between the two directions'); const real = islandsOf(SQUARE.F.sv); assert.ok(real.length > 20); assert.ok(!SQUARE.F.geo || !chunkMesh(SQUARE.F, 3, 3).kind.includes(K.hatch), 'no asphalt of its own');
});
test('cuts, covers and paint lie on the road, sprayed marks of the walk on the walk', () => {
  for (const T of [SQUARE, DUMBO]) { const at = sampler(T.F.road), L = all(T); let off = 0, n = 0; assert.ok(L.length > 1500, `${L.length} pieces`);
    for (const [x, y, c, s, hx, hy, m, k, lv, z, , , seed, base] of L) { assert.ok(Math.abs(Math.hypot(c, s) - 1) < 1e-6 && hx > 0 && hy > 0 && m >= 0 && seed >= 0 && seed < 256 && base >= 0 && base <= 255 && lv >= 0 && lv < 128); if (x < 0 || y < 0 || x > SIZE || y > SIZE) continue; const walk = (lv & 15) > 7; assert.equal(walk, z >= KERB); n++; if (walk ? at(x, y) < -0.1 : at(x, y) > 0.3) off++; }
    assert.ok(off <= n * 0.01, `${off} of ${n} in the wrong place`); for (const b of T.bins.values()) assert.equal(b.paint.length, 0, 'the paint was taken over'); }
});
test('every tale of a street is told: trenches, seams, covers, plates, sprays, crossings', () => {
  const n = new Map(); for (const q of all(SQUARE)) n.set(q[7], (n.get(q[7]) || 0) + 1); const has = (k, least) => assert.ok((n.get(k) || 0) >= least, `kind ${k}: ${n.get(k)}`);
  has(K.patch, 200); has(K.paint + INK.white, 800); has(K.paint + INK.green, 10); has(K.iron, 60); has(K.iron + 1, 60); has(K.plate, 1); has(K.slab, 3); let spray = 0; for (const [k, v] of n) if (k >= K.paint + GLYPH.spray && k < K.iron) spray += v; assert.ok(spray > 40, `${spray} sprayed marks`);
  const f = all(SQUARE, 'free', FREE); assert.ok(f.some((q) => q[12] === K.tar) && f.some((q) => q[12] === K.crack)); assert.ok(all(SQUARE, 'over', OVER).length > 500);
});
test('granite blocks have no trenches and no lines; Dumbo has its smooth way and its rails', () => {
  const E = DUMBO.F.net.edges.filter((e) => e.look?.stone && e.look.z === 'dumbo'), f = all(DUMBO, 'free', FREE); assert.ok(E.length > 10); assert.ok(f.some((q) => q[12] === K.strip) && f.some((q) => q[12] === K.rail));
  for (const e of E) { const n = e.pts.length, x = (e.pts[0] + e.pts[2]) / 2, y = (e.pts[1] + e.pts[3]) / 2, L = Math.hypot(e.pts[2] - e.pts[0], e.pts[3] - e.pts[1]); if (n !== 4 || L < 40) continue; for (const q of all(DUMBO)) if (Math.hypot(q[0] - x, q[1] - y) < 9) assert.ok(q[7] !== K.crack && !(q[7] === K.paint + INK.yellow), `kind ${q[7]} on ${e.name}`); }
});
test('the same street has the same past, a phone gets less of it', async () => {
  const again = await make(9649, 12314), low = await make(9649, 12314, true); for (const [k, w] of SQUARE.W) assert.deepEqual(again.W.get(k), w); assert.equal(all(low, 'over', OVER).length, 0); assert.ok(all(low).length <= all(SQUARE).length);
});
test('the joined mesh: bare ground whole, every corner known, far, middle and near one after the other', () => {
  let tris = 0; for (const [i, j] of [[2, 3], [3, 3], [4, 4]]) { const X = i * CS, Y = j * CS, bare = chunkMesh(SQUARE.F, i, j), nb = bare.idx.length, W = { ...SQUARE.W.get(j * CH + i) }; W.bits = litter(SQUARE, [], SQUARE.bins.get(j * CH + i), { X, Y, lie: 0.6 }); const M = layOut(bare, W, X, Y, () => KERBS.granite), n = M.pos.length / 3, [far, mid, near, start, count] = M.cuts;
    assert.ok(start + count === far && far <= mid && mid <= near && near === M.idx.length && count === nb); for (const [k, s] of [['nor', 4], ['kind', 1], ['loc', 2], ['tag', 4], ['ext', 4]]) assert.equal(M[k].length, n * s, k); for (const v of M.idx) assert.ok(v < n); for (const v of M.pos) assert.ok(Number.isFinite(v));
    for (let k = start; k < start + count; k++) assert.ok(M.kind[M.idx[k]] < K.patch); for (let k = mid; k < near; k++) assert.ok(M.kind[M.idx[k]] >= K.litter); tris += near / 3;
    for (let v = 0; v < bare.kind.length; v++) if (bare.kind[v] === K.pad) { assert.ok([1, 2, 3].every((q) => M.kind[v + q] === K.pad && M.tag[(v + q) * 4 + 1] === M.tag[v * 4 + 1]), 'a plate has one colour'); v += 3; }
    // what lies on top comes first, so that nothing below it is worked out
    let last = 999; for (let k = 0; k < start; k += 3) { const v = M.tag[M.idx[k] * 4]; assert.ok(v <= last); last = v; } const o = layOver(W, X, Y); if (o) for (const v of o.idx) assert.ok(v < o.pos.length / 3); }
  assert.ok(tris < 15000, `${tris} triangles in three blocks`);
});
test('each storm inlet has its grate in the gutter, and its iron mouth looks at the road', () => {
  const at = sampler(SQUARE.F.road), G = CELLS.grate, grates = all(SQUARE).filter((q) => q[7] === K.iron + 1 && q[15] === G[1] / 512 && q[16] === G[2] / 512 && q[17] === G[3] / 512), mouths = all(SQUARE, 'free', FREE).filter((q) => q[12] === K.mouth), heads = all(SQUARE).filter((q) => q[7] === K.mouth); let n = 0;
  for (const b of SQUARE.bins.values()) { assert.equal(b.drains.length, 0, 'no second model of it'); for (let i = 0; i < (b.inlets?.length || 0); i += 4) { n++; assert.ok(grates.some((q) => Math.hypot(q[0] - b.inlets[i], q[1] - b.inlets[i + 1]) < 1.2), `inlet ${b.inlets.slice(i, i + 2)}`); } }
  assert.ok(n > 30 && mouths.length > n * 0.4 && mouths.length === heads.length, `${n} inlets, ${grates.length} grates, ${mouths.length} mouths`);
  for (const q of mouths) { const mx = (q[0] + q[4]) / 2, my = (q[1] + q[5]) / 2, dx = q[4] - q[0], dy = q[5] - q[1], l = Math.hypot(dx, dy); assert.ok(at(mx + (dy / l) * 0.8, my - (dx / l) * 0.8) < -0.3 && at(mx - (dy / l) * 0.8, my + (dx / l) * 0.8) > 0.3, `mouth at ${mx}, ${my}`); assert.ok(q[14] > 0.1 && q[15] === 0); }
  const M = layOut({ pos: new Float32Array(0), nor: new Int8Array(0), kind: new Uint8Array(0), loc: new Float32Array(0), idx: new Uint16Array(0) }, { free: mouths[0] }, 0, 0, () => 0), a = [M.nor[0], M.nor[1], M.nor[2]], q = mouths[0], l = Math.hypot(q[4] - q[0], q[5] - q[1]); assert.ok(Math.abs(Math.hypot(...a) - 127) < 3 && a[0] * (q[5] - q[1]) / l - a[1] * (q[4] - q[0]) / l > 100, `normal ${a}`);
});
test('the picture of the state: water stands along the kerb, not in the middle; the walk is of a known kind', () => {
  const N = GN + 1, { side } = chunkTexture(SQUARE.F, 3, 3), F = SQUARE.F, at = sampler(F.road); assert.equal(side.length, N * N * 12); let g = 0, gn = 0, m = 0, mn = 0; for (let q = 0; q < N * N; q++) { const x = 3 * CS + ((q % N) * CS) / GN, y = 3 * CS + (Math.floor(q / N) * CS) / GN, d = at(x, y), low = side[N * N * 8 + q * 4]; if (d < -0.1 && d > -0.8) { g += low; gn++; } else if (d < -4) { m += low; mn++; } if (d > 1) assert.ok(Math.round(side[N * N * 4 + q * 4 + 2] / 32) <= WALK.hex); }
  assert.ok(gn > 50 && mn > 200 && g / gn > m / mn + 12, `${g / gn} at the kerb, ${m / mn} in the middle`);
});
test('lanes are counted across the street without a step from point to point', () => {
  const N = GN + 1, step = CS / GN; let n = 0, bad = 0; for (const T of [SQUARE, DUMBO]) for (const [i, j] of [[2, 3], [3, 3], [5, 4]]) { const { side } = chunkTexture(T.F, i, j), A = N * N * 4, at = sampler(T.F.road);
    for (let y = 0; y < N; y++) for (let x = 0; x + 1 < N; x++) { const p = y * N + x, q = p + 1; if (at(i * CS + x * step, j * CS + y * step) > -1.5 || at(i * CS + (x + 1) * step, j * CS + y * step) > -1.5 || side[p * 4 + 2] > 40 || side[p * 4] !== side[q * 4] || side[A + p * 4 + 1] !== side[A + q * 4 + 1]) continue;
      const w = side[A + p * 4 + 1] / 50, run = (k) => side[A + k * 4] / 256 + (side[A + k * 4 + 3] >> 4), th = (side[p * 4] / 256) * Math.PI, want = (-Math.sin(th) * step) / w; assert.ok((side[A + p * 4 + 3] & 15) > 0); n++; if (Math.abs(run(q) - run(p) - want) > 0.06) bad++; } }
  assert.ok(n > 3000 && bad < n * 0.02, `${bad} steps at ${n} points`);
});
test('leaves follow the trees and the month, butts follow the people', () => {
  const on = (d) => GROUPS.map((g) => lying(g, d)); assert.ok(on(324).every((v, i) => i === 3 || v > 0.35), `${on(324)}`); assert.ok(on(182).every((v) => v < 0.12) && on(110).every((v) => v < 0.2)); assert.ok(on(300)[0] > on(300)[2], 'locusts are early, planes late'); assert.equal(groupOf(5), 4); assert.deepEqual(leavesOf(5), ['ginkgo1', 'ginkgo2']); assert.equal(leavesOf(26).length, 0);
  const T = SQUARE, at = sampler(T.F.road), sum = (lie) => { let n = 0, leaf = 0; for (let j = 1; j < 6; j++) for (let i = 1; i < 6; i++) { const L = litter(T, [], T.bins.get(j * CH + i), { X: i * CS, Y: j * CS, lie }); assert.equal(L.length % BIT, 0); for (let k = 0; k < L.length; k += BIT) { const [x, y, z, , size, no] = L.slice(k, k + BIT), d = at(x, y); assert.ok(x >= i * CS && x < (i + 1) * CS && y >= j * CS && y < (j + 1) * CS && size > 0.3 && size < 1.6 && NAMES[no]); assert.equal(z, d > 0 ? KERB : 0); n++; if (CELLS[NAMES[no]][0] === PAGE.leaves) leaf++; } } return [n, leaf]; };
  const nov = sum(1), jul = sum(0.07); assert.ok(nov[1] > 4 * jul[1] && nov[1] > 100, `${nov} and ${jul}`); assert.ok(jul[0] - jul[1] > 300); assert.deepEqual(litter(T, [], undefined, { X: CS, Y: CS, lie: 1 }), litter(T, [], undefined, { X: CS, Y: CS, lie: 1 })); assert.ok(litter(T, [], undefined, { X: CS, Y: CS, lie: 1, low: true }).length <= 260 * BIT);
});
test('the districts: dark concrete in Midtown, granite kerbs downtown, plain flags elsewhere', () => {
  const at = (lng, lat) => toLocal(lng, lat); assert.equal(zone(...at(-73.9857, 40.7580)), 'midtown'); assert.equal(zone(...at(-73.9990, 40.7230)), 'soho'); assert.equal(zone(...at(-73.9893, 40.7033)), 'dumbo'); assert.equal(zone(...at(-73.8843, 40.7476)), '');
  for (const z of ['', 'midtown', 'soho', 'fidi', 'tribeca', 'dumbo', 'old']) for (let r = 0; r < 1; r += 0.09) for (let q = 0; q < 1; q += 0.09) { const w = walkOf(z, '5th Avenue', 3, r, q); assert.ok(w >= 0 && w <= WALK.hex && Number.isInteger(w)); assert.ok(kerbOf(z, 2, q) <= KERBS.plain); }
  assert.equal(walkOf('midtown', '5th Avenue', 3, 0.9, 0.2), WALK.dark); assert.equal(kerbOf('dumbo', 1, 0.9), KERBS.granite); assert.ok(crowdOf('midtown', 3, 0, 0) > crowdOf('', 1, 0, 0)); assert.ok(LAY.loose * 16 + 15 < 128);
});
test('details reach by the short side of a pixel, the coarse read of the asphalt only where the fine one has gone; phones read no more than before', async () => {
  const { BODY } = await import('../src/walk/ground/glsl.js'), high = BODY(false), low = BODY(true), reads = (s) => s.match(/texture(Grad|Lod)?\(/g).length;
  assert.match(high, /pxP=max\(pn,px\*\.25\)/); assert.match(high, /pxF=max\(pn,px\*\.5\)/); assert.match(low, /pxP=px/); assert.match(low, /pxF=px/); // a quarter for pictures, which the card filters, a half for formulas
  assert.equal(reads(high) - reads(low), 1, 'one read more, and not on phones'); assert.match(high, /if\(cs>\.01\)\{ float q=textureGrad/); assert.doesNotMatch(low, /float cs=/);
});
