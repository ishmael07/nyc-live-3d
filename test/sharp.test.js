// The picture on foot is never made of so few points that one sees them, on whatever screen and card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAP, canvasOf, drawn, sharpness } from '../src/ultra.js';
import { RUNGS } from '../src/walk/gfx/govern.js';

const SCREENS = [[1470, 956, 2], [1920, 1080, 1], [1366, 768, 1], [2560, 1440, 1], [390, 780, 3], [1280, 720, 1.5]];
const look = (q, kind, [w, h, d], rung) => { const s = Math.min(sharpness(q, d, w, h), Math.sqrt(canvasOf(q, kind) / (w * h))), p = w * h * s * s, k = drawn(q, RUNGS[q][rung][0], p, kind); return { canvas: s, share: k, points: p * k * k }; };
test('even the lowest rung draws enough to put a whole picture together, and no rung draws more than the one above', () => {
  for (const q of ['low', 'high']) for (const kind of [0, 1, 2]) for (const S of SCREENS) { let was = 9e9; RUNGS[q].forEach((_, i) => { const o = look(q, kind, S, i); assert.ok(o.points > 3.4e5, `${q} ${kind} ${S} ${i}: ${o.points}`); assert.ok(o.share > 0.4 && o.share <= 0.9, `${q} ${kind} ${S} ${i}: ${o.share}`); assert.ok(o.points <= was + 1); was = o.points; }); }
});
test('the canvas has as many points as the page, or nearly', () => { for (const kind of [0, 1]) for (const S of SCREENS) assert.ok(look('low', kind, S, 5).canvas >= (S[0] > 2000 ? 0.66 : 0.89), `${kind} ${S}`); assert.ok(canvasOf('low', 0) < CAP.low); });
test('the finest picture is as large as the governor says', () => { assert.equal(drawn('ultra', 1, 8.3e6), 1); assert.equal(drawn('ultra', 0.66, 8.3e6), 0.66); });
