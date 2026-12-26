// What the flat walls of far houses are told about their type, the colours they may have, and the lit crowns of the skyline.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIM, ironWin } from '../src/walk/city/grammar.js';
import { typeAt, calm, relief } from '../src/walk/city/relief.js';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readSolids } from '../src/walk/city/solids.js';
import { buildChunk } from '../src/walk/city/chunk.js';
import { createParts, pickWalls } from '../src/walk/city/lod.js';
import { Group, BufferAttribute } from 'three';
import { CROWNS, CROWN, GLSL_CROWN } from '../src/walk/gfx/crowns.js';
const { createMaterials, RETURNS, SUN } = await import('../src/walk/city/material.js'); // after the hook that reads .json files

const b8 = (v) => Math.max(0, Math.min(255, Math.round(v))), win = (w) => (b8(w.w * 50) | (b8(w.h * 50) << 8) | (b8(w.sill * 100) << 16) | (b8((w.reveal || 0.1) * 200) << 24)) >>> 0;
const house = (A, { top = 60, c = 0x6b7c8b, kind = 1, w = A.win, floors = 14, glass = 0 } = {}) => { const W = new Uint32Array(32); W[0] = W[1] = W[2] = (c | (kind << 24)) >>> 0; W[8] = Math.round(top * 50); W[9] = 3000 | (Math.round((A.t || 3.5) * 1000) << 16); W[10] = floors; W[11] = w ? win(w) : 0; W[14] = glass << 26; return W; };

