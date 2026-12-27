// The rivers, the harbour and the lakes in the parks: one wide surface at the height of the tide, cut out by the city's shoreline.
// Close by the quays of the ground mesh stand in front of it; farther out a coarse picture of the shore (metres to land, 27 m per point) says where land begins.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { hills } from '../height.js';
import { HILL } from './hills.js';
import { risen } from './gfx/past.js';
import { createBoats } from './icons/bridges/boats.js';
import { GLSL_SEEN as GLSL_SKY } from './gfx/atmo.js'; // the picture of the finished sky with its clouds
import { DEC } from './gfx/film.js';
import { createWaves, swell, GLSL_SWELL } from './gfx/waves.js';
import { year } from '../year.js';
import { wind } from './gfx/wind.js';
import { createSpray } from './gfx/spray.js';
import { loadShore } from './shore.js';
import { PLANE, GLSL_PLANE } from './gfx/planar.js';

export const TIDE = -1.45;
const SHORE = 'uniform sampler2D uShore; uniform vec4 uShoreB; float shoreAt(vec2 p){ vec2 t=vec2(p.x-uShoreB.x,uShoreB.y-p.y)/uShoreB.zw; return t.x<0.||t.y<0.||t.x>1.||t.y>1.?200.:(texture2D(uShore,t).r-.502)*510.; }\n';
// close to the player the long waves lift the surface itself; farther out only its slopes are left of them
const VERT = `varying vec3 vWpos; varying vec2 vRel; uniform vec2 uEyeP; ${GLSL_SWELL}
#ifndef POND
${SHORE}
#endif
void main(){ vec4 q=modelMatrix*vec4(position,1.); vRel=q.xy-uEyeP;
#ifndef POND
  float r=length(vRel); if(r<120.) q.z+=swell(vRel,(1.-smoothstep(35.,115.,r))*mix(.35,1.,smoothstep(4.,120.,shoreAt(q.xy)))).z;
#endif
  vWpos=q.xyz; /*hill:level 1.45*/gl_Position=projectionMatrix*viewMatrix*q; }`;
