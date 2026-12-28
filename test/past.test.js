// The picture before this one, on the hills: what stands still in the city, what rides along in a bus that climbs, and what the river mirrors are looked up where they were, not some height beside it.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), createElementNS: () => ({}) };
const THREE = await import('three'), { hills } = await import('../src/height.js'), { createHills, HILL, hillPass, liftAt, onHills } = await import('../src/walk/hills.js'), { risen } = await import('../src/walk/gfx/past.js'), { createMotion } = await import('../src/walk/gfx/motion.js');
hills.start({ on: true, base: 'http://x/data/map/' }); const L = createHills({ base: 'http://x/data/map/', on: true }), view = readFile('../src/walk/view.js'); function readFile(f) { return fs.readFileSync(new URL(f, import.meta.url), 'utf8'); }
const X = 1880, Y = 8020; L.look(X, Y); await hills.around(X, Y); // Broadway near 125th Street, where the street climbs
const eyeAt = (x, y, z, a) => { const c = new THREE.PerspectiveCamera(60, 1.7, 0.1, 3000); c.up.set(0, 0, 1); c.position.set(x, y, z); c.lookAt(x + Math.cos(a) * 10, y + Math.sin(a) * 10, z); c.updateMatrixWorld(); return c; }, vp = (c) => new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), on = (m, p) => { const q = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(m); return [q.x / q.w, q.y / q.w]; };
let way = null; for (let a = 0; a < 6.28; a += 0.2) for (let r = 0; r < 300; r += 20) { const x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r, g = hills.grade(x, y, [0, 0]), k = Math.hypot(...g); if (k > 0.05 && k < 0.14 && (!way || k > way.k)) way = { x, y, k, a: Math.atan2(g[1], g[0]) }; }

test('a roof stands still in the past picture while the player climbs', () => {
  assert.ok(way, 'a slope'); const me = (d) => ({ x: way.x + Math.cos(way.a) * d, y: way.y + Math.sin(way.a) * d, z: 0.15, grounded: true }), roof = { x: way.x + Math.cos(way.a) * 60 + 5, y: way.y + Math.sin(way.a) * 60, z: hills.h(way.x, way.y) + 12 }; let worst = 0, bare = 0, was = null, ref = 0;
  for (let i = 0; i < 40; i++) { const m = me(i * 0.09), c = eyeAt(m.x, m.y, 1.7, way.a); L.follow(m, c, 1 / 60); const z = HILL.uHe.value.z, now = vp(c), seen = { ...roof, z: roof.z - z }; if (was) { const then = on(was, { ...roof, z: roof.z - ref }), told = on(risen(was.clone(), z - ref), seen), raw = on(was, seen); worst = Math.max(worst, Math.hypot(told[0] - then[0], told[1] - then[1])); bare = Math.max(bare, Math.hypot(raw[0] - then[0], raw[1] - then[1])); } was = now; ref = z; }
  assert.ok(worst < 1e-5, `${worst}`); assert.ok(bare > 1e-4, 'without it the test would see nothing'); assert.match(view, /risen\(prev, \(climb = z - ref\)\)/);
});

