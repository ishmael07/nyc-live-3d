// What the real cars are made of (models: scripts/cars, places and sizes: table.js). One program for everything solid, one for glass and lamps; each model has its own copy of the numbers and its picture.
// Paint needs no picture: flakes under a clear coat that mirrors the street, dust and salt where the wheels throw them, drops when it rains. Everything else reads the picture of the car, three layers:
// colour + shade | slope x, slope y | roughness, metal. The far levels are one closed skin with a photograph of the car: colour + shade | roughness, lamp glass | share of paint, share of window.
import * as THREE from 'three';
import { shade } from '../shade.js';
import { GLOW } from '../kit.js';
import { decals, grime } from '../car-decals.js';
import { REGISTRY } from './mix.js';

// The paint of private cars and of those one calls: how many of a make are grey, black, white … is counted (registry.js), the shades within a group are chosen here. Grey: from silver to graphite.
const SHADES = [[0xb2b6b8, 0x9a9fa3, 0x84898d, 0x6b7074, 0x55595e, 0x3a3e43, 0x26292e], [0x0b0c0d, 0x101113, 0x15161a], [0xe3e4e3, 0xdcdcd9, 0xd4d6d6], [0x11203f, 0x1c3154, 0x16294a, 0x233c59, 0x5a7288], [0x7c1a1c, 0x55141a, 0x8f1216], [0x2c3b34, 0x3d4a4c, 0x3b4a30], [0x6a5e4f, 0x7d7362, 0x3f2f26], [0xb8501a, 0xd2ab1c, 0x2f8a3c, 0x3d2450]].map((L) => L.map((c) => new THREE.Color(c)));
/** The paint of a car of that make; r (0..1) decides. hired: one that somebody has called, half of them are black. */
export function coat(make, r, hired = false) { const L = (hired && REGISTRY.black) || REGISTRY.paint[make] || REGISTRY.paint['*']; let q = r * L.reduce((s, w) => s + w, 0), i = 0; while (i < 7 && q >= L[i]) q -= L[i++]; const S = SHADES[i]; return S[Math.min(S.length - 1, Math.floor((q / (L[i] || 1)) * S.length))]; }

/** Parts, the same numbers as in scripts/cars/bake.py: 0 paint 1 trim 2 inside 3 tyre 4 rim 5 window 6 lamp glass 7 lamp 8 9 plates 10 lamp on the roof of a cab 11 second colour 12 mirror 13 bare plastic and the underside 14 far skin 15 blinking lamps of police and ambulances 16 people. */
const VARY = /* glsl */ `flat varying vec4 vK, vDr, vFg, vMi; varying vec4 vCp; varying vec3 vCn; varying vec2 vCu;`;
const HEAD_V = /* glsl */ `
attribute vec4 kit, drive, pose; attribute float fade; uniform vec4 uCarHub, uCarSize, uCarKind;
${VARY}
mat2 turn2(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
#ifdef DOORS
/** Only the car of the player and the badly hit ones: uDoor = how far each door is open, uHelm = middle and tilt of the steering wheel, uTurn = how far it is turned, uHit = where it was hit (x, y, how hard, seed) and uPush which way the sheet went, uCrew: 0 nobody at the wheel. */
uniform vec3 uHinge[4]; uniform vec4 uDoor, uHelm, uHit[8], uPush[8]; uniform float uTurn, uHits, uCrew; uniform vec3 uBack;
vec3 dent(vec3 p){ vec3 o=vec3(0.); for(int i=0;i<8;i++){ if(float(i)>=uHits) break; vec4 h=uHit[i], s=uPush[i]; float R=.55+.75*h.z, dx=p.x-h.x, dy=p.y-h.y, d2=(dx*dx+dy*dy)/(R*R); if(d2>1.||p.z>1.32) continue;
  float fold=.62+.38*sin(p.x*9.1+p.z*13.7+h.w)*cos(p.y*10.3-p.z*7.9+h.w*2.), f=(1.-d2)*(1.-d2)*(p.z<.95?1.:max(0.,(1.32-p.z)/.37))*(.05+.3*h.z)*fold; o+=vec3(s.xy*f,(abs(s.x)>.6&&p.z>.6?.22:-.05)*f); } return o; }
#endif`;
/** What lies on the paint (bars, plates, lamps) is drawn a hair nearer to the eye than it is: the paint under it has fewer triangles than it was built for and would come through. */
const PULL_V = /* glsl */ `#include <project_vertex>
  if(part==1.||part==7.||part==8.||part==9.||part==15.){ float d=length(mvPosition.xyz), k=clamp(d*.0014,.002,.028); vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-k/max(d,.2)),1.); gl_Position.z=q.z/q.w*gl_Position.w; }`;
