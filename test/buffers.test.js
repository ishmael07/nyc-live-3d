// Whatever is taken away gives its graphics buffers back: asked of three's own bookkeeping, with a card that only counts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { WebGLAttributes } from '../node_modules/three/src/renderers/webgl/WebGLAttributes.js';
import { WebGLGeometries } from '../node_modules/three/src/renderers/webgl/WebGLGeometries.js';
import { letGo } from '../src/walk/gfx/own.js';

const card = () => { const live = new Set(), gl = new Proxy({ createBuffer: () => { const b = {}; live.add(b); return b; }, deleteBuffer: (b) => live.delete(b) }, { get: (o, k) => o[k] ?? (/^[A-Z_]+$/.test(k) ? k : () => {}) }), attributes = new WebGLAttributes(gl), geometries = new WebGLGeometries(gl, attributes, { memory: { geometries: 0 } }, { releaseStatesOfGeometry() {} }); return { live, draw(o) { const g = o.geometry; geometries.get(o, g); geometries.update(g); if (g.index) attributes.update(g.index, 1); attributes.update(o.instanceMatrix, 1); if (!o.seen) { o.seen = true; o.addEventListener('dispose', () => attributes.remove(o.instanceMatrix)); } } }; };
test('a row of trees that has become too short leaves nothing behind when a longer one takes its place', () => {
  const c = card(), wood = new THREE.BoxGeometry(), mat = new THREE.MeshBasicMaterial(), row = (n) => { const g = new THREE.BufferGeometry(); g.setIndex(wood.index); for (const k of Object.keys(wood.attributes)) g.setAttribute(k, wood.attributes[k]); g.setAttribute('sea', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('tin', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); return new THREE.InstancedMesh(g, mat, n); };
  let o = row(2); c.draw(o); const all = c.live.size; assert.equal(all, 7, 'index, three of the wood, two of the row, the places');
  const other = row(2); c.draw(other); assert.equal(c.live.size, 10); for (let i = 3; i < 20; i++) { letGo(o, ['sea', 'tin']); assert.equal(c.live.size, 7, 'the wood is still there for the others'); o = row(i); c.draw(o); assert.equal(c.live.size, 10); }
  const s = readFileSync(new URL('../src/walk/trees.js', import.meta.url), 'utf8'); assert.ok(s.includes("if (h) letGo(h, ['sea', 'tin']);")); assert.ok(!/deleteAttribute/.test(s), 'an attribute that is only taken off keeps its buffer');
});
