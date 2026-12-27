import { TUBE_AT, TUBE_GLSL } from './tube.js';
// Light by day, as every material of the walk mode reads it: the sun with its shadows, the light between the houses, and what a surface mirrors. GLSL, part of HEAD in shade.js, which also declares the uniforms.
/** Lightning in what mirrors the sky. uFlash: where the clouds are lit from within, how strongly (sky.js; 0: no flash). STRUCK: of that light, how much comes from the direction d. litSky: a look at the finished picture of the sky, brighter by what the dome shows at this moment; litAll: a look at the panorama, in which sky and houses stand as they were before the flash: both are lit, as volE is (light.js). */
export const STRUCK = '(.10+1.1*exp(-7.*(1.-dot(d,uFlash.xyz))))';
export const FLASH = `vec3 litSky(vec3 c, vec3 d){ return uFlash.w>0.?c+(c*2.+vec3(.62,.69,.84))*(uFlash.w*.62*${STRUCK}):c; } vec3 litAll(vec3 c, vec3 d){ return uFlash.w>0.?c*(1.+uFlash.w*(4.+11.*${STRUCK})):c; }`;
/** Where the panorama shows what a ray from p along R meets. uEnvS: across the street, metres from the place of the panorama to the walls that way and the other way (0: no street, then a round place); uEnvH: how high those walls are. */
export const ENVBOX = /* glsl */ `vec3 envBox(vec3 p, vec3 R){ vec3 d=p-uEnvP.xyz; if(uEnvS.z>0.){ float c=dot(R.xy,uEnvS.xy), o=dot(d.xy,uEnvS.xy), t=c>0.?(uEnvS.z-o)/max(c,1e-3):(uEnvS.w+o)/max(-c,1e-3), h=p.z+R.z*t; if(t<0.) return R; if(h<0.) t=max(p.z,0.)/max(-R.z,1e-3); else t*=exp2(8.*smoothstep(.8,1.3,h/max(c>0.?uEnvH.x:uEnvH.y,1.))); /* over the roofs it goes on into the sky: bit by bit, or a line is drawn across the wet road */ return d+R*min(t,2000.); }
  float r=max(length(d.xy)*1.25,34.), b=dot(d,R), c=dot(d,d)-r*r; return d+R*(-b+sqrt(max(b*b-c,0.))); }`;
