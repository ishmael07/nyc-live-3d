// How the houses look: one table with the colours and measures of every building, and the shaders that read it.
// far = flat walls, windows drawn in the shader; near = walls with real openings; part = windows, trim, iron, shops; sign = lettering.
import { WIND } from '../gfx/wind.js';
import * as THREE from 'three';
import { W, HEAD, OUT2 } from '../shade.js';
import { MAT, GLSL_MAT } from '../mat/index.js';
import { SKY, GLSL_MIRROR } from '../gfx/mirror.js';
import { GLSL_TINT, GLSL_BULB } from '../../city/shaders.js';
import { relief } from './relief.js';
import { KNOWN } from './skin/known.js';
import { SKIN, GLSL_SKIN, GLSL_TRIM, GLSL_WALLS, GLSL_ROOF } from './skin/index.js';
import { HOURS } from './skin/hours.js';
import { GLSL_GLASS, ROOMU } from './front/glass.js';
import { GLSL_FRONT } from './front/surface.js';
import { SIGN_VS, SIGN_FS, SWING } from './front/signs.js';
import { GATE } from '../levels/central.js';
import { year } from '../../year.js';

const VARY = /* glsl */ `
flat varying uvec4 vA, vB, vC, vD, vS; flat varying ivec4 vI; flat varying vec2 vF; varying vec4 vP, vL; varying vec3 vN;`, WARY = /* glsl */ `
flat varying vec4 vW; flat varying uvec4 vE; flat varying vec2 vY; // the windows of this wall: first, spacing, columns + 256 x storeys, unit; its trim (relief.js); its length and top
`;
// walls let less sun through where something stands out of them: gSh, next to the shadow maps, which are too coarse for a pier
export const SUN = HEAD.replace(/sunVis\(vWpos,\s*n\)/g, 'sunVis(vWpos,n)*gSh');
// Of a house up to three surfaces share a pixel: metal, panel and pane, or wall and window. lay() and pane() only note them, each with its share nW; the end of the program lights them. lit() and the mirror are very long, and a program holds every call written out in full
const PLIES = /* glsl */ `
#ifdef PLY
vec4 yA[3], yN[3], yP[3]; vec2 yF[3]; int nI=0; float nW=1.; vec3 nN=vec3(0.,0.,1.); // colour and share, normal and gSh, (rough, metal, ao, glow), and of a pane what it mirrors when one looks straight at it (0: no pane) and how strong its mirror is; indexed with plain numbers only, so that they stay in registers
void ply(vec3 a, vec3 n, vec4 p, vec2 f){ vec4 A=vec4(a,nW), N=vec4(n,gSh); if(nI==0){ yA[0]=A; yN[0]=N; yP[0]=p; yF[0]=f; } else if(nI==1){ yA[1]=A; yN[1]=N; yP[1]=p; yF[1]=f; } else if(nI==2){ yA[2]=A; yN[2]=N; yP[2]=p; yF[2]=f; } nI++; }
void note(vec3 alb, vec3 n, float rough, float metal, float ao, float glow){ ply(alb,n,vec4(rough,metal,ao,glow),vec2(0.)); }
#define lit note
#define main surface
#endif
`, LIGHT_PLIES = /* glsl */ `
#undef lit
#undef main
void main(){ surface(); vec4 sum=vec4(0.); float all=0., top=0.;
#ifdef TWO
  vec4 g=vec4(.5,.5,1.,0.);
#endif
  for(int i=0;i<3;i++){ vec4 A=i==0?yA[0]:i==1?yA[1]:yA[2]; if(i<nI&&A.w>0.){ vec4 N=i==0?yN[0]:i==1?yN[1]:yN[2], P=i==0?yP[0]:i==1?yP[1]:yP[2]; vec2 f=i==0?yF[0]:i==1?yF[1]:yF[2]; gSh=N.w; if(f.x>0.) A.rgb=over(A.rgb,N.xyz,nN,f.x,f.y)*1e-3; lit(A.rgb,N.xyz,P.x,P.y,P.z,P.w); sum+=gl_FragColor*A.w; all+=A.w;
#ifdef TWO
    if(A.w>top) g=gB;
#endif
    top=max(top,A.w); } }
  gl_FragColor=sum/max(all,.001);
#ifdef TWO
  gB=g;
#endif
}`;
const VERT = /* glsl */ `precision highp float; precision highp int; precision highp usampler2D;
uniform usampler2D uBld; uniform sampler2D uLvl; invariant gl_Position; varying vec3 vWpos;${VARY}
void house(int row, int slot, int flags, int seed){ ivec2 o=ivec2((row&7)*8,row>>3); vA=texelFetch(uBld,o+ivec2(slot==16?4:0,0),0); vB=texelFetch(uBld,o+ivec2(1,0),0); vC=texelFetch(uBld,o+ivec2(2,0),0); vD=texelFetch(uBld,o+ivec2(3,0),0); vS=texelFetch(uBld,o+ivec2(6,0),0); vI=ivec4(slot,flags,row,seed); }
float level(int row){ return texelFetch(uLvl,ivec2(row&63,row>>6),0).r*2.; }
void put(vec3 p){
#ifdef HILL_AT
  // the house stands level at the height of its door. Where the ground beside it is lower, the wall goes on down to it; where it is higher, the ground lies against the wall
  uvec4 hw=texelFetch(uBld,ivec2((vI.z&7)*8+7,vI.z>>3),0); vec2 hx=(modelMatrix*vec4(p,1.)).xy; float hg=hillAt(hx), hb=hw.w>0u?uintBitsToFloat(hw.x):hg; if(p.z<-.15&&p.z>-.25){ float d=min(hg-hb,0.)-.4; p.z+=d; vP.y+=d-(vP.y<0.?0.:.2); }
#endif
  vec4 w=modelMatrix*vec4(p,1.); vWpos=w.xyz; /*hill:level hb*/gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }
void gone(){ gl_Position=vec4(0.,0.,2.,1.); }
`;
const FAR_VS = VERT + WARY + /* glsl */ `attribute vec4 aNor, aWin; attribute vec2 aUV, aBld, aWay;
void main(){ int slot=int(aNor.w+.5), fl=int(aBld.y+.5), row=int(aBld.x+.5); float L=level(row); vF=vec2((fl&128)!=0?0.:min(L,1.),1.);
#ifdef DEPTH
  // under real walls the flat ones stand back a little and only stop the light that would fall through the openings
  if((fl&128)==0&&L>.5){ put(position*.02-aNor.xyz/127.*.45); return; }
#else
  if(vF.x>=.999){ gone(); return; } house(row,slot,fl,0); vE=texelFetch(uBld,ivec2((row&7)*8+5,row>>3),0); vN=aNor.xyz/127.; vP=vec4(aUV*.01,0.,0.); vL=vec4(0.); vW=vec4(aWin.xy*.01,aWin.z,aWin.w*.01); vY=vec2(aWay.x*.01,aWay.y*.02);
#endif
  put(position*.02); }`;
const NEAR_VS = VERT + WARY + /* glsl */ `attribute vec4 aNor, aWin; attribute vec2 aUV, aBld, aWay;
void main(){ int slot=int(aNor.w+.5), row=int(aBld.x+.5); float L=level(row); vF=vec2(0.,min(L,1.));
#ifdef DEPTH
  if(L<=.5){ gone(); return; }
#else
  if(L<=.001){ gone(); return; } house(row,slot,int(aBld.y+.5),0); vE=texelFetch(uBld,ivec2((row&7)*8+5,row>>3),0); vN=aNor.xyz/32767.; vP=vec4(aUV,0.,0.); vL=vec4(0.); vW=vec4(aWin.xy*.01,aWin.z,aWin.w*.01); vY=vec2(aWay.x*.01,aWay.y*.02);
#endif
  put(position); }`;
const PART_VS = VERT + SWING + /* glsl */ `attribute uint iP; flat varying vec2 vO; uniform highp sampler2D uPiece, uRec; uniform float uFine; uniform vec4 uWindV, uWindR;
// position.x = number of the corner in its piece, iP = piece << 16 | record of the part (lod.js)
void main(){ int rc=int(iP&65535u), vn=int(iP>>16u)*36+int(position.x+.5); ivec2 ra=ivec2((rc&255)*4,rc>>8), va=ivec2((vn&255)*4,vn>>8); vec4 iC=texelFetch(uRec,ra+ivec2(2,0),0), iD=texelFetch(uRec,ra+ivec2(3,0),0), P0=texelFetch(uPiece,va,0); int slot=int(P0.w+.5), row=int(iC.z+.5), fl=int(iC.w+.5); float L=level(row); if(iD.w>.5) L=min(L,1.); vF=uFine>.5?vec2(0.,L-1.):vec2(max(0.,L-1.),min(L,1.));
#ifdef DEPTH
  if(uFine>.5?L<=1.5:(L<=.5||L>1.5)){ gone(); return; }
#else
  if(vF.y<=.001||vF.x>=.999){ gone(); return; }
#endif
  vec4 iA=texelFetch(uRec,ra,0), iB=texelFetch(uRec,ra+ivec2(1,0),0), P1=texelFetch(uPiece,va+ivec2(1,0),0), P2=texelFetch(uPiece,va+ivec2(2,0),0), P3=texelFetch(uPiece,va+ivec2(3,0),0); vec3 aNor=vec3(P1.w,P2.w,P3.w);
#ifndef DEPTH
  house(row,slot==13&&abs(aNor.x)>90.?20:slot==0&&(fl&(1<<23))!=0?16:slot,fl,int(iC.y+.5)); // jambs of side windows: the bricks of the side
#endif
  vec3 q=P0.xyz+P1.xyz*iB.z+P2.xyz*iB.w+P3.xyz*iC.x, T=vec3(iB.xy,0.), N=vec3(iB.y,-iB.x,0.), p=iA.xyz+T*q.x+N*q.z; p.z+=q.y;
  if(slot==23&&q.y<-.2&&q.z>.4){ vec2 s=swing(dot((modelMatrix*vec4(iA.xy,0.,1.)).xy,T.xy),q.x,1.,uWindV,uWindR); p+=N*s.x; p.z+=s.y; } // the valance of an awning swings, and the name on it with it (front/signs.js)
#ifndef DEPTH
  vec3 n=aNor.xyz/127.; vN=T*n.x+vec3(0.,0.,n.y)+N*n.z; vO=N.xy*(1.-n.z*n.z)*clamp(.5-q.z,0.,.5); vec2 g=abs(n.y)>.7?vec2(q.x,q.z):abs(n.x)>.7?vec2(q.z,iD.z+q.y):vec2(q.x,iD.z+q.y); vP=vec4(iD.x+g.x,g.y,iA.w,iC.x); vL=vec4(q.x,q.y,iB.z,iB.w);
#endif
  put(p); }`;

