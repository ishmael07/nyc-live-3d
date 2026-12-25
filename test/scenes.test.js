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
test('the small carts and tables of the sidewalk: somebody sells behind each, whoever buys or looks stands before it, nobody in the wares or in another one', async () => {
  const { tradesmen, TRADES } = await import('../src/walk/people/trade.js'); let sold = 0, came = 0;
  for (const kind of Object.keys(TRADES)) for (let i = 0; i < 40; i++) {
    const a = i * 0.7, t = [i * 13.7, i * 5.1, 0.15, a, 1, 1, 1, 1, 1, { kind }], L = tradesmen(t, () => true, (i % 5) / 4), c = Math.cos(a), s = Math.sin(a), at = (p) => [(p.x - t[0]) * c + (p.y - t[1]) * s, -(p.x - t[0]) * s + (p.y - t[1]) * c]; assert.ok(L[0].sells && L[0].fixed, kind); sold++; came += L.length - 1;
    const [u, v] = at(L[0]), [hu, hv] = TRADES[kind].size; assert.ok(u > hu + 0.2 || Math.abs(v) > hv + 0.2 || L[0].raised, `${kind}: the seller stands in his wares, ${u.toFixed(2)} ${v.toFixed(2)}`); assert.ok(Math.cos(L[0].heading - a - Math.PI) > 0.6, `${kind}: turns his back`);
    for (const p of L.slice(1)) { const [x, y] = at(p); assert.ok(x < -hu - 0.35, `${kind}: ${x.toFixed(2)}`); assert.ok(x > -3.2 && Math.abs(y) < 4.6, `${kind}: ${x.toFixed(1)} ${y.toFixed(1)}`); }
    for (let k = 0; k < L.length; k++) for (let j = 0; j < k; j++) assert.ok(Math.hypot(L[k].x - L[j].x, L[k].y - L[j].y) > 0.5, `${kind}: two in one place`); assert.deepEqual(L, tradesmen(t, () => true, (i % 5) / 4));
  }
  assert.ok(came / sold > 1 && came / sold < 4.5, `${(came / sold).toFixed(1)} customers each`);
});
test('at a busy junction one traffic agent stands at the corner, at a quiet one nobody', () => {
  const S = []; for (let i = 0; i < 40; i++) for (const k of [0, 1]) S.push(i * 30 + k * 12, 4.8, Math.PI / 2, 0, i + 500, 1); const c = chunk(4); c.props.signals = new Float32Array(S);
  const at = (hot) => plan(c, { kerb, blocked }, hot).filter((p) => p.as === 'crossing'), L = at(0.9); assert.equal(at(0.2).length, 0); assert.ok(L.length > 6 && L.length < 30, `${L.length}`); for (const p of L) assert.ok(kerb(p.x, p.y) > 0.6); for (const p of L) for (const o of L) if (o !== p) assert.ok(Math.hypot(o.x - p.x, o.y - p.y) > 14, 'one at each');
});
