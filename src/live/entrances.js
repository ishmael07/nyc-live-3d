// Street entrances of the subway at their real places: stairs with cast-iron railings and globe lamps, lift kiosks, stairs up to the elevated lines.
// Only those near the middle of the view are built. A stairwell is one quad whose shader looks down into the hole.
import * as THREE from 'three';
import { toLocal } from '../geo.js';
import { airIn } from '../air.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flight, AD } from '../walk/ground/pits.js'; // how large each flight really is; on foot, near by, walk/stairs.js draws them with real steps
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif', GREEN = '#1f4a3c', DARK = '#17191b', L = 4.7, W = 1.75, MAXN = 160;
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const box = (x0, x1, y0, y1, z0, z1, c = GREEN) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return paint(g, c); };
const ball = (x, y, z, r, c, half) => { const g = new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, half > 0 ? 0 : Math.PI / 2, Math.PI / 2); g.rotateX(Math.PI / 2); g.translate(x, y, z); return paint(g, c); };
const pole = (x, y, z0, z1, r, c = GREEN) => { const g = new THREE.CylinderGeometry(r, r * 1.15, z1 - z0, 10); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return paint(g, c); };
const lampPost = (x, y, h = 2.35) => [box(x - 0.11, x + 0.11, y - 0.11, y + 0.11, 0, 1.32), box(x - 0.14, x + 0.14, y - 0.14, y + 0.14, 0, 0.22), box(x - 0.135, x + 0.135, y - 0.135, y + 0.135, 1.26, 1.36), pole(x, y, 1.36, h, 0.045), pole(x, y, h, h + 0.10, 0.11)];
function rail(x0, y0, x1, y1) { // cast-iron railing with thin bars
  const o = [], d = Math.hypot(x1 - x0, y1 - y0), along = Math.abs(x1 - x0) > 0.01, b = (t0, t1, w, z0, z1) => (along ? box(x0 + t0, x0 + t1, y0 - w, y0 + w, z0, z1) : box(x0 - w, x0 + w, y0 + t0, y0 + t1, z0, z1));
  o.push(b(0, d, 0.035, 1.03, 1.10), b(0, d, 0.022, 0.86, 0.90), b(0, d, 0.022, 0.24, 0.28)); for (let t = 0.12; t < d; t += 0.145) o.push(b(t - 0.011, t + 0.011, 0.011, 0.26, 1.04)); for (let t = 0; t <= d + 0.01; t += d / Math.max(1, Math.round(d / 1.55))) o.push(b(t - 0.05, t + 0.05, 0.05, 0, 1.16)); return o;
}
const globes = (list, h = 2.35) => [mergeGeometries(list.map(([x, y]) => ball(x, y, h + 0.30, 0.215, '#ffffff', 1))), mergeGeometries(list.map(([x, y]) => ball(x, y, h + 0.30, 0.215, '#ffffff', -1)))];
function models() {
  const a = L / 2, w = W / 2, kerb = [box(-a, a + 0.08, w, w + 0.17, 0, 0.17, DARK), box(-a, a + 0.08, -w - 0.17, -w, 0, 0.17, DARK), box(a - 0.09, a + 0.08, -w, w, 0, 0.17, DARK)];
  const pad = (x0, x1, y0, y1, h) => { const c = '#85827b', k = h ? [box(x0, x1, h, y1, 0, 0.035, c), box(x0, x1, y0, -h, 0, 0.035, c), box(a + 0.08, x1, -h, h, 0, 0.035, c), box(x0, -a, -h, h, 0, 0.035, c)] : [box(x0, x1, y0, y1, 0, 0.035, c)]; return k; };
  // closed end: two square posts and between them the black sign in its frame. The way in: two lamps with globes, or a gate with a sign across it
  const v = w + 0.085, stair = [...kerb, ...rail(-a, v, a, v), ...rail(-a, -v, a, -v), box(a - 0.1, a + 0.06, v - 0.08, v + 0.08, 0.17, 1.24), box(a - 0.1, a + 0.06, -v - 0.08, -v + 0.08, 0.17, 1.24), box(a - 0.04, a + 0.05, -w, w, 0.17, 1.24, '#47494a'), box(a + 0.05, a + 0.06, -0.8, 0.8, 0.2, 1.13, DARK), box(-a + 0.3, a - 0.2, w - 0.07, w - 0.03, 0.86, 0.90, '#9aa0a4')], ground = mergeGeometries(pad(-a - 2.2, a + 0.9, -w - 1.0, w + 1.0, w + 0.17));
  const lamps0 = mergeGeometries([...stair, ...lampPost(-a, v), ...lampPost(-a, -v)]), gate = mergeGeometries([...stair, box(-a - 0.07, -a + 0.07, v - 0.07, v + 0.07, 0.17, 2.62), box(-a - 0.07, -a + 0.07, -v - 0.07, -v + 0.07, 0.17, 2.62), box(-a - 0.17, -a + 0.17, -v - 0.12, v + 0.12, 2.62, 2.72), box(-a - 0.11, -a + 0.11, -v - 0.12, v + 0.12, 2.72, 2.82), box(-a - 0.045, -a + 0.045, -w, w, 2.2, 2.56, DARK)]), column = mergeGeometries([box(AD[0], AD[1], -AD[3], AD[3], 0, 3.1, '#141415'), box(AD[0] + 0.03, AD[1] - 0.03, 0.03 - AD[3], AD[3] - 0.03, 3.1, 3.2, '#2fbf62')]);
  const f = 1.15, g = 1.25, H = 3.05, lift = mergeGeometries([...pad(-f - 2.2, f + 0.8, -g - 0.8, g + 0.8),box(-f, f, -g, g, 0, 0.18, DARK), ...[-f, f].flatMap((x) => [-g, g].map((y) => box(x - 0.09, x + 0.09, y - 0.09, y + 0.09, 0, H))), ...[1.05, 2.25].flatMap((z) => [box(-f, f, -g - 0.05, -g + 0.05, z, z + 0.09), box(-f, f, g - 0.05, g + 0.05, z, z + 0.09), box(f - 0.05, f + 0.05, -g, g, z, z + 0.09)]), box(-f + 0.04, f - 0.04, -g + 0.04, g - 0.04, 0.18, 2.3, '#5f7d86'), box(-f - 0.02, -f + 0.05, -0.55, 0.55, 0.18, 2.15, '#a9afb3'), box(-f - 0.03, -f + 0.06, -0.012, 0.012, 0.18, 2.15, DARK), box(-f - 0.06, f + 0.06, -g - 0.06, g + 0.06, 2.34, H, GREEN), box(-f - 0.16, f + 0.16, -g - 0.16, g + 0.16, H, H + 0.13), box(-f * 0.7, f * 0.7, -g * 0.7, g * 0.7, H + 0.13, H + 0.42)]);
  const post = mergeGeometries([...lampPost(-1.15, 0), ...lampPost(1.15, 0), box(-1.1, 1.1, -0.04, 0.04, 1.72, 2.26, DARK)]);
  const up = [], n = 30, rise = 0.185, go = 0.30, steps = []; for (let i = 0; i < n; i++) steps.push(box(i * go, i * go + go + 0.03, -w, w, i * rise + 0.02, i * rise + rise, i % 2 ? '#7d8285' : '#74797c'));
  const E = n * go, Z = n * rise, slope = (y0, y1, z0, z1, c) => { const g2 = new THREE.BufferGeometry(), P = [[0, y0, z0], [E, y0, z0 + Z], [E, y0, z1 + Z], [0, y0, z1], [0, y1, z0], [E, y1, z0 + Z], [E, y1, z1 + Z], [0, y1, z1]], F = [[0, 1, 2, 3], [5, 4, 7, 6], [3, 2, 6, 7], [4, 5, 1, 0], [4, 0, 3, 7], [1, 5, 6, 2]], v = []; for (const q of F) for (const k of [0, 1, 2, 0, 2, 3]) v.push(...P[q[k]]); g2.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g2.computeVertexNormals(); return paint(g2, c); };
  up.push(slope(-w - 0.10, -w, -0.10, 1.15, '#2d5b4b'), slope(w, w + 0.10, -0.10, 1.15, '#2d5b4b'), slope(-w - 0.09, -w - 0.03, 2.35, 2.55, GREEN), slope(w + 0.03, w + 0.09, 2.35, 2.55, GREEN), slope(-w - 0.28, w + 0.28, 2.55, 2.64, '#5b6a64'), slope(-w, w, -0.22, -0.02, '#2b4b40'));
  for (let x = 0; x <= E; x += E / 5) for (const y of [-w - 0.06, w + 0.06]) { const z = (x / E) * Z; up.push(box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, Math.max(0, z - 0.2), z + 2.55)); } for (const x of [E * 0.62, E]) for (const y of [-w - 0.02, w + 0.02]) up.push(box(x - 0.08, x + 0.08, y - 0.08, y + 0.08, 0, (x / E) * Z));
  up.push(box(-0.10, 0.02, -w - 0.12, w + 0.12, 2.40, 3.0, DARK), box(E, E + 2.2, -w - 0.1, w + 0.1, Z - 0.16, Z, '#5b6a64'));
  const front = [a + 0.065, 0, 0.88, 1.54, 0.46, 1], m = { 0: { solid: lamps0, globes: globes([[-a, v], [-a, -v]]), sign: [front] }, g: { solid: gate, sign: [front, [-a - 0.05, 0, 2.38, 1.6, 0.34, -1], [-a + 0.05, 0, 2.38, 1.6, 0.34, 1]] }, pad: { solid: ground }, ad: { solid: column }, 1: { solid: lift, sign: [[-f - 0.07, 0, 2.69, 2.2, 0.60, -1], [f + 0.07, 0, 2.69, 2.2, 0.60, 1], [0, g + 0.07, 2.69, 2.0, 0.60, 2], [0, -g - 0.07, 2.69, 2.0, 0.60, -2]] }, 2: { solid: post, globes: globes([[-1.15, 0], [1.15, 0]]), sign: [[0, 0.045, 1.99, 2.1, 0.52, 2], [0, -0.045, 1.99, 2.1, 0.52, -2]] }, 3: { solid: mergeGeometries([...up, ...steps]), sign: [[-0.105, 0, 2.70, 1.9, 0.58, -1]] } };
  // in the front of a house (3 m wide, the others are stretched): a dark frame, a sill, a flat canopy; the passage is the quad of GATE
  const o = 1.68, T = 3.1; m.w = { solid: mergeGeometries([box(-0.26, 0.04, 1.5, o, 0, T), box(-0.26, 0.04, -o, -1.5, 0, T), box(-0.24, 0.04, -1.5, 1.5, 2.42, T), box(-0.34, 0.04, -o - 0.05, o + 0.05, T, T + 0.07), box(-0.3, 0, -1.5, 1.5, 0, 0.02, '#4b4a47'), box(-0.31, -0.24, -1.5, 1.5, 2.48, 2.92, '#0d0e10')].map((g) => (g.attributes.color.array[1] > 0.05 ? paint(g, DARK) : g))), sign: [[-0.315, 0, 2.7, 1.44, 0.43, -1]] };
  m[3].far = mergeGeometries([...up, slope(-w, w, 0, 0.1, '#777c7f')]); // from afar the flight is one slope
  return m;
}
const PIT = { // looks into a box with steps: x runs down the stairs
  vertexShader: 'varying vec3 p, e; void main(){ vec4 w = instanceMatrix*vec4(position,1.); mat3 r = mat3(instanceMatrix); p = position; e = (uEye - w.xyz)*r/vec3(dot(r[0],r[0]),dot(r[1],r[1]),1.) + position; /*hill:stand*/gl_Position = projectionMatrix*modelViewMatrix*w; }',
  fragmentShader: `precision highp float; varying vec3 p, e; uniform float night; uniform vec3 day;
    void main(){ vec3 d = normalize(p - e); float L = ${L.toFixed(2)}, W = ${(W / 2).toFixed(3)}, s = 0.62; d.z = min(d.z, -1e-4);
      vec3 o = vec3(p.x + L*.5, p.y, 0.); float ty = ((d.y > 0. ? W : -W) - o.y)/(abs(d.y) < 1e-5 ? 1e-5 : d.y), q = d.z + s*d.x, ts = q < -1e-5 ? (-s*o.x)/q : 1e4, tx = d.x > 1e-5 ? (L - o.x)/d.x : 1e4; ts = max(ts, 0.);
      float t = min(ty, min(ts, tx)); vec3 h = o + d*t; float dep = clamp(-h.z/3.0, 0., 1.); vec3 c;
      if (t == ts) { float k = fract(h.x/0.29); c = mix(vec3(.20,.19,.18), vec3(.40,.39,.37), smoothstep(.18,.3,k)); c = mix(c, vec3(.75,.62,.12), (1.-smoothstep(.05,.09,abs(k-.36)))*.8); }
      else if (t == ty) { vec2 g = fract(vec2(h.x/0.15, h.z/0.15)); c = vec3(.80,.79,.74)*(1. - .22*(step(g.x,.07)+step(g.y,.07))); if (h.z > -.16) c = vec3(.10); }
      else c = vec3(.03) + vec3(.55,.5,.4)*smoothstep(-1.9,-2.5,h.z);
      vec3 lit = day*mix(1.,.16,smoothstep(0.,.75,dep)) + vec3(1.,.90,.70)*(.10+.42*smoothstep(.2,1.,dep))*(0.35+.65*night);
      gl_FragColor = vec4(c*lit, 1.);
      #include <colorspace_fragment>
    }` };

