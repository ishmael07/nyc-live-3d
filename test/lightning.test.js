// A flash of lightning is seen in the sky, and in all that mirrors the sky at the same moment: windows, cars, the river, puddles.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), createElementNS: () => ({}) };
const { W, HEAD } = await import('../src/walk/shade.js'), { createSky, DOME } = await import('../src/walk/sky.js'), { JOIN } = await import('../src/walk/gfx/passes.js'), { GLSL_SEEN } = await import('../src/walk/gfx/atmo.js'), { FLASH, STRUCK } = await import('../src/walk/gfx/daylight.js'), read = (f) => fs.readFileSync(new URL(`../src/walk/${f}`, import.meta.url), 'utf8');

test('the dome, the windows and the water read one and the same flash', () => {
  const s = createSky(true); assert.equal(s.U.uFlash, W.uFlash); assert.ok(DOME.includes(STRUCK) && FLASH.includes(STRUCK)); assert.ok(HEAD.includes(FLASH) && /uniform vec4[^;]*\buFlash\b/.test(HEAD)); assert.ok(JOIN.includes(FLASH) && /uniform[^;]*\buFlash\b/.test(JOIN)); assert.match(read('view.js'), /uFlash: W\.uFlash/); assert.match(GLSL_SEEN, /return litSky\(/);
});
test('whoever looks into the panorama of the street sees the flash in it', () => {
  const src = ['water.js', 'gfx/mirror.js', 'gfx/daylight.js', 'gfx/passes.js', 'icons/bridges/boats.js'].map((f) => [f, read(f).replace(/\/\/[^\n]*/g, '')]); let n = 0;
  for (const [f, s] of src) for (const m of s.matchAll(/textureLod\(uEnvC,/g)) { n++; assert.ok(/litAll\(/.test(s.slice(Math.max(0, m.index - 8), m.index + 420)), `${f}: ${s.slice(m.index, m.index + 60)}`); } assert.ok(n >= 6);
});
/** The formulas of the shader as plain numbers. */
const js = (name, args) => new Function(...args, `const max=Math.max, exp=Math.exp; return ${name};`), struck = js(STRUCK.replace('dot(d,uFlash.xyz)', 'mu'), ['mu']), sky = (c, w, mu) => c + (c * 2 + 0.69) * w * 0.62 * struck(mu), all = (c, w, mu) => c * (1 + w * (4 + 11 * struck(mu)));
test('a flash by night is far brighter than the sky, in the mirror as well, and without one nothing changes', () => {
  assert.equal(sky(0.01, 0, 1), 0.01); assert.equal(all(0.01, 0, 1), 0.01); assert.ok(sky(0.01, 0.6, 1) > 20 * 0.01); assert.ok(all(0.01, 0.6, 1) > 6 * 0.01); assert.ok(all(0.01, 0.6, -1) < 0.55 * all(0.01, 0.6, 1), 'brightest where it strikes'); assert.ok(all(0.3, 0.12, 1) < 3.2 * 0.3, 'by day it is only a flicker');
  assert.ok(FLASH.includes('(c*2.+vec3(.62,.69,.84))*(uFlash.w*.62*') && FLASH.includes('c*(1.+uFlash.w*(4.+11.*'), 'the numbers above are those of the shader');
});
