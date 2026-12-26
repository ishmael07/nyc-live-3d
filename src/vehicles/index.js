// All trains and buses on the map: instanced, culled by hand, three levels of detail, a see-through pass for tunnels.
// Nothing here blocks: meshes are built in a worker, shaders are compiled ahead, textures go up one per frame.
import * as THREE from 'three';
import { sharedUniforms, setEnv, classUniforms, vehicleMaterial } from './material.js';
import { heroUniforms, heroMaterial, noiseTexture } from './hero-material.js';
import { bulletTexture, TextAtlas, routeLayer, LINE_NAME } from './signs.js';
import { trainLook } from './trains.js';
import { busLook, articJoint, busShape } from './buses.js';
import { bakeTrain, bakeBus, bakeMaterial, farTrain, farBus } from './far.js';
import { carClass, consist, busModel, busModelFor, hasBikeRack } from './fleet.js';
import { shadowTexture, carNumber, busText } from './showcase.js';
import { heroTrain, heroBus, HERO_ATTR, HERO_N } from './hero.js';
import { requestModel, toGeometry } from './models.js';
import { taken } from './ids.js';

export { createShowcase } from './showcase.js';
export * from './fleet.js';

// 1 = true size. Multiply car spacing by this too (distance between car centres = CAR_CLASSES[cls].len * vehicleScale(zoom)).
export function vehicleScale(zoom) {
  const t = Math.max(0, Math.min(1, (zoom - 13) / 3.5)), s = t * t * (3 - 2 * t);
  return 3 - 2 * s;
}
export const MIN_ZOOM = 12.8;

const ATTR = ['iA', 'iB', 'iC', 'iD'], BASE = ['position', 'normal', 'aCol', 'aUv'];
// upload only the used part of an instance buffer, reusing one range object
function steady(ib) { const r = { start: 0, count: 0 }; ib.updateRanges.push(r); ib.clearUpdateRanges = () => {}; ib.range = r; }
function touch(ib, n) { ib.range.count = n; ib.needsUpdate = true; }
class Bucket { // one draw call
  constructor(geo, mat, group, order) {
    this.n = 0; this.cap = 0;
    this.geo = new THREE.InstancedBufferGeometry(); this.geo.index = geo.index; for (const k of BASE) this.geo.setAttribute(k, geo.attributes[k]);
    this.tris = geo.index.count / 3;
    this.grow(16);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false; group.add(this.mesh);
  }
  grow(cap) {
    const old = this.arr; this.arr = new Float32Array(cap * 16); if (old) this.arr.set(old); this.cap = cap;
    const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.arr, 16, 1); ib.setUsage(THREE.DynamicDrawUsage); steady(ib);
    if (old) this.geo.dispose(); // free the old GPU buffers (shared ones are uploaded again)
    ATTR.forEach((k, i) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
  }
  add(src) { if (this.n === this.cap) this.grow(this.cap * 2); this.arr.set(src, this.n++ * 16); }
  flush() { const n = this.n; this.mesh.visible = n > 0; this.geo.instanceCount = n; this.n = 0; if (n) touch(this.ib, n * 16); return n; }
}
// near + far version of one body, each also as see-through copy
class Body {
  constructor(near, far, uniforms, group) { this.g = [near, far]; this.u = uniforms; this.group = group; this.b = [null, null, null, null]; }
  get(lod, ghost) { const k = lod + (ghost ? 2 : 0); return this.b[k] ?? (this.b[k] = new Bucket(this.g[lod], this.mat(ghost), this.group, ghost ? 6 : 2)); }
  mat(ghost) { const k = ghost ? 'mg' : 'mn'; return this[k] ?? (this[k] = vehicleMaterial(this.u, ghost ? 'ghost' : 'normal')); }
}
// close-up model: solid pass + glass pass sharing one instance buffer. The simple people inside are the last part of the solid mesh, left out where nobody needs them
class HeroBody {
  constructor(h, group) {
    this.n = 0; this.cap = 16; this.arr = new Float32Array(16 * HERO_N); this.all = h.geo[0].index.count; this.shell = h.shell ?? this.all; this.simple = false; this.pane = h.geo[1].index.count; this.group = group; const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.arr, HERO_N, 1); ib.setUsage(THREE.DynamicDrawUsage); steady(ib);
    this.mesh = h.geo.map((g, i) => { HERO_ATTR.forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4))); const m = new THREE.Mesh(g, h.mat[i]); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = i ? 5 : 2; group.add(m); return m; });
  }
  add(src, more) { if (this.n === this.cap) return; const k = this.n++ * HERO_N; this.arr.set(src, k); this.arr.set(more, k + 16); if (!(Math.floor(src[7] / 128) & 1)) this.simple = true; }
  get tris() { return ((this.simple ? this.all : this.shell) + this.pane) / 3; }
  flush() { const n = this.n; this.n = 0; for (let i = 0; i < 2; i++) { const m = this.mesh[i]; m.visible = n > 0; m.geometry.instanceCount = n; } if (n) { this.mesh[0].geometry.setDrawRange(0, this.simple ? this.all : this.shell); touch(this.ib, n * HERO_N); } return n; }
  dispose() { for (const m of this.mesh) { this.group.remove(m); m.geometry.dispose(); m.material.dispose(); } }
}
// what is remembered per train / bus between frames: level of detail and fade per car, and eased doors, wheels, joint and steering
const CARS = 16, FAR = 0, NEAR = 1, HERO = 2, FADE = 0.28;
class State {
  constructor() {
    this.lvl = new Int8Array(CARS).fill(-1); this.prv = new Int8Array(CARS); this.fade = new Float32Array(CARS).fill(1); this.seen = new Int32Array(CARS); this.pick = new Int32Array(CARS);
    this.t = 0; this.door = -1; this.open = 0; this.d = 0; this.v = 0; this.x = 0; this.y = 0; this.h = 0; this.bend = 0; this.steer = 0; this.dest = undefined; this.route = undefined; this.txt = ''; this.num = 0; this.pat = null; this.n = 0; this.cls = undefined; this.info = null; this.sit = new Float32Array(CARS * 2).fill(-1);
  }
}
const wrap = (a) => a - 6.283185307 * Math.round(a / 6.283185307), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// cars / buses: how many at most get the close-up model, dist: within which distance (m), keep: close-up models held in memory
const QUALITY = { high: { near: 230, cap: 150, tex: 1024, text: 192, cars: 12, buses: 6, dist: 60, keep: 16 }, medium: { near: 280, cap: 90, tex: 1024, text: 128, cars: 8, buses: 4, dist: 50, keep: 10 }, low: { near: 360, cap: 45, tex: 512, text: 96, cars: 4, buses: 3, dist: 35, keep: 6, lite: true } };

