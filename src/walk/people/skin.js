// The material of a person: a mesh moved by the bones and the face shapes of a row of the pose texture, with skin that lets light in, eyes that are real balls, hair in strands and cloth with a weave.
// The bodies come from scripts/people/bake.py, see body.js; what a row of the pose texture holds is written down at WIDTH.
import { GLSL_WIND, WIND } from '../gfx/wind.js';
import * as THREE from 'three';
import { shade, W } from '../shade.js';

/** One row of the pose texture: 52 bones of three texels each (rows of a 3 x 4 matrix that takes a point of the bind pose to where it is now), then how far the lids are closed, where the eyes look (left, up) and a smile, then six pairs: number of a face shape and how much of it. */
export const BONES = 52, MOOD = BONES * 3, SAY = MOOD + 1, WIDTH = SAY + 3;
/** Parts of a body, the number every point carries. */
export const PARTS = ['skin', 'scalp', 'card', 'eye', 'lash', 'mouth', 'top', 'bottom', 'shoe', 'coat', 'hat', 'scarf', 'bag', 'hard', 'glove', 'fur'], COLS = PARTS.length;
/** How far (m) an eyeball draws back while the lids close over it. */
export const SINK = 0.0022;
/** Fine structures, one tile each in weave.ktx2 (scripts/people/weave.py): layer, tiles a metre, roughness, sheen of loose fibres, how strongly it shows. */
export const CLOTH = { skin: [0, 1 / 0.026, 0.5, 0, 0.8], cotton: [1, 1 / 0.016, 0.86, 0.10, 0.7], denim: [2, 1 / 0.028, 0.84, 0.10, 0.9], wool: [3, 1 / 0.056, 0.95, 0.55, 1], knit: [4, 1 / 0.044, 0.92, 0.50, 0.9], nylon: [5, 1 / 0.15, 0.57, 0.05, 0.42], shell: [1, 1 / 0.02, 0.74, 0.08, 0.5], leather: [6, 1 / 0.042, 0.46, 0, 0.9], fleece: [7, 1 / 0.06, 0.97, 0.70, 1], suit: [1, 1 / 0.012, 0.80, 0.18, 0.35], hard: [6, 1 / 0.03, 0.34, 0, 0.12] };

