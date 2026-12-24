// What the map's things wear on foot is given back, and nothing is held on to (train rides make and drop hundreds of meshes). And: the boxes that throw the shadows of buses.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWear } from '../src/walk/gfx/wear.js';
import { createHulls } from '../src/walk/gfx/hulls.js';
import { shade, HEAD } from '../src/walk/shade.js';
import { heroMaterial } from '../src/vehicles/hero-material.js';
import { vehicleMaterial } from '../src/vehicles/material.js';

const pair = () => { const back = new Map(), copies = new Map(); return { plain: (m) => back.get(m) || m, dress: (m) => { let c = copies.get(m); if (!c) { c = m.clone(); copies.set(m, c); back.set(c, m); } return c; } }; };
test('things of the map get their own material back when they are gone', () => {
  const { plain, dress } = pair(), w = createWear(plain, dress), m = new THREE.MeshBasicMaterial(), keep = new THREE.Mesh(new THREE.BoxGeometry(), m), glass = new THREE.Mesh(keep.geometry, new THREE.MeshBasicMaterial({ transparent: true })), many = new THREE.Mesh(keep.geometry, [m, m]); keep.layers.mask = 5;
  assert.notEqual(w.put(keep, 0), m); assert.equal(keep.layers.mask, 1); w.put(glass, 0); assert.equal(glass.layers.mask, 2); w.put(many, 0); assert.equal(many.material.length, 2); assert.equal(w.size, 3);
  for (let f = 1; f < 4000; f++) { w.put(keep, f); w.put(new THREE.Mesh(keep.geometry, m), f); if (f % 120 === 0) w.sweep(f); }
  assert.ok(w.size < 380, `${w.size} things are held`); assert.equal(many.material[0], m, 'the one out of sight wears its own again'); assert.notEqual(keep.material, m); w.clear(); assert.equal(keep.material, m); assert.equal(keep.layers.mask, 5); assert.equal(w.size, 0);
});
test('a material changed by the map in the meantime is taken over', () => {
  const { plain, dress } = pair(), w = createWear(plain, dress), a = new THREE.MeshBasicMaterial(), b = new THREE.MeshBasicMaterial(), o = new THREE.Mesh(new THREE.BoxGeometry(), a); w.put(o, 0); o.material = b; assert.equal(w.put(o, 1), dress(b)); w.clear(); assert.equal(o.material, b);
});
test('the shadow boxes of a bus lie inside it, on the road and along its heading', () => {
  const s = new THREE.Scene(), h = createHulls(s), a = 0.7, c = Math.cos(a), d = Math.sin(a); h.begin(); h.add(100, 200, 0, c, d, 0, 6.1, 1.295, 0.32, 3.02, 0.45, 3.85, -3.35); h.end(); assert.equal(h.mesh.count, 4); assert.equal(h.mesh.material.visible, false); assert.ok(h.mesh.userData.cast);
  const M = new THREE.Matrix4(), v = new THREE.Vector3(); let lo = 9, hi = 0; for (let i = 0; i < 4; i++) { h.mesh.getMatrixAt(i, M); assert.ok(M.determinant() > 0); for (let k = 0; k < 8; k++) { v.set(k & 1 ? 0.5 : -0.5, k & 2 ? 0.5 : -0.5, k & 4 ? 0.5 : -0.5).applyMatrix4(M); const x = v.x - 100, y = v.y - 200; assert.ok(Math.abs(x * c + y * d) < 6.1 && Math.abs(-x * d + y * c) < 1.295); lo = Math.min(lo, v.z); hi = Math.max(hi, v.z); } }
  assert.ok(lo > 0 && lo < 0.05 && hi < 3.02 && hi > 2.9); h.begin(); h.end(); assert.equal(h.mesh.count, 0); for (let i = 0; i < 99; i++) h.add(0, 0, 0, 1, 0, 0.03, 9, 1.4, 0.9, 3.6, 0.8, 6, -6); h.end(); assert.ok(h.mesh.count <= h.mesh.instanceMatrix.count); h.dispose(); assert.equal(s.children.length, 0);
});
test('trains and buses take the light of the walk mode only on foot, and no glint can overflow the picture', () => {
  for (const m of [heroMaterial({}, false), heroMaterial({}, true), vehicleMaterial({}, 'normal'), vehicleMaterial({}, 'ghost')]) { assert.equal(m.fragmentShader.split('/*WALK*/').length, 2); assert.ok(m.fragmentShader.includes('ifdef WALK')); assert.ok(!m.defines.WALK, 'the map keeps its own light'); }
  for (const f of ['sunVis(', 'volE(', 'lampE(', 'envL(']) assert.ok(HEAD.includes(f));
  const s = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; shade(new THREE.MeshPhysicalMaterial()).onBeforeCompile(s, {}); assert.match(s.fragmentShader, /gl_FragColor\.rgb=min\(gl_FragColor\.rgb,vec3\(\d/);
});
