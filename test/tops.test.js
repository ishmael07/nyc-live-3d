// The crowns and great fronts of famous houses (skin/tops.js), put on a plain block by hand, so that nothing has to be baked first.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { row } from './fixtures/forms.mjs';
const { KNOWN, GRIDS, amend, gridOf, lean, leanAt } = await import('../src/walk/city/skin/known.js');
const { TOPS, FRONTS, plainTops, arch } = await import('../src/walk/city/skin/tops.js');
const { buildChunk } = await import('../src/walk/city/chunk.js');
const { plan } = await import('../src/walk/city/walls.js');
const { DIM, TYPES, layout } = await import('../src/walk/city/grammar.js');

const finite = (a) => { for (const x of a) if (!Number.isFinite(x)) return false; return true; }, crowned = Object.entries(KNOWN).filter(([, k]) => k.top || k.front);
/** A block of 44 x 40 m that stands free on a corner of Manhattan, its front turned to 119 degrees, as high as the survey found the house (400 m; what is too much is cut). */
function block(bin, H = 400) { const [b] = row('BANK'), t = (29 * Math.PI) / 180, c = Math.cos(t), s = -Math.sin(t), X = 55, Y = 45, P = [[-22, -20], [22, -20], [22, 20], [-22, 20]], spin = P.flatMap(([x, y]) => { const u = -y, v = x; return [X + u * c - v * s, Y + u * s + v * c]; }); return amend({ ...b, bin, type: TYPES.indexOf('SET'), H, floors: 40, use: 1, wall: 13, trim: 13, two: 0, split: 0, front: 0, rings: [Float64Array.from(spin)], kinds: [3, 3, 3, 3], lows: [0, 0, 0, 0], solid: { ang: Math.atan2(spin[3] - spin[1], spin[2] - spin[0]), parapet: 0.9, tiers: [], wings: [], objects: [] } }); }
const many = (f) => f.mesh.parts.map((v) => v / 3);

