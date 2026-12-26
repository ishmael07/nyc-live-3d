// Falling water, breath, the spray of tyres and the steam from the street stand on the hills like everything else: the light they get (gfx/steam.js) must not come between a program and its word about the hills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.HILLS ||= '1'; await import('./lib/hook.mjs');
const { onHills } = await import('../src/walk/hills.js'), { litSteam } = await import('../src/walk/gfx/steam.js'), THREE = await import('three');
const said = (file) => [...readFileSync(new URL(`../src/walk/${file}`, import.meta.url), 'utf8').matchAll(/vertexShader: *(['`])([^]*?)\1/g)].map((m) => m[2]).filter((v) => /hill:/.test(v) && /gl_Position=projectionMatrix\*v;/.test(v));
const lift = (v) => { const m = litSteam(new THREE.ShaderMaterial({ uniforms: {}, vertexShader: v, fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,1.); }' })); assert.match(m.vertexShader, /vL=steamL/, 'it gets the light'); const s = { vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: {} }; onHills(s); return s.vertexShader; };
test('steam, spray and breath are lifted by the ground they are over', () => { let n = 0; for (const f of ['gfx/spray.js', 'gfx/breath.js', 'props.js']) for (const v of said(f)) { n++; assert.match(lift(v), /gl_Position\+=[^;]*vHill/, f); } assert.ok(n >= 3, `${n} programs read`); });
test('the water of a fountain stands where its stone stands', async () => {
  const { createFountains } = await import('../src/walk/fountains.js'), X = createFountains(); let n = 0;
  X.group.traverse((o) => { if (!/^fountain/.test(o.material?.name || '')) return; const s = { vertexShader: o.material.vertexShader, fragmentShader: o.material.fragmentShader, uniforms: {} }; onHills(s); assert.match(s.vertexShader, /vHill=hillLift\(hillAt\(\((uMid|uFoam\.xy)\)\)\)/, o.material.name); n++; }); assert.equal(n, 2);
});
