// "Real city": Google's Photorealistic 3D Tiles under our own trains, buses and stations. Loaded only when switched on,
// because every fresh load of Google's root file counts against the key's monthly allowance.
//   * Google's city is a globe with real hills; the rest of this app is flat. While drawing, each vertex is lowered by the
//     ground height there (public terrain data, not measured from the tiles), so the streets land on our z = 0.
//   * It has its own map layer below the subway lines, sharing the renderer and depth buffer of the main 3D scene.
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { TilesRenderer, WGS84_ELLIPSOID } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin, GLTFExtensionsPlugin } from '3d-tiles-renderer/plugins';
import { createPhotoGround } from './photo-ground.js';
import { dataUrl as kept } from './source.js';
import { MERC_PER_M, OX, OY, ORIGIN, toLocal } from '../geo.js';

const RAD = Math.PI / 180, PUSH = 0.7; // metres the photo surface gives way, so wheels are not buried in a bumpy street
// sets a vertex of Google's round, hilly city down on our flat one
const BEND = 'vec2 dA = mvPosition.xy - uAnchor.xy; mvPosition.z += uAnchor.z - texture2D(uT, mvPosition.xy * uTk.xy + uTk.zw).r * 127.5 + dot(dA, dA) / 12742000.;';
const seaLevel = (x, y) => -32.66 + 2.2e-5 * x + 0.9e-5 * y; // sea level above Google's reference ellipsoid around New York

