// The plates of the street signs, all in one mesh: copies of a small sheet of metal, each bent, faded, scratched and stuck with stickers by its own number. What is printed on them stands on the picture that signs.js paints.
import * as THREE from 'three';
import { shade } from '../shade.js';

/** The last of the second four numbers of a plate: printed on both sides, and how it is tipped, in the sheet (to the left) and out of it (forward), radians. */
export const tipped = (both, roll = 0, fore = 0) => { const n = (v) => Math.max(0, Math.min(255, Math.round((v + 0.128) * 1000))); return (both ? 1 : 0) + 2 * (n(roll) + 256 * n(fore)); };
/** A plate on a post that leans by `lean` toward `way`: how far from the post's foot it hangs, and its tip. v: { a: where it looks, z: how high, off: before the post, along: beside it, both } */
export const hang = (v, lean, way) => { const c = Math.cos(v.a), s = Math.sin(v.a), u = v.along || 0, l = lean * v.z; return [c * v.off - s * u + Math.cos(way) * l, s * v.off + c * u + Math.sin(way) * l, tipped(v.both, -lean * Math.sin(way - v.a), lean * Math.cos(way - v.a))]; };
export const STICKERS = 24, NEAR = 15; // stickers in two rows along one edge of the picture; metres up to which a plate has enough corners to be bent
/** A sheet with both sides, n by m squares: x says which side, y and z run from -1 to 1 as that side is seen. */
function sheet(n, m) {
  const P = [], I = []; for (const f of [1, -1]) { const e = P.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push(f, (i / n) * 2 - 1, (j / m) * 2 - 1); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = e + j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b + 1, a, b + 1, b); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); g.addGroup(0, Infinity, 0); g.instanceCount = 0; return g;
}
const VERT = /* glsl */ `attribute vec4 pA, pC; attribute vec4 pB; varying vec4 vPa, vPb; uniform float uFar;
void plate(vec3 q, out vec3 P, out vec3 N){
  float k=floor(pB.w*.5), s=pB.z, r1=fract(s*91.7), r2=fract(s*57.3), r3=fract(s*33.1), r4=fract(s*17.9), r5=fract(s*71.3); vec2 h=pB.xy, p=vec2(q.y*q.x,q.z)*h;
  float bow=(r1-.5)*.016*min(1.,h.y/.25), d=bow*q.z*q.z; vec2 g=vec2(0.,2.*bow*q.z/h.y);
  vec2 c=vec2(r2<.5?-1.:1.,r3<.62?-1.:1.); float a=(r4>.84?.05:.007)*min(1.,h.x/.15)*(r1<.5?1.:-1.), t=max(0.,(dot(p/h,c)*.5-.3)/.7); d+=a*t*t; g+=a*2.*t*.714*c/h;
  vec2 tip=vec2(mod(k,256.),floor(k/256.))*.001-.128; float ro=(r5-.5)*.030+(r5>.97?.16:0.)+tip.x, yw=pA.w+(fract(s*23.9)-.5)*.10, cr=cos(ro), sr=sin(ro), cy=cos(yw), sy=sin(yw); p=mat2(cr,sr,-sr,cr)*p; g=mat2(cr,sr,-sr,cr)*g; d+=tip.y*p.y; g.y+=tip.y;
  #ifndef DEPTH_PACKING
  p*=1.-smoothstep(uFar*.9,uFar,distance(cameraPosition.xy,pA.xy));
  #endif
  d+=q.x*.0014; P=pA.xyz+vec3(cy*d-sy*p.x,sy*d+cy*p.x,p.y); vec3 n=normalize(vec3(1.,-g))*q.x; N=vec3(cy*n.x-sy*n.y,sy*n.x+cy*n.y,n.z);
  bool own=q.x>0.||pB.w-k*2.>.5; float u=own?q.y:-q.y; vPb=vec4(mix(pC.x,pC.z,u*.5+.5),mix(pC.y,pC.w,q.z*.5+.5),s,own?1.:0.); vPa=vec4(vec2(q.y,q.z)*h,h)*39.37;
}
`;
const FRAG = /* glsl */ `
 vec2 pI=vPa.xy, pH=vPa.zw, pX=dFdx(pI), pY=dFdy(pI); float pS=vPb.z, pMe=0., pRo=.40, pOld=fract(pS*7.77), pDi=fract(pS*3.31); bool pF=vPb.w>.5; vec4 pT=texture2D(map,vPb.xy); vec3 pC;
 vec4 g1=texture2D(tGr,pI*.017+pS*vec2(13.7,7.9)), g2=texture2D(tGr,pI*.071+pS*5.1), g3=texture2D(tGr,vec2(pI.x*.034+pS*3.3,pI.y*.0031+pS*9.));
 float pB=pH.y>2.6?min(length(pI-vec2(0.,pH.y-1.3)),length(pI+vec2(0.,pH.y-1.3))):9.;
 if(pF){
  pC=mix(pT.rgb,pT.rgb*.84+vec3(.034,.032,.029)*(.4+dot(pT.rgb,vec3(.6))),pOld*pOld*.8); float dz=smoothstep(.62,1.05,g1.r*.62+g3.a*.55)*(.15+.75*pDi); pC=mix(pC,pC*vec3(.50,.45,.38)+vec3(.012),dz*.75); pRo+=.35*dz+.12*g2.g;
  float e=min(pH.x-abs(pI.x),pH.y-abs(pI.y)), ch=smoothstep(.30,.05,e+(g2.r-.62)*1.5)*smoothstep(.35,.75,pOld); ch=max(ch,smoothstep(.972,.985,g2.b)*smoothstep(.5,.9,pOld)*.8); pC=mix(pC,vec3(.30,.30,.295),ch); pMe=mix(0.,.7,ch);
 } else { pC=vec3(.40,.41,.415)*(.72+.42*g1.r); pMe=.72; pRo=.42+.28*g1.g; float ox=smoothstep(.55,.85,g1.b*.7+g3.a*.4); pC=mix(pC,vec3(.33,.325,.31),ox*.8); pMe*=1.-.8*ox; pRo+=.25*ox; }
 for(int i=0;i<STICK;i++){ float a=fract(pS*(41.3+float(i)*17.7)), b=fract(pS*(87.1+float(i)*29.3)), c=fract(pS*(63.7+float(i)*11.9)); if(a>(pF?.13:.62)||(pF&&i>0)) continue;
  float w=mix(1.1,2.3,b)*min(1.,pH.x/5.), an=(c-.5)*(b>.75?6.:.9); mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an)); vec2 z=vec2(1.,1./.74)/w, o=vec2((b*2.-1.)*.55,(fract(c*7.7)*2.-1.)*.72)*pH, q=R*(pI-o)*z, on2=vec2(.47,-.47)*uSt.zw*vec2(1./12.,.5);
  if(max(abs(q.x),abs(q.y))<1.){ float k=floor(fract(a*13.7+b)*24.); vec2 at=uSt.xy+(vec2(mod(k,12.),floor(k/12.))+.5)*vec2(1./12.,.5)*uSt.zw+q*on2; vec4 t=textureGrad(map,at,R*pX*z*on2,R*pY*z*on2);
   float on=smoothstep(.35,.6,t.a)*(1.-smoothstep(.62,.8,g2.r*.5+g2.b*.45+(c-.5)*.35)); pC=mix(pC,mix(t.rgb,vec3(dot(t.rgb,vec3(.33)))*.8+.1,c*.45)*(.8+.2*g1.r),on); pMe*=1.-on; pRo=mix(pRo,.55,on); } }
 { float dn=pH.y-1.3-pI.y, r=smoothstep(.62,.1,abs(pI.x)+(g2.g-.5)*.7)*(smoothstep(.0,.3,dn)*exp(-dn*.35)*.9+smoothstep(2.*pH.y-2.6,2.*pH.y-2.4,dn)*.7)*step(2.6,pH.y)*pOld; pC=mix(pC,vec3(.16,.075,.032),r*.65); pRo+=.2*r;
  pC*=1.-.55*smoothstep(.72,.40,pB); float bo=smoothstep(.40,.34,pB); pC=mix(pC,vec3(.42,.415,.40)*(.7+.5*g2.r),bo); pMe=mix(pMe,.75,bo); pRo=mix(pRo,.42,bo); }
 diffuseColor=vec4(pC,pT.a);`;
