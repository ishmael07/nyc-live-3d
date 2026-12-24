// Sun shadows for everything on foot: one picture with 3 or 4 maps, from the pavement in front of you to the towers down the avenue.
// Every map draws only what can throw a shadow into it, and the far ones are kept until you have moved.
import * as THREE from 'three';
import { W } from '../shade.js';
import { squares, strip, coarse } from './split.js';

const FAR = 1600, HALF = [0.72, 0.72, 0.72, 0.35]; // metres of depth to both sides; how far ahead of the eye the middle of each map lies
const noop = () => {};
export function createAtlas({ low, scene, city }) {
  const N = low ? 1024 : 2048, R = low ? [11, 60, 300] : [9, 32, 120, 460], BITS = low ? [1, 6, 8] : [1, 2, 4, 8], C = R.length;
  const target = new THREE.WebGLRenderTarget(N * 2, N * 2, { depthBuffer: true, generateMipmaps: false, format: THREE.RedFormat, type: THREE.UnsignedByteType }), dt = (target.depthTexture = new THREE.DepthTexture(N * 2, N * 2, THREE.UnsignedIntType)); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter;
  const own = (o) => Object.assign(o, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, side: THREE.DoubleSide }), plain = own(new THREE.MeshDepthMaterial()), holes = new WeakMap();
  const casts = new THREE.Scene(); casts.matrixWorldAutoUpdate = false; casts.matrixAutoUpdate = false; const cam = new THREE.Camera(), RM = new THREE.Matrix4(), PM = new THREE.Matrix4(), lx = new THREE.Vector3(), ly = new THREE.Vector3(), lz = new THREE.Vector3(), c3 = new THREE.Vector3(), fw = new THREE.Vector3(), dir = new THREE.Vector3(), v = new THREE.Vector3();
  const maps = R.map((r) => ({ r, x: 1e9, y: 0, frame: -1e9, city: -1, tris: 0, calls: 0, finer: null, drift: 0 })), twins = new WeakMap(); let zc = 1e9, started = false, list = [], frameNo = 0; const top = { r: low ? 30 : 40, x: 1e9, y: 0, frame: -1e9 };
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
  const CELL = low ? [0.03, 0.1, 0.3, 0, 0.3] : [0.018, 0.05, 0.14, 0.3, 0.3]; let built = -1;
  function lean(o, g, i, t) {
    if (o.userData.shadowGeometry) return o.userData.shadowGeometry; const a = g.attributes; if (!g.index || g.index.count < 12000 || !(a.aBone || a.drive) || !(a.position.array instanceof Float32Array) || a.position.itemSize !== 3) return g;
    const c = (t.lean ||= []); if (c[i]?.of === g) return c[i].geo; if (built === frameNo) return g; built = frameNo; c[i] = { of: g, geo: coarse(g, CELL[i]) }; return c[i].geo;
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
  function fill(i, m) {
    const kids = casts.children; kids.length = 0; for (let k = 0; k < list.length; k += 2) {
      const o = list[k]; if (!(list[k + 1] & BITS[i])) continue;
      const c = o.userData.cells; if (c) { const q = (c.sun ||= Object.assign(new THREE.Mesh(c.geoC, [plain]), { frustumCulled: false, matrixAutoUpdate: false })); if (squares(c, o, c.geoC, box(m))) { q.matrixWorld.copy(o.matrixWorld); kids.push(q); } continue; }
      const t = stand(o), d = depthOf(o); let q;
      if (o.isInstancedMesh) { q = part(o, t, i, m); if (!q.count) continue; } else { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); S.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (Number.isFinite(S.radius) && S.radius >= 0 && !reach(S.center, S.radius, m, 0)) continue; q = t.mesh; const me = o.matrixWorld.elements, c2 = me[0] === 1 && me[5] === 1 && me[10] === 1 ? strip(g) : null; if (c2) { if (!squares(c2, o, c2.geoC, box(m), 5)) continue; q = t.cut; if (!q) { q = t.cut = Object.create(t.mesh); for (const [k, value] of [['material', null], ['geometry', c2.geoC]]) Object.defineProperty(q, k, { value, writable: true, configurable: true }); } q.geometry = c2.geoC; if (d !== plain && d.colorWrite) own(d); q.material = [d]; kids.push(q); continue; } }
      q.material = d; if (d !== plain && d.colorWrite) own(d); kids.push(q);
    }
  }
  /** Seen straight from above: roofs, awnings, crowns, but nothing that moves and no walls (the light volume knows those). */
  const above = (p, r, m, pad) => Math.abs(p.x - m.x) < m.r + r + pad && Math.abs(p.y - m.y) < m.r + r + pad;
  function cover(r, eye, frame) {
    const n = N / 2, tx = (2 * top.r) / n, cx = Math.round(eye.position.x / tx) * tx, cy = Math.round(eye.position.y / tx) * tx; if (frame - top.frame < 45 && Math.hypot(cx - top.x, cy - top.y) < 5) return; Object.assign(top, { x: cx, y: cy, frame }); const was = lz.clone(); lz.set(0, 0, 1);
    const kids = casts.children; kids.length = 0; for (let k = 0; k < list.length; k += 2) { const o = list[k], g = o.geometry, d = depthOf(o); if (g.attributes.aAnim || g.attributes.aBld || o.userData.cells || !(list[k + 1] & 7)) continue; const t = stand(o); let q = t.mesh;
      if (o.isInstancedMesh) { if (frameNo - t.hot < 90 || t.when < 0) continue; q = part(o, t, 4, top, above); if (!q.count) continue; } else { if (!g.boundingSphere) g.computeBoundingSphere(); S.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (!(S.radius > 0) || !above(S.center, S.radius, top, 0)) continue; } if (d !== plain && d.colorWrite) own(d); q.material = d; kids.push(q); } lz.copy(was);
    cam.projectionMatrix.set(1 / top.r, 0, 0, -cx / top.r, 0, 1 / top.r, 0, -cy / top.r, 0, 0, -1 / 40, 0.875, 0, 0, 0, 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); target.viewport.set(N * 1.5, N, n, n); target.scissor.copy(target.viewport); r.setRenderTarget(target); r.clear(false, true, false); if (kids.length) { r.render(casts, cam); top.tris = r.info.render.triangles; } W.uCov.value.set(cx, cy, top.r, 1);
  }
  /** Boxes of the old city against one map: middle and half size in metres. */
  const box = (m) => (x, y, z, hx, hy, hz) => {
    const e = RM.elements, X = x * e[0] + y * e[4] + z * e[8], Y = x * e[1] + y * e[5] + z * e[9], w = Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz, h = Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz; if (Math.abs(X - m.x) > m.r + w || Math.abs(Y - m.y) > m.r + h) return false;
    const f = m.finer; if (!f) return true; const k = f.r * 0.89 - m.r * m.drift; return Math.abs(X - f.x) + w > k || Math.abs(Y - f.y) + h > k;
  };
  W.uCsm.value = dt;
  return {
    target, maps, top, tris: 0, calls: 0,
    /** Puts the empty picture on the graphics card, so that no program ever meets a texture of the wrong kind. */
    init(r) { if (!started) { started = true; r.setRenderTarget(target); target.viewport.set(0, 0, N * 2, N * 2); target.scissorTest = false; r.setRenderTarget(target); r.clear(true, true, false); W.uCsmZ.value.set(-0.5 / FAR, 0.5, C, 0); } },
    update(r, eye, sunDir, frame) {
      lz.copy(sunDir); lx.set(-lz.y, lz.x, 0).normalize(); ly.crossVectors(lz, lx); RM.set(lx.x, lx.y, lx.z, 0, ly.x, ly.y, ly.z, 0, lz.x, lz.y, lz.z, 0, 0, 0, 0, 1); W.uCsmR.value.copy(RM); eye.getWorldDirection(fw); fw.z = 0; fw.normalize(); this.init(r); frameNo = frame;
      let all = false; const z = Math.round(c3.copy(eye.position).applyMatrix4(RM).z / 64) * 64; if (z !== zc || dir.dot(lz) < 0.9999995) { zc = z; dir.copy(lz); all = true; } const zs = -0.5 / FAR, zo = 0.5 + (0.5 * zc) / FAR; W.uCsmZ.value.set(zs, zo, C, frame % 64);
      this.tris = this.calls = 0; let got = false; const cv = city.castVersion ?? 0; target.scissorTest = true;
      for (let i = 0; i < C; i++) {
        const m = maps[i], n = i === 3 ? N / 2 : N, tx = (2 * m.r) / n; c3.copy(eye.position).addScaledVector(fw, m.r * (low && i === C - 1 ? 0.35 : HALF[i])).applyMatrix4(RM); const cx = Math.round(c3.x / tx) * tx, cy = Math.round(c3.y / tx) * tx, age = frame - m.frame, moved = Math.hypot(m.x - cx, m.y - cy), far = i === C - 1;
        const due = all || age < 0 || (i === 0 ? true : i === 1 ? (frame & 1) === 0 || moved > m.r * 0.05 : far ? moved > m.r * 0.06 || (m.city !== cv && age > 20) || age > 240 : (frame & 3) === 1 || moved > m.r * 0.05); if (!due) continue;
        if (!got) { got = true; gather(); } m.x = cx; m.y = cy; m.frame = frame; m.city = cv; W.uCsmS.value[i].set(cx, cy, m.r, tx); PM.set(1 / m.r, 0, 0, -cx / m.r, 0, 1 / m.r, 0, -cy / m.r, 0, 0, zs * 2, zo * 2 - 1, 0, 0, 0, 1); cam.projectionMatrix.multiplyMatrices(PM, RM); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
        target.viewport.set((i & 1) * N, (i >> 1) * N, n, n); target.scissor.copy(target.viewport); r.setRenderTarget(target); r.clear(false, true, false); m.tris = m.calls = 0; const add = () => { m.tris += r.info.render.triangles; m.calls += r.info.render.calls; };
        if (city.cast(box(m), i)) { r.render(city.shadowScene, cam); add(); } fill(i, m); if (casts.children.length) { r.render(casts, cam); add(); } this.tris += m.tris; this.calls += m.calls;
      }
      if ((frame & 7) === 5 || frame - top.frame > 99) cover(r, eye, frame);
    },
    /** All maps are drawn again with the next frame. */
    reset() { zc = 1e9; top.frame = -1e9; for (const m of maps) m.frame = -1e9; }, dispose() { target.dispose(); dt.dispose(); plain.dispose(); started = false; },
  };
}
