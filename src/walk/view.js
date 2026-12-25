// How the walk mode is drawn. In order: sun shadows, the panorama for reflections, everything solid (colour and light in one picture, surface in a second),
// corners and contact shadows, all put together with haze, everything see-through, the past frames, glow and the eye, tone and grain.
import * as THREE from 'three';
import { flush as flushMaterials } from './mat/index.js';
import { CUT, flushCut } from './gfx/cut.js';
import { W, HEAD, OUT2, shade, shaded, second } from './shade.js';
import { createSky } from './sky.js';
import { skyOf, skyAt, whiteOf } from './gfx/atmo.js';
import { TOWN } from './lamps.js';
import { createAtlas } from './gfx/atlas.js';
import { createCanyon } from './gfx/canyon.js';
import { createCube } from './gfx/cube.js';
import { cityLooks } from './gfx/city.js';
import * as P from './gfx/passes.js';
import { MOVE, TAA, halton } from './gfx/upscale.js';
import { createMotion } from './gfx/motion.js';
import { createWear } from './gfx/wear.js';
import { createHulls } from './gfx/hulls.js';
import { createTimer } from './gfx/timer.js';
import { createWarm } from './gfx/warm.js';
import { big, cut, squares, inView, around } from './gfx/split.js';

const TIER = { high: { scale: 0.67, ao: { AO: 1, SL: 2, ST: 4, CT: 10 }, ssr: 18, bloom: 6 }, low: { scale: 0.67, ao: null, ssr: 0, bloom: 4 } };
const V2 = () => ({ value: new THREE.Vector2() }), V3 = (...a) => ({ value: new THREE.Vector3(...a) }), V4 = (...a) => ({ value: new THREE.Vector4(...a) }), TX = (t = null) => ({ value: t });
const pass = (fs, u, defines = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: P.QUAD, fragmentShader: fs, uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false, ...o });

