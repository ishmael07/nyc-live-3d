// What everything in the walk mode shares: sun with real shadows, the light between the houses, mirror light, street lamps, wet and snowy weather.
import * as THREE from 'three';
import { RM, RM_HEAD, RM_TAIL } from './play/rooms/light.js';

const v4 = (...a) => ({ value: new THREE.Vector4(...a) }), v3 = (...a) => ({ value: new THREE.Vector3(...a) }), tex = () => ({ value: null });
export const W = { // one set of uniforms for all materials
  // the shadow atlas: turn into the light's frame | per map: centre x, y, half size, metres per texel | depth scale, offset, number of maps, frame noise
  uCsm: tex(), uCov: v4(0, 0, 40, 0), uCsmR: { value: new THREE.Matrix4() }, uCsmS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 1)) }, uCsmZ: v4(1, 0, 0, 0), uCsmO: v4(0.5, 0.5, 0.5, 0.5), // O: depth offset of each map (Z has the one of the last)
  // uCov: the same picture also holds a small map seen straight from above (centre x, y, half size, on): what is under a shed, an awning or a tree gets less sky
  // light between the houses: 3D texture, its corner, 1/size and strength | the sky without houses, per colour a0 and the slope toward x, y, z
  uVol: tex(), uVolB: v4(0, 0, 1 / 256, 0), uOpen: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  uEnvC: tex(), uEnvP: v4(0, 0, 3, 6), uSunE: v3(), uSunV: v3(0, 0, 1), // what windows mirror, where it was taken and its mip levels; sunlight, its direction
  uLamp: tex(), uLampB: v4(0, 0, 0.005, 0), // light of street lamps and shop windows seen from above: corner, 1/size, strength
  // the few lights that throw shadows (lamps.js picks them, gfx/atlas.js draws their maps): place, reach | colour, faded in | direction of its road (z = 1) or of the wall, half width of the wall | how many, size of a map in the atlas
  uLs: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 9, 20)) }, uLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uLd: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 0, 0, 0)) }, uLn: { value: 0 }, uLt: { value: 0.25 },
  uBeac: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uBeacC: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uSpot: v4(0, 0, 0, 0), uSpotD: v4(0, 0, -1, 1), // blinking lamps of up to three police cars and the searchlight of a helicopter: place and strength, colour | direction and edge (play/law/lights.js)
  uHaze: v4(0.6, 0.7, 0.8, 0), uHazeK: v4(60, 1 / 5200, 0, 0), // colour, start, 1/scale, -, -
  // uSheen: a rainy sky is many times brighter than the street; its mirror image on wet ground is held back so that the ground stays darker than when dry
  uEyeW: v3(), uTown: v3(0.045, 0.039, 0.032), uWet: { value: 0 }, uSheen: { value: 1 }, uVeil: { value: 0 }, uSnow: { value: 0 }, uRain: { value: 0 }, uUnder: { value: 0 }, uTime: { value: 0 }, uSunW: v3(0, 0, 1), uDark: { value: 0 },
};
W.uUnderG = W.uUnder; Object.assign(W, RM); // RM: the room one is in
/** The second output every opaque material writes: normal, roughness, reflectivity. Goes in front of HEAD. */
export const OUT2 = '#ifndef OUT2_OFF\n#define TWO\nlayout(location=1) out highp vec4 gB;\n#endif\n';
// the maps of the lamps: how wide they look (tangent), nearest and farthest depth
export const LAMP_TAN = 1.9, LAMP_NEAR = 0.7, LAMP_FAR = 22;
export const HEAD = /* glsl */ `
#define LSP ${LAMP_TAN.toFixed(3)}
const vec2 LFN=vec2(${((LAMP_FAR + LAMP_NEAR) / (LAMP_FAR - LAMP_NEAR)).toFixed(6)},${((2 * LAMP_FAR * LAMP_NEAR) / (LAMP_FAR - LAMP_NEAR)).toFixed(6)});
uniform highp sampler2DShadow uCsm; uniform mat4 uCsmR; uniform vec4 uCsmS[4], uCsmZ, uCsmO, uCov, uVolB, uOpen[3], uEnvP, uLampB, uHaze, uHazeK; uniform highp sampler3D uVol; uniform samplerCube uEnvC; uniform sampler2D uLamp;
uniform vec4 uLs[4], uLc[4], uLd[4]; uniform vec3 uSunE, uSunV, uEyeW, uSunW, uTown; uniform float uLn, uLt, uWet, uSheen, uVeil, uSnow, uRain, uUnder, uTime, uDark;
varying vec3 vWpos;
float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
float ignW(vec2 p){ return fract(52.9829189*fract(dot(p+uCsmZ.w*5.588238,vec2(.06711056,.00583715)))); }
${RM_HEAD}
// sun: the first map that holds the point; the borders are dithered, so nobody sees where one map ends
float sunVis(vec3 w, vec3 n){
  if(uUnder>.5) return 0.; float r1=ignW(gl_FragCoord.xy); int C=int(uCsmZ.z);
  for(int i=0;i<C;i++){ vec4 c=uCsmS[i]; vec3 p=(uCsmR*vec4(w+n*c.w*1.7,1.)).xyz; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.985-.09*r1) continue;
    float z=p.z*uCsmZ.x+uCsmO[i]-c.w*.6*uCsmZ.x; if(z<0.||z>1.) return 1.; vec3 T=i==3?vec3(.5,.5,.25):vec3(float(i&1)*.5,float(i>>1)*.5,.5); vec2 t=T.xy+(q*.5+.5)*T.z; float rad=max(i==0?.02:i==1?.045:i==2?.11:.45,c.w*1.3)/c.z*.5*T.z, s=0., a=r1*6.2831;
    for(int k=0;k<5;k++){ float f=sqrt((float(k)+.5)/5.); a+=2.39996; s+=texture(uCsm,vec3(t+vec2(cos(a),sin(a))*f*rad,z)); } return s*.2; }
  return 1.; }
float citySun(vec3 w){ return sunVis(w,uSunV); }
vec4 gV[3]; float gVk=0.; // what volE read last: the light around this point, which is also what a dull surface mirrors
vec2 gRk; float gCov=0.; // how much of the sky above is hidden by something low, set by volE; only what looks up needs a gap of half a metre, so the beams right under a deck count as covered
float covered(vec3 w, vec3 n){ if(uCov.w<.5||w.z>24.) return 0.; vec2 q=(w.xy+n.xy*.55-uCov.xy)/uCov.z; float e=max(abs(q.x),abs(q.y)); if(e>.97) return 0.; float z=(75.05-w.z-n.z*(n.z>0.?.55:.75))/80., a=ignW(gl_FragCoord.yx+17.)*6.2831, s=0.; int K=uCsmZ.z<3.5?3:6; for(int k=0;k<K;k++){ float f=sqrt((float(k)+.5)/float(K))*1.7; a+=2.39996; s+=texture(uCsm,vec3(vec2(.75,.5)+(clamp(q+vec2(cos(a),sin(a))*f/uCov.z,-.99,.99)*.5+.5)*.25,z)); } return (1.-s/float(K))*smoothstep(.97,.75,e); }
// everything but the sun: sky seen between the houses, sunny walls across the street, the ground
vec3 volE(vec3 p, vec3 n){
  gVk=0.; gCov=uUnder>.5?0.:covered(p,n); vec4 b=vec4(n.xy,n.z*(1.-(n.z>0.?.9:.45)*gCov),1.-.6*gCov); vec3 o=max(vec3(dot(uOpen[0].yzwx,b),dot(uOpen[1].yzwx,b),dot(uOpen[2].yzwx,b)),0.); if(uUnder>.5) return o; o*=mix(.42,1.,smoothstep(0.,90.,p.z));
  vec2 t=(p.xy+n.xy*2.2-uVolB.xy)*uVolB.z, e=min(t,1.-t); float in1=smoothstep(.01,.07,min(e.x,e.y))*uVolB.w; if(in1<=0.) return o;
  float k=clamp(log2(1.+max(p.z+n.z*.6,0.)*.5),0.,4.99); vec3 r; for(int c=0;c<3;c++){ vec4 s=texture(uVol,vec3(t,(float(c)*6.+k+.5)/18.)); gV[c]=s; r[c]=max(dot(s.yzwx,b),.15*s.x); } gVk=in1; return mix(o,r,in1); }
// mirror light from the captured cube, moved to where the ray really meets the street walls. Asphalt, stone and cloth gather it from half the street: the light measured at the point itself knows better what that is than a picture taken some way off
vec3 envL(vec3 p, vec3 R, float rough){ vec3 q=R; if(uUnder<.5){ vec3 d=p-uEnvP.xyz; float r=max(length(d.xy)*1.25,34.), b=dot(d,R), c=dot(d,d)-r*r, t=-b+sqrt(max(b*b-c,0.)); q=d+R*t; } vec3 c=textureLod(uEnvC,q,sqrt(rough)*uEnvP.w).rgb; float m=smoothstep(.45,.8,rough)*gVk*(1.-uDark); if(m>0.){ vec4 b=vec4(R,1.); c=mix(c,max(vec3(dot(gV[0].yzwx,b),dot(gV[1].yzwx,b),dot(gV[2].yzwx,b)),0.)*.31831,m); } return c*(1.-gCov*mix(.68,.97,smoothstep(-.2,.3,R.z))); }
vec2 envAB(float NV, float r){ vec4 a=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float k=min(a.x*a.x,exp2(-9.28*NV))*a.x+a.y; return vec2(-1.04,1.04)*k+a.zw; }
vec2 octN(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return n.xy*.5+.5; }
float lampIn(vec3 w){ vec2 t=(w.xy-uLampB.xy)*uLampB.z, q=min(t,1.-t); return smoothstep(0.,.08,min(q.x,q.y)); }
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
vec3 lampE(vec3 w, vec3 n){ gLd=vec3(0.); if(uUnder>.5||uLampB.w<=0.) return vec3(0.); vec4 c4=lampA(w+vec3(n.xy*.5,0.)); vec3 c=c4.rgb, away=beacE(w,n)+uLampB.w*(vec3(1.,.88,.72)*.13*(1.-lampIn(w))*exp(-max(w.z,0.)*.12)+uTown*(1.-.6*gCov)*(.75+.25*n.z)*exp(-max(w.z,0.)*.012)); // the glow of a city that never sleeps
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
vec3 lampR(vec3 w, vec3 R, float rough){ if(uUnder>.5||uLampB.w<=0.) return vec3(0.); vec3 c=lampAt(w)*.10; float k=1.-smoothstep(.22,.5,rough); if(k<=0.) return c; vec2 h=normalize(R.xy+1e-5); vec3 f=lampAt(w+vec3(h*4.,0.))*.02+lampAt(w+vec3(h*13.,0.))*.04+lampAt(w+vec3(h*32.,0.))*.035; return mix(c,max(mix(vec3(dot(f,vec3(.33))),f,1.7),0.),k); }
${RM_TAIL}
float hazeAt(float d){ float t=max(0.,(d-uHazeK.x)*uHazeK.y); return 1.-exp(-t*sqrt(t)-t*.35); }
// all light on one opaque point, written to the outputs. n in world space, glow = added light
void lit(vec3 alb, vec3 n, float rough, float metal, float ao, float glow){
  vec3 V=normalize(uEyeW-vWpos), H=normalize(V+uSunV); float nl=max(dot(n,uSunV),0.), nv=max(dot(n,V),1e-3), nh=max(dot(n,H),0.), vh=max(dot(V,H),0.), rs=max(rough,uVeil), a=max(rs*rs,.002), a2=a*a, dn=nh*nh*(a2-1.)+1., D=a2/(3.14159*dn*dn), G=.5/mix(2.*nl*nv,nl+nv,a);
  vec3 f0=mix(vec3(.04),alb,metal), dif=alb*(1.-metal), F=f0+(1.-f0)*pow(max(1.-vh,0.),5.), sun=nl>0.?uSunE*nl*sunVis(vWpos,n):vec3(0.); vec2 ab=envAB(nv,rough);
  vec3 E=volE(vWpos,n); E+=lampE(vWpos,n)-gLd; vec3 ind=(dif*E*.31831+envL(vWpos,reflect(-V,n),rough)*(f0*ab.x+ab.y))*ao, dir=sun*(dif*.31831+F*min(D*G,40.))+dif*gLd*.31831*mix(1.,ao,.5), c=ind+dir+alb*glow;
  #ifdef HAZE
    c=mix(c,uHaze.rgb,hazeAt(distance(vWpos,uEyeW)));
  #endif
  vec3 lu=vec3(.3,.6,.1); gl_FragColor=vec4(c,clamp(dot(ind,lu)/max(dot(ind+dir,lu),1e-4),0.,1.));
  #ifdef TWO
    gB=vec4(octN(n),rough,mix(.04,1.,metal)*ab.x+ab.y);
  #endif
}
`;
/** Lets a program that was not written for the walk mode fill the second output as well: WebGL drops a draw that leaves one out. `ind` = share of its light that corners may darken. */
export function second(f, ind = 0.5) {
  if (/out\s+highp\s+vec4\s+gB\b/.test(f)) return f; const at = f.lastIndexOf('}');
  return OUT2 + f.slice(0, at).replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (m) => `${m}\n#ifdef TWO\n gB=vec4(.5,.5,1.,0.);\n#endif\n`) + `\n#ifdef TWO\n gl_FragColor.a=${ind.toFixed(2)};\n#endif\n}` + f.slice(at + 1);
}
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition )', 'normalize( ( viewMatrix * vec4( uEyeW - vWpos, 0. ) ).xyz )') // the map's camera has its place baked in: only world positions tell where the eye is
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n directLight.color=uSunE*sunVis(vWpos,inverseTransformDirection(geometryNormal,viewMatrix));\n#ifdef STANDARD\n gRk.x=material.roughness; material.roughness=max(gRk.x,uVeil);\n#ifdef USE_CLEARCOAT\n gRk.y=material.clearcoatRoughness; material.clearcoatRoughness=max(gRk.y,uVeil);\n#endif\n#endif\n#endif')
  .replace(/(NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?RE_Direct\( [^;]*;)/, '$1\n#if UNROLLED_LOOP_INDEX == 0 && defined( STANDARD )\n material.roughness=gRk.x;\n#ifdef USE_CLEARCOAT\n material.clearcoatRoughness=gRk.y;\n#endif\n#endif'); // behind clouds there is no small bright disc to be mirrored
if (!LIGHTS.includes('uSunE*sunVis') || !LIGHTS.includes('material.roughness=gRk.x') || !LIGHTS.includes('uEyeW')) console.error('walk mode: three.js changed its light code, shade() needs a look');
const mats = new WeakSet();
export const shaded = (m) => mats.has(m);
/** `wet`: how much rain darkens and polishes it (0 for things under a roof), `up`: takes snow on top. */
export function shade(m, { wet = 0.6, up = false } = {}) {
  if (mats.has(m)) return m; mats.add(m); const thin = !!m.alphaToCoverage; m.alphaToCoverage = false; const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), had = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');
  m.onBeforeCompile = (s, r) => {
    if (had) prev.call(m, s, r); Object.assign(s.uniforms, W); if (s.fragmentShader.includes('uCsmR')) return; // a copy of a material that has it all
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWpos;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 wq=vec4(transformed,1.);\n#ifdef USE_BATCHING\n wq=batchingMatrix*wq;\n#endif\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWpos=(modelMatrix*wq).xyz; }');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <lights_fragment_begin>', LIGHTS);
    // three.js has put the plain light of the sky into irradiance and radiance already: ours takes its place, or all things get a milky shine
    f = f.replace('#include <lights_fragment_maps>', `{ vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix), wv=normalize(uEyeW-vWpos);
        #if defined(RE_IndirectDiffuse)
          irradiance=volE(vWpos,wn); irradiance=irradiance+lampE(vWpos,wn); // in this order: lampE asks what volE found overhead
        #endif
        #if defined(RE_IndirectSpecular)
          radiance=(envL(vWpos,reflect(-wv,wn),material.roughness)*mix(1.,uSheen,smoothstep(.75,.95,wn.z))+lampR(vWpos,reflect(-wv,wn),material.roughness))${thin ? '*.2' : ''};
          #ifdef USE_CLEARCOAT
            { vec3 cn=inverseTransformDirection(geometryClearcoatNormal,viewMatrix), q=envL(vWpos,reflect(-wv,cn),mix(material.clearcoatRoughness,.34,.7*max(dot(wv,cn),0.))); // seen from the front lacquer mirrors softly, and never the burning sky of another street
              float most=1.3*max(gVk>0.?dot(vec3(gV[0].x+gV[0].w,gV[1].x+gV[1].w,gV[2].x+gV[2].w),vec3(.3,.6,.1)):0.,dot(irradiance,vec3(.3,.6,.1)))+.2*uSunE.y*uSunV.z+.02, lq=dot(q,vec3(.3,.6,.1)); clearcoatRadiance=q/(1.+max(lq-most*.5,0.)/most); }
          #endif
        #endif
      }`);
    if (thin) f = f.replace('#include <roughnessmap_fragment>', 'if(diffuseColor.a<ignW(gl_FragCoord.xy)*.96+.02) discard;\n#include <roughnessmap_fragment>'); // leaves and twigs thinner than a pixel: some frames show them, some do not
    if (wet) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,roughnessFactor*.45,uWet*${wet.toFixed(2)}); diffuseColor.rgb*=1.-.35*uWet*${wet.toFixed(2)};`);
    if (up) f = f.replace('#include <lights_physical_fragment>', `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float sn=uSnow*smoothstep(.45,.8,wn.z+vno(vWpos.xy*7.)*.2-.1); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),sn); roughnessFactor=mix(roughnessFactor,.85,sn); }\n#include <lights_physical_fragment>`);
    f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(4e3)); // the sun in a polished bonnet is brighter than the picture can hold: it must not turn into "no number"
      #ifdef OPAQUE
      { vec3 iq=reflectedLight.indirectDiffuse-min(gLd*material.diffuseContribution*.31831,reflectedLight.indirectDiffuse)+reflectedLight.indirectSpecular, lu=vec3(.3,.6,.1); gl_FragColor.a=clamp(dot(iq,lu)/max(dot(outgoingLight,lu),1e-4),0.,1.)${thin ? '+2.' : ''}; // + 2 marks leaves and twigs for the pass that lays the frames over each other
        #ifdef TWO
          vec2 ab=envAB(max(dot(normal,geometryViewDir),1e-3),material.roughness); gB=vec4(octN(inverseTransformDirection(normal,viewMatrix)),material.roughness,mix(.04,1.,metalnessFactor)*ab.x+ab.y);
        #endif
      }
      #else
        gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze.rgb*(gl_FragColor.a>0.?1.:0.),hazeAt(distance(vWpos,uEyeW)));
      #endif`);
    s.fragmentShader = OUT2 + f.replace(/return vec3\(\.5\);(\s*#endif)/, 'return envL(vWpos,w,.3);$1'); // the cabins of the cars ask for scene.environment, which is now the captured panorama
  };
  m.customProgramCacheKey = () => `walk|${wet}|${up}|${thin}|${had ? key?.() ?? prev.toString() : ''}`; return m;
}
