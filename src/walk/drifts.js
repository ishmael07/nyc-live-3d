// Snow that ploughs and shovels have thrown up along the kerb: long uneven heaps, white on top, grey and gritty at the sides, dug through at crossings, hydrants and bus stops. They grow while it snows and stay for a while when the street is free again.
import * as THREE from 'three';
import { Kit, Herd, kitMaterial } from './kit.js';
import { W } from './shade.js';
import { CS } from './tile.js';
import { PACK } from './pack.js';
const { min, max, hypot, atan2, abs, floor, exp, sin, cos, PI } = Math, REACH = 46, STEP = 1.9;
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483587 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const soft = (x, y, k) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k); return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; };
/** One heap, long side along y, 1 high at most; its rim lies a little below the ground. */
export function heap(seed, low) {
  const k = new Kit(), A = low ? 5 : 9, B = low ? 9 : 19, id = [], h = (u, v) => { const r = hypot(u, abs(v) ** 1.6), e = max(0, 1 - r * r); return e ** 0.7 * (0.52 + 0.62 * soft(u * 1.7 + 5, v * 3.1 + 9, seed)) + (e > 0 ? 0.17 * (soft(u * 5 + 3, v * 9 + 7, seed + 1) - 0.5) * min(1, e * 3) : 0); };
  k.set(0x8d8b87, 0.96); for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const u = (i / A) * 2 - 1, v = (j / B) * 2 - 1, d = 0.07; id.push(k.vert(u * 0.5, v * 1.35, h(u, v) - 0.05, (h(u - d, v) - h(u + d, v)) / d * 0.36, (h(u, v - d) - h(u, v + d)) / (2.7 * d) * 0.36, 1)); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = id[j * (A + 1) + i], b = a + 1, c = a + A + 2, d = a + A + 1; if (max(k.p[a * 3 + 2], k.p[b * 3 + 2], k.p[c * 3 + 2], k.p[d * 3 + 2]) > -0.049) k.i.push(a, b, c, a, c, d); } return k.done();
}
/** Where heaps lie in a block: [x, y, heading of the kerb, size, height] along the line where `kerb` (metres, + on the walk, slope in g) is a hand's width inside the walk. gaps: places that are dug free, [x, y, radius]. */
export function banks(kerb, x0, y0, size, gaps, z = 0) {
  const o = [], g = [0, 0], n = Math.round(size / STEP), s = size / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let x = x0 + (i + 0.5) * s, y = y0 + (j + 0.5) * s; const d0 = kerb(x, y, g); if (abs(d0 - 0.15) > s * 0.72) continue; let ok = true;
    for (let q = 0; q < 3; q++) { const e = 0.15 - kerb(x, y, g), l = hypot(g[0], g[1]); if (l < 0.5) { ok = false; break; } x += (g[0] / l) * e; y += (g[1] / l) * e; }
    if (!ok || abs(kerb(x, y, g) - 0.15) > 0.12 || x < x0 || y < y0 || x >= x0 + size || y >= y0 + size) continue;
    const r = hash(Math.round(x * 3), Math.round(y * 3), 1), piled = soft(x / 11, y / 11, 4); if (r > 0.42 + 0.75 * piled) continue; if (gaps.some((q) => hypot(q[0] - x, q[1] - y) < q[2])) continue;
    o.push([x, y, z, atan2(g[1], g[0]) + (hash(Math.round(x * 3), Math.round(y * 3), 2) > 0.5 ? PI : 0), 0.62 + 0.5 * r + 0.34 * piled, (0.13 + 0.34 * piled * piled + 0.10 * hash(Math.round(x * 3), 7))]);
  }
  return o;
}
/** What is dug free in block c, for banks(): its crossings, the ramps in the kerb, hydrants, stops and what else stands there. near: c and the blocks around it, for a crossing is kept by one block and may end in the next. */
export function dug(c, near) {
  const G = [], put = (x, y, r) => { if (x > c.ox - r && y > c.oy - r && x < c.ox + CS + r && y < c.oy + CS + r) G.push([x, y, r]); };
  for (const b of near) { if (!b) continue; const P = b.props || {}, X = b.cross || [], R = b.ramps || []; for (const [k, r] of [['hydrants', 2.4], ['stops', 5], ['shelters', 5], ['mail', 1], ['racks', 1.6], ['meters', 0.8], ['stands', 2]]) { const a = P[k]; if (a) for (let i = 0; i < a.length; i += 4) put(a[i], a[i + 1], r); } for (let i = 0; i < X.length; i += 6) { put(X[i], X[i + 1], 3.6); put(X[i + 2], X[i + 3], 3.6); } for (let i = 0; i < R.length; i += 6) put(R[i], R[i + 1], R[i + 3] + 1.3); } // half a heap beside the ramp
  return G;
}
export function createDrifts({ streets, low, group }) {
  const mat = kitMaterial({ extra: (q) => { q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 w=vec3(mod(vWpos.xy,512.),vWpos.z); float a=vno(w.xy*9.+w.z*5.), b=vno(w.xy*31.-w.z*17.), c=vno(w.xy*110.+w.z*60.), hi=smoothstep(.10,.42,vWpos.z-.10+(a-.5)*.18); // salt, sand and soot sink to the foot; lumps of broken ice
      vec3 s=mix(vec3(.150,.140,.125),vec3(.60,.62,.65),clamp(hi*.8+a*.34-.10,0.,1.)); s*=.72+.30*b+.22*c; s=mix(s,vec3(.045,.042,.038),smoothstep(.70,.80,c*.55+b*.45)*(1.-.6*hi)); diffuseColor.rgb=s; }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { vec2 w=mod(vWpos.xy,512.); vec2 l=vec2(vno(w*7.+vWpos.z*9.),vno(w*7.+31.-vWpos.z*9.))-.5, f=vec2(vno(w*26.+vWpos.z*30.),vno(w*26.+57.))-.5; normal=normalize(normal+mat3(viewMatrix)*vec3(l*1.1+f*.8*smoothstep(9.,3.,length(vViewPosition)),0.)); }`); } });
  let kinds = null, left = 0, t = 0, ver = -1, x0 = 1e9, y0 = 0, was = 0; const made = new Map();
  const list = (c, near, n) => { const L = banks((x, y, g) => streets.kerb(x, y, g), c.ox, c.oy, CS, dug(c, near)); L.n = n; made.set(c, L); return L; }; // n: how many blocks it knew of; made again when more of them have come
  streets.on.add.push(() => { ver = -1; }); streets.on.drop.push((c) => { made.delete(c); ver = -1; });
  return { get left() { return left; },
    update(dt, x, y) {
      left = W.uUnder.value > 0.5 ? 0 : max(0, min(1, PACK.uPlow.value.y / 0.3)); /* the bank of the one snow store (pack.js): it grows, melts and goes with the season */ if (left < 0.03) { if (kinds) for (const h of kinds) h.mesh.visible = false; was = 0; return; }
      if ((t -= dt) > 0 && hypot(x - x0, y - y0) < 9 && ver === streets.version && abs(was - left) < 0.04) return; if (t > 0 && ver !== streets.version) return; t = 0.6; ver = streets.version; x0 = x; y0 = y; was = left; kinds ||= [1, 2, 3].map((q) => new Herd(heap(q, low), mat, group, { cast: !low }));
      const R = [[], [], []]; let few = 0; for (const c of streets.chunks.values()) { if (!c?.ox || abs(c.ox + CS / 2 - x) > REACH + CS || abs(c.oy + CS / 2 - y) > REACH + CS) continue; const near = streets.around(c.ox + CS / 2, c.oy + CS / 2, CS), n = near.filter(Boolean).length; let L = made.get(c); if (!L || L.n < n) { if (few++) ver = -1; else L = list(c, near, n); } for (const q of L || []) { const d = hypot(q[0] - x, q[1] - y); if (d > REACH) continue; const e = left * min(1, (REACH - d) / 14); R[floor(hash(Math.round(q[0]), Math.round(q[1]), 9) * 3)].push([q[0], q[1], q[2] - (1 - e) * 0.04, q[3], q[4] * (0.7 + 0.3 * left), undefined, 0, 0, q[5] * e * 2]); } }
      kinds.forEach((h, i) => { h.drop('all'); h.add('all', R[i]); h.flush(); }); } };
}