/** A bus that drives uphill at 10 m/s, its rider sits 4 m before the middle. */
const bus = (i) => ({ x: way.x + Math.cos(way.a) * i / 6, y: way.y + Math.sin(way.a) * i / 6, z: 0, h: way.a, room: { hw: 1.25, x0: -5.8, x1: 5.8 } });
test('in a bus that climbs its floor is level, and seats and riders keep their place in the picture', () => {
  const seat = (P, u, v, z) => ({ x: P.x + Math.cos(P.h) * u - Math.sin(P.h) * v, y: P.y + Math.sin(P.h) * u + Math.cos(P.h) * v, z }), motion = createMotion(), box = new THREE.BoxGeometry(0.5, 0.5, 1.8), M = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(), 1); M.customDepthMaterial = M.material; M.updateMatrixWorld();
  const pose = (P) => new THREE.Matrix4().makeRotationZ(P.h).setPosition(P.x, P.y, P.z); let was = null, ref = 0, P0 = null, sink = 0, slide = 0, rider = 0, boxes = 0;
  for (let i = 0; i < 40; i++) {
    const P = bus(i), e = seat(P, 4, 0, 2.2), c = eyeAt(e.x, e.y, e.z, P.h + Math.PI); L.cabin(P); L.follow({ x: e.x, y: e.y, z: 0.95, grounded: true }, c, 1 / 60); const z = HILL.uHe.value.z; for (const [u, v] of [[5.5, 1], [-5.5, -1], [0, 0], [4, 0]]) { const s = seat(P, u, v, 0); sink = Math.max(sink, Math.abs(liftAt(s.x, s.y))); }
    const climb = was ? z - ref : 0, now = vp(c); if (was) risen(was, climb); const carry = P0 ? pose(P).invert().premultiply(pose(P0)) : null;
    if (carry) for (const [u, v] of [[2, 1], [-4, -1], [1, 0]]) { const s = seat(P, u, v, 1.3), a = on(now, s), back = new THREE.Vector3(s.x, s.y, s.z).applyMatrix4(carry), b = on(risen(was.clone(), -climb), back); slide = Math.max(slide, Math.hypot(a[0] - b[0], a[1] - b[1])); }
    motion.begin(c, 1 / 60, i < 2, carry ? { cab: { m: pose(P), hw: 1.28, len: 6 }, carry, climb } : null); const r = seat(P, 0, 0.6, 0.95); M.setMatrixAt(0, new THREE.Matrix4().makeRotationZ(P.h).setPosition(r.x, r.y, r.z)); M.instanceMatrix.needsUpdate = true; motion.see(M);
    if (i > 3) { boxes += motion.count; let mesh = null; motion.draw({ setRenderTarget() {}, render(s) { mesh = s.children[0]; } }, null, null, now, was, 640, 360); const g = mesh.geometry.attributes, row = (k) => Array.from(g[k].array.slice(0, 4)), p = [r.x - c.position.x, r.y - c.position.y, r.z + 0.5 - c.position.z, 1], q = ['aD0', 'aD1', 'aD2'].map((k) => row(k).reduce((s, v, j) => s + v * p[j], 0)), a = on(now, { x: r.x, y: r.y, z: r.z + 0.5 }), b = on(was, { x: q[0] + c.position.x, y: q[1] + c.position.y, z: q[2] + c.position.z }); rider = Math.max(rider, Math.hypot(a[0] - b[0], a[1] - b[1])); }
    was = now; ref = z; P0 = P;
  }
  L.cabin(null); assert.equal(hills.room, null); assert.ok(sink < 1e-6, `the floor lies ${sink.toFixed(3)} m off`); assert.ok(slide < 2e-5, `seats slide by ${slide}`); assert.ok(boxes > 30 && rider < 5e-4 /* a sixth of a point; the ground alone would be ten times that */, `riders slide by ${rider}, ${boxes} boxes`); assert.match(view, /risen\(JM\.copy\(prev\), -climb\)/); motion.dispose();
});
test('the river mirrors the shore where it is seen, however high one stands', async () => {
  const { onHeight } = await import('../src/walk/water.js'), src = readFile('../src/walk/water.js'); assert.match(src, /onHeight\(FRAG/); assert.match(src, /risen\(U\.uPast\.value, z - low0\)/); const F = src.slice(src.indexOf('const FRAG'), src.indexOf('/** On the hills the water')), f = onHeight(F); assert.equal(f.split('vHill').length, 4); assert.throws(() => onHeight('void main(){}'));
  const s = { vertexShader: 'varying vec3 vWpos; void main(){ vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; /*hill:level 1.45*/gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: f, uniforms: {} }; onHills(s); assert.match(s.fragmentShader, /varying float vHill;/);
});
test('the last pass asks the panorama and the tunnel about the flat city', async () => {
  const { JOIN } = await import('../src/walk/gfx/passes.js'), m = { fragmentShader: JOIN, uniforms: {} }; hillPass(m); assert.equal(m.fragmentShader.split('envAt(flatAt(').length, 2); assert.equal(m.fragmentShader.split('tubeAt(flatAt(').length, 2); assert.ok(m.uniforms.uHe);
});
test('whether a window is in the picture is asked where the hills put it', async () => {
  const { looking } = await import('../src/walk/hills.js'), src = readFile('../src/walk/gfx/streaks.js'), f = looking(src); assert.equal(src.split('vHill').length, 1); assert.equal(f.split('uVP*vec4(w+vec3(0.,0.,vHill),1.)').length, 2);
});
test('a bus of the map behind a house of the near view lies behind it, though the map and the near view cut the depth differently', async () => {
  const { rehung } = await import('../src/walk/gfx/past.js'), { lookOf, wear } = await import('../src/near/lens.js'), c = new THREE.PerspectiveCamera(37, 1.7, 7, 2600); c.up.set(0, 0, 1); c.position.set(-1200, 3400, 210); c.lookAt(-1100, 3650, 0); c.updateMatrixWorld(true);
  const map = vp(c), own = map.clone().multiply(new THREE.Matrix4().makeTranslation(c.position.x, c.position.y, c.position.z)), now = vp(wear(new THREE.PerspectiveCamera(50, 1, 0.2, 16000), lookOf(map))), v = rehung(new THREE.Matrix4(), now, map, own), deep = (m, p) => { const q = new THREE.Vector4(...p, 1).applyMatrix4(m); return q.z / q.w; }, rel = (p) => [p[0] - c.position.x, p[1] - c.position.y, p[2] - c.position.z];
  const at = (k) => [c.position.x + 100 * k, c.position.y + 250 * k, c.position.z * (1 - k)], bus = at(1), house = at(0.9), post = at(1.02); assert.ok(deep(own, rel(bus)) < deep(now, house), 'as it was: before the house'); assert.ok(deep(v, rel(bus)) > deep(now, house), 'now behind it'); assert.ok(deep(v, rel(bus)) < deep(now, post), 'and before what stands behind it');
  for (const p of [bus, house, post]) { const a = on(own, new THREE.Vector3(...rel(p))), b = on(v, new THREE.Vector3(...rel(p))); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 2e-5, 'at the same place of the picture'); } assert.match(view, /if \(api\.heart\) rehung\(v\.value, cityCam\.projectionMatrix, c0, m0\); else v\.value\.multiplyMatrices\(JM, m0\)/);
});
