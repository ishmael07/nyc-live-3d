// Bodies that no mesh shows tell the pictures of the past where they are: as many boxes as move, none for what lies still, and nothing changes while nobody has any.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createMotion } from '../src/walk/gfx/motion.js';
const eye = () => { const c = new THREE.PerspectiveCamera(60, 1.7, 0.1, 500); c.up.set(0, 0, 1); c.position.set(8000, -4000, 1.7); c.lookAt(8010, -4000, 1.7); c.updateMatrixWorld(); return c; };

test('a body that moves gets a box that says how far, one that lies gets none', () => {
  const m = createMotion(), cam = eye(), box = new THREE.Box3(new THREE.Vector3(-0.2, -0.2, 0), new THREE.Vector3(0.2, 0.2, 0.5)), B = [{ x: 8006, y: -4000 }, { x: 8007, y: -3999 }], frame = (fresh = false) => { m.begin(cam, 1 / 60, fresh); return m.count; }; for (let i = 0; i < 3; i++) assert.equal(frame(), 0);
  let n = 2; const end = m.moves({ get n() { return n; }, matrix: (i, M) => M.makeTranslation(B[i].x, B[i].y, 0.15), box: () => box, id: (i) => B[i] }); assert.equal(frame(), 0, 'nobody knows yet where they were'); assert.equal(frame(), 0, 'they lie'); B[0].x += 0.1; assert.equal(frame(), 1);
  assert.equal(frame(), 0); B[0].x += 0.1; B[1].x -= 0.2; assert.equal(frame(true), 0, 'a cut'); B[0].x += 0.1; B[1].x -= 0.2; assert.equal(frame(), 2); B.reverse(); assert.equal(frame(), 0, 'known by themselves, not by their number'); n = 0; assert.equal(frame(), 0); end(); n = 2; B[0].x += 1; frame(); B[0].x += 1; assert.equal(frame(), 0, 'ended'); m.dispose();
});
test('a door of a car that drives comes after the car itself, and its own way counts for it', () => {
  const m = createMotion(), cam = eye(), box = { min: new THREE.Vector3(-1, -1, 0), max: new THREE.Vector3(1, 1, 1) }, id = {}, car = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 2, 1), new THREE.MeshBasicMaterial(), 1); car.userData.ids = ['car']; let x = 8008, a = 0; m.moves({ late: true, n: 1, matrix: (i, M) => M.makeRotationZ(a).setPosition(x, -4000, 0), box: () => box, id: () => id });
  const r = { setRenderTarget() {}, render(s) { const g = s.children[0].geometry; seen = [g.instanceCount, g.attributes.aHi.array[3] - g.attributes.aLo.array[3]]; } }; let seen = null; for (let k = 0; k < 3; k++) { x += 0.1; a += 0.1; car.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, -4000, 0)); car.instanceMatrix.needsUpdate = true; m.begin(cam, 1 / 60, false); m.see(car); m.draw(r, null, null, new THREE.Matrix4(), new THREE.Matrix4(), 10, 10); }
  assert.equal(seen[0], 2); assert.ok(Math.abs(seen[1] - 2.06) < 1e-3, 'the second box, which is drawn over the first, is the door'); m.dispose();
});
test('forty at most, however many there are', () => { const m = createMotion(), cam = eye(), box = { min: new THREE.Vector3(-1, -1, 0), max: new THREE.Vector3(1, 1, 1) }, ids = Array.from({ length: 90 }, () => ({})); let x = 8005; m.moves({ n: 90, matrix: (i, M) => M.makeTranslation(x, -4000 + i * 0.1, 0), box: () => box, id: (i) => ids[i] }); m.begin(cam, 1 / 60, false); x += 0.1; m.begin(cam, 1 / 60, false); assert.equal(m.count, 40); });
test('the picture has the three calls: snap, melt, moves', () => { const s = fs.readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'); assert.ok(/\bsnap\(cut = false\) \{ fresh = true;/.test(s) && /\bmelt\(s = 0\.5\)/.test(s) && /\bmoves: motion\.moves/.test(s)); });
