import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cloudsOf, createClouds, SPAN, GLSL_CLOUD_SUN, lineOf } from '../src/walk/gfx/clouds.js';
import { skyOf } from '../src/walk/gfx/atmo.js';
import { HEAD } from '../src/walk/shade.js';
import { readFileSync } from 'node:fs';

test('more cloud covers more sky, and only a broken sky throws shadows of clouds on the streets', () => {
  let last = -1; for (let c = 0; c <= 1.0001; c += 0.05) { const q = cloudsOf({ cloud: c }); assert.ok(q.cover >= last, `${c}`); last = q.cover; for (const k in q) assert.ok(Number.isFinite(q[k]), `${k} at ${c}`); assert.ok(q.gap >= 1 && q.gap <= 2.4 && q.kind >= 0 && q.kind <= 1 && q.thick > 0.3 && q.base > 0.3); }
  assert.ok(cloudsOf({ cloud: 0 }).cover < 0.01); for (const w of [{ cloud: 1, rain: 1 }, { cloud: 0.95, snow: 1 }, { cloud: 0.9, fog: 1 }]) assert.ok(cloudsOf(w).cast < 0.01, 'no hard shadows under a closed sky');
  // a gap lets in the sun of a clear day, not more: skyOf() has taken a share off already
  for (const c of [0.22, 0.4, 0.5]) { const a = skyOf(25, c).sun[1] * cloudsOf({ cloud: c }).gap, b = skyOf(25, 0).sun[1]; assert.ok(Math.abs(a / b - 1) < 0.02, `${c}: ${(a / b).toFixed(3)}`); }
});