const GATE = { // looks through the opening in the wall of a house: tiled walls, a flight of stairs, a row of tubes on the ceiling. x runs into the house
  vertexShader: PIT.vertexShader,
  fragmentShader: `precision highp float; varying vec3 p, e; uniform float night; uniform vec3 day;
    void main(){ vec3 d = normalize(p - e), o = p; d.x = max(d.x, 1e-4); float s = .67, w = 1.5, t = ((d.y > 0. ? w : -w) - o.y)/(abs(d.y) < 1e-5 ? 1e-5 : d.y), a = (9. - o.x)/d.x, q = d.z + s*d.x, k = 0.; if (a < t) t = a;
      if (d.z < 0.) { a = -o.z/d.z; if (a < t && o.x + d.x*a < .6) { t = a; k = 1.; } } else { a = (2.8 - o.z)/d.z; if (a < t && o.x + d.x*a < 2.3) { t = a; k = 2.; } }
      if (q < 0.) { a = (s*(.6 - o.x) - o.z)/q; if (a > 0. && a < t && o.x + d.x*a > .6) { t = a; k = 1.; } } else { a = (2.8 + s*(2.3 - o.x) - o.z)/q; if (a < t && o.x + d.x*a > 2.3) { t = a; k = 2.; } }
      vec3 h = o + d*t, c = vec3(.72,.70,.64); if (k == 1.) c = h.x < .6 ? vec3(.22) : mix(vec3(.16), vec3(.36), smoothstep(.1,.3,fract((h.x - .6)/.27))); else if (k == 2.) c = vec3(.45); else { vec2 g = fract(vec2(h.x/.15, h.z/.076)); c *= 1. - .12*(step(g.x,.05) + step(g.y,.08)); }
      vec3 l = day*.9*exp(-max(h.x,0.)*.55) + vec3(1.,.95,.85)*(.16 + .75*night)*(k == 2. ? .6 : 1.); if (k == 2. && abs(h.y) < .08 && fract(h.x/1.9) < .7) l = vec3(2.4);
      gl_FragColor = vec4(c*l, 1.);
      #include <colorspace_fragment>
    }` };

