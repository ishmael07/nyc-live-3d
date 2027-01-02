// The places of all objects of a scene, worked out only for who moved: the same matrices as three.js itself gives, whatever happens to the tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { settle, createFlat } from '../src/walk/gfx/settle.js';

const dice = (a) => () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
function forest(rnd) { const all = [new THREE.Scene()]; for (let i = 0; i < 120; i++) { const o = i % 9 === 4 ? new THREE.PerspectiveCamera() : i % 7 === 3 ? new THREE.Group() : new THREE.Mesh(); all[Math.floor(rnd() * all.length)].add(o); all.push(o); } return all; }
test('settle gives every object the place three.js gives it, through 400 rounds of moving, turning, hanging elsewhere and matrices written by hand', () => {
  const a = forest(dice(5)), b = forest(dice(5)), r = dice(9);
  for (let n = 0; n < 400; n++) {
    for (let k = Math.floor(r() * 5); k > 0; k--) {
      const i = 1 + Math.floor(r() * (a.length - 1)), j = Math.floor(r() * a.length), what = r(), v = [r() * 9, r() * 9, r() * 9]; let up = false; a[j].traverseAncestors((p) => { if (p === a[i]) up = true; });
      for (const l of [a, b]) { const o = l[i]; if (what < 0.3) o.position.set(...v); else if (what < 0.5) o.rotation.set(...v); else if (what < 0.6) o.scale.set(...v); else if (what < 0.7) { if (!up && i !== j) l[j].add(o); } else if (what < 0.8) { o.matrixAutoUpdate = false; o.matrix.makeTranslation(...v); if (v[0] > 4) o.matrixWorldNeedsUpdate = true; } else if (what < 0.9) o.matrixAutoUpdate = true; else { o.position.set(...v); o.updateMatrixWorld(); o.position.set(1, 2, 3); } }
    }
    settle(a[0]); b[0].updateMatrixWorld(); for (let i = 0; i < a.length; i++) { assert.deepEqual(a[i].matrixWorld.elements, b[i].matrixWorld.elements, `round ${n}, object ${i}`); if (a[i].isCamera) assert.deepEqual(a[i].matrixWorldInverse.elements, b[i].matrixWorldInverse.elements); }
  }
});
test('who has not moved is not worked out again', () => { const l = forest(dice(3)); settle(l[0]); let n = 0; for (const o of l) { const f = o.updateMatrix; o.updateMatrix = function () { n++; f.call(this); }; } settle(l[0]); const own = l.filter((o) => { let c = o.isCamera; o.traverseAncestors((p) => { c ||= p.isCamera; }); return c; }).length; assert.equal(n, own); l.find((o) => o.isMesh && o.parent === l[0]).position.x += 1; n = 0; settle(l[0]); assert.equal(n, own + 1); });

