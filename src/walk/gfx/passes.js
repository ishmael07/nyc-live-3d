// The full-screen passes of the walk mode, all plain WebGL2 fragment shaders.
import { GLSL_SKY } from './atmo.js';
import { GLSL_AIR } from '../../air.js';
const IGN = 'float ign(vec2 p,float f){ return fract(52.9829189*fract(dot(p+f*5.588238,vec2(.06711056,.00583715)))); }';
const OCT = 'vec3 octD(vec2 e){ e=e*2.-1.; e-=clamp(e,-.004,.004); /* eight bits have no middle: without this, flat ground leans by a quarter of a degree and its mirror image does not cover the panorama below it */ vec3 v=vec3(e,1.-abs(e.x)-abs(e.y)); if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.); return normalize(v); }';
// colours between the passes are kept as sqrt(c/(1+max)), so that one bright pixel cannot flicker
import { DEC } from './film.js';
import { SANE } from './melt.js';
import { ENVAT, FLASH } from './daylight.js';
import { TUBE_AT } from './tube.js';
import { GLSL_CLOUD_SUN, GLSL_DECK } from './clouds.js';
import { BEAM, LAMPG } from './lamplight.js';
export { EVEN, SOFT, EYE, LAST } from './film.js';
export const QUAD = 'varying vec2 vUv; void main(){ vUv=uv; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }';
/** Half size, metres. Always the same corner of the four pixels: near and far in turn would make flat walls look rough. */
export const LIN = /* glsl */ `uniform sampler2D tDepth; uniform vec4 uK; void main(){ float d=texelFetch(tDepth,ivec2(gl_FragCoord.xy)*2,0).r; gl_FragColor=vec4(d>=.999999?1e5:uK.x*uK.y/(uK.y-d*(uK.y-uK.x))); }`;
/** Corners get less light (ground truth ambient occlusion, Jimenez 2016) and the last centimetres between a thing and the ground, which no shadow map holds. */
export const GTAO = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec4 uK; uniform vec4 uS; uniform vec3 uSunVw; uniform vec4 uLv[4]; uniform float uLn, uNr; ${IGN} // uNr: how much of the short look is there; uK: near, far, tan x, tan y; uS: 1/size, frame, radius; uLv: the lamps that throw shadows, as the eye sees them, w: how strong
vec3 at(vec2 uv){ float z=textureLod(t,VP(uv),0.).r; return vec3((uv*2.-1.)*uK.zw*z,-z); }
// how much light one cut through the half ball leaves, and how much it would leave with nothing in the way: ph the turn of the cut, R how far it looks (metres), sr the same on the picture, n steps to either side
vec2 cutAt(vec3 P, vec3 N, vec3 V, float ph, float R, vec2 sr, int n1, float j1){ vec2 px=uS.xy, om=vec2(cos(ph),sin(ph)); vec3 D=vec3(om,0.), O=D-dot(D,V)*V, A=normalize(cross(D,V)), pN=N-A*dot(N,A); float lp=length(pN), sg=sign(dot(O,pN)), cN=clamp(dot(pN,V)/max(lp,1e-4),0.,1.), n=sg*acos(cN);
    float h[2]; for(int k=0;k<2;k++){ float sd=k==0?1.:-1., lo=cos(n+sd*1.5707963), hc=lo; for(int j=0;j<n1;j++){ float f=(float(j)+j1)/float(n1); f=f*f; vec2 q=vUv+om*sd*(sr*f+px*1.2); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) break; q=(floor(q/px)+.5)*px; /* where that distance was really measured, or a flat road seen from low would be rough */ vec3 S=at(q)-P; float L=length(S); hc=max(hc,mix(lo,dot(S,V)/L,clamp(1.6-1.6*L/R,0.,1.)*clamp(dot(S,N)/L*20.-.4,0.,1.))); } /* what lies in the plane itself hides nothing */ h[k]=acos(clamp(hc,-1.,1.)); }
    float h0=-h[1], h1=h[0]; h0=n+max(h0-n,-1.5707963); h1=n+min(h1-n,1.5707963); return lp*vec2(((cN+2.*h0*sin(n)-cos(2.*h0-n))+(cN+2.*h1*sin(n)-cos(2.*h1-n)))*.25,cN+n*sin(n)); }