const BODY_V = /* glsl */ `#include <begin_vertex>
  { float bits=floor(pose.w/512.+.001);
    #define BIT(q) mod(floor(bits/q),2.)
    vK=vec4(part,door,kz,kit.w); vFg=vec4(BIT(1.),BIT(2.),BIT(4.)+BIT(8.)>1.5?2.:BIT(4.)-BIT(8.),BIT(16.)+2.*BIT(32.)); float no=floor(drive.w*.5+.01); vDr=vec4(step(.03,drive.y)*(.8+.2*drive.y),drive.z,drive.w-no*2.,fade); /* a brake lamp is on or off */ vCu=uv;
    if(spin) transformed.xz=hub+rm*(transformed.xz-hub); if(steer){ vec2 k=vec2(hub.x,sign(position.y)*uCarHub.z); transformed.xy=k+sm*(transformed.xy-k); }
    #ifdef DOORS
      if(helm) transformed=uHelm.xyz+hm*(transformed-uHelm.xyz); else if(sheet) transformed+=dn0;
      if(door>.5&&door<4.5){ int i=int(door)-1; float w=uDoor[i]; if(w!=0.){ vec2 k=uHinge[i].xy; transformed.xy=k+turn2(w)*(transformed.xy-k); } }
    #endif
    vCp=vec4(transformed,kit.y/255.); vCn=objectNormal; if(kz<.5){ float z=transformed.z-uCarHub.w; transformed+=vec3(z*pose.y,-z*pose.z,transformed.y*pose.z-transformed.x*pose.y); } // the body dips, squats and leans on its springs
    float st=mod(no*7.+3.,24.); if(abs(part-10.)<.5){ bool ad=fract(no*.4142136+.53)<.38, board=kit.w>.5&&kit.w<2.5; if(vFg.x<.5||(board&&!ad)) transformed=vec3(0.,0.,-.5); else if(ad&&!board) transformed.x+=.30; } // the lamp on the roof of a cab, behind it the board that some carry
    if(abs(part-8.)<.5&&vFg.x<.5&&mod(vFg.w,2.)<.5&&st>21.5) transformed=vec3(0.,0.,-.5); // Pennsylvania hands out one plate only
    if(part==16.){ float who=floor(kit.w/8.+.01), h=fract(no*.7548777+.31); bool cab=vFg.x>.5, here=drive.z>.5&&BIT(64.)<.5&&(who==0.?h<.62:who==1.?h>=.62:who==2.?(cab?vDr.z<.5:h<(mod(vFg.w,2.)>.5?.6:.12)):true);
      #ifdef DOORS
        if(who!=2.&&uCrew<.5) here=false;
      #endif
      if(!here) transformed=vec3(0.,0.,-.5); } // a man or a woman at the wheel, somebody in the back of a cab that is not free
    vec2 d=vec2(1.,0.);
    #ifdef USE_INSTANCING
      d=normalize(instanceMatrix[0].xy);
    #endif
    vMi=vec4(no,fract(no*.6180340+.13),d); }`;
const NORMAL_V = /* glsl */ `#include <beginnormal_vertex>
  float part=mod(kit.x,32.), door=floor(kit.x/32.+.001), kz=kit.z;
  #ifdef DOORS
    bool helm=kz>4.5, sheet=uHits>.5&&!helm&&kz<.5&&part!=2.&&part!=16.; mat3 hm=mat3(1.); vec3 dn0=vec3(0.);
    if(helm){ kz=0.; float a=-uTurn, s=sin(a), c=cos(a), t=1.-c; vec3 k=vec3(cos(uHelm.w),0.,-sin(uHelm.w)); hm=mat3(t*k.x*k.x+c,t*k.x*k.y+s*k.z,t*k.x*k.z-s*k.y,t*k.x*k.y-s*k.z,t*k.y*k.y+c,t*k.y*k.z+s*k.x,t*k.x*k.z+s*k.y,t*k.y*k.z-s*k.x,t*k.z*k.z+c); objectNormal=hm*objectNormal; }
    if(sheet){ dn0=dent(position); vec3 t1=normalize(abs(objectNormal.z)<.9?cross(objectNormal,vec3(0.,0.,1.)):cross(objectNormal,vec3(1.,0.,0.))), t2=cross(objectNormal,t1), g=cross(t1*.04+dent(position+t1*.04)-dn0,t2*.04+dent(position+t2*.04)-dn0); objectNormal=normalize(g*sign(dot(g,objectNormal)+1e-6)); }
  #endif
  bool spin=kz>.5&&kz<2.5, front=mod(kz,2.)>.5, steer=kz>.5&&front; vec2 hub=vec2(front?uCarHub.x:uCarHub.y,uCarHub.w); mat2 rm=turn2(-drive.x), sm=turn2(pose.x);
  if(spin) objectNormal.xz=rm*objectNormal.xz; if(steer) objectNormal.xy=sm*objectNormal.xy;
  #ifdef DOORS
    if(door>.5&&door<4.5){ float w=uDoor[int(door)-1]; if(w!=0.) objectNormal.xy=turn2(w)*objectNormal.xy; }
  #endif`;