function run(low = false) {
  const S = { value: new THREE.Vector4() }, C = createClouds({ low, S }), jobs = [], rounds = [], size = C.size[0]; let texels = 0, noise = 0;
  const paint = (r, m, t, layer = 0) => { if (t.texture.isDataArrayTexture || t.isWebGLArrayRenderTarget) { const s = t.scissor; jobs.push([layer, s.y, s.w]); rounds.push({ first: false, y: s.y, end: s.y + s.w, n: s.z }); texels += s.z * s.w * 0.3; /* the second round: two rays more for one point in seven at most */ } else if (!t.scissorTest) noise++; else { const s = t.scissor; if (m.uniforms.uEdge) rounds.push({ first: true, y: s.y, end: s.y + s.w, n: s.z }); texels += s.z * s.w; } };
  const eye = new THREE.Vector3(100, 200, 2), sun = new THREE.Vector3(0.5, -0.7, 0.42).normalize(), w = { cloud: 0.22 };
  return { C, S, jobs, rounds, eye, sun, w, step(dt = 1 / 60, fresh = false) { texels = 0; noise = 0; C.update(null, paint, sun, w, eye, dt, fresh); return { texels, noise, k: C.U.uClK.value.clone(), a: C.U.uClA.value.clone() }; }, size };
}
test('the sky is there at once and then costs a thin strip per frame, on high and low', () => {
  for (const low of [false, true]) { const R = run(low), f = R.step(1 / 60, true); assert.ok(f.noise > 90 && f.texels >= (R.size * R.size) / 4, 'the first picture shows clouds'); let most = 0, sum = 0; for (let i = 0; i < 1200; i++) { const q = R.step(); assert.equal(q.noise, 0); most = Math.max(most, q.texels); sum += q.texels; } const strip = (R.size * R.size) / R.C.strips; assert.ok(strip <= (low ? 2048 : 4608), 'a strip is no more than it ever was, but for an eighth'); assert.ok(most <= strip * 2.2, `at most two strips: ${most / strip}`); assert.ok(sum / 1200 < strip * 1.3); }
});
test('edges of the clouds are refined in a second round that covers every row once and only looks at rows that are there', () => {
  for (const low of [false, true]) { const R = run(low); R.step(1 / 60, true); for (let i = 0; i < 2600; i++) { if (i === 700) R.w.cloud = 0.6; R.step(i % 50 ? 1 / 60 : 0.2); } let have = 0, next = 0, pictures = 0; assert.equal(R.rounds.length % 2, 0);
    R.rounds.forEach((q, i) => { assert.equal(q.first, i % 2 === 0, 'first round, second round, in turn'); if (q.first) { if (q.y === 0) have = next = 0; assert.equal(q.y, have); have = q.end; } else { assert.equal(q.y, next, 'no row is left out or done twice'); assert.ok(q.end <= (have >= q.n ? q.n : have - 1), `row ${q.end} needs its upper neighbour`); next = q.end; if (have >= q.n) { assert.equal(next, q.n, 'the last row as well'); pictures++; } } }); assert.ok(pictures >= 3, `${pictures} pictures finished`); }
});
test('clouds never jump: the pictures change places only when one of them is hidden, and nobody paints the ones that are seen', () => {
  const R = run(); let q = R.step(1 / 60, true), shown = { a: q.k.y, b: q.k.z, f: q.k.x }, turns = 0; const weight = (s, l) => (s.a === l ? 1 - s.f : 0) + (s.b === l ? s.f : 0);
  for (let i = 0; i < 8000; i++) {
    if (i === 900) R.w.cloud = 0.6; if (i === 2000) { R.eye.x += 5000; } if (i === 2600) R.sun.set(0.8, -0.5, 0.2).normalize(); const before = R.jobs.length, dt = i % 97 === 0 ? 0.2 : 1 / 60; q = R.step(dt); const s = { a: q.k.y, b: q.k.z, f: q.k.x };
    for (let l = 0; l < 3; l++) assert.ok(Math.abs(weight(s, l) - weight(shown, l)) < 0.06 + dt * 0.7, `step ${i}, picture ${l}: ${weight(shown, l).toFixed(2)} to ${weight(s, l).toFixed(2)}`);
    for (const [l] of R.jobs.slice(before)) assert.ok(weight(shown, l) < 0.02, `step ${i}: picture ${l} is painted while it is seen`);
    for (const v of q.a.toArray()) assert.ok(Math.abs(v) < 0.4, `step ${i}: moved by ${v} km since it was made`); if (s.a !== shown.a) turns++; shown = s;
  }
  assert.ok(turns > 8, `the sky goes on changing: ${turns}`);
});
test('several skies: blue, heaps, broken, a high veil, a closed sheet and a storm from the west, each its own, one after another through the day', async () => {
  const { SKIES, skyFor } = await import('../src/walk/weather.js'), q = Object.fromEntries(Object.entries(SKIES).map(([k, [cloud, ice, front]]) => [k, cloudsOf({ cloud, ice, front })]));
  assert.ok(q.blue.cover < 0.1 && q.blue.veil < 0.2 && q.veil.veil > 0.8 && q.veil.cover < 0.2 && q.fair.kind === 0 && q.broken.cover > q.fair.cover && q.sheet.kind > 0.6 && q.storm.front === 1 && q.storm.thick > q.sheet.thick + 0.3); const seen = { clear: {}, clouds: {} }; let changes = 0, was = '';
  for (let h = 0; h < 24 * 60; h++) for (const k in seen) { const s = skyFor(k, Date.UTC(2026, 5, 1, h)); assert.ok(SKIES[s]); assert.ok(k === 'clear' ? SKIES[s][0] < 0.5 : SKIES[s][0] > 0.4); seen[k][s] = (seen[k][s] || 0) + 1; if (k === 'clear') { if (s !== was) changes++; was = s; } }
  assert.equal(Object.keys(seen.clear).length, 4); assert.ok(seen.clouds.storm > 10 && seen.clouds.storm < 200); assert.ok(changes > 200 && changes < 600, `${changes} changes in sixty days`); assert.equal(skyFor('rain', 0), null);
});
test('the shadows of the clouds drift with the wind and fade out when the sun is low', () => {
  const R = run(); R.step(1 / 60, true); const x = R.S.value.x; for (let i = 0; i < 600; i++) R.step(); const moved = Math.abs(((R.S.value.x - x + 1.5) % 1) - 0.5) * SPAN * 1000; assert.ok(moved > 40 && moved < 200, `${moved.toFixed(0)} m in ten seconds`); assert.ok(R.S.value.w > 0.9); R.sun.set(0.9, -0.4, 0.03).normalize(); R.step(); assert.equal(R.S.value.w, 0);
});

