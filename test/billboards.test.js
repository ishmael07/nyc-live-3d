// The screens of Times Square: every picture has its place in the big one, screens do not overlap, and no two near each other can show the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { toLocal } from '../src/geo.js';
import { POSTERS, RECTS } from '../src/walk/posters.js';
import { PAIRS, arrange, choose } from '../src/walk/billboards.js';

test('the pictures lie side by side in the big one', () => {
  assert.ok(POSTERS.length >= 30, `${POSTERS.length} pictures`); assert.ok(RECTS.every(Boolean)); for (let i = 0; i < RECTS.length; i++) { const [x, y, w, h] = RECTS[i]; assert.ok(x >= 0 && y >= 0 && x + w <= 1 && y + h <= 1); for (let j = 0; j < i; j++) { const [u, v, a, b] = RECTS[j]; assert.ok(x + w <= u + 1e-9 || u + a <= x + 1e-9 || y + h <= v + 1e-9 || v + b <= y + 1e-9, `${i} covers ${j}`); } }
});
test('two screens with different pairs share no picture', () => { for (const L of PAIRS) { const all = L.flat(); assert.equal(new Set(all).size, all.length); assert.ok(all.every((i) => i >= 0 && i < POSTERS.length)); assert.ok(L.length >= 4); } });
test('screens hang side by side, some round the corner, and neighbours differ', () => {
  const [x, y] = toLocal(-73.98565, 40.7577), F = [], block = (x0, y0, w, d, h) => F.push(x0, y0, x0 + w, y0, h, x0 + w, y0, x0 + w, y0 + d, h, x0 + w, y0 + d, x0, y0 + d, h, x0, y0 + d, x0, y0, h); // counter-clockwise, as the maps have it
  for (let i = -2; i < 3; i++) { block(x - 52, y + i * 42, 30, 34, 40 + i * 6); block(x + 18, y + i * 42, 34, 34, 70 - i * 8); } const { boards, bands } = arrange(F); assert.ok(boards.length > 40, `${boards.length} screens`); assert.ok(bands.length);
  const S = boards.filter((b) => b.shape < 3), stock = []; for (const b of S) { if (b.twin) b.pair = b.twin.pair; else choose(b, stock); stock.push(b); } const same = (a, b) => a !== b && a.shape === b.shape && a.pair === b.pair && a.twin !== b && b.twin !== a;
  for (const b of S) { assert.ok([b.x, b.y, b.z, b.w, b.H, b.D].every(Number.isFinite)); assert.ok(b.z - b.H / 2 > 4.5, 'above the shops'); assert.ok(Math.abs(b.w * (b.u1 - b.u0 ? 1 / (b.u1 - b.u0) : 1) / b.H - [1, 2, 0.5][b.shape]) < 0.35, `shape ${b.shape}: ${b.w} x ${b.H}`); let near = 1e9; for (const o of S) { if (same(b, o)) near = Math.min(near, Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z)); if (o === b || Math.abs(b.nx - o.nx) > 0.1 || Math.abs((o.x - b.x) * b.nx + (o.y - b.y) * b.ny) > 1) continue; const u = Math.abs((o.x - b.x) * b.tx + (o.y - b.y) * b.ty); assert.ok(u > (b.w + o.w) / 2 - 0.05 || Math.abs(o.z - b.z) > (b.H + o.H) / 2 - 0.05, 'no screen over another'); } assert.ok(near > 13, `the same picture ${near.toFixed(0)} m away`); }
  const round = S.filter((b) => b.twin); assert.ok(round.length > 0, 'one goes round a corner'); for (const b of round) { const a = b.twin; assert.equal(a.u1, b.u0); assert.equal(a.H, b.H); assert.ok(Math.hypot(a.x + a.tx * a.w / 2 + a.nx * a.D - (b.x - b.tx * b.w / 2 + b.nx * b.D), a.y + a.ty * a.w / 2 + a.ny * a.D - (b.y - b.ty * b.w / 2 + b.ny * b.D)) < 0.05, 'its halves meet'); }
});
