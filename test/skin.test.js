// What the walls add to the rules of the city: walls that know their windows, styles, known houses, roofs, lamps by the hour, and one draw for all parts.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const { readSolids } = await import('../src/walk/city/solids.js');
const { buildChunk } = await import('../src/walk/city/chunk.js');
const { DIM, TYPES, storeys, layout } = await import('../src/walk/city/grammar.js');
const { FarMesh, FAR } = await import('../src/walk/city/walls.js');
const { SLOT, KIND, compile } = await import('../src/walk/city/parts.js');
const { pieces, PIECE } = await import('../src/walk/city/lod.js');
const { waysOf, dressNear } = await import('../src/walk/city/skin/ways.js');
const { MADE, KNOWN, amend } = await import('../src/walk/city/skin/known.js');
const { HOURS, hourOf, shares, strike } = await import('../src/walk/city/skin/hours.js');
const { tank, own, drum, crate, skylight, tower, fan } = await import('../src/walk/city/skin/rooftop.js');
const { thin, inward } = await import('../src/walk/city/roofs.js');
const { createMaterials } = await import('../src/walk/city/material.js');
const { env, updateEnv } = await import('../src/env.js');

const finite = (a) => a.every(Number.isFinite), CS = 926.6355772840939 / 8;
const S = Object.fromEntries(['v', 'm'].map((k) => { const j = JSON.parse(readFileSync(new URL(`fixtures/solids-${k}.json`, import.meta.url))), o = readSolids(new Uint8Array(gunzipSync(readFileSync(new URL(`fixtures/solids-${k}.bin`, import.meta.url)))), j.size), by = []; let at = 0; o.chunks.forEach((n, c) => { if (n < 0) return; const l = o.list.slice(at, (at += n)); for (const b of l) { b.ox = (c % 8) * CS; b.oy = Math.floor(c / 8) * CS; } if (l.length) by.push(l); }); return [k, by]; }));

