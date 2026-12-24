// How the walk mode is drawn: the city scene and the street scene into one HDR image, then contact shadows, glow, tone mapping and grading.
import * as THREE from 'three';
import { flush as flushMaterials } from './mat/index.js';
import { CUT, flushCut } from './gfx/cut.js';
import { W } from './shade.js';
import { createSky, skyLight } from './sky.js';

const QUAD = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const AO = /* glsl */ `varying vec2 vUv; uniform sampler2D tDepth; uniform vec4 uK; uniform vec2 uPx; uniform mat4 uInv; // uK: near, far, tan half fov x, y
float lin(float d){ return uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); }
vec3 at(vec2 uv){ float z=lin(texture2D(tDepth,uv).r); return vec3((uv*2.-1.)*uK.zw*z,-z); }
void main(){ float d=texture2D(tDepth,vUv).r; if(d>.99999){ gl_FragColor=vec4(1.); return; } vec3 p=at(vUv); if(-p.z>140.){ gl_FragColor=vec4(1.); return; }
  vec3 dx=at(vUv+vec2(uPx.x,0.))-p, dx2=p-at(vUv-vec2(uPx.x,0.)), dy=at(vUv+vec2(0.,uPx.y))-p, dy2=p-at(vUv-vec2(0.,uPx.y)); vec3 n=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2,abs(dy.z)<abs(dy2.z)?dy:dy2));
  float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), R=mix(.55,2.2,smoothstep(4.,60.,-p.z)), rp=R/(-p.z*uK.w)*.5, o=0.; rp=min(rp,.16);
  for(int i=0;i<N;i++){ float f=(float(i)+a0)/float(N), a=(float(i)*2.39996+a0*6.2831); vec2 q=vUv+vec2(cos(a)*uK.w/uK.z,sin(a))*rp*sqrt(f); vec3 v=at(q)-p; float l=dot(v,v); o+=max(0.,dot(v,n)-.02-.0012*-p.z)/(sqrt(l)+.0001)*smoothstep(R*R*3.,0.,l); }
  gl_FragColor=vec4(clamp(1.-o/float(N)*2.3,0.,1.)); }`;
const BLUR = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; void main(){ float s=0.; for(int i=0;i<4;i++) for(int j=0;j<4;j++) s+=texture2D(t,vUv+(vec2(float(i),float(j))-1.5)*uPx).r; gl_FragColor=vec4(s/16.); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uFirst; vec3 g(vec2 o){ return min(texture2D(t,vUv+o*uPx).rgb,vec3(60.)); }
float w(vec3 c){ return uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*.25):1.; }
void main(){ vec3 a=g(vec2(-1.)),b=g(vec2(1.,-1.)),c=g(vec2(-1.,1.)),d=g(vec2(1.)),e=g(vec2(0.)); float wa=w(a),wb=w(b),wc=w(c),wd=w(d),we=w(e)*2.; vec3 o=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we); if(uFirst>.5){ float l=max(o.r,max(o.g,o.b)); o*=smoothstep(.75,2.2,l); } gl_FragColor=vec4(o,1.); }`;
const UP = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.); s+=texture2D(t,vUv+o*uPx).rgb*2.; } s+=texture2D(t,vUv+vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv-vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv+vec2(0.,1.6)*uPx).rgb+texture2D(t,vUv-vec2(0.,1.6)*uPx).rgb; gl_FragColor=vec4(s/16.*uK,1.); }`;
const FINAL = /* glsl */ `varying vec2 vUv; uniform sampler2D tScene,tBloom,tAO,tDepth; uniform vec4 uP; uniform vec4 uQ; uniform vec2 uPx; uniform vec4 uD; uniform vec4 uK; // uP exposure, bloom, ao, time; uQ warmth, saturation, vignette, sharpen; uD focus distance, blur strength
vec3 film(vec3 x){ // filmic curve with a soft shoulder that keeps colours (fit by S. Hill of the ACES curve)
  x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x; vec3 a=x*(x+.0245786)-.000090537, b=x*(.983729*x+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
float lin(float d){ return uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); }
void main(){
  vec3 c=texture2D(tScene,vUv).rgb;
#ifdef FULL
  vec3 n=texture2D(tScene,vUv+vec2(uPx.x,0.)).rgb+texture2D(tScene,vUv-vec2(uPx.x,0.)).rgb+texture2D(tScene,vUv+vec2(0.,uPx.y)).rgb+texture2D(tScene,vUv-vec2(0.,uPx.y)).rgb; vec3 hi=c*1.35+.02; c=clamp(c+(c-n*.25)*uQ.w,min(c,n*.25)*.8,max(hi,n*.25)); 
#endif
  if(uD.y>0.){ float z=lin(texture2D(tDepth,vUv).r), r=clamp(abs(z-uD.x)/max(z,.3)*uD.y,0.,1.)*9.; if(r>.7){ vec3 s=c; float w=1.; for(int i=0;i<22;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/22.)*r; vec3 k=texture2D(tScene,vUv+vec2(cos(a),sin(a))*q*uPx*1.6).rgb; float m=1.+max(max(k.r,k.g),k.b); s+=k*m; w+=m; } c=s/w; } }
  float ao=mix(1.,texture2D(tAO,vUv).r,uP.z); c*=vec3(ao)+(1.-ao)*c*.12;
  c+=texture2D(tBloom,vUv).rgb*uP.y; vec2 q=vUv-.5; c*=1.-uQ.z*dot(q,q)*1.5; c*=uP.x*1.55*vec3(1.+uQ.x*.06,1.,1.-uQ.x*.06);
  c=film(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uQ.y); c=mix(c*vec3(.94,1.,1.07),c*vec3(1.035,1.,.965),smoothstep(.05,.7,l)); // cool shadows, warm lights
  c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+uP.w*61.,vec2(.06711056,.00583715)))); c+=(g-.5)*.012; gl_FragColor=vec4(c,1.); }`;