vec4 pack(float ao,float ct,float z){ float d=clamp(z/400.,0.,.99999); return vec4(ao,ct,floor(d*255.)/255.,fract(d*255.)); }
void main(){ vec3 P=at(vUv); float z=-P.z; if(z>380.){ gl_FragColor=pack(1.,1.,400.); return; } vec2 px=uS.xy;
  vec3 l=P-at(vUv-vec2(px.x,0.)), r=at(vUv+vec2(px.x,0.))-P, d=P-at(vUv-vec2(0.,px.y)), u=at(vUv+vec2(0.,px.y))-P; vec3 N=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u)), V=normalize(-P);
  float R=mix(uS.w,uS.w*3.,smoothstep(8.,90.,z)), n1=ign(gl_FragCoord.xy,uS.z), n2=ign(gl_FragCoord.yx+31.,uS.z), vis=0.; vec2 sr=min(vec2(R)/(uK.zw*z)*.5,vec2(.22,.22*uK.z/uK.w));
  for(int s=0;s<SL;s++) vis+=cutAt(P,N,V,(float(s)+n1)*3.14159265/float(SL),R,sr,ST,n2).x;
  // the last hand's breadth: where a sole, a tyre or a bin meets the ground, hardly any light of the sky gets in, and the wide look above steps over it. One cut that reaches 20 cm, a little more farther off, as far as it is more than a point or two of the picture. A flat wall keeps all of its light, small dents nearly all
  float by=smoothstep(.25,1.,z); // what hangs right before the eye, the lining and the pillars of a car, is no street: a hand's breadth is half the picture there, and it wore black blots
  float close=1.; if(uNr>0.&&z<36.){ float R2=.2+z*.013; vec2 c=cutAt(P,N,V,fract(n1+.37)*3.14159265,R2,vec2(R2)/(uK.zw*z)*.5,4,n2); float x=max(0.,c.y-c.x); close-=uNr*2.4*x*smoothstep(.03,.15,x)*smoothstep(36.,20.,z)*by; }
  vec3 to=uSunVw; if(uLn>0.){ float b=0.; for(int i=0;i<4;i++){ if(float(i)>=uLn) break; vec3 q=uLv[i].xyz-P; float e=uLv[i].w/(20.+dot(q,q)); if(e>b){ b=e; to=normalize(q); } } } // after dark: towards the lamp that counts most here
  float ct=1.; if(to.z>-2.&&z<70.){ float len=max(.32,z*.035), slope=.006+z*.0008+1.5*(min(abs(l.z),abs(r.z))+min(abs(d.z),abs(u.z))), nl=dot(N,to); if(nl>0.) for(int i=0;i<CT;i++){ float f=(float(i)+n2+.25)/float(CT); vec3 q=P+N*(.004+z*.0012)+to*len*f*f; vec2 c=q.xy/(uK.zw*-q.z)*.5+.5; if(c.x<0.||c.y<0.||c.x>1.||c.y>1.) break; float e=-q.z-textureLod(t,VP(c),0.).r; if(e>slope&&e<.22+z*.01){ ct=smoothstep(.55,1.,f); break; } } }
  gl_FragColor=pack(mix(1.,clamp(vis/float(SL),0.,1.)*max(close,.2),.35+.65*by),ct,z); }`;
export const BLURA = /* glsl */ `uniform sampler2D t; float dz(vec4 c){ return (c.b+c.a/255.)*400.; } void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=SZ(t)-1; vec4 c=texelFetch(t,p,0); float z=dz(c), w=1.; vec2 s=c.rg; for(int i=0;i<25;i+=2){ ivec2 o=ivec2(i%5-2,i/5-2); if(i==12) continue; /* every other point, as the fields of a chess board: the frames before do the rest */ vec4 q=texelFetch(t,clamp(p+o,ivec2(0),m),0); float k=max(0.,1.-abs(dz(q)-z)/(.05+z*.02)); s+=q.rg*k; w+=k; } gl_FragColor=vec4(s/w,c.ba); }`;
/** Corners remembered from the frames before, looked up by depth: without this the grain of the search would dance on every edge. uE: 1 = start again. out: corners, contact, distance. */
export const KEEP = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tH; uniform vec4 uK; uniform mat4 uRe; uniform float uE; float dz(vec4 c){ return (c.b+c.a/255.)*400.; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=SZ(t)-1, mh=SQ(tH)-1; vec4 c=texelFetch(t,p,0); float z=dz(c); vec2 a=c.rg, lo=a, hi=a; if(uE<1.&&z<390.){ for(int i=1;i<9;i+=2){ vec2 q=texelFetch(t,clamp(p+ivec2(i%3-1,i/3-1),ivec2(0),m),0).rg; lo=min(lo,q); hi=max(hi,q); }
    float nd=(uK.y+uK.x)/(uK.y-uK.x)-2.*uK.x*uK.y/((uK.y-uK.x)*z); vec4 w=uRe*vec4(vUv*2.-1.,nd,1.); vec2 u=w.xy/w.w*.5+.5; float wz=w.w*z; if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){ vec2 f=u*vec2(mh+1)-.5, b=floor(f), h=vec2(0.); f-=b; float s=0.;
      for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), g=mix(1.-f,f,o); vec3 q=texelFetch(tH,clamp(ivec2(b+o),ivec2(0),mh),0).rgb; float r=(g.x*g.y+.02)*step(abs(q.b-wz),.06+wz*.05); h+=q.rg*r; s+=r; } if(s>.01) a=mix(clamp(h/s,lo-.2,hi+.2),a,.08); } }
  gl_FragColor=vec4(a,z,1.); }`;