const FADES = /* glsl */ `void fade(){ if(gate(vWpos)) discard; // Park Avenue runs through the house at 46th Street
#ifdef FADE
  if(vF.x>0.||vF.y<1.){ float d=ignW(gl_FragCoord.xy); if(d<vF.x||d>=vF.y) discard; }
#endif
}
`;
/** Only how far away: what is laid down before anything is painted (gfx/settle.js: first). It leaves out the same points as the real ones, and nothing else is asked of it. */
const FIRST_FS = OUT2 + /* glsl */ `precision highp float; precision highp int; varying vec3 vWpos; uniform vec4 uCsmZ; float ignW(vec2 p){ return fract(52.9829189*fract(dot(p+uCsmZ.w*5.588238,vec2(.06711056,.00583715)))); }` + VARY + /* glsl */ `
${GATE}${FADES}void main(){ fade(); gl_FragColor=vec4(0.);
#ifdef TWO
  gB=vec4(0.);
#endif
}`;
// ---------------------------------------------------------------- what all fragment shaders share
const FRAG = OUT2 + /* glsl */ `precision highp float; precision highp int; float gSh=1.;` + SUN + PLIES + GLSL_MAT + GLSL_MIRROR + VARY + GLSL_SKIN + /* glsl */ `
uniform float uNight, uMade, uFeast, uCold; uniform vec2 uShare;
vec3 sq(uint v){ vec3 c=vec3(float(v&255u),float((v>>8u)&255u),float((v>>16u)&255u))/255.; return c*c; }
float by(uint v, int k){ return float((v>>uint(k*8))&255u); }
${GATE}${FADES}void frame(out vec3 N, out vec3 T, out vec3 B){ N=normalize(vN); T=abs(N.z)<.75?normalize(vec3(-N.y,N.x,0.)):vec3(1.,0.,0.); B=cross(N,T); }
// every solid surface: wall, trim, steps, cornice, roof. Called at as few places as possible: whatever it can be is written out at each of them
bool gStack=false; // a chimney or a wall of the yard: bricks of its own at a house of wood
Surf solid(int slot, vec2 p, vec3 tint){
  int kd=int(vA.x>>24u); float layer=float(vA.y>>24u), soot=by(vA.z,3)/255., seed=by(vB.z,3), rough, top=float(vC.x&65535u)/50., zone=float(vC.x>>16u)/50., jw=by(vC.z,3)/5000., rel=by(vD.z,1)/200., vary=by(vD.z,2)/1000.; uint jb=vA.w>>24u; rough=float(jb>>2u)/32.; vec3 c0=sq(vA.x), J=sq(vA.w); vec2 bk=max(vec2(.2,.1),vec2(by(vC.z,1),by(vC.z,2))/50.);
  bool wood=kd==5, base=(slot==0||(slot==16&&wood))&&p.y<zone&&p.y>=(wood?-1.:0.), feet=((vD.z>>28u)&1u)!=0u, own=gStack||(base&&feet);
  if(!own){ if(base||slot==1||slot==10){ kd=2; vec3 c=base?sq(vB.w):sq(vB.x); layer=float((base?vB.w:vB.x)>>24u); if(layer>10.||layer<2.5) layer=3.; c0=slot==10?(wood?vec3(.31,.295,.27):mix(c,vec3(.30,.27,.24),.35)):c; J=c0*.58; jw=base?.007:0.; bk=vec2(1.05,.5); rel=.8; rough=1.; vary=.05; soot*=slot==1?.7:1.; }
    if(slot==11){ uint k=vB.y>>24u; c0=sq(vB.y); kd=(k&128u)!=0u?2:3; layer=kd==2?3.:13.; jw=0.; rel=kd==2?.7:.35; rough=float(k&63u)/63.; if(kd==2) rough=1.; soot*=.5; }
    if(slot==6||slot==4||slot==5||slot==17||slot==18){ kd=3; layer=slot==17?14.:4.; c0=tint; rel=slot==17?1.:.5; rough=slot==5?.38:slot==17?.9:slot==4?.74:.5; if(slot==17) c0=vec3(.19,.12,.075); if(slot==18) c0=vec3(.035,.16,.075); soot=.1; } }

  if(own||kd==1||kd==4){ bool pt=!own&&kd==4; vec3 c1=sq(vA.y)*gBrick, c2=sq(vA.z)*gBrick, a0=c0*gBrick, mo=J*gJoint; float bd=gBond<0.?float(jb&3u):gBond, f; if(own){ a0=feet?sq(vB.w):vec3(.25,.105,.07); c1=a0*.82; c2=a0*1.16; mo=vec3(.36,.34,.31); layer=0.; bd=0.; } if(pt){ a0=vec3(1.); c1=vec3(.97); c2=vec3(1.03); mo=vec3(.93); soot*=.5; }
    Surf s=m_brick(p,layer,a0,c1,c2,mo,bd,soot,top,seed,pt?.12:1.,f); if(own) return s; if(pt){ s.c=c0*mix(vec3(1.),gBrick,.6)*mix(vec3(dot(s.c,vec3(.333))),s.c,.5); s.n=normalize(vec3(s.n.xy*.8,s.n.z)); s.r=rough; } else s.r=clamp(s.r*rough,.05,1.); return s; } // paint fills the joints; where it comes off, skin/glsl.js shows the bricks
  if(kd==5) return siding(p,c0,soot,seed);
  if(kd==2){ if(slot==16){ if(layer>2.5&&layer<3.5) jw=0.; else { bk=vec2(2.4,1.2); jw=.01; } } return stoneWall(p,layer,c0,J,bk,jw,vary,rel,rough,soot,seed); } // the sides of a stone house have joints of their own, or none
  Surf s=plain(p,layer,c0,rel,rough); s.c*=1.-soot*.35*m_vno(p*vec2(2.,.4),seed); return s; }
// Snow and rain on what is solid. N = the face itself, n = with its relief; edge 0..1 = this spot is the front of a ledge, right under what lies on it.
void lay(vec3 c, vec3 n, vec3 N, float r, float m, float ao, float glow, float edge){
  if(uUnder<.5&&uSnow+uWet>.01){ float up=smoothstep(.25,.75,N.z), k=max(up,edge), q=m_vno(vWpos.xy*1.9,61.)*.55+m_vno(vWpos.xy*7.+vWpos.z*3.,62.)*.45;
    if(uWet>.01){ float w=uWet*mix(.30+.30*smoothstep(.45,.75,m_vno(vec2(dot(vWpos.xy,vec2(N.y+.3,-N.x+.2))*2.7,vWpos.z*.23),63.)),1.,k); c*=1.-.34*w; r=mix(r,max(.16,r*.42),w*mix(.45,.85,k)); }
    if(uSnow>.01&&k>.01){ float open=1.-smoothstep(.25,.75,covered(vWpos,vec3(0.,0.,1.))), s=k*open*smoothstep(.0,.35,uSnow*1.5-q*.75); c=mix(c,vec3(.80,.83,.88)*(.92+.12*q),s); n=normalize(mix(n,N+vec3((q-.5)*.12,(m_vno(vWpos.xy*3.1+9.,64.)-.5)*.16,0.),s)); r=mix(r,.82,s); m*=1.-s; ao=mix(ao,1.,s*.7); }
    // a wall catches some of the flakes that the wind blows against it: in the joints and under the sills
    if(uSnow>.01&&up<.5){ float s=uSnow*.10*mix(smoothstep(.55,.85,m_vno(vec2(dot(vWpos.xy,vec2(-N.y,N.x))*6.,vWpos.z*9.),65.)),.21,smoothstep(.05,.16,kP)); /* flakes smaller than a point of the picture are an even breath of white: point by point they stood on dark walls as a pattern of marble */ c=mix(c,vec3(.80,.83,.88),s); } }
  lit(c,n,r,m,ao,glow); }
void lay(vec3 c, vec3 n, vec3 N, float r, float m, float ao, float glow){ lay(c,n,N,r,m,ao,glow,0.); }
// ---- glass
// how much a pane mirrors when one looks straight at it: plain glass 4 %, the coated glass of towers far more
float gF0=.04;
vec3 across(vec3 w, vec3 R, vec3 N){ return mirrored(w,R,N,float(vC.x&65535u)/50.,uNight,uMade*barred(R,uEyeW-w,distance(uEyeW,w))); }
vec3 mir(vec3 R, vec3 N, float k){ return across(vWpos,R,N)*k; } // what a pane shows of the street. once() writes it out at the end, for all panes of a program together
vec3 gE=vec3(0.); // the light of the street on this wall: every main() asks for it in one place where there may be glass. volE at every window is written out at every window
float gOff=0., gCool=0.; // an office behind the pane, and the tone of its lamps
float burn(vec2 id, vec4 r, float seed){ float k=by(vD.x,3); if(mod(k,2.)<.5) return step(1.-min(k/255.*uShare.x,.8),r.y); vec2 b=burns(id,seed,min(k/255.*uShare.y,.95)); float t=nlh(vec2(seed*61.,7.)); gOff=1.; gCool=mix(b.y,t*t*.95,.6); return b.x; } // every office house has a tone of its own, more of them warm than cool
// The room behind a window is the same whether the house is drawn near or far: its numbers come from where the window stands. s = its middle along the wall, z = its foot (a place in the city would not do: the two forms of a wall do not have quite the same direction)
vec4 roomOf(float s, float z, vec3 N){ return m_hs4(vec2(floor(s*1.25+.37)+floor(N.x*3.+.5)*257.+by(vB.z,3)*7.,floor(z*.77+.31)+floor(N.y*3.+.5)*131.),31.); }
vec2 lampAt(float s, float z){ return vec2(floor(s/3.+.37),floor((z+.5)*1000./float(vC.y>>16u))); }
int coverOf(vec4 r, float z){ return r.w<.27?1:r.w<.48?2:r.w<.58?3:z<2.2&&r.w<.82?1:0; }
bool screened(vec4 r, float z, int sash){ return sash<4&&(vD.z&128u)==0u&&z>2.2&&fract(r.x*17.3)<.35; } // an insect screen in the lower half
// light that comes back from behind a pane. q from its lower left corner in metres, r four numbers of its own, cover 0 none 1 shade 2 curtains 3 slats
vec3 gDay=vec3(0.); // sunshine on the pane, for blinds and curtains right behind it
// The lamp of a room at home: a colour from amber to kitchen white, sometimes a television. h = numbers of the room
vec3 lampOf(vec4 h, float dim){ vec3 c=h.x<.30?vec3(1.,.50,.19):h.x<.60?vec3(1.,.61,.29):h.x<.80?vec3(1.,.73,.44):h.x<.93?vec3(1.,.88,.68):vec3(.30,.48,1.)*(.55+.55*vno(vec2(uTime*2.7+h.y*90.,h.z*50.))); return c*(.55+.75*dim); }
// Glazing bars of a sash window: how much of the pixel they take, thin as they are. 1 two over two, 2 six over six, 3 six over one
float bars(int sash, vec2 a, vec2 wh, vec2 aw){ if(sash<1||sash>3) return 0.; float n=sash==1?2.:3., hy=wh.y*.5, y=a.y-(a.y>hy?hy:0.); vec2 d=vec2(abs(fract(a.x/wh.x*n+.5)-.5)*wh.x/n,abs(y-hy*.5)), k=(1.-smoothstep(vec2(.007),vec2(.013)+aw,d))*min(vec2(1.),.034/aw); if(sash==1) k.y=0.; if(a.x<wh.x*.5/n||a.x>wh.x*(1.-.5/n)) k.x=0.; return sash==3&&a.y<hy?0.:max(k.x,k.y); }
// What people put on the sill or hang behind the pane (picture 9 of the skin): plants, cats, books, a fan, a flag, snowflakes. rgb its colour, a how much it hides. q on the pane, d the look through it
vec4 keepsake(vec2 q, vec2 wh, float n, vec3 d){
  float i=floor(fract(n*43.17)*32.); uint b=1u<<uint(i); if(i==12.&&uFeast>.5) i=21.; bool hang=(b&${(3 << 3 | 0x1ff << 19) >>> 0}u)!=0u, stuck=(b&${(1 << 20 | 7 << 22) >>> 0}u)!=0u; const float W=.62, H=1.24; q+=d.xy*((stuck?.004:.10)/-d.z); float m=wh.x<.75?.5:.32+.36*fract(n*7.7);
  vec2 u=vec2((q.x-wh.x*m)/W+.5,(hang?q.y-min(wh.y-.02,2.3)+H:q.y)/H); if(fract(n*91.)<.5&&!stuck) u.x=1.-u.x; if(min(min(u.x,1.-u.x),min(u.y,1.-u.y))<.01) return vec4(0.); vec4 c=field(9.,vec2(8.,4.),i,u,vec2(W,H)); return vec4(c.rgb*c.rgb,smoothstep(.35,.65,c.a)); }
vec3 room_(vec2 q, vec2 wh, vec4 r, int cover, float on, vec3 v, vec3 N){
  vec3 d=-v; d.z=min(d.z,-.04); vec3 E=gE, D=E+gDay*3.; vec4 h=fract(r*vec4(7.13,13.7,11.3,17.9)); bool tv=h.x>=.93; vec3 lamp=mix(lampOf(h,r.z),mix(vec3(1.,.78,.50),vec3(.86,.95,1.),gCool)*(.95+.2*r.z),gOff)*on; vec2 c=q+d.xy*(.09/-d.z);
  // where it stands: on a table, on the floor beside a chair, or under the ceiling
  vec3 L=vec3(wh.x*(.08+.84*h.y),h.z<.42?.15+.5*h.w:h.z<.56?.95:max(wh.y+.35,1.7)-.16,-.55-1.5*h.w); float near=1.,gl=0.; if(gOff<.5&&on>0.){ vec2 e=c-L.xy; near=.30+1.25/(1.+dot(e,e)*(1.2+1.8/(.3-L.z))); }
#ifndef OUT2_OFF
  if(gOff<.5&&on>0.&&fract(h.w*9.)<.24&&wh.x<2.6){ vec2 e=q-vec2(wh.x*(.25+.5*h.y),0.); float a=atan(e.y-.10,e.x), l=length(e-vec2(0.,.12)), leaf=(.17+.20*h.x)*(.45+.55*abs(sin(a*(3.5+2.*h.y)+h.z*9.)))*smoothstep(-.4,.5,sin(a)); if(l<leaf||(abs(e.x)<.085-.1*abs(e.y-.07)&&e.y<.14)) return vec3(.02,.028,.012)*(E*.5+lamp*.9); } // a plant on the sill, dark against the light
#endif
  float own=fract(r.y*27.1+r.z*9.7); if(gOff<.5&&own<.24&&uSkinK.x>.5&&wh.y>.85&&wh.x>.5&&wh.x<2.8&&kP<.07&&!(uFeast>.5&&fract(r.x*41.3+r.w*7.7)<.12)){ vec4 k=keepsake(q,wh,own*4.17,d); if(k.a>.5) return k.rgb*(D*.16+lamp*near*.10)+k.rgb*k.rgb*lamp*(own<.02?.5:.03); }
#ifndef OUT2_OFF
  if(gOff>.5&&kP<.06&&wh.y>1.){ vec2 e=q+d.xy*(1.2/-d.z); float u=e.x/1.55+r.x*9., x=(fract(u)-.5)*1.55; vec4 k=m_hs4(vec2(floor(u),r.z*99.),66.); // desks along the glass: backs of the screens, a chair, a plant
    if(e.y<.03&&e.y>-.03) return vec3(.42,.40,.37)*(E*.05+lamp*.30); if(k.x<.74&&((abs(x-.1)<.30&&e.y>.11&&e.y<.46)||(k.y<.5&&abs(x+.48)<.2&&e.y>.09&&e.y<.38))) return vec3(.035,.036,.04)*(E*.4+lamp*.55)+vec3(.004); if(k.x<.74&&abs(x-.1)<.035&&e.y>0.&&e.y<.12) return vec3(.02)*(E*.4+lamp); if(k.x>.88&&e.y>0.&&length(vec2(x,(e.y-.28)*.8))<.20*(.7+.3*abs(sin(atan(e.y-.1,x)*6.)))) return vec3(.03,.06,.02)*(E*.5+lamp*.8); if(k.z<.5&&e.y<.28&&e.y>-.5&&abs(x-.1-.3*k.w)<.21) return vec3(.03,.032,.036)*(E*.3+lamp*.5); }
#endif
  if(uFeast>.5&&gOff<.5&&wh.y>1.1&&wh.x>.7&&wh.x<2.8){ float k=fract(r.x*41.3+r.w*7.7), px=length(fwidth(q)), hs=by(vB.z,3); vec3 A=E*.35+lamp*near*.35;
    if(k<.12){ if(cover!=2) cover=0; vec2 e=q+d.xy*(.15/-d.z)-vec2(wh.x*(.5+.24*(h.y-.5)),-.35); float H=min(wh.y,1.9)*.93+.35, u=e.y/H, w=(1.-u)*min(.34*H,wh.x*.46)*(.80+.20*abs(fract(u*6.5+.12*sin(e.x*23.))-.5)*2.); // a fir with its lights behind the glass
      if(u>0.&&u<1.&&abs(e.x)<w){ vec2 g=e*8.5, i=floor(g); vec4 n=m_hs4(i+r.xy*60.,61.); float l=mix(step(.42,n.z)*smoothstep(.17,.07,length(fract(g)-.5-(n.xy-.5)*.55))*3.2,.085,smoothstep(.02,.07,px)); vec3 c3=h.w<.6?vec3(1.,.66,.30):mix(n.w<.3?vec3(1.,.12,.06):n.w<.5?vec3(.12,.75,.22):n.w<.7?vec3(.16,.35,1.):vec3(1.,.62,.16),vec3(.66,.44,.30),smoothstep(.016,.040,px));
        return vec3(.035,.075,.035)*(.55+.9*m_vno(e*vec2(31.,24.),62.))*(A+.05*uNight)+c3*l*(.05+.82*uNight); } if(length(e-vec2(0.,H))<.055) return vec3(1.,.75,.36)*(.1+.9*uNight); }
    if(fract(hs*77.1)<.09){ vec2 e=q-vec2(wh.x*.5,0.); float f=length((e-vec2(0.,.27))*vec2(1.7,1.)); if(abs(e.x)<.013+px*.5&&e.y<.23) return vec3(.6,.57,.5)*(E*.4+lamp*.5+.10*uNight); if(f<.036+px*.5) return vec3(1.,.62,.26)*(.2+1.9*uNight); } } // an electric candle in every window of the house
  if(cover==1){ float y=wh.y*(1.-mix(.22,.92,r.z*r.z)); if(c.y>y){ vec3 a=mix(vec3(.60,.56,.47),vec3(.72,.71,.68),step(.4,r.w)); return a*(D*.20+.52*lamp*near)*(.93+.07*step(.03,c.y-y)); } }
  if(cover==2){ float w=wh.x*mix(.16,.36,r.z), e=min(c.x,wh.x-c.x); if(e<w){ float f=sin(c.x*(70.+30.*r.w)+sin(c.y*2.+r.x*6.)*.7); vec3 a=mix(vec3(.66,.63,.57),mix(vec3(.36,.26,.20),vec3(.28,.33,.38),r.x),step(.72,r.w)); return a*(D*.17+.44*lamp*near)*(.8+.2*f)*(1.-.35*smoothstep(w*.7,w,e)); } }
  if(cover==3){ float y=wh.y*(1.-mix(.5,1.,step(.3,r.z))); if(c.y>y){ float px=fwidth(c.y), s=mix(smoothstep(.1,.45,abs(fract(c.y/.03)-.5)),.7,smoothstep(.006,.02,px)); return vec3(.66,.65,.61)*(D*.19+.44*lamp*near)*(.55+.45*s); } }
  vec3 lo=vec3(-.7-.8*r.x,-.75,-3.2-2.*r.y-3.*gOff), hi=vec3(wh.x+.7+.9*r.y,max(wh.y+.35,1.7),0.), t3=(mix(lo,hi,step(0.,d))-vec3(q,0.))/d; float t=min(t3.x,min(t3.y,t3.z)); vec3 p=vec3(q,0.)+d*t; float dist=-p.z; vec3 a=mix(vec3(.62,.58,.50),vec3(.46,.50,.50),r.w);
  if(t==t3.y){ a=d.y<0.?mix(vec3(.22,.13,.075),vec3(.17,.17,.18),gOff):vec3(.72)*mix(.72+.28*smoothstep(.10,.13,min(min(p.x-lo.x,hi.x-p.x),p.z-lo.z)),1.,gOff); if(gOff>.5&&d.y>0.&&on>0.){ float far=smoothstep(40.,90.,distance(uEyeW,vWpos)); a*=mix(.55+3.6*step(abs(fract(p.z*.42)-.5),.07)*step(abs(fract(p.x*.41)-.5),.34),.9,far); } }
  else { vec2 g=(t==t3.z?p.xy:p.zy); float pic=step(abs(fract(g.x*.42+r.x)-.5),.17)*step(abs(g.y-.95-.3*r.y),.3); a=mix(a,mix(vec3(.10,.12,.15),vec3(.45,.30,.18),m_hsh(floor(g*3.)+r.xy*40.,3.)),pic*.85); a=mix(a,vec3(.17,.105,.07),step(g.y,-.05+.5*r.z)*step(.35,fract(g.x*.3+r.z))*.9);
#ifndef OUT2_OFF
    if(gOff<.5&&t==t3.z&&h.y>.52){ float w=fract(g.x*.55+h.z), k=step(.12,w)*step(w,.12+.55*h.x+.2)*step(-.6,g.y)*step(g.y,1.45); vec2 b=vec2(g.x*22.,(g.y+.6)/.34); float n=m_hsh(vec2(floor(b.x),floor(b.y)+h.w*50.),4.), bk=step(fract(b.y),.42+.42*n)*step(.10,fract(b.y)); // shelves with books
      a=mix(a,mix(vec3(.10,.065,.04),mix(mix(vec3(.42,.12,.08),vec3(.10,.20,.28),fract(n*7.)),vec3(.62,.55,.42),step(.6,fract(n*13.))),bk),k); }
#endif
  }
  float fall=.75+.5*exp(-abs(dist-1.8)); if(gOff<.5&&on>0.){ vec3 e=p-L; fall=.17+(h.z<.56?2.1:1.5)/(1.+1.7*dot(e,e)); // the lamp itself, with its shade, if nothing hides it
    if(!tv&&L.z>-dist){ vec2 e2=q+d.xy*(L.z/d.z)-L.xy; float s=h.z<.56?.17-.28*(e2.y+.1):.17+.5*e2.y, m=step(abs(e2.x),s)*step(abs(e2.y),h.z<.56?.12:.08); gl=m*(1.25+.6*exp(-dot(e2,e2)*60.)); if(h.z<.56&&abs(e2.x)<.012&&e2.y<-.12) a*=.15; } }
  if(gOff>.5) fall*=mix(1.,.55,smoothstep(3.,7.,dist)); // the core of an office floor lies in half darkness
  vec3 day=E*(.13*exp(dist*-.55)+.012), nig=lamp*fall*(t==t3.y&&d.y>0.?1.25+.35*gOff:1.); return a*(day+nig)*.62+lamp*gl; }
${GLSL_BULB}
/** The room, and in the cold months the breath of those who live there on the lower corners of some old panes. */
vec3 room(vec2 q, vec2 wh, vec4 r, int cover, float on, vec3 v, vec3 N){ vec3 c=room_(q,wh,r,cover,on,v,N);
  if(uHi.x>0.&&on>.1*uNight&&uNight>0.) c+=(gOff>.5?mix(vec3(1.,.78,.50),vec3(.86,.95,1.),gCool):bulb(fract(r.x*7.13),r.z))*on*uHi.y*mix(.38,1.,smoothstep(.05,.9,q.y/wh.y))*(cover>0?.6:1.); // from above the eye meets the dark floor of a room and not its lamps: there it gives the light that the map shows, brighter under the ceiling
#ifndef OUT2_OFF
  float k=fract(r.z*57.3+r.x*3.1); if(uCold>.01&&k<.20&&gOff<.5&&wh.x<2.8&&kP<.05){ float y=q.y-(q.y>wh.y*.5&&k<.10?wh.y*.5:0.), e=min(q.x,wh.x-q.x), h=.10+1.6*k, w=m_vno(q*vec2(9.,5.)+r.xy*70.,67.); float m=clamp(1.-(y+(w-.5)*.22-.14*smoothstep(.20,0.,e))/h,0.,1.); m*=m*(3.-2.*m)*.62; m*=1.-.55*smoothstep(.66,.74,m_vno(vec2(q.x*64.+r.x*90.,q.y*1.3),68.))*smoothstep(h*.9,h*.3,y); if(m>.01) c=mix(c,gE*.050+vec3(1.,.70,.42)*on*.13,m*uCold); }
#endif
  return c; }
/** Writes a pane: reflection over the room behind it. body = light from behind, n = its tilted normal. */
vec3 over(vec3 body, vec3 n, vec3 N, float f0, float gain){ vec3 V=normalize(uEyeW-vWpos); float nv=clamp(dot(n,V),.02,1.), F=f0+(1.-f0)*pow(1.-nv,5.); F=2.*F/(1.+F); vec3 R=reflect(-V,n); if(dot(R,N)<.02) R=normalize(R+N*(.03-dot(R,N))); return body*(1.-F)+mir(R,N,F*gain); }
#ifdef PLY
void pane(vec3 body, vec3 n, vec3 N, vec3 tint, float gain){ nN=N; ply(body*tint,n,vec4(.05,0.,0.,1e3),vec2(gF0,gain)); }
#else
void pane(vec3 body, vec3 n, vec3 N, vec3 tint, float gain){ lit(over(body*tint,n,N,gF0,gain)*1e-3,n,.05,0.,0.,1e3); }
#endif
/** What lies on a pane: dust, more of it towards the lower edge, and on one pane in four the tracks of dried rain. q from its lower left corner, r four numbers of its own. The light of the street and the sun on the blind stand for what falls on it */
vec3 dusty(vec3 c, vec2 q, vec4 r){
#ifndef OUT2_OFF
  float h=fract(r.y*37.7), d=.018+.018*r.x+(.025+.035*h)*exp(max(q.y,0.)*-6.); if(h<.25){ float f=1.-smoothstep(.004,.014,kP); d+=mix(.012,.055*smoothstep(.50,.95,m_vno(vec2(q.x*105.+r.z*90.+.8*m_vno(vec2(q.x*9.,q.y*3.),70.),q.y*.8+r.w*50.),69.)),f); } c=c*(1.-d)+vec3(.42,.40,.365)*d*(gE*.3183+gDay*1.25);
#endif
  return c; }
const float DOUBLE=.0755; // two panes with air between them throw back .14 of what comes from the front, the single one of an old sash .077: over() makes the two sides of a pane out of one
vec3 tilt(vec3 N, vec3 T, vec3 B, vec4 r, vec2 q, float old){ vec2 w=(r.xy-.5)*vec2(.022,.016); if(old>0.) w+=(vec2(m_vno(q*vec2(2.1,1.3)+r.z*50.,3.),m_vno(q*vec2(1.7,1.1)+r.w*50.,4.))-.5)*.02*old; return normalize(N+T*w.x+B*w.y); }
`;
const WALL = /* glsl */ `
// Rain and soot draw long faint streaks down a wall and leave wide patches on it. The same near and far
float grime(vec2 p, float seed){ float k=by(vA.z,3)/255., n=m_vno(vec2(p.x*1.3+seed*40.,p.y*.07),54.)*.6+m_vno(vec2(p.x*4.1,p.y*.16+seed*9.),55.)*.4; return 1.-k*(.38*smoothstep(.42,.85,n)+.34*smoothstep(.35,.8,m_vno(p*vec2(.11,.09)+seed*7.,56.))); }
// Panels between the windows of a setback tower: darker brick, dark metal or terracotta. With the windows they make the long dark stripes between the piers
vec3 spandrel(vec3 c, float seed, vec2 q){ float h=fract(seed*13.7); vec3 d=h<.45?sq(vA.x)*vec3(.46,.43,.41):h<.72?vec3(.105,.105,.10):c*.72; return d*(.86+.2*step(.12,abs(fract(q.x*1.6)-.5))); }
${GLSL_TINT}
/** A front of glass and metal, the same near and far. p on the wall, aw = a pixel there, L = length of the wall (0: not known), proud = how far the bars stand out where no real ones are drawn */
void glassWall(vec2 p, vec2 aw, float L, vec3 v, vec3 N, vec3 T, vec3 B, float proud){
  int ck=int((vD.z>>26u)&3u); bool coat=int(vA.x>>24u)==7; float t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002, seed=by(vB.z,3), H=float(vC.x&65535u)/50., l=by(vD.w,0)/40.; if(L>1.) l=L/max(1.,floor(L/l+.5));
  float sl=by(vD.w,1)/100., f=floor((p.y-y1)/t), i=floor(p.x/l), m=max(float(vE.x&255u)*.005,.02), up_=uUnder<.5?uHi.x*(1.-uNight):0., dx=min(proud*abs(v.x/v.z),l*.85)*(1.-.5*up_), D=float((vS.w>>26u)&31u)*.05; bool own=(vS.w>>24u&1u)!=0u, dusk=(vS.w>>25u&1u)!=0u; vec2 q=vec2(p.x-i*l,p.y-y1-f*t-sl), far=smoothstep(vec2(.35,.3),vec2(1.2,1.),aw/vec2(l,t));
  float a=m+(v.x<0.?dx:0.), b=l-m-(v.x>0.?dx:0.), cx=mix(bx(q.x,a,b,aw.x),max(b-a,0.)/l,far.x), gl=cx*mix(bx(q.y,.03,t-sl-.02,aw.y),1.-sl/t,far.y), pn=(ck==2?1.:cx)*mix(bx(q.y,-sl,-.03,aw.y),sl/t,far.y), me=max(1.-gl-pn,0.), hol=0.; if(D>0.){ vec2 e=q-gVw*D; float w=bx(e.x,m,l-m,aw.x)*bx(e.y,.0,t-sl,aw.y); hol=gl*(1.-w); gl-=hol; me+=hol; vec2 k=e+gKs*D; gSh*=mix(1.,bx(k.x,m,l-m,aw.x+.01)*bx(k.y,-9.,t-sl,aw.y+.01),step(hol,.5)); q=e; } // panes that lie deep behind the wall: its cut sides show
  else if(own&&proud+float((vE.x>>8u)&255u)*.005>.1){ float o=float((vE.x>>8u)&255u)*.005*gKs.x; gSh*=o>0.?1.-.92*smoothstep(l-m-o-.02,l-m-o+.02,q.x):1.-.92*smoothstep(m-o+.02,m-o-.02,q.x); }
  float top=max(me,max(gl,pn)); if(H>55.&&p.y>H-4.6&&ck!=3){ gl=0.; pn=0.; me=1.; } // the floor of the machines right under the roof: blades instead of panes
  bool wall_=own||(ck==2&&pn>=me); Surf s0=Surf(vec3(0.),vec3(0.,0.,1.),.5,1.); if(me>.004||(ck==2&&pn>.004)){ s0=solid(wall_?0:6,p,sq(vB.z)); if(wall_) s0.c*=mix(grime(p,seed),1.,own?.4:0.); }
  if(me>.004){ nW=me; Surf s=s0; if(!own&&up_>0.){ float lm=dot(s.c,vec3(.30,.59,.11)); s.c=mix(s.c,vec3(.94,1.,1.07)*min(lm*.55,.16),up_); } /* the bars of a tower seen from the air by day are thin grey lines between dark panes, as on the map, and no cream grid */ if(own){ s.c*=1.-.35*hol; s.ao*=1.-.4*hol; } else if(wall_) s=Surf(sq(vB.z),vec3(0.,0.,1.),.5,1.); vec3 n=T*s.n.x+B*s.n.y+N*s.n.z+T*sign(v.x)*(dx/(dx+2.*m)); if(hol>.5) n+=q.y<0.||q.y>t-sl?B*sign(gVw.y)*3.:T*sign(gVw.x)*3.; if(top<=me&&gl+pn<.01&&H>55.&&p.y>H-4.6){ float u=fract(p.y/.18), k=clamp(1.3-aw.y/.12,0.,1.); s.c*=mix(.5,.22+.75*u,k); n+=B*.5*k; } lay(s.c,normalize(n),N,s.r,ck==1&&!own?.6:0.,s.ao,0.); }
  vec4 r=m_hs4(vec2(i,f+1.)+vec2(seed*3.,17.),21.); vec3 n=normalize(N+T*(r.x-.5)*.005+B*(r.y-.5)*.004); float tone=.88+.24*r.z; gF0=coat?max(.05+by(vD.w,2)/255.*1.5,DOUBLE):DOUBLE; if(uHi.x>0.&&uUnder<.5){ gF0=mix(gF0,max(gF0,coat?.32:.22),uHi.x*(1.-.55*uNight)); vec3 k=sq(vA.x); gTw=tintOf(hash2(vec2(seed-128.,4.4))); if(coat) gTw=mix(gTw,clamp(k/max(dot(k,vec3(.3,.59,.11)),.01),.55,1.5),.6); gTw=mix(mix(vec3(dot(gTw,vec3(.33))),gTw,.55)*vec3(.87,.865,.88),gTw,uNight); gAbove=uHi.x; } // the towers of the map: coated, each with a tint of its own, under the blue sky that the map mirrors in them
#ifndef OUT2_OFF
  if(gl+pn>.004&&max(aw.x,aw.y)<.25) n=normalize(n+(1.-smoothstep(.12,.25,max(aw.x,aw.y)))*(T*(m_vno(q*vec2(.75,.5)+r.xy*90.,57.)-.5)*.007+B*(m_vno(q*vec2(.55,.8)+r.zw*90.,58.)-.5)*.006)); // and none is quite flat: what it shows sways slowly
#endif
  // factory-made panes hang almost true: each one a hair off, and a little lighter or darker than the next
  if(pn>.004){ nW=pn; if(ck==2){ Surf s=s0; if(!wall_) s=Surf(sq(vA.x),vec3(0.,0.,1.),.9,1.); lay(s.c,normalize(T*s.n.x+B*s.n.y+N*s.n.z),N,s.r,0.,s.ao,0.); } else { vec3 bd=sq(vA.x)*(coat?1.7:.95); if(coat&&uHi.x>0.&&uUnder<.5) bd=mix(bd,mix(bd,vec3(dot(bd,vec3(.30,.59,.11))),.45)*.72,uHi.x); /* from above, in the sun, the panels between the storeys are no brighter and no greener than on the map: the green tower at Court Square was mint */ pane((dusk?vec3(.085,.085,.088):bd+(coat?.030:.008))*(gE+uSunE*max(dot(N,uSunV),0.)*sunVis(vWpos,N)+lampE(vWpos,N))*.3183,n,N,vec3(1.),tone); } }
  if(gl>.004){ nW=gl; float on=burn(vec2(i,f+1.),r,seed)*uNight+gOff*.07*(1.-uNight)*step(r.w,.7); // offices have their lamps on by day as well
    vec3 th=coat?sq(vA.x)*12.+.35:vec3(.85); if(coat&&uHi.x>0.&&uUnder<.5) th=mix(th,vec3(dot(th,vec3(.30,.59,.11))),.75*uHi.x*uNight); // at night from above lit offices are white behind green glass too, as on the map
    pane(dusty(room(vec2(q.x,q.y),vec2(l,t-sl),r,r.x<.25?3:0,on,v,N)*(1.+.8*smoothstep(42.,14.,p.y)),q,r),n,N,th,tone*1.1); }
  gF0=.04; }
`;
const CLAD = /* glsl */ `
// The foot of a glass house, and what is left between its shops and its first floor: flat panels of dark glass with thin joints, each hung a hair off
void cladding(vec2 p, vec2 aw, vec3 N, vec3 T, vec3 B, float seed){ vec2 s=vec2(1.5,1.25), i=floor(p/s), d=(.5-abs(fract(p/s)-.5))*s, k=(1.-smoothstep(vec2(.006),vec2(.006)+aw,d))*clamp(.016/aw,0.,1.); float j=max(k.x,k.y); vec4 r=m_hs4(i+vec2(seed*3.,7.),23.);
  gF0=DOUBLE; pane(sq(vA.x)*(.85+.3*r.z)*(1.-.8*j)*(gE+uSunE*max(dot(N,uSunV),0.)*sunVis(vWpos,N))*.3183,normalize(N+T*(r.x-.5)*.006+B*(r.y-.5)*.005),N,vec3(1.),1.-.85*j); gF0=.04; }
`;
const FAR_FS = '#define ROOFS\n#define PLY\n' + FRAG + GLSL_TRIM + WARY + GLSL_WALLS + WALL + CLAD + GLSL_ROOF + /* glsl */ `
// A party wall above a lower neighbour: common brick of many loads, or a coat of cement, tar or paint as high as a house stood there before; its rooms still show as fields of old plaster. low = roof of the neighbour, L = length, t = top of this piece
void party(inout Surf s, vec2 p, float low, float L, float t, float seed){
  vec4 h=m_hs4(vec2(L*7.,low*7.),seed+41.), g=m_hs4(vec2(L*5.,seed),43.); float px=kP, y=p.y-low, H=t-low, rag=(m_rag(p*vec2(1.1,.8),44.)-.5); if(H<1.2) return;
  float day=floor(p.y/1.42+.35*m_vno(vec2(p.x*.21,seed),49.)); s.c*=(.93+.14*m_hsh(vec2(day,seed),42.))*(.84+.32*m_vno(p*vec2(.24,.41)+seed*3.,50.)); // what the masons laid in one day, wide clouds of soot and rain
  float n=floor(1.+h.y*2.99), old=low+min(H*.85,3.2*n)-(h.z<.3?abs(p.x-L*.5)*.55:(g.w-.5)*.07*(p.x-L*.5)), side=min(p.x-.15,L-.15-p.x)-(g.y>.5?.25*L*g.z:0.), in_=smoothstep(-.02-px,.02+px,old-p.y+rag*.18)*smoothstep(0.,.12+px,side+rag*.1); // where the gone house leaned against it
  vec3 coat=h.x<.26?mix(vec3(.36,.335,.29),vec3(.28,.265,.24),g.x):h.x<.36?vec3(.045,.043,.042):h.x<.45?vec3(.44,.41,.35):vec3(-1.); if(coat.x>=0.){ float worn=smoothstep(.62,.70,m_rag(p*vec2(.75,.55)+seed,45.)+.08*g.y), k=in_*(1.-worn*.9); vec3 c=coat*(.80+.36*m_vno(p*vec2(.8,.5),46.))*(1.-.12*smoothstep(.02,.0,abs(fract(p.y/1.5+h.w)-.5)*1.5)); s.c=mix(s.c,c,k); s.n=normalize(vec3(s.n.xy*mix(1.,.35,k),s.n.z)); s.r=mix(s.r,coat.x<.1?.62:.88,k); }
  else if(h.x<.68&&in_>0.){ float fl=(p.y-low)/3.2, f=floor(fl), x=(p.x+g.x*3.)/(3.6+1.6*g.y), c=floor(x); vec4 r=m_hs4(vec2(c,f+seed*3.),51.); float ed=min(min(fract(x),1.-fract(x))*4.,min(fract(fl),1.-fract(fl))*3.2-.14), k=in_*smoothstep(0.,.03+px,ed+rag*.12)*step(r.w,.84)*(1.-.9*smoothstep(.42,.56,m_rag(p*vec2(.62,.48)+seed+r.x*9.,52.))); vec3 c2=r.x<.24?vec3(.36,.40,.33):r.x<.44?vec3(.42,.38,.29):r.x<.62?vec3(.31,.37,.40):r.x<.80?vec3(.41,.31,.28):vec3(.44,.42,.38); // plaster in the colours of the rooms
    s.c=mix(s.c,c2*(.72+.36*m_vno(p*vec2(1.1,.6),46.)),k*.82); s.n=normalize(vec3(s.n.xy*mix(1.,.4,k),s.n.z)); float hole=in_*bx(fract(fl)*3.2,0.,.24,px)*bx(fract(p.x/.61)*.61,.0,.09,px); s.c*=1.-.62*hole*(1.-.8*smoothstep(.04,.12,px)); } // sockets of the beams
  else if(h.y>.4) s.c*=1.+.10*in_-.05; if(h.x<.68) s.c=mix(s.c,vec3(.035),.8*bx(p.y,old-.10,old+.06+rag*.12,px)*smoothstep(0.,.12+px,side)*step(g.x,.7)); // the line of tar along its roof
  float fl2=min(abs(p.x-L*(.22+.12*g.z)),abs(p.x-L*(.66+.14*g.w))); s.c*=1.-.34*smoothstep(.42,.16,fl2+rag*.16)*smoothstep(H*.2,H,y)*step(.35,g.x); // the flues behind the bricks
  float run=m_vno(vec2(p.x*3.4,p.y*.10),47.)*.6+m_vno(vec2(p.x*9.7,p.y*.16),48.)*.4; s.c*=1.-.46*smoothstep(.42,.78,run)*smoothstep(min(11.,H),0.,t-p.y); s.c=mix(s.c,vec3(.03),.85*smoothstep(.30+px,.24,y+rag*.1)*step(-.6,y)); // water from the coping, tar where the neighbour's roof meets the wall
}
// A shop from afar: a dim room behind the glass, rows of goods on shelves or a few figures in the window, lamps in the ceiling. h = number of the shop
vec3 farShop(vec2 q, float h, vec3 v, vec3 N){ vec3 E=gE, L=vec3(1.,.84,.64)*mix(.03,5.,uNight)*(h<.1?.12:1.); vec2 a=q-v.xy/v.z*.7, b=q-v.xy/v.z*3.4; float kind=fract(h*7.), far=smoothstep(.05,.2,fwidth(a.x)); vec3 back=mix(vec3(.20,.13,.09),vec3(.46,.44,.41),step(.45,fract(h*13.)));
  if(b.y>2.3) return (vec3(.36)+2.6*step(abs(fract(b.x*.55)-.5),.17))*(L*.85+E*.03); float up=.55+.45*smoothstep(-.2,2.,b.y);
  if(kind<.62){ float top=1.25+.6*step(.3,kind), y=a.y/.31, r=floor(y); vec4 k=m_hs4(vec2(floor(a.x*8.5+r*.37),r+h*900.),59.); vec3 g=mix(mix(vec3(.46,.10,.07),vec3(.10,.22,.36),step(.4,k.x)),mix(vec3(.60,.52,.34),vec3(.16,.30,.13),step(.7,k.y)),step(.55,k.z))*(.5+.7*k.w);
    if(a.y<top&&a.y>0.) return mix(mix(back*.5,g,step(.12,fract(y))*step(fract(y),.55+.35*k.w)),vec3(.25,.19,.14),far*.8)*(L*.85+E*.13); }
  else { float r=floor(a.x/1.15+h*9.), x=(fract(a.x/1.15+h*9.)-.5)*1.15, w=a.y>1.45?.085:a.y>.8?.21-.1*abs(a.y-1.2):.13+.05*step(.5,fract(r*.37)); if(abs(x)<w&&a.y<1.68&&a.y>.05) return mix(vec3(.05,.05,.06),mix(vec3(.36,.09,.08),vec3(.52,.50,.46),step(.5,fract(r*.73))),step(.35,fract(r*.41+h*3.)))*(L*.85+E*.15); }
  return back*up*(.80+.20*step(.14,fract(b.y*2.1)))*(L*.8+E*.025); }
// The piers of a wall stand between its windows and at its two ends. P: first window, spacing, half a pier, length of the wall; n windows
float pierAt(float i, vec4 P, float n){ return i<-.5?P.z:i>n-1.5?P.w-P.z:P.x+(i+.5)*P.y; }
float pierIn(float u, vec4 P, float n){ return P.z-abs(u-pierAt(clamp(floor((u-P.x)/P.y),-1.,n-1.),P,n)); } // metres inside a pier, below 0 beside it
float pierTo(float u, float g, vec4 P, float n){ float t=(u-P.x)/P.y-.5, i=clamp(g>0.?ceil(t-P.z/P.y):floor(t+P.z/P.y),-1.,n-1.), d=g*(pierAt(i,P,n)-u); if(d+P.z<0.) d=g*(pierAt(clamp(i+g,-1.,n-1.),P,n)-u); return d+P.z<0.?1e3:max(0.,d-P.z); } // metres to the next one on the side g
/** A ledge from y up, h high, standing out by o: x = its face, y = its under side (or its top, seen from above), z = its shadow on the wall. k: slope of the look and of the sun */
vec3 ledge(float p, float y, float h, float o, vec2 k, float w){ float s=clamp(-o*k.x,-1.6,1.6); return vec3(bx(p,y+s,y+h+s,w),s>0.?bx(p,y,y+s,w):bx(p,y+h+s,y+h,w),bx(p,y-min(o*max(k.y,0.),9.),y,w)); }
void main(){ fade(); vec3 N,T,B; frame(N,T,B); vec3 V=normalize(uEyeW-vWpos); gAng=length(fwidth(V)); int slot=vI.x, fl=vI.y; vec2 p=vP.xy; skinned(p); vec2 aw=max(kW,vec2(1e-4)); float seed=by(vB.z,3), H=float(vC.x&65535u)/50., t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002, up=by(vD.w,3)/50.;
  float sn=max(dot(uSunV,N),.05), ch=float(vE.z&255u)*.01, co=float((vE.z>>8u)&255u)*.01, ab=float(vE.z>>24u)*.01; vec2 ks=vec2(dot(uSunV,T),dot(uSunV,B))/sn; gKs=ks; gVw=clamp(vec2(dot(V,T),dot(V,B))/max(dot(V,N),.05),-7.,7.); // how far a shadow falls for every metre that something stands out
  if((slot==16||slot==0)&&uHi.x>.5&&(vD.z>>26u&3u)!=0u&&(fl&16384)==0&&abs(N.z)<.1&&p.y>=y1-.01) slot=15; // a tower of glass seen from above: its narrow walls in a notch, the one towards the neighbour and the steps under 2.2 m of an upper storey (roofs.js) have the storeys of panes of its front, as on the map
  if(slot==15||(slot==6&&((fl>>8)&15)==2)) gE=volE(vWpos,N);
  if(slot==14||slot==15||slot==16){
    vec3 v=vec3(dot(V,T),dot(V,B),max(dot(V,N),.05)); int gr=(fl>>2)&7; bool side=(fl&1)!=0; gStack=(fl&16384)!=0&&int(vA.x>>24u)==5; bool par=!gStack&&(fl&2)!=0&&vW.w>.01;
    float f=floor((p.y-y1)/t)+1., fy=f<.5?up:y1+(f-1.)*t, g=y1-up, cov=0., tr=0., sh=1.; vec2 q=vec2(0.), wh=vec2(1.), id=vec2(0.); f=max(f,0.); int sash=int(vD.z&15u), lint=int((vD.z>>4u)&3u); float rv=by(vC.w,3)/200.; bool shopz=gr>0&&gr<4&&p.y<y1&&!side; float nf=floor(vW.z/256.), nb=vW.z-nf*256.;
    if(slot==15&&!shopz&&p.y>=y1-.01){ glassWall(p,aw,(fl&2)!=0?0.:vW.w,v,N,T,B,float((vE.x>>8u)&255u)*.005); return; }
    if(slot==15&&p.y<y1&&(!shopz||p.y>3.75)&&int(vA.x>>24u)==7){ cladding(p,aw,N,T,B,seed); return; }
    float iron=0., face=0., jamb=0., dark=0., bend=0., dent=0., po=float((vE.x>>8u)&255u)*.005; vec3 L=vec3(0.); // seen here: the front of a pier, its side; its shadow; roundness of a column; a spandrel
    if(!shopz&&!gStack&&(fl&2)==0&&gr<5){
      float unit=max(vW.w,.5), u=mod(p.x,unit), i=nb<1.5?0.:clamp(floor((u-vW.x)/max(vW.y,.01)+.5),0.,nb-1.), cx=nb<1.5?unit*.5:vW.x+i*vW.y, bay=nb<1.5?unit:vW.y; wh=vec2(by(vC.w,0),by(vC.w,1))/50.; float sill=by(vC.w,2)/100.; id=vec2(floor(p.x/unit)*nb+i,f); if((vD.z&128u)!=0u) wh.x*=mod(i,2.)>.5?.45:1.; if(side) wh.x=min(wh.x,1.);
      bool none=(side&&(fl&64)==0&&nb>2.5&&mod(i,2.)>.5)||f>=nf||p.y<up; q=vec2(u-cx+wh.x*.5,p.y-fy-sill); int dr=(fl>>8)&15; bool door=f<.5&&dr>0&&int(i+.5)==dr-1; if(door){ q.y+=sill; wh=vec2(max(wh.x,1.1),2.6); }
      vec2 kk=smoothstep(vec2(.35),vec2(1.1),aw/vec2(bay,t)); float pw=float(vE.x&255u)*.01, sph=float((vE.x>>16u)&255u)*.02, pb=y1+(float(vE.x>>25u)-1.)*t+.1;
      if(!none){ cov=mix(bx(q.x,0.,wh.x,aw.x)*bx(q.y,0.,wh.y,aw.y),wh.x*wh.y/(bay*t),max(kk.x,kk.y)); float o=.1, a=bx(q.x,-o,wh.x+o,aw.x);
        tr=a*bx(q.y,-.14,0.,aw.y)*float((vD.z>>6u)&1u); if(!side&&lint>0&&!door) tr=max(tr,a*bx(q.y,wh.y,wh.y+(lint==3?.34:.24),aw.y)); sh-=.24*a*smoothstep(-.55,-.14,q.y)*step(q.y,-.13)*(1.-kk.y); dark=a*bx(q.y,-.14-.07*clamp(ks.y,0.,5.),-.14,aw.y)*float((vD.z>>6u)&1u); if(door) id.y=-1.; }
      float fw=vW.y+wh.x+.7; if((fl&32)!=0&&nb>1.5&&fw>2.&&fw<7.5){ // fire escapes: the front rail and the edge of each landing stand .96 m out, the landing is seen between it and the wall, the stairs halfway; laid out as layout() in grammar.js does
        vec2 o=clamp(v.xy/v.z,-9.,9.)*.96; float uf=u+o.x, G=max(1.,floor(unit/((vE.w>>24u&1u)!=0u?7.:unit>13.?11.:99.)+.5)), k=clamp(floor((uf-vW.x+.5*vW.y)/(vW.y*nb)*G),0.,G-1.), x0=vW.x+clamp(floor((k+.5)*nb/G-.5),0.,nb-2.)*vW.y-wh.x*.5-.35, yb=y1+sill-.12, top=nf-2.;
        float zf=(p.y+o.y-yb)/t, lf=floor(zf), y=(zf-lf)*t, lw=floor((p.y-yb)/t), ls=max(lf,lw), z=(p.y+o.y*.55-yb)/t, lz=floor(z), xs=(u+o.x*.55-x0-.4)/(fw-.8), r=bx(uf,x0,x0+fw,aw.x);
        iron=r*step(0.,lf)*step(lf,top)*min(1.,bx(y,.84,.90,aw.y)+bx(y,.0,.10,aw.y)+.17*bx(y,.10,.84,aw.y)); if(lf!=lw&&ls>=0.&&ls<=top) iron=max(iron,.62*bx(u+o.x*.5,x0,x0+fw,aw.x)); if(lz>=0.&&lz<top&&xs>0.&&xs<1.) iron=max(iron,.6*smoothstep(.17+aw.y,.17,abs(z-lz-(seed<128.?xs:1.-xs))*t));
        iron=mix(iron,r*.24*step(0.,lf)*step(lf,top),smoothstep(.35,1.1,aw.y/t));
#ifndef OUT2_OFF
        vec2 so=clamp(ks,-6.,6.)*.96; float l2=floor((p.y+so.y-yb)/t), lm=max(l2,lw); if(l2!=lw&&lm>=0.&&lm<=top) dark=max(dark,.55*bx(u+so.x*.5,x0,x0+fw,aw.x+.1));
#endif
      }
      if(pw>0.&&!side&&slot!=16&&nb>1.5&&p.y>pb){ // piers from the base to the roof: they hide the windows behind them when one looks along the street, and throw their shadow on them
        vec4 P=vec4(vW.x,vW.y,pw*.5,unit); float dx=clamp(po*v.x/v.z,-9.,9.), b=u+dx, m=pierIn(b,P,nb), c=clamp(po*ks.x,-5.,5.); face=mix(clamp(m/aw.x+.5,0.,1.),pw/bay,kk.x); jamb=mix(clamp((abs(dx)-pierTo(u,dx<0.?-1.:1.,P,nb))/aw.x+.5,0.,1.)*(1.-face),min(abs(dx)/bay,1.-pw/bay),kk.x);
        dark=max(dark,mix(clamp((abs(c)-pierTo(u,c<0.?-1.:1.,P,nb))/max(aw.x,.03)+.5,0.,1.),min(abs(c)/bay,1.),kk.x)); sh*=1.-.3*smoothstep(-.3,0.,pierIn(u,P,nb))*(1.-kk.x); if((vE.x>>24u&1u)!=0u) bend=(1.-m/P.z)*(pierIn(b+.02,P,nb)<m?1.:-1.)*(1.-kk.x);
        if(sph>0.){ float y=q.y-(q.y>wh.y?t:0.); dent=f>=nf-(q.y>wh.y?1.:0.)?0.:mix(bx(q.x,0.,wh.x,aw.x)*bx(y,-sph,0.,aw.y),wh.x*sph/(bay*t),max(kk.x,kk.y)); tr=max(tr,dent); } } }
#ifndef OUT2_OFF
    if(!shopz&&!gStack&&!side&&slot!=16&&(fl&2)==0){ vec2 k=vec2(v.y/v.z,ks.y); float be=float(vE.y&255u), z=float(vC.x>>16u)/50., rf=y1+(nf-1.)*t; if(be>0.){ float i=max(1.,floor((p.y-y1+t+.12)/(t*be)+.5)); if(i*be<nf-.5) L=ledge(p.y,y1+(i*be-1.)*t-.12,float((vE.y>>8u)&255u)*.005,float((vE.y>>16u)&255u)*.005,k,aw.y); }
      if(z>0.&&int(vA.x>>24u)!=5) L=max(L,ledge(p.y,z,.24,.13,k,aw.y)); if(ch>0.){ float y=rf+ab-ch*.58; L.z=max(L.z,bx(p.y,y-clamp(co*ks.y,0.,9.),y,aw.y)); sh*=1.-.38*smoothstep(y-co*2.2,y,p.y); } }
#endif
    { float w=1.-face-jamb; cov*=w*(1.-min(L.x+L.y,1.)); tr=max(tr*w*(1.-L.y),L.x); dark=max(dark*w,L.z); dent*=w; }
    cov*=1.-iron; if(cov<1.){ Surf s; bool bare=!shopz; if(shopz){ float l=max(3.4,vW.w/max(1.,floor(vW.w/6.8+.5))), i=floor(p.x/l), h=m_hsh(vec2(i,seed),11.), x=p.x-i*l; float fh=fract(h*23.7); vec3 fc=fh<.36?vec3(.012,.013,.015):fh<.52?vec3(.012,.045,.027):fh<.66?vec3(.014,.025,.065):fh<.76?vec3(.10,.016,.015):fh<.90?vec3(.72,.70,.64):vec3(.36,.38,.40); s=Surf(fc,vec3(0,0,1),.45,1.); vec2 e=vec2(min(x,l-x)-.12,min(p.y-.45,2.85-p.y));
        if(gr==2){ e=vec2(min(x,l-x)-.5,min(p.y,3.1-p.y)); if(min(e.x,e.y)>0.) s=Surf(vec3(.27,.28,.28)*(.8+.2*step(.5,fract(p.y/.12))),vec3(0,0,1),.6,1.); else bare=true; }
        else { float l2=l-.24, k=max(2.,floor(l2/1.75+.5)), pw=l2/k, z=clamp((x-.12)/pw,0.,k-.01), door=step(abs(floor(z)-floor(h*k)),.5); e.y=min(p.y-mix(.45,.06,door),2.85-p.y); cov=clamp(e.x/aw.x+.5,0.,1.)*clamp(e.y/aw.y+.5,0.,1.)*bx(abs(fract(z)-.5)*pw,-9.,pw*.5-mix(.03,.09,door),aw.x)*(1.-bx(p.y,2.28,2.35,aw.y)); bare=min(x,l-x)<.10&&h>.4; q=vec2(x,p.y-.15); wh=vec2(l,2.4); id=vec2(i*7.,-9.); rv=0.; if(p.y>3.0&&p.y<3.75&&gr==1&&h<.28) bare=true; else if(p.y>3.0&&p.y<3.75&&gr==1) { bare=false; s.c=h<.42?vec3(.02):h<.52?vec3(.34,.025,.025):h<.66?vec3(.02,.10,.065):h<.80?vec3(.40,.36,.29):fc; s.r=.5;
          float tw=l*(.22+.16*fract(h*9.)), tx=x-l*.5, cw=.27, on=bx(abs(tx),-1.,tw,aw.x)*bx(p.y,3.23,3.53,aw.y)*mix(step(.16,fract(tx/cw))*step(.18,m_hsh(vec2(floor(tx/cw),i+seed*99.),12.))*mix(1.,.62,step(.5,m_hsh(vec2(floor(tx/cw*3.),floor(p.y/.1)),13.))),.55,smoothstep(.08,.2,aw.x)); s.c=mix(s.c,h>=.66&&h<.80||fh>=.76&&h>=.80?vec3(.05,.04,.035):h<.42?vec3(.62,.50,.28):vec3(.72),on*.9); s.ao=1.; } else if(p.y>3.75) bare=true; } }
      if(bare&&uHi.x>.5&&!shopz&&!gStack&&cov<=0.&&int(vA.x>>24u)==7){ cladding(p,aw,N,T,B,seed); return; } /* seen from above: the top and the narrow sides of a tower of glass are panels of the same glass, no wall in its dark colour */ if(bare){ bool wl=side||slot==16; vec2 pw=vec2(p.x+(face>.5?po*v.x/v.z:0.),p.y); Spot o=spotOf(p,par?vec4(0.,0.,0.,vW.y):vW,fl); if(par) o.on=o.next=false; s=masonry(wl?16:0,pw,o,!wl,ks,shopz||gStack?2:tr>.5?1:0); if(!shopz&&!gStack){ if(par) party(s,p,vW.x,vW.y,vW.w,seed); if(tr<=.5) s.c=mix(s.c,sq(vB.x),tr); if(!wl){ if(tr>.5) s.c=mix(sq(vA.x),s.c,tr); if(dent>0.){ s.c=mix(s.c,spandrel(sq(vB.x),seed,q),dent); float h=float((vE.x>>16u)&255u)*.02; if(dent>.5) panelOf(s,vec2(q.x-wh.x*.5,q.y-(q.y>wh.y?t:0.)+h),vec2(wh.x,h)); } }
        if(uSkinK.x<1.) s.c*=mix(grime(p,seed),1.,uSkinK.x); if(tr<=.5) aged(s,pw,o,!wl,fl,ks); else ledged(s,p,0.,.8); if((fl&2)!=0&&vW.y>.005&&vW.w<.01) flashed(s,p,p.y-vW.x,seed);
        if(iron>0.){ vec3 c=(vE.w&0xffffffu)!=0u?sq(vE.w):vec3(.012,.013,.014); c=mix(max(c,vec3(.02)),vec3(.125,.058,.030),by(vS.z,0)/255.*.6*smoothstep(.35,.7,m_vno(p*vec2(.9,.6),seed+77.))); s.c=mix(s.c,c,iron/max(1.-cov,.01)); } } }
      s.ao*=sh; if(tr<.5&&sh<1.) s.c*=mix(1.,sh,.5); vec3 n=T*(s.n.x+bend*face)+B*s.n.y+N*s.n.z; n=normalize(mix(mix(n,T*(v.x<0.?-1.:1.),jamb),-B,L.y*.9)); gSh*=1.-min(dark,1.)*.96; nW=1.-cov;
      lay(s.c,n,N,s.r,0.,s.ao*(1.-.25*smoothstep(H-1.6,H-.4,p.y)*step(H-6.,p.y))*(1.-.35*L.y),0.); }
    gSh=1.; if(cov>.003){ nW=cov; if(slot!=15) gE=volE(vWpos,N);
      float foot=p.y-q.y, mid=p.x-q.x+wh.x*.5; vec2 a=q-v.xy/v.z*rv, e=min(a,wh-a); bool in_=min(e.x,e.y)>0.; vec2 lamp=lampAt(mid,foot); float k=sash==6?2.:sash==7?3.:1.; if(k>1.&&!shopz&&id.y>-.5&&wh.x>1.3){ float c=clamp(floor(a.x/wh.x*k),0.,k-1.); mid+=((c+.5)/k-.5)*wh.x; a.x-=c*wh.x/k; wh.x/=k; e=min(a,wh-a); } vec4 r=roomOf(mid,foot,N); float on=(shopz?0.:burn(lamp,r,seed))*uNight;
      if(!in_){ gSh=1.-L.z; lit(sq(vA.x)*.85,normalize(N*.25+(e.x<e.y?T*sign(wh.x*.5-a.x):B*sign(wh.y*.5-a.y))),.9,0.,.6,0.); }
      else if(id.y<-.5&&id.y>-2.){ vec3 c=sq(vD.x); if(a.y>2.05||(a.y>1.&&abs(abs(a.x/wh.x-.5)-.25)<.13)) pane(room(a,wh,r,0,on,v,N),N,N,vec3(1.),1.2); else lit(c,N,.4,0.,.8,0.); }
      else { float fr=.07, mr=sash==4||sash>7?9.:abs(a.y-wh.y*.5); vec2 m=smoothstep(vec2(fr)-aw,vec2(fr)+aw,e); float gl=shopz?1.:m.x*m.y*smoothstep(.035-aw.y,.035+aw.y,mr); float bar=shopz?0.:bars(sash,a,wh,aw);
        // the frame lies in the shadow that the head of the opening and the jamb on the sunny side throw on it
        float sk=0.; int cv=shopz?0:coverOf(r,foot); bool scr=!shopz&&gl>=.5&&a.y<wh.y*.5&&screened(r,foot,sash); 
#ifndef OUT2_OFF
        if(cv>0&&gl>=.5&&uNight<.5&&sn>.06) sk=(1.-min(dark,1.))*step(a.y,wh.y-(rv+.05)*ks.y)*step(ks.x>0.?a.x-wh.x:-a.x,-(rv+.05)*abs(ks.x));
#endif
        if(gl<.5) bar=1.; float lt=bar>.02?(1.-min(dark,1.))*step(a.y,wh.y-rv*ks.y)*step(ks.x>0.?a.x-wh.x:-a.x,-rv*abs(ks.x)):0., sv=max(lt,sk)>0.?sunVis(vWpos,N):0.; gDay=uSunE*(sn*sk*sv*.8*.3183);
        vec3 bc=bar>.02?sq(vB.z)*(gE+uSunE*(max(dot(N,uSunV),0.)*lt*sv))*.3183:vec3(0.);
        gF0=!shopz&&(sash==4||sash>7)?DOUBLE:.04; pane(gl<.5?bc:mix(shopz?farShop(q,m_hsh(vec2(id.x/7.,seed),11.),v,N):dusty(room(a,wh,r,cv,on,v,N),a.y>wh.y*.5&&mr<9.?a-vec2(0.,wh.y*.5):a,r)*(scr?.45:1.)+(scr?.013:0.)*gE,bc,bar),tilt(N,T,B,r,a,0.),N,vec3(1.),scr?.35:1.2); gF0=.04; } }
    return; }
  vec3 tint=slot==4?vec3(.05,.045,.042):slot==5?vec3(.10,.11,.11):vec3(.34,.35,.35); int own=slot==6?(fl>>8)&15:0; if(own==8) tint=mix(vec3(.18,.30,.25),vec3(.27,.39,.325),m_vno(p*vec2(1.3,.35)+seed,24.)); else if(own==9) tint=vec3(.50,.325,.095); Surf s; if(slot==9) s=roofing(p,float(vD.y>>24u),sq(vD.y),seed); else if(slot==8) s=Surf(vec3(.018),vec3(0.,0.,1.),.8,.8); else s=solid(slot,p,tint); if(slot==10&&(fl&16384)!=0){ float k=m_vno(p*.7,81.), o=m_rag(p*1.3,82.); s.c=vec3(.31,.297,.272)*(.80+.34*k)*(1.-.4*smoothstep(.62,.74,o))*(.94+.12*m_vno(p*23.,83.)); s.r=.92; s.n=normalize(vec3((m_vno(p*31.,84.)-.5)*.16,(m_vno(p*31.+7.,85.)-.5)*.16,1.)); }
  float mt=own==9?.35:0.; int kg=own>7?0:own; if(kg==2){ // a roof of glass: panes with wire in them between bars of metal, dull with dust; a lamp on the stairs below
    vec2 c=vec2(.61,1.02), i=floor(p/c), e=(.5-abs(fract(p/c)-.5))*c; float b=max(clamp((.024-e.x)/aw.x+.5,0.,1.)*clamp(.05/aw.x,0.,1.),clamp((.012-e.y)/aw.y+.5,0.,1.)*clamp(.025/aw.y,0.,1.)); vec2 k=tagged(); if(p.y<.06||p.y>k.x-.06) b=1.; vec4 r=m_hs4(i+vec2(k.y,3.),21.);
    if(b>.5){ s=Surf(mix(vec3(.30,.305,.30),vec3(.16,.09,.055),.6*m_vno(p*3.+k.y,22.)),vec3(0.,0.,1.),.6,1.); kg=0; } else { gF0=.06; pane((vec3(.135,.15,.14)*(.7+.5*m_vno(p*vec2(2.,.8)+r.xy*9.,23.))*(gE+uSunE*max(dot(N,uSunV),0.)*sunVis(vWpos,N))*.3183+vec3(.60,.44,.26)*uNight*step(fract(k.y*.137),.5)*.22)*(1.-b),tilt(N,T,B,r,p,1.),N,vec3(1.),.8); gF0=.04; return; } }
  if(kg==5) lid(s,p,tagged().y,vW.w); else if(kg>0) mt=gear(s,kg,p,N.z>.9);
  if(slot==17){ if(vW.y>.01) { vec2 k=tagged(); barrel(s,vec2(p.x,p.y-vW.x),k.x,k.y); } else s.c*=.55+.45*smoothstep(.0,.03+aw.x,abs(fract(p.x/.16)-.5)*.16-.004); } float cn=slot==11?1.-.35*smoothstep(.0,.5,-N.z):1.; if(slot==18){ s.c*=.8+.2*step(.012,abs(fract(p.x/1.22+.5)-.5)*1.22); s.r=.7; }
  float rp=float((vE.z>>16u)&255u)*.01; if(slot==11&&rp>0.){ // brackets and teeth under the cornice: blocks in the light, dark gaps between them, all of it in the shade of the shelf above
    float low=max(step(p.y,y1+(by(vC.z,0)-1.)*t+ab-ch*.5)*step(abs(N.z),.4),step(N.z,-.15)), w=rp>.5?.17:.21, un=step(N.z,-.15), m=mix(bx(abs(fract(p.x/rp)-.5)*rp,0.,w*.5,aw.x*.5),w/rp,smoothstep(rp*.4,rp,aw.x)); s.c*=mix(1.,mix(.80,1.12,m),low); cn*=mix(1.,mix(.8,1.,m),low); gSh=1.-low*mix(mix(.45,1.,un),.25,m)*step(.3,ks.y); if(un>.5) N=normalize(vec3(N.xy,N.z*.3)); } // the under side gets light back from the wall and the street
  lay(s.c,normalize(T*s.n.x+B*s.n.y+N*s.n.z),N,s.r,mt,s.ao*cn,0.); }` + LIGHT_PLIES;
