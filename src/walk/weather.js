// Rain, snow, fog and clouds: eases the sky and the ground towards the chosen weather and lets it fall around the camera.
import * as THREE from 'three';
import { W } from './shade.js';
const KINDS = { clear: [0.22, 0, 0, 0, 0, 0], clouds: [0.85, 0, 0, 0, 0, 0], rain: [1, 1, 0, 1, 0, 0.15], snow: [0.95, 0, 1, 0.3, 1, 0.25], fog: [0.9, 0, 0, 0.35, 0, 1] };
export function createWeather({ view, low, relight }) {
  const w = view.weather, group = new THREE.Group(), now = [w.cloud, 0, 0, 0, 0, 0]; let kind = 'clear', lit = w.cloud, t = 0;
  // Drops, flakes and the little crowns where drops hit the ground are drawn last, over the finished picture: sharp, in the picture's own colours, and never mixed with past frames.
  const N = low ? 1500 : 2600, B = 26, H = 16, seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); const at = { uEye: { value: new THREE.Vector3() }, uT: { value: 0 }, uCol: { value: new THREE.Color() }, uCab: { value: new THREE.Matrix4() }, uHalf: { value: 0 }, uPix: view.airPx, tDepth: view.airDepth, uCsm: W.uCsm, uCov: W.uCov };
  const COVER = 'uniform highp sampler2DShadow uCsm; uniform vec4 uCov; uniform mat4 uCab; uniform float uHalf; float open(vec3 p){ if(uHalf>0.){ vec3 k=(uCab*vec4(p,1.)).xyz; if(abs(k.y)<uHalf&&abs(k.x)<14.&&k.z<3.6) return 0.; } vec2 q=(p.xy-uCov.xy)/uCov.z; if(uCov.w<.5||max(abs(q.x),abs(q.y))>.97||p.z>24.) return 1.; return texture(uCsm,vec3(vec2(.75,.5)+(q*.5+.5)*.25,(74.6-p.z)/80.)); }';
  const mesh = (vertexShader, fragmentShader, n, order) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { ...at, uK: { value: 0 } }, vertexShader, fragmentShader }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.visible = false; view.air.add(o); return o; };
  const SEEN = 'uniform highp sampler2D tDepth; uniform vec4 uPix; bool hid(){ return gl_FragCoord.z>texture(tDepth,gl_FragCoord.xy*uPix.xy).r; }';
  const body = (snow) => mesh(`attribute vec4 seed; uniform vec3 uEye; uniform float uT, uK; uniform vec4 uPix; varying vec2 q; varying float a; ${COVER}
      void main(){ vec3 B = vec3(${B}.,${B}.,${H}.); float v = ${snow ? '1.1 + .7*seed.w' : '9. + 3.*seed.w'}; vec3 p = seed.xyz*B; p.z -= uT*v; ${snow ? 'p.xy += vec2(sin(uT*.8 + seed.w*40.), cos(uT*.7 + seed.x*50.))*.5 + uT*vec2(.6,.2);' : 'p.x += uT*1.2;'} p = mod(p - uEye + B*.5, B) - B*.5 + uEye;
        vec3 c = p - uEye; float d = length(c); vec3 r = normalize(cross(c, vec3(0.,0.,1.))); q = position.xy; a = step(fract(seed.y*7.31), uK)*smoothstep(.5,1.6,d)*smoothstep(${B / 2}., ${B / 2 - 5}., d); if (a > .01) a *= open(p);
        ${snow ? 'float s = .013 + .015*seed.w, w = max(s, d*uPix.z*1.3); a *= max(s*s/(w*w), .45); vec3 u = normalize(cross(r, c)); p += (r*position.x + u*(position.y*2.-1.))*w;' : 'float s = .0022, w = max(s, d*uPix.z*.8); a *= max(s/w, .30); p += r*position.x*w + vec3(.13,0.,-1.)*(-position.y*(.34 + .3*seed.w));'} gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); if (a < .01) gl_Position = vec4(2.,2.,2.,1.); }`,
    `uniform vec3 uCol; varying vec2 q; varying float a; ${SEEN} void main(){ if (hid()) discard; float k = ${snow ? 'smoothstep(1., .3, length(vec2(q.x, q.y*2.-1.)))*.95' : '(1.-abs(q.x))*(1.-abs(q.y*2.-1.))*.8'}; gl_FragColor = vec4(uCol, a*k); }`, N, 20);
  const splash = low ? null : mesh(`attribute vec4 seed; uniform vec3 uEye; uniform float uT, uK; uniform highp sampler2D tDepth; varying vec2 q; varying float a, f; ${COVER}
      void main(){ float life = .16 + .1*seed.w, n = uT/life + seed.z*9., k = floor(n); f = n - k; vec2 h = fract(vec2(sin(k*12.9898 + seed.x*78.233), sin(k*39.346 + seed.y*11.135))*43758.5453), B = vec2(18.); vec3 p = vec3(mod(h*B - uEye.xy + B*.5, B) - B*.5 + uEye.xy, .15);
        q = position.xy; a = 0.; for (int i = 0; i < 2; i++) { p.z = i == 0 ? .15 : .01; vec4 c = projectionMatrix*viewMatrix*vec4(p, 1.); vec3 s = c.xyz/c.w*.5 + .5; if (c.w > .3 && s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1.) { float g = textureLod(tDepth, s.xy, 0.).r; float t = length(p - uEye), z = projectionMatrix[3][2]/(g*2. - 1. + projectionMatrix[2][2]); if (abs(z - c.w) < .08 + t*.014) { a = uK*smoothstep(9., 5., t); break; } } }
        if (a > .01) a *= open(p + vec3(0.,0.,.1)); vec3 r = normalize(cross(p - uEye, vec3(0.,0.,1.))); float w = (.010 + .030*f)*(.7 + .6*seed.w); p += r*position.x*w + vec3(0.,0.,1.)*position.y*w*1.1*(1. - .5*f); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); if (a < .01) gl_Position = vec4(2.,2.,2.,1.); }`,
    `uniform vec3 uCol; varying vec2 q; varying float a, f; void main(){ vec2 p = vec2(q.x, q.y*1.05); float r = length(p), k = smoothstep(.22,.0,abs(r-.72))*step(.02,q.y); gl_FragColor = vec4(uCol, a*k*(1.-f)*.55); }`, 700, 21);
  const rain = body(false), snow = body(true);
  return {
    group, get kind() { return kind; }, get fog() { return now[5]; }, set(k) { if (KINDS[k]) kind = k; },
    update({ dt, eye, env }, inside) {
      const g = KINDS[kind], r = [0.6, 0.6, 0.6, 0.12, 0.08, 0.5]; for (let i = 0; i < 6; i++) now[i] += (g[i] - now[i]) * (1 - Math.exp(-dt * r[i])); [w.cloud, w.rain, w.snow, w.wet, w.white, w.fog] = now; if (Math.abs(lit - now[0]) > 0.04) { lit = now[0]; relight(); }
      t = (t + dt) % 600; at.uEye.value.copy(eye); at.uT.value = t; const b = 0.8 - 0.16 * env.night; at.uCol.value.setRGB(0.92 * b, 0.96 * b, b); rain.material.uniforms.uK.value = now[1]; snow.material.uniforms.uK.value = now[2]; rain.visible = !inside && now[1] > 0.02; snow.visible = !inside && now[2] > 0.02; if (splash) { splash.visible = rain.visible; splash.material.uniforms.uK.value = now[1]; } const cab = view.cabin; at.uHalf.value = cab ? cab.hw : 0; if (cab) at.uCab.value.copy(cab.m).invert();
    },
  };
}