export function createView({ env, quality, city, base = new URL('data/map/', document.baseURI).href }) {
  const low = quality === 'low', Q = TIER[low ? 'low' : 'high'], scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.12, 16000); cam.up.set(0, 0, 1);
  // these two only serve materials that are not ours; ours read the uniforms in shade.js
  const sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); hemi.position.set(0, 0, 1); for (const l of [sun, hemi]) l.layers.enableAll(); scene.add(sun, sun.target, hemi);
  const sky = createSky(low), atlas = createAtlas({ low, scene, city }), canyon = createCanyon({ base }), looks = cityLooks(city, low), cube = createCube({ low, sky, city, looks }), motion = createMotion(), warm = createWarm(), eyes = new Map(), hulls = createHulls(scene); const heaven = new THREE.Scene(); heaven.add(sky.dome); if (low) sky.dome.material.defines.OUT2_OFF = 1;
  const H = THREE.HalfFloatType, LINEAR = THREE.LinearFilter, NEAR = THREE.NearestFilter, target = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { type: H, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: LINEAR, magFilter: LINEAR, ...o });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad); const dot = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; }, white = dot(255, 255, 255, 255), black = dot(0, 0, 0, 0);
  const uK = V4(), uS = V4(), m = {
    lin: pass(P.LIN, { tDepth: TX(), uK }), ao: Q.ao && pass(P.GTAO, { t: TX(), uK, uS, uSunVw: V3(), uLv: { value: [V4(), V4(), V4(), V4()].map((v) => v.value) }, uLn: { value: 0 } }, Q.ao), blur: pass(P.BLURA, { t: TX() }), keep: Q.ao && pass(P.KEEP, { t: TX(), tH: TX(), uK, uRe: { value: new THREE.Matrix4() }, uE: { value: 1 } }), ssr: Q.ssr && pass(P.SSR, { t: TX(), tG: TX(), tC: TX(), uK, uS, uV: { value: new THREE.Matrix3() } }, { SS: Q.ssr }),
    join: pass(P.JOIN, { tC: TX(), tDepth: TX(), tA: TX(white), tG: TX(), tS: TX(black), tE: TX(black), tSky: sky.U.tSky, uEnvC: W.uEnvC, uK, uS, uFog: V4(), uEnvP: W.uEnvP, uF: V3(), uR: V3(), uU: V3(), uSunV: W.uSunV, uEye: W.uEyeW, uSheen: W.uSheen, uDark: W.uDark }, { ...(Q.ao ? { AO: 1 } : {}), ...(Q.ssr ? { MIRROR: 1 } : {}) }),
    move: pass(MOVE, { tDepth: TX(), uRe: { value: new THREE.Matrix4() }, uReC: { value: new THREE.Matrix4() }, uCab: { value: new THREE.Matrix4() }, uHalf: V2(), uSize: V2() }), taa: pass(TAA, { tC: TX(), tM: TX(), tH: TX(), uIn: V2(), uOut: V2(), uJ: V2(), uE: { value: 1 } }),
    down: pass(P.DOWN, { t: TX(), uPx: V2(), uFirst: { value: 0 } }), up: pass(P.UP, { t: TX(), uPx: V2(), uK: { value: 1 } }, {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true }),
    eye: pass(P.EYE, { t: TX(), tO: TX(), uK: V4(), uA: V4(3, 0, 0, 0.8) }), last: pass(P.LAST, { t: TX(), tB: TX(black), tE: TX(), tL: TX(black), tDepth: TX(), tM: TX(black), uPx: V2(), uP: V4(), uQ: V4(), uD: V4(), uK, uWB: V3(1, 1, 1) }),
  };

  // ---------------------------------------------------------------- light of the moment
  const weather = { cloud: 0.25, rain: 0, snow: 0, wet: 0, white: 0 }, L = { s: null, under: 0, exposure: 1, open: 3 }; let sunKey = '';
  function open(up, down) { up.forEach((e, i) => W.uOpen.value[i].set((e + down[i]) / 2, 0, 0, (e - down[i]) / 2)); }
  function relight() { // writes into env as well, so that trains, buses and water get the same light
    const alt = env.altDeg, a = Math.max(alt, 2.5) * (Math.PI / 180), s = env.sunDir, h = Math.hypot(s.x, s.y) || 1; if (alt > -2) s.set((s.x / h) * Math.cos(a), (s.y / h) * Math.cos(a), Math.sin(a));
    const T = (L.s = skyOf(alt, weather.cloud)), up = Math.max(0, s.z), G = T.sun.map((v, i) => [0.17, 0.165, 0.16][i] * (v * up + T.E[i])); sky.set(T, weather.cloud); W.uSunE.value.fromArray(T.sun); { const c = Math.max(0, Math.min(1, (weather.cloud - 0.55) / 0.4)); W.uVeil.value = 0.85 * c * c * (3 - 2 * c); } W.uSunV.value.copy(s); open(T.E, G); sunKey = `${alt.toFixed(1)}|${weather.cloud.toFixed(2)}`; L.open = 6 / Math.max(0.12, T.sun[1] * (0.5 * up + 0.3 * h * Math.min(1, Math.max(0, alt / 6))) + T.E[1]); // the opening that shows sunny concrete at three quarters of white
    const hz = [0, 0, 0]; for (let i = 0; i < 12; i++) { const c = skyAt(T, [Math.cos(i * 0.5236), Math.sin(i * 0.5236), 0.05], [s.x, s.y]); for (let k = 0; k < 3; k++) hz[k] += Math.min(c[k], 2) / 12; }
    env.sunColor.setRGB(...T.sun); env.sunIntensity = 1; env.skyColor.setRGB(...T.E.map((v) => v * 0.65)); env.groundColor.setRGB(...G.map((v) => v * 0.8)); env.ambientIntensity = 1; env.fogColor.setRGB(...hz); env.night = Math.max(0, Math.min(1, (3 - alt) / 8));
  }
  function under(light) { env.night = 1; env.sunIntensity = 0; env.sunColor.set(0xfff1d8); env.sunDir.set(0.2, 0.3, 0.93).normalize(); env.skyColor.set(0xf2ead8); env.groundColor.set(0x8a847a); env.ambientIntensity = light; env.fogColor.set(0x0a0a0c); W.uSunE.value.set(0, 0, 0); W.uSunV.value.copy(env.sunDir); const c = (k) => [k.r, k.g, k.b].map((v) => v * light * 0.75); open(c(env.skyColor), c(env.groundColor)); }

  // ---------------------------------------------------------------- materials of others
  const SHOW = { value: null }; // the opening of the eye: what gives light of its own keeps its brightness on the screen, whatever the sun does
  const asShown = (f, added) => { const at = f.lastIndexOf('}'); return (/uniform\s+sampler2D\s+uShow/.test(f) ? f : 'uniform sampler2D uShow;\n' + f.slice(0, at) + '\n{ vec3 e=texelFetch(uShow,ivec2(0),0).rgb; gl_FragColor.rgb*=e.r>0.?' + (added ? 'min(e.b,.8)' : 'e.b') + '/e.r:.27; }\n}' + f.slice(at + 1)); };
  const known = new WeakMap(), copies = new WeakMap(), ours = new WeakMap() /* copy: original */;
  /** Makes one material fit the walk mode: our light, and the second output if it is solid. */
  function fit(mt) {
    const solid = !mt.transparent; if (known.get(mt) === solid) return; mt.alphaToCoverage = false; // one sample per pixel: the past frames smooth the edges
    const first = !known.has(mt); known.set(mt, solid); const off = low || !solid; if (off) (mt.defines ||= {}).OUT2_OFF = 1; else if (mt.defines) delete mt.defines.OUT2_OFF;
    if (first && mt.isMeshStandardMaterial) shade(mt); else if (first && !shaded(mt)) {
      const prev = mt.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(mt, 'onBeforeCompile'), had = Object.prototype.hasOwnProperty.call(mt, 'customProgramCacheKey'), key = mt.customProgramCacheKey, u = mt.uniforms, lit = !!u && mt.fragmentShader.includes('ifdef WALK') /* trains and buses, which know this light: see hero-material.js */, glow = !lit && !(u && (u.uSun || u.uSunDir || u.uSunE || u.uVol || u.uSunV)); // knows no light: lamps, screens, arrows
      if (lit) (mt.defines ||= {}).WALK = 1;
      mt.onBeforeCompile = (s, r) => { if (own) prev.call(mt, s, r); if (lit) { s.uniforms = { ...s.uniforms, ...W }; s.fragmentShader = OUT2 + s.fragmentShader.replace('/*WALK*/', HEAD); } if (glow) { s.uniforms.uShow = SHOW; s.fragmentShader = asShown(s.fragmentShader, mt.blending === THREE.AdditiveBlending); } s.fragmentShader = second(s.fragmentShader); }; mt.customProgramCacheKey = () => `two|${glow}|${mt.blending}|${lit}|${had ? key.call(mt) : own ? prev.toString() : ''}`;
    } mt.needsUpdate = true;
  }
  /** Things the map shows as well keep their own material; on foot they wear a copy that shares every value. */
  const plainOf = (mt) => ours.get(mt) || mt;
  function copyOf(mt) {
    if (ours.has(mt) || shaded(mt)) { fit(mt); return mt; } // made for the walk mode already
    let c = copies.get(mt); if (!c) { const u = mt.uniforms; if (u) mt.uniforms = {}; c = mt.clone(); if (u) c.uniforms = mt.uniforms = u; for (const k of ['color', 'emissive', 'specular']) if (mt[k]) c[k] = mt[k]; for (const k of ['onBeforeCompile', 'customProgramCacheKey']) if (Object.prototype.hasOwnProperty.call(mt, k)) c[k] = mt[k]; copies.set(mt, c); ours.set(c, mt); mt.addEventListener('dispose', () => c.dispose()); }
    c.opacity = mt.opacity; c.visible = mt.visible; c.transparent = mt.transparent; if (mt.map !== c.map) { c.map = mt.map; c.needsUpdate = true; } if (mt.emissiveIntensity !== undefined) c.emissiveIntensity = mt.emissiveIntensity; fit(c); return c;
  }
  { const m0 = looks.list[0]; m0.polygonOffset = true; m0.polygonOffsetFactor = 1; m0.polygonOffsetUnits = 2; } // where an old house and a new one share a wall, the new one shows
  const wear = createWear(plainOf, copyOf);
  const own = (o) => { if (!o.material || o === hulls.mesh) return; if (Array.isArray(o.material)) { for (const q of o.material) fit(q); warm.see(o); return; } fit(o.material); o.layers.mask = o.material.transparent ? 2 : 1; if (o !== sky.dome) motion.see(o); warm.see(o); };
  // big things of the whole city: a stand-in in our scene draws the part that matters, the thing itself sits out this picture
  const stands = new Map(), stage = new THREE.Group(), out = []; stage.matrixAutoUpdate = false; scene.add(stage); let seen = null;
  function standIn(o, kind) {
    let s = stands.get(o); if (!s) stands.set(o, (s = { mesh: null })); const m = copyOf(o.material); let q; if (m.transparent && !m.opacity) { o.visible = false; out.push(o); return; }
    if (kind === 1) { const c = cut(o.geometry); if (!s.mesh || s.c !== c) { s.c = c; q = new THREE.Mesh(c.geo, [m]); q.frustumCulled = q.matrixAutoUpdate = false; q.renderOrder = o.renderOrder; } else { q = s.mesh; q.material[0] = m; } if (!q.matrix.equals(o.matrixWorld)) { q.matrix.copy(o.matrixWorld); q.matrixWorld.copy(o.matrixWorld); } q.visible = squares(c, q, c.geo, seen) > 0; q.userData.cells = c; } else { q = around(o, s, cam.position, 420); q.material = m; q.visible = q.count > 0; }
    q.userData.cast = m.transparent || kind === 2 ? 0 : low ? 2 : 6; q.layers.mask = m.transparent ? 2 : 1; if (s.mesh !== q) { s.mesh?.removeFromParent(); s.mesh = q; stage.add(q); } s.at = frame; o.visible = false; out.push(o);
  }
  const shared = (o) => { if (o.userData.hulls) { hulls.begin(); o.userData.hulls(cam.position, 130, hulls.add); hulls.end(); return; } if (!o.material || o.material === looks.list) return; const b = big(o); if (b) return standIn(o, b); const m = wear.put(o, frame), v = m.uniforms?.uVP; if (Array.isArray(m)) return; if (v && !eyes.has(v)) eyes.set(v, v.value.clone()); motion.see(o); warm.see(o); }; // eyes: programs that bring their own camera (trains, buses)
  const lights = (o) => { if (o.isLight) o.layers.enableAll(); };
  const gone = (q) => { q.mesh?.removeFromParent(); q.herd?.dispose(); };
  let on = false, cityScene = null;
  /** Asks for every program that is known so far: before the first picture, while the map is still shown. */
  const passes = Object.values(m).filter(Boolean), prepare = (r) => { warm.begin(r); warm.passes(r, qs, qc, quad, passes, m.last); scene.traverse(own); warm.hold(r, scene, cam); warm.release(); };
  function enter() { if (on) return; on = true; city.walk(looks); atlas.reset(); cube.reset(); fresh = true; }
  function leave() { if (!on) return; on = false; wear.clear(); for (const q of stands.values()) gone(q); stands.clear(); city.walk(null); }

  // ---------------------------------------------------------------- pictures
  let rt = null, all = [], size = [0, 0, 0, 0], hist = [], chain = [], frame = 0, fresh = true, scale = 1, lastT = 0, extra = 0, calm = 0, wait = 300; const ex = [target(1, 1), target(1, 1)], RT = {}, prev = new THREE.Matrix4(), VP = new THREE.Matrix4(), JM = new THREE.Matrix4(), inv = new THREE.Matrix4(), p0 = new THREE.Matrix4(), c0 = new THREE.Matrix4(), stats = { triangles: 0, draws: 0 };
  // A phone that holds 50 pictures a second for a while gets finer ones; if that was too much, it is taken back and tried again much later.
  const roomy = (dt) => { if (!low || dt > 0.2) return; calm = Math.max(0, Math.min(extra ? 240 : 1e5, calm + (dt < 0.0205 ? 1 : -8))); if (scale < 1) calm = 0; if (!extra && calm > wait) { extra = 0.13; calm = 240; } else if (extra && !calm) { extra = 0; wait = Math.min(20000, wait * 5); } };
  const drop = () => { for (const t of all) t.dispose(); all = []; size = [0, 0, 0, 0]; rt = null; };
  function resize(w, h, ow, oh) {
    if (size[0] === w && size[1] === h && size[2] === ow && size[3] === oh) return false; drop(); size = [w, h, ow, oh]; const T = (...a) => { const t = target(...a); all.push(t); return t; }, depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType), a = w >> 1, b = h >> 1, crisp = { minFilter: NEAR, magFilter: NEAR }, bytes = { type: THREE.UnsignedByteType, ...crisp };
    rt = T(w, h, { depthBuffer: true, depthTexture: depth, count: low ? 1 : 2 }); if (!low) { rt.textures[1].type = THREE.UnsignedByteType; rt.textures[1].minFilter = rt.textures[1].magFilter = NEAR; } RT.lit = T(w, h); RT.over = T(w, h, { depthBuffer: true, depthTexture: depth }); RT.over.texture = RT.lit.texture /* the same picture, with the depth for glass and paint */; RT.move = T(w, h, crisp); hist = [T(ow, oh), T(ow, oh)];
    if (!low) { RT.lin = T(a, b, { format: THREE.RedFormat, type: THREE.FloatType, ...crisp }); RT.ao = T(a, b, bytes); RT.ao2 = T(a, b, bytes); RT.keep = [T(a, b, crisp), T(a, b, crisp)]; RT.ssr = T(a, b); }
    chain = []; let c = ow, d = oh; for (let i = 0; i < Q.bloom; i++) { c = Math.max(2, c >> 1); d = Math.max(2, d >> 1); chain.push(T(c, d, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat })); } return (fresh = true);
  }
  const paint = (r, mat, t) => { quad.material = mat; r.setRenderTarget(t); r.render(qs, qc); }, count = (r) => { stats.triangles += r.info.render.triangles; stats.draws += r.info.render.calls; };
  let clock = null; const perf = /[?&]perf=1/.test(globalThis.location?.search || ''), mark = (k) => { if (clock) clock.mark(k); };
  const air = new THREE.Scene(), airPx = { value: new THREE.Vector4() }, airDepth = { value: null }; // rain and snow: drawn over the finished picture
  const WBT = new THREE.Vector3(1, 1, 1), buf = new THREE.Vector2(), c3 = new THREE.Vector3(), vp4 = new THREE.Vector4(), grey = new THREE.Color();
  const api = {
    scene, cam, sky, weather, relight, under, W, air, airPx, airDepth, hidden: false, map: null, focus: 0, blur: 0, boost: 1, ride: false, carry: null /* in a train or a bus: how it moved since the last picture, now to before, so that the past frames of its inside still fit */, cabin: null /* { m: where it stands, hw: half its width, len: half its length }: then what one sees through its windows keeps its own past */, light: L, get rt() { return rt; }, get tier() { return low ? 'low' : 'high'; }, off: {}, get parts() { return { city, motion, wear, hulls, stands, ex, atlas, canyon, cube, motion, RT, hist, chain, m, looks }; }, setScale(s) { scale = s; },
    /** Everything into the canvas. `cityCam` is the camera of the map scene (same view, world coordinates baked in). */
    render(r, citys, cityCam, focusAt, inside, t) {
      const gl = r.getContext(), dr = api.map?.painter?.context?.depthRange?.current || gl.getParameter(gl.DEPTH_RANGE) /* asking the driver makes it wait */, dt = Math.max(0, Math.min(0.25, t - lastT)); lastT = t; buf.set(gl.drawingBufferWidth, gl.drawingBufferHeight); r.getViewport(vp4); if (vp4.z !== buf.x || vp4.w !== buf.y) r.setViewport(0, 0, buf.x, buf.y); /* the canvas belongs to the map: nobody tells three when a window or a turned phone changes it */ roomy(dt); const s = (Q.scale + extra) * (0.4 + 0.6 * scale), ow = buf.x, oh = buf.y, w = Math.max(2, Math.round(ow * s) & ~1), h = Math.max(2, Math.round(oh * s) & ~1); if (resize(w, h, ow, oh)) r.initRenderTarget(RT.over); frame++; stats.triangles = stats.draws = 0; if (!on) enter();
      if (!warm.ready) { prepare(r); if (!warm.ready) { r.resetState(); gl.depthRange(0, 1); flushMaterials(r); r.resetState(); gl.depthRange(dr[0], dr[1]); fresh = true; return; } } warm.begin(r); // without its own programs there is no picture yet: the veil of arrive.js is still down
      if (perf) clock ||= createTimer(gl); mark('uploads'); r.resetState(); gl.depthRange(0, 1); flushMaterials(r); CUT.uCutP.value.set(cam.position.x, cam.position.y); flushCut(r); canyon.frame(dt); if (!inside) canyon.look(cam.position); looks.behind = inside ? null : canyon.behind; if (!L.s && !inside) relight(); r.resetState(); gl.depthRange(0, 1);
      W.uUnder.value = inside ? 1 : 0; const box = api.cabin; if (box?.top && !inside) { W.uCab.value.copy(box.m).invert(); W.uCabB.value.set(box.hw, box.len, box.top, 0.7 + 2.85 * env.night); W.uCabX.value = box.end; } else W.uCabB.value.w = 0; W.uTime.value = t % 3600; W.uEyeW.value.copy(cam.position); W.uHaze.value.set(env.fogColor.r, env.fogColor.g, env.fogColor.b, 1); const fog = weather.fog || 0; W.uHazeK.value.set(fog > 0.3 ? 24 : 60, 1 / Math.max(140, 6200 - 4300 * weather.rain - 4800 * weather.snow - 6000 * fog), 0, 0); env.haze = inside ? null : [W.uHazeK.value.x, W.uHazeK.value.y]; W.uSunW.value.copy(env.sunDir); W.uWet.value = inside ? 0 : weather.wet; W.uRain.value = inside ? 0 : weather.rain; W.uSnow.value = inside ? 0 : weather.white; W.uSheen.value = inside ? 1 : 1 - weather.wet * (0.4 - (low ? 2.6 : 0.4) * env.night); W.uDark.value = env.night;
      const was = [r.shadowMap.enabled, r.toneMapping, r.outputColorSpace, r.autoClear]; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = false; r.autoClear = false; sky.U.uT.value = t;
      sun.color.setRGB(...W.uSunE.value); sun.position.copy(env.sunDir).multiplyScalar(100); hemi.color.copy(env.skyColor); hemi.groundColor.copy(env.groundColor); hemi.intensity = env.ambientIntensity * (inside ? 0.75 : 1);
      motion.begin(cam, dt, fresh || (api.ride && !api.cabin), api.carry && api.cabin ? { cab: api.cabin, carry: api.carry } : null); eyes.clear(); seen = inView(cam, inside ? null : canyon.behind, low ? 700 : 1400); if (citys !== cityScene) { cityScene = citys; citys.traverse(lights); } citys.traverseVisible(shared); for (const [o, q] of stands) if (q.at !== frame && q.mesh) { q.mesh.visible = false; if (frame - q.at > 900) { gone(q); stands.delete(o); } } if (frame % 120 === 0) wear.sweep(frame); scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; scene.traverseVisible(own); cam.updateMatrixWorld();
      // light: shadows, the air between the houses, the panorama
      mark('shadow'); atlas.init(r); if (!inside) { canyon.want(cam.position.x, cam.position.y, sunKey, W.uSunV.value.toArray(), W.uSunE.value.toArray(), L.s); atlas.update(r, cam, W.uSunV.value, frame, !!api.ride); }
      mark('mirror'); cube.first(); cube.wide = !!api.wide; cube.update(r, cam.position, `${sunKey}|${canyon.at.version > 0}|${cube.wide}`, inside, fresh);
      // a small shift, the same for both cameras, so that the frames together know more than one of them
      const n = Math.max(8, Math.ceil(8 / (s * s))), ji = 1 + (frame % n), still = api.off.taa, jx = still ? 0 : halton(ji, 2) - 0.5, jy = still ? 0 : halton(ji, 3) - 0.5; VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); JM.makeTranslation((2 * jx) / w, (2 * jy) / h, 0); p0.copy(cam.projectionMatrix); c0.copy(cityCam.projectionMatrix); cam.projectionMatrix.premultiply(JM); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cityCam.projectionMatrix.multiplyMatrices(JM, VP); cityCam.projectionMatrixInverse.copy(cityCam.projectionMatrix).invert();
      for (const [v, m0] of eyes) v.value.multiplyMatrices(JM, m0);
      SHOW.value = ex[0].texture; mark('solid'); warm.hold(r, scene, cam); r.setRenderTarget(rt); r.setClearColor(inside ? 0x050506 : grey.setRGB(env.fogColor.r, env.fogColor.g, env.fogColor.b), 1); r.clear(true, true, true); r.render(scene, cam); count(r); r.render(citys, cityCam); count(r); /* what is near hides what is far, and the sky only fills what is left open */ if (!inside) { r.render(heaven, cam); count(r); }
      mark('corners'); const ty = Math.tan((cam.fov * Math.PI) / 360); uK.value.set(cam.near, cam.far, ty * cam.aspect, ty); const mir = Q.ssr && !api.off.ssr && (inside || weather.wet > 0.05), join = m.join.uniforms;
      if (!low) {
        uS.value.set(1 / RT.lin.width, 1 / RT.lin.height, frame % 64, 1.6); m.lin.uniforms.tDepth.value = rt.depthTexture; paint(r, m.lin, RT.lin);
        if (!api.off.ao) { const u = m.ao.uniforms; u.t.value = RT.lin.texture; const dark = W.uLt.value > 0; if (inside || dark || L.s?.night > 0.02) u.uSunVw.value.set(0, 0, -9); else u.uSunVw.value.copy(W.uSunV.value).transformDirection(cam.matrixWorldInverse); u.uLn.value = !inside && dark ? W.uLn.value : 0; for (let i = 0; i < u.uLn.value; i++) { const s = W.uLs.value[i], c = W.uLc.value[i], q = c3.set(s.x, s.y, s.z).applyMatrix4(cam.matrixWorldInverse); u.uLv.value[i].set(q.x, q.y, q.z, c.w * (c.x + c.y + c.z)); } paint(r, m.ao, RT.ao); m.blur.uniforms.t.value = RT.ao.texture; paint(r, m.blur, RT.ao2); const q = m.keep.uniforms; q.t.value = RT.ao2.texture; q.tH.value = RT.keep[0].texture; q.uRe.value.multiplyMatrices(prev, inv.copy(VP).invert()); q.uE.value = fresh || (api.ride && !api.cabin) ? 1 : 0; paint(r, m.keep, RT.keep[1]); RT.keep.reverse(); join.tA.value = RT.keep[0].texture; } else join.tA.value = white;
        if (mir) { const u = m.ssr.uniforms; u.t.value = RT.lin.texture; u.tG.value = rt.textures[1]; u.tC.value = rt.textures[0]; u.uV.value.setFromMatrix4(cam.matrixWorldInverse); paint(r, m.ssr, RT.ssr); }
        join.tG.value = rt.textures[1]; join.tS.value = RT.ssr.texture;
      }
      mark('join'); { const e = cam.matrixWorld.elements; join.tC.value = rt.textures[0]; join.tE.value = ex[0].texture; join.tDepth.value = rt.depthTexture; join.uR.value.set(e[0], e[1], e[2]); join.uU.value.set(e[4], e[5], e[6]); join.uF.value.set(-e[8], -e[9], -e[10]); join.uFog.value.set(W.uHazeK.value.x, W.uHazeK.value.y, inside ? 0 : 1, mir ? 1 + (inside ? 0 : 2.4 * env.night) : 0); paint(r, m.join, RT.lit); }
      // paint on the road, glass, rain, glows
      mark('glass'); r.setRenderTarget(RT.over); cam.layers.set(1); cityCam.layers.set(1); const ink = r.state.buffers.color; ink.setMask(true); ink.setLocked(true); gl.colorMask(true, true, true, false); /* the fourth number marks leaves for the past frames: glass and glows must not add to it */ r.render(citys, cityCam); count(r); r.render(scene, cam); count(r); gl.colorMask(true, true, true, true); ink.setLocked(false); warm.release(); cam.layers.set(0); cityCam.layers.set(0); scene.matrixWorldAutoUpdate = true; for (const [v, m0] of eyes) v.value.copy(m0);
      cam.projectionMatrix.copy(p0); cam.projectionMatrixInverse.copy(p0).invert(); cityCam.projectionMatrix.copy(c0); cityCam.projectionMatrixInverse.copy(c0).invert();
      mark('past'); { const u = m.move.uniforms; u.tDepth.value = rt.depthTexture; u.uSize.value.set(w, h); inv.copy(VP).invert(); const cab = api.carry && api.cabin; u.uHalf.value.set(cab ? cab.hw + 0.02 : 0, cab?.len || 14); if (api.carry) u.uReC.value.multiplyMatrices(prev, p0.multiplyMatrices(api.carry, inv)); if (cab) u.uCab.value.copy(cab.m).invert().multiply(inv); if (api.carry && !cab) u.uRe.value.copy(u.uReC.value); else u.uRe.value.multiplyMatrices(prev, inv); paint(r, m.move, RT.move); if (!fresh && (!api.ride || cab)) stats.moving = motion.draw(r, RT.move, rt.depthTexture, VP, prev, w, h); const v = m.taa.uniforms; v.tC.value = RT.lit.texture; v.tM.value = RT.move.texture; v.tH.value = hist[0].texture; v.uIn.value.set(w, h); v.uOut.value.set(ow, oh); v.uJ.value.set(jx, jy); v.uE.value = fresh || still || (api.ride && !api.carry) ? 1 : 0; paint(r, m.taa, hist[1]); hist.reverse(); prev.copy(VP); }
      mark('glow'); let src = hist[0]; chain.forEach((c2, i) => { const u = m.down.uniforms; u.t.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1; paint(r, m.down, c2); src = c2; });
      const night = inside ? 0 : env.night; { const u = m.eye.uniforms; u.t.value = chain[Math.min(3, chain.length - 1)].texture; u.tO.value = ex[0].texture; u.uK.value.set(fresh ? 1 : 1 - Math.exp(-dt * 1.8), api.boost * (inside ? 0.18 : 0.4 * (0.175 ** (night ** 0.7)) * (1 - weather.wet * (0.3 - 0.12 * night))), 0.3, inside ? 2.4 : 32 * (4 / 32) ** night); u.uA.value.set(L.open * api.boost, inside ? 0 : 0.27 * (1 - night) ** 2, inside ? 0 : 1 - night, inside ? 0.8 : 0.8 + 0.5 * night); /* after dark screens and lamps may burn a little */ paint(r, m.eye, ex[1]); ex.reverse(); }
      m.last.uniforms.tL.value = chain[chain.length - 1].texture;
      for (let i = chain.length - 1; i > 0; i--) { const u = m.up.uniforms; u.t.value = chain[i].texture; u.uPx.value.set(1 / chain[i].width, 1 / chain[i].height); u.uK.value = 0.6; paint(r, m.up, chain[i - 1]); }
      mark('last'); { const u = m.last.uniforms; u.t.value = hist[0].texture; u.tB.value = chain[0].texture; u.tE.value = ex[0].texture; u.tDepth.value = rt.depthTexture; u.uPx.value.set(1 / ow, 1 / oh); u.tM.value = fresh || still ? black : RT.move.texture; const dim = inside ? 1 : night; u.uP.value.set(0.03 + 0.04 * dim, low ? 0.5 : 0.35, (t * 60) % 64, 0.3); if (inside) u.uQ.value.set(0.25, 1.15, 1.25, 0.5); else u.uQ.value.set(0.17 - 0.02 * night, 1.38 - 0.13 * night, 1.45 - 0.16 * night, 4 - 3.5 * night); u.uD.value.set(api.focus || 3, api.blur, 1.3 + 7 * dim, 0); if (inside || !L.s) WBT.set(1, 1, 1); else whiteOf(canyon.at.eye, L.s.sun, night, WBT, env.golden, TOWN); u.uWB.value.lerp(WBT, fresh ? 1 : 1 - Math.exp(-dt * 1.5)); paint(r, m.last, null); }
      if (!inside && (weather.rain > 0.02 || weather.snow > 0.02)) { airPx.value.set(1 / ow, 1 / oh, (2 * ty) / oh, 0); airDepth.value = rt.depthTexture; r.setRenderTarget(null); r.render(air, cam); count(r); }
      mark(); for (const o of out) o.visible = true; out.length = 0; fresh = false; [r.shadowMap.enabled, r.toneMapping, r.outputColorSpace, r.autoClear] = was; r.resetState(); gl.depthRange(dr[0], dr[1]);
    },
    /** Can everything that is there be shown? share: how much of it, 0 to 1. */
    get ready() { return warm.ready && !warm.left; }, get share() { return warm.share; }, prepare, warm,
    /** Fits a group at once instead of in the next frame. shared: the map shows it too. */
    adopt(o, { shared: s = false } = {}) { o.traverse(s ? (on ? shared : () => {}) : own); return o; }, enter, leave,
    /** Is a box (middle, half size, metres) hidden by the houses around the eye? For whoever draws a lot. */
    behind: canyon.behind,
    /** Works out the light around a place ahead of time. */
    solve(x, y) { if (L.s) canyon.want(x, y, sunKey, W.uSunV.value.toArray(), W.uSunE.value.toArray(), L.s); },
    info() { let mb = 0; for (const q of [...all, atlas.target]) mb += (q.width * q.height * ((q === atlas.target ? [] : q.textures).reduce((a, x) => a + (x.type === THREE.UnsignedByteType || x.type === THREE.UnsignedInt101111Type || (x.type === THREE.FloatType && x.format === THREE.RedFormat) ? (x.format === THREE.RedFormat && x.type === THREE.UnsignedByteType ? 1 : 4) : 8), 0) + (q.depthTexture && q !== RT.lit ? 4 : 0))) / 1048576; return { triangles: stats.triangles, draws: stats.draws, moving: stats.moving, shadowTriangles: atlas.tris, shadowDraws: atlas.calls, maps: atlas.maps.map((q) => [q.r, Math.round(q.tris), q.calls]), targetsMB: Math.round(mb), light: canyon.at.ms, size: [...size], gpu: clock ? { ...clock.ms } : null }; },
    snap() { fresh = true; }, dispose() { leave(); drop(); for (const t of ex) t.dispose(); atlas.dispose(); canyon.dispose(); cube.dispose(); motion.dispose(); hulls.dispose(); sky.dispose(); looks.dispose(); L.s = null; },
  };
  return api;
}
