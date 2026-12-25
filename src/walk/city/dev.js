// Test page for the houses: the two sample squares (or the real files) with the walk mode's own light and nothing else.
import * as THREE from 'three';
import { env, updateEnv } from '../../env.js';
import { createView } from '../view.js';
import { loadMaterials, GLSL_MAT, MAT } from '../mat/index.js';
import { W, HEAD, OUT2 } from '../shade.js';
import { createLamps } from '../lamps.js';
import { createSolids } from './index.js';
import { createPortals, portalsOf, roomOf } from '../portals.js';
import { GLOW } from '../kit.js';
import { Network } from '../../live/network.js';

export const SPOTS = { v1: [-1815.7, -927.9, 25], v2: [-1668.8, -902.7, 147], v3: [-1950, -955, -65], v4: [-1480, -640, 151], m1: [-583, 1877, -29], m2: [-492, 1876, -109], m3: [-103.4, 1789.5, 151], m4: [-790, 1536, -29], types: [4000, 4000, 0] };
const DATES = { day: '2026-07-10T17:30:00Z', morning: '2026-07-10T13:30:00Z', golden: '2026-07-10T23:15:00Z', dusk: '2026-07-11T00:40:00Z', night: '2026-07-11T03:00:00Z' };
export async function start(el) {
  const Q = new URLSearchParams(location.search), num = (k, d) => +(Q.get(k) ?? d), quality = Q.get('q') || 'high', low = quality === 'low', r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), errs = (window.errs = []); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); el.append(r.domElement); r.autoClear = false;
  r.debug.onShaderError = (g, p, v, f) => { const t = (g.getShaderInfoLog(f) || '') + (g.getShaderInfoLog(v) || '') + (g.getProgramInfoLog(p) || ''); errs.push(t.slice(0, 1200)); console.error('SHADER', t.slice(0, 1200)); };
  updateEnv(new Date(DATES[Q.get('light') || 'day'] || Q.get('light'))); const city0 = { uniforms: { uWords: { value: null } }, shadowScene: new THREE.Scene(), castVersion: 0, walk() {}, cast: () => false, mirror: () => false }, view = createView({ env, quality, city: city0 }), lamps = createLamps({ low }); view.weather.cloud = num('cloud', 0.15); view.relight(); view.snap();
  // with the real houses also the entrances of the subway that lie in them
  let gates = null; if (Q.get('real')) { const [looks, sub] = await Promise.all(['stations', 'subway'].map(async (f) => (await fetch(`./data/${f}.json`)).json())), net = new Network(sub), list = portalsOf(looks, net); gates = createPortals({ list, net, data: looks, low }); view.scene.add(gates.group); window.gates = gates; lamps.add('gates', list.map((f) => [f.x - f.c * 0.12, f.y - f.s * 0.12, 9, 6.4, 6.2, 5.5, -f.c, -f.s, 0, 0, 0, 0, f.half, 0.15, 2.57])); }
  const smp = '/test/fixtures/solids-v.bin@-2050@-1310,/test/fixtures/solids-m.bin@-890@1315,types@4000@4000', solids = createSolids({ quality, base: './data/map/', renderer: r, streets: null, lamps, env, sample: Q.get('real') ? '' : smp, portals: gates && roomOf(gates.list) }); view.scene.add(solids.group); loadMaterials({ renderer: r, base: './data/walk/', quality });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShaderMaterial({ uniforms: { ...W, ...MAT }, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: 'varying vec3 vWpos; void main(){ vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: OUT2 + HEAD + GLSL_MAT + 'uniform vec2 uO; void main(){ Surf s=sidewalk(vWpos.xy,7.,8.,0.,1.); lit(s.c,s.n,s.r,0.,s.ao,0.); }' })); view.scene.add(ground);
  const at = Q.get('at') ? SPOTS[Q.get('at')] : [num('x', SPOTS.v1[0]), num('y', SPOTS.v1[1]), num('h', 25)]; let [x, y, h] = at, pitch = num('p', 0.06), z = num('z', 1.65), t = 0, last = performance.now(); x += num('dx', 0); y += num('dy', 0); const city = new THREE.Scene(), cityCam = new THREE.PerspectiveCamera(), focus = new THREE.Vector3();
  const place = () => { const a = (h * Math.PI) / 180, c = view.cam; c.position.set(x, y, z); c.fov = num('fov', 62); c.aspect = innerWidth / innerHeight; c.lookAt(x + Math.cos(a) * Math.cos(pitch), y + Math.sin(a) * Math.cos(pitch), z + Math.sin(pitch)); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
  function frame() { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt; place(); ground.position.set(Math.round(x), Math.round(y), 0.148); solids.update(x, y, view.cam.position, dt); gates?.update(x, y); GLOW.value = Math.max(0, Math.min(1, (env.night - 0.15) / 0.35)); lamps.update(x, y, env.night); r.resetState(); focus.set(x, y, 0); view.render(r, city, cityCam, focus, false, t); }
  /** Stands d metres in front of the street wall nearest to a point and looks at it, turned by `turn` degrees. */
  const face = (px, py, d = 3, turn = 0, c = 0.1, e = 1.65) => { let best = null; for (const k of solids.chunks.values()) for (let i = 0, F = k.fronts; i < F.length; i += 5) { const ax = F[i] + k.x, ay = F[i + 1] + k.y, bx = F[i + 2] + k.x, by = F[i + 3] + k.y, l = Math.hypot(bx - ax, by - ay) || 1, t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l / l)), qx = ax + (bx - ax) * t, qy = ay + (by - ay) * t, q = Math.hypot(px - qx, py - qy); if (!best || q < best[0]) best = [q, qx, qy, (by - ay) / l, -(bx - ax) / l]; } if (!best) return false; [x, y, h, pitch, z] = [best[1] + best[3] * d, best[2] + best[4] * d, (Math.atan2(-best[4], -best[3]) * 180) / Math.PI + turn, c, e]; return true; };
  Object.assign(window, { face, solids, view, r, go: (a, b, c, d = pitch, e = z) => { x = a; y = b; h = c; pitch = d; z = e; }, SPOTS, THREE, W, MAT, env, frame });
  // drawing is slow without a graphics card: while houses are on their way nothing is drawn
  let n = 0, calm = 0; const settle = () => { for (let i = 0; i < 6; i++) solids.update(x, y, view.cam.position, 0.1); }, loop = () => { if (solids.loading || !solids.ready || solids.letters()?.waiting) { place(); solids.update(x, y, view.cam.position, 0.1); n % 40 === 0 && frame(); calm = 0; } else { settle(); frame(); calm = MAT.uMatK.value.x >= 1 ? calm + 1 : 0; } n++; window.calm = calm; window.frames = n; if (!window.hold) setTimeout(loop, 4); }; loop();
}
