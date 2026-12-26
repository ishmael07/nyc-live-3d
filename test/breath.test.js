import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBreath, seen, pace } from '../src/walk/gfx/breath.js';

const world = () => { const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100); cam.position.set(0, 0, 1.7); const list = Array.from({ length: 40 }, (_, i) => ({ x: 2 + i, y: 0, z: 0, heading: Math.PI / 2, speed: i % 2 ? 1.3 : 0, h: 1, r: (i * 0.137) % 1, move: 'walk', at: 0 })), me = { x: 0, y: 0, z: 0, heading: 0, speed: 0, seat: null, first: false }; return { me, view: { cam, weather: { cloud: 0.2, rain: 0, snow: 0, fog: 0 } }, people: { walkers: { list, clock: 22 }, scenes: { list: [] }, moves: { walk: { sit: 0 } }, own: { h: 1 } } }; };

test('one sees his breath in the cold only, and more of it the colder and damper it is', () => {
  assert.equal(seen(12), 0); assert.equal(seen(-3), 1); let last = 1; for (let c = 0; c <= 12; c++) { const v = seen(c); assert.ok(v <= last); last = v; } assert.ok(seen(6, 1) > seen(6)); assert.ok(pace(3) < pace(1.3) && pace(1.3) < pace(0));
});
test('the nearest people breathe, each from his own mouth and with his own beat, and in the warmth nobody does', () => {
  const o = world(), b = createBreath({ low: false, ...o, temp: () => -2 }), W = b.group.children[0], A = W.geometry.attributes; for (let t = 0; t < 12; t += 0.05) { for (const p of o.people.walkers.list) p.at = t; b.update({ t, dt: 0.05, env: { night: 1 } }, false); }
  assert.ok(W.visible && b.strength === 1); const who = b.slots.map((s) => s.p); assert.equal(who[0], o.me); assert.equal(new Set(who).size, who.length, 'nobody twice'); assert.ok(who.every((p) => p === o.me || p.x < 24));
  for (let i = 0; i < b.slots.length; i++) { const p = b.slots[i].p; assert.ok(Math.hypot(A.at.getX(i) - p.x - Math.cos(p.heading) * 0.1, A.at.getY(i) - p.y - Math.sin(p.heading) * 0.1) < 1e-4 && Math.abs(A.at.getZ(i) - 1.585) < 1e-3); assert.ok(A.at.getW(i) > 7, 'he breathes again and again'); const T = Math.floor(A.go.getW(i)) / 10; assert.ok(Math.abs(T - pace(p.speed)) < 0.06); assert.ok(Math.abs(A.go.getY(i) - (p === o.me ? 0 : Math.max(0.02, p.speed))) < 1e-4, 'the cloud goes on with him for a moment'); }
  b.temp = () => 20; for (let t = 12; t < 13; t += 0.05) b.update({ t, dt: 0.05, env: { night: 1 } }, false); assert.equal(W.visible, false); b.temp = () => -2; b.update({ t: 14, dt: 0.5, env: { night: 1 } }, true); assert.equal(W.visible, false, 'not underground'); b.dispose();
});
test('who has gone makes room for others, and whoever stands in front of the lens is not seen breathing', () => {
  const o = world(), b = createBreath({ low: true, ...o, temp: () => -2 }), run = (a, e) => { for (let t = a; t < e; t += 0.1) { for (const p of o.people.walkers.list) if (!p.left) p.at = t; b.update({ t, dt: 0.1, env: { night: 1 } }, false); } }; run(0, 6); const first = b.slots.map((s) => s.p); assert.ok(first.includes(o.people.walkers.list[0])); o.people.walkers.list[0].left = true; o.people.walkers.list[1].gone = 1; run(6, 14);
  assert.ok(!b.slots.some((s) => s.p === o.people.walkers.list[0]), 'his place is free'); const i = b.slots.findIndex((s) => s.p === o.people.walkers.list[1]); assert.ok(i > 0 && b.group.children[0].geometry.attributes.go.getZ(i) === 0); b.dispose();
});
test('a breath is thin: the face behind it is seen, even where all its balls lie one over the other in the sun', () => {
  const o = world(), b = createBreath({ low: false, ...o, temp: () => -3 }), [, a, k] = b.group.children[0].material.vertexShader.match(/\*\((\.\d+)-(\.\d+)\*j\)\*smoothstep/).map(Number); let through = 1; for (let j = 0; j < 4; j++) through *= 1 - (a - k * j); assert.ok(through > 0.4, `${through}`); assert.ok(through < 0.65, 'and it is seen'); b.dispose();
});
