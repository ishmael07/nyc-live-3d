// The full-screen passes of the walk mode, all plain WebGL2 fragment shaders.
import { GLSL_SKY } from './atmo.js';
const IGN = 'float ign(vec2 p,float f){ return fract(52.9829189*fract(dot(p+f*5.588238,vec2(.06711056,.00583715)))); }';
const OCT = 'vec3 octD(vec2 e){ e=e*2.-1.; vec3 v=vec3(e,1.-abs(e.x)-abs(e.y)); if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.); return normalize(v); }';
// colours between the passes are kept as sqrt(c/(1+max)), so that one bright pixel cannot flicker
const DEC = 'vec3 dec(vec3 c){ c*=c; return c/max(1.-max(c.r,max(c.g,c.b)),.004); }';
export const QUAD = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
/** Half size, metres. Always the same corner of the four pixels: near and far in turn would make flat walls look rough. */
export const LIN = /* glsl */ `uniform sampler2D tDepth; uniform vec4 uK; void main(){ float d=texelFetch(tDepth,ivec2(gl_FragCoord.xy)*2,0).r; gl_FragColor=vec4(d>=.999999?1e5:uK.x*uK.y/(uK.y-d*(uK.y-uK.x))); }`;
/** Corners get less light (ground truth ambient occlusion, Jimenez 2016) and the last centimetres between a thing and the ground, which no shadow map holds. */
export const GTAO = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec4 uK; uniform vec4 uS; uniform vec3 uSunVw; uniform vec4 uLv[4]; uniform float uLn; ${IGN} // uK: near, far, tan x, tan y; uS: 1/size, frame, radius; uLv: the lamps that throw shadows, as the eye sees them, w: how strong
vec3 at(vec2 uv){ float z=textureLod(t,uv,0.).r; return vec3((uv*2.-1.)*uK.zw*z,-z); }
vec4 pack(float ao,float ct,float z){ float d=clamp(z/400.,0.,.99999); return vec4(ao,ct,floor(d*255.)/255.,fract(d*255.)); }
void main(){ vec3 P=at(vUv); float z=-P.z; if(z>380.){ gl_FragColor=pack(1.,1.,400.); return; } vec2 px=uS.xy;
  vec3 l=P-at(vUv-vec2(px.x,0.)), r=at(vUv+vec2(px.x,0.))-P, d=P-at(vUv-vec2(0.,px.y)), u=at(vUv+vec2(0.,px.y))-P; vec3 N=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u)), V=normalize(-P);
  float R=mix(uS.w,uS.w*3.,smoothstep(8.,90.,z)), n1=ign(gl_FragCoord.xy,uS.z), n2=ign(gl_FragCoord.yx+31.,uS.z), vis=0.; vec2 sr=min(vec2(R)/(uK.zw*z)*.5,vec2(.22,.22*uK.z/uK.w));
  for(int s=0;s<SL;s++){ float ph=(float(s)+n1)*3.14159265/float(SL); vec2 om=vec2(cos(ph),sin(ph)); vec3 D=vec3(om,0.), O=D-dot(D,V)*V, A=normalize(cross(D,V)), pN=N-A*dot(N,A); float lp=length(pN), sg=sign(dot(O,pN)), cN=clamp(dot(pN,V)/max(lp,1e-4),0.,1.), n=sg*acos(cN);
    float h[2]; for(int k=0;k<2;k++){ float sd=k==0?1.:-1., lo=cos(n+sd*1.5707963), hc=lo; for(int j=0;j<ST;j++){ float f=(float(j)+n2)/float(ST); f=f*f; vec2 q=vUv+om*sd*(sr*f+px*1.2); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) break; vec3 S=at(q)-P; float L=length(S); hc=max(hc,mix(lo,dot(S,V)/L,clamp(1.6-1.6*L/R,0.,1.))); } h[k]=acos(clamp(hc,-1.,1.)); }
    float h0=-h[1], h1=h[0]; h0=n+max(h0-n,-1.5707963); h1=n+min(h1-n,1.5707963); vis+=lp*((cN+2.*h0*sin(n)-cos(2.*h0-n))+(cN+2.*h1*sin(n)-cos(2.*h1-n)))*.25; }
  vec3 to=uSunVw; if(uLn>0.){ float b=0.; for(int i=0;i<4;i++){ if(float(i)>=uLn) break; vec3 q=uLv[i].xyz-P; float e=uLv[i].w/(20.+dot(q,q)); if(e>b){ b=e; to=normalize(q); } } } // after dark: towards the lamp that counts most here
  float ct=1.; if(to.z>-2.&&z<70.){ float len=max(.32,z*.035), slope=.006+z*.0008+1.5*(min(abs(l.z),abs(r.z))+min(abs(d.z),abs(u.z))), nl=dot(N,to); if(nl>0.) for(int i=0;i<CT;i++){ float f=(float(i)+n2+.25)/float(CT); vec3 q=P+N*(.004+z*.0012)+to*len*f*f; vec2 c=q.xy/(uK.zw*-q.z)*.5+.5; if(c.x<0.||c.y<0.||c.x>1.||c.y>1.) break; float e=-q.z-textureLod(t,c,0.).r; if(e>slope&&e<.22+z*.01){ ct=smoothstep(.55,1.,f); break; } } }
  gl_FragColor=pack(clamp(vis/float(SL),0.,1.),ct,z); }`;
export const BLURA = /* glsl */ `uniform sampler2D t; float dz(vec4 c){ return (c.b+c.a/255.)*400.; } void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(t,0)-1; vec4 c=texelFetch(t,p,0); float z=dz(c), w=1.; vec2 s=c.rg; for(int i=0;i<25;i++){ ivec2 o=ivec2(i%5-2,i/5-2); if(o==ivec2(0)) continue; vec4 q=texelFetch(t,clamp(p+o,ivec2(0),m),0); float k=max(0.,1.-abs(dz(q)-z)/(.05+z*.02)); s+=q.rg*k; w+=k; } gl_FragColor=vec4(s/w,c.ba); }`;
/** Corners remembered from the frames before, looked up by depth: without this the grain of the search would dance on every edge. uE: 1 = start again. out: corners, contact, distance. */
export const KEEP = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tH; uniform vec4 uK; uniform mat4 uRe; uniform float uE; float dz(vec4 c){ return (c.b+c.a/255.)*400.; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(t,0)-1; vec4 c=texelFetch(t,p,0); float z=dz(c); vec2 a=c.rg, lo=a, hi=a; if(uE<1.&&z<390.){ for(int i=0;i<9;i++){ vec2 q=texelFetch(t,clamp(p+ivec2(i%3-1,i/3-1),ivec2(0),m),0).rg; lo=min(lo,q); hi=max(hi,q); }
    float nd=(uK.y+uK.x)/(uK.y-uK.x)-2.*uK.x*uK.y/((uK.y-uK.x)*z); vec4 w=uRe*vec4(vUv*2.-1.,nd,1.); vec2 u=w.xy/w.w*.5+.5; float wz=2.*uK.x*uK.y/(uK.y+uK.x-w.z/w.w*(uK.y-uK.x)); if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){ vec2 f=u*vec2(m+1)-.5, b=floor(f), h=vec2(0.); f-=b; float s=0.;
      for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), g=mix(1.-f,f,o); vec3 q=texelFetch(tH,clamp(ivec2(b+o),ivec2(0),m),0).rgb; float r=(g.x*g.y+.02)*step(abs(q.b-wz),.06+wz*.05); h+=q.rg*r; s+=r; } if(s>.01) a=mix(clamp(h/s,lo-.2,hi+.2),a,.08); } }
  gl_FragColor=vec4(a,z,1.); }`;
