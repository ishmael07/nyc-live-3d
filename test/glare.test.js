// Lights by night: lamps invented for streets that do not stand yet, slots that never jump, and streaks on wet ground that grow as real ones do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } });
const { lampsAlong, lampsAt, createLights, panes, pane, SHINE, aglow, lendBeacon, FAR } = await import('../src/walk/gfx/glare.js'), { frontOf } = await import('../src/walk/lamps.js'), { sheen, hold } = await import('../src/walk/gfx/streaks.js'), { seats, STEPS, MODELS } = await import('../src/walk/icons/timessquare.js');

test('lamps along a street: every 34 m, on both sides in turn, none on a bridge or a path', () => {
  const pts = Float32Array.from([0, 0, 100, 0, 200, 0]), e = { pts, len: 200, w: 12, rank: 3 }, L = lampsAlong([e]), P = []; for (let i = 0; i < L.length; i += 2) P.push([L[i], L[i + 1]]); assert.equal(P.length, 6); P.forEach(([x, y], i) => { assert.ok(Math.abs(x - (17 + i * 34)) < 1e-3, `${x}`); assert.ok(Math.abs(Math.abs(y) - 3.8) < 1e-3); if (i) assert.ok(y * P[i - 1][1] < 0); });
  assert.equal(lampsAlong([{ ...e, bridge: 1 }]).length, 0); assert.equal(lampsAlong([{ ...e, rank: 0 }]).length, 0);
});
test('a lamp keeps its slot while it counts, a new one waits until the old has faded', () => {
  const S = [0, 1, 2].map(() => ({ l: null, w: 0, on: false })), [a, b, c, d] = 'abcd'; hold([a, b, c, d], S, 'l', 3); assert.deepEqual(S.map((s) => s.l), [a, b, c]); for (const s of S) s.w = 1;
  hold([d, a, c, b], S, 'l', 3); assert.deepEqual(S.map((s) => [s.l, s.on]), [[a, true], [b, false], [c, true]]); S[1].w = 0; hold([d, a, c, b], S, 'l', 3); assert.deepEqual(S.map((s) => s.l), [a, d, c]); assert.equal(S[1].w, 0);
});
test('a streak runs towards the viewer: long along the way to the lamp, narrow across, wider for a lamp further off', () => {
  const eye = [0, 0, 1.7], wide = (far) => { const L = [far, 0, 9], at = (x, y) => sheen(eye, L, x, y), m = (far * 1.7) / 10.7; let y = 0; const top = at(m, 0); while (at(m, y) > top / 2) y += 0.01; let a = m, b = m; while (a > 0.2 && at(a, 0) > top / 2) a -= 0.02; while (b < far * 2 && at(b, 0) > top / 2) b += 0.02; return { y: y * 2, x: b - a }; };
  const n = wide(30), f = wide(90); assert.ok(n.x > n.y * 3, `${n.x.toFixed(1)} m long, ${n.y.toFixed(2)} m wide`); assert.ok(f.y >= n.y && f.x > n.x, `${f.x.toFixed(1)} x ${f.y.toFixed(2)} against ${n.x.toFixed(1)} x ${n.y.toFixed(2)}`);
});
test('the lights of the street: heads of lamps where the furniture has them, both headlights of a car that comes, tail lights of one that leaves', () => {
  const rows = new Map([['a', [[10, 0, 0.15, Math.PI / 2, 1]]]]), car = (x, h) => ({ x, y: 0, h, z: 0, t: 0, v: 8, brake: 0, id: 1 }), walk = { props: { herds: { lamps: { rows } } }, streets: { chunks: new Map(), tiles: new Map(), reach: 330 }, traffic: { cars: [car(40, Math.PI), car(50, 0)], buses: [] } }, L = createLights({ walk, low: false });
  L.update({ player: { x: 0, y: 0 }, now: 1000, dt: 0.016 }, 1, 0, 0.6); assert.equal(L.still.length, 1); assert.ok(Math.hypot(L.still[0].x - 10, L.still[0].y - 2.74) < 0.01 && L.still[0].z > 9); assert.equal(L.moving.length, 4); assert.deepEqual(L.moving.map((l) => l.x < 40 && l.dx < 0 && l.b > 0.5), [true, true, false, false]); assert.ok(L.moving[2].r > 0.9 && L.moving[2].b < 0.1);
});
test('a car that turns blinks on that side of the end one sees, a car somebody else moves shines as well, one that is switched off does not', () => {
  const car = (x, y, h, o) => ({ x, y, h, z: 0, t: 0, v: 3, brake: 0, id: 1, ...o }), T = { cars: [car(30, 0, 0, { sig: 1, off: 0.8 /* changes lanes */ }), car(30, 8, 0, { sig: -1, blink: 0.3 })], extra: [car(20, -4, Math.PI, { on: 1 }), car(22, -8, 0, { on: 0 }), car(24, -8, 0, { on: 1, off: true })], buses: [] }, walk = { props: { herds: {} }, streets: { chunks: new Map(), tiles: new Map(), reach: 330 }, traffic: T }, L = createLights({ walk, low: false }), amber = () => L.moving.filter((l) => l.r > 0.9 && l.g > 0.3 && l.g < 0.5);
  L.update({ player: { x: 0, y: 0 }, now: 1000, dt: 0.016 }, 1, 0, 0.6); assert.equal(L.moving.length, 7, 'two tail lamps each, one that blinks (the other is dark at this moment), two head lamps'); const [a] = amber(); assert.ok(amber().length === 1 && a.x < 30 && a.y > 0.4 && a.dx < 0, 'on the left, behind'); assert.equal(L.moving.filter((l) => l.b > 0.5 && l.x < 20 && l.y < -3).length, 2);
  T.cars[0].sig = 2; L.update({ player: { x: 0, y: 0 }, now: 1000, dt: 0.016 }, 1, 0, 0.6); assert.equal(amber().length, 2, 'all of them'); T.cars[0].sig = 0; L.update({ player: { x: 0, y: 0 }, now: 1000, dt: 0.016 }, 1, 0, 0.6); assert.equal(amber().length, 0);
});
test('bicycles at night: a white dot from ahead, a red one from behind, low over the road', () => {
  const T = { cars: [], buses: [], cycles: [{ x: 20, y: 1, h: Math.PI, t: 0, lean: 0 }, { x: 25, y: -1, h: 0, t: 1, lean: 0.2 }] }, walk = { props: { herds: {} }, streets: { chunks: new Map(), tiles: new Map(), reach: 330 }, traffic: T }, L = createLights({ walk, low: false }); L.update({ player: { x: 0, y: 0 }, now: 1000, dt: 0.016 }, 1, 0, 0.6);
  assert.equal(L.moving.length, 2); const [a, b] = L.moving; assert.ok(a.b > 0.9 && a.x < 20 && a.dx < 0 && a.z > 0.5 && a.z < 1.1, 'comes'); assert.ok(b.r > 0.9 && b.g < 0.1 && b.x < 25 && b.dx < 0 && b.z > 0.3 && b.z < 1, 'leaves'); assert.ok(a.k * a.lm < SHINE.head / 8, 'far weaker than a car');
});
test('who sits on the red steps sits on one, looks down the square and leaves room for others', () => {
  const S = seats(), a = MODELS[0].at[2]; assert.ok(S.length > 40 && S.length < 160, `${S.length}`); for (const p of S) { assert.ok(p.z > 0.15 && p.z <= 0.15 + STEPS.n * STEPS.rise + 1e-9); assert.ok(Math.cos(p.heading - (a - Math.PI / 2)) > 0.6); for (const q of S) if (q !== p) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 0.45, 'nobody in another\'s lap'); }
});
test('the shops of a front lay one warm patch for every five metres on the wet sidewalk, a front without a shop none', () => {
  const F = Float32Array.from([0, 0, 15, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 15, 0, 0, 0, 0, 0, 0, 0, 0]), P = panes(F); assert.deepEqual(P.map((p) => p.x.toFixed(1)), ['2.5', '7.5', '12.5']); for (const p of P) { assert.ok(p.dy === -1 && p.size === 0 && p.wide > 1.5 && p.r > p.b); }
});
test('a shop front as a pane on wet ground: its place, its size and as bright as the light it throws', () => {
  const l = frontOf({ x: 10, y: 5, tx: 1, ty: 0, w: 6, h: 3.6, seed: 0.3, room: 7 }), p = pane(l); assert.ok(Math.abs(p.x - 10) < 0.1 && Math.abs(p.y - 5) < 0.1 && p.wide === l[12] && Math.abs(p.z - (l[13] + l[14]) / 2) < 1e-9 && Math.abs(p.high * 2 - (l[14] - l[13])) < 1e-9); assert.ok(p.size === 0, 'no halo');
  const y = Math.max(l[3], l[4], l[5]); assert.ok(Math.abs(Math.max(p.r, p.g, p.b) - 1) < 1e-9 && Math.abs(p.k * p.lm * 9 * 1.1 - y) < 1e-6, 'what the streaks multiply it with (9 and 1.1) gives back the glow of the glass');
});
test('lamps, signals and cars throw onto wet ground what they throw in lux: a street lamp most, a signal more than a tail lamp', () => {
  const cd = (lm, k = 1) => lm * k * 270, under = (n, h) => cd(SHINE[n]) / h ** 2; assert.ok(under('lamps', 9) > 20 && under('lamps', 9) < 30, 'lux under a street lamp'); assert.ok(under('crooks', 6.6) > 8 && under('crooks', 6.6) < 16); assert.ok(under('parklamps', 3.35) > 6 && under('parklamps', 3.35) < 16); assert.ok(cd(SHINE.signal, 0.85) > 300 && cd(SHINE.signal, 0.85) < 450, 'a signal of 30 cm: 400 candelas'); assert.ok(SHINE.head * 1.5 > SHINE.signal && SHINE.signal > SHINE.tail);
});
test('every car has its lamps somewhere: where it says so itself, else where its kind has them, a bus its own', () => {
  const own = [2.5, 0.8, 0.7, -2.4, 0.7, 0.9]; assert.equal(lampsAt({ t: 0, lamps: own }), own); const bus = lampsAt({ x: 0 }); assert.ok(bus[0] > 5 && bus[3] < -5);
  for (let t = 0; t < 16; t++) for (const no of [0, 77, undefined]) { const L = lampsAt({ t, no }); assert.equal(L.length, 6); assert.ok(L[0] > 1.5 && L[0] < 3.5 && L[3] < -1.5 && L[1] > 0.4 && L[1] < 1.1 && L[2] > 0.4 && L[2] < 1.2, `${t}: ${L}`); assert.equal(lampsAt({ t, no }), L, 'no new list every frame'); }
});

