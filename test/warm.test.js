// Graphics programs are built beside the page: a make-believe renderer whose programs take their time.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three';
const { createWarm, kind } = await import('../src/walk/gfx/warm.js');
/** r.finish(n): the next n programs are done. Like three, one program for each material and kind of thing, and it remembers the last one of a material. */
function fake(parallel = true) {
  const props = new Map(), all = [], P = (m) => { let p = props.get(m); if (!p) props.set(m, (p = { map: new Map() })); return p; };
  return { all, extensions: { has: (n) => parallel && n === 'KHR_parallel_shader_compile' }, outputColorSpace: 'srgb', getRenderTarget: () => null, properties: { get: P }, spaces: [],
    compile(scene) { this.spaces.push(this.outputColorSpace); scene.traverseVisible(() => assert.fail('nothing of ours is a light')); scene.traverse((o) => { assert.ok(o.isMesh); for (const m of [].concat(o.material)) { const p = P(m), k = kind(o); if (!p.map.has(k)) { const q = { done: false, k, m, isReady() { return this.done; } }; p.map.set(k, q); all.push(q); } p.currentProgram = p.map.get(k); } }); },
    finish(n = 99) { for (const q of all) if (!q.done && n-- > 0) q.done = true; } };
}
const mesh = (m) => new THREE.Mesh(new THREE.BufferGeometry(), m), mat = () => new THREE.MeshBasicMaterial();
const picture = (w, r, scene) => { w.begin(r); scene.traverseVisible((o) => { o.layers.mask = 1; w.see(o); }); w.hold(r, scene, null); const shown = []; scene.traverseVisible((o) => { if (o.isMesh && o.layers.mask) shown.push(o); }); w.release(); return shown; };