/** How much of the air between the eye and what it sees stands in the sun: a few looks into the shadow maps on the way, at a quarter of the size, smoothed by the frames before. Out: share in the sun, the mean share around here (what the eye takes for haze: only what stands out from it is a shaft), 0, distance.
 *  Near and far points of the 4 x 4 take turns like the fields of a chess board, so that the pass that puts it all together finds a fitting one on either side of an edge. */
export const SHAFT = /* glsl */ `varying vec2 vUv; uniform sampler2D tDepth, tH, uLampM; uniform highp sampler2DShadow uCsm; uniform mat4 uCsmR, uRe; uniform vec4 uCsmS[4], uCsmZ, uCsmO, uK, uS; uniform vec3 uF, uR, uU, uEyeW, uSunV; uniform float uE, uUnder, uMean; ${IGN}
${GLSL_CLOUD_SUN}
float lin(float d){ return uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); }
// the finest map leaves out what stands in for whole blocks far off (view.js, standIn), the next one has it: both are asked, or a shaded street is full of sun where that map lies, with an edge like a sheet of glass
float seen(vec3 w){ vec3 p=(uCsmR*vec4(w,1.)).xyz; int C=int(uCsmZ.z); float s=-1.; for(int i=0;i<C;i++){ vec4 c=uCsmS[i]; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.98) continue; float z=p.z*uCsmZ.x+uCsmO[i]; if(z<=0.||z>=1.) return abs(s); vec3 T=i==3?vec3(.5,.5,.25):vec3(float(i&1)*.5,float(i>>1)*.5,.5); float t=texture(uCsm,vec3(T.xy+(q*.5+.5)*T.z,z)); s=s<0.?t:min(s,t); if(i>0||s<=0.) return s; } return s; }
void main(){ ivec2 b=ivec2(gl_FragCoord.xy), hi=SZ(tDepth)-1; bool far=((b.x+b.y)&1)==1; float d=far?0.:1.; for(int k=0;k<4;k++){ float e=texelFetch(tDepth,min(b*4+ivec2((k&1)*3,(k>>1)*3),hi),0).r; d=far?max(d,e):min(d,e); }
  float z=lin(d); vec2 q=vUv*2.-1.; vec3 D=uF+uR*q.x*uK.z+uU*q.y*uK.w; float len=length(D)*z, L=min(len,REACH), s=0., n=0., last=0., m=0., j=ign(gl_FragCoord.xy,uS.z); vec3 v=normalize(D);
  for(int i=0;i<SHS;i++){ float a=(float(i)+j)/float(SHS), t=L*a*a; vec3 w=uEyeW+v*t; float g=seen(w); if(g<0.) break; if(g>0.) g*=cloudSun(w); float k=a+.05; s+=g*k; n+=k; if(i>=SHS/2){ last+=g; m+=1.; } }
  float x=n>0.?s/n:1., y=m>0.?last/m:x; x=mix(y,x,clamp(L/len,0.,1.)); // what lies beyond the maps is taken to go on like the last stretch
  float M=x; if(uE<1.){ vec4 w=uRe*vec4(q,d*2.-1.,1.); vec2 u=w.xy/w.w*.5+.5; float wz=w.w*z; vec2 S=vec2(SQ(tH)); if(uMean>0.){ float a=j*6.2831853, l=sqrt(ign(gl_FragCoord.yx+5.,uS.z))*.055; vec4 e=texelFetch(tH,ivec2(clamp(vUv+vec2(cos(a)*uK.w/uK.z,sin(a))*l,vec2(0.),vec2(.9999))*S),0); M=mix(e.r,e.g,.9); } /* it asks a neighbour, who has asked his: after some pictures the mean reaches a sixth of the picture wide, for one read; only while somebody wants the mean (uBeam in JOIN) */
    if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){ vec2 f=u*S-.5, c=floor(f); f-=c; float h=0., W=0.; for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), g=mix(1.-f,f,o); vec4 e=texelFetch(tH,clamp(ivec2(c+o),ivec2(0),ivec2(S)-1),0); float r=(g.x*g.y+.01)*(step(abs(e.a-wz),wz*.12+.1)+.0001); h+=e.r*r; W+=r; } if(W>.004) x=mix(h/W,x,.07); } }
  gl_FragColor=vec4(x,M,0.,z); }`;
