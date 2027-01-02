// How raised roads and tunnels look: asphalt with its lines, concrete that has seen fifty winters, painted steel, tiles, lamps. Two programs: one under the sky, with all the light of the street; one for the tubes, which know nothing but their own lamps and the bright mouth.
import * as THREE from 'three';
import { W, HEAD, OUT2, once } from '../shade.js';
import { MAT, GLSL_MAT } from '../mat/index.js';
import { SHEET, guide as guideAt, post as postAt, onSheet } from './shape.js'; import { guide as paintGuide, small as paintSmall, blank, TAB } from './paint.js'; import { shelf } from './guide.js'; import bold from '@fontsource/overpass/files/overpass-latin-700-normal.woff2?url';
import { LAWN } from '../ground/glsl.js';
import { SEASON } from '../ground/season.js';

export const BOXES = 8; // so many cars and people near the player throw shade and light in a tube
const VS = /* glsl */ `invariant gl_Position; attribute vec4 kind; attribute vec4 ext; varying vec3 vWpos, vN; varying vec2 vU; varying vec4 vX; flat varying vec4 vK;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vWpos=w.xyz; vN=normal; vU=uv; vX=ext; vK=kind; /*hill:base w.xy*/gl_Position=projectionMatrix*viewMatrix*w; }`;
const COMMON = /* glsl */ `varying vec3 vN; varying vec2 vU; varying vec4 vX; flat varying vec4 vK; uniform sampler2D uSign; uniform float uLow;
// the last three: concrete, a parapet, a wall, a floor. Old concrete in a city throws back a fifth to a third of the light; with more a wall in the winter sun burnt out to cream beside its own shade
vec3 tint(float a){ return a<.5?vec3(.265,.275,.300):a<1.5?vec3(.135,.175,.155):a<2.5?vec3(.165,.200,.180):a<3.5?vec3(.150,.185,.170):a<4.5?vec3(.200,.215,.205):a<5.5?vec3(.115,.070,.050):a<6.5?vec3(.270,.263,.252):a<7.5?vec3(.195,.190,.182):a<8.5?vec3(.190,.185,.177):vec3(.58,.42,.04); }
float bnd(float x,float a,float b,float f){ return clamp((min(x,b)-max(x-f,a))/f,0.,1.); }
// a stripe of width w round 0, as wide as the pixel allows
float bar(float d,float w){ float f=max(fwidth(d),1e-4); return clamp((w*.5-abs(d))/f+.5,0.,1.)*min(1.,w/f); }
vec3 sgnTex(vec2 u){ vec4 c=texture2D(uSign,u); return c.rgb; }
/** Where tyres and mirrors have grazed a wall: fine lines, long, and only in some places. */
float scrape(vec2 u, float k){ float f=clamp(1.6-fwidth(u.y)*40.,0.,1.), a=smoothstep(.50,.72,m_vno(vec2(u.x*.11,u.y*2.1),k)), l=smoothstep(.52,.86,m_vno(vec2(u.x*.45,u.y*46.),k+1.))*.6+smoothstep(.60,.9,m_vno(vec2(u.x*1.3,u.y*97.),k+2.))*.4; return a*mix(.30,l,f); }
/** The roadway: p = metres along and to the left. x: colour, n: relief in the frame of the road, r: roughness. deck 1: slabs on girders with joints, 3: in a tube. */
void roadway(vec2 p, float w, float lanes, float deck, float flags, out vec3 c, out vec3 n, out float r){
  vec2 q=vWpos.xy*.5, dx=dFdx(q), dy=dFdy(q); vec4 a,m; m_free(q,dx,dy,9.,3.,a,m); vec2 fw=fwidth(p); float big=m_vno(p*vec2(.045,.35),4.), mid=m_vno(p*vec2(.4,1.7),5.), fin=m_vno(p*vec2(2.1,6.3),6.);
  vec3 g=vec3(1.); m_fine(q,dx,dy,9.,3.7,max(fw.x,fw.y),.8,g,m); c=mix(vec3(.058,.058,.059),vec3(.092,.091,.090),big*.7+mid*.3)*a.rgb*g; r=m.z; n=vec3(m.xy*clamp(1.25-max(fw.x,fw.y)*7.,0.,1.),1.);
  float lw=(w-.7)/max(lanes,1.), x=(p.y+w*.5-.35)/lw, in_=fract(x), e=abs(p.y);
  float tr=exp(-pow((abs(in_-.5)*lw-.82)/.30,2.)); c*=1.-.17*tr*(.6+.8*mid); float oil=exp(-pow((in_-.5)*lw/.34,2.)); c*=1.-.24*oil*smoothstep(.25,.75,fin*.5+big*.5); r=mix(r,.62,oil*.35+tr*.12); // the tyres polish two bands, what drips stays between them
  // patches and sealed cracks
  vec2 pc=floor(vec2(p.x/9.3,x)); float ph=m_hsh(pc,41.); if(ph>.86&&lanes>.5){ vec2 f=vec2(fract(p.x/9.3)*9.3-1.5,in_*lw-.35); float k=bnd(f.x,0.,2.5+ph*4.,.06)*bnd(f.y,0.,lw-.7,.06); c=mix(c,vec3(.060,.060,.062)*(.8+.4*mid),k*.85); }
  if(uLow<.5&&deck<2.5){ // cracks: a joint of the paving machine along the lane, now and then one straight across, both sealed with a band of tar
    float jl=abs((in_-(ph>.5?.02:.98))*lw+(m_vno(vec2(p.x*.5,x),61.)-.5)*.10), on=smoothstep(.52,.60,m_vno(vec2(p.x*.045,floor(x)),63.)); float cx=floor(p.x/7.7), hx=m_hsh(vec2(cx,3.),64.), jx=abs(p.x-(cx+hx)*7.7+(m_vno(vec2(p.y*.8,cx),65.)-.5)*.35)+step(hx,.62)*9.; float tw=.022+.02*m_vno(p*vec2(1.7),66.); float k=max((1.-smoothstep(tw,tw+.008+fw.y,jl))*on,1.-smoothstep(tw,tw+.008+fw.x,jx))*clamp(.05/max(max(fw.x,fw.y),.01),0.,1.); c=mix(c,vec3(.040,.040,.042),k*.8); r=mix(r,.58,k*.7); }
  if(deck>.5&&deck<2.5){ float per=deck<1.5?19.2:9.1, j=abs(fract(p.x/per+.5)-.5)*per, k=clamp((deck<1.5?.07:.022)/max(fw.x,.02),0.,1.)*(1.-smoothstep(deck<1.5?.06:.012,(deck<1.5?.075:.02)+fw.x,j)); c=mix(c,deck<1.5?vec3(.032,.030,.029):vec3(.05),k); if(deck<1.5){ float st=1.-smoothstep(.02,.05,abs(j-.115)); c=mix(c,vec3(.20,.19,.18),st*.6*clamp(.05/max(fw.x,.02),0.,1.)); r=mix(r,.45,st*.6); } c*=1.-.18*exp(-j*1.6); }
  // paint: worn by the tyres that cross it, dirty at the edges
  float wear=smoothstep(.20,.62,m_vno(p*vec2(1.1,9.),71.)*.55+m_vno(p*vec2(7.,23.),72.)*.45+.10), paint=0.; vec3 pc3=vec3(.62,.62,.60); bool one=mod(flags,2.)>.5, tube=mod(floor(flags/32.),2.)>.5; float le=w*.5-.28;
  if(lanes>.5){ float li=floor(x+.5); float d=(x-li)*lw; if(li>.5&&li<lanes-.5){ float on=tube?bar(d-.13,.11)+bar(d+.13,.11):!one&&abs(li-lanes*.5)<.6?bar(d-.13,.12)+bar(d+.13,.12):bar(d,.13)*mix(bnd(mod(p.x,12.19),0.,3.05,max(fw.x,.05)),.25,smoothstep(3.,9.,fw.x)); if(!one&&abs(li-lanes*.5)<.6) pc3=vec3(.60,.41,.07); paint=on; }
    bool openL=mod(floor(flags/8.),2.)>.5, openR=mod(floor(flags/16.),2.)>.5; if(!openL){ float k=bar(p.y-le,.13); if(k>0.){ paint=max(paint,k); if(one) pc3=vec3(.60,.41,.07); } } if(!openR){ float k=bar(p.y+le,.13); if(k>0.){ paint=max(paint,k); pc3=vec3(.62,.62,.60); } } }
  if(flags>63.5&&p.y>=0.){ float u=p.x+(flags>127.5?-p.y:p.y); paint=max(bar(p.y-.14,.20),bar((fract(u/4.2)-.5)*4.2*.7071,.45)*smoothstep(.34,.40,p.y)); pc3=vec3(.62,.62,.60); } // the wedge beside a ramp: a white line along both roads, chevrons between them
  c=mix(c,pc3*(.72+.4*a.g),paint*wear*.92); r=mix(r,.55,paint*wear*.8); float gut=smoothstep(w*.5-.9,w*.5+.05,e); c=mix(c,vec3(.085,.074,.060),gut*(.35+.5*fin)); }
`;
const OPEN = /* glsl */ `${COMMON}
${LAWN}
void main(){
  int k=int(vK.x+.5); vec3 N=normalize(vN), T=vec3(cos(vX.z),sin(vX.z),0.), B; vec3 c=vec3(.3), n=vec3(0.,0.,1.); float r=.8, m=0., ao=1., glow=0., px=length(fwidth(vU));
  if(abs(N.z)>.7) B=cross(N,T); else { T=normalize(cross(vec3(0.,0.,1.),N)); B=cross(N,T); }
  if(k==0){ roadway(vU,vX.x,vK.y,vK.z,vK.w,c,n,r); T=vec3(cos(vX.z),sin(vX.z),0.); B=cross(N,T); vec3 n2=vec3(n.xy,0.); n=normalize(n2.x*vec3(1.,0.,0.)-n2.y*vec3(0.,1.,0.)+N); float wet=uWet*(.75+.25*m_vno(vWpos.xy*.5,9.)); c*=1.-.42*wet; r=mix(r,.16,wet*.85); float sn=uSnow*(.45+.55*smoothstep(.3,.6,m_vno(vU*vec2(.3,1.4),12.))); c=mix(c,vec3(.80,.83,.88),sn*.8); r=mix(r,.85,sn); lit(c,mix(n,N,wet*.7),r,0.,1.,0.); return; }
  if(k==1){ // concrete: boards and pours, dark runs below every joint, tyre marks on the barrier
    vec3 col=tint(vK.y); float pour=vK.z>2.5?3.05:6.1; Surf s=stoneWall(vU,6.,col,col*.45,vec2(pour,vK.z>2.5?40.:60.),.018,.06,1.,1.,.5,vK.y*7.+1.); c=s.c; n=s.n; r=s.r; ao*=s.ao;
    float run=m_vno(vec2(vU.x*2.3,vU.y*.22),21.)*.6+m_vno(vec2(vU.x*9.,vU.y*.5),22.)*.4; c*=1.-.38*smoothstep(.45,.85,run); c=mix(c,vec3(.17,.105,.060),smoothstep(.80,.93,m_vno(vec2(vU.x*1.3,vU.y*.18),23.))*.55);
    if(vK.z>.5&&vK.z<1.5){ float sc=scrape(vU,24.)*bnd(vU.y,.12,.62,.1); c*=1.-.5*sc; c=mix(c,vec3(.05,.045,.04),smoothstep(.16,.0,vU.y)*.6); }
    if(vK.z>2.5&&vK.z<8.5){ float h=mod(vU.x,6.1)-3.05; float hole=bar(length(vec2(h,vU.y-1.1)),.12); c=mix(c,vec3(.02),hole); c*=1.-.35*bar(h,.3)*smoothstep(1.1,.2,vU.y); }
    c=mix(c,vec3(.06,.055,.048),smoothstep(.5,0.,vWpos.z)*step(-.5,vWpos.z)*.4*(1.-abs(N.z))); }
  else if(k==2){ vec3 col=tint(vK.y); Surf s=plain(vU,13.,col,1.,.62); c=s.c; n=s.n; r=s.r; m=0.;
    if(vK.z>.5&&vK.z<1.5&&px<.12){ float x=abs(fract(vU.x/1.52)-.5)*1.52; float rib=1.-smoothstep(.02,.02+max(px,.01),x); n.x+=sign(fract(vU.x/1.52)-.5)*(1.-smoothstep(.0,.05,abs(x-.03)))*.7; c*=1.-.25*(1.-smoothstep(.03,.12,x))+.12*rib; }
    if(px<.02){ vec2 g=vec2(fract(vU.x/.152)-.5,abs(vU.y-.09)/.152); float d=length(vec2(g.x,fract(g.y)-.5))*.152; if(vK.z<.5||vK.z>1.5){ d=length(vec2(fract(vU.x/.152)-.5,fract(vU.y/.152)-.5))*.152; } float rv=1.-smoothstep(.012,.016,d); n.xy+=normalize(g+1e-3)*rv*.35; c*=1.+.12*rv; }
    float ru=smoothstep(.55,.88,m_vno(vec2(vU.x*.8,vU.y*1.4),31.)*.6+m_rag(vU*vec2(3.,2.),32.)*.4); c=mix(c,vec3(.120,.052,.026)*(.6+.8*m_vno(vU*11.,33.)),ru*.85); r=mix(r,.92,ru); c*=.78+.3*m_vno(vU*vec2(.3,1.1),34.); }
  else if(k==6){ // the underside: slabs on steel forms, stained along the girders; farther away the girders are only painted
    vec3 col=vec3(.21,.200,.185); if(vK.z>1.5){ float g=abs(fract(vU.y/2.5)-.5)*2.; col=mix(tint(vK.y)*.8,col*.55,smoothstep(.16,.20,1.-g)); } else { float rib=abs(fract(vU.x/.61)-.5)*2.; col*=mix(1.,.72+.42*smoothstep(.2,.8,rib),clamp(1.2-fwidth(vU.x)/.3,0.,1.)); }
    float st=m_vno(vU*vec2(.25,.6),42.)*.6+m_vno(vU*vec2(1.4,2.2),43.)*.4; c=col*(.62+.62*st); c=mix(c,vec3(.14,.085,.05),smoothstep(.72,.86,m_vno(vU*vec2(.5,.9),44.))*.6); c=mix(c,vec3(.50,.49,.46),smoothstep(.80,.90,m_vno(vU*vec2(.9,1.5),45.))*.5); r=.93; }
  else if(k==8&&vK.y>3.5){ // earth and grass behind a wall, in the tone of the lawns of the season, and flags where the ground is paved
    vec2 q=vWpos.xy; float a=m_vno(q*.35,41.), b=m_vno(q*2.3,42.), d=m_vno(q*19.,43.), fd=clamp(1.2-px*14.,0.,1.), bald=smoothstep(.55,.78,a*.6+b*.4); d=mix(.5,d,fd); vec3 gr=lawnTint(vec4(m_vno(q*.21,44.),m_vno(q*.5,45.),m_vno(q*.13,46.),b),smoothstep(.4,.7,a)*.6,uLawn.w)*(.72+.56*d), er=mix(vec3(.090,.068,.046),vec3(.150,.120,.085),d); c=mix(gr,er,bald)*(.75+.5*d); n=normalize(vec3((d-.5)*.5*fd,(b-.5)*.3,1.)); r=.92; ao=.8+.2*d;
    float pv=step(.5,vX.x+(b-.5)*.25+(d-.5)*.12); if(pv>.5){ vec2 f=vU/1.524, i=floor(f), e=abs(fract(f)-.5); float h=m_hsh(i,47.), jt=1.-smoothstep(.004,.008+px*1.2,(.5-max(e.x,e.y))*1.524); c=mix(vec3(.248,.239,.222),vec3(.205,.197,.182),h)*(.86+.18*a+.10*d); c=mix(c,vec3(.055,.048,.040),jt*.8*clamp(1.3-px*9.,0.,1.)); n=vec3(0.,0.,1.); r=.9; ao=1.; } }
  else if(k==8&&vK.y>2.5){ // living rock: grey schist in thin layers, stood on edge, lichen where it lies open, earth in the seams
    vec3 q=vWpos+vec3(0.,0.,m_vno(vWpos.xy*.21,31.)*2.), P3=q+vec3(m_vno(q.xy*.5,32.),m_vno(q.yz*.5,33.),0.)*.7; float u=dot(P3.xy,vec2(.4976,.8674)), v=dot(P3.xy,vec2(-.8674,.4976))+P3.z*.9, l1=m_vno(vec2(u*.33,v*2.7),34.), l2=m_vno(vec2(u*1.5,v*12.),35.), sp=m_vno(q.xy*5.3+q.z*4.,36.), fd=clamp(1.3-px*9.,0.,1.);
    vec2 fc=abs(N.z)>.6?vWpos.xy:vec2(dot(vWpos.xy,vec2(-N.y,N.x)/max(length(N.xy),.01)),vWpos.z), dx=dFdx(fc), dy=dFdy(fc); vec4 a,m1; m_free(fc*.6,dx*.6,dy*.6,5.,37.,a,m1); c=mix(vec3(.052,.050,.050),vec3(.135,.127,.116),l1*.55+mix(.5,l2,fd)*.45)*(.55+.85*a.g); float rw=floor(v*.8), bu=u*.42+m_hsh(vec2(rw,7.),41.)*3.; vec2 bk=vec2(floor(bu),rw), bf=vec2(bu-bk.x,v*.8-rw), be=min(bf,1.-bf)/vec2(.42,.8); float b1=m_hsh(bk,42.), b2=m_hsh(bk,43.), jn=1.-smoothstep(.02,.09+px*.6,min(be.x,be.y)); /* it breaks in blocks: each leans its own way and has its own tone, dark in the joints */ c*=(.68+.62*b1)*(1.-.55*jn*clamp(1.4-px*4.,0.,1.)); float crk=1.-smoothstep(.02,.07+px,abs(fract(v*.72+m_vno(vec2(u*.6,floor(v)),38.)*.4)-.5)*.9); c*=1.-.6*crk*fd;
    c=mix(c,vec3(.165,.165,.130)*(.7+.6*a.g),smoothstep(.64,.86,m_vno(q.xy*1.1+q.z,39.)*.7+sp*.3)*.4); c=mix(c,vec3(.060,.070,.030)*(.6+.9*sp),smoothstep(.62,.9,N.z)*smoothstep(.35,.7,m_vno(q.xy*.7,40.))*.8); n=normalize(vec3(m1.xy*fd*1.1+vec2(l2-.5,l1-.5)*.35*fd+(vec2(b1,b2)-.5)*.75,1.)); r=.84; ao=.72+.28*smoothstep(.0,.5,l1); }
  else if(k==8){ vec3 col=vK.y>1.5?vec3(.40,.375,.335):vK.y>.5?vec3(.35,.325,.285):vec3(.245,.235,.215); Surf s=stoneWall(vU,5.,col,col*.4,vec2(1.16,.58),vK.y>1.5?0.:.016,.12,1.1,1.,.6,5.); c=s.c; n=s.n; r=s.r; ao=s.ao; float run=m_vno(vec2(vU.x*1.7,vU.y*.2),51.); c*=1.-(vK.z>8.5?.12:.4)*smoothstep(.5,.9,run); }
  else if(k==9){ c=vec3(.38,.385,.39)*(.75+.4*m_vno(vU*vec2(3.,9.),52.)); r=.48; m=.75; }
  else if(k==5){ c=vec3(.7); glow=vK.w>.5?1.9:4.5*uDark+.25; r=.4; }
  else if(k==7){ c=sgnTex(vU); r=.35; float d=distance(vWpos,uEyeW); glow=uDark*(vK.y>1.5?.07+.5*exp(-d/38.):vK.y>.5?.30+.22*exp(-d/70.):.45); /* lamps under the boards; the small ones throw back the headlights */ }
  if(vK.w>.5&&k!=0&&k!=5) ao*=k==6?.55:.72;
  vec3 wn=normalize(T*n.x+B*n.y+N*n.z); float up=max(wn.z,0.), wet=uWet*.6*step(vK.w,.5); c*=1.-.35*wet; r=mix(r,r*.5,wet); float sn=uSnow*smoothstep(.5,.8,wn.z)*step(vK.w,.5); if(vK.z>8.5&&(k==1||k==8)) sn=uSnow*(1.-smoothstep(.055,.085,vU.y-uSnow*.025*m_vno(vU*vec2(2.3,0.),53.))); /* steps: it lies in the corner of the riser and hangs over the nose */ c=mix(c,vec3(.82,.85,.9),sn); lit(c,wn,r,m,ao,glow); }`;
