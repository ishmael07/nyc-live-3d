// Street lamps, lit shop windows and the big screens of Times Square as one small picture seen from above. Every material reads it, so hundreds of lights cost one texture.
// Its alpha says which share of the light comes from screens: that light keeps its colour (shade.js), where lamps are nearly white.
// The strongest few near the player are handed to the shaders one by one as well (slots): those throw real shadows, see gfx/atlas.js.
import * as THREE from 'three';
import { W } from './shade.js';

/** The pool of light under a street lamp by distance as a share of its radius R (20 m for a cobra head): full to 5 m, half at 8 m, next to nothing at 17 m. poolAt() in shade.js is the same curve. */
export const pool = (q) => { const a = (q * 2.5) ** 4, t = Math.max(0, Math.min(1, (q - 0.6) / 0.5)); return (1 / (1 + a)) * (1 - t * t * (3 - 2 * t)); };
export const POOL = 1, STRETCH = [0.8, 1.12]; // how bright the middle is; along the road the pool is longer than across it
export const TOWN = [1.17, 1, 0.74]; // the colour of all the lights around the player together: the white of the picture follows it (view.js)
const HEAD = 11; // lights without a direction that reach farther than this hang on a post; the others are small things: kiosks, entrances, tubes under a scaffold
/** Light of a screen wall at a place `f` metres before it and `s` metres past its end. wallAt() in shade.js is the same. */
export const wallShare = (f, s, R) => { const d = Math.hypot(f, s); if (f < -1.5 || d >= R) return 0; const w = 1 - (d * d) / (R * R); return ((w * w) / (1 + (d * d) / 200)) * (0.62 + 0.38 * Math.min(1, d / 9)) * (0.25 + (0.75 * Math.max(0, f + 1.5)) / (d + 1.5)); };
const lum = (l) => l[3] * 0.34 + l[4] * 0.52 + l[5] * 0.14;

/** What one light gives to the ground at (x, y). */
export function share(l, x, y) {
  const dx = x - l[0], dy = y - l[1], R = l[2], nx = l[6], ny = l[7]; if (l[8]) return wallShare(dx * nx + dy * ny, Math.max(0, Math.abs(dy * nx - dx * ny) - l[8]), R);
  if (!nx && !ny && R > HEAD) { const ux = l[10] || 0, uy = l[11] || 0; if (ux || uy) return POOL * pool(Math.hypot((dx * ux + dy * uy) * STRETCH[0], (dy * ux - dx * uy) * STRETCH[1]) / R); return POOL * pool(Math.hypot(dx, dy) / R); }
  const d = Math.sqrt(dx * dx + dy * dy); if (d >= R) return 0; let w = 1 - d / R; w = ((w * w) / (1 + (d * d) / 30)) * 1.6; if (nx || ny) { const c = (dx * nx + dy * ny) / (d + 0.6); if (c < -0.5) return 0; const s = Math.min(1, (c + 0.5) / 0.65); w *= s * s * (0.25 + 0.75 * Math.max(0, c)); } return w; // no hard line where the front ends
}
const reach = (l) => (l[8] ? l[2] + l[8] : !l[6] && !l[7] && l[2] > HEAD ? l[2] * 1.4 : l[2]);

