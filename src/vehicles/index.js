// All trains and buses on the map: instanced, culled by hand, two levels of detail, a see-through pass for tunnels.
import * as THREE from 'three';
import { sharedUniforms, setEnv, classUniforms, vehicleMaterial } from './material.js';
import { bulletTexture, TextAtlas, routeLayer, LINE_NAME } from './signs.js';
import { buildCar, trainLook } from './trains.js';
import { buildBus, busLook, articJoint, busShape } from './buses.js';
import { bakeTrain, bakeBus, farTrain, farBus } from './far.js';
import { CAR_CLASSES, carClass, consist, busModel, busModelFor, hash } from './fleet.js';
import { shadowTexture, carNumber, busText } from './showcase.js';
import { heroTrain, heroBus, HERO_ATTR, Motion } from './hero.js';

export { createShowcase } from './showcase.js';
export * from './fleet.js';

// 1 = true size. Multiply car spacing by this too (distance between car centres = CAR_CLASSES[cls].len * vehicleScale(zoom)).
export function vehicleScale(zoom) {
  const t = Math.max(0, Math.min(1, (zoom - 13) / 3.5)), s = t * t * (3 - 2 * t);
  return 3 - 2 * s;
}
export const MIN_ZOOM = 12.8;

const ATTR = ['iA', 'iB', 'iC', 'iD'], BASE = ['position', 'normal', 'aCol', 'aUv'];
class Bucket { // one draw call
  constructor(geo, mat, group, order) {
    this.n = 0; this.cap = 0; this.max = 0;
    this.geo = new THREE.InstancedBufferGeometry(); this.geo.index = geo.index; for (const k of BASE) this.geo.setAttribute(k, geo.attributes[k]);
    this.tris = geo.index.count / 3;
    this.grow(16);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false; group.add(this.mesh);
  }
  grow(cap) {
    const old = this.arr; this.arr = new Float32Array(cap * 16); if (old) this.arr.set(old); this.cap = cap;
    const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.arr, 16, 1); ib.setUsage(THREE.DynamicDrawUsage);
    if (old) this.geo.dispose(); // free the old GPU buffers (shared ones are uploaded again)
    ATTR.forEach((k, i) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
  }
  slot() { if (this.n === this.cap) this.grow(this.cap * 2); return this.n++ * 16; }
  flush() {
    const n = this.n; this.mesh.visible = n > 0; this.geo.instanceCount = n; this.n = 0; this.max = n;
    if (n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * 16); this.ib.needsUpdate = true; }
    return n;
  }
}
// near + far version of one body, each also as see-through copy
class Body {
  constructor(near, far, uniforms, group) { this.g = [near, far]; this.u = uniforms; this.group = group; this.b = [null, null, null, null]; }
  get(lod, ghost) { const k = lod + (ghost ? 2 : 0); return this.b[k] ?? (this.b[k] = new Bucket(this.g[lod], this.mat(ghost), this.group, ghost ? 6 : 2)); }
  mat(ghost) { const k = ghost ? 'mg' : 'mn'; return this[k] ?? (this[k] = vehicleMaterial(this.u, ghost ? 'ghost' : 'normal')); }
}
// close-up model: solid pass + glass pass sharing one instance buffer (20 floats)
class HeroBody {
  constructor(h, group) {
    this.n = 0; this.cap = 16; this.arr = new Float32Array(16 * 20); this.tris = h.tris; const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.arr, 20, 1); ib.setUsage(THREE.DynamicDrawUsage);
    this.mesh = h.geo.map((g, i) => { HERO_ATTR.forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4))); const m = new THREE.Mesh(g, h.mat[i]); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = i ? 5 : 2; group.add(m); return m; });
  }
  add(src, o, e0, e1, e2, e3) { if (this.n === this.cap) return; const a = this.arr, k = this.n++ * 20; for (let i = 0; i < 16; i++) a[k + i] = src[o + i]; a[k + 16] = e0; a[k + 17] = e1; a[k + 18] = e2; a[k + 19] = e3; }
  flush() { const n = this.n; this.n = 0; for (const m of this.mesh) { m.visible = n > 0; m.geometry.instanceCount = n; } if (n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * 20); this.ib.needsUpdate = true; } return n; }
}
// hero: how many cars / buses at most get the close-up model, and within which distance (m)
const QUALITY = { high: { near: 230, cap: 150, tex: 1024, text: 192, cars: 12, buses: 6, dist: 60 }, medium: { near: 280, cap: 90, tex: 1024, text: 128, cars: 8, buses: 4, dist: 50 }, low: { near: 360, cap: 45, tex: 512, text: 96, cars: 4, buses: 3, dist: 35, lite: true } };