/** The tubes. Two rows of lamps run along the edges of the ceiling; what they give to a place follows from where it lies in the cross-section, so that a mile of tunnel costs no light at all. */
const DEEP = /* glsl */ `precision highp float;
#define LAMPH .72
 varying vec3 vWpos; uniform vec3 uEyeW, uSunE; uniform vec4 uOpen[3], uCarA, uCarB, uRow; uniform float uDark, uWet, uTime, uPower; uniform vec4 uBoxA[BOXES], uBoxB[BOXES];
vec2 octN(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return n.xy*.5+.5; }
${GLSL_MAT}${COMMON}
void main(){
  int k=int(vK.x+.5); vec3 N=normalize(vN), T=vec3(cos(vX.z),sin(vX.z),0.), L=vec3(-T.y,T.x,0.), c=vec3(.4), n=vec3(0.,0.,1.), A=T, B; float r=.5, glow=0., f0=.04, w=vX.x, H=vX.y, sty=vK.z, s=vU.x, px=length(fwidth(vU)), shut=1., nl=dot(N,L), o, h; vec3 gl=vec3(1.);
  if(abs(N.z)>.7||abs(dot(N,T))>.7){ o=k==0||k==4?vU.y:sign(nl+1e-4)*w*.5; h=k==0?0.:k==4?H:.92; } else { o=-sign(nl)*w*.5; h=vU.y; } B=abs(N.z)>.7?cross(N,A):vec3(0.,0.,1.); if(abs(N.z)<=.7) A=cross(B,N);
  bool big=sty>.5&&sty<4.5; float dirt=0.;
  if(k==0){ roadway(vU,w,vK.y,3.,vK.w,c,n,r); c*=.92; n=normalize(vec3(n.xy*.8,1.)); A=vec3(1.,0.,0.); B=vec3(0.,-1.,0.); float d=m_vno(vU*vec2(.11,.6),81.)*smoothstep(90.,10.,vX.w); r=mix(r,.13,d*uWet*.9+smoothstep(.35,.85,m_vno(vU*vec2(.035,1.3),82.))*.20); shut=1.-.45*smoothstep(w*.5-.5,w*.5,abs(vU.y)); }
  else if(k==3){ // glazed tiles, 4 1/4 inches; the band of colour below the lamps is what everybody remembers of these tunnels
    float sz=sty>4.5||sty<.5?.152:.108; vec2 g=vU/sz, id=floor(g), f=(fract(g)-.5)*sz, fw=fwidth(vU); vec4 q=m_hs4(id,5.); vec3 white=sty<1.5?vec3(.67,.655,.60):sty<2.5?vec3(.69,.685,.645):sty<3.5?vec3(.70,.69,.66):vec3(.66,.66,.625), col=white, deep=sty<1.5?vec3(.055,.135,.270):sty<2.5?vec3(.095,.200,.170):sty<3.5?vec3(.080,.150,.300):vec3(.440,.245,.050);
    float yb=H-.86; if(big){ float b1=bnd(vU.y,yb,yb+.216,fw.y), b2=bnd(vU.y,yb-.216,yb-.108,fw.y)+bnd(vU.y,yb+.324,yb+.432,fw.y); col=mix(col,deep,clamp(b1+b2*(sty>2.5?1.:0.),0.,1.)); if(sty>3.5) col=mix(col,vec3(.05,.11,.24),clamp(b2,0.,1.)); }
    if(sty<.5||sty>5.5){ col=sty<.5?vec3(.40,.385,.355):vec3(.52,.50,.45); } if(sty>4.5&&sty<5.5) col=vec3(.62,.60,.54);
    col*=1.+(q.x-.5)*.10*clamp(1.4-px/sz,0.,1.); if(q.y>.988) col*=.62; float jt=max(1.-smoothstep(.0016,.0030+fw.x*.8,sz*.5-abs(f.x)),1.-smoothstep(.0016,.0030+fw.y*.8,sz*.5-abs(f.y)))*clamp(.004/max(px,1e-4)*2.2,0.,1.); c=mix(col,vec3(.17,.155,.135),jt*.75); r=mix(.16,.75,jt); n.xy=(q.zw-.5)*.035*clamp(1.5-px/sz*.6,0.,1.);
    // fifty years of exhaust: grey from below, clean where the brushes of the washing truck reach, runs under the joints of the lining
    dirt=smoothstep(1.7,.25,vU.y)*.55+.30*m_vno(vec2(s*.06,vU.y*.9),83.)+smoothstep(.55,.85,m_vno(vec2(s*1.9,vU.y*.16),84.))*.45; float seam=abs(fract(s/6.1)-.5)*6.1; dirt+=smoothstep(.25,.0,seam)*.35*m_vno(vec2(s*3.,vU.y*.4),85.); c=mix(c,vec3(.115,.098,.076),clamp(dirt,0.,.8)*.62); r=mix(r,.55,clamp(dirt,0.,1.)*.7); c*=1.-.65*(1.-smoothstep(.008,.014+fw.x,seam));
    shut=1.-.35*smoothstep(H-.75,H-.32,vU.y)*0.; }
  else if(k==4){ vec2 g=vec2(s/(big?1.22:3.05),vU.y/(big?1.10:3.05)), f=abs(fract(g)-.5); float j=max(1.-smoothstep(.004,.008+fwidth(g.x),.5-f.x),1.-smoothstep(.004,.008+fwidth(g.y),.5-f.y))*clamp(1.3-px*3.,0.,1.); c=(big?vec3(.60,.59,.555):vec3(.33,.32,.30))*(1.+(m_hsh(floor(g),6.)-.5)*.08); c=mix(c,vec3(.10),j*.6); float soot=m_vno(vec2(s*.05,vU.y*.55),86.)*.6+m_vno(vec2(s*.9,vU.y*3.1),87.)*.4; c*=.70+.34*soot; vec2 e3=(.5-f)*(big?vec2(1.22,1.10):vec2(3.05)); c=mix(c,vec3(.16,.135,.105),(exp(-e3.x*14.)+exp(-e3.y*9.))*.34*soot*clamp(1.4-px*2.,0.,1.)); r=big?.38:.85; }
  else if(k==10){ c=mix(vec3(.30,.285,.26),vec3(.21,.195,.175),m_vno(vU*vec2(.5,3.),88.)); if(abs(N.z)<.7){ if(big){ float p=mod(s,4.57); float slot=bnd(p,.3,1.22,.02)*bnd(vU.y,.09,.21,.02); c=mix(c,vec3(.012),slot); float fr=bnd(p,.24,1.28,.02)*bnd(vU.y,.05,.25,.02)-slot; c=mix(c,vec3(.24,.22,.19),max(fr,0.)*.7); } c*=1.-.45*smoothstep(.35,0.,vU.y); float sc=scrape(vec2(s,vU.y),89.)*bnd(vU.y,.1,.6,.1); c*=1.-.5*sc; } else c*=.75+.3*m_vno(vU*vec2(2.,7.),90.); r=.8; }
  else if(k==1){ vec3 col=tint(vK.y); Surf q=stoneWall(vU,6.,col,col*.45,vec2(6.1,60.),.018,.06,1.,1.,.6,3.); c=q.c*.8; n=q.n; r=q.r; }
  else if(k==9){ c=vK.y>.5?vec3(.05,.052,.055):vec3(.33,.335,.34)*(.7+.4*m_vno(vU*vec2(3.,9.),52.)); r=.42; f0=.35; }
  else if(k==5){ glow=1.; c=vec3(1.); float dead=m_hsh(vec2(floor(s/uRow.x+.01),sign(o)),13.); }
  else if(k==7){ c=sgnTex(vU); r=.4; glow=.05; }
  else if(k==11){ vec2 p=vU/.4*1.; vec2 q=vec2(fract(p.x+.0),(vU.y-(H-.5))/.4); q=vec2((vU.x-floor(vU.x/.4+.5)*.4)/.4,q.y-.5); vec2 g=abs(fract(q*22.)-.5); float dot_=smoothstep(.42,.28,length(g)), sh=max(step(abs(q.x),.055)*step(-.30,q.y)*step(q.y,.34),step(abs(abs(q.x)-(q.y+.34)*.85),.075)*step(-.36,q.y)*step(q.y,.02)); float far=clamp(fwidth(q.x)*9.,0.,1.); c=vec3(.01); gl_FragColor=vec4(mix(c,vec3(.04,1.,.30)*uPower*9.*mix(dot_,.4,far),sh),0.); gB=vec4(octN(N),.6,.04); return; }
  vec3 wn=normalize(A*n.x+B*n.y+N*n.z), V=normalize(uEyeW-vWpos); float a=big?uRow.z*.5+w*.5:w*.5-1., hl=H-(big?.17:.13), E=0., no=dot(wn,L), nh=wn.z, ns=dot(wn,T);
  float ph=fract(s/uRow.x)-.5, duty=uRow.y/uRow.x; for(int i=0;i<2;i++){ float oo=i==0?a-.2:-a+.2, dO=oo-o, dH=hl-h; float d2=dO*dO+dH*dH+.03, d=sqrt(d2), cs=max((no*dO+nh*dH)/d,0.)*.92+.06; float wob=mix(smoothstep(duty*.5+d*.45,duty*.5-d*.45,abs(ph))/max(duty,.2),1.,clamp(d*.55,0.,1.)); E+=cs/d*wob; }
  E=(E*.70+.20)*shut*(k==0?1.:mix(.78,1.,smoothstep(.0,2.2,h))); vec3 lampC=sty>.5&&sty<4.5?vec3(1.,.965,.90):vec3(1.,.80,.52), I=lampC*E*uPower;
  // daylight at the mouth: it comes level along the tube, and dies away within some widths of it
  float md=vX.w, out_=-sign(dFdx(vX.w)*dFdx(vU.x)+dFdy(vX.w)*dFdy(vU.x)); vec4 bb=vec4(0.,0.,.25,1.); vec3 day=max(vec3(dot(uOpen[0].yzwx,bb),dot(uOpen[1].yzwx,bb),dot(uOpen[2].yzwx,bb)),0.)+uSunE*.06; day*=.45+.55*smoothstep(-.6,.5,nh); I+=day*exp(-md/4.5)*.46+day*.13/(1.+md*md*.03);
  // the lamps of the car one drives: uCarA place and heading, uCarB: 1 when they burn
  if(uCarB.x>0.){ vec3 cd=vec3(cos(uCarA.w),sin(uCarA.w),0.), d=vWpos-uCarA.xyz; float fw2=dot(d,cd); if(fw2>.5){ float l=length(d), sd=dot(d,vec3(-cd.y,cd.x,0.)); I+=vec3(1.,.93,.80)*uCarB.x*exp(-pow(sd/fw2*2.3,2.))*exp(-pow((d.z/fw2+.06)*4.,2.))*max(dot(wn,-d/l),.05)*22./(l*l+16.); } }
  // what stands or drives here: dark below it (two rows of lamps throw no hard shadow), the red of its tail lamps and the white of its headlamps on road and tiles. A: place, heading; B: half length, half width, red, white
  vec3 R=reflect(-V,wn), glint=vec3(0.); float under=1.; for(int i=0;i<BOXES;i++){ vec4 a4=uBoxA[i], b4=uBoxB[i]; if(b4.x<=0.) continue; vec2 d=vWpos.xy-a4.xy; vec2 q=vec2(d.x*a4.z+d.y*a4.w,-d.x*a4.w+d.y*a4.z); if(abs(q.x)>26.||abs(q.y)>9.) continue;
    if(nh>.6){ vec2 e2=max(abs(q)-b4.xy*.92,0.); float sd=length(e2), wide=b4.y>.5?.42:.16; under*=1.-(b4.y>.5?.80:.55)*exp(-sd*sd/(wide*wide)); }
    if(b4.z>0.){ vec3 l=vec3(-b4.x-.02-q.x,clamp(q.y,-b4.y*.72,b4.y*.72)-q.y,LAMPH-h); float d2=dot(l,l), dd=sqrt(d2); vec3 lw=vec3(l.x*a4.z-l.y*a4.w,l.x*a4.w+l.y*a4.z,l.z)/dd; float back=smoothstep(.0,.35,-(q.x+b4.x)/dd); I+=vec3(1.,.035,.02)*b4.z*max(dot(wn,lw)*.85+.15,0.)*back/(d2+.35); if(uLow<.5) glint+=vec3(1.,.03,.02)*b4.z*back*pow(max(dot(R,lw),0.),mix(220.,14.,r))*mix(1.6,.25,r); }
    if(b4.w>0.){ vec3 l=vec3(b4.x-q.x,-q.y,LAMPH-h); float d2=dot(l,l), dd=sqrt(d2), fwd=(q.x-b4.x)/dd; vec3 lw=vec3(l.x*a4.z-l.y*a4.w,l.x*a4.w+l.y*a4.z,l.z)/dd; float cone=exp(-pow(q.y/max(q.x-b4.x,.1)*2.1,2.))*step(b4.x,q.x)*exp(-pow((h/max(q.x-b4.x,.5)-.0)*5.,2.)); I+=vec3(1.,.95,.86)*b4.w*cone*max(dot(wn,lw),.05)*18./(d2+14.); if(uLow<.5) glint+=vec3(1.,.95,.86)*b4.w*max(fwd,0.)*pow(max(dot(R,lw),0.),mix(260.,16.,r))*mix(1.4,.2,r); } }
  I*=under; float nv=max(dot(wn,V),1e-3); vec3 col=c*I*.31831;
  if(k!=5&&k!=7){ float Ro=dot(R,L), Rs=dot(R,T), F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-r*.7), sp=0.; float bl=.05+r*r*1.1; if(R.z>.02){ float t=(hl-h)/max(R.z,.02); float x=o+Ro*t, z=s+Rs*t; float wd=bl*t*.5+.12; for(int i=0;i<2;i++){ float oo=i==0?a-.2:-a+.2; float g=exp(-pow((x-oo)/wd,2.)); float pz=abs(fract(z/uRow.x)-.5)*uRow.x, wz=max(bl*t*.35,.03); g*=mix(smoothstep(uRow.y*.5+wz,uRow.y*.5-wz,pz),duty,clamp(wz*1.1,0.,1.)); sp+=g*.12/wd; } }
    col+=glint*F*(.6+.4*under)*2.; col+=under*lampC*uPower*F*(sp*7.+.30*(1.-.6*r)*.4)*mix(1.,.5,r); col+=day*F*exp(-md/8.)*max(Rs*out_-.3,0.)*.26; /* only what looks towards the mouth mirrors the day; from outside one sees into the dark */ }
  if(k==5) col=lampC*uPower*(N.z<-.5?7.:4.5); if(k==7) col=c*(I*.31831+uPower*.10);
  gl_FragColor=vec4(col,.85); gB=vec4(octN(wn),r,.04); }`;
