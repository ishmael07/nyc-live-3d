// What the real cars are made of (models: scripts/cars, places and sizes: table.js). One program for everything solid, one for glass and lamps; each model has its own copy of the numbers and its picture.
// Paint needs no picture: flakes under a clear coat that mirrors the street, dust and salt where the wheels throw them, drops when it rains. Everything else reads the picture of the car, three layers:
// colour + shade | slope x, slope y | roughness, metal. The far levels are one closed skin with a photograph of the car: colour + shade | roughness, lamp glass | share of paint, share of window.
import * as THREE from 'three';
import { shade } from '../shade.js';
import { GLOW } from '../kit.js';
import { decals, grime } from '../car-decals.js';

/** Parts, the same numbers as in scripts/cars/bake.py: 0 paint 1 trim 2 inside 3 tyre 4 rim 5 window 6 lamp glass 7 lamp 8 9 plates 10 lamp on the roof of a cab 11 second colour 12 mirror 13 bare plastic and the underside 14 far skin 15 blinking lamps of police and ambulances. */
const VARY = /* glsl */ `flat varying vec4 vK, vDr, vFg, vMi; varying vec4 vCp; varying vec3 vCn; varying vec2 vCu;`;
const HEAD_V = /* glsl */ `
attribute vec4 kit, drive, pose; attribute float fade; uniform vec4 uHub, uSize, uKind;
#ifdef DOORS
uniform vec3 uHinge[4]; uniform vec4 uDoor; uniform float uGone;
#endif
${VARY}
mat2 turn2(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }`;
/** What lies on the paint (bars, plates, lamps) is drawn a hair nearer to the eye than it is: the paint under it has fewer triangles than it was built for and would come through. */
const PULL_V = /* glsl */ `#include <project_vertex>
  if(part==1.||part==7.||part==8.||part==9.||part==15.){ float d=length(mvPosition.xyz), k=clamp(d*.0014,.002,.028); vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-k/max(d,.2)),1.); gl_Position.z=q.z/q.w*gl_Position.w; }`;
const BODY_V = /* glsl */ `#include <begin_vertex>
  { float bits=floor(pose.w/512.+.001);
    #define BIT(q) mod(floor(bits/q),2.)
    vK=vec4(part,door,kit.z,kit.w); vFg=vec4(BIT(1.),BIT(2.),BIT(4.)+BIT(8.)>1.5?2.:BIT(4.)-BIT(8.),BIT(16.)+2.*BIT(32.)); float no=floor(drive.w*.5+.01); vDr=vec4(drive.yz,drive.w-no*2.,fade); vCu=uv;
    if(spin) transformed.xz=hub+rm*(transformed.xz-hub); if(steer){ vec2 k=vec2(hub.x,sign(position.y)*uHub.z); transformed.xy=k+sm*(transformed.xy-k); }
    #ifdef DOORS
      if(door>.5&&door<4.5){ int i=int(door)-1; float w=uDoor[i]; if(w!=0.){ vec2 k=uHinge[i].xy; transformed.xy=k+turn2(w)*(transformed.xy-k); } }
    #endif
    vCp=vec4(transformed,kit.y/255.); vCn=objectNormal; if(kit.z<.5){ float z=transformed.z-uHub.w; transformed+=vec3(z*pose.y,-z*pose.z,transformed.y*pose.z-transformed.x*pose.y); } // the body dips, squats and leans on its springs
    float st=mod(no*7.+3.,24.); if((abs(part-10.)<.5&&vFg.x<.5)||(abs(part-8.)<.5&&vFg.x<.5&&mod(vFg.w,2.)<.5&&st>21.5)) transformed=vec3(0.,0.,-.5); // no lamp on the roof but on cabs; Pennsylvania hands out one plate only
    vec2 d=vec2(1.,0.);
    #ifdef USE_INSTANCING
      d=normalize(instanceMatrix[0].xy);
    #endif
    vMi=vec4(no,fract(no*.6180340+.13),d); }`;