const plain = (t, near = true) => { t.minFilter = t.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
export const boneTexture = (rows, data = new Float32Array(WIDTH * rows * 4)) => plain(new THREE.DataTexture(data, WIDTH, rows, THREE.RGBAFormat, THREE.FloatType));
const GLOVE = PARTS.indexOf('glove');
/** For whoever has bare hands on his picture: gloves of a colour (linear) that are on while it is colder than T degrees. kind: 1 knitted, 2 leather. A number in the place of the glove that is read in the shader, see hands there. */
export const mitts = ([r, g, b], T, kind = 1) => [r, g, b, 100 * kind + 50 + Math.max(-49, Math.min(49, T))]; // more than 49 would run into the kind
/** How cold the hands have it, Celsius: people/index.js moves it on in steps, so that nobody's gloves come and go with every tenth of a degree. */
export const CHILL = { value: 12 };
/** One row per outfit: what the colours of each part are multiplied with (linear), then in the fourth number of the first texel a number of its own for this person. rows: [{ part: [r, g, b] }] */
export function outfitTexture(rows) {
  const d = new Float32Array(COLS * Math.max(1, rows.length) * 4).fill(1); rows.forEach((r, i) => PARTS.forEach((p, j) => { const c = r[p]; if (c) d.set(c.slice(0, 3), (i * COLS + j) * 4); })); rows.forEach((r, i) => { d[i * COLS * 4 + 3] = r.seed ?? (i * 0.137 + 0.31) % 1; if (r.mitts) d.set(r.mitts, (i * COLS + GLOVE) * 4); });
  return plain(new THREE.DataTexture(d, COLS, Math.max(1, rows.length), THREE.RGBAFormat, THREE.FloatType));
}
const MOVE = /* glsl */ `
uniform float uChill; attribute vec4 aBone, aWeight, aTan, aAnim, aBody; attribute vec2 aPart; // aAnim: row a, row b, blend, outfit. aBody: height, width, what is in the hand, how far faded out. aPart: number of the part, thin places (skin) or how light it is there (cloth: the lining of a coat shares its picture with the outside)
uniform highp sampler2D uBones, uCols; uniform float uTime; uniform vec4 uHead; vec3 gDn=vec3(0.); float gShut=0.;
vec4 row(int x,float r){ return texelFetch(uBones,ivec2(x,int(r+.5)),0); }
#ifdef LEAN
 int bone(float b){ int i=int(b+.5); return i>36?10:i>21?7:i>18?2:i; } // far away nobody has fingers
#else
 int bone(float b){ return int(b+.5); }
#endif
void add(float b,float w,float r,inout vec4 X,inout vec4 Y,inout vec4 Z){ if(w<.002) return; int i=bone(b)*3; X+=row(i,r)*w; Y+=row(i+1,r)*w; Z+=row(i+2,r)*w; }
void pose(out vec4 X,out vec4 Y,out vec4 Z){ X=Y=Z=vec4(0.); vec4 w=aWeight/255.; float f=aAnim.z, k=1.-f; add(aBone.x,w.x*k,aAnim.x,X,Y,Z); add(aBone.y,w.y*k,aAnim.x,X,Y,Z); add(aBone.z,w.z*k,aAnim.x,X,Y,Z); add(aBone.w,w.w*k,aAnim.x,X,Y,Z); if(f>.004){ add(aBone.x,w.x*f,aAnim.y,X,Y,Z); add(aBone.y,w.y*f,aAnim.y,X,Y,Z); add(aBone.z,w.z*f,aAnim.y,X,Y,Z); add(aBone.w,w.w*f,aAnim.y,X,Y,Z); } }
/** How much a point belongs to a hand. */ float inHand(float b){ return step(6.5,b)*step(b,7.5)+step(9.5,b)*step(b,10.5)+step(21.5,b); }
float hands(){ vec4 w=aWeight/255.; return clamp(w.x*inHand(aBone.x)+w.y*inHand(aBone.y)+w.z*inHand(aBone.z)+w.w*inHand(aBone.w),0.,1.); }
vec3 put(vec4 X,vec4 Y,vec4 Z,vec3 p){ vec4 q=vec4(p,1.); return vec3(dot(X,q),dot(Y,q),dot(Z,q)); }
vec3 turn(vec4 X,vec4 Y,vec4 Z,vec3 n){ return vec3(dot(X.xyz,n),dot(Y.xyz,n),dot(Z.xyz,n)); }
vec3 bodySize(vec3 p){ return p*vec3(aBody.y,aBody.y,1.)*aBody.x; }
/** Everybody blinks every few seconds, now and then twice. */
float blinkAt(float t,float s){ float r=.21+.10*fract(s*7.31),p=t*r+s*13.7,i=floor(p),f=(p-i)/r; f-=.4*fract(sin(i*12.9+s*78.2)*437.5); float a=smoothstep(0.,.07,f)*smoothstep(.24,.10,f),b=step(.8,fract(i*.618+s))*smoothstep(.34,.40,f)*smoothstep(.56,.43,f); return max(a,b); }
uniform vec4 uHat; uniform vec3 uHatR; /* a hat is on: the hair under it lies flat. Middle, on or off; half its length, width, height */
vec3 press(vec3 p){ if(uHat.w<.5) return p; vec3 d=(p-uHat.xyz)/uHatR; float l=length(d); return l>1.?mix(p,uHat.xyz+(p-uHat.xyz)/l,smoothstep(-.12,.06,d.z)):p; }
#ifdef FACE
uniform highp sampler2D uShape; // where each point of the head goes in 28 shapes of the face, 28 rows further on how its normal turns; both again for every uHead.z points
void shape(float i,float w,inout vec3 d){ if(abs(w)<.004) return; int n=int(uHead.z); ivec2 q=ivec2(gl_VertexID%n,gl_VertexID/n*56+int(i+.5)); d+=texelFetch(uShape,q,0).xyz*w; gDn+=texelFetch(uShape,q+ivec2(0,28),0).xyz*w; }
vec3 face(vec3 p,float seed){
  vec4 m=row(${MOOD},aAnim.x); gShut=clamp(max(blinkAt(uTime,seed),m.x),0.,1.); if(abs(aPart.x-3.)<.5) return p-vec3(${SINK.toFixed(4)}*min(1.,gShut/.6),0.,0.); /* some lids close exactly on the ball: both would flicker through each other */ if(gl_VertexID>=int(uHead.x)) return p; vec3 d=vec3(0.);
  shape(15.,gShut,d); shape(16.,gShut,d); shape(17.,max(m.w,0.),d); shape(18.,max(-m.w,0.),d); if(m.y>0.) shape(24.,m.y*2.,d); else shape(25.,-m.y*2.,d); if(m.z>0.) shape(26.,m.z*3.2*(1.-gShut),d); else shape(27.,-m.z*1.5*(1.-gShut),d); // the lids go along with the eyes
  for(int k=0;k<3;k++){ vec4 s=row(${SAY}+k,aAnim.x); shape(s.x,s.y,d); shape(s.z,s.w,d); } return p+d*uHead.y; }
#endif`;
/** The hem of a long coat and the ends of a scarf in the wind: only the side away from it lifts, so that no leg comes through the cloth. n: normal in the body's frame, z: height in the rest pose, part: see PARTS, s: a number of his own. */
const BLOWN = /* glsl */ `
vec3 blown(vec3 n, float z, float part, float s){
  float hem=part>8.5&&part<9.5?smoothstep(.96,.50,z):part>10.5&&part<11.5?.5*smoothstep(1.36,1.12,z):0.; if(hem<=0.) return vec3(0.); vec2 w=windAt(instanceMatrix[3].xy), l=vec2(dot(instanceMatrix[0].xy,w),dot(instanceMatrix[1].xy,w)); float v=length(w); if(v<.6) return vec3(0.); l/=max(length(l),1e-4);
  float way=uWindR.z/1248., k=hem*max(0.,dot(n.xy,l))*min(.17,.0065*v*v/(1.+.03*v*v)); k*=.62+.28*sin(6.2832*(430.*way+s)-z*7.)+.16*sin(6.2832*(710.*way+s*3.)+z*11.); return vec3(l*k,k*.28); }`;
const PAINT = /* glsl */ `
varying vec4 vP, vT; varying vec3 vE; varying vec2 vU; flat varying vec4 vI; flat varying vec3 vLook, vC, vH; // vP: place in the bind pose, thin. vT: along u (view) and which side the third axis is; eyes: the head's x axis. vE: eyes: the head's z axis. vI: number of its own, gone, part, thing in hand. vLook: lids, eyes. vC, vH: tint of the part, of the hair
uniform sampler2D uMap, uNor, uMask; uniform highp sampler2DArray uWeave; uniform vec4 uSize, uLid, uLip, uKind[16]; uniform vec3 uIris, uHair, uEye[2], uTone[16]; uniform float uNoHead, uStrong[16], uChill;
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
/** Hair: light and dark from the picture, the colour mostly its own: a packed picture makes red and green specks in dark hair. */
vec3 hairCol(vec3 c){ float l=dot(c,vec3(.3,.6,.1)), hl=dot(uHair,vec3(.3,.6,.1)), lo=hl*.5*smoothstep(.1,.4,hl); if(l<lo*2.){ float w=l+.5*lo; w=lo+(lo*2.-lo)*smoothstep(0.,2.5*lo,w)*.98; c*=w/max(l,1e-3); l=w; } /* between white strands one looks at white strands further in, not at a black scalp */ c=mix(c,uHair*l/max(dot(uHair,vec3(.3,.6,.1)),1e-3),.75); return mix(c,vec3(l),.3*smoothstep(1.5,2.4,c.r/max(c.g,1e-4))); } // the pictures of brown hair are redder than brown hair is
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float gRough=.8,gSheen=0.,gSkin=0.,gEye=0.,gHair=0.,gThin=0.,gSpec=1.,gOcc=1.,gLid=1.,gWetK=0.; vec3 gT=vec3(0.,0.,1.),gBall=vec3(0.),gSt=vec3(.5); vec2 gS=vec2(1.,0.); // gT: tilt from the pictures, gBall: normal of the eye in the head's frame, gS: direction of the strands
/** The mirrored surroundings are a small cube with blocky low levels: rough things look at a slightly different place in every pixel and frame, or they shine like chrome. */
vec3 blurR(vec3 R,float k){ if(k<.2) return R; float a=ignW(gl_FragCoord.xy)*6.2831,z=ignW(gl_FragCoord.yx+31.)*2.-1.,q=sqrt(1.-z*z); return normalize(R+vec3(cos(a)*q,sin(a)*q,z)*min(k,.8)*.75); }
#ifdef NEARBY
/** Single hairs: noise smeared along the direction they lie in, as fine as a pixel can show. q: place in tiles of 50 mm, px: metres in a pixel. Height, tilt, thickness of the lock, all around .5 */
vec3 strands(vec2 q,vec2 cs,float px){ float l=max(0.,log2(px/.00024)),i=floor(l),f=l-i,k=exp2(-i),th=.5*atan(cs.y,cs.x); vec2 d=vec2(cos(th),-sin(th))*.0057; vec3 a=vec3(0.),b=vec3(0.); for(int j=-4;j<5;j++){ vec2 e=d*float(j); a+=textureLod(uWeave,vec3(q*k+e,8.),0.).rgb; b+=textureLod(uWeave,vec3(q*k*.5+e+.37,8.),0.).rgb; }
  return clamp((mix(a,b,f)/9.-.5)*2.8*smoothstep(.006,.0018,px)/sqrt((1.-f)*(1.-f)+f*f)+.5,0.,1.); }
#endif
/** An eye: a white ball with veins, a window in front of a coloured disc that lies deeper, and the lids that shade it. Lengths in millimetres. */
vec3 eyeball(){
  int o=vP.y>0.?0:1; float sd=vP.y>0.?1.:-1., R=uSize.w*1000.; vec3 v=normalize(vP.xyz-uEye[o]), g=vec3(0.,vLook.yz*(12.3/R)); g.x=sqrt(max(.05,1.-dot(g.yz,g.yz))); vec3 a=normalize(vec3(-g.y,g.x,0.)), b=cross(g,a), X=normalize(vT.xyz), Z=normalize(vE), Y=cross(Z,X), ve=normalize(vViewPosition), e=vec3(dot(ve,X),dot(ve,Y),dot(ve,Z));
  vec2 d=vec2(dot(v,a),dot(v,b))*R; float r=length(d), px=max(length(dFdx(d)),length(dFdy(d))); vec3 et=vec3(dot(e,a),dot(e,b),dot(e,g)); float cr=sqrt(1.-min(.95,dot(et.xy,et.xy)/1.79)); vec2 di=d-et.xy/1.337/cr*mix(2.9,.3,smoothstep(1.5,6.1,r)); float ri=length(di), th=atan(di.y,di.x);
  float al=atan(v.y*sd,v.x), el=asin(clamp(v.z,-1.,1.)), u=(al-uLid.x)/uLid.y, k0=uLid.z+uLid.w*u, U=min(abs(u),1.2), hu=k0+uLip.x*(1.-pow(U,2.3)), hl=k0-uLip.y*(1.-pow(U,2.4)); hu=mix(hu,hl,vLook.x*.96); float up=(hu-el)*R, lo=(el-hl)*R;
  float fib=n3(vec3(cos(th)*6.,sin(th)*6.,ri*.30+vI.x*9.))*.55+n3(vec3(cos(th)*17.,sin(th)*17.,ri*.55))*.55, ring=smoothstep(2.6,3.4,ri+.5*fib); vec3 iris=uIris*mix(2.0,1.05,ring)*(.22+1.5*fib*fib+.35*fib); iris=mix(iris,iris*vec3(1.25,.95,.7),(1.-ring)*.6); iris*=1.-.82*smoothstep(4.6,6.0,ri); iris*=.70+.75*smoothstep(-.3,1.,dot(di/max(ri,.01),vec2(0.,-1.)))*smoothstep(1.4,4.6,ri); // light falls through the window onto the far side
  float pu=mix(1.85,3.0,uDark), aa=max(px*.7,.10); iris=mix(vec3(.0035),iris,smoothstep(pu-aa,pu+.18+aa,ri));
  float cor=smoothstep(.45,1.,U), vein=0.; if(px<.45){ vec3 q=vec3(v.y*R*.32,v.z*R*1.6,sd*3.+vI.x*7.); vein=smoothstep(.60,.80,n3(q+n3(q*2.3)*1.2))*cor; } vec3 w=mix(vec3(.46,.425,.40),vec3(.38,.27,.235),cor*.75); w=mix(w,vec3(.40,.15,.12),vein*.38); if(u<0.) w=mix(w,vec3(.40,.17,.145),smoothstep(-.80,-.97,u)*.85); // the pink corner beside the nose
  vec3 c=mix(iris,w,smoothstep(5.75-aa,6.35+aa,r)); float in_=smoothstep(6.5,5.5,r); vec3 n=normalize(mix(v,normalize(v*R-g*(R-7.8)),in_)); gBall=n; gEye=1.; gRough=mix(.20,.055,in_);
  gLid=smoothstep(-.4,3.4,up)*mix(.55,1.,smoothstep(0.,1.3,lo)); c*=mix(.16,1.,gLid)*mix(1.,.86,smoothstep(8.,13.,abs(d.x))); gOcc=mix(.35,1.,gLid); float wl=(lo-.35)/max(.30,px*.6); gWetK=exp(-wl*wl)*step(U,1.)*(1.-vLook.x); return c; }
vec3 paint(){
  int p=int(vI.z+.5); if(uNoHead>.5&&vP.z>1.455&&p!=12) discard; if(vI.y!=0.){ float r=ignW(gl_FragCoord.yx); if(vI.y>0.?r<vI.y:r>=-vI.y) discard; }
  if(p==3) return eyeball()*vC;
  vec4 t=texture2D(uMap,vU), m=texture2D(uMask,vU); vec3 c=t.rgb; {vec3 lo=texture2D(uMap,vU,2.).rgb; float a=dot(c,vec3(.3,.6,.1))+.002,b=dot(lo,vec3(.3,.6,.1))+.002; c=mix(c,lo*a/b,.8);} /* light and dark from the fine picture, colour from a coarser one: packing leaves specks of colour */  gRough=m.a; vec2 q=vU*uSize.xy; float px=max(length(dFdx(vP.xyz)),length(dFdy(vP.xyz))); vec4 nr=texture2D(uNor,vU); vec2 n=vec2(nr.r,nr.a)*2.-1.; gS=m.gb*2.-1.;
  if(p==2||p==4||p==15){ vec2 qx=dFdx(q),qy=dFdy(q); float lod=.5*log2(max(dot(qx,qx),dot(qy,qy))+1e-6), a=t.a*(1.+.20*max(lod,0.));
    #ifdef NEARBY
      if(p!=4&&px<.006){ gSt=strands(q/(uSize.z*1.2*.05),gS,px); a+=(gSt.x-.5)*1.1*smoothstep(.02,.3,a); }
    #endif
    a=clamp((a-.45)/max(fwidth(a)*1.4,.10)+.5,0.,1.); if(a<ignW(gl_FragCoord.xy)*.96+.02) discard; gThin=1.; if(p==4){ gRough=.7; gSpec=.3; return c*.35; } gHair=1.; gOcc=.86; gT=vec3(n*.6,1.); return (p==15?c*vC:hairCol(c)*vH)*(1.+(gSt.x-.5)*.8); }
  gOcc=t.a; if(p==5){ float f=vP.w; gOcc=.02+.62*f*f*f; gRough=.24; gSpec=.7*f*f; gT=vec3(n,1.); return c*mix(vec3(.60,.26,.22),vec3(1.),f*f); } /* the mouth: teeth behind the lips in soft shade, dark and red further back */
  if(p==0&&vP.z<1.25&&abs(vT.w)>1.12){ // a glove: its own colour and weave, no nails, no veins
    bool lea=vH.r>1.5; vec3 dye=lea?vH-2.:vH; vec4 k=lea?vec4(6.,23.8,.5,.02):vec4(4.,22.7,.93,.45); gT=vec3(n*.32,1.); gRough=k.z; gSheen=k.w; gSpec=lea?1.:.55; gOcc=t.a; c=dye*(.86+.28*smoothstep(.1,.45,dot(c,vec3(.3,.6,.1))));
    #ifdef NEARBY
      { vec4 w=texture(uWeave,vec3(q/(uSize.z*1.7)*k.y,k.x)); gT.xy+=(w.rg*2.-1.)*.85; c*=1.+(w.b-.5)*1.3; gOcc*=.75+.25*w.a; }
    #endif
    return c; }
  if(p<2){ gHair=p==1?1.:vU.x*uSize.x<1024.&&vP.z>1.3?smoothstep(.34,.62,m.r):0.; gSkin=1.-gHair; c=mix(c*vC,hairCol(c)*vH,gHair); gT=vec3(n*mix(1.15,1.,gHair),1.); if(uChill<6.&&gSkin>.01&&vP.z>1.4){ /* the frost bites: the tip of the nose, the cheeks and the ears get red */ vec3 d=vP.xyz-(uEye[0]+uEye[1])*.5; float y=abs(d.y); vec3 a=vec3(d.x-.034,y,d.z+.040),b=vec3(d.x-.006,y-.042,d.z+.044); float k=max(exp(-dot(a,a)*3400.),max(.55*exp(-dot(b,b)*2400.),.6*smoothstep(.062,.076,y)*smoothstep(.05,.02,abs(d.z+.012)))); c*=mix(vec3(1.),vec3(1.12,.80,.79),k*gSkin*smoothstep(6.,-5.,uChill)); } vec4 k=uKind[0];
    #ifdef NEARBY
      if(gSkin>.01&&px<.0011){ vec2 hq=vU.x*uSize.x<1024.?q/1700.:q/(uSize.z*1.7); vec4 w=texture(uWeave,vec3(hq*k.y,k.x)); float on=gSkin*smoothstep(.0011,.00035,px); gT.xy+=(w.rg*2.-1.)*.85*on; c*=1.+(w.b-.5)*.55*on; gRough+=(1.-w.a)*.16*on; }
    #endif
    #ifdef NEARBY
      if(gHair>.02&&px<.006){ gSt=mix(vec3(.5),strands(q/(vU.x*uSize.x<1024.&&p==0?1700.*.05:uSize.z*2.2*.05),gS,px),gHair); c*=1.+(gSt.x-.5)*.8; }
    #endif
    if(gSkin>.5){ vec2 hu=vU*uSize.xy/1024.; vec2 lp=(hu-vec2(.5,.412))/vec2(.066,.0195); float lip=hu.x<1.?exp(-pow(dot(lp,lp),3.)):0.; gRough=mix(gRough,.36,lip*.8); } else gRough=mix(gRough,.55,gHair); return c; }
  vec4 k=uKind[p]; gOcc*=vP.w; { vec3 t0=uTone[p]; float big=max(vC.r,max(vC.g,vC.b)), l=dot(c,vec3(.3,.6,.1))/max(dot(t0,vec3(.3,.6,.1)),1e-3); l=1.+(l-1.)*clamp(3./big,.2,1.); c=mix(c,t0*l,max(.7,smoothstep(2.,5.,big))*m.r); } /* plain cloth has one colour: packing leaves red and green specks in it, and a black coat that comes in red would show them ten times as strong */ c*=mix(vec3(1.),vC,m.r); gRough=mix(k.z,gRough,.35); gSheen=k.w; gT=vec3(n*1.1,1.); gSpec=mix(1.,.55,step(.8,k.z));
  #ifdef NEARBY
    { vec4 w=texture(uWeave,vec3(q/uSize.z*k.y,k.x)); float s=uStrong[p]; gT.xy+=(w.rg*2.-1.)*s; c*=1.+(w.b-.5)*1.5*s; gOcc*=mix(1.,.72+.28*w.a,s*smoothstep(.004,.001,px)); gRough+=(.5-w.a)*.10*s; }
  #endif
  return c; }`;
const SUN = 'sunVis(vWpos,inverseTransformDirection(geometryNormal,viewMatrix))';
/** u: uniforms of this body (see body.js: pictures, eyes, cloth); level: 'fine' with single hairs, pores and the weave | 'mid' the face still moves | 'lean'. Returns { mat, depth, U } */
export function bodyMaterial(bones, outfits, u, level = 'fine') {
  const U = { uBones: { value: bones }, uCols: { value: outfits }, uNoHead: { value: 0 }, uHat: { value: new THREE.Vector4(0, 0, 0, 0) }, uHatR: { value: new THREE.Vector3(1, 1, 1) }, uTime: W.uTime, uChill: CHILL, ...u }, mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), D = { fine: '#define NEARBY\n#define FACE\n', mid: '#define FACE\n' }[level] || '#define LEAN\n';
  /*hill:legs*/ mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, WIND);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${D}uniform vec3 uEyeW;\n${MOVE}\n${level === 'lean' ? '' : GLSL_WIND + BLOWN}\nvarying vec4 vP, vT; varying vec3 vE; varying vec2 vU; flat varying vec4 vI; flat varying vec3 vLook, vC, vH;`)
      .replace('#include <beginnormal_vertex>', `vec4 pX,pY,pZ; pose(pX,pY,pZ); int oRow=int(aAnim.w+.5); vec4 c0=texelFetch(uCols,ivec2(0,oRow),0); vec3 pRest=position;
        #ifdef FACE
          pRest=face(position,c0.a);
        #endif
        vec3 nRest=normalize(normal+gDn), objectNormal=normalize(turn(pX,pY,pZ,nRest));`)
      .replace('#include <begin_vertex>', `vec3 transformed=bodySize(put(pX,pY,pZ,press(pRest))); vec4 mitt=vec4(0.); float inMitt=0.; if(aPart.x<.5&&position.z<1.25){ mitt=texelFetch(uCols,ivec2(14,oRow),0); if(mitt.a>20.&&mod(mitt.a,100.)-50.>uChill){ inMitt=hands(); transformed+=objectNormal*.0032*smoothstep(.35,.95,inMitt); } else mitt.a=0.; }${level === 'lean' ? '' : '\n transformed+=blown(objectNormal,position.z,aPart.x,c0.a);'}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { int part=int(aPart.x+.5); vU=uv; vP=vec4(position,aPart.y/255.); vI=vec4(c0.a,aBody.w,aPart.x,aBody.z); vC=part==0||part==5?c0.rgb:texelFetch(uCols,ivec2(part,oRow),0).rgb; vH=texelFetch(uCols,ivec2(1,oRow),0).rgb; vec4 md=row(${MOOD},aAnim.x); vLook=vec3(gShut,md.yz); if(mitt.a>20.) vH=mitt.rgb+(mitt.a>200.?2.:0.); mat3 V3=mat3(viewMatrix)*mat3(instanceMatrix);
          if(part==3){ vT=vec4(V3*turn(pX,pY,pZ,vec3(1.,0.,0.)),1.); vE=V3*turn(pX,pY,pZ,vec3(0.,0.,1.)); } else { vT=vec4(V3*turn(pX,pY,pZ,aTan.xyz),aTan.w*(1.+inMitt)); vE=vec3(0.); } }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${D}//PAINT`).replace('#include <color_fragment>', 'diffuseColor.rgb=paint();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `
        { vec3 T=normalize(vT.xyz+1e-6),Nn=normal; if(gEye>.5){ vec3 Z=normalize(vE),Y=cross(Z,T); normal=normalize(T*gBall.x+Y*gBall.y+Z*gBall.z); } else { T=normalize(T-Nn*dot(T,Nn)); vec3 Bt=cross(Nn,T)*sign(vT.w); normal=normalize(T*gT.x+Bt*gT.y+Nn*gT.z); vec3 ve=normalize(vViewPosition); float nv=dot(normal,ve); if(nv<.10) normal=normalize(normal+ve*(.10-nv)); }
          if(uWet+uSnow>.02&&uUnder<.5&&gEye<.5){ // rain and snow come from above: shoulders, hats, hair and the tops of bags get dark and shiny, or white with flakes
            float up=inverseTransformDirection(normal,viewMatrix).z, w=uWet*(1.-uSnow)*smoothstep(-.4,.7,up)*(.6+.4*n3(vP.xyz*34.)); diffuseColor.rgb*=1.-w*mix(.60,.12,gSkin); roughnessFactor=mix(roughnessFactor,max(.24,roughnessFactor*.5),w*mix(.28,.75,gSkin+gHair)); gSpec=mix(gSpec,1.,w); gSheen*=1.-w;
            float s=uSnow*smoothstep(.25,.85,up)*(1.-.85*gSkin); if(s>.02){ float px=max(length(dFdx(vP.xyz)),length(dFdy(vP.xyz))), n=n3(vP.xyz*360.)*.62+n3(vP.xyz*120.)*.38, k=mix(smoothstep(.80-.27*s,.95-.27*s,n),s*.24,smoothstep(.0012,.005,px)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.75,.80),k*.92); roughnessFactor=mix(roughnessFactor,.92,k); gSheen*=1.-k; } } } // nothing we see faces away`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float ao=gOcc; vec3 dd=vec3(0.),ds=vec3(0.),id=vec3(0.),is=vec3(0.); vec3 L=directLight.direction, V=geometryViewDir, sunC=directLight.color; float vis=clamp(sunC.g/max(uSunE.g,1e-4),0.,1.), lum=dot(irradiance,vec3(.25,.65,.10)); { float turned=smoothstep(-.15,.08,dot(nonPerturbedNormal,L)); reflectedLight.directDiffuse*=turned; reflectedLight.directSpecular*=turned; } if(abs(vI.z-5.)<.5){ reflectedLight.directDiffuse*=.28*vP.w*vP.w; reflectedLight.directSpecular*=.12*vP.w; } /* the picture of the shadows is too coarse for a gap between two lips */
          float shine=ao*mix(ao,1.,gEye); reflectedLight.directSpecular*=mix(ao,1.,gEye)*gSpec;
          if(gEye>.5){ // the lids keep the sky off the ball; there is always something bright in the room or the street that an eye shows as a small light
            reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=gLid*gLid; reflectedLight.directDiffuse*=mix(.4,1.,gLid); vec3 Rv=reflect(-V,normal); float w1=smoothstep(.972,.988,dot(Rv,normalize(vec3(.36,.47,.80)))), w2=smoothstep(.93,.985,dot(Rv,normalize(vec3(-.5,.25,.83))))*.16; vec3 E=mix(irradiance,vec3(lum),.4)*.31831; reflectedLight.indirectSpecular+=E*(w1*1.3+w2)*mix(.5,1.,gLid)+E*gWetK*.16; }
          else if(gHair+gSkin>.02){ vec3 dd0=vec3(0.),ds0=vec3(0.),id0=vec3(0.),is0=vec3(0.);
            if(gSkin>.01){ // light enters the skin, spreads and comes out red: soft borders of shadow, glowing ears and nostrils
              float nl=mix(dot(normal,L),dot(nonPerturbedNormal,L),.25); float pale=smoothstep(.05,.34,dot(diffuseColor.rgb,vec3(.3,.6,.1))); /* dark skin keeps most of the light it lets in: its borders are only a little red */ vec3 wr=mix(vec3(.075,.052,.044),vec3(.105,.056,.043),pale), soft=clamp((vec3(nl)+wr)/(1.+wr),0.,1.); soft=mix(soft,soft*soft*(3.-2.*soft),.25); vec3 v3=vec3(vis)+mix(vec3(.014,-.001,-.004),vec3(.030,-.002,-.008),pale)*(4.*vis*(1.-vis)); dd0=uSunE*v3*soft*BRDF_Lambert(diffuseColor.rgb)*mix(1.,ao,.35);
              dd0+=smoothstep(.45,.95,vP.w)*sunC*pow(clamp(dot(-V,L)*.6+.4,0.,1.),2.)*mix(vec3(.050,.012,.006),vec3(.085,.018,.008),pale)*(.3+diffuseColor.rgb); { float nh=max(dot(normal,normalize(L+V)),0.), nv2=max(dot(normal,V),.08), nl2=max(nl,0.), k=nh*nh*(.17-1.)+1.; /* under the fine shine of the oil lies a wide one, of the uneven skin itself: forehead, nose and lips get their round from it */ ds0=reflectedLight.directSpecular*.62+sunC*ao*(.17/(3.14159*k*k)*nl2*.25/max(mix(nl2,1.,.42)*mix(nv2,1.,.42),.05)*(.028+.35*pow(1.-max(dot(V,normalize(L+V)),0.),5.))*.75); }
              float upz=inverseTransformDirection(normal,viewMatrix).z,hang=mix(.70,1.06,smoothstep(-.85,.55,upz)); vec3 E=reflectedLight.indirectDiffuse; E=mix(E,vec3(dot(E,vec3(.25,.65,.10))),.10); id0=E*pow(vec3(ao),vec3(.86,.96,1.))*hang; is0=reflectedLight.indirectSpecular*1.1*ao*ao*hang; }
            if(gHair>.01){ // two lights along each strand: a white one from its skin, a second one in its own colour from inside
              vec3 N2=normal,T0=normalize(vT.xyz-N2*dot(vT.xyz,N2)),B0=cross(N2,T0)*sign(vT.w); float th=.5*atan(gS.y,gS.x); vec3 T=T0*cos(th)+B0*sin(th), hc=diffuseColor.rgb, H=normalize(L+V), warm=mix(vec3(.75),hc/max(max(hc.r,max(hc.g,hc.b)),1e-3),.6); float s0=clamp(length(gS)*1.6,.25,1.),sh=(gSt.y-.5)*.34,gl=.35+1.3*gSt.x;
              vec3 T1=normalize(T+N2*(.09+sh)),T2=normalize(T-N2*(.17-sh)); float a1=dot(T1,H),a2=dot(T2,H),s1=pow(max(1.-a1*a1,0.),90.),s2=pow(max(1.-a2*a2,0.),18.),NL=dot(N2,L),TL=dot(T,L),lit=clamp(NL*.8+.35,0.,1.),edge=1.-clamp(dot(N2,V),0.,1.),back=pow(clamp(dot(-V,L),0.,1.),5.);
              dd=sunC*hc*.3183*(clamp(NL*.85+.12,0.,1.)*.80+.15*sqrt(max(1.-TL*TL,0.))*smoothstep(-.6,.2,NL))*mix(ao,1.,.25)+sunC*hc*back*(.04+.35*edge*edge)*ao; ds=sunC*lit*ao*ao*s0*gl*(s1*.0115+warm*s2*min(.045,.0015+.45*hc.g)); // the sun behind the head shines through the outer hairs only
              vec3 up=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz+V*.35), Hs=normalize(up+V); float as=dot(T1,Hs), sky=pow(max(1.-as*as,0.),26.); // the sky above is a broad soft light: it makes the band of shine across the crown
              id=reflectedLight.indirectDiffuse*ao*(1.+.4*edge*edge*edge); is=reflectedLight.indirectSpecular*.35*ao+irradiance*.31831*ao*ao*s0*gl*sky*(.022+.30*hc*warm); }
            reflectedLight.directDiffuse=mix(dd0,dd,gHair); reflectedLight.directSpecular=mix(ds0,ds,gHair); reflectedLight.indirectDiffuse=mix(id0,id,gHair); reflectedLight.indirectSpecular=mix(is0,is,gHair); }
          else { reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao*(gSpec<.6?.35:1.); reflectedLight.directDiffuse*=mix(1.,ao,.35); float rim=pow(1.-clamp(dot(normal,V),0.,1.),3.); reflectedLight.indirectDiffuse+=gSheen*rim*reflectedLight.indirectDiffuse*1.8+gSheen*rim*irradiance*.31831*.035*ao; reflectedLight.directDiffuse+=gSheen*rim*reflectedLight.directDiffuse*.8; } }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if(gThin>.5) gl_FragColor.a+=2.; // strands thinner than a pixel: the frames together draw them');
  };
  mat.customProgramCacheKey = () => `body|${level}`; shade(mat, { wet: 0.35, up: false });
  { const all = mat.onBeforeCompile; /*hill:legs*/ mat.onBeforeCompile = (s, r) => { all(s, r); if (!s.fragmentShader.includes('envL(vWpos,reflect(-wv,wn),material.roughness)') || !s.fragmentShader.includes(SUN)) console.error('people: shade() changed, their skin and shadows need a look');
    s.fragmentShader = s.fragmentShader.replace(SUN, 'sunVis(vWpos+uSunV*.026+inverseTransformDirection(geometryNormal,viewMatrix)*.014,inverseTransformDirection(geometryNormal,viewMatrix))') /* the body that throws the shadow is a rough one: it must not lie on the fine one in patches */
      .replace('envL(vWpos,reflect(-wv,wn),material.roughness)', 'envL(vWpos,blurR(reflect(-wv,wn),material.roughness),min(1.,material.roughness*1.75))').replace('//PAINT', '').replace('void main() {', `${PAINT}\nvoid main() {`); }; } // our painting uses what shade() brings
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); /*hill:legs*/ depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n#define LEAN\n${MOVE}`).replace('#include <begin_vertex>', 'vec4 pX,pY,pZ; pose(pX,pY,pZ); vec3 transformed=bodySize(put(pX,pY,pZ,press(position)));'); }; depth.customProgramCacheKey = () => 'body-depth';
  depth.userData.bones = bones; // gfx/field.js asks here where feet and knees are: the soft shade on the ground walks along
  return { mat, depth, U };
}
const FARVS = /* glsl */ `
attribute vec4 aAnim, aBody; // as for the near bodies, but aBody.z is the look: the row of the texture that holds the corners
uniform highp sampler2D uBones, uCols; uniform highp usampler2D uFar; vec4 row(int x,float r){ return texelFetch(uBones,ivec2(x,int(r+.5)),0); }
vec3 gN; vec4 gU; // gU: place in the picture, part, number of the look
vec3 corner(){ uvec4 d=texelFetch(uFar,ivec2(gl_VertexID,int(aBody.z+.5)),0); vec3 p=vec3(float(d.x&65535u),float(d.x>>16u),float(d.y&65535u))/65535.*${(2.4).toFixed(1)}-vec3(1.2,1.2,.2); vec2 o=vec2(float((d.y>>16u)&255u),float(d.y>>24u))/127.5-1.; vec3 n=vec3(o,1.-abs(o.x)-abs(o.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); n=normalize(n);
  int a=int(d.w&255u)*3,b=int((d.w>>8u)&255u)*3; float w=float((d.w>>16u)&255u)/255.; vec4 X=mix(row(b,aAnim.x),row(a,aAnim.x),w),Y=mix(row(b+1,aAnim.x),row(a+1,aAnim.x),w),Z=mix(row(b+2,aAnim.x),row(a+2,aAnim.x),w), q=vec4(p,1.); gN=normalize(vec3(dot(X.xyz,n),dot(Y.xyz,n),dot(Z.xyz,n))); gU=vec4(float(d.z&65535u)/65535.,float(d.z>>16u)/65535.,float(d.w>>24u),aBody.z);
  return vec3(dot(X,q),dot(Y,q),dot(Z,q))*vec3(aBody.y,aBody.y,1.)*aBody.x; }`;
