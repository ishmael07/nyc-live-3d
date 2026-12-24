// The light between the houses and the table of the sky, as numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { skyOf, skyAt, balance, whiteOf } from '../src/walk/gfx/atmo.js';
import { raster, solve, lightAt, horizon, behind, SPAN, N, STEP } from '../src/walk/gfx/volume.js';
import * as THREE from 'three';
import { shade } from '../src/walk/shade.js';
import { createMotion } from '../src/walk/gfx/motion.js';

const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, box = (x0, y0, x1, y1, top, col = [150, 140, 130]) => ({ x0, y0, x1, y1, base: 0, top, style: 1, col, rings: [Float64Array.from([x0, y0, x1, y0, x1, y1, x0, y1])] });
test('the sky is finite and plausible from deep night to noon', () => {
  let last = 0; for (const c of [0, 0.25, 0.9]) for (let a = -18; a <= 74; a += 2) { const s = skyOf(a, c); assert.ok(s.data.every((v) => Number.isFinite(v) && v >= 0 && v < 60), `alt ${a}`); for (const v of [...s.sun, ...s.E]) assert.ok(Number.isFinite(v) && v >= 0); if (c === 0 && a > -16) { assert.ok(lum(s.E) >= last * 0.97, `brighter with the sun: ${a}`); last = lum(s.E); } else last = 0; }
  const d = skyOf(30, 0), ratio = d.E[2] / d.E[0]; assert.ok(ratio > 1.1 && ratio < 1.6, `clear sky light is a little blue: ${ratio.toFixed(2)}`); assert.ok(lum(d.sun) * 0.5 > lum(d.E) * 2.2, 'the sun is the main light'); const g = skyOf(30, 1); assert.ok(Math.abs(g.E[2] / g.E[0] - 1.08) < 0.05 && lum(g.sun) < 0.2, 'grey under clouds');
  assert.ok(lum(skyOf(-15, 0).E) < 0.09 && lum(skyOf(-15, 0).E) > 0.01);
});
test('open ground sees the whole sky', () => {
  const sky = skyOf(40, 0), sun = [0.5, -0.58, 0.643], R = raster([], -288, -288, 288, 2), S = solve(R, { sun, sunE: sky.sun, skyE: sky.E, skyL: (d) => skyAt(sky, d, sun), x0: -SPAN / 2, y0: -SPAN / 2 }), up = lightAt(S.data, N / 2, N / 2, 0, 0, 0, 1);
  // a plain white sky must come out exactly: even part 1/4 of the sum over the sphere, level ground half of the upper sphere's light
  const W = solve(R, { sun, sunE: [0, 0, 0], skyE: [Math.PI, Math.PI, Math.PI], skyL: () => [1, 1, 1], x0: -SPAN / 2, y0: -SPAN / 2, ground: [0, 0, 0] }), o = ((N / 2) * N + N / 2) * 4; assert.ok(Math.abs(W.data[o] - Math.PI / 2) < Math.PI / 2 * 0.02, `even part ${W.data[o]}`); assert.ok(Math.abs(lightAt(W.data, N / 2, N / 2, 0, 0, 0, 1)[1] - Math.PI) < Math.PI * 0.06);
  assert.ok(Math.abs(lum(up) - lum(sky.E)) < lum(sky.E) * 0.25, `${lum(up)} against ${lum(sky.E)}`);
});
test('a street between houses is darker at the ground than higher up, and warmer opposite a sunny wall', () => {
  const sky = skyOf(35, 0), sun = [0, -0.819, 0.574], list = [box(-250, 10, 250, 60, 20), box(-250, -60, 250, -10, 20)], R = raster(list, -288, -288, 288, 2), S = solve(R, { sun, sunE: sky.sun, skyE: sky.E, skyL: (d) => skyAt(sky, d, sun), x0: -SPAN / 2, y0: -SPAN / 2 });
  const i = N / 2, j = N / 2, low = lum(lightAt(S.data, i, j, 0, 0, 0, 1)), high = lum(lightAt(S.data, i, j, 3, 0, 0, 1)); assert.ok(low < high * 0.9, `${low.toFixed(3)} at the ground, ${high.toFixed(3)} at 14 m`);
  const toSunny = lightAt(S.data, i, j, 2, 0, 1, 0), away = lightAt(S.data, i, j, 2, 0, -1, 0); assert.ok(lum(toSunny) > lum(away), 'the sunny wall gives light back'); assert.ok(toSunny[0] / toSunny[2] > away[0] / away[2], 'and it is warmer'); assert.equal(STEP * N, SPAN);
});
test('what stands behind a row of houses is known to be hidden, what looks over it is not', () => {
  const n = 288, cell = 2, top = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 152; i < 158; i++) top[j * n + i] = 200; // a wall 20 m high, 16 to 28 m east of the eye
  const H = horizon({ top, n, cell, hx: -288, hy: -288 }, 0, 0, 1.7); assert.ok(behind(H, 300, 0, 10, 20, 20, 10)); assert.ok(!behind(H, 300, 0, 300, 20, 20, 300)); assert.ok(!behind(H, -300, 0, 10, 20, 20, 10)); assert.ok(!behind(H, 30, 0, 10, 10, 10, 10)); assert.ok(!behind(H, 40, 280, 10, 60, 20, 10));
});
test('the colours never tip over, however little light was measured', () => {
  const out = { v: null, set(...v) { this.v = v; return this; } }; for (const e of [null, [0, 0, 0], [0, 1, 0], [1e-9, 1e-9, 1e-9], [0.02, 9, 0.02], [3, 4, 6]]) { const { v } = balance(e, 0.6, out); assert.ok(v[1] === 1 && v.every((q) => q >= 0.75 && q <= 1.4), `${e}: ${v}`); }
  assert.deepEqual(balance([0, 0, 0], 0.6, out).v, [1, 1, 1]); const c = balance([3, 4, 6], 0.6, out).v; assert.ok(c[0] > 1 && c[2] < 1, 'blue shade gets warmer');
});
test('the white of the picture keeps shade cool, sun warm and a street full of lamps from turning brown', () => {
  const v = new THREE.Vector3(), eye = [0.105, 0.109, 0.13], day = skyOf(24, 0.25), w = whiteOf(eye, day.sun, 0, v).clone(), rb = (c) => (c[0] * w.x) / (c[2] * w.z); // measured in a shaded street in SoHo
  assert.ok(rb(eye) > 0.7 && rb(eye) < 0.97, `shade ${rb(eye).toFixed(2)}`); assert.ok(rb(day.sun) > 1.2 && rb(day.sun) < 1.6, `sun ${rb(day.sun).toFixed(2)}`); assert.deepEqual(whiteOf(null, day.sun, 0, v).toArray(), [1, 1, 1]);
  whiteOf(eye, [0, 0, 0], 1, v); assert.ok((5.2 * v.x) / (2.1 * v.z) < 2 && v.x / v.z > 0.7, 'lamps are nearly white, white screens hardly blue'); assert.ok(v.y === 1);
});
test('shade() finds its places in the shaders of three.js, and a second time changes nothing', () => {
  const m = new THREE.MeshPhysicalMaterial({ clearcoat: 1 }); assert.equal(shade(m), m); const s = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(s, {});
  const f = s.fragmentShader, at = (q) => { const i = f.indexOf(q); assert.ok(i >= 0, `missing: ${q}`); return i; };
  assert.ok(at('material.roughness=max(gRk.x,uVeil)') < at('material.roughness=gRk.x;')); assert.ok(at('directLight.color=uSunE*sunVis') < at('irradiance=volE(vWpos,wn)')); at('gB=vec4(octN('); assert.ok(s.vertexShader.includes('vWpos=(modelMatrix*wq).xyz')); assert.ok(at('radiance=(envL(') > 0 && !f.includes('radiance+=')); for (const k of ['uCsm', 'uVol', 'uEnvC', 'uSheen', 'uVeil']) assert.ok(s.uniforms[k], k);
  const again = f.length; m.onBeforeCompile(s, {}); assert.equal(s.fragmentShader.length, again);
});
test('riders of a fast train are not taken for their neighbours', () => {
  const rows = 24, run = (board) => {
    const mv = createMotion(), cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500), o = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.4, 1), new THREE.MeshStandardMaterial(), rows), at = new THREE.Matrix4(), M = new THREE.Matrix4(), carry = new THREE.Matrix4(); cam.up.set(0, 0, 1); let n = 0;
    for (let f = 0; f < 4; f++) {
      const X = 9000 + f * 10.2; at.makeRotationZ(0.3).setPosition(X, 4000 + f * 3.1, 2); for (let i = 0; i < rows; i++) o.setMatrixAt(i, M.makeTranslation(i * 0.6 - 6, i % 2 ? 1 : -1, 0.8 + (i === 3 && f === 3 ? 0.1 : 0)).premultiply(at)); o.instanceMatrix.needsUpdate = true; o.updateMatrixWorld();
      cam.position.setFromMatrixPosition(at).add(new THREE.Vector3(0, 0, 1.6)); cam.lookAt(cam.position.x + 5, cam.position.y + 1.5, 3.6); cam.updateMatrixWorld(); carry.makeTranslation(-10.2, -3.1, 0);
      mv.begin(cam, 0.03, f === 0, board && f ? { cab: { m: at, hw: 1.5, len: 80 }, carry } : null); mv.see(o); n = mv.count;
    } return n; };
  assert.equal(run(true), 1); assert.ok(run(false) > 1);
});