/** tex: the picture; strip: where the stickers are on it [x, y, wide, high] in 0..1 */
export function createPlates({ tex, strip, far, rich, group }) {
  const uG = { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1) }, uF = { value: far }, U = { tGr: uG, uFar: uF, uSt: { value: new THREE.Vector4(...strip) } }; uG.value.needsUpdate = true;
  const place = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`); };
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 1, alphaTest: 0.5 }); mat.defines = { ...mat.defines, STICK: rich ? 3 : 1 };
  /*hill:stand*/ mat.onBeforeCompile = (s) => {
    place(s); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal, plP; plate(position,plP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=plP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPa, vPb; uniform sampler2D tGr; uniform vec4 uSt;').replace('#include <map_fragment>', FRAG).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pMe; roughnessFactor=clamp(pRo,.05,1.);');
  }; mat.customProgramCacheKey = () => `plates${rich ? 'r' : ''}`; shade(mat, { wet: 0.4 });
  const dark = new THREE.MeshDepthMaterial({ map: tex, alphaTest: 0.5 }); /*hill:stand*/ dark.onBeforeCompile = (s) => { place(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed, plN; plate(position,transformed,plN);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPa, vPb;').replace('#include <map_fragment>', 'diffuseColor.a=texture2D(map,vPb.xy).a;'); }; dark.customProgramCacheKey = () => 'platesd';
  let max = 0, data = null, count = [0, 0]; const shapes = [sheet(4, 5), sheet(1, 1)], meshes = shapes.map((g, i) => { const m = new THREE.Mesh(g, mat); m.name = `plates ${i}`; m.frustumCulled = m.matrixAutoUpdate = false; m.receiveShadow = m.castShadow = true; m.customDepthMaterial = dark; m.userData.still = true; m.userData.cast = 3; group.add(m); return m; });
  function room(n) { // both shapes read the same list: the near plates are its beginning
    if (n <= max) return; if (data) for (const g of shapes) g.dispose(); /* three keeps the first number of copies as a limit, and the old buffers */ max = Math.ceil(n * 1.4 + 64); data = shapes.map(() => new THREE.InstancedInterleavedBuffer(new Float32Array(max * 12), 12)); data.forEach((b, i) => { b.setUsage(THREE.DynamicDrawUsage); ['pA', 'pB', 'pC'].forEach((k, j) => shapes[i].setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, j * 4))); });
  }
  room(200);
  return {
    mat, meshes, get count() { return count[0] + count[1]; }, get triangles() { return count[0] * 80 + count[1] * 4; }, set grime(t) { if (t) uG.value = t; },
    /** all: lists of plates, 12 numbers each: x, y, z, heading, half width, half height, number, printed on both sides, picture x0 y0 x1 y1. Near ones come with corners to bend. */
    fill(all, x, y) {
      let n = 0; for (const L of all) n += L.length / 12; room(n); count = [0, 0]; const A = data[0].array, B = data[1].array;
      for (const L of all) for (let i = 0; i < L.length; i += 12) { const near = rich && Math.abs(L[i] - x) < NEAR && Math.abs(L[i + 1] - y) < NEAR, T = near ? A : B, at = (near ? count[0]++ : count[1]++) * 12; for (let j = 0; j < 12; j++) T[at + j] = L[i + j]; }
      data.forEach((b, i) => { shapes[i].instanceCount = count[i]; meshes[i].visible = count[i] > 0; b.clearUpdateRanges(); b.addUpdateRange(0, count[i] * 12); b.needsUpdate = true; });
    },
    dispose() { for (const g of shapes) g.dispose(); mat.dispose(); dark.dispose(); },
  };
}
