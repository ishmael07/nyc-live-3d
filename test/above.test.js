// The map close to the ground: when it shows the world of the walk, with which camera, and that nothing is left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RULE, createEffort, createState } from '../src/near/state.js';
import { KEEP, allowed, createNear } from '../src/near/index.js';
import { between, groundOf, look, lookFrom, lookOf, wear } from '../src/near/lens.js';
import { band } from '../src/near/lines.js';
import { createAbove } from '../src/walk/above.js';
import { toLocal } from '../src/geo.js';
import { LIFT } from '../src/city/spans.js';

/** Plays ms by ms: say(t) gives what one sees at that moment. Returns everything that was to be done, with its time. */
function play(s, from, to, say, dt = 16) { const did = []; for (let t = from; t < to; t += dt) for (const q of s.tick({ t, ...say(t) })) did.push([q, t, s.at]); return did; }
const words = (d) => d.map((q) => q[0]);
const near = { dist: 120, may: true, ready: true, drawn: true };

test('close and still: loads, draws under a picture of the map, shows', () => {
  const s = createState(), did = play(s, 0, 4000, (t) => ({ ...near, ready: t > 1500, drawn: t > 1900 })); assert.deepEqual(words(did), ['load', 'begin', 'show']); assert.ok(did[0][1] >= RULE.wait); assert.ok(did[1][1] > 1500); assert.equal(s.at, 'near'); assert.equal(s.share(4000), 1);
});
test('far away nothing is ever fetched, and passing close by for a moment neither', () => {
  const s = createState(); assert.deepEqual(play(s, 0, 5000, () => ({ ...near, dist: RULE.close + 5 })), []); assert.deepEqual(play(s, 5000, 9000, (t) => ({ ...near, dist: t % 800 < 300 ? 100 : 900 })), []); assert.equal(s.at, 'far');
});
test('quick zooms in and out: every begin has its undo or its end, every load is dropped or used', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, s = createState(); let dist = 900, moving = false, next = 0, ready = 0;
  const did = play(s, 0, 600000, (t) => { if (t >= next) { next = t + 100 + rnd() * 3000; dist = rnd() < 0.5 ? 60 + rnd() * 300 : 300 + rnd() * 900; moving = rnd() < 0.4; ready = rnd(); } return { dist, moving, may: ready > 0.05, ready: ready > 0.3, drawn: ready > 0.6 }; });
  // open: is the walk drawing? loading: was it asked to load and not yet told to stop? After an undo it goes on loading, or, when one has gone away, is far.
  let open = false, loading = false; for (const [q, , at] of did) {
    if (q === 'load') { assert.ok(!loading && !open); loading = true; } else if (q === 'drop') { assert.ok(loading && !open); loading = false; } else if (q === 'begin') { assert.ok(loading && !open); open = true; }
    else if (q === 'undo') { assert.ok(open); open = false; loading = at === 'load'; } else if (q === 'end') { assert.ok(open); open = loading = false; } else if (q === 'rest') assert.ok(!open && !loading);
  }
  const n = (w) => did.filter((q) => q[0] === w).length; assert.ok(n('begin') > 20); assert.ok(n('end') > 5); assert.ok(n('undo') > 5); assert.ok(n('begin') - n('end') - n('undo') <= 1);
});
test('programs that are not there yet: the map comes back within half a second and is asked less and less', () => {
  const s = createState(), did = play(s, 0, 30000, () => ({ ...near, drawn: false })), b = did.filter((q) => q[0] === 'begin').map((q) => q[1]), u = did.filter((q) => q[0] === 'undo').map((q) => q[1]); assert.ok(b.length > 3 && b.length < 14, `${b.length} tries`); u.forEach((t, i) => assert.ok(t - b[i] <= RULE.cover + 40)); assert.ok(b[3] - b[2] > b[1] - b[0]);
});
test('a move of the map takes the picture of the map away at once', () => { const s = createState(); play(s, 0, 1200, (t) => ({ ...near, drawn: false, ready: t > 1000 })); assert.equal(s.at, 'try'); assert.deepEqual(s.tick({ t: 1210, ...near, drawn: false, moving: true }), ['undo']); });
test('a jump to a street that is not there yet: the map at once, and the walk again when that street stands', () => {
  const s = createState(); play(s, 0, 4000, () => near); assert.deepEqual(s.tick({ t: 4001, ...near, gone: true, ready: false }), ['undo']); assert.equal(s.at, 'load'); assert.deepEqual(play(s, 4010, 6000, () => ({ ...near, gone: true, ready: false })), []); assert.deepEqual(words(play(s, 6000, 8000, () => near)), ['begin', 'show']); assert.equal(s.at, 'near');
});
test('away again: fades out, and gives the memory back later, once', () => {
  const s = createState(); play(s, 0, 4000, () => near); assert.equal(s.at, 'near'); const did = play(s, 4000, 4000 + RULE.keep * 3, () => ({ ...near, dist: 800 })); assert.deepEqual(words(did), ['end', 'rest']); assert.ok(did[1][1] - did[0][1] >= RULE.keep); assert.equal(s.at, 'far'); assert.ok(!s.drawn);
});
test('the edge does not flicker: between close and away it stays as it is', () => { const s = createState(); play(s, 0, 4000, () => near); assert.deepEqual(play(s, 4000, 9000, (t) => ({ ...near, dist: t % 200 < 100 ? RULE.close - 20 : RULE.away - 5 })), []); assert.equal(s.at, 'near'); });
test('down into the walk and up again: the world stays, nothing is loaded anew', () => {
  const s = createState(); play(s, 0, 4000, () => near); s.walk(4000); assert.equal(s.at, 'far'); assert.ok(!s.drawn); s.land(60000); assert.equal(s.at, 'near'); assert.deepEqual(play(s, 60000, 62000, () => near), []); assert.deepEqual(words(play(s, 62000, 63000, () => ({ ...near, may: false }))), ['end']);
});
test('too slow: gives up for good; who is slow anyway is not told off for it', () => {
  const e = createEffort(); let n = 0, r = 0; while (r !== 2 && n < 1000) { r = e.took(90); n++; } assert.equal(r, 2); assert.equal(e.step, 4); assert.ok(n <= 24 * 5); const f = createEffort(); for (let i = 0; i < 300; i++) assert.equal(f.took(20), 0); const g = createEffort(); for (let i = 0; i < 200; i++) g.map(80); for (let i = 0; i < 300; i++) assert.equal(g.took(95), 0); const h = createEffort(); for (let i = 0; i < 100; i++) { h.map(33); h.map(16.7, true); } for (let i = 0; i < 100; i++) assert.equal(h.took(33.3), 0); r = 0; for (let i = 0; i < 60; i++) r = Math.max(r, h.took(33.3, true)); assert.equal(r, 1, 'half as fast as before while one moves the map: that is slower'); assert.equal(createEffort().took(5000), 0);
  const s = createState(); play(s, 0, 4000, () => near); assert.deepEqual(s.tick({ t: 4001, ...near, tired: true }), ['end']); assert.deepEqual(words(play(s, 4010, 20000, () => near)), []); assert.ok(s.off);
});
test('weak devices keep the map they have', () => { const o = { quality: 'high' }; assert.ok(allowed(o)); assert.ok(!allowed({ quality: 'low' })); assert.ok(!allowed({ ...o, memory: 2 })); assert.ok(!allowed({ ...o, cores: 2 })); assert.ok(!allowed({ ...o, told: '0' })); assert.ok(!allowed({ ...o, param: '0' })); assert.ok(allowed({ quality: 'low', param: '1' })); assert.ok(!allowed({ ...o, save: true }), 'who saves data is sent nothing big unasked'); });
test('too slow once: not tried again for a week, unless another quality is chosen', () => { const own = globalThis.localStorage, m = new Map(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } }); try { assert.equal(KEEP.get('high', 5e9), null); KEEP.set('high', 5e9); assert.equal(KEEP.get('high', 5e9 + 6e8), '0'); assert.equal(KEEP.get('high', 5e9 + 6.1e8), null); assert.equal(KEEP.get('ultra', 5e9 + 1), null); m.set('near', 'not ours'); assert.equal(KEEP.get('high', 5e9), null); } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: own }); } });
test('far too slow: it is given up in half the pictures', () => { const e = createEffort(); let n = 0; while (e.took(140) !== 2 && n < 1000) n++; assert.ok(n < 24 * 3, `${n} pictures`); });

