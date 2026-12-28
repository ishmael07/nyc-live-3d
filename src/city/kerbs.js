// What stands along the streets of the map from above: trees, parked cars, lamps and the light they throw, at the very places where the walk mode has them (record.js readKerbs; scripts/21_map_kerbs.mjs). buildings.js loads the tiles and says how near they are.
//   const K = createKerbs({ U, defines, add, hq });  K.fill(tile, data)  K.show(tile, ...)  K.drop(tile)
import * as THREE from 'three';
import { COMMON } from './shaders.js';

// ---------------------------------------------------------------- GLSL
/** The shapes a crown can have, by species (src/walk/wear.js): how much it narrows to the top (minus: to the foot), and at which part of the height it begins. */
const FORM = /* glsl */ `
vec2 form(float k){ if(k>25.5&&k<30.5) return vec2(k>27.5&&k<29.5?.80:.92,.06); if(k>39.5) return vec2(-.1,.02); if(k==4.||k==14.) return vec2(.50,.17); if(k==17.||k==24.||k==5.) return vec2(.30,.18); if(k==7.||k==15.||k==33.||k==13.||(k>17.5&&k<22.5&&k!=19.)) return vec2(-.32,.22); if(k==8.||k==9.||k==25.||k==3.) return vec2(.22,.18); return vec2(.05,.24); }`;
export const TREE_VS = /* glsl */ `
attribute vec3 inst, size; attribute vec4 coat; attribute float part; uniform float uGrow;
varying vec3 vW; varying vec3 vN; varying vec4 vCoat; varying float vPart, vS, vUp;
${FORM}
void main(){
  float s=modelMatrix[2][2], a=inst.z*6.283, c=cos(a), q=sin(a); vec2 f=form(size.z); vec3 p=position; float h=size.x, z0=h*f.y;
  vec3 o=vec3(inst.xy+modelMatrix[3].xy,0.); vN=normal; if(part>.5){ vUp=p.z*.5+.5; p.xy*=size.y*(1.-f.x*p.z)*(1.+.10*sin(a*3.+p.z*4.)); p.z=z0+(h-z0)*vUp; if(coat.a<.16) p*=0.; } else { vUp=0.; p.xy*=.05+h*.016; p.z*=z0+(h-z0)*.45; }
  p.xy=mat2(c,q,-q,c)*p.xy; vN.xy=mat2(c,q,-q,c)*vN.xy; vW=o+p*s*uGrow; vPart=part; vS=inst.z; vCoat=vec4(coat.rgb*coat.rgb,coat.a);
  /*hill:stand*/gl_Position=projectionMatrix*vec4(vW,1.);
}`;
const LEAVES = /* glsl */ `
float h12a(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
bool gone(vec3 w, float full){ float n=h12a(floor(w.xy*1.9)+floor(w.z*1.9)*17.); return n>full*1.25+.02; }`;
export const TREE_DEPTH_FS = /* glsl */ `varying vec3 vW; varying float vPart; varying vec4 vCoat; ${LEAVES} void main(){ if(vPart>.5&&(gone(vW,vCoat.a)||h12a(floor(vW.xy*1.6))<.12)) discard; gl_FragColor=vec4(1.); }`;
export const TREE_FS = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec4 vCoat; varying float vPart, vS, vUp;
uniform float uOpacity; uniform vec4 uLit, uCover;
${LEAVES}
void main(){
  float dist=distance(uEye,vW); vec3 N=normalize(vN), alb=vCoat.rgb;
  if(vPart<.5) alb=mix(mix(vec3(.10,.085,.07),vec3(.17,.15,.125),vS),vec3(.70),uCover.x*.38);
  else {
    if(gone(vW,vCoat.a*mix(1.,smoothstep(.10,.45,vCoat.a),smoothstep(50.,180.,dist)))) discard; /* a few last leaves are not seen from afar */ vec2 a=vW.xy+vW.z*.7, b=vec2(vW.x-vW.y,vW.z*1.3); float k=1.-smoothstep(70.,260.,dist), g=1.-smoothstep(500.,1500.,dist);
    float n=vnoise(a*.9+vS*9.)*.55+vnoise(b*1.9)*.45, m=k>0.?vnoise(a*4.3)*.6+vnoise(a*11.)*.4:.5; alb*=mix(1.,.52+.96*n,.35+.65*g)*mix(1.,.5+m,k); alb*=.62+.48*vUp; /* the light of the sky comes from above, the inside of a crown is dark */
    N=normalize(N+(.35+.55*k)*g*vec3(vnoise(a*1.3)-.5,vnoise(b*1.5)-.5,vnoise(a*1.7+9.)-.3)); if(k>0.){ float rim=abs(dot(normalize(vN),normalize(uEye-vW))); if(rim<k*.42*(vnoise(b*6.1)*.6+vnoise(a*13.)*.4)) discard; }
    alb=mix(alb,vec3(.78,.81,.86),uCover.x*smoothstep(.25,.8,N.z+.4*(n-.5))*.8);
  }
  if(uOpacity<.99&&h12(floor(vW.xy*2.6)+floor(vW.z*2.6)*17.)>uOpacity*1.2) discard;
  float nl=max(dot(N,uSun)*.72+.28,0.), sh=mix(.30,1.,shadowAt(vW+uSun*3.+vec3(0.,0.,1.5),.0015));
  vec3 col=alb*(uSunCol*nl*sh*.3183+mix(uGround,uSky,N.z*.5+.5)*uFogK.z*.3183+uLit.z*vec3(1.,.90,.80)*(.32+.40*N.z)+vec3(1.,.87,.70)*uLit.y*(.10+.30*max(-N.z,0.))*exp(-vW.z/9.));
  col=mix(col,uFog,haze(dist)); gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;
// A bare tree: two pictures of its branches that cross, and one from above, so that thousands of fine twigs cost six triangles
export const BARE_VS = /* glsl */ `
attribute vec3 inst, size; attribute vec4 coat; varying vec3 vW; varying vec2 vUv; varying vec4 vCoat; varying float vA, vS;
uniform float uNearR, uGrow; uniform vec3 uEye;
${FORM}
void main(){
  float s=modelMatrix[2][2], a=inst.z*6.283, c=cos(a), q=sin(a); vec2 f=form(size.z); vec3 p=position, n=normal; float h=size.x, z0=h*f.y; bool flat_=normal.z>.5;
#ifndef HQ
  { vec2 e=uEye.xy-inst.xy-modelMatrix[3].xy; e/=max(length(e),.1); c=e.x; q=e.y; if(fract(inst.z*7.)>.5) p.y=-p.y; } // a phone: the picture from the side always faces the eye
#endif
  p.xy*=size.y*1.06; p.z=flat_?z0+(h-z0)*.42:p.z*h*1.02; p.xy=mat2(c,q,-q,c)*p.xy; n.xy=mat2(c,q,-q,c)*n.xy; vec3 o=vec3(inst.xy+modelMatrix[3].xy,0.); vW=o+p*s*uGrow; vUv=uv; vCoat=coat; vS=inst.z;
  vec3 V=normalize(uEye-vW); float d=abs(dot(n,V)); vA=(1.-smoothstep(.45,.95,coat.a))*(flat_?smoothstep(.15,.75,V.z):smoothstep(.10,.50,d)*(1.-.45*smoothstep(.6,.95,V.z)));
  /*hill:stand*/gl_Position=projectionMatrix*vec4(vW,1.); if(vA<.02||distance(o.xy,uEye.xy)<uNearR) gl_Position=vec4(2.,2.,2.,1.); // near the camera real branches are drawn instead
#ifndef HQ
  if(flat_==(uEye.z<.72*distance(o,uEye))) gl_Position=vec4(2.,2.,2.,1.);
#endif
}`;
export const BARE_FS = /* glsl */ `
varying vec3 vW; varying vec2 vUv; varying vec4 vCoat; varying float vA, vS; uniform sampler2D uTwigs; uniform float uOpacity; uniform vec4 uLit, uCover;
void main(){
  float t=texture2D(uTwigs,vUv).r, a=clamp(t*(1.-.45*smoothstep(60.,400.,distance(uEye,vW))),0.,.62)*vA*uOpacity; if(a<.02) discard; float dist=distance(uEye,vW);
  vec3 alb=mix(vec3(.060,.049,.040),vec3(.105,.090,.075),vS); alb=mix(alb,vec3(.74,.74,.74),uCover.x*.62); alb=mix(alb,alb*.6,uCover.y);
#ifdef HQ
  float sh=mix(.35,1.,shadowAt(vW+uSun*4.,.0015));
#else
  float sh=.85; // a phone: twigs do not ask whether a house stands before the sun
#endif
  vec3 col=alb*(uSunCol*(.34+.22*uSun.z)*sh*.3183+mix(uGround,uSky,.7)*uFogK.z*.3183+uLit.z*vec3(1.,.90,.80)*.45+vec3(1.,.87,.70)*uLit.y*.34*exp(-vW.z/8.));
  col=mix(col,uFog,haze(dist)); gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;
/** The bodies of the fleet, as they can be told apart from above: length, width, height, where the hood ends | where the cabin begins behind, how high its windows start, how much its roof is drawn in at the front and behind (src/walk/cars/table.js). */
export const BODIES = [[4.9, 1.86, 1.45, 0.98, -1.75, 0.94, 0.95, 0.62], [4.62, 1.86, 1.68, 1.1, -2.1, 1.04, 0.78, 0.36], [5.38, 2.05, 1.95, 1.3, -2.5, 1.18, 0.66, 0.3], [5.9, 2, 2.52, 1.95, -2.9, 1.3, 0.75, 0.1], [5.92, 2.06, 1.95, 1.15, -0.75, 1.15, 0.7, 0.2], [3.85, 1.72, 1.42, 0.85, -1.75, 0.9, 0.7, 0.4], [4.6, 1.86, 1.7, 1.1, -2.1, 1.04, 0.78, 0.36], [5.03, 2.0, 1.76, 1.15, -2.2, 1.08, 0.75, 0.35]];
/** Every shade that a car of the walk mode can have (SHADES in src/walk/cars/paint.js): grey, black, white, blue, red, green, brown, the loud ones; then white, black, the yellow of the taxis, the green of the others. scripts/21_map_kerbs.mjs writes their numbers into the file. */
export const PAINT = [0xb2b6b8, 0x9a9fa3, 0x84898d, 0x6b7074, 0x55595e, 0x3a3e43, 0x26292e, 0x15161a, 0xe3e4e3, 0xd4d6d6, 0x11203f, 0x1c3154, 0x16294a, 0x233c59, 0x5a7288, 0x7c1a1c, 0x55141a, 0x8f1216, 0x2c3b34, 0x3d4a4c, 0x3b4a30, 0x6a5e4f, 0x7d7362, 0x3f2f26, 0xb8501a, 0xd2ab1c, 0x2f8a3c, 0x3d2450, 0xdcdcd9, 0x0b0c0d, 0xf5ad05, 0x7fb539];
/** What light does to a car, near and far: it asks for alb, N, R, fres, dist, top (it looks up) and gl (glass). */
const CAR_LIGHT = /* glsl */ `float nl=max(dot(N,uSun),0.), sh=nl>0.?shadowAt(vW+N*.4,.0008):0.; vec3 sky=mix(uFog,uSky,smoothstep(0.,.6,R.z));
  vec3 L=uSunCol*nl*sh*.3183+mix(uGround,uSky,N.z*.5+.5)*uFogK.z*.3183+uLit.z*vec3(1.,.90,.80)*(.55+.45*N.z)+vec3(1.,.87,.70)*uLit.y*(top?.40:.18);
  vec3 col=alb*L+sky*(gl>.5?.22+.6*fres:(top?.07:.05)+.35*fres)*(R.z>0.?1.:.25)+vec3(1.,.87,.70)*uLit.y*(top?.035:.012); col+=uSunCol*sh*pow(max(dot(R,uSun),0.),60.)*.5*(1.-uCover.x);
  col=mix(col,uFog,haze(dist)); gl_FragColor=vec4(col*uOpacity,1.);
  #include <colorspace_fragment>
`;
export const CAR_VS = /* glsl */ `
attribute vec4 inst; attribute float part; uniform vec4 uBody[16]; uniform vec3 uPaint[32]; uniform vec3 uCarNear; varying vec3 vW, vN, vP; varying float vPart; flat varying vec3 vC; flat varying vec4 vB;
void main(){
  float k=mod(inst.w,8.), c=cos(inst.z), q=sin(inst.z); vec4 A=uBody[int(k+.5)*2], B=uBody[int(k+.5)*2+1]; vC=uPaint[int(floor(inst.w/8.)+.5)]; vB=vec4(A.xyz,k); vPart=part; vec3 p=position; float sill=B.y;
  if(part<.5) p=vec3(p.x*A.x,p.y*A.y,mix(.20,sill,p.z)); else { float up=p.z, x=p.x>0.?mix(A.w,A.w-B.z,up):mix(B.x,B.x+B.w,up); p=vec3(x,p.y*(A.y-.10-.30*up),mix(sill-.01,A.z,up)); }
  vP=p; mat2 R=mat2(c,q,-q,c); vec3 o=vec3(inst.xy+modelMatrix[3].xy,0.); vW=o+vec3(R*p.xy,p.z*modelMatrix[2][2]); vN=normal; vN.xy=R*vN.xy;
  /*hill:tilt o*/gl_Position=projectionMatrix*vec4(vW,1.); if(modelMatrix[2][2]<.01||distance(o.xy,uCarNear.xy)<uCarNear.z) gl_Position=vec4(2.,2.,2.,1.); // closer by the cars have wheels and lamps: parked.js
}`;
export const CAR_FS = /* glsl */ `
varying vec3 vW, vN, vP; varying float vPart; flat varying vec3 vC; flat varying vec4 vB; uniform vec4 uLit, uCover; uniform float uOpacity;
void main(){
  float dist=distance(uEye,vW); vec3 V=(uEye-vW)/dist, N=normalize(vN); bool top=N.z>.5; vec3 alb=vC, R=reflect(-V,N); float fres=pow(1.-max(dot(N,V),0.),4.), gl=0.;
  if(vPart>.5&&!top){ gl=1.; alb=vec3(.02,.024,.028); } else if(vPart<.5&&!top&&vP.z<.42) alb*=.25; if(vB.w==3.&&vPart>.5&&!top&&vP.x<vB.x*.12){ gl=0.; alb=vC; }
  if(vPart<.5&&!top&&vP.z>.55&&vP.z<.82){ float e=abs(vP.y)/vB.y; if(abs(vP.x)>vB.x*.495&&e>.27) alb=vP.x>0.?vec3(.62,.63,.62):vec3(.26,.012,.012); }
  if(top) alb=mix(alb,vec3(.80,.83,.88),uCover.x*.95);
${CAR_LIGHT}}`;
// The light of the lamps: a pool on the ground, and the lamp itself as one sees it from far off. inst.z: 0 a side street, 1 a wide one, 2 a park; behind the point: how many others stand around it
export const GLOW_VS = /* glsl */ `
attribute vec3 inst; varying vec2 q; varying vec3 vC; varying float vA; uniform float uGrowL; uniform vec4 uLit; uniform vec3 uEye;
void main(){
  q=position.xy; float k=inst.z, crowd=k<2.5?fract(k+.01)-.01:0., park=step(1.5,k), wide=step(.5,k)*(1.-park); vec3 o=vec3(inst.xy+modelMatrix[3].xy,0.); vC=mix(mix(vec3(1.,.87,.70),vec3(1.,.93,.82),wide),vec3(1.,.85,.66),park);
#ifdef POOL
  float r=mix(mix(20.,23.,wide),12.,park)*(position.z>.5?.45:1.); vA=uLit.y*mix(mix(.58,.52,wide),.46,park)*(position.z>.5?1.2:1.); // they run into each other along the street, as on foot // two rounds, one in the other: as much again falls right below the lamp, where snow and road are bright
#ifndef HQ
  r*=.50; vA*=1.55; // a phone: one round only, and the pools do not lie on top of each other
#endif
  vA/=1.+5.*crowd; // where many stand around a crossing each gives less, or it burns out: thin() below
  if(k>2.5){ float c=k-4.; r=42.; vA=uLit.y*.85; vC=vec3(floor(c/1024.),mod(floor(c/32.),32.),mod(c,32.))/31.; } // a wall of screens, in its own colour: screens.js
  vec3 p=o+vec3(position.xy*r,.12);
  /*hill:drape*/gl_Position=projectionMatrix*vec4(p,1.);
#else
  vec3 p=o+vec3(0.,0.,mix(mix(8.2,9.4,wide),4.2,park)*uGrowL); float d=distance(p,uEye); vec3 V=(uEye-p)/d, x=normalize(cross(vec3(0.,0.,1.),V)), y=cross(V,x); float r=max(.55,d*.0021); vA=uLit.x*min(1.,900./d+.18); p+=(x*position.x+y*position.y)*r;
  /*hill:stand*/gl_Position=projectionMatrix*vec4(p,1.);
#endif
  if(vA<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
export const GLOW_FS = /* glsl */ `varying vec2 q; varying vec3 vC; varying float vA; void main(){ float r=length(q); if(r>1.) discard;
#ifdef POOL
  float k=(1.-r*r); k*=k; gl_FragColor=vec4(vC*k*vA,1.);
#else
  float k=smoothstep(.42,.12,r)+.30*(1.-r)*(1.-r); gl_FragColor=vec4(mix(vC,vec3(1.,.93,.82),smoothstep(.4,.1,r))*k*vA,1.);
#endif
}`;
export const POST_VS = /* glsl */ `attribute vec3 inst; attribute float part; varying vec3 vN; varying float vZ; uniform float uGrowL; uniform vec3 uEye; varying vec3 vW;
void main(){ float k=inst.z, park=step(1.5,k), wide=step(.5,k)*(1.-park), h=mix(mix(8.2,9.4,wide),4.2,park); vec3 o=vec3(inst.xy+modelMatrix[3].xy,0.), p=position; float d=distance(o,uEye), w=max(.09,d*.00055); p.xy*=w; p.z*=h*uGrowL; vN=normal; vZ=position.z; vW=o+p; /*hill:stand*/gl_Position=projectionMatrix*vec4(vW,1.); }`;
export const POST_FS = /* glsl */ `varying vec3 vN, vW; varying float vZ; uniform vec4 uLit; void main(){ float dist=distance(uEye,vW); vec3 col=vec3(.10,.105,.10)*(uSunCol*max(dot(vN,uSun),0.)*.3183+mix(uGround,uSky,.5)*uFogK.z*.3183+uLit.y*vec3(1.,.87,.70)*.25); gl_FragColor=vec4(mix(col,uFog,haze(dist)),1.);
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------- shapes
/** Two pictures side by side: a bare crown from the side (with its trunk) and from above. White on black; the red of it is how much wood there is. */
export function twigTexture() {
  const N = 256, c = document.createElement('canvas'); c.width = N * 2; c.height = N; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N * 2, N); g.strokeStyle = '#fff'; g.lineCap = 'round'; let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const inside = (x, y, top, m) => (top ? Math.hypot(x - N * 1.5, y - N / 2) < N * 0.47 * m : ((x - N / 2) / (N * 0.47 * m)) ** 2 + ((y - N * 0.40) / (N * 0.385 * m)) ** 2 < 1); // m: every twig ends somewhere else, so that a crown has no edge
  const grow = (x, y, a, len, w, lv, top) => { const n = 4, m = 0.66 + 0.36 * R(); let px = x, py = y; for (let i = 0; i < n; i++) { a += (R() - 0.5) * 0.34; const qx = px + (Math.cos(a) * len) / n, qy = py + (Math.sin(a) * len) / n; if (lv > 0 && !inside(qx, qy, top, m)) return; g.globalAlpha = lv > 3 ? 0.3 : lv > 2 ? 0.5 : 0.95; g.lineWidth = Math.max(0.55, w * (lv ? 0.65 : 1) * (1 - (0.4 * i) / n)); g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); px = qx; py = qy; if (lv < 5 && (i > 0 || lv > 0)) { const m = lv < 2 ? 2 : 1; for (let k = 0; k < m; k++) grow(px, py, a + (R() < 0.5 ? -1 : 1) * (0.45 + 0.55 * R()), len * (0.56 + 0.22 * R()), w * 0.56, lv + 1, top); } } if (lv < 5) grow(px, py, a, len * 0.6, w * 0.6, lv + 1, top); };
  grow(N / 2, N, -Math.PI / 2, N * 0.46, 6.5, 0, false); for (let i = 0; i < 6; i++) grow(N / 2, N * 0.70 - i * 4, -Math.PI / 2 + (i % 2 ? 1 : -1) * (0.55 + 0.12 * i), N * 0.34, 3.4, 1, false); for (let i = 0; i < 9; i++) grow(N * 1.5, N / 2, (i / 9) * 6.283 + R() * 0.4, N * 0.27, 3, 1, true);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
const geo = (P, idx, more = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); for (const k in more) g.setAttribute(k, new THREE.Float32BufferAttribute(more[k], k === 'uv' ? 2 : k === 'part' ? 1 : 3)); g.setIndex(idx); return g; };
/** The cars near the viewer (parked.js): bodies with wheels, windows and lamps in the same paint and the same light as the boxes farther off. TRIM: everything that is not painted. */
export const CARN_VS = /* glsl */ `
varying vec3 vW, vN, vC; varying float vGl;
void main(){
#ifdef USE_INSTANCING
  mat4 I=instanceMatrix;
#else
  mat4 I=mat4(1.);
#endif
  vec4 p=modelMatrix*I*vec4(position,1.); mat3 m=mat3(I); vW=p.xyz; vN=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))); vec3 o=(modelMatrix*I[3]).xyz; vC=vec3(.3); vGl=0.;
#ifdef TRIM
  vC=color; vGl=step(.025,color.b)*step(color.r,.02);
#else
#ifdef USE_INSTANCING_COLOR
  vC=instanceColor;
#endif
#endif
  /*hill:tilt o*/gl_Position=projectionMatrix*vec4(vW,1.);
}`;
export const CARN_FS = /* glsl */ `
varying vec3 vW, vN, vC; varying float vGl; uniform vec4 uLit, uCover; uniform float uOpacity;
void main(){
  float dist=distance(uEye,vW), gl=step(.5,vGl); vec3 V=(uEye-vW)/dist, N=normalize(vN); if(dot(N,V)<0.) N=-N; bool top=N.z>.5; vec3 alb=vC, R=reflect(-V,N); float fres=pow(1.-max(dot(N,V),0.),4.);
  if(top) alb=mix(alb,vec3(.80,.83,.88),uCover.x*(gl>.5?.6:.95));
  ${CAR_LIGHT}}`;
/** Writes behind the point of every lamp how much light falls on its place from the others: their pools lie on top of each other, and where six stood around a crossing the ground was white. L: x, y, kind, ... */
export function thin(L) {
  const n = L.length / 3, R = 24, at = new Map(), key = (x, y) => Math.floor(x / R) * 4096 + Math.floor(y / R); for (let i = 0; i < n; i++) { const k = key(L[i * 3], L[i * 3 + 1]); if (!at.has(k)) at.set(k, []); at.get(k).push(i); } const sum = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = L[i * 3], y = L[i * 3 + 1]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of at.get(key(x + a * R, y + b * R)) || []) { if (j === i) continue; const d = ((L[j * 3] - x) ** 2 + (L[j * 3 + 1] - y) ** 2) / (R * R); if (d < 1) sum[i] += 1 - d; } }
  for (let i = 0; i < n; i++) L[i * 3 + 2] = Math.floor(L[i * 3 + 2]) + Math.min(0.44, sum[i] * 0.11); return L;
}
/** A crown on a trunk, around the origin one metre wide and high. detail 1: 80 faces, 0: 20, -1: 8 and no trunk. */
export function treeGeometry(detail) {
  const P = [], N = [], part = [], idx = [], src = detail < 0 ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, detail), A = src.attributes.position, seen = new Map(), add = (x, y, z, nx, ny, nz, p) => { P.push(x, y, z); N.push(nx, ny, nz); part.push(p); return part.length - 1; };
  for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let v = seen.get(k); if (v === undefined) { const r = detail < 0 ? 1.12 : 1 + 0.13 * Math.sin(x * 7 + z * 5) * Math.cos(y * 6 - z * 3); v = add(x * r, y * r, z, x, y, z, 1); seen.set(k, v); } idx.push(v); }
  if (detail >= 0) for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, b = a + Math.PI / 2, c = [Math.cos(a), Math.sin(a)], d = [Math.cos(b), Math.sin(b)], i = add(c[0], c[1], 0, c[0], c[1], 0, 0); add(d[0], d[1], 0, d[0], d[1], 0, 0); add(d[0] * 0.7, d[1] * 0.7, 1, d[0], d[1], 0, 0); add(c[0] * 0.7, c[1] * 0.7, 1, c[0], c[1], 0, 0); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  return geo(P, idx, { normal: N, part });
}
export function bareGeometry() { return geo([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1, 0, -1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11], { normal: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 0, 0.5, 0, 0.5, 1, 0, 1, 0, 0, 0.5, 0, 0.5, 1, 0, 1, 0.5, 0, 1, 0, 1, 1, 0.5, 1] }); }
/** A car of 18 faces: the lower body (part 0) and what is over the windows' sill (part 1), without the bottom. */
export function carGeometry() {
  const P = [], N = [], part = [], idx = []; for (const p of [0, 1]) for (const [a, b, c, d, n] of [[[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, -0.5, 1], [-0.5, -0.5, 1], [0, -1, 0]], [[0.5, -0.5, 0], [0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, -0.5, 1], [1, 0, 0]], [[0.5, 0.5, 0], [-0.5, 0.5, 0], [-0.5, 0.5, 1], [0.5, 0.5, 1], [0, 1, 0]], [[-0.5, 0.5, 0], [-0.5, -0.5, 0], [-0.5, -0.5, 1], [-0.5, 0.5, 1], [-1, 0, 0]], [[-0.5, -0.5, 1], [0.5, -0.5, 1], [0.5, 0.5, 1], [-0.5, 0.5, 1], [0, 0, 1]]]) { const i = part.length, m = p && !n[2] ? [n[0] * 0.86, n[1] * 0.9, 0.42] : n; for (const v of [a, b, c, d]) { P.push(...v); N.push(...m); part.push(p); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  return geo(P, idx, { normal: N, part });
}

// ---------------------------------------------------------------- one herd per tile and kind
export function createKerbs({ U, defines, group, shadowScene, add, hq }) {
  const near = hq ? 1 : 0.45, own = { uTwigs: { value: null }, uGrowL: { value: 1 }, uCarNear: { value: new THREE.Vector3(1e9, 0, 0) }, uBody: { value: BODIES.flatMap((b) => [new THREE.Vector4(...b.slice(0, 4)), new THREE.Vector4(...b.slice(4))]) }, uPaint: { value: PAINT.map((c) => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); }) } }, uniforms = { ...U, ...own }, D2 = THREE.DoubleSide; if (typeof document !== 'undefined') own.uTwigs.value = twigTexture();
  const M = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, defines: { ...defines, ...(o.defines || {}) }, vertexShader, fragmentShader, ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'defines')) });
  const mat = {
    tree: M(TREE_VS, COMMON + TREE_FS), bare: M(BARE_VS, COMMON + BARE_FS, { transparent: true, depthWrite: false, side: D2 }),
    shade: M(TREE_VS, TREE_DEPTH_FS, { side: D2, colorWrite: false }), car: M(CAR_VS, COMMON + CAR_FS), near: M(CARN_VS, COMMON + CARN_FS, { side: D2 }), trim: M(CARN_VS, COMMON + CARN_FS, { side: D2, vertexColors: true, defines: { TRIM: 1 } }),
    pool: M(GLOW_VS, GLOW_FS, { defines: { POOL: 1 }, side: D2, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), // the light falls on what is there: asphalt, stripes, grass
    lamp: M(GLOW_VS, GLOW_FS, { transparent: true, side: D2, depthWrite: false, blending: THREE.AdditiveBlending }), post: M(POST_VS, COMMON + POST_FS, { side: D2 }),
  };
  const quad = geo([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]), post = geo([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1, 0, -1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1], [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7], { normal: [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0] });
  const G = { fine: treeGeometry(hq ? 1 : 0), mid: treeGeometry(0), speck: treeGeometry(-1), bare: bareGeometry(), flat: bareGeometry(), car: carGeometry(), quad, post, pool: geo([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]) }, rounds = hq ? G.pool : G.quad; // a phone paints one round below each lamp, a little brighter

  G.flat.setIndex([4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]); // a phone: one picture from the side and one from above, of which only one is drawn
  const herd = (src, inst, count, material, parent, order) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(src.index); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); for (const k in inst) g.setAttribute(k, inst[k]); g.instanceCount = count; return add(new THREE.Mesh(g, material), parent, order); };
  const wear = (m, t, s) => { const e = m.matrix.elements; e[0] = e[5] = 1; e[10] = s; e[12] = t.cx; e[13] = t.cy; m.matrixWorldNeedsUpdate = true; };
  const free = (L, keep) => { for (const m of L) { for (const k in keep.attributes) m.geometry.deleteAttribute(k); m.geometry.setIndex(null); m.geometry.dispose(); m.removeFromParent(); } };
  const api = {
    mat, U: own,
    /** Makes the herds of a tile from what the worker has sent. */
    fill(t) {
      if (t.trees) { const n = t.trees.length / 6, b = new THREE.InstancedInterleavedBuffer(t.trees, 6), a = { inst: new THREE.InterleavedBufferAttribute(b, 3, 0), size: new THREE.InterleavedBufferAttribute(b, 3, 3), coat: new THREE.InstancedBufferAttribute(t.coat, 4, true) }; t.tm = [herd(G.fine, a, n, mat.tree, group, 5), herd(G.mid, a, n, mat.tree, group, 5), herd(G.speck, a, n, mat.tree, group, 5), herd(hq ? G.bare : G.flat, a, n, mat.bare, group, 12)]; if (hq) t.tm.push(herd(G.mid, a, n, mat.shade, shadowScene, 0)); for (const m of t.tm) wear(m, t, 0); api.leaves(t); }
      if (t.lamps) { const n = t.lamps.length / 3, inst = new THREE.InstancedBufferAttribute(thin(t.lamps), 3); t.lm = [herd(rounds, { inst }, n, mat.pool, group, -990), herd(G.quad, { inst }, n, mat.lamp, group, 14), herd(G.post, { inst }, n, mat.post, group, 5)]; for (const m of t.lm) wear(m, t, 1); }
      if (t.cars) { const n = t.cars.length / 4, inst = new THREE.InstancedBufferAttribute(t.cars, 4); t.cm = herd(G.car, { inst }, n, mat.car, group, 5); wear(t.cm, t, 1); }
    },
    /** What the coats of a tile say as a whole: is there a bare tree, is there one with leaves. */
    leaves(t) {
      const C = t.coat, T = t.trees, n = C.length / 4; let bare = false, k = 0; for (let i = 0; i < n; i++) { if (C[i * 4 + 3] < 240) bare = true; if (C[i * 4 + 3] <= 41) continue; // those with leaves to the front: only they need a crown (a few last leaves are not seen from above; the same limit stands in TREE_VS)
        if (i !== k) { for (let q = 0; q < 6; q++) { const v = T[k * 6 + q]; T[k * 6 + q] = T[i * 6 + q]; T[i * 6 + q] = v; } for (let q = 0; q < 4; q++) { const v = C[k * 4 + q]; C[k * 4 + q] = C[i * 4 + q]; C[i * 4 + q] = v; } } k++; }
      t.bare = bare; t.full = k > 0; t.crowns = k; const a = t.tm[0].geometry.attributes; a.coat.needsUpdate = a.inst.data.needsUpdate = true; for (const m of t.tm) if (m !== t.tm[3]) m.geometry.instanceCount = k;
    },
    /** Another day: new coats from the worker. */
    dress(t, coat) { t.coat.set(coat); api.leaves(t); },
    /** s: how high the trees have grown out of the ground, seen: is the tile in the picture, d: metres to it, cast: does it throw shadows. */
    trees(t, s, seen, d, cast) { if (!t.tm) return; if (t.stood !== s) { t.stood = s; for (const m of t.tm) wear(m, t, s); } const v = seen && s > 0; t.level = d < (t.level === 0 ? 700 : 580) * near ? 0 : d < (t.level < 2 ? 1700 : 1450) * near ? 1 : 2; const all = d < (hq ? 420 : 160); /* a bare tree has a round trunk only near by, farther off its picture has one */ t.tm[0].geometry.instanceCount = all ? t.coat.length / 4 : t.crowns; for (let k = 0; k < 3; k++) t.tm[k].visible = v && k === t.level && (t.full || (k < 1 && all)); t.tm[3].visible = v && t.bare && (hq || d < 1400); if (t.tm[4]) t.tm[4].visible = s > 0 && cast && t.full; },
    street(t, seen, d, lit, cars, posts) { if (t.lm) { t.lm[0].visible = t.lm[1].visible = seen && lit && (hq || d < 1300); t.lm[2].visible = seen && posts && d < (hq ? 900 : 450); } if (t.cm) t.cm.visible = seen && cars; },
    drop(t) { if (t.tm) { free(t.tm.slice(0, 1), G.fine); free([t.tm[1], ...t.tm.slice(4)], G.mid); free([t.tm[2]], G.speck); free([t.tm[3]], hq ? G.bare : G.flat); } if (t.lm) { free([t.lm[0]], rounds); free([t.lm[1]], G.quad); free([t.lm[2]], G.post); } if (t.cm) free([t.cm], G.car); t.tm = t.lm = t.cm = t.trees = t.coat = t.lamps = t.cars = null; },
    dispose() { for (const m of Object.values(mat)) m.dispose(); for (const g of Object.values(G)) g.dispose(); own.uTwigs.value?.dispose(); },
  };
  return api;
}
