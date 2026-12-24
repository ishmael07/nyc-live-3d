// Test page for the houses: the two sample squares (or the real files) with the walk mode's own light and nothing else.
import * as THREE from 'three';
import { env, updateEnv } from '../../env.js';
import { createView } from '../view.js';
import { loadMaterials, GLSL_MAT, MAT } from '../mat/index.js';
import { W, HEAD, OUT2 } from '../shade.js';
import { createLamps } from '../lamps.js';
import { createSolids } from './index.js';

export const SPOTS = { v1: [-1815.7, -927.9, 25], v2: [-1686, -905, 147], v3: [-1950, -955, -65], v4: [-1480, -640, 151], m1: [-583, 1877, -29], m2: [-492, 1876, -109], m3: [-103.4, 1789.5, 151], m4: [-790, 1536, -29] };
const DATES = { day: '2026-07-10T17:30:00Z', morning: '2026-07-10T13:30:00Z', golden: '2026-07-10T23:15:00Z', dusk: '2026-07-11T00:40:00Z', night: '2026-07-11T03:00:00Z' };
export async function start(el) {
  const Q = new URLSearchParams(location.search), num = (k, d) => +(Q.get(k) ?? d), quality = Q.get('q') || 'high', low = quality === 'low', r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), errs = (window.errs = []); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); el.append(r.domElement); r.autoClear = false;
  r.debug.onShaderError = (g, p, v, f) => { const t = (g.getShaderInfoLog(f) || '') + (g.getShaderInfoLog(v) || '') + (g.getProgramInfoLog(p) || ''); errs.push(t.slice(0, 1200)); console.error('SHADER', t.slice(0, 1200)); };
  const S = 2048, box = num('shadow', 90), rt = new THREE.WebGLRenderTarget(S, S, { depthTexture: new THREE.DepthTexture(S, S, THREE.UnsignedIntType) }); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.LinearFilter; const sunCam = new THREE.OrthographicCamera(-box, box, box, -box, 1, 520), m0 = new THREE.Matrix4();
  const uniforms = { uShadow: { value: rt.depthTexture }, uShadow0: { value: rt.depthTexture }, uShadowMix: { value: 1 }, uShadowM: { value: m0 }, uShadowM0: { value: m0 }, uShadowK: { value: new THREE.Vector4(0, 0, box, 0) }, uShadowK0: { value: new THREE.Vector4(0, 0, box, 0) } };
  updateEnv(new Date(DATES[Q.get('light') || 'day'] || Q.get('light'))); const view = createView({ env, quality, city: { uniforms } }), lamps = createLamps({ low }); view.weather.cloud = num('cloud', 0.15); view.relight(); view.snap(); view.shade = num('shade', 0.85);
  const smp = '/test/fixtures/solids-v.bin@-2050@-1310,/test/fixtures/solids-m.bin@-890@1315', solids = createSolids({ quality, base: './data/map/', renderer: r, streets: null, lamps, env, sample: Q.get('real') ? '' : smp }); view.scene.add(solids.group); loadMaterials({ renderer: r, base: './data/walk/', quality });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShaderMaterial({ uniforms: { ...W, ...MAT }, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: 'varying vec3 vWpos; void main(){ vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: OUT2 + HEAD + GLSL_MAT + 'uniform vec2 uO; void main(){ Surf s=sidewalk(vWpos.xy,7.,8.,0.,1.); lit(s.c,s.n,s.r,0.,s.ao,0.); }' })); view.scene.add(ground);
  const at = Q.get('at') ? SPOTS[Q.get('at')] : [num('x', SPOTS.v1[0]), num('y', SPOTS.v1[1]), num('h', 25)]; let [x, y, h] = at, pitch = num('p', 0.06), z = num('z', 1.65), t = 0, last = performance.now(); x += num('dx', 0); y += num('dy', 0); const city = new THREE.Scene(), cityCam = new THREE.PerspectiveCamera(), focus = new THREE.Vector3(), dark = new THREE.Scene();
  function shadows() {
    const f = new THREE.Vector3(Math.round(x / 8) * 8, Math.round(y / 8) * 8, 0); sunCam.position.copy(f).addScaledVector(env.sunDir, 260); sunCam.up.set(0, 0, 1); sunCam.lookAt(f); sunCam.updateMatrixWorld(); m0.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse); for (const k of ['uShadowK', 'uShadowK0']) uniforms[k].value.set(f.x, f.y, box, 0); for (const k of ['uShadowM', 'uShadowM0']) uniforms[k].value.copy(m0);
    const was = []; solids.group.traverse((o) => { if (!o.isMesh) return; was.push([o, o.material, o.visible]); if (o.castShadow && o.customDepthMaterial) o.material = o.customDepthMaterial; else o.visible = false; }); dark.add(solids.group); r.setRenderTarget(rt); r.clear(); r.render(dark, sunCam); r.setRenderTarget(null); for (const [o, m, v] of was) { o.material = m; o.visible = v; } view.scene.add(solids.group);
  }
  const place = () => { const a = (h * Math.PI) / 180, c = view.cam; c.position.set(x, y, z); c.fov = num('fov', 62); c.aspect = innerWidth / innerHeight; c.lookAt(x + Math.cos(a) * Math.cos(pitch), y + Math.sin(a) * Math.cos(pitch), z + Math.sin(pitch)); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
  function frame() { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt; place(); ground.position.set(Math.round(x), Math.round(y), 0.148); solids.update(x, y, view.cam.position, dt); lamps.update(x, y, env.night); r.resetState(); if (env.sunDir.z > 0.03) shadows(); focus.set(x, y, 0); view.render(r, city, cityCam, focus, false, t); }
  Object.assign(window, { solids, view, r, go: (a, b, c, d = pitch, e = z) => { x = a; y = b; h = c; pitch = d; z = e; }, SPOTS, THREE, W, MAT, env, frame });
  // drawing is slow without a graphics card: while houses are on their way nothing is drawn
  let n = 0, calm = 0; const settle = () => { for (let i = 0; i < 6; i++) solids.update(x, y, view.cam.position, 0.1); }, loop = () => { if (solids.loading || !solids.ready || solids.letters()?.waiting) { place(); solids.update(x, y, view.cam.position, 0.1); n % 40 === 0 && frame(); calm = 0; } else { settle(); frame(); calm = MAT.uMatK.value.x >= 1 ? calm + 1 : 0; } n++; window.calm = calm; window.frames = n; if (!window.hold) setTimeout(loop, 4); }; loop();
}
