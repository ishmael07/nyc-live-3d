// One MapLibre custom layer hosting a single three.js scene in the local metre frame (see geo.js, Z is up).
// Modules register with addModule({ group, update(ctx) }) ; ctx is described below.
import { noted } from './asked.js';
import { calm } from './calm.js';
import * as THREE from 'three';
import { MERC_PER_M, OX, OY } from './geo.js';

/** three.js counts the pictures of the corners and of the colour together, but complains as soon as they are more than one stage alone may have (16 on phones and most laptops). With three pictures of the hills for the corners the ground of the walk mode has 17: a warning for every such draw, twelve in each picture. The card allows both stages together at least 32. */
export function roomy(renderer) { const g = renderer.getContext(), c = renderer.capabilities; c.maxTextures = Math.max(c.maxTextures, g.getParameter(g.MAX_COMBINED_TEXTURE_IMAGE_UNITS) || 0); return renderer; }

export function createSceneLayer({ id = 'scene3d', env }) {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const modules = [];
  let renderer, map, last = performance.now();
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  hemi.position.set(0, 0, 1);
  scene.add(sun, hemi, sun.target);
  const local = new THREE.Matrix4();
  const layer = {
    id, type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: noted(gl), antialias: true }); roomy(renderer); if (import.meta.env?.PROD) renderer.debug.checkShaderErrors = false; // asking every program for its log holds the page up; gfx/warm.js looks once whether they were built
      renderer.autoClear = false;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    },
    render(gl, args) {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const { eye, tunnel } = api.begin(args); begun = false;
      sun.position.copy(env.sunDir).multiplyScalar(1000);
      sun.color.copy(env.sunColor); sun.intensity = env.sunIntensity;
      hemi.color.copy(env.skyColor); hemi.groundColor.copy(env.groundColor); hemi.intensity = env.ambientIntensity;
      const ctx = { map, zoom: api.override ? api.override.zoom : map.getZoom(), tunnel, dt, now: Date.now(), env, eye, camera, renderer };
      api.relief?.update(ctx); for (const mod of modules) if (mod.update) calm('a part of the picture', mod, ctx); /* one part that fails must not take the whole picture away: it would be black */
      if (api.pipe) api.pipe(renderer, scene, camera, ctx); else if (api.relief) api.relief.around(() => api.draw(scene)); else api.draw(scene);
    },
  };
  let begun = false, eye;
  // Sets the camera up once per frame, for whichever of our layers is drawn first (the photo city, else the main scene).
  function begin(args) {
    const o = api.override;
    if (!begun) {
      begun = true; const m = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix);
      local.set(MERC_PER_M, 0, 0, OX, 0, -MERC_PER_M, 0, OY, 0, 0, MERC_PER_M, 0, 0, 0, 0, 1);
      camera.projectionMatrix.copy(m.multiply(local));
      // ride view: own camera (near things are not clipped); below ground it also covers the map
      if (o) { camera.projectionMatrix.copy(o.matrix); renderer.resetState(); if (o.clear) renderer.setClearColor(new THREE.Color(...o.clear), 1); if (!api.pipe) renderer.clear(!!o.clear, true, true); }
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      eye = eyeFromProjection(camera.projectionMatrixInverse); // real camera position in the local frame
    }
    return { camera, eye, tunnel: !!o?.clear };
  }
  const api = { override: null, relief: null /* the hills under the map: city/relief.js */, pipe: null /* walk mode draws the scene itself */, get renderer() { return renderer; }, begin, draw(s, r = renderer) { r.resetState(); for (const m of modules) m.parts?.(camera); try { r.render(s, camera); } finally { for (const m of modules) m.whole?.(); } }, layer, scene, camera, addModule(mod) { if (mod.group) scene.add(mod.group); modules.push(mod); return mod; } };
  return api;
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
function eyeFromProjection(inv) {
  // intersect two view rays -> camera position
  a.set(-0.7, -0.7, -0.9).applyMatrix4(inv); b.set(-0.7, -0.7, 0.9).applyMatrix4(inv);
  c.set(0.7, 0.7, -0.9).applyMatrix4(inv); d.set(0.7, 0.7, 0.9).applyMatrix4(inv);
  const u = b.clone().sub(a).normalize(), v = d.clone().sub(c).normalize(), w = a.clone().sub(c);
  const uv = u.dot(v), den = 1 - uv * uv;
  if (den < 1e-9) return a.clone();
  const t = (uv * v.dot(w) - u.dot(w)) / den;
  return a.clone().addScaledVector(u, t);
}
