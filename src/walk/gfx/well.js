// The light in the stairs of the subway for whoever walks in them: the sky through the opening in the sidewalk, the sun as far as the edge lets it in, and below the tubes of the passage. The walls and steps
// do the same for themselves (walk/stairs.js); here it is for people, hats and umbrellas. Only the flight next to one counts, and where there is none it costs one comparison. play/rooms/light.js asks for it.
import * as THREE from 'three';
import { TOP } from '../ground/pits.js';
const v4 = () => ({ value: new THREE.Vector4() });
export const WL = { uWlP: v4(), uWlH: v4(), uWlT: v4() }; // middle and direction | from, to, half the width, how bright the tubes are (0: no flight near by) | foot, ceiling, end of the passage
/** f: the flight one stands next to (ground/pits.js) with its measure m (stairs.js), or null. tubes: how bright they are. */
export function setWell(f, m, tubes = 0.25) { if (!f) { WL.uWlH.value.z = 0; return; } WL.uWlP.value.set(f.x, f.y, f.c, f.s); WL.uWlH.value.set(f.a, f.end, f.half, tubes); WL.uWlT.value.set(m.ft, m.top, m.far, m.deep); }
export const WELL = /* glsl */ `
uniform vec4 uWlP, uWlH, uWlT;
vec3 wlDir(vec3 v){ return vec3(dot(v.xy,uWlP.zw),dot(v.xy,vec2(-uWlP.w,uWlP.z)),v.z); }
// is a place in the stairs or in the passage under the sidewalk? q: where, along and across
bool wlIn(vec3 w, out vec3 q){ q=vec3(0.); if(uWlH.z<=0.||w.z>${(TOP - 0.03).toFixed(2)}) return false; q=wlDir(vec3(w.xy-uWlP.xy,0.)); q.z=w.z; return q.x>uWlH.x-.05&&(q.x<uWlH.y+.05&&abs(q.y)<uWlH.z+.2||w.z<uWlT.y+.12&&q.x<uWlT.z+.4&&abs(q.y)<uWlH.z+2.8); }
vec3 wlS(vec3 a, vec3 b){ vec3 x=cross(a,b); float s=length(x); return x*(s>1e-5?atan(s,dot(a,b))/s:1.); }
// share of the light over the opening that reaches a place there: the rectangle of sky it sees (Lambert), its horizon softened
float wlOpen(vec3 q, vec3 n){ float h=max(${TOP.toFixed(2)}-q.z,.02), k=q.x>uWlH.y?uWlT.y-q.z:h; if(k<=.0) return 0.; float x0=uWlH.x-q.x, x1=uWlH.y-q.x, y0=-uWlH.z-q.y, y1=uWlH.z-q.y;
  vec3 a=normalize(vec3(x0,y0,h)), b=normalize(vec3(x1,y0,k)), c=normalize(vec3(x1,y1,k)), d=normalize(vec3(x0,y1,h)), F=(wlS(a,b)+wlS(b,c)+wlS(c,d)+wlS(d,a))*.159155; float l=length(F); return clamp((l*l+dot(n,F))/(l+1.),0.,1.); }
float wlTube(vec3 q, vec3 n, float x){ vec3 d=vec3(x,0.,uWlT.y-.07)-q; d.x-=clamp(d.x,-.55,.55); float r=dot(d,d), l=sqrt(r), e=(.12+.88*max(dot(n,d)/l,0.))/(r+.2); if(q.x<uWlH.y){ float z=mix(q.z,uWlT.y-.07,(uWlH.y-q.x)/max(x-q.x,.01)); e*=smoothstep(.10,-.10,z-uWlT.y); } return e; }
vec3 wlTubes(vec3 q, vec3 n){ return vec3(1.,.97,.88)*uWlH.w*(wlTube(q,n,uWlH.y+1.15)+wlTube(q,n,min(uWlT.x+.9,uWlT.z-2.65))+.05*smoothstep(uWlH.y-1.8,uWlH.y+1.,q.x)*smoothstep(uWlT.y+.4,uWlT.y-.4,q.z)); }
float wlWalls(vec3 q){ return .24*exp(-max(${TOP.toFixed(2)}-q.z,0.)/1.7)*(q.x>uWlH.y?exp(-(q.x-uWlH.y)/1.6):1.); } // what the walls throw back
// where the sun comes through the opening; w: the place on its way at the height of the sidewalk
float wlSun(vec3 q, inout vec3 w){ if(uSunV.z<.03) return 0.; float t=max(${(TOP + 0.03).toFixed(2)}-w.z,0.)/uSunV.z, s=.01+t*.006; vec3 h=q+wlDir(uSunV)*t; w+=uSunV*t; return smoothstep(-s,s,h.x-uWlH.x)*smoothstep(-s,s,uWlH.y-h.x)*smoothstep(-s,s,uWlH.z-abs(h.y))*(q.x>uWlH.y&&q.z<uWlT.y?0.:1.); }
`;
