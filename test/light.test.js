// The light between the houses and the table of the sky, as numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { skyOf, skyAt, balance, whiteOf } from '../src/walk/gfx/atmo.js';
import { raster, solve, lightAt, horizon, behind, SPAN, N, STEP } from '../src/walk/gfx/volume.js';
import { slabsOf, createField } from '../src/walk/gfx/field.js';
import * as THREE from 'three';
import { shade, W as shared } from '../src/walk/shade.js';
import { createMotion } from '../src/walk/gfx/motion.js';
import { createAtlas } from '../src/walk/gfx/atlas.js';
import { LAST } from '../src/walk/gfx/passes.js';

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
test('the boxes that stand in for things around: a table is hollow, a post is full, and one that hangs overhead is none', () => {
  const g = (...q) => { const P = []; for (const [x0, y0, z0, x1, y1, z1] of q) { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed().attributes.position.array; P.push(...b); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return m; };
  const [bin, ...more] = slabsOf(g([-0.3, -0.25, 0, 0.3, 0.25, 0.9])); assert.equal(more.length, 0); assert.ok(Math.abs(bin[2] - 0.3) < 0.02 && Math.abs(bin[3] - 0.25) < 0.02 && bin[4] < 0.02 && Math.abs(bin[5] - 0.9) < 0.02 && bin[6] > 0.9, bin.join(' '));
  const table = slabsOf(g([-1, -0.4, 0.7, 1, 0.4, 0.78], [-1, -0.4, 0, -0.94, -0.34, 0.7], [0.94, -0.4, 0, 1, -0.34, 0.7], [-1, 0.34, 0, -0.94, 0.4, 0.7], [0.94, 0.34, 0, 1, 0.4, 0.7])); assert.ok(table.some((b) => b[4] < 0.1 && b[6] < 0.3) && table.some((b) => b[4] > 0.6 && b[6] > 0.8), JSON.stringify(table)); assert.equal(slabsOf(g([-1, -1, 3, 1, 1, 3.1])).length, 0);
});
test('the blocks of the shadow maps know how high above the sea a thing stands, for every map and at every height of the sun', () => {
  const scene = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2), new THREE.MeshStandardMaterial()), eye = new THREE.PerspectiveCamera(); box.castShadow = true; scene.add(box); eye.position.set(120, -40, 1.7); eye.up.set(0, 0, 1); eye.lookAt(130, -30, 1.7); eye.updateMatrixWorld(true); shared.uSunE.value.set(3, 3, 2); shared.uLn.value = 0; const seen = new Map();
  const gl = { createSampler: () => ({}), samplerParameteri() {}, bindSampler() {} }, r = { setRenderTarget() {}, clear() {}, render(s) { const u = s.children[0]?.material?.uniforms; if (u?.uTo) seen.set(u.uAt.value.slice(0, 2).join(), u.uTo.value.clone()); }, info: { render: { triangles: 12, calls: 1 } }, properties: { get: () => ({}) }, getContext: () => gl };
  for (const low of [false, true]) for (const alt of [6, 26, 70]) {
    const a = (alt * Math.PI) / 180, sun = new THREE.Vector3(Math.cos(a) * 0.6, -Math.cos(a) * 0.8, Math.sin(a)), A = createAtlas({ low, scene, city: { cast: () => 0, castVersion: 0, shadowScene: new THREE.Scene() } }); seen.clear(); for (let f = 1; f < 12; f++) A.update(r, eye, sun, f); const C = low ? 3 : 4, NN = low ? 1024 : 2048; assert.equal(seen.size, C);
    for (let i = 0; i < C; i++) for (const p of [[122, -36, 0], [118, -41, 3.5], [125, -38, -2], [140, 20, 88]]) {
      const q = new THREE.Vector3(...p).applyMatrix4(shared.uCsmR.value), m = shared.uCsmS.value[i], n = i === 3 ? NN / 2 : NN, row = ((q.y - m.y) / m.z / 2 + 0.5) * n, d = q.z * shared.uCsmZ.value.x + shared.uCsmO.value.getComponent(i), to = seen.get([(i & 1) * NN, (i >> 1) * NN].join()); assert.ok(Math.abs(row * to.x + to.y + d * to.z - p[2]) < 1e-3, `map ${i}, sun ${alt}: ${(row * to.x + to.y + d * to.z).toFixed(3)} for ${p[2]}`);
    } A.dispose();
  }
});
test('who and what takes light from the ground: people as two boxes, nothing far away, no thin post in the coarse picture', () => {
  const F = createField({ low: false }), herd = (g, at) => { const o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial(), at.length), M = new THREE.Matrix4(); at.forEach(([x, y, h = 0, k = 1], i) => o.setMatrixAt(i, M.makeRotationZ(h).scale(new THREE.Vector3(k, k, k)).setPosition(x, y, 0.15))); o.updateMatrixWorld(); return o; };
  const man = new THREE.BoxGeometry(0.5, 0.5, 1.8); man.setAttribute('aBone', new THREE.BufferAttribute(new Float32Array(man.attributes.position.count * 4), 4)); const post = new THREE.BoxGeometry(0.06, 0.06, 1).translate(0, 0, 0.5), bin = new THREE.BoxGeometry(0.6, 0.6, 1).translate(0, 0, 0.5), high = new THREE.BoxGeometry(3, 1, 0.1).translate(0, 0, 2.6);
  F.ms = 1e9; const list = [herd(man, [[2, 1, Math.PI / 2], [500, 0]]), 7, herd(post, [[3, 3]]), 7, herd(bin, [[-4, 2]]), 7, herd(high, [[0, 0]]), 7], near = F.aim(0, list, 0.01, 0, 512); assert.equal(near.n, 4, 'two for the man, one for the post, one for the bin; the one 500 m away and what hangs overhead are left out');
  const [A, B, C] = near.A; assert.ok(Math.abs(A[0] - 2) < 1e-6 && Math.abs(A[1] - 1) < 1e-6 && Math.abs(A[3] - 1) < 1e-6, 'he looks north'); assert.ok(B[2] === 0 && Math.abs(B[3] - 0.84) < 1e-6 && Math.abs(C[1] - 0.15) < 1e-6, 'and stands on the sidewalk'); const far = F.aim(1, list, 0, 0, 256); assert.equal(far.n, 3, 'the post is too thin for the coarse picture'); F.dispose();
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
test('the film: sunny concrete stays below white, white cloth keeps its folds, shade is dark but not black', () => {
  // the curve as the shader has it, read from its own text
  const n = (re) => +(LAST.match(re) || [])[1], P = n(/float P=([\d.]+)/), a = n(/,a=([\d.]+),m=/), m = n(/,m=([\d.]+)/), l = n(/,l=([\d.]+);/), k = n(/\(top-\.5\)\*([\d.]+)\)/), c = 1.45; assert.ok([P, a, m, l, k].every((v) => v > 0), 'the curve is found');
  const step = (x) => { const t = Math.max(0, Math.min(1, x / m)); return t * t * (3 - 2 * t); }, l0 = ((P - m) * l) / a, S0 = m + l0, S1 = m + a * l0, C2 = (a * P) / (P - S1), film = (v) => { const x = v > 0.5 ? 0.5 + Math.log(1 + (v - 0.5) * k) / k : v, w0 = 1 - step(x), w2 = x >= S0 ? 1 : 0, y = m * (x / m) ** c * w0 + (m + a * (x - m)) * (1 - w0 - w2) + (P - (P - S1) * Math.exp((-C2 / P) * (x - S0))) * w2; return y > 0.0031308 ? 1.055 * y ** (1 / 2.4) - 0.055 : y * 12.92; };
  const T = skyOf(24, 0.12), sy = T.sun[1], open = 6 / (sy * (0.5 * Math.sin(0.42) + 0.3 * Math.cos(0.42)) + T.E[1]), lit = (alb) => ((alb * (sy * Math.sin(0.42) + T.E[1] * 0.8)) / Math.PI) * open, shade = (alb) => ((alb * T.E[1] * 0.45) / Math.PI) * open;
  assert.ok(film(lit(0.33)) > 0.68 && film(lit(0.33)) < 0.86, `sunny pavement ${film(lit(0.33)).toFixed(2)}`); assert.ok(film(lit(0.7)) < 0.975, `white cloth ${film(lit(0.7)).toFixed(3)}`); assert.ok(film(lit(0.7)) - film(lit(0.55)) > 0.015, 'and light greys are still told apart');
  assert.ok(film(shade(0.33)) > 0.2 && film(shade(0.33)) < 0.5, `pavement in the shade ${film(shade(0.33)).toFixed(2)}`); assert.ok(film(shade(0.04)) < 0.12, `black cloth in the shade ${film(shade(0.04)).toFixed(2)}`); let last = -1; for (let v = 0; v < 40; v += 0.01) { const y = film(v); assert.ok(y >= last && y <= 1.0001); last = y; }
});
test('the light of a low sun is golden, not a burning band, and the shade beside it is blue', () => {
  const T = skyOf(4, 0.1); for (const el of [0.03, 0.08, 0.2]) { const c = skyAt(T, [Math.cos(el), 0, Math.sin(el)], [1, 0]); assert.ok(c[0] / c[2] < 8 && c[2] > 0.02, `${el}: ${c.map((v) => v.toFixed(2))}`); } assert.ok(T.E[2] / T.E[0] > 1.2, 'blue from above'); assert.ok(T.sun[0] / T.sun[2] > 2.5, 'gold from the sun');
  let last = 9; for (let a = 0; a >= -16; a--) { const S = skyOf(a, 0.1), c = lum(skyAt(S, [Math.cos(0.05), 0, Math.sin(0.05)], [1, 0])); assert.ok(c < last, `the glow over the place where the sun went down fades: ${a}`); last = c; } const B = skyAt(skyOf(-4, 0.1), [0, Math.cos(0.8), Math.sin(0.8)], [1, 0]); assert.ok(B[0] / B[1] < 0.9 && B[2] / B[1] > 1.6, 'the blue hour is blue, not purple');
});
test('shadow maps: the moving sun never makes one frame draw them all; after dark lamps take the place of the finest map', () => {
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2), new THREE.MeshStandardMaterial()), scene = new THREE.Scene(); box.castShadow = true; box.position.set(3, 1, 1); box.updateMatrixWorld(true); scene.add(box);
  let drawn = 0; const r = { setRenderTarget() {}, clear() {}, render() { drawn++; }, info: { render: { triangles: 12, calls: 1 } }, properties: { get: () => ({}) }, getContext: () => ({}) }, A = createAtlas({ low: false, scene, city: { cast: () => 0, castVersion: 0, shadowScene: new THREE.Scene() } });
  const eye = new THREE.PerspectiveCamera(); eye.position.set(0, 0, 1.7); eye.up.set(0, 0, 1); eye.lookAt(10, 0, 1.7); eye.updateMatrixWorld(true); shared.uSunE.value.set(3, 3, 2); shared.uLn.value = 0; const sun = (f) => new THREE.Vector3(0.6, -0.6 + f * 1e-5, 0.45).normalize();
  for (let f = 1; f < 12; f++) A.update(r, eye, sun(f), f); let most = 0; for (let f = 12; f < 44; f++) { A.update(r, eye, sun(f), f); most = Math.max(most, A.maps.filter((m) => m.frame === f).length); } assert.ok(most <= 3 && A.maps[0].frame === 43, `${most} maps in one frame`); assert.equal(shared.uLt.value, 0);
  shared.uSunE.value.set(0.05, 0.05, 0.08); shared.uLn.value = 2; shared.uLs.value[0].set(2, 0, 8.9, 20); shared.uLs.value[1].set(80, 0, 8.9, 20); shared.uLc.value[0].set(4, 4, 3, 1); shared.uLc.value[1].set(4, 4, 3, 1); drawn = 0; A.update(r, eye, sun(0), 44); A.update(r, eye, sun(0), 45);
  assert.ok(shared.uLt.value > 0 && A.spots[0].frame >= 44); assert.ok(A.spots[0].calls === 1, 'the box stands under the first lamp'); assert.equal(A.spots[1].calls, 0, 'and not under the second'); assert.ok(shared.uCsmS.value[0].z < 0.001, 'nothing asks the finest map of the sun'); shared.uLn.value = 0; shared.uSunE.value.set(3, 3, 2); A.update(r, eye, sun(0), 46); assert.ok(shared.uLt.value === 0 && A.maps[0].frame === 46); A.dispose();
});
test('the part that draws the walk mode can be read', () => { execFileSync(process.execPath, ['--check', fileURLToPath(new URL('../src/walk/view.js', import.meta.url))], { stdio: 'pipe' }); }); // no other test loads it: a comment in the wrong place would only show in the browser
