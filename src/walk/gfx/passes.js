// The full-screen passes of the walk mode, all plain WebGL2 fragment shaders.
import { GLSL_SKY } from './atmo.js';
const IGN = 'float ign(vec2 p,float f){ return fract(52.9829189*fract(dot(p+f*5.588238,vec2(.06711056,.00583715)))); }';
const OCT = 'vec3 octD(vec2 e){ e=e*2.-1.; vec3 v=vec3(e,1.-abs(e.x)-abs(e.y)); if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.); return normalize(v); }';
// colours between the passes are kept as sqrt(c/(1+max)), so that one bright pixel cannot flicker
import { DEC } from './film.js';
import { GLSL_CLOUD_SUN } from './clouds.js';
export { EVEN, SOFT, EYE, LAST } from './film.js';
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
/** How much of the air between the eye and what it sees stands in the sun: a few looks into the shadow maps on the way, at a quarter of the size, smoothed by the frames before. Out: share in the sun, distance.
 *  Near and far points of the 4 x 4 take turns like the fields of a chess board, so that the pass that puts it all together finds a fitting one on either side of an edge. */
export const SHAFT = /* glsl */ `varying vec2 vUv; uniform sampler2D tDepth, tH, uLampM; uniform highp sampler2DShadow uCsm; uniform mat4 uCsmR, uRe; uniform vec4 uCsmS[4], uCsmZ, uCsmO, uK, uS; uniform vec3 uF, uR, uU, uEyeW, uSunV; uniform float uE, uUnder; ${IGN}
${GLSL_CLOUD_SUN}
float lin(float d){ return uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); }
float seen(vec3 w){ vec3 p=(uCsmR*vec4(w,1.)).xyz; int C=int(uCsmZ.z); for(int i=0;i<C;i++){ vec4 c=uCsmS[i]; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.98) continue; float z=p.z*uCsmZ.x+uCsmO[i]; if(z<=0.||z>=1.) return 1.; vec3 T=i==3?vec3(.5,.5,.25):vec3(float(i&1)*.5,float(i>>1)*.5,.5); return texture(uCsm,vec3(T.xy+(q*.5+.5)*T.z,z)); } return -1.; }
void main(){ ivec2 b=ivec2(gl_FragCoord.xy), hi=textureSize(tDepth,0)-1; bool far=((b.x+b.y)&1)==1; float d=far?0.:1.; for(int k=0;k<4;k++){ float e=texelFetch(tDepth,min(b*4+ivec2((k&1)*3,(k>>1)*3),hi),0).r; d=far?max(d,e):min(d,e); }
  float z=lin(d); vec2 q=vUv*2.-1.; vec3 D=uF+uR*q.x*uK.z+uU*q.y*uK.w; float len=length(D)*z, L=min(len,REACH), s=0., n=0., last=0., m=0., j=ign(gl_FragCoord.xy,uS.z); vec3 v=normalize(D);
  for(int i=0;i<SHS;i++){ float a=(float(i)+j)/float(SHS), t=L*a*a; vec3 w=uEyeW+v*t; float g=seen(w); if(g<0.) break; if(g>0.) g*=cloudSun(w); float k=a+.05; s+=g*k; n+=k; if(i>=SHS/2){ last+=g; m+=1.; } }
  float x=n>0.?s/n:1., y=m>0.?last/m:x; x=mix(y,x,clamp(L/len,0.,1.)); // what lies beyond the maps is taken to go on like the last stretch
  if(uE<1.){ vec4 w=uRe*vec4(q,d*2.-1.,1.); vec2 u=w.xy/w.w*.5+.5; float wz=w.w*z; if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){ vec2 S=vec2(textureSize(tH,0)), f=u*S-.5, c=floor(f); f-=c; float h=0., W=0.; for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), g=mix(1.-f,f,o); vec2 e=texelFetch(tH,clamp(ivec2(c+o),ivec2(0),ivec2(S)-1),0).rg; float r=(g.x*g.y+.01)*(step(abs(e.g-wz),wz*.12+.1)+.0001); h+=e.r*r; W+=r; } if(W>.004) x=mix(h/W,x,.07); } }
  gl_FragColor=vec4(x,z,0.,1.); }`;
