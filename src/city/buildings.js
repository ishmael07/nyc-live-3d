// 3D New York: streams baked building tiles, draws them with procedural facades, real sun shadows and trees.
//   const b = createBuildings({ map, env, quality: 'high' | 'low' });  sceneLayer.addModule(b);
import { hills } from '../height.js';
import { dataUrl as kept } from './source.js';
import { liftAt, liftIn } from '../walk/hills.js';
import { wordTexture } from './words.js';
import * as THREE from 'three';
import { OX, OY, MERC_PER_M, toLocal } from '../geo.js';
import { COMMON, BUILD_VS, BUILD_FS, DEPTH_FS, GROUND_VS, GROUND_FS, TWIG_VS, TWIG_FS } from './shaders.js';
import { createKerbs } from './kerbs.js';
import { createHorizon } from './horizon.js';
import { AIR, airy, forMap } from '../air.js';
import { createScreens, glows } from './screens.js';
import { N as KINDS, KIND, FRONTS } from './kinds.js';
import { LEVELS as SIZES } from './record.js';
import { shares, hourOf, off } from '../walk/city/skin/hours.js';
import { ZU, CELLS } from './mesh.js';
import { createWater } from './water.js';
import { CUT, cutVersion, folded } from '../walk/gfx/cut.js';
import { year } from '../year.js';

