// The relief under the map: the same heights as the walk, whole numbers that come back to 4 mm, the bed of the rivers deep enough under the water.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PMTiles } from 'pmtiles';
globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), createElementNS: () => ({}) };
const { hills } = await import('../src/height.js'), { heightsOf, terrarium, SEA } = await import('../src/city/relief.js'), { OX, OY, MERC_PER_M, toLocal } = await import('../src/geo.js');
const file = (p) => new URL(`../public/data/map/${p}`, import.meta.url);
class Disk { constructor(f) { this.f = fs.openSync(f, 'r'); this.n = f.href; } getKey() { return this.n; } async getBytes(o, n) { const b = Buffer.alloc(n), k = fs.readSync(this.f, b, 0, n, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }
hills.start({ on: true, files: { 'height.pmtiles': new PMTiles(new Disk(file('height.pmtiles'))) }, far: fs.readFileSync(file('height-far.bin')) });
const back = (d, k) => d[k * 4] * 256 + d[k * 4 + 1] + d[k * 4 + 2] / 256 - 32768;
test('a square of the map holds the heights of the walk', async (t) => {
  const [x, y] = toLocal(-73.9176, 40.8711), Z = 14, X = Math.floor((x * MERC_PER_M + OX) * 2 ** Z), Y = Math.floor((OY - y * MERC_PER_M) * 2 ** Z), n = 256; await hills.around(x, y, 1900); for (const i of [0, 1]) for (const j of [0, 1]) await hills.load(X * 2 + i, Y * 2 + j);
  const t0 = performance.now(), h = heightsOf(Z, X, Y, n), ms = performance.now() - t0, d = terrarium(h); let wet = 0, top = -99; for (let k = 0; k < h.length; k += 7) { assert.ok(Math.abs(back(d, k) - h[k]) < 0.004); const px = ((X + ((k % n) + 0.5) / n) / 2 ** Z - OX) / MERC_PER_M, py = (OY - (Y + (Math.floor(k / n) + 0.5) / n) / 2 ** Z) / MERC_PER_M; if (h[k] === SEA) { wet++; assert.ok(hills.wet(px, py)); } else assert.ok(Math.abs(h[k] - hills.true(px, py)) < 1e-4); top = Math.max(top, h[k]); }
  t.diagnostic(`${ms.toFixed(0)} ms, highest ${top.toFixed(1)} m, water ${((wet * 7 * 100) / h.length).toFixed(0)} %`); assert.ok(top > 25 && wet > 100);
});
test('programs that know the eye only on foot get it on the map too: the vehicles there', async () => {
  const { onHills } = await import('../src/walk/hills.js'), { vehicleMaterial, classUniforms, sharedUniforms } = await import('../src/vehicles/material.js'), was = hills.on; hills.on = true; const m = vehicleMaterial(classUniforms(sharedUniforms(), { box: [1, 0, 1, 1], seatA: '#fff', seatB: '#fff' }), 'near'), s = { vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: {} }; assert.ok(onHills(s)); hills.on = was;
  assert.match(s.vertexShader, /#ifndef WALK\n#define uEyeW uHEye\nuniform vec3 uHEye;\n#endif/); assert.ok(s.uniforms.uHEye);
});
test('a thing of the map that the walk wears as a copy stands on the hills once, not twice', async () => {
  const THREE = await import('three'), { hill } = await import('../src/walk/hills.js'), was = hills.on; hills.on = true; const once = (s) => { for (const k of ['vertexShader', 'fragmentShader']) for (const q of [/^float vHill;/gm, /^varying vec2 vHillG;/gm]) assert.ok((s[k].match(q) || []).length <= 1, `${k} ${q}`); assert.equal((s.vertexShader.match(/vHill=/g) || []).length, one); };
  const text = () => ({ vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} }), m = new THREE.MeshStandardMaterial(); let ran = 0; m.onBeforeCompile = () => { ran++; }; hill(m); const s0 = text(); m.onBeforeCompile(s0); const one = (s0.vertexShader.match(/vHill=/g) || []).length; assert.ok(one > 0);
  const bare = m.clone(); bare.onBeforeCompile = m.onBeforeCompile; const s1 = text(); bare.onBeforeCompile(s1); once(s1); // a copy nobody has touched: as the thing itself
  const c = m.clone(), prev = (c.onBeforeCompile = m.onBeforeCompile); c.onBeforeCompile = (s, r) => { prev.call(c, s, r); s.vertexShader = `// walk\n${s.vertexShader}`; }; hill(c); const s2 = text(); c.onBeforeCompile(s2); once(s2); assert.equal(ran, 3); hills.on = was;
});