test('a pass over the list of what can be seen draws the same things in the same groups as a walk through the whole tree', () => {
  const r = dice(21), l = forest(r), scene = l[0], cam = new THREE.PerspectiveCamera(), flat = createFlat(); scene.add(new THREE.HemisphereLight()); let looks = 0, lit = 0;
  const project = (o, order, out) => { looks++; if (o.visible === false) return; if (o.layers.test(cam.layers)) { if (o.isGroup) order = o.renderOrder; else if (o.isMesh || o.isLight) out.push(`${o.id} ${order}`); } for (const c of o.children) project(c, order, out); }, three = { render(s) { const out = []; project(s, 0, out); this.got = out.sort().join(); } };
  for (let n = 0; n < 60; n++) {
    for (const o of l.slice(1)) { o.visible = r() > 0.1; if (o.isGroup) o.renderOrder = r() < 0.2 ? 3 : 0; if (o.isMesh) o.layers.mask = [1, 2, 3][Math.floor(r() * 3)]; } const a = [], b = []; scene.traverseVisible((o) => a.push(o.id)); flat.gather(scene, (o) => b.push(o.id)); assert.deepEqual(b.sort(), a.sort());
    for (const k of [0, 1]) { cam.layers.set(k); three.render(scene); const all = three.got, kids = scene.children; flat.render(three, scene, cam); assert.equal(three.got, all); assert.equal(scene.children, kids); lit += all.length; }
  }
  assert.ok(lit > 1000);
});
test('who was taken away and comes back to the same place finds out that it has moved on meanwhile', () => { const s = new THREE.Scene(), g = new THREE.Group(), o = new THREE.Mesh(); s.add(g.add(o)); o.position.x = 1; settle(s); g.remove(o); g.position.x = 5; settle(s); settle(s); g.add(o); settle(s); assert.equal(o.matrixWorld.elements[12], 6); });
test('who is turned, worked out and turned back in between stands as he should', () => { const s = new THREE.Scene(), o = new THREE.Mesh(); s.add(o); settle(s); o.rotation.z = 1; o.updateMatrixWorld(); o.rotation.z = 0; settle(s); assert.equal(o.matrixWorld.elements[0], 1); });
test('what hangs on something hidden is not worked out, and stands right when it comes back', () => {
  for (const auto of [true, false]) { const s = new THREE.Scene(), g = new THREE.Group(), h = new THREE.Group(), o = new THREE.Mesh(); s.add(g.add(h.add(o))); h.matrixAutoUpdate = o.matrixAutoUpdate = auto; if (auto) o.position.x = 1; else o.matrix.makeTranslation(1, 0, 0); settle(s); h.visible = false; let n = 0; const f = o.matrixWorld.multiplyMatrices; o.matrixWorld.multiplyMatrices = function (...a) { n++; return f.apply(this, a); }; g.position.x = 5; settle(s); settle(s); assert.equal(n, 0); h.visible = true; settle(s); assert.equal(o.matrixWorld.elements[12], 6); settle(s); if (auto) assert.equal(n, 1); }
});
test('near things are painted before far ones, and what was laid down beforehand after both; the first pass leaves colours, clothes and list as they were', () => {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), flat = createFlat(), log = [], sort = []; cam.position.set(0, 0, 0); const wall = new THREE.MeshBasicMaterial(), bare = new THREE.MeshBasicMaterial(), g = new THREE.BoxGeometry(2, 2, 2); g.computeBoundingSphere();
  const put = (name, x, mat = new THREE.MeshBasicMaterial(), order = 0) => { const o = new THREE.Mesh(g, mat); o.name = name; o.position.x = x; o.renderOrder = order; scene.add(o); return o; }; put('road', 1, undefined, 2); put('far car', 90); const house = put('house', 20, wall), late = put('house not ready', 60, wall); house.userData.early = late.userData.early = bare; put('near car', 30); scene.updateMatrixWorld();
  const ink = { mask: null, lock: false, setMask(v) { this.mask = v; }, setLocked(v) { this.lock = v; } }, masks = [], r = { state: { buffers: { color: ink } }, getContext: () => ({ colorMask: (...a) => masks.push(a[0]) }), setOpaqueSort: (f) => sort.push(f), render(s) { const f = sort.at(-1); log.push(s.children.map((o) => ({ object: o, material: o.material, groupOrder: 0, renderOrder: o.renderOrder, z: 0, id: o.id })).sort(f).map((q) => `${q.object.name}${q.material === bare ? ' bare' : ''}`)); } };
  flat.gather(scene, () => {}); const kids = scene.children; cam.layers.set(0); assert.equal(flat.first(r, scene, cam, (o) => o !== late), 1); flat.render(r, scene, cam);
  assert.deepEqual(log, [['house bare'], ['near car', 'house not ready', 'far car', 'house', 'road']]); assert.deepEqual(masks, [false, true]); assert.equal(ink.lock, false); assert.equal(house.material, wall); assert.equal(scene.children, kids); assert.equal(sort.at(-1), null);
});