const NEAR_FS = '#define PLY\n' + FRAG + GLSL_TRIM + WARY + GLSL_WALLS + WALL + CLAD + /* glsl */ `
void main(){ fade(); vec3 N,T,B; frame(N,T,B); int slot=vI.x; vec2 p=vP.xy; skinned(p); vec3 V=normalize(uEyeW-vWpos); gAng=length(fwidth(V));
  if(uRmP.w>1.5&&rmFront(vWpos,false)) discard; // the wall before the windows of one's own flat: play/rooms
  if(slot==16&&uHi.x>.5&&(vD.z>>26u&3u)!=0u&&p.x<900.&&p.y>=float(vC.y&65535u)*.002-.01) slot=15; // as in FAR_FS
  if(slot==15){ gE=volE(vWpos,N); if(p.y>=float(vC.y&65535u)*.002-.01){ glassWall(p,max(fwidth(p),vec2(1e-4)),vY.x,vec3(dot(V,T),dot(V,B),max(dot(V,N),.05)),N,T,B,0.); return; } if(int(vA.x>>24u)==7){ cladding(p,max(fwidth(p),vec2(1e-4)),N,T,B,by(vB.z,3)); return; } slot=0; }
  float lip=p.x>900.?1.:0.; p.x-=lip*1000.; float H=float(vC.x&65535u)/50., seed=by(vB.z,3), sn=max(dot(uSunV,N),.05); vec2 ks=vec2(dot(uSunV,T),dot(uSunV,B))/sn; gKs=ks; gVw=clamp(vec2(dot(V,T),dot(V,B))/max(dot(V,N),.05),-7.,7.); Surf s; bool wall=slot==0||slot==16; Spot o=spotOf(p,vW,vI.y);
  if(wall){ s=masonry(slot,p,o,slot==0,ks,0); if(uSkinK.x<1.) s.c*=mix(grime(p,seed),1.,uSkinK.x); aged(s,p,o,slot==0,vI.y,ks); } else s=solid(slot,p,vec3(.33));
  float t=float(vC.y>>16u)/1000., y1=float(vC.y&65535u)*.002;
  if(slot==1&&(vD.z>>24u&1u)!=0u&&abs(N.z)<.5){ float h=min(1.3,t-by(vC.w,1)/50.-.1), y=p.y-y1-by(vC.w,2)/100.; y-=t*floor(y/t)+t; if(p.y>y1+.5&&y>-h-.01&&abs(p.y-float(vC.x>>16u)/50.-.12)>.14){ s.c=spandrel(sq(vB.x),seed,p); panelOf(s,vec2(o.x,y+h),vec2(o.wh.x,h)); } }
  // the mouldings: ornament on the face of a belt, a frieze between the brackets of the cornice
  if(slot==1&&abs(N.z)<.4&&vY.x>0.&&kP<.05){ float be=float(vE.y&255u), z=float(vC.x>>16u)/50., h=.24, y=p.y-z; if(z<=0.||y<0.||y>h){ h=float((vE.y>>8u)&255u)*.005; float i=floor((p.y-y1+t+.13)/(t*max(be,1.))); y=be>0.?p.y-(y1+(i*be-1.)*t-.12):-1.; } if(h>0.) bandOf(s,p.x,(y/h-.5)/.42,.42*h,1.); }
  if(slot==11&&abs(N.z)<.4&&vY.x>0.){ float h=float(vE.z&255u)*.01; friezeOf(s,p.x,(p.y-vY.y+.9*h)/(.3*h),.3*h,float((vE.z>>16u)&255u)*.01); }
  if(slot==1||slot==11) ledged(s,p,N.z,slot==1?1.:.8); if(slot==10) trodden(s,p,N.z,seed);
  lay(s.c,normalize(T*s.n.x+B*s.n.y+N*s.n.z),N,s.r,0.,s.ao*(slot<1?1.-.25*smoothstep(H-1.6,H-.4,p.y):1.),0.,lip*.9); }` + LIGHT_PLIES;
