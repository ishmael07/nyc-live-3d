// A coarser picture in the corner of its targets: the shares come out even for every size, and no pass reads a target of the picture without saying how much of it is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PART, crop, inside, room, say } from '../src/walk/gfx/part.js';
import * as P from '../src/walk/gfx/passes.js';
import * as Y from '../src/walk/gfx/rays.js';
import { EYE, LAST } from '../src/walk/gfx/film.js';
import { TAA } from '../src/walk/gfx/upscale.js';
import { CARRY, CARRY2 } from '../src/walk/gfx/melt.js';

test('a half, a quarter and an eighth of a coarser picture are whole numbers, and one share is right for all of them', () => {
  for (const [ow, oh, most] of [[1932, 1086, 0.65], [682, 1477, 0.8], [2560, 1440, 1], [1707, 960, 0.65]]) for (let k = 1; k > 0.3; k -= 0.013) {
    const [W, H] = room(ow, oh, most), [w, h] = inside(W, H, k), v = PART.uVp.value.clone(); say(v, w, h, W, H); assert.ok(w % 8 === 0 && h % 8 === 0 && w <= W && h <= H);
    for (const d of [1, 2, 4]) for (const [n, N, s] of [[w, W, v.x], [h, H, v.y]]) assert.equal(Math.floor(Math.fround(N / d) * Math.fround(s) + 0.5), n / d, `${n} of ${N}, one ${d}th`);
    const t = { width: Math.ceil(W / 8), height: Math.ceil(H / 8), viewport: v.clone(), scissor: v.clone() }; crop(t, v.x, v.y); assert.ok(t.viewport.z >= Math.ceil(w / 8) && t.viewport.z <= t.width && t.viewport.w >= Math.ceil(h / 8)); assert.ok(Math.abs((w / h) / (ow / oh) - 1) < 0.05, 'and the picture keeps its shape');
  }
});
test('every look into a target of the picture goes through the share', () => {
  const FAM = 't|tH|tM|tDepth|tA|tG|tS|tP|tB|tB1|tV|tZ|tC|tN|tO|tW|tT|t1', full = { TAA: /tH/, LAST: /\bt\b|tB|tG/, EYE: /\bt\b|tO/, JOIN: /tE|tSky/ }; let n = 0;
  for (const [k, s] of Object.entries({ GTAO: P.GTAO, BLURA: P.BLURA, KEEP: P.KEEP, SHAFT: P.SHAFT, JOIN: P.JOIN, SRC: Y.SRC, NEAR: Y.NEAR, BOUNCE: Y.BOUNCE, LAY: Y.LAY, SPREAD: Y.SPREAD, MIRROR: Y.MIRROR, SETTLE: Y.SETTLE, TAA, LAST, EYE, CARRY, CARRY2 })) {
    assert.ok(!new RegExp(`textureSize\\((${FAM}),`).test(k === 'TAA' ? s.replace(/textureSize\(tH/g, '') : s), `${k} asks a target for its size`);
    for (const m of s.matchAll(new RegExp(`(?:texture2D|textureLod)\\((${FAM}),(.{4})`, 'g'))) { if (full[k]?.test(m[1])) continue; n++; assert.match(m[2], /^V[PQ]\(/, `${k}: ${s.slice(m.index, m.index + 50)}`); }
  }
  assert.ok(n > 20, `${n}`);
});
