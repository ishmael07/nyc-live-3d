// Sky, sun, moon, stars and clouds as one ball around the eye. Colours come from the table in gfx/atmo.js, which also lights the streets.
import * as THREE from 'three';
import { GLSL_SKY } from './gfx/atmo.js';
import { W, OUT2 } from './shade.js';

const FS = /* glsl */ `varying vec3 vD; uniform sampler2D tSky; uniform vec3 uSunV, uSunE; uniform vec4 uC; uniform float uT; // uC: clouds, night, star light, moon instead of sun
${GLSL_SKY}
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<OCT;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
void main(){
  #ifdef TWO
    gB=vec4(.5,.5,1.,0.);
  #endif
  vec3 d=normalize(vD), c=skyAt(d); c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.2),0.); float mu=dot(d,uSunV), cl=0.;
  #ifdef DISC
  if(uC.z>0.&&d.z>.04){ vec3 q=d*170., i=floor(q); float r=h2(i.xy+i.z*37.); if(r>.9955) c+=vec3(.8,.88,1.)*uC.z*smoothstep(.16,.0,length(fract(q)-.5))*(r-.9955)*22.*smoothstep(.04,.4,d.z); }
  #endif
  if(d.z>.01){ // clouds on a flat layer, lit from the side of the sun
    vec2 p=d.xy/(d.z+.09)*1.15+vec2(uT*.0035,uT*.0012); float n=fbm(p*1.05), cov=mix(.68,.20,uC.x), a=smoothstep(cov,cov+.26,n)*smoothstep(.01,.14,d.z);
    if(a>.001){ vec2 sd=normalize(uSunV.xy+1e-4)*.16; float th=smoothstep(cov,cov+.5,n), li=clamp((n-fbm(p*1.05+sd))*2.6+.62,0.,1.); vec3 am=skyAt(vec3(0.,0.,1.))*1.1+.35*skyAt(vec3(d.xy,.12)); vec3 k=am*mix(1.25,.72,th)+uSunE*.15*li*(1.-.55*th)*mix(1.,.2,uC.x)+uSunE*pow(max(mu,0.),12.)*.08*(1.-th); cl=a*mix(.9,1.,uC.x); c=mix(c,k,cl); } }
  #ifdef DISC
  if(uC.w<.5&&mu>.98) c+=uSunE*(50.*smoothstep(.999962,.999975,mu)+.6*exp((mu-1.)*9000.)+.12*exp((mu-1.)*700.))*(1.-cl)*(1.-.95*uC.x); // the sun itself and the glow close around it
  else if(mu>.9997){ vec2 q=d.xy/.0092; c=mix(c,vec3(.82,.84,.88)*(.55+.45*vn(q*2.6+4.))*1.1,smoothstep(.999955,.99997,mu)*(1.-cl*.8)); } // the moon
  #endif
  gl_FragColor=vec4(c,1.);
}`;
export function createSky(low) {
  const U = { tSky: { value: null }, uSunV: W.uSunV, uSunE: W.uSunE, uC: { value: new THREE.Vector4() }, uT: { value: 0 } };
  const vs = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z*=.9999999; }';
  const mat = (defines, two) => new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: vs, fragmentShader: (two ? OUT2 : '') + FS, side: THREE.BackSide, depthWrite: false, toneMapped: false });
  const geo = new THREE.SphereGeometry(1, 48, 24).rotateX(Math.PI / 2), dome = new THREE.Mesh(geo, mat({ OCT: low ? 4 : 5, DISC: 1 }, true)); dome.frustumCulled = false; dome.renderOrder = 50;
  const probe = new THREE.Scene(), pd = new THREE.Mesh(geo, mat({ OCT: 3 }, false)); pd.frustumCulled = false; probe.add(pd);
  return { dome, probe, U,
    /** T: what skyOf() gives. */
    set(T, cloud) { const half = new Uint16Array(T.data.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(T.data[i]); let t = U.tSky.value; if (!t) { t = U.tSky.value = new THREE.DataTexture(half, T.w, T.h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; } else t.image.data = half; t.needsUpdate = true; U.uC.value.set(cloud, T.night, Math.max(0, T.night - 0.5) * 2 * (1 - cloud), T.night > 0.02 ? 1 : 0); },
    dispose() { U.tSky.value?.dispose(); U.tSky.value = null; } };
}