const BOATS = 4;
const FRAG = /* glsl */ `
uniform sampler2D tSky, uTile[TILES]; uniform vec3 uTileO[TILES]; uniform vec2 uTileR[TILES]; uniform vec4 uTileW; varying vec2 vRel; uniform float uNear, uIce; uniform vec3 uWind; uniform vec4 uBoat[4], uBoatV[4];
#ifndef FEW
#ifdef POND
#define FAR1 11
#define LONG1 160.
${GLSL_PLANE}#else
#define FAR1 12
#define LONG1 2500.
#endif
uniform sampler2D tPast, tLin; uniform mat4 uPast; uniform float uPastOn;
#endif
${GLSL_SKY}
// value and slope of a smooth noise
vec3 wn(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*(3.-2.*f), d=6.*f*(1.-f); float a=hash2(i), b=hash2(i+vec2(1.,0.)), c=hash2(i+vec2(0.,1.)), e=hash2(i+vec2(1.,1.)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y, d*vec2(b-a+(a-b-c+e)*u.y, c-a+(a-b-c+e)*u.x)); }
${SHORE}${GLSL_SWELL}
#ifndef FEW
// what stands on the shore, seen in the water: the last finished picture. How far a mirrored ray runs until it meets something there; 0: it meets nothing
${DEC}
// the water itself does not count: seen flat, one point of the picture holds many metres of it. So whatever is found has to stand higher than the water
bool dry(vec3 w, float at, float d){ return mix(uEyeW.z,w.z,d/at)>-1.25+distance(w,uEyeW)*.003; }
float reach(vec3 P, vec3 R, float z0){ // every pixel takes the same steps: steps of its own made one meet a pier and the next one miss it, which stood on the water as dots
  float l=1.05, last=0., g=1.75; vec4 q; vec2 c; for(int i=0;i<FAR1;i++){ q=uPast*vec4(P+R*l,1.); c=q.xy/q.w*.5+.5; if(q.w<.1||c.x<0.||c.x>1.||c.y>1.||c.y<0.) return 0.; float d=textureLod(tLin,c,0.).r, e=q.w-d;
    if(e>0.&&d<9e4&&d>z0&&e<(l-last)*1.3+d*.04+2.&&dry(P+R*l,q.w,d)){ float a=last, b=l; for(int k=0;k<4;k++){ float m=(a+b)*.5; q=uPast*vec4(P+R*m,1.); if(q.w>textureLod(tLin,q.xy/q.w*.5+.5,0.).r) b=m; else a=m; } return b; }
    last=l; l*=g; } return 0.; }
// what the picture shows at a place that far away; a: how sure. Something much nearer that hides it, or the sky beyond it, does not count
vec4 seen(vec3 w){ vec4 q=uPast*vec4(w,1.); if(q.w<.1) return vec4(0.); vec2 c=q.xy/q.w*.5+.5, m=smoothstep(vec2(0.),vec2(.10,.05),min(c,1.-c)); float s=m.x*m.y; if(s<=0.) return vec4(0.); float d=textureLod(tLin,c,0.).r; if(d>9e4||d<q.w*.6-3.||!dry(w,q.w,d)) return vec4(0.); return vec4(min(dec(textureLod(tPast,c,0.).rgb),vec3(60.)),s); }
// What stands in that direction, however far: the shore, its trees and houses as the picture shows them there. A ray that finds nothing on its way ends here and not in the sky: one point took the bright sky and the next one a tree, and the far lake stood full of white grains.
// z0: how deep in the picture the water lies here: whatever is nearer (the walker, a rail, a trunk on this bank) hides the shore behind it, and one looks past it on the side where it ends sooner. a: how sure; un: how little the picture can say (beside it, above it, or hidden)
vec4 away(vec3 P, vec3 R, float z0, out float un){ un=1.; vec3 w=P+R*LONG1; vec4 q=uPast*vec4(w,1.); if(q.w<.1) return vec4(0.); vec2 c=q.xy/q.w*.5+.5; float over=max(c.y-.985,0.), side=smoothstep(0.,.06,min(c.x,1.-c.x)), s=side*(1.-smoothstep(.02,.30,over)); un=1.-side; if(s<=0.||c.y<0.) return vec4(0.); c.y=min(c.y,.985); float d=textureLod(tLin,c,0.).r;
  if(d<=z0){ float x=c.x, o=.018; for(int k=0;k<6&&d<=z0;k++){ c.x=x+o; if(c.x>.99||c.x<.01) c.x=x-o; d=textureLod(tLin,c,0.).r; o=o>0.?-o:.022-o*1.35; } if(d<=z0){ un=1.; return vec4(0.); } } if(d>9e4) return vec4(0.); un=1.-s; if(!dry(w,q.w,d)) return vec4(0.); return vec4(min(dec(textureLod(tPast,c,0.).rgb),vec3(60.)),s); }
// the middle of slice u of a bell curve
float bell(float u){ float a=min(u,1.-u), r=sqrt(-2.*log(max(a,1e-4))), t=r-(2.30753+.27061*r)/(1.+.99229*r+.04481*r*r); return u<.5?-t:t; }
#endif
/** The wall that holds the land: seen where the land beyond hides the water. h: height over the water, u: metres along it. */
vec3 quay(float h, vec2 p, float px){ float u=dot(p,vec2(.7,.71)), k=hash2(floor(p/61.)), f=1.-smoothstep(.1,.5,px); vec3 c=k<.45?vec3(.20,.19,.17):k<.75?vec3(.27,.255,.23):vec3(.105,.085,.066); c*=.8+.35*wn(vec2(u*.35,h*1.3)).x; if(k>=.75) c*=mix(.7,.45+.55*smoothstep(.08,.2,abs(fract(u/.42)-.5)),f); else c*=1.-.35*f*step(abs(fract(u/6.1)-.5),.012);
  float w=wn(vec2(u*.21,3.)).x*.25; c=mix(vec3(.028,.036,.018),c,smoothstep(.42,.72,h-w)); return mix(c*.55,c,smoothstep(.0,.9,h)); } // green and black as high as the tide comes
void main(){
  vec3 to=uEyeW-vWpos; float dist=length(to); vec3 V=to/dist; float s=
#ifdef POND
  0.,
#else
  shoreAt(vWpos.xy),
#endif
  px=sqrt(length(dFdx(vWpos.xy))*length(dFdy(vWpos.xy)));
#ifndef POND
  float in0=mix(-40.,0.,smoothstep(uNear*.6,uNear,dist)); if(s<in0){ // where the ground mesh is loaded, it cuts the edge itself
    vec2 fl=normalize(-V.xy); float e=6., sl=(shoreAt(vWpos.xy-fl*e)-s)/e, back=-s/max(sl,.08), h=back*V.z/max(length(V.xy),1e-3); if(sl<.02||h>1.42||in0<-2.) discard;
    vec3 n=vec3(-fl,.15), c=quay(h,vWpos.xy-fl*back,px), E2=volE(vWpos+vec3(-fl*back,1.),vec3(0.,0.,1.))*.62+uSunE*max(dot(normalize(n),uSunV),0.)*.7+lampE(vWpos,vec3(0.,0.,1.))*.4; gl_FragColor=vec4(c*E2*.3183,.6);
    #ifdef TWO
      gB=vec4(octN(normalize(n)),.8,0.);
    #endif
    return; }
#endif
  float open=smoothstep(4.,120.,s), T=uTime, U=uWind.z*(1.+.5*uRain), sh=clamp(s,0.,1e3);
#ifdef POND
  open=0.; U*=.36;
#endif
  vec2 w=vWpos.xy, wd=uTileW.xy, ws=vec2(-wd.y,wd.x), q=vec2(dot(w,wd),dot(w,ws)), g=vec2(0.); float lost=0., crest=0.;
  // gusts darken the water in fields, slicks lie smooth between them; the tide draws both out
  float gust=wn(q*vec2(.011,.0052)+vec2(-T*.045,0.)).x*.6+wn(q*vec2(.037,.019)+vec2(-T*.11,3.)).x*.4, slick=smoothstep(.62,.80,wn(q.yx*vec2(.0031,.017)+vec2(T*.004,7.)).x), calm=mix(1.,.55,slick*(1.-smoothstep(9.,14.,U))), str=uTileW.z*mix(.55,1.4,gust)*calm;
#ifdef POND
  str*=.36;
#endif
  // the waves of all sizes: small pictures that repeat (gfx/waves.js). What is too small for the picture is not lost: the smaller copies of those pictures say how rough it makes the surface
  #define WAVES(I,K,A) { vec2 r=uTileR[I]; vec4 v=texture2D(uTile[I],(vec2(dot(vRel,r),dot(vRel,vec2(-r.y,r.x)))*uTileO[I].z+uTileO[I].xy)*K); float a=(A); g+=(r*v.x+vec2(-r.y,r.x)*v.y)*a; lost+=max(v.a-dot(v.xy,v.xy),0.)*a*a; crest+=v.z*a; }
#ifdef FEW
  WAVES(0,1.,str*(.35+.65*open)) WAVES(1,1.,str) WAVES(1,5.,str*.9)
#else
  WAVES(1,1.,str*(.35+.65*open)) WAVES(2,1.,str) WAVES(3,1.,str) if(px<.05) WAVES(3,4.,str*.8) else lost+=.0056*str*str;
  #ifndef POND
  WAVES(0,1.,str*open)
  #endif
#endif
#ifndef POND
  { vec3 l=swell(vRel,mix(.35,1.,open)); float k=1.-smoothstep(2.,6.,px); g+=l.xy*k; crest+=l.z*k; lost+=dot(l.xy,l.xy)*(1.-k*k); }
#endif
  float foam=0.;
#ifndef POND
  // the wake of a boat: two arms of steep short waves at 19.5 degrees, waves across between them, white water behind the stern. uBoat: x, y, length, how fast; uBoatV: its heading, half its width
  for(int i=0;i<BOATS;i++){ vec4 b=uBoat[i], v=uBoatV[i]; if(b.w<.4) continue; vec2 r=w-b.xy; float a=-dot(r,v.xy)+b.z*.5, o=dot(r,vec2(-v.y,v.x)); if(a<-2.||a>1100.||abs(o)>a*.42+v.z*2.+4.) continue; float fade=exp(-a/(90.+b.w*42.)), lam=b.w*b.w*.64, L=max(lam*.34,1.6), arm=a*.354+v.z*.7, da=(abs(o)-arm)/(1.6+a*.045), ph=6.2832*(a*.62+abs(o)*.88)/L, near=1.-smoothstep(L*.12,L*.42,px); vec2 out1=normalize(vec2(-v.y,v.x)*sign(o)-v.xy*.7);
    float A=exp(-da*da)*fade*min(b.w*.030,.22), B=smoothstep(arm,arm*.4,abs(o))*fade*min(b.w*.012,.07); g+=out1*cos(ph)*A*near-v.xy*cos(6.2832*a/max(lam,3.)-o*o*.02/max(L,1.))*B*(1.-smoothstep(lam*.1,lam*.4,px)); lost+=(A*A+B*B)*.5*(1.-near);
    float st=smoothstep(v.z*1.15+a*.035,v.z*.35+a*.012,abs(o))*exp(-max(a-b.z,0.)/(16.+b.w*13.))*step(b.z*.86,a), bow=exp(-da*da*2.6)*exp(-a/(b.z*1.7+4.))*step(0.,a), fn=wn(w*.8+vec2(T*.2)).x*.55+wn(w*2.7).x*.45; foam=max(foam,(smoothstep(.25,.75,fn+st*.75-.42)*st+bow*smoothstep(.35,.7,fn+.15))*min(1.,b.w*.22)); lost*=1.-.55*st; }
  // wash at the foot of the walls, crests that break when it blows, lines of froth
  { float n1=wn(w*.23+vec2(T*.06,-T*.05)).x, n2=wn(w*1.7-vec2(T*.13,0.)).x, lap=.5+.5*sin(T*.9+n1*9.), e=in0>-2.?1.-smoothstep(.2,1.3+1.6*lap*n1,sh):0.;
#ifndef FEW
    if(uPastOn>.5&&dist<140.){ float a0=wn(w*1.9-T*.13).x*3., j1=wn(w*3.3+T*.21).x; /* uneven with the water, not with the picture, where it showed as a grid of dots */ for(int i=0;i<4;i++){ float a=a0+float(i)*1.5708; vec4 q=uPast*vec4(vWpos+vec3(vec2(cos(a),sin(a))*(.25+1.1*lap*n1+.5*j1),.32),1.); vec2 c=q.xy/q.w*.5+.5; if(q.w>.1&&min(c.x,c.y)>0.&&max(c.x,c.y)<1.){ float d=textureLod(tLin,c,0.).r; e+=.4*smoothstep(0.,.3,q.w-.04-px*6.-d)*step(q.w-1.6-q.w*.02,d); } /* px: from high up one point of the picture before holds metres of water */ } e=min(e,1.)*(1.-smoothstep(90.,140.,dist)*step(in0,-2.)); e*=mix(smoothstep(.34,.70,wn(w*4.3-vec2(T*.3,0.)).x*.5+wn(w*10.7).x*.32+wn(w*23.).x*.18+(e-.5)*.24),.5,smoothstep(.03,.2,px)); /* froth is torn */ }
#endif
    foam=max(foam,e*smoothstep(.45,.8,n1*.4+n2*.6+.12)*.55); if(U>6.5){ float hi=.235-.010*min(U-6.5,7.), cap=smoothstep(hi,hi+.13,crest/uTileW.z), torn=wn(q*vec2(2.1,.8)-vec2(T*.7,0.)).x*.45+wn(w*4.7).x*.33+wn(w*11.).x*.22, rags=wn(q*vec2(.5,1.5)-vec2(T*.35,0.)).x*.5+wn(w*1.7).x*.3+wn(w*3.9).x*.2; foam=max(foam,cap*mix(.6*smoothstep(.40,.66,rags+cap*.10),smoothstep(.40,.64,torn*.6+rags*.4+cap*.10),smoothstep(.5,.06,px))*min(1.,(U-6.5)*.3)); } /* the highest crests break, two or three in a hundred square metres, into torn white, not into spots */ foam=max(foam,(1.-smoothstep(.02,.09,abs(wn(q.yx*vec2(.012,.05)+3.).x-.5)))*smoothstep(.62,.9,n2)*smoothstep(1.2,.1,px)*(.03+.24*smoothstep(5.5,9.,U))*open*mix(.5,smoothstep(.42,.68,wn(w*8.3).x*.6+wn(w*21.).x*.4),smoothstep(.2,.05,px))); }
#endif
  if(uRain>.05){ if(px<.045){ for(int i=0;i<2;i++){ vec2 p=w*(3.2+float(i)*1.9)+float(i)*7.7, c=floor(p); vec2 h=vec2(hash2(c),hash2(c+31.)); float t=fract(T*1.35+h.x*17.), r; vec2 d=fract(p)-.25-.5*h.yx; r=length(d); float a=step(fract(h.x*91.7+floor(T*1.35+h.x*17.)*.37),uRain*.8); g+=d/max(r,1e-3)*sin((r-t*.42)*70.)*exp(-abs(r-t*.42)*26.)*(1.-t)*.62*a; } } lost+=.010*uRain; }
  float white=0.;
#ifdef POND
  white=uIce; if(uIce>0.){ float rim=wn(w*.17).x*.7+wn(w*.9).x*.3; white=smoothstep(.25,.5,uIce*1.25-rim*.5); g=mix(g,(wn(w*.9).yz*.010+wn(w*5.).yz*.006)*(1.-smoothstep(.1,.8,px)),white); lost=mix(lost,.0045,white); } // a skin of ice, with water left open where it moves
#endif
  float sg2=lost*.5+.0003, gx=length(g); vec3 N=normalize(vec3(-g,1.));
  float nv=max(dot(N,V),.03), sg=sqrt(sg2), F; // sg: how much the slopes scatter that are too small to be seen, each way
  float rough=clamp(sqrt(sqrt(sg2*2.)),.05,.62); vec3 up=vec3(0.,0.,1.), m;
#ifndef FEW
  // The facets one pixel holds, sorted by how much they lean towards the eye: one ray for each slice of them, so that lamps, towers and the sky are drawn out into long smooth streaks. Those that lean away hide behind the others when one looks flat over the water, and that is why far water mirrors not the horizon but the sky well above it
  { m=vec3(0.); F=0.; float even=smoothstep(40.,220.,dist) /* far out the waves move on by more than a pixel a frame and nothing smooths the grain: there it stood as a regular pattern of dots, so every pixel takes the same slices */, j0=mix(ignW(gl_FragCoord.xy),.5,even), j1=mix(ignW(gl_FragCoord.yx+31.),.5,even*.7), W0=1e-4, L0=0., L1=0.; vec2 vd=V.xy/max(length(V.xy),1e-3), vs=vec2(-vd.y,vd.x); vec3 P=vWpos+vec3(0.,0.,.05); float z0=(uPast*vec4(P,1.)).w*.97; float flat1=0.;
#ifdef POND
    if(uPlaneK.x>0.&&uPlaneK.y>.5&&abs(dot(P-uEyeW,uPlane.xyz)-uPlane.w)<.35) flat1=uPlaneK.x; // this pond is drawn once more from below: gfx/planar.js
#endif
    if(uPastOn>.5&&flat1<1.){ for(int k=0;k<2;k++){ vec3 r=reflect(-V,normalize(vec3(-g+vd*(k==0?-.45:1.)*sg,1.))); r.z=max(abs(r.z),.006); if(r.z>.75) continue; float l=reach(P,normalize(r),z0); if(k==0) L0=l; else L1=l; if(sg<.012){ L1=L0; break; } } }
    float lod=mix(1.2,.6,uDark)+clamp(log2(sg*20.),0.,3.); for(int i=0;i<RAYS;i++){ float a=bell((float(i)+j0)/float(RAYS)), b=bell((fract(float(i)*.618+.31)*float(RAYS-1)+j1)/float(RAYS)); vec3 n=normalize(vec3(-g+(vd*a+vs*b)*sg,1.)); float c0=dot(n,V); if(c0<=.004) continue; vec3 r=reflect(-V,n); if(r.z<.004) r.z=.004+abs(r.z)*.5; r=normalize(r);
      vec3 c=litAll(textureLod(uEnvC,r,lod).rgb,r), sk=skyAt(r); c=mix(c,sk,smoothstep(.30,.75,r.z)); c=mix(c,sk,max(smoothstep(.03,.14,r.z)*smoothstep(260.,900.,dist),uPastOn*smoothstep(50.,260.,dist)*(1.-.4*smoothstep(.3,.05,r.z)*(1.-uDark)))); /* the panorama shows the street round the player: far out the water has other neighbours */ c=min(c,mix(vec3(90.),sk*2.5+.10,uDark*smoothstep(30.,140.,dist))); /* the lamps round the walker do not shine in water far off */
      float l=i*2<RAYS?(L0>0.?L0:L1):(L1>0.?L1:L0); float known=0.; vec4 aw=vec4(0.); if(l>0.){ vec4 h=seen(P+r*l); c=mix(c,h.rgb,h.a); known=h.a; } if(uPastOn>.5&&known<1.&&r.z<.45){ float un; vec4 h=away(P,r,z0,un); aw=h; h.a*=1.-known; c=mix(c,h.rgb,h.a);
#ifdef POND
        un*=1.-known; if(un>0.){ float a=atan(r.y,r.x), top=.15+.09*vno(vec2(a*9.,3.))+.05*vno(vec2(a*31.,7.)); c=mix(c,volE(P+vec3(0.,0.,3.),vec3(-r.xy,.2))*mix(vec3(.013,.017,.008),vec3(.05,.047,.043),clamp(uSnow+uIce,0.,1.)),un*(1.-smoothstep(top-.05,top+.05,r.z))); } /* where the picture says nothing: around a pond in a park stand trees */
#endif
      }
#ifdef POND
      if(flat1>0.){ vec4 h=inPlane(P-uEyeW,r,uPlaneK.z); c=mix(c,mix(mix(sk,aw.rgb,aw.a),h.rgb,h.a),flat1); } // what it leaves open is the tree that was too dear to draw twice, as the last picture shows it in that direction, or sky
#endif
 c+=max(c-sk*1.4-.02,0.)*.35*uDark; c*=min(1.,mix(90.,mix(3.2,1.3,smoothstep(80.,600.,dist)),uDark)/max(max(c.r,max(c.g,c.b)),1e-3)); /* held back as a whole: every lamp keeps its colour */
      float f=.02+.98*pow(1.-min(c0,1.),5.); m+=c*f*c0; F+=f*c0; W0+=c0; } m/=W0; F/=W0; }
#else
  { F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); /* rough water mirrors less at a flat angle (Bruneton 2010) */ vec3 R=reflect(-V,N); R.z=abs(R.z)+2.4*sg*sg/(sg+nv); R=normalize(R); vec3 far=skyAt(R); m=min(litAll(textureLod(uEnvC,R,sqrt(rough)*uEnvP.w).rgb,R),mix(vec3(90.),far*2.5+.10,uDark*smoothstep(30.,140.,dist))); m=mix(m,far,max(smoothstep(.35,.8,R.z)*.6,smoothstep(.03,.14,R.z)*smoothstep(260.,900.,dist))); m+=max(m-far*1.4,0.)*.6*uDark; m*=F; }
#endif
  float sun=sunVis(vWpos+vec3(0.,0.,.3),up); vec3 E=volE(vWpos+vec3(0.,0.,1.),up)+lampE(vWpos,up)*.6, deep=mix(vec3(.047,.050,.029),vec3(.019,.030,.027),smoothstep(0.,70.,sh)); // the green-brown of the tidal rivers, muddy close to the land
#ifdef POND
  deep=vec3(.030,.036,.018);
#endif
  deep*=.86+.28*wn(w*.013+T*.006).x; float a=max(rough*rough,.004), a2=a*a, nl=max(dot(N,uSunV),0.); vec3 H=normalize(V+uSunV); float nh=max(dot(N,H),0.), dn=nh*nh*(a2-1.)+1., D=a2/(3.14159*dn*dn), vh=max(dot(V,H),0.), G=.5/mix(2.*nl*nv,nl+nv,a);
#ifndef FEW
  { float c=px*.7, tw=wn(vec2(q.x*1.9-T*2.2,q.y*.8)/max(1.,c*3.)).x*wn(vec2(q.x*2.3-T*1.3,q.y*1.1)/max(1.,c*3.)+5.).x; D*=mix(1.,smoothstep(.16,.52,tw)*3.4,(1.-smoothstep(2.,14.,px))*.8); } // the sun on the water comes from single facets that flash
#endif
  float thin=pow(clamp(1.-nv,0.,1.),2.)*max(0.,dot(normalize(vec3(uSunV.xy,.25)),-V))*smoothstep(.02,.16,gx); vec3 body=deep*(E+uSunE*max(uSunV.z,0.)*sun)*.3183*(1.25+2.2*max(0.,dot(g,uSunV.xy)))+vec3(.010,.030,.018)*uSunE*thin*sun*.6, spark=uSunE*nl*sun*min(D*G,40.)*(.02+.98*pow(max(1.-vh,0.),5.));
  vec3 col=body*(1.-F)+m+spark, dry=(E+uSunE*max(uSunV.z,0.)*sun)*.3183; float al=.4;
#ifdef POND
  if(white>0.){ float b1=wn(w*.23+9.).x, b2=wn(w*1.3).x, b3=wn(w*7.).x, near=1.-smoothstep(.02,.12,px), milk=smoothstep(.30,.72,b1*.55+b2*.30+b3*.15), crack=(1.-smoothstep(.004,.012+px*.6,abs(wn(w*.31+wn(w*1.1).x*.35+40.).x-.5)))*smoothstep(.3,.6,b2); // black ice where it froze in one night, milky where snow froze into it, cracks that healed white
    vec3 ice=mix(vec3(.030,.040,.042),vec3(.27,.31,.33),milk); ice+=.16*crack*near+.03*near*smoothstep(.76,.86,wn(w*23.).x); float lies=smoothstep(.42,.60,uSnow*1.15-.45*b1-.20*b2-.08*b3+.12); ice=mix(ice,vec3(.74,.78,.84)*(.94+.10*b3),lies); // the wind has swept the snow into drifts and left the ice bare between them
    col=mix(col,ice*dry+(m+spark*.3)*(1.-lies)*mix(.85,.35,milk),white); }
#endif
  foam=min(foam,1.); col=mix(col,vec3(.62,.64,.62)*dry,foam*.8); gl_FragColor=vec4(col,0.);
  #ifdef TWO
    gB=vec4(octN(up),max(rough,.45),0.);
  #endif
}`;