/** Puts light, corners, mirror images and haze together. uFog: start, 1/scale of the haze, sky there, mirror on (above 1: how much brighter than on the screen lamps and windows really are, at night; the dull street around them is mirrored as it is, or wet asphalt turns milky). */
export const JOIN = /* glsl */ `varying vec2 vUv; uniform sampler2D tC, tDepth, tA, tG, tS, tSky, tE; uniform samplerCube uEnvC; uniform vec4 uK, uS, uFog, uEnvP; uniform vec3 uF, uR, uU, uSunV, uEye; uniform float uSheen, uDark; uniform sampler2D tV; uniform vec4 uAir, uMist, uHigh; ${IGN} ${OCT} ${GLSL_SKY}
// uAir: how thick the sunlit air is (1/m), how open the sky is above the street, march on; uMist: the even light inside thick weather, its share; uHigh: how the haze changes with height: by how much, from, over how many metres
float rise(float z){ float u=clamp(z-uHigh.y,0.,uHigh.z); return z+uHigh.x*(u*u*.5/uHigh.z+max(z-uHigh.y-uHigh.z,0.)); }
// what the air shines with along v: the even light of the sky and the houses, and what the sun adds towards itself
void airOf(vec3 v, float tall, out vec3 even, out vec3 beam){ float el=max(v.z,.02)+.02, m=dot(normalize(v.xy+1e-5),normalize(uSunV.xy+1e-5)); float y=(sqrt(el)*.5+.5)*(47./48.)+.5/48.; vec3 a=textureLod(tSky,vec2(acos(clamp(m,-1.,1.))*.3133389+.0078125,y),0.).rgb, b=m>0.?textureLod(tSky,vec2(.5,y),0.).rgb:a; even=mix(b,uMist.rgb,uMist.w)*mix(uAir.y,1.,tall); beam=max(a-even,0.)*(1.-uMist.w); }
float dz(vec4 c){ return c.b; }
void main(){ vec4 c=texture2D(tC,vUv); float leaf=step(1.5,c.a); c.a-=leaf*2.; float d=texture2D(tDepth,vUv).r; vec2 q=vUv*2.-1.; vec3 D=uF+uR*q.x*uK.z+uU*q.y*uK.w; if(d>=.999999){ vec3 v=normalize(D); if(uAir.z>.5){ vec3 e, m; airOf(v,1.,e,m); c.rgb=max(c.rgb-m*(1.-texture2D(tV,vUv).r)*(1.-exp(-REACH*uAir.x)),c.rgb*.4); } // before the open sky only what the houses take away from it
    if(uAir.w>0.){ float L=min(1100./max(v.z,.02),2e4), t=max(0.,(L-uFog.x)*uFog.y), z1=uEye.z+v.z*L; c.rgb=mix(c.rgb,uMist.rgb,uAir.w*(1.-exp(-(t*sqrt(t)+t*.35)*mix(1.,(rise(z1)-rise(max(uEye.z,0.)))/max(z1-uEye.z,1.),step(.5,z1-uEye.z))))); } /* rain, snow and fog stand in front of the clouds as well */ gl_FragColor=vec4(c.rgb,1.); return; }
  float z=uK.x*uK.y/(uK.y-d*(uK.y-uK.x)); vec3 col=min(c.rgb,vec3(4e3));
#ifdef AO
  vec2 ac=vec2(1.); { vec2 hs=uS.xy, f=vUv/hs-.5, i=floor(f); f-=i; float ws=1e-4; ac=vec2(0.); for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), b=mix(1.-f,f,o); vec4 s=texelFetch(tA,ivec2(i+o),0); float w=b.x*b.y*max(1e-3,1.-abs(dz(s)-z)/(.08+z*.03)); ac+=s.rg*w; ws+=w; } ac=mix(vec2(1.),ac/ws,smoothstep(.02,.4,ws)); } // a twig that the small picture missed is taken as free, else it would flicker between its own corners and those of the wall behind
  float ind=c.a, ao=ac.x; vec3 a3=vec3(ao); float al=.28; a3=max(a3,((a3*(2.0404*al-.3324)+(-4.7951*al+.6417))*a3+(2.7552*al+.6903))*a3); // light that bounces inside the corner
  col*=ind*a3+(1.-ind)*min(ac.y,mix(1.,ao,.6*uDark)); // after dark the direct light comes from wide screens and many lamps: under a shoe or a car little of it is left
#ifdef MIRROR
  if(uFog.w>0.){ vec4 g=texture2D(tG,vUv); if(g.a>.025&&g.b<.42){ vec2 ts=1./vec2(textureSize(tS,0)); vec4 s=vec4(0.); float sw=0., ja=ign(gl_FragCoord.xy,uS.z)*6.2831, rr=mix(.4,3.2,smoothstep(.03,.36,g.b)), cv=0.;
    for(int k=0;k<8;k++){ float an=ja+float(k)*2.39996; vec4 v=texture2D(tS,vUv+vec2(cos(an),sin(an)*1.5)*sqrt((float(k)+.5)/8.)*ts*rr); float w=v.a/(1.+max(v.r,max(v.g,v.b))*uFog.w); s.rgb+=v.rgb*w; sw+=w; cv+=v.a; } // one hot point must not make a pattern: what is very bright counts less
    s.a=cv*.125; s.a*=mix(1.,.2,smoothstep(.07,.15,g.b)*smoothstep(.8,.95,octD(g.rg).z)*clamp(uFog.w-1.,0.,1.)); /* by night sharp mirror images only in puddles: the rough wet road has its streaks already */ if(sw>0.){ s.rgb/=sw; float ex=max(texelFetch(tE,ivec2(0),0).r,1e-3); s.rgb=min(s.rgb*(1.+(uFog.w-1.)*smoothstep(.2,.9,max(s.r,max(s.g,s.b))*ex)),vec3(3./ex)); vec3 p=uEye+D*z, R=reflect(normalize(D),octD(g.rg)), e=R; if(uFog.z>.5){ vec3 dd=p-uEnvP.xyz; float r=max(length(dd.xy)*1.25,34.), b=dot(dd,R), c1=dot(dd,dd)-r*r, tt=-b+sqrt(max(b*b-c1,0.)); e=dd+R*tt; } col=max(col+(s.rgb-textureLod(uEnvC,e,sqrt(g.b)*uEnvP.w).rgb*mix(1.,uSheen,smoothstep(.75,.95,octD(g.rg).z)))*s.a*g.a*ao,col*.35); } } }
#endif
#endif
  float L=length(D)*z; if(uFog.z>.5&&L>8.){ float t=max(0.,(L-uFog.x)*uFog.y), V=1.; vec3 v=normalize(D); float z0=max(uEye.z,0.), z1=max(uEye.z+D.z*z,0.), h=abs(z1-z0)<.5?1.+uHigh.x*clamp((z0-uHigh.y)/uHigh.z,0.,1.):(rise(z1)-rise(z0))/(z1-z0), od=(t*sqrt(t)+t*.35)*h, f=1.-exp(-od), g=1.-exp(-od-(L-8.)*uAir.x*h);
    if(uAir.z>.5){ vec2 p=vUv*vec2(textureSize(tV,0))-.5;
#ifdef AO
      vec2 i=floor(p); p-=i; float w=1e-5, s=0.; for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), b=mix(1.-p,p,o); vec2 e=texelFetch(tV,ivec2(i+o),0).rg; float r=(b.x*b.y+.02)*(max(0.,1.-abs(e.g-z)/(z*.12+.3))+1e-4); s+=e.r*r; w+=r; } V=s/w;
#else
      ivec2 i=ivec2(p+vec2(ign(gl_FragCoord.xy,uS.z),ign(gl_FragCoord.yx+11.,uS.z))); vec2 e=texelFetch(tV,i,0).rg; if(abs(e.g-z)>z*.12+.3) e=texelFetch(tV,i+ivec2(1,0),0).rg; V=e.r; // one of the four by chance, the past frames make the mean; its neighbour knows the other depth
#endif
    }
    float tall=smoothstep(4.,70.,(z0+z1)*.5); vec3 even, beam; airOf(v,tall,even,beam); col=col*(1.-f)+even*f+beam*V*g; } // the sun lights the air from eight metres on (nearer it would be a hundredth of nothing, and a third of the picture is spared the work), the even haze only counts further off
  gl_FragColor=vec4(col,1.+leaf); }`;
export const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uFirst; ${DEC} vec3 g(vec2 o){ vec3 c=texture2D(t,vUv+o*uPx).rgb; return uFirst>.5?min(dec(c),vec3(60.)):c; } void main(){ vec3 o=(g(vec2(-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.))+g(vec2(0.))*2.)/6.; gl_FragColor=vec4(o,1.); }`;
export const UP = `varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.); s+=texture2D(t,vUv+o*uPx).rgb*2.; } s+=texture2D(t,vUv+vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv-vec2(1.6,0.)*uPx).rgb+texture2D(t,vUv+vec2(0.,1.6)*uPx).rgb+texture2D(t,vUv-vec2(0.,1.6)*uPx).rgb; gl_FragColor=vec4(s/16.*uK,uK); }`;