test('the shadows of the clouds need no picture of their own: by day they lie in the slot of the lamps', () => {
  assert.ok(GLSL_CLOUD_SUN.includes('textureLod(uLampM,') && !/uniform\s+(highp\s+)?sampler/.test(GLSL_CLOUD_SUN));
  const at = HEAD.indexOf('uniform sampler2D uLampM'), use = HEAD.indexOf('textureLod(uLampM,'); assert.ok(at > 0 && use > at, 'declared before it is read');
  const body = HEAD.replace(/\/\/[^\n]*/g, ''), names = [...body.matchAll(/uniform\s+(?:(?:highp|lowp|mediump)\s+)?(?:sampler2D|sampler2DArray|sampler2DShadow|sampler3D|samplerCube)\s+(\w+)/g)].map((m) => m[1]);
  const read = names.filter((n) => (body.match(new RegExp(`\\b${n}\\b`, 'g')) || []).length > 1).sort(); assert.deepEqual(read, ['uBlk', 'uCsm', 'uEnvC', 'uLampM', 'uVol'], 'five pictures for the light in every material, no more');
});
test('a low sun lights a deck from below only while the west is open: rain and snow shut it out, a high sun shines on the tops in any weather', () => {
  const at = (w, up) => { const C = createClouds({ low: true, S: { value: new THREE.Vector4() } }), T = skyOf(3, w.cloud); C.light(T, up); C.update({}, () => {}, new THREE.Vector3(0, Math.sqrt(1 - up * up), up), w, { x: 0, y: 0 }, 0.016, true); const l = C.U.uClS.value.y / T.high[1]; return l; };
  assert.ok(at({ cloud: 0.3 }, 0.03) > 0.95); const deck = at({ cloud: 0.86 }, 0.03); assert.ok(deck > 0.2 && deck < 0.7, `${deck}`); for (const w of [{ cloud: 1, rain: 1 }, { cloud: 0.95, snow: 1 }]) assert.ok(at(w, 0.03) < 0.02); assert.ok(at({ cloud: 1, rain: 1 }, 0.5) > 0.95);
});
test('at sunset the shadow climbs the towers: the streets lie in it first, the tops last, and it begins and ends without a step', () => {
  let last = -1e9; for (let h = 3.2; h > -1; h -= 0.05) { const z = lineOf(h); assert.ok(z > last, `${h}`); last = z; } assert.ok(lineOf(3) < -50 && lineOf(0.6) < 10 && lineOf(0) === 18 && lineOf(-0.3) > 80 && lineOf(-0.6) > 350);
  const S = { value: new THREE.Vector4() }, C = createClouds({ low: true, S }), sun = (a) => { const r = (a * Math.PI) / 180; C.update({}, () => {}, new THREE.Vector3(0, Math.cos(r), Math.sin(r)), { cloud: 0.2 }, { x: 0, y: 0 }, 1 / 60, false); return S.value; }, lit = (z) => Math.max(0, Math.min(1, (z - S.value.x) / S.value.y));
  C.dusk(0.3, 3); sun(0); assert.ok(S.value.w === -1 && lit(1.7) < 0.7 && lit(60) === 1); C.dusk(-0.3, 3); sun(-0.7); assert.ok(lit(1.7) === 0 && lit(40) < 0.4 && lit(400) === 1); C.dusk(3.1, 1.02); sun(2.8); assert.ok(lit(0) === 1); C.dusk(null, 1); sun(20); assert.ok(S.value.w > 0);
});
test('Ultra gets its finer clouds, and the view asks for them', () => {
  const of = (o) => { const c = createClouds(o); return [c.size[0], +c.programs[1].defines.STEPS]; }, [high, ultra] = [of({}), of({ ultra: true })]; assert.ok(ultra[0] > high[0] && ultra[1] > high[1], `${high} ${ultra}`);
  assert.match(readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'), /createSky\(low, ultra\)/);
});
