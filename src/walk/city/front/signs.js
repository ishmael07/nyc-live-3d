// The signs of the shops: painted boards, letters that stand out of a board, boxes lit from within, metal letters on the wall with a glow behind them, boards that hang over the sidewalk, tubes in the window, barber poles. One box per sign, everything else is worked out in the shader: letters have real sides and throw a shadow, boards have rims, screws, runs of rust and dirt.
import { HEAD, OUT2 } from '../../shade.js';
import { GLSL_MAT } from '../../mat/index.js';

/** A record of 20 numbers: iA place, iA.w = own number of the shop (whole part, 0 to 4095) + thickness of the box in metres; iB direction and size; iC colour of the board and style; iD colour of the letters, iD.w = is it lit (0 to 1) + 2 x number of its cell in the picture of letters; iE where the text is in that picture.
 *  Styles: 0 painted board, .3 the same with old lamps over it, 1 raised letters on a board, 2 box lit from within, 2.3 the same with the text turned to run downward, 3 hanging board cut in a shape, 4 metal letters without a board, 5 gold number, 5.4 letters only, 5.45 the same on the valance of an awning: they go with the cloth, 6 painted on bricks, 7 word of little lamps on a black board, 7.5 word of glass tubes, 8 barber pole, 9 plain sheet with words, 10 two pages of a menu. */
export const STYLE = { board: 0, lamps: 0.3, raised: 1, box: 2, upright: 2.3, shape: 3, metal: 4, number: 5, words: 5.4, cloth: 5.45, wall: 6, lamp: 7, tubes: 7.5, pole: 8, sheet: 9, menu: 10 };
/** How far the valance of an awning swings: x out from the wall, y up. at: where the middle of the awning is, along the wall; x: metres from there; k: 0 where the cloth is held, 1 at its hem. Even in x and in k, so letters and cloth stay in one plane however many corners each has. */
export const SWING = /* glsl */ `
vec2 swing(float at, float x, float k, vec4 wind, vec4 way){ float w=min(wind.z,14.)*k, t=6.2831853*way.z/1248., s=mod(at,628.)*.6; return w*vec2(.0036*sin(t*500.+s)+.0011*sin(t*830.+s*3.)+.0011*x*sin(t*660.+s*2.),.0012*sin(t*500.+s)); }`;
export const SIGN_VS = /* glsl */ `precision highp float; attribute vec4 iA, iB, iC, iD, iE; uniform vec4 uWindV, uWindR; ${SWING} uniform vec2 uCell; varying vec3 vWpos, vN; varying vec4 vQ; varying float vZ; flat varying vec4 vC, vD, vE, vS; flat varying vec2 vK;
void main(){ vec3 T=vec3(iB.xy,0.), N=vec3(iB.y,-iB.x,0.); float own=floor(iA.w), dp=iA.w-own; vec3 q=position*vec3(iB.zw,dp/.09), p=iA.xyz+T*q.x+N*q.z; p.z+=q.y; if(iC.w>5.42&&iC.w<5.48){ vec2 s=swing(dot((modelMatrix*vec4(iA.xy,0.,1.)).xy,T.xy),q.x,(.212-q.y)/.28,uWindV,uWindR); p+=N*s.x; p.z+=s.y; } vN=N; vQ=vec4(uv,q.xy); vZ=dp-q.z; vS=vec4(iB.zw,dp,own/4096.); vC=iC; float c=floor(iD.w*.5), n=floor(1./uCell.x+.5); vD=vec4(iD.xyz,iD.w-2.*c); vK=(vec2(mod(c,n),floor(c/n))+.5)*uCell; vE=iE; vec4 w=modelMatrix*vec4(p,1.); vWpos=w.xyz;
#ifdef HILL_AT
  vec2 hf=(modelMatrix*vec4(iA.xy,0.,1.)).xy; // the whole sign hangs level
#endif
  /*hill:stand hf*/gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const SIGN_FS = OUT2 + 'precision highp float; precision highp int; float gSh=1.;' + HEAD.replace(/sunVis\(vWpos,\s*n\)/g, 'sunVis(vWpos,n)*gSh') + GLSL_MAT + /* glsl */ `
