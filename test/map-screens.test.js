// The screens of Times Square in the map from above are the ones of the walk mode, and one draw call.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { rows, fronts, text } from '../scripts/22_map_screens.mjs';
import { great } from '../src/walk/billboards.js';
import { createScreens } from '../src/city/screens.js';

test('the list is what the walk mode hangs up today (else: node scripts/22_map_screens.mjs)', () => {
  const R = rows(fronts()); assert.equal(fs.readFileSync(new URL('../src/city/screens.json', import.meta.url), 'utf8'), text(R)); const G = great(); assert.ok(R.length > G.length + 50, `${R.length} screens`);
  G.forEach((b, i) => { const q = R[i]; for (const [k, v] of [[0, b.x], [1, b.y], [2, b.z], [4, b.w], [5, b.H]]) assert.ok(Math.abs(q[k] - v) < 0.011); assert.ok(Math.abs(Math.cos(q[3]) - b.tx) < 1e-3 && Math.abs(Math.sin(q[3]) - b.ty) < 1e-3); }); const f = fs.readFileSync(new URL('../src/city/screens.js', import.meta.url), 'utf8'); assert.match(f, /w=\(u-vec2\(vT\.z,\.5\)\)\*vT\.xy\+\.5/, 'words whole and in the middle of the straight piece'); assert.match(f, /set\('aW', 3, \(q\) => q\.slice\(12, 15\)\)/); assert.ok(R.every((q) => q.length === 15 && q[12] >= 1 - 1e-9 && q[13] >= 1 - 1e-9 && q[14] >= 0 && q[14] <= 1));
});
test('all of them are one mesh, seen only from where the houses of the map stand', () => {
  const group = new THREE.Group(), add = (m, p) => { m.visible = false; p.add(m); return m; }, S = createScreens({ U: { uOpacity: { value: 1 }, uFogK: { value: { w: 1 } } }, defines: {}, add, group, hq: false }), m = group.children[0], at = (z, d) => ({ x: -480, y: 2000 - d, z });
  assert.equal(group.children.length, 1); assert.ok(S.count > 200 && (m.geometry.index.count / 3) * S.count < 3000, 'triangles'); for (const n of ['aP', 'aQ', 'aU', 'aR', 'aC', 'aI', 'aW']) assert.ok(m.geometry.attributes[n].array.every(Number.isFinite), n);
  S.update(true, 16.5, at(300, 300), null, () => {}); assert.ok(m.visible); S.update(false, 16.5, at(300, 300), null, () => {}); assert.ok(!m.visible, 'on foot the walk mode hangs up its own'); S.update(true, 13, at(300, 300), null, () => {}); assert.ok(!m.visible); S.update(true, 16.5, at(300, 20000), null, () => {}); assert.ok(!m.visible);
});
test('from behind a screen is dark: nobody reads its words the wrong way round', async () => {
  const { SCREEN_VS, SCREEN_FS } = await import('../src/city/screens.js'); assert.match(SCREEN_FS, /if\(vPart<\.5\|\|dot\(vN\.xy,uEye\.xy-vW\.xy\)<0\.\) col=vec3\(\.030/); assert.match(SCREEN_VS, /vN=vec3\(c\*normal\.x\+s\*normal\.y,s\*normal\.x-c\*normal\.y,normal\.z\)/); // vN of the picture itself looks away from its house
});