const cameraAt = (ox = 0, oy = 0) => { const c = new THREE.PerspectiveCamera(37, 1.6, 0.2, 5000); c.up.set(0, 0, 1); c.position.set(1200, -3400, 71); c.lookAt(1240, -3290, 0); c.updateMatrixWorld(true); c.projectionMatrix.elements[8] = -ox; c.projectionMatrix.elements[9] = -oy; return c; };
const matrixOf = (c) => new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
test('the camera read out of the matrix of the map draws every point where the map draws it, with a panel beside it too', () => {
  for (const [ox, oy] of [[0, 0], [0.31, -0.2]]) { const M = matrixOf(cameraAt(ox, oy)), cam = wear(new THREE.PerspectiveCamera(50, 1, 0.2, 9000), lookOf(M)), N = matrixOf(cam); assert.ok(cam.position.distanceTo(new THREE.Vector3(1200, -3400, 71)) < 1e-3); for (const p of [[1240, -3290, 0], [1210, -3330, 12], [1290, -3200, 30]]) { const a = new THREE.Vector3(...p).applyMatrix4(M), b = new THREE.Vector3(...p).applyMatrix4(N); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-4, `${a.x} ${b.x}`); } const back = lookFrom(cam); assert.ok(Math.abs(back.ox - ox) < 1e-5 && Math.abs(back.oy - oy) < 1e-5); }
});
test('the ground one sees: the lower edge lies before the middle', () => { const o = lookOf(matrixOf(cameraAt())), g = groundOf(o); assert.ok(Math.abs(g.mid - Math.hypot(40, 110)) < 0.05, `${g.mid}`); assert.ok(g.near < g.mid && g.near > -71); assert.ok(Math.abs(g.a - Math.atan2(110, 40)) < 1e-3); });
test('the flight begins and ends exactly at its ends, never dips below them, and is over the place before it is down', () => {
  const a = lookOf(matrixOf(cameraAt(0.2, 0))), b = look(); b.p.set(1238, -3296, 1.9); b.q.setFromEuler(new THREE.Euler(1.5, 0, 0.3)); b.tx = 1; b.ty = 0.62; const s = between(a, b, 0), e = between(a, b, 1); assert.ok(s.p.distanceTo(a.p) < 1e-9 && e.p.distanceTo(b.p) < 1e-9); assert.ok(Math.abs(e.ox) < 1e-9);
  let z = 1e9; for (let k = 0; k <= 1.0001; k += 0.02) { const p = between(a, b, k).p, left = Math.hypot(p.x - b.p.x, p.y - b.p.y) / Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y); assert.ok(p.z <= z + 1e-9 && p.z >= 1.9 - 1e-9); z = p.z; if (p.z < 9) assert.ok(left < 0.12, `at ${p.z.toFixed(1)} m still ${(left * 100).toFixed(0)} % to go`); }
});
test('the lines of the map: only what is near, in one piece, as wide as asked', () => {
  const P = [], I = [], p = []; for (let x = -3000; x <= 3000; x += 100) p.push(x, 5); band(p, 3, 1.5, 0, 0, 400, 0.2, P, I); assert.ok(P.length / 6 >= 8 && P.length / 6 <= 11); assert.equal(I.length, (P.length / 6 - 1) * 6); assert.ok(Math.abs(Math.abs(P[1] - P[4]) - 3) < 1e-9); assert.ok(Math.abs((P[1] + P[4]) / 2 - 3.5) < 1e-9); for (const i of I) assert.ok(i < P.length / 3); const Q = [], J = []; band(p, 3, 0, 0, 9000, 400, 0.2, Q, J); assert.equal(Q.length, 0);
});

