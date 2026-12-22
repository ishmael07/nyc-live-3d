// "Real city": Google's Photorealistic 3D Tiles under our own trains, buses and stations. Loaded only when switched on,
// because every fresh load of Google's root file counts against the key's monthly allowance.
//   * Google's city is a globe with real hills; the rest of this app is flat. While drawing, each vertex is lowered by the
//     ground height there (public terrain data, not measured from the tiles), so the streets land on our z = 0.
//   * It has its own map layer below the subway lines, sharing the renderer and depth buffer of the main 3D scene.
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { TilesRenderer, WGS84_ELLIPSOID } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin, GLTFExtensionsPlugin } from '3d-tiles-renderer/plugins';
import { MERC_PER_M, OX, OY, ORIGIN, toLocal } from '../geo.js';

const RAD = Math.PI / 180, PUSH = 2.5; // metres the photo surface gives way, so wheels are not buried in a bumpy street
const seaLevel = (x, y) => -32.66 + 2.2e-5 * x + 0.9e-5 * y; // sea level above Google's reference ellipsoid around New York

export async function createPhotoCity({ map, sc, key, baseUrl, low, onReady, onError, onCredits }) {
  const T = await loadTerrain(`${baseUrl}data/map/`);
  const U = { uT: { value: T.texture }, uTk: { value: T.uv }, uAnchor: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector3() }, uSee: { value: 1 }, uAim: { value: new THREE.Vector4() } };
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false;
  const tiles = new TilesRenderer();
  const auth = new GoogleCloudAuthPlugin({ apiToken: key }); tiles.registerPlugin(auth);
  let status = 0; const get = auth.auth.fetch.bind(auth.auth); // remember why Google said no
  auth.auth.fetch = async (u, o) => { if (auth.auth.sessionToken) return get(u, o); const w = new URL(u); w.searchParams.set('key', key); const r = await fetch(w, o); status = r.status; if (!r.ok) throw new Error(`Google answered ${r.status}`); const j = await r.json(); auth.auth.sessionToken = new URLSearchParams(JSON.stringify(j).match(/\?([^"]*session=[^"]*)/)?.[1] || '').get('session'); return j; };
  const draco = new DRACOLoader().setDecoderPath(`${baseUrl}draco/`);
  tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco, metadata: false }));
  const sharp = low ? 30 : 18, mem = tiles.lruCache; let ease = 1, eased = 0; // sharp: allowed blur in pixels; ease: more blur while memory is short
  tiles.errorTarget = sharp; tiles.loadAncestors = !low; // phones skip the coarse versions of a place and load what is on screen
  if (low) { mem.maxBytesSize = 230e6; mem.minBytesSize = 170e6; }
  // Street level needs many small pieces. If they do not fit in memory, ask for a slightly softer picture instead of none.
  function fit(t) {
    if (t - eased < 700) return; const s = tiles.stats;
    if (s.refused > 0 && !s.downloading && !s.parsing && ease < 6) ease *= 1.35; else if (ease > 1 && !s.refused && mem.resourceTracker.getTotalBytes() < mem.maxBytesSize * 0.45) ease = Math.max(1, ease / 1.2); else return;
    eased = t; tiles.errorTarget = sharp * ease;
  }
  scene.add(tiles.group);

  const patch = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('void main() {', `uniform sampler2D uT; uniform vec4 uTk, uAnchor; uniform vec3 uEye; varying vec3 vP;\nvoid main() {`).replace('#include <project_vertex>', `
      vec4 mvPosition = modelMatrix * vec4(transformed, 1.);
      vec2 dA = mvPosition.xy - uAnchor.xy;
      mvPosition.z += uAnchor.z - texture2D(uT, mvPosition.xy * uTk.xy + uTk.zw).r * 127.5 + dot(dA, dA) / 12742000.;
      vP = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
      vec4 back = projectionMatrix * vec4(mvPosition.xyz + normalize(mvPosition.xyz - uEye) * ${PUSH.toFixed(1)}, 1.);
      if (gl_Position.w > .5) gl_Position.z = back.z / back.w * gl_Position.w;`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform float uSee; uniform vec4 uAim; uniform vec3 uEye; varying vec3 vP;\nvoid main() {
      float see = uSee;
      if (uAim.w > 0. && vP.z > 4.) { // a building between you and the spot you look at gives way (uAim: that spot, and how much)
        vec3 d = uAim.xyz - uEye; float l = length(d), t = dot(vP - uEye, d) / (l * l), r = l * mix(.42, .16, clamp(t, 0., 1.));
        float hole = smoothstep(1., .7, length(vP - uEye - d * t) / r) * smoothstep(.98, .86, t) * smoothstep(4., 9., vP.z);
        see *= 1. - uAim.w * hole;
      }
      if (see < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= see) discard;`);
  };
  const dress = (o) => {
    if (!o.material) return; const was = o.material, m = new THREE.MeshBasicMaterial({ map: was.map, side: was.side, vertexColors: was.vertexColors, color: was.color });
    m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'photo'; if (m.map) { m.map.anisotropy = low ? 2 : 8; m.map.needsUpdate = true; } o.material = m; o.frustumCulled = false; was.map = null; was.dispose();
  };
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
  let credits = '', first = 0;
  const layer = {
    id: 'photo', type: 'custom', renderingMode: '3d',
    render(gl, args) {
      if (dead) return; const f = sc.begin(args), c = map.transform?.center || map.getCenter(), cv = map.getCanvas();
      if (f.tunnel) return;
      anchor(c.lng, c.lat); syncCamera(f.camera.projectionMatrix, f.eye); U.uEye.value.copy(f.eye);
      const [ax, ay] = toLocal(c.lng, c.lat), far = Math.hypot(f.eye.x - ax, f.eye.y - ay, f.eye.z); U.uAim.value.set(ax, ay, 2, Math.max(0, Math.min(1, (900 - far) / 300))); // only up close
      tiles.setCamera(cam); tiles.setResolution(cam, cv.clientWidth, cv.clientHeight); tiles.update(); fit(performance.now());
      if (api.shown) sc.draw(scene);
      const left = tiles.stats.downloading + tiles.stats.parsing + tiles.stats.queued;
      const some = tiles.visibleTiles.size > 3 || (tiles.visibleTiles.size > 0 && tiles.stats.loaded > 40); if (some) first ||= performance.now(); // shown once nearly complete, or after a few seconds with a coarser picture that then sharpens
      if (!ready && some && (tiles.loadProgress > 0.92 || performance.now() - first > 5000)) { ready = true; onReady(); }
      if (left || !ready || tiles.stats.refused) map.triggerRepaint();
      const list = tiles.getAttributions([]).filter((a) => a.type === 'string').map((a) => a.value).join('; ');
      if (list !== credits) onCredits((credits = list));
    },
  };
  const api = {
    layer, shown: false, tiles, uniforms: U, get ready() { return ready; }, get stats() { return { ...tiles.stats, tiles: tiles.visibleTiles.size, progress: tiles.loadProgress, at: [...at], ground: U.uAnchor.value.z, ease, mb: Math.round(mem.resourceTracker.getTotalBytes() / 1e6) }; },
    setSee(v) { U.uSee.value = v; map.triggerRepaint(); },
    dispose() { dead = true; if (map.getLayer('photo')) map.removeLayer('photo'); tiles.dispose(); draco.dispose(); T.texture.dispose(); },
  };
  return api;
}

async function loadTerrain(url) {
  const [meta, img] = await Promise.all([fetch(url + 'terrain.json').then((r) => r.json()), fetch(url + 'terrain.png').then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))]);
  const { w, h, z } = meta, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); img.close();
  const px = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = px[i * 4]; c.width = c.height = 0;
  const texture = new THREE.DataTexture(d, w, h, THREE.RedFormat); texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true;
  const n = 2 ** z, kx = (MERC_PER_M * n * 256) / w, ky = (-MERC_PER_M * n * 256) / h, ox = ((OX * n - meta.x) * 256) / w, oy = ((OY * n - meta.y) * 256) / h;
  return { texture, uv: new THREE.Vector4(kx, ky, ox, oy), height(x, y) { // same bilinear reading as the graphics card
    const u = Math.max(0, Math.min(w - 1.001, (x * kx + ox) * w - 0.5)), v = Math.max(0, Math.min(h - 1.001, (y * ky + oy) * h - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (I, J) => d[J * w + I];
    return ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b) * meta.step;
  } };
}