export function createVehicles({ map, env, quality = 'high' } = {}) {
  let Q = QUALITY[quality] ?? QUALITY.high;
  const group = new THREE.Group(); group.name = 'vehicles'; group.matrixAutoUpdate = false;
  const text = new TextAtlas(Q.text), shared = sharedUniforms(text.texture, bulletTexture());
  const classes = new Map(), busBodies = new Map(), heroes = new Map(), buckets = [], heroList = [], states = new Map(), jobs = [];
  let trains = [], buses = [], highlight = null, nearPx = Q.near, renderer = null, W = 1, frame = 1, dt = 0;
  const stats = { cars: 0, buses: 0, near: 0, far: 0, hero: 0, tris: 0, cpu: 0, jobs: 0 };
  const tmpI = new Float32Array(16), tmpE = new Float32Array(8) /* iE and iF, see hero-material.js */, RW = 0.43, RB = 0.485;

  // ---- shaders are compiled in the background; until one is ready its level is not used
  let warm = null, waited = 0; const can = { near: false, ghost: false, bake: false, hero: false };
  function warmUp() {
    const u = heroUniforms(classUniforms(shared, trainLook('R160')), { dim: [1, 1, 1, 1], inn: [1, 0, 1], xin: [0, 1], holes: [], belly: 0, doorTop: 1 }), g = new THREE.BufferGeometry(), mk = (m) => new THREE.Mesh(g, m);
    warm = { near: [vehicleMaterial(u, 'normal')], ghost: [vehicleMaterial(u, 'ghost')], hero: [heroMaterial(u, false, Q.lite), heroMaterial(u, true, Q.lite)], bake: [bakeMaterial(shared)] };
    let top = group; while (top.parent) top = top.parent; const cam = new THREE.Camera(), set = (list) => { const s = new THREE.Scene(); for (const m of list) s.add(mk(m)); renderer.compile(s, cam, top); };
    const first = [() => set([...warm.near, ...warm.ghost]), () => { const rt = new THREE.WebGLRenderTarget(4, 4); renderer.setRenderTarget(rt); set(warm.bake); renderer.setRenderTarget(null); rt.dispose(); renderer.resetState(); }, () => set(warm.hero),
      () => renderer.initTexture(shared.uBullets.value), () => renderer.initTexture(text.texture), () => renderer.initTexture(noiseTexture())]; for (const j of first) j.warm = true; jobs.unshift(...first);
  }
  function poll() { // a program counts as ready some frames after it was handed over, also where the browser cannot tell
    if (!jobs.length || jobs[0].warm === undefined) waited++; if (waited < 10) return;
    for (const k in can) if (!can[k]) { let ok = true; for (const m of warm[k]) { const p = renderer.properties.get(m).currentProgram; if (!p || !p.isReady()) { ok = false; break; } } can[k] = ok; } }

  // ---- models: asked for the first time they are needed, finished in small steps
  function trainBodies(cls) {
    const c = carClass(cls), name = c.name; let k = classes.get(name); if (k) return k.ready && can.near ? k : null;
    classes.set(name, (k = { c, r: c.body / 2 + 0.6, ready: false, A: null, B: null }));
    Promise.all([requestModel('car', name, 'cab'), requestModel('car', name, 'mid')]).then(([a, b]) => {
      const ga = toGeometry(a.raw[0]), gb = toGeometry(b.raw[0]), look = trainLook(name), u = classUniforms(shared, look);
      let bake = null; for (let step = 0; step < 5; step++) jobs.push(() => { if (!can.bake) return true; bake = bakeTrain(renderer, shared, look, c, ga, gb, Q.tex, step, bake); });
      jobs.push(() => { u.uBaked.value = bake.texture; k.A = new Body(ga, farTrain(c, true), u, group); k.B = new Body(gb, farTrain(c, false), u, group); buckets.push(k.A, k.B); k.ready = true; });
    }).catch(() => {});
    return null;
  }
  function busBody(id) {
    let k = busBodies.get(id); if (k) return k.ready && can.near ? k : null;
    const m = busModel(id), s = busShape(id), look = busLook(id), j = articJoint(id), half = m.len / 2, artic = j !== null;
    busBodies.set(id, (k = { m, s, j, half, front: null, rear: null, artic, r: half + 1, ready: false }));
    const part = (p, raw, x0, x1, xoff) => {
      const g = toGeometry(raw), l2 = { ...look, xoff }, u = classUniforms(shared, l2), out = []; let bake = null;
      for (let step = 0; step < 5; step++) jobs.push(() => { if (!can.bake) return true; bake = bakeBus(renderer, shared, l2, s, g, x0, x1, Q.tex, step, bake); });
      jobs.push(() => { u.uBaked.value = bake.texture; for (let l = 0; l < 4; l++) out.push(new Body(g, farBus({ ...s, lean: p === 'rear' ? 0 : s.lean }, x0, x1, l), u, group)); buckets.push(...out); k[p] = out; k.ready = !!k.front && (!artic || !!k.rear); }); // far body per paint scheme
    };
    Promise.all([requestModel('bus', id, 'front'), artic ? requestModel('bus', id, 'rear') : null]).then(([a, b]) => { part('front', a.raw[0], artic ? j - 0.1 : -half, half, 0); if (b) part('rear', b.raw[0], -half - j, 0.1, j); }).catch(() => {});
    return null;
  }
  function heroBody(bus, id, first) { // null until it is ready
    let set = heroes.get(id); if (!set) heroes.set(id, (set = [null, null])); let h = set[first ? 0 : 1];
    if (!h) {
      h = set[first ? 0 : 1] = { body: null, used: frame, set, i: first ? 0 : 1 }; const part = bus ? (first ? 'front' : 'rear') : first ? 'cab' : 'mid';
      requestModel(bus ? 'heroBus' : 'heroCar', id, part, Q.lite).then((m) => jobs.push(() => { h.body = new HeroBody(bus ? heroBus(shared, id, part, m, Q.lite) : heroTrain(shared, id, m, Q.lite), group); h.body.folk = m.info.folk; h.used = frame; heroList.push(h); })).catch(() => {});
    }
    h.used = frame; return can.hero ? h.body : null;
  }
  function forget() { // drop the close-up model that was not needed for the longest time
    if (heroList.length <= Q.keep) return; let o = 0; for (let i = 1; i < heroList.length; i++) if (heroList[i].used < heroList[o].used) o = i;
    const h = heroList[o]; if (frame - h.used < 600) return; heroList.splice(o, 1); h.set[h.i] = null; h.body.dispose();
  }

  // ---- memory per vehicle
  const stateOf = (id) => { let q = states.get(id); if (!q) states.set(id, (q = new State())); return q; };
  function prune() { for (const [k, v] of states) if (v.t < frame - 600) states.delete(k); }
  function ease(st, doors, speed, x, y, h, rear) { // once per frame and vehicle
    if (st.t === frame) return; const fresh = st.t !== frame - 1; st.t = frame; const want = doors > 0 ? Math.min(1, doors) : 0;
    if (fresh || st.door < 0) { st.door = want; st.v = speed || 0; st.bend = clamp(wrap(h - rear), -0.9, 0.9); st.steer = 0; }
    else {
      const m = dt / 0.9; st.door += clamp(want - st.door, -m, m); const moved = ((x - st.x) * Math.cos(h) + (y - st.y) * Math.sin(h)) / S, v = typeof speed === 'number' ? speed : dt > 0 && Math.abs(moved) < 12 ? moved / dt : st.v, k = 1 - Math.exp(-dt * 5);
      st.v += (v - st.v) * k; st.d += st.v * dt; if (Math.abs(st.d) > 6000) st.d %= 1200 * Math.PI; st.bend += (clamp(wrap(h - rear), -0.9, 0.9) - st.bend) * k;
      if (st.v > 0.4 && dt > 0) st.steer += (clamp((6.5 * wrap(h - st.h)) / dt / Math.max(st.v, 2), -0.45, 0.45) - st.steer) * (1 - Math.exp(-dt * 3));
    }
    st.open = st.door * st.door * (3 - 2 * st.door); st.x = x; st.y = y; st.h = h;
  }
  function level(st, i, want) { // changes of the level of detail are faded, a new one starts only when the last is done
    if (st.seen[i] !== frame - 1 || st.lvl[i] < 0) { st.lvl[i] = want; st.fade[i] = 1; }
    else if (st.fade[i] < 1) st.fade[i] = Math.min(1, st.fade[i] + dt / FADE);
    else if (st.lvl[i] !== want) { st.prv[i] = st.lvl[i]; st.lvl[i] = want; st.fade[i] = Math.min(0.9, dt / FADE); }
    st.seen[i] = frame;
  }

  // ---- close-up models: the nearest to the eye, those already shown keep their place a little longer
  const K = 12, best = { n: 0, max: 0, d: new Float64Array(K), s: new Array(K).fill(null), i: new Int32Array(K) };
  function offer(d, st, i) {
    if (st.lvl[i] === HERO) d *= 0.65; let n = best.n; if (n === best.max) { if (n === 0 || d >= best.d[n - 1]) return; n--; } else best.n++;
    while (n > 0 && best.d[n - 1] > d) { best.d[n] = best.d[n - 1]; best.s[n] = best.s[n - 1]; best.i[n] = best.i[n - 1]; n--; } best.d[n] = d; best.s[n] = st; best.i[n] = i;
  }
  const settle = () => { for (let k = 0; k < best.n; k++) { best.s[k].pick[best.i[k]] = frame; best.s[k] = null; } best.n = 0; };
  function gap2(x, y, z, h, hl) { const c = Math.cos(h), s = Math.sin(h), dx = eye.x - x, dy = eye.y - y, dz = eye.z - z, u = Math.max(0, Math.abs(dx * c + dy * s) - hl), v = -dx * s + dy * c; return u * u + v * v + dz * dz; }
  function chooseHeroes() {
    if (S > 1.6) return; // drawn enlarged = seen from far above: none
    const foot = folk ? 0 : 1, R = foot ? Q.dist * S : folk.r, come = R * R * (foot ? 1 : 0.85), stay = R * R * (foot ? 1.4 : 1), F = Q.dist * S * 3; // F = load models ahead. On foot: as far as the walk mode puts its people in (measured to the middle), so that the simple ones, half of the triangles, are not needed at all
    best.max = Q.cars;
    for (let t = 0; t < trains.length; t++) {
      const tr = trains[t], cs = tr.cars, n = cs ? Math.min(CARS, cs.length) : 0; if (!n) continue; const m = cs[n >> 1], reach = F + n * 12 * S; if (Math.abs(m.x - eye.x) > reach || Math.abs(m.y - eye.y) > reach || Math.abs(m.z - eye.z) > F) continue;
      const st = stateOf(tr.id), c = carClass(tr.cls), hl = (c.body * S) / 2; let near = false;
      for (let i = 0; i < n; i++) { const a = cs[i]; if ((a.ug ?? 0) > 0.02 && !tr.inTunnel) continue; const d = gap2(a.x, a.y, a.z, a.heading, hl * foot); if (d < F * F) near = true; if (d < (st.lvl[i] === HERO ? stay : come) && visible(a.x - eye.x, a.y - eye.y, a.z - eye.z, hl + 2)) offer(d, st, i); }
      if (near) { heroBody(false, c.name, true); if (n > 2) heroBody(false, c.name, false); }
    }
    settle(); best.max = Q.buses;
    for (let i = 0; i < buses.length; i++) {
      const b = buses[i]; if (Math.abs(b.x - eye.x) > F || Math.abs(b.y - eye.y) > F || Math.abs((b.z || 0) - eye.z) > F || b.ug > 0.02) continue; const st = stateOf(b.id), q = info(b, st), d = gap2(b.x, b.y, b.z, b.heading, 6 * S * foot);
      heroBody(true, q.id, true); if (q.artic) heroBody(true, q.id, false);
      if (d < (st.lvl[0] === HERO ? stay : come) && visible(b.x - eye.x, b.y - eye.y, b.z - eye.z, 11 * S)) offer(d, st, 0);
    }
    settle();
  }

  // ---- lamps seen from far away, and soft shadows on the ground
  const glow = spriteBatch(shared, group), blob = shadowBatch(shared, group);

  // ---- records of what is on screen, for picking: x y z cos sin halfLen halfW height
  let rec = new Float32Array(1024 * 8), recId = new Int32Array(1024 * 2), recN = 0;
  function record(x, y, z, c, s, hl, hw, h, idx, car) {
    if (recN * 8 >= rec.length) { const a = new Float32Array(rec.length * 2); a.set(rec); rec = a; const b = new Int32Array(recId.length * 2); b.set(recId); recId = b; }
    const o = recN * 8; rec[o] = x; rec[o + 1] = y; rec[o + 2] = z; rec[o + 3] = c; rec[o + 4] = s; rec[o + 5] = hl; rec[o + 6] = hw; rec[o + 7] = h; recId[recN * 2] = idx; recId[recN * 2 + 1] = car; recN++;
  }

  const VP = new THREE.Matrix4(), inv = new THREE.Matrix4(), T = new THREE.Matrix4(), eye = new THREE.Vector3(), pl = new Float64Array(20);
  const colors = new Map(), tc = new THREE.Color();
  const color = (h) => { let c = colors.get(h); if (!c) { tc.set(h || '#888888'); c = [tc.r, tc.g, tc.b]; colors.set(h, c); } return c; };
  function info(b, st) { // things about a bus that do not change
    let k = st.info; if (k && k.dest === b.dest && k.route === b.route) return k;
    const f = busModelFor(b.id, b.route), m = busModel(typeof b.model === 'string' ? b.model : b.model?.id ?? f.id), r = String(b.route ?? '').replace(/^.*_/, '');
    return (st.info = { id: m.id, artic: !!m.artic, num: b.number ?? f.number ?? 0, liv: ((b.livery ?? f.livery) === 'old' ? 1 : 0) + (b.sbs ? 2 : 0), rack: hasBikeRack(b.route) ? 32 : 0, txt: busText(r, b.dest, b.sbs), short: r.replace('+', ''), dest: b.dest, route: b.route });
  }
  function trainInfo(t, st, name, n) {
    if (st.dest !== t.dest || st.route !== t.route) { st.dest = t.dest; st.route = t.route; st.txt = t.dest ? String(t.dest).toUpperCase() : LINE_NAME[t.route]; }
    if (st.cls !== name || st.n !== n) { st.cls = name; st.n = n; st.pat = consist(name, n); st.num = carNumber(name, t.id, n); }
  }
  const visible = (x, y, z, r) => { for (let k = 0; k < 20; k += 4) if (pl[k] * x + pl[k + 1] * y + pl[k + 2] * z + pl[k + 3] < -r) return false; return true; };
  let nearLeft = 0, pxK = 1, e3, e7, e11, e15, night = 0, S = 1;
  const pxPerM = (x, y, z) => pxK / Math.max(1e-6, e3 * x + e7 * y + e11 * z + e15);
  function fill(x, y, z, c, s, sp, col, ug, d0, d1, d2, d3) { const a = tmpI; a[0] = x; a[1] = y; a[2] = z; a[3] = S; a[4] = c; a[5] = s; a[6] = sp; a[8] = col[0]; a[9] = col[1]; a[10] = col[2]; a[11] = ug; a[12] = d0; a[13] = d1; a[14] = d2; a[15] = d3; }
  // draws the vehicle filled in above at its level; while fading, the old level fills the holes of the new one (flags: +16 = the other half, fraction = share)
  function emit(st, i, body, hero, fl, e0, e1, e2, e3x) {
    tmpE[0] = e0; tmpE[1] = e1; tmpE[2] = e2; tmpE[3] = e3x;
    const f = st.fade[i], part = f < 1 ? clamp(f, 0.02, 0.98) : 0;
    one(st.lvl[i], body, hero, fl + part); if (part) one(st.prv[i], body, hero, fl + 16 + part);
  }
  function one(l, body, hero, fl) {
    tmpI[7] = fl; if (l === HERO) { if (hero) { hero.add(tmpI, tmpE); stats.hero++; return; } l = NEAR; }
    body.get(l === NEAR ? 0 : 1, tmpI[11] > 0.02).add(tmpI);
  }

  // on foot the walk mode puts its own people on the seats of close vehicles; the simple ones are left out then (flag 128)
  let folk = null, clock = '', clockAt = -1e9;
  function aboard(st, i, hero, key, driver, bus) {
    const a = tmpI; tmpE[4] = tmpE[5] = tmpE[6] = tmpE[7] = 0; if (!folk || !hero || st.lvl[i] !== HERO || st.fade[i] < 1 || S > 1.01 || a[0] * a[0] + a[1] * a[1] > folk.r * folk.r || Math.abs(a[2]) > 7) return 0;
    const j = i * 2 + (bus === 2 ? 2 : 0); if (st.sit[j] < 0) { let p = 0, q = 0; hero.folk.forEach((f, k) => { if (f[6] ? driver : taken(key, k)) { if (k < 24) p += 2 ** k; else if (k < 48) q += 2 ** (k - 24); } }); st.sit[j] = p; st.sit[j + 1] = q; } tmpE[4] = st.sit[j]; tmpE[5] = st.sit[j + 1]; // for what the windows mirror
    folk.fill(key, hero.folk, a[0] + eye.x, a[1] + eye.y, a[2] + eye.z, a[4], a[5], a[6], driver); return 128;
  }
  // the signs inside a bus: the next stop and the one after it (or the time), and whether somebody has rung
  function inSign(b) { const t = performance.now(); if (t - clockAt > 5000) { clockAt = t; clock = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }); } tmpE[6] = text.get(b.next || clock, true); tmpE[7] = (b.bell ? 1 : 0) + 2 * (b.then ? text.get(b.then, true) : 0); }
  function drawTrain(t, ti) {
    const cars = t.cars, n = cars ? Math.min(CARS, cars.length) : 0; if (!n) return;
    // whole train first
    const f = cars[0], l = cars[n - 1], cl = carClass(t.cls), span = Math.hypot(f.x - l.x, f.y - l.y) / 2 + cl.len * S, mid = cars[n >> 1];
    if (!visible(mid.x - eye.x, mid.y - eye.y, mid.z - eye.z, span * 2.2)) return;
    const k = trainBodies(t.cls); if (!k) return;
    const st = stateOf(t.id); trainInfo(t, st, cl.name, n); ease(st, t.doors, t.speed, f.x, f.y, f.heading, f.heading);
    const pat = st.pat, col = color(t.color), layer = routeLayer(t.route), hi = (highlight !== null && t.id === highlight ? 4 : 0) + (t.inTunnel ? (t.inStation ? 72 : 8) : 0), r = k.r * S, lampsOn = t.headlightsOn !== false;
    for (let i = 0; i < n; i++) {
      const a = cars[i], x = a.x - eye.x, y = a.y - eye.y, z = a.z - eye.z; if (!visible(x, y, z, r)) continue;
      const p = pat[i], ug = t.inTunnel ? 0 : a.ug ?? (t.state === 'underground' ? 1 : 0), ppm = pxPerM(x, y, z), px = ppm * cl.body * S;
      let c = Math.cos(a.heading), s = Math.sin(a.heading), sp = Math.sin(a.pitch || 0); const first = i === 0, last = i === n - 1;
      const hero = st.pick[i] === frame || st.lvl[i] === HERO || (st.fade[i] < 1 && st.prv[i] === HERO) ? heroBody(false, cl.name, p.cab) : null;
      let want = FAR; if (hero && st.pick[i] === frame) want = HERO; else if (px > nearPx * (st.lvl[i] >= NEAR ? 0.86 : 1) && nearLeft > 0) { want = NEAR; nearLeft--; }
      level(st, i, want); const close = st.lvl[i] > FAR || st.fade[i] < 1;
      record(x, y, z, c, s, (cl.body / 2) * S, (cl.w / 2) * S, cl.h * S, ti, i); stats.cars++;
      if (first && lampsOn) lamps(x, y, z, c, s, cl.body / 2, 1.42, 0.85, ug, ppm, 0, t.inTunnel); if (last) lamps(x, y, z, -c, -s, cl.body / 2, 1.6, 0.85, ug, ppm, 1, t.inTunnel);
      if (ug < 0.5 && px > 12) blob.add(x, y, z, c, s, cl.body * S, cl.w * S, 0.55 * (1 - ug));
      if (p.flip) { c = -c; s = -s; sp = -sp; }
      fill(x, y, z, c, s, sp, col, ug, layer, close ? text.get(st.txt) : 0, close ? st.num + i : 0, 0);
      const right = (t.doorSide !== 'L') === !p.flip, m = p.flip ? -st.d : st.d;
      emit(st, i, p.cab ? k.A : k.B, hero, hi + (first && lampsOn ? 1 : 0) + (last ? 2 : 0) + aboard(st, i, hero, `${t.id}/${i}`, first, 0), right ? st.open : 0, right ? 0 : st.open, (m / RW) % 6.2831853, m % 1200);
    }
  }
  function drawBus(b, bi) {
    const x = b.x - eye.x, y = b.y - eye.y, z = (b.z || 0) - eye.z; if (!visible(x, y, z, 11 * S)) return;
    const st = stateOf(b.id), q = info(b, st), k = busBody(q.id); if (!k) return;
    ease(st, b.doors, b.speed, b.x, b.y, b.heading, b.headingRear ?? b.heading);
    const c = Math.cos(b.heading), s = Math.sin(b.heading), ppm = pxPerM(x, y, z), px = ppm * k.m.len * S, ug = b.ug || 0, col = color(b.color);
    const use = st.pick[0] === frame || st.lvl[0] === HERO || (st.fade[0] < 1 && st.prv[0] === HERO), hero = use ? heroBody(true, q.id, true) : null, heroR = use && k.artic ? heroBody(true, q.id, false) : null;
    let want = FAR; if (hero && (heroR || !k.artic) && st.pick[0] === frame) want = HERO; else if (px > nearPx * (st.lvl[0] >= NEAR ? 0.6 : 0.7) && nearLeft > 0) { want = NEAR; nearLeft--; }
    level(st, 0, want); const close = st.lvl[0] > FAR || st.fade[0] < 1, t0 = close ? text.get(q.short) : 0, t1 = close ? text.get(q.txt) : 0;
    const fl = (highlight !== null && b.id === highlight ? 4 : 0) + (b.headlightsOn === false ? 0 : 1) + q.rack, ang = (st.d / RB) % 6.2831853, run = st.d % 1200; stats.buses++;
    record(x, y, z, c, s, k.half * S, 1.3 * S, 3.2 * S, -1 - bi, 0);
    lamps(x, y, z, c, s, k.half, 0.8, 0.9, ug, ppm, 0, false);
    fill(x, y, z, c, s, b.pitch || 0, col, ug, t0, t1, q.num, q.liv); const guests = aboard(st, 0, hero, `${b.id}/f`, true, 1); if (guests) inSign(b); emit(st, 0, k.front[q.liv], hero, fl + (k.artic ? 0 : 2) + guests, st.open, st.steer, ang, run);
    if (k.artic) {
      const h2 = b.heading - st.bend, c2 = Math.cos(h2), s2 = Math.sin(h2), xj = x + c * k.j * S, yj = y + s * k.j * S, lr = k.half + k.j;
      fill(xj, yj, z, c2, s2, 0, col, ug, t0, t1, q.num, q.liv); const more = aboard(st, 0, heroR, `${b.id}/r`, false, 2); if (more) inSign(b); emit(st, 0, k.rear[q.liv], heroR, fl + 2 + more, st.open, st.bend, ang, run);
      lamps(xj, yj, z, -c2, -s2, lr, 1.2, 1.0, ug, ppm, 1, false);
      if (px > 12) { const fr = k.half - k.j; blob.add(x + c * (k.half - fr / 2) * S, y + s * (k.half - fr / 2) * S, z, c, s, fr * S, 2.6 * S, 0.7); blob.add(xj - c2 * lr * 0.5 * S, yj - s2 * lr * 0.5 * S, z, c2, s2, lr * S, 2.6 * S, 0.7); }
    } else { lamps(x, y, z, -c, -s, k.half, 1.2, 1.0, ug, ppm, 1, false); if (px > 12) blob.add(x, y, z, c, s, k.m.len * S, 2.6 * S, 0.7); }
  }
  // (c, s) points the way the lamp shines
  function lamps(x, y, z, c, s, half, h, side, ug, ppm, red, tunnel) {
    const dark = tunnel ? 1 : Math.max(night, ug * 0.8 * (env.ghost < 0.5 ? 0 : 1)) * (ug > 0.5 ? clamp(ppm * 1.6 - 0.15, 0, 1) : 1); if (dark < 0.12) return;
    const lx = x + c * (half + 0.1) * S, ly = y + s * (half + 0.1) * S, lz = z + h * S, d = -(lx * c + ly * s) / (Math.hypot(lx, ly, lz) || 1);
    if (d < 0.05) return; const far = ug > 0.5 ? Math.hypot(lx, ly, lz) : 0; if (far > 300 && -lz / far < 0.2) return; const a = dark * Math.min(1, d * 2.2) * (red ? 0.55 : 0.8), size = Math.max((red ? 0.42 : 0.75) * S, (red ? 2.2 : 3.2) / ppm);
    if (ppm * side * S > 3) { const qx = s * side * S, qy = c * side * S; glow.add(lx - qx, ly + qy, lz, size, a, red, ug); glow.add(lx + qx, ly - qy, lz, size, a, red, ug); } else glow.add(lx, ly, lz, size * 1.15, a, red, ug);
  }

  /** What throws shadows on foot: add(x, y, z, cos, sin, slope, half length, half width, belly, roof, how far down its shoulders are round, both axles) for every car of a train and every bus within r of the eye. */
  group.userData.hulls = (e, r, add) => {
    if (S > 1.01) return; const near = (x, y) => (x - e.x) ** 2 + (y - e.y) ** 2 < r * r;
    for (const t of trains) { if (t.inTunnel || !t.cars) continue; const cl = carClass(t.cls), hl = cl.body / 2; for (const a of t.cars) if (near(a.x, a.y) && !((a.ug ?? (t.state === 'underground' ? 1 : 0)) > 0.02)) add(a.x, a.y, a.z, Math.cos(a.heading), Math.sin(a.heading), Math.sin(a.pitch || 0), hl, cl.w / 2, 0.9, cl.h, 0.8, hl * 0.7, -hl * 0.7); }
    for (const b of buses) { if (!near(b.x, b.y) || b.ug > 0.02) continue; const st = stateOf(b.id), k = busBody(info(b, st).id); if (!k) continue; const c = Math.cos(b.heading), s = Math.sin(b.heading), z = b.z || 0, q = k.s, w = q.w / 2, L = k.m.len / 2;
      if (!k.artic) { add(b.x, b.y, z, c, s, 0, L, w, q.skirt, q.h, 0.45, L - q.axles[0], L - q.axles[1]); continue; }
      const f = (k.half - k.j) / 2, h2 = b.heading - st.bend, c2 = Math.cos(h2), s2 = Math.sin(h2), l = (k.half + k.j) / 2, m = k.half - f; add(b.x + c * m, b.y + s * m, z, c, s, 0, f, w, q.skirt, q.h, 0.45, f - 2.25, f - 8.75); add(b.x + c * k.j - c2 * l, b.y + s * k.j - s2 * l, z, c2, s2, 0, l, w, q.skirt, q.h, 0.45, 3 - l, 3 - l); }
  };

  function update(ctx) {
    renderer = ctx.renderer ?? renderer;
    const t0 = performance.now(), on = ctx.zoom >= MIN_ZOOM; group.visible = on; recN = 0; if (!warm) warmUp();
    // unfinished work: one step per frame, more only while there is time. A step that returns true wants to be tried again.
    if (!can.hero || !can.bake || !can.near || !can.ghost) poll();
    for (let n = jobs.length; n > 0; n--) { const j = jobs.shift(); if (j() === true) { jobs.unshift(j); break; } if (performance.now() - t0 > 2.5) break; }
    const tj = performance.now(); stats.jobs = tj - t0; stats.cars = stats.buses = stats.hero = 0; if (!on) { stats.cpu = 0; return; }
    frame++; dt = clamp(ctx.dt || 0, 0, 0.25); if (frame % 300 === 0) { prune(); forget(); }
    S = vehicleScale(ctx.zoom); night = (ctx.env ?? env).night; setEnv(shared, ctx.env ?? env);
    eye.copy(ctx.eye); T.makeTranslation(eye.x, eye.y, eye.z); VP.multiplyMatrices(ctx.camera.projectionMatrix, T); inv.copy(VP).invert(); shared.uVP.value.copy(VP); shared.uEye.value.set(0, 0, 0); shared.uPlane.value = env.ghostOpen ? 0 : 0.5 - eye.z;
    const m = VP.elements, cv = renderer.domElement; W = cv.width; e3 = m[3]; e7 = m[7]; e11 = m[11]; e15 = m[15]; pxK = Math.hypot(m[0], m[4], m[8]) * W / 2;
    for (let k = 0; k < 5; k++) { // left right bottom top near
      const s = k & 1 ? -1 : 1, r = k < 2 ? 0 : k < 4 ? 1 : 2, a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r], l = Math.hypot(a, b, c) || 1;
      pl[k * 4] = a / l; pl[k * 4 + 1] = b / l; pl[k * 4 + 2] = c / l; pl[k * 4 + 3] = d / l;
    }
    text.begin(); nearLeft = Q.cap; glow.begin(night); blob.begin(night);
    chooseHeroes();
    for (let i = 0; i < trains.length; i++) drawTrain(trains[i], i);
    for (let i = 0; i < buses.length; i++) drawBus(buses[i], i);
    stats.near = Q.cap - nearLeft; if (nearLeft <= 0) nearPx *= 1.08; else if (nearPx > Q.near && nearLeft > Q.cap * 0.3) nearPx = Math.max(Q.near, nearPx * 0.97);
    let tris = 0, far = 0; for (let i = 0; i < buckets.length; i++) { const b = buckets[i].b; for (let k = 0; k < 4; k++) { const q = b[k]; if (!q) continue; const n = q.flush(); tris += n * q.tris; if (k & 1) far += n; } }
    for (let i = 0; i < heroList.length; i++) { const h = heroList[i].body, one = h.tris; tris += h.flush() * one; h.simple = false; }
    glow.flush(); blob.flush(); stats.far = far; stats.tris = tris; stats.cpu = performance.now() - tj;
  }

  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  function pick(nx, ny, tol = 8) { // tol = extra reach in pixels
    v0.set(nx, ny, -0.98).applyMatrix4(inv); v1.set(nx, ny, 0.5).applyMatrix4(inv).sub(v0).normalize();
    let best = null, bt = Infinity;
    for (let i = 0; i < recN; i++) {
      const o = i * 8, cx = rec[o], cy = rec[o + 1], cz = rec[o + 2], c = rec[o + 3], s = rec[o + 4], pad = tol / pxPerM(cx, cy, cz);
      const hl = rec[o + 5] + pad, hw = rec[o + 6] + pad, h = rec[o + 7];
      const px = v0.x - cx, py = v0.y - cy, ox = px * c + py * s, oy = -px * s + py * c, oz = v0.z - cz, dx = v1.x * c + v1.y * s, dy = -v1.x * s + v1.y * c, dz = v1.z;
      let a = -Infinity, b = Infinity, q, w;
      q = (-hl - ox) / dx; w = (hl - ox) / dx; a = Math.max(a, Math.min(q, w)); b = Math.min(b, Math.max(q, w));
      q = (-hw - oy) / dy; w = (hw - oy) / dy; a = Math.max(a, Math.min(q, w)); b = Math.min(b, Math.max(q, w));
      q = (-pad - oz) / dz; w = (h + pad - oz) / dz; a = Math.max(a, Math.min(q, w)); b = Math.min(b, Math.max(q, w));
      if (b < Math.max(a, 0)) continue;
      // among overlapping boxes prefer the one whose middle is closest to the pointer
      const near = (ox + dx * a) ** 2 * 0.0 + Math.abs(oy + dy * ((a + b) / 2)) + a; if (near < bt) { bt = near; best = i; }
    }
    if (best === null) return null;
    const id = recId[best * 2]; return id < 0 ? { kind: 'bus', id: buses[-1 - id]?.id, carIndex: 0 } : { kind: 'train', id: trains[id]?.id, carIndex: recId[best * 2 + 1] };
  }
  return {
    /** folk: { r, fill(key, places, x, y, z, cos, sin, sinPitch, driver) } or null */ setFolk(f) { folk = f; },
    group, update, pick, stats,
    setTrains(l) { trains = l ?? []; }, setBuses(l) { buses = l ?? []; }, setHighlight(id) { highlight = id ?? null; },
    setQuality(q) { const n = QUALITY[q]; if (n) { Q = { ...n, tex: Q.tex, text: Q.text, lite: Q.lite }; nearPx = Q.near; } },
  };
}