/** What puddles, wet asphalt and polished floors mirror, as far as it is in the picture. */
export const SSR = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tG, tC; uniform vec4 uK, uS; uniform mat3 uV; ${IGN} ${OCT}
void main(){ gl_FragColor=vec4(0.); vec4 g=texture2D(tG,vUv); if(g.a<.025||g.b>.42) return; float z=textureLod(t,vUv,0.).r; if(z>160.) return; vec3 P=vec3((vUv*2.-1.)*uK.zw*z,-z), N=uV*octD(g.rg), V=normalize(P); float n=ign(gl_FragCoord.xy,uS.z), n2=ign(gl_FragCoord.yx+31.,uS.z), a2=g.b*g.b, f1=n*6.2831; vec3 T=normalize(cross(N,abs(N.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), B=cross(N,T), M=normalize(N+(T*cos(f1)+B*sin(f1))*a2*.75*sqrt(n2/(1.12-n2))), R=reflect(V,M); if(dot(R,N)<.01) R=reflect(V,N); if(R.z>.25) return; // every frame another facet of the rough water: past frames blend them, which draws lights out into long streaks
  n=fract(n+.618); float st=max(.12,z*.035), l=st*(n+.2), last=0.; for(int i=0;i<SS;i++){ vec3 q=P+N*.02*z*.1+R*l; vec2 c=q.xy/(uK.zw*-q.z)*.5+.5; if(q.z>-.1||c.x<0.||c.y<0.||c.x>1.||c.y>1.) return; float d=textureLod(t,c,0.).r, e=-q.z-d;
    if(e>0.&&e<st*3.+d*.05&&d<1e4){ float a=last,b=l; for(int k=0;k<4;k++){ float m=(a+b)*.5; vec3 w=P+R*m; vec2 y=w.xy/(uK.zw*-w.z)*.5+.5; if(-w.z>textureLod(t,y,0.).r) b=m; else a=m; } vec3 w=P+R*b; c=w.xy/(uK.zw*-w.z)*.5+.5; vec2 m=smoothstep(0.,.08,min(c,1.-c)); gl_FragColor=vec4(min(texture2D(tC,c).rgb,vec3(9.)),m.x*m.y*smoothstep(.42,.25,g.b)*(1.-float(i)/float(SS)*.5)); return; }
    last=l; st*=1.22; l+=st; } }`;
/** Puts light, corners, mirror images and haze together. uFog: start, 1/scale of the haze, sky there, mirror on (above 1: how much brighter than on the screen lamps and windows really are, at night; the dull street around them is mirrored as it is, or wet asphalt turns milky). */
export const JOIN = /* glsl */ `varying vec2 vUv; uniform sampler2D tC, tDepth, tA, tG, tS, tSky, tE; uniform samplerCube uEnvC; uniform vec4 uK, uS, uFog, uEnvP; uniform vec3 uF, uR, uU, uSunV, uEye; uniform float uSheen, uDark; ${IGN} ${OCT} ${GLSL_SKY}
float dz(vec4 c){ return c.b; }
void main(){ vec4 c=texture2D(tC,vUv); float leaf=step(1.5,c.a); c.a-=leaf*2.; float d=texture2D(tDepth,vUv).r; vec2 q=vUv*2.-1.; vec3 D=uF+uR*q.x*uK.z+uU*q.y*uK.w; if(d>=.999999){ gl_FragColor=vec4(c.rgb,1.); return; } float z=uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); vec3 col=min(c.rgb,vec3(4e3));
#ifdef AO
  vec2 ac=vec2(1.); { vec2 hs=uS.xy, f=vUv/hs-.5, i=floor(f); f-=i; float ws=1e-4; ac=vec2(0.); for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), b=mix(1.-f,f,o); vec4 s=texelFetch(tA,ivec2(i+o),0); float w=b.x*b.y*max(1e-3,1.-abs(dz(s)-z)/(.08+z*.03)); ac+=s.rg*w; ws+=w; } ac=mix(vec2(1.),ac/ws,smoothstep(.02,.4,ws)); } // a twig that the small picture missed is taken as free, else it would flicker between its own corners and those of the wall behind
  float ind=c.a, ao=ac.x; vec3 a3=vec3(ao); float al=.28; a3=max(a3,((a3*(2.0404*al-.3324)+(-4.7951*al+.6417))*a3+(2.7552*al+.6903))*a3); // light that bounces inside the corner
  col*=ind*a3+(1.-ind)*min(ac.y,mix(1.,ao,.6*uDark)); // after dark the direct light comes from wide screens and many lamps: under a shoe or a car little of it is left