const MID = toLocal(-73.9835, 40.7562), DRY = { cloud: 0.25, rain: 0, snow: 0, fog: 0, wet: 0, white: 0 }; // Midtown, whose glow stands over the city at night (walk/light.js); the day until its weather is known
const HIGHEST = 125; // metres: the hills of the city
const base = () => new URL('data/map/', document.baseURI).href;
const LEVELS = [
  { from: 10.2, full: 11 }, { from: 12.2, full: 13 }, { from: 13.9, full: 14.5, kerbs: 'kerbs.pmtiles' },
].map((l, i) => ({ ...l, z: SIZES[i].z, extent: SIZES[i].extent, file: 'houses.pmtiles' }));
const Q = {
  high: { shadow: 2048, r: [40000, [3500, 11000, 3], [1500, 4200, 2.4]], max: [40, 24, 44], cache: 110, trees: 3000, maxTrees: 16, cars: 1700, fine: 1300, twigs: 420, upload: 1.6e6, workers: 2, hq: true },
  low: { shadow: 1024, r: [26000, [2200, 5200, 1.7], [600, 1400, 1.2]], max: [24, 10, 8], cache: 44, trees: 520, maxTrees: 4, cars: 420, fine: 500, twigs: 110, upload: 0.7e6, workers: 1, hq: false },
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const byDist = (a, b) => (a.want ? a.d * 0.85 : a.d) - (b.want ? b.d * 0.85 : b.d), byNeed = (a, b) => a.li - b.li || a.d - b.d, byAge = (a, b) => a.used - b.used;
/** The open sky under a sun three degrees high, as the picture on foot develops it (gfx/atmo.js and film.js: snow in the shade 172, 168, 181 of 255, the sky at 30 degrees 176, 181, 199). */
export const LOWSKY = [0.86, 0.93, 1.15];
/** White streets light the walls from below: so much more light comes back from the ground when snow lies all over (0.75 of it instead of 0.2, as in src/walk/gfx/volume.js; about half of the ground lies in the sun), and it is no longer brown. */
export const SNOWLIT = [0.56, 0.57, 0.60]; const tone = new THREE.Color();
const FADE = 0.45, SHADOW_FADE = 0.35, OPACITY_MS = 350, SLICE = 1 << 18; // seconds, seconds, ms, bytes

/** Can what stands in a box (its middle and half its size, metres) throw a shadow into the picture of the shadows? L: the axes of the light, lz towards the sun; where its middle lies along them; half its width. */
export function throwsInto(L, x, y, z, hx, hy, hz) { for (const [a, m] of [[L.lx, L.x], [L.ly, L.y]]) if (Math.abs(a.x * x + a.y * y + a.z * z - m) > L.r + Math.abs(a.x) * hx + Math.abs(a.y) * hy + Math.abs(a.z) * hz) return false; const a = L.lz; return a.x * x + a.y * y + a.z * z + Math.abs(a.x) * hx + Math.abs(a.y) * hy + Math.abs(a.z) * hz > L.z - 1.5 * L.r; }

export function createBuildings({ map, env, quality = 'high', season = 'auto', water = true, dataUrl = base() }) {
  const q = Q[quality] || Q.high;
  const group = new THREE.Group(); group.name = 'city';
  const shadowScene = new THREE.Scene();
  let opacity = 1, opFrom = 1, opTo = 1, opAt = -1e9, visible = true, overlay = true, seeThrough = false, gl = null;

  // ---------------------------------------------------------------- materials
  const shadowTarget = (n) => {
    const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, generateMipmaps: false });
    t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare;
    t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t;
  };
  let rt = shadowTarget(q.shadow), rtOld = shadowTarget(q.shadow); // two maps: a new one is cross-faded over the last one
  const U = {
    uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
    uFogK: { value: new THREE.Vector4(1e5, 1e-5, 1, 0) }, uShadowM: { value: new THREE.Matrix4() }, uShadowK: { value: new THREE.Vector4(0, 0, 1, 0) }, uShadow: { value: rt.depthTexture },
    uShadowM0: { value: new THREE.Matrix4() }, uShadowK0: { value: new THREE.Vector4(0, 0, 1, 0) }, uShadow0: { value: rtOld.depthTexture }, uShadowMix: { value: 1 }, uLow: { value: 0 },
    uAim: { value: new THREE.Vector4() }, uOpacity: { value: 1 }, uWords: { value: wordTexture() }, uGrow: { value: 1 }, uNearR: { value: 0 }, uKind: { value: kindTexture() }, uShare: { value: new THREE.Vector2(1, 1) }, uLit: { value: new THREE.Vector4() }, uCover: { value: new THREE.Vector4() }, uWater: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) }, uWaterB: { value: new THREE.Vector4(0, 0, 1, 1) }, uGlowA: { value: new THREE.Matrix4() }, uGlowB: { value: new THREE.Matrix4() }, uGlowC: { value: new THREE.Matrix4() }, ...CUT, ...AIR,
  };
  glows(12).forEach((p, i) => { const e = [U.uGlowA, U.uGlowB, U.uGlowC][i >> 2].value.elements, k = (i & 3) * 4; e[k] = p[0]; e[k + 1] = p[1]; e[k + 2] = p[2]; e[k + 3] = p.slice(3).reduce((s, v) => s * 64 + Math.round(Math.min(1, v) * 63), 0); }); // the light of the great screens on the fronts across the street
  const defines = q.hq ? { HQ: 1 } : {}, homes = { ...defines, HOMES: 1 }, D2 = THREE.DoubleSide, OUT = q.hq ? D2 : THREE.FrontSide; // a phone draws only the walls that look at the viewer (all of them are wound that way: test/map-houses.test.js): half of what it had to paint; what goes with it is the inner side of parapets
  const housesFS = airy(COMMON + BUILD_FS, 'vW-uEye'), solid = new THREE.ShaderMaterial({ uniforms: U, defines: homes, vertexShader: BUILD_VS, fragmentShader: housesFS, side: OUT });
  const glassy = new THREE.ShaderMaterial({ uniforms: U, defines: homes, vertexShader: BUILD_VS, fragmentShader: housesFS, side: OUT, transparent: true, depthWrite: false }); // fading in, or see-through
  const pre = new THREE.ShaderMaterial({ uniforms: CUT, vertexShader: BUILD_VS, fragmentShader: DEPTH_FS, side: OUT, colorWrite: false, transparent: true });
  const shadowMat = new THREE.ShaderMaterial({ uniforms: CUT, vertexShader: BUILD_VS, fragmentShader: DEPTH_FS, side: D2, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
  const shadowList = [shadowMat]; // a list, so that only the cells that throw something are drawn
  const twigMat = new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: TWIG_VS, fragmentShader: airy(COMMON + TWIG_FS, 'vW-uEye'), side: D2 });

  U.uWater.value.needsUpdate = true;
  fetch(kept(dataUrl + 'water.json')).then((r) => r.json()).then((m) => new THREE.TextureLoader().load(kept(dataUrl + 'water.png'), (t) => { t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; U.uWater.value = t; U.uWaterB.value.set(m.x0, m.y1, m.w, m.h); map.triggerRepaint(); })).catch(() => {});
  let waterLayer = null, wantWater = water; // added on the first frame, when the style is certainly there
  const addWater = () => { if (!map.getLayer(waterLayer.id)) map.addLayer(waterLayer, 'water-anchor'); };

  // ground overlay: building shadows and the air on top of the 2D map
  const ground = new THREE.Mesh(groundGeometry(), new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: GROUND_VS, fragmentShader: COMMON + GROUND_FS, depthTest: false, depthWrite: false, side: D2,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
  ground.position.z = 0.05; ground.frustumCulled = false; ground.renderOrder = -1000; group.add(ground); const horizon = createHorizon(group);

  // ---------------------------------------------------------------- tiles
  // `list` holds a record for every tile in range (loaded or not); `tiles` finds one by its number.
  const tiles = new Map(), list = [], cand = [[], [], []], todo = [], old = [], marks = []; let nextId = 1, inflight = 0, shadowDirty = true, frame = 0, loaded = 0, treesMoved = true, carTiles = 0; let trees = true;
  const workerN = q.hq ? Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) >> 1)) : q.workers, workers = []; const pending = new Map();
  for (let i = 0; i < workerN; i++) { const w = new Worker(new URL('./buildings.worker.js', import.meta.url), { type: 'module' }); w.onmessage = onTile; workers.push(w); }
  workers[workers.length - 1].postMessage({ marks: true });
  function onTile({ data }) {
    if (data.marks) { for (const l of data.marks) { const m = { state: 'uploading', cx: l.x, cy: l.y, unit: l.mesh.unit, far: l.far, size: l.size, gone: l.gone, fade: 0, obj: null, trees: null }; marks.push(m); queueUpload(m, l.mesh); } map.triggerRepaint(); return; }
    if (data.roof) { const r = pending.get(data.id); pending.delete(data.id); if (!r || r.state === 'dead') return; map.triggerRepaint(); if (data.error) { r.state = 'error'; r.retry = performance.now() + 8000; setTimeout(repaint, 8100); } else if (data.mesh) { r.top = data.mesh.top; r.state = 'uploading'; queueUpload(r, data.mesh); } else r.state = 'bare'; return; }
    if (!data.coat || data.trees) inflight--; const t = pending.get(data.id); pending.delete(data.id); if (!t) return; map.triggerRepaint();
    if (t.state === 'dead') return;
    if (data.error && t.state !== 'ready') { t.state = 'error'; t.retry = performance.now() + 4000; setTimeout(repaint, 4100); return; }
    if (data.coat && !data.mesh && t.state === 'ready') { t.asked = false; if (t.tm) { K.dress(t, data.coat); shadowDirty = treesMoved = true; } return; }
    if (data.late) { t.late = performance.now() + 4000; setTimeout(repaint, 4100); } if (t.state === 'ready') { street(t, data); return; } for (const n of ['trees', 'coat', 'lamps', 'cars']) t[n] = data[n] || null; if (data.mesh) { t.top = data.mesh.top; t.state = 'uploading'; queueUpload(t, data.mesh); } else finish(t, null);
  }
  /** The lamps, cars and trees of a tile whose houses stand already: their file had failed when it was asked. */
  function street(t, data) { if (data.error || data.late || !(data.trees || data.lamps || data.cars)) return; for (const n of ['trees', 'coat', 'lamps', 'cars']) t[n] = data[n] || null; K.fill(t); if (t.tm) { t.stood = 0; treesMoved = shadowDirty = true; } if (t.cars) carTiles++; }
  const repaint = () => { selStale = true; map.triggerRepaint(); };

  // The worker's arrays are copied to the GPU in small slices spread over several frames, so a big tile never costs a frame.
  const queue = [];
  const PARTS = [['position4', 'pos', 4], ['wall', 'wall', 2], ['nor', 'nor', 4], ['look', 'look', 4], ['own', 'own', 2], ['home', 'home', 4], ['tint', 'tint', 2], ['index', 'idx', 1]], LAST = PARTS.length - 1;
  const queueUpload = (t, m) => queue.push({ t, m, bufs: [], part: 0, off: 0 });
  function upload() {
    if (!queue.length) return false;
    const t0 = performance.now(); let bytes = 0; gl.bindVertexArray(null);
    while (queue.length && bytes < q.upload && performance.now() - t0 < 2.2) {
      const j = queue[0]; if (j.t.state === 'dead') { j.bufs.forEach((b) => gl.deleteBuffer(b)); queue.shift(); continue; }
      const a = j.m[PARTS[j.part][1]], target = j.part === LAST ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
      if (j.off === 0) { j.bufs.push(gl.createBuffer()); gl.bindBuffer(target, j.bufs[j.part]); gl.bufferData(target, a.byteLength, gl.STATIC_DRAW); } else gl.bindBuffer(target, j.bufs[j.part]);
      const n = Math.min(SLICE / a.BYTES_PER_ELEMENT, a.length - j.off); gl.bufferSubData(target, j.off * a.BYTES_PER_ELEMENT, a, j.off, n); j.off += n; bytes += n * a.BYTES_PER_ELEMENT;
      if (j.off >= a.length) { j.part++; j.off = 0; if (j.part > LAST) { queue.shift(); finish(j.t, j); } }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); return true;
  }
  const glType = (a) => (a instanceof Int16Array ? gl.SHORT : a instanceof Uint16Array ? gl.UNSIGNED_SHORT : a instanceof Int8Array ? gl.BYTE : a instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_BYTE);
  function finish(t, j) {
    if (j) {
      const g = new THREE.BufferGeometry();
      PARTS.forEach(([name, key, n], i) => { const a = j.m[key], b = new THREE.GLBufferAttribute(j.bufs[i], glType(a), n, a.BYTES_PER_ELEMENT, a.length / n); if (i === LAST) g.index = b; else g.setAttribute(name, b); });
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
      const gc = new THREE.BufferGeometry(); gc.index = g.index; for (const k in g.attributes) gc.setAttribute(k, g.attributes[k]); gc.boundingSphere = g.boundingSphere; // the same buffers, but with its own list of cells to draw
      const o = t.obj = { geo: g, geoC: gc, bufs: j.bufs, count: j.m.idx.length, core: j.m.cells ? j.m.cells.at[CELLS * CELLS] : Infinity, cells: j.m.cells, open: null, cutAt: -1, h: -1, a: -1, body: null, pre: null, cast: null };
      o.body = add(new THREE.Mesh(g, glassy), group, 10); o.pre = add(new THREE.Mesh(g, pre), group, 9); o.cast = add(new THREE.Mesh(gc, looks ? looks.castList : shadowList), shadowScene, 0);
      j.m = null;
    }
    K.fill(t); if (t.tm) { t.stood = 0; treesMoved = true; } if (t.cars) carTiles++;
    t.state = 'ready'; t.fade = 0; shadowDirty = true; castVersion++; loaded++;
  }
  const add = (m, parent, order) => { m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; m.visible = false; parent.add(m); return m; };
  // matrix written by hand: scale + position, with the fade in the unused bottom row (read by the vertex shaders)
  function place(m, t, sz, fade) { const e = m.matrix.elements; e[0] = e[5] = t.unit; e[10] = sz; e[12] = t.cx; e[13] = t.cy; e[3] = fade; m.matrixWorldNeedsUpdate = true; }
  const K = createKerbs({ U, defines, group, shadowScene, add, hq: q.hq }), signs = createScreens({ U, defines, add, group, hq: q.hq, pool: K.mat.pool });
  function kill(t) {
    if (t.state === 'ready') loaded--; t.state = 'dead'; tiles.delete(t.key); const i = list.indexOf(t); list[i] = list[list.length - 1]; list.pop();
    if (t.obj) { castVersion++; t.obj.geo.dispose(); t.obj.geoC.dispose(); for (const b of t.obj.bufs) gl.deleteBuffer(b); t.obj.body.removeFromParent(); t.obj.pre.removeFromParent(); t.obj.cast.removeFromParent(); t.obj = null; }
    if (t.tm) treesMoved = true; K.drop(t); bald(t);
  }
  // ---------------------------------------------------------------- what stands on the roofs of the tall houses (roofs.pmtiles)
  // A mesh of its own beside the z15 tile, from where one can see it: a tile that comes is never held up by it, a phone never asks for it, and on foot it is not there (the walk mode has these things itself, nearer and finer). Of its cells only those in the picture are drawn. far: the large things, near: the others.
  const ROOF = { far: q.fine, near: 700, zoom: 14.6 }; let above = false;
  function roof(t, dt, zoom, cast) {
    const want = q.hq && visible && zoom > ROOF.zoom && (!looks || above) && t.d < ROOF.far; let r = t.roof; if (!r) { if (!want || !t.view || t.fade < 1) return false; r = t.roof = { state: 'idle', cx: t.cx, cy: t.cy, size: t.size, unit: t.unit, top: 0, retry: 0, trees: null, obj: null, fade: 0, near: null, open: 0 }; }
    if (want && (r.state === 'idle' || (r.state === 'error' && performance.now() > r.retry))) { const id = nextId++; r.state = 'loading'; pending.set(id, r); workers[id % workers.length].postMessage({ id, roofs: dataUrl + 'roofs.pmtiles', z: 15, x: t.x, y: t.y, size: t.size, extent: SIZES[2].extent }); return true; }
    const o = r.obj; if (!o || r.state !== 'ready') return false; if (!r.near) { const g = new THREE.BufferGeometry(); g.index = o.geo.index; for (const k in o.geo.attributes) g.setAttribute(k, o.geo.attributes[k]); g.boundingSphere = o.geo.boundingSphere; r.near = { geo: g, body: add(new THREE.Mesh(g, clear), group, 10), pre: add(new THREE.Mesh(g, before), group, 9) }; }
    const step = (v, on) => (!t.view || looks ? +on : on ? Math.min(1, v + dt / FADE) : Math.max(0, v - dt / FADE)), a = step(r.fade, want), b = step(r.open, want && t.d < ROOF.near); const busy = a !== r.fade || b !== r.open; if (!looks && ((a > 0) !== (r.fade > 0) || (b > 0) !== (r.open > 0))) shadowDirty = true; r.fade = a; r.open = b;
    part(o, r, o.geo, o.body, o.pre, a, 0, CELLS * CELLS); part(o, r, r.near.geo, r.near.body, r.near.pre, b, CELLS * CELLS, CELLS * CELLS * 2); o.cast.visible = !looks && cast && a > 0; if (o.cast.visible) { o.cast.material = shadowMat; o.geoC.setDrawRange(0, b > 0 ? Infinity : o.core); place(o.cast, r, ZU, 1); } return busy;
  }
  /** The cells from..to of what stands on the roofs, those in the picture; fade: how far they have come. */
  function part(o, r, g, body, before_, fade, from, to) { const f = fade * fade * (3 - 2 * fade), a = f * opacity, on = f > 0 && a > 0.004 && pick(o, r, g, eyeTest, false, from, to) > 0; nearFirst(g, r); body.visible = on; before_.visible = on && !looks && a < 0.999; if (!on) return; place(body, r, ZU, f); place(before_, r, ZU, f); body.material = looks ? looks.list : a < 0.999 ? clear : firm; before_.material = before; }
  const firm = [solid], clear = [glassy], before = [pre];
  function bald(t) { const r = t.roof; if (!r) return; t.roof = null; if (r.state === 'ready') loaded--; r.state = 'dead'; if (r.near) { r.near.geo.dispose(); r.near.body.removeFromParent(); r.near.pre.removeFromParent(); } const o = r.obj; if (!o) return; o.geo.dispose(); o.geoC.dispose(); for (const b of o.bufs) gl.deleteBuffer(b); for (const m of [o.body, o.pre, o.cast]) m.removeFromParent(); r.obj = null; shadowDirty = true; }

  const frustum = new THREE.Frustum(), bx = new THREE.Box3(), TOP = [420, 56, 22];
  function inView(t, m) { const h = t.size / 2 + m; const g = hills.on ? HIGHEST : 0; bx.min.set(t.cx - h, t.cy - h, -1 - g); bx.max.set(t.cx + h, t.cy + h, (t.top || TOP[t.li]) + g); return frustum.intersectsBox(bx); }
  function select(zoom, eye, fx, fy, D) {
    for (let i = 0; i < list.length; i++) list[i].seen = false;
    for (let li = 0; li < 3; li++) {
      const L = LEVELS[li], c = cand[li]; c.length = 0; if (zoom < L.from) continue;
      const r = q.r[li], R = li ? clamp(D * r[2], r[0], r[1]) : r, keep = R * 1.15, n = 2 ** L.z, size = 1 / n / MERC_PER_M, X = Math.floor((OX + fx * MERC_PER_M) * n), Y = Math.floor((OY - fy * MERC_PER_M) * n), k = Math.ceil(keep / size);
      for (let x = X - k; x <= X + k; x++) for (let y = Y - k; y <= Y + k; y++) {
        const cx = ((x + 0.5) / n - OX) / MERC_PER_M, cy = (OY - (y + 0.5) / n) / MERC_PER_M, gx = Math.max(0, Math.abs(cx - fx) - size / 2), gy = Math.max(0, Math.abs(cy - fy) - size / 2), gap = Math.sqrt(gx * gx + gy * gy);
        if (gap > keep) continue;
        const key = (li * 65536 + x) * 65536 + y; let t = tiles.get(key);
        if (gap > R && !(t && t.near)) continue; // tiles enter at R but only leave at 1.15 R
        if (!t) { t = { key, li, x, y, cx, cy, size, unit: size / L.extent, state: 'idle', near: false, seen: false, want: false, view: false, load: false, d: 0, top: 0, used: 0, rank: 0, fade: 0, retry: 0, grow: 0, fine: true, leafy: false, obj: null, trees: null, coat: null, lamps: null, cars: null, tm: null, day: 0, asked: false, late: 0 }; tiles.set(key, t); list.push(t); }
        t.seen = true; const ex = cx - eye.x, ey = cy - eye.y; t.d = Math.min(Math.sqrt((cx - fx) ** 2 + (cy - fy) ** 2), Math.sqrt(ex * ex + ey * ey) * 1.1);
        t.load = (looks && gap < 500) || inView(t, 60 + size * 0.3); if (!t.load) continue; // a margin around the screen is loaded ahead
        if (!inView(t, 60)) t.d = t.d * 1.5 + 300; c.push(t);
      }
      c.sort(byDist); for (let i = 0; i < c.length; i++) c[i].rank = i;
    }
    todo.length = 0; const now = performance.now();
    for (let i = list.length - 1; i >= 0; i--) {
      const t = list[i]; t.near = t.seen; t.want = t.seen && t.load && t.rank < q.max[t.li]; if (t.want) t.used = frame;
      if (t.want && (t.state === 'idle' || (t.state === 'error' && now > t.retry))) todo.push(t); else if (t.want && t.late && now > t.late && t.state === 'ready') { t.late = 0; const L = LEVELS[t.li], id = nextId++; pending.set(id, t); inflight++; workers[id % workers.length].postMessage({ id, kerbs: dataUrl + L.kerbs, z: L.z, x: t.x, y: t.y, size: t.size, x0: t.cx, y0: t.cy, day: (t.day = today()) }); } else if (!t.seen && t.state === 'idle') kill(t);
    }
    todo.sort(byNeed); // the skyline level always before the rest, then nearest first
    for (let i = 0; i < todo.length && inflight < workerN * 3; i++) {
      const t = todo[i], L = LEVELS[t.li], id = nextId++; t.state = 'loading'; pending.set(id, t); inflight++;
      workers[id % workers.length].postMessage({ id, url: dataUrl + L.file, kerbs: L.kerbs && dataUrl + L.kerbs, z: L.z, x: t.x, y: t.y, size: t.size, extent: L.extent, low: !q.hq, x0: t.cx, y0: t.cy, day: (t.day = today()) });
    }
    if (loaded > q.cache) { old.length = 0; for (let i = 0; i < list.length; i++) { const t = list[i]; if (t.state === 'ready' && !t.want && !t.view) old.push(t); } old.sort(byAge); for (let i = 0; i < old.length && loaded > q.cache; i++) kill(old[i]); }
    return todo.length > 0;
  }

  // ---------------------------------------------------------------- bare trees close to the camera get real branches
  const twigGeo = twigGeometry(), twigInst = new THREE.InstancedBufferAttribute(new Float32Array(q.twigs * 4), 4); twigInst.setUsage(THREE.DynamicDrawUsage); twigGeo.setAttribute('inst', twigInst); twigGeo.instanceCount = 0;
  const twigs = add(new THREE.Mesh(twigGeo, twigMat), group, 5), tw = { x: 1e9, y: 0, r: 0 }, NEAR = q.hq ? 125 : 80;
  function nearTrees(eye, dt) {
    const k = U.uNearR, on = trees && !looks && eye.z < 140 && U.uGrow.value > 0; twigs.visible = false;
    if (!on) { k.value = 0; tw.x = 1e9; return false; }
    if (treesMoved || (eye.x - tw.x) ** 2 + (eye.y - tw.y) ** 2 > 36) {
      treesMoved = false; tw.x = eye.x; tw.y = eye.y; const a = twigInst.array; let r = NEAR, n;
      for (;;) { // shrink the circle until the trees in it fit
        n = 0; const rr = (r + 8) ** 2;
        for (let i = 0; i < list.length && n <= q.twigs; i++) {
          const t = list[i]; if (!t.trees || !t.tm || Math.abs(t.cx - eye.x) > t.size / 2 + r + 8 || Math.abs(t.cy - eye.y) > t.size / 2 + r + 8) continue;
          const d = t.trees, ox = t.cx - eye.x, oy = t.cy - eye.y;
          for (let p = 0, c = 3; p < d.length; p += 6, c += 4) { const x = ox + d[p], y = oy + d[p + 1]; if (x * x + y * y > rr || t.coat[c] > 76 || d[p + 5] > 39) continue; if (n >= q.twigs) { n++; break; } a[n * 4] = x + eye.x; a[n * 4 + 1] = y + eye.y; a[n * 4 + 2] = d[p + 3] * 9.4; a[n * 4 + 3] = Math.floor(d[p + 2] * 255); n++; }
        }
        if (n <= q.twigs) break; r *= 0.8;
      }
      tw.r = r; twigGeo.instanceCount = n; twigInst.needsUpdate = true; if (k.value > r) k.value = r;
    }
    k.value = Math.min(tw.r, k.value + dt * 220); twigs.visible = visible && opacity > 0.4 && twigGeo.instanceCount > 0; return k.value < tw.r;
  }

  // ---------------------------------------------------------------- shadows
  const sunCam = new THREE.Camera(), sState = { x: 0, y: 0, r: 0, dir: new THREE.Vector3(), t: 0 };
  const lx = new THREE.Vector3(), ly = new THREE.Vector3(), lz = new THREE.Vector3(), lc = new THREE.Vector3(), view = new THREE.Matrix4(), proj = new THREE.Matrix4();
  function castMap(g, target) { const prev = g.getRenderTarget(), dr = map.painter?.context?.depthRange?.current || gl.getParameter(gl.DEPTH_RANGE); g.resetState(); gl.depthRange(0, 1); g.setRenderTarget(target); g.clear(true, true, false); g.render(shadowScene, sunCam); g.setRenderTarget(prev); g.resetState(); gl.depthRange(dr[0], dr[1]); } // MapLibre narrows the depth range for 3D layers
  function shadows(ctx, fx, fy, D, dt) {
    const s = sState, day = 1 - env.night, on = visible && ctx.zoom > 12.3, K = U.uShadowK.value, mix = U.uShadowMix;
    K.w = U.uShadowK0.value.w = on ? (0.08 + 0.5 * day * (1 - 0.45 * U.uLow.value) /* what the sun gives the level ground then is little */) * smooth(12.3, 13.2, ctx.zoom) * Math.min(1, opacity * 1.2) : 0;
    if (mix.value < 1) { mix.value = Math.min(1, mix.value + dt / SHADOW_FADE); if (mix.value < 1) return true; }
    if (!on && s.r) return false; // (one pass is always made so that the depth texture exists)
    const R = clamp(D * (1.25 + 0.35 * U.uLow.value), 420, q.hq ? 7000 : 4500), now = performance.now(), first = !s.r;
    const moved = Math.hypot(fx - s.x, fy - s.y) > s.r * 0.2, zoomed = R / s.r > 1.3 || R / s.r < 0.7;
    if (!(moved || zoomed || shadowDirty || s.dir.angleTo(env.sunDir) > 0.008)) return false;
    if (!first && !moved && now - s.t < 700) return true; // tiles arrive in bursts: collect them
    if (!first) { const o = rtOld; rtOld = rt; rt = o; U.uShadow0.value = rtOld.depthTexture; U.uShadow.value = rt.depthTexture; U.uShadowM0.value.copy(U.uShadowM.value); U.uShadowK0.value.copy(K); mix.value = 0; }
    s.x = fx; s.y = fy; s.r = R * 1.15; s.dir.copy(env.sunDir); s.t = now; shadowDirty = false;
    lz.copy(env.sunDir); lx.set(-lz.y, lz.x, 0).normalize(); ly.crossVectors(lz, lx);
    const r = s.r * 1.12, far = 2500 + r * 2.4;
    view.set(lx.x, lx.y, lx.z, 0, ly.x, ly.y, ly.z, 0, lz.x, lz.y, lz.z, 0, 0, 0, 0, 1); lc.set(s.x, s.y, 0).applyMatrix4(view);
    proj.set(1 / r, 0, 0, -lc.x / r, 0, 1 / r, 0, -lc.y / r, 0, 0, -1 / far, lc.z / far, 0, 0, 0, 1);
    sunCam.projectionMatrix.multiplyMatrices(proj, view); U.uShadowM.value.copy(sunCam.projectionMatrix); K.x = s.x; K.y = s.y; K.z = s.r;
    LIGHT.x = lc.x; LIGHT.y = lc.y; LIGHT.z = lc.z; LIGHT.r = r; const one = (t, on) => { const o = t.obj; if (o) o.cast.visible = on && o.h > 0 && pick(o, t, o.geoC, lit, true) > 0; }; for (let i = 0; i < list.length; i++) one(list[i], list[i].near && list[i].state === 'ready'); for (let i = 0; i < marks.length; i++) one(marks[i], ctx.zoom > marks[i].far); // a tile of towers is seven kilometres wide: asked how far its middle was, it threw no shadow into most streets close by
    if (first) castMap(ctx.renderer, rtOld); castMap(ctx.renderer, rt);
    return true;
  }

  const LIGHT = { lx, ly, lz, x: 0, y: 0, z: 0, r: 1 }, lit = (x, y, z, hx, hy, hz) => throwsInto(LIGHT, x, y, z, hx, hy, hz);
  const today = () => (season === 'auto' || !season ? Math.floor(year.day * 2) / 2 : typeof season === 'number' ? season : year.at(season));
  /** The lamps of the moment: who is at home at this hour, how strong windows and street lamps look, how much the city lights its own sky. */
  let struck = -1;
  function light(zoom) {
    const k = env.t > 0 ? Math.floor(env.t / 20000) : env.altDeg; if (k !== struck) { struck = k; const [a, b] = shares(hourOf(env)); U.uShare.value.set(a, b * (env.t > 0 ? off(env.t) : 1)); }
    U.uLit.value.set(Math.max(env.glow, env.night * 0.6), Math.max(env.lamps, env.night * 0.2), 0.034 * env.night, 0); K.U.uGrowL.value = U.uGrow.value;
  }
  // ---------------------------------------------------------------- frame (allocates nothing)
  let lastSel = 0, selStale = true, ready = false, cutSeen = 0; const selM = new THREE.Matrix4(), js = { n: 0, sum: 0, max: 0 };
  function start(ctx) {
    ready = true; gl = ctx.renderer.getContext();
    // Every program is built up front instead of at the moment it is first seen, and just as it is drawn later: under the lights of the real scene, those of the shadows into the picture of the shadows. One that is built twice costs its time twice; one that cannot be built makes the walk mode think the graphics card is too weak.
    const g = new THREE.PlaneGeometry(), r = ctx.renderer, was = r.getRenderTarget(); let top = group; while (top.parent) top = top.parent;
    const build = (list, scene) => { const warm = new THREE.Scene(); for (const m of list) { const one = m === K.mat.near || m === K.mat.trim ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m); if (m === K.mat.near) one.setColorAt(0, new THREE.Color()); warm.add(one); } r.compile(warm, ctx.camera, scene); };
    build([solid, glassy, pre, twigMat, signs.mat, ...Object.values(K.mat).filter((m) => m !== K.mat.shade)], top); r.setRenderTarget(rt); build([shadowMat, K.mat.shade], shadowScene); r.setRenderTarget(was);
    if (wantWater && map.getLayer('water-anchor')) { waterLayer = createWater({ env, dataUrl }); waterLayer.eye = [0, 0, 1e4]; setTimeout(addWater, 0); }
  }
  // height scale (tiles rise with the zoom) and alpha of one mesh group
  function show(o, t, on, s, alpha, cast) {
    if (looks) { // on foot: no fading, only the cells one can see
      const k = ZU * (s > 0.5 ? 1 : s); if (o.h !== k || o.a !== 1) { o.h = k; o.a = 1; place(o.body, t, k, 1); place(o.pre, t, k, 1); place(o.cast, t, k, 1); } o.pre.visible = o.cast.visible = false; o.on = s > 0.01 && (cast || on); o.body.material = looks.list; o.body.visible = on && s > 0.01 && pick(o, t, o.geo, eyeTest) > 0; return;
    }
    const cells = q.hq && t.li < 2 && o.cells && t.d < t.size && zoomed > ROOF.zoom, c = !cells && t.d > q.fine * (o.geo.drawRange.count === o.core ? 0.92 : 1) ? o.core : Infinity; if (o.geo.drawRange.count !== c) o.geo.setDrawRange(0, c); // the small things of the houses only near by
    const k = s * ZU, a = alpha * opacity; on = on && s > 0.01 && a > 0.004;
    if (o.h !== k || o.a !== alpha) { o.h = k; o.a = alpha; place(o.body, t, k, alpha); place(o.pre, t, k, alpha); place(o.cast, t, k, alpha); }
    if (cells) { on = on && pick(o, t, o.geo, eyeTest, false, 0, CELLS * CELLS, nearTest) > 0; nearFirst(o.geo, t); o.body.material = a < 0.999 ? clear : firm; o.pre.material = before; } else { o.body.material = a < 0.999 ? glassy : solid; o.pre.material = pre; } // a tile of the tall houses is miles wide, and its middle, which t.d is measured to, mostly far away: there the squares in the picture are drawn, and of those near by the lift houses and tanks too. As a whole tile it left them out nearly everywhere
    o.body.visible = on; o.pre.visible = on && a < 0.999; o.cast.visible = cast && s > 0.01;
  }
  // ---------------------------------------------------------------- on foot: cells instead of whole tiles
  let looks = null, castVersion = 0; const all = [{ start: 0, count: Infinity, materialIndex: 0 }];
  const G2 = [0, 0], eyeTest = (x, y, z, hx, hy, hz) => { liftIn(x, y, hx, hy, G2); bx.min.set(x - hx, y - hy, z + G2[0] - hz); bx.max.set(x + hx, y + hy, z + G2[1] + hz); return frustum.intersectsBox(bx) && !looks?.behind?.(x, y, z, hx, hy, hz); };
  const spot = [0, 0, 0, 0]; let zoomed = 0; /** The same for what only somebody near by can see: as far as t.d of a tile, measured to the square. */
  const nearTest = (x, y, z, hx, hy, hz) => { const [fx, fy, ex, ey] = spot, r = q.fine + (hx + hy) / 2; return Math.min(Math.hypot(x - fx, y - fy), Math.hypot(x - ex, y - ey) * 1.1) < r && eyeTest(x, y, z, hx, hy, hz); };
  /** Notes for one mesh which cells pass the test (middle and half size of a box in metres); returns how many triangles that is. */
  function pick(o, t, g, test, whole, from = 0, to = CELLS * CELLS * 2, small = null) {
    const c = o.cells, H = (t.size || 300) / 2 + 60, top = (t.top || 460) / 2 + 1; if (!test(t.cx, t.cy, top - 1, H, H, top)) { g.groups = none; return 0; } if (!c) { g.groups = all; return o.count / 3; }
    if (o.cutAt !== cutVersion) { // leave out cells whose houses are all drawn by the new layer
      o.cutAt = cutVersion; o.open = null; if (CUT.uCutK.value.z > 0 && Math.max(Math.abs(t.cx - CUT.uCutP.value.x), Math.abs(t.cy - CUT.uCutP.value.y)) < t.size / 2 + 900) { o.open = new Uint8Array(CELLS * CELLS * 2); for (let i = 0; i < o.open.length; i++) for (let e = c.el[i]; e < c.el[i + 1]; e++) if (c.els[e * 2] === -32768 || !folded(t.cx + c.els[e * 2] * t.unit, t.cy + c.els[e * 2 + 1] * t.unit)) { o.open[i] = 1; break; } }
    }
    const pool = (g.pool ||= []), G = (g.runs ||= []), B = c.box; let n = 0, tri = 0, end = -1e9; if (small) to += CELLS * CELLS; for (let i = from; i < to; i++) { if (small && i === CELLS * CELLS) test = small;
      const a = c.at[i], m = c.at[i + 1] - a; if (!m || (o.open && !whole && !o.open[i])) continue; const b = i * 5, hx = (B[b + 2] - B[b]) / 2, hy = (B[b + 3] - B[b + 1]) / 2, hz = B[b + 4] / 2 + 1; if (!test(t.cx + B[b] + hx, t.cy + B[b + 1] + hy, hz - 1, hx, hy, hz)) continue;
      if (a - end < 900) { const q = G[n - 1]; tri += (a - end + m) / 3; q.count = a + m - q.start; } else { const q = (pool[n] ||= { start: 0, count: 0, materialIndex: 0 }); q.start = a; q.count = m; G[n++] = q; tri += m / 3; } end = a + m;
    }
    G.length = n; g.groups = G; return tri;
  }
  const none = [];
  /** The rows of cells run from south to north. Seen from the north they are drawn the other way round: what hides others comes first, and nothing is reckoned for walls that a nearer house covers. */
  function nearFirst(g, t) { if (spot[3] > t.cy && g.groups.length > 1) g.groups.reverse(); }
  function eachCast(test, mats, whole = false) {
    let n = 0; const one = (t) => { const o = t.obj; if (!o || t.state !== 'ready') return; o.cast.visible = false; if (!o.on) return; const k = pick(o, t, o.geoC, test, whole); if (k) { o.cast.visible = true; o.cast.material = mats; n += k; } };
    for (let i = 0; i < list.length; i++) one(list[i]); for (let i = 0; i < marks.length; i++) one(marks[i]); return n;
  }
  /** Which houses throw a shadow into a box of light (test as in pick); returns the number of triangles. */
  const cast = (test) => (looks ? eachCast(test, looks.castList) : 0);
  /** The houses around `at` in front of a camera, for the panorama that windows mirror. */
  const mirror = (cam, at, mat, wide = false) => { if (!looks) return 0; mirrorF.setFromProjectionMatrix(mirrorM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return eachCast((x, y, z, hx, hy, hz) => { const dx = Math.max(0, Math.abs(x - at.x) - hx), dy = Math.max(0, Math.abs(y - at.y) - hy); const d2 = dx * dx + dy * dy; if (d2 > 420 * 420 && !(wide && d2 < 4500 * 4500 && z + hz > Math.sqrt(d2) * 0.022)) return false; bx.min.set(x - hx, y - hy, z - hz); bx.max.set(x + hx, y + hy, z + hz); return mirrorF.intersectsBox(bx); }, [mat], true); };
  const mirrorM = new THREE.Matrix4(), mirrorF = new THREE.Frustum();
  function update(ctx) {
    const t0 = performance.now(); frame++; if (!ready) start(ctx); if (cutSeen !== cutVersion) { cutSeen = cutVersion; shadowDirty = true; }
    const e = ctx.eye, zoom = ctx.zoom, dt = Math.min(ctx.dt, 0.066), c = map.transform?.center || map.getCenter();
    const fx = ((180 + c.lng) / 360 - OX) / MERC_PER_M, fy = (OY - (0.5 - Math.log(Math.tan(Math.PI / 4 + (c.lat * Math.PI) / 360)) / (2 * Math.PI))) / MERC_PER_M, D = Math.sqrt((e.x - fx) ** 2 + (e.y - fy) ** 2 + e.z ** 2);
    let busy = false;
    if (opacity !== opTo) { const k = Math.min(1, (t0 - opAt) / OPACITY_MS); opacity = k >= 1 ? opTo : opFrom + (opTo - opFrom) * k * k * (3 - 2 * k); busy = true; }
    U.uOpacity.value = opacity;
    if (waterLayer) { waterLayer.eye[0] = e.x; waterLayer.eye[1] = e.y; waterLayer.eye[2] = e.z; }
    U.uEye.value.copy(e); U.uSun.value.copy(env.sunDir); U.uSunCol.value.copy(env.sunColor).multiplyScalar(env.sunIntensity * (1 + 0.42 * (1 - env.night)) /* sunny concrete stands at three quarters of white, as on foot (light.js) */); { const low = U.uLow.value = env.golden * (1 - env.night), c = U.uSunCol.value; c.r *= 1 + 0.18 * low; c.g *= 1 + 0.08 * low; c.b *= 1 - 0.3 * low; U.uSky.value.copy(env.skyColor).lerp(tone.setRGB(...LOWSKY), low); } /* under a low sun the light is orange and the shade is blue */ { const day = 1 - env.night, c = U.uSunCol.value, l = c.r * 0.21 + c.g * 0.72 + c.b * 0.07; c.lerp(tone.setRGB(l, l, l), 0.42 * day * (1 - env.golden)); /* the white of the picture lies near the sun, as on foot (whiteOf() in src/walk/gfx/atmo.js): grey stone at noon is grey, not tan */ U.uGround.value.copy(env.groundColor).lerp(tone.setRGB(...SNOWLIT), U.uCover.value.x * day); if (U.uLow.value > 0) U.uGround.value.lerp(tone.setRGB(0.40, 0.40, 0.45), 0.6 * U.uLow.value); /* the street lies in the shade then, it throws back the sky */ } U.uFog.value.copy(env.fogColor);
    U.uFogK.value.set(0, 0, env.ambientIntensity * (1 - 0.1 * (1 - env.night)), env.night); /* beside the photographed city and under the ground there is no air of ours */ forMap({ t: env.t, alt: env.altDeg, az: env.az, weather: env.sky || DRY, eye: [e.x, e.y, e.z], D, town: [MID[0] - fx, MID[1] - fy], on: visible });
    ground.position.x = fx; ground.position.y = fy; const gs = Math.max(60000, D * 30); ground.scale.set(gs, gs, 1); ground.visible = visible && overlay; horizon.update(e, gs, ground.visible && (!!ctx.tunnel || !map.getPitch || map.getPitch() > 66));
    light(zoom);
    U.uGrow.value = smooth(14.6, 15.4, zoom);

    if (upload()) busy = true;
    frustum.setFromProjectionMatrix(ctx.camera.projectionMatrix); spot[0] = fx; spot[1] = fy; spot[2] = e.x; spot[3] = e.y; zoomed = zoom;
    const turned = !selM.equals(ctx.camera.projectionMatrix);
    if ((turned || selStale) && visible) { if (t0 - lastSel > 90) { lastSel = t0; selM.copy(ctx.camera.projectionMatrix); selStale = select(zoom, e, fx, fy, D); } busy = true; }

    const treesOn = trees && !looks && visible && zoom > 14.4 && opacity > 0.4, day = today(); let askedN = 0;
    for (let i = 0; i < list.length; i++) {
      const t = list[i]; if (t.state !== 'ready') continue;
      const L = LEVELS[t.li], goal = t.near && (t.want || !t.load) ? 1 : 0; t.view = inView(t, 60);
      if (t.fade !== goal) { if (!t.view) t.fade = goal; else { t.fade = goal ? Math.min(1, t.fade + dt / FADE) : Math.max(0, t.fade - dt / FADE); busy = true; } } // nobody sees tiles off screen: no fade there
      if (t.obj) show(t.obj, t, visible && t.view && t.fade > 0, smooth(L.from, L.full, zoom), t.fade * t.fade * (3 - 2 * t.fade), t.near && (looks || t.d < sState.r * 1.6));
      if (t.li === 2 && roof(t, dt, zoom, t.d < sState.r * 1.6)) busy = true;
      if (t.tm) {
        t.leafy = treesOn && t.near && t.rank < q.maxTrees + (t.leafy ? 2 : 0) && t.d - t.size * 0.7 < q.trees * (t.leafy ? 1.12 : 1);
        const g = t.leafy ? 1 : 0; if (t.grow !== g) { t.grow = !t.view ? g : g ? Math.min(1, t.grow + dt / 0.6) : Math.max(0, t.grow - dt / 0.6); if (t.view) busy = true; if (t.grow === g) shadowDirty = true; }
        K.trees(t, t.grow * t.grow * (3 - 2 * t.grow), t.view, t.d, t.d < sState.r * 1.3);
        if (t.day !== day && !t.asked && t.leafy && askedN < 2) { t.asked = true; t.day = day; askedN++; const id = nextId++; pending.set(id, t); workers[id % workers.length].postMessage({ id, wear: t.trees, x0: t.cx, y0: t.cy, day }); }
      }
      if (t.lm || t.cm) K.street(t, visible && !looks && t.view && t.fade > 0.3 && opacity > 0.4, t.d, U.uLit.value.y > 0.01 || U.uLit.value.x > 0.01, zoom > 15 && t.d < q.cars, zoom > 15.4);
    }
    for (let i = 0; i < marks.length; i++) { const m = marks[i]; if (m.state !== 'ready') continue; if (m.fade < 1) { m.fade = Math.min(1, m.fade + dt / FADE); busy = true; } const on = zoom > m.far && !(looks && m.gone); show(m.obj, m, visible && on, smooth(m.far, m.far + 0.6, zoom), m.fade, on); }
    if (nearTrees(e, dt)) busy = true; signs.update(visible && !looks && opacity > 0.4, zoom, e, ctx.renderer, repaint);
    if (!looks && shadows(ctx, fx, fy, D, dt)) busy = true;
    if (busy || pending.size) map.triggerRepaint();
    const ms = performance.now() - t0; js.n++; js.sum += ms; if (ms > js.max) js.max = ms;
  }
  const api = {
    group, update, uniforms: U, shadowScene, cast, mirror, get castVersion() { return castVersion + cutVersion * 1e4; },
    /** On foot: `l` = { solid, cast } holds the materials of the walk mode, which the map must never see; null gives the map its own back. */
    walk(l) {
      looks = l; if (!l) above = false; selStale = true; for (const t of list) { const o = t.roof?.obj; if (o) o.cast.visible = false; } for (const t of [...list, ...marks]) if (t.obj) { const o = t.obj; o.h = -1; o.geo.groups = []; o.geoC.groups = []; o.geo.setDrawRange(0, Infinity); o.cutAt = -1; o.cast.material = looks ? looks.castList : shadowList; o.body.material = looks ? looks.list : solid; o.cast.visible = false; }
      if (!looks) shadowDirty = true; map.triggerRepaint();
    },
    /** The walk mode looks at the city from above (src/walk/above.js): what stands on the roofs beyond its own houses stays. */
    setAbove(v) { above = v; map.triggerRepaint(); },
    /** The sheet of shadows and air over the flat map (walk mode has its own ground). */
    setOverlay(v) { overlay = v; },
    /** Walk mode grows its own trees. */
    setTrees(v) { trees = v; treesMoved = shadowDirty = true; map.triggerRepaint(); },
    /** Eases to the new opacity in 350 ms (at once before the first frame, or with `now`). */
    setOpacity(o, now = false) {
      o = clamp(o, 0, 1); if (o !== opTo) { opFrom = opacity; opTo = o; opAt = performance.now(); } if (now || !ready) opacity = opFrom = opTo = o;
      const see = o < 0.6; // see-through city: drop the blurry aerial texture earlier, a clean ground reads better
      if (see !== seeThrough && map.getLayer('aerial')) { seeThrough = see; map.setPaintProperty('aerial', 'raster-opacity', ['interpolate', ['linear'], ['zoom'], ...(see ? [13, 1, 14.2, 0] : [15, 1, 16.7, 0])]); }
      map.triggerRepaint();
    },
    /** The thing being followed (metres), or nothing: buildings in front of it open up. */
    setAim(p, dt) { const a = U.uAim.value; if (p) { a.x = p[0]; a.y = p[1]; a.z = p[2] + 2 + (hills.on ? liftAt(p[0], p[1]) : 0); } a.w = Math.max(0, Math.min(1, a.w + (p ? dt : -dt) / 0.5)); },
    setVisible(v) { visible = !!v; selStale = true; map.triggerRepaint(); },
    /** The parked cars within R metres of a place: [distance, x, y, direction, body, paint], see kerbs.js. */
    carPaint: [K.mat.near, K.mat.trim],
    parked(x0, y0, R) { const o = []; for (const t of list) { const a = t.cars; if (!a || Math.abs(t.cx - x0) > t.size / 2 + R || Math.abs(t.cy - y0) > t.size / 2 + R) continue; for (let i = 0; i < a.length; i += 4) { const x = t.cx + a[i], y = t.cy + a[i + 1], d = Math.hypot(x - x0, y - y0); if (d < R) o.push([d, x, y, a[i + 2], a[i + 3] % 8, Math.floor(a[i + 3] / 8)]); } } return o; },
    /** Grows whenever a tile with parked cars has come: whoever holds a list of them asks again. */
    get carTiles() { return carTiles; },
    /** parked.js draws the cars in this circle, with wheels. */
    nearCars(x, y, r) { K.U.uCarNear.value.set(x, y, r); },
    /** 'auto': the day that the whole city shows (year.js); a season or a day of the year: only here. */
    setSeason(s) { season = s; map.triggerRepaint(); },
    /** snow on what is level, wet, snow in the air, all 0..1: city/today.js. */
    setCover(white, wet, falling = 0) { U.uCover.value.set(white, wet, falling, 0); },
    get loading() { return pending.size > 0 || queue.length > 0 || selStale || U.uShadowMix.value < 1 || shadowDirty; },
    /** js: main-thread milliseconds spent in update() since the last call */
    stats() {
      let tri = 0, vis = 0, roofs = 0; for (const t of list) { const r = t.roof; if (r?.state === 'ready') for (const m of [r.obj.body, r.near?.body]) if (m?.visible) for (const g of m.geometry.groups) roofs += g.count / 3; if (t.obj?.body.visible) { vis++; tri += (Array.isArray(t.obj.body.material) ? t.obj.geo.groups.reduce((n, g) => n + Math.min(g.count, t.obj.count), 0) : Math.min(t.obj.count, t.obj.geo.drawRange.count)) / 3; } for (const m of [...(t.tm || []), ...(t.lm || []), t.cm]) if (m?.visible && m.parent === group) tri += (m.geometry.instanceCount * m.geometry.index.count) / 3; } if (twigs.visible) tri += (twigGeo.instanceCount * twigGeo.index.count) / 3;
      const r = { tiles: loaded, visible: vis, pending: pending.size + queue.length, triangles: Math.round(tri + roofs), roofs, twigs: twigGeo.instanceCount, js: { frames: js.n, avg: +(js.sum / Math.max(1, js.n)).toFixed(3), max: +js.max.toFixed(2) } }; js.n = js.sum = js.max = 0; return r;
    },
    dispose() { while (list.length) kill(list[0]); workers.forEach((w) => w.terminate()); rt.dispose(); rtOld.dispose(); K.dispose(); signs.dispose(); if (waterLayer && map.getLayer(waterLayer.id)) map.removeLayer(waterLayer.id); group.removeFromParent(); },
  };
  return api;
}

