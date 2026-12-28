// One air for the walk, the near view and the map (src/air.js): the same numbers, the same text, the same colours, on everything the map draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import * as A from '../src/air.js';
import { hours, hourAt } from '../scripts/26_air.mjs';
import { JOIN } from '../src/walk/gfx/passes.js';
import * as S from '../src/city/shaders.js';
import * as K from '../src/city/kerbs.js';
import { SKY_VS, SKY_FS } from '../src/city/horizon.js';
import { vehicleMaterial, sharedUniforms } from '../src/vehicles/material.js';
import { heroMaterial } from '../src/vehicles/hero-material.js';

const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), NOON = Date.UTC(2026, 11, 28, 17), DRY = { cloud: 0.2, rain: 0, snow: 0, fog: 0, wet: 0, white: 0, damp: 0.6, temp: 5 };
const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);
/** The picture of the map D metres from its middle, `pitch` degrees from straight down; at(d, z, s): the share of the air before a point d metres away and z metres high, s: the cosine between the look and the light. */
function look(D, pitch, alt = 30, w = {}, town = [0, 0]) {
  const eye = D * Math.cos((pitch * Math.PI) / 180), u = A.forMap({ t: NOON, alt, az: -2.4, weather: { ...DRY, ...w }, eye: [0, 0, eye], D, town }), k = u.uAirK.value, h = u.uAirH.value;
  return { u, eye, at: (d, z = 20, s = 0) => { const t = Math.max(d - k[0], 0) * k[1]; return 1 - Math.exp(-(A.thick(t) + (t * s ** 3 * k[2]) / (1 + 6 * t)) * (h[0] + h[1] * (z - eye))); } };
}

