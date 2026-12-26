// The sea wall of Carl Schurz Park stands ten metres over the East River: who falls in swims to a ladder and climbs all the way up. The real streets of the map on the real hills.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.HILLS ||= '1';
const { city } = await import('./fixtures/street.mjs'), { hills } = await import('../src/height.js'), { createWays } = await import('../src/walk/play/move/ways.js'), { createFoot } = await import('../src/walk/play/move/foot.js'), { createPlayer } = await import('../src/walk/player.js'), Pose = await import('../src/walk/play/move/pose.js'), { createMotion } = await import('../src/walk/people/motion.js'), THREE = await import('three');
test('out of the river up a sea wall of ten metres, without a jump', async () => {
  const W = await city(-73.9425, 40.7755), S = W.streets, ways = createWays({ streets: S, cars: () => [] }), seen = new Set(); await hills.around(W.me.x, W.me.y, 1300);
  for (let a = -80; a <= 80; a += 20) for (let b = -80; b <= 80; b += 20) { const c = S.get(W.me.x + a, W.me.y + b); if (c && !seen.has(c)) { seen.add(c); ways.add(c); } }
  const L = [...ways.ladders.values()].flat().filter((l) => hills.tide(l.x, l.y) < -7); assert.ok(L.length > 1, `${L.length} ladders`);
  for (const l of L.slice(0, 3)) { const c = Math.cos(l.h), s = Math.sin(l.h), told = [], me = createPlayer({ cam: new THREE.PerspectiveCamera() }), wd = { height: (x, y) => S.height(x, y), collide: (p, r) => S.collide(p, r) }; me.place(l.x - c * 3, l.y - s * 3, hills.tide(l.x - c * 3, l.y - s * 3), l.h);
    const foot = createFoot({ me, streets: S, ways, mover: Pose.mover(createMotion({ seed: 0.4 })), world: () => wd, tell: (w) => told.push(w), rnd: () => 0.3 }); foot.splash(2); let far = 0, was = null; const i = { x: 0, y: 1, run: false, dx: 0, dy: 0 };
    for (let t = 0; t < 30 && !(told.includes('ashore') && !foot.state); t += 1 / 60) { Object.assign(i, { x: 0, y: foot.state === 'swim' ? 1 : 0, run: false }); me.yaw = Math.atan2(l.y + 0.4 * s - me.y, l.x + 0.4 * c - me.x); if (!foot.step(i, 1 / 60, false)) me.walk(i, 1 / 60, wd, false); const z = me.z + hills.true(me.x, me.y); if (was !== null) far = Math.max(far, Math.abs(z - was)); was = z; }
    assert.ok(told.includes('ladder') && told.includes('ashore'), told.join()); assert.ok(Math.abs(me.z - S.height(me.x, me.y)) < 0.2 && S.dry(me.x, me.y) > 0.3); assert.ok(far < 0.3, `a jump of ${far}`); }
});