/** After dark, in fog, rain and snow: the light that the street lamps and the low beams near by give to the air itself, at a quarter of the size, in the same picture as the shafts, which sleep then. A lamp gives to the air at a distance r as much as to a wall there, 1 / r^2: the looks along a ray are spread so that each
 *  counts the same (equal angles as seen from the lamp, Kulla and Fajardo 2012), and what a lamp sends to each side is the curve that lights the ground under it. No texture is read but the past frame's. uAirN: how much of the light one metre of air throws aside, again from the start | Out: light, distance. */
export const GLOW = /* glsl */ `varying vec2 vUv; uniform sampler2D tDepth, tH; uniform mat4 uRe; uniform vec4 uK, uS, uLampB, uLs[4], uLc[4], uLd[4], uCa[6], uCb[6], uCd[6], uFrN; uniform vec3 uF, uR, uU, uEyeW; uniform vec2 uAirN; uniform float uLn, uLz[4], uCz[6]; ${IGN} // uLz, uCz: how much higher than the ground under the eye the ground at each lamp and car lies (hills; the lamps count from their own ground, the picture from that under the eye)
${LAMPG}
${BEAM}
float hg(float c){ float p=1.36-1.2*c; return .051/(p*sqrt(p)); } // drops throw most of it on: a lamp one looks towards glows more than one behind the back
void main(){ ivec2 b=ivec2(gl_FragCoord.xy), hi=SZ(tDepth)-1; bool far=((b.x+b.y)&1)==1; float d=far?0.:1.; for(int k=0;k<4;k++){ float e=texelFetch(tDepth,min(b*4+ivec2((k&1)*3,(k>>1)*3),hi),0).r; d=far?max(d,e):min(d,e); }
  float z=uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); vec2 q=vUv*2.-1.; vec3 D=uF+uR*q.x*uK.z+uU*q.y*uK.w, v=normalize(D), s=vec3(0.); float L=min(length(D)*z,120.), j=ign(gl_FragCoord.xy,uS.z);
  for(int i=0;i<4;i++){ if(float(i)>=uLn) break; vec4 p=uLs[i], a=uLd[i]; if(uLc[i].w<=0.||a.w>0.||a.z<.5) continue; vec3 o=p.xyz-uEyeW; o.z+=uLz[i]; float t0=dot(o,v), h=max(length(o-v*t0),.35), A=atan(-t0/h), B=atan((L-t0)/h), g=0.; if(B-A<.002) continue;
    for(int k=0;k<GN;k++){ float t=t0+h*tan(mix(A,B,(float(k)+j)/float(GN))); vec3 w=v*t-o; float r=max(length(w),1e-3), dn=-w.z/r; if(dn<.06) continue; g+=lampG(w.xy/-w.z,a)*smoothstep(.18,.62,dn)*hg(-dot(w,v)/r); } s+=uLc[i].rgb*(uLampB.w*uLc[i].w*p.z*p.z*g*(B-A)/(h*float(GN))); }
  for(int i=0;i<GC;i++){ if(float(i)>=uFrN.z) break; vec4 a=uCa[i], c=uCb[i]; if(a.w<=0.) continue; vec3 o=a.xyz-uEyeW; o.z+=uCz[i]; float t0=dot(o,v), h=max(length(o-v*t0),.5), A=atan(-t0/h), B=atan((L-t0)/h), g=0.; if(B-A<.002) continue;
    for(int k=0;k<GN;k++){ float t=t0+h*tan(mix(A,B,(float(k)+j)/float(GN))); vec3 w=v*t-o; float X=dot(w.xy,c.xy), r2=max(dot(w,w),1e-6); if(X<.15||X>min(c.w+.3,45.)) continue; float Y=c.x*w.y-c.y*w.x, e=0.; vec2 u=vec2(Y,w.z)/(X+.5); e=(.55*exp(-.5*dot(u/vec2(.12,.06),u/vec2(.12,.06)))+.22*exp(-.5*dot((u+vec2(0.,.09))/vec2(.34,.10),(u+vec2(0.,.09))/vec2(.34,.10))))*smoothstep(.07,-.01,u.y); g+=e*hg(-dot(w,v)*inversesqrt(r2))*smoothstep(45.,25.,X); } s+=lampCol(uCd[i].w)*(2.*LAMP_CD*a.w*g*(B-A)/(h*float(GN))); }
  s*=uAirN.x; s/=1.+max(s.r,max(s.g,s.b)); // as bright as lit pavement at most: the lamp over one's head is no white wall
  if(uAirN.y<1.){ vec4 w=uRe*vec4(q,d*2.-1.,1.); vec2 u=w.xy/w.w*.5+.5; float wz=w.w*z; if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){ vec2 S=vec2(SQ(tH)), f=u*S-.5, c=floor(f); f-=c; vec3 h=vec3(0.); float W=0.; for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), g=mix(1.-f,f,o); vec4 e=texelFetch(tH,clamp(ivec2(c+o),ivec2(0),ivec2(S)-1),0); float r=(g.x*g.y+.01)*(step(abs(e.a-wz),wz*.12+.1)+.0001); h+=e.rgb*r; W+=r; } if(W>.004) s=mix(h/W,s,.12); } }
  gl_FragColor=vec4(s,z); }`;
