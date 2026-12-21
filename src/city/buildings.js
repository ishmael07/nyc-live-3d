// 3D New York: streams baked building tiles, draws them with procedural facades, real sun shadows and trees.
//   const b = createBuildings({ map, env, quality: 'high' | 'low' });  sceneLayer.addModule(b);
import * as THREE from 'three';
import { toLocal, tileToLocal, OX, OY, MERC_PER_M } from '../geo.js';
import { COMMON, BUILD_VS, BUILD_FS, DEPTH_FS, GROUND_VS, GROUND_FS, TREE_VS, TREE_FS } from './shaders.js';
import { buildLandmarks } from './landmarks.js';
import { ZU } from './mesh.js';
import { createWater } from './water.js';

const base = () => new URL('data/map/', document.baseURI).href;
const LEVELS = [
  { z: 12, extent: 40000, file: 'buildings-tall.pmtiles', from: 10.2, full: 11 },
  { z: 13, extent: 32768, file: 'buildings-tall.pmtiles', from: 12.2, full: 13 },
  { z: 15, extent: 16384, file: 'buildings-low.pmtiles', from: 13.9, full: 14.5 },
];
const Q = {
  high: { shadow: 2048, r: [40000, [3500, 11000, 3], [1500, 4200, 2.4]], max: [40, 24, 44], cache: 90, trees: 1500, maxTrees: 9, workers: 2, hq: true },
  low: { shadow: 1024, r: [26000, [2600, 6000, 2], [900, 1900, 1.5]], max: [24, 10, 12], cache: 34, trees: 520, maxTrees: 4, workers: 1, hq: false },
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createBuildings({ map, env, quality = 'high', season = 'auto', water = true, dataUrl = base() }) {
  let q = Q[quality] || Q.high;
  const group = new THREE.Group(); group.name = 'city';
  const shadowScene = new THREE.Scene(); shadowScene.matrixWorldAutoUpdate = true;
  let opacity = 1, visible = true, seeThrough = false;

  // ---------------------------------------------------------------- materials
  const shadowTarget = (n) => {
    const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, generateMipmaps: false });
    t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare;
    t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t;
  };
  let rt = shadowTarget(q.shadow);
  const U = {
    uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
    uFogK: { value: new THREE.Vector4(1e5, 1e-5, 1, 0) }, uShadowM: { value: new THREE.Matrix4() }, uShadowK: { value: new THREE.Vector4(0, 0, 1, 0) }, uShadow: { value: rt.depthTexture },
    uOpacity: { value: 1 }, uGrow: { value: 1 }, uSeason: { value: new THREE.Vector2() }, uWater: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) }, uWaterB: { value: new THREE.Vector4(0, 0, 1, 1) },
  };
  const defines = q.hq ? { HQ: 1 } : {};
  const mat = new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: BUILD_VS, fragmentShader: COMMON + BUILD_FS, side: THREE.DoubleSide });
  const pre = new THREE.ShaderMaterial({ vertexShader: BUILD_VS, fragmentShader: DEPTH_FS, side: THREE.DoubleSide, colorWrite: false, transparent: true });
  const shadowMat = new THREE.ShaderMaterial({ vertexShader: BUILD_VS, fragmentShader: DEPTH_FS, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
  const treeMat = new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: TREE_VS, fragmentShader: COMMON + TREE_FS });

  U.uWater.value.needsUpdate = true;
  fetch(dataUrl + 'water.json').then((r) => r.json()).then((m) => new THREE.TextureLoader().load(dataUrl + 'water.png', (t) => { t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; U.uWater.value = t; U.uWaterB.value.set(m.x0, m.y1, m.w, m.h); map.triggerRepaint(); })).catch(() => {});
  let waterLayer = null, wantWater = water; // added on the first frame, when the style is certainly there

  // ground overlay: building shadows and distance haze on top of the 2D map
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: GROUND_VS, fragmentShader: COMMON + GROUND_FS, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
  ground.position.z = 0.05; ground.frustumCulled = false; ground.renderOrder = -1000; group.add(ground);

  // ---------------------------------------------------------------- tiles
  const tiles = new Map(); let nextId = 1, inflight = 0, shadowDirty = true, frame = 0;
  const workers = Array.from({ length: q.workers }, () => new Worker(new URL('./buildings.worker.js', import.meta.url), { type: 'module' }));
  const pending = new Map();
  workers.forEach((w) => { w.onmessage = ({ data }) => { inflight--; const t = pending.get(data.id); pending.delete(data.id); if (t) receive(t, data); map.triggerRepaint(); }; });

  function geometry(m) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position4', new THREE.BufferAttribute(m.pos, 4)); g.setAttribute('wall', new THREE.BufferAttribute(m.wall, 2)); g.setAttribute('nor', new THREE.BufferAttribute(m.nor, 4)); g.setAttribute('look', new THREE.BufferAttribute(m.look, 4));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    for (const k in g.attributes) g.attributes[k].onUpload(freeArray); g.index.onUpload(freeArray); // keep the data on the GPU only
    return g;
  }
  function freeArray() { this.array = new this.array.constructor(0); }
  function makeMeshes(m, cx, cy) {
    const geo = geometry(m), o = { geo, meshes: [], top: m.top };
    for (const [material, parent, order] of [[mat, group, 10], [pre, group, 9], [shadowMat, shadowScene, 0]]) {
      const mesh = new THREE.Mesh(geo, material); mesh.position.set(cx, cy, 0); mesh.scale.set(m.unit, m.unit, ZU); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); parent.add(mesh); o.meshes.push(mesh);
    }
    return o;
  }
  const treeGeo = treeGeometry(q.hq), treeFar = q.hq ? treeGeometry(false) : null;
  function receive(t, d) {
    if (t.state === 'dead') return;
    t.state = d.error ? 'error' : 'ready'; t.retry = d.error ? performance.now() + 4000 : 0;
    if (d.cancelled) { t.state = 'idle'; return; }
    if (d.mesh) { t.obj = makeMeshes(d.mesh, t.cx, t.cy); t.top = d.mesh.top; }
    if (d.trees) {
      const inst = new THREE.InstancedBufferAttribute(d.trees, 4); t.trees = [];
      for (const src of treeFar ? [treeGeo, treeFar] : [treeGeo]) {
        const g = new THREE.InstancedBufferGeometry(); g.setIndex(src.index); for (const k of ['position', 'normal', 'part']) g.setAttribute(k, src.attributes[k]); g.setAttribute('inst', inst); g.instanceCount = d.trees.length / 4;
        const m = new THREE.Mesh(g, treeMat); m.position.set(t.cx, t.cy, 0); m.scale.set(t.unit, t.unit, 1); m.frustumCulled = false; m.renderOrder = 5; m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; group.add(m); t.trees.push(m);
      }
    }
    t.grow = 0; shadowDirty = true;
  }
  function kill(t) {
    t.state = 'dead'; tiles.delete(t.key);
    if (t.obj) { t.obj.geo.dispose(); t.obj.meshes.forEach((m) => m.removeFromParent()); }
    for (const m of t.trees || []) { for (const k of ['position', 'normal', 'part']) m.geometry.deleteAttribute(k); m.geometry.setIndex(null); m.geometry.dispose(); m.removeFromParent(); }
  }
  const frustum = new THREE.Frustum(), bx = new THREE.Box3();
  function select(ctx, focus, D) {
    frustum.setFromProjectionMatrix(ctx.camera.projectionMatrix);
    const ex = ctx.eye.x, ey = ctx.eye.y, wanted = [];
    for (const t of tiles.values()) t.want = false;
    LEVELS.forEach((L, li) => {
      if (ctx.zoom < L.from) return;
      const r = q.r[li], R = Array.isArray(r) ? clamp(D * r[2], r[0], r[1]) : r, n = 2 ** L.z, size = tileToLocal(L.z, 0, 0).size;
      const X = (OX + focus[0] * MERC_PER_M) * n, Y = (OY - focus[1] * MERC_PER_M) * n, k = Math.ceil(R / size), list = [];
      for (let x = Math.floor(X) - k; x <= Math.floor(X) + k; x++) for (let y = Math.floor(Y) - k; y <= Math.floor(Y) + k; y++) {
        const f = tileToLocal(L.z, x, y), cx = f.x0 + size / 2, cy = f.y0 - size / 2;
        const gap = Math.hypot(Math.max(0, Math.abs(cx - focus[0]) - size / 2), Math.max(0, Math.abs(cy - focus[1]) - size / 2)); if (gap > R) continue;
        const key = `${li}/${x}/${y}`, t = tiles.get(key), m = 60;
        bx.min.set(cx - size / 2 - m, cy - size / 2 - m, 0); bx.max.set(cx + size / 2 + m, cy + size / 2 + m, t?.top || (li === 0 ? 420 : li === 1 ? 56 : 22));
        if (!frustum.intersectsBox(bx)) continue;
        list.push({ key, li, x, y, cx, cy, size, d: Math.min(Math.hypot(cx - focus[0], cy - focus[1]), Math.hypot(cx - ex, cy - ey) * 1.1) });
      }
      list.sort((a, b) => a.d - b.d); wanted.push(...list.slice(0, q.max[li]));
    });
    for (const w of wanted) {
      let t = tiles.get(w.key);
      if (!t) { const L = LEVELS[w.li]; t = { key: w.key, li: w.li, x: w.x, y: w.y, cx: w.cx, cy: w.cy, size: w.size, unit: w.size / L.extent, state: 'idle', grow: 0, used: 0 }; tiles.set(w.key, t); }
      t.want = true; t.d = w.d; t.used = frame;
    }
    // nearest first, the skyline level always before the rest
    const todo = [...tiles.values()].filter((t) => t.want && (t.state === 'idle' || (t.state === 'error' && performance.now() > t.retry))).sort((a, b) => a.li - b.li || a.d - b.d);
    for (const t of todo) {
      if (inflight >= q.workers * 3) break;
      const L = LEVELS[t.li], id = nextId++; t.state = 'loading'; pending.set(id, t); inflight++;
      workers[id % workers.length].postMessage({ id, url: dataUrl + L.file, z: L.z, x: t.x, y: t.y, size: t.size, extent: L.extent, low: !q.hq });
    }
    if (tiles.size > q.cache) { const old = [...tiles.values()].filter((t) => !t.want && t.state !== 'loading').sort((a, b) => a.used - b.used); for (let i = 0; i < old.length && tiles.size > q.cache; i++) kill(old[i]); }
  }

  // ---------------------------------------------------------------- landmarks (hand-made)
  const marks = buildLandmarks().map((l) => ({ ...makeMeshes(l.mesh, l.x, l.y), far: l.far }));

  // ---------------------------------------------------------------- shadows
  const sunCam = new THREE.Camera(), sState = { x: 0, y: 0, r: 0, dir: new THREE.Vector3(), t: 0 };
  const lx = new THREE.Vector3(), ly = new THREE.Vector3(), lz = new THREE.Vector3(), view = new THREE.Matrix4(), proj = new THREE.Matrix4();
  function shadows(ctx, focus, D) {
    const s = sState, day = 1 - env.night, on = visible && ctx.zoom > 12.3;
    U.uShadowK.value.w = on ? (0.3 + 0.28 * day) * smooth(12.3, 13.2, ctx.zoom) * Math.min(1, opacity * 1.2) : 0;
    if (!on && s.r) return; // (one pass is always made so that the depth texture exists)
    const R = clamp(D * 1.25, 420, q.hq ? 7000 : 4500), now = performance.now();
    const moved = Math.hypot(focus[0] - s.x, focus[1] - s.y) > s.r * 0.22, zoomed = R / s.r > 1.3 || R / s.r < 0.7;
    if (!(moved || zoomed || shadowDirty || s.dir.angleTo(env.sunDir) > 0.008) || now - s.t < (s.r ? 120 : 0)) return;
    s.x = focus[0]; s.y = focus[1]; s.r = R * 1.15; s.dir.copy(env.sunDir); s.t = now; shadowDirty = false;
    lz.copy(env.sunDir); lx.set(-lz.y, lz.x, 0).normalize(); ly.crossVectors(lz, lx);
    const r = s.r * 1.12, far = 2500 + r * 2.4;
    view.set(lx.x, lx.y, lx.z, 0, ly.x, ly.y, ly.z, 0, lz.x, lz.y, lz.z, 0, 0, 0, 0, 1); const c = new THREE.Vector3(s.x, s.y, 0).applyMatrix4(view);
    proj.set(1 / r, 0, 0, -c.x / r, 0, 1 / r, 0, -c.y / r, 0, 0, -1 / far, c.z / far, 0, 0, 0, 1);
    sunCam.projectionMatrix.multiplyMatrices(proj, view); U.uShadowM.value.copy(sunCam.projectionMatrix); U.uShadowK.value.set(s.x, s.y, s.r, U.uShadowK.value.w);
    const g = ctx.renderer, prev = g.getRenderTarget(), gl = g.getContext(), dr = gl.getParameter(gl.DEPTH_RANGE); // MapLibre narrows the depth range for 3D layers
    g.resetState(); gl.depthRange(0, 1); g.setRenderTarget(rt); g.clear(true, true, false); g.render(shadowScene, sunCam); g.setRenderTarget(prev); g.resetState(); gl.depthRange(dr[0], dr[1]);
  }

  // ---------------------------------------------------------------- frame
  let lastSel = 0; const selM = new THREE.Matrix4();
  function update(ctx) {
    frame++;
    if (wantWater && map.getLayer('water-anchor')) { wantWater = false; waterLayer = createWater({ env, dataUrl }); setTimeout(() => { if (!map.getLayer(waterLayer.id)) map.addLayer(waterLayer, 'water-anchor'); }, 0); }
    const c = map.getCenter(), focus = toLocal(c.lng, c.lat), D = Math.hypot(ctx.eye.x - focus[0], ctx.eye.y - focus[1], ctx.eye.z), now = performance.now();
    U.uEye.value.copy(ctx.eye); if (waterLayer) waterLayer.eye = [ctx.eye.x, ctx.eye.y, ctx.eye.z]; U.uSun.value.copy(env.sunDir); U.uSunCol.value.copy(env.sunColor).multiplyScalar(env.sunIntensity * (1 + 0.3 * env.golden * (1 - env.night))); U.uSky.value.copy(env.skyColor); U.uGround.value.copy(env.groundColor); U.uFog.value.copy(env.fogColor);
    U.uFogK.value.set(Math.max(900, D * 1.05), 1 / Math.max(7000, D * 5.5), env.ambientIntensity, env.night);
    ground.position.x = focus[0]; ground.position.y = focus[1]; const gs = Math.max(60000, D * 30); ground.scale.set(gs, gs, 1);
    if (now - lastSel > 90 && (!selM.equals(ctx.camera.projectionMatrix) || inflight < q.workers * 3)) { lastSel = now; selM.copy(ctx.camera.projectionMatrix); select(ctx, focus, D); }
    let busy = pending.size > 0; const ghost = opacity < 0.995; let nTrees = 0;
    U.uSeason.value.copy(seasonOf(season, ctx.now));
    const order = [...tiles.values()].filter((t) => t.trees).sort((a, b) => a.d - b.d); for (const t of order) { const near = t.want && ctx.zoom > 14.6 && t.d - t.size * 0.7 < q.trees && nTrees < q.maxTrees && opacity > 0.4; const far = t.trees[1] && t.d > 620; t.trees[0].visible = visible && near && !far; if (t.trees[1]) t.trees[1].visible = visible && near && far; if (near) nTrees++; }
    U.uGrow.value = smooth(14.6, 15.4, ctx.zoom);
    const show = (o, on, s) => { const [a, p, sh] = o.meshes; const k = s * ZU; if (a.scale.z !== k) { for (const m of o.meshes) { m.scale.z = k; m.updateMatrix(); } } a.visible = on && s > 0.01 && opacity > 0.004; p.visible = a.visible && ghost; sh.visible = s > 0.01 && (on || o.cast); };
    for (const t of tiles.values()) {
      if (t.state !== 'ready' || !t.obj) continue;
      if (t.want && t.grow < 1) { t.grow = Math.min(1, t.grow + ctx.dt / 0.7); busy = true; if (t.grow === 1) shadowDirty = true; }
      const L = LEVELS[t.li], s = smooth(L.from, L.full, ctx.zoom); t.obj.cast = t.d < sState.r * 1.6 && ctx.zoom > L.from;
      show(t.obj, visible && t.want, s * (1 - (1 - t.grow) ** 3));
    }
    for (const m of marks) show(m, visible && ctx.zoom > m.far, smooth(m.far, m.far + 0.6, ctx.zoom));
    mat.transparent = ghost; mat.depthWrite = !ghost; U.uOpacity.value = opacity;
    shadows(ctx, focus, D);
    if (busy) map.triggerRepaint();
  }
  const api = {
    group, update,
    setOpacity(o) {
      opacity = clamp(o, 0, 1); const see = opacity < 0.6; // see-through city: drop the blurry aerial texture earlier, a clean ground reads better
      if (see !== seeThrough && map.getLayer('aerial')) { seeThrough = see; map.setPaintProperty('aerial', 'raster-opacity', ['interpolate', ['linear'], ['zoom'], ...(see ? [13, 1, 14.2, 0] : [15, 1, 16.7, 0])]); }
      map.triggerRepaint();
    },
    setVisible(v) { visible = !!v; map.triggerRepaint(); },
    setSeason(s) { season = s; map.triggerRepaint(); },
    get loading() { return pending.size > 0 || [...tiles.values()].some((t) => t.want && t.state === 'idle'); },
    stats: () => ({ tiles: tiles.size, visible: [...tiles.values()].filter((t) => t.want).length, pending: pending.size,
      triangles: [...tiles.values()].reduce((n, t) => n + (t.obj?.meshes[0].visible ? t.obj.geo.index.count / 3 : 0) + (t.trees || []).reduce((k, m) => k + (m.visible ? (m.geometry.instanceCount * m.geometry.index.count) / 3 : 0), 0), 0) }),
    dispose() { for (const t of [...tiles.values()]) kill(t); workers.forEach((w) => w.terminate()); rt.dispose(); if (waterLayer && map.getLayer(waterLayer.id)) map.removeLayer(waterLayer.id); group.removeFromParent(); },
  };
  return api;
}

