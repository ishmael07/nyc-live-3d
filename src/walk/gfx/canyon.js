// Keeps the light between the houses up to date around the player: asks the worker, uploads its answer inside a frame, fades it in.
import * as THREE from 'three';
import { W } from '../shade.js';
import { N, LV, SPAN, horizon, behind } from './volume.js';
import { createWork } from '../work.js';

export function createCanyon({ base }) {
  const half = new Uint16Array(N * N * LV * 3 * 4), tex = new THREE.Data3DTexture(half, N, N, LV * 3); tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; W.uVol.value = tex; W.uVolB.value.set(0, 0, 1 / SPAN, 0);
  let map = null, H = null, w = null, job = 0, busy = false, got = null, retry = 0; const at = { x: 1e9, y: 0, key: '', ms: null, eye: null, version: 0 };
  function start() { w = createWork(() => new Worker(new URL('./volume.worker.js', import.meta.url), { type: 'module' })); w.onmessage = ({ data }) => { busy = false; if (data.id !== job) return; if (data.error) { retry = performance.now() + 4000; at.x = 1e9; return; } got = data; }; }
  return {
    at,
    /** key changes with the light, x and y with the player. */
    want(x, y, key, sun, sunE, sky) {
      const moved = Math.hypot(x - at.x, y - at.y); if (busy || performance.now() < retry || (moved < 24 && key === at.key)) return; if (!w) start();
      busy = true; at.x = Math.round(x / 4) * 4; at.y = Math.round(y / 4) * 4; at.key = key; w.postMessage({ id: ++job, base, x: at.x, y: at.y, sun, sunE, sky: { data: sky.data, w: sky.w, h: sky.h, E: sky.E } });
    },
    /** Once per frame, before anything is drawn. */
    frame(dt) { if (got) { const far = Math.abs(got.vx - W.uVolB.value.x) > SPAN * 0.7 || Math.abs(got.vy - W.uVolB.value.y) > SPAN * 0.7; half.set(got.data); tex.needsUpdate = true; W.uVolB.value.set(got.vx, got.vy, 1 / SPAN, far ? 0 : W.uVolB.value.w); at.ms = got.ms; at.eye = got.eye; at.version++; map = got; H = null; got = null; } if (at.version && W.uVolB.value.w < 1) W.uVolB.value.w = Math.min(1, W.uVolB.value.w + dt * 2); },
    /** Looks around from the eye, if it has moved. */
    look(e) { if (map && (!H || Math.abs(e.x - H.x) + Math.abs(e.y - H.y) + Math.abs(e.z - H.z) > 0.7)) H = horizon(map, e.x, e.y, e.z, H?.up, H?.off); },
    /** Is a box (middle and half size, metres) hidden by the houses around? */
    behind(x, y, z, hx, hy, hz) { return !!H && behind(H, x, y, z, hx, hy, hz); },
    get ready() { return at.version > 0 && W.uVolB.value.w >= 1; },
    dispose() { w?.terminate(); w = map = H = null; tex.dispose(); busy = false; at.x = 1e9; at.version = 0; W.uVolB.value.w = 0; },
  };
}
