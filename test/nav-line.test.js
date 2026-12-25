// The way on the ground: when it shows, and where its marks lie.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { stretch, along, createTrail } from '../src/walk/nav/line.js';
test('a turn shows up in time, goes away behind it, and "off" shows nothing', () => {
  assert.equal(stretch('off', 'walk', 0, 5, 0, true), null); assert.equal(stretch('turns', 'walk', 0, 100), null); assert.equal(stretch('turns', 'walk', 0, null), null);
  const w = stretch('turns', 'walk', 80, 100); assert.ok(w[0] >= 82 && w[0] < 100 && w[1] > 100 && w[1] < 115); assert.ok(stretch('turns', 'walk', 104, 100)); assert.equal(stretch('turns', 'walk', 110, 100), null);
  assert.ok(stretch('turns', 'car', 0, 100, 15), 'faster: earlier'); assert.equal(stretch('turns', 'car', 0, 100, 3), null); assert.deepEqual(stretch('turns', 'walk', 0, 500, 0, true), [2, 14]); assert.ok(stretch('full', 'walk', 10, null)[1] > 60);
});
test('points along a line', () => { const P = [0, 0, 10, 0, 10, 10], at = [0, 10, 20]; assert.deepEqual([...along(P, at, 5)], [5, 0, 0]); const b = along(P, at, 15); assert.ok(b[0] === 10 && b[1] === 5 && Math.abs(b[2] - Math.PI / 2) < 1e-9); });
test('on foot the marks stay on the sidewalk and turn with the way; full, turns only and off', () => {
  // a street 10 m wide along x from 0 to 100, then to the left along y
  const pts = [0, 0, 100, 0, 100, 100], at = [0, 100, 200], way = { pts, at, len: 200, steps: [{ kind: 'start', at: 0 }, { kind: 'left', at: 100 }, { kind: 'arrive', at: 200 }] }, F = { way, s: 0, by: 'walk' }, me = { x: 0, y: -7, z: 0, speed: 1.5 };
  const streets = { height: () => 0.15, kerb: (x, y) => Math.max(Math.min(Math.abs(y) - 5, 99), -5) };
  const nav = { trip: { prog: 0, to: { x: 100, y: 100 } }, leg: { kind: 'walk', route: way, to: [100, 100] }, following: F, mem: null }; const T = createTrail({ nav, me, streets }), signs = T.group.children[0], beam = T.group.children[1], M = new THREE.Matrix4(), p = new THREE.Vector3();
  const go = (s) => { nav.trip.prog = F.s = s; me.x = Math.min(100, s); me.y = -7; for (let i = 0; i < 20; i++) T.update({ dt: 0.1 }, false); return signs.visible ? signs.count : 0; };
  assert.ok(go(0) > 3, 'the first steps'); for (let i = 0; i < signs.count; i++) { signs.getMatrixAt(i, M); p.setFromMatrixPosition(M); assert.ok(p.y < -5.9 && p.y > -8, `on the sidewalk of the side one is on: ${p.y}`); assert.ok(Math.abs(p.z - 0.18) < 1e-6); }
  for (let i = 0; i < 100; i++) T.update({ dt: 0.1 }, false); assert.equal(go(20), 0, 'nothing on the straight'); assert.ok(go(85) > 3); assert.ok(beam.visible); T.update({ dt: 0.2 }, true); assert.ok(!beam.visible, 'nothing indoors'); nav.trip = nav.leg = null; for (let i = 0; i < 40; i++) T.update({ dt: 0.1 }, false); assert.ok(!T.group.visible);
});
