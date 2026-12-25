// What a shop front is made of besides its glass: painted wood and aluminium with chips and dirt, the foot of the window in stone, tile or tread plate, rolled shutters with what has been painted on them, the cloth of awnings. GLSL for the parts of material.js.
import { GRAFFITI } from './rooms.js';

/** Slots of its own (front/slots.js): 21 foot of a window, 22 shutter, 23 cloth, 24 frame, 25 rubber and gaps, 26 steel worn bright, 27 worn steps, 28 painted iron, 29 leaf of a door, 30 brass, 32 clear glass one looks through. */
export const GLSL_FRONT = /* glsl */ `
/** Dirt that splashes up from the sidewalk and dust in the lower corners. y: height over the sidewalk */
float f_dirt(vec2 p, float y, float k){ return clamp(smoothstep(.75,.0,y)*(.35+.65*m_vno(p*vec2(7.,2.2)+k*40.,101.))+.35*smoothstep(.16,.0,y),0.,1.); }
/** Chips and scratches, more of them low down where feet, carts and bikes come by: 0..1 */
float f_chip(vec2 p, float y, float k, float old, float px){ float n=m_rag(p*vec2(23.,14.)+k*70.,102.)*.72+m_vno(p*1.7+k*31.,103.)*.28; return smoothstep(.0,.03+px,n-(.835-.10*smoothstep(1.1,.0,y)-.075*old-.05*(m_vno(p*.55+k*17.,101.)-.5))); }
/** What a hundred years of paint look like from a step away: laid on with the brush coat over coat, thick at the edges, dull where hands and rain have been, grey dust that ran down with the rain; iron: blisters that broke, the older colour round them, rust inside. High quality and close by only. */
void f_coat(inout Surf s, vec2 p, float y, float sd, float px, float iron){
#if !defined(COARSE) && !defined(OUT2_OFF)
  if(px>.014) return; float q=clamp(.005/px,0.,1.)*(1.-smoothstep(.009,.014,px)), a=m_vno(p*vec2(105.,64.)+sd*31.,171.), b=m_vno(p*vec2(31.,8.)+sd*17.,172.), c=m_rag(p*vec2(6.3,4.1)+sd*23.,173.), run=smoothstep(.52,.86,m_vno(vec2(p.x*37.,p.y*.9)+sd*60.,174.)), k=1.-smoothstep(.009,.014,px);
  s.n=normalize(s.n+vec3((a-.5)*.13*q+(b-.5)*.11*k,(a-.5)*.11*q+(b-.5)*.05*k,0.)); s.r=mix(s.r,clamp(max(s.r,.30)+(.16*(c-.42)+.10*(b-.5)+.12*run)*k,.26,.95),k);
  s.c=mix(s.c,vec3(.135,.126,.112),k*(.03+.15*run*c+.13*smoothstep(.50,.80,c)+.10*smoothstep(.35,.0,y)));
  if(iron>0.){ float d=c*.62+b*.18+a*.20*q+.10*(1.-q)-(.69-.10*smoothstep(.7,.0,y)-.06*fract(sd*23.7)), rim=smoothstep(-.035,-.010,d), in1=smoothstep(.0,.018+px,d); s.c=mix(s.c,mix(vec3(.20,.185,.155),vec3(.06,.085,.07),step(.5,fract(sd*41.))),rim*.55*iron*k); s.c=mix(s.c,mix(vec3(.085,.034,.016),vec3(.20,.088,.040),a),in1*iron*k); s.r=mix(s.r,.93,in1*iron*k); s.n=normalize(s.n+vec3(0.,(rim-in1)*.35*iron*k,0.)); }
#endif
}
Surf f_frame(vec2 p, vec2 l, bool metal, vec3 tint, float sd, float px, out float m){
  float dirt=f_dirt(p,p.y,sd), old=fract(sd*23.7), chip=f_chip(p,p.y,sd,old,px), lum=dot(tint,vec3(.3,.6,.1)), sat=max(max(tint.r,tint.g),tint.b)-min(min(tint.r,tint.g),tint.b); Surf s; m=0.;
  if(metal){ bool bare=sat<.05&&lum>.12&&lum<.6; float br=m_vno(vec2(p.x*260.,p.y*3.),104.)*clamp(.004/px,0.,1.); s=Surf(tint*(.94+.10*m_vno(p*vec2(2.,.9)+sd*9.,105.)),vec3((br-.5)*.05,0.,1.),bare?.34+.12*br:.38,1.); m=bare?.8:0.; s.c=mix(s.c,bare?vec3(.30,.30,.29):vec3(.42,.42,.41),chip*(bare?.4:.8)); m=mix(m,.7,chip*.6); s.r=mix(s.r,.7,dirt*.8); }
  else { float br=m_vno(vec2(p.x*330.,p.y*7.),104.)*clamp(.004/px,0.,1.)-.5*clamp(.004/px,0.,1.), g=m_vno(vec2(p.x*90.,p.y*2.2)+sd*50.,106.); s=Surf(tint*(.90+.16*m_vno(p*vec2(5.,1.4)+sd*50.,105.)),normalize(vec3(br*.16,(g-.5)*.05,1.)),.42+.10*g,1.); // brush marks run along the wood
    vec3 under=old>.5?mix(vec3(.36,.27,.18),vec3(.24,.17,.11),g):lum>.25?vec3(.10,.13,.12):fract(sd*41.3)<.30?vec3(.40,.385,.34):fract(sd*41.3)<.62?vec3(.17,.075,.045):mix(vec3(.13,.16,.15),vec3(.19,.10,.055),smoothstep(.45,.6,g)); /* red lead, old green or cream, seldom white */ s.c=mix(s.c,under,chip); s.r=mix(s.r,.85,chip); float cr=smoothstep(.62,.7,old)*smoothstep(.70,.85,m_vno(vec2(p.x*120.,p.y*16.)+sd*90.,107.))*clamp(.006/px,0.,1.); s.c*=1.-.45*cr; f_coat(s,p,p.y,sd,px,lum<.06?.8:0.); }
  s.c=mix(s.c,vec3(.105,.095,.08),dirt*.55); s.c*=1.-.22*smoothstep(.55,.9,m_vno(vec2(p.x*13.,p.y*.5)+sd*20.,108.)); return s; }
/** The foot of the window: sheet metal, polished granite, tile, tread plate or cement. */
Surf f_foot(vec2 p, vec2 l, vec3 tint, float sd, float px, out float m){
  float h=fract(sd*57.31), y=p.y, dirt=f_dirt(p,y,sd), k1=fract(sd*91.7); m=0.; Surf s;
  if(h<.27) return f_frame(p,l,true,tint,sd,px,m);
  if(h<.50){ float b=.62+.3*k1; vec2 g=vec2(p.x/b,0.); vec4 r=m_hs4(vec2(floor(g.x),sd*777.),111.); float e=(.5-abs(fract(g.x)-.5))*b, f1=m_vno(p*150.+r.xy*30.,112.), f2=m_vno(p*61.+r.zw*30.,113.), f3=m_vno(p*330.,114.), near=clamp(.012/px,0.,1.); // polished slabs, speckled
    vec3 a=k1<.34?vec3(.022,.022,.024):k1<.55?vec3(.17,.075,.055):k1<.72?vec3(.035,.055,.045):vec3(.27,.265,.26), b1=k1<.34?vec3(.055,.056,.06):k1<.55?vec3(.36,.20,.16):k1<.72?vec3(.10,.13,.11):vec3(.46,.45,.44); vec3 c=mix(a,b1,mix(.4,smoothstep(.35,.7,f1*.6+f2*.4),near)); c=mix(c,vec3(.015),near*smoothstep(.66,.78,f3)*.8); c*=.93+.14*r.x;
    s=Surf(c,normalize(vec3((r.y-.5)*.012,(r.z-.5)*.012,1.)),.10+.35*dirt,1.); float j=1.-smoothstep(.0016,.0016+px,e); s.c=mix(s.c,vec3(.05,.045,.04),j*clamp(.004/px,0.,1.)); s.r=mix(s.r,.9,j); }
  else if(h<.72){ vec2 z=k1<.4?vec2(.152,.076):k1<.75?vec2(.108):vec2(.203); vec2 g=p/z; g.x+=k1<.4?.5*mod(floor(g.y),2.):0.; vec2 i=floor(g), f=(.5-abs(fract(g)-.5))*z; vec4 r=m_hs4(i+floor(sd*777.),115.); float q=fract(sd*17.3), j=1.-smoothstep(.0013,.0013+px,min(f.x,f.y)); j*=clamp(.004/px,.12,1.);
    vec3 c=q<.25?vec3(.55,.52,.44):q<.40?vec3(.05,.16,.10):q<.55?vec3(.06,.10,.24):q<.70?vec3(.20,.09,.05):q<.85?vec3(.03,.03,.035):vec3(.42,.43,.42); c*=.90+.16*r.x; float gone=step(.985,r.w); if(r.z>.965) c=mix(c,vec3(.5,.49,.45),.8); s=Surf(mix(c,vec3(.30,.28,.24),gone),normalize(vec3((r.x-.5)*.03+sign(fract(g.x)-.5)*.3*smoothstep(.006,.0,f.x),(r.y-.5)*.03+sign(fract(g.y)-.5)*.3*smoothstep(.006,.0,f.y),1.)),mix(.14+.10*r.z,.9,gone),1.); s.c=mix(s.c,vec3(.20,.185,.16)*(q>.8?.6:1.),j); s.r=mix(s.r,.9,j); }
  else if(h<.84){ vec2 q=p/.047, i=floor(q); q=fract(q)-.5; float o=mod(i.x+i.y,2.)>.5?1.:-1.; vec2 u=vec2(q.x+o*q.y,q.x-o*q.y)*.7071; float k=clamp(1.-px/.022,0.,1.), r=smoothstep(.13,.05,abs(u.x))*smoothstep(.44,.3,abs(u.y))*k; s=Surf(vec3(.56,.56,.55)*(.80+.35*r),normalize(vec3(-u.x*r*1.7*vec2(1.,o),1.)),mix(.42,.26,r),1.); m=.85; s.c*=1.-.3*smoothstep(.5,.8,m_vno(p*3.,116.)); }
  else { float n=m_rag(p*vec2(2.3,3.1)+sd*40.,117.); s=Surf(mix(tint,vec3(.34,.33,.30),step(.92,h))*(.80+.3*n),normalize(vec3((m_vno(p*47.,118.)-.5)*.35,(m_vno(p*47.+9.,118.)-.5)*.35,1.)),.9,1.); float c=f_chip(p,y,sd,.9,px); s.c=mix(s.c,vec3(.30,.285,.25),c*.8); }
  s.c=mix(s.c,vec3(.10,.09,.075),dirt*.42); s.r=mix(s.r,.8,dirt*.6); m*=1.-dirt*.6; return s; }
/** Paint on a shutter or a door: throw-ups and tags with made-up words. q: metres from the lower left corner, W: how wide it is. a = cover */
vec4 f_paint(vec2 q, float W, float k, float px){ if(uRoom.x<.5) return vec4(0.); vec4 o=vec4(0.); vec2 gx=dFdx(q), gy=dFdy(q);
  for(int i=0;i<3;i++){ vec4 h=m_hs4(vec2(float(i),k*997.),121.), g=m_hs4(vec2(float(i)+9.,k*997.),122.); if(h.w>(i==0?.62:.42)) continue; bool big=i==0; vec2 z=big?vec2(2.3,1.15)*(.8+.35*g.x):vec2(.95,.475)*(.7+.7*g.x); vec2 c=vec2(mix(z.x*.42,max(W-z.x*.42,z.x*.42),h.x),big?.18+z.y*.5+.35*h.y:.6+1.2*h.y); vec2 u=q-c; float a=(h.z-.5)*.3; u=mat2(cos(a),sin(a),-sin(a),cos(a))*u/z+.5; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue;
    float cell=big?floor(g.y*3.99):4.+floor(g.y*3.99); vec2 at=vec2(mod(cell,2.)*.5,floor(mod(cell,8.)/2.)*.25), s=vec2(.5,.25); vec4 t=textureGrad(uRooms,vec3(at+vec2(u.x,1.-u.y)*s,${GRAFFITI}.),gx/z.x*s.x,gy/z.y*s.y); if(big){ vec3 f=g.z<.3?vec3(.50,.52,.55):g.z<.5?vec3(.62,.10,.28):g.z<.7?vec3(.08,.32,.55):g.z<.85?vec3(.60,.50,.08):vec3(.10,.42,.20); t.rgb=f*min(t.g*4.7,1.35)+vec3(.72)*smoothstep(.42,.8,t.g); } else t.rgb=g.z<.55?vec3(.015):g.z<.8?vec3(.62):vec3(.35,.04,.05); o=mix(o,vec4(t.rgb,1.),t.a*(.80+.15*g.w)); }
  return o; }
/** A rolled shutter. kind 0 slats, 1 slats with holes, 2 rods and links that one looks through (cov: how much of it is there) */
Surf f_gate(vec2 p, vec2 l, vec2 wh, int kind, vec3 tint, float sd, float px, out float m, out float cov){
  float y=l.y, k=clamp(1.3-px/.03,0.,1.), lum=dot(tint,vec3(.3,.6,.1)), own=fract(sd*3.+floor((p.x-l.x)*10.+.5)*.0713); m=.0; cov=1.; vec3 c=tint; bool zinc=lum>.2&&max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b)<.06; // own: dents and paint are not the same on two shutters of one shop
 
  if(kind==2){ vec2 z=vec2(.22,.052); float i=floor(l.y/z.y), ry=abs(fract(l.y/z.y)-.5)*z.y, rx=abs(fract(l.x/z.x+.5*mod(i,2.))-.5)*z.x, a=1.-smoothstep(.0045,.0045+px,ry), b=1.-smoothstep(.007,.007+px,rx), foot=step(l.y,.075); cov=max(max(a,b)*clamp(1.4-px/.02,0.,1.),max(foot,.30*smoothstep(.006,.02,px))); m=.75; float r=clamp((fract(l.y/z.y)-.5)*z.y/.0045,-1.,1.); return Surf(zinc?vec3(.50,.50,.49):c+.04,normalize(vec3(0.,a>b?r*.8*k:0.,1.)),.4,1.); }
  // dents: carts and cars have been here
  vec2 bend=vec2(0.); for(int i=0;i<3;i++){ vec4 d=m_hs4(vec2(float(i),own*773.),123.); vec2 e=(l-vec2((d.x-.5)*wh.x,.25+1.1*d.y))/vec2(.16+.3*d.z,.12+.2*d.w); float w=dot(e,e); if(w<4.) bend+=e*exp(-w*1.6)*(.35+.4*d.w); }
  float u=fract(y/.0762), i=floor(y/.0762), prof=sin(u*6.2832), j=smoothstep(.10,.03,min(u,1.-u)); vec4 r=m_hs4(vec2(i,sd*771.),124.); vec3 n=normalize(vec3(bend.x*.55+(r.x-.5)*.01,mix(0.,prof*.62,k)-bend.y*.55+(r.y-.5)*.02,1.));
  float run=m_vno(vec2(p.x*9.,p.y*.35)+sd*30.,125.), rust=smoothstep(.62,.80,m_rag(p*vec2(3.1,2.3)+own*60.,126.)+.34*smoothstep(.55,.0,y)+.10*j-.10); c*=(.86+.16*r.z)*(1.-.18*smoothstep(.5,.85,run)); 
  if(kind==1){ vec2 q=vec2(l.x/.012+.5*mod(i,2.),(u-.5)*.0762/.012); float o=step(abs(u-.5),.26)*smoothstep(.30,.24,length(fract(q)-.5))*clamp(1.3-px/.006,0.,1.); c*=1.-.85*o-.28*step(abs(u-.5),.26)*(1.-clamp(1.3-px/.006,0.,1.)); }
  vec4 g=f_paint(l+vec2(wh.x*.5,0.),wh.x,own,px); c=mix(c,g.rgb,g.a*(1.-.55*j*k)); c*=1.-.42*j*k; c=mix(c,mix(vec3(.17,.075,.035),vec3(.09,.05,.03),r.w),rust*.85); c=mix(c,vec3(.11,.10,.085),f_dirt(p,p.y,sd)*.45); m=zinc?.55*(1.-rust)*(1.-g.a):0.; return Surf(c,n,mix(zinc?.46:.5,.92,max(rust,g.a*.3)),1.-.25*j*k); }
/** The cloth of an awning. v: along the slope; under: its inner side. lamp: vinyl with tubes behind it */
void f_cloth(vec2 p, vec2 l, vec2 wh, vec3 tint, float sd, int fl, float px, vec3 N, vec3 T, vec3 B){
  bool under=!gl_FrontFacing, box=(fl&1)!=0; float h=fract(sd*19.3), st=!box&&sd>.62&&l.y>0.?step(.5,fract(p.x/.36)):0., lum=dot(tint,vec3(.3,.6,.1)), old=fract(sd*7.7), slope=smoothstep(.15,.5,N.z);
  if(!box&&h<.42&&l.y<0.){ float sc=-.28+.055*abs(sin(p.x*3.14159/.26)); if(l.y<sc) discard; } // valance cut in scallops
  vec3 c=mix(tint,vec3(.60,.57,.49),st); float w=m_vno(p*vec2(5.,1.5)+sd*30.,131.), run=m_vno(vec2(p.x*17.,l.y*.9)+sd*60.,132.), spot=m_rag(p*vec2(1.3,1.9)+sd*20.,133.);
  c=mix(c,vec3(dot(c,vec3(.33)))*1.1+c*.35+.03,old*(.28+.32*slope)); c*=.88+.18*w; // bleached by the sun, most of it on the slope
  c=mix(c,vec3(.085,.08,.07),(.12+.45*old)*smoothstep(.45,.85,run)*(.4+.6*slope)); c=mix(c,vec3(.10,.095,.08),.35*old*smoothstep(.55,.75,spot)); float seam=abs(fract((p.x+sd*3.)/1.12)-.5)*1.12; c*=1.-.28*(1.-smoothstep(.004,.004+px,seam-.0))*clamp(.012/px,0.,1.); float hem=abs(l.y+.26); if(!box) c*=1.-.18*(1.-smoothstep(.002,.002+px,abs(hem-.018)))*clamp(.004/px,0.,1.);
  if(slope>.3&&!under){ vec2 q=p*vec2(1.7,2.6)+sd*50., i=floor(q); vec4 r=m_hs4(i,134.); vec2 e=(fract(q)-.5-(r.xy-.5)*.6)*vec2(1.,.55+.4*r.z); float d=length(e)+.05*(m_vno(p*61.,135.)-.5); if(r.w<.10+.10*old) c=mix(c,vec3(.66,.66,.61),smoothstep(.055+px,.03,d)*.9); } // birds
  vec3 n=normalize(vec3((m_vno(p*vec2(2.6,.7)+sd*31.,136.)-.5)*.26+.12*sin(p.x*6.2832/1.12)*slope,(w-.5)*.12,1.)); n=normalize(T*n.x+B*n.y+N*n.z);
  vec3 day=vec3(0.); if(uNight<.6){ vec3 up=vec3(0.,0.,1.); float s=max(dot(uSunV,under?-N:N),0.); day=c*c*(under?volE(vWpos+vec3(0.,0.,1.2),up)*.10+uSunE*max(uSunV.z,.0)*sunVis(vWpos+vec3(0.,0.,.25),up)*.17:vec3(0.)); } // light comes through the cloth and takes its colour
  float lit1=(fl&2)!=0?uNight:0.; if(under) c*=.75; vec3 back=lit1*(c*1.1+.05)*(box?.9:.5); gSh=1.; lay(c,n,N,.86,0.,under?.75:1.,0.); gl_FragColor.rgb+=(day+back)*(1.-hazeAt(distance(vWpos,uEyeW))); }
/** Steps that people have used for a hundred and forty years: the middle hollow, pale and smooth, black dirt in the corner under the next riser, chips along the nose, patches of cement. L: from the middle of the step, up from its top, width, rise; nz: how much the face looks up. What looks up has p.y = how far out it lies */
Surf f_step(vec2 p, vec4 L, float nz, float sd, float px){ Surf s=solid(10,p,vec3(.33)); float w=L.z*.5, mid=smoothstep(w*.95,w*.2,abs(L.x)), top=smoothstep(.45,.85,nz), no=floor(vWpos.z*5.3), a=m_rag(p*vec2(2.1,5.)+sd*30.+no*3.7,151.), g=m_vno(p*vec2(120.,130.)+no,152.), nose=smoothstep(.10,.0,-L.y)*(1.-top)+top*smoothstep(.07,.0,abs(L.w*0.+p.y-.28)); vec4 r=m_hs4(vec2(no,sd*771.),153.);
  s.c*=(.90+.18*g*clamp(.004/px,0.,1.))*(1.+top*(.20*mid-.10)); s.r=mix(s.r,.62,mid*top*.7); // where the feet go
  if(top>.5) s.c=mix(s.c,vec3(.050,.046,.038),clamp(.62*smoothstep(.075,.005,p.y)*(.45+.55*a)+.30*smoothstep(.70,1.,abs(L.x)/w)*a,0.,1.)); else s.c=mix(s.c,vec3(.055,.050,.040),.45*smoothstep(-L.w*.55,-L.w,L.y)*(.4+.6*a)+.26*smoothstep(.42,.80,m_rag(vec2(p.x*2.7,L.y*3.1)+no*5.,154.)));
  float chip=smoothstep(.70,.76,m_rag(vec2(p.x*9.,no*7.+L.y*14.)+sd*50.,155.))*nose; s.c=mix(s.c,s.c*1.5+.03,chip*.8); s.n=normalize(s.n+vec3((g-.5)*.35*clamp(.004/px,0.,1.),chip*.5,0.)); // broken stone is fresh
  if(r.x<.16){ vec2 q=vec2(p.x-L.x+(r.y-.5)*L.z*.7,0.); float e=abs(L.x-(r.y-.5)*L.z*.7)-.10-.22*r.z-.05*a, k=smoothstep(.012,-.012,e); s.c=mix(s.c,vec3(.27,.26,.235)*(.8+.3*a),k*.85); s.r=mix(s.r,.95,k); } // a corner that somebody has mended
  return s; }
/** Iron under many coats of paint, soft at the edges, with rust where water stands. */
Surf f_iron(vec2 p, vec3 tint, float sd, float nz){ float a=m_vno(p*vec2(43.,17.)+sd*20.,156.), b=m_vno(p*vec2(110.),157.); Surf s=Surf(tint*(.82+.32*a)+.004,normalize(vec3((b-.5)*.30,(a-.5)*.28,1.)),.34+.22*a,1.); s.c=mix(s.c,vec3(.20,.19,.17),.22*smoothstep(.6,.95,nz)); f_coat(s,p,9.,sd,kP,1.); rusty(s,p,nz,sd); return s; }
/** Leaf and frame of a front door: varnished oak, lacquer in many coats, or bronze and aluminium. */
Surf f_door(vec2 p, vec4 L, bool metal, vec3 tint, float sd, float px, out float m){ if(metal) return f_frame(p,L.xy,true,tint,sd,px,m); m=0.; float y=L.y, wear=f_chip(p,y,sd,fract(sd*23.7)*.8,px), low=smoothstep(.55,.0,y); Surf s;
  if(tint.g>tint.b*1.7&&tint.r>tint.g*2.){ float v=m_vno(vec2(p.x*7.+m_vno(p*vec2(3.,.9),158.)*1.6,p.y*.55)+sd*40.,159.), f=m_vno(vec2(p.x*210.,p.y*5.)+sd*11.,160.)*clamp(.005/px,0.,1.)+.5*(1.-clamp(.005/px,0.,1.)), ring=.5+.5*sin(v*46.); float old=fract(sd*7.3); // oak: the varnish has yellowed, below it is gone and the wood grey
    vec3 c=mix(vec3(.085,.030,.011),vec3(.27,.115,.038),.30*ring+.45*f+.18*old); s=Surf(c,normalize(vec3((f-.5)*.22,0.,1.)),.24+.25*f*(1.-old*.4),1.); float gone=clamp(low*1.2*old+wear*.6,0.,1.)*smoothstep(.30,.62,m_rag(p*vec2(9.,2.2)+sd*30.,161.)); s.c=mix(s.c,vec3(.235,.185,.135)*(.6+.6*f),gone*.8); s.r=mix(s.r,.85,gone); }
  else { float o=m_vno(p*vec2(60.,46.)+sd*50.,162.), g=m_vno(vec2(p.x*160.,p.y*4.),163.)*clamp(.005/px,0.,1.); s=Surf(tint*(.93+.12*m_vno(p*vec2(3.,1.2)+sd*20.,164.)),normalize(vec3((o-.5)*.045+(g-.5)*.05*clamp(.005/px,0.,1.),(o-.5)*.03,1.)),.20+.10*o,1.); vec3 under=dot(tint,vec3(.33))>.2?vec3(.09,.11,.10):vec3(.42,.37,.29); s.c=mix(s.c,under,wear*.8); s.r=mix(s.r,.8,wear); f_coat(s,p,y,sd,px,0.); }
  float d=f_dirt(p,y,sd); s.c=mix(s.c,vec3(.10,.09,.075),d*.40); s.r=mix(s.r,.75,d*.5); return s; }
/** All of it: writes the pixel. */
void shopFront(int slot, int fl, vec2 p, vec4 L, vec3 tint, float sd, vec3 N, vec3 T, vec3 B){
  if(slot==32){ vec3 V=normalize(uEyeW-vWpos); if(dot(N,V)<0.) N=-N; float F=.04+.96*pow(1.-clamp(dot(N,V),.02,1.),5.), k; F=2.*F/(1.+F); k=clamp(F*1.5+.09,0.,1.); if(ignW(gl_FragCoord.xy)>k) discard; lit((mir(reflect(-V,N),N,F/k)+gE*.004/k)*1e-3,N,.05,0.,0.,1e3); return; } // seen through: a few of its points are drawn, the more the more it mirrors
  float px=max(length(fwidth(p)),1e-4), m=0.; Surf s; if(slot==28&&(fl&4)!=0) tint=mix(tint,vec3(.018),smoothstep(-px*1.5,px*1.5,abs(fract((p.x+p.y)*2.3)-.5)-.25)); if(slot==23){ f_cloth(p,L.xy,L.zw,tint,sd,fl,px,N,T,B); return; }
  if(slot==22){ float cov; s=f_gate(p,L.xy,L.zw,(fl>>1)&3,tint,sd,px,m,cov); if(cov<.99&&ignW(gl_FragCoord.xy)>cov) discard; }
  else if(slot==21) s=f_foot(p,L.xy,tint,sd,px,m); else if(slot==24) s=f_frame(p,L.xy,(fl&1)!=0,tint,sd,px,m);
  else if(slot==25) s=Surf(vec3(.014),vec3(0.,0.,1.),.7,.7);
  else if(slot==27) s=f_step(p,L,N.z,sd,px); else if(slot==28) s=f_iron(p,tint,sd,N.z); else if(slot==29) s=f_door(p,L,(fl&1)!=0,tint,sd,px,m);
  else if(slot==30){ float a=m_vno(p*vec2(37.,29.)+sd*40.,165.), old=fract(sd*31.7); s=Surf(mix(vec3(.74,.50,.19),vec3(.27,.185,.095),clamp(old*1.3-.25+.35*(a-.5),0.,1.)),vec3((a-.5)*.05,0.,1.),.20+.28*old+.10*a,1.); m=.92; }
  else { float w=m_vno(p*vec2(31.,3.)+sd*40.,141.); s=Surf(vec3(.56,.55,.52)*(.85+.2*w),vec3((w-.5)*.08,0.,1.),.24+.14*w,1.); m=.95; s.c=mix(s.c,vec3(.12,.11,.10),.35*f_dirt(p,p.y,sd)); }
  float lip=0.; lay(s.c,normalize(T*s.n.x+B*s.n.y+N*s.n.z),N,s.r,m,s.ao,0.,lip); }
`;
