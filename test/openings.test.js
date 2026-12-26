// Nothing grows or lies where there is no ground: not in the opening of a subway stair in a lawn, not on the water at a quay.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
await import('./lib/hook.mjs');
const { createGrass } = await import('../src/walk/grass.js'), { flight, onFlight } = await import('../src/walk/ground/pits.js'), { openAt } = await import('../src/walk/ground/holes.js'), { createLeaves } = await import('../src/walk/leaves.js');
const F = flight([4, 2, 0.6, 0, 'x', 5, 2.2]), streets = (o) => ({ G: { uFrost: { value: 0 }, uTurf: { value: new THREE.Vector4() } }, loading: 0, get: () => null, turf: () => 1, kerb: () => 9, blocked: () => false, wet: () => false, flights: [F], ...o });
test('the opening is found, and what lies beside it is ground', () => { const S = streets(); assert.ok(openAt(S, 4, 2)); assert.ok(!openAt(S, 4, 5)); assert.ok(!openAt(S, 400, 2)); assert.ok(openAt(S, 4, 2), 'after a look elsewhere'); assert.ok(!openAt({}, 4, 2)); });
const maskOf = (S) => { const G = createGrass({ low: true, bare: { value: 0 }, streets: S }); G.update({ player: { x: 0, y: 0, z: 0 }, env: null }); const u = G.mesh.material.uniforms, m = u.uMask.value.image, w = 1 / u.uAt.value.z; return (f) => { for (let j = 0; j < m.height; j++) for (let i = 0; i < m.width; i++) f(((i + 0.5) / m.width - 0.5) * w, ((j + 0.5) / m.height - 0.5) * w, m.data[(j * m.width + i) * 4], m.data[(j * m.width + i) * 4 + 3]); }; };
test('no blade and no fallen leaf over the stairs', () => { let over = 0, lawn = 0; maskOf(streets())((x, y, g, l) => { if (onFlight(F, x, y, 0)) { over++; assert.equal(g, 0); assert.equal(l, 0); } else if (!onFlight(F, x, y, 0.6)) { lawn++; assert.ok(g > 200 && l > 0); } }); assert.ok(over > 20 && lawn > 500, `${over} ${lawn}`); });
test('no fallen leaf on the water beside the quay', () => { let n = 0; maskOf(streets({ flights: [], turf: () => -1, wet: (x) => x > 2 }))((x, y, g, l) => { if (x > 2.1) { n++; assert.equal(l, 0); } else if (x < 1.9) assert.ok(l > 0); }); assert.ok(n > 100); });
test('a leaf that comes down over an opening or over water goes on down', () => {
  const S = streets({ height: () => 0.15, tiles: new Map(), wet: (x) => x < -3 }), L = createLeaves({ low: true, streets: S, map: null }), ends = (x, y) => L.floor(x, y); assert.ok(Math.abs(ends(0, 9) - 0.15) < 1e-9); assert.ok(ends(4, 2) < -2); assert.ok(ends(-5, 0) < -1.5);
});