export async function createPhotoCity({ map, sc, key, baseUrl, low, onProgress, onReady, onError, onCredits }) {
  const T = await loadTerrain(`${baseUrl}data/map/`);
  const U = { uT: { value: T.texture }, uTk: { value: T.uv }, uAnchor: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector3() }, uSee: { value: 1 }, uHaze: { value: new THREE.Vector4(0.66, 0.75, 0.86, 1 / 9000) }, uAim: { value: new THREE.Vector4() } };
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false;
  const tiles = new TilesRenderer();
  const auth = new GoogleCloudAuthPlugin({ apiToken: key }); tiles.registerPlugin(auth);
  let status = 0; const get = auth.auth.fetch.bind(auth.auth); // remember why Google said no
  auth.auth.fetch = async (u, o) => { if (auth.auth.sessionToken) return get(u, o); const w = new URL(u); w.searchParams.set('key', key); const r = await fetch(w, o); status = r.status; if (!r.ok) throw new Error(`Google answered ${r.status}`); const j = await r.json(); auth.auth.sessionToken = new URLSearchParams(JSON.stringify(j).match(/\?([^"]*session=[^"]*)/)?.[1] || '').get('session'); return j; };
  const draco = new DRACOLoader().setDecoderPath(`${baseUrl}draco/`); draco.setWorkerLimit(Math.max(2, Math.min(low ? 3 : 8, (navigator.hardwareConcurrency || 4) - 1))); draco.preload();
  tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco, metadata: false }));
  const sharp = low ? 30 : 18, mem = tiles.lruCache; let ease = 1, eased = 0; // sharp: allowed blur in pixels; ease: more blur while memory is short
  tiles.errorTarget = sharp; tiles.downloadQueue.maxJobsPerOrigin = low ? 24 : 48; tiles.parseQueue.maxJobs = low ? 6 : 12;
  // Google stores every place at some twenty sizes, from the whole globe down. Only pieces of the wanted size are fetched, in up to
  // three passes: rough, good, sharp. Pieces just outside the view come along too (the camera turns), except the huge ones.
  tiles.loadAncestors = false; tiles.loadSiblings = true; const PASS = [18, 4, 1]; let pass = 0, racing = false, share = 0;
  const queue = tiles.queueTileForDownload.bind(tiles);
  tiles.queueTileForDownload = (t) => { if (t.internal.hasRenderableContent && !t.traversal.inFrustum && (t.geometricError > 700 || !ready)) return; queue(t); };
  // how much of the view is standing at the size wanted now
  function covered() { let n = 0, ok = 0; const walk = (t) => { const v = t.traversal; if (!v || !v.used || !v.inFrustum || v.lastFrameVisited !== tiles.frameCount) return; if (v.isLeaf && !t.internal.hasUnrenderableContent) { n++; if (t.internal.loadingState === 4 || !t.internal.hasContent) ok++; return; } let any = false; for (const c of t.children) if (c.traversal?.used) { any = true; walk(c); } if (!any && t.internal.hasUnrenderableContent) n++; }; if (tiles.root) walk(tiles.root); return n ? ok / n : 0; }
  // in view before out of view, the map of pieces before the pieces, near before far (the queue takes from the end)
  const order = (a, b) => { const A = a.traversal, B = b.traversal; if (!A || !B) return A ? 1 : B ? -1 : 0; if (A.used !== B.used) return A.used ? 1 : -1; if (A.inFrustum !== B.inFrustum) return A.inFrustum ? 1 : -1; const u = a.internal.hasUnrenderableContent, v = b.internal.hasUnrenderableContent; if (u !== v) return u ? 1 : -1; return A.distanceFromCamera > B.distanceFromCamera ? -1 : A.distanceFromCamera < B.distanceFromCamera ? 1 : 0; };
  tiles.downloadQueue.priorityCallback = tiles.parseQueue.priorityCallback = order;
  if (low) { mem.maxBytesSize = 230e6; mem.minBytesSize = 170e6; }
  // Street level needs many small pieces. If they do not fit in memory, ask for a slightly softer picture instead of none.
  function fit(t) {
    if (t - eased < 700) return; const s = tiles.stats;
    if (s.refused > 0 && !s.downloading && !s.parsing && ease < 6) ease *= 1.35; else if (ease > 1 && !s.refused && mem.resourceTracker.getTotalBytes() < mem.maxBytesSize * 0.45) ease = Math.max(1, ease / 1.2); else return;
    eased = t;
  }
  scene.add(tiles.group);

  const patch = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('void main() {', `uniform sampler2D uT; uniform vec4 uTk, uAnchor; uniform vec3 uEye; varying vec3 vP;\nvoid main() {`).replace('#include <project_vertex>', `
      vec4 mvPosition = modelMatrix * vec4(transformed, 1.);
      ${BEND}
      vP = mvPosition.xyz; /*hill:level*/gl_Position = projectionMatrix * mvPosition;
      vec4 back = projectionMatrix * vec4(mvPosition.xyz + normalize(mvPosition.xyz - uEye) * ${PUSH.toFixed(1)}, 1.);
      if (gl_Position.w > .5) gl_Position.z = back.z / back.w * gl_Position.w;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(.3, .59, .11)); // open up the deep blue shadows, then let the air take over with distance
        c += (vec3(.40, .37, .33) - c * .35) * .22 * smoothstep(.42, .0, l); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.06);
        float d = length(vP - uEye) * uHaze.w, k = 1. - exp(-d * d * 1.6 - d * .28); gl_FragColor.rgb = mix(c, uHaze.rgb, clamp(k, 0., 1.)); }`).replace('void main() {', `uniform vec4 uHaze; uniform float uSee; uniform vec4 uAim; uniform vec3 uEye; varying vec3 vP;\nvoid main() {
      float see = uSee;
      if (uAim.w > 0. && vP.z > 8.) { // a building between you and the vehicle you follow gives way (uAim: where it is, and how much)
        vec3 d = uAim.xyz - uEye; float l = length(d), t = dot(vP - uEye, d) / (l * l), r = l * mix(.2, .045, clamp(t, 0., 1.));
        float hole = smoothstep(1., .7, length(vP - uEye - d * t) / r) * smoothstep(.98, .86, t) * smoothstep(8., 12., vP.z);
        see *= 1. - uAim.w * hole;
      }
      if (see < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= see) discard;`);
  };
  const dress = (o) => {
    if (!o.material) return; const was = o.material, m = new THREE.MeshBasicMaterial({ map: was.map, side: was.side, vertexColors: was.vertexColors, color: was.color });
    /*hill:level*/ m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'photo'; if (m.map) { m.map.anisotropy = low ? 2 : 8; m.map.needsUpdate = true; } o.material = m; o.frustumCulled = false; was.map = null; was.dispose();
  };
  const ground = createPhotoGround(U, BEND); let version = 0; tiles.addEventListener('tile-visibility-change', () => version++);
  tiles.addEventListener('load-model', (e) => { e.scene.traverse(dress); map.triggerRepaint(); });
  let ready = false, dead = false, bad = 0;
  tiles.addEventListener('load-error', (e) => {
    if (!e.tile || (!ready && ++bad > 8)) fail(status);
  });
  const fail = (s) => { if (dead) return; dead = true; onError(s); };

  // a normal perspective camera equal to the map's own (which only comes as one combined matrix)
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), F = new THREE.Vector3();
  function syncCamera(P, eye) {
    const e = P.elements, row = (v, i) => v.set(e[i], e[i + 4], e[i + 8]); row(F, 3); const k = F.length(); F.divideScalar(k);
    row(X, 0); X.addScaledVector(F, -X.dot(F)).normalize(); row(Y, 1); Y.addScaledVector(F, -Y.dot(F)).normalize();
    cam.matrixWorld.makeBasis(X, Y, F.negate()).setPosition(eye); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    cam.projectionMatrix.multiplyMatrices(P, cam.matrixWorld).multiplyScalar(1 / k); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  // stand the globe on the spot being looked at
  const at = [NaN, NaN], M = new THREE.Matrix4(), G = tiles.group;
  function anchor(lng, lat) {
    const [x, y] = toLocal(lng, lat); if (Math.hypot(x - at[0], y - at[1]) < 25) return; at[0] = x; at[1] = y;
    const h = T.height(x, y), s = Math.cos(ORIGIN[1] * RAD) / Math.cos(lat * RAD);
    WGS84_ELLIPSOID.getEastNorthUpFrame(lat * RAD, lng * RAD, seaLevel(x, y) + h, M);
    G.matrixAutoUpdate = false; G.matrix.copy(M.invert()).premultiply(new THREE.Matrix4().makeScale(s, s, s)).premultiply(new THREE.Matrix4().makeTranslation(x, y, 0));
    G.updateMatrixWorld(true); U.uAnchor.value.set(x, y, h, 0);
  }
  function step() {
    tiles.errorTarget = sharp * ease * PASS[pass]; tiles.errorFalloff = tiles.errorTarget * 2.2; tiles.update(); share = covered(); const idle = !(tiles.stats.downloading + tiles.stats.parsing + tiles.stats.queued);
    if (racing && ready) pass = Math.min(pass, 1); else if (share > (ready ? 0.8 : 0.93) || (idle && share > 0.5)) { if (pass < 2) { pass++; share = 0; } } else if (ready && pass === 2 && share < 0.3) pass = 1; // flown somewhere new: rough first
  }
  let credits = '', first = 0, lastT = 0; const was = new THREE.Vector3();
  const layer = {
    id: 'photo', type: 'custom', renderingMode: '3d',
    render(gl, args) {
      if (dead) return; const f = sc.begin(args), c = map.transform?.center || map.getCenter(), cv = map.getCanvas();
      if (f.tunnel) return;
      anchor(c.lng, c.lat); syncCamera(f.camera.projectionMatrix, f.eye); U.uEye.value.copy(f.eye);
      const now = performance.now(), dt = Math.min(0.2, (now - lastT) / 1000 || 0.016); lastT = now; const [ax, ay] = toLocal(c.lng, c.lat), D = Math.hypot(f.eye.x - ax, f.eye.y - ay, f.eye.z);
      const o = api.follow?.(), A = U.uAim.value; if (o) { A.x = o[0]; A.y = o[1]; A.z = o[2] + 2; } A.w = Math.max(0, Math.min(1, A.w + (o && D < 900 ? dt : -dt) / 0.5));
      racing = f.eye.distanceTo(was) / dt > Math.max(60, D * 0.9); was.copy(f.eye);
      U.uHaze.value.w = 1 / Math.max(5200, D * 5); tiles.errorFalloffDensity = 1 / Math.max(900, D * 2.2); // the horizon may stay soft
      tiles.setCamera(cam); tiles.setResolution(cam, cv.clientWidth, cv.clientHeight); step(); fit(now);
      if (api.shown) { if (D < 1100) ground.refresh(sc.renderer, scene, o ? o[0] : ax, o ? o[1] : ay, version, now); sc.draw(scene); }
      const left = tiles.stats.downloading + tiles.stats.parsing + tiles.stats.queued;
      if (!ready && share) { first ||= now; const p = pass + share; onProgress?.(Math.min(0.99, pass > 1 ? 1 : (pass * 0.45 + share * 0.45))); if (p >= 1.9 || (now - first > 9000 && tiles.visibleTiles.size > 3)) { ready = true; onReady(); } } // shown once the good pass stands; it sharpens on screen
      if (left || !ready || tiles.stats.refused) map.triggerRepaint();
      const list = tiles.getAttributions([]).filter((a) => a.type === 'string').map((a) => a.value).join('; ');
      if (list !== credits) onCredits((credits = list));
    },
  };
  // Each look at the tree goes one size deeper, so on a slow device waiting for drawn frames would hold the loading back.
  const pump = setInterval(() => { if (dead || (ready && !api.shown)) return; if (ready && tiles.stats.downloading + tiles.stats.parsing + tiles.stats.queued === 0) return; if (lastT && performance.now() - lastT < 4000) step(); }, 45);
  const api = {
    layer, shown: false, follow: null, ground, tiles, uniforms: U, get ready() { return ready; }, get dead() { return dead; }, get stats() { return { ...tiles.stats, tiles: tiles.visibleTiles.size, progress: tiles.loadProgress, at: [...at], ground: U.uAnchor.value.z, ease, pass, share, mb: Math.round(mem.resourceTracker.getTotalBytes() / 1e6) }; },
    setSee(v) { U.uSee.value = v; map.triggerRepaint(); },
    dispose() { dead = true; clearInterval(pump); ground.dispose(); if (map.getLayer('photo')) map.removeLayer('photo'); tiles.dispose(); draco.dispose(); T.texture.dispose(); },
  };
  return api;
}

async function loadTerrain(url) {
  const [meta, img] = await Promise.all([fetch(kept(url + 'terrain.json')).then((r) => r.json()), fetch(kept(url + 'terrain.png')).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))]);
  const { w, h, z } = meta, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); img.close();
  const px = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = px[i * 4]; c.width = c.height = 0;
  const texture = new THREE.DataTexture(d, w, h, THREE.RedFormat); texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true;
  const n = 2 ** z, kx = (MERC_PER_M * n * 256) / w, ky = (-MERC_PER_M * n * 256) / h, ox = ((OX * n - meta.x) * 256) / w, oy = ((OY * n - meta.y) * 256) / h;
  return { texture, uv: new THREE.Vector4(kx, ky, ox, oy), height(x, y) { // same bilinear reading as the graphics card
    const u = Math.max(0, Math.min(w - 1.001, (x * kx + ox) * w - 0.5)), v = Math.max(0, Math.min(h - 1.001, (y * ky + oy) * h - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (I, J) => d[J * w + I];
    return ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b) * meta.step;
  } };
}