/** The corner of JOIN: how far the eye is open, once for the whole picture. */
export const JOINV = 'uniform sampler2D tE; flat varying float vEx; varying vec2 vUv; void main(){ vEx=max(texelFetch(tE,ivec2(0),0).r,1e-3); vUv=uv; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }';
/** Puts light, corners, mirror images and haze together. uFog: start, 1/scale of the haze, sky there, mirror on (above 1: how much brighter than on the screen lamps and windows really are, at night; the dull street around them is mirrored as it is, or wet asphalt turns milky). */
export const JOIN = GLSL_DECK + /* glsl */ `uniform vec4 uCi; varying vec2 vUv; uniform sampler2D tC, tDepth, tA, tG, tS, tSky, tE; uniform samplerCube uEnvC; uniform vec4 uK, uS, uFog, uEnvP, uFlash; uniform vec3 uF, uR, uU, uSunV, uEye; uniform float uDark; uniform vec4 uRay; uniform sampler2D tV, tP, tB, tB1; uniform vec4 uAir, uMist, uHigh, uBeam; uniform float uGlow; flat varying float vEx; ${IGN} ${OCT} ${GLSL_SKY}
// uBeam: the sun as the dust in the air passes it on (all but the angle), how much of it a metre of air takes; uGlow: how much of the light in the air at night (GLOW) is there
// uRay.w: strength of the mirror images. uAir: how thick the sunlit air is (1/m), how open the sky is above the street, march on; uMist: the even light inside thick weather, its share; uHigh: how the haze changes with height: by how much, from, over how many metres
${GLSL_AIR}
float rise(float z){ return rise(z,uHigh.xyz); }
// what the air shines with along v: the even light of the sky and the houses, and what the sun adds towards itself
void airOf(vec3 v, float tall, out vec3 even, out vec3 beam){ float el=max(v.z,.02)+.02, y=(sqrt(el)*.5+.5)*(47./48.)+.5/48.; vec3 a=textureLod(tSky,vec2(skyU(v.xy),y),0.).rgb, b=uAir.z>.5&&dot(v.xy,uSunV.xy)>0.?textureLod(tSky,vec2(skyU(vec2(-uSunV.y,uSunV.x)),y),0.).rgb:a; even=mix(b,uMist.rgb,uMist.w)*mix(uAir.y,1.,tall); beam=max(a-even,0.)*(1.-uMist.w); }
float dz(vec4 c){ return c.b; } ${SANE}
// the picture of the air (SHAFT, GLOW) at this point, whose distance is z
#ifdef AO
vec4 airAt(float z){ vec2 p=vUv*vec2(SZ(tV))-.5, i=floor(p); p-=i; float w=1e-5; vec4 s=vec4(0.); for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), b=mix(1.-p,p,o); vec4 e=texelFetch(tV,clamp(ivec2(i+o),ivec2(0),SZ(tV)-1),0); float r=(b.x*b.y+.02)*(max(0.,1.-abs(e.a-z)/(z*.12+.3))+1e-4); s+=e*r; w+=r; } return s/w; }
#else
vec4 airAt(float z){ ivec2 i=ivec2(vUv*vec2(SZ(tV))-.5+vec2(ign(gl_FragCoord.xy,uS.z),ign(gl_FragCoord.yx+11.,uS.z))); vec4 e=texelFetch(tV,i,0); if(abs(e.a-z)>z*.12+.3) e=texelFetch(tV,i+ivec2(1,0),0); return e; } // one of the four by chance, the past frames make the mean; its neighbour knows the other depth
#endif
uniform vec4 uEnvS; uniform vec2 uEnvH;
${ENVAT}
${FLASH}
uniform vec4 uTu[6], uTuK, uTuC;
${TUBE_AT}
void main(){ vec4 c=texture2D(tC,VP(vUv)); if(odd(c.rgb)) c.rgb=texelFetch(tC,max(ivec2(gl_FragCoord.xy)-1,ivec2(0)),0).rgb; if(odd(c.rgb)) c.rgb=vec3(0.); float leaf=step(1.5,c.a); c.a-=leaf*2.; float d=texture2D(tDepth,VP(vUv)).r; vec2 q=vUv*2.-1.; vec3 D=uF+uR*q.x*uK.z+uU*q.y*uK.w; if(d>=.999999){ vec3 v=normalize(D); if(uAir.z>.5){ vec3 e, m; airOf(v,1.,e,m); c.rgb=max(c.rgb-m*(1.-(uHigh.w<1.?mix(texture2D(tV,VP(vUv)).r,.75,uHigh.w):.75))*(1.-exp(-REACH*uAir.x)),c.rgb*.4); } // before the open sky only what the houses take away from it
    if(uAir.w>0.){ float L=min(1100./max(v.z,.02),2e4), t=max(0.,(L-uFog.x)*uFog.y), z1=uEye.z+v.z*L; c.rgb=mix(c.rgb,uMist.rgb*deckAt(v,uCi.yz,uSunV,uMist.w*.8*smoothstep(0.,.25,v.z)*clamp((3.4-uHigh.x)*.5,0.,1.)),uAir.w*(1.-exp(-thick(t)*mix(1.,(rise(z1)-rise(max(uEye.z,0.)))/max(z1-uEye.z,1.),step(.5,z1-uEye.z))))); } /* rain, snow and fog stand in front of the clouds as well */ if(uGlow>0.) c.rgb+=airAt(uK.y).rgb*uGlow; gl_FragColor=vec4(c.rgb,1.); return; }
  float z=uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); vec3 col=min(c.rgb,vec3(4e3));
#ifdef AO
  vec2 ac=vec2(1.); { vec2 hs=uS.xy, f=vUv/hs-.5, i=floor(f); f-=i; float ws=1e-4; ac=vec2(0.); for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), b=mix(1.-f,f,o); vec4 s=texelFetch(tA,clamp(ivec2(i+o),ivec2(0),SZ(tA)-1),0); float w=b.x*b.y*max(1e-3,1.-abs(dz(s)-z)/(.08+z*.03)); ac+=s.rg*w; ws+=w; } ac=mix(vec2(1.),ac/ws,smoothstep(.02,.4,ws)); } // a twig that the small picture missed is taken as free, else it would flicker between its own corners and those of the wall behind
  float ind=c.a, ao=ac.x; vec3 a3=vec3(ao); float al=.28*uRay.z; a3=max(a3,((a3*(2.0404*al-.3324)+(-4.7951*al+.6417))*a3+(2.7552*al+.6903))*a3); // light that bounces inside the corner
  vec3 kept=ind*a3+(1.-ind)*min(ac.y,mix(1.,ao,.6*uDark)); // after dark the direct light comes from wide screens and many lamps: under a shoe or a car little of it is left
  col*=kept;
#ifdef BOUNCE
  vec4 pt=texture2D(tP,VP(vUv)); if(uRay.x>0.&&pt.a<.5&&pt.r+pt.g+pt.b>.01){ vec2 bs=vec2(SZ(tB)), f=vUv*bs-.5, i=floor(f); f-=i; vec3 N=octD(texture2D(tG,VP(vUv)).rg), s=vec3(0.); float w=1e-4, m=texture2D(tB1,VP(vUv)).r, off=1./(z*uK.w*3.5/bs.y+.01);
    vec2 o=step(vec2(ign(gl_FragCoord.xy,uS.z),ign(gl_FragCoord.yx+11.,uS.z)),f); for(int k=0;k<4;k++){ ivec2 h=clamp(ivec2(i+o),ivec2(0),ivec2(bs)-1); vec4 q=texelFetch(tB,h,0); vec2 e=(vec2(h)+.5)/bs*2.-1.; float r=max(0.,1.-abs(dot(N,(uF+uR*e.x*uK.z+uU*e.y*uK.w)*q.a-D*z))*off); if(r>.3){ s=q.rgb; w=1.; break; } o=k==1?1.-o:vec2(1.-o.x,o.y); } // one of the four around by chance, the past frames make the mean; only a point of the same plane: the floor takes nothing from the wall beside it
    col=max(col+pt.rgb*pt.rgb*s/w*min(1.,w*20.)*uRay.x*mix(1.,clamp((1.-ao)/max(m,.02),.3,2.5),smoothstep(.02,.08,m)),col*.3); } // light that comes back from what stands around, less what the grid between the houses took to be there
#endif
#ifdef MIRROR
  if(uFog.w>0.){ vec4 g=texture2D(tG,VP(vUv)); if(g.a>.025&&g.b<uRay.y){ vec2 ts=vec2(SZ(tS)); vec4 s=vec4(0.); float sw=1e-4;
#if MIRROR>1
    { vec2 f=vUv*ts-.5, i=floor(f); f-=i; for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), b=mix(1.-f,f,o); vec4 v=texelFetch(tS,clamp(ivec2(i+o),ivec2(0),ivec2(ts)-1),0); float w=(b.x*b.y+.004)*step(0.,v.a); s+=v*w; sw+=w; } s/=sw; }
#else
    s=max(texelFetch(tS,ivec2(gl_FragCoord.xy),0),0.);
#endif
    if(s.a>.004){ s.rgb/=s.a; vec3 Nm=octD(g.rg); float up=Nm.z; float wide=smoothstep(.07,.15,g.b)*smoothstep(.8,.95,up)*clamp(uFog.w-1.,0.,1.); /* by night what shines is mirrored sharply only in puddles: the rough wet road has its streaks already. What stands dark before it is mirrored everywhere, or people float over the wet ground */ float ex=max(texelFetch(tE,ivec2(0),0).r,1e-3); s.rgb=min(s.rgb*(1.+(uFog.w-1.)*smoothstep(.2,.9,max(s.r,max(s.g,s.b))*ex)),vec3(3./ex)); 
      vec4 pm=texture2D(tP,VP(vUv)); vec3 m; if(pm.a>.5){ m=pm.rgb*pm.rgb; m/=max(1.-max(m.r,max(m.g,m.b)),.004); } else m=textureLod(uEnvC,envAt(uEye+D*z,reflect(normalize(D),Nm)),sqrt(g.b)*uEnvP.w).rgb*(1.-2.*pm.a); if(uFog.z>.5) m=litAll(m,reflect(normalize(D),Nm)); /* what the surface shows of the panorama already */ if(uTuK.w>1.&&pm.a<.5){ vec2 at, T; float s1, d1=tubeAt(uEye+D*z,at,s1,T); if(d1>-6.) m=mix(m,uTuC.rgb*.31831*(.75+.3*reflect(normalize(D),Nm).z)*smoothstep(-6.,1.5,d1),1.-exp(-max(d1,0.)/(uTuK.y*1.1))); }
      s.rgb-=m*kept; /* what a ray has met needs no guess about corners */ col=max(col+(max(s.rgb,0.)*mix(1.,.2,wide)+min(s.rgb,0.)*mix(1.,.85,wide))*s.a*g.a*uRay.w,col*.08); } } }
#endif
#endif
  float L=length(D)*z; if(uFog.z>.5&&L>8.){ float t=max(0.,(L-uFog.x)*uFog.y), V=1., M=1.; vec3 v=normalize(D); float z0=max(uEye.z,0.), z1=max(uEye.z+D.z*z,0.), h=abs(z1-z0)<.5?1.+uHigh.x*clamp((z0-uHigh.y)/uHigh.z,0.,1.):(rise(z1)-rise(z0))/(z1-z0), od=thick(t)*h, f=1.-exp(-od), g=1.-exp(-od-(L-8.)*uAir.x*h);
    if(uAir.z>.5&&uHigh.w<1.){ vec2 e=airAt(z).rg; M=e.g; V=mix(e.r,.75,uHigh.w); } else if(uAir.z>.5) V=.75; // uHigh.w: how far the shafts have been put to rest
    float tall=max(smoothstep(4.,70.,(z0+z1)*.5),smoothstep(250.,1200.,L)); /* far off, over a river, the air stands under the open sky, or the other bank ends in a hard dark edge in rain */ vec3 even, beam; airOf(v,tall,even,beam); col=col*(1.-f)+even*f+beam*V*g;
    if(uBeam.w>0.){ float p=1.36-1.2*dot(v,uSunV), k=max(V-.9*M,0.); vec3 s=uBeam.rgb*(k*(1.-exp(-uBeam.w*(L-8.)*h))/(p*sqrt(p))); float w=max(s.r,max(s.g,s.b)), top=.16/vEx; col+=s*(top/(top+w)); } } // the shafts themselves: dust and mist pass the sun on, most of it nearly straight ahead. Only what is brighter than the air around it counts, or a street towards a low sun would drown in milk, and never more than a sixth of white
  if(uGlow>0.) col+=airAt(z).rgb*uGlow; if(odd(col)) col=min(c.rgb,vec3(4e3)); // the sun lights the air from eight metres on (nearer it would be a hundredth of nothing, and a third of the picture is spared the work), the even haze only counts further off
  gl_FragColor=vec4(col,1.+leaf); }`;
export const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uFirst; ${DEC} vec3 g(vec2 o){ vec3 c=texture2D(t,vUv+o*uPx).rgb; return uFirst>.5?min(dec(c),vec3(60.)):c; } void main(){ vec3 o=(g(vec2(-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.))+g(vec2(0.))*2.)/6.; gl_FragColor=vec4(o,1.); }`;
export const UP = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.); s+=texture2D(t,vUv+o*uPx).rgb*2.; } s+=texture2D(t,vUv+vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv-vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv+vec2(0.,1.6)*uPx).rgb+texture2D(t,vUv-vec2(0.,1.6)*uPx).rgb; gl_FragColor=vec4(s/16.*uK,uK); }`;
