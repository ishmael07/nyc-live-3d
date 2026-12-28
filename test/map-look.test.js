// The look of the zoomed-in map: glass that mirrors, windows that burn as on foot, crossings that do not burn out, the light of the great screens, and a near view that is as bright as the map it takes over from.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
globalThis.document ||= { createElement: () => ({ getContext: () => ({}) }) };
const S = await import('../src/city/shaders.js'), K = await import('../src/city/kerbs.js'), Q = await import('../src/city/screens.js'), { eyeOf } = await import('../src/walk/gfx/film.js');
const lamps = fs.readFileSync(new URL('../src/walk/gfx/lamplight.js', import.meta.url), 'utf8');

test('the same office windows burn on the map and on foot: one text for both', () => {
  assert.ok(S.GLSL_BURNS?.length > 300 && lamps.includes(S.GLSL_BURNS), 'burns() of the map is not the one of the game'); assert.ok(S.BUILD_FS.includes(S.GLSL_BURNS) && S.BUILD_FS.split('burns(').length > 3, 'and the walls ask it');
  const chunk = fs.readFileSync(new URL('../src/walk/city/chunk.js', import.meta.url), 'utf8'); assert.ok(chunk.includes('0.42') && S.BUILD_FS.includes('.42*uShare.y'), 'the share of an office house');
});
test('the panes of a tower mirror a sky and a city, and what is finer than a pixel is left out', () => {
  const f = S.BUILD_FS; assert.ok(f.includes('refl=outlook(N,reflect(-V,N)') && !/\bshd\b/.test(f), 'no loose dashes in place of a mirror'); const o = /vec3 outlook\([\s\S]*?\n\}/.exec(f)[0], low = o.replace(/#ifdef HQ[\s\S]*?#endif/g, '');
  assert.ok(o.split('fwidth(').length > 3 && !/fwidth|h12\(|vnoise\(/.test(low), 'a weak phone gets the slope of the sky alone'); assert.ok(!/texture|texelFetch/.test(o), 'no picture is read for it'); assert.match(f, /calm=1\.-smoothstep\([^;]+max\(px\/l,pz\/t\)/, 'the panes hang less crooked the smaller they get');
});
test('a tower of glass is a body: the side in the sun is brighter than the one in the shade, and shadows lie on it', () => { // it had one tone all round, and before the river one seemed to look through it
  const f = S.BUILD_FS, g = /vec3 glass=tint\*light[^;]*;/.exec(f)?.[0] || ''; assert.match(g, /\+uSunCol\*max\(dot\(N,uSun\),0\.\)\*sh\*\.3183\*coat\*\(1\.-night\)\*mix\(vec3\(\.14\),vC\*\.34,\.5\)/, 'the sun itself, behind the shadows');
  const [, share] = /return mix\(c,air,(\.\d+)-/.exec(f); assert.ok(+share <= 0.3, `${share} of every pane is the bare sky, whatever stands before it`); const snow = +/vec3 roof=mix\([^;]*vec3\((\.\d+)\),uCover\.x\)/.exec(f)[1]; assert.ok(snow <= 0.5, 'white roofs in the panes do not look like roofs behind them');
});
test('behind glass live people too: their lamps have the colours of all the others, and from afar the house is as bright as from close by', () => {
  const f = S.BUILD_FS, [, a, b, c, d, far] = /share\)\*\((\.\d+)\+(\.\d+)\*h\*h\)\*\(1\.-(\.\d+)\*step\((\.\d+),fract\(h\*57\.3\)\)\),share\*(\.\d+),/.exec(f).map(Number); let sum = 0; for (let i = 0; i < 1e4; i++) { const h = (i + 0.5) / 1e4; sum += (a + b * h * h) * (1 - c * ((h * 57.3) % 1 >= d)); }
  assert.ok(Math.abs(sum / 1e4 - far) < 0.02, `${(sum / 1e4).toFixed(3)} against ${far}`); assert.match(f, /:mix\(bulb\(h12\(id\*vec2\(3\.1,5\.7\)\+vSeed\),fract\(h\*31\.7\)\),MEAN,/);
});
test('a phone does not reckon what it does not show: no lit rooms by day, no light of the great screens', () => {
  const f = S.BUILD_FS, cut = (t, hq) => { let on = [true]; return t.split('\n').filter((l) => { const m = /^#(ifdef|ifndef|else|endif)\s*(\w*)/.exec(l.trim()); if (!m) return on.every(Boolean); if (m[1] === 'endif') on.pop(); else if (m[1] === 'else') on.push(!on.pop()); else on.push(m[2] !== 'HQ' || (m[1] === 'ifdef') === hq); return false; }).join('\n'); };
  assert.ok(cut(f, true).includes('screenLight(uGlowA,N)') && !cut(f, false).includes('screenLight(uGlowA,N)')); assert.match(f, /if\(night>\.01\)\{ float sd=\(vSeed\+128\.\)\/255\., t2=/);
});
test('where many lamps stand around a crossing the ground is not burnt white', () => {
  const at = [[0, 0], [14, 0], [0, 14], [14, 14], [-8, 7], [22, 7], [7, -9], [7, 23]], L = K.thin(new Float32Array([...at.flatMap(([x, y], i) => [x, y, i % 2]), 300, 300, 1, 330, 300, 2])), of = (i) => ((L[i * 3 + 2] + 0.01) % 1) - 0.01, KIND = [[20, 0.58], [23, 0.52], [12, 0.46]];
  for (let i = 0; i < 8; i++) assert.equal(Math.floor(L[i * 3 + 2]), i % 2, 'a lamp stays of its kind'); assert.ok(of(8) < 1e-6 && of(9) < 1e-6 && of(0) > 0.1 && Math.max(...[...L].filter((_, i) => i % 3 === 2).map((v) => v % 1)) < 0.45);
  const over = (thin) => { let m = 1; for (let i = 0; i < 8; i++) { const [r0, a0] = KIND[Math.floor(L[i * 3 + 2])], d = Math.hypot(L[i * 3] - 7, L[i * 3 + 1] - 7); for (const [kr, ka] of [[1, 1], [0.45, 1.2]]) { const q = d / (r0 * kr); if (q < 1) m *= 1 + ((1 - q * q) ** 2 * a0 * ka) / (thin ? 1 + 5 * of(i) : 1); } } return m; }; // each pool lies over the ones below: ground * (1 + light)
  assert.ok(over(false) > 4, `it was ${over(false).toFixed(1)} times as bright as the bare ground`); assert.ok(over(true) > 1.5 && over(true) < 3, `now ${over(true).toFixed(1)}`); assert.ok(K.GLOW_VS.includes('vA/=1.+5.*crowd'));
  const again = K.thin(L.slice()); for (let i = 0; i < L.length; i++) assert.ok(Math.abs(again[i] - L[i]) < 1e-6, 'a tile that is filled twice gives the same');
});
test('the great screens throw their own colours on the square', () => {
  const G = Q.glows(12); assert.ok(G.length === 12 && Q.glows().length <= 18); for (const g of G) { assert.ok(Math.abs(g[0] + 480) < 260 && Math.abs(g[1] - 2000) < 420 && g[2] > 3 && g[2] <= 40, g.join()); for (const v of g.slice(3)) assert.ok(v >= 0 && v <= 1); }
  const tone = new Set(G.map((g) => `${Math.round((g[4] / g[3]) * 5)}|${Math.round((g[5] / g[3]) * 5)}`)); assert.ok(tone.size > 5, `${tone.size} colours`); assert.ok(S.BUILD_FS.includes('screenLight(uGlowA,N)'), 'and on the fronts across the street');
});
test('the near view opens for the light of the hour, not for what stands below the eye', () => {
  for (const [name, s] of [['day', { open: 3 }], ['snow', { open: 3, white: 1 }], ['low sun', { open: 5, golden: 1 }]]) {
    const a = eyeOf({ ...s, sky: 0.3, high: 1 }), { goal, say, white } = a, b = eyeOf({ ...s, sky: 1, high: 1 }); assert.equal(goal, b.goal, name); assert.equal(white, b.white, name); assert.ok(say >= 0.7, `${name}: a street one stop darker is opened by ${(1 - say).toFixed(2)} of a stop, not a whole one`);
  }
  assert.ok(eyeOf({}).say < 0.1, 'on foot the eye looks for itself, as before'); const v = fs.readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'); assert.match(v, /now\.high = !inside && api\.heart \? 1 : 0; eyeOf\(now, aim\)/);
});
