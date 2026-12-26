// The one wind: the same numbers in the page and in the shader, no jump where its way starts again, and its mean is what the weather asked for.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { BOX, GLSL_WIND, SHARE, WAVES, createWind } from '../src/walk/gfx/wind.js';
const make = () => { const U = { uWindV: { value: new THREE.Vector4(0, 0, 0, 1) }, uWindR: { value: new THREE.Vector4() } }; return { U, w: createWind({ U }) }; }, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} for ${b}`);

/** The text of the shader, run here: its few words are turned into ours, numbers with a point become 32 bit after every step that matters. */
function chip(U) {
  const F = Math.fround, V = U.uWindV.value, R = U.uWindR.value, src = GLSL_WIND, num = (re) => Number(re.exec(src)[1]), [k0, k1] = [...src.matchAll(/windNoise\(p\*([\d.]+),(\d+)\.\)/g)].map((m) => [+m[1], +m[2]]), sh = [...src.matchAll(/([\d.]+)\*windNoise/g)].map((m) => +m[1]);
  const A = num(/u\.x\*(\d+)u/), B = num(/u\.y\*(\d+)u/), C = num(/\)\*(\d+)u;/), s1 = num(/h>>(\d+)u\)\)\*/), s2 = num(/h>>(\d+)u\)\)&/), mask = num(/&(\d+)u/), K = num(/\^(0x[0-9a-f]+)u/), half = num(/\/([\d.]+)-1\.;/);
  const roll = (x, y, n) => { const m = (v) => Math.trunc(F(F(v + 0.5) - F(n * Math.floor(F(F(v + 0.5) / n))))); let h = (Math.imul(m(x), A) ^ Math.imul(m(y), B) ^ K) >>> 0; h = Math.imul(h ^ (h >>> s1), C) >>> 0; return F(F(((h ^ (h >>> s2)) & mask) / half) - 1); }, mix = (a, b, t) => a + (b - a) * t;
  const noise = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y), e = (f) => f * f * (3 - 2 * f), u = e(F(x - i)), v = e(F(y - j)); return mix(mix(roll(i, j, n), roll(i + 1, j, n), u), mix(roll(i, j + 1, n), roll(i + 1, j + 1, n), u), v); };
  return (x, y) => { const px = F(F(x) - F(R.x)), py = F(F(y) - F(R.y)); return 1 + V.w * (sh[0] * noise(F(px * F(k0[0])), F(py * F(k0[0])), k0[1]) + sh[1] * noise(F(px * F(k1[0])), F(py * F(k1[0])), k1[1])); };
}
test('the shader and the page give the same wind, also far from the middle of the map', () => {
  const { U, w } = make(), glsl = chip(U); let far = 0; for (let i = 0; i < 4000; i++) { if (i % 40 === 0) { w.set({ mean: (i % 13) + 0.5, from: i * 7.3 }); w.step(3.7); } const x = Math.sin(i * 1.7) * 22000, y = Math.cos(i * 2.9) * 24000; far = Math.max(far, Math.abs(glsl(x, y) - w.gust(x, y))); } assert.ok(far < 2e-3, `${far}`);
  for (const n of ['gustAt', 'windAt', 'uWindV', 'uWindR']) assert.ok(GLSL_WIND.includes(n)); for (const l of WAVES) near(BOX / l, Math.round(BOX / l), 1e-9);
});
test('nothing jumps: not where the way starts again, not when the wind turns or rises', () => {
  const { U, w } = make(), R = U.uWindR.value, dt = 1 / 60; w.set({ mean: 9 }); let last = w.gust(8123.4, -5210.7), turns = 0, was = R.z; const drop = (b) => { const q = ((3 + R.x) % b + b) % b; return q; }; let d = [26, 78, 32, 104].map(drop);
  for (let i = 0; i < 60 * 400; i++) { if (i % 900 === 0) w.set({ mean: 2 + (i / 900) % 14, from: i / 10 }); w.step(dt, 8123.4, -5210.7); const g = w.gust(8123.4, -5210.7); assert.ok(Math.abs(g - last) < 0.06, `step ${g - last}`); last = g; if (R.z < was) turns++; was = R.z; near(w.here, w.mean * g, 1e-12);
    const e = [26, 78, 32, 104].map(drop); e.forEach((q, k) => { const b = [26, 78, 32, 104][k], s = Math.abs(q - d[k]); assert.ok(Math.min(s, b - s) < 0.3, `a drop in a box of ${b} m jumps by ${s}`); }); d = e; }
  assert.ok(turns > 1, 'it has come round');
});
test('the mean is what was asked for, gusts are felt, a steady wind is steady', () => {
  const { w } = make(); w.set({ mean: 6, from: 270 }); near(w.dir[0], 1, 1e-9); near(w.dir[1], 0, 1e-9); assert.equal(w.from, 270); let s = 0, lo = 9, hi = 0, n = 0; for (let x = 0; x < BOX; x += 7.7) for (let y = 0; y < BOX; y += 9.1) { const g = w.gust(x, y); s += g; n++; lo = Math.min(lo, g); hi = Math.max(hi, g); } near(s / n, 1, 0.02); assert.ok(lo > 1 - SHARE[0] - SHARE[1] && lo < 0.65 && hi > 1.35 && hi < 1.61, `${lo} ${hi}`);
  const v = w.at(10, 20); near(v[0], 6 * w.gust(10, 20), 1e-9); near(v[1], 0, 1e-9); w.set({ gusty: 0 }); assert.deepEqual(w.at(99, 3).map((q) => +q.toFixed(9) + 0), [6, 0]); w.set({ mean: NaN }); assert.equal(w.mean, 6); w.set({ mean: -4 }); assert.equal(w.mean, 0);
});
test('the weather feeds it, and nobody on the street notices yet', async () => {
  const src = fs.readFileSync(new URL('../src/walk/weather.js', import.meta.url), 'utf8').replace(/\/\/.*/g, ''); assert.ok(/wind\.set\(\{ mean/.test(src) && /wind\.step\(dt/.test(src)); assert.ok(!/w\.wind/.test(src), 'bubbles and talk are as they were'); const { words } = await import('../src/walk/play/folk/say.js'); assert.ok(!words({ W: { wind: 1.5 } }).has('wind')); assert.ok(words({ W: { wind: 1.5 + 8 } }).has('wind'), 'the front of a storm would be something to talk about');
});
test('its text may stand twice in one shader', () => {
  const run = (s) => { const def = new Set(), on = [true]; return s.split('\n').filter((l) => { const m = /^#(\w+) ?(\w*)/.exec(l); if (!m) return on.at(-1); if (m[1] === 'ifndef') on.push(on.at(-1) && !def.has(m[2])); else if (m[1] === 'endif') on.pop(); else if (on.at(-1)) def.add(m[2]); return false; }).join('\n'); };
  const one = run(GLSL_WIND), two = run(`void a(){}${GLSL_WIND}void b(){}${GLSL_WIND}`); for (const w of ['uniform vec4 uWindV', 'float windRoll(', 'float windNoise(', 'float gustAt(', 'vec2 windAt(']) { assert.equal(one.split(w).length, 2, w); assert.equal(two.split(w).length, 2, w); } assert.ok(two.includes('void b(){}'));
});