// share of bare trees / autumn colours for New York by date
const SV = new THREE.Vector2();
function seasonOf(s, now) {
  if (s === 'summer') return SV.set(0, 0); if (s === 'winter') return SV.set(0.86, 0.86); if (s === 'autumn') return SV.set(0.15, 0.85);
  const d = new Date(now), y = (d.getMonth() + (d.getDate() - 1) / 31); // 0..12
  const bare = Math.max(smooth(10.1, 11.3, y), 1 - smooth(3.0, 4.2, y)) * 0.86, aut = smooth(9.2, 10.4, y) * 0.86;
  return SV.set(bare, Math.max(bare, aut));
}

function treeGeometry(hq) {
  const pos = [], nor = [], part = [], idx = [];
  const ico = new THREE.IcosahedronGeometry(1, hq ? 1 : 0), P = ico.attributes.position, seen = new Map();
  const add = (x, y, z, nx, ny, nz, p) => { pos.push(x, y, z); nor.push(nx, ny, nz); part.push(p); return pos.length / 3 - 1; };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let v = seen.get(k);
    if (v === undefined) { const r = 1 + 0.16 * Math.sin(x * 7 + z * 5) * Math.cos(y * 6 - z * 3); v = add(x * r * 3.1, y * r * 3.1, 6.6 + z * r * 3.7, x, y, z, 1); seen.set(k, v); }
    idx.push(v);
  }
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, b = a + Math.PI / 2, c = [Math.cos(a), Math.sin(a)], d = [Math.cos(b), Math.sin(b)], w = 0.2, i = add(c[0] * w, c[1] * w, 0, c[0], c[1], 0, 0); add(d[0] * w, d[1] * w, 0, d[0], d[1], 0, 0); add(d[0] * w * 0.7, d[1] * w * 0.7, 4.5, d[0], d[1], 0, 0); add(c[0] * w * 0.7, c[1] * w * 0.7, 4.5, c[0], c[1], 0, 0); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); return g;
}
