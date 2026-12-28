// What is in the picture is decided by boxes: whole street tiles, and blocks of houses in them. On a hillside a box has to reach from its lowest ground to the roofs on its highest: counted from its middle, houses above the crest of the row before went away.
import './lib/hook.mjs';
import './lib/onhills.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { hills, CELL, CELLS, OFFSET } = await import('../src/height.js'), { toLocal } = await import('../src/geo.js'), H = await import('../src/walk/hills.js'), S = CELL * CELLS;
test('the box of a tile and of a block holds all of its ground', async () => {
  for (const [name, lng, lat] of [['Washington Heights', -73.9371, 40.8549], ['Saint George', -74.077, 40.643], ['Park Slope', -73.979, 40.668]]) {
    const [x, y] = toLocal(lng, lat), o = [0, 0]; await hills.around(x, y, 1500); H.HILL.uHe.value.set(x, y, 12, 1); let out = 0, n = 0, wide = 0;
    for (const [w, r] of [[S, 1], [S / 16, 9]]) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const X = (Math.floor((x + OFFSET[0]) / w) + 0.5 + i) * w - OFFSET[0], Y = (Math.floor((y + OFFSET[1]) / w) + 0.5 + j) * w - OFFSET[1]; H.liftIn(X, Y, w / 2, w / 2, o); assert.ok(Math.abs(H.highest(X, Y, w / 2, w / 2) - o[1] - 12) < 1e-6); let lo = 1e9, hi = -1e9; for (let a = 0; a <= 24; a++) for (let b = 0; b <= 24; b++) { const h = hills.land(X + w * (a / 24 - 0.5), Y + w * (b / 24 - 0.5)) - 12; lo = Math.min(lo, h); hi = Math.max(hi, h); } n++; if (lo < o[0] - 2.5 || hi > o[1] + 2.5) out++; wide = Math.max(wide, o[1] - o[0] - hi + lo); }
    assert.ok(out <= n * 0.02, `${name}: ${out} of ${n} boxes too small`); assert.ok(wide < 4, `${name}: ${wide.toFixed(1)} m too much`);
  }
  H.HILL.uHe.value.w = 0; assert.deepEqual(H.liftIn(0, 0, 30, 30, [1, 1]), [0, 0], 'under ground there are no hills');
});
test('kept, and worked out again when the fine ground comes', async () => {
  const [x, y] = toLocal(-73.9104, 40.8405), o = [0, 0], p = [0, 0]; H.HILL.uHe.value.set(x, y, 0, 1); H.liftIn(x, y, 29, 29, o); await hills.around(x, y, 300); H.liftIn(x, y, 29, 29, p); assert.notDeepEqual(o, p); H.HILL.uHe.value.w = 0; });
test('a box that reaches out of the ground that is there is not worked out again in every picture', async () => {
  const [x, y] = toLocal(-73.896, 40.848), o = [0, 0], land = hills.land; await hills.around(x, y, 900); H.HILL.uHe.value.set(x, y, 0, 1); let n = 0, open = 0; hills.land = (a, b) => (n++, land(a, b)); const list = []; for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { const X = x + i * 58, Y = y + j * 58; if (!Number.isNaN(hills.near(X, Y)) && Number.isNaN(hills.near(X + 29, Y) + hills.near(X - 29, Y) + hills.near(X, Y + 29) + hills.near(X, Y - 29))) open++; list.push([X, Y]); } assert.ok(open > 40, `${open}`);
  try { for (const [X, Y] of list) H.liftIn(X, Y, 29, 29, o); assert.ok(n > 1000); n = 0; for (let k = 0; k < 3; k++) for (const [X, Y] of list) H.liftIn(X, Y, 29, 29, o); assert.equal(n, 0, `${n} heights asked again`); } finally { hills.land = land; H.HILL.uHe.value.w = 0; }
});
// On the way down from the map the lens stood 60 m over a ridge and its height was counted from the valley below it: the houses in the middle of the picture lost their walls.
test('the lens is as high over the sea as the picture is taken from', async () => {
  const { createCanyon } = await import('../src/walk/gfx/canyon.js'); assert.match(String(createCanyon), /look\(e\) \{ const z = overSea\(e\)/); const [x, y] = toLocal(-73.9371, 40.8549); await hills.around(x, y, 700); const low = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [x + Math.cos(k * 0.785) * 180, y + Math.sin(k * 0.785) * 180]).sort((a, b) => hills.h(...a) - hills.h(...b))[0]; H.HILL.uHe.value.set(x, y, hills.h(x, y), 1); assert.ok(hills.h(x, y) - hills.h(...low) > 15, 'a hill'); assert.equal(H.overSea({ x: low[0], y: low[1], z: 60 }), hills.h(x, y) + 60); H.HILL.uHe.value.w = 0; });