test('what is not ready sits the picture out and comes back by itself, everything is asked for at once', () => {
  const w = createWarm(), r = fake(), s = new THREE.Scene(), a = mesh(mat()), b = mesh(mat()); s.add(a, b); assert.equal(picture(w, r, s).length, 0); assert.equal(r.all.length, 2); assert.equal(w.left, 2);
  r.finish(1); assert.deepEqual(picture(w, r, s), [a]); assert.equal(w.share, 0.5); r.finish(); assert.deepEqual(picture(w, r, s), [a, b]); assert.equal(w.left, 0); assert.equal(w.share, 1); assert.equal(a.layers.mask, 1); assert.equal(r.all.length, 2, 'asked for once');
  assert.ok(r.spaces.every((x) => x === 'srgb-linear')); assert.equal(r.outputColorSpace, 'srgb', 'put back');
});
test('one material worn by two kinds of things has two programs, and each waits for its own', () => {
  const w = createWarm(), r = fake(), s = new THREE.Scene(), m = mat(), a = mesh(m), b = new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 3); s.add(a, b); picture(w, r, s); assert.deepEqual(r.all.map((q) => q.k), [0, 1]); r.all[1].done = true; assert.deepEqual(picture(w, r, s), [b]);
});
test('a thing with several materials waits for all of them', () => { const w = createWarm(), r = fake(), s = new THREE.Scene(), a = mesh([mat(), mat()]); s.add(a); picture(w, r, s); assert.equal(r.all.length, 2); r.finish(1); assert.equal(picture(w, r, s).length, 0); r.finish(); assert.equal(picture(w, r, s).length, 1); });
test('a program that never says it is ready is used after a while', () => { let t = 0; const w = createWarm({ now: () => t }), r = fake(), s = new THREE.Scene(); s.add(mesh(mat())); assert.equal(picture(w, r, s).length, 0); t = 9500; assert.equal(picture(w, r, s).length, 1); });
test('the programs of the picture itself: ready only when all are; the last one goes straight to the screen', () => {
  const w = createWarm(), r = fake(), s = new THREE.Scene(), q = mesh(null), M = [mat(), mat(), mat()]; s.add(q); w.begin(r); w.passes(r, s, null, q, M, M[2]); assert.equal(w.ready, false); assert.deepEqual(r.spaces, ['srgb-linear', 'srgb-linear', 'srgb']); assert.equal(q.material, null); r.finish(2); assert.equal(w.ready, false); r.finish(); assert.equal(w.ready, true); w.passes(r, s, null, q, M, M[2]); assert.equal(r.all.length, 3);
});
test('a renderer that cannot tell: everything as it always was', () => { const w = createWarm(), r = fake(false), s = new THREE.Scene(), a = mesh(mat()); s.add(a); assert.deepEqual(picture(w, r, s), [a]); assert.equal(r.all.length, 0); w.passes(r, s, null, a, [mat()], null); assert.equal(w.ready, true); });
test('programs a graphics card cannot build are named, once each, and only when they are done', () => {
  const w = createWarm(), gone = new Set(), gl = { LINK_STATUS: 1, isContextLost: () => false, getProgramParameter: (p) => !gone.has(p) }, P = ['road', 'glass', 'people'].map((name) => ({ name, program: { name }, done: true, isReady() { return this.done; } })), r = { getContext: () => gl, info: { programs: P } };
  assert.deepEqual(w.broken(r), []); const q = { name: 'cars', program: {}, done: false, isReady() { return this.done; } }; P.push(q); gone.add(q.program); assert.deepEqual(w.broken(r), []); q.done = true; assert.deepEqual(w.broken(r), [], 'asked once more first'); assert.deepEqual(w.broken(r), ['cars']); assert.deepEqual(w.broken(r), ['cars'], 'not twice');
});
test('a material named before the first picture is asked for with the first ones, one named later as well', () => { const w = createWarm(), r = fake(), s = new THREE.Scene(), a = mesh(mat()), b = mesh(mat()); w.name(a, a.material, s); assert.equal(r.all.length, 0); picture(w, r, s); assert.equal(r.all.length, 1); w.name(b, b.material, s); picture(w, r, s); assert.equal(r.all.length, 2); assert.equal(w.extra(b, b.material, s), false); r.finish(); picture(w, r, s); assert.equal(w.extra(b, b.material, s), true); });
test('asking takes time as well: in a picture only for some milliseconds, the rest in the next ones, and nothing is forgotten', () => {
  let t = 0; const w = createWarm({ now: () => t }), r = fake(), s = new THREE.Scene(), C = r.compile; r.compile = function (o, ...q) { o.traverse(() => (t += 1)); return C.call(this, o, ...q); }; for (let i = 0; i < 20; i++) s.add(mesh(mat())); assert.equal(picture(w, r, s).length, 0); assert.equal(r.all.length, 6); r.finish(); assert.equal(picture(w, r, s).length, 6); assert.ok(w.share < 0.7); picture(w, r, s); r.finish(); picture(w, r, s); assert.equal(r.all.length, 20); r.finish(); assert.equal(picture(w, r, s).length, 20); assert.equal(w.share, 1);
  const s2 = new THREE.Scene(); for (let i = 0; i < 20; i++) s2.add(mesh(mat())); w.begin(r); s2.traverseVisible((o) => w.see(o)); w.hold(r, s2, null, Infinity); w.release(); assert.equal(r.all.length, 40, 'before the first picture: all at once');
});
test('the car one gets into takes the place of the simple one only once the card has drawn it', async () => {
  const w = createWarm(), r = fake(), s = new THREE.Scene(), a = mesh(mat()); s.add(a); picture(w, r, s); assert.equal(w.done(a), false); r.finish(); const seen = picture(w, r, s); assert.deepEqual(seen, [a]); picture(w, r, s); assert.equal(w.done(a), true); assert.equal(createWarm().done(a), true, 'a renderer that cannot tell draws at once');
  const { createHeroes } = await import('../src/walk/play/car/hero.js'), { TYPES } = await import('../src/walk/cars/models.js').catch(() => ({})); let ready = false; const H = createHeroes({ group: new THREE.Group(), low: false, shown: () => ready }), c = { t: 0, no: 3, x: 0, y: 0, z: 0, h: 0, v: 0, l: 4.8, len: 4.8, w: 1.85, col: new THREE.Color(0.3, 0.3, 0.3), look: 0, roll: 0, steer: 0, dip: 0, lean: 0, brake: 0, on: 0, hire: 0, sig: 0, r: 0.33, hits: [] }; void TYPES;
  H.show(c, { keep: true }); const at = { x: 0, y: 0 }; H.update(at, false, 0.016); assert.ok(c.hero); assert.equal(c.own, false, 'both would be missing'); ready = true; H.update(at, false, 0.016); assert.equal(c.own, true);
});
test('a thing taken away while it waits for its turn is not asked for: what is left of it makes a program no card can build', () => {
  const w = createWarm(), r = fake(), s = new THREE.Scene(), m = mat(), full = () => { const q = mesh(m); q.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); return q; }, a = full(), b = full();
  s.add(a); w.begin(r); w.see(a); s.remove(a); a.geometry.deleteAttribute('position'); w.hold(r, s, null); w.release(); assert.equal(r.all.length, 0, 'asked for with nothing on');
  s.add(b); assert.equal(picture(w, r, s).length, 0); assert.equal(r.all.length, 1, 'the next one asks again'); r.finish(); assert.deepEqual(picture(w, r, s), [b]);
});
