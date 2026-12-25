// The light inside the room one is in or stands in front of. shade.js mixes these lines into every material, so people, cats and parcels in a shop are lit by its lamps and its window, too.
// Frame of a room as in shape.js: x along the front, y into the house, z up. A room that is off (uRmS.y = 0) costs one comparison.
import * as THREE from 'three';
import { WL, WELL } from '../../gfx/well.js'; // the stairs down to the subway are a room without a roof
const v4 = (...a) => ({ value: new THREE.Vector4(...a) }), v3 = (...a) => ({ value: new THREE.Vector3(...a) });
export const RM = {
  uRmO: v4(0, 0, 1, 0), uRmZ: v4(0, 1, 1, 1), uRmS: v4(0, 0, 0, 0), // origin, direction of x | floor, width, depth, height | front plane, how far it is shown 0..1, middle of the door, height of the front
  uRmW: v4(0, 1, 0, 1), uRmP: v4(1, 0.05, 0, 0), uRmG: v4(0, -1, 9, 0), // window: x0 x1 z0 z1 | distance of the posts, half their width, height of the transom bar | the city's own door leaf: x0 x1, from which depth, how high; in a flat (uRmP.w = 2) its windows: middle of the first, step, half width, how many
  uRmL: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uRmC: v3(), uRmA: v3(), uRmD: v3(), uRmF: v3(0.3, 0.3, 0.3), uRmB: v3(0.5, 0.5, 0.5), // lamps (place, strength), their colour, the accent lamps, what comes to the front from the street, floor and wall
  ...WL,
};
/** Goes in front of the light functions of shade.js: they get another name, ours take over theirs. */
export const RM_HEAD = /* glsl */ `
uniform vec4 uRmO, uRmZ, uRmS, uRmW, uRmP, uRmG, uRmL[6]; uniform vec3 uRmC, uRmA, uRmD, uRmF, uRmB;
#define sunVis sunVis0
#define volE volE0
#define envL envL0
#define lampE lampE0
#define lampR lampR0
`;
export const RM_TAIL = /* glsl */ `
#undef sunVis
#undef volE
#undef envL
#undef lampE
#undef lampR
vec3 rmAt(vec3 w){ vec2 d=w.xy-uRmO.xy; return vec3(dot(d,uRmO.zw),dot(d,vec2(-uRmO.w,uRmO.z)),w.z-uRmZ.x); }
vec3 rmDir(vec3 v){ return vec3(dot(v.xy,uRmO.zw),dot(v.xy,vec2(-uRmO.w,uRmO.z)),v.z); }
// 0 on the street, 1 in the room, between them in the doorway
float rmK(vec3 w){ if(uRmS.y<=0.) return 0.; vec3 q=rmAt(w); return q.x>-.05&&q.x<uRmZ.y+.05&&q.z>-.15&&q.z<uRmZ.w+.1&&q.y<uRmZ.z+.05?smoothstep(.18,1.,q.y):0.; }
// the glass and the door leaf of the city's own front, which make place for the real ones
bool rmFront(vec3 w, bool glass){ if(uRmS.y<=0.) return false; vec3 q=rmAt(w); if(uRmP.w>1.5) return q.x>-.05&&q.x<uRmZ.y+.05&&q.y>-.32&&q.y<uRmZ.z&&q.z>.01&&q.z<uRmZ.w; if(q.x<-.02||q.x>uRmZ.y+.02||q.y<.02||q.y>.95||q.z<-.05||q.z>uRmS.w+.03) return false; if(!(glass?q.y>.05:q.x>uRmG.x&&q.x<uRmG.y&&q.y>uRmG.z&&q.z<uRmG.w)) return false; return hash2(gl_FragCoord.xy+17.)<uRmS.y*1.001; }
vec3 rmE(vec3 q, vec3 n){ vec3 e=uRmC*(.34+.08*n.z)+uRmA*.10; for(int i=0;i<6;i++){ vec4 L=uRmL[i]; if(L.w<=0.) continue; vec3 d=L.xyz-q; float r=dot(d,d); e+=uRmC*L.w*(max(dot(n,d)*inversesqrt(r+1e-4),0.)*.85+.15)/(r+.35)*.6; }
  vec3 c=vec3((uRmW.x+uRmW.y)*.5,.1,(uRmW.z+uRmW.w)*.5)-q; float A=(uRmW.y-uRmW.x)*(uRmW.w-uRmW.z), r=dot(c,c); return e+uRmD*min(.02+A*max(dot(n,c)*inversesqrt(r)*.8+.2,0.)*clamp(-c.y*inversesqrt(r),0.,1.)/(3.1416*r+A),1.); }
// how much of the sun comes through the panes to q: posts, sill and transom are cut out, the street's own shadows are asked just outside
// w: where the street has to be asked for the sun, just outside
float rmSunAt(vec3 q, inout vec3 w){ vec3 s=rmDir(uSunV); if(s.y>-.03||uSunE.x<=0.) return 0.; float t=(.14-q.y)/s.y; if(t<0.) return 0.; vec3 h=q+s*t; float f=.012+t*.006; if(uRmP.x>90.){ if(uRmP.w<1.5) return 0.; float k=clamp(floor((h.x-uRmG.x)/uRmG.y+.5),0.,uRmG.w-1.), m=smoothstep(uRmG.z+f,uRmG.z-f,abs(h.x-uRmG.x-k*uRmG.y))*smoothstep(uRmW.z-f,uRmW.z+f,h.z)*smoothstep(uRmW.w+f,uRmW.w-f,h.z)*smoothstep(.022-f,.022+f,abs(h.z-(uRmW.z+uRmW.w)*.5)); w+=uSunV*(t+.9/max(-s.y,.22)); return m<=.002?0.:m*.8; } float x=mod(h.x,uRmP.x), m=smoothstep(uRmW.x-f,uRmW.x+f,h.x)*smoothstep(uRmW.y+f,uRmW.y-f,h.x)*smoothstep(uRmW.w+f,uRmW.w-f,h.z)*smoothstep(uRmP.y-f,uRmP.y+f,x)*smoothstep(uRmP.y-f,uRmP.y+f,uRmP.x-x); m*=smoothstep(uRmW.z-f,uRmW.z+f,h.z+(abs(h.x-uRmS.z)<.45?uRmW.z:0.)); if(uRmP.z>0.) m*=smoothstep(.03-f,.03+f,abs(h.z-uRmP.z-.035)); if(m<=.002) return 0.; w+=uSunV*(t+.45/max(-s.y,.22)); return m*.86; }
float rmSun(vec3 q, vec3 w){ float m=rmSunAt(q,w); return m>0.?m*sunVis0(w,vec3(0.)):0.; }
#ifndef WALLS
${WELL}#endif
// The street's own light stands once in each of these: a program holds every call written out in full, and these are the longest of all
float sunVis(vec3 w, vec3 n){ float m=1.; vec3 q; if(rmK(w)>.02){ q=rmAt(w); m=rmSunAt(q,w); n=vec3(0.); if(m<=0.) return 0.; }
#ifndef WALLS
  else if(wlIn(w,q)){ m=wlSun(q,w); if(m<=0.) return 0.; }
#endif
  return m*sunVis0(w,n); }
vec3 volE(vec3 p, vec3 n){ float k=rmK(p), o=1.; vec3 e=vec3(0.);
#ifndef WALLS
  { vec3 q; if(wlIn(p,q)){ o=wlOpen(q,wlDir(n))+wlWalls(q); p.z=.8; n=vec3(0.,0.,1.); } }
#endif
  if(k<1.) e=volE0(p,n)*o; if(k>0.){ e=mix(e,rmE(rmAt(p),rmDir(n)),k); gVk=0.; gCov=0.; } return e; }
// what a shiny thing mirrors in the room: its walls, its lamps, and the bright window
vec3 rmEnv(vec3 w, vec3 R, float rough){ vec3 q=clamp(rmAt(w),vec3(.01),uRmZ.yzw-.01), r=rmDir(R); r+=vec3(1e-4); vec3 t3=(mix(vec3(0.),uRmZ.yzw,step(0.,r))-q)/r; float t=min(t3.x,min(t3.y,t3.z)), b=.03+rough*(.25+t*.55); vec3 h=q+r*t, L=uRmC+uRmA*.2, c=L*uRmB*.30+uRmD*uRmB*.03;
  vec3 zc=r.z>0.?L*vec3(.85)*.22:L*uRmF*.30+uRmD*uRmF*.05; float nz=normalize(r).z; c=mix(t==t3.z?zc:c,mix(c,zc,nz*nz),smoothstep(.12,.5,rough)); // the rougher, the less of an edge between wall and ceiling
  for(int i=0;i<6;i++){ vec4 l=uRmL[i]; if(l.w<=0.) continue; vec3 d=normalize(l.xyz-q); float a=max(dot(d,normalize(r)),0.), s=max(rough*rough,.012); c+=uRmC*l.w*exp((a-1.)/s*.7)*.10/(s*4.+.06)*mix(.05,1.,smoothstep(.03,.12,rough)); } // glass shows lamps as points; these six stand for all of them and would be white patches in it
  if(r.y<0.){ float tw=-q.y/r.y; b=.03+rough*(.25+min(tw,40.)*.55); h=q+r*tw; float wx=smoothstep(uRmW.x-b,uRmW.x+b,h.x)*smoothstep(uRmW.y+b,uRmW.y-b,h.x)*smoothstep(uRmW.z-b,uRmW.z+b,h.z)*smoothstep(uRmW.w+b,uRmW.w-b,h.z); if(wx>.001) c=mix(c,envL0(w,R,rough),wx); } return c; } // the windows, softer the rougher and the farther
vec3 envL(vec3 p, vec3 R, float rough){ float k=rmK(p); vec3 c=vec3(0.); if(k<1.) c=envL0(p,R,rough);
#ifndef WALLS
  { vec3 q; if(wlIn(p,q)){ vec3 r=wlDir(R); c=c*min(wlOpen(q,r)*1.4,1.)+wlTubes(q,r)*.06; } }
#endif
  return k>0.?mix(c,rmEnv(p,R,rough),k):c; }
vec3 lampE(vec3 w, vec3 n){ float o=1.-rmK(w); vec3 t=vec3(0.);
#ifndef WALLS
  { vec3 q; if(wlIn(w,q)){ vec3 m=wlDir(n); t=wlTubes(q,m); o=wlOpen(q,m)+wlWalls(q); w.z=.8; n=vec3(0.,0.,1.); } }
#endif
  if(o<=0.){ gLd=t; return t; } vec3 e=lampE0(w,n)*o+t; gLd=gLd*o+t; return e; }
vec3 lampR(vec3 w, vec3 R, float rough){ float o=1.-rmK(w);
#ifndef WALLS
  { vec3 q; if(wlIn(w,q)) o=0.; }
#endif
  return o<=0.?vec3(0.):lampR0(w,R,rough)*o; }
`;