test('every crown and every front that a famous house asks for exists, with measures that make sense', () => {
  assert.ok(crowned.length > 45); for (const [bin, k] of crowned) { for (const [kind, o] of k.top || []) { assert.ok(TOPS[kind], `${bin}: ${kind}`); assert.ok(o.h > 1 && o.h < 140, `${bin}: ${o.h}`); } for (const [kind, o] of k.front || []) { assert.ok(FRONTS[kind], `${bin}: ${kind}`); assert.ok(o.all || o.faces || o.face >= 0 && o.face < 360, bin); } if (k.steps) k.steps.reduce((a, [z]) => (assert.ok(z > a, `${bin}: steps go up`), z), 0); }
});
test('they are built near and far without a hole in the numbers, and cost little', () => {
  for (const [bin] of crowned) for (const low of [false, true]) { const b = block(+bin), f = buildChunk([b], { low }), g = buildChunk([{ ...b, crown: null }], { low }), n = buildChunk([b], { near: true, low }); assert.ok(finite(f.mesh.pos) && finite(f.box) && finite(n.mesh.pos), bin); for (const i of f.mesh.idx) assert.ok(i < f.mesh.n); const a = many(f), c = many(g); assert.ok(a[1] - c[1] < 1500 && a[0] - c[0] < 1000, `${bin}: ${a[1] - c[1]} triangles near, ${a[0] - c[0]} always`); if (!KNOWN[bin].front || KNOWN[bin].top) assert.ok(a[1] > c[1], bin); }
});
test('the whole house is as high as it is written: 40 Wall, 70 Pine, Via 57 West, the Times, 4 Times Square, Metropolitan Life', () => {
  for (const [bin, H] of [[1001018, 283], [1001007, 290], [1089709, 142], [1087186, 319], [1085682, 341], [1016741, 213]]) { const f = buildChunk([block(bin)], {}); assert.ok(Math.abs(f.tall - H) < 4, `${bin}: ${f.tall} m instead of ${H}`); }
});
test('the front with the columns or the arches is the one that looks where it should', () => {
  for (const [bin, k] of crowned) for (const [kind, o] of k.front || []) { if (o.all || o.nth) continue; const w = block(+bin), b = { ...w, lean: null, crown: { front: w.crown.front } } /* upright: a leaning wall would hide what stands before it, and so would a crown that has its own place in the city */, A = buildChunk([b], {}).mesh, B = buildChunk([{ ...b, crown: null }], {}).mesh, t = ((29 + 90 * Math.round(((o.faces || [o.face])[0] - 29) / 90)) * Math.PI) / 180 /* the side of the block that comes nearest */; let far = -1e9, was = -1e9; for (const [M, put] of [[A, (v) => (far = Math.max(far, v))], [B, (v) => (was = Math.max(was, v))]]) for (let i = 0; i < M.n; i++) if (M.pos[i * 4 + 2] < Math.min(60, (o.y1 || 60) + 1) * 50 /* up to the head of the columns: a cornice far above them reaches further out than flat ones */) put((M.pos[i * 4] * Math.sin(t) + M.pos[i * 4 + 1] * Math.cos(t)) / 50); assert.ok(far > was + 0.1, `${bin} ${kind}: ${far} before ${was}`); }
});
test('the plain bodies for the city far away reach as high as the crown but for its mast', () => {
  for (const [bin, k] of crowned) { if (!k.top || k.top.some(([, o]) => o.wide) || k.top.every(([kind]) => kind === 'hung')) continue; /* a bridge or a terrace hangs at the side of a house, it is not its crown */ const b = block(+bin); b.ox = b.oy = 0; const h = plan(b, 0, 0, 46), P = plainTops(h), tall = buildChunk([b], {}).tall; assert.ok(P.length, bin); for (const p of P) { assert.ok(finite(p.ring) && p.z1 > p.z0 && p.ring.length >= 8 && /^(pyramid|dome|block)$/.test(p.kind), `${bin} ${p.kind}`); } const z = Math.max(...P.map((p) => p.z1)), mast = k.top.reduce((a, [kind, o]) => a + (kind === 'spire' ? o.h : 0) + (o.tip || 0) + (kind === 'slant' ? o.h : 0) + (o.lamp || 0) * 2.2, 0); assert.ok(z > h.H && z < tall + 14 && z > tall - mast - 9, `${bin}: ${z} of ${tall}`); }
});
test('glass fronts by their years, one copy for equal houses, and nothing else changed', () => {
  const A = DIM.GLS, of = (year, type = 'GLS') => gridOf({ type: TYPES.indexOf(type), year }, DIM[type]); assert.equal(GRIDS.length, 3); assert.equal(of(0), A); assert.equal(of(1990, 'INT'), DIM.INT); assert.equal(of(1962), of(1984)); assert.equal(new Set([of(1962), of(1995), of(2016)]).size, 3); assert.ok(of(1962).curtain.span > of(1995).curtain.span && of(1995).curtain.span > of(2016).curtain.span); for (const y of [1962, 1995, 2016]) { const c = of(y); assert.equal(c.t, A.t); assert.ok(c.curtain.span < c.t); }
  const a = arch(1, 5, 0, 9), p = arch(1, 5, 0, 9, true); for (const o of [a, p]) { const y = o.filter((_, i) => i & 1), x = o.filter((_, i) => !(i & 1)); assert.ok(Math.abs(Math.max(...y) - 9) < 0.01 && Math.min(...x) >= 1 - 1e-9 && Math.max(...x) <= 5 + 1e-9); }
});
/** Metres of upright wall that look along (nx, ny) at one height. */
const wide = (M, nx, ny, z) => { let s = 0; const P = M.pos, v = (i, k) => P[i * 4 + k] / 50; for (let q = 0; q < M.idx.length; q += 3) { const t = [0, 1, 2].map((k) => M.idx[q + k]); if ((M.nor[t[0] * 4] * nx + M.nor[t[0] * 4 + 1] * ny) / 127 < 0.99) continue; const at = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], u = v(a, 2) - z, w = v(b, 2) - z; if (u * w < 0) at.push([0, 1].map((e) => v(a, e) + ((v(b, e) - v(a, e)) * u) / (u - w))); } if (at.length === 2) s += Math.hypot(at[0][0] - at[1][0], at[0][1] - at[1][1]); } return s; };
test('a higher level whose side goes on beyond the wall under it has no hole there (One57 stood open for 190 m)', () => {
  const b = block(1, 30), r = b.rings[0], mid = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; b.rings = [Float64Array.from([r[0], r[1], ...mid, ...r.slice(2)])]; b.kinds = [3, 2, 3, 3, 3]; b.lows = [0, 12, 0, 0, 0]; const c = Math.cos(b.solid.ang), s = Math.sin(b.solid.ang), pts = Array.from(r).flatMap((_, i) => (i % 2 ? [] : [[(r[i] - r[0]) * c + (r[i + 1] - r[1]) * s, (r[i + 1] - r[1]) * c - (r[i] - r[0]) * s]])).flat();
  b.solid.tiers = [{ dz: 50, parapet: 0.9, polys: [[{ pts: Float64Array.from(pts), on: [0, 2, 3, 4] }]] }]; const L = Math.hypot(r[2] - r[0], r[3] - r[1]), M = buildChunk([b], {}).mesh, a = wide(M, (r[3] - r[1]) / L, -(r[2] - r[0]) / L, 60.3); assert.ok(Math.abs(a - L) < 0.3, `${a} of ${L} m`);
});
test('round-headed windows stand in one row of a civic house, not on every floor, and where known.js wants them', () => {
  const rows = (o) => new Set(layout({ type: 'CIV', L: 30, H: 60, floors: 12, t: 4.4, g: 5.4, up: 0, seed: 0, main: true, front: 'street', ...o }).parts.filter((p) => p.p === 'arch' && p.w < 1.8).map((p) => Math.round(p.y))).size; let most = 0; for (let i = 0; i < 40; i++) most = Math.max(most, rows({ seed: i })); assert.equal(most, 1); assert.equal(rows({ round: [] }), 0); assert.equal(rows({ round: [1, 3] }), 2);
});
const box = (M, k, z0, z1) => { let a = 1e9, b = -1e9; for (let i = 0; i < M.n; i++) { const z = M.pos[i * 4 + 2] / 50; if (z < z0 || z > z1) continue; const v = M.pos[i * 4 + k] / 50; a = Math.min(a, v); b = Math.max(b, v); } return [a, b]; };
test('the two towers of the Copper bend at a third of their height and stand straight again at the top, near and far alike', () => {
  const b = block(1, 154); b.solid.tiers = []; b.H = 154; b.lean = { lean: [[0, 0], [87, 4.6], [154, 0.6]], toward: 119 }; const d = leanAt(b.lean, 87), t = (119 * Math.PI) / 180; assert.ok(Math.abs(d[0] - 4.6 * Math.sin(t)) < 1e-9 && Math.abs(d[1] - 4.6 * Math.cos(t)) < 1e-9); assert.deepEqual(leanAt(b.lean, 0).map((v) => v + 0), [0, 0]); assert.ok(Math.abs(Math.hypot(...leanAt(b.lean, 400)) - 0.6) < 1e-9);
  const M = buildChunk([b], {}).mesh, S = buildChunk([{ ...b, lean: null }], {}).mesh, up = (Q) => box(Q, 0, 150, 200)[1], at = 0.6 * Math.sin(t); assert.ok(Math.abs(up(M) - up(S) - at) < 0.05, `${up(M) - up(S)} instead of ${at}`); assert.ok(Math.abs(box(M, 0, -1, 0.5)[1] - box(S, 0, -1, 0.5)[1]) < 0.05);
  for (const bin of [1089237, 1090718]) { const { lean: l, steps } = KNOWN[bin]; assert.ok(steps.some(([z]) => z === l[1][0]), 'a level ends where the house bends'); }
});
test('the gable of 550 Madison is open in the middle and closed at its sides', () => {
  const M = buildChunk([block(1035769)], {}).mesh, z = [], c = [55, 45], t = (29 * Math.PI) / 180; for (let i = 0; i < M.n; i++) { const x = M.pos[i * 4] / 50 - c[0], y = M.pos[i * 4 + 1] / 50 - c[1], h = M.pos[i * 4 + 2] / 50; if (h > 186) z.push([Math.abs(x * Math.sin(t) + y * Math.cos(t)), h]); } const top = Math.max(...z.map((p) => p[1])); assert.ok(top > 194 && top < 199, `${top}`); assert.ok(z.filter((p) => p[0] < 1.5).every((p) => p[1] < top - 5), 'the notch'); assert.ok(z.some((p) => p[0] < 6 && p[1] > top - 0.1), 'its two horns');
});
test('the box of a house holds what hangs on it: the bridge of the Copper would vanish at the edge of the picture', () => {
  for (const [bin] of crowned) { const f = buildChunk([block(+bin)], {}), [cx, cy, hx, hy] = f.box, X = box(f.mesh, 0, -9, 999), Y = box(f.mesh, 1, -9, 999); assert.ok(X[0] > cx - hx - 0.1 && X[1] < cx + hx + 0.1 && Y[0] > cy - hy - 0.1 && Y[1] < cy + hy + 0.1, bin); }
});
test('openings that known.js cuts into a wall lie inside the real wall: one that reached over the edge tore the front of Citigroup Center', () => {
  const sides = { 1036474: { 209: 46.3, 299: 42.2 }, 1035769: { 119: 61.6 } }; for (const [bin, L] of Object.entries(sides)) for (const [, o] of KNOWN[bin].front) for (const [x, w] of o.gates) assert.ok(L[o.face] * x - w / 2 > 0.1 && L[o.face] * x + w / 2 < L[o.face] - 0.1, `${bin} ${o.face}: ${x}`);
});
test('the picture from afar knows the dark of an opening: it took the wall for it, and the recess of Citigroup Center was a blank sheet of metal', () => {
  const src = fs.readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'), far = src.slice(src.indexOf('const FAR_FS'), src.indexOf('const NEAR_FS')); assert.match(far, /slot==8\) s=Surf\(vec3\(\.0/);
});
test('a house with measures of its own keeps them to itself, and a wall drawn inwards makes room for the columns only there', () => {
  const own = Object.entries(KNOWN).filter(([, k]) => k.dim); assert.ok(own.length > 15); const names = new Set(own.map(([, k]) => k.type)); assert.equal(names.size, own.length);
  for (const [bin, k] of own) { const D = DIM[k.type]; assert.ok(D && TYPES.includes(k.type), bin); assert.ok(D.t > 3 && D.t < 13 && D.win.h < D.t && D.win.w < D.bay && D.win.w <= 5.1 && D.win.h <= 5.1, bin); assert.ok(k.c.length === 3 && [...k.c, k.cc || k.c[0]].every((c) => /^#[0-9a-f]{6}$/.test(c)), `${bin}: ${k.c} ${k.cc}`); }
  const area = (r) => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(a / 2); };
  let n = 0; for (const [bin, k] of Object.entries(KNOWN)) if (k.inset) { const b = block(+bin), A = area(b.rings[0]), P = 44 * 40, most = k.inset.reduce((a, [, d, all]) => a + d * 44 * (all ? 2 : 1), 0); assert.ok(finite(b.rings[0]) && A <= P + 1e-6 && A > P - most * 2 - 1, `${bin}: ${A} of ${P}`); assert.equal(b.rings[0].length, 8, bin); n++; } assert.ok(n > 2);
});
test('a step of a round tower that the survey left low goes up with its neighbours, a real slot between two houses stays', () => {
  const round = (n, r) => Array.from({ length: n }, (_, i) => [60 + r * Math.cos((i / n) * 2 * Math.PI), 50 + r * Math.sin((i / n) * 2 * Math.PI)]), house = (P, low) => { const b = block(1), n = P.length, on = P.map((_, i) => (low.includes(i) ? -1 : i)); return { ...b, bin: 1, H: 8, crown: null, rings: [Float64Array.from(P.flat())], kinds: P.map(() => 3), lows: P.map(() => 0), solid: { ang: 0, parapet: 0, wings: [], objects: [], tiers: [{ dz: 20, parapet: 0, polys: [[{ pts: Float64Array.from(P.flatMap(([x, y]) => [x - P[0][0], y - P[0][1]])), on }]] }] } }; };
  const tops = (b) => plan(b, 0, 0, 46).walls.map((w) => w.top); assert.ok(tops(house(round(24, 5), [3, 11])).every((z) => z > 27)); const slot = [[40, 40], [50, 40], [50, 46], [51.5, 46], [51.5, 40], [62, 40], [62, 60], [40, 60]]; assert.ok(tops(house(slot, [2])).some((z) => z < 9));
});
test('what the survey put on a wall that is drawn inwards goes back with it: no roof stays over the columns to darken the ground there', () => {
  const b0 = block(1), r = b0.rings[0], a = b0.solid.ang, c = Math.cos(a), s = Math.sin(a), pts = Float64Array.from(r.length === 8 ? [0, 2, 4, 6].flatMap((i) => { const x = r[i] - r[0], y = r[i + 1] - r[1]; return [x * c + y * s, y * c - x * s]; }) : []);
  const b = amend({ ...b0, bin: 1084820, H: 8, rings: [r.slice()], solid: { ...b0.solid, tiers: [{ dz: 12, parapet: 0, polys: [[{ pts, on: [0, 1, 2, 3] }]] }] } }), q = b.solid.tiers[0].polys[0][0].pts, f = b.rings[0]; assert.ok(Math.hypot(f[2] - r[2], f[3] - r[3]) > 3 || Math.hypot(f[0] - r[0], f[1] - r[1]) > 3, 'the wall was moved');
  for (let i = 0; i < 8; i += 2) { const x = r[0] + q[i] * c - q[i + 1] * s, y = r[1] + q[i] * s + q[i + 1] * c; assert.ok(Math.hypot(x - f[i], y - f[i + 1]) < 0.02, `corner ${i / 2}: ${x - f[i]} ${y - f[i + 1]}`); }
});
test('every side of a house turns its front outwards: the chimney of the Domino Refinery and the domes of the Ansonia were lit from within', () => {
  for (const [bin] of crowned) { const M = buildChunk([block(+bin)], {}).mesh, P = M.pos, v = (i, k) => P[i * 4 + k] / 50; let bad = 0; for (let q = 0; q < M.idx.length; q += 3) { const [a, b, c] = [0, 1, 2].map((k) => M.idx[q + k]), e = [0, 1, 2].map((k) => v(b, k) - v(a, k)), f = [0, 1, 2].map((k) => v(c, k) - v(a, k)), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (n[0] * M.nor[a * 4] + n[1] * M.nor[a * 4 + 1] + n[2] * M.nor[a * 4 + 2] < 0) bad += Math.hypot(...n) / 2; } assert.ok(bad < 5, `${bin}: ${bad} m2`); }
});
test('a known tower has windows up to its last real level, not only as high as the storeys of the record: the Eldorado had two blank towers', () => {
  const b0 = block(1, 55), up = (bin, dz, tall = true) => { const b = amend({ ...b0, bin, type: bin === 1001231 ? TYPES.indexOf('CHU') : b0.type, H: 55, floors: 15, rings: [b0.rings[0].slice()], solid: { ...b0.solid, tiers: dz.map((z) => ({ ...b0.solid.tiers[0], polys: [], dz: z })) } }); b.tall &&= tall; const { n, t, g, up } = plan(b, 0, 0, 46).st; return up + g + (n - 1) * t; };
  assert.ok(up(1000815, [45, 40]) > 135, `${up(1000815, [45, 40])}`); assert.ok(up(1000815, [45, 5]) < 101, 'the engine house on the roof stays blank'); assert.ok(up(1, [45, 40]) < 60, 'other houses as before'); assert.ok(up(1001231, [45, 40]) === up(1001231, [45, 40], false), 'no storeys in the steeple of St. Paul');
});
test('the end wall of a roof begins where the wall below it ends: under the vault of the Kingsbridge Armory one looked through the house', () => {
  const b = block(1, 20); b.crown = null; b.H = 12; const s = b.solid; b.solid = { ...s, tiers: [{ dz: 6, parapet: 0, polys: [] }], objects: [], wings: [] }; const r = b.rings[0], c = Math.cos(s.ang), n = Math.sin(s.ang), T = (i) => { const x = r[i] - r[0], y = r[i + 1] - r[1]; return [x * c + y * n, y * c - x * n]; }, q = [0, 2, 4, 6].map(T), X = q.map((p) => p[0]), Y = q.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), m = (x0 + x1) / 2;
  b.solid.wings = [{ box: [x0, y0, x1, y1], eave: 20, planes: [[0.3, 0, 20 - 0.3 * x0], [-0.3, 0, 20 + 0.3 * x1]] }]; const M = buildChunk([b], {}).mesh; assert.ok(m > x0); for (const k of [1, -1]) assert.ok(wide(M, -n * k, c * k, 15) > (x1 - x0) * 0.95, `${wide(M, -n * k, c * k, 15)} of ${x1 - x0} m`);
});
test('no uprights of the glass front stand in the dark hall of a house: near by, 550 Madison had bars in its arch, Citigroup in its open foot', () => {
  for (const bin of [1035769, 1036474]) for (const [, o] of KNOWN[bin].front) { const a = (o.face * Math.PI) / 180, I = buildChunk([block(bin)], { near: true }).inst; let low = 0, high = 0; for (let i = 0; i < I.length; i += 16) if (I[i + 5] * Math.sin(a) - I[i + 4] * Math.cos(a) > 0.99) { if (I[i + 2] > 6 && I[i + 2] < o.h - 0.01) low++; else if (I[i + 2] >= o.h - 0.01) high++; } assert.equal(low, 0, `${bin}: ${low} uprights below ${o.h} m on ${o.face}`); assert.ok(high > 5, `${bin}: ${high} above it`); }
});
const { relief } = await import('../src/walk/city/relief.js');
test('a great house of cut stone is of it on all sides, not of render or brick beside its columns: the Custom House, Farley, Low Library, the Brooklyn Museum', () => {
  for (const bin of [1000042, 1084820, 1084472, 3029667, 2002869, 1001394]) { const f = buildChunk([block(bin)], {}), W = new Uint32Array(32); W.set(new Uint32Array(f.bld.buffer, f.bld.byteOffset, 24)); W[16] = (W[16] & 0xffffff) | (1 << 24); relief(W, 0, KNOWN[bin]); assert.equal(W[1] >>> 24, 5, `${bin}: blocks of stone`); assert.deepEqual([W[16] >>> 24, W[17] >>> 24, W[16] & 0xffffff], [2, 5, W[0] & 0xffffff], `${bin}: the sides`); }
});
/** The highest point of a mesh above a place of the plan, looked for among its corners. */
const near = (M, x, y, r) => { let z = -1; for (let i = 0; i < M.n; i++) if (Math.hypot(M.pos[i * 4] / 50 - x, M.pos[i * 4 + 1] / 50 - y) < r) z = Math.max(z, M.pos[i * 4 + 2] / 50); return z; };
test('30 and 10 Hudson Yards are cut off aslant: one corner stands far above the others, and the side of the higher one comes in without a step', () => {
  for (const [bin, H, low] of [[1088961, 387, 40], [1089323, 268, 25]]) { const b = { ...block(bin), ox: 150, oy: 500 }, M = buildChunk([b], {}).mesh, [, o] = KNOWN[bin].top.find(([k]) => k === 'wedge'), Z = o.down.map((_, i) => near(M, o.xy[i * 2] - 150, o.xy[i * 2 + 1] - 500, 9)); assert.ok(Math.abs(Math.max(...Z) - H) < 0.5, `${bin}: ${Z}`); assert.ok(Math.max(...Z) - Math.min(...Z) > low, `${bin}: ${Z}`); assert.equal(o.xy.length, o.down.length * 2); assert.ok(Math.min(...o.down) === 0 && Math.max(...o.down) < o.h); }
  const b = block(1, 304), k = { taper: [[119, 132, 304, 17.6, 5, 45]] }, t = (119 * Math.PI) / 180, out = (M, z0, z1) => { let m = -1e9; for (let i = 0; i < M.n; i++) { const z = M.pos[i * 4 + 2] / 50; if (z >= z0 && z <= z1) m = Math.max(m, (M.pos[i * 4] * Math.sin(t) + M.pos[i * 4 + 1] * Math.cos(t)) / 50); } return m; }; b.H = 304; const A = buildChunk([b], {}).mesh, B = buildChunk([{ ...b, lean: k }], {}).mesh; assert.ok(out(A, 290, 304) - out(B, 290, 304) > 5, 'narrower at the top'); assert.equal(out(A, 0, 60), out(B, 0, 60), 'as before at the foot'); assert.deepEqual(leanAt(k, 200), [0, 0]);
});
test('green copper and gold leaf travel with the number of the sheet metal: the domes of the Ansonia were grey', async () => {
  const { FarMesh } = await import('../src/walk/city/walls.js'), kinds = (bin) => { const b = block(bin), f = buildChunk([{ ...b, crown: { ...b.crown, front: b.crown.front?.map(([kind, o]) => [kind, { ...o, nth: 0 }]) } }], {}), S = new Set(); for (let i = 0; i < f.mesh.n; i++) if (f.mesh.nor[i * 4 + 3] === 6) S.add((f.mesh.bld[i * 2 + 1] >> 8) & 15); return S; }; assert.ok(kinds(1030544).has(8), 'copper on the Ansonia'); assert.ok(kinds(3029665).has(9), 'gold on the library in Brooklyn'); const M = new FarMesh(); M.corner(1, 2, 3, 0, 0, 1, 6 | 0x900, 0, 0, 0, 0, null); assert.equal(M.nor.a[3], 6); assert.equal(M.bld.a[1] & 0xf00, 0x900);
  const src = fs.readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'), far = src.slice(src.indexOf('const FAR_FS'), src.indexOf('const NEAR_FS')); assert.match(far, /own==8\)/); assert.match(far, /own==9\)/); assert.match(far, /int kg=own>7\?0:own/, 'neither is taken for a machine on the roof');
});
test('a slim tower on a house that nobody lists has windows up to its top, a chimney or a tank has none: the upper half of the Paramount Building was blank', () => {
  const b0 = block(1, 55), a = b0.solid.ang, up = (part, dz) => { const r = b0.rings[0], c = Math.cos(a), s = Math.sin(a), q = [0, 2, 4, 6].flatMap((i) => { const x = (r[i] - r[0]) * part, y = (r[i + 1] - r[1]) * part; return [x * c + y * s, y * c - x * s]; }), b = { ...b0, H: 55, floors: 15, solid: { ...b0.solid, tiers: dz.map((z) => ({ dz: z, parapet: 0.9, polys: [[{ pts: Float64Array.from(q), on: [-1, -1, -1, -1] }]] })) } }, { n, t, g, up: u } = plan(b, 0, 0, 46).st; return u + g + (n - 1) * t; };
  assert.ok(up(0.5, [6, 6, 6, 6, 6, 6, 6, 6]) > 95, `${up(0.5, [6, 6, 6, 6, 6, 6, 6, 6])}`); assert.ok(up(0.15, [60]) < 60, 'a chimney'); assert.ok(up(0.5, [8]) < 60, 'the engine house');
  const e = block(1080846, 27.2); assert.equal(KNOWN[1080846].cut, 27.2); e.H = 27.2; assert.ok(buildChunk([e], {}).tall < 36, 'no strip of the tower next door on the Art Students League');
});
test('the vaults of the terminal at the airport are smooth and thin: four leaves, no facets that jump', () => {
  const M = buildChunk([block(4596981)], {}).mesh; let n = 0, worst = 1; for (let q = 0; q < M.idx.length; q += 3) { const t = [0, 1, 2].map((k) => M.idx[q + k]); if (t.some((i) => M.nor[i * 4 + 3] !== 1 || M.nor[i * 4 + 2] < 20 || M.nor[i * 4 + 2] > 126)) continue; n++; for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const u = [0, 1, 2].map((k) => M.nor[t[i] * 4 + k] / 127), v = [0, 1, 2].map((k) => M.nor[t[j] * 4 + k] / 127); worst = Math.min(worst, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]); } } assert.ok(n > 200, `${n} triangles`); assert.ok(worst > 0.5, `${worst}`);
});
test('a plate that reaches beyond the end of its wall has true metres on it everywhere: at the library in Brooklyn and at St. John the Divine a corner of the stone turned into black bars', () => {
  const u = (M, dx) => { M.uv.a.fill(0); FRONTS.rows(M, { row: 0, holds: [], top: 0, b: {} }, { ax: 0, ay: 0, tx: 1, ty: 0, L: 6, top: 20, g: 0 }, { over: 16, h: 10, out: 0.2, dx }); let least = 1e9, most = -1; for (let i = 0; i < 4; i++) { const x = M.pos.a[i * 4] / 50, v = M.uv.a[i * 2] / 100; least = Math.min(least, v - x); most = Math.max(most, v - x); } return [least, most]; };
  return import('../src/walk/city/walls.js').then(({ FarMesh }) => { for (const dx of [0, -20, 8]) { const [a, b] = u(new FarMesh(), dx); assert.ok(b - a < 0.03, `${dx}: ${a} to ${b}`); } });
});
test('St. John the Divine: nothing stands before its rose, no window of the plain wall shows beside it, and no spire is higher than its gable', () => {
  const F = KNOWN[1082706].front, all = (k) => F.filter(([q]) => q === k).map(([, o]) => o), C = all('cathedral')[0], L = 18.3, X = L * (C.at - 0.5), G = all('gable')[0]; assert.ok(all('rows')[0].h > C.y + C.rose, 'plain stone up to the parapet');
  for (const o of all('tower')) for (const [x] of o.at) { if ((o.y0 || 0) < C.y + C.rose) assert.ok(Math.abs(x - X) > C.rose + o.r, `a pier at ${x} before the rose`); assert.ok(o.h + o.cap < G.y + G.h - 5, `a spire of ${o.h + o.cap} m`); }
});
test('30 Hudson Yards: its east side leans in from the podium to the top in one line, and the prow at its foot is part of it: it stood free, with a gap of up to 20 m', () => {
  const k = KNOWN[1088961], [, tower, prow] = k.steps[1], at = (p, z) => { const a = []; for (let i = 0; i < p.length; i += 2) a.push(p[i], p[i + 1], z); lean(k, a, 0, p.length / 2, 3, 1); return a.filter((_, i) => i % 3 < 2); }, inside = (r, x, y) => { let q = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) q = !q; return q; };
  for (const z of [68, 100, 132]) { const T = at(tower, z), P = at(prow, z); assert.ok(inside(T, P[0], P[1]), `the root of the prow lies in the tower at ${z} m`); assert.deepEqual(P.slice(2, 4), prow.slice(2, 4), 'its edge stands upright'); }
  const east = [68, 186, 304].map((z) => at(tower, z)[2]); assert.ok(Math.abs(east[0] + east[2] - 2 * east[1]) < 0.1 && east[0] - east[2] > 40, `${east}`);
});
test('the two slabs of 10 Hudson Yards touch: through a slit of 2 m between them the sky shone from top to bottom', () => {
  const [, A, B] = KNOWN[1089323].steps[2], line = (x, y) => { let d = 1e9; for (let i = 0, j = A.length - 2; i < A.length; j = i, i += 2) { const ux = A[i] - A[j], uy = A[i + 1] - A[j + 1], t = Math.min(1, Math.max(0, ((x - A[j]) * ux + (y - A[j + 1]) * uy) / (ux * ux + uy * uy))); d = Math.min(d, Math.hypot(x - A[j] - ux * t, y - A[j + 1] - uy * t)); } return d; }; assert.ok(line(B[0], B[1]) < 0.05 && line(B[2], B[3]) < 0.05, `${line(B[0], B[1])} ${line(B[2], B[3])}`);
});
test('the glass under the vaults of the airline terminal stays under them: at the tips, which turn up, it came out through the concrete', () => {
  for (const low of [false, true]) { const M = buildChunk([block(4596981)], { low }).mesh, T = [], P = (i) => [0, 1, 2].map((k) => M.pos[i * 4 + k] / 50); let n = 0, worst = -1e9; for (let q = 0; q < M.idx.length; q += 3) { const t = [M.idx[q], M.idx[q + 1], M.idx[q + 2]]; if (t.every((i) => M.nor[i * 4 + 3] === 1 && M.nor[i * 4 + 2] > 20 && M.nor[i * 4 + 2] < 127)) T.push(t.map(P)); }
    for (let i = 0; i < M.n; i++) { if (M.nor[i * 4 + 3] !== 15) continue; const [x, y, z] = P(i); for (const [a, b, c] of T) { const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-3) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d; if (u < 0.02 || v < 0.02 || u + v > 0.98) continue; n++; worst = Math.max(worst, z - (a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v)); } } assert.ok(T.length > 100 && n > 20, `${T.length} ${n}`); assert.ok(worst < 0.03, `${worst} m through the vault`); }
});
test('a front that stands far before its wall has its glass near its own face: through the windows of the Museum of Modern Art one saw the sky', () => {
  return import('../src/walk/city/walls.js').then(({ FarMesh }) => { for (const [out, most] of [[2.4, 0.6], [1.4, 0.6], [0.42, 0.42]]) { const M = new FarMesh(); FRONTS.rows(M, { row: 0, holds: [], top: 0, b: {} }, { ax: 0, ay: 9, tx: 1, ty: 0, L: 20, top: 20, g: 0 }, { h: 10, out, rows: [[1, 4, 2, 3, 0]] }); let n = 0; for (let i = 0; i < M.n; i++) if (M.nor.a[i * 4 + 3] === 6) { n++; const d = 9 - M.pos.a[i * 4 + 1] / 50; assert.ok(d < out && out - d < most, `glass at ${d} of ${out}`); } assert.equal(n, 8); } });
});