export function createVehicles({ map, env, quality = 'high' } = {}) {
  let Q = QUALITY[quality] ?? QUALITY.high;
  const group = new THREE.Group(); group.name = 'vehicles'; group.matrixAutoUpdate = false;
  const text = new TextAtlas(Q.text), shared = sharedUniforms(text.texture, bulletTexture());
  const classes = new Map(), busBodies = new Map(), buckets = [];
  let trains = [], buses = [], highlight = null, builds = 0, nearPx = Q.near, renderer = null, W = 1;
  const stats = { cars: 0, buses: 0, near: 0, far: 0, hero: 0, tris: 0, cpu: 0 };

  // ---- close-up models: chosen by distance to the eye before anything is drawn
  const heroes = new Map(), motion = new Motion(), chosen = new Set(), candT = [], candB = [], tmpI = new Float32Array(16), RW = 0.43, RB = 0.485;
  function heroBody(key, make) {
    const h = heroes.get(key); if (h) return h;
    if (builds-- <= 0) return null;
    const b = new HeroBody(make(), group); heroes.set(key, b); return b;
  }
  const gap2 = (x, y, z, c, s, hl) => { const dx = eye.x - x, dy = eye.y - y, dz = eye.z - z, u = Math.max(0, Math.abs(dx * c + dy * s) - hl), v = -dx * s + dy * c; return u * u + v * v + dz * dz; };
  function chooseHeroes() {
    chosen.clear(); candT.length = candB.length = 0; const R = Q.dist * S, R2 = R * R;
    if (S > 1.6) return; // vehicles are drawn enlarged: seen from far above
    trains.forEach((t, ti) => { const cs = t.cars, n = cs?.length; if (!n) return; const m = cs[n >> 1], reach = R + n * 14 * S; if (Math.abs(m.x - eye.x) > reach || Math.abs(m.y - eye.y) > reach) return;
      const hl = carClass(t.cls).body * S / 2; for (let i = 0; i < n; i++) { const a = cs[i]; if ((a.ug ?? 0) > 0.02 && !t.inTunnel) continue; const d = gap2(a.x, a.y, a.z, Math.cos(a.heading), Math.sin(a.heading), hl); if (d < R2 && visible(a.x - eye.x, a.y - eye.y, a.z - eye.z, hl + 2)) candT.push([d, ti * 32 + i]); } });
    buses.forEach((b, i) => { if (Math.abs(b.x - eye.x) > R + 12 || Math.abs(b.y - eye.y) > R + 12) return; const d = gap2(b.x, b.y, b.z, Math.cos(b.heading), Math.sin(b.heading), 6 * S); if (d < R2 && !(b.ug > 0.02) && visible(b.x - eye.x, b.y - eye.y, b.z - eye.z, 11 * S)) candB.push([d, -1 - i]); });
    candT.sort((p, q) => p[0] - q[0]); candB.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < Math.min(Q.cars, candT.length); i++) chosen.add(candT[i][1]); for (let i = 0; i < Math.min(Q.buses, candB.length); i++) chosen.add(candB[i][1]);
  }

  // ---- models are built the first time they are needed, at most one kind per frame
  function trainBodies(cls) {
    const c = carClass(cls); let k = classes.get(c.name); if (k) return k;
    if (builds-- <= 0) return null;
    const look = trainLook(c.name), a = buildCar(c.name, true).geometry(), b = buildCar(c.name, false).geometry(), u = classUniforms(shared, look);
    u.uBaked.value = bakeTrain(renderer, shared, look, c, a, b, Q.tex);
    k = { c, A: new Body(a, farTrain(c, true), u, group), B: new Body(b, farTrain(c, false), u, group), r: c.body / 2 + 0.6 };
    classes.set(c.name, k); buckets.push(k.A, k.B); return k;
  }
  function busBody(id) {
    let k = busBodies.get(id); if (k) return k;
    if (builds-- <= 0) return null;
    const m = busModel(id), s = busShape(id), look = busLook(id), j = articJoint(id), half = m.len / 2;
    const part = (p, x0, x1, xoff) => {
      const g = buildBus(id, p).geometry(), u = classUniforms(shared, { ...look, xoff }); u.uBaked.value = bakeBus(renderer, shared, { ...look, xoff }, s, g, x0, x1, Q.tex);
      const out = [0, 1, 2, 3].map((l) => new Body(g, farBus({ ...s, lean: p === 'rear' ? 0 : s.lean }, x0, x1, l), u, group)); // far body per paint scheme
      buckets.push(...out); return out;
    };
    k = { m, j, half, front: part('front', j === null ? -half : j - 0.1, half, 0), rear: j === null ? null : part('rear', -half - j, 0.1, j), r: half + 1 };
    busBodies.set(id, k); return k;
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
  const colors = new Map(), numbers = new Map(), busInfo = new Map(), tc = new THREE.Color();
  const color = (h) => { let c = colors.get(h); if (!c) { tc.set(h || '#888888'); c = [tc.r, tc.g, tc.b]; colors.set(h, c); } return c; };
  const number = (t, i, n) => { let v = numbers.get(t.id); if (v === undefined) { if (numbers.size > 3000) numbers.clear(); v = carNumber(t.cls, t.id, n); numbers.set(t.id, v); } return v + i; };
  function info(b) { // things about a bus that do not change
    let k = busInfo.get(b.id);
    if (k && k.dest === b.dest && k.route === b.route) return k;
    const f = busModelFor(b.id, b.route), id = typeof b.model === 'string' ? b.model : b.model?.id ?? f.id;
    const r = String(b.route ?? '').replace(/^.*_/, '');
    k = { id: busModel(id).id, num: b.number ?? f.number ?? 0, liv: ((b.livery ?? f.livery) === 'old' ? 1 : 0) + (b.sbs ? 2 : 0), txt: busText(r, b.dest, b.sbs), short: r.replace('+', ''), dest: b.dest, route: b.route };
    if (busInfo.size > 8000) busInfo.clear(); busInfo.set(b.id, k); return k;
  }
  const visible = (x, y, z, r) => { for (let k = 0; k < 20; k += 4) if (pl[k] * x + pl[k + 1] * y + pl[k + 2] * z + pl[k + 3] < -r) return false; return true; };
  let nearLeft = 0, pxK = 1, e3, e7, e11, e15, night = 0, S = 1;
  const pxPerM = (x, y, z) => pxK / Math.max(1e-6, e3 * x + e7 * y + e11 * z + e15);

  function put(bucket, x, y, z, c, s, sp, flags, col, ug, d0, d1, d2, d3) {
    const o = bucket.slot(), a = bucket.arr;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = S; a[o + 4] = c; a[o + 5] = s; a[o + 6] = sp; a[o + 7] = flags;
    a[o + 8] = col[0]; a[o + 9] = col[1]; a[o + 10] = col[2]; a[o + 11] = ug; a[o + 12] = d0; a[o + 13] = d1; a[o + 14] = d2; a[o + 15] = d3;
  }
  function fillI(x, y, z, c, s, sp, flags, col, ug, d0, d1, d2, d3) { const a = tmpI; a[0] = x; a[1] = y; a[2] = z; a[3] = S; a[4] = c; a[5] = s; a[6] = sp; a[7] = flags; a[8] = col[0]; a[9] = col[1]; a[10] = col[2]; a[11] = ug; a[12] = d0; a[13] = d1; a[14] = d2; a[15] = d3; }
  function drawTrain(t, ti) {
    const cars = t.cars, n = cars?.length; if (!n) return;
    // whole train first
    const f = cars[0], l = cars[n - 1], k0 = carClass(t.cls), rad = k0.len * S;
    const span = Math.hypot(f.x - l.x, f.y - l.y) / 2 + rad, mid = cars[n >> 1];
    if (!visible(mid.x - eye.x, mid.y - eye.y, mid.z - eye.z, span * 2.2)) return;
    const k = trainBodies(t.cls); if (!k) return;
    const pat = consist(k.c.name, n), col = color(t.color), layer = routeLayer(t.route), hi = highlight !== null && t.id === highlight ? 4 : 0, r = k.r * S;
    for (let i = 0; i < n; i++) {
      const a = cars[i], x = a.x - eye.x, y = a.y - eye.y, z = a.z - eye.z; if (!visible(x, y, z, r)) continue;
      const p = pat[i], ug = t.inTunnel ? 0 : a.ug ?? (t.state === 'underground' ? 1 : 0), ppm = pxPerM(x, y, z), px = ppm * k.c.body * S;
      let c = Math.cos(a.heading), s = Math.sin(a.heading), sp = Math.sin(a.pitch || 0);
      const lod = px > nearPx && nearLeft > 0 ? 0 : 1; if (!lod) nearLeft--;
      record(x, y, z, c, s, (k.c.body / 2) * S, (k.c.w / 2) * S, k.c.h * S, ti, i); stats.cars++;
      let fl = hi + (t.inTunnel ? 8 : 0); const first = i === 0, last = i === n - 1;
      if (first && t.headlightsOn !== false) fl += 1; if (last) fl += 2;
      if (first && t.headlightsOn !== false) lamps(x, y, z, c, s, k.c.body / 2, 1.42, 0.85, ug, ppm, 0, t.inTunnel); if (last) lamps(x, y, z, -c, -s, k.c.body / 2, 1.6, 0.85, ug, ppm, 1, t.inTunnel);
      if (ug < 0.5 && px > 12) blob.add(x, y, z, c, s, k.c.body * S, k.c.w * S, 0.55 * (1 - ug));
      if (p.flip) { c = -c; s = -s; sp = -sp; }
      const hero = chosen.has(ti * 32 + i) ? heroBody(k.c.name + (p.cab ? 'A' : 'B'), () => heroTrain(shared, k.c.name, p.cab, Q.lite)) : null;
      if (hero) {
        const f = p.flip ? -1 : 1, dist = motion.get(t.id, t.speed, cars[0].x, cars[0].y, Math.cos(cars[0].heading), Math.sin(cars[0].heading), S), open = Math.max(0, Math.min(1, t.doors || 0)), right = (t.doorSide !== 'L') === !p.flip;
        fillI(x, y, z, c, s, sp, fl, col, 0, layer, text.get(t.dest ? String(t.dest).toUpperCase() : LINE_NAME[t.route]), number(t, i, n), 0); hero.add(tmpI, 0, right ? open : 0, right ? 0 : open, f * ((dist / RW) % 6.2831853), f * dist % 1200); if (!lod) nearLeft++; stats.hero++; continue;
      }
      const txt = lod ? 0 : text.get(t.dest ? String(t.dest).toUpperCase() : LINE_NAME[t.route]);
      put((p.cab ? k.A : k.B).get(lod, ug > 0.02), x, y, z, c, s, sp, fl, col, ug, layer, txt, lod ? 0 : number(t, i, n), 0);
    }
  }
  function drawBus(b, bi) {
    const x = b.x - eye.x, y = b.y - eye.y, z = b.z - eye.z; if (!visible(x, y, z, 11 * S)) return;
    const q = info(b), k = busBody(q.id); if (!k) return;
    const c = Math.cos(b.heading), s = Math.sin(b.heading), ppm = pxPerM(x, y, z), px = ppm * k.m.len * S, lod = px > nearPx * 0.7 && nearLeft > 0 ? 0 : 1; if (!lod) nearLeft--;
    const fl = (highlight !== null && b.id === highlight ? 4 : 0) + (b.headlightsOn === false ? 0 : 1), col = color(b.color), ug = b.ug || 0;
    const t0 = lod ? 0 : text.get(q.short), t1 = lod ? 0 : text.get(q.txt); stats.buses++;
    record(x, y, z, c, s, k.half * S, 1.3 * S, 3.2 * S, -1 - bi, 0);
    lamps(x, y, z, c, s, k.half, 0.8, 0.9, ug, ppm, 0);
    const hero = chosen.has(-1 - bi) ? heroBody(q.id + 'F', () => heroBus(shared, q.id, 'front', Q.lite)) : null, heroR = hero && k.rear ? heroBody(q.id + 'R', () => heroBus(shared, q.id, 'rear', Q.lite)) : null;
    if (hero && (heroR || !k.rear)) {
      const dist = motion.get(b.id, b.speed, b.x, b.y, c, s, S), ang = (dist / RB) % 6.2831853, open = Math.max(0, Math.min(1, b.doors || 0)), h2 = b.headingRear ?? b.heading, bend = Math.atan2(Math.sin(b.heading - h2), Math.cos(b.heading - h2)), xj = x + c * k.j * S, yj = y + s * k.j * S, c2 = Math.cos(h2), s2 = Math.sin(h2), T0 = text.get(q.short), T1 = text.get(q.txt), sh = (cx, cy, ca, sa, len) => { if (px > 12) blob.add(cx, cy, z, ca, sa, len * S, 2.6 * S, 0.7); };
      fillI(x, y, z, c, s, 0, fl + (k.rear ? 0 : 2), col, 0, T0, T1, q.num, q.liv); hero.add(tmpI, 0, open, bend, ang, dist % 1200);
      if (heroR) { const lr = k.half + k.j, fr = k.half - k.j; fillI(xj, yj, z, c2, s2, 0, fl + 2, col, 0, T0, T1, q.num, q.liv); heroR.add(tmpI, 0, open, bend, ang, dist % 1200); lamps(xj, yj, z, -c2, -s2, lr, 1.2, 1.0, ug, ppm, 1); sh(x + c * (k.half - fr / 2) * S, y + s * (k.half - fr / 2) * S, c, s, fr); sh(xj - c2 * lr * 0.5 * S, yj - s2 * lr * 0.5 * S, c2, s2, lr); }
      else { lamps(x, y, z, -c, -s, k.half, 1.2, 1.0, ug, ppm, 1); sh(x, y, c, s, k.m.len); }
      if (!lod) nearLeft++; stats.hero++; return;
    }
    put(k.front[q.liv].get(lod, ug > 0.02), x, y, z, c, s, 0, fl + (k.rear ? 0 : 2), col, ug, t0, t1, q.num, q.liv);
    if (k.rear) {
      const h2 = b.headingRear ?? b.heading, c2 = Math.cos(h2), s2 = Math.sin(h2), xj = x + c * k.j * S, yj = y + s * k.j * S, lr = k.half + k.j;
      put(k.rear[q.liv].get(lod, ug > 0.02), xj, yj, z, c2, s2, 0, fl + 2, col, ug, t0, t1, q.num, q.liv);
      lamps(xj, yj, z, -c2, -s2, lr, 1.2, 1.0, ug, ppm, 1);
      if (px > 12) { const fr = k.half - k.j; blob.add(x + c * (k.half - fr / 2) * S, y + s * (k.half - fr / 2) * S, z, c, s, fr * S, 2.6 * S, 0.7); blob.add(xj - c2 * lr * 0.5 * S, yj - s2 * lr * 0.5 * S, z, c2, s2, lr * S, 2.6 * S, 0.7); }
    } else { lamps(x, y, z, -c, -s, k.half, 1.2, 1.0, ug, ppm, 1); if (px > 12) blob.add(x, y, z, c, s, k.m.len * S, 2.6 * S, 0.7); }
  }
  // (c, s) points the way the lamp shines
  function lamps(x, y, z, c, s, half, h, side, ug, ppm, red, tunnel) {
    const dark = tunnel ? 1 : Math.max(night, ug * 0.8); if (dark < 0.12) return;
    const lx = x + c * (half + 0.1) * S, ly = y + s * (half + 0.1) * S, lz = z + h * S, d = -(lx * c + ly * s) / (Math.hypot(lx, ly, lz) || 1);
    if (d < 0.05) return; const a = dark * Math.min(1, d * 2.2) * (red ? 0.55 : 0.8), size = Math.max((red ? 0.42 : 0.75) * S, (red ? 2.2 : 3.2) / ppm);
    if (ppm * side * S > 3) for (const q of [side, -side]) glow.add(lx - s * q * S, ly + c * q * S, lz, size, a, red, ug); else glow.add(lx, ly, lz, size * 1.15, a, red, ug);
  }

  function update(ctx) {
    renderer = ctx.renderer ?? renderer;
    const t0 = performance.now(), on = ctx.zoom >= MIN_ZOOM; group.visible = on; recN = 0;
    stats.cars = stats.buses = stats.hero = 0; if (!on) return;
    S = vehicleScale(ctx.zoom); night = (ctx.env ?? env).night; setEnv(shared, ctx.env ?? env);
    eye.copy(ctx.eye); T.makeTranslation(eye.x, eye.y, eye.z); VP.multiplyMatrices(ctx.camera.projectionMatrix, T); inv.copy(VP).invert(); shared.uVP.value.copy(VP); shared.uEye.value.set(0, 0, 0);
    const m = VP.elements, cv = renderer.domElement; W = cv.width; e3 = m[3]; e7 = m[7]; e11 = m[11]; e15 = m[15]; pxK = Math.hypot(m[0], m[4], m[8]) * W / 2;
    for (let k = 0; k < 5; k++) { // left right bottom top near
      const s = k & 1 ? -1 : 1, r = k < 2 ? 0 : k < 4 ? 1 : 2, a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r], l = Math.hypot(a, b, c) || 1;
      pl[k * 4] = a / l; pl[k * 4 + 1] = b / l; pl[k * 4 + 2] = c / l; pl[k * 4 + 3] = d / l;
    }
    text.begin(); builds = 1; nearLeft = Q.cap; glow.begin(night); blob.begin(night);
    motion.begin(ctx.dt); chooseHeroes();
    for (let i = 0; i < trains.length; i++) drawTrain(trains[i], i);
    for (let i = 0; i < buses.length; i++) drawBus(buses[i], i);
    stats.near = Q.cap - nearLeft; if (nearLeft <= 0) nearPx *= 1.08; else if (nearPx > Q.near && nearLeft > Q.cap * 0.3) nearPx = Math.max(Q.near, nearPx * 0.97);
    let tris = 0, far = 0; for (const b of buckets) for (let k = 0; k < 4; k++) { const q = b.b[k]; if (!q) continue; const n = q.flush(); tris += n * q.tris; if (k & 1) far += n; }
    for (const h of heroes.values()) tris += h.flush() * h.tris;
    glow.flush(); blob.flush(); stats.far = far; stats.tris = tris; stats.cpu = performance.now() - t0;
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
    group, update, pick, stats,
    setTrains(l) { trains = l ?? []; }, setBuses(l) { buses = l ?? []; }, setHighlight(id) { highlight = id ?? null; },
    setQuality(q) { const n = QUALITY[q]; if (n) { Q = { ...n, tex: Q.tex, text: Q.text, lite: Q.lite }; nearPx = Q.near; } },
  };
}