// a huge plane that is finely divided near its middle, so that positions stay exact at the viewer's feet
function groundGeometry() { const g = new THREE.PlaneGeometry(2, 2, 16, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXY(i, Math.sign(p.getX(i)) * p.getX(i) ** 4, Math.sign(p.getY(i)) * p.getY(i) ** 4); return g; }

// A leafless street tree made of tapered strips that turn towards the viewer; `position` = point on the branch, `axis` = its direction, `side` = +-1, `rad` = radius.
function twigGeometry() {
  const pos = [], axis = [], side = [], rad = [], idx = []; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const strip = (a, b, r0, r1) => { const d = b.clone().sub(a).normalize(), i = side.length; for (const [p, r] of [[a, r0], [b, r1]]) for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); axis.push(d.x, d.y, d.z); side.push(s); rad.push(r); } idx.push(i, i + 1, i + 3, i, i + 3, i + 2); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 0, 1);
  const grow = (a, dir, len, r, lv) => {
    const mid = a.clone().addScaledVector(dir, len * 0.5), bend = dir.clone().addScaledVector(up, 0.22).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.35)).normalize(), end = mid.clone().addScaledVector(bend, len * 0.5);
    strip(a, mid, r, r * 0.8); strip(mid, end, r * 0.8, lv === 3 ? 0.004 : r * 0.55); if (lv === 3) return;
    const n = [7, 4, 3][lv], ph = rnd() * 6.3;
    for (let k = 0; k < n; k++) {
      const f = lv === 0 ? 0.5 + (0.5 * k) / (n - 1) : 0.35 + (0.65 * (k + 1)) / n, from = f < 0.5 ? a.clone().lerp(mid, f * 2) : mid.clone().lerp(end, f * 2 - 1), az = ph + k * 2.4, ax = f < 0.5 ? dir : bend;
      const u = Math.abs(ax.z) < 0.9 ? V(0, 0, 1).cross(ax).normalize() : V(1, 0, 0), w = ax.clone().cross(u), sp = lv === 0 ? 0.95 - 0.35 * f : 0.75;
      grow(from, ax.clone().addScaledVector(u, Math.cos(az) * sp).addScaledVector(w, Math.sin(az) * sp).normalize(), len * [0.62, 0.56, 0.6][lv] * (0.8 + 0.4 * rnd()), r * [0.5, 0.5, 0.5][lv], lv + 1);
    }
  };
  grow(V(0, 0, -0.1), V(0, 0, 1), 6.4, 0.17, 0);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('axis', new THREE.Float32BufferAttribute(axis, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setAttribute('rad', new THREE.Float32BufferAttribute(rad, 1)); g.setIndex(idx); return g;
}

/** The measures of the kinds of houses for the shader: 8 x 28 numbers of four (kinds.js), then the fronts of glass, 16 for each of three kinds, in the sixth column as well. */
function kindTexture() { const a = new Float32Array((KINDS + 48) * 32); a.set(KIND); for (let i = 0; i < 48; i++) a.set(FRONTS.slice(i * 4, i * 4 + 4), (KINDS + i) * 32 + 20); const t = new THREE.DataTexture(a, 8, KINDS + 48, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