test('Two Manhattan West is one plain shaft of glass, 285 m as the city has it: it wore the steps and the three blades of 425 Park Avenue, a mile away', () => {
  assert.equal(KNOWN[1089694].H, 285); assert.ok(!KNOWN[1089694].steps && !KNOWN[1089694].top); assert.ok(KNOWN[1036505] && !KNOWN[1036505].steps, '425 Park keeps the steps of its survey');
});

test('public housing, schools and offices of the city have windows up to the top as well: 28 m of Waterside Plaza and 13 m of the Morgan post office were blank; their lift houses stay so', () => {
  const b0 = block(1, 55), a = b0.solid.ang, S = 44 * 40, of = (type, H, floors, tiers, more = {}) => { const r = b0.rings[0], c = Math.cos(a), s = Math.sin(a), b = { ...b0, tall: undefined, type: TYPES.indexOf(type), H, floors, ...more, solid: { ...b0.solid, tiers: tiers.map(([dz, part]) => { const q = [0, 2, 4, 6].flatMap((i) => { const x = (r[i] - r[0]) * Math.sqrt(part), y = (r[i + 1] - r[1]) * Math.sqrt(part); return [x * c + y * s, y * c - x * s]; }); return { dz, parapet: 0.9, polys: [[{ pts: Float64Array.from(q), on: [-1, -1, -1, -1] }]] }; }) } }, q = plan(b, 0, 0, 46).st; return { n: q.n, t: q.t, end: q.up + q.g + (q.n - 1) * q.t }; };
  assert.ok(of('HSP', 46, 18, [[27, 0.4]]).end > 69, 'a slab of flats goes on'); assert.equal(of('HSP', 46, 18, [[14, 110 / S]]).n, 18, 'lifts and tank of 110 square metres'); assert.ok(of('SCH', 38, 9, [[13, 0.6]]).end > 46);
  const post = of('CIV', 40.6, 10, [[13.1, 0.9]]); assert.equal(post.n, 10, 'ten high storeys, not thirteen'); assert.ok(post.end > 48); assert.equal(of('CIV', 40, 8, [[40, 0.4]], { use: 14 }).n, 8, 'a power station'); assert.equal(of('CIV', 40, 9, [[30, 0.1]]).n, 9, 'a tower of bells');
});