const HEAD_F = /* glsl */ `
precision highp sampler2DArray;
${VARY}
uniform sampler2DArray uCarPic; uniform sampler2D uDecal, uGrime; uniform float uGlow; uniform vec4 uCarHub, uCarSize, uCarKind, uSign[3], uCarLm[4], uDash, uFirm, uMedic;
// uCarHub: front and rear axle, half the track, height of the hubs | uCarSize: length, width, height, radius of a wheel | uCarKind: share of cars with dark rear windows, lamps by day, amber turn signals behind, height of the sills
// uSign: x0 x1 z0 z1 of the lettering on the front door, on the rear door, on the side of a van | uCarLm: y0 y1 z0 z1 of head lamps, tail lamps, turn signals in front and behind | uDash: x from, x to, z from, z to of the instruments | uFirm: the side of a van or a truck that carries a sign, likewise | uMedic: that of an ambulance
float gR=.5,gM=0.,gCoat=0.,gFilm=0.,gSh=1.,gIn=0.,gA=1.,gPx=.01; vec3 gE=vec3(0.), gN=vec3(0.,0.,1.); // gN: the slope in the frame of the car
vec4 pic(float l){ return texture(uCarPic,vec3(vCu,l),-.5); }
vec3 lin(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 around(vec3 l){ return vec3(vMi.z*l.x-vMi.w*l.y,vMi.w*l.x+vMi.z*l.y,l.z); } // from the car into the world
vec4 cellPx(vec4 r,float i,float cols,vec2 q){ vec2 o=vec2(r.x+(mod(i,cols)+clamp(q.x,.012,.988))*r.z,r.y+(floor(i/cols)+1.-clamp(q.y,.02,.98))*r.w); return texture2D(uDecal,vec2(o.x/1024.,1.-o.y/1280.)); }
bool in1(vec2 q){ return q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.; }
float boxy(vec2 q,vec4 b,float s){ vec2 d=max(vec2(b.x,b.z)-q,q-vec2(b.y,b.w)); return 1.-smoothstep(0.,s,max(d.x,d.y)); }
/** Slope t of a picture (across, down) on a surface with normal n, frame from the change of place and picture from pixel to pixel. */
vec3 bump(vec3 n,vec3 p,vec2 uv,vec2 t){ vec3 a=dFdx(p),b=dFdy(p),q1=cross(b,n),q0=cross(n,a); vec2 u=dFdx(uv),v=dFdy(uv); vec3 T=q1*u.x+q0*v.x,B=q1*u.y+q0*v.y; float d=max(dot(T,T),dot(B,B)); if(d<=0.) return n; d=inversesqrt(d); return normalize(T*d*t.x+B*d*t.y+n*sqrt(max(.05,1.-dot(t,t)))); }
/** Beads of rain on lacquer and glass: they tilt the slope, stand on what lies flat and run on what stands. */
vec3 beads(vec3 n,vec3 p,float k){
  if(k<.02||gPx>.004) return n; bool top=abs(n.z)>.55, side=abs(n.y)>abs(n.x); vec2 q=top?p.xy:side?p.xz:p.yz; float soft=smoothstep(.004,.0012,gPx); vec3 r=n;
  for(int j=0;j<2;j++){ vec2 g=q/(j==0?.0125:.0062)+float(j)*17.3; if(!top) g.y=g.y*.62+uTime*(j==0?.22:.05)*step(.8,hs(vec2(floor(g.x),3.))); vec2 i=floor(g); float h=hs(i+float(j)*5.), rr=.16+.24*h; if(hs(i+9.1)>k*(j==0?.55:.8)) continue; vec2 e=(fract(g)-.5-(vec2(hs(i+3.3),hs(i+7.7))-.5)*.42)/rr; float d=dot(e,e); if(d<1.){ vec2 s=e*(1.-.35*d)*1.1*soft; r+=top?vec3(s,0.):side?vec3(s.x,0.,s.y):vec3(0.,s); } }
  return normalize(r); }
vec4 gr, sd; float gDirty; const vec3 MUD=vec3(.118,.112,.104), SALT=vec3(.30,.297,.29);
/** What every part of the car wants to know about dirt: gFilm = how dull the dust makes the coat. */
void road(vec3 p,vec3 n,bool clean){
  sd=fract(vMi.x*vec4(.6180340,.7548777,.5698403,.4142136)+vec4(.13,.37,.71,.29)); gr=texture2D(uGrime,vec2(p.x*.42+p.y*.23,p.z*.42+p.y*.31)+sd.xy); gDirty=mix(.18,1.,sd.y*sd.y)*(clean?.4:1.);
  float zd=p.z-uCarKind.w, r=uCarSize.w, near_=max(smoothstep(.75,.0,abs(p.x-uCarHub.x+r+.25)),smoothstep(.75,.0,abs(p.x-uCarHub.y+r+.25)))*smoothstep(.62,.05,zd), rear=smoothstep(-.3,-.8,n.x);
  gFilm=gDirty*clamp(.16*smoothstep(.35,.95,n.z)*(.5+gr.r)+(.35+.75*gr.r)*smoothstep(.55,.02,zd)+.55*near_*(.4+gr.r)+rear*smoothstep(1.3,.2,zd)*.34*(.35+gr.r)+.22*gr.g*step(abs(n.z),.6)*smoothstep(.0,.4,uCarSize.z*.62-p.z),0.,1.)*(1.-.65*uWet); }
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
/** An ambulance: a broad red band all round with a thin blue one below it, its name on the box and, in mirror writing, on the bonnet. */
void medic(inout vec3 c,vec3 p,vec3 n){
  if(uMedic.y<=uMedic.x) return; float z=p.z-uMedic.z, e=max(.002,gPx), L=uCarSize.x*.5; vec2 q; vec4 s;
  if(abs(n.z)<.62){ c=mix(c,vec3(.44,.010,.012),smoothstep(0.,e,z)*smoothstep(e,0.,z-.21)); c=mix(c,vec3(.012,.035,.20),smoothstep(0.,e,z+.075)*smoothstep(e,0.,z+.035)); }
  if(abs(n.y)>.7){ vec2 m=vec2((uMedic.x+uMedic.y)*.5,uMedic.w-.40); float w=min((uMedic.y-uMedic.x)*.74,2.1); q=vec2((p.x-m.x)/w+.5,(p.z-m.y)/(w*.25)+.5); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ s=cellPx(vec4(0.,1024.,512.,128.),0.,2.,q); c=mix(c,s.rgb,s.a); } q.y=(p.z-m.y+w*.215)/(w*.19)+.5; q.x=(q.x-.5)/.76+.5; if(in1(q)){ s=cellPx(vec4(0.,1024.,512.,128.),1.,2.,q); c=mix(c,s.rgb,s.a); } }
  if(n.x<-.7){ q=vec2(.5-p.y/1.5,(p.z-uMedic.w+.12)/.375+.5); if(in1(q)){ s=cellPx(vec4(0.,1024.,512.,128.),0.,2.,q); c=mix(c,s.rgb,s.a); } }
  if(p.x>0.&&n.z>.25&&n.x>.05){ q=vec2(.5-p.y/1.15,(p.x-L+.52)/-.30+.5); if(in1(q)){ s=cellPx(vec4(0.,1024.,512.,128.),0.,2.,q); c=mix(c,s.rgb,s.a); } } }
/** The sign of a firm on a van or a truck, and what somebody sprayed there. */
void firm(inout vec3 c,vec3 p,vec3 n){
  float W=uFirm.y-uFirm.x, H=uFirm.w-uFirm.z, i=mod(vMi.x,7.), tg=mod(vMi.x,W>3.?5.:9.); if(W<=0.) return; vec2 m=vec2(uFirm.x+uFirm.y,uFirm.z+uFirm.w)*.5, q; vec4 s;
  if(i<4.&&abs(n.y)>.7){ float w=min(W*.92,H*2.9); q=vec2((p.x-m.x)/w+.5,(p.z-m.y-H*.10)/(w*.25)+.5); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ s=cellPx(vec4(0.,512.,512.,128.),i,2.,q); c=mix(c,s.rgb,s.a*.92); } }
  if(tg<2.){ float w=min(W,H*2.); q=vec2((p.x-m.x)/w+.35+sd.z*.3,(p.z-uFirm.z)/(w*.46)+.04); if(p.y>0.) q.x=1.-q.x; bool back=n.x<-.7; if(back) q=vec2(.5-p.y/2.1,(p.z-uFirm.z)/1.05+.1); if(in1(q)&&(back||abs(n.y)>.7)){ s=cellPx(vec4(0.,768.,512.,256.),tg,2.,q); c=mix(c,s.rgb,s.a*.88); } } }
/** Somebody in the car: 0 skin 1 hair 2 shirt 3 trousers 4 shoes; vCu.x is the light and shade of the picture this came from. */
vec3 person(float k){ float who=floor(k/8.+.01), z=k-who*8., h=fract(vMi.y*7.31+who*.37), q=fract(h*13.7), r=fract(h*57.3), s=fract(h*29.1), l=clamp(vCu.x*2.,.2,1.8); vec3 c; gR=.85; bool cop=vFg.y>.5;
  if(z<.5){ float t=floor(r*6.); c=t<1.?vec3(.50,.29,.20):t<2.?vec3(.36,.20,.125):t<3.?vec3(.23,.12,.072):t<4.?vec3(.105,.052,.033):t<5.?vec3(.58,.37,.27):vec3(.30,.17,.105); gR=.55; l=sqrt(l); }
  else if(z<1.5) c=cop?vec3(.012,.014,.028):q<.55?vec3(.013,.011,.010):q<.8?vec3(.045,.024,.014):q<.92?vec3(.20,.19,.18):vec3(.21,.12,.05);
  else if(z<2.5){ float t=floor(s*8.); c=cop?vec3(.014,.018,.040):t<1.?vec3(.022):t<2.?vec3(.62,.61,.58):t<3.?vec3(.030,.045,.095):t<4.?vec3(.19,.19,.195):t<5.?vec3(.22,.040,.035):t<6.?vec3(.11,.17,.28):t<7.?vec3(.075,.085,.050):vec3(.33,.27,.19); }
  else c=z<3.5?(cop||r<.5?vec3(.020,.022,.030):vec3(.045,.065,.12)):vec3(.02);
  return c*l; }
vec3 plateOf(float part){ float i=vFg.x>.5?28.+mod(vMi.x,4.):mod(vFg.w,2.)>.5?24.+mod(vMi.x,4.):mod(vMi.x*7.+3.,24.); vec2 q=vec2(vCu.x,1.-vCu.y); vec3 c=cellPx(vec4(0.,0.,128.,64.),i,8.,q).rgb; gR=.42; gCoat=.25; if(part>8.5){ gE+=c*vec3(1.,.93,.8)*uGlow*.45*vDr.y*smoothstep(-.1,1.,q.y); } return c; }
/** A burning lamp is hottest in its middle. */
float heart(vec3 p){ vec4 b=uCarLm[0]; vec2 q=(vec2(abs(p.y),p.z)-vec2(b.x+b.y,b.z+b.w)*.5)/max(vec2(.05),vec2(b.y-b.x,b.w-b.z)*.5); return mix(1.5,.32,smoothstep(.1,1.05,length(q))); }
const vec3 WHITE_L=vec3(1.,.95,.88), RED_L=vec3(1.,.020,.010), AMBER_L=vec3(5.5,1.7,.07);
#ifdef DOORS
uniform vec4 uHurt, uLamp4; uniform float uHurtS; uniform vec3 uBack;
float hn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=i.xy+i.z*37., b=a+37.; return mix(mix(mix(hs(a),hs(a+vec2(1.,0.)),f.x),mix(hs(a+vec2(0.,1.)),hs(a+vec2(1.,1.)),f.x),f.y),mix(mix(hs(b),hs(b+vec2(1.,0.)),f.x),mix(hs(b+vec2(0.,1.)),hs(b+vec2(1.,1.)),f.x),f.y),f.z); }
/** How badly a place was hit: uHurt = front, left, back, right, 0..1. */
float hitAt(vec3 p){ float W=uCarSize.y*.5, L=uCarSize.x*.5; vec4 z=vec4(smoothstep(L-.95,L-.05,p.x),smoothstep(W-.22,W-.03,p.y),smoothstep(.85-L,.05-L,p.x),smoothstep(W-.22,W-.03,-p.y))*uHurt; return max(max(z.x,z.z),max(z.y,z.w)); }
/** 1 where a lamp is out. uLamp4: front left, front right, back left, back right. */
float outAt(vec3 p){ float L=uCarSize.x*.5; return min(1.,dot(vec4(step(L-.95,p.x)*vec2(step(.25,p.y),step(.25,-p.y)),step(p.x,.75-L)*vec2(step(.3,p.y),step(.3,-p.y))),uLamp4)); }
/** Scratches and bare metal where it was hit. */
vec3 hurt(vec3 c,vec3 p,float part){ float k=hitAt(p)*(1.-.75*smoothstep(.75,1.15,p.z)); gE*=1.-outAt(p); if(k<=.01) return c;
  float a=hn(p*vec3(3.1,3.1,5.)+uHurtS), b=hn(p*vec3(5.,24.,46.)+uHurtS*3.), d=hn(p*vec3(7.,7.,9.)+uHurtS*7.), rub=smoothstep(.98-.62*k,1.06-.55*k,a*.55+b*.5), bare=smoothstep(.55,.75,rub*b*1.3)*step(part,.5), dirt=smoothstep(.9-.5*k,1.2-.4*k,d);
  c=mix(c,mix(vec3(.10,.10,.105),c*.45,.4),rub*.85); c=mix(c,vec3(.36,.37,.38),bare); gM=mix(gM,.75,bare); gR=mix(gR,mix(.6,.42,bare),rub); gCoat*=1.-rub; c*=1.-.35*dirt; gN=normalize(gN+(vec3(hn(p*6.5+uHurtS),hn(p*6.5+uHurtS+9.),hn(p*6.5+uHurtS+21.))-.5)*.9*k*k); return c; }
/** A pane that got a knock: lines from the middle outwards and rings round it. */
float cracks(vec3 p,vec3 n){ float k=hitAt(vec3(p.x+(p.x>0.?1.1:-1.0),p.y*1.02,.8)); if(k<.42) return 0.; vec2 q=(abs(n.y)>.6?p.xz:p.yz)-vec2(hs(vec2(uHurtS,1.))-.5,1.15), i; float r=length(q), a=atan(q.y,q.x)/6.2832*17.; float w=fwidth(r)*.8+.0006, l=abs(fract(a+hn(vec3(r*7.,floor(a),uHurtS))*.8)-.5)*r*.37, g=abs(fract(r*5.+hn(vec3(floor(a),r,3.))*.7)-.5)*.2; return smoothstep(w,0.,min(l,g+step(hs(vec2(floor(a),floor(r*5.))),.45)))*smoothstep(.42,.75,k)*smoothstep(1.3,.2,r); }
#endif
/** Everything solid. */
vec3 carSkin(vec3 paint){
  vec3 p=vCp.xyz, n=normalize(vCn), c=vec3(.02); float part=floor(vK.x+.5), a=abs(p.y), sy=p.y<0.?-1.:1.; gSh=vCp.w; gN=n; gPx=clamp(max(length(dFdx(p)),length(dFdy(p))),2e-4,.2); bool cop=vFg.y>.5; road(p,n,cop); float lac=0.;
  if(part==0.||part==11.){ c=lacquer(part==0.?paint:vec3(.012)); if(part==0.){ letters(c,p,n,1.); firm(c,p,n); medic(c,p,n); } c=dust(c,.40); lac=1.; }
  else if(part==14.){ vec4 A=pic(0.),B=pic(1.),M=pic(2.); float pm=M.r, gm=M.a, lm=B.a; vec3 e=lin(A.rgb), q=lacquer(paint); letters(q,p,n,1.); firm(q,p,n); medic(q,p,n); q=dust(q,.40); gSh=A.a; float met=smoothstep(.26,.18,B.r)*(1.-min(1.,pm+gm+lm)); c=e*mix(vec3(1.),vec3(.62,.68,.65),gm)+q*pm; c=mix(c,dust(c,.45),(1.-pm)*(1.-gm)); gR=mix(B.r,gR,pm); gR=mix(gR,.4,gm); gM=max(met*.9,gM*pm); gCoat=clamp(pm+gm+lm,0.,1.); gFilm*=1.-.5*gm; lac=gCoat;
    if(lm>.02){ vec2 q2=vec2(a,p.z); float sg=(vFg.z>1.5||vFg.z*sy>.5)?1.:0.; if(p.x>0.) gE+=lm*(WHITE_L*boxy(q2,uCarLm[0],.03)*vDr.y*(.25*uCarKind.y+7.*uGlow)+AMBER_L*boxy(q2,uCarLm[2],.03)*sg); else gE+=lm*(RED_L*boxy(q2,uCarLm[1],.03)*(vDr.x*3.4+vDr.y*(.10+uGlow*.7))+mix(vec3(2.6,.06,.03),AMBER_L,uCarKind.z)*boxy(q2,uCarLm[3],.03)*sg); } }
  else if(part==8.||part==9.) c=plateOf(part);
  else if(part==10.){ float k=floor(vK.w+.5); if(vCu.x<-.5||k==2.||k==3.){ c=vec3(.012); gR=.4; }
    else if(k==1.){ float h=fract(vMi.x*.7320508+.21); vec3 g=h<.25?vec3(.26,.010,.022):h<.45?vec3(.010,.030,.15):h<.6?vec3(.012):h<.8?vec3(.012,.12,.085):vec3(.50,.17,.015); vec4 s=cellPx(vec4(0.,1152.,512.,128.),step(.5,fract(h*7.3)),2.,vec2(vCu.x,1.-vCu.y)); c=mix(g*(.7+.6*vCu.x),s.rgb,s.a); gE=c*vDr.y*(.15+1.4*uGlow); gR=.22; } // the board
    else if(vCu.x<1.5&&k!=4.){ vec3 s=cellPx(vec4(256.,256.,128.,64.),mod(vMi.x,8.),4.,vec2(vCu.x,1.-vCu.y)).rgb; s=mix(vec3(.007),s,smoothstep(.22,.80,s.g)); c=s*.9; gE=s*vDr.z*(.30+1.3*uGlow); gR=.35; } else { c=vec3(.75,.7,.55); gE=c*vDr.z*(.2+.8*uGlow); gR=.35; } }
  else if(part==12.){ c=vec3(.62,.64,.66); gR=.03; gM=1.; }
  else if(part==13.){ c=dust(vec3(.030),.5); gR=.62; }
  else if(part==15.){ float k=floor(vK.w+.5), h=floor(k*.25+.01); k-=h*4.; vec3 t=k<.5?vec3(1.,.022,.014):k<1.5?vec3(.025,.10,1.):k<2.5?vec3(.85,.92,1.):vec3(1.,.42,.03); vec2 e=abs(fract(vec2(abs(n.x)>abs(n.y)?p.y:p.x,p.z)/.018)-.5); c=t*(.16+.30*smoothstep(.5,.1,max(e.x,e.y))); gR=.10; gCoat=1.; if(vFg.w>1.5){ float u=fract(uTime*1.18+h*.5); gE=t*(u<.4?(mod(u,.135)<.075?7.:1.6):.05); } }
  else if(part==16.){ c=person(vK.w); gIn=1.; }
  else { vec4 A=pic(0.),M=pic(2.); c=lin(A.rgb); gR=clamp(M.r,.08,1.); gM=M.a; gSh*=A.a;
    #ifdef NEAR
      vec4 B=pic(1.); gN=bump(n,p,vCu,vec2(B.r,B.a)*2.-1.);
    #endif
    if(part==2.){ gIn=1.; vec4 b=uDash; bool face_=p.x>b.x&&p.x<b.y&&p.z>b.z&&p.z<b.w;
      if(!face_&&(vFg.x+vFg.y>.5||sd.w<.62)){ float l=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(l*.13),smoothstep(.08,.26,l)); } // black leather, mostly; the rest as the picture has it
      { float up=smoothstep(.80,.85,p.z/uCarSize.z)*smoothstep(-.1,-.45,n.z*(gl_FrontFacing?1.:-1.)); c=mix(c,vec3(.36,.35,.33)*(.9+.4*sqrt(dot(c,vec3(.33)))),up); gR=mix(gR,.95,up); gM*=1.-up; } /* the lining of the roof is light grey in nearly every car */
      if(vDr.y>.5&&face_){ float l=max(c.r,max(c.g,c.b)); gE+=c*smoothstep(.10,.5,l)*(.10+.75*uGlow); } } // the instruments shine
    else if(part==1.&&vK.w>7.5){ gSh=.5+.5*gSh; c=mix(c,max(c,vec3(.62)),smoothstep(.3,.7,gM)); if(vK.w>8.5&&p.x>0.){ c=vec3(.80); gM=.65; gR=.20; gSh=.4+.6*gSh; } gE+=(p.x>0.?WHITE_L*vDr.y*(.05*uCarKind.y+.7*uGlow)*heart(p):RED_L*(vDr.x*1.15+vDr.y*uGlow*.2))*(.2+gM)*A.a; gIn=1.; } // the mirrors behind the cover of a lamp
    else { c*=1.+1.3*smoothstep(.6,.9,gM)*smoothstep(.34,.16,gR)*smoothstep(.09,.2,c.g); // chrome
      if(part==3.){ float g=dot(c,vec3(.3333)); c=mix(vec3(g),c,.25)/(1.+g/.06); } c=dust(c,part==3.?.20:.36); gR=mix(gR,.8,gFilm*.6); gM*=1.-gFilm*.5; } }
  #ifdef DOORS
    if(part!=2.&&part!=16.&&vK.z<.5) c=hurt(c,p,part);
    if(!gl_FrontFacing&&part!=2.&&part!=16.){ float up=smoothstep(.69,.73,p.z/uCarSize.z); /* the back of the sheet metal: black below, under the roof and on the pillars the light cloth of the lining */ c=mix(vec3(.045),vec3(.40,.39,.37)*(1.-uBack.z)*(.93+.14*hs(floor(p.xy*vec2(420.,420.))+floor(p.z*420.))),up); gR=.85+.1*up; gM=0.; gCoat=0.; gFilm=0.; gE=vec3(0.); gN=-gN; gIn=1.; gSh=1.; }
  #endif
  if(gIn<.5){ if(lac<.5){ c*=1.-.32*uWet; gR=mix(gR,gR*.5,uWet); }
    #ifdef NEAR
      if(lac>.5) gN=beads(n,p,uRain+.4*uWet);
    #endif
    float idle=1.-.45*vDr.y, sn=uSnow*idle*smoothstep(.45,.85,n.z+vno(vWpos.xy*6.)*.25-.12); if(sn>0.){ c=mix(c,vec3(.82,.85,.9),sn); gR=mix(gR,.9,sn); gM*=1.-sn; gCoat*=1.-sn; } }
  return c; }
/** Windows and lamps, laid over what is behind them: the light they add, and gA = how much they hide. */
vec3 carGlass(){
  vec3 p=vCp.xyz, n=normalize(vCn); float part=floor(vK.x+.5), sy=p.y<0.?-1.:1., kind=floor(vK.w+.5); gN=n; gPx=clamp(max(length(dFdx(p)),length(dFdy(p))),2e-4,.2); road(p,n,vFg.y>.5); gR=.03; gM=0.; bool back=p.x<0.; vec3 c;
  if(part==5.){ bool dark=vFg.x<.5&&sd.x<uCarKind.x&&p.x<uSign[0].x-.02; c=dark?vec3(.004):vec3(.004,.006,.005); gA=dark?.74:.22; float f=clamp(gFilm*.5+.05*gDirty*gr.r,0.,.6); c+=MUD*f; gA=mix(gA,1.,f*.6); gN=beads(n,p,uRain+.4*uWet); float sn=uSnow*(1.-.75*vDr.y)*smoothstep(.45,.85,n.z+vno(vWpos.xy*6.)*.3); c=mix(c,vec3(.8,.83,.88),sn); gA=mix(gA,1.,sn); gR=mix(gR,.9,sn);
    #ifdef DOORS
      if(!gl_FrontFacing){ c*=.6; gA*=dark?.75:.35; } float cr=cracks(p,n); c=mix(c,vec3(.42,.46,.45),cr); gA=max(gA,cr*.75);
    #endif
    return c; }
  float brake=vDr.x, on=vDr.y, alive=1.;
  #ifdef DOORS
    float gone=outAt(p); alive=1.-gone; if(gone>.5&&part==6.){ float h=hn(p*34.); if(h<.55) discard; c=vec3(.10); gA=.5; return c; }
  #endif
  float sg=(vFg.z>1.5||vFg.z*sy>.5)?1.:0.; vec3 V=normalize(p-(uEyeW-vWpos)); vec2 cell=vec2(abs(n.x)>abs(n.y)?p.y:p.x,p.z)/.011, e=abs(fract(cell)-.5); float fine_=smoothstep(.007,.002,gPx), facet=mix(.75,.45+1.1*max(0.,.5-e.x-e.y+.25),fine_); // prisms behind the cover
  if(part==6.){ if(back){ c=vec3(.21,.006,.006)*facet; gA=.62; float o=uCarLm[1].y-abs(p.y), h=smoothstep(uCarLm[1].z,uCarLm[1].z+.03,p.z)*(.35+facet*.8); // what burns deep inside lights the cover: the lamp behind it can be small
      gE=(vec3(1.,.022,.012)*brake*.55*smoothstep(.34,.10,o)+mix(vec3(1.,.022,.012),AMBER_L,uCarKind.z)*sg*1.1*smoothstep(.17,.12,o))*h*alive;
      #ifdef DOORS
        gE+=vec3(1.,.98,.94)*uBack.x*2.6*smoothstep(.17,.19,o)*smoothstep(.29,.27,o)*h*alive; if(uBack.x>.5) c*=1.-.8*smoothstep(.17,.19,o)*smoothstep(.29,.27,o);
      #endif
      } else { c=vec3(.006); gA=.10; } gN=beads(n,p,uRain+.4*uWet); gR=.04; return c; }
  // the lamps themselves: a patch over each, tinted when dark, burning when lit
  gR=.08; bool red=back&&(kind==1.||kind==2.||((kind==3.||kind==4.)&&uCarKind.z<.5)), amber=(kind==3.||kind==4.)&&!red;
  if(red){ c=vec3(.30,.007,.007)*facet; gA=.55; float l=kind<1.5?on*(.12+uGlow*.8)+brake*.9:kind<2.5?max(brake*5.,on*(.05+uGlow*.35)):max(sg*2.6,on*uGlow*.35); gE=vec3(1.,.022,.012)*l*(.45+facet*.9); }
  else if(amber){ c=vec3(.26,.075,.006)*facet*(back?1.:.55); gA=back?.6:.30; gE=AMBER_L*sg*(.4+facet*.8); }
  else if(kind==5.){ c=vec3(.16)*facet; gA=.45;
  #ifdef DOORS
    gE=vec3(1.,.98,.94)*uBack.x*(5.+2.*uGlow)*(.45+facet*.7);
  #endif
  }
  else { c=vec3(0.); gA=0.; float l=kind==6.?0.:on*(.6*uCarKind.y+7.5*uGlow)*heart(p);
  #ifdef DOORS
    if(kind==0.) l*=1.+(1.2+2.4*(1.-uGlow))*uBack.y;
  #endif
  gE=WHITE_L*l; }
  gE*=alive; return c; }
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
  float slit=smoothstep(.10,.72,ao); reflectedLight.directSpecular*=slit; reflectedLight.directDiffuse*=.30+.70*slit; // the sun hardly gets into the gap round a door
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect*=mix(1.,clamp(ao*1.35,0.,1.),.8); clearcoatSpecularDirect*=slit;
  #endif
}`;
const v4 = (a, b = 0, c = 0, d = 0) => new THREE.Vector4(a, b, c, d);
/** The numbers of a model for the programs, out of its row in table.js. */
export function numbers(I, pic, low) {
  const L = I.boxes || {}, off = [9, 9, 9, 9], b = (k) => ({ value: v4(...(L[k] || off)) });
  return { uCarPic: { value: pic }, uDecal: { value: decals(low) }, uGrime: { value: grime() }, uGlow: GLOW, uCarHub: { value: v4(I.hub[0], I.hub[1], (I.hub[2] + I.hub[3]) / 2, I.hub[4]) }, uCarSize: { value: v4(I.size[0], I.size[1], I.size[2], I.r) }, uCarKind: { value: v4(I.privacy ?? 0, I.day ?? 1, I.amber ?? 0, I.sill ?? 0.2) },
    uSign: { value: (I.sign || [off, off, off]).map((q) => v4(...q)) }, uCarLm: { value: ['head', 'tail', 'turnF', 'turnR'].map((k) => b(k).value) }, uDash: { value: v4(...(I.dash || off)) }, uFirm: { value: v4(...((I.firm && I.side) || [0, 0, 0, 0])) }, uMedic: { value: v4(...((I.medic && I.side) || [0, 0, 0, 0])) }, uHinge: { value: [1, 2, 3, 4].map((d) => new THREE.Vector3(...(I.doors?.[d]?.[0] || [0, 0, 0]))) }, uDoor: { value: v4(0) }, uHelm: { value: v4(...(I.helm ? [I.helm[0], I.helm[1], I.helm[2], I.helm[4]] : [0, 0, 0, 0])) }, uTurn: { value: 0 }, uHit: { value: Array.from({ length: 8 }, () => v4(0)) }, uPush: { value: Array.from({ length: 8 }, () => v4(0)) }, uHits: { value: 0 }, uCrew: { value: 1 }, uBack: { value: new THREE.Vector3() } /* it backs up, its high beam is on, how much darker the lining is while one sits inside */, uHurt: { value: v4(0) }, uLamp4: { value: v4(0) }, uHurtS: { value: 0 } };
}
/** what: 'near' (levels 0 and 1), 'far' (the skins), 'glass'. U: numbers(…), shared by all materials of a model. doors: the car of the player, whose doors open. */
export function carPaint(what, U, { low = false, doors = false, soft = !low } = {}) {
  const glass = what === 'glass', coat = !glass && !low, m = new (coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ envMapIntensity: 1 }); if (coat) { m.clearcoat = 1; m.clearcoatRoughness = 0.05; } if (doors && !glass) m.side = THREE.DoubleSide;
  if (what !== 'far') m.defines.NEAR = 1; if (doors) m.defines.DOORS = 1; if (soft) m.defines.SOFT = 1;
  if (glass) Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: doors ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, forceSinglePass: true });
  m.userData.hill = 'tilt'; /*hill:tilt*/ m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD_V).replace('#include <beginnormal_vertex>', NORMAL_V).replace('#include <begin_vertex>', BODY_V).replace('#include <project_vertex>', PULL_V);
    let f = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + HEAD_F)
      .replace('#include <color_fragment>', `#ifdef SOFT\n { float q=ignW(gl_FragCoord.xy); if(vDr.w>=0.?q>vDr.w:q<=-vDr.w) discard; } // one level fades into the next\n#endif\n ${glass ? 'diffuseColor=vec4(carGlass(),gA);' : 'diffuseColor.rgb=carSkin(vColor.rgb);'}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${coat || glass ? 'gR' : 'mix(gR,.13,gCoat)'};`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=${coat || glass ? 'gM' : 'gM*(1.-.6*gCoat)'};`)
      .replace('#include <normal_fragment_maps>', `normal=normalize(mat3(viewMatrix)*around(gN))${glass && doors ? '*faceDirection' : ''}; nonPerturbedNormal=normal;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;').replace('#include <lights_fragment_end>', TAME).replace('#include <aomap_fragment>', glass ? '' : CORNERS);
    if (coat) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat*=gCoat*(1.-.35*gFilm); material.clearcoatRoughness=mix(material.clearcoatRoughness,.42,gFilm);');
    if (glass && doors) f = f.replace('#include <opaque_fragment>', 'if(!gl_FrontFacing) outgoingLight*=.35; /* from the seat a pane mirrors less than it lets through */\n#include <opaque_fragment>');
    if (glass) f = f.replace('#include <opaque_fragment>', '{ float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.); diffuseColor.a=min(1.,gA+(1.-gA)*(.04+.96*pow(1.-nv,5.))*step(.001,gA)); }\n#include <opaque_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `fleet|${what}|${doors}|${soft}|${low}`; return shade(m, { wet: 0, up: false });
}