export function createLamps({ low }) {
  const N = low ? 128 : 256, SPAN = low ? 200 : 300, data = new Float32Array(N * N * 4), half = new Uint16Array(N * N * 4).fill(0), tex = new THREE.DataTexture(half, N, N, THREE.RGBAFormat, THREE.HalfFloatType), sets = new Map(); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; W.uLamp.value = tex; let cx = 1e9, cy = 0, dirty = false, job = null;
  // ---- the lights that throw shadows: the best few for where one stands. A new one comes in softly, so that no shadow jumps
  const SLOTS = low ? 1 : 4, slots = Array.from({ length: SLOTS }, () => ({ l: null, k: 0, out: false })), strong = []; let strongAt = '', count = 0, pickAt = -1, lx = 1e9, ly = 0, lt = 0;
  const same = (a, b) => a === b || (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
  const worth = (l, x, y) => { const d = Math.max(0, Math.hypot(l[0] - x, l[1] - y) - (l[8] ? 12 : 0)); return (lum(l) * (l[8] ? 0.8 : 1)) / (1 + (d * d) / 90); };
  function pick(x, y, t) {
    const best = []; for (const l of strong) { if (Math.abs(l[0] - x) > 45 || Math.abs(l[1] - y) > 45) continue; let w = worth(l, x, y); if (slots.some((s) => s.l && !s.out && same(s.l, l))) w *= 1.35; best.push([w, l]); } best.sort((a, b) => b[0] - a[0]);
    let walls = 0; const want = []; for (const [w, l] of best) { if (want.length >= SLOTS || w < best[0][0] * 0.04) break; if (l[8] && ++walls > Math.max(1, SLOTS >> 1)) continue; want.push(l); }
    for (const s of slots) if (s.l) { const k = want.findIndex((l) => same(l, s.l)); if (k < 0) s.out = true; else { s.l = want[k]; s.out = false; want.splice(k, 1); } }
    for (const s of slots) if (!s.l && want.length) { s.l = want.shift(); s.k = 0; s.out = false; }
  }
  function serve(x, y, on, dt, t) {
    if (on <= 0) { for (const s of slots) { s.l = null; s.k = 0; } W.uLn.value = 0; return; }
    if (t - pickAt > 0.4 || t < pickAt || Math.hypot(x - lx, y - ly) > 6) { pickAt = t; lx = x; ly = y; if (strongAt !== `${count}`) { strongAt = `${count}`; strong.length = 0; for (const L of sets.values()) for (const l of L) if (l[8] || (!l[6] && !l[7] && l[2] > HEAD)) strong.push(l); } pick(x, y, t); }
    let n = 0; slots.forEach((s, i) => {
      if (s.l) { s.k = Math.max(0, Math.min(1, s.k + (s.out ? -dt : dt) * 2.5)); if (s.out && !s.k) s.l = null; } const l = s.l, c = W.uLc.value[i]; if (!l || !s.k) { c.set(0, 0, 0, 0); return; } n = i + 1;
      const z = l[9] || (l[8] ? 13 : l[2] > 16 ? 8.9 : 3.7); W.uLs.value[i].set(l[0], l[1], z, l[2]); c.set(l[3], l[4], l[5], s.k); if (l[8]) W.uLd.value[i].set(l[6], l[7], 0, l[8]); else W.uLd.value[i].set(l[10] || l[11] ? l[10] : 1, l[11] || 0, l[10] || l[11] ? 1 : 0, 0);
    }); W.uLn.value = n;
  }
  return {
    slots,
    /** lights: [x, y, radius, r, g, b, nx, ny]; with a direction the light only falls in front (a window). A ninth number makes it a wall of light that reaches that far to both sides: it fades much more slowly than a point does.
     *  Then: height of the lamp, and the direction of its road (two numbers), along which the pool is drawn out. */
    add(key, lights) { sets.set(key, lights); dirty = true; count++; }, drop(key) { if (sets.delete(key)) { dirty = true; count++; } },
    update(x, y, on) {
      const t = performance.now() / 1000; serve(x, y, on, Math.max(0, Math.min(0.2, t - lt)), t); lt = t;
      W.uLampB.value.w = on; if (!job && (dirty || Math.hypot(x - cx, y - cy) > SPAN * 0.14)) { dirty = false; const q = SPAN / N; job = { x: Math.round(x / q) * q, y: Math.round(y / q) * q, list: [], i: 0 }; data.fill(0); for (const L of sets.values()) for (const l of L) if (Math.abs(l[0] - x) < SPAN / 2 + reach(l) && Math.abs(l[1] - y) < SPAN / 2 + reach(l)) job.list.push(l); }
      if (!job) return; const x0 = job.x - SPAN / 2, y0 = job.y - SPAN / 2, k = SPAN / N, end = performance.now() + 1.6; // a slice per frame
      for (; job.i < job.list.length; job.i++) {
        if ((job.i & 7) === 0 && performance.now() > end) return; const l = job.list[job.i], [lx2, ly2, , r, g, b] = l, wide = l[8] || 0, Z = reach(l), i0 = Math.max(0, Math.floor((lx2 - Z - x0) / k)), i1 = Math.min(N - 1, Math.ceil((lx2 + Z - x0) / k)), j0 = Math.max(0, Math.floor((ly2 - Z - y0) / k)), j1 = Math.min(N - 1, Math.ceil((ly2 + Z - y0) / k)), scr = wide ? lum(l) : 0;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const w = share(l, x0 + (i + 0.5) * k, y0 + (j + 0.5) * k); if (w <= 0) continue; const q = (j * N + i) * 4; data[q] += r * w; data[q + 1] += g * w; data[q + 2] += b * w; data[q + 3] += scr * w; }
      }
      { let r = 0, g = 0, b = 0; for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; } const n = data.length / 4, m = Math.min(1.6, (r + g + b) / 3 / n), t2 = (v) => (0.75 + 0.25 * Math.min(1.6, v / n / Math.max(m, 1e-4))) * (0.011 + 0.10 * m + 0.075 * m * m); if (g > 1) { TOWN[0] = r / g; TOWN[1] = 1; TOWN[2] = b / g; } W.uTown.value.set(t2(r), t2(g) * 0.94, t2(b) * 0.92); } // all the lights of the neighbourhood together make its glow: a side street is dark between its lamps, Times Square is not
      for (let i = 0; i < half.length; i += 4) { const a = data[i + 3] / (data[i] * 0.34 + data[i + 1] * 0.52 + data[i + 2] * 0.14 + 1e-4); for (let c = 0; c < 3; c++) half[i + c] = THREE.DataUtils.toHalfFloat(Math.min(data[i + c], 60)); half[i + 3] = THREE.DataUtils.toHalfFloat(Math.min(1, a)); } tex.needsUpdate = true; W.uLampB.value.set(x0, y0, 1 / SPAN, on); cx = job.x; cy = job.y; job = null;
    },
    dispose() { tex.dispose(); W.uLamp.value = null; W.uLampB.value.w = 0; W.uLn.value = 0; },
  };
}
