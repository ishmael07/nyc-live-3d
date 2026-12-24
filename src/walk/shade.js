// What every standard material of the walk mode shares: shadows of the whole city, street light at night, distance haze, wet and snowy weather.
import * as THREE from 'three';

export const W = { // one set of uniforms for all materials
  uShadow: { value: null }, uShadow0: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowM0: { value: new THREE.Matrix4() }, uShadowK: { value: new THREE.Vector4(0, 0, 1, 0) }, uShadowK0: { value: new THREE.Vector4(0, 0, 1, 0) }, uShadowMix: { value: 1 },
  uLamp: { value: null }, uLampB: { value: new THREE.Vector4(0, 0, 0.005, 0) },   // light of street lamps and shop windows seen from above: corner, 1/size, strength
  uHaze: { value: new THREE.Vector4(0.6, 0.7, 0.8, 0) }, uHazeK: { value: new THREE.Vector4(60, 1 / 5200, 0, 0) }, // colour, start, 1/scale, -, -
  uEyeW: { value: new THREE.Vector3() }, uWet: { value: 0 }, uSnow: { value: 0 }, uUnder: { value: 0 }, uTime: { value: 0 }, uCanyon: { value: 0.8 }, uSunW: { value: new THREE.Vector3(0, 0, 1) }, uDark: { value: 0 },
  uSunE: { value: new THREE.Vector3() }, uSunV: { value: new THREE.Vector3(0, 0, 1) }, uOpen: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, // sunlight, its direction, and the sky without houses: per colour a0 and the slope toward x, y, z
};
/** The second output every opaque material writes: normal, roughness, reflectivity. Goes in front of HEAD. */
export const OUT2 = '#ifndef OUT2_OFF\n#define TWO\nlayout(location=1) out highp vec4 gB;\n#endif\n';
export const HEAD = /* glsl */ `
uniform highp sampler2DShadow uShadow, uShadow0; uniform mat4 uShadowM, uShadowM0; uniform vec4 uShadowK, uShadowK0, uLampB, uHaze, uHazeK; uniform float uShadowMix, uWet, uSnow, uUnder, uTime, uCanyon, uDark; uniform sampler2D uLamp; uniform vec3 uEyeW, uSunW;
varying vec3 vWpos;
float cityTap(highp sampler2DShadow S, mat4 M, vec4 K, vec3 w){
  float e=max(abs(w.x-K.x),abs(w.y-K.y))/K.z; if(e>1.) return 1.; vec3 s=(M*vec4(w,1.)).xyz*.5+.5; s.z-=.0009; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 1.; float r=.75/2048.,v=0.;
  v+=texture(S,s+vec3(-.6*r,-.9*r,0.)); v+=texture(S,s+vec3(.9*r,-.6*r,0.)); v+=texture(S,s+vec3(-.9*r,.6*r,0.)); v+=texture(S,s+vec3(.6*r,.9*r,0.)); return mix(v*.25,1.,smoothstep(.85,1.,e)); }
float citySun(vec3 w){ if(uUnder>.5) return 0.; float v=cityTap(uShadow,uShadowM,uShadowK,w); if(uShadowMix<1.) v=mix(cityTap(uShadow0,uShadowM0,uShadowK0,w),v,uShadowMix); return v; }
vec3 lampAt(vec3 w){ vec2 t=(w.xy-uLampB.xy)*uLampB.z; if(uLampB.w<=0.||t.x<0.||t.y<0.||t.x>1.||t.y>1.) return vec3(0.); vec2 q=min(t,1.-t); return texture2D(uLamp,t).rgb*uLampB.w*smoothstep(0.,.08,min(q.x,q.y)); }
uniform vec3 uSunE, uSunV; uniform vec4 uOpen[3];
float sunVis(vec3 w, vec3 n){ return citySun(w+n*.06); }
vec3 volE(vec3 p, vec3 n){ vec4 b=vec4(n,1.); return max(vec3(dot(uOpen[0].yzwx,b),dot(uOpen[1].yzwx,b),dot(uOpen[2].yzwx,b)),0.)*(uUnder>.5?1.:uCanyon); }
vec3 envL(vec3 p, vec3 R, float rough){ return volE(p,normalize(R+vec3(0.,0.,.15)))*.36; }
vec2 envAB(float NV, float r){ vec4 a=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float k=min(a.x*a.x,exp2(-9.28*NV))*a.x+a.y; return vec2(-1.04,1.04)*k+a.zw; }
vec2 octN(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return n.xy*.5+.5; }
float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
// all light on one opaque point, written to the outputs. n in world space, glow = added light
void lit(vec3 alb, vec3 n, float rough, float metal, float ao, float glow){
  vec3 V=normalize(uEyeW-vWpos), H=normalize(V+uSunV); float nl=max(dot(n,uSunV),0.), nv=max(dot(n,V),1e-3), nh=max(dot(n,H),0.), vh=max(dot(V,H),0.), a=max(rough*rough,.002), a2=a*a, dn=nh*nh*(a2-1.)+1., D=a2/(3.14159*dn*dn), G=.5/mix(2.*nl*nv,nl+nv,a);
  vec3 f0=mix(vec3(.04),alb,metal), dif=alb*(1.-metal), F=f0+(1.-f0)*pow(1.-vh,5.), sun=nl>0.?uSunE*nl*sunVis(vWpos,n):vec3(0.); vec2 ab=envAB(nv,rough); float up=uUnder>.5?0.:1.;
  vec3 E=volE(vWpos,n)+up*(lampAt(vWpos)+vec3(.05,.048,.055)*uDark)*(.7+.3*max(n.z,0.))*exp(-max(vWpos.z-3.,0.)*.12);
  vec3 ind=(dif*E*.31831+envL(vWpos,reflect(-V,n),rough)*(f0*ab.x+ab.y))*ao, dir=sun*(dif*.31831+F*min(D*G,40.)), c=ind+dir+alb*glow;
  float hd=distance(vWpos,uEyeW), ht=max(0.,(hd-uHazeK.x)*uHazeK.y); c=mix(c,uHaze.rgb,1.-exp(-ht*sqrt(ht)-ht*.35)); vec3 lu=vec3(.3,.6,.1);
  gl_FragColor=vec4(c,1.);
  #ifdef TWO
    gl_FragColor.a=clamp(dot(ind,lu)/max(dot(ind+dir,lu),1e-4),0.,1.); gB=vec4(octN(n),rough,mix(.04,1.,metal)*ab.x+ab.y);
  #endif
}
`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n directLight.color *= citySun(vWpos);\n#endif');
const mats = new WeakSet();
/** `wet`: how much rain darkens and polishes it (0 for things under a roof), `up`: takes snow on top. */
export function shade(m, { wet = 0.6, up = false } = {}) {
  if (mats.has(m)) return m; mats.add(m); const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), had = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');
  m.onBeforeCompile = (s, r) => {
    if (had) prev.call(m, s, r); Object.assign(s.uniforms, W);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWpos;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 wq=vec4(transformed,1.);\n#ifdef USE_BATCHING\n wq=batchingMatrix*wq;\n#endif\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWpos=(modelMatrix*wq).xyz; }');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <lights_fragment_begin>', LIGHTS);
    f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); float cn=uUnder>.5?1.:uCanyon;
        #if defined(RE_IndirectDiffuse)
          irradiance*=cn; if(uUnder<.5) irradiance+=(lampAt(vWpos)+vec3(.05,.048,.055)*uDark)*(.7+.3*max(wn.z,0.))*exp(-max(vWpos.z-3.,0.)*.12);
        #endif
        #if defined(RE_IndirectSpecular)
          radiance*=mix(1.,.55,1.-cn); if(uUnder<.5) radiance+=lampAt(vWpos)*.12;
        #endif
      }`);
    if (wet) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,roughnessFactor*.45,uWet*${wet.toFixed(2)}); diffuseColor.rgb*=1.-.35*uWet*${wet.toFixed(2)};`);
    if (up) f = f.replace('#include <lights_physical_fragment>', `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float sn=uSnow*smoothstep(.45,.8,wn.z+vno(vWpos.xy*7.)*.2-.1); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),sn); roughnessFactor=mix(roughnessFactor,.85,sn); }\n#include <lights_physical_fragment>`);
    f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n{ float hd=distance(vWpos,uEyeW), ht=max(0.,(hd-uHazeK.x)*uHazeK.y); gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze.rgb*(gl_FragColor.a>0.?1.:0.),1.-exp(-ht*sqrt(ht)-ht*.35)); }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `walk|${wet}|${up}|${had ? key?.() ?? prev.toString() : ''}`; return m;
}