/** On the hills the water lies some metres under the height that counts as 0 in the picture: the rays that look into the last picture start where the water is seen, not where it lies in the flat city. */
export const onHeight = (f) => { for (const [a, b] of [['vec3 P=vWpos+vec3(0.,0.,.05);', 'vec3 P=vWpos+vec3(0.,0.,.05+vHill);'], ['*n1+.5*j1),.32),1.)', '*n1+.5*j1),.32+vHill),1.)'], ['>-1.25+distance(w,uEyeW)', '>-1.25+vHill+distance(w,uEyeW)']]) { if (f.split(a).length !== 2) throw new Error(`water: ${a}`); f = f.replace(a, b); } return f; };

/** The surface: fine near the player, where the long waves lift it, and wide as the harbour beyond. */
function sheet(low) {
  const n = low ? 40 : 72, R = [0.01]; for (let r = 1.2; r < 130; r *= low ? 1.26 : 1.14) R.push(r); R.push(400, 2500, 15000); const p = [], ix = []; R.forEach((r, j) => { for (let i = 0; i < n; i++) { const a = ((i + (j & 1) * 0.5) / n) * 2 * Math.PI; p.push(Math.cos(a) * r, Math.sin(a) * r, 0); } if (j) for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = (j - 1) * n, b = j * n; if (j & 1) ix.push(a + i, b + i, a + k, a + k, b + i, b + k); else ix.push(a + i, b + i, b + k, a + i, b + k, a + k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}

/** Ice on the ponds and lakes of the parks, 0..1, by the day of the year and the snow that lies (0..1): a skin at the rims after the first cold nights, half of the water around the end of January, nothing from the middle of March on. A park whose lawns are white has been cold for days. day: 1..366. */
export function pondIce(day, white = 0) { const d = ((day + 200) % 365) - 200, s = (a, b) => { const t = Math.max(0, Math.min(1, (d - a) / (b - a))); return t * t * (3 - 2 * t); }, cold = s(-14, 24) * (1 - s(34, 70)); return Math.max(cold * 0.62, white > 0.3 ? Math.min(1, (white - 0.3) * 1.6) * (0.35 + 0.65 * s(-45, -10) * (1 - s(60, 90))) : 0); }

/** Is there water within some 230 m, by the coarse picture of the shores? d: its bytes, n x n, from north-west; b: where it lies. While nobody knows, yes. */
export function wetNear(d, n, b, x, y) { if (!d) return true; const i = Math.floor(((x - b.x) / b.z) * n), j = Math.floor(((b.y - y) / b.w) * n); for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const a = i + p, c = j + q; if (a < 0 || c < 0 || a >= n || c >= n || d[c * n + a] > 24) return true; } return false; }

/** Wind over the open water, m/s, by the mean between the houses: out there nothing holds it. */
export const overWater = (mean) => Math.min(14, 1.8 + 1.25 * mean);

export function createWater({ low, ultra = false, base, sky, view = null }) {
  const waves = createWaves({ low, ultra }); if (view) view.waves = waves; const U = { ...W, ...PLANE, ...waves.uniforms, uShore: { value: new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat) }, uShoreB: { value: new THREE.Vector4(0, 0, 1, 1) }, uNear: { value: 1 }, tSky: sky, uIce: { value: 0 }, uWind: { value: new THREE.Vector3(0.83, -0.56, 4.6) }, uBoat: { value: Array.from({ length: BOATS }, () => new THREE.Vector4()) }, uBoatV: { value: Array.from({ length: BOATS }, () => new THREE.Vector4()) }, tPast: { value: null }, tLin: { value: null }, uPast: { value: new THREE.Matrix4() }, uPastOn: { value: 0 } }, was = new THREE.Matrix4(), blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; U.tPast.value = U.tLin.value = blank; let low0 = 0, calm = 4.6; U.uShore.value.needsUpdate = true;
  const defines = { BOATS, RAYS: ultra ? 9 : 6, TILES: waves.n }; if (low) { defines.OUT2_OFF = 1; defines.FEW = 1; }
  const text = hills.on ? onHeight(FRAG.replace('h>1.42', 'h>9.')) : FRAG, /* banks are higher on the hills; the land that stands behind them hides what is too much */ mat = new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: VERT, fragmentShader: OUT2 + HEAD + text }), mesh = new THREE.Mesh(sheet(low), mat), group = new THREE.Group(), still = new THREE.ShaderMaterial({ uniforms: U, defines: { ...defines, POND: 1 }, vertexShader: VERT.replace('level 1.45', 'drape q.xy'), fragmentShader: OUT2 + HEAD + text }); mesh.frustumCulled = false; mesh.renderOrder = 6; group.add(mesh); mesh.visible = false; const spray = createSpray({ low, W, tide: TIDE }); group.add(spray.mesh); let dead = false, fleet = null, coarse = null, pools = 0, jets = null; const ready = import('./fountains.js').then((q) => { if (dead) return; jets = q.createFountains({ low }); group.add(jets.group); }).catch(() => {}); // the stone of the fountains needs the kit of the famous buildings: not before the walk stands
  // the map of the shores: without it the rivers stay empty, so it is asked for until it is there
  const load = (wait = 4000) => { if (!dead) loadShore(`${base}data/map/`).then((o) => { if (dead) return; const m = o.m; U.uShore.value = o.shore; U.uShoreB.value.set(m.x0, m.y1, m.w, m.h); mesh.visible = true; coarse = o.coarse; }).catch(() => setTimeout(load, wait, Math.min(60000, wait * 1.6))); }; load();
  const api = {
    group, mat, waves, ready, get jets() { return jets; }, /** How high the water stands at a place now: for what floats and swims. */ level: (x, y) => TIDE + swell(x, y, U.uEyeP.value.x, U.uEyeP.value.y), get fleet() { return fleet; },
    add(c) { spray.add(c); if (!c.pond) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pond.pos, 3)); g.setIndex(new THREE.BufferAttribute(c.pond.idx, 1)); g.computeBoundingSphere(); const m = (c.pool = new THREE.Mesh(g, still)); m.position.set(c.ox, c.oy, 0); m.renderOrder = 6; group.add(m); (view ? (view.ponds ||= new Set()) : null)?.add(m); pools++; c.pond = null; },
    drop(c) { spray.drop(c); if (c.pool) { view?.ponds?.delete(c.pool); c.pool.removeFromParent(); c.pool.geometry.dispose(); c.pool = null; pools--; } },
    /** reach: how far around the player the ground mesh stands. */
    update(ctx, reach) {
      mesh.position.set(ctx.player.x, ctx.player.y, TIDE); U.uNear.value = reach; const w = view?.weather, dt = Math.min(0.1, ctx.dt ?? 0.016); calm += (overWater(wind.mean) - calm) * (1 - Math.exp(-dt / 1.6)); U.uWind.value.x = wind.dir[0]; U.uWind.value.y = wind.dir[1]; spray.update(dt, ctx.player.x, ctx.player.y, calm, wind.dir); jets?.update(dt, ctx.player.x, ctx.player.y, ctx.camera.position, year.day, w?.white || 0, wind.mean, wind.dir, W.uDark.value); waves.on = pools > 0 || ctx.camera.position.z > 25 || wetNear(coarse, 512, U.uShoreB.value, ctx.player.x, ctx.player.y); /* where no water is near, its waves need not be drawn */ U.uWind.value.z = calm; waves.set(ctx.player.x, ctx.player.y, calm, U.uWind.value.x, U.uWind.value.y, W.uTime.value); U.uIce.value = pondIce(year.day, w?.white || 0);
      fleet?.update(ctx.player.x, ctx.player.y); if (low || !view) return; const P = view.parts, at = P.RT?.lin, h = P.hist?.[0]; U.uPast.value.copy(was); { const z = HILL.uHe.value.w ? HILL.uHe.value.z : 0; risen(U.uPast.value, z - low0); low0 = z; } U.uPastOn.value = at && h && !view.off.past && was.elements[15] !== 1 ? 1 : 0; U.tLin.value = at?.texture || blank; U.tPast.value = h?.texture || blank; was.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); // the picture of the last frame and the eye it was taken with
    },
    /** Boats that draw a wake: [x, y, heading, length, half its width, speed] each, the nearest first. */
    boats(L) { for (let i = 0; i < BOATS; i++) { const b = L[i]; if (!b) { U.uBoat.value[i].w = 0; continue; } U.uBoat.value[i].set(b[0], b[1], b[3], b[5]); U.uBoatV.value[i].set(Math.cos(b[2]), Math.sin(b[2]), b[4], 0); } },
    dispose() { dead = true; waves.dispose(); spray.dispose(); jets?.dispose(); fleet?.dispose(); mesh.geometry.dispose(); mat.dispose(); still.dispose(); blank.dispose(); },
  };
  fleet = createBoats({ low, water: api, tide: TIDE }); group.add(fleet.group); return api;
}