const NORMAL_V = /* glsl */ `#include <beginnormal_vertex>
  float part=mod(kit.x,32.), door=floor(kit.x/32.+.001); bool spin=kit.z>.5&&kit.z<2.5, front=mod(kit.z,2.)>.5, steer=kit.z>.5&&front; vec2 hub=vec2(front?uHub.x:uHub.y,uHub.w); mat2 rm=turn2(-drive.x), sm=turn2(pose.x);
  if(spin) objectNormal.xz=rm*objectNormal.xz; if(steer) objectNormal.xy=sm*objectNormal.xy;
  #ifdef DOORS
    if(door>.5&&door<4.5){ float w=uDoor[int(door)-1]; if(w!=0.) objectNormal.xy=turn2(w)*objectNormal.xy; }
  #endif`;

const HEAD_F = /* glsl */ `
precision highp sampler2DArray;
${VARY}
uniform sampler2DArray uPic; uniform sampler2D uDecal, uGrime; uniform float uGlow; uniform vec4 uHub, uSize, uKind, uSign[3], uLm[4], uDash, uFirm;
// uHub: front and rear axle, half the track, height of the hubs | uSize: length, width, height, radius of a wheel | uKind: share of cars with dark rear windows, lamps by day, amber turn signals behind, height of the sills
// uSign: x0 x1 z0 z1 of the lettering on the front door, on the rear door, on the side of a van | uLm: y0 y1 z0 z1 of head lamps, tail lamps, turn signals in front and behind | uDash: x from, x to, z from, z to of the instruments | uFirm: the side of a van or a truck that carries a sign, likewise
float gR=.5,gM=0.,gCoat=0.,gFilm=0.,gSh=1.,gIn=0.,gA=1.,gPx=.01; vec3 gE=vec3(0.), gN=vec3(0.,0.,1.); // gN: the slope in the frame of the car
vec4 pic(float l){ return texture(uPic,vec3(vCu,l),-.5); }
vec3 lin(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 around(vec3 l){ return vec3(vMi.z*l.x-vMi.w*l.y,vMi.w*l.x+vMi.z*l.y,l.z); } // from the car into the world
vec4 cellPx(vec4 r,float i,float cols,vec2 q){ vec2 o=vec2(r.x+(mod(i,cols)+clamp(q.x,.012,.988))*r.z,r.y+(floor(i/cols)+1.-clamp(q.y,.02,.98))*r.w); return texture2D(uDecal,vec2(o.x/1024.,1.-o.y/1024.)); }
bool in1(vec2 q){ return q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.; }
float boxy(vec2 q,vec4 b,float s){ vec2 d=max(vec2(b.x,b.z)-q,q-vec2(b.y,b.w)); return 1.-smoothstep(0.,s,max(d.x,d.y)); }
/** Slope t of a picture (across, down) on a surface with normal n, frame from the change of place and picture from pixel to pixel. */
vec3 bump(vec3 n,vec3 p,vec2 uv,vec2 t){ vec3 a=dFdx(p),b=dFdy(p),q1=cross(b,n),q0=cross(n,a); vec2 u=dFdx(uv),v=dFdy(uv); vec3 T=q1*u.x+q0*v.x,B=q1*u.y+q0*v.y; float d=max(dot(T,T),dot(B,B)); if(d<=0.) return n; d=inversesqrt(d); return normalize(T*d*t.x+B*d*t.y+n*sqrt(max(.05,1.-dot(t,t)))); }
/** Beads of rain on lacquer and glass: they tilt the slope, stand on what lies flat and run on what stands. */
vec3 beads(vec3 n,vec3 p,float k){
  if(k<.02||gPx>.004) return n; bool top=abs(n.z)>.55, side=abs(n.y)>abs(n.x); vec2 q=top?p.xy:side?p.xz:p.yz; float soft=smoothstep(.004,.0012,gPx); vec3 r=n;
  for(int j=0;j<2;j++){ vec2 g=q/(j==0?.0125:.0062)+float(j)*17.3; if(!top) g.y=g.y*.62+uTime*(j==0?.22:.05)*step(.8,hs(vec2(floor(g.x),3.))); vec2 i=floor(g); float h=hs(i+float(j)*5.), rr=.16+.24*h; if(hs(i+9.1)>k*(j==0?.55:.8)) continue; vec2 e=(fract(g)-.5-(vec2(hs(i+3.3),hs(i+7.7))-.5)*.42)/rr; float d=dot(e,e); if(d<1.){ vec2 s=e*(1.-.35*d)*1.1*soft; r+=top?vec3(s,0.):side?vec3(s.x,0.,s.y):vec3(0.,s); } }
  return normalize(r); }
vec4 gr, sd; float gDirty; const vec3 MUD=vec3(.118,.112,.104), SALT=vec3(.36,.355,.345);
/** What every part of the car wants to know about dirt: gFilm = how dull the dust makes the coat. */
void road(vec3 p,vec3 n,bool clean){
  sd=fract(vMi.x*vec4(.6180340,.7548777,.5698403,.4142136)+vec4(.13,.37,.71,.29)); gr=texture2D(uGrime,vec2(p.x*.42+p.y*.23,p.z*.42+p.y*.31)+sd.xy); gDirty=mix(.18,1.,sd.y*sd.y)*(clean?.4:1.);
  float zd=p.z-uKind.w, r=uSize.w, near_=max(smoothstep(.75,.0,abs(p.x-uHub.x+r+.25)),smoothstep(.75,.0,abs(p.x-uHub.y+r+.25)))*smoothstep(.62,.05,zd), rear=smoothstep(-.3,-.8,n.x);
  gFilm=gDirty*clamp(.16*smoothstep(.35,.95,n.z)*(.5+gr.r)+(.35+.75*gr.r)*smoothstep(.55,.02,zd)+.55*near_*(.4+gr.r)+rear*smoothstep(1.3,.2,zd)*.34*(.35+gr.r)+.22*gr.g*step(abs(n.z),.6)*smoothstep(.0,.4,uSize.z*.62-p.z),0.,1.)*(1.-.65*uWet); }
vec3 dust(vec3 c,float k){ return mix(c,mix(MUD,SALT,step(.42,sd.z)*(.35+.4*gr.r)*(1.-uWet)),gFilm*k); }
/** Lacquer: flakes that shine like metal under a clear coat; white, black, the yellow of the cabs and red have none. */
vec3 lacquer(vec3 paint){
  float metal=step(.012,min(paint.r,min(paint.g,paint.b)))*step(max(paint.r,max(paint.g,paint.b)),.72)*step(sd.w,.86)*(1.-step(.5,vFg.x+vFg.y)); gR=.36; gM=.50*metal; gCoat=1.; vec3 p=vCp.xyz;
  float flake=hs(floor(p.yz*900.)+floor(p.xx*900.)); return paint*(1.+(flake-.5)*.16*metal*smoothstep(.0012,.0003,gPx))*(1.+.35*metal); }
/** Lettering, drawn from the place on the car. m: how much paint there is under it. */
void letters(inout vec3 c,vec3 p,vec3 n,float m){
  if(abs(n.y)<.72||m<.5) return; bool cab=vFg.x>.5, cop=vFg.y>.5; vec4 s;
  if(cab){ vec4 b=uSign[0]; vec2 q=(p.xz-b.xz)/(b.yw-b.xz); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ s=cellPx(vec4(0.,256.,256.,64.),0.,1.,q); c=mix(c,s.rgb,s.a); }
    b=uSign[1]; q=(p.xz-b.xz)/(b.yw-b.xz); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ s=cellPx(vec4(256.,256.,128.,64.),mod(vMi.x,8.),4.,vec2(mix(.19,.81,q.x),q.y)); c=mix(c,vec3(.02),1.-smoothstep(.2,.6,s.g)); } }
  if(cop){ vec4 b=uSign[2]; vec2 q=(p.xz-b.xz)/(b.yw-b.xz); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ s=cellPx(vec4(768.,256.,256.,64.),0.,1.,q); c=mix(c,s.rgb,s.a); } } }
/** The sign of a firm on a van or a truck, and what somebody sprayed there. */
void firm(inout vec3 c,vec3 p,vec3 n){
  float W=uFirm.y-uFirm.x, H=uFirm.w-uFirm.z, i=mod(vMi.x,7.), tg=mod(vMi.x,W>3.?5.:9.); if(W<=0.) return; vec2 m=vec2(uFirm.x+uFirm.y,uFirm.z+uFirm.w)*.5, q; vec4 s;
  if(i<4.&&abs(n.y)>.7){ float w=min(W*.92,H*2.9); q=vec2((p.x-m.x)/w+.5,(p.z-m.y-H*.10)/(w*.25)+.5); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ s=cellPx(vec4(0.,512.,512.,128.),i,2.,q); c=mix(c,s.rgb,s.a*.92); } }
  if(tg<2.){ float w=min(W,H*2.); q=vec2((p.x-m.x)/w+.35+sd.z*.3,(p.z-uFirm.z)/(w*.46)+.04); if(p.y>0.) q.x=1.-q.x; bool back=n.x<-.7; if(back) q=vec2(p.y/2.1+.5,(p.z-uFirm.z)/1.05+.1); if(in1(q)&&(back||abs(n.y)>.7)){ s=cellPx(vec4(0.,768.,512.,256.),tg,2.,q); c=mix(c,s.rgb,s.a*.88); } } }
vec3 plateOf(float part){ float i=vFg.x>.5?28.+mod(vMi.x,4.):mod(vFg.w,2.)>.5?24.+mod(vMi.x,4.):mod(vMi.x*7.+3.,24.); vec2 q=vec2(vCu.x,1.-vCu.y); vec3 c=cellPx(vec4(0.,0.,128.,64.),i,8.,q).rgb; gR=.42; gCoat=.25; if(part>8.5){ gE+=c*vec3(1.,.93,.8)*uGlow*.45*vDr.y*smoothstep(-.1,1.,q.y); } return c; }
const vec3 WHITE_L=vec3(1.,.95,.88), RED_L=vec3(1.,.020,.010), AMBER_L=vec3(5.5,1.7,.07);
/** Everything solid. */
vec3 carSkin(vec3 paint){
  vec3 p=vCp.xyz, n=normalize(vCn), c=vec3(.02); float part=floor(vK.x+.5), a=abs(p.y), sy=p.y<0.?-1.:1.; gSh=vCp.w; gN=n; gPx=clamp(max(length(dFdx(p)),length(dFdy(p))),2e-4,.2); bool cop=vFg.y>.5; road(p,n,cop); float lac=0.;
  if(part==0.||part==11.){ c=lacquer(part==0.?paint:vec3(.012)); if(part==0.){ letters(c,p,n,1.); firm(c,p,n); } c=dust(c,.40); lac=1.; }
  else if(part==14.){ vec4 A=pic(0.),B=pic(1.),M=pic(2.); float pm=M.r, gm=M.a, lm=B.a; vec3 e=lin(A.rgb), q=lacquer(paint); letters(q,p,n,1.); firm(q,p,n); q=dust(q,.40); gSh=A.a; float met=smoothstep(.26,.18,B.r)*(1.-min(1.,pm+gm+lm)); c=e*mix(vec3(1.),vec3(.62,.68,.65),gm)+q*pm; c=mix(c,dust(c,.45),(1.-pm)*(1.-gm)); gR=mix(B.r,gR,pm); gR=mix(gR,.4,gm); gM=max(met*.9,gM*pm); gCoat=clamp(pm+gm+lm,0.,1.); gFilm*=1.-.5*gm; lac=gCoat;
    if(lm>.02){ vec2 q2=vec2(a,p.z); float sg=(vFg.z>1.5||vFg.z*sy>.5)?1.:0.; if(p.x>0.) gE+=lm*(WHITE_L*boxy(q2,uLm[0],.03)*vDr.y*(.25*uKind.y+7.*uGlow)+AMBER_L*boxy(q2,uLm[2],.03)*sg); else gE+=lm*(RED_L*boxy(q2,uLm[1],.03)*(vDr.x*2.4+vDr.y*(.10+uGlow*.8))+mix(vec3(2.6,.06,.03),AMBER_L,uKind.z)*boxy(q2,uLm[3],.03)*sg); } }
  else if(part==8.||part==9.) c=plateOf(part);
  else if(part==10.){ if(vCu.x<-.5){ c=vec3(.012); gR=.4; } else if(vCu.x<1.5){ vec3 s=cellPx(vec4(256.,256.,128.,64.),mod(vMi.x,8.),4.,vec2(vCu.x,1.-vCu.y)).rgb; c=s*.9; gE=s*vDr.z*(.30+1.3*uGlow); gR=.35; } else { c=vec3(.75,.7,.55); gE=c*vDr.z*(.2+.8*uGlow); gR=.35; } }
  else if(part==12.){ c=vec3(.62,.64,.66); gR=.03; gM=1.; }
  else if(part==13.){ c=dust(vec3(.030),.5); gR=.62; }
  else if(part==15.){ float k=floor(vK.w+.5), h=floor(k*.25+.01); k-=h*4.; vec3 t=k<.5?vec3(1.,.022,.014):k<1.5?vec3(.025,.10,1.):k<2.5?vec3(.85,.92,1.):vec3(1.,.42,.03); vec2 e=abs(fract(vec2(abs(n.x)>abs(n.y)?p.y:p.x,p.z)/.018)-.5); c=t*(.16+.30*smoothstep(.5,.1,max(e.x,e.y))); gR=.10; gCoat=1.; if(vFg.w>1.5){ float u=fract(uTime*1.18+h*.5); gE=t*(u<.4?(mod(u,.135)<.075?7.:1.6):.05); } }
  else { vec4 A=pic(0.),M=pic(2.); c=lin(A.rgb); gR=clamp(M.r,.08,1.); gM=M.a; gSh*=A.a;
    #ifdef NEAR
      vec4 B=pic(1.); gN=bump(n,p,vCu,vec2(B.r,B.a)*2.-1.);
    #endif
    if(part==2.){ gIn=1.; vec4 b=uDash; if(vDr.y>.5&&p.x>b.x&&p.x<b.y&&p.z>b.z&&p.z<b.w){ float l=max(c.r,max(c.g,c.b)); gE+=c*smoothstep(.10,.5,l)*(.10+.75*uGlow); } } // the instruments shine
    else { c=dust(c,part==3.?.55:.45); gR=mix(gR,.8,gFilm*.6); gM*=1.-gFilm*.5; if(part==3.) c*=.75; } }
  if(gIn<.5){ if(lac<.5){ c*=1.-.32*uWet; gR=mix(gR,gR*.5,uWet); }
    #ifdef NEAR
      if(lac>.5) gN=beads(n,p,uRain+.4*uWet);
    #endif
    float idle=1.-.45*vDr.y, sn=uSnow*idle*smoothstep(.45,.85,n.z+vno(vWpos.xy*6.)*.25-.12); if(sn>0.){ c=mix(c,vec3(.82,.85,.9),sn); gR=mix(gR,.9,sn); gM*=1.-sn; gCoat*=1.-sn; } }
  return c; }
/** Windows and lamps, laid over what is behind them: the light they add, and gA = how much they hide. */
vec3 carGlass(){
  vec3 p=vCp.xyz, n=normalize(vCn); float part=floor(vK.x+.5), sy=p.y<0.?-1.:1., kind=floor(vK.w+.5); gN=n; gPx=clamp(max(length(dFdx(p)),length(dFdy(p))),2e-4,.2); road(p,n,vFg.y>.5); gR=.03; gM=0.; bool back=p.x<0.; vec3 c;
  if(part==5.){ bool dark=vFg.x<.5&&sd.x<uKind.x&&p.x<uSign[0].x-.02; c=dark?vec3(.004):vec3(.004,.006,.005); gA=dark?.74:.22; float f=clamp(gFilm*.5+.05*gDirty*gr.r,0.,.6); c+=MUD*f; gA=mix(gA,1.,f*.6); gN=beads(n,p,uRain+.4*uWet); float sn=uSnow*(1.-.75*vDr.y)*smoothstep(.45,.85,n.z+vno(vWpos.xy*6.)*.3); c=mix(c,vec3(.8,.83,.88),sn); gA=mix(gA,1.,sn); gR=mix(gR,.9,sn); return c; }
  float brake=vDr.x, on=vDr.y, sg=(vFg.z>1.5||vFg.z*sy>.5)?1.:0.; vec3 V=normalize(p-(uEyeW-vWpos)); vec2 cell=vec2(abs(n.x)>abs(n.y)?p.y:p.x,p.z)/.011, e=abs(fract(cell)-.5); float fine_=smoothstep(.007,.002,gPx), facet=mix(.75,.45+1.1*max(0.,.5-e.x-e.y+.25),fine_); // prisms behind the cover
  if(part==6.){ if(back){ c=vec3(.21,.006,.006)*facet; gA=.62; } else { c=vec3(.006); gA=.10; } gN=beads(n,p,uRain+.4*uWet); gR=.04; return c; }
  // the lamps themselves: a patch over each, tinted when dark, burning when lit
  gR=.08; bool red=back&&(kind==1.||kind==2.||((kind==3.||kind==4.)&&uKind.z<.5)), amber=(kind==3.||kind==4.)&&!red;
  if(red){ c=vec3(.30,.007,.007)*facet; gA=.55; float l=kind<1.5?on*(.12+uGlow*.95):kind<2.5?max(brake*2.6,on*(.05+uGlow*.5)):max(sg*2.6,on*uGlow*.35); gE=vec3(1.,.022,.012)*l*(.45+facet*.9); }
  else if(amber){ c=vec3(.26,.075,.006)*facet*(back?1.:.55); gA=back?.6:.30; gE=AMBER_L*sg*(.4+facet*.8); }
  else if(kind==5.){ c=vec3(.16)*facet; gA=.45; }
  else { c=vec3(0.); gA=0.; float l=kind==6.?0.:on*(.6*uKind.y+7.5*uGlow); gE=WHITE_L*l; }
  return c; }
`;
const TAME = /* glsl */ `{ float here=dot(irradiance,vec3(.3,.6,.1))*.318+1e-4, q, m=here*2.3;
  #define TAME(c,k) { q=dot(c,vec3(.3,.6,.1)); c=mix(vec3(q),c,k)*(m*(1.-exp(-q/m))/max(q,1e-5)); }
  TAME(radiance,.5)
  irradiance=mix(vec3(dot(irradiance,vec3(.3,.6,.1))),irradiance,.62);
  #ifdef USE_CLEARCOAT
    TAME(clearcoatRadiance,.6)
  #endif
}
#include <lights_fragment_end>`; // lacquer in the shade never shows more than a few times the light that is there, and sunny brick across the way must not turn a white van tan
const CORNERS = /* glsl */ `{ float ao=gSh, nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=clamp(pow(nv+ao,exp2(-16.*material.roughness-1.))-1.+ao,0.,1.);
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect*=mix(1.,clamp(ao*1.35,0.,1.),.8);
  #endif
}`;
const v4 = (a, b = 0, c = 0, d = 0) => new THREE.Vector4(a, b, c, d);
/** The numbers of a model for the programs, out of its row in table.js. */
export function numbers(I, pic, low) {
  const L = I.boxes || {}, off = [9, 9, 9, 9], b = (k) => ({ value: v4(...(L[k] || off)) });
  return { uPic: { value: pic }, uDecal: { value: decals(low) }, uGrime: { value: grime() }, uGlow: GLOW, uHub: { value: v4(I.hub[0], I.hub[1], (I.hub[2] + I.hub[3]) / 2, I.hub[4]) }, uSize: { value: v4(I.size[0], I.size[1], I.size[2], I.r) }, uKind: { value: v4(I.privacy ?? 0, I.day ?? 1, I.amber ?? 0, I.sill ?? 0.2) },
    uSign: { value: (I.sign || [off, off, off]).map((q) => v4(...q)) }, uLm: { value: ['head', 'tail', 'turnF', 'turnR'].map((k) => b(k).value) }, uDash: { value: v4(...(I.dash || off)) }, uFirm: { value: v4(...((I.firm && I.side) || [0, 0, 0, 0])) }, uHinge: { value: [1, 2, 3, 4].map((d) => new THREE.Vector3(...(I.doors?.[d]?.[0] || [0, 0, 0]))) }, uDoor: { value: v4(0) }, uGone: { value: 0 } };
}
/** what: 'near' (levels 0 and 1), 'far' (the skins), 'glass'. U: numbers(…), shared by all materials of a model. doors: the car of the player, whose doors open. */
export function carPaint(what, U, { low = false, doors = false, soft = !low } = {}) {
  const glass = what === 'glass', coat = !glass && !low, m = new (coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ envMapIntensity: 1 }); if (coat) { m.clearcoat = 1; m.clearcoatRoughness = 0.05; }
  if (what !== 'far') m.defines.NEAR = 1; if (doors) m.defines.DOORS = 1; if (soft) m.defines.SOFT = 1;
  if (glass) Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: doors ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD_V).replace('#include <beginnormal_vertex>', NORMAL_V).replace('#include <begin_vertex>', BODY_V).replace('#include <project_vertex>', PULL_V);
    let f = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + HEAD_F)
      .replace('#include <color_fragment>', `#ifdef SOFT\n { float q=ignW(gl_FragCoord.xy); if(vDr.w>=0.?q>vDr.w:q<=-vDr.w) discard; } // one level fades into the next\n#endif\n ${glass ? 'diffuseColor=vec4(carGlass(),gA);' : 'diffuseColor.rgb=carSkin(vColor.rgb);'}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${coat || glass ? 'gR' : 'mix(gR,.13,gCoat)'};`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=${coat || glass ? 'gM' : 'gM*(1.-.6*gCoat)'};`)
      .replace('#include <normal_fragment_maps>', `normal=normalize(mat3(viewMatrix)*around(gN))${glass && doors ? '*faceDirection' : ''}; nonPerturbedNormal=normal;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;').replace('#include <lights_fragment_end>', TAME).replace('#include <aomap_fragment>', glass ? '' : CORNERS);
    if (coat) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat*=gCoat*(1.-.35*gFilm); material.clearcoatRoughness=mix(material.clearcoatRoughness,.42,gFilm);');
    if (glass) f = f.replace('#include <opaque_fragment>', '{ float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.); diffuseColor.a=min(1.,gA+(1.-gA)*(.04+.96*pow(1.-nv,5.))*step(.001,gA)); }\n#include <opaque_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `fleet|${what}|${doors}|${soft}|${low}`; return shade(m, { wet: 0, up: false });
}