// ---- small helper batches (8 floats per item)
function quadBatch(group, shader, order, extra) {
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...shader, ...extra }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; group.add(mesh);
  const o = { arr: null, cap: 0, n: 0, mat, grow(cap) { const old = o.arr; o.arr = new Float32Array(cap * 8); if (old) { o.arr.set(old); geo.dispose(); } o.cap = cap; o.ib = new THREE.InstancedInterleavedBuffer(o.arr, 8, 1).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('a', new THREE.InterleavedBufferAttribute(o.ib, 4, 0)); geo.setAttribute('b', new THREE.InterleavedBufferAttribute(o.ib, 4, 4)); },
    slot() { if (o.n === o.cap) o.grow(o.cap * 2); return o.n++ * 8; }, flush() { mesh.visible = o.n > 0; geo.instanceCount = o.n; if (o.n) { o.ib.clearUpdateRanges(); o.ib.addUpdateRange(0, o.n * 8); o.ib.needsUpdate = true; } } };
  o.grow(256); return o;
}
function spriteBatch(shared, group) {
  const q = quadBatch(group, {
    uniforms: { uVP: shared.uVP },
    vertexShader: `attribute vec4 a, b; uniform mat4 uVP; varying vec2 u; varying vec4 c;
      void main() { u = position.xy; c = b; vec3 f = normalize(-a.xyz), r = normalize(cross(vec3(0.0, 0.0, 1.0), f) + vec3(1e-5, 0.0, 0.0)), t = cross(f, r); vec3 p = a.xyz + f * a.w * 0.6 + (r * u.x + t * u.y) * a.w * 1.5;
        gl_Position = uVP * vec4(p, 1.0); if (b.z > 0.02) gl_Position.z = (gl_Position.z / gl_Position.w * 0.02 - 0.972) * gl_Position.w; }`,
    fragmentShader: `varying vec2 u; varying vec4 c; void main() { float d = length(u); if (d > 1.0) discard; float k = pow(1.0 - d, 2.4) + 0.9 * smoothstep(0.30, 0.10, d); vec3 l = c.y > 0.5 ? vec3(1.0, 0.07, 0.04) : vec3(1.0, 0.93, 0.78); gl_FragColor = vec4(l * k * c.x, 1.0); }`,
  }, 8, { blending: THREE.AdditiveBlending });
  q.begin = () => { q.n = 0; };
  q.add = (x, y, z, size, alpha, red, ug) => { const o = q.slot(), a = q.arr; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = size; a[o + 4] = alpha; a[o + 5] = red; a[o + 6] = ug; };
  return q;
}
function shadowBatch(shared, group) {
  const u = { uVP: shared.uVP, uMap: { value: shadowTexture() }, uDark: { value: 0.5 } };
  const q = quadBatch(group, {
    uniforms: u,
    vertexShader: `attribute vec4 a, b; uniform mat4 uVP; varying vec2 u; varying float k; void main() { u = position.xy * 0.5 + 0.5; k = b.w; vec2 p = position.xy * vec2(a.w * 0.56, b.z * 0.88); gl_Position = uVP * vec4(a.xyz + vec3(b.x * p.x - b.y * p.y, b.y * p.x + b.x * p.y, 0.04), 1.0); }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uDark; varying vec2 u; varying float k; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(uMap, u).a * k * uDark); }`,
  }, 1);
  q.begin = (night) => { q.n = 0; u.uDark.value = 0.75 - 0.3 * night; };
  q.add = (x, y, z, c, s, len, wid, alpha) => { const o = q.slot(), a = q.arr; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = len; a[o + 4] = c; a[o + 5] = s; a[o + 6] = wid; a[o + 7] = alpha; };
  return q;
}