/** The narrow sides and undersides of sills, frames and hoods. They lie half inside the last cell of the light grid, which the dark of the house fills: they ask up to half a metre out into the street (vO). And the sunny wall beside them, half of all they see, shines on them; without it they stood on the fronts like lines of ink. The sun is asked for just before the wall, once for both: the edge of a stone four centimetres thick is finer than the map of shadows. */
export const RETURNS = [['void lit(', 'flat varying vec2 vO;\nvoid lit('], ['vec3 E=volE(vWpos,n);', 'vec3 E=volE(vWpos+vec3(vO,0.),n)+bnc;'], [' sun=nl>0.?uSunE*nl*sunVis(vWpos,n)*gSh:vec3(0.),', ' wd=vec3(dot(vO,vO)>.01&&(nl<=0.||dot(vO,vO)<.249)?1.:0.), wn=wd.x>0.?normalize(vec3(vO,0.)):n, sv=uSunE*max(dot(wn,uSunV),0.), vs=sv.x+sv.z>0.?vec3(sunVis(vWpos+wn*wd*.12,wn)*gSh):vec3(0.), sun=uSunE*max(nl,0.)*vs, bnc=sv*vs*alb*wd*(.9*min(length(vO),.5)),']], returns = (f) => RETURNS.reduce((q, [x, y]) => q.replace(x, y), f);
const PART_FS = returns(FRAG) + GLSL_TRIM + GLSL_GLASS + GLSL_FRONT + /* glsl */ `
void main(){ fade(); vec3 N,T,B; frame(N,T,B); vec3 V=normalize(uEyeW-vWpos); gAng=length(fwidth(V)); int slot=vI.x, fl=vI.y; vec2 p=vP.xy; skinned(p); uint tb=uint(vI.w); vec3 tint=sq(tb); float sd=vP.z;
  if(rmFront(vWpos,slot==3||slot==13||slot==20)) discard; // the shop one walks into: play/rooms
  if(slot==3||slot==13||slot==20||slot==32) gE=volE(vWpos,slot==32&&dot(N,V)<0.?-N:N);
  if(slot==20||slot==13){ shopGlass(slot,fl,p,sd,V,N,T,B); return; } // shop windows: front/glass.js
  if(slot>20){ shopFront(slot,fl,p,vL,tint,sd,N,T,B); return; } // frames, shutters, awnings: front/surface.js
  if(slot==3){ vec3 v=vec3(dot(V,T),dot(V,B),max(dot(V,N),.05));
    vec2 wh=vL.zw, q=vec2(vL.x+wh.x*.5,vL.y); int ty=fl&15; float k=ty==6?2.:ty==7?3.:1., foot=p.y-q.y, mid=p.x-q.x+wh.x*.5; vec2 lamp=lampAt(mid,foot); if(k>1.){ float c=floor(q.x/wh.x*k); mid+=((c+.5)/k-.5)*wh.x; q.x-=c*wh.x/k; wh.x/=k; } vec4 r=roomOf(mid,foot,N); int cv=coverOf(r,foot); float on=burn(lamp,r,by(vB.z,3))*uNight;
#ifdef COARSE
    { vec2 a=q, e=min(a,wh-a), aw=fwidth(q); float n=ty==8?5.:1., mr=ty==4||ty>7?9.:abs(a.y-wh.y*.5); float g=smoothstep(.05,.05+aw.x,e.x)*smoothstep(.05,.05+aw.y,e.y)*smoothstep(.02,.02+aw.y,mr); if((fl&(1<<22))!=0) g=1.; if(n>1.) g*=1.-(1.-smoothstep(.012,.012+aw.x,abs(fract(a.x/wh.x*n+.5)-.5)*wh.x/n))*clamp(.03/aw.x-.4,0.,1.); if(g<.5){ lit(tint,N,.45,0.,.8,0.); return; } }
#endif
    
#ifndef OUT2_OFF
    float sn=dot(uSunV,N); gDay=vec3(0.); if(cv>0&&uNight<.5&&sn>.06){ vec2 ks=vec2(dot(uSunV,T),dot(uSunV,B))/sn*(by(vC.w,3)/200.+.05); if(q.y<wh.y-ks.y&&(ks.x>0.?q.x<wh.x-ks.x:q.x>-ks.x)) gDay=uSunE*sn*sunVis(vWpos,N)*.8*.3183; } // the head and the jamb of the opening shade the edge of the blind
#endif
    vec2 gz=q; float scr=screened(r,foot,ty)&&(fl&(1<<22))==0&&q.y<wh.y*.5?1.:0.; vec3 body=dusty(room(q,wh,r,cv,on,v,N),q.y>wh.y*.5&&ty!=4&&ty<8?q-vec2(0.,wh.y*.5):q,r); if(ty==4||ty>7) gF0=DOUBLE;
#ifdef COARSE
    { float bar=(fl&(1<<22))!=0?0.:bars(ty,q,wh,fwidth(q)); if(bar>.02) body=mix(body,tint*(gE+uSunE*max(dot(uSunV,N),0.)*(uNight<.5?sunVis(vWpos,N):0.))*.3183,bar); }
#endif
    vec3 n=tilt(N,T,B,r+vec4(q.y>wh.y*.5?.4:0.,q.y>wh.y*.5?.3:0.,0.,0.)-vec4(.2,.15,0.,0.),gz,1.); if(scr>0.){ body*=.5; Surf s=Surf(vec3(.05),N,.8,1.); lit(vec3(.045)+body*.0,N,.75,0.,.8,0.); gl_FragColor.rgb+=body*.9; return; } pane(body,n,N,vec3(.95,1.,.98),1.2); gF0=.04; return; }
  float metal=0., ao=1., glow=0.; vec3 em=vec3(0.); Surf s;
  if(slot==2&&(vS.w>>24u&1u)!=0u) s=solid(0,p,vec3(0.));
  else if(slot==2) { s=plain(p,4.,tint,.5,.5); s.c*=.9+.12*m_vno(p*vec2(9.,3.),sd*50.); f_coat(s,p,p.y,sd,max(length(fwidth(p)),1e-4),.35); }
  else if(slot==7){ float st=step(.62,sd)*step(.5,fract(p.x/.36)); vec3 c=mix(tint,vec3(.62,.58,.48),st); float w=m_vno(p*vec2(5.,1.5),sd*70.); s=Surf(c*(.86+.2*w),normalize(vec3((m_vno(p*vec2(3.,.8),sd*31.)-.5)*.22,(w-.5)*.1,1.)),.85,1.); if(!gl_FrontFacing) s.c*=.6; }
  else if(slot==8) s=Surf(vec3(.018),vec3(0,0,1),.8,.8);
  else if(slot==19){ s=Surf(vec3(.7,.62,.5),vec3(0,0,1),.4,1.); glow=uNight*5.+.05; s.c=vec3(1.,.72,.42)*.7; }
  else if(slot==18){ vec2 lg=vec2(vL.x+vL.y*.35,vL.y-vL.x*.3)*vec2(19.,13.)+sd*40., li=floor(lg); vec4 lr=m_hs4(li,8.); vec2 lq=fract(lg)-.5-(lr.xy-.5)*.35; float la=(lr.z-.5)*2.4; lq=mat2(cos(la),sin(la),-sin(la),cos(la))*lq; float lw=.30*(1.-pow(abs(lq.y)*2.05,2.)); if(abs(lq.x)>lw&&fwidth(lg.x)<.5) discard; float h=lr.w; vec3 c=mix(vec3(.045,.10,.03),vec3(.10,.17,.05),h); c=mix(c,vec3(.024,.058,.027)*(.8+.5*h),uCold*.85); if(h>.86&&fract(sd*7.)>.4+uCold*1.3) c=fract(sd*13.)>.5?vec3(.55,.07,.10):vec3(.62,.45,.50); c*=.75+.5*smoothstep(-.3,.3,lq.x)*(1.-.4*smoothstep(.04,.0,abs(lq.x))); s=Surf(c,vec3(lq.x*1.2,.25,1.),.6,.8); s.n=normalize(s.n); }
  else { if(slot==6&&tb==0u) tint=vec3(.55,.54,.49); if(slot==6&&(fl&(1<<21))!=0){ tint=vec3(.60,.40,.14); metal=1.; } s=solid(slot,p,tint); if(slot==1){ if(abs(N.z)<.5&&vL.w<.48&&abs(vL.x)<vL.z*.5-.003) overWindow(s,p.y-vL.y,vL.x,vL.y,vL.zw); ledged(s,p,N.z,1.); } if(slot==6&&metal>.5) s.r=.3; if(slot==0&&vP.x<-1e5) ao=.5; if(slot==6&&(fl&(1<<23))!=0){ float w=p.y/.078, k=clamp(1.-fwidth(w)*1.2,0.,1.); s.n=normalize(s.n+vec3(0.,sin(w*6.2832)*.55*k,0.)); s.c*=1.-.25*k*smoothstep(.6,1.,cos(w*6.2832)); s.c=mix(s.c,vec3(.16,.09,.05),.3*smoothstep(.7,.95,m_vno(p*vec2(9.,1.4),sd*90.))*smoothstep(1.6,.0,vL.y)); s.r=.5; }
    if(slot==4) rusty(s,p,N.z,sd);
    if(slot==6&&(fl&(1<<22))!=0&&N.z>.7){ vec2 q=p/.055, c=floor(q); q=fract(q)-.5; float o=mod(c.x+c.y,2.)>.5?1.:-1.; vec2 u=vec2(q.x+o*q.y,q.x-o*q.y)*.7071; float k=clamp(1.-fwidth(p.x)/.03,0.,1.), h=smoothstep(.12,.05,abs(u.x))*smoothstep(.42,.3,abs(u.y))*k; s.c*=.8+.6*h; s.r=mix(.55,.35,h); s.n=normalize(vec3(u.x*h*2.*vec2(1.,o),1.)); s.c=mix(s.c,vec3(.15,.085,.05),.5*smoothstep(.55,.8,m_vno(p*2.1,sd*40.))); } }
  float lip=slot==1||(slot==6&&vL.w<.6)||slot==11?smoothstep(vL.w-.085,vL.w-.055,vL.y)*step(abs(N.z),.5)*step(vL.w,1.2)*.85:0.; lay(s.c,normalize(T*s.n.x+B*s.n.y+N*s.n.z),N,s.r,metal,s.ao*ao,glow,lip); }`;
