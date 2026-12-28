// Sun shadows for everything on foot: one picture with 3 or 4 maps, from the pavement in front of you to the towers down the avenue.
// Every map draws only what can throw a shadow into it, and the far ones are kept until you have moved. After dark the finest map gives its place
// to the strongest lamps and screens near by (lamps.js picks them): each gets a map of its own that looks straight down from the lamp.
import * as THREE from 'three';
import { W, LAMP_TAN, LAMP_NEAR, LAMP_FAR } from '../shade.js';
import { squares, strip, coarse } from './split.js';
import { createBlocks } from './blocks.js';

const FAR = 1600, HALF = [0.72, 0.72, 0.72, 0.35]; // metres of depth to both sides; how far ahead of the eye the middle of each map lies
const noop = () => {};
/** Seen from above one sees farther than the widest map reaches, and what lies beyond stood in the full sun: at golden hour every far house was orange from the street up. While the sun is low that map reaches twice as far (its edges are soft then, points of 1.8 m do not show); never on foot, by day or on a phone. now: how much wider it is by now. */
export const WIDER = { by: 2, on: 0.22, off: 0.26 /* height of the sun, sine */ }, widerOf = (above, z, now) => (above && z < (now > 1 ? WIDER.off : WIDER.on) ? WIDER.by : 1);
/** Everything that throws a shadow in this frame: object, in which maps. */
export const CASTS = [];
/** The grid of the maps is laid anew with every step of the sun. Around the eye its lines must fall where they fell before, or every edge of a shadow hops by up to half a point: g holds the two axes and where the grid begins, x and y are the new axes, e the eye. */
export function relay(g, x, y, e) { if (g.on) { g.ox += (x.x - g.x[0]) * e.x + (x.y - g.x[1]) * e.y + (x.z - g.x[2]) * e.z; g.oy += (y.x - g.y[0]) * e.x + (y.y - g.y[1]) * e.y + (y.z - g.y[2]) * e.z; } g.on = true; g.x = [x.x, x.y, x.z]; g.y = [y.x, y.y, y.z]; return g; }
export function createAtlas({ low, ultra = false, scene, city }) {
  const N = low ? 1024 : ultra ? 3072 : 2048, R = low ? [11, 60, 300] : [9, 32, 120, 460], BITS = low ? [1, 6, 8] : [1, 2, 4, 8], C = R.length, LAMPS = low ? 1 : 4, LT = low ? 0.5 : 0.25;
  const target = new THREE.WebGLRenderTarget(N * 2, N * 2, { depthBuffer: true, generateMipmaps: false, format: THREE.RedFormat, type: THREE.UnsignedByteType }), dt = (target.depthTexture = new THREE.DepthTexture(N * 2, N * 2, THREE.UnsignedIntType)); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; const blocks = createBlocks(dt, N, low);
  const own = (o) => Object.assign(o, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, side: THREE.DoubleSide }), plain = own(new THREE.MeshDepthMaterial()), holes = new WeakMap();
  const casts = new THREE.Scene(); casts.matrixWorldAutoUpdate = false; casts.matrixAutoUpdate = false; const cam = new THREE.Camera(), RM = new THREE.Matrix4(), PM = new THREE.Matrix4(), lx = new THREE.Vector3(), ly = new THREE.Vector3(), lz = new THREE.Vector3(), c3 = new THREE.Vector3(), IM = new THREE.Matrix4(), fw = new THREE.Vector3();
  // Only the depth is wanted. three.js always adds a colour picture of the same size (16 MB on high): it is taken off again, unless the driver minds.
  const noColour = (r) => { const gl = r.getContext(), t = r.properties.get(target.texture).__webglTexture; if (!t || !gl.framebufferTexture2D) return; const put = (q) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q, 0); put(null); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) gl.deleteTexture(t); else put(t); };
  const maps = R.map((r) => ({ r, x: 1e9, y: 0, frame: -1e9, city: -1, tris: 0, calls: 0, finer: null, drift: 0, mid: new THREE.Vector3(), dir: new THREE.Vector3() })), twins = new WeakMap(); const spots = Array.from({ length: LAMPS }, (_, i) => ({ i, r: 1, x: 0, y: 0, z: 0, frame: -1e9, tris: 0, calls: 0 })); const list = CASTS; const grid = { on: false, ox: 0, oy: 0, x: null, y: null }, held = new THREE.Vector3(), HOLD = Math.cos((0.03 * Math.PI) / 180); /* the direction the maps are drawn in goes on in steps of 0.03 degrees (seven seconds of a day; half a centimetre behind a car): with a new one in every frame all points of all maps slid over the ground, and every edge of a shadow crawled while nothing moved */ let night = false, turn = 0, started = false, frameNo = 0; const top = { r: low ? 30 : 40, x: 1e9, y: 0, frame: -1e9 };
  maps.forEach((m, i) => { m.finer = maps[i - 1] || null; m.drift = i === C - 1 ? 0.07 : i ? 0.055 : 0; }); // drift: how far (share of its size) this map may lag behind
  const depthOf = (o) => { if (o.customDepthMaterial) return o.customDepthMaterial; const m = o.material; if (!m.isMeshStandardMaterial || !(m.alphaTest > 0) || !m.map) return plain; let d = holes.get(m.map); if (!d) holes.set(m.map, (d = own(new THREE.MeshDepthMaterial({ map: m.map, alphaTest: m.alphaTest })))); return d; };
  // a stand-in that is the same object with another material: matrices and geometry stay the original's own
  function stand(o) { let t = twins.get(o); if (!t) { t = { mesh: null, sub: [], extra: [], ver: -1, when: -9, hot: -99 }; for (const k in o.geometry.attributes) if (o.geometry.attributes[k].isInstancedBufferAttribute) t.extra.push(k); if (!o.isInstancedMesh) { t.mesh = Object.create(o); for (const [k, value] of Object.entries({ material: plain, parent: null, children: [], visible: true, layers: new THREE.Layers(), frustumCulled: false, onBeforeRender: noop, onAfterRender: noop, _listeners: undefined })) Object.defineProperty(t.mesh, k, { value, writable: true, configurable: true }); } twins.set(o, t); } return t; }
  /** Everything that throws a shadow, once per frame. */
  function gather() { list.length = 0; scene.traverseVisible((o) => { if (!o.isMesh && !o.userData.cells) return; const bits = o.userData.cast ?? (o.castShadow ? 7 : 0); if (!bits || (o.isInstancedMesh && !o.count) || !o.material || (Array.isArray(o.material) && !o.userData.cells)) return; list.push(o, bits); }); }
  const M = new THREE.Matrix4(), S = new THREE.Sphere();
  // Can a ball throw a shadow into this map that no finer map shows? Seen from the sun a thing and its shadow lie at the same place, so whatever lies well inside the finer map is done there.
  const reach = (p, r, m, pad) => {
    const e = RM.elements, X = p.x * e[0] + p.y * e[4] + p.z * e[8], Y = p.x * e[1] + p.y * e[5] + p.z * e[9], q = m.r + r + pad; if (Math.abs(X - m.x) > q || Math.abs(Y - m.y) > q) return false;
    const f = m.finer; if (!f) return true; const k = f.r * 0.89 - r - m.r * m.drift - pad; return Math.abs(X - f.x) > k || Math.abs(Y - f.y) > k;
  };
  // People and cars have far more triangles than their shadow can show. One new body per frame, so that nothing stops.
  // Places in the list: the maps of the sun, 4 = seen from above, 5 and on = the lamps.
  const CELL = low ? [0.03, 0.1, 0.3, 0, 0.3, 0.04] : [0.018, 0.05, 0.14, 0.3, 0.3, 0.03], CAR = low ? [0.12, 0.16, 0.3, 0, 0.3, 0.12] : [0.08, 0.1, 0.2, 0.35, 0.3, 0.1]; let built = -1;
  function lean(o, g, i, t) {
    if (o.userData.shadowGeometry) return o.userData.shadowGeometry; const a = g.attributes; if (!g.index || g.index.count < 12000 || !(a.aBone || a.drive) || !(a.position.array instanceof Float32Array) || a.position.itemSize !== 3) return g;
    const c = (t.lean ||= []), k = Math.min(i, 5); if (c[k]?.of === g) return c[k].geo; if (built === frameNo) return g; built = frameNo; c[k] = { of: g, geo: coarse(g, (a.drive ? CAR : CELL)[k]) }; return c[k].geo;
  }
  /** Only the pieces of a herd that matter for this map. */
  function part(o, t, i, m, touch = reach) {
    let s = t.sub[i]; const src = o.instanceMatrix, g0 = o.geometry, g = lean(o, g0, i, t), pad = m.r * 0.06, X = o.customDepthMaterial ? t.extra : []; let ver = src.version; if (src.version !== t.ver) { t.hot = frameNo - t.when < 3 ? frameNo : t.hot; t.when = frameNo; t.ver = src.version; } for (const k of X) ver += g0.attributes[k].version; if (s && s.v === ver && s.g === g && s.a === src && s.n === o.count && Math.abs(s.x - m.x) < pad && Math.abs(s.y - m.y) < pad && s.d.dot(lz) > 0.99999) return s.mesh;
    if (!s || s.mesh.instanceMatrix.count < o.count || s.g !== g) {
      s?.mesh.dispose(); let geo = g; if (X.length) { geo = new THREE.BufferGeometry(); geo.setIndex(g.index); for (const k in g0.attributes) { const a = X.includes(k) ? g0.attributes[k] : g.attributes[k] || g0.attributes[k]; geo.setAttribute(k, X.includes(k) ? new THREE.InstancedBufferAttribute(new a.array.constructor(src.count * a.itemSize), a.itemSize, a.normalized).setUsage(THREE.DynamicDrawUsage) : a); } }
      const mesh = new THREE.InstancedMesh(geo, plain, src.count); mesh.frustumCulled = false; mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s = t.sub[i] = { mesh, g, d: new THREE.Vector3() };
    }
    if (!g.boundingSphere) g.computeBoundingSphere(); const A = src.array, B = s.mesh.instanceMatrix.array, e = o.matrixWorld.elements, flat = e[0] === 1 && e[5] === 1 && e[10] === 1 && e[1] === 0 && !e[12] && !e[13] && !e[14], more = X.length ? 0.5 : 0; let n = 0;
    for (let k = 0; k < o.count; k++) { const q = k * 16; M.fromArray(A, q); if (!flat) M.premultiply(o.matrixWorld); S.copy(g.boundingSphere).applyMatrix4(M); if (!(S.radius > 0) || !touch(S.center, S.radius + more, m, pad)) continue; for (let j = 0; j < 16; j++) B[n * 16 + j] = A[q + j]; for (const x of X) { const a = g0.attributes[x], b = s.mesh.geometry.attributes[x], z = a.itemSize; for (let j = 0; j < z; j++) b.array[n * z + j] = a.array[k * z + j]; } n++; }
    s.mesh.count = n; for (const a of [s.mesh.instanceMatrix, ...X.map((x) => s.mesh.geometry.attributes[x])]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } s.mesh.matrixWorld.copy(o.matrixWorld); Object.assign(s, { v: ver, a: src, n: o.count, x: m.x, y: m.y }); s.d.copy(lz); return s.mesh;
  }
  function fill(i, m, riding) {
    const kids = casts.children; kids.length = 0; for (let k = 0; k < list.length; k += 2) {
      const o = list[k]; if (!(list[k + 1] & BITS[i]) || (riding && i && (o.geometry.attributes.aBone || o.geometry.attributes.aBody))) continue; // in a train the shadows of the riders stay in the car
      const c = o.userData.cells; if (c) { const q = (c.sun ||= Object.assign(new THREE.Mesh(c.geoC, [plain]), { frustumCulled: false, matrixAutoUpdate: false })); if (squares(c, o, c.geoC, box(m))) { q.matrixWorld.copy(o.matrixWorld); kids.push(q); } continue; }
      const t = stand(o), d = depthOf(o); let q;
      if (o.isInstancedMesh) { q = part(o, t, i, m); if (!q.count) continue; } else { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); S.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (Number.isFinite(S.radius) && S.radius >= 0 && !reach(S.center, S.radius, m, 0)) continue; q = t.mesh; const me = o.matrixWorld.elements, c2 = me[0] === 1 && me[5] === 1 && me[10] === 1 ? strip(g) : null; if (c2) { if (!squares(c2, o, c2.geoC, box(m), 5)) continue; q = t.cut; if (!q) { q = t.cut = Object.create(t.mesh); for (const [k, value] of [['material', null], ['geometry', c2.geoC]]) Object.defineProperty(q, k, { value, writable: true, configurable: true }); } q.geometry = c2.geoC; if (d !== plain) { if (d.colorWrite) own(d); if (!api.may(q, d, casts)) continue; } q.material = [d]; kids.push(q); continue; } }
      q.material = d; if (d !== plain) { if (d.colorWrite) own(d); if (!api.may(q, d, casts)) continue; } kids.push(q);
    }
  }
  /** What stands between a lamp and the ground: a cone under it. The houses themselves are left out, their awnings and signs are not. */
  const under = (p, r, m, pad) => { const h = m.z - p.z, k = Math.max(0, h + r) * LAMP_TAN + r + pad; return h > LAMP_NEAR - r && Math.abs(p.x - m.x) < Math.min(k, m.r + r) && Math.abs(p.y - m.y) < Math.min(k, m.r + r); };
  const cone = (m) => (x, y, z, hx, hy, hz) => { const h = m.z - z + hz, k = Math.min(Math.max(0, h) * LAMP_TAN, m.r); return h > LAMP_NEAR && Math.abs(x - m.x) < k + hx && Math.abs(y - m.y) < k + hy; };
  function lamp(r, s, c, frame) {
    const kids = casts.children, n = N * 2 * LT; Object.assign(s, { x: c.x, y: c.y, z: c.z, r: Math.min(24, c.z * LAMP_TAN), frame }); kids.length = 0; const test = cone(s);
    for (let k = 0; k < list.length; k += 2) {
      const o = list[k]; if (!(list[k + 1] & 1) || o.userData.cells) continue; const t = stand(o), d = depthOf(o); let q;
      if (o.isInstancedMesh) { q = part(o, t, 5 + s.i, s, under); if (!q.count) continue; } else { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); S.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (Number.isFinite(S.radius) && S.radius >= 0 && !under(S.center, S.radius, s, 0)) continue; q = t.mesh;
        const me = o.matrixWorld.elements, c2 = me[0] === 1 && me[5] === 1 && me[10] === 1 ? strip(g) : null; if (c2) { if (!squares(c2, o, c2.geoC, test, 4)) continue; q = t.cut; if (!q) { q = t.cut = Object.create(t.mesh); for (const [k2, value] of [['material', null], ['geometry', c2.geoC]]) Object.defineProperty(q, k2, { value, writable: true, configurable: true }); } q.geometry = c2.geoC; if (d !== plain) { if (d.colorWrite) own(d); if (!api.may(q, d, casts)) continue; } q.material = [d]; kids.push(q); continue; } }
      q.material = d; if (d !== plain) { if (d.colorWrite) own(d); if (!api.may(q, d, casts)) continue; } kids.push(q);
    }
    const k = 1 / LAMP_TAN, e = (LAMP_FAR + LAMP_NEAR) / (LAMP_FAR - LAMP_NEAR), f = (2 * LAMP_FAR * LAMP_NEAR) / (LAMP_FAR - LAMP_NEAR); cam.projectionMatrix.set(k, 0, 0, -s.x * k, 0, k, 0, -s.y * k, 0, 0, -e, e * s.z - f, 0, 0, -1, s.z); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    target.viewport.set((s.i & 1) * n, (s.i >> 1) * n, n, n); target.scissor.copy(target.viewport); r.setRenderTarget(target); r.clear(false, true, false); s.tris = s.calls = 0; if (kids.length) { r.render(casts, cam); s.tris = r.info.render.triangles; s.calls = r.info.render.calls; }
  }
  /** Seen straight from above: roofs, awnings, crowns, but nothing that moves and no walls (the light volume knows those). */
  const above = (p, r, m, pad) => Math.abs(p.x - m.x) < m.r + r + pad && Math.abs(p.y - m.y) < m.r + r + pad;
  function cover(r, eye, frame) {
    const n = N / 2, tx = (2 * top.r) / n, cx = Math.round(eye.position.x / tx) * tx, cy = Math.round(eye.position.y / tx) * tx; if (frame - top.frame < 45 && Math.hypot(cx - top.x, cy - top.y) < 5) return; Object.assign(top, { x: cx, y: cy, frame }); const was = lz.clone(); lz.set(0, 0, 1);
    const kids = casts.children; kids.length = 0; for (let k = 0; k < list.length; k += 2) { const o = list[k], g = o.geometry, d = depthOf(o); if (g.attributes.aAnim || g.attributes.aBld || o.userData.cells || !(list[k + 1] & 7)) continue; const t = stand(o); let q = t.mesh;
      if (o.isInstancedMesh) { if (frameNo - t.hot < 90 || t.when < 0) continue; q = part(o, t, 4, top, above); if (!q.count) continue; } else { if (!g.boundingSphere) g.computeBoundingSphere(); S.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (!(S.radius > 0) || !above(S.center, S.radius, top, 0)) continue; } if (d !== plain) { if (d.colorWrite) own(d); if (!api.may(q, d, casts)) continue; } q.material = d; kids.push(q); } lz.copy(was);
    cam.projectionMatrix.set(1 / top.r, 0, 0, -cx / top.r, 0, 1 / top.r, 0, -cy / top.r, 0, 0, -1 / 40, 0.875, 0, 0, 0, 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); target.viewport.set(N * 1.5, N, n, n); target.scissor.copy(target.viewport); r.setRenderTarget(target); r.clear(false, true, false); if (kids.length) { r.render(casts, cam); top.tris = r.info.render.triangles; } W.uCov.value.set(cx, cy, top.r, 1); blocks.above(r, n, top.r, eye.position.z < 7 ? 0.1 : eye.position.z - 2.2); W.uFld.value[2].set(cx, cy, 1 / top.r, 1);
  }
  /** Boxes of the old city against one map: middle and half size in metres. */
  const box = (m) => (x, y, z, hx, hy, hz) => {
    const e = RM.elements, X = x * e[0] + y * e[4] + z * e[8], Y = x * e[1] + y * e[5] + z * e[9], w = Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz, h = Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz; if (Math.abs(X - m.x) > m.r + w || Math.abs(Y - m.y) > m.r + h) return false;
    const f = m.finer; if (!f) return true; const k = f.r * 0.89 - m.r * m.drift; return Math.abs(X - f.x) + w > k || Math.abs(Y - f.y) + h > k;
  };
  W.uCsm.value = dt; W.uBlk.value = blocks.texture; blocks.rects.forEach((q, i) => W.uFld.value[i + 3].set(...q));
  const api = {
    target, maps, top, spots, blocks, tris: 0, calls: 0, /** (thing, material, scene) → may its shadow be drawn yet? See warm.js. */ may: () => true, /** Shadows were left out: the maps are drawn again, one in each picture. */ again() { for (const m of maps) if (m.frame >= 0) m.dir.set(0, 0, 0); top.frame = -1e9; for (const s of spots) s.frame = -1e9; },
    /** Puts the empty picture on the graphics card, so that no program ever meets a texture of the wrong kind. */
    init(r) { if (!started) { started = true; r.setRenderTarget(target); target.viewport.set(0, 0, N * 2, N * 2); target.scissorTest = false; r.setRenderTarget(target); r.clear(true, true, false); noColour(r); blocks.clear(r); W.uCsmZ.value.set(-0.5 / FAR, 0.5, C, 0); W.uLt.value = 0; } },
    /** riding: in a train or a bus. */
    update(r, eye, sunDir, frame, riding = false, lazy = false /* the nearest map only every second time, in turns with the next */, above = false) {
      if (!low) { const m = maps[C - 1], q = R[C - 1] * widerOf(above, sunDir.z, m.r / R[C - 1]); if (q !== m.r) { m.r = q; m.frame = -1e9; } }
      const step = !(held.dot(sunDir) > HOLD); if (step) held.copy(sunDir); lz.copy(held); lx.set(-lz.y, lz.x, 0).normalize(); ly.crossVectors(lz, lx); if (step) relay(grid, lx, ly, eye.position); RM.set(lx.x, lx.y, lx.z, 0, ly.x, ly.y, ly.z, 0, lz.x, lz.y, lz.z, 0, 0, 0, 0, 1); W.uCsmR.value.copy(RM); eye.getWorldDirection(fw); fw.z = 0; fw.normalize(); this.init(r); frameNo = frame;
      const zs = -0.5 / FAR, e = W.uSunE.value, dark = W.uLn.value > 0 && Math.max(e.x, e.y) < 0.3; if (dark !== night) { night = dark; maps[0].frame = -1e9; maps[1].finer = dark ? null : maps[0]; maps[1].frame = -1e9; for (const s of spots) s.frame = -1e9; }
      // the sun moves on all the time: each map keeps the light it was drawn in, and only its middle is worked out anew, so that no frame has to draw them all
      for (let i = 0; i < C; i++) { const m = maps[i]; if (m.frame < 0) continue; c3.copy(m.mid).applyMatrix4(RM); m.x = c3.x; m.y = c3.y; W.uCsmS.value[i].x = c3.x; W.uCsmS.value[i].y = c3.y; W.uCsmO.value.setComponent(i, 0.5 - zs * c3.z); }
      this.tris = this.calls = 0; let got = false, forced = 0; const cv = city.castVersion ?? 0; target.scissorTest = true;
      for (let i = 0; i < C; i++) {
        const m = maps[i]; if (night && !i) { W.uCsmS.value[0].z = 1e-5; continue; } // no point ever lies in it
        const n = i === 3 ? N / 2 : N, tx = (2 * m.r) / n; c3.copy(eye.position).addScaledVector(fw, m.r * (low && i === C - 1 ? 0.35 : HALF[i])).applyMatrix4(RM); const cx = grid.ox + Math.round((c3.x - grid.ox) / tx) * tx, cy = grid.oy + Math.round((c3.y - grid.oy) / tx) * tx, age = frame - m.frame, moved = Math.hypot(m.x - cx, m.y - cy), far = i === C - 1, slow = night ? 2 : 1;
        let due = age < 0 || age > 1e8 || (i === 0 ? !lazy || (frame & 1) === 1 || moved > m.r * 0.05 : i === 1 ? frame % (2 * slow) === 0 || moved > m.r * 0.05 : far ? moved > m.r * 0.06 || (m.city !== cv && age > 20) || age > 240 : frame % (8 * slow) === 1 || moved > m.r * 0.05); if (!due && m.dir.dot(lz) < 0.9999995 && !forced) { due = true; forced = 1; } if (!due) continue;
        if (!got) { got = true; gather(); } m.x = cx; m.y = cy; m.frame = frame; m.city = cv; m.dir.copy(lz); m.mid.set(cx, cy, c3.z).applyMatrix4(IM.copy(RM).transpose()); const zo = 0.5 - zs * c3.z; W.uCsmO.value.setComponent(i, zo); W.uCsmS.value[i].set(cx, cy, m.r, tx); PM.set(1 / m.r, 0, 0, -cx / m.r, 0, 1 / m.r, 0, -cy / m.r, 0, 0, zs * 2, zo * 2 - 1, 0, 0, 0, 1); cam.projectionMatrix.multiplyMatrices(PM, RM); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
        target.viewport.set((i & 1) * N, (i >> 1) * N, n, n); target.scissor.copy(target.viewport); r.setRenderTarget(target); r.clear(false, true, false); m.tris = m.calls = 0; const add = () => { m.tris += r.info.render.triangles; m.calls += r.info.render.calls; };
        if (city.cast(box(m), i)) { r.render(city.shadowScene, cam); add(); } fill(i, m, riding); if (casts.children.length) { r.render(casts, cam); add(); } this.tris += m.tris; this.calls += m.calls; blocks.map(r, i, { cy, half: m.r, n, ly: ly.z, lz: lz.z, zs, zo });
      }
      W.uCsmZ.value.set(zs, W.uCsmO.value.getComponent(C - 1), C, frame % 64);
      if (night) { // two lamps a frame on a computer, one on a phone: what moves under them has moved by a few centimetres until its turn comes again
        const L = W.uLs.value, c = W.uLc.value, n = Math.min(LAMPS, W.uLn.value); for (let i = 0; i < LAMPS; i++) if (i >= n || !c[i].w) spots[i].frame = -1e9;
        let left = low ? 1 : 2; for (let k = 0; k < n; k++) { const s = spots[(turn + k) % n], fresh = s.frame < 0 || s.x !== L[s.i].x || s.y !== L[s.i].y; if (!c[s.i].w || (!fresh && left <= 0)) continue; if (!got) { got = true; gather(); } lamp(r, s, L[s.i], frame); left--; this.tris += s.tris; this.calls += s.calls; } turn = (turn + (low ? 1 : 2)) % Math.max(1, n); W.uLt.value = LT;
      } else W.uLt.value = 0;
      // who and what stands around takes light from the ground: the near picture every time, the far one every second time; on a phone they take turns
      const F = W.uFld.value, on = W.uUnder.value < 0.5; for (let i = 0; i < 2; i++) { if (!on) { F[i].w = 0; continue; } if (F[i].w && (i ? frame & 1 : low && !(frame & 1))) continue; if (!got) { got = true; gather(); } const h = blocks.field.sets[i].half * 0.6, s = blocks.around(r, i, list, eye.position.x + fw.x * h, eye.position.y + fw.y * h); F[i].set(s.x, s.y, 1 / s.half, 1); }
      if ((frame & 7) === 5 || frame - top.frame > 99) cover(r, eye, frame);
    },
    /** All maps are drawn again with the next frame. */
    reset() { top.frame = -1e9; for (const m of maps) m.frame = -1e9; }, dispose() { target.dispose(); dt.dispose(); plain.dispose(); blocks.dispose(); started = false; },
  };
  return api;
}