uniform sampler2D uSign; uniform float uNight; uniform vec2 uCell; varying vec3 vN; varying vec4 vQ; varying float vZ; flat varying vec4 vC, vD, vE, vS; flat varying vec2 vK; // vQ: place in the box face, metres from the middle of its foot; vZ: how far behind its front; vK: middle of the cell of the text
float g_m=.01, g_t=0.; // metres in one pixel of the picture of letters; 1: the text runs downward
/** How deep inside a letter a place on the board is, in metres; below 0: how far from the next one, up to nine pixels. */
float inkAt(vec2 m){ if(vE.z<=0.) return -.1; vec2 S=vS.xy; if(g_t>.5){ m=vec2(S.y*.5-m.y,m.x+S.x*.5); S=S.yx; } vec2 g=vE.xy+vec2(m.x/S.x+.5,m.y/S.y)*vE.zw; if(abs(g.x-vK.x)>uCell.x*.49||abs(g.y-vK.y)>uCell.y*.49) return -9.*g_m; return (textureLod(uSign,g,0.).r-.5)*18.*g_m; }
/** The same for the outline of a hanging board: oval, rounded, with hollow corners, or with an arch on top. */
float shapeAt(vec2 m){ vec2 h=vS.xy*.5-.004, p=m-vec2(0.,vS.y*.5), q=abs(p); float k=fract(vS.w*91.7); if(k<.3){ float a=length(p/h), b=length(p/(h*h)); return a*(1.-a)/max(b,1e-4); } if(k<.52){ q+=.07-h; return .07-length(max(q,0.))-min(max(q.x,q.y),0.); } if(k<.76) return min(min(h.x-q.x,h.y-q.y),length(q-h)-.08); float e=.42*h.x, R=(h.x*h.x+e*e)/(2.*e); return min(min(h.x-q.x,p.y+h.y),R-length(p-vec2(0.,h.y-R))); }
float screwAt(vec2 m, float e, float gap, out float run){ float n=max(1.,floor(vS.x/gap+.5)), s=vS.x/n, x=(fract(m.x/s+.5*n)-.5)*s; float top=step(vS.y*.5,m.y), y=top>.5?m.y-(vS.y-e):m.y-e; run=smoothstep(.012,.0,abs(x+(m_vno(vec2(m.y*31.,vS.w*91.),81.)-.5)*.01))*step(y,0.)*smoothstep(-.22,-.0,y)*step(.4,fract(vS.w*37.+floor(m.x/s+.5*n)*.618)); return 1.-smoothstep(.0055,.0075,length(vec2(x,y))); }
/** Where a ray meets an upright drum: distance, or 1e9. o, d: in the metres of the box. */
float drum(vec3 o, vec3 d, float r, float y0, float y1){ float a=dot(d.xz,d.xz), b=dot(o.xz,d.xz), c=dot(o.xz,o.xz)-r*r, k=b*b-a*c; if(k<0.) return 1e9; float t=(-b-sqrt(k))/a, y=o.y+d.y*t; return y>y0&&y<y1&&t>-.4?t:1e9; }
void main(){
  bool side=vQ.x<-1.; vec3 F=normalize(vN), N=side?normalize(cross(dFdx(vWpos),dFdy(vWpos))):F, T=normalize(vec3(-F.y,F.x,0.)), B=vec3(0.,0.,1.), V=normalize(uEyeW-vWpos); if(side&&dot(N,V)<0.) N=-N; vec2 m=vQ.zw; float st=vC.w, own=vS.w, k1=fract(own*7.31), k2=fract(own*17.77), old=fract(own*41.3), dist=distance(uEyeW,vWpos), on=vD.w*uNight, px=max(length(fwidth(m))*.7,1e-4); vec3 board=vC.rgb, ink=vD.rgb; g_t=st>2.2&&st<2.4?1.:0.; g_m=vE.z>0.?(g_t>.5?vS.y:vS.x)*uCell.x/(vE.z*512.):.01;
  if(st>5.5&&st<6.5){ if(side) discard; float far=length(uEyeW.xy-vWpos.xy); // what is left of a firm of long ago on the bricks
#ifdef OUT2_OFF
    far*=1.9;
#endif
    float a=smoothstep(-px,px,inkAt(m))*(1.-smoothstep(58.,72.,far)), p2=length(fwidth(m)), wear=m_rag(m*vec2(2.1,1.6)+vC.r*50.,71.)*.62+m_vno(vec2(m.x*7.,m.y*.8),72.)*.38, br=step(.16,fract(vWpos.z/.0677333))*step(.05,fract((dot(vWpos.xy,T.xy)+step(1.,mod(floor(vWpos.z/.0677333),2.))*.1016)/.2032)); if(a*mix(1.,.45+.55*br,smoothstep(.03,.01,p2))<.12+.62*wear+.5*(ignW(gl_FragCoord.xy)-.5)*(1.-.5*a)) discard; lit(ink*(.62+.3*wear),N,.9,0.,.9,0.); return; }
  if(st>7.7&&st<8.5){ vec3 o=vec3(m.x,m.y,-vZ+vS.z*.5-.005), d=-vec3(dot(V,T),V.z,dot(V,F)), n; float t=drum(o,d,.058,.13,vS.y-.14), a=min(drum(o,d,.072,.075,.13),drum(o,d,.072,vS.y-.14,vS.y-.085)), b=1e9; for(int i=0;i<2;i++){ vec3 c=o-vec3(0.,i<1?.075:vS.y-.085,0.); float e=dot(c,d), f=dot(c,c)-.0045, k=e*e-f; if(k>0.) b=min(b,-e-sqrt(k)); } float q=min(t,min(a,b)); vec3 h=o+d*q; // a drum of glass between two caps with balls, held to the wall by an arm
    if(q>1e8){ vec2 e=vec2(abs(h.x),0.); float u=abs(d.z)>1e-3?(-.05-o.z)/d.z:1e9; vec3 r=o+d*u; if(abs(r.x)<.018&&(abs(r.y-.11)<.02||abs(r.y-vS.y+.115)<.02)) { lit(vec3(.35),F,.4,.8,.8,0.); return; } discard; }
    n=vec3(h.x,0.,h.z)/.06; if(q==b) n=normalize(h-vec3(0.,h.y<vS.y*.5?.075:vS.y-.085,0.)); vec3 wn=normalize(T*n.x+B*n.y+F*n.z), c; if(q==t){ float u=fract(atan(h.x,h.z)/6.2832+h.y*2.6-uTime*.22), w=fwidth(h.y)*2.6+.004; vec3 rd=vec3(.55,.012,.016), bl=vec3(.012,.05,.36); c=mix(vec3(.80,.79,.74),u<.5?rd:bl,smoothstep(.0,w,.13-abs(fract(u*2.)-.5)*.5)); lit(c,wn,.12,0.,1.,vD.w*mix(.12,1.5,uNight)); } else lit(vec3(.62,.61,.59),wn,.22,.9,1.,0.); return; }
  bool metal=st>3.5&&st<4.5, words=st>4.5&&st<5.5, alone=metal||words||st>7.4, raised=st>.5&&st<1.5, box=st>1.5&&st<2.5, shape=st>2.5&&st<3.5; float D=metal||shape?vS.z:raised?min(.045,vS.z*.55):0.; // D: how far the letters stand out
  if(side){ if(alone||shape) discard; if(raised&&vZ<D) discard; vec3 c=box?(k1<.45?vec3(.045):k1<.75?vec3(.42,.42,.41):board*.55):board*.72; float j=box?1.-smoothstep(.002,.002+px,abs(fract(m.x/2.44+.5)-.5)*2.44):0.; c*=(1.-.6*j)*(.82+.25*m_vno(vec2(dot(vWpos.xy,T.xy)*3.+m.x,vWpos.z*4.),82.)); c=mix(c,vec3(.13,.115,.09),.35*smoothstep(.5,.85,m_vno(vWpos.xy*7.+vWpos.z*3.,83.))); lit(c,N,box?.42:.6,box&&k1>.45&&k1<.75?.5:0.,.9,0.); return; }
  float d=shape?shapeAt(m):inkAt(m), z=0.; bool face=d>0., wall=false; vec2 n2=vec2(0.); vec3 v=vec3(dot(V,T),V.z,max(dot(V,F),.03));
#ifndef OUT2_OFF
  if(D>0.&&dist<30.){ if(!face){ vec2 k=-v.xy/v.z; float L=length(k)+1e-4, lo=shape?.004:g_m*.35; for(int i=0;i<10;i++){ float s=max(-d,lo)/L; if(z+s>D){ z=D; break; } z+=s; vec2 q=m+k*z; d=shape?shapeAt(q):inkAt(q); if(d>0.){ wall=true; break; } } m+=k*z; if(wall){ vec2 h=vec2(shape?.004:g_m,0.); n2=-normalize((shape?vec2(shapeAt(m+h.xy)-shapeAt(m-h.xy),shapeAt(m+h.yx)-shapeAt(m-h.yx)):vec2(inkAt(m+h.xy)-inkAt(m-h.xy),inkAt(m+h.yx)-inkAt(m-h.yx)))+1e-5); } } }
  else
#endif
  if(!face&&!alone) z=D;
  if(shape){ if(!face&&!wall) discard; if(wall){ lit(mix(board,vec3(.05),.5)*.7,normalize(T*n2.x+B*n2.y+F*.1),.6,0.,.9,0.); return; } }
  if(alone&&!face&&!wall&&st<6.){ // nothing here but the wall; at night some of these letters stand in the light of tubes behind them
#ifndef OUT2_OFF
    float h=smoothstep(-8.8*g_m,0.,inkAt(vQ.zw)); if(metal&&on>.3&&dist<45.&&ignW(gl_FragCoord.xy+31.)<h*h*.7){ gl_FragColor=vec4(vec3(1.,.80,.56)*1.5*on,1.); gB=vec4(.5,.5,1.,0.); return; }
#endif
    discard; }
  float e0=shape?d:0., a=smoothstep(-px,px,shape?inkAt(m):D>0.?(face?1.:-1.):d), w=m_vno(m*vec2(3.,2.)+own*70.,84.), ex=shape?e0:min(vS.x*.5-abs(m.x),min(m.y,vS.y-m.y)), run=m_vno(vec2(m.x*13.+own*50.,m.y*.6),85.), glow=0., r=.5, mt=0., ao=1.; vec3 c=board, n=vec3(0.,0.,1.), extra=vec3(0.);
  if(st>9.5){ // two sheets behind the pane, typed
    vec2 q=vec2(abs(m.x)-.125,m.y-vS.y*.5); if(abs(q.x)>.108||abs(q.y)>.14) discard; vec2 l=vec2(m.x+(m.x>0.?-.02:.23),.14-q.y); float row=floor(l.y/.0085), x=l.x/.0055, wd=m_vno(vec2(floor(x*.35),row),88.), tx=step(.42,wd)*step(.012,l.x)*step(l.x,.165+.02*m_vno(vec2(row,own*9.),89.))*step(.022,l.y)*step(l.y,.262), tl=step(abs(l.y-.013),.0045)*step(abs(l.x-.104),.05)*step(.3,m_vno(vec2(l.x*160.,1.),90.)), pr=step(.184,l.x)*step(l.x,.2)*step(.022,l.y)*step(l.y,.262)*step(.3,wd), k=clamp(.004/px,0.,1.); vec3 pc=mix(vec3(.74,.72,.66),vec3(.10),max(max(tx*step(.45,abs(fract(l.y/.0085)-.0)),pr*.7),tl)*mix(.35,.8,k)*mix(.5,1.,k)); lit(pc,F,.6,0.,1.,vD.w*mix(.06,.35,uNight)); return; }
  if(st>8.5){ vec3 pc=mix(board,ink,a)*(.93+.1*w); float tape=step(abs(abs(m.x)-vS.x*.5+.03),.012)*step(min(m.y,vS.y-m.y),.05); lit(mix(pc,vec3(.62,.60,.52),tape*.6),normalize(F+T*(w-.5)*.08+B*(run-.5)*.05),.42,0.,1.,vD.w*uNight*.2); return; }
  if(st>7.4){ // a word bent from tubes: they follow the edge of the letters, black where the glass is painted over, and light the air round them
    float t=abs(d-.004), f=smoothstep(.0042+px*.7,.0024,t); vec3 tc=ink*mix(2.6,3.2,uNight)*vD.w;
#ifndef OUT2_OFF
    if(f<.5){ if(ignW(gl_FragCoord.xy+17.)<exp(-t*46.)*.34*vD.w*mix(.6,1.,uNight)&&t<8.*g_m){ gl_FragColor=vec4(tc*.55,1.); gB=vec4(.5,.5,1.,0.); return; } discard; }
#else
    if(f<.3) discard;
#endif
    lit(vec3(.5),F,.2,0.,1.,0.); gl_FragColor.rgb+=mix(tc,vec3(1.)*dot(tc,vec3(.5)),smoothstep(.0022,.0,t)*.55); return; }
  if(st>6.5){ // black board, blue border, red word: little lamps in rows
    vec2 q=abs(m-vec2(0.,vS.y*.5))-vec2(vS.x*.5-.05,vS.y*.5-.05); float b=abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.022), t=abs(d+g_m*.4), dots=mix(1.,.55+.75*smoothstep(.006,.002,length((fract(m/.0125)-.5)*.0125)),clamp(.005/px-.6,0.,1.)), f=smoothstep(.006+px*.7,.0035,t), e=smoothstep(.005+px*.7,.003,b), lamp=vD.w*(k2>.92?.55:1.), nt=mix(1.,1.25,uNight); vec3 rd=mix(vec3(1.,.055,.02),vec3(1.,.35,.75),step(.8,k1)), bl=k1>.55?vec3(.05,.22,1.):rd; c=mix(vec3(.012),vec3(.42,.40,.38),max(f,e)*.4);
    extra=lamp*nt*(rd*(f*2.6*dots+.16*exp(-t*70.))+bl*(e*2.2*dots+.13*exp(-b*70.))); lit(c,F,.25,0.,1.,0.); gl_FragColor.rgb+=extra*(1.-hazeAt(dist)); return; }
  if(words){ if(a<.5) discard; bool gold=st<5.2; lit(ink*(.92+.12*w),N,gold?.3:.5,gold?1.:0.,1.,gold?0.:vD.w*mix(.10,1.35,uNight)); return; } // a number in gold leaf; words in vinyl on a pane, on cloth or as a second line of a sign
  if(metal){ c=ink*(.9+.2*w); mt=1.; r=.26; if(wall){ c*=.7; n=vec3(n2,.12); ao=.75; } float br=m_vno(vec2(m.x*9.,m.y*420.),86.); if(!wall) n=vec3(0.,(br-.5)*.06*clamp(.002/px,0.,1.),1.); }
  else if(box){ // a face of plastic before tubes, held by a frame of metal; stained, and brighter where the tubes are
    float fr=1.-smoothstep(.026,.026+px,ex), tb=.80+.20*cos((g_t>.5?m.y:m.x)*6.2832/.30), seg=floor((m.x/vS.x+.5)*3.), dead=old>.82&&g_t<.5&&seg==floor(k2*2.99)?.14:1., seam=g_t>.5?0.:1.-smoothstep(.001,.001+px,abs(fract(m.x/2.44+.5)-.5)*2.44); vec3 fc=mix(board,ink,a); fc=mix(fc,fc*vec3(.93,.86,.66),old*.45); float bug=smoothstep(.10,.03,m.y)*(.35+.3*w)+.22*smoothstep(.55,.85,run)*old; c=fc*(1.-.45*bug)*(1.-.5*seam); r=.16+.3*bug; glow=(mix(.10,1.45,uNight)*vD.w)*tb*dead*(1.-.55*bug)*mix(.55,1.,smoothstep(.0,.12,ex))*(1.-fr);
    if(fr>0.){ vec3 fm=k1<.45?vec3(.05):k1<.75?vec3(.46,.46,.45):vec3(.32,.31,.29); c=mix(c,fm*(.9+.2*w),fr); mt=k1>.45&&k1<.75?.55*fr:0.; r=mix(r,.38,fr); vec2 g=vec2(vS.x*.5-abs(m.x)<ex+.001?sign(m.x):0.,abs(m.y-vS.y*.5)>vS.y*.5-ex-.001?sign(m.y-vS.y*.5):0.); n=normalize(vec3(g*.55*(smoothstep(.008,.0,ex)-smoothstep(.018,.026,ex))*fr,1.)); } ao=1.-.35*smoothstep(.040,.026,ex)*(1.-fr); }
  else { // a board of wood or sheet metal under many coats of paint
    bool wood=shape||st<.5&&k1<.6; Surf b=plain(m+own*70.,wood?14.:4.,board,wood?.30:.22,st>.5&&!shape?.36:.46); float s1=0., sc=shape?0.:screwAt(m,.030,.9,s1), rim=smoothstep(.007+px,.002,ex), rail=wood&&!shape&&k2<.6?1.:0., sun=old*.35; c=b.c; r=b.r; n=vec3(b.n.xy*.5,1.); ao=b.ao;
    c=mix(c,vec3(dot(c,vec3(.33)))*.6+c*.45+.02,sun); if(rail>0.){ c*=1.-.35*smoothstep(.008+px,.0,abs(ex-.034)); vec2 g=vec2(vS.x*.5-abs(m.x)<ex+.001?sign(m.x):0.,abs(m.y-vS.y*.5)>vS.y*.5-ex-.001?sign(m.y-vS.y*.5):0.); n.xy+=g*.4*smoothstep(.006,.0,ex)-g*.5*(smoothstep(.034,.030,ex)*smoothstep(.022,.026,ex)); } if(shape||k2<.38&&st<.5){ float pin=1.-smoothstep(.0028,.0028+px,abs(ex-(shape?.026:.062))); c=mix(c,ink,pin*clamp(.004/px,0.,1.)); } // a moulded edge, a thin line inside it
    c=mix(c,c*.5+.10,rim*.6); c=mix(c,vec3(.20,.095,.045),s1*.5*old); c=mix(c,vec3(.40,.39,.37),sc*clamp(.004/px,0.,1.)); if(raised&&!face&&!wall){ float near=inkAt(m); ao*=1.-.45*smoothstep(-.03,.0,near); vec3 s=vec3(dot(uSunV,T),uSunV.z,dot(uSunV,F));
#ifndef OUT2_OFF
      if(s.z>.04&&dist<30.) for(int i=1;i<4;i++) gSh=min(gSh,1.-smoothstep(-px*2.,px,inkAt(m+s.xy/s.z*D*float(i)*.3333)));
#endif
      extra=ink*on*(k2<.6?.30:0.)*exp(near*22.); }
    c*=1.-.30*smoothstep(.5,.85,run)*(.4+.6*old); c=mix(c,vec3(.11,.10,.085),.35*smoothstep(.09,.0,m.y)*w);
    float chip=smoothstep(.74-.10*old,.80-.10*old,m_rag(m*vec2(3.1,4.7)+own*90.,87.)*.75+.25*smoothstep(.06,.0,ex)); if(raised){ if(face||wall){ c=ink*(.92+.12*w); r=.30; n=wall?vec3(n2,.05):vec3(0.,0.,1.); if(wall) c*=.42; else glow=on*(k2<.6?1.35:.06); ao=wall?.8:1.; } } else { float worn=a*(1.-.8*chip*old); c=mix(c,ink*(.93+.1*w),worn); r=mix(r,.40,worn); c=mix(c,wood?vec3(.21,.15,.10):vec3(.36,.35,.33),chip*(1.-a)*old*.8); }
    if(st>.2&&st<.4) extra+=c*uNight*vec3(1.,.74,.45)*(.10+.62*smoothstep(-.1,.9,m.y/vS.y))*(.55+.45*cos(m.x*6.2832/1.7)); } // lamps over the board
  lit(c,normalize(T*n.x+B*n.y+F*max(n.z,.0)),r,mt,ao,glow); gl_FragColor.rgb+=extra*(1.-hazeAt(dist)); }`;