/** Everybody far away in one call: the card itself takes the corners of the right body out of a texture. */
export function farMaterial(bones, outfits, u) {
  const U = { uBones: { value: bones }, uCols: { value: outfits }, ...u }, mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  /*hill:legs*/ mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${FARVS}\nvarying vec3 vF; flat varying vec3 vC; flat varying vec2 vI;`).replace('#include <beginnormal_vertex>', 'vec3 at=corner(), objectNormal=gN;').replace('#include <begin_vertex>', 'vec3 transformed=at;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vF=gU.xyw; vC=texelFetch(uCols,ivec2(int(gU.z+.5),int(aAnim.w+.5)),0).rgb; vI=vec2(aBody.w,gU.z);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF; flat varying vec3 vC; flat varying vec2 vI; uniform mediump sampler2DArray uFarMap;//PAINT').replace('#include <color_fragment>', '{ if(vI.x!=0.){ float r=ignW(gl_FragCoord.yx); if(vI.x>0.?r<vI.x:r>=-vI.x) discard; } vec4 t=texture(uFarMap,vF); diffuseColor.rgb=t.rgb*mix(vI.y<5.5?vC:vec3(1.),vC,t.a); }').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vI.y<.5?mix(.9,.55,smoothstep(.02,.16,diffuseColor.g)):.88;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectSpecular*=.4; reflectedLight.directSpecular*=.6;'); };
  mat.customProgramCacheKey = () => 'body|far'; shade(mat, { wet: 0.35, up: false });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); /*hill:legs*/ depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${FARVS}`).replace('#include <begin_vertex>', 'vec3 transformed=corner();'); }; depth.customProgramCacheKey = () => 'body-far-depth'; return { mat, depth, U };
}
/** corners: how many the biggest of the bodies has; the others end in points. */
export function farGeometry(corners, n) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(corners * 4), 4, true)); instanced(g, n); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.92), 1.15); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.5, -0.6, 0), new THREE.Vector3(0.6, 0.6, 1.84)); return g; }
const instanced = (g, n) => { g.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aBody', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 < 2 ? 1 : 0)), 4).setUsage(THREE.DynamicDrawUsage)); };
/** The same mesh for another crowd, with its own instance attributes. index: a level of the body */
export function crowdOf(g, n, index = g.index) { const c = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(g.attributes)) c.setAttribute(k, g.attributes[k]); c.setIndex(index); c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox; instanced(c, n); return c; }