export const LOOK = { uSign: { value: null }, uLow: { value: 0 }, uCarA: { value: new THREE.Vector4() }, uCarB: { value: new THREE.Vector4() }, uBoxA: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) }, uBoxB: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) }, uRow: { value: new THREE.Vector4(3.05, 2.5, 0.34, 0) }, uPower: { value: 0.5 } };
export function materials({ low = false } = {}) {
  LOOK.uLow.value = low ? 1 : 0; const defs = low ? { OUT2_OFF: 1 } : {}, U = { ...W, ...MAT, ...LOOK, uLawn: SEASON.uLawn /* the green of the day, as on the ground */ };
  const open = new THREE.ShaderMaterial({ name: 'raised roads', defines: { ...defs, HAZE: 1 }, uniforms: U, vertexShader: VS, fragmentShader: OUT2 + once(HEAD + GLSL_MAT + OPEN), toneMapped: false });
  const first = new THREE.ShaderMaterial({ name: 'raised roads, depth', defines: { ...defs }, uniforms: U, vertexShader: VS, fragmentShader: OUT2 + 'void main(){ gl_FragColor=vec4(0.);\n#ifdef TWO\n gB=vec4(0.);\n#endif\n}', toneMapped: false, polygonOffset: true, polygonOffsetFactor: .5, polygonOffsetUnits: 2 }); // see gfx/settle.js: first
  const deep = new THREE.ShaderMaterial({ name: 'tunnels', defines: { ...defs, BOXES: low ? 4 : BOXES }, uniforms: U, vertexShader: VS, fragmentShader: OUT2 + (low ? DEEP.replace(/gB=vec4\([^;]*;/g, '') : DEEP), toneMapped: false });
  return { open, deep, first };
}

// ---------------------------------------------------------------- pictures on signs
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), SIGNS = SHEET;
const floor = Math.floor;
export function createSigns({ low, renderer = null }) {
  // The sheet lives on the graphics card only. Each sign is painted by itself on a small canvas and sent by itself: see ../signs.js.
  const k = low ? 0.5 : 1, c = cv(512 * k, 256 * k), g = c.getContext('2d', { willReadFrequently: true }), one = new THREE.Texture(c), to = new THREE.Vector2(), tex = new THREE.DataTexture(null, SIGNS.W * k, SIGNS.H * k); tex.source.dataReady = false; tex.flipY = true; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = low ? 4 : 8; tex.generateMipmaps = true; tex.mipmapsAutoUpdate = false; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; LOOK.uSign.value = tex; let stale = false, ready = false;
  const put = ([x, y, w, h], fn) => { c.width = w * k; c.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); fn(g); stale = true; renderer?.copyTextureToTexture(one, tex, null, to.set(x * k, (SIGNS.H - y - h) * k)); }, first = [], at = (i, fn) => first.push(() => put(i < 10 ? [512, 816, 512, 204] : [1024 + ((i - 10) % 4) * 256, floor((i - 10) / 4) * 256, 256, 256], fn));
  const mips = () => { stale = false; if (!renderer) return; const gl = renderer.getContext(), t = renderer.properties.get(tex).__webglTexture; if (!t) return; renderer.state.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); renderer.state.unbindTexture(); };
  const text = (s, x, y, px, col, w = 400, bold = 700) => { g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${bold} ${px}px "Highway Gothic", "Overpass", "Arial Narrow", Arial, sans-serif`; g.fillText(s, x, y, w); };
  // small ones: telephone for emergencies, extinguisher, way out, clearance, speed, no trucks
  at(10, () => { g.fillStyle = '#b8b4a6'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1d4f9c'; g.fillRect(14, 14, 228, 228); g.fillStyle = '#e9e7e0'; g.fillRect(44, 60, 168, 130); g.fillStyle = '#1d4f9c'; g.fillRect(96, 86, 64, 78); text('EMERGENCY', 128, 36, 27, '#fff', 220); text('PHONE', 128, 216, 32, '#fff', 200); });
  at(11, () => { g.fillStyle = '#8f1f1a'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#c9c4b8'; g.fillRect(12, 12, 232, 232); g.fillStyle = '#1a1c1e'; g.fillRect(26, 26, 204, 176); g.fillStyle = '#b3231c'; g.fillRect(96, 62, 64, 136); g.fillStyle = '#222'; g.fillRect(110, 44, 36, 22); text('FIRE', 128, 222, 32, '#8f1f1a', 200); });
  at(12, () => { g.fillStyle = '#0c5a35'; g.fillRect(0, 0, 256, 256); text('EXIT', 128, 96, 92, '#fff', 230); g.strokeStyle = '#fff'; g.lineWidth = 16; g.beginPath(); g.moveTo(40, 190); g.lineTo(208, 190); g.moveTo(166, 156); g.lineTo(208, 190); g.lineTo(166, 224); g.stroke(); });
  const plate = (i, a, b) => at(i, () => { g.fillStyle = '#e8c21c'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#111'; g.lineWidth = 7; g.strokeRect(9, 9, 238, 238); text(a, 128, 76, 44, '#111', 226); text(b, 128, 164, 84, '#111', 226); });
  const limit = (i, v) => at(i, () => { g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(10, 10, 236, 236); text('SPEED', 128, 48, 44, '#111'); text('LIMIT', 128, 90, 44, '#111'); text(String(v), 128, 178, 120, '#111'); });
  plate(13, 'CLEARANCE', "12'-1\""); plate(14, 'CLEARANCE', "13'-0\""); plate(15, 'CLEARANCE', "12'-6\""); limit(16, 40); limit(17, 50); at(18, () => { g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(10, 10, 236, 236); text('STAY', 128, 66, 58, '#111'); text('IN', 128, 128, 58, '#111'); text('LANE', 128, 190, 58, '#111'); }); plate(19, 'CLEARANCE', "8'-11\"");
  at(20, () => { g.fillStyle = '#e8661c'; g.fillRect(0, 0, 256, 256); text('NO', 128, 80, 70, '#111'); text('TRUCKS', 128, 160, 60, '#111', 226); }); plate(21, 'CLEARANCE', "14'-6\"");
  at(22, () => { for (const [y, t] of [[0, 'NEW JERSEY'], [86, 'NEW YORK']]) { g.fillStyle = '#ecebe4'; g.fillRect(0, y, 256, 85); g.strokeStyle = '#1c3f78'; g.lineWidth = 5; g.strokeRect(5, y + 5, 246, 75); text(t, 128, y + 44, 40, '#1c3f78', 226, 700); } }); // where the two states meet under the river
  at(23, () => { g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#46297a'; g.fillRect(0, 0, 256, 84); text('TOLL', 128, 45, 62, '#fff', 226); text('NO CASH', 128, 128, 50, '#1b1b1f', 226); text('KEEP MOVING', 128, 198, 40, '#1b1b1f', 230); g.strokeStyle = '#1b1b1f'; g.lineWidth = 5; g.strokeRect(6, 6, 244, 244); });
  // letters of bronze on the frieze over the mouths, a strip each
  at(9, () => { g.fillStyle = '#a09a8f'; g.fillRect(0, 0, 512, 204); ['QUEENS MIDTOWN TUNNEL', 'LINCOLN TUNNEL', 'HOLLAND TUNNEL', 'BROOKLYN BATTERY TUNNEL'].forEach((t, i) => { const l = [...t].join('\u200a'); text(l, 256, i * 51 + 27, 46, '#16130e', 496, 800); }); });
  // the signs of the highways, drawn for whoever comes near (guide.js)
  const G = shelf(SIGNS.guides), P = shelf(SIGNS.posts), todo = [], none = onSheet(guideAt(SIGNS.guides)); first.push(() => put(guideAt(SIGNS.guides), () => { g.fillStyle = '#0a6b43'; g.fillRect(0, 0, 512, 256); g.translate(0, 56); blank(g, 512, 200); }));
  const letters = typeof FontFace === 'function' && document.fonts ? new FontFace('Overpass', `url(${bold})`, { weight: 700 }).load().then((f) => document.fonts.add(f)).catch(() => {}) : Promise.resolve(); letters.then(() => { ready = true; });
  return {
    tex, /** The signs that are always there are still to be drawn, one after the other: letters take the page some milliseconds each. */ first,
    /** A place on the sheet for this sign, w by h metres; painted in one of the next frames. null: all are in use. Without a text: the empty board. Free it with drop(). */
    spot(text, w, h) { if (!text) return none; const big = text[0] === 'G', r = (big ? G : P).take(text); if (!r) return null; const box = big ? guideAt(r[0]) : postAt(r[0]); if (r[1]) todo.push([text, w, h, box]); return onSheet(box); },
    drop(text) { (text[0] === 'G' ? G : P).drop(text); },
    /** One sign a frame. */ paint() { if (ready && todo.length) { const [text, w, h, box] = todo.shift(), big = text[0] === 'G'; put(box, () => { if (big) { g.scale(512 / w, 256 / (TAB + 2.22)); g.translate(0, TAB); const q = 2.22 / h; g.save(); g.beginPath(); g.rect(-1, -TAB - 1, w + 2, TAB + 1); g.clip(); paintGuide(g, text, w, h); g.restore(); g.save(); g.beginPath(); g.rect(-1, 0, w + 2, 9); g.clip(); g.scale(1, q); paintGuide(g, text, w, h); g.restore(); } else { g.scale(box[2] / w, box[3] / h); paintSmall(g, text, w, h); } }); } else if (stale) mips(); return todo.length; },
    dispose() { tex.dispose(); if (LOOK.uSign.value === tex) LOOK.uSign.value = null; },
  };
}