export function createEntrances({ data, net, env, plates = [], low }) {
  const group = new THREE.Group(), M = models(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }); /*hill:stand*/ mat.onBeforeCompile = airIn; mat.customProgramCacheKey = () => 'far'; // the air of the map, src/air.js
  const top = new THREE.MeshBasicMaterial({ vertexColors: false, color: 0xffffff }), bot = new THREE.MeshBasicMaterial({ color: 0xffffff }), signM = [];
  const pitM = new THREE.ShaderMaterial({ ...PIT, vertexShader: 'uniform vec3 uEye;' + PIT.vertexShader, uniforms: { uEye: { value: new THREE.Vector3() }, night: { value: 0 }, day: { value: new THREE.Color(1, 1, 1) } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const I = (g, m, n = MAXN) => { const q = new THREE.InstancedMesh(g, m, n); q.count = 0; q.frustumCulled = q.visible = false; q.userData.still = true; group.add(q); return q; };
  const inst = {}; for (const k in M) { inst[k] = { solid: I(M[k].solid, mat), far: M[k].far && I(M[k].far, mat), g: M[k].globes && [I(M[k].globes[0], top), I(M[k].globes[1], bot)] }; }
  const hole = I(new THREE.PlaneGeometry(L, W).translate(0, 0, 0.012), pitM), gateM = new THREE.ShaderMaterial({ ...GATE, vertexShader: pitM.vertexShader, uniforms: pitM.uniforms }), gate = I(new THREE.PlaneGeometry(2.42, 3).rotateY(-Math.PI / 2).translate(-0.12, 0, 1.21), gateM);
  const grid = new Map(), S = 400, put = (o) => { const k = `${Math.floor(o.x / S)},${Math.floor(o.y / S)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); };
  for (const [x, y, h, k, i, l, w] of data.entrances) { const f = flight([x, y, h, k, data.ids[i], l, w]); put({ x, y, h, k: k % 10, m: f?.gate ? 'g' : k % 10 === 2 && w > 0 ? 'w' : k % 10, w: k % 10 === 2 && w > 0 ? w : 0, f, exit: k > 9, id: data.ids[i] }); } for (const p of plates) put({ ...p, k: 'p', m: 'p' });
  const tex = new Map(); // station name signs, made when needed
  function sign(key) {
    const [id, street] = key.split('|'); let t = tex.get(key); if (t) { t.used = performance.now(); return t; }
    const s = net.stops[id], c = document.createElement('canvas'); c.width = 512; c.height = 152; const g = c.getContext('2d'); g.fillStyle = '#0d0e10'; g.fillRect(0, 0, 512, 152); g.fillStyle = '#fff'; g.fillRect(0, 9, 512, 4);
    const nm = s.n.replace(/-/g, '–'); g.font = `700 50px ${FONT}`; g.textBaseline = 'middle'; g.fillText(nm, 18, 48, 476); let x = 40; for (const r of (data.routes[id]?.[street ? 1 : 0] || s.r.filter((q) => !/X$/.test(q))).slice(0, 9)) { const q = net.route(r); g.fillStyle = q.c; g.beginPath(); g.arc(x, 110, 27, 0, 7); g.fill(); g.fillStyle = q.t; g.font = `700 36px ${FONT}`; g.textAlign = 'center'; g.fillText(q.n === 'SIR' ? 'S' : q.n, x, 112); g.textAlign = 'left'; x += 55; }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const m = new THREE.MeshBasicMaterial({ map }); signM.push(m); t = { m, used: performance.now() }; tex.set(key, t); return t;
  }
  let at = null, signs = [], shown = 0; const mx = new THREE.Matrix4(), mv = new THREE.Matrix4(), size = new THREE.Vector3(), dummy = new THREE.Color(), GREENC = new THREE.Color('#1b8a4b'), REDC = new THREE.Color('#c8372c');
  let near = [], foot = null, seen = -1, reals = -1;
  /** Writes the models of what is in the list: all of it on the map, on foot only what the camera can see; from afar the plain flight of stairs, and beyond `solid` only the lamps. */
  function place(solid = 1e9, gaze = null) {
    const n = { 0: 0, 1: 0, 2: 0, 3: 0, g: 0, w: 0, pad: 0, ad: 0 }, f = { 3: 0 }; let nh = 0, ng = 0; seen = gaze ? gaze.v : -1; shown = 0;
    for (const [d, o] of near) {
      if (o.k === 'p' || (gaze && (!gaze.has(o.x, o.y, 6) || foot?.real?.(o)))) continue; mx.makeRotationZ(o.h); if (o.f) { mx.setPosition(o.x + o.f.c * -o.f.L / 2, o.y + o.f.s * -o.f.L / 2, 0); if (o.f.ad && d < solid) { mv.makeTranslation(0, o.f.ad * (o.f.W / 2 + AD[2]), 0).premultiply(mx); inst.ad.solid.setMatrixAt(n.ad++, mv); } mx.scale(size.set(o.f.L / 4.86, o.f.W / 2.09, 1)); } if (o.w) mx.scale(size.set(1, o.w / 3, 1)); mx.setPosition(o.x, o.y, 0); const k = inst[o.m]; if (o.w && d < solid) gate.setMatrixAt(ng++, mx); if (d < solid) { shown++; if (k.far && d > (gaze ? 45 : 150)) k.far.setMatrixAt(f[o.k]++, mx); else k.solid.setMatrixAt(n[o.m]++, mx); if (o.k === 0) { hole.setMatrixAt(nh++, mx); if (!gaze) inst.pad.solid.setMatrixAt(n.pad++, mx); } } else if (gaze && o.k === 0) hole.setMatrixAt(nh++, mx);
      if (k.g) { const i = (k.lit = (k.lit || 0) + 1) - 1; k.g[0].setMatrixAt(i, mx); k.g[1].setMatrixAt(i, mx); k.g[0].setColorAt(i, o.exit ? REDC : GREENC); }
    }
    const put = (m, c) => { if (!m) return; m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }; for (const k in inst) { const q = inst[k]; put(q.solid, n[k]); put(q.far, f[k]); for (const m of q.g || []) put(m, q.lit || 0); q.lit = 0; } put(hole, nh); put(gate, ng);
  }
  function fill(cx, cy, R, lamps = R) {
    near = []; for (let i = Math.floor((cx - lamps) / S); i <= Math.floor((cx + lamps) / S); i++) for (let j = Math.floor((cy - lamps) / S); j <= Math.floor((cy + lamps) / S); j++) for (const o of grid.get(`${i},${j}`) || []) { const d = Math.hypot(o.x - cx, o.y - cy); if (d < (o.k === 0 || o.k === 2 ? lamps : R)) near.push([d, o]); }
    near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, MAXN); const by = new Map();
    for (const [d, o] of near) { if (d > R || foot?.real?.(o)) continue; const key = o.k === 'p' ? o.id : o.id + '|s', add = by.get(key) || by.set(key, []).get(key); add.push(o.k === 'p' ? [[[0, 0.03, 0, 2.2, 0.62, 2], [0, -0.03, 0, 2.2, 0.62, -2]], o] : [M[o.m].sign, o]); }
    for (const m of signs) { m.geometry.dispose(); group.remove(m); } signs = [];
    for (const [id, l] of by) {
      const p = [], u = [], x = []; for (const [list, o] of l) { const z0 = o.k === 'p' ? o.z : 0; const c = Math.cos(o.h), s = Math.sin(o.h), kx = o.f ? o.f.L / 4.86 : 1, ky = o.f ? o.f.W / 2.09 : 1;
        for (const [a0, b, z, w0, h, d] of list) { const a = a0 * kx, w = w0 * ky; const ax = Math.abs(d) === 1, sg = Math.sign(d), v = p.length / 3; // d: which way it faces: 1 = +x, 2 = +y
          for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const t = (i * w) / 2, lx = ax ? a : a - t * sg, ly = ax ? b + t * sg : b; p.push(o.x + lx * c - ly * s, o.y + lx * s + ly * c, z0 + z + (j * h) / 2); u.push((i + 1) / 2, (j + 1) / 2); } x.push(v, v + 1, v + 2, v, v + 2, v + 3); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); const m = new THREE.Mesh(g, sign(id).m); m.frustumCulled = false; group.add(m); signs.push(m);
    }
    if (tex.size > 90) for (const [k, t] of tex) if (!by.has(k)) { t.m.map.dispose(); t.m.dispose(); signM.splice(signM.indexOf(t.m), 1); tex.delete(k); }
  }
  let on = true;
  return {
    group, get shown() { return shown; }, setVisible(v) { on = v; },
    /** On foot: only what is near the walker and in sight. Null: back to the map. `real` = { v, has(o) }: the flights that are drawn with real steps, and a number that changes with them. */
    look(x, y, gaze, real = null) { if (!gaze !== !foot) at = null; if (real && real.v !== reals) { reals = real.v; at = null; } foot = gaze ? { x, y, gaze, real: real?.has } : null; },
    update({ zoom, eye, map }) {
      const vis = on && zoom > 15.4; group.visible = vis; if (!vis) return; const q = map.getCenter(), [x, y] = foot ? [foot.x, foot.y] : toLocal(q.lng, q.lat);
      if (foot) { const R = low ? 120 : 190, moved = !at || Math.hypot(at[0] - x, at[1] - y) > 15; if (moved) { at = [x, y]; fill(x, y, R, env.night > 0.3 ? 400 : low ? 215 : 335); } /* the sidewalk is open as far as the streets reach: the dark of every opening is drawn as far */ if (moved || seen !== foot.gaze.v) place(R, foot.gaze); } else if (!at || Math.hypot(at[0] - x, at[1] - y) > 90) { at = [x, y]; fill(x, y, low ? 380 : 620); place(); }
      pitM.uniforms.uEye.value.copy(eye); pitM.uniforms.night.value = env.night; const d = 1 - 0.86 * env.night; pitM.uniforms.day.value.setRGB(d, d, d);
      top.color.setRGB(1, 1, 1).multiplyScalar(0.75 + 0.85 * env.night); bot.color.setHex(0xfff4dc).multiplyScalar(0.85 + 0.5 * env.night); dummy.setScalar(0.85 - 0.25 * env.night); for (const m of signM) m.color.copy(dummy);
    },
  };
}
