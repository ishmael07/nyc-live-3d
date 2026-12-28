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

test('small lights from high above keep their light wherever they fall between the pixels', () => {
  const b = /float bsp\(float a\)\{ (.*?) \}/.exec(SH); assert.ok(b, 'lights are spread softly'); const bsp = new Function('a', b[1].replace('float b', 'let b').replace('max(', 'Math.max(').replace(/(\d)\.(?!\d)/g, '$1'));
  for (let x = 0; x < 1; x += 0.05) { let n = 0; for (let i = -3; i <= 3; i++) n += bsp(Math.abs(i + x - 0.5)); assert.ok(Math.abs(n - 1) < 1e-9, `${x}: ${n}`); } // the same sum at every place: no glitter
  let mean = 0; for (let i = 0; i < 1e4; i++) { const h = ((i + 0.5) / 1e4) ** 2; mean += 5 * h * h / 1e4; } assert.ok(Math.abs(mean - 1) < 1e-3); assert.match(SH, /h\*=h; l\*=l; return vec2\(5\.\*mix\(h\*h\*/, 'five times the fourth power: few are bright, and one in the mean');
  assert.match(SH, /log2\(max\(max\(w\.x,w\.y\)\*3\.,1\.\)\)/, 'one never stands closer to the next than three pixels'); assert.ok((SH.match(/=(far>0\.\?|sharp<1\.\?)?sparks\(/g) || []).length === 3, 'fronts of glass, of the light tiles and of brick'); assert.match(SH, /sharp<1\.\?sparks|far>0\.\?sparks/, 'and close by nothing is counted for them');
});

test('the map itself asks its towers for their shadows square by square, and tells the shade how low the sun stands', async () => {
  const THREE = await import('three'), { file } = await import('../scripts/20_map_houses.mjs'), { build } = await import('../src/city/buildings.worker.js'), { toLocal, toLngLat } = await import('../src/geo.js'), H = await file('houses.pmtiles'), asked = [], noop = () => {}, grad = () => ({ addColorStop: noop }), pixels = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), pen = () => new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: grad, createRadialGradient: grad, getImageData: (x, y, w, h) => pixels(w, h), createImageData: pixels }, { get: (t, k) => (k in t ? t[k] : noop), set: () => true });
  const G = globalThis, old = { document: G.document, Worker: G.Worker, fetch: G.fetch, location: G.location }; G.document = { baseURI: 'http://x/', createElement: () => ({ width: 1, height: 1, style: {}, getContext: pen, addEventListener: noop }), createElementNS: () => ({ style: {}, addEventListener: noop, removeEventListener: noop }) }; G.fetch = async () => { throw new Error('no net'); };
  G.Worker = class { postMessage(m) { asked.push([this, m]); } terminate() {} }; const answer = async () => { for (const [w, m] of asked.splice(0)) if (m.url && !m.marks && !m.roofs && m.z < 15) { const d = await H.getZxy(m.z, m.x, m.y); w.onmessage({ data: { id: m.id, mesh: d ? build(new Uint8Array(d.data), m).mesh : null } }); } };
  try {
    const sun = at(7), [px, py] = toLocal(-74.0007, 40.7525), gl = new Proxy({}, { get: (t, k) => (k === 'getParameter' ? () => [0, 1] : k === 'createBuffer' ? () => ({}) : typeof k === 'string' && k === k.toUpperCase() ? 1 : noop) }), map = { triggerRepaint: noop, getLayer: () => null, getCenter: () => { const [lng, lat] = toLngLat(px, py); return { lng, lat }; }, getZoom: () => 17 };
    const B = houses.createBuildings({ map, env: sun, quality: 'high', dataUrl: 'x/', water: false }), cam = new THREE.PerspectiveCamera(37, 16 / 9, 1, 9000), eye = new THREE.Vector3(px, py - 420, 480); cam.up.set(0, 0, 1); cam.position.copy(eye); cam.lookAt(px, py, 0); cam.updateMatrixWorld(true); cam.projectionMatrix.multiply(cam.matrixWorldInverse); let cast = [];
    const renderer = { getContext: () => gl, getRenderTarget: () => null, setRenderTarget: noop, compile: noop, clear: noop, resetState: noop, render: (s) => { if (s === B.shadowScene) cast = s.children.filter((m) => m.visible && m.geometry.groups.length && m.geometry.index); } }, go = async (n) => { for (let i = 0; i < n; i++) { B.update({ renderer, camera: cam, eye, zoom: 17, dt: 1 / 60 }); await answer(); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 16)); } };
    await go(320); const far = cast.filter((m) => { const e = m.matrix.elements; return Math.hypot(e[12] - px, e[13] - py) > 1300; }); assert.ok(far.length, `of ${cast.length} tiles that throw a shadow none has its middle far away`); for (const m of far) { const n = m.geometry.groups.reduce((a, g) => a + g.count, 0); assert.ok(n > 0 && n < m.geometry.index.count * 0.8, `${n} of ${m.geometry.index.count} corners: only what reaches the picture`); }
    const seen = B.group.children.filter((m) => m.visible && m.geometry.index && far.some((f) => Math.hypot(f.matrix.elements[12] - m.matrix.elements[12], f.matrix.elements[13] - m.matrix.elements[13]) < 1)); assert.ok(seen.length && seen.every((m) => m.geometry.groups.length && m.geometry.groups.reduce((a, g) => a + g.count, 0) < m.geometry.index.count * 0.8), 'and draws of them only the squares in the picture');
    const low = B.uniforms.uLow.value; assert.ok(low > 0.5, `the sun stands at 7 degrees: ${low}`); at(20); await go(2); assert.equal(B.uniforms.uLow.value, 0, 'and by day nothing of that is left'); assert.match(SH, /open=mix\(1\.,smoothstep\(4\.,46\.,w\.z\),uLow\)/); assert.match(SH, /if\(e>1\.\) return open;/);
  } finally { Object.assign(G, old); }
});