export function createView({ env, quality, city }) {
  const low = quality === 'low', scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.12, 16000); cam.up.set(0, 0, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1), S = low ? 26 : 44; hemi.position.set(0, 0, 1); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2; sun.shadow.camera.up.set(0, 0, 1); sun.shadow.intensity = 1;
  const sky = createSky(low); scene.add(sky.dome);
  const type = THREE.HalfFloatType, target = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  let rt = null, ao = null, ao2 = null, chain = [], size = [0, 0], pmrem = null, envRT = null, envKey = '', scale = 1; const LV = low ? 4 : 6;
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad); const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const kK = { value: new THREE.Vector4() }, mAO = pass(AO, { tDepth: { value: null }, uK: kK, uPx: { value: new THREE.Vector2() }, uInv: { value: new THREE.Matrix4() } }, { defines: { N: 12 } }), mBlur = pass(BLUR, { t: { value: null }, uPx: { value: new THREE.Vector2() } });
  const mDown = pass(DOWN, { t: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }), mUp = pass(UP, { t: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  const mFinal = pass(FINAL, { tScene: { value: null }, tBloom: { value: black }, tAO: { value: white }, tDepth: { value: null }, uP: { value: new THREE.Vector4(1, 0.5, 0.9, 0) }, uQ: { value: new THREE.Vector4(0, 1.08, 0.55, 0.22) }, uPx: { value: new THREE.Vector2() }, uD: { value: new THREE.Vector4() }, uK: kK }, { defines: low ? {} : { FULL: 1 } });
  function resize(w, h) {
    if (size[0] === w && size[1] === h) return; size = [w, h]; for (const t of [rt, ao, ao2, ...chain]) t?.dispose();
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); rt = target(w, h, { depthBuffer: true, samples: 4, depthTexture });
    if (!low) { ao = target(w >> 1, h >> 1, { type: THREE.UnsignedByteType }); ao2 = target(w >> 1, h >> 1, { type: THREE.UnsignedByteType }); } chain = []; let a = w, b = h; for (let i = 0; i < LV; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(target(a, b)); }
  }
  const draw = (r, m, t) => { quad.material = m; r.setRenderTarget(t); r.render(qs, qc); };

  // ---------------------------------------------------------------- light of the moment
  const weather = { cloud: 0.25, rain: 0, snow: 0, wet: 0, white: 0 }, L = { s: null, under: 0, exposure: 1 };
  function relight() { // writes into env, so that the city's own shaders get the same light
    const s = (L.s = skyLight(env.altDeg, weather.cloud)); sky.set(s, env.sunDir, weather.cloud); env.sunColor.setRGB(...s.sun); env.sunIntensity = s.power; env.skyColor.setRGB(...s.zen.map((v, i) => (v * 0.5 + s.hor[i] * 0.5) * (2.1 + 1.1 * Math.max(0, Math.min(1, env.altDeg / 20))))); env.groundColor.setRGB(...s.hor.map((v, i) => v * [0.52, 0.50, 0.46][i] + s.power * 0.034)); env.ambientIntensity = 1; env.fogColor.setRGB(...s.hor.map((v, i) => v * 0.86 + s.zen[i] * 0.14)); env.night = Math.max(0, Math.min(1, (3 - env.altDeg) / 8));
  }
  function under(light) { env.night = 1; env.sunIntensity = 0; env.sunColor.set(0xfff1d8); env.sunDir.set(0.2, 0.3, 0.93).normalize(); env.skyColor.set(0xf2ead8); env.groundColor.set(0x8a847a); env.ambientIntensity = light; env.fogColor.set(0x0a0a0c); }
  const right = new THREE.Vector3(), upv = new THREE.Vector3(), c3 = new THREE.Vector3();
  const api = {
    scene, cam, sky, weather, relight, under, W, hidden: false, focus: 0, blur: 0, boost: 1, shade: 0, get rt() { return rt; }, setScale(s) { scale = s; }, light: L,
    /** Everything into the canvas. `cityCam` is the camera of the map scene (same view, world coordinates baked in). */
    render(r, citys, cityCam, focusAt, inside, t) {
      const gl = r.getContext(), dr = gl.getParameter(gl.DEPTH_RANGE), buf = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.round(buf.x * scale), h = Math.round(buf.y * scale); resize(w, h);
      r.resetState(); gl.depthRange(0, 1); flushMaterials(r); CUT.uCutP.value.set(cam.position.x, cam.position.y); flushCut(r);
      const U = city.uniforms; for (const k of ['uShadow', 'uShadow0', 'uShadowMix']) W[k].value = U[k].value; for (const k of ['uShadowM', 'uShadowM0', 'uShadowK', 'uShadowK0']) W[k].value.copy(U[k].value);
      W.uUnder.value = inside ? 1 : 0; W.uTime.value = t % 3600; W.uEyeW.value.copy(cam.position); W.uHaze.value.set(env.fogColor.r, env.fogColor.g, env.fogColor.b, 1); W.uHazeK.value.set(60, 1 / Math.max(140, 5200 - 3600 * weather.rain - 3900 * weather.snow - 5000 * (weather.fog || 0)), 0, 0); env.haze = inside ? null : [W.uHazeK.value.x * (weather.fog > 0.3 ? 0.4 : 1), W.uHazeK.value.y]; if (weather.fog > 0.3) W.uHazeK.value.x *= 0.4; W.uSunW.value.copy(env.sunDir); W.uWet.value = inside ? 0 : weather.wet; W.uSnow.value = inside ? 0 : weather.white; W.uDark.value = env.night;
      // environment for reflections, made again when the light has changed
      const key = `${inside ? 'in' : env.altDeg.toFixed(1)}|${weather.cloud.toFixed(2)}`; if (key !== envKey) { envKey = key; pmrem ||= new THREE.PMREMGenerator(r); const old = envRT; if (inside) { room ||= makeRoom(); envRT = pmrem.fromScene(room, 0.03, 0.1, 50); } else envRT = pmrem.fromScene(sky.probe, 0, 0.1, 10); scene.environment = envRT.texture; scene.environmentRotation.set(0, 0, 0); old?.dispose(); r.resetState(); gl.depthRange(0, 1); }
      sun.color.copy(env.sunColor); sun.intensity = inside ? 0 : env.sunIntensity; hemi.color.copy(env.skyColor); hemi.groundColor.copy(env.groundColor); hemi.intensity = inside ? env.ambientIntensity * 0.75 : env.ambientIntensity * 0.68; scene.environmentIntensity = inside ? 0.55 : 0.75;
      // the shadow box follows the player in whole texels, so that edges do not crawl
      const sh = sun.shadow, tx = (2 * S) / sh.mapSize.x; right.set(-env.sunDir.y, env.sunDir.x, 0).normalize(); upv.crossVectors(env.sunDir, right); const a = Math.round(focusAt.dot(right) / tx) * tx, b = Math.round(focusAt.dot(upv) / tx) * tx, c = focusAt.dot(env.sunDir); c3.set(0, 0, 0).addScaledVector(right, a).addScaledVector(upv, b).addScaledVector(env.sunDir, c); sun.target.position.copy(c3); sun.position.copy(c3).addScaledVector(env.sunDir, 130); sun.castShadow = !inside && env.sunIntensity > 0.02;
      W.uSunE.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); W.uSunV.value.copy(env.sunDir); for (const [i, ch] of ['r', 'g', 'b'].entries()) { const a0 = hemi.color[ch] * hemi.intensity, b0 = hemi.groundColor[ch] * hemi.intensity; W.uOpen.value[i].set((a0 + b0) / 2, 0, 0, (a0 - b0) / 2); }
      sky.dome.visible = !inside; sky.U.uT.value = t;
      const sm = r.shadowMap, was = [sm.enabled, sm.type, r.toneMapping, r.outputColorSpace]; r.toneMapping = THREE.NoToneMapping;
      r.setRenderTarget(rt); const f = env.fogColor; r.setClearColor(inside ? 0x050506 : new THREE.Color(f.r, f.g, f.b), 1); r.clear(true, true, true);
      sm.enabled = false; r.render(citys, cityCam); sm.enabled = true; sm.type = THREE.PCFShadowMap; r.render(scene, cam); sm.enabled = was[0]; sm.type = was[1];
      kK.value.set(cam.near, cam.far, Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, Math.tan((cam.fov * Math.PI) / 360));
      if (!low) { mAO.uniforms.tDepth.value = rt.depthTexture; mAO.uniforms.uPx.value.set(1 / w, 1 / h); draw(r, mAO, ao); mBlur.uniforms.t.value = ao.texture; mBlur.uniforms.uPx.value.set(2 / w, 2 / h); draw(r, mBlur, ao2); mFinal.uniforms.tAO.value = ao2.texture; }
      let src = rt; chain.forEach((c2, i) => { mDown.uniforms.t.value = src.texture; mDown.uniforms.uPx.value.set(1 / src.width, 1 / src.height); mDown.uniforms.uFirst.value = i ? 0 : 1; draw(r, mDown, c2); src = c2; });
      for (let i = chain.length - 1; i > 0; i--) { mUp.uniforms.t.value = chain[i].texture; mUp.uniforms.uPx.value.set(1 / chain[i].width, 1 / chain[i].height); mUp.uniforms.uK.value = 0.85; draw(r, mUp, chain[i - 1]); }
      const F = mFinal.uniforms, want = api.boost * (inside ? 1.22 : 0.92 + 1.5 * env.night * (1 - 0.1 * weather.cloud) + (1 - Math.min(1, env.sunIntensity / 2.5)) * (1 - env.night) * 0.35 + 0.5 * api.shade * (1 - env.night) * (1 - 0.6 * weather.cloud)); L.exposure += (want - L.exposure) * 0.08; F.uP.value.set(L.exposure, 0.11 + 0.10 * env.night, low ? 0 : 0.85, (t * 60) % 64); F.uQ.value.x = env.golden * 0.6 * (1 - env.night) - 0.2 * weather.cloud; F.uQ.value.y = inside ? 1.05 : 1.12; F.uPx.value.set(1 / w, 1 / h); F.tScene.value = rt.texture; F.tBloom.value = chain[0].texture; F.tDepth.value = rt.depthTexture; F.uD.value.set(api.focus || 3, api.blur, 0, 0);
      draw(r, mFinal, null); r.toneMapping = was[2]; r.outputColorSpace = was[3]; r.resetState(); gl.depthRange(dr[0], dr[1]);
    },
    adopt(o) { return o; }, enter() {}, leave() {}, ride: false, solve() {}, info() { return null; }, snap() { L.exposure = 0.8; }, dispose() { for (const t of [rt, ao, ao2, ...chain, envRT]) t?.dispose(); pmrem?.dispose(); size = [0, 0]; envKey = ''; rt = ao = ao2 = envRT = pmrem = null; chain = []; scene.environment = null; },
  };
  // a room with rows of tubes: what metal and tiles reflect inside a station
  let room = null; function makeRoom() { const s = new THREE.Scene(), b = (w, d, h, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); }; b(20, 10, 5, 0, 0, 1, 0x3a3732); for (let i = -4; i <= 4; i++) for (const y of [-2.4, 2.4]) b(1.4, 0.12, 0.04, i * 2.1, y, 3.3, 0xfff4e0, 9); return s; }
  return api;
}