export const ENVAT = ENVBOX + '\nvec3 envAt(vec3 p, vec3 R){ return uFog.z<.5?R:envBox(p,R); }';
/** The street around (x, y), from distances and slopes of roofs all around (horizon() in volume.js). S: as uEnvS, H: as uEnvH. */
export function streetBox(up, off, z, S, H) {
  const n = up.length, m = n / 2, reach = (a) => { let d = 0, s = 0, e = 0; for (let k = -8; k <= 8; k += 2) { const i = (a + (k * n) / 360 + n) % n | 0, u = up[i] > 0 && off[i] < 90; d += (u ? off[i] : 90) * Math.cos((k * Math.PI) / 180); if (u) { s += up[i] * off[i]; e++; } } return [d / 9, e ? s / e : 0]; };
  let best = 70, at = -1; for (let a = 0; a < m; a += 4) { const [d1] = reach(a), [d2] = reach(a + m), v = d1 + d2; if (v < best) { best = v; at = a; } } if (at < 0) { S.set(1, 0, 0, 0); return; }
  const g = ((at + 0.5) / n) * 2 * Math.PI, [d1, h1] = reach(at), [d2, h2] = reach(at + m); S.set(Math.cos(g), Math.sin(g), d1, d2); H.set(z + h1, z + h2);
}
export const DAY = /* glsl */ `// the blocks of map i around the place q of it (-1..1): the highest thing that can throw a shadow there, the highest of what stands low beside it, the lowest point (gfx/blocks.js)
vec3 blkAt(int i, vec2 q, vec2 j){ int B=textureSize(uBlk,0).y>>1, n=i==3?B>>1:B; return texelFetch(uBlk,ivec2(i&1,i>>1)*B+clamp(ivec2(floor((q*.5+.5)*float(n)+j)),ivec2(0),ivec2(n-1)),0).rgb; }
vec3 csmT(int i){ return i==3?vec3(.5,.5,.25):vec3(float(i&1)*.5,float(i>>1)*.5,.5); }
// sun: the first map that holds the point; the borders are dithered, so nobody sees where one map ends. Half a degree of sun (behind thin cloud, a glow of a few): the farther away the thing in between, the wider the taps lie. Something far off
// (a roof) and something close by (a person, a car) keep an edge of their own each: the near one is asked for in its map, the far one in a coarser map, and only for what is higher than halfway
// rise: how fast the surface climbs on the way across the light. On a wall the sunny part lies above the shade, so a block is all shade only if its lowest thing is higher up than the soft edge reaches
float gStill=0.; // above 0: the same taps in every pixel. Behind a shop window the sun is so much brighter than the room that taps turned from pixel to pixel stand there as glittering dots
float sunOut(vec3 w, vec3 n){
  if(uUnder>.5) return 0.; float r1=gStill>0.?.5:ignW(gl_FragCoord.xy), up=max(uSunV.z,.04), wide=(.00465+.04*uVeil*uVeil)/up, nl=dot(n,uSunV), lift=.6+min(sqrt(max(1.-nl*nl,0.))/max(nl,.05),4.), rise=length(vec3(0.,0.,1.)-n*(uSunV.z/max(nl,.1))); int C=int(uCsmZ.z), G=C>3?2:1; vec2 j=vec2(r1,gStill>0.?.5:ignW(gl_FragCoord.yx+41.))-.5;
  for(int i=0;i<C;i++){ vec4 c=uCsmS[i]; vec3 p=(uCsmR*vec4(w+n*c.w*.6+uSunV*c.w*lift*(i>1?1.35:1.),1.)).xyz; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.985-.09*r1) continue;
    float z=p.z*uCsmZ.x+uCsmO[i]; if(z<0.||z>1.) return 1.;
    vec3 b=blkAt(i,q,j)-w.z; float hi=b.x, far=0., eps=.012+abs(w.z)*.0012; int m=i;
    if(i<G){ vec4 g=uCsmS[G]; vec2 q2=(p.xy-g.xy)/g.z; if(max(abs(q2.x),abs(q2.y))<.97){ vec3 f=blkAt(G,q2,j)-w.z; if(f.z>.4+rise*(f.x*wide+g.w*2.5)) return 0.; if(f.x*wide>.1&&f.x>hi*.8){ far=f.x; if(f.x<hi*1.3) hi=max(b.y,f.y); m=C>3&&far*wide<.5?1:G; } } }
    bool near=hi>eps; if(far<=0.){ if(!near) return 1.; if(b.z>.05+rise*(hi*wide+c.w*2.5)&&hi*wide<c.z*10./float(textureSize(uBlk,0).y)) return 0.; }
    vec3 T=csmT(i); vec2 t=T.xy+(q*.5+.5)*T.z; vec2 u=vec2(cos(r1*6.2831),sin(r1*6.2831)); float s=1., R=max(hi*wide,c.w*(i>1?1.6:1.15)), /* the two wide maps have points of 12 and 90 cm: a trunk or a post is thinner than that and broke into dashes. A look over three of them makes it one soft line */ zn=z+uCsmZ.x*.02*max(hi,0.)/up, zc=z, A=0., N=0.; int K=C>3?(far>0.||R>c.w*2.2?8:5):(far>0.?4:5); if(textureSize(uBlk,0).y>600) K*=2; R*=.5*T.z/c.z;
    // where the far thing covers the near one, the map does not know the near one: then the places beside it that the far one leaves free tell. The more of the sun is gone, the wider the near one is asked for, so that its edge fades into the far shade
    if(far>0.){ vec4 g=uCsmS[m]; vec3 T2=csmT(m); vec2 t2=T2.xy+((p.xy-g.xy)/g.z*.5+.5)*T2.z; float R2=max(far*wide,g.w*(m>1?1.5:1.))*.5*T2.z/g.z, cut=(near?sqrt(max(hi,.5)*far):.3*far)/up, zf=p.z*uCsmZ.x+uCsmO[m]+uCsmZ.x*cut; zc+=uCsmZ.x*cut;
      s=0.; for(int k=0;k<K;k++){ u=mat2(-.737369,.67549,-.67549,-.737369)*u; s+=texture(uCsm,vec3(t2+u*sqrt((float(k)+.5)/float(K))*R2,zf)); } s/=float(K); if(s<=0.||(!near&&(s>=1.||texture(uCsm,vec3(t,zc))>.5))) return s;
      if(s<1.) R=mix(R,far*wide*.5*T.z/c.z,smoothstep(.65,.4,s)); if(s<.7&&C>3) K*=2; }
    bool one=s>=1.; for(int k=0;k<K;k++){ u=mat2(-.737369,.67549,-.67549,-.737369)*u; vec2 v=t+u*sqrt((float(k)+.5)/float(K))*R; float f=one?1.:texture(uCsm,vec3(v,zc)); A+=f; if(f>0.) N+=min(f,texture(uCsm,vec3(v,zn))); } // the far one is not in the way: only the near one counts
    return A>0.?s*N/A:s; }
  return 1.; }
// Aboard a bus or a train above ground: uCabW = its ceiling over the road or the rail (0: not aboard), half width, half length. The windows of both sides reach from 1.35 to .35 m below the ceiling: the sun gets in where its ray meets one
bool aboard(vec3 w, out vec3 q){ q=(uCab*vec4(w,1.)).xyz; return abs(q.y)<uCabW.y&&abs(q.x)<uCabW.z&&q.z>.2&&q.z<uCabW.x+.15; }
uniform vec4 uTu[6], uTuK, uTuC; float tubeSun(vec3 w);
float sunVis(vec3 w, vec3 n){ vec3 q; float k=1.; if(uTuK.w>1.) k=tubeSun(w); if(uCabW.x>0.&&aboard(w,q)){ vec3 l=mat3(uCab)*uSunV; float s=l.y>0.?1.:-1., t=(s*uCabW.y-q.y)/(abs(l.y)<.02?s*.02:l.y), z=q.z+l.z*t-uCabW.x; k*=smoothstep(-1.37,-1.33,z)*smoothstep(-.33,-.37,z)*.62; w+=uSunV*(t+.3); n=vec3(0.); } return k>0.?k*sunOut(w,n):0.; }
float citySun(vec3 w){ return sunVis(w,uSunV); }
vec4 gV[3]; float gVk=0., gTu=0.; // what volE read last: the light around this point (even part and direction for red, green, blue), which is also what a dull surface mirrors
// the numbers of gfx/volume.js for this point: brightness, warmth (red less blue), shape of the brightness and green, shape of the warmth and green from above; one slice of the texture for every height. at: first slice of the grid, st: its heights
vec4 gL[4], gG; vec2 gK; void volAt(vec3 t, float at, float st){ for(int c=0;c<3;c++) gL[c]=texture(uVol,vec3(t.xy,(at+float(c)*st+t.z+.5)/52.)); gL[3]=uCsmZ.z>3.5?texture(uVol,vec3(t.xy,(at+3.*st+t.z+.5)/52.)):vec4(0.); for(int c=0;c<4;c++) gL[c]*=uVolC.w; vec4 Y=gL[0], C=gL[1]; vec2 g=vec2(gL[2].w,gL[3].w), y=Y.xw, w=C.xw; float l=1e-3*(dot(y,y)+dot(w,w))+1e-12, a=dot(y,y)+l, b=dot(y,w), d=dot(w,w)+l; if(uCsmZ.z<3.5) gK=g.x*vec2(Y.x,C.x)/(Y.x*Y.x+C.x*C.x+1e-12); else { vec2 q=vec2(dot(y,g),dot(w,g)); gK=clamp(vec2(q.x*d-q.y*b,q.y*a-q.x*b)/(a*d-b*b),-1.,1.); }
  gG=vec4(g.x,gK.x*Y.yz+gK.y*C.yz,uCsmZ.z<3.5?gK.x*Y.w+gK.y*C.w:g.y); /* tied() in volume.js: the green goes with the other two */ gV[0]=gL[0]+.405*gL[1]-.59*gG; gV[1]=gL[0]-.095*gL[1]+.41*gG; gV[2]=gL[0]-.595*gL[1]-.59*gG; } // a phone does without the last four
// light on a surface that looks along n; b: n and 1, less what is hidden
vec3 volR(vec4 b, vec3 n){ vec3 q=b.w*vec3(3.*n.z*n.z-1.,n.x*n.x-n.y*n.y,n.x*n.y);
  return max(dot(gL[0].yzwx,b)+dot(gL[2].xyz,q)+(dot(gL[1].yzwx,b)+dot(gL[3].xyz,q))*vec3(.405,-.095,-.595)+(dot(gG.yzwx,b)+dot(gK.x*gL[2].xyz+gK.y*gL[3].xyz,q))*vec3(-.59,.41,-.59),.05*b.w*vec3(gV[0].x,gV[1].x,gV[2].x)); }
vec2 gRk; float gCov=0., gOc=0.; // set by volE: how much of the light that falls on this surface is taken by what hangs over it and stands beside it; only by what stands beside it
// one of the three pictures of gfx/field.js: toward what hides (x, y), share of the light of a level place that it hides, height of the ground under it (or of the thing overhead)
vec4 fldAt(int i, vec2 p, float d){ vec4 f=uFld[i]; if(f.w<.5) return vec4(-1.); vec2 q=(p-f.xy)*f.z, a=abs(q); if(max(a.x,a.y)>.97-d) return vec4(-1.); vec4 o=uFld[i+3], c=textureLod(uBlk,o.xy+(q*.5+.5)*o.zw,0.); if(c.a<.002) return vec4(0.); float F=1.-exp(-c.a); return vec4(c.xy*F/c.a,F,c.b/c.a); }
float covered(vec3 w, vec3 n){ vec4 c=fldAt(2,w.xy+n.xy*.3,0.); return c.z<=0.?0.:c.z*smoothstep(c.w,c.w-.7,w.z); }
// what a thing hides from a surface that looks along n, taken from the light around: the mean direction of a wide thing is shorter than that of a narrow one
void hide(inout vec4 b, vec4 f, vec3 n, float on, out float F){ vec3 d=f.xyz; F=clamp(dot(d,n)*on,0.,.97); float g=1.-F; b.xyz-=F>.001?normalize(d)*(1.-g*sqrt(g)):vec3(0.); b.w-=F; }
// Sun that windows across the street throw back into the shade. uGl: toward each mirrored sun and how much of the light comes back | the way its walls look, distance taken off. The map of gfx/volume.js says for every
// place which wall stands there, between which heights it is sunny and how much of it is glass; what lands here is the shape of a pane, as wide as the sun blurs it, and as crooked as glass is
float cloudSun(vec3 w);
vec2 wob(vec2 p){ return sin(p+1.7*sin(p.yx*.73+vec2(1.3,4.1))); } // uneven waves, -1..1
vec3 gleam(vec3 p, vec3 n){
  float s=0.; if(uGlB.w<.5) return vec3(0.); vec2 g=(p.xy+n.xy*.9-uGlB.xy)*uGlB.z, T=step(62.,g); float rim=min(min(g.x,g.y),124.-max(g.x,g.y))-.5; if(rim<=0.) return vec3(0.); vec2 at=(g-62.*T+1.)/64.; T.x+=T.y*2.;
  for(int k=0;k<int(uGlB.w);k++){ vec4 m=uGl[k*2], w=uGl[k*2+1]; float c=dot(n,m.xyz)*m.w; if(c<=.002) continue; vec4 q=texture(uVol,vec3(at,(44.5+float(k*4)+T.x)/52.)); if(q.w<.02) continue; q.xyz/=q.w; bool big=q.z<0.; q.z=abs(q.z);
    float per=1./dot(w.xy,m.xy), t=(q.x+w.z-dot(w.xy,p.xy))*per, h=p.z+m.z*t, b=.02+.0047*t; if(t<=0.||h>q.z||h<q.y-b) continue; vec2 sz=big?vec2(1.55,3.7):vec2(2.35,3.5), hs=(big?vec2(.72,1.3):vec2(.56,.92))-(big?.04:.13)*abs(per*vec2(dot(m.xy,vec2(-w.y,w.x)),m.z)), e=vec2(dot(p.xy+m.xy*t,vec2(-w.y,w.x)),h); float slit=smoothstep(.2,.42,hs.x)*smoothstep(.2,.5,hs.y); if(slit<=0.) continue; // a window sits deep in a brick wall: sun that comes from the side meets only a strip of the pane, or none
    e+=wob(p.xy*4.3+p.z*3.1)*min(.0028*t,.1)+wob(p.yx*.53-p.z*.9+vec2(4.,7.))*min(.019*t,.7); vec2 id=floor(e/sz), f=(fract(e/sz)-.5)*sz; if(!big){ float up=step(0.,f.y); f.y-=(up-.5)*hs.y; hs.y*=.47; id=id*2.+vec2(0.,up); } // two sashes, each hangs a little differently
    float r1=hash2(id+17.), r2=hash2(id.yx+3.), r3=hash2(id*1.7+31.), z=1.+(r3-.62)*min(.014*t,.7); if(r1*.97+.03<.06+.12*r2) continue; f-=(vec2(r1,r2)-.5)*min(.012*t,.55); vec2 d=clamp((min(f+b,hs*z)-max(f-b,-hs*z))/(2.*b),0.,1.); // flat and hollow panes: smaller and brighter, or wider and pale. A slit that is narrower than the sun is wide gives its light to a broader and weaker streak
    float v=vno(f*vec2(3.1,2.3)+id*7.3), l=mix(1.,.45+1.5*v*v+.5*smoothstep(.42,.5,v)*smoothstep(.62,.5,v),min(.03*t,.75)); s+=c*slit*d.x*d.y*l/(z*z)*smoothstep(q.y-b,q.y+b,h)*smoothstep(q.z,q.z-1.2,h)*smoothstep(0.,1.,q.w*min(rim*.2,1.)); }
  return s>.001?uSunE*vec3(.97,1.,.985)*(s*cloudSun(p)):vec3(0.); }
// daylight on somebody in a bus or a train: two rows of windows, seen as two long bright strips (their light on a surface is exact for endless ones), and what walls, seats and floor throw back of it. o: out of the window on that side
vec3 cabDay(vec3 q, vec3 n, float in1){
  for(int c=0;c<3;c++) gV[c]=mix(uOpen[c]*.6,gV[c],in1);
  vec3 m=mat3(uCab)*n, y=vec3(uCab[0][1],uCab[1][1],uCab[2][1]), E; vec2 s=vec2(1.,-1.), d=max(uCabW.y-s*q.y,.12), u=(uCabW.x-1.35-q.z)/d, v=(uCabW.x-.35-q.z)/d, a=inversesqrt(1.+u*u), b=inversesqrt(1.+v*v), h=clamp(.5*(u+v),-2.,2.), w=inversesqrt(1.+h*h), k=.225*max(m.y*s*(v*b-u*a)+m.z*(a-b),0.)+.055; // both sides at once
  for(int c=0;c<3;c++){ E[c]=dot(max(gV[c].x+(dot(gV[c].yzw,y)*s+gV[c].w*h)*w,0.),k); gV[c]=vec4(E[c],0.,0.,0.); } gVk=1.; gCov=.6; return E; }
// everything but the sun: sky seen between the houses, sunny walls across the street, the ground, less what people, cars, posts, awnings and trees around keep away
${TUBE_AT}
${TUBE_GLSL}
// A road in an open cut: the light around is measured from the street upward, so what the sunny wall and the sunny floor of a cut throw onto the shaded side is worked out here. The air a few metres in front of the wall tells whether the sun reaches down there
vec3 cutBack(vec3 p, vec3 n){ float up=length(n.xy), deep=smoothstep(0.,-3.2,p.z); vec2 s=normalize(uSunV.xy+1e-5), a=up>.4?n.xy/up:-s; float hit=max(dot(-a,uSunV.xy),0.); vec3 e=vec3(a*3.4,-p.z*.3), f=vec3(a*6.2,-p.z*.55); if(uSunV.z<.02) return vec3(0.);
  float v=.5*(sunOut(p+e,vec3(0.))+sunOut(p+f,vec3(0.))); if(v<=0.) return vec3(0.); return uSunE*vec3(.43,.40,.35)*(deep*v*cloudSun(p)*(mix(.16,.38,up)*hit+.13*up*uSunV.z*smoothstep(.25,.75,uSunV.z))); }
vec3 volO(vec3 p, vec3 n){
  gVk=0.; gCov=gOc=0.; vec4 b=vec4(n,1.); float dn=1.; vec3 qc; bool cab=uCabW.x>0.&&aboard(p,qc);
  if(uUnder<.5&&!cab){ float F=0., G=0., r1=ignW(gl_FragCoord.yx+17.); vec4 c=fldAt(2,p.xy+n.xy*.3,0.); if(c.z>0.){ float on=smoothstep(c.w,c.w-.7,p.z); hide(b,c,n,on,F); dn-=c.z*on*(.22-.22*n.z); }
    vec2 g=abs((p.xy-uFld[0].xy)*uFld[0].z); vec4 s=fldAt(uFld[0].w>.5&&max(g.x,g.y)<.96-.12*r1?0:1,p.xy,.12*r1); if(s.z>0.){ float h=p.z-s.w, on=n.z>.3?smoothstep(.44,.18,abs(h)):smoothstep(1.9,.7,abs(h)); if(on>0.){ hide(b,s,n,on*(1.-F),G); dn*=1.-s.z*smoothstep(1.1,.1,abs(h))*(.5-.5*n.z); } }
    gOc=G; gCov=1.-(1.-F)*(1.-G); }
  vec3 o=max(vec3(dot(uOpen[0].yzwx,b),dot(uOpen[1].yzwx,b),dot(uOpen[2].yzwx,b)),.1*b.w*vec3(uOpen[0].x,uOpen[1].x,uOpen[2].x))*dn; if(uUnder>.5&&!cab) return max(o,0.); o*=mix(.42,1.,smoothstep(0.,90.,p.z));
  vec2 t=(p.xy+(cab?vec2(0.):n.xy*2.2)-uVolB.xy)*uVolB.z, e=min(t,1.-t); float in1=smoothstep(.01,.07,min(e.x,e.y))*uVolB.w; if(in1<=0.&&!cab) return o;
  // the fine grid close by, the wide one farther off. In the ring between them each point asks one of the two, now this, now that: the frames that are laid over each other mix them
  vec2 t2=(p.xy+n.xy*.8-uVolC.xy)*uVolC.z; e=min(t2,1.-t2); bool fine=!cab&&uVolC.w*smoothstep(.02,.16,min(e.x,e.y))*smoothstep(13.,7.,p.z)>ignW(gl_FragCoord.xy+23.);
  volAt(fine?vec3(t2,clamp(log2(1.+max(p.z+n.z*.25,0.)),0.,4.)):vec3(t,clamp(log2(1.+max(p.z+(cab?0.:n.z*.6),0.)*.5)*.87914,0.,5.)),fine?24.:0.,fine?5.:6.); if(cab) return cabDay(qc,n,in1);
  gVk=in1; return mix(o,volR(b,n)*dn+.2*gCov*vec3(gV[0].x,gV[1].x,gV[2].x),in1)+gleam(p,n)*(1.-gCov)+(p.z<-.05?cutBack(p,n)*(1.-gCov):vec3(0.)); } // cars and people are not black: a fifth of what falls on them they give back
vec3 volE(vec3 p, vec3 n){ vec3 E=volO(p,n); gTu=0.; if(uTuK.w>1.){ float in1; E=inTube(p,n,E,in1); gTu=1.-in1; } return E; }
uniform vec4 uEnvS; uniform vec2 uEnvH;
${ENVBOX}
${FLASH}
// mirror light from the captured cube, moved to where the ray really meets the street walls. Asphalt, stone and cloth gather it from half the street: the light measured at the point itself knows better what that is than a picture taken some way off
vec3 envL(vec3 p, vec3 R, float rough){ float m=max(smoothstep(.45,.8,rough)*gVk*(1.-uDark),gTu); vec3 c=vec3(0.); if(m<1.){ vec3 q=uUnder<.5?envBox(p,R):R; c=textureLod(uEnvC,q,sqrt(rough)*uEnvP.w).rgb; if(uUnder<.5) c=litAll(c,normalize(R)); } if(m>0.){ vec4 b=vec4(R,1.); c=mix(c,max(vec3(dot(gV[0].yzwx,b),dot(gV[1].yzwx,b),dot(gV[2].yzwx,b)),0.)*.31831,m); } return c*(1.-gCov*mix(.68,.97,smoothstep(-.2,.3,R.z))); }`;