#ifdef MIRROR
  if(uFog.w>0.){ vec4 g=texture2D(tG,vUv); if(g.a>.025&&g.b<.42){ vec2 ts=1./vec2(textureSize(tS,0)); vec4 s=vec4(0.); float sw=0., ja=ign(gl_FragCoord.xy,uS.z)*6.2831, rr=mix(.4,3.2,smoothstep(.03,.36,g.b)), cv=0.;
    for(int k=0;k<8;k++){ float an=ja+float(k)*2.39996; vec4 v=texture2D(tS,vUv+vec2(cos(an),sin(an)*1.5)*sqrt((float(k)+.5)/8.)*ts*rr); float w=v.a/(1.+max(v.r,max(v.g,v.b))*uFog.w); s.rgb+=v.rgb*w; sw+=w; cv+=v.a; } // one hot point must not make a pattern: what is very bright counts less
    s.a=cv*.125; if(sw>0.){ s.rgb/=sw; float ex=max(texelFetch(tE,ivec2(0),0).r,1e-3); s.rgb=min(s.rgb*(1.+(uFog.w-1.)*smoothstep(.2,.9,max(s.r,max(s.g,s.b))*ex)),vec3(3./ex)); vec3 p=uEye+D*z, R=reflect(normalize(D),octD(g.rg)), e=R; if(uFog.z>.5){ vec3 dd=p-uEnvP.xyz; float r=max(length(dd.xy)*1.25,34.), b=dot(dd,R), c1=dot(dd,dd)-r*r, tt=-b+sqrt(max(b*b-c1,0.)); e=dd+R*tt; } col=max(col+(s.rgb-textureLod(uEnvC,e,sqrt(g.b)*uEnvP.w).rgb*mix(1.,uSheen,smoothstep(.75,.95,octD(g.rg).z)))*s.a*g.a*ao,col*.35); } } }
