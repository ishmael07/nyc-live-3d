// How a car looks from two metres: shut lines, lamps with depth, grilles, plates in recesses, lacquer over metal flakes, dust, dents, stickers, and dark glass with seats behind it.
// Everything is drawn from the place on the body (metres in the frame of the car), so it stays sharp and costs no triangles. gN tilts the normal: that is what makes a drawn edge catch the light.
export const PAINTER = /* glsl */ `
varying vec3 vKit, vCp, vCn, vCe; varying vec2 vCu; varying vec4 vDrive; varying float vWhat; flat varying vec2 vCs; varying vec3 vWdir; flat varying vec4 vFlag, vPick; uniform float uGlow; uniform sampler2D uDecal, uGrime; uniform vec4 uC[9], uKa, uKb;
// uC: 0 xf xb W H | 1 front axle, rear axle, r, floor | 2 door edges, belt at the middle | 3 cabin xA xB xC xD | 4 Wb Wr dlo below, dlo above | 5 front lamp | 6 rear lamp | 7 grille half width, z0, z1, - | 8 rear plate z, rear bumper z, badge z, -
// uKa: van, truck, plastic sills, load bed | uKb: sliding door, tailgate, off-roader, older car. vFlag: taxi, police, turn signal (1 left, -1 right, 2 both), for hire. vPick: which head lamp, tail lamp, grille, small print
float gR=.5,gM=0.,gCoat=0.,gFilm=0.,gPx=.01,gGap=0.,gSharp=0.; vec3 gE=vec3(0.), gN=vec3(0.); // gFilm: how dull the dust makes the clear coat
float ln(float d,float w,float px){ return clamp((w-abs(d))/max(px,1e-4)+.5,0.,1.)*min(1.,2.4*w/max(px,1e-4)); }
float fill(float d,float px){ return clamp(.5-d/max(px,1e-4),0.,1.); }
float rbox(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
/** A shut line: dark inside, both edges rolled inwards. d = distance, g = the way d grows. */
void shut(float d,vec3 g,float on){ gGap=max(gGap,ln(d,.0026,gPx)*on);
#ifdef NEAR
  gN-=g*sign(d)*.42*on*gSharp*min(1.,2.2e-5/(gPx*gPx))*exp(-d*d/3.2e-5);
#endif
}
/** A crease in the metal: above it the light of the sky, below it a shade. */
void crease(float d,vec3 g,float k,float up,float dn){
#ifdef NEAR
  gN+=g*k*clamp(abs(d)/gPx,0.,1.)*(d>0.?exp(-d/up):-exp(d/dn));
#endif
}
/** Walls of a hollow with the outline q, b (half sizes); k < 0 stands out instead. */
void dish(vec2 q,vec2 b,vec3 X,vec3 Z,float w,float k){
#ifdef NEAR
  vec2 e=abs(q)-b; float d=max(e.x,e.y); gN-=(e.x>e.y?X*sign(q.x):Z*sign(q.y))*k*gSharp*exp(-d*d/(w*w));
#endif
}
bool slab(vec3 p,vec3 d,vec3 a,vec3 b,inout float t){ vec3 q=(a-p)/d,r=(b-p)/d,lo=min(q,r),hi=max(q,r); float n=max(max(lo.x,lo.y),lo.z),f=min(min(hi.x,hi.y),hi.z); if(n<f&&n>0.&&n<t){ t=n; return true; } return false; }
vec3 skyTo(vec3 w){
#if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_PMREM)
  return textureLod(envMap,envMapRotation*w,roughnessToMip(.3)).rgb*envMapIntensity;
#else
  return vec3(.5);
#endif
}
/** A direction of the car in the world. */
vec3 around(vec3 l){ return vec3(vWdir.x*l.x-vWdir.y*l.y,vWdir.y*l.x+vWdir.x*l.y,l.z); }
vec4 cellPx(vec4 r,float i,float cols,vec2 q){ vec2 o=vec2(r.x+(mod(i,cols)+clamp(q.x,.012,.988))*r.z,r.y+(floor(i/cols)+1.-clamp(q.y,.02,.98))*r.w); return texture2D(uDecal,vec2(o.x/1024.,1.-o.y/1280.)); }
bool in1(vec2 q){ return q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.; }
/** What is behind the glass: seats, somebody at the wheel, a partition in cabs, and the street through the windows on the other side. */
vec3 cabin(vec3 p,vec3 d){
  float belt=uC[2].w,H=uC[0].w,wb=uC[4].x-.03; vec3 amb=skyTo(vec3(0.,0.,1.))*.062; d+=vec3(1e-4); bool van=uKa.x>.5; float back=van?uC[4].z-.35:uC[3].y+.32,front=uC[3].x-.28;
  float ty=((d.y>0.?wb:-wb)-p.y)/d.y,tz=((d.z>0.?H-.06:.42)-p.z)/d.z,tx=((d.x>0.?front:back)-p.x)/d.x; if(tx<0.) tx=1e3; if(ty<0.) ty=1e3; if(tz<0.) tz=1e3; float t=min(min(tx,ty),tz); vec3 c=amb*.35; float t0=t; float xs=uC[2].y+.05; vec3 leather=mix(vec3(.10,.095,.09),vec3(.34,.29,.23),step(.72,fract(vCs.y*5.3)));
  for(int i=0;i<2;i++){ float y=i==0?.38:-.38; if(slab(p,d,vec3(xs-.10,y-.24,.42),vec3(xs+.02,y+.24,H*.5+.34),t)){ vec3 e=p+d*t; c=leather*amb*(1.1+1.4*(e.z-.5))*(1.-.35*smoothstep(.10,.115,abs(e.y-y))); } if(slab(p,d,vec3(xs-.08,y-.13,H*.5+.37),vec3(xs+.0,y+.13,H*.5+.55),t)) c=leather*amb*2.6; }
  if(!van){ if(slab(p,d,vec3(uC[2].z-.02,-.62,.42),vec3(uC[2].z+.12,.62,H*.5+.30),t)){ vec3 e=p+d*t; c=leather*amb*(1.+1.3*(e.z-.5))*(1.-.4*exp(-pow(abs(abs(e.y)-.21)/.012,2.))); } for(int i=0;i<2;i++){ float y=i==0?.36:-.36; if(slab(p,d,vec3(uC[2].z+.0,y-.12,H*.5+.30),vec3(uC[2].z+.09,y+.12,H*.5+.44),t)) c=leather*amb*2.3; } }
  if(slab(p,d,vec3(uC[3].x-.62,-.8,.5),vec3(uC[3].x-.2,.8,belt+.015),t)) c=vec3(.05)*amb*2.;
#ifdef NEAR
  { float x=xs+.50, s=(x-p.x)/(d.x-.38*d.z), k=(x-p.x+.38*(p.z-H*.5-.18))/(d.x-.38*d.z); if(k>0.&&k<t){ vec3 e=p+d*k; float r=length(vec2(e.y-.38,(e.z-H*.5-.18)*1.07)); if(abs(r-.175)<.014||(r<.17&&abs(e.z-H*.5-.18)<.022)||r<.05){ t=k; c=vec3(.045)*amb*2.4; } } }
  if(vFlag.x>.5){ float k=(xs-.16-p.x)/d.x; if(k>0.&&k<t){ vec3 e=p+d*k; bool fr=abs(e.y)>.60||abs(e.y)<.02||e.z>H-.17||abs(e.z-belt-.02)<.018; if(e.z<belt){ t=k; c=vec3(.10)*amb; } else if(fr){ t=k; c=vec3(.16)*amb*2.; } } }
#endif
  if(vDrive.z>.5){ vec3 o=(p-vec3(xs+.12,.38,H*.5+.16))/vec3(.13,.21,.30),e=d/vec3(.13,.21,.30); float b=dot(o,e),q=dot(e,e),h=b*b-q*(dot(o,o)-1.); if(h>0.){ float s=(-b-sqrt(h))/q; if(s>0.&&s<t){ t=s; c=mix(vec3(.10,.12,.2),vec3(.35,.12,.10),fract(vCs.y*9.1))*amb*1.6; } } o=(p-vec3(xs+.15,.38,H*.5+.58))/vec3(.10,.085,.125); e=d/vec3(.10,.085,.125); b=dot(o,e); q=dot(e,e); h=b*b-q*(dot(o,o)-1.); if(h>0.){ float s=(-b-sqrt(h))/q; if(s>0.&&s<t){ t=s; vec3 a=p+d*s; c=mix(mix(vec3(.62,.42,.32),vec3(.22,.13,.09),fract(vCs.y*3.7)),vec3(.03,.025,.02),step(H*.5+.63,a.z+(xs+.15-a.x)*.7))*amb*3.; } } }
  if(t<t0) return c; vec3 e=p+d*t; float out_=0.; if(t==ty) out_=smoothstep(belt+.03,belt+.06,e.z)*smoothstep(H-.13,H-.17,e.z)*smoothstep(.045,.06,abs(e.x-uC[2].y))*step(uC[4].z+.1,e.x)*step(e.x,uC[3].x-.35); else if(t==tx) out_=d.x>0.?smoothstep(belt+.05,belt+.09,e.z)*step(abs(e.y),uC[4].y+.12):van?0.:smoothstep(belt+.05,belt+.09,e.z)*step(abs(e.y),uC[4].y); else c=e.z>1.?vec3(.32)*amb*2.2:amb*.25;
  vec3 w=normalize(around(d)); return mix(c,skyTo(w)*mix(.30,.62,smoothstep(-.1,.5,w.z))*vec3(.62,.70,.68),out_); }

/** Head lamp: outline by drawing, chrome and lenses set back behind the clear cover. q runs outwards round the corner. */
void headLamp(inout vec3 c,vec3 p,vec3 n,vec3 V,float a,float sy,float px){
  float q=a+max(0.,uC[0].x-.10-p.x)*.62, f=vPick.x, flat_=max(uKb.z,uKb.w); vec4 L=uC[5]; float w=L.y-L.x, u=(q-L.x)/w, up=(1.-flat_)*(1.-uKa.x), z0=L.z+.035*u*up, z1=L.w+(.045*u-.05*(1.-u)*(1.-u))*up, h=z1-z0, zm=(z0+z1)*.5, d, d2=1e3;
  if(f<.5||f>4.5) d=max(max(L.x-q+(p.z-z0)*.5,q-L.y),max(z0-p.z,p.z-z1)); // swept wedge
  else if(f<1.5){ z0=mix(z0,z1,.55); h=z1-z0; zm=(z0+z1)*.5; d=max(max(L.x-.10-q+(p.z-z0)*.6,q-L.y),max(z0-p.z,p.z-z1)); d2=rbox(vec2(q-mix(L.x,L.y,.60),p.z-(L.z-.075)),vec2(.115,.045),.03); } // a thin eye above, the real lamp in the bumper
  else if(f<2.5) d=rbox(vec2(q-(L.x+L.y)*.5,p.z-zm),vec2(w*.5,h*.5),.018); // plain rectangle
  else if(f<3.5) d=length(vec2(q-mix(L.x,L.y,.42),p.z-zm))-max(h*.62,.082); // round
  else { d=max(max(L.x-q+(p.z-z0)*.5,q-L.y),max(z0-p.z,p.z-z1)); d=min(d,rbox(vec2(q-mix(L.x,L.y,.90),p.z-(z0-.05)),vec2(.032,.085),.02)); } // with a hook into the bumper
  float dm=min(d,d2),in_=fill(dm,px); shut(dm,vec3(0.,0.,p.z>zm?1.:-1.),1.); if(in_<=0.) return; gGap*=1.-in_;
  vec3 T=vec3(-abs(n.y),sy*n.x,0.); T/=max(length(T),.05); float k=.040/max(-dot(V,n),.42); vec2 s=vec2(dot(V,T)*k,V.z*k); // the inner parts lie four centimetres back
  vec2 i=vec2(q+s.x,p.z+s.y); bool low_=d2<d; vec3 l; float lens=0.,drl=0.; float U=(i.x-L.x)/w; vec3 sky=skyTo(normalize(around(reflect(V,normalize(n+vec3(0.,0.,.35))))));
  float cells=smoothstep(.62,.98,fract((U*1.3+(i.y-z0)*2.6)*8.)); l=vec3(.012,.013,.016)+sky*mix(.05,.24,cells); float R=min(h*.40,.050); vec2 b1=vec2(i.x-mix(L.x,L.y,.36),i.y-mix(z0,z1,.52)),b2=vec2(i.x-mix(L.x,L.y,.70),i.y-mix(z0,z1,.55));
  if(low_){ b1=vec2(i.x-mix(L.x,L.y,.60)+.052,i.y-L.z+.075); b2=b1-vec2(.104,0.); R=.036; } else if(f>4.5){ float cx=clamp(floor(U*3.),0.,2.); b1=vec2(i.x-(L.x+w*(cx+.5)/3.),i.y-zm); b2=vec2(9.); R=min(h*.33,.040); } else if(f>2.5&&f<3.5){ b1=vec2(i.x-mix(L.x,L.y,.42),i.y-zm); b2=vec2(9.); R=max(h*.62,.082)*.5; } else if(f>.5&&f<1.5){ b1=b2=vec2(9.); }
  for(int j=0;j<2;j++){ vec2 b=j==0?b1:b2; float r=length(b)/R; if(r<1.45){ vec2 e=b/R; l=mix(l,vec3(.03)+sky*.55*smoothstep(-.8,1.1,e.y),fill((r-1.32)*R,px)); l=mix(l,vec3(.006),fill((r-1.14)*R,px)); if(r<1.){ vec3 ns=normalize(vec3(0.,0.,e.y*.8)+T*e.x*.8+n*sqrt(max(0.,1.-dot(e,e)*.64))); vec3 g=skyTo(normalize(around(refract(V,ns,.72))*vec3(-1.,-1.,-1.))); l=mix(l,vec3(.015,.018,.024)+g*vec3(.20,.23,.27)+vec3(.10)*exp(-dot(e-vec2(-.3,.35),e-vec2(-.3,.35))*14.),fill((r-1.)*R,px)); lens=max(lens,fill((r-1.)*R,px)); } } }
  if(!low_){ if(f<.5) drl=max(ln(i.y-z0-.014,.0065,px),ln(i.x-L.y+.032,.0065,px)*step(z0,i.y)); else if(f<1.5) drl=ln(i.y-zm,h*.24,px); else if(f<2.5) drl=0.; else if(f<3.5) drl=ln(length(b1)/R-1.62,.09,px/R); else if(f<4.5) drl=max(ln(i.x-mix(L.x,L.y,.90),.010,px)*step(z0-.12,i.y),ln(i.y-z1+.016,.006,px)); else drl=ln(i.y-z1+.013,.0055,px); }
  l=mix(l,vec3(.80,.83,.87)*(.25+sky*.5),drl*.85); float amber=smoothstep(.915,.93,(q-L.x)/w)*(low_?0.:1.)*(1.-step(.5,f)*step(f,1.5))*smoothstep(z0+.012,z0+.018,p.z)*smoothstep(z1-.012,z1-.02,p.z); l=mix(l,vec3(.42,.12,.012)*(.5+cells),amber*.8);
  float sig=(vFlag.z>1.5||vFlag.z*sy>.5)?1.:0.; c=mix(c,l,in_); gR=mix(gR,.09,in_); gM*=1.-in_; gCoat=max(gCoat,in_); gFilm*=1.-.6*in_; dish(vec2(0.,p.z-zm),vec2(9.,h*.5),T,vec3(0.,0.,1.),.006,.35*step(1e2,d2));
  gE+=in_*vDrive.z*(vec3(1.,.96,.9)*lens*(.10+7.*uGlow)+vec3(1.,.97,.92)*clamp(drl,0.,1.)*(1.-sig)*(.9+1.2*uGlow))+in_*sig*vec3(6.,1.9,.08)*max(amber,(f>.5&&f<1.5)||f>3.5?drl:0.); }

/** Tail lamp: red cover over cells and light bars, the reversing lamp, the turn signal. */
void tailLamp(inout vec3 c,vec3 p,vec3 n,vec3 V,float a,float sy,float px){
  float q=a+max(0.,p.x-uC[0].y-.05)*.8, f=vPick.y; vec4 L=uC[6]; float w=max(L.y-L.x,.01), h=L.w-L.z, u=(q-L.x)/w, d, m;
  if(f<.5) d=max(max(L.x-q,q-L.y),max(L.z-p.z+.02*u,p.z-L.w)); else if(f<1.5) d=rbox(vec2(q-(L.x+L.y)*.5,p.z-(L.z+L.w)*.5),vec2(w*.5,h*.5),.03);
  else if(f<2.5){ d=max(max(L.x+w*.35-q,q-L.y),max(L.z-p.z,p.z-L.w)); d=min(d,max(q-L.y,abs(p.z-L.w+.030)-.020)); } else if(f<3.5) d=max(max(L.x+w*.46-q-(p.z-L.z)*.10,q-L.y),max(L.z-.03-p.z,p.z-L.w-.055));
  else if(f<4.5) d=rbox(vec2(q-(L.x+L.y)*.5-w*.12,p.z-(L.z+L.w)*.5),vec2(w*.38,h*.52),.012); else d=min(max(max(L.x+w*.55-q,q-L.y),max(L.z-p.z,p.z-L.w)),max(max(L.x-q,q-L.y),max(L.z-p.z,p.z-L.z-h*.42)));
  float in_=fill(d,px); vec3 T=vec3(abs(n.y),-sy*n.x,0.); T/=max(length(T),.05); shut(d,vec3(0.,0.,p.z>(L.z+L.w)*.5?1.:-1.),1.); if(in_<=0.) return; gGap*=1.-in_;
  float k=.035/max(-dot(V,n),.28); vec2 i=vec2(q+dot(V,T)*k,p.z+V.z*k); float U=(i.x-L.x)/w,Z=(i.y-L.z)/h; vec2 e=fract(i/.0125)-.5; float near_=smoothstep(.010,.003,px), facet=mix(.55,.35+1.3*max(0.,.5-abs(e.x)-abs(e.y)+.2),near_), wall=smoothstep(.0,.012,-d-.35*k*.2);
  vec3 sky=skyTo(normalize(around(reflect(V,n)))); vec3 l=mix(vec3(.020,.001,.0015),vec3(.34,.010,.012),facet)*(.45+.55*wall)+vec3(.10,.002,.002)*sky; float bar=0.,rev=0.,sg=0.;
  if(f<.5){ rev=step(.08,U)*step(U,.36)*step(.16,Z)*step(Z,.50); bar=max(ln(i.y-L.w+.022,.008,px),ln(i.y-L.w+.050,.008,px)); sg=step(.62,U)*step(Z,.45); } else if(f<1.5){ float o=abs(d+.024); bar=ln(o,.0075,px)*step(.0,1.-step(.92,U)*0.); rev=step(.18,U)*step(U,.52)*step(.34,Z)*step(Z,.60); sg=step(.58,U)*step(.34,Z)*step(Z,.60); }
  else if(f<2.5){ bar=max(ln(i.y-L.w+.030,.009,px),step(.42,U)*ln(i.y-L.z-.022,.008,px)); rev=step(.44,U)*step(U,.66)*step(.24,Z)*step(Z,.52); sg=step(.70,U)*step(.24,Z)*step(Z,.52); } else if(f<3.5){ bar=max(ln(i.x-L.y+.030,.009,px),ln(i.x-L.x-w*.56,.006,px)); rev=step(.02,Z)*step(Z,.24); sg=step(.27,Z)*step(Z,.48); }
  else if(f<4.5){ vec2 o=vec2(q-(L.x+L.y)*.5-w*.12,i.y-mix(L.z,L.w,.72)),r=vec2(o.x,i.y-mix(L.z,L.w,.22)); bar=fill(length(o)-h*.20,px); rev=fill(rbox(r,vec2(w*.26,h*.12),.01),px); sg=fill(rbox(vec2(r.x,i.y-mix(L.z,L.w,.45)),vec2(w*.28,h*.06),.005),px); } else { bar=max(ln(i.y-L.z-.018,.008,px),ln(i.x-L.y+.022,.008,px)*step(.3,Z)); rev=step(.60,U)*step(U,.80)*step(.52,Z)*step(Z,.80); sg=step(.60,U)*step(U,.9)*step(.84,Z); }
  float yel=step(.45,fract(vCs.y*13.7)); l=mix(l,(vec3(.62,.63,.64)*(.35+.8*facet)+.15)*(.3+sky*.7),rev); l=mix(l,mix(l,vec3(.55,.17,.02)*(.4+facet),yel),sg); l=mix(l,vec3(.60,.022,.022),bar*.8); m=(vFlag.z>1.5||vFlag.z*sy>.5)?1.:0.;
  c=mix(c,l,in_); gR=mix(gR,.07,in_); gM*=1.-in_; gCoat=max(gCoat,in_); gFilm*=1.-.5*in_; dish(vec2(0.,p.z-(L.z+L.w)*.5),vec2(9.,h*.5),T,vec3(0.,0.,1.),.007,-.30);
  gE+=in_*(vec3(1.,.020,.010)*((1.-rev)*(vDrive.y*(.55+.9*facet)+vDrive.z*uGlow*.32*(.4+facet))+bar*(vDrive.y*2.6+vDrive.z*(.18+uGlow*1.5)))+sg*m*mix(vec3(2.6,.06,.03),vec3(5.5,1.7,.07),yel)); }

/** Opening for the radiator and the lower one in the bumper, with slats in front of the dark. */
void grille(inout vec3 c,vec3 p,vec3 n,vec3 V,float a,float px){
  float f=vPick.z,z0=uC[7].y,z1=uC[7].z,gw=uC[7].x,flo=uC[1].w,W=uC[0].z,g1=1e3; float taper=f>3.5?0.:.32;
  if(f>.5) g1=max(a-gw+(z1-p.z)*taper,max(z0-p.z,p.z-z1)); float zt=f<.5?flo+.27:flo+.20, g2=max(a-(W-.30)+(p.z-flo)*.4,max(flo+.07-p.z,p.z-zt)); float g=min(g1,g2),gi=fill(g,px); bool main_=g1<g2;
  float zc=main_?(z0+z1)*.5:(flo+.07+zt)*.5; dish(vec2(a,p.z-zc),vec2(main_?gw:W-.32,main_?(z1-z0)*.5:(zt-flo-.07)*.5),vec3(0.,p.y<0.?-1.:1.,0.),vec3(0.,0.,1.),.010,.55); if(gi<=0.&&g1>.03) return;
  float k=.045/max(-dot(V,n),.25); vec2 b=vec2(p.y,p.z)+V.yz*k; float far=smoothstep(.006,.022,px),bar=0.,lit=.5+.5*smoothstep(z0,z1,p.z); vec3 sky=skyTo(normalize(around(reflect(V,vec3(1.,0.,.25)))));
  vec3 gc=vec3(.004)+vec3(.010,.011,.012)*step(.5,fract(b.y/.012))*(1.-far), met=vec3(.055,.057,.060); float s=0.,r_=.5,m_=0.;
  if(main_&&f>1.5&&f<2.5){ s=fract(p.z/.052); bar=smoothstep(.52,.60,abs(s-.5)*2.); met=vec3(.40,.42,.44)*(.35+.9*s); m_=.9; r_=.2; } // broad bright bars
  else if(main_&&f>2.5&&f<3.5){ vec2 h=vec2(p.y,p.z)/.030; h.x+=.5*mod(floor(h.y),2.); vec2 e=abs(fract(h)-.5); bar=smoothstep(.34,.42,max(e.x*1.0+e.y*.5,e.y)); } // honeycomb
  else if(main_&&f>3.5){ s=fract(p.y/.098+.5); bar=smoothstep(.40,.46,abs(s-.5)+max(0.,abs(p.z-zc)-(z1-z0)*.5+.02)*3.); met=c; m_=0.; r_=gR; if(abs(p.y)>.44) bar=1.; } // upright slots in body colour
  else { s=fract(p.z/.028); bar=smoothstep(.45,.62,abs(s-.5)*2.); met=vec3(.030,.031,.033)*(.4+1.3*s); }
  gc=mix(gc,met,bar*(1.-far)+far*.42); gc*=main_?lit:.8; float skin_=main_&&f>3.5?bar:0.; c=mix(c,gc,gi*(1.-skin_)); gR=mix(gR,mix(.55,r_,bar),gi*(1.-skin_)); gM=mix(gM,m_*bar,gi*(1.-skin_)); gCoat*=1.-gi*(1.-skin_); gFilm*=1.-gi;
  if(f>.5&&f<3.5){ float wd=f>1.5&&f<2.5?.013:.006, rim=ln(g1+wd*.4,wd,px)*step(g1,g2+.02), dark=f>2.5?1.:step(.66,fract(vCs.y*7.7)); c=mix(c,mix(vec3(.55,.57,.59),vec3(.012),dark),rim); gM=mix(gM,.95*(1.-dark),rim); gR=mix(gR,.16,rim); } }

/** The sign of a firm on a van or a truck, or what somebody sprayed there, and the dirt of the road up its sides. */
vec3 firm(vec3 c,vec3 p,vec3 n,float dirty,vec4 gr,float s1,bool tr){ float i=mod(vCs.x,7.); vec2 q=vec2((p.x+(tr?1.1:.95))/(tr?3.8:2.7)+.5,(p.z-(tr?2.45:1.88))/(tr?.95:.68)+.5); if(p.y>0.) q.x=1.-q.x; if(abs(n.y)>.7&&i<4.&&in1(q)){ vec4 s=cellPx(vec4(0.,512.,512.,128.),i,2.,q); c=mix(c,s.rgb,s.a*.92); }
  float tg=mod(vCs.x,tr?5.:9.); q=vec2((p.x+1.0)/(tr?3.4:2.5)+.5+s1*.3-.15,(p.z-(tr?1.75:1.5))/(tr?1.45:1.05)+.5); if(p.y>0.) q.x=1.-q.x; if(abs(n.x)>.7) q=vec2(p.y/2.2*-sign(n.x)+.5,(p.z-1.9)/1.1+.5); if(tg<2.&&in1(q)&&(abs(n.y)>.7||n.x<-.7)){ vec4 s=cellPx(vec4(0.,768.,512.,256.),tg,2.,q); c=mix(c,s.rgb,s.a*.88); }
  float dn=smoothstep(3.3,1.0,p.z); return tr?mix(c,vec3(.13,.122,.112),dirty*(.18*gr.r+.30*gr.g*smoothstep(3.38,2.6,p.z)+.45*dn*dn*gr.r+.10)):c; }
vec3 paintCar(vec3 paint){
  vec3 p=vCp,n=normalize(vCn),c=paint; float a=abs(p.y),sy=p.y<0.?-1.:1.,part=floor(vKit.z+.5),px=clamp(max(length(dFdx(p)),length(dFdy(p))),2e-4,.2); gPx=px; gSharp=smoothstep(.016,.004,px); vec4 sd=fract(vCs.x*vec4(.6180340,.7548777,.5698403,.4142136)+vec4(.13,.37,.71,.29));
  bool van=uKa.x>.5,truck_=uKa.y>.5,clad=uKa.z>.5,bed=uKa.w>.5,slide=uKb.x>.5,gate=uKb.y>.5,rough_=uKb.z>.5,old=uKb.w>.5,cab=vFlag.x>.5,cop=vFlag.y>.5; float xf=uC[0].x,xb=uC[0].y,W=uC[0].z,flo=uC[1].w,r=uC[1].z,seed=vCs.y; vec3 V=normalize(p-vCe); float black=0.;
  vec4 gr=texture2D(uGrime,vec2(p.x*.42+p.y*.23,p.z*.42+p.y*.31)+sd.xy); float dirty=mix(.18,1.,sd.y*sd.y)*(cop?.4:1.);
  if(part<.5){ gR=vKit.x; gM=vKit.y; c=vColor.rgb; float what=floor(vWhat+.5);
    if(what<.5){ if(vCu.x>.5){ gR=.32; gCoat=1.; } }
    else if(what==5.){ vec2 o=vec2(p.x-(p.x>0.?uC[1].x:uC[1].y),p.z-r); float R=length(o); if(vKit.y<.05){ float s=R/r; c*=1.+.5*ln(s-.955,.006,px/r)+.35*ln(s-.80,.004,px/r); c=mix(c,vec3(.060,.057,.053),.42*dirty*(.35+.65*gr.r)*smoothstep(.70,1.,s)); } else { c*=mix(1.,.62,dirty*gr.r); c=mix(c,vec3(.10,.092,.083),.30*dirty*gr.r); gR=mix(gR,.6,.6*dirty*gr.r); float in_=W+(rough_?.085:truck_&&p.x<0.?.09:0.)-.035-a; c*=mix(.10,1.,exp(-max(in_-.03,0.)*13.)); } }
    else if(what==3.){ float k=mod(vCs.x,8.); if(abs(n.x)>.7){ vec4 s=cellPx(vec4(256.,256.,128.,64.),k,4.,vec2(n.x>0.?.5+p.y/.70:.5-p.y/.70,(p.z-(uC[0].w+.03))/.145)); c=s.rgb; gE=s.rgb*vDrive.w*(.30+1.3*uGlow); } else c=vec3(.75,.7,.55); gR=.35; gM=0.; }
    else if(what==4.){ gR=.5; gM=0.; } else if(what==7.){ gR=.12; gM=0.; gCoat=.6; c*=.55+.6*gr.r; } else if(what==8.){ gR=.4; gM=0.; }
    else if(what==2.) gE=vec3(1.,.03,.02)*(vDrive.z*uGlow*.9+vDrive.y*3.);
    else if(what==6.){ c=firm(c,p,n,dirty,gr,sd.z,true); }
    return c; }
  float metal=step(.012,min(paint.r,min(paint.g,paint.b)))*step(max(paint.r,max(paint.g,paint.b)),.72)*step(sd.w,.86)*(1.-step(.5,vFlag.x+vFlag.y))*(1.-uKa.x);
  gR=.36; gM=.50*metal; gCoat=1.; float flake=hs(floor(p.yz*900.)+floor(p.xx*900.)); c*=1.+(flake-.5)*.16*metal*smoothstep(.0012,.0003,px); c*=1.+.35*metal; // flakes shine like metal under the lacquer
  // nobody has just polished it: spray from the road on the sills and behind the wheels, streaks below the windows, a thin film on top, more on some cars than on others
  float zd=p.z-flo, near_=max(smoothstep(.75,.0,abs(p.x-uC[1].x+r+.25)),smoothstep(.75,.0,abs(p.x-uC[1].y+r+.25)))*smoothstep(.62,.05,zd), rear=smoothstep(-.3,-.8,n.x)*(gate||van?1.:.5);
  gFilm=dirty*clamp(.16*smoothstep(.35,.95,n.z)*(.5+gr.r)+(.35+.75*gr.r)*smoothstep(.55,.02,zd)+.55*near_*(.4+gr.r)+rear*smoothstep(1.3,.2,zd)*.34*(.35+gr.r)+.22*gr.g*step(abs(n.z),.6)*smoothstep(.0,.4,uC[2].w-p.z),0.,1.); vec3 mud=vec3(.118,.112,.104);
  if(part<1.5){
    float h=vCu.x,zb=vCu.y,zr=zd,ra=r+.062,dF=length(vec2(p.x-uC[1].x,p.z-r)),dR=length(vec2(p.x-uC[1].y,p.z-r)); bool side=abs(n.y)>.62&&abs(n.z)<.7,crown=h>1.0001; vec3 Z=vec3(0.,0.,1.),X=vec3(1.,0.,0.);
    black=fill(zr-mix(clad?.115:.045,van?.045:clad?.19:.13,smoothstep(-.1,-.45,n.x)),px); if(clad||rough_) black=max(black,fill(min(dF,dR)-ra-.045,px)*step(.3,abs(n.y))*(rough_?0.:1.));
    if(side){
      float xr=max(uC[2].z,uC[1].y+sqrt(max(0.,(ra+.075)*(ra+.075)-(p.z-r)*(p.z-r)))),sill=clad?.13:.085,lo=step(sill,zr); if(truck_) xr=uC[2].z; float upd=lo*step(p.z,zb+.01); float x0=uC[2].x+(p.z-.6)*.03;
      shut(p.x-x0,X,upd); if(van){ if(p.y<0.) shut(p.x-uC[2].z,X,upd); } else shut(p.x-xr,X,upd); shut(p.x-uC[2].y,X,upd); shut(zr-sill,Z,step(van&&p.y>0.?uC[2].y:xr,p.x)*step(p.x,uC[2].x));
      { float bx=uC[1].x+ra+.10; shut(p.x-bx-(p.z-r)*.12,X,step(p.z,uC[5].z)*step(bx,p.x+.2)*(truck_||rough_?0.:1.)); bx=uC[1].y-ra-.06; shut(p.x-bx-(p.z-r)*.25,X,step(p.z,uC[8].y+.03)*(truck_||bed||rough_?0.:1.)); } // where the bumpers meet the wings
      if(!truck_&&!rough_){ float sh=p.z-zb+(old?.115:.150)+.02*sin(p.x*.7+sd.x*3.); crease(sh,Z,old?.10:.16,.05,.10); float k=mix(.05,.17,sd.z)*(old?0.:1.); crease(p.z-flo-.21-.045*(p.x+1.)*(sd.x-.3),Z,k,.16,.05); if(old){ float st=abs(zr-.36)-.028; black=max(black,fill(st,px)*step(p.x,xf-.5)); c=mix(c,vec3(.45),ln(zr-.36,.006,px)*.8); } }
      if(rough_) crease(p.z-zb+.05,Z,.25,.02,.02); if(van&&!truck_){ float st=abs(zr-.36)-.045; black=max(black,fill(st,px)); if(p.y>0.||p.x<uC[2].z) dish(vec2(p.x+.55,p.z-1.02),vec2(1.35,.13),X,Z,.014,.5); c=firm(c,p,n,dirty,gr,sd.z,false); }
      float fx=uC[1].y-.02,fz=r+ra*1.55; vec2 fq=vec2(p.x-fx,p.z-fz-.02); if(p.y<0.&&!truck_){ float e=rbox(fq,vec2(.078,.068),.022); shut(e,abs(fq.x)>abs(fq.y)?X*sign(fq.x):Z*sign(fq.y),1.); } // fuel door
      if(!van) for(int i=0;i<2;i++){ vec2 e=vec2(p.x-(i==0?uC[2].y:uC[2].z)-.17,p.z-zb+.137)/vec2(.085,.022); float k=exp(-dot(e,e)); c*=1.-.55*k; gN.z-=.25*e.y*k; } // hollow behind the handle
      if(cab&&!truck_){ vec2 q=vec2((p.x-uC[2].y-.09)/(uC[2].x-uC[2].y-.18),(zr-.30)/.20); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ vec4 s=cellPx(vec4(0.,256.,256.,64.),0.,1.,q); c=mix(c,s.rgb,s.a); } q=vec2((p.x-uC[2].z-.24)/.30,(zr-.40)/.13); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ vec4 s=cellPx(vec4(256.,256.,128.,64.),mod(vCs.x,8.),4.,vec2(mix(.19,.81,q.x),q.y)); c=mix(c,vec3(.02),(1.-smoothstep(.2,.6,s.g))); } }
      if(slide){ float e=zr-.62; shut(e,Z,step(uC[1].y-.62,p.x)*step(p.x,uC[2].z+.02)); shut(e-.022,Z,step(uC[1].y-.62,p.x)*step(p.x,uC[2].z+.02)); } // rail of the sliding door
      if(cop){ float s1=fill(abs(zr-.47)-.035,px),s2=fill(abs(zr-.385)-.018,px); c=mix(c,vec3(.02,.10,.42),max(s1,s2)); gM*=1.-max(s1,s2); vec2 q=vec2((p.x-uC[2].y-.02)/(uC[2].x-uC[2].y+.02),(zr-.56)/.17); if(p.y>0.) q.x=1.-q.x; if(in1(q)){ vec4 t=cellPx(vec4(768.,256.,256.,64.),0.,1.,q); c=mix(c,t.rgb,t.a); } }
#ifdef NEAR
      if(!cab&&!cop){ float k=step(.55,sd.w)*step(dirty,2.); vec2 o=vec2(mix(-1.3,1.2,sd.x),uC[2].w-.42+.2*sd.z); vec2 e=(p.xz-o)/mix(.05,.13,sd.y); float g=exp(-dot(e,e)); gN+=k*.34*g*vec3(e.x,0.,e.y)*step(.0,sy*(sd.z-.5)); } // a dent
#endif
      if(dirty>.4&&p.y*(sd.x-.5)>0.){ float s=smoothstep(.35,.75,texture2D(uGrime,vec2(p.x*.55+sd.z,p.z*.9+sd.w)).a)*gSharp*smoothstep(.2,.35,zr)*step(zr,.55); c=mix(c,vec3(.42),s*.55); gCoat*=1.-s; gM*=1.-s; }
    }
    if(bed&&p.x<uC[3].y-.06&&n.z>.55){ black=max(black,step(a,W-.085)*step(xb+.07,p.x)); shut((fract(p.x/.52)-.5)*.52,X,1.); }
    // ---- the bonnet and the plastic below the windscreen
    if(p.x>uC[3].x-.05&&n.z>.35&&p.x<xf-.10&&!truck_){ float hw=W-.105-.07*smoothstep(uC[3].x,xf,p.x); shut(a-hw,vec3(0.,sy,0.),1.); float cr=a-mix(.30,.52,sd.x)-.10*(p.x-1.)*(sd.z-.3); crease(-cr,vec3(0.,-sy,0.),mix(.05,.12,sd.y)*(old||rough_?.5:1.)*smoothstep(xf-.22,xf-.55,p.x),.10,.10);
      if(cab){ vec2 e=vec2(p.x-uC[3].x-.24,p.y+.52); float m=fill(length(e)-.045,px); c=mix(c,vec3(.50,.51,.50),m); c=mix(c,vec3(.75,.55,.04),fill(length(e)-.030,px)); gM=mix(gM,.6,m); } } // the medallion
    if(!truck_){ float cw=fill(abs(p.x-uC[3].x-.02)-(van?.12:.095),px)*step(.4,n.z)*step(a,uC[4].x-.02); black=max(black,cw); if(cw>.5) c*=1.-.7*step(.5,fract(p.y/.026))*gSharp; }
    if(n.x>.12&&p.x>xf-1.2){ // ---- the face
      shut(p.z-uC[5].z+.045,Z,step(uC[5].x-.02,a)*(truck_||rough_?0.:1.)*step(p.x,xf-.05)); crease(p.z-flo-.30,Z,(truck_||rough_)?0.:.22,.03,.06);
      if(!old&&!truck_&&!van&&!rough_){ vec2 e=vec2(a-(W-.17),p.z-flo-.185); float d=rbox(e,vec2(.085,.075),.03); float m=fill(d,px); black=max(black,m); dish(e,vec2(.085,.075),vec3(0.,sy,0.),Z,.012,.6); float fo=fill(length(e-vec2(-.01,0.))-.032,px)*step(.4,sd.z); c=mix(c,vec3(.05)+.16*smoothstep(-.03,.03,e.y),fo); if(fo>.5){ black=0.; gR=.1; gCoat=1.; gM=0.; gE+=vec3(1.,.95,.85)*vDrive.z*uGlow*1.2; } } // pocket with the fog lamp
      if(truck_||van){ float zg=mix(uC[7].y,uC[7].z,.5); } grille(c,p,n,V,a,px); headLamp(c,p,n,V,a,sy,px);
      if(!truck_){ vec2 b=vec2(p.y,p.z-uC[8].z)/vec2(.062,.036); float R=length(b); if(R<1.25&&n.x>.3){ float m=fill((R-1.)*.036,px),ring=m*(1.-fill((R-.72)*.036,px)); c=mix(c,vec3(.015),m); c=mix(c,vec3(.60,.61,.62),max(ring,m*step(abs(b.y),.16)*step(abs(b.x),.9))); gM=mix(gM,.9,m); gR=mix(gR,.18,m); gCoat*=1.-m; gGap*=1.-m; gN+=m*.4*vec3(0.,b.x,b.y)*gSharp; } // a badge that belongs to nobody
        vec2 pq=vec2((p.y+.155)/.31,(p.z-flo-.135)/.155),fq=vec2(p.y,p.z-flo-.2125); float fr=fill(rbox(fq,vec2(.168,.090),.008),px)*step(.5,n.x); c=mix(c,vec3(.012),fr); gCoat*=1.-fr; gM*=1.-fr; gR=mix(gR,.4,fr); if(in1(pq)&&n.x>.6){ float i=cab?28.+mod(vCs.x,4.):vFlag.w>.5?24.+mod(vCs.x,4.):mod(vCs.x*7.+3.,24.); c=cellPx(vec4(0.,0.,128.,64.),i,8.,pq).rgb; gR=.45; gM=0.; gCoat=.25; gGap=0.; black=0.; gFilm*=.6; } } }
    if(n.x<-.12&&p.x<xb+.75){ // ---- the back
      vec4 L=uC[6]; float zp=uC[8].x,zs=uC[8].y; if(!truck_){
        if(van) { shut(p.y,vec3(0.,1.,0.),1.); shut(a-W+.075,vec3(0.,sy,0.),1.); } else if(gate){ shut(a-W+.115,vec3(0.,sy,0.),step(zs,p.z)*(rough_?0.:1.)); shut(p.z-zs,Z,step(a,W-.10)); } else { shut(a-L.x-.09,vec3(0.,sy,0.),step(zs,p.z)*step(p.z,L.w+.2)); shut(p.z-zs,Z,step(a,L.x+.09)); }
        if(!van&&!rough_){ crease(p.z-zs+.055,Z,.30,.035,.05); float rz=flo+(clad?.235:.17); float re=fill(rbox(vec2(a-W+.27,p.z-rz),vec2(.085,.014),.008),px); c=mix(c,vec3(.36,.012,.010)*(.6+.9*step(.5,fract((p.y+p.z)/.008))*gSharp),re); gR=mix(gR,.1,re); black*=1.-re; } } // reflectors in the bumper
      tailLamp(c,p,n,V,a,sy,px);
      if(!truck_){ vec2 fq=vec2(p.y-uC[8].w,p.z-zp-.0775); float rec=fill(rbox(fq,vec2(.235,.105),.02),px)*(van||rough_?0.:1.); c*=1.-rec*(.25+.45*smoothstep(-.02,.11,fq.y)); dish(fq,vec2(.235,.105),vec3(0.,1.,0.),Z,.014,van||rough_?0.:.75); float hd=fill(rbox(fq-vec2(0.,.122),vec2(.25,.011),.006),px)*(gate&&!rough_?1.:0.); float ch=step(.5,sd.x); c=mix(c,mix(vec3(.014),vec3(.52,.54,.55),ch),hd); gM=mix(gM,.9*ch,hd); gR=mix(gR,.2,hd);
        float fr=fill(rbox(fq,vec2(.163,.085),.006),px)*step(n.x,-.5); c=mix(c,vec3(.02),fr*step(.35,sd.z)); vec2 pq=vec2((.155-fq.x)/.31,(p.z-zp)/.155); if(in1(pq)&&n.x<-.55){ float i=cab?28.+mod(vCs.x,4.):vFlag.w>.5?24.+mod(vCs.x,4.):mod(vCs.x*7.+3.,24.); c=cellPx(vec4(0.,0.,128.,64.),i,8.,pq).rgb*(1.-.35*smoothstep(.75,1.,pq.y)); gR=.45; gM=0.; gCoat=.25; gGap=0.; black=0.; gFilm*=.6; gE+=c*vec3(1.,.93,.8)*uGlow*.45*vDrive.z*smoothstep(-.1,1.,pq.y); }
#ifdef NEAR
        if(!van&&!cop){ vec2 t=vec2((-p.y-min(L.x,.60)+.20)/.17,(p.z-L.z+(gate?.115:-.02))/.075); if(in1(t)&&!cab){ vec4 s=cellPx(vec4(0.,448.,128.,64.),mod(vCs.x,8.),8.,t); c=mix(c,vec3(.55,.57,.58),s.a); gM=mix(gM,.9,s.a); gR=mix(gR,.2,s.a); gN.z+=.3*s.a; } if(sd.w<.3&&!cab){ vec2 b=vec2((-p.y-.33)/.24,(p.z-zs+.115)/.062); if(in1(b)){ vec4 s=cellPx(vec4(512.,384.,128.,64.),mod(vCs.x,4.),4.,vec2(b.x,mix(.24,.76,b.y))); c=mix(c,s.rgb,s.a); gCoat*=1.-s.a; gM*=1.-s.a; } } }
#endif
        if(!van&&gate||old){ vec2 b=vec2(p.y,p.z-(old?zp+.24:L.w-.035))/vec2(.055,.032); float R=length(b),m=fill((R-1.)*.032,px)*(rough_?0.:1.),ring=m*(1.-fill((R-.70)*.032,px)); c=mix(c,vec3(.02),m); c=mix(c,vec3(.6),max(ring,m*step(abs(b.y),.16))); gM=mix(gM,.9,m); gR=mix(gR,.2,m); gCoat*=1.-m; } } }
    if(!gate&&!bed&&!van&&n.z>.5&&p.x<uC[3].y+.1){ shut(a-W+.20,vec3(0.,sy,0.),step(p.x,uC[3].y-.02)); shut(p.x-uC[3].y+.03,X,step(a,W-.20)); } // boot lid
    c=mix(c,mud,gFilm*.40); c*=1.-.94*gGap; gCoat*=1.-gGap; gM*=1.-gFilm*.6-gGap*.4; float pl=black*(1.-.35*gFilm); c=mix(c,vec3(.020,.020,.022)+mud*.25*gFilm,black); gR=mix(gR,.62,black); gM*=1.-black; gCoat*=1.-black;
    if(bed&&p.x<uC[3].y-.06&&n.z>.55&&a<W-.085&&p.x>xb+.07){ gR=.82; gCoat=0.; c=vec3(.014)*(1.-.6*gGap); }
    return c; }
  // ---- the cabin: roof, pillars, glass
  float u=vCu.x,v=vCu.y,g=0.,trim=0.,H=uC[0].w; vec3 Z=vec3(0.,0.,1.),X=vec3(1.,0.,0.); c=mix(c,mud,gFilm*.34); gM*=1.-gFilm*.5;
  if(v>=1.001){ if(!cab&&!van&&!cop&&!rough_&&sd.z<.34){ float d=max(a-.40,abs(p.x-mix(uC[3].z,uC[3].w,.36))-.34); trim=fill(d,px); shut(d,a-.40>abs(p.x-mix(uC[3].z,uC[3].w,.36))-.34?vec3(0.,sy,0.):X,1.); } if(!van){ float e=a-uC[4].y+.075; c*=1.-.55*ln(e,.007,px); gN-=vec3(0.,sy,0.)*sign(e)*.4*gSharp*exp(-e*e/1.2e-4); } else crease(abs(fract(p.y/.24)-.5)*.24-.045,vec3(0.,1.,0.)*sign(fract(p.y/.24)-.5),.35,.02,.02); if(rough_&&p.x<.25) { gR=.8; gCoat=0.; gM=0.; c=mix(vec3(.015),c,step(.5,sd.x)); } c*=1.-.9*gGap; c=mix(c,vec3(.012),trim); gR=mix(gR,.07,trim); gM*=1.-trim; gCoat*=1.-gGap; return c; }
  if(van&&!truck_&&u>1.02&&u<2.&&p.x<uC[2].y-.05){ float zp=p.z-1.86; dish(vec2(p.x+1.95,zp),vec2(.82,.36),X,Z,.016,.55); dish(vec2(p.x+.10,zp),vec2(.80,.36),X,Z,.016,.55); if(p.y<0.) shut(p.x-uC[2].z,X,1.); c=firm(c,p,n,dirty,gr,sd.z,false); }
  float e; if(u<1.&&p.x>uC[3].z-.35){ e=max(u-.93,max(.045-v,v-.945)); float d=e*.55; g=fill(d,px); trim=fill(d+.035,px); trim=g*(1.-trim); if(truck_) trim=0.; if(!truck_&&a<.075+.03*(1.-v)&&v>.80) trim=max(trim,g);
#ifdef NEAR
    if(!truck_){ vec2 q=vec2((p.y-.47)/.075,(v-.085)/.10); if(in1(q)&&g>.5){ vec4 s=cellPx(vec4(0.,384.,64.,64.),0.,8.,vec2(q.x,q.y)); if(s.a>.5){ c=s.rgb*.8; gR=.12; gCoat=.5; gM=0.; return c; } } q.x-=1.08; if(in1(q)){ vec4 s=cellPx(vec4(0.,384.,64.,64.),1.,8.,q); if(s.a>.5){ c=s.rgb*.8; gR=.12; gCoat=.5; gM=0.; return c; } } }
#endif
  }
  else if(u<2.02){ float xe=mix(uC[4].z,uC[4].w,v),xs=mix(uC[3].x,uC[3].z,v)-(truck_?.16:.31); float d=max(max(p.x-xs,xe-p.x),max(.075-v,v-.885)*.42); if(!van){ float cut=.10*smoothstep(.5,0.,(xs-p.x)); d=max(d,(.075+cut*0.-v)*.4); } g=fill(d,px); trim=ln(d-.006,.009,px); float bp=max(ln(p.x-uC[2].y,.042,px),van?0.:ln(p.x-uC[2].z+.05-(v-.5)*.10,.022,px)); black=max(bp*g,0.); g*=1.-bp;
    if(!van&&!truck_){ float dr=v-.955; shut(dr*.5,Z,step(xe-.10,p.x)*step(p.x,xs+.06)); shut(p.x-uC[2].y,X,step(.9,v)); } float rub=ln(d+.004,.006,px); black=max(black,rub); g*=1.-rub; dish(vec2(0.,(v-.48)*.42),vec2(9.,.17),X,Z,.006,.6);
    if(!van&&!cab&&!cop&&!rough_&&sd.x<.5){ c=mix(c,vec3(.6),trim); gM=mix(gM,.9,trim); gR=mix(gR,.2,trim); trim=0.; } }
  else if(!van||v<.0){ float d=max((2.16-u)*.6,max(.10-v,v-.90)*.5); g=fill(d,px); trim=g*fill(-(d+.03),px); float rub=ln(d,.005,px); black=max(black,rub); if(gate) { shut((2.10-u)*.6,vec3(0.,sy,0.),1.); }
    if(v>.875&&v<.925&&a<.17){ trim=max(trim,g); gE+=vec3(1.,.02,.01)*vDrive.y*2.2*step(a,.13)*step(.885,v)*step(v,.912); c=mix(c,vec3(.10,.004,.004),1.); } }
  else { float d=max(max(a-uC[4].y+.10,.10-a),max(.16-v,v-.62)*1.2); g=truck_?0.:fill(d,px)*step(.5,fract(seed*5.)); shut(p.y,vec3(0.,1.,0.),1.); if(g<.5&&!truck_) dish(vec2(a-.42,(v-.42)*1.2),vec2(.30,.30),vec3(0.,sy,0.),Z,.012,.5); }
  c*=1.-.93*gGap; gCoat*=1.-gGap; black=max(black,trim); c=mix(c,vec3(.010),black); gR=mix(gR,.16,black); gM*=1.-black; gCoat*=1.-.5*black; g*=1.-trim*step(u,1.);
  if(g>0.){ float f=1.-abs(dot(V,n)); vec3 through=cabin(p,V); bool priv=u>1.02&&p.x<uC[2].y&&(gate||van)&&!cab; float tint=priv?.40:.9; vec3 lay=vec3(0.); // glass; darker behind the front seats
    if(u>2.02&&!van){ float wire=ln((fract(p.z/.034)-.5)*.034,.0011,px)*step(.18,v)*step(v,.84); through*=1.-.4*wire; lay+=vec3(.022,.012,.008)*wire*.4; }
#ifdef NEAR
    if(u>2.02&&!van&&sd.y>.45){ vec2 q=vec2((-p.y-.36)/.15,(v-.14)/.20); if(in1(q)){ vec4 s=cellPx(vec4(0.,384.,64.,64.),2.+mod(vCs.x,6.),8.,q); lay+=s.rgb*s.a*skyTo(vec3(0.,0.,1.))*.22; through*=1.-s.a; } }
#endif
    float film=dirty*(.10+.30*gr.r*smoothstep(.5,.0,v)+.18*gr.g)*.5; lay+=mud*skyTo(vec3(0.,0.,1.))*film*.35; c=mix(c,vec3(.004,.006,.006),g); gR=mix(gR,.03+.05*film,g); gM*=1.-g; gE+=g*(through*tint*(1.-.92*pow(f,4.))*(1.-film)+lay); gCoat*=1.-g; gN*=1.-g; }
  return c; }`;