test('every house type is known again by its windows', () => {
  for (const [t, A] of Object.entries(DIM)) if (A.win) assert.equal(typeAt(house(A), 0)?.type, t, t);
  for (const [g, t] of [[1, 'INT'], [2, 'PMO'], [3, 'GLS']]) assert.equal(typeAt(house({}, { glass: g }), 0).type, t);
  const W = house(DIM.LFT, { w: ironWin(DIM.LFT, 1.7, 4) }); assert.deepEqual(typeAt(W, 0), { type: 'LFT', iron: true });
  W[11] = 0; assert.equal(typeAt(W, 0), null);
});
test('piers, belts and cornices of a type reach its far walls', () => {
  const S = house(DIM.SET); relief(S, 0); assert.equal(S[20] & 255, 62); assert.equal((S[20] >>> 8) & 255, 44); assert.ok(((S[20] >>> 16) & 255) / 50 > 1.2, 'spandrel'); assert.equal(S[20] >>> 25, 3); assert.equal(S[22], 0, 'no cornice on a setback tower');
  const L = house(DIM.LIM); relief(L, 0); assert.equal(L[21] & 255, DIM.LIM.band.every); assert.equal(L[22] & 255, 190); assert.equal((L[22] >>> 8) & 255, 120); assert.equal(L[20] & 255, 0);
  const I = house(DIM.LFT, { w: ironWin(DIM.LFT, 1.7, 4) }); relief(I, 0); assert.equal((I[20] >>> 24) & 1, 1, 'round columns'); assert.equal(I[20] & 255, 27);
  const X = house({}, {}); relief(X, 0); assert.deepEqual([...X.slice(20, 24)], [0, 0, 0, 0]);
});
test('no tall wall of masonry is green or blue', () => {
  const rgb = (c) => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255], copper = 0x96a586, brick = 0x50628d, slate = 0x8c7f6d;
  assert.equal(calm(copper, false, false), copper, 'low houses keep their paint'); assert.equal(calm(brick, false, true), brick);
  for (const c of [copper, slate]) { const [r, g, b] = rgb(calm(c, false, true)); assert.ok(Math.max(g, b) - r <= 6, `${r} ${g} ${b}`); } assert.equal(calm((copper | 0x03000000) >>> 0, false, true) >>> 24, 3, 'the kind of wall stays');
  { const white = 0xd2d9d9, low = calm(white, false, false), lin = (c) => rgb(c).reduce((q, v, i) => q + (v / 255) ** 2 * [0.3, 0.59, 0.11][i], 0); assert.ok(lin(low) < 0.57 && lin(low) > 0.5, `pale stone ${lin(low)}`); assert.equal(calm(white, true, false), white, 'glass keeps its tint'); assert.ok(lin(calm(0xabbbcb, false, true)) < lin(low), 'cream stays darker than white'); }
  const [r, , b] = rgb(calm(0x382a1b, true, true)); assert.ok(b > r + 8, 'blue glass stays blue');
});
test('crowns stand in the city and light only the top of a tower', () => {
  assert.ok(CROWNS.length >= 25); assert.equal(CROWN.uCrownA.value.length, CROWNS.length); assert.ok(GLSL_CROWN.includes(`i<${CROWNS.length}`));
  for (const [i, [n, , , top, from]] of CROWNS.entries()) { const a = CROWN.uCrownA.value[i], c = CROWN.uCrownB.value[i]; assert.ok(from > top * 0.6 && from < top, n); assert.ok(Math.abs(a.x) < 6000 && Math.abs(a.y) < 7500, n); assert.ok(Math.max(c.x, c.y, c.z) <= 1.2 && c.x > 0.2, n); }
  for (let i = 0; i < CROWNS.length; i++) for (let j = 0; j < i; j++) { const a = CROWN.uCrownA.value[i], b = CROWN.uCrownA.value[j]; assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.z + b.z, `${CROWNS[i][0]} and ${CROWNS[j][0]} share a circle`); }
});
test('the shadow of a pier reaches the sun term of the shared light', () => {
  const m = createMaterials({ low: false }); for (const k of ['far', 'near']) { assert.match(m[k].fragmentShader, /sunVis\(vWpos,n\)\*gSh/, k); assert.match(m[k].fragmentShader, /mirrorRow/); } m.dispose();
  const src = new Uint32Array(48); src.set(house(DIM.SET).subarray(0, 24), 24); const q = createMaterials({ low: true }), at = q.rows(2); q.write(at, src); const W = q.U.uBld.value.image.data; assert.equal(W[(at + 1) * 32 + 20] & 255, 62); assert.equal(W[at * 32 + 20], 0); q.dispose();
});
// the houses of one square of the Village, as the worker hands them out
const block = () => { const j = JSON.parse(readFileSync(new URL('fixtures/solids-v.json', import.meta.url))), o = readSolids(new Uint8Array(gunzipSync(readFileSync(new URL('fixtures/solids-v.bin', import.meta.url)))), j.size), CS = 926.6355772840939 / 8; let at = 0, best = null; o.chunks.forEach((n, c) => { if (n < 0) return; const l = o.list.slice(at, (at += n)); for (const b of l) { b.ox = (c % 8) * CS; b.oy = Math.floor(c / 8) * CS; } if (!best || l.length > best.length) best = l; }); return buildChunk(best, { near: true }); };
test('a list of parts made in slices is the same as one made at once, and only what differs is sent', () => {
  const mats = createMaterials({ low: false }), n = block(), c = { x: 0, y: 0, row: 3, near: n }, o = { x: 0, y: 0 }, P = [0, 1].map(() => createParts({ mats, low: false, group: new Group() })), go = (p, eye, look, slices) => { let k = 0; p.begin([c], eye, o, look, () => 2, { reach: 100, full: 30, sun: { x: 0.5, y: -0.5, z: 0.7071 } }); if (!slices) p.step(); else while (!p.step(0)) { assert.ok(p.busy); k++; } const sent = p.show(); assert.ok(!p.busy); return slices ? k : sent; };
  const same = () => P[0].herds.forEach((h, i) => { const q = P[1].herds[i]; if (!h) return; for (const [a, b] of [[h, q], [h.s0, q.s0], [h.s1, q.s1]]) if (a) { assert.equal(a.n, b.n); if (a.n) assert.deepEqual(a.a.subarray(0, a.n * 16), b.a.subarray(0, b.n * 16)); } });
  assert.ok(go(P[0], { x: 58, y: 58, z: 1.7 }, [1, 0, 0.38], false) > 1000); assert.ok(go(P[1], { x: 58, y: 58, z: 1.7 }, [1, 0, 0.38], true) >= 1, 'more than one slice'); same(); assert.ok(P[0].count().instances > 50);
  assert.equal(go(P[0], { x: 58, y: 58, z: 1.7 }, [1, 0, 0.38], false), 0, 'nothing new, nothing sent'); go(P[0], { x: 70, y: 66, z: 1.7 }, [-1, 0, 0.1], false); go(P[1], { x: 70, y: 66, z: 1.7 }, [-1, 0, 0.1], true); same(); for (const p of P) p.dispose(); mats.dispose();
});
test('walls picked anew end up as if picked for the first time', () => {
  const n = block(), full = n.mesh.idx, mesh = () => ({ userData: {}, geometry: { index: new BufferAttribute(new full.constructor(full.length), 1), drawRange: { count: 0 }, setDrawRange(a, b) { this.drawRange = { count: b }; } } }), c = { x: 0, y: 0, near: { runs: n.runs, idx: full, on: () => true } }, sun = { x: 0.5, y: -0.5, z: 0.7071 }, A = [mesh(), mesh(), mesh()];
  for (const [x, y, a] of [[58, 58, 0], [58, 58, 0.4], [69, 56, 2], [44, 60, 3.1], [58, 58, 0]]) { const B = [mesh(), mesh(), mesh()], eye = { x, y, z: 1.7 }, look = [Math.cos(a), Math.sin(a), 0.38]; pickWalls(c, A, eye, look, sun, false); pickWalls(c, B, eye, look, sun, false); for (let k = 0; k < 3; k++) { const t = B[k].geometry.drawRange.count; assert.equal(A[k].geometry.drawRange.count, t); assert.deepEqual(A[k].geometry.index.array.subarray(0, t), B[k].geometry.index.array.subarray(0, t)); } }
});
test('firs stand behind the windows from the first of December to the sixth of January, by the clock of New York', async () => {
  const { feast } = await import('../src/walk/city/material.js'), at = (s) => feast(new Date(s));
  assert.equal(at('2026-12-24T20:00:00Z'), 1); assert.equal(at('2026-12-01T03:00:00Z'), 0, 'still November there'); assert.equal(at('2027-01-07T03:00:00Z'), 1, 'still the sixth there'); assert.equal(at('2027-01-08T12:00:00Z'), 0); assert.equal(at('2026-07-04T12:00:00Z'), 0);
});
test('the sides of sills find their places in the light program', () => { for (const [a] of RETURNS) assert.equal(SUN.split(a).length, 2, a); });
test('the sun that falls into a shop asks for its shadow with the same taps in every pixel, and nothing else does', () => {
  const m = createMaterials({ low: false }), glass = Object.values(m).flat().map((q) => q?.fragmentShader || '').filter((s) => s.includes('vec3 g_light(')); assert.ok(glass.length); for (const s of glass) { assert.match(s, /gStill=1\.; l\+=uSunE\*face\*k\*\.26\*sunVis\([^;]*; gStill=0\.;/); assert.equal(s.match(/gStill=1\./g).length, 1); assert.match(s, /float r1=gStill>0\.\?\.5:ignW\(/); }
});