/** The walk with nothing in it, that writes down what is done to it. */
function world() {
  const log = [], put = (n) => (...a) => { log.push([n, ...a]); }, G = () => ({ visible: true, position: { z: 0 } }), cam = new THREE.PerspectiveCamera(50, 1.6, 0.2, 9000); cam.up.set(0, 0, 1); let on = false, away = 0;
  const me = { x: 5, y: 6, z: 0.15, yaw: 1, heading: 1, first: false, camNear: false, selfie: false, seat: null }, view = { cam, heart: null, close: true, enter() { on = true; }, leave() { on = false; }, snap: put('snap'), relight: put('relight'), ready: true, settled: true, empty: put('empty'), prepare() {}, get on() { return on; } };
  const part = { group: G(), n: 0, update(c, inside) { this.n++; this.at = [me.x, me.y, me.z]; assert.equal(inside, false); } }, trail = { group: G(), n: 0, update() { this.n++; } }, breath = { group: G(), n: 0, update() { this.n++; } }, solids = { group: G(), update(c) { this.eye = [c.eye.x, c.eye.y, c.eye.z]; }, known: () => true, forget: put('forget houses') };
  const app = { env: { haze: 3 }, buildings: { setOverlay: (v) => { app.overlay = v; }, setTrees: (v) => { app.trees = v; } }, entrances: { group: G(), look: put('look') }, relight: put('app relight'), cityVisible: put('visible'), overlay: true, trees: true }, ctx = { gaze: { from() {} }, weather: {}, eye: cam.position, camera: cam }, clock = { t: 0 };
  const walk = { me, active: false, icons: {}, solids, breath, lamps: { square: 0 }, streets: { update: put('streets'), known: () => true, untold: 0, forget: put('forget streets') } }; return { log, app, me, view, walk, part, trail, breath, solids, clock, get away() { return away; }, above: createAbove({ walk, app, view, bits: { ctx, parts: [part, trail, breath, solids], outside: [part.group], openings: null, land: { follow() {} }, trail, pipe() {}, clock } }) };
}
test('looked at from above: the city runs around the place one looks at, and nobody stands there', () => {
  const w = world(), M = matrixOf(cameraAt()); w.above.dress(); assert.ok(w.above.on && w.view.on && LIFT.on); assert.equal(w.app.overlay, false); assert.equal(w.app.trees, false); w.above.step(M, 1000, 5); w.above.step(M, 1033, 5.033); assert.equal(w.part.n, 2); assert.equal(w.trail.n, 0); assert.equal(w.breath.n, 0); assert.ok(!w.breath.group.visible); assert.ok(w.clock.t > 0.03 && w.clock.t < 0.06);
  assert.equal(w.me.z, 3); assert.ok(w.me.first); assert.ok(Math.hypot(w.me.x - 1240, w.me.y + 3290) < 90); assert.ok(w.solids.eye[2] < 5, 'the houses are asked for from the street and not from the sky'); assert.ok(w.view.heart && w.view.heart.position.z < 10); assert.ok(w.above.sees(1240, -3290) && !w.above.sees(1200, -3600)); assert.ok(w.view.cam.position.distanceTo(new THREE.Vector3(1200, -3400, 71)) < 1e-3);
});
test('and away again nothing of it is left: the map has its houses, its trees, its light and its way of lifting tracks', () => {
  const w = world(); w.above.step(matrixOf(cameraAt()), 1000, 5); assert.equal(w.app.overlay, true, 'loading alone changes nothing on the map'); w.above.dress(); w.above.step(matrixOf(cameraAt()), 1016, 5); w.above.undress(); w.above.let(); assert.ok(!w.above.on && !w.view.on && !LIFT.on); assert.equal(w.app.overlay, true); assert.equal(w.app.trees, true); assert.equal(w.app.env.haze, null); assert.equal(w.app.entrances.group.position.z, 0); assert.equal(w.view.heart, null); assert.equal(w.me.first, false); assert.equal(w.me.sees, null);
  w.above.rest(); assert.deepEqual(w.log.slice(-3).map((q) => q[0]).sort(), ['empty', 'forget houses', 'forget streets']); w.above.dress(); const n = w.log.length; w.above.rest(); assert.equal(w.log.length, n, 'nothing is thrown away while it is looked at');
});
test('down into the walk: the first picture on foot is the last one of the map, the last one is the eye of the player', () => {
  const w = world(), M = matrixOf(cameraAt()); w.above.dress(); w.above.step(M, 1000, 5); let landed = 0; const p0 = w.view.cam.position.clone(), q0 = w.view.cam.quaternion.clone(); w.above.fly(true, 2000, () => landed++); w.above.hand(true); assert.ok(!w.above.on && w.view.on && w.me.first === false && !w.me.sees);
  const eye = () => { w.view.cam.fov = 50; w.view.cam.aspect = 1.6; w.view.cam.position.set(1236, -3300, 2.1); w.view.cam.quaternion.setFromEuler(new THREE.Euler(1.4, 0, 0)); w.view.cam.updateProjectionMatrix(); }; eye(); w.above.lead(w.view.cam, 2000); assert.ok(w.view.cam.position.distanceTo(p0) < 1e-6 && Math.abs(w.view.cam.quaternion.dot(q0)) > 1 - 1e-9); assert.equal(landed, 0);
  let z = 72; for (let t = 2016; t < 4200; t += 16) { eye(); w.above.lead(w.view.cam, t); assert.ok(w.view.cam.position.z <= z + 1e-6); z = w.view.cam.position.z; } assert.equal(landed, 1); assert.ok(!w.above.flying); assert.equal(w.view.heart, null); assert.ok(Math.abs(z - 2.1) < 1e-6);
});
test('and up again: from the eye of the player to the camera of the map', () => {
  const w = world(), M = matrixOf(cameraAt()); w.view.enter(); w.view.cam.position.set(1236, -3300, 2.1); w.view.cam.quaternion.setFromEuler(new THREE.Euler(1.4, 0, 0)); w.view.cam.updateProjectionMatrix(); let done = 0; w.above.fly(false, 5000, () => done++); w.above.hand(false); assert.ok(w.above.on && w.app.overlay === false); w.above.step(M, 5000, 5); assert.ok(w.view.cam.position.distanceTo(new THREE.Vector3(1236, -3300, 2.1)) < 1e-6); for (let t = 5016; t < 7000; t += 16) w.above.step(M, t, 5); assert.equal(done, 1); assert.ok(w.view.cam.position.distanceTo(new THREE.Vector3(1200, -3400, 71)) < 1e-3);
});
test('zoomed away in the middle of a flight: the names of the map come back all the same', () => { const w = world(); w.above.dress(); w.above.step(matrixOf(cameraAt()), 1000, 5); let done = 0; w.above.fly(false, 1000, () => done++); w.above.undress(); assert.equal(done, 1); assert.ok(!w.above.flying); });

