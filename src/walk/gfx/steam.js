// Steam in the light it stands in: against the sun it glows, with the sun behind you it is white, in the shade of the houses blue-grey, at night it takes the colour of the lamps.
// Everything is looked up at the four corners of each ball of steam, so a pixel costs no more than before.
import { W } from '../shade.js';
const LIGHT = /* glsl */ `uniform highp sampler2DShadow uCsm; uniform mat4 uCsmR; uniform vec4 uCsmS[4], uCsmZ, uCsmO, uOpen[3], uLampB; uniform vec3 uSunE, uSunV, uEyeW, uTown; uniform float uUnder, uDark; uniform sampler2D uLamp; varying vec3 vL;
float sunAt(vec3 w){ if(uUnder>.5) return 0.; vec3 p=(uCsmR*vec4(w,1.)).xyz; int C=int(uCsmZ.z); for(int i=0;i<C;i++){ vec4 c=uCsmS[i]; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.96) continue; float z=p.z*uCsmZ.x+uCsmO[i]; if(z<=0.||z>=1.) return 1.; vec3 T=i==3?vec3(.5,.5,.25):vec3(float(i&1)*.5,float(i>>1)*.5,.5); return textureLod(uCsm,vec3(T.xy+(q*.5+.5)*T.z,z),0.); } return 1.; }
float hgS(float m, float g){ return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*m,1.5)); }
vec3 steamL(vec3 w){ float m=dot(normalize(w-uEyeW),uSunV); vec3 l=vec3(uOpen[0].x+uOpen[0].w*.5,uOpen[1].x+uOpen[1].w*.5,uOpen[2].x+uOpen[2].w*.5)*.17+uSunE*(sunAt(w)*(.10+.42*hgS(m,.72)+.35*hgS(m,.3)));
  vec2 t=(w.xy-uLampB.xy)*uLampB.z; if(uLampB.w>0.&&min(t.x,t.y)>0.&&max(t.x,t.y)<1.) l+=(textureLod(uLamp,t,0.).rgb*smoothstep(13.,6.,w.z)*uLampB.w+uTown)*.38; return l; }
`;
/** Gives a see-through ShaderMaterial of floating balls this light. It must know the place of a corner as `p` just before gl_Position is written, and its colour as `uC`. */
export function litSteam(m) {
  const at = 'gl_Position=projectionMatrix*v;'; if (!m.vertexShader.includes(at) || !m.fragmentShader.includes('vec4(uC,')) return m;
  for (const k of ['uCsm', 'uCsmR', 'uCsmS', 'uCsmZ', 'uCsmO', 'uOpen', 'uLampB', 'uSunE', 'uSunV', 'uEyeW', 'uTown', 'uUnder', 'uDark', 'uLamp']) m.uniforms[k] = W[k];
  m.vertexShader = LIGHT + m.vertexShader.replace(/(\/\*hill:[^*]*\*\/\s*)?gl_Position=projectionMatrix\*v;/ /* before the word about the hills: between it and the write nobody would find it (hills.js) */, (q) => `vL=steamL(p+(vec4(v.xyz-(viewMatrix*vec4(p,1.)).xyz,0.)*viewMatrix).xyz); ${q}`); m.fragmentShader = 'varying vec3 vL; ' + m.fragmentShader.replace('vec4(uC,', 'vec4(vL+uC*1e-6,'); return m;
}