/** 1 from the first of December to the sixth of January in New York: firs and candles stand behind some windows. */
export function feast(now = year.date) { const [m, d] = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).format(now).split('/').map(Number); return m === 12 || (m === 1 && d < 7) ? 1 : 0; }
/** How cold it is outside, 0..1 from the calendar of New York: from December to March the panes of warm rooms mist over. */
export function cold(now = year.date) { const m = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric' }).format(now); return m === 12 || m < 3 ? 1 : m === 3 || m === 11 ? 0.5 : 0; }
/** The light comes last and is written out once. Compilers write a function out at every place that calls it, and `lit` at a dozen places made the program of the signs four times as long. Only for programs that draw one surface in a pixel. */
export function once(fs) {
  const a = fs.indexOf('void lit('), b = fs.indexOf('\n}\n', a) + 3, m = fs.lastIndexOf('void main(){'), MIR = 'vec3 mir(vec3 R, vec3 N, float k){ return across(vWpos,R,N)*k; }', pane = fs.includes(MIR); if (a < 0 || b < 3 || m < b) return fs;
  return `${fs.slice(0, b)}vec3 zC=vec3(0.),zN=vec3(0.,0.,1.),zE=vec3(0.),zD=vec3(0.),zF=vec3(0.); float zR=.5,zM=0.,zA=1.,zG=0.,zS=0.,zK=0.; bool zL=false;\nvoid put(vec3 c, vec3 n, float r, float m, float a, float g){ zC=c; zN=n; zR=r; zM=m; zA=a; zG=g; zK=zS; zS=0.; zL=true; }\n${(fs.slice(b, m) + 'void look(){' + fs.slice(m + 12)).replace(MIR, 'vec3 mir(vec3 R, vec3 N, float k){ zD=R; zF=N; zS=k; return vec3(0.); }').replace(/(?<![\w.])lit\(/g, 'put(').replace(/gl_FragColor\.rgb\s*\+=/g, 'zE+=')}\nvoid main(){ look(); if(zL){ ${pane ? 'if(zK>0.) zC+=across(vWpos,zD,zF)*(zK*1e-3); ' : ''}lit(zC,zN,zR,zM,zA,zG); gl_FragColor.rgb+=zE; } }`;
}
/** Table of the houses and all materials. rows(n) hands out n neighbouring rows, or -1. */
export function createMaterials({ low }) {
  const ROWS = low ? 4096 : 8192, words = new Uint32Array(ROWS * 32), lvl = new Uint8Array(ROWS), bld = new THREE.DataTexture(words, 64, ROWS / 8, THREE.RGBAIntegerFormat, THREE.UnsignedIntType), lv = new THREE.DataTexture(lvl, 64, ROWS / 64, THREE.RedFormat, THREE.UnsignedByteType); bld.internalFormat = 'RGBA32UI'; for (const t of [bld, lv]) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; t.unpackAlignment = 1; }
  const U = { ...W, ...WIND, ...MAT, ...SKY, ...SKIN, ...HOURS, uBld: { value: bld }, uPiece: { value: null }, uRec: { value: null }, uLvl: { value: lv }, uNight: { value: 0 }, uMade: { value: 1 }, uFeast: { value: feast() }, uCold: { value: cold() }, ...ROOMU, uSign: { value: null }, uCell: { value: new THREE.Vector2(0.25, 0.03125) } }, free = [[0, ROWS]], defines = low ? { OUT2_OFF: 1, HOUSE: 1 } : { FADE: 1 };
  const make = (vs, fs, o = {}, u = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...u }, defines: { ...defines, ...o.defines }, side: o.side ?? THREE.FrontSide, polygonOffset: !!o.back, polygonOffsetFactor: .5, polygonOffsetUnits: 2 }), dark = (vs, u = {}, side = THREE.DoubleSide) => { const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', uniforms: { ...U, ...u }, defines: { DEPTH: 1 }, side }); m.shadowSide = side; return m; };
  const F0 = { uFine: { value: 0 } }, F1 = { uFine: { value: 1 } }, api = {
    U, far: make(FAR_VS, FAR_FS), near: make(NEAR_VS, NEAR_FS, { side: THREE.DoubleSide }), /* a hair behind the real ones, so that no card that rounds differently leaves a hole */ farFirst: make(FAR_VS, FIRST_FS, { back: true }), nearFirst: make(NEAR_VS, FIRST_FS, { side: THREE.DoubleSide, back: true }), part: [make(PART_VS, once(PART_FS), { side: THREE.DoubleSide }, F1), make(PART_VS, once(PART_FS), { side: THREE.DoubleSide, defines: { COARSE: 1 } }, F0)], sign: make(SIGN_VS, once(SIGN_FS)), farDark: dark(FAR_VS), nearDark: dark(NEAR_VS), partDark: [dark(PART_VS, F1), dark(PART_VS, F0)], level: lvl,
    rows(n) { for (const [i, f] of free.entries()) if (f[1] >= n) { const at = f[0]; f[0] += n; f[1] -= n; if (!f[1]) free.splice(i, 1); return at; } return -1; },
    give(at, n) { if (n) { free.push([at, n]); free.sort((a, b) => a[0] - b[0]); for (let i = free.length - 1; i > 0; i--) if (free[i - 1][0] + free[i - 1][1] === free[i][0]) { free[i - 1][1] += free[i][1]; free.splice(i, 1); } lvl.fill(0, at, at + n); lv.needsUpdate = true; } },
    /** Words of a chunk (24 per house) into its rows. bins: the numbers of the houses, for those that are known by name. */
    write(at, src, bins = null, foot = null) { const n = src.length / 24; for (let i = 0; i < n; i++) { words.set(src.subarray(i * 24, i * 24 + 24), (at + i) * 32); if (foot) words.set(foot.subarray(i * 4, i * 4 + 4), (at + i) * 32 + 28); /* where it stands on the hill: height of the ground at its door, of its lowest corner, of its floor (floats), known? */ relief(words, (at + i) * 32, bins ? KNOWN[bins[i]] : null); } const a = at >> 3, b = (at + n - 1) >> 3; for (let y = a; y <= b; y++) bld.addUpdateRange(y * 256, 256); bld.needsUpdate = true; },
    touch() { lv.needsUpdate = true; }, bytes: words.byteLength + lvl.byteLength,
    dispose() { bld.dispose(); lv.dispose(); for (const m of [api.far, api.near, api.farFirst, api.nearFirst, ...api.part, api.sign, api.farDark, api.nearDark, ...api.partDark]) m.dispose(); },
  }; return api;
}