test('the walk and the map reckon with the same numbers', () => {
  const view = read('walk/view.js'), light = read('walk/light.js'); assert.match(view, /hazeOf\(weather, env\.air, env\.golden, hz\); W\.uHazeK\.value\.set\(hz\.from, hz\.k, 0, 0\)/); assert.match(view, /join\.uAir\.value\.set\(hz\.dust, free,/); assert.match(view, /join\.uHigh\.value\.set\(\.\.\.hz\.high, 1 - soft\.shafts\)/); assert.match(light, /import \{ airFor, glowOf \} from '\.\.\/air\.js'/); assert.ok(!/6200 - 4300/.test(view));
  for (const [rain, snow, fog, wet, white, cloud, mist, golden] of [[0, 0, 0, 0, 0, 0.2, 0, 0], [0.7, 0, 0, 1, 0, 1, 0, 0.1], [0, 0.8, 0, 0.3, 0.9, 1, 0, 0], [0, 0, 1, 0.3, 0, 0.9, 0, 0], [0, 0, 0, 0.5, 0, 0.4, 0.8, 0.9]]) { // on foot nothing may look different: these are the sums that stood in view.js
    const thin = { clear: 1.2, mist, dust: 0.9 }, up = Math.max(rain, snow, fog), w = wet * (1 - rain) * (1 - white), h = A.hazeOf({ rain, snow, fog, wet, white, cloud }, thin, golden); assert.equal(h.from, fog > 0.3 ? 24 : 60); near(1 / h.k, Math.max(140, (6200 - 4300 * rain - 4800 * snow - 6000 * fog) * 1.2 * (1 - 0.8 * mist)), 1e-6);
    near(h.dust, (5e-5 + 2e-4 * golden) * 0.9 + 2.2e-4 * w + 1e-4 * cloud + 3e-4 * mist * golden, 1e-12); near(h.high[0], -0.6 + (2 + 2 * fog) * up - 0.38 * mist * (1 - up), 1e-12); near(h.high[1], 110 * up * (1 - fog) + 45 * fog, 1e-9); near(h.high[2], 500 - 250 * up - 180 * fog - 445 * mist * (1 - up) * (1 - fog), 1e-9); near(h.even, cloud < 0.5 ? 0 : Math.min(1, (cloud - 0.5) / 0.42), 1e-12);
  }
});
test('one text says how thick it is', () => {
  const thick = /float thick\(float t\)\{[^}]*\}/.exec(A.GLSL_AIR)[0]; assert.ok(JOIN.includes(A.GLSL_AIR) && A.GLSL_FAR.includes(thick)); assert.equal(JOIN.split('thick(t)').length, 3, 'before the sky and before the city'); assert.ok(!/t\*sqrt\(t\)/.test(JOIN.replace(A.GLSL_AIR, '')), 'and no second one beside it');
});
test('the colours of the far air are those of the sky of the walk, as its film shows them', () => {
  const now = hours(); assert.equal(A.HOURS.length, now.length); now.forEach((r, i) => r.forEach((v, j) => near(A.HOURS[i][j], v, 2, `node scripts/26_air.mjs write: ${r[0]} degrees, ${j}:`)));
  for (const alt of [2, 4, 20, 33, -3.2]) { const q = hourAt(alt), u = look(60000, 70, alt).u, side = q.show(q.at(Math.PI / 2, 0.04)), sun = q.show(q.at(0, 0.04)); for (let j = 0; j < 3; j++) { near(u.uAirC.value[j] * 255, side[j], 9, `beside the sun at ${alt}:`); near(u.uAirS.value[j] * 255, sun[j], 12, `towards it at ${alt}:`); } }
});
test('dim gold is deeper than bright gold, as the film of the near view shows it', () => { // measured at the hand-over in Astoria: 248, 187, 127 of the near view
  const u = look(300, 70, 3).u; [250, 188, 120].forEach((v, j) => near(u.uAirS.value[j] * 255, v, 4)); const high = look(3000, 70, 3).u; assert.ok(high.uAirS.value[2] * 255 > 160, 'pale from higher up'); const day = look(300, 70, 40).u; [170, 177, 185].forEach((v, j) => near(day.uAirC.value[j] * 255, v, 3));
});
test('everything the map draws stands in it', () => {
  const has = (f) => /airTo\(/.test(f.slice(f.search(/void\s+main/))), { AIR } = A, U = { ...AIR }, C = K.createKerbs({ U, defines: {}, group: new THREE.Group(), shadowScene: new THREE.Scene(), add: (m, p) => { p.add(m); return m; }, hq: true });
  for (const k of ['tree', 'bare', 'car', 'near', 'trim', 'post']) assert.ok(has(C.mat[k].fragmentShader), k); assert.ok(has(C.mat.lamp.vertexShader), 'the lamps far off'); C.dispose?.(); assert.ok(has(S.GROUND_FS), 'the ground, and all that MapLibre paints under it');
  const b = read('city/buildings.js'), sh = sharedUniforms(null, null); assert.match(b, /housesFS = airy\(COMMON \+ BUILD_FS, 'vW-uEye'\)/); assert.equal(b.split('fragmentShader: housesFS').length, 3); assert.match(b, /airy\(COMMON \+ TWIG_FS/); assert.match(read('city/screens.js'), /airy\(COMMON \+ SCREEN_FS/); for (const n in AIR) assert.equal(sh[n], AIR[n], 'trains and buses read the very same numbers');
  for (const m of [vehicleMaterial(sh, 'normal'), vehicleMaterial(sh, 'ghost'), heroMaterial(sh, false), heroMaterial(sh, true)]) assert.ok(has(m.fragmentShader)); const st = read('live/structure.js'); assert.equal((st.match(/= (cold|far)\(over\(|, (cold|far)\(over\(/g) || []).length, 5, 'viaducts, their posts, rails, platforms'); assert.match(st, /airIn\(s\); \}; m\.customProgramCacheKey/); assert.match(read('live/entrances.js'), /mat\.onBeforeCompile = airIn/);
  for (const f of ['shaders', 'kerbs', 'screens']) assert.ok(!/haze\(/.test(read(`city/${f}.js`)), `${f}: the old haze is gone`);
});
test('on foot, where JOIN lays it over the picture, no material does it a second time', () => {
  const f = A.airy('uniform float a;\nvoid main(){ gl_FragColor=vec4(a);\n#include <colorspace_fragment>\n}', 'v'), guard = '#if !defined(WALK) && !defined(OUT2_OFF) && !defined(FINE) && !defined(BAKE)'; assert.equal(f.split(guard).length, 3); assert.ok(f.indexOf(guard) < f.indexOf('uniform vec4 uAirH')); const v = read('walk/view.js'); assert.match(v, /if \(off\) \(mt\.defines \|\|= \{\}\)\.OUT2_OFF = 1/); assert.match(v, /if \(!low\) \(mt\.defines \|\|= \{\}\)\.FINE/);
  assert.ok(look(300, 70).u.uAirH.value[0] > 0); assert.deepEqual(A.forMap({ t: NOON, alt: 30, az: 0, weather: DRY, eye: [0, 0, 90], D: 260, on: false }).uAirH.value.slice(0, 2), [0, 0], 'none beside the photographed city');
});
test('straight from above there is hardly any, flat over the city what is near stays clear and what is far pales', () => {
  for (const D of [260, 733, 2074, 5866, 23000]) assert.ok(look(D, 0).at(D) < 0.05, `from ${D} m above: ${look(D, 0).at(D)}`);
  for (const D of [1040, 2074, 4100]) { const q = look(D, 68); assert.equal(q.at(D * 0.5, 150, 1), 0, 'a black tower in the foreground is black'); assert.ok(q.at(D) < 0.12, 'the middle of the picture'); assert.ok(q.at(Math.max(12000, D * 5)) > 0.8, 'the horizon'); let last = -1; for (let d = 100; d < 30000; d *= 1.2) { const a = q.at(d); assert.ok(a >= last - 1e-9 && a <= 1); last = a; } }
  for (const w of [{}, { rain: 0.8, cloud: 1 }, { snow: 0.9, cloud: 1 }, { fog: 1, cloud: 1 }]) for (const D of [260, 700, 2074, 9000]) for (const p of [0, 45, 70, 80]) { const q = look(D, p, 30, w); for (const z of [0, 100, 300, 546]) { const a = q.at(D * 3, z); assert.ok(a >= 0 && a <= 1, `${JSON.stringify(w)} ${D} ${p} ${z}: ${a}`); } }
});
test('where the near view takes over it is as thick as there', () => { // the film shows dark walls behind it paler than a plain mix would: DEEP
  for (const w of [{}, { rain: 0.5, cloud: 1 }]) { const q = look(300, 66, 30, w), thin = A.airFor(NOON, 30, -2.4, { ...DRY, ...w }), h = A.hazeOf({ ...DRY, ...w }, thin, 0); for (const d of [200, 400, 900, 1600]) { const t = Math.max(0, d - h.from) * h.k, z0 = q.eye, r = (A.rise(20, h.high) - A.rise(z0, h.high)) / (20 - z0); near(q.at(d), 1 - Math.exp(-A.DEEP * A.thick(t) * r), 0.03, `${d} m`); } }
});
test('golden towards the sun, thicker in rain, snow and fog, but no city drowns in it', () => {
  const C = look(300, 70, 3).u.uAirS.value.slice(), blue = look(300, 70, 40).u.uAirC.value.slice(); assert.ok(C[0] > C[2] + 0.2, 'golden'); assert.ok(blue[2] > blue[0] + 0.04, 'bluish by day'); const e = look(300, 70, 3); assert.ok(e.at(600, 20, 1) > e.at(600, 20, 0) + 0.2, 'the sun shines in the dust'); for (const D of [1040, 2074]) { const q = look(D, 72, 3).at(4500, 150, 1); assert.ok(q > 0.35 && q < 0.82, `Midtown from Astoria before the evening sun: ${q}`); }
  const dry = look(1400, 60).at(3500); for (const w of [{ rain: 0.7, cloud: 1 }, { snow: 0.8, cloud: 1 }, { fog: 1, cloud: 1 }]) { const q = look(1400, 60, 30, w); assert.ok(q.at(3500) > dry + 0.15); assert.ok(q.at(1400) < 0.6 && q.at(1400, 200) < 0.65, `the middle of the picture: ${q.at(1400)}`); assert.ok(look(1400, 0, 30, w).at(1400) < 0.2); } assert.ok(look(280, 60, 30, { fog: 1, cloud: 1 }).at(280) > 0.8, 'near the ground fog is fog');
});
test('at night the glow stands over Midtown', () => {
  const u = look(1500, 70, -30, {}, [0, 6000]).u, s = u.uAirS.value.slice(), c = u.uAirC.value.slice(); near(u.uAirH.value[2], 0, 1e-9); near(u.uAirH.value[3], 1, 1e-9); assert.ok(s[0] > c[0] + 0.05); const far = look(1500, 70, -30, {}, [0, 60000]).u.uAirS.value; assert.ok(far[0] < s[0]); assert.ok(Math.max(...c) < 0.3, 'dark'); let last = null; for (let a = 8; a > -20; a -= 0.05) { const q = look(1500, 70, a, {}, [0, 6000]).u, now = [...q.uAirC.value, ...q.uAirS.value]; if (last) now.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 0.03, `a step at ${a}`)); last = now; }
});
let tool = true; try { execFileSync('glslangValidator', ['--version'], { stdio: 'pipe' }); } catch { tool = false; }
test('the shaders with the air compile', { skip: !tool && 'no glslangValidator here' }, () => {
  const whole = (t) => { for (let i = 0; i < 6; i++) t = t.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, n) => THREE.ShaderChunk[n]); return t; }, HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;\n#define average averageOf\n' /* a name this compiler keeps for itself */, dir = fs.mkdtempSync('/tmp/air-glsl-');
  const V = (t) => `${HEAD}#define attribute in\n#define varying out\n#define texture2D texture\nuniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; in vec3 position; in vec3 normal; in vec2 uv;\n${whole(t)}`, F = (t) => `${HEAD}#define varying in\n#define texture2D texture\n#define gl_FragColor pc\nlayout(location=0) out highp vec4 pc; vec4 linearToOutputTexel(vec4 c){ return c; }\n${whole(t)}`, sh = sharedUniforms(null, null), P = { sky: [SKY_VS, SKY_FS] };
  for (const [n, m] of [['train', vehicleMaterial(sh, 'normal')], ['bus close by', heroMaterial(sh, false)], ['its glass', heroMaterial(sh, true)]]) P[n] = [m.vertexShader, Object.keys(m.defines || {}).map((d) => `#define ${d} 1\n`).join('') + m.fragmentShader, m.defines];
  const o = { uniforms: {}, vertexShader: '#include <common>\nvoid main(){ vec3 transformed=position;\n#include <project_vertex>\n}', fragmentShader: '#include <common>\nvoid main(){ gl_FragColor=vec4(1.);\n#include <colorspace_fragment>\n}' }; A.airIn(o); assert.equal(o.uniforms.uAirE, A.AIR.uAirE); P['steel of a bridge'] = [o.vertexShader, o.fragmentShader];
  try { for (const [name, [v, f, d]] of Object.entries(P)) { fs.writeFileSync(`${dir}/a.vert`, V(Object.keys(d || {}).map((k) => `#define ${k} 1\n`).join('') + v)); fs.writeFileSync(`${dir}/a.frag`, F(f)); try { execFileSync('glslangValidator', ['-l', `${dir}/a.vert`, `${dir}/a.frag`], { stdio: 'pipe' }); } catch (e) { assert.fail(`${name}: ${String(e.stdout).split('\n').filter((l) => /ERROR/.test(l)).slice(0, 4).join(' | ')}`); } } } finally { fs.rmSync(dir, { recursive: true }); }
});
