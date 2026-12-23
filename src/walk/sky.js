// Sky, sun, clouds and the light they give, from the real position of the sun and the weather.
import * as THREE from 'three';

// sun height in degrees -> colours: straight up, at the horizon, around the sun, sunlight, sunlight strength, ambient strength
const K = [
  [-14, [0.0045, 0.0070, 0.0180], [0.0340, 0.0310, 0.0400], [0.00, 0.00, 0.00], [0.55, 0.66, 1.00], 0.10, 0.34],
  [-7, [0.0100, 0.0180, 0.0500], [0.0900, 0.0700, 0.0850], [0.10, 0.04, 0.02], [0.60, 0.68, 1.00], 0.10, 0.42],
  [-3, [0.0300, 0.0600, 0.1700], [0.3400, 0.2100, 0.1900], [0.55, 0.20, 0.07], [1.00, 0.52, 0.28], 0.05, 0.55],
  [1, [0.0700, 0.1400, 0.3400], [0.6400, 0.4000, 0.2900], [1.10, 0.46, 0.14], [1.00, 0.50, 0.24], 1.10, 0.72],
  [6, [0.1000, 0.2200, 0.5000], [0.7200, 0.5800, 0.4700], [0.80, 0.44, 0.20], [1.00, 0.68, 0.42], 2.90, 0.90],
  [15, [0.1050, 0.2500, 0.5900], [0.6000, 0.6700, 0.7600], [0.42, 0.33, 0.24], [1.00, 0.84, 0.66], 3.90, 1.05],
  [35, [0.0900, 0.2300, 0.5800], [0.5200, 0.6700, 0.8600], [0.26, 0.24, 0.20], [1.00, 0.93, 0.84], 4.50, 1.15],
  [75, [0.0750, 0.2000, 0.5400], [0.4800, 0.6500, 0.8800], [0.20, 0.19, 0.17], [1.00, 0.96, 0.90], 4.80, 1.25],
];
const V = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
/** The light of this moment. `cloud` 0..1 greys the sky and softens the sun. */
export function skyLight(alt, cloud) {
  let i = 0; while (i < K.length - 2 && K[i + 1][0] < alt) i++; const f = Math.max(0, Math.min(1, (alt - K[i][0]) / (K[i + 1][0] - K[i][0]))), a = K[i], b = K[i + 1];
  const s = { zen: V(a[1], b[1], f), hor: V(a[2], b[2], f), glow: V(a[3], b[3], f), sun: V(a[4], b[4], f), power: a[5] + (b[5] - a[5]) * f, amb: a[6] + (b[6] - a[6]) * f, night: Math.max(0, Math.min(1, (0 - alt) / 7)) };
  const g = lum(V(s.zen, s.hor, 0.6)) * 0.92, k = Math.min(1, cloud * 1.05) ** 1.6; s.zen = V(s.zen, [g * 0.86, g * 0.92, g], k * 0.92); s.hor = V(s.hor, [g * 1.12, g * 1.13, g * 1.15], k * 0.85); s.glow = s.glow.map((v) => v * (1 - k * 0.9)); s.power *= 1 - 0.965 * k; s.amb *= 1 + 0.12 * k; return s;
}
const FS = /* glsl */ `
varying vec3 vD; uniform vec3 uZen,uHor,uGlow,uSunC,uSunD; uniform vec4 uC; uniform float uT, uStar, uDisc; // uC: cloud share, night, -, -
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<OCT;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
void main(){
  vec3 d=normalize(vD); float h=max(d.z,0.), mu=max(dot(d,uSunD),0.);
  vec3 c=mix(uHor,uZen,1.-pow(1.-h,3.2)); c+=uGlow*(pow(mu,5.)*.55*exp(-h*3.)+pow(mu,48.)*.35); c+=uSunC*(pow(mu,900.)*.35+pow(mu,160.)*.05);
  if(uDisc>0.){ float ang=acos(clamp(dot(d,uSunD),-1.,1.)); if(uC.y<.5) c+=uSunC*uDisc*(1.-smoothstep(.0047,.0062,ang)); else { float m=1.-smoothstep(.0085,.0092,ang); vec2 q=d.xy/.0092; c=mix(c,vec3(.82,.84,.88)*(.55+.45*vn(q*2.6+4.))*uDisc*.035,m); } }
  if(uStar>0.&&h>.04){ vec3 q=d*170.; vec3 i=floor(q); float r=h2(i.xy+i.z*37.); if(r>.9955){ vec3 f=fract(q)-.5; c+=vec3(.8,.88,1.)*uStar*smoothstep(.16,.0,length(f))*(r-.9955)*90.*smoothstep(.04,.4,h); } }
  if(d.z>.015){ // clouds on a flat layer, lit from the side of the sun
    vec2 p=d.xy/(d.z+.09)*1.15+vec2(uT*.0035,uT*.0012); float n=fbm(p*1.05), cov=mix(.68,.20,uC.x), a=smoothstep(cov,cov+.26,n)*smoothstep(.015,.14,d.z); 
    if(a>.001){ vec2 sd=normalize(uSunD.xy+1e-4)*.16; float th=smoothstep(cov,cov+.5,n), n2=fbm(p*1.05+sd); float lit=clamp((n-n2)*2.6+.62,0.,1.); vec3 shade=mix(uHor,uZen,.42)*mix(1.15,.55,th), bright=uSunC*.21*mix(1.,.25,uC.x)+mix(uHor,vec3(dot(uHor,vec3(.33))),.4)*1.12; vec3 k=mix(shade,bright,lit*(1.-.55*th)+.08); k+=uSunC*pow(mu,10.)*.16*(1.-th)*(1.-uC.x); c=mix(c,k,a*mix(.86,1.,uC.x)); } }
  if(d.z<0.) c=mix(uHor,uHor*vec3(.34,.33,.32),smoothstep(0.,-.16,d.z));
  gl_FragColor=vec4(c,1.);
}`;
export function createSky(low) {
  const U = { uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Vector3() }, uSunD: { value: new THREE.Vector3(0, 0, 1) }, uC: { value: new THREE.Vector4() }, uT: { value: 0 }, uStar: { value: 0 }, uDisc: { value: 60 } };
  const vs = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z*=.999999; }';
  const mat = (o, u) => new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, defines: { OCT: o }, vertexShader: vs, fragmentShader: FS, side: THREE.BackSide, depthWrite: false, toneMapped: false });
  const geo = new THREE.SphereGeometry(1, 48, 24).rotateX(Math.PI / 2), dome = new THREE.Mesh(geo, mat(low ? 4 : 5)); dome.frustumCulled = false; dome.renderOrder = 50;
  const probe = new THREE.Scene(), pm = mat(3, { uDisc: { value: 0 } }); const pd = new THREE.Mesh(geo, pm); pd.frustumCulled = false; probe.add(pd);
  return { dome, probe, U, set(s, dir, cloud) { U.uZen.value.set(...s.zen); U.uHor.value.set(...s.hor); U.uGlow.value.set(...s.glow); const p = Math.max(s.power, 0.3) * 0.3; U.uSunC.value.set(...s.sun).multiplyScalar(p); U.uSunD.value.copy(dir); U.uC.value.set(cloud, s.night, 0, 0); U.uStar.value = Math.max(0, s.night - 0.5) * 2 * (1 - cloud); U.uDisc.value = s.night > 0.5 ? 40 : 55 * (1 - cloud * 0.9); } };
}
