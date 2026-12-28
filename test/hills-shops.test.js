// Every shop of the level city is there on the real hills too, with a door one can walk through and a window over the ground: squares of the map where a hundred and more were bricked up. The whole city: scripts/check/shops.mjs.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { begin } from '../scripts/check/shops.mjs';
const { hills, CELL, CELLS, OFFSET } = await import('../src/height.js'), { buildChunk } = await import('../src/walk/city/chunk.js'), { along, built } = await import('../src/walk/city/slope.js'), { TYPES } = await import('../src/walk/city/grammar.js'), { abs, floor } = Math, S = CELL * CELLS, was = hills.on;
test('no shop of the steepest squares is without its door, its window or its floor on the sidewalk', async (t) => {
  const ask = begin(), T = new Map(); for (const [x, y] of [[-3000, -11700], [6600, 12000], [300, -900], [12300, 2100], [8100, 10800], [6965, 15864], [6480, 12534], [2371, 9131], [4031, -4101]]) { const tx = floor((x + OFFSET[0]) / S), ty = 32767 - floor((y + OFFSET[1]) / S); T.set(`${tx}/${ty}`, [tx, ty]); }
  let shops = 0, slope = 0; for (const [k, [tx, ty]] of T) for (const named of [true, false]) { const o = await ask(tx, ty, { named }); assert.ok(o, k); shops += o.shops; slope += o.slope; assert.deepEqual([o.gone, o.low, o.off, o.blind, o.none], [0, 0, 0, 0, 0], `${k}, ${named ? 'as the game has them' : 'as the records say'}: closed, too low, off the ground, blind, houses without any; ${JSON.stringify(o.bad.slice(0, 3))}`); }
  t.diagnostic(`${shops} shops, ${slope} on a slope`); assert.ok(slope > 1500, `${slope}`); hills.on = was;
});
test('the words over a shop hang over its own door, wherever its floor is', () => {
  const box = (x, y, w, d) => Float64Array.of(x, y + d, x, y, x + w, y, x + w, y + d), b = (k) => ({ bin: 1000001 + k, type: TYPES.indexOf('TNL'), floors: 5, H: 16, gz: 5, g: 0, rise: 0, bays: 0, shops: 5, use: 0, wall: 1, trim: 13, corn: 20, roof: 1, year: 1905, flags: 1, front: 1, rings: [box(20, 20, 24, 18)], kinds: [3, 3, 3, 0], lows: [0, 0, 0, 0], names: [], solid: null, more: 0, num: 12, ox: 0, oy: 0, foot: { base: 30, low: 27, high: 34, floor: null, cellar: null } });
  let n = 0, up = 0; for (let k = 0; k < 20; k++) for (const g of [0.13, -0.1]) { const c = buildChunk([b(k)], { near: true, X: 0, Y: 0, ground: (x, y) => 30 + (y - 20) * g + (x - 20) * g * 0.4 }), flat = buildChunk([b(k)], { near: true }), shops = c.shops.filter((s) => !s.wall && s.w); assert.equal(shops.length, flat.shops.filter((s) => !s.wall && s.w).length); assert.ok(flat.shops.every((s) => !('z' in s)), 'the level city knows nothing of it'); for (const s of shops) { n++; const z = s.z || 0, v = (s.y + s.ty * s.door - 20) * g + (s.x + s.tx * s.door - 20) * g * 0.4; if (abs(z) > 1) up++; assert.ok(abs(v - z) < 1.15, `its floor is at ${z.toFixed(2)}, the sidewalk at ${v.toFixed(2)}`); assert.ok(s.h > 2 && s.h < 4.6 && s.y0 === s.h, `${s.h}`); } }
  assert.ok(n > 150 && up > 40, `${n} ${up}`);
});
test('a door stands at the end of the front where the sidewalk is level with it; a wall too low for its front is built up over that front alone', () => {
  assert.equal(along(null, 0, 2, 4, 1), 1); assert.equal(along((x) => (6 - x) * 0.2, 0, 2, 4, 0), 3); assert.equal(along(() => 0.1, 0, 2, 4, 2), 2);
  const w = { strips: [[0, 10, 5]] }; assert.deepEqual(built({ raise: [[2, 5, 6]] }, w, 0.5), [[0, 2, 5], [2, 5, 5.5], [5, 10, 5]]); assert.deepEqual(built({ raise: [[2, 5, 5.4]] }, w, 0.5), [[0, 10, 5]]); assert.deepEqual(built({}, w, 0.5), w.strips);
});
test('where a street runs far above or below the first floor, or a retaining wall stands right before the house, shops and house doors open on the ground outside', async (t) => {
  const { begin: census } = await import('../scripts/check/ground.mjs'), C = await census(); let doors = 0; const L = []; for (const [tx, ty] of [[9656, 12304], [9648, 12315], [9663, 12298], [9656, 12305], [9654, 12303], [9655, 12300], [9668, 12310], [9660, 12297], [9657, 12299]]) { const o = await C.square(tx, ty, { streets: false }); doors += o.doors; L.push(...o.bad.filter((b) => (b[0] === 'shop' || b[0] === 'door') && b[3] > 1)); }
  const n = (k) => L.filter((b) => b[0] === k).length; t.diagnostic(`${doors} doors, more than a metre off: ${n('shop')} of shops, ${n('door')} others`); assert.ok(doors > 9000, `${doors}`); assert.equal(n('shop'), 0, JSON.stringify(L.slice(0, 4))); assert.ok(n('door') <= 1, `${n('door')}: ${JSON.stringify(L.slice(0, 4))}`); hills.on = was;
});
