// Surfaces of the underground: one shader with real light sources (rows of fluorescent tubes over the platforms, bare lamps in the
// tunnels, the train's headlights), glossy tile and floor, and the textures painted in code.
import * as THREE from 'three';
const tex = (w, h, draw, aniso = 8) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
export { tex };
export const uni = { uTime: { value: 0 }, uHead: { value: 0 }, uEyeW: { value: new THREE.Vector3() }, uDirW: { value: new THREE.Vector3(1, 0, 0) }, uSun: { value: new THREE.Vector3(0.4, 0.3, 0.8) }, uSunC: { value: new THREE.Vector3(1, 1, 1) }, uSky: { value: new THREE.Vector3(0.5, 0.6, 0.7) }, uLamp: { value: 0 } };

const VERT = `attribute vec3 nt; attribute vec4 tc; attribute vec4 rows; attribute vec2 fr; attribute vec3 tint;
varying vec2 vUv; varying vec3 vN, vC, vW; varying vec4 vT, vR; varying vec2 vF;
void main() { vUv = uv; vN = nt; vC = tint; vT = tc; vR = rows; vF = fr; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// tc: lateral, along, height, station (0 tunnel, 1 station; ceiling height = whole part of the hundreds)
const FRAG = `uniform sampler2D map; uniform float uMap, uGloss, uGlow, uBump, uHead, uTime; uniform vec3 uEyeW, uDirW, uSun, uSunC, uSky; uniform float uOpen, uLamp;
varying vec2 vUv; varying vec3 vN, vC, vW; varying vec4 vT, vR; varying vec2 vF;
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float tubes(float s, float soft) { float q = abs(fract(s / 3.048) - .5) * 3.048; return smoothstep(1.32 + soft, 1.32 - soft, q); } // 8 ft fixtures end to end with short gaps
void main() {
  vec4 t = uMap > .5 ? texture2D(map, vUv) : vec4(1.); if (t.a < .4) discard;
  vec3 base = t.rgb * vC; vec3 n = normalize(gl_FrontFacing ? vN : -vN); if (uGlow > .5) { gl_FragColor = vec4(base * uGlow, 1.);
    #include <colorspace_fragment>
    return; }
  vec3 E = uEyeW - vW; float D = length(E); E /= D; vec3 r = vec3(vF, 0.), f = vec3(-vF.y, vF.x, 0.), V = vec3(dot(E, r), dot(E, f), E.z);
  if (dot(n, V) < 0.) n = -n;
  if (uBump > 0.) { vec2 q = vUv * uBump; float e = .35, a = vn(q); n = normalize(n + (abs(n.z) > .7 ? vec3(vn(q + vec2(e, 0.)) - a, vn(q + vec2(0., e)) - a, 0.) : vec3(0., vn(q + vec2(e, 0.)) - a, vn(q + vec2(0., e)) - a)) * .16); }
  float st = clamp(fract(vT.w) * 2., 0., 1.), H = floor(vT.w) * .1; vec3 R = reflect(-V, n); vec3 L = vec3(0.), S = vec3(0.), white = vec3(1., .975, .9);
  float fres = .04 + .96 * pow(1. - max(dot(n, V), 0.), 5.), ro = 1. - uGloss;
  if (st > .01) {
    for (int i = 0; i < 4; i++) { float x = vR[i]; if (x > 900.) continue; vec2 d = vec2(x - vT.x, H - vT.z); float d2 = dot(d, d) + .05, k = max(0., n.x * d.x + n.z * d.y) / d2; L += white * (k * 1.18 + .08 / (1. + d2 * .12)) * (.86 + .14 * tubes(vT.y, 1.1 + length(d) * .3));
      if (uGloss > .02 && R.z > .03) { float T = max(0., (H - vT.z) / R.z), l = vT.x + R.x * T - x, w = .07 + ro * T * .22; S += white * exp(-l * l / (w * w)) * tubes(vT.y + R.y * T, .06 + ro * T * .3) * (.10 / (.10 + ro * T * .12)); } }
    L += white * .23 * (.75 + .25 * n.z); S *= fres * uGloss * 5.5;
  }
  if (uOpen > .5) { vec3 W = vec3(n.x * r.x + n.y * f.x, n.x * r.y + n.y * f.y, n.z); float roof = st > .5 ? 1. : 0., edge = 0.; // daylight; under the canopy it comes in from the sides
    vec3 day = uSky * (roof > .5 ? .74 + .16 * abs(n.x) + .10 * n.z : .62 + .38 * n.z) + uSunC * max(dot(W, uSun), 0.) * (roof > .5 ? .10 : 1.); L = L * uLamp * .8 * roof + day; S *= uLamp * roof; vec3 c = base * L + S; c = c * (1. + c * .12) / (1. + c * .42); gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    return; }
  if (st < .99) { float q = (fract(vT.y / 15.) - .5) * 15., dz = 3.15 - vT.z; vec3 warm = vec3(1., .8, .52); float a = 0.; for (int i = 0; i < 2; i++) { float x = i == 0 ? vR.x : vR.y; vec3 d = vec3(x - vT.x, -q, dz); float d2 = dot(d, d) + .12; a += (max(dot(n, d) / sqrt(d2), 0.) + .22) / d2; } L = mix(warm * (min(a, 3.) * 1.7 + .05), L, st); }
  if (uHead > 0.) { float c = max(dot(-E, uDirW), 0.); L += vec3(1., .93, .8) * uHead * (max(dot(n, V), 0.) * .8 + .12) * smoothstep(.80, .985, c) * 26. / (18. + D * D * .035) * smoothstep(1.5, 9., D); }
  vec3 c = base * L + S; c *= exp(-D * mix(.0055, .0012, st)); c = c * (1. + c * .12) / (1. + c * .42);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
export const mat = (map, { gloss = 0, glow = 0, bump = 0, open = 0 } = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { map: { value: map || null }, uMap: { value: map ? 1 : 0 }, uGloss: { value: gloss }, uGlow: { value: glow }, uBump: { value: bump }, uOpen: { value: open }, ...uni } });