#endif
#endif
  if(uFog.z>.5){ float L=length(D)*z, t=max(0.,(L-uFog.x)*uFog.y); vec3 v=normalize(D); col=mix(col,skyAt(normalize(vec3(v.xy,max(v.z,.02)+.02))),1.-exp(-t*sqrt(t)-t*.35)); }
  gl_FragColor=vec4(col,1.+leaf); }`;
export const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uFirst; ${DEC} vec3 g(vec2 o){ vec3 c=texture2D(t,vUv+o*uPx).rgb; return uFirst>.5?min(dec(c),vec3(60.)):c; } void main(){ vec3 o=(g(vec2(-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.))+g(vec2(0.))*2.)/6.; gl_FragColor=vec4(o,1.); }`;
export const UP = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.); s+=texture2D(t,vUv+o*uPx).rgb*2.; } s+=texture2D(t,vUv+vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv-vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv+vec2(0.,1.6)*uPx).rgb+texture2D(t,vUv-vec2(0.,1.6)*uPx).rgb; gl_FragColor=vec4(s/16.*uK,uK); }`;
/** The eye: how bright the picture is, mostly its lower middle; what is far brighter or darker than the rest counts only a little. uK: speed (1 = at once), goal, smallest and largest opening. r = opening, g = brightness (log2).
 *  uA: the opening that suits the light of the moment, whatever stands in the picture (as a photographer sets it once for a sunny street), its say, how much the bright parts decide, and how bright screens and lamps stand on the picture. b = the last one. */
export const EYE = `uniform sampler2D t, tO; uniform vec4 uK, uA; float at(vec2 q){ return clamp(log2(max(dot(texture2D(t,q).rgb,vec3(.2126,.7152,.0722)),1e-5)),-11.,4.); }
void main(){ float s=0., w=0., l=0.; for(int p=0;p<2;p++){ s=w=0.; for(int j=0;j<8;j++) for(int i=0;i<8;i++){ vec2 q=(vec2(float(i),float(j))+.5)/8.; float k=1.-.8*smoothstep(.1,.55,length((q-vec2(.5,.38))*vec2(.9,1.1))), v=at(q); if(p==1) v=clamp(v,l-2.5,l+1.7); s+=k*v; w+=k; } l=s/w; }
  float hs=0., hw=0.; for(int j=0;j<8;j++) for(int i=0;i<8;i++){ vec2 q=(vec2(float(i),float(j))+.5)/8.; float v=clamp(at(q),l-2.5,l+1.7), k=(1.-.8*smoothstep(.1,.55,length((q-vec2(.5,.38))*vec2(.9,1.1))))*exp2(v-l); hs+=k*v; hw+=k; }
  float want=clamp(uK.y/exp2(mix(l,hs/hw,uA.z)),uK.z,uK.w); want=exp2(mix(log2(want),log2(uA.x),uA.y)); vec2 o=texture2D(tO,vec2(.5)).rg; bool now=uK.x>=1.||o.r<=0.; gl_FragColor=vec4(now?want:exp2(mix(log2(o.r),log2(want),uK.x)),now?l:mix(o.g,l,uK.x),uA.w,1.); }`;
/** uP: bloom, sharpen, time, vignette; uQ: share of local light and dark evened out, saturation, contrast of the toe, how far bright places are taken back; uD: focus distance, blur strength, how bright a glow can be on the screen. */
export const LAST = /* glsl */ `varying vec2 vUv; uniform sampler2D t,tB,tE,tL,tDepth,tM; uniform vec2 uPx; uniform vec4 uP,uQ,uD,uK; uniform vec3 uWB; ${DEC}
vec3 curve(vec3 x){ const float P=1.,a=1.,m=.22,l=.26; float l0=(P-m)*l/a, S0=m+l0, S1=m+a*l0, C2=a*P/(P-S1); vec3 w0=1.-smoothstep(0.,m,x), w2=step(m+l0,x), w1=1.-w0-w2, T=m*pow(x/m,vec3(uQ.z)), S=P-(P-S1)*exp(-(C2/P)*(x-S0)), L=m+a*(x-m); return T*w0+L*w1+S*w2; } // Uchimura 2017
float lin(float d){ return uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); }
void main(){ vec3 e=texture2D(t,vUv).rgb, a=texture2D(t,vUv+vec2(uPx.x,0.)).rgb, b=texture2D(t,vUv-vec2(uPx.x,0.)).rgb, c=texture2D(t,vUv+vec2(0.,uPx.y)).rgb, d=texture2D(t,vUv-vec2(0.,uPx.y)).rgb;
  vec3 mn=min(min(min(a,b),min(c,d)),e), mx=max(max(max(a,b),max(c,d)),e), w=sqrt(clamp(min(mn,1.-mx)/max(mx,.001),0.,1.))*uP.y; e=clamp((e+(a+b+c+d)*w)/(1.+4.*w),0.,.998); // contrast-adaptive sharpening
  vec3 x=dec(e);
  { vec2 mv=texture2D(tM,vUv).xy*.5; float L=length(mv/uPx); if(L>5.){ // what rushes by is smeared as on film: past frames cannot help there and it would look torn
    vec2 st=mv*min(.34,26./L)*smoothstep(5.,11.,L); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uP.z*17.,vec2(.06711056,.00583715))))-.5, k=1.; vec3 s=x; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=vUv+st*(float(i)+j)/3.5; vec2 o=texture2D(tM,q).xy*.5-mv; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||length(o/uPx)>L*.4) continue; s+=dec(texture2D(t,q).rgb); k+=1.; } x=s/k; } }
  if(uD.y>0.){ float z=lin(texture2D(tDepth,vUv).r), r=clamp(abs(z-uD.x)/max(z,.3)*uD.y,0.,1.)*9.; if(r>.7){ vec3 s=x; float k=1.; for(int i=0;i<22;i++){ float g=float(i)*2.39996, q=sqrt((float(i)+.5)/22.)*r; vec3 y=dec(texture2D(t,vUv+vec2(cos(g),sin(g))*q*uPx*1.6).rgb); float m=1.+max(max(y.r,y.g),y.b); s+=y*m; k+=m; } x=s/k; } }
  vec2 ex=texture2D(tE,vec2(.5)).rg; vec3 loc=texture2D(tL,vUv).rgb; float ll=log2(max(dot(loc,vec3(.2126,.7152,.0722)),1e-5)); 
  // a white sky must not lay a veil over the street: the glow is capped
  x=mix(x,min(texture2D(tB,vUv).rgb,vec3(uD.z/max(ex.r,1e-3))),uP.x); x*=ex.r*exp2(-uQ.x*clamp(ll-ex.g,-2.5,uQ.w)); x*=uWB; vec2 q=vUv-.5; x*=1.-uP.w*dot(q,q);
  float top=max(x.r,max(x.g,x.b)); if(top>.5) x*=(.5+log(1.+(top-.5)*1.25)/1.25)/top; // sunny walls keep their colour and their joints
  if(top>1.) x=mix(x,vec3(max(x.r,max(x.g,x.b))),.85-.85/(1.+(top-1.)*.2)); // what is far too bright for the film turns white, as the sky beside a low sun does, instead of burning yellow
  x=curve(x); float l=dot(x,vec3(.2126,.7152,.0722)); 
  float hi=max(x.r,max(x.g,x.b)), lo=min(x.r,min(x.g,x.b)), sa=(hi-lo)/max(hi,1e-4), hu=(x.g-lo)/max(hi-lo,1e-4), skin=step(hi,x.r)*step(x.b,lo)*smoothstep(.12,.3,hu)*(1.-smoothstep(.5,.7,hu))*smoothstep(.2,.4,sa);
  x=max(mix(vec3(l),x,1.+(uQ.y-1.)*(1.-.65*sa)*(1.-.6*skin)),0.); // dull colours gain most, faces and what is strong already little
  x=mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x)); float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+uP.z*61.,vec2(.06711056,.00583715)))); gl_FragColor=vec4(x+(g-.5)*.008,1.); }`;
