// Shop windows: clear glass that mirrors the street, and behind it a room with real depth. GLSL for the parts of material.js, and the loader of the pictures (scripts/shops draws them).
// Two pictures a room carry their depth in alpha: what stands in the window, and the middle of the room. A ray from the eye is followed through them, so goods hide each other and move against the back wall as one walks by.
import * as THREE from 'three';
import { loadPicture } from '../../assets/index.js';
import { STICKERS, FIRST, LAYERS, FILES, FLIP, TABLE, BILLS, OPEN, ROOM } from './rooms.js';

/** uRoom: how many layers of pictures are there; their size against the big ones; clock of the day for the signs at the door (0 open, 1 shut) */
export const ROOMU = { uRooms: { value: null }, uRoom: { value: new THREE.Vector4(0, 1, 0, 0) } };
const f1 = (v) => (Number.isInteger(v) ? `${v}.` : `${v}`);
export const GLSL_GLASS = /* glsl */ `
uniform highp sampler2DArray uRooms; uniform vec4 uRoom;
#ifdef OUT2_OFF
#define ST_A 5
#define ST_M 5
#define ST_R 2
#else
#define ST_A 12
#define ST_M 10
#define ST_R 3
#endif
bool g_is(uint set, int rm){ return ((set>>uint(rm))&1u)!=0u; }
vec2 g_x, g_y; float g_h; // a pixel on the glass, and how far the eye is from the wall
vec4 g_tex(float layer, vec2 u, vec2 k, float Y){ float g=1.+Y/g_h; return textureGrad(uRooms,vec3(u.x,1.-u.y,layer),g_x*g*k,g_y*g*k); }
/** Place in a picture with depth: the windows on either side of the door show different parts of it. off: shift, 1 or -1, more shift beyond the door */
float g_at(float x, float door, vec3 off){ return x*off.y+off.x+(x>door&&door>-1.?off.z:0.); }
/** Follows the ray through a picture with depth. o + s*Y: its place Y metres behind the glass (x along the shop, y over the foot of the picture); y0: where the picture begins; size: metres; tilt: cos, sin, lowest line, depth; cut: from where to where along the shop; gap: middle and half width of a place that stays empty. Returns the colour, w: how deep (below 0: nothing) */
vec4 g_ray(float layer, vec2 o, vec2 s, float y0, vec2 size, vec4 tilt, vec2 cut, vec2 gap, vec3 off, int n, float px){
  float d=tilt.w, floorY=s.y<0.?-o.y/s.y-y0:1e3, lod=max(0.,log2(px*1024./size.x*uRoom.y*(1.+y0/g_h))), st=d/float(n), Y=n>1?st*(.15+.85*ignW(gl_FragCoord.xy+layer)):d*.42, was=0.; if(floorY<0.) return vec4(-1.);
  bool hit=false, front=false; float z=0.; // front: the last step was still before a surface. A thing is taken to be 10 cm thick where the ray comes in from its side
  for(int i=0;i<n;i++){ bool low=Y>=floorY; if(low) Y=floorY; if(Y>d) break; vec2 p=o+s*(y0+Y); float v=(p.y*tilt.x+Y*tilt.y-tilt.z)/size.y;
    if(p.x>cut.x&&p.x<cut.y&&abs(p.x-gap.x)>gap.y&&v<.997){ if(low){ hit=true; break; } float a=textureLod(uRooms,vec3(g_at(p.x,gap.x,off)/size.x,1.-max(v,.002),layer),lod).a; if(a>.2){ z=(1.-(a-.3)*1.42857)*d; if(n<2){ hit=true; break; } if(z<=Y+.01&&Y-z<(front?.10+st*1.6:.10)){ hit=true; break; } front=z>Y; } else front=false; }
    if(low) break; was=Y; Y+=st; }
  if(!hit) return vec4(-1.);
  if(n>1&&Y<floorY) for(int i=0;i<ST_R;i++){ float m=(was+Y)*.5; vec2 p=o+s*(y0+m); float a=textureLod(uRooms,vec3(g_at(p.x,gap.x,off)/size.x,1.-clamp((p.y*tilt.x+m*tilt.y-tilt.z)/size.y,.002,.997),layer),lod).a; if(a>.2&&(1.-(a-.3)*1.42857)*d<=m+.01) Y=m; else was=m; }
  vec2 p=o+s*(y0+Y); vec4 c=g_tex(layer,vec2(g_at(p.x,gap.x,off)/size.x,clamp((p.y*tilt.x+Y*tilt.y-tilt.z)/size.y,.003,.996)),1./size,y0+Y); return vec4(c.rgb,y0+Y); }
/** A quarter of the third picture of a room: its place there, u 0..1 with y up. */
vec3 g_cell(int rm, vec4 cell, vec2 u, vec2 k, float Y){ vec2 e=vec2(.5)/(cell.zw*vec2(1024.,512.)*uRoom.y); float g=1.+Y/g_h; e*=max(1.,max(length(g_x*k),length(g_y*k))*g*cell.z*1024.*uRoom.y); u=clamp(u,min(e,.5),1.-min(e,.5)); return textureGrad(uRooms,vec3(cell.xy+vec2(u.x,1.-u.y)*cell.zw,float(rm*3+${FIRST + 2})),g_x*g*k*cell.zw,g_y*g*k*cell.zw).rgb; }
vec3 g_sun; // direction to the sun in the frame of the wall: along it, up, out
/** Light on something Y metres behind the glass: lamps, the sky through the window, and the sun where it comes in. */
vec3 g_light(vec3 p, float W, float Hg, float lamp, vec3 E, float open, float face, vec3 T, vec3 N){ vec3 l=vec3(lamp)+E*open*(.155*exp(-p.z*.85)+.007); if(g_sun.z>.06&&uNight<.5){ vec2 g=p.xy+g_sun.xy/g_sun.z*p.z; float k=smoothstep(.0,.05,min(g.x,W-g.x))*smoothstep(.0,.04,Hg-g.y)*smoothstep(.0,.04,g.y-.3); if(k>.01){ gStill=1.; l+=uSunE*face*k*.26*sunVis(vWpos+T*(g.x-p.x)+vec3(0.,0.,g.y-p.y),N); gStill=0.; } } return l; }
/** What one sees through the glass of a shop. q: place on the glass (from the left end of the shop, over the sidewalk), W, Hg: width and height of the glass, rm: which room, dx: middle of the door (below 0: none), y0: how far this pane stands back from the others, here: it is the pane of the door, on: 0..1 its lamps, r: a number of its own, v: direction to the eye in the frame of the wall (along, up, out), rich: close enough for every step. The halls behind house doors are two metres wide: three of them stand side by side in one picture (third) */
vec3 g_a, g_p, g_k; // what the look ends on, noted by roomIn for shopRoom, which lights it: its colour, its place, and lamp, open, face of g_light
vec3 roomIn(vec2 q, float W, float Hg, int rm, float dx, float y0, bool here, float on, float r, vec3 v, vec3 N, vec3 T, vec3 E, bool rich){
  vec3 d=-v; d.z=min(d.z,-.05); vec2 s=d.xy/-d.z; g_x=dFdx(q); g_y=dFdy(q); g_h=max(distance(uEyeW,vWpos)*v.z,.3); float px=max(min(length(g_x),length(g_y)),.0004), R1=fract(r*7.31), R2=fract(r*17.77), R3=fract(r*41.3), lamp=mix(.012,2.1,uNight)*on*(.85+.3*R1), H=max(Hg+.12,3.05), D=5.2+4.2*R2; vec2 o=q-s*y0; bool hall=rm==${ROOM.hall}, fl=g_is(${FLIP}u,rm)||hall; float flip=fl&&R3<.5?-1.:1., third=floor(R2*2.99)*2.+(flip<0.?2.:0.); if(hall) D=3.75+.6*R1; g_sun=vec3(dot(uSunV,T),uSunV.z,dot(uSunV,N));
  if(uRoom.x<float(rm*3+${FIRST})+2.5){ float t=min(1./max(abs(s.x),.001)*(s.x>0.?W-o.x:o.x),min(D,s.y<0.?-o.y/s.y:(H-o.y)/max(s.y,.001))); return vec3(.42,.37,.31)*(lamp*.6+E*(.10*exp(-t*.7)+.004)); }
  vec2 gap=dx<0.?vec2(-9.,0.):vec2(dx,.66); float mid=float(rm*3+${FIRST});
  // what stands in the window, on its ledge
  float sill=(rm==4||rm==3||rm==2)?.42:.5; if(!g_is(${OPEN}u,rm)&&!(here&&abs(q.x-dx)<.5&&y0>.3)){ vec4 a=g_ray(mid,o-vec2(0.,sill),s,.05,vec2(4.,2.),vec4(.97815,.20791,-.02,1.),vec2(.04,W-.04),gap,vec3(floor(R1*40.)*.1,flip,1.4+R2),rich?ST_A:1,px);
    if(a.w>0.&&a.w>=y0){ vec2 p=o+s*a.w; g_a=a.rgb; g_p=vec3(p,a.w); g_k=vec3(lamp*(.8+.35*smoothstep(1.1,0.,abs(p.y-1.3))),1.15,.7); return a.rgb*smoothstep(.84,.98,a.g)*mix(.05,1.7,uNight)*on; } }
  // the middle of the room
  float m0=1.12; vec4 b=g_ray(mid+1.,o,s,m0,vec2(6.,3.),vec4(.99027,.13917,0.,2.6),vec2(.05,W-.05),vec2(-9.,0.),vec3(hall?third:floor(R2*30.)*.2,flip,0.),rich?ST_M:1,px); if(b.w>0.){ vec2 p=o+s*b.w; if(p.y<.004) b.rgb*=2.*g_cell(rm,vec4(0.,.5,.25,.5),fract(vec2(p.x,b.w)/3.),vec2(.333),b.w); g_a=b.rgb; g_p=vec3(p,b.w); g_k=vec3(lamp,1.,p.y<.03?max(uSunV.z,.1):.6); return b.rgb*smoothstep(.84,.98,b.g)*step(.01,p.y)*mix(.05,2.1,uNight)*on; }
#ifndef OUT2_OFF
  if(D>7.&&!g_is(${set3()}u,rm)){ float Y=m0+4.1; vec2 p=o+s*Y; if(p.x>.05&&p.x<W-.05&&p.y>.02&&p.y<2.95){ vec4 c=g_tex(mid+1.,vec2((p.x*flip+3.1+R1*3.)/6.,(p.y*.99027+.18)/3.),1./vec2(6.,3.),Y); if(c.a>.2&&p.y>.12) return c.rgb*lamp*.82+c.rgb*smoothstep(.84,.98,c.g)*mix(.05,1.8,uNight)*on; } }
#endif
  // the walls, the floor and the ceiling
  float tx=s.x>0.?(W-o.x)/max(s.x,1e-4):o.x/max(-s.x,1e-4), ty=s.y<0.?-o.y/min(s.y,-1e-4):(H-o.y)/max(s.y,1e-4), t=max(min(D,min(tx,ty)),y0); vec3 p=vec3(o+s*t,t); float edge=smoothstep(0.,.35,min(min(p.x,W-p.x)+(t==tx?1.:0.),D-p.z+(t==D?1.:0.)))*.3+.7; vec3 c;
  if(t==ty&&s.y<0.){ c=g_cell(rm,vec4(0.,.5,.25,.5),fract(p.xz/3.),vec2(.333),t); vec2 m=p.xz+vec2(s.x,1.)*(H/max(-s.y,.05)); vec3 up=m.y<D?g_cell(rm,vec4(.25,.5,.25,.5),fract(m/3.),vec2(1.4),t):vec3(0.); g_a=c*edge; g_p=p; g_k=vec3(lamp*.85,1.2,max(uSunV.z,.1)); return smoothstep(.5,1.,up)*mix(.1,.5,uNight)*on*(.04+.4*pow(1.-min(-s.y,1.),4.)); }
  if(t==ty){ c=g_cell(rm,vec4(.25,.5,.25,.5),fract(p.xz/3.),vec2(.333),t); float g=smoothstep(.90,.99,c.g); return c*(lamp*.5+E*.012)*edge+vec3(1.,.95,.86)*g*mix(.4,3.4,uNight)*on; }
  if(t==D) c=g_cell(rm,vec4(0.,0.,.5,.5),vec2(fract((p.x*(fl?flip:1.)+(hall?third:R3*6.))/6.),p.y/3.),vec2(1./6.,1./3.),t); else c=g_cell(rm,vec4(.5,0.,.5,.5),vec2(hall?p.z*.5/D+(s.x>0.?.5:0.):fract(p.z/6.),p.y/3.),vec2(1./6.,1./3.),t);
  return c*(lamp*(.75+.25*smoothstep(0.,2.4,p.y))+E*(.05*exp(-p.z*.6)+.004))*edge+c*smoothstep(.84,.98,c.g)*mix(.05,1.9,uNight)*on; }
vec3 shopRoom(vec2 q, float W, float Hg, int rm, float dx, float y0, bool here, float on, float r, vec3 v, vec3 N, vec3 T, vec3 E, bool rich){
  g_a=vec3(0.); vec3 c=roomIn(q,W,Hg,rm,dx,y0,here,on,r,v,N,T,E,rich); return g_a.x+g_a.y+g_a.z>0.?c+g_a*g_light(g_p,W,Hg,g_k.x,E,g_k.y,g_k.z,T,N):c; }
// ---- what sticks on the glass
vec4 g_stick(int id, vec2 u, float size){ if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec4(0.); vec2 c=vec2(float(id&7),float(id>>3)); return textureGrad(uRooms,vec3((c+vec2(u.x,1.-u.y))*vec2(.125,.25),${f1(STICKERS)}),g_x/size*vec2(.125,.25),g_y/size*vec2(.125,.25)); }
/** l: place on this pane from the middle of its foot; w its width; to: on which side the door is (0: this pane is the door); on, r as above */
vec4 stickers(vec2 l, float w, float to, int rm, float on, float r, float no){ if(uRoom.x<.5||rm==${ROOM.hall}) return vec4(0.); vec4 h=m_hs4(vec2(no,r*997.),91.), g=m_hs4(vec2(no+40.,r*997.),92.), s=vec4(0.); bool eat=g_is(${TABLE}u,rm), bills=g_is(${BILLS}u,rm); 
  if(to==0.){ if(abs(l.x)>.44||l.y<.8||l.y>1.95) return s; float e=h.x<.5?-1.:1.; vec2 a=l-vec2(-.17,1.36); s=g_stick(2,a/.24+.5,.24); a=l-vec2(.3,1.2); if(abs(a.x)<.08) s=g_stick(h.y<.5?3:4,a/.13+.5,.13); if(h.z<.62){ a=l-vec2(e*.05,1.72); if(abs(a.x)<.16&&abs(a.y)<.16) s=g_stick(on>.5?5:6,a/.31+.5,.31); } if(h.w<.6&&rm<22){ a=l-vec2(-.18,1.04); if(abs(a.y)<.09) s=g_stick(g.x<.4?10:g.x<.6?7:g.x<.8?8:9,a/.17+.5,.17); } if(g.y<.3&&bills){ a=l-vec2(.2,.95); if(abs(a.x)<.13&&abs(a.y)<.13) s=g_stick(g.z<.5?27:31,a/.24+.5,.24); } if(rm==16||rm==0) return s; vec2 b=l-vec2(.24,1.42); if(g.w<.4&&abs(b.x)<.12&&abs(b.y)<.1) { vec4 k=g_stick(28,b/.24+.5,.24); if(k.a>.02&&s.a<.1) s=vec4(k.rgb,k.a*.6); } return s; }
  float hw=w*.5; if(eat&&abs(to)<1.5){ vec2 a=l-vec2(sign(to)*(hw-.19),1.52); if(abs(a.x)<.13&&abs(a.y)<.13) return g_stick(h.x<.86?0:1,a/.26+.5,.26); }
  if(rm==23){ vec2 a=l-vec2((h.y-.5)*(w-.8),1.55); if(h.x<.45) s=g_stick(14,a/.62+.5,.62); if(s.a<.1&&h.z<.7){ a=l-vec2((h.w-.5)*(w-.5),1.05+.6*h.x); s=g_stick(18+int(g.x*3.99),a/.34+.5,.34); } if(s.a<.1&&g.y<.6){ a=l-vec2((g.w-.5)*(w-.6),1.2); s=g_stick(g.z<.5?27:24,a/.4+.5,.4); } return s; }
  if(h.x<.34){ int id=rm==0||rm==18?12:rm==8||rm==9||rm==10?15:rm==13||rm==2||rm==3?11:-1; float z=id==12?.52:.32; if(id>=0){ vec2 a=l-vec2((h.y-.5)*max(w-z-.2,0.),1.25+.5*h.z); s=g_stick(id,a/z+.5,z); if(s.a>.1) return s; } }
  if(bills&&h.w<.5){ for(int i=0;i<2;i++){ float z=.24+.05*g[i]; vec2 a=l-vec2(-(to<0.?-1.:1.)*(hw-.2-.3*float(i)*g.z),.98+.62*g[i]); vec4 k=g_stick(i==0&&g.w<.25?13:17+int(fract(g[i]*9.7)*4.99),a/z+.5,z); if(k.a>.1) return k; } }
  if(g.x<.16&&abs(to)<4.){ vec2 a=l-vec2((g.y-.5)*(w-.4),.82+.3*g.z); s=g_stick(g.w<.5?7:8,a/.13+.5,.13); if(s.a>.1) return s; }
  if(g.z<.10){ vec2 a=l-vec2((h.z-.5)*(w-.6),1.0+.4*h.x); s=g_stick(22+int(h.y*4.99),a/.55+.5,.55); s.a*=.75; } return s; }
vec3 g_wall=vec3(0.); // the way out to the street, for the side panes of a door that stands back: what they mirror further in is the door and its floor, not the street
/** The finished pane of a shop, written out. l: place on the pane from the middle of its foot; the other values as in shopRoom. */
void shopPane(vec3 body, vec2 q, vec2 l, float w, float to, int rm, float on, float r, vec3 n, vec3 N, vec3 E, bool rich){
  vec3 V=normalize(uEyeW-vWpos), sun=uNight<.5&&dot(N,uSunV)>.02?uSunE*dot(N,uSunV)*sunVis(vWpos,N):vec3(0.); float no=floor((q.x-l.x)*2.+.5), lamp=mix(.012,2.1,uNight)*on;
  if(rich){ vec4 k=stickers(l,w,to,rm,on,r,no); body=mix(body,k.rgb*((E+sun)*.27+lamp*.10),k.a);
    // dust and the marks of hands: a thin veil that only the sun or a lamp brings out, thicker at the foot and beside the handle
    float a=m_vno(q*vec2(1.3,.8)+r*50.,95.), b=m_vno(q*vec2(9.,2.2)+r*20.,96.), e=smoothstep(.75,.35,l.y)+.5*smoothstep(.12,.0,w*.5-abs(l.x)), hand=to==0.?smoothstep(.2,.02,length((l-vec2(.27,1.28))*vec2(1.,.55)))*m_vno(l*31.,97.):0.; float veil=.006+.014*a*b+.030*e*b+.05*hand; body=body*(1.-veil)+vec3(.62,.60,.56)*(E+sun*1.4+lamp*.5)*.318*veil;
#ifndef OUT2_OFF
    if(uRain>.05&&uUnder<.5){ vec2 g=l*vec2(34.,30.); g.y+=.3*m_vno(vec2(g.x*.4,uTime*.0),98.); vec4 c=m_hs4(floor(g),99.); vec2 f=fract(g)-.5-(c.xy-.5)*.55; float z=.10+.24*c.z, i=length(f*vec2(1.,.8)); if(c.w<uRain*.55&&i<z){ vec2 m=f/z; body=mix(body*1.15+E*.01,body*.6,smoothstep(-.6,.8,m.y)); vec3 T=vec3(-N.y,N.x,0.); n=normalize(n+(T*m.x+vec3(0.,0.,1.)*m.y)*.55); } }
#endif
  }
  float nv=clamp(dot(n,V),.02,1.), F=.04+.96*pow(1.-nv,5.); F=mix(2.*F/(1.+F),4.*F/(1.+3.*F),step(.4,fract(r*7.31))); /* six shops in ten have two panes with air between them, which throw back .14 from the front, the others the one of old, .077 */ vec3 R=reflect(-V,n); if(dot(R,N)<.02) R=normalize(R+N*(.03-dot(R,N))); float in1=smoothstep(.10,-.10,dot(R,g_wall)); vec3 c=body*vec3(.90,.925,.91)*(1.-F)+mir(R,N,F*(1.-in1))+E*(F*in1*mix(.025,.075,smoothstep(.05,-.25,R.z))); lit(c*1e-3,n,.05,0.,0.,1e3); }
/** Slot 13: glass of a shop bay, slot 20: the side panes of a door that stands back. fl: flags (front/rooms.js), p: place on the wall, sd: a number of the shop. */
void shopGlass(int slot, int fl, vec2 p, float sd, vec3 V, vec3 N, vec3 T, vec3 B){
  int rm=((fl>>8)&15)|((fl&2)<<3); float on=mix(1.,max(.09,float((fl>>20)&1)),uNight), W=float((fl>>12)&255)*.1, dist=distance(uEyeW,vWpos); vec3 v=vec3(dot(V,T),dot(V,B),max(dot(V,N),.05)), E=gE;
#ifdef COARSE
  bool rich=false;
#else
  bool rich=dist<24.;
#endif
  if((fl&(1<<21))!=0&&(sd<.62||slot==20)){ // vacant: brown paper or old newspapers behind the glass, put up in sheets that overlap and have come loose at the corners
    vec2 z=sd<.4?vec2(.92,1.35):vec2(.58,.76), g=p/z+vec2(0.,floor(sd*7.)*.3), i=floor(g), f=fract(g); vec4 h=m_hs4(i,93.); float e=min(min(f.x,1.-f.x)*z.x,min(f.y,1.-f.y)*z.y), w=m_vno(p*vec2(1.6,2.3),sd*99.)*.6+m_vno(p*vec2(7.,5.),sd*31.)*.4; vec3 c=sd<.4?mix(vec3(.46,.33,.20),vec3(.38,.26,.15),w):vec3(.56,.53,.46)*(.72+.28*step(.35,fract(p.y*41.+h.x))*step(.06,fract(f.x*3.)))*(.9+.2*w); c*=(.88+.2*h.y)*(1.-.35*smoothstep(.018,.0,e)); 
    vec3 body=c*E*.27; if(slot==13&&rich){ vec4 k=stickers(vec2(vL.x,vL.y),vL.z,3.,23,0.,sd,floor(vP.w*2.+.5)); body=mix(body,k.rgb*E*.27,k.a); } float nv=clamp(dot(N,V),.02,1.), F=.04+.96*pow(1.-nv,5.); F=2.*F/(1.+F); vec3 n=tilt(N,T,B,m_hs4(vec2(floor(vP.w*10.),sd*999.),5.),p,0.), R=reflect(-V,n); if(dot(R,N)<.02) R=normalize(R+N*(.03-dot(R,N))); vec3 q=body*(1.-F)+mir(R,N,F); lit(q*1e-3,n,.05,0.,0.,1e3); return; }
  bool deep=slot==20; if(deep){ if(dot(N,V)<0.){ N=-N; T=-T; } v=vec3(dot(V,T),dot(V,B),max(dot(V,N),.05)); rich=false; g_wall=vec3(-N.y,N.x,0.)*(vL.x>0.?1.:-1.); } // the side panes of a door that stands back: the same room and pane, written once
  W=deep||W>25.4?400.:max(W,1.5); int dk=deep?0:(fl>>2)&31; vec2 q=vec2(deep?p.x+60.:(rm==${ROOM.hall}?W*.5:vP.w)+vL.x,vL.y); float dx=dk==0?-1.:dk==31?vP.w:(float(dk)-1.)*W/29.; bool door=dk>0&&abs(vP.w-dx)<.3*vL.z, leaf=door&&abs(vL.x)<.5&&vL.y<2.2; if(door) dx=vP.w;
  vec3 n=deep?N:tilt(N,T,B,m_hs4(vec2(floor(vP.w*10.)+(leaf?50.:0.),sd*999.),5.),q,0.);
#ifndef COARSE
  if(!deep) n=normalize(n+(T*(m_vno(q*vec2(1.1,.7)+sd*40.,94.)-.5)+B*(m_vno(q*vec2(.6,1.7)+sd*70.,94.)-.5))*.006); // big panes are never quite flat
#endif
  shopPane(shopRoom(q,W,deep?max(vL.w-.04,2.5):vL.w-.03,rm,dx,leaf?.56:0.,door,on,sd,v,N,T,E,rich)*mix(vec3(1.),rm==${ROOM.hall}?vec3(1.30,1.02,.66):vec3(2.6),uNight),q,deep?vec2(0.,vL.y):vL.xy,deep?2.:door?1.:vL.z,door?(leaf?0.:3.):dx<0.?9.:(dx-vP.w)/vL.z,rm,on,sd,n,N,E,rich); }
`;
function set3() { return OPEN + 2 ** ROOM.empty; } // nothing stands further back in a hall, an office or an empty shop
/** Puts the layers of one file to their place in the array; `room` is made from the first one. False when the file does not fit. */
export function join(room, t, at, n) {
  const k = t.image?.depth ?? t.layers; if (k !== n) return null; room ||= { format: t.format, type: t.type, mipmaps: t.mipmaps.map((m) => ({ data: new Uint8Array((m.data.byteLength / n) * LAYERS), width: m.width, height: m.height })) };
  if (room.format !== t.format || room.type !== t.type || room.mipmaps.length !== t.mipmaps.length) return null;
  for (const [i, m] of t.mipmaps.entries()) { const r = room.mipmaps[i], b = m.data.byteLength / n; if (r.width !== m.width || r.data.byteLength !== b * LAYERS) return null; r.data.set(new Uint8Array(m.data.buffer, m.data.byteOffset, m.data.byteLength), at * b); } return room;
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
/** Fetches the pictures once, file by file, and hands them to the card a few layers at a time. Until a room is there, and if it never comes, a plain lit one stands behind the glass. */
export function loadRooms({ low, renderer, U }) {
  const o = { bytes: 0, dead: false, dispose() { o.dead = true; o.tex?.dispose(); if (U.uRooms.value === o.tex) { U.uRooms.value = null; U.uRoom.value.x = 0; } o.tex = null; el?.removeEventListener('webglcontextrestored', anew); } }, el = renderer.domElement; let round = 0;
  const run = async (no) => {
    let room = null, at = 0, t = null; for (const [p, n] of FILES.entries()) {
      const f = await loadPicture(renderer, `walk/shops/rooms${p}.${low ? 'low' : 'high'}.ktx2`); if (o.dead || no !== round) return; room = join(room, f, at, n); f.dispose(); if (!room) throw Error(`rooms${p} does not fit`);
      if (!t) { t = new THREE.CompressedArrayTexture(room.mipmaps, room.mipmaps[0].width, room.mipmaps[0].height, LAYERS, room.format, room.type); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = Math.min(low ? 2 : 4, renderer.capabilities.getMaxAnisotropy()); o.tex = t; o.bytes = room.mipmaps.reduce((a, m) => a + m.data.byteLength, 0); U.uRooms.value = t; U.uRoom.value.set(0, room.mipmaps[0].width / 1024, U.uRoom.value.z, 0); }
      for (let e = at + n; at < e; at += 6) { for (let i = at; i < Math.min(e, at + 6); i++) t.addLayerUpdate(i); t.needsUpdate = true; await new Promise((ok) => { t.onUpdate = ok; }); if (o.dead || no !== round) return; U.uRoom.value.x = Math.min(e, at + 6); await nap(30); } at = FILES.slice(0, p + 1).reduce((a, b) => a + b, 0);
    }
    for (const m of room.mipmaps) m.data = new Uint8Array(0); t.source.dataReady = false; t.onUpdate = null; // it is on the card now: give the memory back
  }, go = () => { const no = ++round; run(no).catch((e) => { if (!o.dead && no === round) console.warn('Some shop windows stay plain:', e?.message || e); }); };
  // a lost context takes the pictures with it
  function anew() { o.tex?.dispose(); U.uRooms.value = null; U.uRoom.value.x = 0; o.tex = null; go(); } el?.addEventListener('webglcontextrestored', anew); go(); return o;
}
