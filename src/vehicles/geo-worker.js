// Builds model meshes off the main thread. In: { n, kind, id, part }, out: { n, raw: [mesh...], info, tris }
import { buildCar } from './trains.js';
import { buildBus } from './buses.js';
import { buildHeroCar } from './hero-trains.js';
import { buildHeroBus } from './hero-buses.js';

function noise() { // surface noise for the close-up shader
  const N = 256, d = new Uint8Array(N * N * 4); let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const layer = (px, py) => { // value noise, px x py cells, resampled to N x N
    const g = new Float32Array(px * py), o = new Float32Array(N * N), sm = (t) => t * t * (3 - 2 * t); for (let i = 0; i < g.length; i++) g[i] = rnd();
    const ix = Array.from({ length: N }, (_, x) => { const u = (x / N) * px, i = Math.floor(u); return [i, (i + 1) % px, sm(u - i)]; });
    for (let y = 0; y < N; y++) { const v = (y / N) * py, j = Math.floor(v), b = sm(v - j), r0 = j * px, r1 = ((j + 1) % py) * px; for (let x = 0; x < N; x++) { const [i, k, a] = ix[x]; o[y * N + x] = (g[r0 + i] * (1 - a) + g[r0 + k] * a) * (1 - b) + (g[r1 + i] * (1 - a) + g[r1 + k] * a) * b; } }
    return o; };
  const f1 = layer(8, 128), f2 = layer(16, 256), c1 = layer(5, 5), c2 = layer(11, 11), c3 = layer(29, 29), c4 = layer(71, 71), b1 = layer(64, 6), b2 = layer(128, 9);
  for (let i = 0; i < N * N; i++) { const o = i * 4; d[o] = 255 * (f1[i] * 0.5 + f2[i] * 0.5); d[o + 1] = 255 * (c1[i] * 0.42 + c2[i] * 0.28 + c3[i] * 0.18 + c4[i] * 0.12); d[o + 2] = 255 * (b1[i] * 0.6 + b2[i] * 0.4); d[o + 3] = 255 * rnd(); }
  return d;
}
export function buildModel(kind, id, part, lite) { // part: trains 'cab' | 'mid', buses 'front' | 'rear'
  if (kind === 'noise') return { raw: [{ data: noise() }] };
  if (kind === 'car') { const b = buildCar(id, part === 'cab'); return { raw: [b.raw()], tris: b.tris }; }
  if (kind === 'bus') { const b = buildBus(id, part); return { raw: [b.raw()], tris: b.tris }; }
  const m = kind === 'heroCar' ? buildHeroCar(id, part === 'cab') : buildHeroBus(id, part, lite);
  return { raw: [m.solid.raw(), m.glass.raw()], info: m.info, tris: m.tris };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: q }) => {
  try { const r = buildModel(q.kind, q.id, q.part, q.lite); self.postMessage({ n: q.n, ...r }, r.raw.flatMap((g) => Object.values(g).map((a) => a.buffer))); } catch (e) { self.postMessage({ n: q.n, error: String(e?.stack ?? e) }); }
};
