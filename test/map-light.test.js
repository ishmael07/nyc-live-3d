// The light on the map's houses: a low sun, glass towers by day, a city of small lights at night.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { env, updateEnv } from '../src/env.js';
import * as houses from '../src/city/buildings.js';
const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), SH = read('city/shaders.js'), MAT = read('walk/city/material.js');
const at = (deg) => { let a = Date.parse('2026-12-28T18:00:00Z'), b = Date.parse('2026-12-28T23:00:00Z'); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; updateEnv(new Date(m)); if (env.altDeg > deg) a = m; else b = m; } return env; };

test('a tile of towers throws its shadows wherever they fall, not only near its middle', () => {
  const v = (x, y, z) => ({ x, y, z }), s = Math.SQRT1_2, L = { lx: v(0, 1, 0), ly: v(-s, 0, s), lz: v(s, 0, s), x: 0, y: 0, z: 0, r: 500 };
  assert.ok(houses.throwsInto, 'the map asks what reaches the picture of the shadows'); assert.ok(houses.throwsInto(L, 3000, 0, 100, 3700, 3700, 100), 'its middle is three kilometres away, its houses stand here');
  assert.ok(!houses.throwsInto(L, 0, 9000, 100, 3700, 3700, 100), 'beside the picture'); assert.ok(!houses.throwsInto(L, -6000, 0, 50, 300, 300, 50), 'far behind it, away from the sun'); assert.ok(houses.throwsInto(L, 0, 0, 20, 50, 50, 20));
});

test('under a low sun the shade is blue and the light goes out with the sun', () => {
  const [r, g, b] = houses.LOWSKY || [1, 1, 1]; assert.ok(b > g && g > r && b / r > 1.2, `the open sky ${r} ${g} ${b}`); assert.match(SH, /uniform float uLow;/);
  const h = Math.asin(at(4).sunDir.z) * 57.2958; assert.ok(Math.abs(h - 4) < 0.7, `a sun of four degrees throws shadows of four degrees, not ${h.toFixed(1)}`);
  let last = 9; for (const d of [6, 4, 2, 1, 0, -1, -1.9]) { const k = at(d).sunIntensity; assert.ok(k <= last + 1e-6, `${d}: ${k}`); last = k; } const before = at(-1.95).sunIntensity, after = at(-2.05).sunIntensity; assert.ok(before < 0.4 && Math.abs(before - after) < 0.1, `where the light changes its place it is weak: ${before.toFixed(2)} ${after.toFixed(2)}`);
  assert.ok(Math.abs(at(20).sunIntensity - 2.5) < 1e-6, 'the full day stays'); assert.ok(Math.abs(at(-20).sunIntensity - 0.35) < 0.02, 'and the night');
});

test('the bars of a glass tower seen from the air by day are thin and grey, on foot as they were', () => {
  const m = /up_=(uUnder<\.5\?uHi\.x\*\(1\.-uNight\):0\.), dx=min\(proud\*abs\(v\.x\/v\.z\),l\*\.85\)\*\(1\.-(\.\d+)\*up_\)/.exec(MAT); assert.ok(m, 'they stand out less'); assert.ok(+m[2] >= 0.4);
  const c = /if\(!own&&up_>0\.\)\{[^}]*min\(lm\*(\.\d+),(\.\d+)\),up_\); \}/.exec(MAT); assert.ok(c && +c[1] <= 0.6 && +c[2] <= 0.2, 'and are no brighter than aluminium against the sky');
  const g = /\*\(1\.-(\.\d+)\*\(1\.-night\)\*\(1\.-uLow\)\)\+uSunCol/.exec(SH); assert.ok(g && +g[1] >= 0.25, 'the panes of the map are darker by day, as they are near');
});
