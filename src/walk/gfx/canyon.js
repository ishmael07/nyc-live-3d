// Keeps the light between the houses up to date around the player: asks the worker, takes over its answer between two frames, fades it in.
import * as THREE from 'three';
import { W } from '../shade.js';
import { N, LV, PARTS, SPAN, NSPAN, DEPTH, MSTEP, levelOf, read, horizon, behind, sunAt, follow } from './volume.js';
import { createWork } from '../work.js';
import { hills } from '../../height.js'; import { highest } from '../hills.js';

export function createCanyon({ base }) {
  const tex = new THREE.Data3DTexture(new Uint16Array(N * N * DEPTH * 4), N, N, DEPTH); tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; W.uVol.value = tex; W.uVolB.value.set(0, 0, 1 / SPAN, 0); W.uVolC.value.set(0, 0, 1 / NSPAN, 0);
  const V = new Float32Array(PARTS * 4), RGB = [0, 0, 0], half = THREE.DataUtils.fromHalfFloat, { floor, min, max, round } = Math;
  /** For whoever needs it as numbers, as the rooms behind shop windows: the light on a surface at (x, y, z) that looks along n, mixed into out. */
  tex.image.light = (x, y, z, nx, ny, nz, out) => {
    const B = W.uVolB.value, u = (x + nx * 2.2 - B.x) * B.z, v = (y + ny * 2.2 - B.y) * B.z, d = tex.image.data; if (!(B.w > 0) || u < 0.02 || v < 0.02 || u > 0.98 || v > 0.98) return out;
    const i = floor(u * N), j = floor(v * N), k = min(LV - 1, max(0, round(levelOf(z)))); for (let c = 0; c < PARTS; c++) for (let e = 0; e < 4; e++) V[c * 4 + e] = half(d[(((c * LV + k) * N + j) * N + i) * 4 + e]); read(V, 0, nx, ny, nz, RGB); for (let c = 0; c < 3; c++) out[c] += (RGB[c] - out[c]) * B.w; return out;
  };
  /** The same for the sun: how much of what it gives a surface that faces it arrives on an upright one at (x, y, z) that looks along (nx, ny). 0 where houses stand before it. */
  tex.image.sun = (x, y, z, nx, ny) => { const s = W.uSunV.value, c = s.x * nx + s.y * ny; const o = map ? map.cell * 0.8 : 0; /* clear of the house it belongs to */ return map && c > 0 ? c * sunAt(map, x + nx * o, y + ny * o, z, [s.x, s.y, s.z]) : 0; };
  /** On the hills one looks over the roofs of the streets below: the roofs get the height of their ground, a little too low rather than too high. */
  const landed = (m) => { const ln = (m.n >> 3) + 2, land = new Float32Array(ln * ln); for (let j = 0; j < ln; j++) for (let i = 0; i < ln; i++) land[j * ln + i] = hills.h(m.hx + i * 8 * m.cell, m.hy + j * 8 * m.cell) - 2; return { ...m, land, ln }; };
  let sight = null, map = null, H = null, R = null, w = null, job = 0, busy = false, got = null, retry = 0; const at = { x: 1e9, y: 0, key: '', ms: null, eye: null, version: 0 };
  function start() { w = createWork(() => new Worker(new URL('./volume.worker.js', import.meta.url), { type: 'module' })); w.onmessage = ({ data }) => { busy = false; if (data.id !== job) return; if (data.error) { console.warn('Light between the houses:', data.error); retry = performance.now() + 4000; at.x = 1e9; return; } got = data; }; }
  return {
    at,
    /** key changes with the light, x and y with the player. */
    want(x, y, key, sun, sunE, sky) {
      if (busy || got) return; const snow = Math.round(W.uSnow.value * 4) / 4, wet = Math.round(W.uWet.value * 2) / 2, k = `${key}|${snow}|${wet}|${Math.round(Math.atan2(sun[1], sun[0]) * 100)}`; /* around noon the sun goes on sideways, not up */ if (performance.now() < retry || (Math.hypot(x - at.x, y - at.y) < 6 && k === at.key)) return; if (!w) start();
      busy = true; at.x = x; at.y = y; at.key = k; w.postMessage({ id: ++job, base, x, y, key: k, sun, sunE, snow, wet, sky: { data: sky.data, w: sky.w, h: sky.h, E: sky.E } });
    },
    /** Once per frame, before anything is drawn. */
    frame(dt) {
      const B = W.uVolB.value, C = W.uVolC.value; if (got) { const far = Math.abs(got.vx - B.x) > SPAN * 0.7 || Math.abs(got.vy - B.y) > SPAN * 0.7; tex.image.data = got.data; tex.needsUpdate = true; B.set(got.vx, got.vy, 1 / SPAN, far ? 0 : B.w); C.set(got.nx, got.ny, 1 / NSPAN, 1); { const G = W.uGl.value, q = got.mir; for (let k = 0; k < 4; k++) if (q?.d[k]) G[k].set(...q.d[k]); else G[k].set(0, 0, 0, 0); W.uGlB.value.set(q?.x ?? 0, q?.y ?? 0, 1 / MSTEP, (q?.d.length || 0) / 2); } at.ms = got.ms; at.eye = got.eye; at.version++; if (got.top) { map = { top: got.top, n: got.n, cell: got.cell, hx: got.hx, hy: got.hy }; sight = hills.on ? landed(map) : map; H = null; } got = null; }
      if (at.version && B.w < 1) B.w = Math.min(1, B.w + dt * 2); follow(W.uGl.value, W.uSunV.value);
    },
    /** Looks around from the eye, if it has moved. */
    look(e) { const z = e.z + (hills.on ? hills.h(e.x, e.y) : 0); if (map && (!H || Math.abs(e.x - H.x) + Math.abs(e.y - H.y) + Math.abs(z - H.z) > 0.7)) H = horizon(sight, e.x, e.y, z, H?.up, H?.off); },
    /** Roofs all around any place: slope and distance for each direction (volume.js: horizon). */
    round(x, y, z) { return map ? (R = horizon(map, x, y, z, R?.up, R?.off)) : null; },
    /** Is a box (middle and half size, metres) hidden by the houses around? */
    behind(x, y, z, hx, hy, hz) { return !!H && behind(H, x, y, hills.on ? z + highest(x, y, hx, hy) : z, hx, hy, hz); },
    get ready() { return at.version > 0 && W.uVolB.value.w >= 1; },
    dispose() { w?.terminate(); w = map = H = got = null; tex.dispose(); busy = false; at.x = 1e9; at.version = 0; W.uVolB.value.w = W.uVolC.value.w = W.uGlB.value.w = 0; },
  };
}
