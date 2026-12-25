// People who stay in one place: always on the sidewalk, never inside a wall or a post, the same for the same street.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../src/walk/people/scenes.js';
import * as R from '../src/walk/people/rig.js';

const kerb = (x, y) => 6 - y, blocked = (x, y) => y < 0.2; // wall along y = 0, kerb at y = 6
const chunk = (n) => { const fronts = []; for (let i = 0; i < n; i++) fronts.push(i * 9 + 8, 0, i * 9, 0, 15, 1, i % 2, 0, 0, 0, 0); return { i: 1, j: 2, fronts: new Float32Array(fronts), posts: [40, 2, 0.1], carts: [[20, 4.6, 0.15, Math.PI / 2, 1]], props: { benches: new Float32Array([60, 4, 1.5, 0]), shelters: new Float32Array([90, 4.6, Math.PI / 2, 0]) } }; };
test('spots are on the sidewalk, clear of posts, and repeat', () => {
  const c = chunk(60), a = plan(c, { kerb, blocked }), b = plan(c, { kerb, blocked }); assert.deepEqual(a, b); assert.ok(a.length > 12, `${a.length} people`);
  for (const p of a) { assert.ok([p.x, p.y, p.z, p.heading].every(Number.isFinite)); assert.ok(kerb(p.x, p.y) > 0.3 && p.y > 0.2, `${p.move} at ${p.y}`); assert.ok(Math.hypot(p.x - 40, p.y - 2) > 0.25); }
  const talk = a.filter((p) => p.talk); assert.ok(talk.length >= 2); for (const p of talk) { const o = talk.find((q) => q !== p && q.talk === p.talk); assert.ok(o, 'nobody talks alone'); const f = Math.atan2(o.y - p.y, o.x - p.x); assert.ok(Math.cos(f - p.heading) > (p.seat ? 0.1 : 0.6), 'faces the others'); }
  assert.ok(a.some((p) => p.move === 'work' && p.z > 0.3), 'somebody runs the cart');
});
test('some who sit side by side know each other: two and two, turned to each other, both or none of them there', () => {
  const c = chunk(4), B = []; for (let i = 0; i < 80; i++) B.push(100 + i * 5, 4 + (i % 3) * 0.3, 1.5, 0); c.props.benches = new Float32Array(B); const sit = plan(c, { kerb, blocked }).filter((p) => p.seat && p.y < 5), pairs = sit.filter((p) => p.talk); assert.ok(pairs.length > 6 && pairs.length < sit.length * 0.7, `${pairs.length} of ${sit.length} talk`);
  for (const p of pairs) { const o = pairs.filter((q) => q.talk === p.talk && q !== p); assert.equal(o.length, 1); assert.equal(o[0].need, p.need); assert.ok(Math.hypot(o[0].x - p.x, o[0].y - p.y) < 0.75); assert.notEqual(o[0].turn, p.turn); assert.ok(Math.cos(Math.atan2(o[0].y - p.y, o[0].x - p.x) - p.heading) > 0.2, 'turned to the other'); }
});
test('talking, listening and working poses stay human', () => {
  for (const f of [(P, t) => R.talk(R.still(t, P), t), (P, t) => R.listen(R.still(t, P), t), (P, t) => R.work(R.still(t, P), t)]) for (let t = 0; t < 30; t += 0.25) { const P = f(R.pose(), t); assert.ok(P.every(Number.isFinite)); R.fk(P); const h = R.joint(R.B.handR), l = R.joint(R.B.handL), c = R.joint(R.B.chest); for (const q of [h, l]) { assert.ok(q[2] > 0.55 && q[2] < 1.75, `hand at ${q[2]}`); assert.ok(Math.hypot(q[0] - c[0], q[1] - c[1]) < 0.75); } assert.ok(h[1] < l[1] + 0.05, 'arms do not cross'); }
});
