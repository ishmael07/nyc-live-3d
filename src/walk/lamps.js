// Street lamps and lit shop windows as one small picture seen from above. Every material reads it, so hundreds of lights cost one texture.
import * as THREE from 'three';
import { W } from './shade.js';
export function createLamps({ low }) {
  const N = low ? 128 : 256, SPAN = low ? 200 : 300, data = new Float32Array(N * N * 4), half = new Uint16Array(N * N * 4).fill(0), tex = new THREE.DataTexture(half, N, N, THREE.RGBAFormat, THREE.HalfFloatType), sets = new Map(); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; W.uLamp.value = tex; let cx = 1e9, cy = 0, dirty = false, job = null;
  /** lights: [x, y, radius, r, g, b, nx, ny]; with a direction the light only falls in front (a window). */
  return {
    add(key, lights) { sets.set(key, lights); dirty = true; }, drop(key) { if (sets.delete(key)) dirty = true; },
    update(x, y, on) {
      W.uLampB.value.w = on; if (!job && (dirty || Math.hypot(x - cx, y - cy) > SPAN * 0.14)) { dirty = false; const q = SPAN / N; job = { x: Math.round(x / q) * q, y: Math.round(y / q) * q, list: [], i: 0 }; data.fill(0); for (const L of sets.values()) for (const l of L) if (Math.abs(l[0] - x) < SPAN / 2 + l[2] && Math.abs(l[1] - y) < SPAN / 2 + l[2]) job.list.push(l); }
      if (!job) return; const x0 = job.x - SPAN / 2, y0 = job.y - SPAN / 2, k = SPAN / N, end = performance.now() + 1.6; // a slice per frame
      for (; job.i < job.list.length; job.i++) {
        if ((job.i & 7) === 0 && performance.now() > end) return; const [lx, ly, R, r, g, b, nx, ny] = job.list[job.i], i0 = Math.max(0, Math.floor((lx - R - x0) / k)), i1 = Math.min(N - 1, Math.ceil((lx + R - x0) / k)), j0 = Math.max(0, Math.floor((ly - R - y0) / k)), j1 = Math.min(N - 1, Math.ceil((ly + R - y0) / k));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = x0 + (i + 0.5) * k - lx, dy = y0 + (j + 0.5) * k - ly, d = Math.sqrt(dx * dx + dy * dy); if (d >= R) continue; let w = 1 - d / R; w = (w * w) / (1 + (d * d) / 30) * 1.6; if (nx || ny) { const c = (dx * nx + dy * ny) / (d + 0.6); if (c < -0.5) continue; const s = Math.min(1, (c + 0.5) / 0.65); w *= s * s * (0.25 + 0.75 * Math.max(0, c)); } // no hard line where the front ends
         const q = (j * N + i) * 4; data[q] += r * w; data[q + 1] += g * w; data[q + 2] += b * w; }
      }
      { let r = 0, g = 0, b = 0; for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; } const n = data.length / 4, m = Math.min(1.6, (r + g + b) / 3 / n), t = (v) => (0.75 + 0.25 * Math.min(1.6, v / n / Math.max(m, 1e-4))) * (0.022 + 0.19 * m); W.uTown.value.set(t(r), t(g) * 0.92, t(b) * 0.8); } // all the lights of the neighbourhood together make its glow: a side street is dim, Times Square is not
      for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(data[i], 60)); tex.needsUpdate = true; cx = x; cy = y; W.uLampB.value.set(x0, y0, 1 / SPAN, on); cx = job.x; cy = job.y; job = null;
    },
    dispose() { tex.dispose(); W.uLamp.value = null; W.uLampB.value.w = 0; },
  };
}
