// The crowns and great fronts of famous houses (skin/tops.js), put on a plain block by hand, so that nothing has to be baked first.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { row } from './fixtures/forms.mjs';
const { KNOWN, GRIDS, amend, gridOf } = await import('../src/walk/city/skin/known.js');
const { TOPS, FRONTS, plainTops, arch } = await import('../src/walk/city/skin/tops.js');
const { buildChunk } = await import('../src/walk/city/chunk.js');
const { plan } = await import('../src/walk/city/walls.js');
const { DIM, TYPES } = await import('../src/walk/city/grammar.js');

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
  for (const [bin, k] of crowned) for (const [kind, o] of k.front || []) { if (o.all || o.nth) continue; const b = block(+bin), A = buildChunk([b], {}).mesh, B = buildChunk([{ ...b, crown: { top: b.crown.top } }], {}).mesh, t = ((29 + 90 * Math.round(((o.faces || [o.face])[0] - 29) / 90)) * Math.PI) / 180 /* the side of the block that comes nearest */; let far = -1e9, was = -1e9; for (const [M, put] of [[A, (v) => (far = Math.max(far, v))], [B, (v) => (was = Math.max(was, v))]]) for (let i = 0; i < M.n; i++) if (M.pos[i * 4 + 2] < 60 * 50) put((M.pos[i * 4] * Math.sin(t) + M.pos[i * 4 + 1] * Math.cos(t)) / 50); assert.ok(far > was + 0.1, `${bin} ${kind}: ${far} before ${was}`); }
});
test('the plain bodies for the city far away reach as high as the crown but for its mast', () => {
  for (const [bin, k] of crowned) { if (!k.top || k.top.some(([, o]) => o.wide)) continue; const b = block(+bin); b.ox = b.oy = 0; const h = plan(b, 0, 0, 46), P = plainTops(h), tall = buildChunk([b], {}).tall; assert.ok(P.length, bin); for (const p of P) { assert.ok(finite(p.ring) && p.z1 > p.z0 && p.ring.length >= 8 && /^(pyramid|dome|block)$/.test(p.kind), `${bin} ${p.kind}`); } const z = Math.max(...P.map((p) => p.z1)), mast = k.top.reduce((a, [kind, o]) => a + (kind === 'spire' ? o.h : 0) + (o.tip || 0) + (kind === 'slant' ? o.h : 0) + (o.lamp || 0) * 2.2, 0); assert.ok(z > h.H && z < tall + 14 && z > tall - mast - 9, `${bin}: ${z} of ${tall}`); }
});
test('glass fronts by their years, one copy for equal houses, and nothing else changed', () => {
  const A = DIM.GLS, of = (year, type = 'GLS') => gridOf({ type: TYPES.indexOf(type), year }, DIM[type]); assert.equal(GRIDS.length, 3); assert.equal(of(0), A); assert.equal(of(1990, 'INT'), DIM.INT); assert.equal(of(1962), of(1984)); assert.equal(new Set([of(1962), of(1995), of(2016)]).size, 3); assert.ok(of(1962).curtain.span > of(1995).curtain.span && of(1995).curtain.span > of(2016).curtain.span); for (const y of [1962, 1995, 2016]) { const c = of(y); assert.equal(c.t, A.t); assert.ok(c.curtain.span < c.t); }
  const a = arch(1, 5, 0, 9), p = arch(1, 5, 0, 9, true); for (const o of [a, p]) { const y = o.filter((_, i) => i & 1), x = o.filter((_, i) => !(i & 1)); assert.ok(Math.abs(Math.max(...y) - 9) < 0.01 && Math.min(...x) >= 1 - 1e-9 && Math.max(...x) <= 5 + 1e-9); }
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
