// Light after dark, as every material of the walk mode reads it: street lamps, shop windows, screens, blinking lamps, lit rooms. GLSL, part of HEAD in shade.js, which also declares the uniforms.
// the maps of the lamps: how wide they look (tangent), nearest and farthest depth
export const LAMP_TAN = 1.9, LAMP_NEAR = 0.7, LAMP_FAR = 22;
export const LAMPS = /* glsl */ `float lampIn(vec3 w){ vec2 t=(w.xy-uLampB.xy)*uLampB.z, q=min(t,1.-t); return smoothstep(0.,.08,min(q.x,q.y)); }
vec4 lampA(vec3 w){ vec2 t=(w.xy-uLampB.xy)*uLampB.z; if(uLampB.w<=0.||t.x<0.||t.y<0.||t.x>1.||t.y>1.) return vec4(0.); vec2 q=min(t,1.-t); vec4 c=texture2D(uLamp,t); return vec4(c.rgb*uLampB.w*smoothstep(0.,.08,min(q.x,q.y)),c.a); } // a: share of screens
vec3 lampAt(vec3 w){ return lampA(w).rgb; }
// the pool under a street lamp and the light before a wall of screens: the same curves lamps.js draws the picture with, so that one light can be taken out of it and put back with a shadow
float poolAt(vec2 d, vec4 s, vec4 a){ vec2 q=a.z>.5?vec2(dot(d,a.xy)*.8,(d.y*a.x-d.x*a.y)*1.12):d; float x=length(q)/s.w, b=x*2.5, t=clamp((x-.6)*2.,0.,1.); b*=b; b*=b; return (1.-t*t*(3.-2.*t))/(1.+b); }
float wallAt(vec2 d, vec4 s, vec4 a){ float f=dot(d,a.xy), e=max(0.,abs(d.y*a.x-d.x*a.y)-a.w), D=length(vec2(f,e)); if(f<-1.5||D>=s.w) return 0.; float w=1.-D*D/(s.w*s.w); return w*w/(1.+D*D/200.)*(.62+.38*min(1.,D/9.))*(.25+.75*max(0.,f+1.5)/(D+1.5)); }
// is something between the point and light i? Its map looks straight down from the lamp. The farther up the thing that hides it, the wider the taps lie: sharp at the feet, soft at the head; a wall of screens has hardly any core shadow
float lampVis(int i, vec3 w, vec3 n, float size){ vec3 p=w+n*.03-uLs[i].xyz; float dz=-p.z-.02; if(dz<.8||uLt<=0.) return 1.; vec2 q=p.xy/(dz*LSP); float e=max(abs(q.x),abs(q.y)); if(e>.97) return 1.;
  vec2 o=vec2(float(i&1),float(i>>1)); float D=length(p), a=ignW(gl_FragCoord.xy+float(i)*7.)*6.2831, j=ignW(gl_FragCoord.yx+11.), hard=0., soft=0., tx=uLt*.5, r0=1.2*uLt/1024.; bool wide=size>1.;
  for(int k=0;k<6;k++){ a+=2.39996; bool h=k<2&&!wide; float t=h?0.:(wide?.12:.45)+(wide?1.9:1.3)*(float(k)+j)/6., f=t/max(D,2.), u=sqrt((float(k)+.5)/6.); vec2 c=(o+q*.5+.5)*uLt+vec2(cos(a),sin(a))*(r0+f*size*u/((1.-f)*dz*LSP)*tx); c=clamp(c,o*uLt+r0,(o+1.)*uLt-r0);
    float z=dz*(1.-f), s=texture(uCsm,vec3(c,.5+.5*(LFN.x-LFN.y/z))); if(h) hard+=s; else soft+=s; }
  return mix(wide?soft/6.:min(hard*.5,soft*.25),1.,smoothstep(.85,.97,e)); }
vec3 gLd=vec3(0.); // the part of lampE that comes straight from one of those lights: corners do not darken it, what stands in its way does
uniform vec4 uBeac[3], uSpot, uSpotD; uniform vec3 uBeacC[3];
// lamps that blink on a car, and a searchlight from above
vec3 beacE(vec3 w, vec3 n){ vec3 s=vec3(0.); if(uBeac[0].w>0.) for(int i=0;i<3;i++){ if(uBeac[i].w<=0.) break; vec3 d=uBeac[i].xyz-w; float q=dot(d,d); if(q<1600.) s+=uBeacC[i]*(max(dot(n,d)*inversesqrt(q+.01),0.)*.85+.15)*(1.-q/1600.)/(5.+q); }
  if(uSpot.w>0.){ vec3 d=uSpot.xyz-w; float l=length(d), c=dot(d,-uSpotD.xyz)/l; s+=vec3(.93,.97,1.)*uSpot.w*smoothstep(uSpotD.w,mix(uSpotD.w,1.,.45),c)*max(dot(n,d)/l,0.); } return s; }
// the same light with a direction: it comes from above and from the side where the picture gets brighter
// whoever is in the bus one rides in is lit by its two rows of tubes, as its walls are (vehicles/hero-material.js); x < 0: not in there
vec3 cabE(vec3 w, vec3 n){ if(uCabB.w<=0.) return vec3(-1.); vec3 p=(uCab*vec4(w,1.)).xyz; if(abs(p.y)>uCabB.x||abs(p.x)>uCabB.y||p.z<.3||p.z>uCabB.z) return vec3(-1.); vec3 m=mat3(uCab)*n; float e=.40+.10*m.z, y=uCabB.x-.36; for(int i=0;i<2;i++){ vec2 D=vec2((i==0?-y:y)-p.y,uCabB.z+.02-p.z); float l=length(D); e+=.66*max(dot(m.yz,D/l)+.06,0.)/(l+.30); } return vec3(1.,.955,.88)*uCabB.w*e*mix(1.,.2,smoothstep(uCabX-1.,uCabX+.7,p.x)); }
vec3 lampE(vec3 w, vec3 n){ gLd=vec3(0.); if(uUnder>.5) return vec3(0.); vec3 cab=cabE(w,n); if(cab.x>=0.) return cab; if(uLampB.w<=0.) return vec3(0.); vec4 c4=lampA(w+vec3(n.xy*.5,0.)); vec3 c=c4.rgb, away=beacE(w,n)+uLampB.w*(vec3(1.,.88,.72)*.13*(1.-lampIn(w))*exp(-max(w.z,0.)*.12)+uTown*(1.-.6*gCov)*(.75+.25*n.z)*exp(-max(w.z,0.)*.012)); // the glow of a city that never sleeps
  for(int i=0;i<4;i++){ if(float(i)>=uLn) break; vec4 a=uLd[i], s=uLs[i]; float k=uLc[i].w; if(k<=0.) continue; vec2 d=w.xy+n.xy*.5-s.xy; bool wide=a.w>0.; float P=wide?wallAt(d,s,a):poolAt(d,s,a); if(P<.004) continue;
    vec3 col=uLc[i].rgb*uLampB.w*k, to=s.xyz-w; c=max(c-col*P,0.); float g, h=s.z-w.z; if(h<=.3&&!wide){ away+=col*P*.04; continue; } // above the lamp head it is dark
    if(wide){ vec2 T=vec2(-a.y,a.x); vec3 t2=to; t2.xy+=T*clamp(-dot(to.xy,T),-a.w,a.w); t2.z=max(t2.z,2.5); g=P*(.16+1.05*max(dot(n,normalize(t2))*.85+.15,0.))*exp(-max(w.z-8.,0.)*.04); }
    else { vec3 l=normalize(to); float up=min(s.z/max(h,1.),2.2); g=poolAt((w.xy-s.xy)*up,s,a)*up*up*min(max(dot(n,l),0.)/max(l.z,.3),2.2)*smoothstep(.06,.3,l.z); }
    if(g>.003){ vec3 q=col*g*lampVis(i,w,n,wide?min(a.w*1.3,7.):.42); gLd+=q; away+=q; } away+=col*P*(wide?.10:.07)*(1.-.5*gCov); }
  float l=dot(c,vec3(.33)); if(l<.012) return c+away; float gx=dot(lampAt(w+vec3(2.4,0.,0.))-lampAt(w-vec3(2.4,0.,0.)),vec3(.33)), gy=dot(lampAt(w+vec3(0.,2.4,0.))-lampAt(w-vec3(0.,2.4,0.)),vec3(.33)); vec3 d=vec3(gx,gy,0.)/(l+.02)*1.1; float h=max(5.-w.z,-3.)*.2; d.z=h; d=normalize(d+vec3(0.,0.,1e-3));
  // lamps and shop windows light the lower floors and leave the rest of a house to the dark; screens reach high up
  return c*(mix(.13,.30,c4.a)+mix(1.12,.95,c4.a)*max(dot(n,d),0.))*mix(1.-.93*smoothstep(4.5,10.,w.z),exp(-max(w.z-6.,0.)*.05),c4.a)+away; }
// which rooms of an office house burn at night: whole floors, then groups of rooms of one tenant, then somebody who works late; x how bright, y the tone of the lamps from warm to cool
float nlh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec2 burns(vec2 id, float seed, float share){ float f=id.y+floor(seed*97.)*64.+.5, a=nlh(vec2(f,3.7)), w=3.+floor(nlh(vec2(f,9.1))*6.), g=nlh(vec2(floor((id.x+floor(a*31.))/w)+.5,f)), r=nlh(vec2(id.x*1.7+.3,f)), all=step(a,share*.28), some=(1.-all)*step(g,share*.55);
  return vec2(all*step(r,.94)*(.7+.3*r)+some*step(r,.86)*(.4+.6*r)+(1.-all-some)*step(r,share*.10)*.5,mix(nlh(vec2(floor(g*71.),f)),.45+.5*nlh(vec2(seed*61.,7.)),max(all,.5))); }
// the lamps in a mirror: a dull surface shows a little of those above it, wet ground and polished paint those that lie where the ray goes, drawn out along it
vec3 lampR(vec3 w, vec3 R, float rough){ if(uUnder>.5||uLampB.w<=0.) return vec3(0.); vec3 c=lampAt(w)*.10; float k=1.-smoothstep(.22,.5,rough); if(k<=0.) return c; vec2 h=normalize(R.xy+1e-5); vec3 f=lampAt(w+vec3(h*4.,0.))*.02+lampAt(w+vec3(h*13.,0.))*.04+lampAt(w+vec3(h*32.,0.))*.035; return mix(c,max(mix(vec3(dot(f,vec3(.33))),f,1.7),0.),k); }`;