test('a traffic light throws its colour on whoever stands before it, never behind it, and takes no place from a police car', () => {
  const l = { x: 0, y: 0, z: 3.5, dx: 1, dy: 0, sig: {}, r: 1, g: 0.1, b: 0.05 }, m = { ...l, x: 14, dx: -1, r: 0.1, g: 1 }; assert.equal(aglow([l], 4, 0), l); assert.equal(aglow([l], -4, 0), null); assert.equal(aglow([l, m], 11, 0), m); assert.equal(aglow([l], 60, 0), null); assert.equal(aglow([{ ...l, sig: null }], 4, 0), null);
  const B = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 0, w: 0, set(x, y, z, w) { Object.assign(this, { x, y, z, w }); } })), K = [0, 1, 2].map(() => ({ x: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } })), lend = lendBeacon(B, K); let was = 0;
  aglow([l], 4, 0); for (let i = 0; i < 40; i++) { lend(l, 1, 1 / 60); assert.ok(K[0].x - was < 4, 'comes softly'); was = K[0].x; } assert.ok(B[0].w > 0 && B[1].w === 0 && was > 10); B[0].set(50, 50, 1, 1); lend(l, 1, 1 / 60); assert.ok(B[0].x === 50 && B[1].w > 0 && B[2].w === 0, 'the police came: one place on'); B[0].w = 0; lend(l, 1, 1 / 60); assert.ok(B[0].w > 0 && B[1].w === 0); for (let i = 0; i < 40; i++) lend(null, 1, 1 / 60); assert.ok(B.every((b) => b.w === 0), 'gone again');
});
test('a lamp draws no streak over grass or sand, only over what is smooth when wet', () => {
  const s = readFileSync(new URL('../src/walk/gfx/streaks.js', import.meta.url), 'utf8'); assert.match(s, /texture2D\(uLot/); assert.match(s, /uLot\.value = c\.lot/); assert.match(s, /lot: c\.map/); assert.match(s, /film\*=\.4\*bare/);
  assert.doesNotMatch(s, /polygonOffset/, 'the shine lies on the ground and not over the shoes that stand on it'); assert.match(s, /VERTEX\.tail\.replace\('\(floor', '\(\.5\+floor'\)/);
});
test('in the rain far head lamps are dots with a little glow, near ones have their halo, and in dry air nothing changes', () => {
  const left = (d) => new Function('d', `return ${FAR.replace(/(\d)\.(?!\d)/g, '$1')}`)(d); assert.ok(left(12) > 0.95); assert.ok(left(60) > 0.65 && left(60) < 0.8); assert.ok(left(150) < 0.32 && left(300) < 0.1); const s = readFileSync(new URL('../src/walk/gfx/glare.js', import.meta.url), 'utf8'); assert.match(s, /mix\(1\.,\$\{FAR\},uAir\)/); assert.match(s, /vK\.z\*\(e\*e/, 'only the halo, never the point itself');
});
test('the lamps of bridges and highways (icons/lamps.js) have a point and a thin halo in rain as well, no white ball', async () => {
  const { lamps } = await import('../src/walk/icons/lamps.js'), m = lamps([0, 0, 9, 3, 1, 1, 1, 1], 'x').material, V = m.vertexShader, F = m.fragmentShader, vec2 = (a, b) => [a, b], H = { vec2, max: Math.max, exp: Math.exp, clamp: (x, a, b) => Math.min(b, Math.max(a, x)), mix: (a, b, t) => a + (b - a) * t, smoothstep: (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); } }, js = (s) => s.replace(/(\d)\.(?!\d)/g, '$1').replace(/(^|[^\d])\.(\d)/g, '$10.$2').replaceAll('aL.w', 'W');
  const size = new Function(...Object.keys(H), 'W', 'px', 'uRain', js(`let ${V.match(/R=max\([^;]*;/)[0]} let ${V.match(/vK=[^;]*;/)[0]} return vK;`)), shine = new Function(...Object.keys(H), 'K', 'r', js(`const vK = Array.isArray(K) ? { x: K[0], y: K[1] } : K; let ${F.match(/e=1\.-r,[^;]*;/)[0]} return ${F.match(/vC\*(mix\(ball,pt,far\)\*smoothstep\([^)]*\))/)[1]};`)), h = Object.values(H);
  const at = (rain, px, r) => shine(...h, size(...h, 3, px, rain), r); for (const rain of [0, 0.5, 1]) assert.ok(at(rain, 0.2, 0.45) < at(rain, 0.2, 0) * 0.012, `rain ${rain}: half way out the halo of a lamp that is near has ${at(rain, 0.2, 0.45).toFixed(3)} of ${at(rain, 0.2, 0).toFixed(2)}`); assert.ok(at(1, 30, 0.3) > at(1, 30, 0) * 0.4, 'far away it is a point that fills its few pixels');
});
