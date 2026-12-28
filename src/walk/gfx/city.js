// The old city in the light of the walk mode: same houses, but lit by the shared sun, sky and lamps, with rooms behind the glass.
// The map keeps its own materials (src/city/shaders.js); these exist only while somebody is on foot.
import * as THREE from 'three';
import { BUILD_VS, GLSL_TINT } from '../../city/shaders.js';
import { W, OUT2, HEAD } from '../shade.js';
import { CUT, GLSL_CUT } from './cut.js';
import { GLSL_AFAR } from './afar.js';
import { SKY, GLSL_MIRROR } from './mirror.js';
import { CROWN, GLSL_CROWN } from './crowns.js';
import { HOURS } from '../city/skin/hours.js';

const VS = BUILD_VS.replace(/\bvW\b/g, 'vWpos').replace('void main(){', `${GLSL_CROWN}\nvoid main(){`).replace(/\}\s*$/, ' crown(vWpos.xy,vTop);\n}');
const WHOLE = VS.replace(GLSL_CUT, '').replace(/\n[^\n]*cutAt\([^\n]*/, '').replace('projectionMatrix*w', 'projectionMatrix*viewMatrix*w'); // for the mirror: also the houses that the new layer draws, and a camera of its own (the map's has the view inside its projection)
const FS = /* glsl */ `
#define vW vWpos
varying vec2 vU; varying float vTop; varying vec3 vN; varying vec3 vC; flat varying float vSeed; flat varying float vStyle; flat varying vec2 vH;
uniform sampler2D uWords; uniform vec2 uShare; flat varying vec4 vCrown; // uShare: how many homes and offices are lit at this hour
/* Midtown with Hudson Yards, and the old downtown: towers of glass have desks behind them there. The ones along the rivers, in Brooklyn and in Queens are homes, whose rooms are lit one by one and warm */
bool works(vec2 p){ float up=p.x*.485+p.y*.875, east=p.x*.875-p.y*.485; return (up>240.&&up<2950.&&east>-2300.&&east<-150.)||(p.x>-3100.&&p.x<-1850.&&p.y>-4350.&&p.y<-2550.); }
float box(float f,float a,float b,float w){ return smoothstep(a-w,a+w,f)-smoothstep(b-w,b+w,f); }
vec3 perturb(vec3 N, vec3 p, float h){ vec3 dx=dFdx(p), dy=dFdy(p), r1=cross(dy,N), r2=cross(N,dx); float d=dot(dx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*N-g); }
float ggx(vec3 N, vec3 V, vec3 L, float r){ vec3 H=normalize(V+L); float a=r*r, a2=a*a, nh=max(dot(N,H),0.), nl=max(dot(N,L),0.), nv=max(dot(N,V),.02), d=nh*nh*(a2-1.)+1., k=a*.5; return min(a2/(3.14159*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)),40.)*nl; }
// a room behind the glass: where the line of sight meets its walls, floor, ceiling or back. g: place in the window's cell in metres, d: ray (right, up, in); w: how light it is there
vec3 room(vec2 g, vec2 cell, vec3 d, float seed, out float w){
  float D=3.6+2.*fract(seed*7.3); vec3 p=vec3(g,0.), s=(vec3(d.x>0.?cell.x:0.,d.y>0.?cell.y:0.,D)-p)/(d+vec3(1e-4)*sign(d+1e-6)); float t=min(s.x,min(s.y,s.z)); vec3 h=p+d*t, c=mix(vec3(.62,.58,.5),mix(vec3(.5,.55,.58),vec3(.66,.5,.4),fract(seed*31.)),fract(seed*13.));
  float k=.55; if(t==s.y){ c=d.y>0.?vec3(.72):vec3(.3,.22,.15); k=d.y>0.?.5:.8; } if(t==s.z){ k=.5; vec2 q=floor(h.xy*vec2(1.1,1.4)+seed*9.); float f=hash2(q); if(h.y<1.5) c=mix(c,vec3(.12,.1,.09)+f*.25,step(.45,f)); }
  w=k*(1./(1.+h.z*h.z*.22))*smoothstep(0.,.25,min(min(h.x,cell.x-h.x)+.15,min(h.y,cell.y-h.y)+.15)); return c; }
#ifndef CHEAP
${GLSL_AFAR}${GLSL_TINT}
// Lit floors stand together, so a tower never fades to an even glow: blocks of rooms that stay about two pixels high at any distance, on average 1. f = pixel in cells
float clumps(vec2 id, float seed, vec2 f){ float l=log2(max(max(f.y*2.2,f.x*.55),1.)), s=exp2(floor(l)); vec2 q=id/vec2(4.,1.)/s; float a=nlh(floor(q)+vec2(seed*31.,s)+.5), b=nlh(floor(q*.5)+vec2(seed*31.,s*2.)+.5); a=mix(a,b,fract(l)); return a*a*a*a*4.2+.12; }
// The lamps of an office house for a pixel that may cover many windows: single ones close by, then groups of rooms, then whole floors as fine lines, at last the glow of the house. k = how far each step has taken over. x how bright, y tone
vec2 offices(vec2 id, float seed, float share, vec3 k, vec2 px, float flats){ float f=id.y+floor(seed*97.)*64.+.5, a=nlh(vec2(f,3.7)), h=nlh(vec2(f,9.1)), w=mix(3.+floor(h*6.),2.+floor(h*3.),flats), all=step(a,share*.28)*(1.-flats), g=nlh(vec2(floor((id.x+floor(a*31.))/w)+.5,f)), some=(1.-all)*step(g,share*(.55+.35*flats));
  float r=fract(g*193.7), bay=.55+.9*hash2(vec2(id.x*1.7+.3,f)), lv=(.18+1.75*r*r)*bay, line=(.45+.75*vno(vec2(id.x*.31+a*40.,7.)))*(.55+.8*fract(a*57.3)); /* every firm and every flat has its own brightness, no floor is one even bar */
  vec2 b=flats>.5?vec2(some*lv+(1.-some)*share*.04,fract(g*71.3)*.25):burns(id,seed,share)*vec2(.45+.8*bay*r,1.); // close by the same dice as in burns()
  float group=all*.80*line+some*.72*lv+(1.-all-some)*share*.05, fl=all*.80*line+(1.-all)*share*.32, t=nlh(vec2(seed*61.,7.)), whole=share*(.55-.09*share)*(.35+1.3*vno(vec2(id.y*.11,seed*91.)))*clumps(id,seed,px);
  return vec2(mix(mix(mix(b.x,group,k.x),fl,k.y),whole,k.z),mix(mix(b.y,fract(g*71.3)*mix(1.,.25,flats),k.x),t*t*mix(.95,.25,flats),.35*k.x+.6*max(k.y,k.z))); }
#endif
void main(){
  float st=vStyle, blank=0., shop=0.; if(st>=64.){blank=1.;st-=64.;} if(st>=32.){shop=1.;st-=32.;} st=floor(st+.5); if(blank>.5&&((st==3.&&vTop>60.&&vW.z>22.)||(vTop>130.&&vW.z>60.))) blank=0.; // a tower beside a lower house has windows above its roof
  vec3 V=uEyeW-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N; vec3 Ng=N; float night=uDark, px=dist*.0011;
#ifdef CHEAP
  // each map leaves out what a finer one shows, so the finest that holds the point is asked. The walls of the new houses do not stand where the old ones do to a hand's breadth: only what is 2.5 m away throws a shadow here
  float sh=dot(N,uSunV)>0.?1.:0.; if(sh>0.) for(int i=0;i<int(uCsmZ.z);i++){ vec4 c=uCsmS[i]; vec3 p=(uCsmR*vec4(vW+N*c.w*1.7+uSunV*2.5,1.)).xyz; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.95) continue; vec3 T=csmT(i); sh=texture(uCsm,vec3(T.xy+(q*.5+.5)*T.z,p.z*uCsmZ.x+uCsmO[i])); break; }
#else
  float sh=dot(N,uSunV)>0.?sunVis(vW,N):0.;
  if(sh>0.) sh*=afar(vW,vTop,fract(vSeed*.618)); // where no map of the shadows reaches
#endif
  vec3 alb=vC; { float l=dot(vC,vec3(.3,.59,.11)), cold=max(vC.g,vC.b)-vC.r; if(vTop>20.&&cold>l*.06) alb=mix(vec3(1.05,1.,.93)*l,vC,st==3.?.35:.12); if(st==3.) alb=blank>.5?mix(alb,vec3(.30,.29,.27),.6):alb*.55+.015; else if(vTop>30.) alb*=min(1.,(.40+.25*l)/max(l,.01)); } // no wall of New York is green or blue: that is the glass in it
#ifndef CHEAP
  if(st==3.&&blank<.5) alb=mix(alb,dot(alb,vec3(.3,.59,.11))*vec3(.60,.69,.75),uHi.x); // from above the frames between the panes are the thin cool ones of the map: warm and pale they made broad piers of them
#endif
  vec3 wc=alb; float own=hash2(vec2(vSeed*1.7,3.));
#ifdef CHEAP
  alb=mix(dot(vC,vec3(.3,.59,.11))*vec3(1.09,1.,.88),vC,.45); // the map's colours are redder than the houses are: mirrored on cars and wet ground, all of them together would tint a street
#endif
  vec3 emi=vec3(0.), dir, ind, E=volE(vW,Ng)+lampE(vW,Ng); float rough=.86, fu=0., fv=0., win=0., bump=0., fr=0., rv=0., door=0.; vec2 cell=vec2(2.,3.3), g=vec2(0.), id=vec2(0.), rel=vec2(0.); float hw=0., blind=0., office=0., glz=0., cl=1.-smoothstep(90.,150.,dist);
  if(N.z>.6||st>=14.){ float n=vno(vW.xy*.35+vSeed)*.5+vno(vW.xy*2.1)*.25; alb*=mix(1.,.72+.42*n,smoothstep(2500.,500.,dist)); if(st==15.) alb*=.86+.2*hash2(floor(vec2(vW.z*4.,dot(vW.xy,vec2(N.y,-N.x))*1.5))+vSeed); }
  else {
    float bay=2.,fh=3.3,x0=.26,x1=.74,y0=.26,y1=.78;
    if(st==2.){bay=2.5;fh=3.5;x0=.24;x1=.76;y0=.24;y1=.75;} else if(st==3.){bay=1.6;fh=3.9;x0=.035;x1=.965;y0=.24;y1=.97;office=1.;} else if(st==4.){bay=3.6;fh=2.9;x0=.17;x1=.83;y0=.3;y1=.8;} else if(st==5.){bay=3.;fh=3.8;x0=.02;x1=.98;y0=.34;y1=.86;office=1.;} else if(st==6.){bay=2.9;fh=2.8;x0=.32;x1=.68;y0=.32;y1=.8;} else if(st==7.){bay=4.2;fh=4.4;x0=.12;x1=.88;y0=.28;y1=.82;office=1.;} else if(st==8.){bay=4.7;fh=4.7;x0=.18;x1=.82;y0=.18;y1=.82;} else if(st==9.){bay=2.6;fh=3.7;x0=.24;x1=.76;y0=.2;y1=.84;office=1.;}
    if(st==3.&&!works(vW.xy)){ office=0.; fh=3.2; bay=2.4; } if(st==3.) y0=mix(y0,.08,uHi.x); // seen from above it is the glass of the map from floor to floor
    float len=max(vU.y,.01), nb=floor(len/bay+.25), z=max(vW.z,0.); if(st==3.||st==5.) nb=max(1.,floor(len/bay+.5)); glz=shop>.5&&z<4.3?1.:0.;
    if(glz>.5){ fh=4.3; nb=max(1.,floor(len/3.2+.5)); x0=.05; x1=.95; y0=.11; y1=.72; }
    cell=vec2(len/max(nb,1.),fh); float cu=vU.x/cell.x, cv=z/fh; fu=fwidth(cu)*.6; fv=fwidth(cv)*.6; id=vec2(floor(cu),floor(cv)); vec2 f=fract(vec2(cu,cv)); hw=hash2(id*vec2(1.7,3.1)+vec2(vSeed*1.37+vH.x*7.,vH.y*13.+floor(vU.y*3.+.005)));
    float far=smoothstep(.35,.95,max(fu,fv)); win=mix(box(f.x,x0,x1,min(fu,.3))*box(f.y,y0,y1,min(fv,.3)),(x1-x0)*(y1-y0),far); if(nb<1.||blank>.5||st==0.) win=0.; if((id.y+y1)*fh>vTop-.75&&st!=3.) win=0.; if(st==3.) win*=1.-smoothstep(vTop-.35,vTop-.3,z);
    g=f*cell; vec3 n0=normalize(vN), T=vec3(-n0.y,n0.x,0.); rel=vec2(-dot(V,T),-V.z)/max(abs(dot(V,N)),.12);
    if((st==1.||st==2.||st==6.)&&id.y==0.&&shop<.5&&nb>=2.&&id.x==floor(hash2(vec2(vSeed,floor(len*3.+.005)))*min(nb,3.))){ door=box(f.x,.3,.7,fu)*(1.-step(.68,f.y))*cl; win=0.; } // the way in
    if(win>0.&&cl>0.&&st!=3.){ // the glass lies back in the wall
      float dp=(st==1.||st==2.?.20:.14)*cl; vec2 q=g+rel*dp, lo=vec2(x0,y0)*cell, hi=vec2(x1,y1)*cell, m=min(q-lo,hi-q); float ed=min(m.x,m.y), aa=px+.002; rv=(1.-smoothstep(-aa,aa,ed))*cl; fr=(1.-smoothstep(.07-aa,.07+aa,ed))*(1.-rv)*cl; float mr=(y0+y1)*.5*fh; if(st==1.||st==2.||st==6.) fr=max(fr,box(q.y,mr-.028,mr+.028,aa)*(1.-rv)*cl); g=q; blind=step(.45,fract(hw*29.))*step(hi.y-(hi.y-lo.y)*(.12+.6*fract(hw*17.)),q.y)*(1.-glz)*cl; }
    // --- wall: courses of brick with real joints, stone and concrete
    float nk=1.-smoothstep(18.,60.,dist);
    if((st==1.||st==2.)&&blank<2.){ float br=vW.z/.0677, bk=1.-smoothstep(.22,.6,fwidth(br)); vec2 q=vec2(vU.x/.205+.5*mod(floor(br),2.),br), qi=floor(q), qf=fract(q); float hb=hash2(qi+vSeed), e=min(min(qf.x,1.-qf.x)*.205,min(qf.y,1.-qf.y)*.0677), mo=1.-smoothstep(.003,.007+px*.6,e);
      vec3 b1=alb*(.80+.34*hb)*mix(vec3(1.),vec3(1.12,.95,.85),step(.86,hash2(qi*1.7+3.))*.6); alb=mix(alb,mix(b1,vec3(.36,.34,.31)*(.7+.5*dot(alb,vec3(.4))),mo*.85),bk); alb*=.86+.22*vno(vec2(vU.x*.25+vSeed,z*.18))+.08*(vno(vec2(vU.x*3.,z*.7))-.5); bump+=(-mo*.004+vno(q*vec2(9.,4.))*.0012+hb*.0012)*bk*nk;
      vec2 lw=vec2(px)+.004; float lx=box(f.x*cell.x,x0*cell.x-.1,x1*cell.x+.1,lw.x), lin=lx*(box(f.y*fh,y1*fh,y1*fh+.26,lw.y)+box(f.y*fh,y0*fh-.13,y0*fh,lw.y))*step(1.,nb)*(1.-glz)*(1.-blank)*(1.-door); alb=mix(alb,mix(alb*1.2,vec3(.42,.39,.34),.6),lin*.9*(1.-far)); bump+=lin*.02*nk;
      float corn=smoothstep(vTop-1.05,vTop-.95,z)*(1.-smoothstep(vTop-.12,vTop,z)); alb=mix(alb,mod(vSeed,3.)<1.?vec3(.09,.075,.06):alb*1.2,corn*(st==1.?.75:.45)); }
    else { float n=vno(vec2(vU.x*.5+vSeed,z*.35));
#ifndef CHEAP
      if((st==9.||st==8.)&&win>0.){ vec3 sT=vec3(-n0.y,n0.x,0.); float po=st==9.?.26:.45, kx=min(po*abs(rel.x)/bay,.62), ks=min(po*abs(dot(uSunV,sT))/max(dot(uSunV,N),.08)/bay,1.); win*=1.-kx; sh*=1.-.75*ks*(1.-kx); } // piers: from the side they hide the windows, and they shade the wall between them
#endif
 alb*=.84+.22*n+.06*vno(vec2(vU.x*4.,z*.8)); bump+=vno(vec2(vU.x,z)*24.)*.001*nk; if(st==9.||st==8.) alb*=mix(1.,.62,box(f.x,x0,x1,min(fu,.3))*(1.-win)); if(st==6.) alb*=.9+.13*step(.18,fract(z*4.5)); rough=.75; }
    if(vTop>42.&&st!=3.&&st!=5.){ float k=(1.-smoothstep(11.,11.8,z))*.55+box(z,11.6,12.4,px+.1)*.35; alb=mix(alb,vec3(.40,.37,.32),k*.6); alb*=1.+.16*smoothstep(vTop-1.5,vTop-1.1,z)-.22*box(z,vTop-3.4,vTop-1.6,px+.2); } // a base of stone, a light coping and the shadow under it
    alb*=mix(.72,1.,smoothstep(0.,1.6,z+vno(vec2(vU.x*.8,1.))*.8)); // street dirt
  }
  if(bump!=0.) N=perturb(N,vW,bump);
  float nl=max(dot(N,uSunV),0.); vec3 sunc=uSunE*nl*sh*(1.-rv*.75), amb=E*mix(1.,.45,rv); dir=alb*sunc*.3183; ind=alb*amb*.3183;
#ifndef CHEAP
  dir+=uSunE*ggx(N,V,uSunV,rough)*.04*sh; { vec2 ab=envAB(max(dot(N,V),0.),rough); ind+=envL(vW,reflect(-V,N),rough)*(ab.x*.04+ab.y)*.7; }
#endif
  float refl=.02, gr=.86;
  if(door>0.){ vec2 d=vec2(g.x-.5*cell.x,max(vW.z,0.)); vec3 dc=mix(vec3(.09,.05,.03),mix(vec3(.05,.07,.06),vec3(.12,.02,.02),step(.7,fract(vSeed*.37))),step(.45,fract(vSeed*.71)))*(1.-.45*step(abs(abs(d.x)-.2),.012)*step(.25,d.y)); float pane=step(1.95,d.y); ind=mix(ind,mix(dc,vec3(.03),pane)*amb*.3183*.8,door); dir=mix(dir,dc*sunc*.3183*(1.-pane),door); emi+=night*vec3(1.,.7,.4)*.5*pane*door; }
  if(win>.001){
    vec3 tint=st==3.?mix(vec3(.55,.62,.63),wc*2.4,.6):vec3(.9,.95,.93); float hp=hash2(id*vec2(5.3,2.9)+vSeed*.77+vH*19.); vec3 T=vec3(-Ng.y,Ng.x,0.);
    vec2 w=(vec2(hp,fract(hp*57.))-.5)*(st==3.?.012:.03)+(g/cell-.5)*(st==3.?.010:.02)*(hw-.3); w*=1.-smoothstep(.5,1.4,max(fu,fv)); vec3 Gn=normalize(Ng+T*w.x+vec3(0.,0.,1.)*w.y); float nv=max(dot(Gn,V),0.), F=.08+.92*pow(1.-nv,5.); if(st==3.) F=max(F,.22+.5*pow(1.-nv,5.));
#ifndef CHEAP
    if(st==3.&&uHi.x>0.&&uUnder<.5){ F=mix(F,max(F,.32),uHi.x*(1.-.55*night)); gTw=tintOf(hash2(vec2(vSeed,4.4))); gTw=mix(mix(vec3(dot(gTw,vec3(.33))),gTw,.55)*vec3(.87,.865,.88),gTw,night); gAbove=uHi.x; tint=mix(tint,vec3(.714),uHi.x); } // as glassWall() in ../city/material.js has it for the measured towers: without it The Torch was glass on the map and dark piers here
#endif
    // no two panes hang quite true: the mirror image breaks from pane to pane
    float lit=step(1.-(office>.5?.35:.4),hp)*(1.-glz)+glz*step(.3,hw), rk=.12, share=min((.08+.42*own*own)*uShare.y,.9); vec3 rc=vec3(.5), warm=mix(vec3(1.,.6,.27),vec3(1.,.82,.58),fract(hw*7.)); vec3 ks=smoothstep(vec3(.35,3.,.45),vec3(1.,8.,1.3),vec3(fu,fu,fv)/.6);
#ifndef CHEAP
    if(office<.5){ float p=(.13+.24*own)*uShare.x; lit=mix(step(1.-p,hp),p*(.45+1.1*nlh(vec2(id.y+.5,vSeed+.5)))*mix(1.,clumps(id,fract(vSeed*.0137),vec2(fu,fv)),ks.z),max(ks.x,ks.z))*(1.-glz)+glz*step(.3,hw); }
    if(office>.5){ vec2 bn=offices(id,fract(vSeed*.0137),share,ks,vec2(fu,fv),st==3.?step(own,.45):0.);
#else
    if(office>.5){ vec2 bn=burns(id,fract(vSeed*.0137),share);
#endif
 lit=lit*glz+bn.x*(1.-glz); warm=mix(vec3(1.,.74,.43),vec3(.80,.92,1.),bn.y); } else if(fract(hw*13.)>.82) warm=mix(warm,vec3(.9,.95,1.),.5); vec3 day=E+sunc*.35, rf;
#ifdef CHEAP
    rf=volE(vW+vec3(0.,0.,40.),vec3(0.,0.,1.))*.12;
#else
    vec3 R=reflect(-V,Gn); R.z=abs(R.z)*sign(R.z+.001); rf=st==3.&&dist<1600.?mirrored(vW,R,Gn,vTop,night,barred(R,V,dist)):mirrorSky(vW,R);
    if(dist<240.&&glz<.5) rc=room(g,cell,normalize(vec3(rel,1.)),hw+fract(vSeed*.13),rk);
    else if(glz>.5&&dist<150.){ vec2 bp=vec2(vU.x,vW.z)+rel*2.6; float shelf=step(.12,fract(bp.y*1.6))*vno(vec2(bp.x*5.+vSeed,floor(bp.y*1.6)*7.)); rc=mix(vec3(.5,.42,.33),mix(vec3(.6,.25,.2),vec3(.25,.4,.5),hash2(floor(vec2(bp.x*3.,bp.y*1.6)))),.45)*(.25+.9*shelf); rc=mix(rc,vec3(.3,.27,.24),step(bp.y,.15)); rk=.5; } // goods on shelves
#endif
    { float t=max(0.,(dist-uHazeK.x)*uHazeK.y); lit*=min(exp(.5*(t*sqrt(t)+.35*t)),6.); } vec3 inside=rc*rk*(day*.30*tint+warm*lit*night*mix(1.,.8,office)*1.5); inside=mix(inside,vec3(.62,.58,.5)*(.8+.4*fract(hw*41.))*((E+sunc*.8)*.24+warm*lit*night*.35),blind);
    if(dist>=150.) inside=mix(inside,warm*lit*night*mix(.3+.6*fract(hw*3.),.6,max(ks.x,ks.z))*mix(1.,max(1.,uHi.y*1.3),uHi.x),smoothstep(150.,240.,dist));
    vec3 gi=inside*(1.-F)+rf*F*(st==3.?mix(vec3(1.),tint*1.4,.45):vec3(1.)), gd=uSunE*sh*ggx(Gn,V,uSunV,.06)*F*.6, fc=mix(vec3(.46,.45,.42),vec3(.03,.03,.033),step(.45,fract(vSeed*.173)));
    gi=mix(mix(gi,fc*amb*.3183,fr),alb*amb*.5*.3183,rv); gd=mix(mix(gd,fc*sunc*.6*.3183,fr),alb*sunc*.25*.3183,rv); ind=mix(ind,gi,win); dir=mix(dir,gd,win); refl=mix(refl,F*(1.-fr)*(1.-rv),win); gr=mix(gr,.05,win);
  }
  if(shop>.5&&vW.z<4.4&&vW.z>3.05&&N.z<.6&&st<14.){ // the sign over the shop
    float len=max(vU.y,.01), sb=max(1.,floor(len/5.5)), su=vU.x/len*sb, sf=fract(su), sw=fwidth(su), hs=hash2(vec2(floor(su),vSeed)), sg=box(sf,.04,.96,sw)*box(vW.z,3.15,4.1,.02+px); vec3 sign=.12+.5*vec3(hash2(vec2(hs,1.)),hash2(vec2(hs,2.)),hash2(vec2(hs,3.))); sign*=sign; float on=0.;
#ifndef CHEAP
    if(sg>0.&&dist<150.){ float sl=len/sb, k=max(1.,4.16/(sl*.9)); vec2 q=vec2((sf-.5)*sl*k/4.16+.5,(vW.z-3.625)*k/.52+.5); if(q.x>.004&&q.x<.996&&q.y>.03&&q.y<.97){ float n=floor(fract(hs*37.7)*32.); vec2 a=vec2(.5,.0625), t=(vec2(mod(n,2.),floor(n*.5))+vec2(q.x,1.-q.y))*a, m=vec2(k/4.16,-k/.52)*a; on=textureGrad(uWords,t,vec2(dFdx(vU.x),dFdx(vW.z))*m,vec2(dFdy(vU.x),dFdy(vW.z))*m).r*cl; } }
#endif
    sign=mix(sign,vec3(.88,.85,.76),on); ind=mix(ind,sign*E*.3183,sg); dir=mix(dir,sign*uSunE*max(dot(Ng,uSunV),0.)*sh*.3183,sg); emi=mix(emi,sign*night*.8,sg); refl=mix(refl,.04,sg); gr=mix(gr,.5,sg); }
#ifndef CHEAP
  if(night>.01){ float z=vW.z, h=hash2(vec2(vSeed*3.1,9.)), up=smoothstep(vCrown.a,vCrown.a+max(2.,px),z); // lit crowns, white bands along the roof of some other towers, and red lamps on the corners of the highest
    if(up>0.) emi+=night*vCrown.rgb*(N.z>.6?.25:.42+.5*exp(-fract((z-vCrown.a)/16.)*2.2))*(.45+dot(vC,vec3(.6)))*up*(1.-.7*win);
    else if(vTop>105.&&h>.74&&N.z<.6&&st<14.) emi+=night*mix(vec3(1.,.80,.55),vec3(.72,.86,1.),step(.87,h))*.42*bx(z,vTop-3.2,vTop-.6,max(px,.3));
    if(vTop>118.&&N.z<.6&&st<14.&&vU.y>12.&&hash2(vec2(vSeed,17.))<.75*smoothstep(90.,260.,vTop)){ float r=max(1.,px*1.05), e=min(vU.x,vU.y-vU.x); emi+=night*vec3(1.,.035,.02)*(1.2+.9*sin(uTime*2.1+vSeed))*step(vTop-r,z)*step(e,r); } }
  { float t=max(0.,(dist-uHazeK.x)*uHazeK.y); emi*=min(exp(.5*(t*sqrt(t)+.35*t)),6.); } // what gives light comes through haze about twice as well as what is only lit: here is added what the haze pass will take away later
#endif
  vec3 col=dir+ind+emi, lu=vec3(.3,.6,.1); gl_FragColor=vec4(col,clamp(dot(ind,lu)/max(dot(col,lu),1e-4),0.,1.));
#ifdef TWO
  gB=vec4(octN(N),gr,refl);
#endif
}`;
/** Materials for buildings.walk(): list = in the picture, castList = in the shadow maps, cheap = in the mirror. Lists, because only some cells of a tile are drawn. */
export function cityLooks(city, low) {
  const U = { ...W, ...CUT, ...SKY, ...CROWN, ...HOURS, uWords: city.uniforms.uWords }, side = THREE.DoubleSide, defines = low ? { OUT2_OFF: 1 } : {};
  const solid = new THREE.ShaderMaterial({ name: 'old city', uniforms: U, defines, vertexShader: VS, fragmentShader: OUT2 + HEAD + GLSL_MIRROR + FS, side });
  const cheap = new THREE.ShaderMaterial({ name: 'old city, mirror', uniforms: U, defines: { CHEAP: 1, OUT2_OFF: 1 }, vertexShader: WHOLE, fragmentShader: HEAD + FS, side });
  const cast = new THREE.ShaderMaterial({ name: 'old city, shadow', uniforms: CUT, vertexShader: BUILD_VS, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
  return { list: [solid], castList: [cast], cheap, dispose() { for (const m of [solid, cheap, cast]) m.dispose(); } };
}
