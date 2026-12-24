// The material of a person: moved by bones from a texture, coloured per outfit, with a face, skin, eyes, hair and cloth drawn from the place on the body.
import * as THREE from 'three';
import { N, ARM, SH, UP, FORE } from './rig.js';
import { shade, W } from '../shade.js';

/** One row of the bone texture: three texels per bone and two for the face: how far the lids are closed on purpose, where the eyes look (left, up), smile | fingers closed left and right, -, -. */
export const COLS = 14, FACE = N * 3, WIDTH = FACE + 2;
export const boneTexture = (rows, data = new Float32Array(WIDTH * rows * 4)) => { const t = new THREE.DataTexture(data, WIDTH, rows, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
/** One row per outfit: skin, hair, top, bottom, shoe, sole, extra, shirt. The fourth number tells the shader what kind it is. Then a phone and five times four numbers that make the face somebody's own (row.face, see cast.js). */
export const colourTexture = (rows) => { const d = new Float32Array(COLS * rows.length * 4), c = new THREE.Color(); rows.forEach((r, i) => { [...r.slice(0, 8), ['#0a0b0d', 9]].forEach((q, j) => { c.set(q[0]); d.set([c.r, c.g, c.b, q[1] || 0], (i * COLS + j) * 4); }); d.set((r.face || []).slice(0, 20), (i * COLS + 9) * 4); }); const t = new THREE.DataTexture(d, COLS, rows.length, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };

// The edges of the open eye, millimetres from the point between the eyes; the same as lids() in head.js
const LIDS = /* glsl */ `
vec2 lids(float y){ float u=clamp((y-31.8)/13.9,-1.2,1.2),b=-.3+1.3*u,k=1.-u*u; return vec2(b+4.6*(1.-pow(abs(u+.12*k),2.3)),b-4.8*(1.-pow(abs(u-.14*k),2.4))); }`;
const MOVE = /* glsl */ `
attribute vec4 aBone, aWeight, aHair, aTan; attribute float aMat, aAo, aShell; attribute vec4 aAnim; attribute vec4 aBody; // aAnim: row a, row b, blend, outfit. aBody: height, width, phone in hand, how far faded out
uniform highp sampler2D uBones, uCols; uniform float uTime; float gShut=0.;
mat4 boneRow(float b,float r){ int i=int(b+.5)*3,j=int(r+.5); return transpose(mat4(texelFetch(uBones,ivec2(i,j),0),texelFetch(uBones,ivec2(i+1,j),0),texelFetch(uBones,ivec2(i+2,j),0),vec4(0.,0.,0.,1.))); }
mat4 pose4(float r){ return boneRow(aBone.x,r)*aWeight.x+boneRow(aBone.y,r)*aWeight.y+boneRow(aBone.z,r)*aWeight.z+boneRow(aBone.w,r)*aWeight.w; }
mat4 poseNow(){ mat4 m=pose4(aAnim.x); if(aAnim.z>.004) m=m*(1.-aAnim.z)+pose4(aAnim.y)*aAnim.z; return m; }
vec3 bodySize(vec3 p){ return p*vec3(aBody.y,aBody.y,1.)*aBody.x; }
vec4 mine(int c){ return texelFetch(uCols,ivec2(9+c,int(aAnim.w+.5)),0); }
vec4 mood(int c){ return texelFetch(uBones,ivec2(${N * 3}+c,int(aAnim.x+.5)),0); }
${LIDS}
float bl(vec3 p,vec3 w){ p/=w; return exp(-dot(p,p)); }
/** What makes one face different from the next, millimetres. a: jaw, nose width, nose length, lips; b: cheeks, brow, eyes, head width; e: two for crookedness, chin, face length; m: lids, -, -, smile */
vec3 morph(vec3 q,vec4 a,vec4 b,vec4 e,vec4 m){
  float s=q.y<0.?-1.:1., y=abs(q.y), on=smoothstep(-150.,-112.,q.z), g=bl(q-vec3(97.,0.,-32.),vec3(19.,17.,19.)), l=bl(vec3(q.x-86.,q.y,q.z+71.),vec3(18.,24.,10.)), k=bl(vec3(q.x-78.,y-26.,q.z+71.),vec3(16.,10.,11.)), c=bl(vec3(q.x-80.,q.y,q.z+106.),vec3(24.,26.,18.)); vec3 d=vec3(0.);
  d.y+=q.y*.055*b.w*on; d.x+=(q.x+10.)*-.02*b.w*on; d.z+=(min(q.z,0.)*.075+max(q.z,0.)*.03)*e.w*on; // wider or longer
  d.y+=s*min(y,60.)*.15*a.x*smoothstep(-22.,-76.,q.z)*on*smoothstep(104.,46.,q.x); // jaw
  d+=vec3(1.8,s*6.4,-2.)*b.x*bl(vec3(q.x-44.,y-46.,q.z+46.),vec3(30.,24.,28.)); d.z-=3.6*max(b.x,0.)*bl(vec3(q.x-40.,q.y,q.z+118.),vec3(40.,34.,14.)); // cheeks, under the chin
  d.y+=s*min(y,14.)*.27*a.y*bl(vec3(q.x-90.,0.,q.z+38.),vec3(20.,1.,14.)); d+=vec3(4.6*a.z,2.2*e.y,-3.4*max(a.z,-.5))*g; d.x+=2.6*a.z*bl(vec3(q.x-90.,q.y,q.z+10.),vec3(14.,9.,14.)); // nose
  d.x+=2.6*a.w*l; d.z+=(q.z+71.2)*.34*a.w*l; d.y+=q.y*.07*(a.w-.5*e.x)*bl(vec3(q.x-78.,0.,q.z+71.),vec3(22.,1.,12.)); // lips
  d.x+=3.4*b.y*bl(vec3(q.x-80.,y-24.,q.z-17.),vec3(16.,32.,11.)); d.x+=6.*e.z*c; d.z-=5.*e.z*c; // brow, chin
  float eye=bl(vec3(q.x-68.,y-32.,q.z),vec3(20.,19.,12.)); d.z+=(q.z*.20*b.z+(y-32.)*.085*e.x)*eye; // eyes: more or less open, tilted
  d.z+=s*e.y*1.3*(k+.6*bl(vec3(q.x-78.,y-30.,q.z-20.),vec3(20.,26.,9.))); // one corner of the mouth and one brow a little higher
  d+=vec3(-1.6,s*1.6,2.6)*m.w*k; d+=vec3(.8,s*.6,1.6)*m.w*bl(vec3(q.x-62.,y-40.,q.z+34.),vec3(16.,16.,14.)); // a smile lifts the corners and the cheeks
  return d; }
/** The lids turn about the middle of the ball. */
vec3 blink(vec3 q){ if(gShut<.004||q.x<56.) return q; float s=q.y<0.?-1.:1.,y=abs(q.y); vec3 r=vec3(q.x-60.5,y-32.,q.z); if(y<16.||y>50.||q.z>18.||dot(r,r)>900.) return q; vec2 e=lids(y); if(q.z<(e.x+e.y)*.5-.2) return q; float on=gShut*smoothstep(11.,2.6,q.z-e.x)*smoothstep(50.,46.,y)*smoothstep(16.,18.,y), a=(asin(clamp(e.x/13.6,-1.,1.))-asin(clamp((e.y+.9)/13.6,-1.,1.)))*on, c=cos(a),n=sin(a); return vec3(60.5+r.x*c+r.z*n,q.y,-r.x*n+r.z*c); }
/** Everybody blinks every few seconds, now and then twice. */
float blinkAt(float t,float s){ float r=.21+.10*fract(s*7.31),p=t*r+s*13.7,i=floor(p),f=(p-i)/r; f-=.4*fract(sin(i*12.9+s*78.2)*437.5); float a=smoothstep(0.,.07,f)*smoothstep(.24,.10,f),b=step(.8,fract(i*.618+s))*smoothstep(.34,.40,f)*smoothstep(.56,.43,f); return max(a,b); }
/** Fingers close and open about their three joints; .3 is how a hand hangs, the way it is built. The places are those of hand() in shape.js. */
void fold(inout vec2 q,inout vec2 m,vec2 j,vec2 d,float a){ float w=a*smoothstep(-.007,.007,dot(q-j,d)),c=cos(w),s=sin(w); q=j+mat2(c,s,-s,c)*(q-j); m=mat2(c,s,-s,c)*m; }
vec3 fist(vec3 p,inout vec3 n){
  float sd=p.y<0.?-1.:1.,on=mood(1)[p.y<0.?1:0]-.3; vec2 A=vec2(sin(${ARM.toFixed(6)}),cos(${ARM.toFixed(6)})),l=vec2(abs(p.y)-${SH[1].toFixed(4)},p.z-${SH[2].toFixed(4)}); float t=dot(l,vec2(A.x,-A.y))-${(UP + FORE).toFixed(4)},x=p.x+${(-SH[0]).toFixed(4)}; if(abs(on)<.01||t<.0) return p;
  vec2 q=vec2(dot(l,vec2(A.y,A.x)),t),m=vec2(dot(vec2(n.y*sd,n.z),vec2(A.y,A.x)),dot(vec2(n.y*sd,n.z),vec2(A.x,-A.y))); // away from the palm, along the arm
  if(t<.110&&q.x<-.0165&&x>.016){ float k=smoothstep(.016,.05,t)*max(on,0.),a=-k*.95,c=cos(a),s=sin(a); vec2 o=vec2(x-.026,q.x+.010); o=mat2(c,s,-s,c)*o; vec2 mm=mat2(c,s,-s,c)*vec2(n.x,m.x); x=o.x+.026; q.x=o.y-.010; n.x=mm.x; m.x=mm.y; } // the thumb lies over the fingers
  else if(t>.070){ float i=clamp(floor((.0285-x)/.0192+.5),0.,3.),b=.30+.12*i-.02*step(2.5,i),L=i<.5?.040:i<1.5?.044:i<2.5?.041:.032,v=.084-(i>2.5?.007:i<.5?.002:0.),k=on>0.?on*1.43:on*3.3; vec2 d1=vec2(-sin(b),cos(b)),d2=vec2(-sin(b*2.5),cos(b*2.5)),d3=vec2(-sin(b*3.4),cos(b*3.4)),j1=vec2(-.001,v),j2=j1+d1*L,j3=j2+d2*L*.66; vec3 a=on>0.?vec3(1.05-b*.6,1.15-b*.7,.72-b*.35)*k:vec3(b,b*1.15,b*.6)*k; fold(q,m,j3,d3,a.z); fold(q,m,j2,normalize(d1+d2),a.y); fold(q,m,j1,vec2(0.,1.),a.x); }
  vec2 o=A.yx*q.x+vec2(A.x,-A.y)*(q.y+${(UP + FORE).toFixed(4)}),on2=A.yx*m.x+vec2(A.x,-A.y)*m.y; n=vec3(n.x,on2.x*sd,on2.y); return vec3(x-${(-SH[0]).toFixed(4)},(o.x+${SH[1].toFixed(4)})*sd,o.y+${SH[2].toFixed(4)}); }
const vec3 MID=vec3(-.002,0.,1.652);
/** Head and what sits on it, reshaped for this person. turns n along. */
vec3 reshape(vec3 p,inout vec3 n,bool withN){
  if(p.z<.95&&abs(p.y)>.3&&(aMat<.5||aMat>3.5&&aMat<4.5)) return fist(p,n);
  if(p.z<1.49||aMat>1.5&&aMat<5.5||aMat>6.5&&aMat<8.5) return p; float part=1.; if(aMat>5.5&&aMat<6.5){ part=smoothstep(1.50,1.60,p.z)*step(-.13,p.x); if(part<.01) return p; } // scarves and headscarves follow the head only at the top
  vec4 a=mine(0),b=mine(1),e=mine(4),m=mood(0); float s=aAnim.w*.137+.31; gShut=aMat<1.5||aMat>8.5?clamp(max(blinkAt(uTime,s),m.x)+max(0.,-m.z)*.5,0.,1.):0.; vec3 q=(p-MID)*1000.;
  if(aMat>8.5){ float sd=q.y<0.?-1.:1.; vec3 E=vec3(60.5,32.*sd,0.); vec4 b2=b; b2.z=0.; q+=morph(E,a,b2,e,m); return q*.001+MID; }
  vec3 o=blink(q); o+=morph(q,a,b,e,m)*part; if(part<1.) return o*.001+MID; if(withN){ vec3 t=normalize(abs(n.z)<.8?cross(n,vec3(0.,0.,1.)):cross(n,vec3(1.,0.,0.))),v=cross(n,t),q1=q+t*.5,q2=q+v*.5; vec3 o1=blink(q1)+morph(q1,a,b,e,m),o2=blink(q2)+morph(q2,a,b,e,m),nn=cross(o1-o,o2-o); if(dot(nn,nn)>1e-6) n=normalize(nn); } return o*.001+MID; }
/** Beards, glasses and the phone are part of every body and shown only on those who wear them. */
bool hides(){ if(aMat>7.5&&aMat<8.5) return aBody.z<.5; int f=int(aTan.w*127.+.5); if(f==0) return false; vec4 c=mine(2),d=mine(3); return f==1?c.z<1.5:f==2?c.z<2.5:f==3?(c.z<1.5||c.z>4.5):f==4?abs(d.w-1.)>.3:f==5?abs(d.w-2.)>.3:false; }`;
const PAINT = /* glsl */ `
varying vec4 vP, vQ, vT; flat varying vec4 vCol, vHC, vI, vFC, vFD; // vP: place in the rest pose, shell. vQ: openness, bend, across and along a strand. vT: along the strand (view), or to the camera as the head sees it (eyes); seed. vHC: hair colour, material. vI: seed, gone, lids, strands. vFC: age, freckles, beard, redness. vFD: eyes, brows, lips, glasses
flat varying vec3 vLook;
${LIDS}
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec4 n3d(vec3 p){ vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f); float a=h3(i),b=h3(i+vec3(1,0,0)),c=h3(i+vec3(0,1,0)),e=h3(i+vec3(1,1,0)),g=h3(i+vec3(0,0,1)),h=h3(i+vec3(1,0,1)),k=h3(i+vec3(0,1,1)),l=h3(i+vec3(1,1,1)); float k1=b-a,k2=c-a,k3=g-a,k4=a-b-c+e,k5=a-c-g+k,k6=a-b-g+h,k7=b+c-a-e+g*1.-h-k+l; k7=-a+b+c-e+g-h-k+l; return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,d*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y)); } // noise and its slope
float locks(vec3 p,float f,float g){ vec3 q=p-vec3(-.018,0.,1.686); float a=smoothstep(.5,.8,abs(q.y)/max(length(q),.001)),low=smoothstep(.015,-.03,q.z); // strands run front to back over the top and fall down the sides; the ways are mixed as shades, never as places
  float t=a<1.&&low<1.?n3(vec3(q.y*f+q.x*f*.10,q.x*g,q.z*g*.6)):0.,d=a>0.&&low<1.?n3(vec3((q.x*.86+q.z*.5)*f,(q.z*.86-q.x*.5)*g,7.)):0.,v=low>0.?n3(vec3(atan(q.y,q.x+.01)*.085*f,q.z*g*.8,3.)):0.; return mix(mix(t,d,a),v,low); }
// Creases of cloth: they gather where the body bends (elbows, knees, armpits), at cuffs, on the waist, and stack up over the shoes. 0 = smooth, about 1 = deep
float ridge(float n){ n=1.-min(abs(2.*n-1.)*1.7,1.); return n*n*(3.-2.*n); }
float creases(vec3 p,int m,float k){ float s=p.y<0.?-1.:1.,a=abs(p.y),wob=n3(p*vec3(7.,7.,6.)+s*5.);
  if(m==3){ float knee=exp(-pow((p.z-.50)/.075,2.)),ank=smoothstep(.27,.12,p.z),hip=smoothstep(.72,.88,p.z)*smoothstep(1.04,.96,p.z),back=smoothstep(.03,-.03,p.x);
    float w=.16+knee*(.35+.65*back)+.60*ank+.70*hip*smoothstep(.18,.05,a)+vQ.y*.9,z=(p.z-a*.9*hip)*mix(17.,30.,ank)+wob*2.6; return w*(.72*ridge(n3(vec3(p.x*8.+s*3.,p.y*8.,z)))+.38*ridge(n3(vec3(p.x*13.+s*9.,p.y*13.,z*2.1+4.)))); }
  vec3 d=vec3(p.x+.012,a-.172,p.z-1.392); float t=dot(d.yz,vec2(.3827,-.9239)),q=dot(d.yz,vec2(.9239,.3827)),arm=smoothstep(.110,.080,length(vec2(d.x,q)))*smoothstep(-.02,.05,t),el=exp(-pow((t-.285)/.080,2.)),wr=smoothstep(.38,.50,t),pit=exp(-pow(length(vec2(a-.145,p.z-1.26))/.11,2.));
  float wa=.17+.50*el+.65*wr+.35*exp(-pow((t-.07)/.06,2.))*smoothstep(.03,-.05,q)+vQ.y*.8,wt=.15+.38*smoothstep(1.18,1.0,p.z)+.65*pit, f=0., side=a*smoothstep(.02,.12,a);
  if(arm>0.) { float z=t*23.+wob*2.6+d.x*s*12.; f+=arm*wa*(.72*ridge(n3(vec3(d.x*9.+s*4.,q*9.,z)))+.38*ridge(n3(vec3(d.x*14.,q*14.+s*5.,z*2.1)))); } if(arm<1.) { float z=p.z*9.+side*9.+n3(p*vec3(7.,7.,6.)+3.)*1.6,here=.25+.75*smoothstep(.38,.66,n3(p*vec3(6.5,6.5,5.)+17.)); f+=(1.-arm)*wt*here*(.80*ridge(n3(vec3(p.x*6.,p.y*6.,z)))+.30*ridge(n3(vec3(p.x*11.,p.y*11.,z*2.2+3.)))); }
  return f*(k>3.5&&k<4.5?.62:1.); }
float seams(vec3 p,int m,float k){ float a=abs(p.y); vec3 d=vec3(p.x+.012,a-.172,p.z-1.392); float t=dot(d.yz,vec2(.3827,-.9239)),q=dot(d.yz,vec2(.9239,.3827)),arm=step(length(vec2(d.x,q)),.115),l=9.; // distance to the nearest seam, metres
  if(m==3) return min(abs(p.x+.004)+step(a,.11),abs(p.z-.106)); float hole=abs(a-.160-(p.z-1.35)*.10)+step(p.z,1.25)+step(1.455,p.z); if(arm>.5&&t>.06) l=min(abs(t-.500),hole); else { l=min(hole,abs(p.x+.014)+step(a,.10)+step(1.25,p.z)); if(p.x>.03&&p.z<1.13) l=min(l,k>3.5&&k<4.5?max(abs(p.z-1.0),abs(a-.105)-.062):max(abs(a-.118+(p.z-1.03)*.30),abs(p.z-1.03)-.066)); } return l; }
float gRough=.8,gSheen=0.,gSkin=0.,gEye=0.,gFold=0.,gSeam=0.,gHair=0.,gThin=0.,gSpec=1.,gShift=0.,gFrizz=0.; vec3 gG=vec3(0.); // gG: slope of the surface in the rest pose
float gs(vec2 p,vec2 w){ p/=w; return exp(-dot(p,p)); }
float gs(float p,float w){ p/=w; return exp(-p*p); }
/** A fine crease at the distance d along direction r: darker, and the light breaks on it. */
void crease(float d,vec3 r,float w,float deep,inout vec3 c){ float e=exp(-d*d/(w*w)); gG+=r*(2.*deep*d/(w*w)*e); c*=1.-min(.30*deep*e,.5)*vec3(.75,1.,1.05); }
/** Where a beard grows (1 = full), millimetres from the point between the eyes. */
float beardOn(vec3 q){ float y=abs(q.y),nz=5.*(n3(q*.16)-.5),line=-22.-20.*smoothstep(0.,34.,q.x)-15.*smoothstep(40.,72.,q.x)+16.*smoothstep(20.,11.,q.x)*smoothstep(-4.,4.,q.x)+nz, side=smoothstep(5.,-7.,q.z-line)*smoothstep(-6.,13.,q.x+nz-.42*max(0.,-52.-q.z))*smoothstep(-134.,-112.,q.z+nz), front=smoothstep(.92,1.14,length(vec2(y/27.5,(q.z+73.)/13.))); float lip=smoothstep(30.,26.,y)*smoothstep(-48.,-52.,q.z)*step(-64.,q.z)*step(60.,q.x); side*=max(front,step(q.x,55.)); return max(side,lip*.95); }
/** The eye as seen from outside. v: place on the ball, -1..1, x out of the face, y away from the nose; e: height of the lids; z: millimetres */
vec3 eyeAt(vec3 v,vec2 e,vec2 yz,float aa,vec3 eyeV,float side){
  vec2 g=vec2(vLook.x*side,vLook.y),d=(v.yz-g)*12.; float r=length(d); vec2 t=eyeV.x>.1?vec2(eyeV.y*side,eyeV.z)/eyeV.x:vec2(0.); d+=clamp(t,-1.,1.)*.95*smoothstep(6.4,2.,r); r=length(d); // the iris lies behind the window
  float id=vFD.x; vec3 A=id<.55?mix(vec3(.052,.022,.009),vec3(.135,.058,.020),fract(id*1.82)):id<.72?mix(vec3(.17,.10,.035),vec3(.12,.12,.045),(id-.55)*5.9):id<.86?vec3(.085,.135,.075):vec3(.10,.165,.215), B=A*1.9+vec3(.03,.018,.006);
  float th=atan(d.y,d.x),fib=n3(vec3(cos(th)*7.,sin(th)*7.,r*.35+vI.x))*.6+n3(vec3(cos(th)*19.,sin(th)*19.,r*.6))*.5; vec3 iris=mix(A,B,smoothstep(3.9,2.4,r)*.55+.5*smoothstep(.45,.9,fib))*(.55+.75*fib); iris*=1.-.75*smoothstep(4.6,5.9,r); iris*=.75+.9*smoothstep(-.2,1.,dot(normalize(d+1e-4),vec2(0.,-1.)))*smoothstep(1.5,5.,r); // light falls through and brightens the far side
  float pu=mix(1.45,2.5,uDark); iris=mix(vec3(.004),iris,smoothstep(pu-aa,pu+.25+aa,r));
  float cor=smoothstep(9.,14.5,abs(yz.x-31.)); vec3 w=mix(vec3(.49,.45,.42),vec3(.40,.26,.225),cor*.8); if(aa<.35){ float vn=n3(vec3(yz*vec2(.35,1.5)+vI.x*9.,2.)); w=mix(w,vec3(.50,.20,.17),.30*smoothstep(.62,.80,vn)*cor); }
  vec3 c=mix(iris,w,smoothstep(5.45-aa,6.15+aa,r)); float up=e.x-yz.y,lo=yz.y-e.y; c*=mix(.20,1.,smoothstep(-.2,3.6,up))*mix(.55,1.,smoothstep(0.,1.5,lo)); // the lid and its lashes throw a shadow on the ball
  if(r<6.4) gG+=vec3(0.,d.x*side,d.y)*-.055*smoothstep(6.4,5.2,r); return c; }

/** The mirrored surroundings are a small cube with blocky low levels: rough things look at a slightly different place in every pixel and frame, or they shine like chrome. */
vec3 blurR(vec3 R,float k){ if(k<.2) return R; float a=ignW(gl_FragCoord.xy)*6.2831,z=ignW(gl_FragCoord.yx+31.)*2.-1.,q=sqrt(1.-z*z); return normalize(R+vec3(cos(a)*q,sin(a)*q,z)*min(k,.8)*.75); }
void skin(inout vec3 c,vec3 p,float pxm){
  vec3 q=(p-vec3(-.002,0.,1.652))*1000.; float px=pxm*1000.,y=abs(q.y),sd=q.y<0.?-1.:1.,lum=dot(c,vec3(.3,.6,.1)),lite=smoothstep(.03,.42,lum),age=vFC.x,fem=step(.5,mod(vCol.a,2.)); vec3 base=c; gSkin=1.; gRough=.50; gSpec=.72;
  float mot=n3(q*.055+vI.x*7.)-.5,mo2=n3(q*.19+3.)-.5,blood=.10+.30*mot,dark=0.; c*=1.+.10*mot+.07*mo2; bool head=q.z>-128.&&q.x>-60.;
  if(head){ float front=smoothstep(20.,45.,q.x);
    blood+=front*(.50*gs(vec2(y-43.,q.z+27.),vec2(17.,16.))+.40*gs(vec2(y,q.z+37.),vec2(14.,12.))+.20*gs(vec2(y,q.z+104.),vec2(20.,12.))+.18*gs(vec2(y-32.,q.z-3.),vec2(17.,11.))-.25*gs(vec2(y,q.z-48.),vec2(48.,24.)))+.35*smoothstep(70.,78.,y); blood*=1.+.9*vFC.w;
    vec2 e=lids(y); float lid=front*step(y,50.)*step(14.,y); dark+=lid*(.24*gs(vec2(y-29.,q.z+9.5),vec2(13.,5.))+.16*gs(vec2(y-33.,q.z-7.),vec2(16.,6.))+.18*gs(vec2(y-17.,q.z),vec2(6.,8.)))*(1.+.7*age);
    // ---- lips
    float t=y/26.,lm=0.; if(q.x>60.&&t<1.12&&q.z>-90.&&q.z<-56.){ float zu=-62.7-6.9*t*t*t-1.0*gs(q.y,2.6)+.5*gs(y-5.5,3.)+.6*vFC.w*0.,zl=-83.0+10.6*t*t*t; float aa=max(px*.7,.55); lm=smoothstep(-aa,aa,zu-q.z)*smoothstep(-aa,aa,q.z-zl)*smoothstep(1.03,.96,t); float line=-71.2-.9*gs(y,4.)+.5*gs(y-10.,5.)-.2*smoothstep(18.,27.,y);
      vec3 lc=c*mix(vec3(.90,.66,.64),vec3(.86,.55,.53),lite)*(q.z>line?.86:1.02); lc=mix(lc,mix(vec3(.30,.045,.05),vec3(.42,.12,.11),fract(vI.x*5.7)),fem*vFD.z*.62); if(px<.6){ vec4 cr=n3d(vec3(q.y*1.25,q.z*.10,3.+sd)); lc*=.90+.20*cr.x; gG+=vec3(0.,cr.y,0.)*.10*lm*smoothstep(.6,.25,px); } c=mix(c,lc,lm*.92); gRough=mix(gRough,mix(.40,.30,fem*vFD.z),lm); blood*=1.-lm; c*=1.-.50*gs(q.z-line,max(.55,px*.6))*smoothstep(1.04,.94,t); }
    // ---- what the years write
    if(px<1.2&&q.x>10.){ float f=smoothstep(1.2,.4,px); vec3 k=vec3(1.); if(q.z>22.&&y<56.){ float w=(n3(vec3(q.y*.045,q.z*.02,vI.x*3.))-.5)*11.+(1.-gs(y-28.,22.))*-1.5; for(int i=0;i<4;i++) crease(q.z-(30.+float(i)*8.3)-w,vec3(0.,0.,1.),.85,(.05+.42*age)*f*smoothstep(56.,34.,y)*(.6+.8*fract(float(i)*.37+vI.x)),k); }
      if(q.z>4.&&q.z<30.&&y<14.) crease(y-6.2-q.z*.06,vec3(0.,sd,0.),.9,(.04+.40*age)*f*gs(q.z-16.,8.),k);
      if(y>44.&&y<72.&&abs(q.z)<20.){ vec2 u=vec2(y-43.,q.z-.5); float r=length(u),a=atan(u.y,u.x); crease((fract(a*3.1+.5)-.5)*r/3.1,vec3(0.,0.,1.),.7,(.03+.45*age)*f*gs(r-13.,7.),k); }
      if(lid>0.&&q.z<-4.&&q.z>-17.) crease(q.z+9.8+2.6*pow((y-31.)/15.,2.)*-1.,vec3(0.,0.,1.),.9,(.10+.35*age)*f*gs(y-29.,12.),k);
      if(y>12.&&y<44.&&q.z<-28.&&q.z>-86.){ float s=clamp(((y-17.)*14.+(q.z+38.)*-30.)/1096.,0.,1.25); crease((y-17.-14.*s)*.906+(q.z+38.+30.*s)*.42,vec3(0.,sd*.9,.42),1.3,(.02+.50*age)*f*smoothstep(0.,.25,s)*smoothstep(1.25,.8,s),k); } c*=k; }
    // ---- brows: a soft ground under the single hairs; far away it is all there is
    { float bx=(y-31.)/21.5,bz=q.z-(17.2+5.4*(1.-bx*bx)-1.4*bx)-1.0*sd*0.,bw=(fem>.5?2.7:4.1)*(.8+.5*vFD.y)*(1.-.55*smoothstep(-.1,1.,bx)),on=smoothstep(1.08,.84,abs(bx))*smoothstep(bw+1.1+px*.5,bw-1.2,abs(bz))*step(45.,q.x); vec3 hc=mix(vHC.rgb,vec3(dot(vHC.rgb,vec3(.33)))*.6,.25)*.55+.003; float hs=n3(vec3(q.y*2.1-q.z*.9*sd,q.z*.5,3.)); c=mix(c,hc,clamp(on*(.52+.42*hs)*mix(.84,1.,smoothstep(.4,1.4,px)),0.,.95)); dark*=1.-on; blood*=1.-on; gSpec*=1.-.9*on; gRough=mix(gRough,.8,on); }
    // ---- shaved this morning, or not
    if(fem<.5){ float m=beardOn(q)*(1.-lm),ty=vFC.z,d=min(m*(ty<.5?.26:ty<1.5?.62:.98)*(.75+.5*n3(q*.12+9.)),.96); vec3 hc=vHC.rgb*.55+.006,cool=mix(c,c*vec3(.72,.76,.82),lite); c=mix(c,mix(cool,hc,ty<.5?.10:ty<1.5?.26:.82),d*mix(ty<1.5?.45:.8,ty<1.5?.85:.95,lite)); if(px<.55){ vec3 g=q*vec3(1.15,1.15,.95),id=floor(g),fr=fract(g)-.5; float r=h3(id+5.),dot1=smoothstep(.30,.10,length(fr-.4*(vec3(h3(id+1.),h3(id+2.),h3(id+3.))-.5))); c=mix(c,hc,dot1*step(r,d*(ty<.5?.55:1.))*smoothstep(.55,.2,px)*(ty<.5?.45:.85)); } gRough=mix(gRough,.66,d); gSpec*=1.-.75*d; blood*=1.-.6*d; }
    if(vHx>.5) { float open=min(mix(e.x,e.y+.5,vI.z)-q.z,q.z-e.y),aa=max(px*.6,.3),in_=smoothstep(-aa,aa,open)*step(50.,q.x)*step(17.,y)*step(y,46.5); c*=1.-.55*gs(q.z-mix(e.x,e.y,vI.z)-.5,max(.9,px*.55))*step(17.,y)*step(y,47.)*step(50.,q.x); if(in_>0.){ vec3 v=vec3(1.,(y-32.)/12.,q.z/12.),k=eyeAt(v,e,vec2(y,q.z),aa*.6,vec3(1.,0.,0.),sd); c=mix(c,k,in_); gRough=mix(gRough,.12,in_); gSkin*=1.-in_; gEye=in_; gG*=1.-in_; } } // coarse heads: eyes are drawn on
    else if(lid>0.){ c*=1.-.60*gs(q.z-e.x-.35,.75)*step(17.5,y)*step(y,47.)*(1.-vI.z*.5); float wet=gs(q.z-e.y+.15,.8)*step(18.,y)*step(y,45.); c=mix(c,c*vec3(1.05,.72,.68),wet*.6); gRough=mix(gRough,.18,wet); } // root of the lashes; the wet edge of the lower lid
    gRough=mix(gRough,.40,front*max(gs(vec2(y,q.z+22.),vec2(16.,26.)),.8*gs(vec2(y,q.z-46.),vec2(34.,24.)))*(1.-.5*age));
    c*=1.-.30*front*gs(vec2(length((q-vec3(96.,sd*7.2,-45.))/vec3(6.,3.4,4.)),0.),vec2(.9,1.)); // only the holes of the nose themselves are dark
  } else if(q.z<-600.){ blood+=.35; gRough=.55; if(px<.8){ vec4 cr=n3d(vec3(p.x*220.,p.y*220.,p.z*420.)); c*=.95+.10*cr.x; gG+=cr.yzw*vec3(1.,1.,2.)*.035*smoothstep(.8,.3,px); } if(vP.w>.25){ float nl=smoothstep(.42,.58,vP.w); c=mix(c,mix(c,vec3(.62,.42,.36),.35*lite+.15)*1.12,nl); gRough=mix(gRough,.30,nl); } } // hands: creases, nails
  // ---- blood under the skin, brown spots, pores
  c*=mix(vec3(1.),mix(vec3(1.05,.90,.88),vec3(1.09,.80,.76),lite),clamp(blood,-.4,1.3)); c*=1.-dark*mix(vec3(.75,.95,.95),vec3(.70,1.,.92),lite);
  if(px<1.&&vFC.y>.02){ float f=n3(q*.62+vI.x*31.)*.65+n3(q*1.3)*.45; c*=mix(vec3(1.),vec3(.80,.66,.56),smoothstep(.70,.80,f)*vFC.y*smoothstep(-90.,-20.,q.z)*step(q.z,60.)*lite); }
  if(head&&px<.9) for(int i=0;i<3;i++){ float r=fract(vI.x*(3.3+float(i)*5.1)+float(i)*.37); vec3 m=vec3(0.,mix(-52.,52.,r),mix(-95.,45.,fract(r*17.3))); if(abs(m.y)<14.||r<.35) continue; float d=length(q.yz-m.yz); c*=1.-.62*smoothstep(1.3,.55,d)*step(20.,q.x)*vec3(.8,1.,1.05); }
  if(px<.7&&FINE){ float f=smoothstep(.7,.22,px),face=head?.75+.7*gs(vec2(y,q.z+30.),vec2(26.,22.)):.7; vec4 a=n3d(q*1.35+5.),b=n3d(q*.62); float pit=smoothstep(.50,.22,a.x); gG+=(a.yzw*1.35*.045+b.yzw*.62*.10)*f*face; c*=1.-.10*pit*f*face; gRough+=.10*(a.x-.5)*f; }
  if(vP.w>.02&&q.z>-125.){ float den=vP.w*1.15,h=px<.6?n3(vec3(q.x*1.7,q.y*1.7,q.z*1.2))*.6+n3(q*.5)*.4:.5; float on=smoothstep(.75-den,1.05-den*.6,h)*den; float pale=smoothstep(.08,.30,vHC.g); vec3 hc=vHC.rgb*mix(.62,1.35,pale)+.004; c=mix(c*mix(vec3(1.),mix(vec3(.50,.42,.38),vec3(.9),pale),on),hc,clamp(on*1.05-.1,0.,.92)); gRough=mix(gRough,.7,on); gSpec*=1.-.85*on; blood*=1.-on; } // roots of the hair in the scalp
}
/** One strand out of a bundle: how much of the pixel it fills, its number 0..1. x: place across counted in strands */
vec3 strand(float x,float v,float u,float sd,float w){ float i=floor(x),f=abs(fract(x)-.5),r=h3(vec3(i,sd,1.)),r2=h3(vec3(i,sd,7.)),len=(.55+.45*r)*smoothstep(-.05,.10,min(u,1.-u)+.12*r2),core=mix(.50,.12,smoothstep(.35,1.,v/max(len,.05)))*(.78+.45*r2); return vec3(smoothstep(core+w*.6,core-w*.5,f)*(1.-smoothstep(len-.14,len,v)),r,r2); }
vec3 hairs(vec3 c,vec3 p,float px){
  gHair=1.; gRough=.68; gSpec=0.; float n=floor(vI.w*255.+.5); if(n<.5){ float far=smoothstep(.0011,.0030,px); // the hull under the strands, or all the hair of somebody far away
    if(vT.w>.5){ float k1=n3(p*330.),k2=n3(p*130.+7.); gG+=n3d(p*150.).yzw*.35; float k3=n3(p*620.); return c*(.28+.50*k2+(.42*k1+.40*k3*k3)*(1.-far)+.30*far)*(vHx>.5?1.:.85); } float s=locks(p,820.,24.),s2=locks(p+.31,210.,13.); s=mix(s,.5,far); return c*(.50+.45*s+.35*s2)*(vHx>.5?1.:.92); }
  float u=vQ.z,v=vQ.w,sd=vT.w*255.; if(n>254.){ // a plait: three strands that cross over each other
    float z=v*256.,s=floor(u*2.),a=fract(z+s*.5),x=fract(u*2.); float cross_=smoothstep(.0,.35,min(a,1.-a)+.18*sin(x*3.14)); float f=n3(vec3((u*2.+z*.8)*14.,z*1.5,sd))*smoothstep(.0012,.0005,px); return c*(.45+.75*cross_+.35*f); }
  float w=fwidth(u*n),bend=.35*sin(v*5.+sd)+.25*sin(v*11.+sd*1.7),many=smoothstep(.40,.95,w); vec3 A=strand(u*n+bend,v,u,sd,w); // single strands; where they are thinner than a pixel, locks of a few; far away the whole bundle
  if(many>0.){ float g=max(2.,floor(n*.34+.5)),w2=w*g/n,m2=smoothstep(.55,1.1,w2); vec3 G=strand(u*g+bend*.6,v,u,sd+3.,w2); G.x=mix(G.x,smoothstep(.02,.22,min(u,1.-u))*(1.-smoothstep(.70,.98,v)),m2); G.y=mix(G.y,.5,m2); A=mix(A,G,many); }
  if(A.x*smoothstep(-.004,.014,v-.13*A.z*A.z+.004)<ignW(gl_FragCoord.xy)*.94+.03) discard; gThin=1.; float r=A.y; gShift=r-.5; if(n<6.5) gFrizz=1.; float tone=.74+.30*h3(vec3(sd,3.,vI.x))+.40*r; return c*tone*mix(.80,1.13,v); }
vec3 paint(){ if(vI.y>.01&&fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))<vI.y) discard; vec3 c=vCol.rgb,p=vP.xyz; if(uNoHead>.5&&p.z>1.44) discard; float k=vCol.a; int m=int(vHC.w+.5); float px=max(length(dFdx(p)),length(dFdy(p)));
  if(m==0) skin(c,p,px);
  else if(m==9){ vec3 q=(p-vec3(-.002,0.,1.652))*1000.; float sd=q.y<0.?-1.:1.,y=abs(q.y); vec3 v=vec3(q.x-60.5,y-32.,q.z)/12.; vec2 e=lids(y); e.x=mix(e.x,e.y+.9,vI.z); c=eyeAt(v,e,vec2(y,q.z),px*700.,vT.xyz,sd); gRough=.05; gEye=1.; gSpec=1.; }
  else if(m==1) c=hairs(c,p,px);
  else if(m==6&&vT.w>.9){ float f=fract(vI.x*3.7); c=f<.5?vec3(.006):f<.75?mix(vec3(.010,.005,.003),vec3(.10,.040,.012),smoothstep(.45,.7,n3(p*240.))):f<.88?vec3(.20,.19,.18):vec3(.26,.17,.07); gRough=.22; } // rims: black, tortoise, steel, gold
  else { bool leather=k>2.5&&k<3.5; float fold=n3(p*vec3(9.,9.,14.)); c*=.90+.18*fold; if((m==2||m==3||m==7)&&px<.014){ float on=smoothstep(.014,.005,px); gFold=creases(p,m,k)*on; c*=1.-.34*min(gFold,1.); if(px<.004){ gSeam=smoothstep(.0028,.0010,seams(p,m,k))*smoothstep(.004,.0015,px); c*=1.-.42*gSeam; } } gRough=leather?.42:.86;
    float d=smoothstep(.0016,.0004,px);
    if(m==3&&k>.5&&k<1.5){ float tw=sin((p.z*1.6+atan(p.y-sign(p.y)*.098,p.x)*.09)*2600.)*.5+.5; c*=1.+(tw-.5)*.35*d; float worn=smoothstep(.62,.42,abs(p.z-.72)*1.7)*smoothstep(.02,.07,p.x); c=mix(c,c*1.55+vec3(.012,.014,.018),worn*.55); float sd=abs(p.x+.004); c*=1.-.30*smoothstep(.004,.0015,sd)*step(.11,abs(p.y)); }
    else if(m==2&&k>.5&&k<1.5){ float r=sin(atan(p.y,p.x)*230.)*sin(p.z*1500.); c*=1.+r*.09*d; }
    else if(m==2&&k>1.5&&k<2.5){ vec2 g=vec2(atan(p.y,p.x+.02)*7.,p.z*16.); vec2 q=smoothstep(.18,.22,abs(fract(g)-.5)); c*=.45+.55*(q.x*.5+q.y*.5); c=mix(c,vec3(.02),.35*(1.-q.x)*(1.-q.y)); }
    else if(m==6&&k>.5&&k<1.5){ c*=1.+.25*(sin(atan(p.y,p.x+.016)*46.)*.5)*smoothstep(.004,.0015,px); }
    else c*=.96+.08*n3(p*900.)*d;
    if(m==2&&k>5.5&&k<7.5){ float zd=k>6.5?abs(p.y)-.036-(p.z-1.)*.05:abs(p.y),on=step(.03,p.x)*smoothstep(1.53,1.50,p.z),w=max(px*.5,.0004),zip=smoothstep(.0034+w,.0034-w,abs(zd))*on,teeth=smoothstep(.0016+w,.0016-w,abs(zd))*on; c=mix(c,vec3(.022),zip); c=mix(c,vec3(.30,.29,.27)*(.75+.5*step(.5,fract(p.z*380.))*smoothstep(.0012,.0005,px)),teeth*.75); gRough=mix(gRough,.38,teeth); c*=1.-.35*smoothstep(.0014,.0005,abs(abs(zd)-.011))*smoothstep(.003,.0012,px)*on; }
    if(m==2&&k>3.5&&k<4.5){ float s=abs(p.y-.022-(1.18-p.z)*0.); float bt=0.; for(int i=0;i<4;i++){ bt=max(bt,smoothstep(.0125,.0105,length(vec2(p.y+.006,p.z-(.80+float(i)*.115))))); } if(p.x>.05){ c*=1.-.45*smoothstep(.0035,.001,abs(p.y-.026)); c=mix(c,vec3(.012),bt); gRough=mix(gRough,.35,bt); } }
    if(m==2&&(k>7.5||k>1.5&&k<2.5)){ float w=max(px*.5,.0004),f=step(.02,p.x)*step(p.z,1.475); c*=1.-.35*smoothstep(.0012+w,.0012-w,abs(abs(p.y-.002)-.0165))*f; float bt=smoothstep(.0055+w,.0055-w,length(vec2(p.y-.002,fract((p.z-.02)/.088)*.088-.044))); c=mix(c,vec3(.62,.60,.56),bt*f*.85); vec2 o=abs(vec2(p.y-.082,p.z-1.265))-vec2(.044,.052); c*=1.-.30*smoothstep(.0012+w,.0012-w,abs(max(o.x,o.y)))*step(.02,p.x)*smoothstep(.004,.0015,px); }
    if(m==4&&!leather){ float a=abs(p.y)-.106; vec2 l=vec2(p.x-.075,a); float on=smoothstep(.0055,.0016,px)*step(.055,p.z), lace=step(abs(l.x),.042)*smoothstep(.021,.018,abs(l.y)+abs(l.x)*.10), bar=smoothstep(.30,.42,abs(fract(l.x*70.+abs(l.y)*9.)-.5)); c*=1.-on*lace*(.55-.45*bar); c*=1.-on*.4*smoothstep(.0022,.0008,abs(abs(l.y)+abs(l.x)*.10-.022))*step(abs(l.x),.046); c*=1.-.35*smoothstep(.0022,.0008,abs(p.x-.135-a*a*6.))*smoothstep(.0055,.0016,px); float side=smoothstep(.0014+px,.0014-px*.3,abs(p.z-.062-.32*(p.x+.02)*step(p.x,.05))); c*=1.-.28*side*step(p.x,.06)*step(-.06,p.x); c=mix(c,c*.55+.02,smoothstep(-.078,-.084,p.x+.1*(p.z-.06))*step(.05,p.z)); }
    if(m==5) gRough=.7; if(m==8) gRough=.12; gSheen=leather?0.:.18; if(!leather&&m!=5&&m!=8&&!(m==2&&k>5.5&&k<6.5)) gSpec=.5; // woven cloth scatters the light, only leather and nylon shine
    }
  return c; }`;

/** bones: a bone texture, cols: a colour texture. Returns { mat, depth } */
export function personMaterial(bones, cols, { fine = true } = {}) {
  const U = { uBones: { value: bones }, uCols: { value: cols }, uNoHead: { value: 0 }, uTime: W.uTime }, mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  const move = (v) => v.replace('#include <common>', `#include <common>\n${MOVE}`).replace('#include <begin_vertex>', 'mat4 pM=poseNow(); vec3 restN=vec3(0.,0.,1.),transformed=bodySize((pM*vec4(reshape(position,restN,false),1.)).xyz); if(hides()) transformed=vec3(0.,0.,aMat>7.5?1.:1.6);');
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = move(s.vertexShader).replace('#include <common>', '#include <common>\nvarying vec4 vP, vQ, vT; flat varying vec4 vCol, vHC, vI, vFC, vFD; flat varying vec3 vLook; flat varying float vHx;')
      .replace('#include <beginnormal_vertex>', 'vec3 nRest=normalize(normal); vec3 pRest=reshape(position,nRest,true); mat4 pM=poseNow(); vec3 objectNormal=normalize(mat3(pM)*nRest);').replace('mat4 pM=poseNow(); vec3 restN=vec3(0.,0.,1.),transformed=bodySize((pM*vec4(reshape(position,restN,false),1.)).xyz);', 'vec3 transformed=bodySize((pM*vec4(pRest,1.)).xyz);')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { int o=int(aAnim.w+.5); vCol=texelFetch(uCols,ivec2(int(aMat+.5),o),0); vHC=vec4(texelFetch(uCols,ivec2(1,o),0).rgb,aMat); vFC=mine(2); vFD=mine(3); vI=vec4(float(o)*.137+.31,aBody.w,gShut,aHair.w); vP=vec4(position,aShell); vQ=vec4(aAo,clamp((1.-length(mat3(pM)*normalize(normal)))*4.,0.,1.),aHair.xy); vHx=aHair.x; vLook=mood(0).yzw; mat3 I3=mat3(instanceMatrix);
          if(aMat>8.5) vT=vec4(transpose(I3*mat3(pM))*(uEyeW-(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz),0.); else vT=vec4(mat3(viewMatrix)*I3*mat3(pM)*aTan.xyz,aHair.z); }`).replace('attribute vec4 aBone', 'uniform vec3 uEyeW;\nattribute vec4 aBone');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNoHead; flat varying float vHx;\n#define FINE ${fine}\n//PAINT`).replace('#include <color_fragment>', 'diffuseColor.rgb=paint();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 dh=vec2(dot(gG,dFdx(vP.xyz)),dot(gG,dFdy(vP.xyz))); float ht=-.0135*gFold; dh+=vec2(dFdx(ht),dFdy(ht)); vec3 g=(r1*dh.x+r2*dh.y)*sign(dt)/max(abs(dt),1e-12); float gl=length(g); if(gl>1e-4) normal=normalize(normal-g*min(1.,1.1/gl)); { vec3 ve=normalize(vViewPosition); float nv=dot(normal,ve); if(nv<.12) normal=normalize(normal+ve*(.12-nv)); } // nothing we see faces away. creases, wrinkles and the bulge of the eye tilt the surface the way they run
          ${fine ? `float px=max(length(dFdx(vP.xyz)),length(dFdy(vP.xyz))),on=smoothstep(.0009,.0002,px)*(1.-gEye)*(1.-gSkin)*(1.-gHair); if(on>.01){ vec4 a=n3d(vP.xyz*950.); normal=normalize(normal-mat3(viewMatrix)*a.yzw*.10*on); }` : ''} }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float ao=vQ.x; vec3 L=directLight.direction,sunC=directLight.color,V=geometryViewDir; float vis=clamp(sunC.g/max(uSunE.g,1e-4),0.,1.); reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directSpecular*=mix(ao,1.,gEye)*gSpec;
          if(gHair>.5){ vec3 T=normalize(vT.xyz+1e-5),N2=normal; float n=vI.w*255.; reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=.55*ao; if(n>.5){ float sh=gShift*.35, NL=dot(N2,L),TL=dot(T,L); vec3 H=normalize(L+V); vec3 T1=normalize(T+N2*(.10+sh*.6)),T2=normalize(T-N2*(.16-sh)); float a1=dot(T1,H),a2=dot(T2,H),s1=pow(max(1.-a1*a1,0.),70.),s2=pow(max(1.-a2*a2,0.),16.), lit=clamp(NL*.8+.35,0.,1.); vec3 hc=diffuseColor.rgb, warm=mix(vec3(1.),hc/max(max(hc.r,max(hc.g,hc.b)),1e-3),.6);
              reflectedLight.directDiffuse=sunC*hc*.3183*(clamp(NL*.8+.2,0.,1.)*.75+.25*sqrt(max(1.-TL*TL,0.))*smoothstep(-.75,.15,NL))*mix(ao,1.,.25); reflectedLight.directSpecular=sunC*lit*ao*ao*(s1*.014+warm*s2*(.007+.20*hc))*(1.-.72*gFrizz); float back=pow(clamp(dot(-V,L),0.,1.),5.); float edge=1.-clamp(dot(N2,V),0.,1.); reflectedLight.directDiffuse+=sunC*hc*back*(.05+.45*edge*edge)*ao; // the sun behind the head shines through the outer hairs only
              vec3 E=reflectedLight.indirectDiffuse; reflectedLight.indirectDiffuse+=E*pow(1.-clamp(dot(N2,V),0.,1.),3.)*.5; } else reflectedLight.directDiffuse=sunC*diffuseColor.rgb*.3183*(clamp(dot(N2,L)*.8+.2,0.,1.)*.75+.18)*mix(1.,ao,.6); }
          else if(gSkin>.01){ // light enters the skin, spreads and comes out red: soft borders of shadow, glowing ears and nostrils
            float nl=dot(normal,L); vec3 wr=vec3(.072,.052,.045), soft=clamp((vec3(nl)+wr)/(1.+wr),0.,1.); soft=mix(soft,soft*soft*(3.-2.*soft),.25); vec3 v3=pow(vec3(max(vis,1e-4)),vec3(.94,1.,1.02)); reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,uSunE*v3*soft*BRDF_Lambert(diffuseColor.rgb)*mix(1.,ao,.35),gSkin);
            vec3 q=(vP.xyz-vec3(-.002,0.,1.652))*1000.; float thin=smoothstep(74.,84.,abs(q.y))*step(-60.,q.z); reflectedLight.directDiffuse+=gSkin*thin*sunC*pow(clamp(dot(-V,L)*.6+.4,0.,1.),2.)*vec3(.028,.0095,.0062)*(.3+diffuseColor.rgb);
            reflectedLight.indirectDiffuse*=mix(vec3(ao),pow(vec3(ao),vec3(.80,.94,.98)),gSkin); reflectedLight.indirectSpecular*=mix(1.,1.1*gSpec,gSkin); }
          else { float pit=smoothstep(.135,.035,length(vec3((vP.x+.012)*1.05,(abs(vP.y)-.185)*1.1,(vP.z-1.265)*.80)))*smoothstep(1.39,1.31,vP.z); reflectedLight.indirectDiffuse*=ao*(1.-.35*pit); reflectedLight.indirectSpecular*=(1.-.92*pit)*(gSpec<.6?.55:1.)*(1.-.6*gEye); reflectedLight.directDiffuse*=mix(1.,ao,.35)*(1.-.93*pit); reflectedLight.directSpecular*=1.-.95*pit; } // under the arm the cloth is pressed together, no sun gets in
          float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.); reflectedLight.indirectDiffuse+=gSheen*rim*reflectedLight.indirectDiffuse*2.; }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if(gThin>.5) gl_FragColor.a+=2.; // strands thinner than a pixel: the frames together draw them');
  };
  mat.customProgramCacheKey = () => `person|${fine}`; shade(mat, { wet: 0.35, up: false }); { const all = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { all(s, r); { if (!s.fragmentShader.includes('envL(vWpos,reflect(-wv,wn),material.roughness)')) console.error('people: shade() changed, the shine of skin needs a look'); } s.fragmentShader = s.fragmentShader.replace('envL(vWpos,reflect(-wv,wn),material.roughness)', 'envL(vWpos,blurR(reflect(-wv,wn),material.roughness),min(1.,material.roughness*1.75))').replace('//PAINT', '').replace('void main() {', `${PAINT}\nvoid main() {`); }; } // our painting uses what shade() brings
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = move(s.vertexShader).replace('if(hides())', 'if(hides()||aMat>.5&&aMat<1.5&&aHair.w>.002&&aHair.w<.99)'); }; depth.customProgramCacheKey = () => 'person-depth'; // loose strands throw no shadow of their own, the hull under them does
  return { mat, depth, U };
}
export function geometry(m) {
  const g = new THREE.InstancedBufferGeometry(), set = (k, a, n, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); set('position', m.pos, 3); set('normal', m.nor, 3, true); set('aMat', m.mat, 1); set('aAo', m.ao, 1, true); set('aShell', m.shell, 1, true); set('aHair', m.hair, 4, true); set('aTan', m.tan, 4, true); set('aBone', m.bones, 4); set('aWeight', m.weights, 4, true); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); return g;
}
/** The same mesh for another crowd, with its own instance attributes. */
export function crowdOf(g, n) { const c = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(g.attributes)) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); c.setAttribute('aBody', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 < 2 ? 1 : 0)), 4)); return c; }
