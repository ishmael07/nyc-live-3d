// The hunter for frames that jump finds what was planted in pictures made by hand, and nothing in clean ones.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as X from '../scripts/hunt/pixels.mjs';
const W = 160, H = 96, rnd = X.seeded(3), base = (add = 0) => { const p = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = 90 + 30 * Math.sin(x * 0.13) + 20 * Math.sin(y * 0.21) + add; p[i] = v; p[i + 1] = v * 0.95; p[i + 2] = v * 0.9; p[i + 3] = 255; } return p; };
const noise = (p, k = 1) => { const q = p.slice(); for (let i = 0; i < q.length; i++) if (i % 4 < 3) q[i] = Math.max(0, Math.min(255, q[i] + Math.round((rnd() * 2 - 1) * k))); return q; };
const box = (p, x0, y0, w, h, v) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) for (let k = 0; k < 3; k++) p[(y * W + x) * 4 + k] = v; return p; };
const plain = (z = 20) => new Float32Array(W * H).fill(z);

test('a clean pair with a step of noise is no finding of any kind', () => {
  const a = base(), b = noise(a), c = noise(a), d = plain(); assert.equal(X.unequal(a, b, 1), 0); assert.equal(X.pop(a, b, W, H).score, 0); assert.equal(X.holes(d, W, H).length, 0); assert.equal(X.dots(b, W, H).length, 0); assert.equal(X.grain(b, W, H).length, 0);
  assert.equal(X.dead(a, d, W, H).length, 0); assert.equal(X.shimmer(a, b, c, W, H).length, 0); assert.equal(X.ties(a, b, d, W, H).length, 0);
});
test('the share of the picture that has lost its past', () => { const m = new Float32Array(40); assert.equal(X.doubt(m), 0); m[3] = 0.35; m[7] = 0.6; assert.equal(X.doubt(m), 0.2); });
test('a thing that pops up is found with its place', () => { const q = X.pop(base(), box(base(), 64, 32, 20, 20, 230), W, H); assert.ok(q.score > 1, `score ${q.score}`); assert.deepEqual([q.tiles[0].x, q.tiles[0].y], [4, 2]); assert.equal(X.pop(base(), box(base(), 64, 32, 20, 20, 230), W, H, { far: () => 3, past: 4 }).score, 0, 'he has gone past it'); assert.equal(X.pop(base(), box(base(), 64, 32, 20, 20, 230), W, H, { far: () => 5, past: 4 }).score, q.score); });
test('a crack in the ground is a hole, a wire before the sky is none', () => {
  const d = plain(12); for (let x = 40; x < 60; x++) d[50 * W + x] = 900; const L = X.holes(d, W, H); assert.equal(L.length, 1); assert.equal(L[0].n, 20); const s = plain(1e5); for (let x = 0; x < W; x++) s[30 * W + x] = 15; assert.equal(X.holes(s, W, H).length, 0, 'sky round a wire');
  const e = plain(12); for (let y = 0; y < 48; y++) for (let x = 0; x < W; x++) e[y * W + x] = 1e5; assert.equal(X.holes(e, W, H).length, 0, 'the edge of a roof');
});
test('ties of depth are found on surfaces and not at edges', () => { const a = base(), b = box(a.slice(), 30, 30, 8, 6, 10), d = plain(); assert.equal(X.ties(a, b, d, W, H)[0].n, 48); for (let y = 28; y < 40; y++) for (let x = 28; x < 40; x += 2) d[y * W + x] = 60; assert.equal(X.ties(a, b, d, W, H).length, 0); });
test('dots, a grid of dots, a dead tile and broken numbers', () => {
  const a = base(); box(a, 50, 50, 1, 1, 255); box(a, 12, 7, 1, 1, 0); assert.equal(X.dots(a, W, H).length, 2);
  const g = base(); for (let y = 32; y < 64; y++) for (let x = 64; x < 96; x++) if ((x + y) & 1) for (let k = 0; k < 3; k++) g[(y * W + x) * 4 + k] += 14; assert.ok(X.grain(g, W, H).length >= 4);
  assert.equal(X.dead(box(base(), 32, 48, 16, 16, 0), plain(), W, H).length, 1); assert.deepEqual(X.broken(new Uint16Array([0x3c00, 0x7e00, 0, 0x3c00, 0xbc00, 0x3c00, 0x7c00, 0x7e00])), { bad: 2, less: 1 }); assert.equal(X.unreal(new Float32Array([1, NaN, 2, NaN, 0, 1, Infinity, 0])), 2);
});
test('in a film only the frame that jumps is told, not the way the camera goes', () => {
  // a pattern that moves three points a frame, and a box that is suddenly there in the seventh picture
  const view = (f, extra) => { const p = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = x + f * 3, v = 110 + 40 * Math.sin(s * 0.3) + 25 * Math.sin(y * 0.4); const i = (y * W + x) * 4; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; if (extra && s > 80 && s < 100 && y > 40 && y < 60) p[i] = p[i + 1] = p[i + 2] = 240; } return p; };
  const mv = new Float32Array(W * H * 4); for (let i = 0; i < mv.length; i += 4) mv[i] = (-3 / W) * 2; const L = []; for (let f = 1; f < 14; f++) L.push(X.owed(view(f, f >= 7), view(f - 1, f - 1 >= 7), W, H, mv, W, H)); const J = X.jumps(L); assert.ok(J.length >= 1); for (const j of J) assert.equal(j.f, 6);
});
test('steps and flashes of the whole picture', () => {
  assert.deepEqual(X.steps([100, 101, 102, 103, 104, 105]), []); const s = X.steps([100, 100.5, 101, 108, 108.4, 109]); assert.equal(s.length, 1); assert.deepEqual([s[0].f, s[0].kind], [3, 'STEP']); const f = X.steps([100, 100, 100, 120, 100, 100]); assert.equal(f.length, 1); assert.deepEqual([f[0].f, f[0].kind], [3, 'FLASH']);
});
test('what is accepted is named with its reason, and every place of the hunt has what it needs', () => {
  const ok = X.accepted(fs.readFileSync(new URL('../scripts/hunt/known.txt', import.meta.url), 'utf8') + '\nPOP mott trees # test'); const q = { kind: 'POP', place: 'mott', hour: 10, q: 'high', what: 'trees at 52 m', score: 4 }; assert.ok(ok(q)); assert.ok(!ok({ ...q, place: 'dumbo' })); const P = JSON.parse(fs.readFileSync(new URL('../scripts/hunt/places.json', import.meta.url), 'utf8')); assert.ok(P.length >= 20);
  for (const p of P) { assert.ok(p.id && p.why && p.hour >= 0 && p.hour < 24, p.id); for (const [a, b] of [p.at, p.look]) assert.ok(a > -74.3 && a < -73.6 && b > 40.45 && b < 40.95, p.id); }
});
test('a cut is told, one place that melts into another is not', () => {
  const a = base(), b = noise(base(110), 60), at = (k) => a.map((v, i) => (i % 4 < 3 ? Math.round(v + (b[i] - v) * k) : 255)), film = (K) => X.cut(K.map(at), W, H); const melt = Array.from({ length: 14 }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * Math.min(i, 10)) / 10));
  assert.equal(film(melt).cut, false); assert.ok(film(melt).step > 0.1, 'though every picture of it changes most of the tiles'); assert.deepEqual([film([0, 0, 0, 1, 1, 1]).cut, film([0, 0, 0, 1, 1, 1]).at], [true, 3]); assert.equal(film([0, 0.1, 0.2, 0.7, 0.8, 0.9, 1]).at, 3); assert.ok(film([0, 0.1, 0.2, 0.7, 0.8, 0.9, 1]).cut); assert.equal(X.cut([a, noise(a), noise(a)], W, H).cut, false);
});
