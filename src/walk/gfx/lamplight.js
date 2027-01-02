// Light after dark, as every material of the walk mode reads it: street lamps, shop windows, screens, cars, blinking lamps, lit rooms. GLSL, part of HEAD in shade.js, which also declares the uniforms of the lamps.
// Numbers: 1 = 4 lux on a surface; a white wall in 1 shines with 0.27 of the picture's units.
import * as THREE from 'three';
// the maps of the lamps: how wide they look (tangent), nearest and farthest depth
export const LAMP_TAN = 1.9, LAMP_NEAR = 0.7, LAMP_FAR = 22;
const v4s = (n, ...a) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(...a)) });
/** What shines close by besides the lamps with shadows. lamps.js and gfx/beams.js write it, shade.js hands it to every material. */
export const NIGHT = {
  uLampM: { value: null }, uLampN: { value: 0.002 }, // the picture of all lights in three tiles (lamps.js), half a texel of it
  uLm: v4s(4, 1, 1, 1, 1), // a wall of screens: how its light differs at this moment from its mean, which the picture holds
  uFr: v4s(4), uFn: v4s(4, 1, 0, 0.45, 2.9), uFc: v4s(4), // shop fronts: middle (x, y), half the width, bits: 1 not in the picture, 2, 4, 8 … who stands before it (whoStands) | direction out of the wall, lower and upper edge | brightness, faded in
  uFrN: { value: new THREE.Vector4(0, 0, 0, 0) }, uPp: v4s(6), // how many fronts, people, cars, rows of tubes | who walks there: place, half the width, height
  uTb: v4s(4), uTd: v4s(4, 1, 0, 0, 0), // rows of tubes over platforms, in halls and train cars (gfx/beams.js): a point on the row, half its length | its direction, how bright. How many: uFrN.w
  uCa: v4s(6), uCb: v4s(6, 1, 0, 0.6, 99), uCc: v4s(6), uCd: v4s(6), // cars: middle between the headlamps, how bright | direction, half the distance between the lamps, how far until something stands in the way | length, tail lamps: how bright, half their distance, height | who crosses the beam: tangent of his place and of half his width, how far; colour of the lamps
};
/** Notes for each shop front which of the people (uPp) can throw a shadow in its light, so that a pixel need not ask all six for all four. After lamps.js has placed the fronts. */
export function whoStands() {
  const F = NIGHT.uFr.value, A = NIGHT.uFn.value, P = NIGHT.uPp.value, n = NIGHT.uFrN.value; for (let f = 0; f < n.x; f++) { const r = F[f], a = A[f]; let m = r.w % 2; for (let i = 0; i < n.y; i++) { const dx = P[i].x - r.x, dy = P[i].y - r.y, g = dx * a.x + dy * a.y; if (g > 0.05 && g < 10 && Math.abs(dy * a.x - dx * a.y) < r.z + 2.5 + g * 1.4) m += 2 << i; } r.w = m; }
}
/** Low beams as the rules for cars want them: a flat upper edge just under the lamp, on the right a wedge that climbs, the brightest spot below it. u: to the left and up, as tangents. One lamp gives LAMP_CD in its brightest spot (1 = 4 cd). w: 0 a white lamp, 1 a warm one */
export const BEAM = /* glsl */ `const float LAMP_CD=1250.; vec3 lampCol(float w){ return mix(vec3(.90,1.,1.18),vec3(1.28,1.,.62),mod(w,2.)); } float bitOf(float w, float q){ return mod(floor(w/q+.001),2.); }
float beam(vec2 u){ float cut=-.010+.24*clamp(-u.x,0.,.11), e=smoothstep(cut+.014,cut-.010,u.y); vec2 a=(u-vec2(-.03,-.030))/vec2(.085,.022), b=(u-vec2(-.02,-.06))/vec2(.26,.055), c=(u-vec2(0.,-.14))/vec2(.55,.13); return e*(exp(-.5*dot(a,a))+.30*exp(-.5*dot(b,b))+.10*exp(-.5*dot(c,c)))+.004; }
float far2(vec2 u){ vec2 a=(u-vec2(0.,.004))/vec2(.070,.028), b=(u-vec2(0.,-.005))/vec2(.24,.060); return .95*exp(-.5*dot(a,a))+.28*exp(-.5*dot(b,b)); } /* what the high beam puts on top of it: straight ahead and above the edge */`;
/** How bright a lamp shines towards the ground place d (in lamp heights), 1 straight down. a.xy: along its road, a.z: 1 a cobra head, 2 a round lantern. cobra() and round() in lamps.js are the same. */
export const LAMPG = /* glsl */ `float lampG(vec2 d, vec4 a){ vec2 u=d*d; if(a.z>1.5){ float r=u.x+u.y, k=r/14.; return (1.+1.15*r/(1.+.3*r))/(1.+k*k); }
  vec2 q=vec2(dot(d,a.xy),d.x*a.y-d.y*a.x); u=q*q; vec2 v=u*u; bool r=q.y>0.; float x=u.x/7.3, y=u.y/(r?3.4:2.6); return (1.+.9*u.x/(1.+.3*v.x)+(r?.35*u.y/(1.+.5*v.y):0.))/(1.+x*x*x)*(r?1.:.3+.7/(1.+v.y/.1296))/(1.+y*y*y); }`;
