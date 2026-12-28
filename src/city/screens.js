// The screens of Times Square in the map from above: the same places, sizes and pictures as in the walk mode (screens.json, written by scripts/22_map_screens.mjs from src/walk/billboards.js). One draw call, and one more at night for their light on the street.
//   const S = createScreens({ U, defines, add, group, hq, pool });  S.update(on, zoom, eye, renderer, repaint)
import * as THREE from 'three';
import { COMMON } from './shaders.js';
import { airy } from '../air.js';
import DATA from './screens.json' with { type: 'json' };

const AT = [-480, 2000], PICS = DATA.pictures, NEWS = PICS.length - 4; // the middle of the square; the last four are bands of running news
/** What the screens throw on the street and on the fronts across from them: neighbours count as one, the strongest first. [x, y (some metres before the screens), height of their middle, r, g, b (linear, 1: as bright as they come)] */
export function glows(n = 18, reach = 30) {
  const c = new THREE.Color(), L = DATA.rows.map((q) => { c.set(PICS[q[11]][0]); const f = (q[4] * (q[5] + 0) * (q[11] < NEWS ? 1 : 0.5)), low = Math.max(0.15, Math.min(1, 26 / Math.max(6, q[2] + q[5] / 2))); return { x: q[0] + Math.sin(q[3]) * 9, y: q[1] - Math.cos(q[3]) * 9, z: q[2] + q[5] / 2, f: f * low, c: [c.r, c.g, c.b] }; }).sort((a, b) => b.f - a.f), out = []; // what hangs high lights the street less
  for (const q of L) { let o = out.find((p) => Math.hypot(p.x - q.x, p.y - q.y) < reach); if (!o) { if (out.length >= n) continue; out.push((o = { x: q.x, y: q.y, z: 0, f: 0, c: [0, 0, 0] })); } o.f += q.f; o.z += q.z * q.f; for (let i = 0; i < 3; i++) o.c[i] += q.c[i] * q.f; }
  return out.sort((a, b) => b.f - a.f).map((o) => { const m = Math.max(...o.c) || 1, k = Math.min(1, Math.sqrt(o.f / 700)); return [o.x, o.y, Math.min(40, o.z / o.f), ...o.c.map((v) => k * (0.22 + 0.78 * (v / m)))]; });
}
/** A colour as one number, for the third number of a pool of light in kerbs.js. */
const packed = (c) => 4 + c.reduce((s, v) => s * 32 + Math.round(Math.max(0, Math.min(1, v)) * 31), 0);
export const SCREEN_VS = /* glsl */ `
attribute vec4 aP, aQ, aU, aR; attribute vec3 aC, aI, aW; attribute float part; uniform float uRise; varying vec3 vW, vN; varying vec2 vQ; flat varying vec4 vU, vR, vK; flat varying vec3 vC, vI, vT; varying float vPart;
void main(){
  float c=cos(aP.w), s=sin(aP.w); vec3 p=vec3(position.x*aQ.x*.5,position.y*(aQ.z+.35),position.z*aQ.y*.5); vW=vec3(aP.x+c*p.x+s*p.y,aP.y+s*p.x-c*p.y,(aP.z+p.z)*uRise); vN=vec3(c*normal.x+s*normal.y,s*normal.x-c*normal.y,normal.z);
  vQ=vec2(position.x,-position.z)*.5+.5; vU=aU; vR=aR; vK=vec4(aQ.xy,aQ.w,0.); vC=aC; vI=aI; vT=aW; vPart=part;
  /*hill:stand aP.xy*/gl_Position=projectionMatrix*vec4(vW,1.);
}`;
export const SCREEN_FS = /* glsl */ `
varying vec3 vW, vN; varying vec2 vQ; flat varying vec4 vU, vR, vK; flat varying vec3 vC, vI, vT; varying float vPart; uniform sampler2D uSheet; uniform float uSheetK, uOpacity;
void main(){
  float dist=distance(uEye,vW), night=uFogK.w; vec3 col; if(uOpacity<.99&&h12(floor(gl_FragCoord.xy))>uOpacity*1.1) discard;
  if(vPart<.5||dot(vN.xy,uEye.xy-vW.xy)<0.) col=vec3(.030,.032,.036)*(uSunCol*max(dot(normalize(vN),uSun),0.)*.3183+mix(uGround,uSky,vN.z*.5+.5)*uFogK.z*.3183+.10*night)+vC*.03*night;
  else {
    vec2 u=vec2(mix(vU.x,vU.y,vQ.x),vQ.y), e=min(vQ,1.-vQ)*vK.xy; vec3 c;
    if(vK.z>.5) c=vC*mix(.25,1.6,step(.35,h12(vec2(floor(u.x*vK.x*1.1),vK.x)))*step(.22,vQ.y)*step(vQ.y,.80)); // running news: bright letters on a dark band
    else {
      vec2 a=abs(u-vec2(.5,.62)); float word=step(a.x,.34)*step(a.y,.085)*step(.22,fract(u.x*9.)); c=mix(vC*mix(1.35,.62,u.y)*(.86+.28*step(.5,fract(u.x*1.5+u.y*.7))),vI,word*.8); // no picture yet, or a phone: its main colour, lighter above, and a row of letters
#ifdef HQ
      vec2 p=clamp((u-.5)*vU.zw*.93+.5,.004,.996), dx=dFdx(u)*vU.zw*.93*vR.zw, dy=dFdy(u)*vU.zw*.93*vR.zw; if(uSheetK>.01){ vec3 t=textureGrad(uSheet,vR.xy+p*vR.zw,dx,dy).rgb; vec2 w=(u-vec2(vT.z,.5))*vT.xy+.5, k=vT.xy*vR.zw; if(max(abs(w.x-.5),abs(w.y-.5))<.498) t=mix(t,vI,smoothstep(.3,.7,textureGrad(uSheet,vR.xy+w*vR.zw,dFdx(u)*k,dFdy(u)*k).a)); c=mix(c,t,uSheetK); } // its words stand whole on the longest straight piece, as pic() in src/walk/billboards.js puts them
#endif
    }
    float px=max(fwidth(vQ.x)*vK.x,.01); c*=smoothstep(-px,px,min(e.x,e.y)-.10); col=max(c,vec3(.006))*mix(1.02,1.30,night)+.015*night;
  }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

/** A frame without a back: four sides and the screen before them. Whoever looks from behind sees the dark inside of it, never the picture the wrong way round. */
function shape() {
  const P = [], N = [], K = [], I = [], quad = (c, n, k) => { const b = P.length / 3; for (const p of c) { P.push(...p); N.push(...n); K.push(k); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad([[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [0, 1, 0], 1); for (const [n, a, b] of [[[1, 0, 0], [1, -1], [1, 1]], [[-1, 0, 0], [-1, 1], [-1, -1]], [[0, 0, 1], [1, 1], [-1, 1]], [[0, 0, -1], [-1, -1], [1, -1]]]) quad([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1, b[1]], [a[0], 1, a[1]]], n, 0);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
}
export function createScreens({ U, defines, add, group, hq, pool = null }) {
  const g = shape(), L = DATA.rows, set = (name, n, f) => { const a = new Float32Array(L.length * n); L.forEach((q, i) => a.set(f(q), i * n)); g.setAttribute(name, new THREE.InstancedBufferAttribute(a, n)); }, c = new THREE.Color(), rgb = (s) => { c.set(s); return [c.r, c.g, c.b]; };
  set('aP', 4, (q) => q.slice(0, 4)); set('aQ', 4, (q) => [q[4], q[5], q[6], q[11] < NEWS ? 0 : 1]); set('aU', 4, (q) => q.slice(7, 11)); set('aR', 4, (q) => PICS[q[11]].slice(2)); set('aC', 3, (q) => rgb(PICS[q[11]][0])); set('aI', 3, (q) => rgb(PICS[q[11]][1])); set('aW', 3, (q) => q.slice(12, 15)); g.instanceCount = L.length;
  const V = Object.assign(Object.create(null), U, { uSheet: { value: null }, uSheetK: { value: 0 }, uRise: { value: 1 } }), mat = new THREE.ShaderMaterial({ uniforms: V, defines, vertexShader: SCREEN_VS, fragmentShader: airy(COMMON + SCREEN_FS, 'vW-uEye'), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = add(new THREE.Mesh(g, mat), group, 11); let asked = false, glow = null;
  if (hq && pool) { const q = new THREE.InstancedBufferGeometry(), a = []; q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const G = glows(); for (const p of G) a.push(p[0], p[1], packed(p.slice(3))); q.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(a), 3)); q.instanceCount = G.length; glow = add(new THREE.Mesh(q, pool), group, -989); } // in front of every group of them, in their own colour
  return {
    mat, count: L.length,
    /** on: the map shows its houses. The pictures are fetched when somebody is close enough to tell one from the other. */
    update(on, zoom, eye, renderer, repaint) {
      const d = Math.hypot(eye.x - AT[0], eye.y - AT[1], eye.z); m.visible = on && zoom > 14.4 && d < 9000; if (glow) glow.visible = m.visible && U.uFogK.value.w > 0.02; if (!m.visible) return; V.uRise.value = Math.min(1, Math.max(0.02, (zoom - 14.4) / 0.6));
      if (hq && !asked && zoom > 15.2 && d < 2200) { asked = true; import('../walk/posters.js').then((p) => p.loadPosters({ renderer, low: true })).then((t) => { V.uSheet.value = t; V.uSheetK.value = 1; repaint(); }).catch(() => {}); }
    },
    dispose() { g.dispose(); if (glow) { glow.geometry.dispose(); glow.removeFromParent(); } mat.dispose(); m.removeFromParent(); },
  };
}
