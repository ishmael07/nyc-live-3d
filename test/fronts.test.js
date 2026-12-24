// What the flat walls of far houses are told about their type, the colours they may have, and the lit crowns of the skyline.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIM, ironWin } from '../src/walk/city/grammar.js';
import { typeAt, calm, relief } from '../src/walk/city/relief.js';
import { CROWNS, CROWN, GLSL_CROWN } from '../src/walk/gfx/crowns.js';
const { createMaterials } = await import('../src/walk/city/material.js'); // after the hook that reads .json files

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
