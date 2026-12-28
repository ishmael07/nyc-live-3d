// The screens of Times Square: every picture has its place in the big one, screens do not overlap, and no two near each other can show the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { toLocal } from '../src/geo.js';
import { POSTERS, RECTS } from '../src/walk/posters.js';
import fs from 'node:fs';
import { PAIRS, SCREEN, arrange, choose } from '../src/walk/billboards.js';

test('the pictures lie side by side in the big one', () => {
  assert.ok(POSTERS.length >= 30, `${POSTERS.length} pictures`); assert.ok(RECTS.every(Boolean)); for (let i = 0; i < RECTS.length; i++) { const [x, y, w, h] = RECTS[i]; assert.ok(x >= 0 && y >= 0 && x + w <= 1 && y + h <= 1); for (let j = 0; j < i; j++) { const [u, v, a, b] = RECTS[j]; assert.ok(x + w <= u + 1e-9 || u + a <= x + 1e-9 || y + h <= v + 1e-9 || v + b <= y + 1e-9, `${i} covers ${j}`); } }
});
test('two screens with different pairs share no picture', () => { for (const [k, L] of PAIRS.entries()) { if (k === 3) continue; const all = L.flat(); assert.equal(new Set(all).size, all.length); assert.ok(all.every((i) => i >= 0 && i < POSTERS.length)); assert.ok(L.length >= (k === 4 ? 2 : 4)); } });
test('screens hang side by side, some round the corner, and neighbours differ', () => {
  const [x, y] = toLocal(-73.98565, 40.7577), F = [], block = (x0, y0, w, d, h) => F.push(x0, y0, x0 + w, y0, h, x0 + w, y0, x0 + w, y0 + d, h, x0 + w, y0 + d, x0, y0 + d, h, x0, y0 + d, x0, y0, h); // counter-clockwise, as the maps have it
  for (let i = -2; i < 3; i++) { block(x - 52, y + i * 42, 30, 34, 40 + i * 6); block(x + 18, y + i * 42, 34, 34, 70 - i * 8); } const { boards, bands } = arrange(F); assert.ok(boards.length > 40, `${boards.length} screens`); assert.ok(bands.length);
  const S = boards.filter((b) => b.shape < 3), stock = []; for (const b of S) { if (b.twin) b.pair = b.twin.pair; else choose(b, stock); stock.push(b); } const same = (a, b) => a !== b && a.shape === b.shape && a.pair === b.pair && a.twin !== b && b.twin !== a;
  for (const b of S) { assert.ok([b.x, b.y, b.z, b.w, b.H, b.D].every(Number.isFinite)); assert.ok(b.z - b.H / 2 > 4.5, 'above the shops'); assert.ok(Math.abs(b.w * (b.u1 - b.u0 ? 1 / (b.u1 - b.u0) : 1) / b.H - [1, 2, 0.5][b.shape]) < 0.35, `shape ${b.shape}: ${b.w} x ${b.H}`); let near = 1e9; for (const o of S) { if (same(b, o)) near = Math.min(near, Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z)); if (o === b || Math.abs(b.nx - o.nx) > 0.1 || Math.abs((o.x - b.x) * b.nx + (o.y - b.y) * b.ny) > 1) continue; const u = Math.abs((o.x - b.x) * b.tx + (o.y - b.y) * b.ty); assert.ok(u > (b.w + o.w) / 2 - 0.05 || Math.abs(o.z - b.z) > (b.H + o.H) / 2 - 0.05, 'no screen over another'); } assert.ok(near > 13, `the same picture ${near.toFixed(0)} m away`); }
  const round = S.filter((b) => b.twin); assert.ok(round.length > 0, 'one goes round a corner'); for (const b of round) { const a = b.twin; assert.equal(a.u1, b.u0); assert.equal(a.H, b.H); assert.ok(Math.hypot(a.x + a.tx * a.w / 2 + a.nx * a.D - (b.x - b.tx * b.w / 2 + b.nx * b.D), a.y + a.ty * a.w / 2 + a.ny * a.D - (b.y - b.ty * b.w / 2 + b.ny * b.D)) < 0.05, 'its halves meet'); }
});
const { great, SCREENS, NEWS, fit } = await import('../src/walk/billboards.js'), { readFileSync } = await import('node:fs');
const fronts = JSON.parse(readFileSync(new URL('./fixtures/square-fronts.json', import.meta.url))).chunks, G = great(), square = [...G]; for (const F of fronts) square.push(...arrange(F, G).boards);
test('the great screens: at least 25 of the real ones, flat pictures hardly stretched, pieces round a corner joined, none over another', () => {
  assert.ok(new Set(SCREENS.map((s) => s[0])).size >= 25 || SCREENS.length >= 25, `${SCREENS.length} rows`); for (const b of G) { for (const k of ['x', 'y', 'z', 'w', 'H', 'D', 'tx', 'ty', 'nx', 'ny']) assert.ok(Number.isFinite(b[k]), k); assert.ok(Math.abs(b.nx - b.ty) < 1e-6 && Math.abs(b.ny + b.tx) < 1e-6, 'looks away from its wall'); }
  for (let i = 0; i < G.length; i++) for (let j = 0; j < i; j++) { const a = G[i], b = G[j]; if (a.tx * b.tx + a.ty * b.ty < 0.995 || Math.abs((a.x - b.x) * b.nx + (a.y - b.y) * b.ny + a.D - b.D) > 0.15) continue; const u = Math.abs((a.x - b.x) * b.tx + (a.y - b.y) * b.ty); assert.ok(u > (a.w + b.w) / 2 - 0.1 || Math.abs(a.z - b.z) > (a.H + b.H) / 2 - 0.1, `${i} lies over ${j}`); }
  for (const b of G) if (b.shape !== NEWS) { const [x, y] = fit(b.shape, (b.len || b.w / (b.u1 - b.u0)) / b.H, b.flat); assert.ok(x > 0.3 && y > 0.3, 'no picture is cut down to a strip'); }
});
test('between 43 and 47 St at least 70 % of the fronts on the square carry light', () => {
  const A = toLocal(-73.9869, 40.7554), B = toLocal(-73.98475, 40.75935), l = Math.hypot(B[0] - A[0], B[1] - A[1]), U = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], T = (x, y) => (x - A[0]) * U[0] + (y - A[1]) * U[1], V = (x, y) => (x - A[0]) * U[1] - (y - A[1]) * U[0], t0 = T(...toLocal(-73.986, 40.75715)), t1 = T(...toLocal(-73.98503, 40.7598)); let all = 0, lit = 0;
  for (const F of fronts) for (let i = 0; i < F.length; i += 5) { const [ax, ay, bx, by, h] = F.slice(i, i + 5), len = Math.hypot(bx - ax, by - ay); if (len < 3 || h < 8) continue; const tx = (bx - ax) / len, ty = (by - ay) / len, t = T((ax + bx) / 2, (ay + by) / 2), v = V((ax + bx) / 2, (ay + by) / 2); if (t < t0 || t > t1 || Math.abs(v) > 62 || (ty * U[1] + tx * U[0]) * -Math.sign(v) < 0.75) continue;
    for (let u = 0.5; u < len; u++) for (let z = 6; z < Math.min(h, 34); z++) { all++; const x = ax + tx * u, y = ay + ty * u; if (square.some((b) => Math.abs((x - b.x) * b.tx + (y - b.y) * b.ty) < b.w / 2 + 0.3 && Math.abs(z - b.z) < b.H / 2 + 0.3 && b.tx * tx + b.ty * ty > 0.8 && Math.abs((x - b.x) * b.nx + (y - b.y) * b.ny + 5) < 9)) lit++; } }
  assert.ok(all > 5000, `${all} square metres`); assert.ok(lit / all > 0.7, `${Math.round((lit / all) * 100)} %`);
});
test('no picture is shown twice at the same time within 25 metres on the square', () => {
  const stock = [], S = square.filter((b) => b.shape !== NEWS); for (const b of S) { const a = b.twin || b.mate; if (a) b.pair = a.pair; else choose(b, stock); stock.push(b); } const M = S.filter((b) => !b.twin && !b.mate); let near = 1e9;
  for (let i = 0; i < M.length; i++) for (let j = 0; j < i; j++) { const a = M[i], b = M[j]; if (a.shape === b.shape && a.pair === b.pair && a.flip === b.flip) near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); } assert.ok(near > 25, `${near.toFixed(0)} m`);
});
test('every screen hangs up with the picture that the map from above shows, in whatever order the blocks arrive', async () => {
  const { asMapped } = await import('../src/walk/billboards.js'), { mood } = await import('../src/walk/lamps.js'), { W } = await import('../src/walk/shade.js'), DATA = JSON.parse(fs.readFileSync(new URL('../src/city/screens.json', import.meta.url))), CH = JSON.parse(fs.readFileSync(new URL('./fixtures/square-fronts.json', import.meta.url))).chunks, G = great(), all = [...G]; for (const F of CH) all.push(...arrange(F, G).boards);
  let n = 0; const clock = new Map(); all.forEach((b, i) => { if (b.shape === NEWS || b.twin || b.mate) return; n++; assert.ok(asMapped(b), `no place for ${b.x.toFixed(1)}, ${b.y.toFixed(1)}`); assert.equal(PAIRS[b.shape][b.pair][b.flip ? 1 : 0], DATA.rows[i][11]); const k = `${b.shape}|${b.pair}`; clock.has(k) ? assert.equal(clock.get(k), b.look, 'one pair, one clock') : clock.set(k, b.look); }); assert.ok(n > 150, `${n}`); assert.equal(asMapped({ x: 0, y: 0, z: 9, w: 9, H: 9, shape: 0 }), false);
  assert.match(SCREEN, /mix\(smoothstep\(0\.,\.075,fract\(T\)\),k\?1\.:0\.,uHi\.x\)/); const l = { pics: [[60, 0.31, { r: 1, g: 0.1, b: 0.1 }, { r: 0.1, g: 0.2, b: 1 }]] }; try { W.uHi.value.x = 1; const a = mood(l, 3, [0, 0, 0]); for (let t = 0; t < 60; t += 1.3) assert.deepEqual(mood(l, t, [0, 0, 0]), a, 'nor does its light change'); assert.ok(a[0] > 1.5 && a[2] < 0.5); } finally { W.uHi.value.x = 0; }
});