// ---- small helper batches (8 floats per item)
function quadBatch(group, shader, order, extra) {
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...shader, ...extra }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; group.add(mesh);
  const o = { arr: null, cap: 0, n: 0, mat, grow(cap) { const old = o.arr; o.arr = new Float32Array(cap * 8); if (old) { o.arr.set(old); geo.dispose(); } o.cap = cap; o.ib = new THREE.InstancedInterleavedBuffer(o.arr, 8, 1).setUsage(THREE.DynamicDrawUsage); steady(o.ib); geo.setAttribute('a', new THREE.InterleavedBufferAttribute(o.ib, 4, 0)); geo.setAttribute('b', new THREE.InterleavedBufferAttribute(o.ib, 4, 4)); },
    slot() { if (o.n === o.cap) o.grow(o.cap * 2); return o.n++ * 8; }, flush() { mesh.visible = o.n > 0; geo.instanceCount = o.n; if (o.n) touch(o.ib, o.n * 8); } };
  o.grow(256); return o;
}
function spriteBatch(shared, group) {
  const q = quadBatch(group, {
    uniforms: { uVP: shared.uVP, uPlane: shared.uPlane },
    vertexShader: `attribute vec4 a, b; uniform mat4 uVP; uniform float uPlane; varying vec2 u; varying vec4 c;
      void main() { u = position.xy; c = b; vec3 f = normalize(-a.xyz), r = normalize(cross(vec3(0.0, 0.0, 1.0), f) + vec3(1e-5, 0.0, 0.0)), t = cross(f, r); vec3 p = a.xyz + f * a.w * 0.6 + (r * u.x + t * u.y) * a.w * 1.5;
        /*hill:level*/gl_Position = uVP * vec4(p, 1.0); if (b.z > 0.02) { if (uPlane < -1.0 && p.z < uPlane) { vec4 g = uVP * vec4(p * (uPlane / p.z), 1.0); gl_Position.z = (g.z / g.w - 1e-5) * gl_Position.w; } else gl_Position.z = (gl_Position.z / gl_Position.w * 0.02 - 0.972) * gl_Position.w; } }`,
    fragmentShader: `varying vec2 u; varying vec4 c; void main() { float d = length(u); if (d > 1.0) discard; float k = pow(1.0 - d, 2.4) + 0.9 * smoothstep(0.30, 0.10, d); vec3 l = c.y > 0.5 ? vec3(1.0, 0.07, 0.04) : vec3(1.0, 0.93, 0.78); gl_FragColor = vec4(l * k * c.x, 1.0); }`,
  }, 8, { blending: THREE.AdditiveBlending });
  q.begin = () => { q.n = 0; };
  q.add = (x, y, z, size, alpha, red, ug) => { const o = q.slot(), a = q.arr; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = size; a[o + 4] = alpha; a[o + 5] = red; a[o + 6] = ug; };
  return q;
}
export function shadowBatch(shared, group) { // what lies dark under a train or a bus
  const u = { uVP: shared.uVP, uMap: { value: shadowTexture() }, uDark: { value: 0.5 } };
  const q = quadBatch(group, {
    uniforms: u,
    vertexShader: `attribute vec4 a, b; uniform mat4 uVP; varying vec2 u; varying float k;
      #ifdef WALK
        uniform vec3 uEyeW; varying vec3 vWpos; flat varying vec2 vH;
      #endif
      void main() { u = position.xy * 0.5 + 0.5; k = b.w; vec2 p = position.xy * vec2(a.w * 0.56, b.z * 0.88);
        #ifdef WALK
          vH = vec2(a.w, b.z) * 0.5; p = position.xy * (vH + 1.4); u = p; vWpos = uEyeW + a.xyz + vec3(b.x * p.x - b.y * p.y, b.y * p.x + b.x * p.y, 0.04);
        #endif
        /*hill:drape*/gl_Position = uVP * vec4(a.xyz + vec3(b.x * p.x - b.y * p.y, b.y * p.x + b.x * p.y, 0.04), 1.0); }`,
    fragmentShader: `uniform sampler2D uMap;
      #ifdef WALK
        flat varying vec2 vH;
      #else
        uniform float uDark;
      #endif
      varying vec2 u; varying float k;
      /*WALK*/
      void main() {
        #ifdef WALK // under the belly hardly any light arrives, beside the skirt half the sky is missing; the sun has shadows of its own
          vec2 q = abs(u) - vH + 0.08; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), o = d < 0.0 ? mix(0.55, 0.94, smoothstep(0.0, -0.5, d)) : 0.55 * exp(-d * 2.6) * smoothstep(1.4, 0.9, d) * mix(1.0, 0.35, sunVis(vWpos, vec3(0.0, 0.0, 1.0)) * step(0.02, uSunE.r));
          gl_FragColor = vec4(0.0, 0.0, 0.0, o * min(1.0, k * 1.5)); return;
        #endif
        gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(uMap, u).a * k * uDark); }`,
  }, 1);
  q.begin = (night) => { q.n = 0; u.uDark.value = 0.75 - 0.3 * night; };
  q.add = (x, y, z, c, s, len, wid, alpha) => { const o = q.slot(), a = q.arr; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = len; a[o + 4] = c; a[o + 5] = s; a[o + 6] = wid; a[o + 7] = alpha; };
  return q;
}