/** The map around it: pictures are drawn one after the other with a clock of our own; every one says who drew the city and what lay on top. */
function stage(t, { param = null, ready = true, settled = () => true } = {}) {
  let now = 0; t.mock.method(performance, 'now', () => now); const w = world(), P = { painted: 0, renderLayer() { this.painted++; } }, markers = { group: new THREE.Group() }, drew = [], size = 800; markers.group.visible = true; let dist = 900, moving = false, may = true;
  const map = { painter: P, terrain: null, getLayer: (id) => ({ type: id === 'streets' ? 'symbol' : 'line' }), getLayersOrder: () => ['ground', 'lines', 'streets', 'scene3d', 'names'], getCenter: () => ({ lng: -73.98, lat: 40.75 }), isMoving: () => moving }, gl = { drawingBufferWidth: size, drawingBufferHeight: size };
  const r = { autoClear: true, getContext: () => gl, resetState() {}, setRenderTarget() {}, copyFramebufferToTexture() { drew.push('copy'); }, render(o) { drew.push(o === markers.group ? 'markers' : o.children[0].material.uniforms.tD ? 'streets' : 'veil'); } }, sc = { layer: { id: 'scene3d' }, renderer: r, pipe: null, draw: () => drew.push('map') };
  Object.assign(w.view, { draw: (l, cut) => { w.fine = [l, cut]; }, rt: null, drawn: [1, 1], warm: { broken: () => [] }, scene: new THREE.Scene(), ready }); Object.defineProperty(w.view, 'settled', { get: settled }); w.walk.above = createAbove({ walk: w.walk, app: w.app, view: w.view, bits: { ctx: { gaze: { from() {} }, weather: {}, eye: w.view.cam.position, camera: w.view.cam }, parts: [], outside: [], land: { follow() {} }, clock: { t: 0 }, pipe: () => { drew.push('walk'); assert.equal(markers.group.visible, false, 'the marks come after the picture, sharp'); } } }); w.walk.view = w.view;
  const near = createNear({ map, sc, live: { now: () => now / 1000 }, markers, quality: 'high', param, may: () => may, load: async () => w.walk }), camera = { projectionMatrix: new THREE.Matrix4() };
  const picture = async (ms = 16) => { now += ms; await null; await null; drew.length = 0; P.painted = 0; const c = cameraAt(); c.position.set(0, -dist * 0.8, dist * 0.6); near.update({ camera: { projectionMatrix: matrixOf(at(c, dist)) }, eye: eyeAt(map, dist) }); (sc.pipe || ((q, s) => sc.draw(s)))(r, {}, { projectionMatrix: matrixOf(at(c, dist)) }); for (const id of ['ground', 'lines', 'streets']) P.renderLayer(P, null, { id }); return [...drew]; };
  return { w, near, sc, P, markers, picture, set: (o) => { if ('dist' in o) dist = o.dist; if ('moving' in o) moving = o.moving; if ('may' in o) may = o.may; }, async run(ms, each = 16) { const all = []; for (let k = 0; k < ms; k += each) all.push({ d: await picture(each), at: near.state.at, under: P.painted }); return all; } };
}
const at = (c, d) => { c.position.set(0, -d * 0.8, d * 0.6); c.lookAt(0, 0, 0); c.updateMatrixWorld(true); return c; }, eyeAt = (map, d) => { const [x, y] = toLocal(-73.98, 40.75); return new THREE.Vector3(x, y - d * 0.8, d * 0.6); };
test('one city at a time: every picture has either the houses of the map or those of the walk, except the one in which they change', async (t) => {
  const s = stage(t); await s.run(500); s.set({ dist: 150 }); const a = await s.run(4000); assert.equal(s.near.state.at, 'near'); s.set({ dist: 900 }); const b = await s.run(2000), all = [...a, ...b]; let both = 0;
  for (const { d } of all) { const m = d.filter((q) => q === 'map').length, w = d.filter((q) => q === 'walk').length; assert.equal(m + w, 1, d.join()); } for (let i = 1; i < all.length; i++) if (all[i].d.includes('walk') !== all[i - 1].d.includes('walk')) both++; assert.equal(both, 2);
  const first = a.findIndex((q) => q.d.includes('walk')); assert.ok(a[first].d.includes('veil'), 'the first picture of the walk is still covered'); assert.ok(a[first - 1].d.includes('copy')); assert.ok(a.at(-1).d.includes('markers') && !a.at(-1).d.includes('veil')); assert.equal(a.at(-1).under, 1, 'what lies under it is not painted, except the names of the streets'); assert.equal(b.at(-1).under, 3); assert.deepEqual(b.at(-1).d, ['map']);
});
test('zoomed away: the canvas, the layers, the houses and the marks are the map\'s own again', async (t) => { const s = stage(t), own = s.P.renderLayer; s.set({ dist: 150 }); await s.run(4000); assert.ok(s.near.on); s.set({ dist: 900 }); await s.run(2000); assert.ok(!s.near.on); assert.equal(s.sc.pipe, null); assert.equal(s.P.renderLayer, own); assert.ok(!Object.hasOwn(s.P, 'renderLayer') || s.P.renderLayer === own); assert.ok(s.markers.group.visible); assert.ok(s.w.app.overlay && s.w.app.trees && !LIFT.on); assert.ok(!s.near.walk.view.on); });
test('a jump: not one picture of a street that is not there', async (t) => { const s = stage(t); s.set({ dist: 150 }); await s.run(4000); assert.ok(s.near.on); s.w.walk.streets.known = () => false; for (const { d } of await s.run(3000)) assert.deepEqual(d.filter((q) => q === 'walk'), []); s.w.walk.streets.known = () => true; await s.run(3000); assert.equal(s.near.state.at, 'near'); });
test('the names of the streets are kept before the walk is drawn and laid on it afterwards', async (t) => { const s = stage(t); s.set({ dist: 150 }); await s.run(4000); const d = await s.picture(); assert.deepEqual(d, ['copy', 'walk', 'streets', 'markers']); });
test('a programme that is not built yet: the map stays on the screen, at no time a hole', async (t) => { const s = stage(t, { settled: () => false }); s.set({ dist: 150 }); for (const { d, at } of await s.run(12000)) { assert.ok(d.length > 0); if (d.includes('walk')) assert.ok(d.includes('veil'), at); } assert.ok(s.near.state.at === 'load' || s.near.state.at === 'try'); });
test('a mistake in it never costs anybody the map: the old picture in the same moment, and from then on', async (t) => { t.mock.method(console, 'error', () => {}); const s = stage(t); s.set({ dist: 150 }); await s.run(4000); assert.ok(s.near.on); s.w.walk.above.pipe = () => { throw new Error('lost'); }; const { d } = (await s.run(16))[0]; assert.ok(d.includes('map')); for (const q of await s.run(3000)) { assert.deepEqual(q.d, ['map']); assert.equal(q.under, 3); } assert.ok(!s.near.on && s.markers.group.visible && s.w.app.overlay && s.sc.pipe === null); });
test('too slow a card: coarser first, then the map as it was, and it stays so', async (t) => { const s = stage(t); await s.run(3000, 33); s.set({ dist: 150 }); await s.run(4000, 33); assert.equal(s.near.state.at, 'near'); const a = await s.run(16000, 90); assert.ok(s.w.fine[0] < 0.65 && s.w.fine[1] === 4, 'every step is taken before it gives up'); assert.ok(s.near.state.off); assert.ok(!s.near.on); await s.run(6000, 33); assert.ok(!s.near.on); assert.ok(a.length); });