test('every flat wall knows how long and how high it is, and the real walls of the same house find it again', () => {
  let walls = 0, met = 0, all = 0; for (const by of Object.values(S)) for (const l of by.slice(0, 14)) {
    const f = buildChunk(l, {}), W = waysOf(f.mesh), { nor, uv, bld, win } = f.mesh; assert.equal(W.way.length, f.mesh.n * 2);
    for (let i = 0; i < f.mesh.n; i++) { const s = nor[i * 4 + 3]; if (s < 14 || s > 16 || nor[i * 4 + 2]) continue; walls++; assert.ok(uv[i * 2] <= W.way[i * 2] + 1, `a place ${uv[i * 2]} cm along a wall of ${W.way[i * 2]} cm`); assert.ok(uv[i * 2 + 1] <= W.way[i * 2 + 1] * 2 + 3, 'below its top'); }
    const n = buildChunk(l, { near: true }), before = n.runs.length / 8; if (!before) continue; const D = dressNear(n.mesh, n.runs, W.walls); all += before; met += D.met; assert.equal(D.win.length, n.mesh.n * 4); assert.ok(finite([...n.mesh.uv])); void bld; void win;
  }
  assert.ok(walls > 3000 && all > 200, `${walls} corners, ${all} walls`); assert.ok(met > all * 0.9, `${met} of ${all} real walls found their flat form`);
});
test('the style of a house comes out the same each time and stays in its bits', () => {
  const l = S.v[0], f = buildChunk(l, {}), rows = f.n, go = () => { const m = createMaterials({ low: false }), at = m.rows(rows); m.write(at, f.bld, f.bins); const W = m.U.uBld.value.image.data.slice(at * 32, (at + rows) * 32); m.dispose(); return W; }, A = go(), B = go(); assert.deepEqual(A, B); let styled = 0;
  for (let h = 0; h < rows; h++) { const w = A.subarray(h * 32, h * 32 + 32); if (w[24] || w[25] || w[26]) styled++; assert.equal(w[24] >>> 30, 0); const head = w[24] & 15, kind = (w[27] >>> 16) & 15; assert.ok(head <= 4 && kind <= 7 && ((w[24] >>> 15) & 31) <= 16 && ((w[24] >>> 20) & 15) <= 8, `house ${f.bins[h]}`); for (const i of [0, 1, 2, 4, 5, 7, 16, 17, 18]) { const l = [0, 8, 16].reduce((a, k, j) => a + [0.3, 0.59, 0.11][j] * (((w[i] >>> k) & 255) / 255) ** 2, 0); assert.ok(l < 0.6, `word ${i} of house ${f.bins[h]} is whiter than any wall on a street: ${l}`); } } assert.ok(styled > rows * 0.8, `${styled} of ${rows}`);
});
test('houses that everybody knows: numbers of the city, types that exist, and fronts that fill any wall', () => {
  const L = Object.entries(KNOWN); assert.ok(L.length >= 60, `${L.length} houses`); for (const [bin, k] of L) { assert.match(bin, /^[1-5]\d{6}$/); if (k.type) assert.ok(TYPES.includes(k.type) && DIM[k.type], `${bin}: ${k.type}`); for (const c of [...(k.c || []), k.tc, k.cc, k.sash].filter((q) => q !== undefined)) assert.ok(Array.isArray(c) ? c.every((v) => v >= 0 && v < 256) : Number.isInteger(c) || typeof c === 'string', `${bin}: colour ${c}`); }
  assert.equal(Object.keys(DIM).length, 27, 'the special fronts are not among the usual ones'); const b = { bin: +L[0][0], type: 3, wall: 1 }, o = { bin: 1, type: 3, wall: 1 }; amend(b); assert.deepEqual(amend({ ...o }), o); if (L[0][1].type) assert.equal(TYPES[b.type], L[0][1].type);
  for (const type of Object.keys(MADE)) { const A = DIM[type]; assert.ok(A.curtain.l > 1 && A.curtain.mull < A.curtain.l && (A.curtain.span < A.t) === !/blind|slab/.test(type), type); // the two without windows have panels higher than a storey
    for (const l of [6, 15, 40]) for (const n of [5, 30]) { const H = A.g + (n - 1) * A.t + 0.6, q = storeys(type, H, n, false, 0), p = layout({ type, L: l, H, floors: q.n, ...q, seed: 7, own: 1, shop: false, front: 'street', main: true, stoop: false, fe: false, use: 0 }); for (const w of p.parts) assert.ok(finite([w.x, w.y, w.z, w.w, w.h, w.d]), type); } }
});
test('the picture of all parts gives back every corner of every part', () => {
  const B = pieces(), a = B.tex.image.data, W = B.tex.image.width; let n = 0; assert.equal(pieces(), B, 'made once'); assert.ok(B.n < 65536 / 8);
  KIND.forEach((k, i) => { for (const lod of [0, 1]) { const c = compile(k, lod), q = i * 2 + lod; if (!c) { assert.equal(B.many[q], 0); continue; } assert.equal(B.tris[q], c.tris); assert.equal(B.many[q], Math.ceil(c.tris / PIECE)); for (let v = 0; v < c.idx.length; v += 7) { const vn = B.first[q] * PIECE * 3 + v, o = ((vn >> 8) * W + (vn & 255) * 4) * 4, s = c.idx[v]; for (let j = 0; j < 3; j++) { assert.ok(Math.abs(a[o + j] - c.pos[s * 3 + j]) < 1e-5 && Math.abs(a[o + 4 + j] - c.mov[0][s * 3 + j]) < 1e-5 && Math.abs(a[o + 12 + j] - c.mov[2][s * 3 + j]) < 1e-5, k.name); assert.equal(a[o + 7 + j * 4], c.nor[s * 4 + j]); } assert.equal(a[o + 3], c.nor[s * 4 + 3]); n++; } } }); assert.ok(n > 2000);
});
test('clocks: the hour is read from the sun, offices empty in the evening and homes light up', () => {
  for (const [m, d, off] of [[0, 15, 5], [2, 20, 4], [5, 21, 4], [8, 1, 4], [11, 24, 5]]) for (let h = 0; h < 24; h++) { updateEnv(new Date(Date.UTC(2026, m, d, h + off, 0))); const e = Math.abs(hourOf(env) - h); assert.ok(Math.min(e, 24 - e) < 0.5, `${h} h in month ${m + 1}: ${hourOf(env)}`); }
  const at = (h) => shares(h); assert.ok(at(21)[0] > 2 * at(1)[0] && at(17)[1] > 1.5 * at(21)[1] && at(20)[0] > at(17)[0]); for (let h = 0; h < 24; h += 0.1) { const [a, b] = at(h), [c, d] = at((h + 0.1) % 24); assert.ok(a > 0.1 && b > 0.3 && Math.abs(a - c) < 0.05 && Math.abs(b - d) < 0.07); }
  updateEnv(new Date(Date.UTC(2026, 11, 25, 1, 0))); strike(env); assert.ok(Math.abs(HOURS.uShare.value.x - 1.3) < 0.1, `eight in the evening: ${HOURS.uShare.value.x}`);
});
test('water tanks stand on the roof below them, on legs, in the shape they are built in', () => {
  for (const low of [false, true]) for (const [r, base, top] of [[2.2, 60, 63.2], [2.2, 60, 68], [1.5, 20, 24.5], [2.9, 100, 104], [2.2, 55, 71]]) { const M = new FarMesh(low), P = (x, y) => [50 + x, 50 + y], z = tank(M, 0, P, r, base, top, own(1000000, 3)), m = M.done(); let foot = 1e9, tip = -1e9, legs = 1e9, barrel = 1e9; for (let i = 0; i < m.n; i++) { const h = m.pos[i * 4 + 2] / 50, s = m.nor[i * 4 + 3]; foot = Math.min(foot, h); tip = Math.max(tip, h); if (s === SLOT.iron) legs = Math.min(legs, h); if (s === SLOT.wood) barrel = Math.min(barrel, h); assert.equal(m.win[i * 4 + 2], 0, 'no windows in a tank'); }
    assert.ok(Math.abs(tip - z) < 0.05 && z >= top - 0.05, 'as high as measured, or higher'); assert.ok(Math.abs(legs - base) < 0.1, `legs begin at ${legs}, the roof is at ${base}`); assert.ok(barrel > base + 0.5, 'the barrel stands free'); assert.ok(z - barrel > r * 1.6, 'taller than a pot'); assert.ok(m.parts[0] / 3 < 90, `${m.parts[0] / 3} triangles always`); }
  for (const l of S.m.slice(0, 12)) for (const b of l) if (b.solid) for (const o of b.solid.objects) assert.ok(o.kind >= 0 && o.kind < 4); assert.notEqual(own(1, 2), own(2, 1)); assert.equal(own(1015862, 4), own(1015862, 4));
});
test('machines, skylights and fans are closed bodies that look outwards', () => {
  const P = (x, y) => [20 + x * 0.8 - y * 0.6, 20 + x * 0.6 + y * 0.8]; for (const [name, make] of [['crate', (M) => crate(M, P, -1, 1, -2, 2, 10, 11.5, 1, 0, 77)], ['skylight', (M) => skylight(M, 0, P, 1, 2, 10, 11.4, 5)], ['tower', (M) => tower(M, 0, P, 2, 3, 10, 13, 9)], ['fan', (M) => fan(M, 0, P, 0.5, 10, 11, 2)], ['drum', (M) => drum(M, P, 12, 1, 10, 1, 12, SLOT.metal, 0, FAR.keep)]]) { const M = new FarMesh(false); make(M); const m = M.done(); assert.ok(m.idx.length > 0, name); for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => m.idx[i + k]), p = (q) => [0, 1, 2].map((k) => m.pos[q * 4 + k] / 50), A = p(a), B = p(b), C = p(c), u = B.map((v, k) => v - A[k]), w = C.map((v, k) => v - A[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], t = [0, 1, 2].map((k) => m.nor[a * 4 + k] + m.nor[b * 4 + k] + m.nor[c * 4 + k]); if (Math.hypot(...n) < 1e-3) continue; assert.ok(n[0] * t[0] + n[1] * t[1] + n[2] * t[2] > 0, `${name}: triangle ${i / 3} looks inwards`); } }
});
test('small steps of an outline go, corners and fronts stay', () => {
  const ring = { pts: Float64Array.of(0, 0, 10, 0, 10, 4, 10.1, 4.05, 10, 4.1, 10, 8, 0, 8), on: [3, -1, -1, -1, -1, -1, -1] }, o = thin(ring, 0.3); assert.equal(o.on.length, 4); assert.equal(o.on[0], 3); let a = 0; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; a += o.pts[i * 2] * o.pts[j * 2 + 1] - o.pts[j * 2] * o.pts[i * 2 + 1]; } assert.ok(Math.abs(a / 2 - 80) < 0.5); assert.equal(thin(ring, 0.0001), ring);
});
test('no program holds a material more than a few times: compilers write a function out at every place that calls it', () => {
  const grown = (src) => { src = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''); const F = new Map(), head = /(?:^|\n|;|\})\s*(?:float|vec[234]|void|int|bool|Surf|Spot|ivec\d|uint)\s+(\w+)\s*\([^()]*\)\s*\{/g; let q; while ((q = head.exec(src))) { let i = head.lastIndex, d = 1; while (d && i < src.length) { const c = src[i++]; if (c === '{') d++; else if (c === '}') d--; } if ((F.get(q[1]) || '').length < i - head.lastIndex) F.set(q[1], src.slice(head.lastIndex, i - 1)); head.lastIndex = i - 1; }
    const memo = new Map(), n = (f) => { if (memo.has(f)) return memo.get(f); let s = 0; for (const c of F.get(f).matchAll(/\b(\w+)\s*\(/g)) if (c[1] === 'solid') s++; else if (F.has(c[1]) && c[1] !== f) s += n(c[1]); memo.set(f, s); return s; }; return n('main'); };
  const m = createMaterials({ low: false }); for (const k of ['far', 'near']) { const n = grown(m[k].fragmentShader); assert.ok(n > 0 && n <= 3, `${k} holds all its materials ${n} times`); } for (const p of m.part) assert.ok(grown(p.fragmentShader) <= 3); for (const p of [...m.part, m.sign]) assert.equal(p.fragmentShader.replace(/\/\/[^\n]*/g, '').match(/(?<![\w.])lit\(/g).length, 2, 'the light is written out once, and called once');
  for (const k of ['far', 'near']) { const f = m[k].fragmentShader.replace(/\/\/[^\n]*/g, ''), a = f.indexOf('#define lit note'), b = f.lastIndexOf('#undef lit'); assert.ok(f.includes('#define PLY') && a > 0 && b > a, `${k} notes its surfaces`); assert.equal((f.slice(0, a) + f.slice(b)).match(/(?<![\w.])lit\(/g).length, 2, `${k}: up to three surfaces of a pixel are lit in one place`); assert.equal(f.match(/\bacross\(/g).length, 2, `${k}: one mirror for all panes`); } m.dispose();
});
test('a row that was built together has the same ornaments, and each of its houses its own age', () => {
  const m = createMaterials({ low: true }), at = m.rows(1), lines = new Map(), l = S.v[0].filter((b) => !(b.flags & 0x8000)); let rows = 0, alike = 0, apart = 0, ages = 0;
  const word = (b, i) => m.U.uBld.value.image.data[at * 32 + i], look = (b) => { const f = buildChunk([b], {}); m.write(at, f.bld, null); return [word(b, 24), word(b, 25), word(b, 10) & 255]; };
  for (const b of S.v.flat().filter((q) => !(q.flags & 0x8000)).slice(0, 60)) { const a = look({ ...b, kin: 0 }), c = look({ ...b, kin: 77, year: 1905 }), d = look({ ...b, bin: b.bin + 2, H: b.H + 0.01, kin: 77, year: 1905 }), e = look({ ...b, kin: 78, year: 1911 }); if (!a[0] && !c[0]) continue; rows++; if (c[0] === d[0]) alike++; if (c[0] !== e[0]) apart++; if (c[1] !== d[1]) ages++; }
  assert.ok(rows > 20 && l.length, `${rows}`); assert.equal(alike, rows, 'the same ornaments'); assert.ok(apart > rows * 0.6, `${apart} of ${rows}: another row looks different`); assert.ok(ages > rows * 0.6, `${ages} of ${rows} have an age of their own`); m.dispose();
});
test('a chimney never stands in the wall of the street', () => {
  const h = { walls: [{ face: 'street', ax: 0, ay: 0, tx: 1, ty: 0, L: 8 }, { face: 'side', ax: 8, ay: 0, tx: 0, ty: 1, L: 12 }] }; // the house lies above y = 0, the street below
  const [x, y] = inward(h, [103, 200.2], [100, 200], 0.5); assert.ok(Math.abs(x) < 1e-9 && Math.abs(y - 0.9) < 1e-9, `${x} ${y}`); assert.deepEqual([...inward(h, [103, 205], [100, 200], 0.5)], [0, 0], 'further back it stays'); assert.deepEqual([...inward(h, [107.8, 206], [100, 200], 0.5)], [0, 0], 'in the wall to the neighbour it stays');
});
