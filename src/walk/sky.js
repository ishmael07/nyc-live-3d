// Sky, sun, moon, stars and clouds as one ball around the eye. Colours come from the table in gfx/atmo.js, which also lights the streets; the clouds from gfx/clouds.js.
import * as THREE from 'three';
import { GLSL_SKY } from './gfx/atmo.js';
import { GLSL_CLOUDS, createClouds } from './gfx/clouds.js';
import { W, OUT2 } from './shade.js';

const FS = /* glsl */ `varying vec3 vD; uniform sampler2D tSky; uniform vec3 uSunV, uSunE; uniform vec4 uC; uniform float uLive; // uC: clouds, night, star light, moon instead of sun; uLive: how much livelier than the table: a photo of a blue sky is, one of a sunset is colourful enough
${GLSL_SKY}
${GLSL_CLOUDS}
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){
  #ifdef TWO
    gB=vec4(.5,.5,1.,0.);
  #endif
  vec3 d=normalize(vD), c=skyAt(d); c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,uLive),0.); float mu=dot(d,uSunV); c=cloudy(d,c);
  #ifdef DISC
  if(uC.z>0.&&d.z>.04){ vec3 q=d*170., i=floor(q); float r=h2(i.xy+i.z*37.); if(r>.9955) c+=vec3(.8,.88,1.)*uC.z*gThru*smoothstep(.16,.0,length(fract(q)-.5))*(r-.9955)*22.*smoothstep(.04,.4,d.z); }
  if(uC.w<.5&&mu>.98) c+=uSunE*(50.*smoothstep(.999962,.999975,mu)+.6*exp((mu-1.)*9000.)+.12*exp((mu-1.)*700.))*gThru; // the sun itself and the glow close around it
  else if(mu>.9997){ vec2 q=d.xy/.0092; c=mix(c,vec3(.82,.84,.88)*(.55+.45*vn(q*2.6+4.))*1.1,smoothstep(.999955,.99997,mu)*(.2+.8*gThru)); } // the moon
  #endif
  gl_FragColor=vec4(c,1.);
}`;
// The finished sky with its clouds as one picture (the upper half folded into a square), for whoever mirrors it: one look instead of six.
const SEEN = /* glsl */ `varying vec2 vUv; uniform sampler2D tSky; uniform vec3 uSunV, uSunE; uniform float uLive;
${GLSL_SKY}
${GLSL_CLOUDS}
void main(){ vec2 u=vUv*2.-1., q=vec2(u.x+u.y,u.x-u.y)*.5; vec3 d=normalize(vec3(q,1.-abs(q.x)-abs(q.y)+1e-4)), c=skyAt(d); c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,uLive),0.); c=cloudy(d,c); gl_FragColor=vec4(max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,.83333),0.),1.); }`; // as pale as the table: who reads either of them makes it livelier himself
export function createSky(low) {
  const clouds = createClouds({ low, S: W.uCloudS }), U = { tSky: { value: null }, uSunV: W.uSunV, uSunE: W.uSunE, uC: { value: new THREE.Vector4() }, uT: { value: 0 }, uLive: { value: 1.2 }, ...clouds.U };
  const vs = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z*=.9999999; }';
  const mat = (defines, two) => new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: vs, fragmentShader: (two ? OUT2 : '') + FS, side: THREE.BackSide, depthWrite: false, toneMapped: false });
  const geo = new THREE.SphereGeometry(1, 48, 24).rotateX(Math.PI / 2), dome = new THREE.Mesh(geo, mat(low ? { DISC: 1 } : { DISC: 1, CLOSE: 1 }, true)); dome.frustumCulled = false; dome.renderOrder = 50;
  const probe = new THREE.Scene(), pd = new THREE.Mesh(geo, mat({}, false)); pd.frustumCulled = false; probe.add(pd);
  const P = low ? 512 : 1024, seen = new THREE.WebGLRenderTarget(P, P, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }), picture = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: SEEN, depthTest: false, depthWrite: false, toneMapped: false })); seen.scissorTest = true; U.tSeen = { value: seen.texture }; let row = 0, first = true;
  return { dome, probe, U, clouds, picture, programs: [...clouds.programs, picture.material],
    /** One step per frame of the clouds and of the picture for the mirrors. sun: where it really stands. */
    update(r, paint, sun, w, eye, dt, fresh) { clouds.update(r, paint, sun, w, eye, dt, fresh); const n = P / 16, all = first || fresh; seen.scissor.set(0, all ? 0 : row * n, P, all ? P : n); paint(r, picture.material, seen); row = (row + 1) % 16; first = false; },
    /** T: what skyOf() gives; up: sine of the height of the sun; white: snow on the roofs. */
    set(T, cloud, up = 0, white = 0) { const half = new Uint16Array(T.data.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(T.data[i]); let t = U.tSky.value; if (!t) { t = U.tSky.value = new THREE.DataTexture(half, T.w, T.h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; } else t.image.data = half; t.needsUpdate = true; U.uC.value.set(cloud, T.night, Math.max(0, T.night - 0.5) * 2, T.night > 0.02 ? 1 : 0); clouds.light(T, up, white); { const a = Math.max(0, Math.min(1, (up - 0.05) / 0.15)); U.uLive.value = T.night > 0.5 ? 1.2 : 1.02 + 0.18 * a * a * (3 - 2 * a); } },
    dispose() { U.tSky.value?.dispose(); U.tSky.value = null; clouds.dispose(); seen.dispose(); first = true; } };
}
