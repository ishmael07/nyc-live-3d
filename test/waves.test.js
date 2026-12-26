// The waves of the water: they run as water runs, they lift what floats by the same amount the shader draws, and nothing races or jumps when the wind turns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pondIce, wetNear } from '../src/walk/water.js';
import { createWaves, modes, runs, swell, heave, chop, LONG, TILES, SWELL, GLSL_SWELL } from '../src/walk/gfx/waves.js';

test('waves run as fast as waves of their length do, and the slopes of a picture are those that were measured', () => {
  assert.ok(Math.abs(runs((2 * Math.PI) / 100) / ((2 * Math.PI) / 100) - 12.5) < 0.1, 'a wave of 100 m: 12.5 m/s'); assert.ok(Math.abs(runs((2 * Math.PI) / 0.017) / ((2 * Math.PI) / 0.017) - 0.23) < 0.01, 'none is slower than 23 cm/s');
  for (const T of TILES) { const w = modes(T, 36, 3); assert.equal(w.length, 36); assert.ok(w.every((m) => Number.isInteger(m.nx) && Number.isInteger(m.ny)), 'whole waves: the picture repeats without a seam'); assert.ok(Math.abs(w.reduce((a, m) => a + (m.a * m.k) ** 2 / 2, 0) / T.mss - 1) < 1e-9); const down = w.reduce((a, m) => a + (m.nx * Math.cos(T.turn) - m.ny * Math.sin(T.turn) > 0 ? 1 : 0), 0); assert.ok(down > 24, `most run with the wind: ${down} of 36`); }
  const all = TILES.reduce((a, T) => a + T.mss, 0); assert.ok(all > 0.02 && all < 0.03, 'Cox and Munk at 5 m/s: .0286 with everything that is finer still'); assert.ok(chop(0) < 0.4 && Math.abs(chop(5) - 1) < 0.01 && chop(12) > 1.4);
});
test('what floats rises and falls with the water one sees', () => {
  const W = createWaves({ low: true }); W.set(1200, -3400, 5, 0.83, -0.56, 10); let top = -9, low = 9; for (let i = 0; i < 4000; i++) { const h = swell(1200 + Math.sin(i) * 80, -3400 + Math.cos(i * 1.3) * 80, 1200, -3400); top = Math.max(top, h); low = Math.min(low, h); } assert.ok(top > 0.05 && top < 0.12 && low < -0.04 && low > -0.12, `${low.toFixed(3)} to ${top.toFixed(3)} m`); assert.ok(top > -low, 'crests are higher than troughs are deep');
  // the shader's sum, written out once more
  const card = (px, py) => { let h = 0; for (const q of SWELL.uLong.value) { const a = q.x * px + q.y * py - q.w, m = Math.hypot(q.x, q.y) * q.z, s = Math.sin(a); h += q.z * (s - m * (0.5 - s * s)); } return h; }; assert.match(GLSL_SWELL, /q\.z\*\(s-m\*\(\.5-s\*s\)\)/); for (let i = 0; i < 50; i++) assert.ok(Math.abs(card(i, -i * 2) - swell(1200 + i, -3400 - i * 2, 1200, -3400)) < 1e-12);
  // its slope is the slope of its height
  const q = SWELL.uLong.value[0], e = 1e-4, sx = (card(3 + e, 4) - card(3 - e, 4)) / (2 * e); let g = 0; for (const p of SWELL.uLong.value) { const a = p.x * 3 + p.y * 4 - p.w, m = Math.hypot(p.x, p.y) * p.z; g += p.x * p.z * (Math.cos(a) + 2 * m * Math.sin(a) * Math.cos(a)); } assert.ok(Math.abs(sx - g) < 1e-6 && q.z > 0); W.dispose();
  assert.ok(heave(15) <= 3.2 && heave(0) > 0 && LONG.length === 4);
});
test('a wave stays where it is when the player walks, and nothing races when the wind turns', () => {
  const W = createWaves({ low: true }), at = (t) => swell(5000, 7000, W.uniforms.uEyeP.value.x, W.uniforms.uEyeP.value.y); W.set(4990, 7003, 5, 1, 0, 20); const a = at(); W.set(5010, 6990, 5, 1, 0, 20); assert.ok(Math.abs(at() - a) < 1e-9, 'seen from another place it is the same');
  let was = at(), most = 0; for (let i = 1; i < 60 * 90; i++) { const t = 20 + i / 60, g = Math.min(2.6, i / 1200); W.set(5010, 6990, 5 + 3 * Math.sin(i / 700), Math.cos(g), Math.sin(g), t); const h = at(); most = Math.max(most, Math.abs(h - was)); was = h; } assert.ok(most < 0.006, `at most ${(most * 1000).toFixed(1)} mm from one picture to the next while the wind goes round`); assert.ok(Math.hypot(W.dir[0] - Math.cos(2.6), W.dir[1] - Math.sin(2.6)) < 0.9, 'and in the end the waves have gone round too'); W.dispose();
});
test('ponds freeze in winter and never in summer, and snow on the lawns means that the ice is thicker', () => {
  assert.equal(pondIce(196), 0); assert.equal(pondIce(309), 0); assert.equal(pondIce(108), 0); assert.ok(pondIce(25) > 0.5 && pondIce(25) < 0.7); assert.ok(pondIce(360) > 0.02 && pondIce(360) < 0.3, `${pondIce(360)}`); assert.ok(pondIce(25, 1) >= 0.99); assert.ok(pondIce(196, 1) < 0.4);
  let was = pondIce(1); for (let d = 1; d < 366; d++) { const v = pondIce(d); assert.ok(Math.abs(v - was) < 0.04, `day ${d}`); was = v; } assert.ok(Math.abs(was - pondIce(1)) < 0.04, 'no step at New Year');
});
test('where no water is near its waves are not drawn', () => {
  const n = 64, d = new Uint8Array(n * n), b = { x: -3200, y: 3200, z: 6400, w: 6400 }; d[10 * n + 40] = 128; const x = -3200 + 40.5 * 100, y = 3200 - 10.5 * 100; assert.ok(wetNear(d, n, b, x, y)); assert.ok(wetNear(d, n, b, x + 100, y - 100)); assert.ok(!wetNear(d, n, b, x + 250, y)); assert.ok(wetNear(null, n, b, 0, 0), 'not known yet'); assert.ok(wetNear(d, n, b, 9000, 0), 'beyond the edge of the map');
});
test('spray: only where a wall stands in water, only when it blows, most where the wind drives the waves against it', async () => {
  const { wallsOf, hits } = await import('../src/walk/gfx/spray.js'), n = 21, brim = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) brim[j * n + i] = i >= 10 ? 255 : 0; const wall = []; for (let y = 2; y < 18; y += 2) wall.push(100 + 9.6, 200 + y, 100 + 9.6, 200 + y + 2);
  const c = { ox: 100, oy: 200, brim, tall: 4, walls: Float32Array.from([101, 201, 105, 201, ...wall, 103, 202, 103, 214]) }, L = wallsOf(c, 1, n); assert.ok(L.length >= 3 && L.length <= 5, `${L.length}`); assert.ok(L.every((w) => w[2] > 0.99 && Math.abs(w[3]) < 0.01 && Math.abs(w[0] - 109.6) < 0.01), 'they look out over the water'); assert.deepEqual(wallsOf({ ...c, brim: null }), []);
  assert.equal(hits(5, 1, 0, -1, 0), 0); assert.ok(hits(12, 1, 0, -1, 0) > 2.5 * hits(12, 1, 0, 1, 0)); assert.ok(hits(12, 1, 0, 1, 0) > 0);
});
test('no grid of dots on the water: far out every pixel takes the same rays, and no pixel has steps of its own', () => {
  const s = readFileSync(new URL('../src/walk/water.js', import.meta.url), 'utf8'), grain = [...s.matchAll(/ignW\(/g)].length;
  assert.match(s, /even=smoothstep\(40\.,220\.,dist\)/); assert.equal(grain, [...s.matchAll(/mix\(ignW\([^)]*\),\.5,even/g)].length, 'grain that is not taken back far out'); assert.match(s, /float reach\(vec3 P, vec3 R\)/);
});