export const LAMPS = /* glsl */ `uniform sampler2D uLampM; uniform float uLampN; uniform vec4 uLm[4], uFr[4], uFn[4], uFc[4], uFrN, uPp[6], uCa[6], uCb[6], uCc[6], uCd[6], uTb[4], uTd[4];
const vec3 LUM=vec3(.34,.52,.14);
float lampIn(vec3 w){ vec2 t=(w.xy-uLampB.xy)*uLampB.z, q=min(t,1.-t); return smoothstep(0.,.08,min(q.x,q.y)); }
// a tile of the picture seen from above: 0 what lamps and screens give to level ground (a: share of the screens) | 1 where along the ground their light comes from: x, y, all of it; and x for the low lights | 2 the low lights: shop windows, doors, kiosks (a: y of where from)
vec4 lampT(vec2 t, float k){ return texture2D(uLampM,vec2(t.x,(clamp(t.y,uLampN,1.-uLampN)+k)/3.)); }
vec4 lampA(vec3 w){ vec2 t=(w.xy-uLampB.xy)*uLampB.z; if(uLampB.w<=0.||t.x<0.||t.y<0.||t.x>1.||t.y>1.) return vec4(0.); vec2 q=min(t,1.-t); vec4 c=lampT(t,0.); return vec4((c.rgb+lampT(t,2.).rgb)*uLampB.w*smoothstep(0.,.08,min(q.x,q.y)),c.a); }
vec3 lampAt(vec3 w){ return lampA(w).rgb; }
// ---- the curves lamps.js draws the picture with, so that one light can be taken out of it and put back with a shadow
// how bright a lamp shines towards the ground place d (in lamp heights): a cobra head throws a wing along its road and little behind it, a lantern shines all round
${LAMPG}
float poolAt(vec2 d, vec4 s, vec4 a){ if(a.z<.5){ float x=length(d)/s.w, b=x*2.5, t=clamp((x-.6)*2.,0.,1.); b*=b; b*=b; return (1.-t*t*(3.-2.*t))/(1.+b); } // a lamp nobody knows more about
  float l=dot(d,d), r=1.+l/(s.z*s.z); return lampG(d/s.z,a)*inversesqrt(r)/r*clamp(3.-l*1.5306/(s.w*s.w),0.,1.); }
float wallAt(vec2 d, vec4 s, vec4 a){ float f=dot(d,a.xy), e=max(0.,abs(d.y*a.x-d.x*a.y)-a.w), D=length(vec2(f,e)); if(f<-1.5||D>=s.w) return 0.; float w=1.-D*D/(s.w*s.w); return w*w/(1.+D*D/200.)*(.62+.38*min(1.,D/9.))*(.25+.75*max(0.,f+1.5)/(D+1.5)); }
// a shop window f metres behind one, s metres to the side: x to level ground, y to somebody who faces it
vec2 frontAt(float f, float s, float W, vec2 z){ if(f<=0.||f>12.) return vec2(0.); float q=f*f, k=.8*(q+1.), u=W+s, v=W-s, h=max(0.,.7854*(u*inversesqrt(u*u+k)+v*inversesqrt(v*v+k))*min(1.,2.5-q/57.6)); return h*vec2(f*(inversesqrt(q+z.x*z.x)-inversesqrt(q+z.y*z.y)),1.6*inversesqrt(q+2.56)+.8*inversesqrt(q+.64)); }
// is something between the point and light i? Its map looks straight down from the lamp. A great screen hangs higher than its map is deep: what lies below that is free (cards that keep depth as a floating number, those of Apple, do not cut the number off at 1 by themselves and would leave the whole square dark). The farther up the thing that hides it, the wider the taps lie: sharp at the feet, soft at the head; a wall of screens has hardly any core shadow
float lampVis(int i, vec3 w, vec3 n, float size){ vec3 p=w+n*.03-uLs[i].xyz; float dz=-p.z-.02; if(dz<.8||uLt<=0.) return 1.; vec2 q=p.xy/(dz*LSP); float e=max(abs(q.x),abs(q.y)); if(e>.97) return 1.;
  vec2 o=vec2(float(i&1),float(i>>1)); float D=length(p), a=ignW(gl_FragCoord.xy+float(i)*7.)*6.2831, j=ignW(gl_FragCoord.yx+11.), hard=0., soft=0., tx=uLt*.5, r0=1.2*uLt/1024.; bool wide=size>1.;
  for(int k=0;k<6;k++){ a+=2.39996; bool h=k<2&&!wide; float t=h?0.:(wide?.12:.45)+(wide?1.9:1.3)*(float(k)+j)/6., f=t/max(D,2.), u=sqrt((float(k)+.5)/6.); vec2 c=(o+q*.5+.5)*uLt+vec2(cos(a),sin(a))*(r0+f*size*u/((1.-f)*dz*LSP)*tx); c=clamp(c,o*uLt+r0,(o+1.)*uLt-r0);
    float z=dz*(1.-f), s=texture(uCsm,vec3(c,min(.5+.5*(LFN.x-LFN.y/z),1.))); if(h) hard+=s; else soft+=s; }
  return mix(wide?soft/6.:min(hard*.5,soft*.25),1.,smoothstep(.85,.97,e)); }
vec3 gLd=vec3(0.); // the part of lampE that comes straight from one of those lights: corners do not darken it, what stands in its way does
uniform vec4 uBeac[3], uSpot, uSpotD; uniform vec3 uBeacC[3];
// lamps that blink on a car, and a searchlight from above
vec3 beacE(vec3 w, vec3 n){ vec3 s=vec3(0.); if(uBeac[0].w>0.) for(int i=0;i<3;i++){ if(uBeac[i].w<=0.) break; vec3 d=uBeac[i].xyz-w; float q=dot(d,d); if(q<1600.) s+=uBeacC[i]*(max(dot(n,d)*inversesqrt(q+.01),0.)*.85+.15)*(1.-q/1600.)/(5.+q); }
  if(uSpot.w>0.){ vec3 d=uSpot.xyz-w; float l=length(d), c=dot(d,-uSpotD.xyz)/l; s+=vec3(.93,.97,1.)*uSpot.w*smoothstep(uSpotD.w,mix(uSpotD.w,1.,.45),c)*max(dot(n,d)/l,0.); } return s; }
// The walls of houses do without what follows: their shaders ask for light at twenty places, and every one of them would carry all of it (a tenth to a fifth more to compile, and loops that find nothing for every pixel of a wall). No shop window shines on its own wall, and what falls on the house next door is in the picture. FADE: only the materials of houses have it
#if defined(FADE) || defined(HOUSE)
#define WALLS
#else
// ---- a shop front close by as what it is, an upright rectangle that glows: Lambert's formula for polygons, with the horizon as Heitz, Dupuy, Hill and Neubelt do it (Real-time polygonal-light shading, 2016)
vec3 edgeF(vec3 a, vec3 b){ float x=dot(a,b), y=abs(x), v=(.8543985+(.4965155+.0145206*y)*y)/(3.417594+(4.1616724+y)*y); return cross(a,b)*(x>0.?v:.5*inversesqrt(max(1.-x*x,1e-7))-v); }
float frontE(vec3 w, vec3 n, vec4 r, vec4 a){ vec3 p=vec3(r.xy-w.xy,a.z-w.z), X=vec3(-a.y,a.x,0.)*r.z, Z=vec3(0.,0.,a.w-a.z), A=normalize(p-X), B=normalize(p+X), C=normalize(p+X+Z), D=normalize(p-X+Z);
  vec3 F=edgeF(B,A)+edgeF(C,B)+edgeF(D,C)+edgeF(A,D); float l=length(F); return 3.1416*max((l*l+dot(n,F))/(l+1.),0.); }
// who stands between: every walker throws a shadow on the window as seen from the point, wide and dense at his heels, narrow and weak at the kerb. f, s: where the point is before the window
float folk(float z, float f, float s, vec4 r, vec4 a){ int who=int(r.w+.5); if(who<2) return 1.; float v=1., m=1.6*f+.4, lo=max(-r.z,s-m), hi=min(r.z,s+m); if(hi<=lo) return 1.;
  for(int i=0;i<6;i++){ if((who&(2<<i))==0) continue; vec4 q=uPp[i]; vec2 e=q.xy-r.xy; float g=dot(e,a.xy), b=f-g; if(g<.05||b<q.z*.7) continue; float k=f/b, c=s+(e.y*a.x-e.x*a.y-s)*k, h=q.z*k, x=min(c+h,hi)-max(c-h,lo); if(x<=0.) continue; v*=1.-min(x/(hi-lo),1.)*clamp((z+(q.w-z)*k-a.z)/(a.w-a.z),0.,1.); } return v; }
// ---- cars close by. uCd.w in bits: 1 warm lamps, 2 the high beam is on, 4 it backs up, 8 and 16 the indicator to its left and right burns
${BEAM}
vec3 carE(int i, vec3 w, vec3 n){ vec4 a=uCa[i], b=uCb[i]; vec2 d=w.xy-a.xy; float X=dot(d,b.xy), Y=b.x*d.y-b.y*d.x; vec3 N=vec3(dot(n.xy,b.xy),b.x*n.y-b.y*n.x,n.z);
  if(X>.2){ float side=abs(Y)/(X*1.1+1.5), hi=bitOf(uCd[i].w,2.); if(a.w<=0.||X>70.+60.*hi||side>1.) return vec3(0.); float Z=w.z-a.z, s=0.; for(int k=0;k<2;k++){ float y=Y-(k==0?b.z:-b.z), q=X*X+y*y+Z*Z; vec2 u=vec2(y,Z)/X; s+=(beam(u)+(hi>.5?far2(u):0.))*(max(-dot(N,vec3(X,y,Z)),0.)*inversesqrt(q)+.17*smoothstep(.8,.95,N.z)*step(Z,0.))/(q+.4); /* the grains of a roadway stand up into light that comes in flat: more of it comes back than from a smooth plane */ } if(s<=0.) return vec3(0.);
    s*=(1.-smoothstep(.05,.35,X-b.w)*smoothstep(1.2,.8,abs(Y*b.w/X)))*smoothstep(1.,.7,side)*smoothstep(.2,.7,X); vec4 o=uCd[i]; if(o.z>0.) s*=1.-smoothstep(o.z+.12,o.z+.4,X)*smoothstep(o.y*1.3,o.y*.75,abs(Y/X-o.x)); return lampCol(o.w)*(s*a.w*LAMP_CD*(1.-smoothstep(45.+45.*hi,70.+60.*hi,X))); }
  vec4 t=uCc[i]; X=-X-t.x; Y=abs(Y); if(t.y<=0.||X<0.||X>12.||Y>9.) return vec3(0.); vec3 to=vec3(X,min(Y,t.z)-Y,t.w-w.z); float sy=b.x*d.y-b.y*d.x, m=uCd[i].w; if(sy<0.) to.y=-to.y; float q=dot(to,to), r=inversesqrt(q); return (vec3(1.,.045,.025)*t.y+(m>3.5?vec3(.92,1.,1.12)*13.*bitOf(m,4.)+vec3(1.,.36,.03)*15.*smoothstep(-.2,.9,sy*(bitOf(m,8.)-bitOf(m,16.))+min(bitOf(m,8.),bitOf(m,16.)))*step(.5,bitOf(m,8.)+bitOf(m,16.)):vec3(0.))*a.w)*(max(dot(N,to)*r*.9+.1,0.)*X*r*smoothstep(.0,.35,X)/(q+.25)*smoothstep(12.,7.,X)*smoothstep(9.,5.,Y)); }
// rows of tubes overhead, as endless lines with a housing above them: brow, shoulders and hair in the light, chin and hands in the shade
vec3 tubeE(vec3 w, vec3 n){ float s=0.; for(int i=0;i<4;i++){ if(float(i)>=uFrN.w) break; vec4 a=uTb[i], b=uTd[i]; vec3 d=a.xyz-w; float t=dot(d.xy,b.xy); d.xy-=b.xy*t; float q=dot(d,d)+.06, D=sqrt(q), e=.5*((a.w+t)*inversesqrt((a.w+t)*(a.w+t)+q)+(a.w-t)*inversesqrt((a.w-t)*(a.w-t)+q)); s+=b.z*e*max(dot(n,d)/D*.94+.06,0.)/D*smoothstep(-.32,.12,d.z/D); } return vec3(1.,.975,.90)*s; }
// whoever is in the bus one rides in is lit by its two rows of tubes, as its walls are (vehicles/hero-material.js); x < 0: not in there
vec3 cabE(vec3 w, vec3 n){ if(uCabB.w<=0.) return vec3(-1.); vec3 p=(uCab*vec4(w,1.)).xyz; if(abs(p.y)>uCabB.x||abs(p.x)>uCabB.y||p.z<.3||p.z>uCabB.z) return vec3(-1.); vec3 m=mat3(uCab)*n; float e=.40+.10*m.z, y=uCabB.x-.36; for(int i=0;i<2;i++){ vec2 D=vec2((i==0?-y:y)-p.y,uCabB.z+.02-p.z); float l=length(D); e+=.66*max(dot(m.yz,D/l)+.06,0.)/(l+.30); } return vec3(1.,.955,.88)*uCabB.w*e*mix(1.,.2,smoothstep(uCabX-1.,uCabX+.7,p.x)); }
#endif
// ---- all of it on one surface
vec3 lampE(vec3 w, vec3 n){ gLd=vec3(0.);
#ifndef WALLS
  if(uUnder>.5){ if(uFrN.w<=0.) return vec3(0.); vec4 b=vec4(n.xy,n.z,1.); gLd=tubeE(w,n); return gLd-.55*max(vec3(dot(uOpen[0].yzwx,b),dot(uOpen[1].yzwx,b),dot(uOpen[2].yzwx,b)),0.); } // the even light of a station stands for its tubes: where one knows where they hang, half of it comes from there
  { vec3 cab=cabE(w,n); if(uUnder<=.5&&cab.x>=0.) return cab; }
#endif
  if(uUnder>.5||uLampB.w<=0.) return vec3(0.); float on=uLampB.w, lv=length(n.xy), up=max(n.z,0.), wz=max(w.z,0.); vec2 t=(w.xy+n.xy*.35-uLampB.xy)*uLampB.z, m=min(t,1.-t); float in_=smoothstep(0.,.08,min(m.x,m.y));
  vec4 a0=vec4(0.), f=vec4(0.), b0=vec4(0.); if(in_>0.){ a0=lampT(t,0.); f=lampT(t,1.)*on*in_; b0=lampT(t,2.)*on*in_; a0.rgb*=on*in_; } vec3 c=a0.rgb, l=b0.rgb, F=f.xyz; vec2 G=vec2(f.w,b0.w);
  vec3 away=beacE(w,n)+on*(vec3(1.,.88,.72)*.13*(1.-in_)*exp(-wz*.12)+uTown*(1.-.6*gCov)*(.75+.25*n.z)*exp(-wz*.012)) // the glow of a city that never sleeps
    +(c*.075*exp(-wz*.08)+l*.10*exp(-wz*.22))*(1.-.45*n.z); // and what the lit ground throws back
  for(int i=0;i<4;i++){ if(float(i)>=uLn) break; vec4 a=uLd[i], s=uLs[i]; float k=uLc[i].w; if(k<=0.) continue; vec2 d=w.xy+n.xy*.35-s.xy; bool wide=a.w>0.; float P=wide?wallAt(d,s,a):poolAt(d,s,a); vec3 col=uLc[i].rgb*on*k, to=s.xyz-w; float g=0., q=dot(to,to), L=dot(col,LUM)*P; if(P<.002&&(wide||q>s.w*s.w*2.)) continue;
    c=max(c-col*P,0.); if(wide){ vec2 T=vec2(-a.y,a.x), e=d-T*clamp(dot(d,T),-a.w,a.w); float D=length(e)+1e-3; e*=L*min(1.5,.35+D/11.)/D; F.xy+=e; F.z-=length(e); } else { d*=L/(a.z<.5?6.:s.z); F.xy+=d; F.z-=length(d); }
    if(wide){ vec2 T=vec2(-a.y,a.x); vec3 t2=to; t2.xy+=T*clamp(-dot(to.xy,T),-a.w,a.w); t2.z=max(t2.z,2.5); g=P*(.16+1.05*max(dot(n,normalize(t2))*.85+.15,0.))*exp(-max(w.z-8.,0.)*.04); }
    else if(a.z<.5){ if(to.z<=.3) continue; vec3 l2=to*inversesqrt(q); float u2=min(s.z/max(to.z,1.),2.2); g=poolAt((w.xy-s.xy)*u2,s,a)*u2*u2*min(max(dot(n,l2),0.)/max(l2.z,.3),2.2)*smoothstep(.06,.3,l2.z); }
    else { float u2=a.z>1.5?.32:0.; if(to.z>.08) u2=max(lampG(-to.xy/to.z,a),u2); g=u2*max(dot(n,to),0.)*s.z*s.z/(max(q,2.)*sqrt(max(q,2.)))*clamp(3.-dot(to.xy,to.xy)*1.5306/(s.w*s.w),0.,1.); } // a lamp as a point: brighter the nearer, dark above its shade
    if(g>.003){ vec3 v=col*g*lampVis(i,w,n,wide?min(a.w*1.3,7.):.42); if(wide) v*=uLm[i].rgb; gLd+=v; away+=v; } }
#ifndef WALLS
  for(int i=0;i<4;i++){ if(float(i)>=uFrN.x) break; vec4 r=uFr[i], a=uFn[i]; float k=uFc[i].w; if(k<=0.) continue; vec2 T=vec2(-a.y,a.x), d=w.xy-r.xy; float x=dot(d,a.xy), s=dot(d,T); if(x<-.5||x>12.||abs(s)>r.z+12.) continue; vec3 col=uFc[i].rgb*on*k;
    d+=n.xy*.35; float x2=dot(d,a.xy), s2=dot(d,T), o=s2-clamp(s2,-r.z*.7,r.z*.7); vec2 A=frontAt(x2,s2,r.z,a.zw), h=(a.xy*x2+T*o)*inversesqrt(x2*x2+o*o+1e-4); if((int(r.w+.5)&1)==0){ l=max(l-col*A.x,0.); G+=dot(col,LUM)*A.y*h; }
    if(x<.015) continue; float e=n.z>.9&&w.z<.3?max(A.x*n.z-A.y*dot(n.xy,h),0.):frontE(w,n,r,a)*clamp(3.-x*.25,0.,1.); if(e>.0008){ vec3 v=col*e*folk(w.z,x,s,r,a); gLd+=v*.7; away+=v; } }
  for(int i=0;i<6;i++){ if(float(i)>=uFrN.z) break; vec3 v=carE(i,w,n); gLd+=v; away+=v; }
  if(uFrN.w>0.){ vec3 v=tubeE(w,n)*on*.67; gLd+=v; away+=v; } // a platform in the open
#endif
  // the rest comes from the picture: level ground as it stands there, upright things by the side the light flows from; between two lamps it comes from both sides. Lamps light the lower floors and leave the rest of a house to the dark, shop windows only what stands on the street, screens reach high up
  float L=dot(c,LUM)+.004, S=length(F.xy), sd=min((max(dot(n.xy,F.xy),0.)+.318*max(F.z-S,0.)*lv)/L,3.), L2=dot(l,LUM)+.004, s2=min(max(dot(n.xy,G),0.)/L2,6.);
  return c*(up+sd)*mix(1.-.96*smoothstep(4.5,9.,w.z),exp(-max(w.z-6.,0.)*.05),a0.a)*(1.-.6*gCov*smoothstep(4.,2.5,w.z))+l*(up+s2)*smoothstep(4.2,2.3,w.z)+away; }
// which rooms of an office house burn at night: whole floors, then groups of rooms of one tenant, then somebody who works late; x how bright, y the tone of the lamps from warm to cool
float nlh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec2 burns(vec2 id, float seed, float share){ float f=id.y+floor(seed*97.)*64.+.5, a=nlh(vec2(f,3.7)), w=3.+floor(nlh(vec2(f,9.1))*6.), g=nlh(vec2(floor((id.x+floor(a*31.))/w)+.5,f)), r=nlh(vec2(id.x*1.7+.3,f)), all=step(a,share*.28), some=(1.-all)*step(g,share*.55);
  return vec2(all*step(r,.94)*(.7+.3*r)+some*step(r,.86)*(.4+.6*r)+(1.-all-some)*step(r,share*.10)*.5,mix(nlh(vec2(floor(g*71.),f)),.45+.5*nlh(vec2(seed*61.,7.)),max(all,.5))); }
// the lamps in a mirror: paint, glass, leather and wet things show the lamps and shop windows around them where the ray goes, small and sharp or wide and soft; a dull surface shows a little of what is above it
float lobeR(float c, float a){ float s=min(.5/(a*a+1e-5)-.5,380.); return (s+1.)*.159*exp2(-1.4427*s*(1.-c)); }
vec3 lampR(vec3 w, vec3 R, float rough){ if(uUnder>.5||uLampB.w<=0.) return vec3(0.); float on=uLampB.w, a=max(rough*rough,.03); vec2 t=(w.xy-uLampB.xy)*uLampB.z, m=min(t,1.-t); float in_=smoothstep(0.,.08,min(m.x,m.y)); vec3 c=vec3(0.);
  if(in_>0.){ vec4 a0=lampT(t,0.), f=lampT(t,1.), b0=lampT(t,2.); vec3 l=vec3(f.xy,dot(a0.rgb,LUM)+.02), g=vec3(f.w,b0.w,dot(b0.rgb,LUM)*.35+.02); float ll=length(l), lg=length(g), k=max(a,.16), d=.8*smoothstep(.15,.5,rough); // the direction most light comes from; what is polished shows single lamps, not the mean of them
    c=on*in_*(a0.rgb*(.03+min(ll/l.z,2.5)*lobeR(dot(R,l)/ll,k)*d)+b0.rgb*(.03+min(lg/(dot(b0.rgb,LUM)+.02),3.)*lobeR(dot(R,g)/lg,max(k,.3))*d)*smoothstep(4.2,2.3,w.z)); }
  float g=w.z<.17?1.-smoothstep(.1,.5,uWet):1.; if(rough>.62||g<=0.) return c; vec3 o=vec3(0.); // on wet ground streaks.js draws them, longer and broken
  for(int i=0;i<4;i++){ if(float(i)>=uLn) break; vec4 s=uLs[i], d=uLd[i]; if(d.w>0.||uLc[i].w<=0.) continue; vec3 to=s.xyz-w; float q=dot(to,to), x=dot(R,to)*inversesqrt(q); if(x<.6) continue; o+=uLc[i].rgb*on*uLc[i].w*(d.z>.5&&to.z>.08?lampG(-to.xy/to.z,d):.4)*s.z*s.z/max(q,2.)*lobeR(x,a+.02); }
  for(int i=0;i<4;i++){ if(float(i)>=uFrN.x) break; vec4 r=uFr[i], n=uFn[i]; float dn=dot(R.xy,n.xy), x=dot(w.xy-r.xy,n.xy); if(uFc[i].w<=0.||dn>-.02||x<=0.||x>30.) continue; float k=-x/dn; vec3 h=w+R*k; float b=.05+k*a*1.4, s=(h.y-r.y)*n.x-(h.x-r.x)*n.y; // a window mirrors as a bright strip, softer the duller the paint and the farther it is
    vec2 e=smoothstep(vec2(-b),vec2(b),vec2(r.z-abs(s),min(h.z-n.z,n.w-h.z))), z=min(vec2(1.),vec2(r.z,(n.w-n.z)*.5)/b); o+=uFc[i].rgb*on*uFc[i].w*.55*e.x*e.y*z.x*z.y; } return c+o*g; }`;