const rnd = Math.random, dots = (g, w, h, n, a, max = 5) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.55 ? '0,0,0' : '255,246,230'},${rnd() * a})`; const s = 0.6 + rnd() * max; g.fillRect(rnd() * w, rnd() * h, s, s); } };
const blot = (g, w, h, n, c, a, R) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = R * (0.3 + rnd()), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a * rnd()})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
export function surfaces() {
  const floor = tex(1024, 1024, (g, w, h) => { // 4.5 m of worn concrete with gum and scuffs
    g.fillStyle = '#8b8780'; g.fillRect(0, 0, w, h); blot(g, w, h, 90, '60,54,46', 0.20, 150); blot(g, w, h, 60, '196,190,176', 0.16, 120); dots(g, w, h, 24000, 0.13, 2.2);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.strokeStyle = 'rgba(30,27,23,.42)'; g.lineWidth = 3; g.strokeRect((i * w) / 3, (j * h) / 3, w / 3, h / 3); g.strokeStyle = 'rgba(255,250,235,.10)'; g.lineWidth = 1; g.strokeRect((i * w) / 3 + 3, (j * h) / 3 + 3, w / 3, h / 3); }
    for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(32,30,28,${0.35 + rnd() * 0.4})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 4.5, 2 + rnd() * 3.5, rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(40,36,30,.35)'; g.lineWidth = 1; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo((x += (rnd() - 0.5) * 60), (y += (rnd() - 0.4) * 50)); g.stroke(); } });
  const edge = tex(256, 256, (g, w, h) => { // 0.61 m tactile strip: raised domes
    g.fillStyle = '#d9a916'; g.fillRect(0, 0, w, h); blot(g, w, h, 14, '70,50,10', 0.34, 90); dots(g, w, h, 1500, 0.12, 2);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const x = (i + 0.5) * 25.6, y = (j + 0.5) * 25.6, q = g.createRadialGradient(x - 2, y - 2, 1, x, y, 8.5); q.addColorStop(0, '#f6cf4a'); q.addColorStop(0.6, '#d3a114'); q.addColorStop(1, 'rgba(96,68,6,.75)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } });
  const bed = tex(1024, 512, (g, w, h) => { // u: 2.44 m along (4 ties), v: 3.8 m across
    g.fillStyle = '#39342f'; g.fillRect(0, 0, w, h); blot(g, w, h, 60, '18,15,12', 0.5, 90); dots(g, w, h, 9000, 0.22, 3.4); const m = h / 3.8;
    for (let i = 0; i < 4; i++) { const x = i * 256 + 40; g.fillStyle = '#4a3b2e'; g.fillRect(x, 0.62 * m, 104, 2.56 * m); g.fillStyle = 'rgba(255,230,190,.08)'; g.fillRect(x, 0.62 * m, 5, 2.56 * m); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 100, 0.62 * m, 9, 2.56 * m); for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(20,14,8,${rnd() * 0.4})`; g.fillRect(x, (0.62 + rnd() * 2.5) * m, 104, 1 + rnd() * 2); } for (const y of [1.18, 2.62]) { g.fillStyle = '#6d6259'; g.fillRect(x + 22, (y - 0.17) * m, 60, 0.34 * m); g.fillStyle = '#241f1b'; for (const [a, b] of [[8, -0.12], [48, -0.12], [8, 0.1], [48, 0.1]]) g.fillRect(x + 22 + a, (y + b) * m, 5, 5); } }
    g.fillStyle = '#1b1815'; g.fillRect(0, 1.74 * m, w, 0.32 * m); g.fillStyle = 'rgba(120,130,130,.20)'; g.fillRect(0, 1.80 * m, w, 0.14 * m); // drain between the rails
    for (let i = 0; i < 34; i++) { g.save(); g.translate(rnd() * w, (0.3 + rnd() * 3.2) * m); g.rotate(rnd() * 6); g.fillStyle = ['#b9b2a4', '#7f8a8f', '#8d3b32', '#c8c1b2', '#3f5d77', '#a08c5a'][i % 6]; g.globalAlpha = 0.5; g.fillRect(0, 0, 5 + rnd() * 15, 3 + rnd() * 9); g.restore(); } });
  const plaster = tex(512, 512, (g, w, h) => { g.fillStyle = '#b9b3a4'; g.fillRect(0, 0, w, h); blot(g, w, h, 50, '70,58,42', 0.32, 110); blot(g, w, h, 26, '235,230,216', 0.3, 90); dots(g, w, h, 5000, 0.10, 2.4); for (let i = 0; i < 9; i++) { let x = rnd() * w, y = rnd() * h; const R = 5 + rnd() * 16, o = []; for (let k = 0; k < 14; k++) { const q = R * (0.6 + rnd() * 0.6); o.push([x + Math.cos((k / 14) * 6.28) * q * 1.5, y + Math.sin((k / 14) * 6.28) * q]); } g.fillStyle = 'rgba(128,118,100,.5)'; g.beginPath(); for (const q of o) g.lineTo(...q); g.fill(); g.strokeStyle = 'rgba(70,60,46,.35)'; g.lineWidth = 1; g.closePath(); g.stroke(); } });
  const concrete = tex(1024, 512, (g, w, h) => { // 4 m x 4.75 m of tunnel wall
    g.fillStyle = '#57514a'; g.fillRect(0, 0, w, h); blot(g, w, h, 90, '20,16,12', 0.5, 120); blot(g, w, h, 30, '150,140,120', 0.18, 90); dots(g, w, h, 9000, 0.16, 3); for (let i = 0; i < 46; i++) { const x = rnd() * w, l = 60 + rnd() * 360, y = rnd() * 120, q = g.createLinearGradient(0, y, 0, y + l), c = rnd() < 0.25 ? '205,198,180' : '14,11,8'; q.addColorStop(0, `rgba(${c},.42)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x, y, 2 + rnd() * 16, l); }
    for (const x of [0, w / 2]) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, 0, 5, h); } });
  const iron = tex(512, 512, (g, w, h) => { g.fillStyle = '#4b4541'; g.fillRect(0, 0, w, h); blot(g, w, h, 50, '16,12,9', 0.5, 90); blot(g, w, h, 30, '120,78,44', 0.3, 70); dots(g, w, h, 5000, 0.18, 3); for (const x of [0, 256]) { g.fillStyle = '#322d2a'; g.fillRect(x, 0, 34, h); g.fillStyle = 'rgba(255,240,220,.14)'; g.fillRect(x + 34, 0, 4, h); for (let y = 10; y < h; y += 32) { g.fillStyle = '#1b1816'; g.beginPath(); g.arc(x + 17, y, 6, 0, 7); g.fill(); } } g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, w, 6); });
  const steel = tex(128, 512, (g, w, h) => { g.fillStyle = '#dedede'; g.fillRect(0, 0, w, h); blot(g, w, h, 26, '40,34,26', 0.30, 60); dots(g, w, h, 900, 0.16, 3); for (let y = 20; y < h; y += 42) for (const x of [26, w - 26]) { const q = g.createRadialGradient(x - 2, y - 3, 1, x, y, 8); q.addColorStop(0, '#fff'); q.addColorStop(0.55, '#cfcfcf'); q.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(96,62,36,.55)'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 9, 2 + rnd() * 5); } });
  const white = tex(512, 512, (g, w, h) => { g.fillStyle = '#e3dfd2'; g.fillRect(0, 0, w, h); const t = 32; for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t * 2) { const o = (y / t) & 1 ? t : 0; g.fillStyle = `rgba(${rnd() < 0.5 ? '120,108,84' : '255,255,255'},${rnd() * 0.16})`; g.fillRect((x + o) % w, y, t * 2, t); g.fillStyle = 'rgba(80,72,58,.42)'; g.fillRect((x + o) % w, y, 2, t); } g.fillStyle = 'rgba(80,72,58,.42)'; for (let y = 0; y < h; y += t) g.fillRect(0, y, w, 2); });
  return { floor: mat(floor, { gloss: 0.42, bump: 9 }), edge: mat(edge, { gloss: 0.3 }), bed: mat(bed, { gloss: 0.12, bump: 14 }), plaster: mat(plaster, { bump: 6 }), concrete: mat(concrete, { bump: 7 }), iron: mat(iron, { gloss: 0.12, bump: 5 }), steel: mat(steel, { gloss: 0.35 }), white: mat(white, { gloss: 0.8, bump: 3 }), flat: mat(null, { gloss: 0.12 }), folk: mat(null, { gloss: 0.12 }), gloss: mat(null, { gloss: 0.72 }), glow: mat(null, { glow: 1 }) };
}

// Collects geometry in the track's own frame: l across (right is positive), s along, h up.
export class Mesh3 {
  constructor() { this.b = new Map(); this.folk = []; this.rows = [999, 999, 999, 999]; this.st = 0; }
  buf(m) { let q = this.b.get(m); if (!q) this.b.set(m, (q = { p: [], u: [], c: [], n: [], t: [], r: [], f: [], i: [] })); return q; }
  // corners: [frame, l, h, u, v, colour multiplier?] ; n: normal in (across, along, up)
  quad(m, A, n, col = [1, 1, 1]) {
    const q = this.buf(m), k = q.p.length / 3; for (const [f, l, h, u, v, g = 1, a = 0] of A) { q.p.push(f.x + f.rx * l - f.ry * a, f.y + f.ry * l + f.rx * a, f.z + h); q.u.push(u, v); q.c.push(col[0] * g, col[1] * g, col[2] * g); q.n.push(n[0], n[1], n[2]); q.t.push(l, f.s + a, h, this.st); q.r.push(...this.rows); q.f.push(f.rx, f.ry); }
    q.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // a surface running along the track between two frames, from (l0,h0) to (l1,h1)
  run(m, f, g, l0, h0, l1, h1, us = 1, v0 = 0, v1 = 1, col, k0 = 1, k1 = 1, flip = 1) { const L = Math.hypot(l1 - l0, h1 - h0) || 1; this.quad(m, [[f, l0, h0, f.s / us, v0, k0], [g, l0, h0, g.s / us, v0, k0], [g, l1, h1, g.s / us, v1, k1], [f, l1, h1, f.s / us, v1, k1]], [(-(h1 - h0) / L) * flip, 0, ((l1 - l0) / L) * flip], col); }
  // box centred at (l, s offset a), size w across, d along
  box(m, f, l, a, h0, h1, w, d, col, uv = 1, top = true) {
    const W = w / 2, D = d / 2, q = (x, y, h, u, v, g) => [f, l + x, h, u, v, g, a + y], H = (h1 - h0) / uv;
    this.quad(m, [q(-W, -D, h0, 0, 0, 0.8), q(W, -D, h0, 1, 0, 0.8), q(W, -D, h1, 1, H), q(-W, -D, h1, 0, H)], [0, -1, 0], col); this.quad(m, [q(W, D, h0, 0, 0, 0.8), q(-W, D, h0, 1, 0, 0.8), q(-W, D, h1, 1, H), q(W, D, h1, 0, H)], [0, 1, 0], col);
    this.quad(m, [q(W, -D, h0, 0, 0, 0.8), q(W, D, h0, 1, 0, 0.8), q(W, D, h1, 1, H), q(W, -D, h1, 0, H)], [1, 0, 0], col); this.quad(m, [q(-W, D, h0, 0, 0, 0.8), q(-W, -D, h0, 1, 0, 0.8), q(-W, -D, h1, 1, H), q(-W, D, h1, 0, H)], [-1, 0, 0], col);
    if (top) this.quad(m, [q(-W, -D, h1, 0, 0), q(W, -D, h1, 1, 0), q(W, D, h1, 1, 1), q(-W, D, h1, 0, 1)], [0, 0, 1], col); if (h0 > 0.3) this.quad(m, [q(-W, D, h0, 0, 0), q(W, D, h0, 1, 0), q(W, -D, h0, 1, 1), q(-W, -D, h0, 0, 1)], [0, 0, -1], col);
  }
  // round thing standing up or lying along the track: rings of [height or offset, radius]
  round(m, f, l, a, rings, col, n = 10, sq = 1) { for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const t0 = (i / n) * 6.2832, t1 = ((i + 1) / n) * 6.2832, [h0, r0] = rings[r], [h1, r1] = rings[r + 1], c = (t, h, R) => [f, l + Math.cos(t) * R, h, t / 6.28, h, 1, a + Math.sin(t) * R * sq], tm = (t0 + t1) / 2; this.quad(m, [c(t0, h0, r0), c(t1, h0, r0), c(t1, h1, r1), c(t0, h1, r1)], [Math.cos(tm), Math.sin(tm), (r0 - r1) / (Math.abs(h1 - h0) + 0.02)], col); } }
  // two-faced sign facing along the track (across = true) or towards the platform
  board(m, f, l, a, h0, h1, len, across, thick = 0.05) {
    for (const d of [1, -1]) { const A = (d * len) / 2, c = (o, h, u, v) => (across ? [f, l + o, h, u, v, 1, a - (d * thick) / 2] : [f, l + (d * thick) / 2, h, u, v, 1, a + o]); this.quad(m, [c(-A, h0, 0, 0), c(A, h0, 1, 0), c(A, h1, 1, 1), c(-A, h1, 0, 1)], across ? [0, -d, 0] : [d, 0, 0]); }
  }
  meshes(O) { const out = []; for (const [m, q] of this.b) { if (!q.i.length) continue; const e = new THREE.BufferGeometry(), a = (k, d, n) => e.setAttribute(k, new THREE.Float32BufferAttribute(d, n)); a('position', q.p, 3); a('uv', q.u, 2); a('tint', q.c, 3); a('nt', q.n, 3); a('tc', q.t, 4); a('rows', q.r, 4); a('fr', q.f, 2); e.setIndex(q.i); const x = new THREE.Mesh(e, m); x.position.set(...O); x.frustumCulled = false; out.push(x); } return out; }
}
