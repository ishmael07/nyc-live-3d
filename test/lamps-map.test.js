// The street lamps of the map shine in the colour of those of the near view (src/city/lamp.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LAMP, WIDE, SHOWN, GLSL_LAMP, GLSL_WIDE } from '../src/city/lamp.js';
import * as S from '../src/city/shaders.js';
import * as K from '../src/city/kerbs.js';
import { TOWN } from '../src/walk/lamps.js';
import { whiteOf } from '../src/walk/gfx/atmo.js';

const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('one colour of the street lamps for the map and the near view', () => {
  const n = /l\[3\] = m \* \(c \? c\[0\] : ([\d.]+) - ([\d.]+) \* k\); l\[4\] = m \* \(c \? c\[1\] : ([\d.]+) \+ ([\d.]+) \* k\); l\[5\] = m \* \(c \? c\[2\] : ([\d.]+) \+ ([\d.]+) \* k\)/.exec(read('walk/lamps.js')).slice(1).map(Number), wb = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }; whiteOf([0.029, 0.032, 0.051], [0, 0, 0], 1, wb, 0, TOWN);
  const seen = (k) => { const c = [(n[0] - n[1] * k) * wb.x, (n[2] + n[3] * k) * wb.y, (n[4] + n[5] * k) * wb.z], m = Math.max(...c); return c.map((v) => v / m); }, home = seen(0), mid = seen(0.6), shops = seen(0.95);
  for (let j = 0; j < 3; j++) { assert.ok(Math.abs(LAMP[j] - mid[j]) < 0.03, `${LAMP} is not ${mid}`); assert.ok(Math.abs(WIDE[j] - shops[j]) < 0.04, `${WIDE} is not ${shops}`); assert.ok(LAMP[j] >= home[j] - 1e-6); } assert.ok(WIDE[2] > 0.9, 'white on an avenue');
});
test('every wall, tree, car and street of the map takes that colour, none has one of its own', () => {
  for (const [name, t] of Object.entries({ houses: S.BUILD_FS, twigs: S.TWIG_FS, tree: K.TREE_FS, bare: K.BARE_FS, car: K.CAR_FS, 'a car near by': K.CARN_FS, post: K.POST_FS, pools: K.GLOW_VS })) assert.ok(t.includes(GLSL_LAMP), name); assert.ok(K.GLOW_VS.includes(GLSL_WIDE)); for (const f of ['shaders', 'kerbs', 'style']) assert.ok(!/1\.,\.87,\.70|255, 222, 184/.test(read(`city/${f}.js`)), f);
  assert.match(read('city/style.js'), /0\.16 \* SHOWN\[1\] \* lamp/); assert.match(read('city/style.js'), /0\.16 \* SHOWN\[2\] \* lamp/); assert.ok(SHOWN[2] > 0.88 && SHOWN[2] < SHOWN[1]);
});
