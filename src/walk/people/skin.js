// The material of a person: moved by bones from a texture, coloured per outfit, with a face, skin, hair and cloth drawn from the place on the body.
import * as THREE from 'three';
import { N } from './rig.js';
import { shade } from '../shade.js';

export const COLS = 9, WIDTH = N * 3;
export const boneTexture = (rows, data = new Float32Array(WIDTH * rows * 4)) => { const t = new THREE.DataTexture(data, WIDTH, rows, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
/** One row per outfit: skin, hair, top, bottom, shoe, sole, extra, shirt. The fourth number tells the shader what kind it is. */
export const colourTexture = (rows) => { const d = new Float32Array(COLS * rows.length * 4), c = new THREE.Color(); rows.forEach((r, i) => [...r.slice(0, 8), ['#0a0b0d', 9]].forEach((q, j) => { c.set(q[0]); d.set([c.r, c.g, c.b, q[1] || 0], (i * COLS + j) * 4); })); const t = new THREE.DataTexture(d, COLS, rows.length, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };

const MOVE = /* glsl */ `
attribute vec4 aBone, aWeight; attribute float aMat, aAo, aShell; attribute vec4 aAnim; attribute vec4 aBody; // aAnim: row a, row b, blend, outfit. aBody: height, width, phone in hand, how far faded out
uniform highp sampler2D uBones, uCols; mat4 boneRow(float b,float r){ int i=int(b+.5)*3,j=int(r+.5); return transpose(mat4(texelFetch(uBones,ivec2(i,j),0),texelFetch(uBones,ivec2(i+1,j),0),texelFetch(uBones,ivec2(i+2,j),0),vec4(0.,0.,0.,1.))); }
mat4 pose4(float r){ return boneRow(aBone.x,r)*aWeight.x+boneRow(aBone.y,r)*aWeight.y+boneRow(aBone.z,r)*aWeight.z+boneRow(aBone.w,r)*aWeight.w; }
mat4 poseNow(){ mat4 m=pose4(aAnim.x); if(aAnim.z>.004) m=m*(1.-aAnim.z)+pose4(aAnim.y)*aAnim.z; return m; }
vec3 bodySize(vec3 p){ return p*vec3(aBody.y,aBody.y,1.)*aBody.x; }`;
const FACE = /* glsl */ `
varying vec3 vRest; varying float vShell; flat varying vec4 vCol; flat varying float vMat; varying float vAo; flat varying vec3 vHairCol; flat varying float vSeed; flat varying float vGone;
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float locks(vec3 p,float f,float g){ vec3 q=p-vec3(-.018,0.,1.686); float a=smoothstep(.5,.8,abs(q.y)/max(length(q),.001)),low=smoothstep(.015,-.03,q.z); // strands run front to back over the top and fall down the sides; the ways are mixed as shades, never as places
  float t=a<1.&&low<1.?n3(vec3(q.y*f+q.x*f*.10,q.x*g,q.z*g*.6)):0.,d=a>0.&&low<1.?n3(vec3((q.x*.86+q.z*.5)*f,(q.z*.86-q.x*.5)*g,7.)):0.,v=low>0.?n3(vec3(atan(q.y,q.x+.01)*.085*f,q.z*g*.8,3.)):0.; return mix(mix(t,d,a),v,low); }
// Creases of cloth: they gather where the body bends (elbows, knees, armpits), at cuffs, on the waist, and stack up over the shoes. 0 = smooth, about 1 = deep
varying float vBend;
float ridge(float n){ n=1.-min(abs(2.*n-1.)*1.7,1.); return n*n*(3.-2.*n); }
float creases(vec3 p,int m,float k){ float s=p.y<0.?-1.:1.,a=abs(p.y),wob=n3(p*vec3(7.,7.,6.)+s*5.);
  if(m==3){ float knee=exp(-pow((p.z-.50)/.075,2.)),ank=smoothstep(.27,.12,p.z),hip=smoothstep(.72,.88,p.z)*smoothstep(1.04,.96,p.z),back=smoothstep(.03,-.03,p.x);
    float w=.16+knee*(.35+.65*back)+.85*ank+.70*hip*smoothstep(.18,.05,a)+vBend*.9,z=(p.z-a*.9*hip)*mix(17.,30.,ank)+wob*2.6; return w*(.72*ridge(n3(vec3(p.x*8.+s*3.,p.y*8.,z)))+.38*ridge(n3(vec3(p.x*13.+s*9.,p.y*13.,z*2.1+4.)))); }
  vec3 d=vec3(p.x+.012,a-.172,p.z-1.392); float t=dot(d.yz,vec2(.3827,-.9239)),q=dot(d.yz,vec2(.9239,.3827)),arm=smoothstep(.110,.080,length(vec2(d.x,q)))*smoothstep(-.02,.05,t),el=exp(-pow((t-.285)/.080,2.)),wr=smoothstep(.38,.50,t),pit=exp(-pow(length(vec2(a-.145,p.z-1.26))/.11,2.));
  float wa=.17+.50*el+.65*wr+.35*exp(-pow((t-.07)/.06,2.))*smoothstep(.03,-.05,q)+vBend*.8,wt=.15+.38*smoothstep(1.18,1.0,p.z)+.65*pit, f=0., side=a*smoothstep(.02,.12,a);
  if(arm>0.) { float z=t*23.+wob*2.6+d.x*s*12.; f+=arm*wa*(.72*ridge(n3(vec3(d.x*9.+s*4.,q*9.,z)))+.38*ridge(n3(vec3(d.x*14.,q*14.+s*5.,z*2.1)))); } if(arm<1.) { float z=p.z*9.+side*9.+n3(p*vec3(7.,7.,6.)+3.)*1.6,here=.25+.75*smoothstep(.38,.66,n3(p*vec3(6.5,6.5,5.)+17.)); f+=(1.-arm)*wt*here*(.80*ridge(n3(vec3(p.x*6.,p.y*6.,z)))+.30*ridge(n3(vec3(p.x*11.,p.y*11.,z*2.2+3.)))); }
  return f*(k>3.5&&k<4.5?.62:1.); }
float seams(vec3 p,int m,float k){ float a=abs(p.y); vec3 d=vec3(p.x+.012,a-.172,p.z-1.392); float t=dot(d.yz,vec2(.3827,-.9239)),q=dot(d.yz,vec2(.9239,.3827)),arm=step(length(vec2(d.x,q)),.115),l=9.; // distance to the nearest seam, metres
  if(m==3) return min(abs(p.x+.004)+step(a,.11),abs(p.z-.106)); float hole=abs(a-.160-(p.z-1.35)*.10)+step(p.z,1.25)+step(1.455,p.z); if(arm>.5&&t>.06) l=min(abs(t-.500),hole); else { l=min(hole,abs(p.x+.014)+step(a,.10)+step(1.25,p.z)); if(p.x>.03&&p.z<1.13) l=min(l,k>3.5&&k<4.5?max(abs(p.z-1.0),abs(a-.105)-.062):max(abs(a-.118+(p.z-1.03)*.30),abs(p.z-1.03)-.066)); } return l; }
float gRough=.8,gSheen=0.,gSkin=0.,gEye=0.,gFold=0.,gSeam=0.;
uniform float uNoHead; vec3 paint(){ if(vGone>.01&&fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))<vGone) discard; vec3 c=vCol.rgb,p=vRest; if(uNoHead>.5&&p.z>1.44) discard; float k=vCol.a; int m=int(vMat+.5); float px=max(length(dFdx(p)),length(dFdy(p)));
  if(m==0){ gRough=.56; gSkin=1.; float lum=dot(c,vec3(.3,.6,.1)); vec3 q=p-vec3(-.002,0.,1.652); float ay=abs(q.y); c*=.94+.12*n3(p*38.);
    if(q.z>-.125&&q.x>.0){ // the face
      float female=step(.5,mod(k,2.)); vec3 red=c*vec3(1.16,.80,.76); c=mix(c,red,.55*exp(-(pow((ay-.043)/.020,2.)+pow((q.z+.036)/.019,2.)))+.5*exp(-(pow(ay/.013,2.)+pow((q.z+.034)/.016,2.))));
      vec2 e=vec2(ay-.0325,q.z); c*=1.-.24*exp(-(pow(e.x/.019,2.)+pow((e.y-.001)/.0115,2.))); // shade around the eyes
      float up=.0055*(1.-pow(abs(e.x+.001)/.0150,2.2)),lo=.0044*(1.-pow(abs(e.x-.001)/.0150,2.)),open=min(up-e.y,e.y+lo),aa=max(px,.0004),in_=smoothstep(-aa,aa,open)*step(.052,q.x);
      if(in_>0.){ vec2 i=vec2(e.x-.0004,e.y-.0006); float r=length(i); vec3 iris=mix(mix(vec3(.10,.045,.018),vec3(.05,.022,.012),step(.5,fract(vSeed*3.7))),vec3(.13,.20,.24),step(.78,fract(vSeed*7.3))*step(.35,lum)); vec3 w=vec3(.70,.67,.64)*(1.-.35*smoothstep(.006,.015,abs(e.x))); iris*=.55+.9*smoothstep(.002,.0056,r)*n3(vec3(atan(i.y,i.x)*6.,r*300.,1.)); vec3 eye=mix(iris,w,smoothstep(.0056-aa,.0060+aa,r)); eye=mix(vec3(.006),eye,smoothstep(.0023-aa,.0026+aa,r)); eye*=mix(.35,1.,smoothstep(0.,.0034,up-e.y)); c=mix(c,eye,in_); gRough=mix(gRough,.08,in_); gEye=in_; gSkin*=1.-in_; }
      float lash=exp(-pow((e.y-up-.0004)/(.0010+female*.0006),2.))*step(abs(e.x),.0155); c=mix(c,vec3(.018,.012,.010),lash*(.72+.2*female)); c*=1.-.35*exp(-pow((e.y-up-.0042)/.0009,2.))*step(abs(e.x),.014);
      float bx=(ay-.0335)/.0235,by=q.z-(.0195+.0042*(1.-bx*bx)-.002*bx),bw=(female>.5?.0021:.0034)*(1.-.45*smoothstep(-.2,1.,bx)); float brow=smoothstep(1.,.86,abs(bx))*smoothstep(bw+.0012,bw-.0008,abs(by))*(.62+.5*n3(vec3(p.y*900.,p.z*260.,3.))); c=mix(c,vHairCol*.55+vec3(.006),clamp(brow,0.,1.)*.9);
      { float ns=exp(-(pow((ay-.0068)/.0034,2.)+pow((q.z+.0435)/.0022,2.)))*step(.085,q.x); c*=1.-.8*ns; } float lx=ay/.0245,lz=q.z+.0704,lip=lz>0.?smoothstep(.0085*(1.-lx*lx*.85)-.0016*exp(-pow(ay/.0035,2.)),.0062*(1.-lx*lx),lz):smoothstep(.0118*(1.-lx*lx),.0088*(1.-lx*lx),-lz); lip*=step(lx,1.); c=mix(c,mix(c*vec3(1.02,.62,.58),vec3(.33,.07,.07),female*.38),lip*(.62+.3*female)); gRough=mix(gRough,.38,lip); c*=1.-.6*exp(-pow(lz/.0011,2.))*step(ay,.0255);
      if(female<.5&&k>1.5){ float b=smoothstep(-.040,-.058,q.z+ay*-.22)*smoothstep(-.125,-.105,q.z)*(1.-lip); b=max(b,exp(-pow((q.z+.0555)/.0055,2.))*smoothstep(.034,.026,ay)); float full=step(3.5,k); c=mix(c,vHairCol*.6+vec3(.004),b*(full>.5?.86:.30)*(.55+.6*n3(p*vec3(700.,700.,420.)))); gRough=mix(gRough,.8,b*full); }
    }
  } else if(m==1){ float s=locks(p,820.,24.),s2=locks(p+.31,210.,13.),far=smoothstep(.0011,.0030,px); s=mix(s,.5,far); if(vShell>.01){ float reach=s*.72+s2*.5; if(reach<.36+vShell*.62||far>.8) discard; }
    c*=(.34+.62*s+.42*s2)*(.82+.42*vShell); gRough=.50+.18*s; gSheen=.0; }
  else { bool leather=k>2.5&&k<3.5; float fold=n3(p*vec3(9.,9.,14.)); c*=.90+.18*fold; if((m==2||m==3||m==7)&&px<.014){ float on=smoothstep(.014,.005,px); gFold=creases(p,m,k)*on; c*=1.-.34*min(gFold,1.); if(px<.004){ gSeam=smoothstep(.0028,.0010,seams(p,m,k))*smoothstep(.004,.0015,px); c*=1.-.42*gSeam; } } gRough=leather?.42:.86;
    float d=smoothstep(.0016,.0004,px);
    if(m==3&&k>.5&&k<1.5){ float tw=sin((p.z*1.6+atan(p.y-sign(p.y)*.098,p.x)*.09)*2600.)*.5+.5; c*=1.+(tw-.5)*.35*d; float worn=smoothstep(.62,.42,abs(p.z-.72)*1.7)*smoothstep(.02,.07,p.x); c=mix(c,c*1.55+vec3(.012,.014,.018),worn*.55); float sd=abs(p.x+.004); c*=1.-.30*smoothstep(.004,.0015,sd)*step(.11,abs(p.y)); }
    else if(m==2&&k>.5&&k<1.5){ float r=sin(atan(p.y,p.x)*230.)*sin(p.z*1500.); c*=1.+r*.09*d; }
    else if(m==2&&k>1.5&&k<2.5){ vec2 g=vec2(atan(p.y,p.x+.02)*7.,p.z*16.); vec2 q=smoothstep(.18,.22,abs(fract(g)-.5)); c*=.45+.55*(q.x*.5+q.y*.5); c=mix(c,vec3(.02),.35*(1.-q.x)*(1.-q.y)); }
    else if(m==6&&k>.5&&k<1.5){ c*=1.+.25*(sin(atan(p.y,p.x+.016)*46.)*.5)*1.; }
    else c*=.96+.08*n3(p*900.)*d;
    if((m==2)&&k>5.5){ float zip=smoothstep(.0035,.0022,abs(p.y))*step(.03,p.x); c=mix(c,vec3(.05),zip*.7); }
    if(m==2&&k>3.5&&k<4.5){ float s=abs(p.y-.022-(1.18-p.z)*0.); float bt=0.; for(int i=0;i<4;i++){ bt=max(bt,smoothstep(.0125,.0105,length(vec2(p.y+.006,p.z-(.80+float(i)*.115))))); } if(p.x>.05){ c*=1.-.45*smoothstep(.0035,.001,abs(p.y-.026)); c=mix(c,vec3(.012),bt); gRough=mix(gRough,.35,bt); } }
    if(m==4&&!leather){ float a=abs(p.y)-.106; vec2 l=vec2(p.x-.075,a); float on=smoothstep(.0035,.0012,px)*step(.055,p.z), lace=step(abs(l.x),.042)*smoothstep(.021,.018,abs(l.y)+abs(l.x)*.10), bar=smoothstep(.30,.42,abs(fract(l.x*70.+abs(l.y)*9.)-.5)); c*=1.-on*lace*(.55-.45*bar); c*=1.-on*.4*smoothstep(.0022,.0008,abs(abs(l.y)+abs(l.x)*.10-.022))*step(abs(l.x),.046); c*=1.-.35*smoothstep(.0022,.0008,abs(p.x-.135-a*a*6.))*smoothstep(.0035,.0012,px); }
    if(m==5) gRough=.7; if(m==8) gRough=.12; gSheen=leather?0.:.18; }
  return c; }`;

/** bones: a bone texture, cols: a colour texture. Returns { mat, depth } */
export function personMaterial(bones, cols, { fine = true } = {}) {
  const U = { uBones: { value: bones }, uCols: { value: cols }, uNoHead: { value: 0 } }, mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  const move = (v) => v.replace('#include <common>', `#include <common>\n${MOVE}`).replace('#include <begin_vertex>', 'mat4 pM=poseNow(); vec3 transformed=bodySize((pM*vec4(position,1.)).xyz); if(aMat>7.5&&aBody.z<.5) transformed=vec3(0.,0.,1.);');
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = move(s.vertexShader).replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying float vShell; flat varying vec4 vCol; flat varying float vMat; varying float vAo; flat varying vec3 vHairCol; flat varying float vSeed; flat varying float vGone; varying float vBend;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mat3(poseNow())*normal);').replace('#include <fog_vertex>', '#include <fog_vertex>\n vRest=position-normalize(normal)*aShell*.0065; vBend=clamp((1.-length(mat3(pM)*normalize(normal)))*4.,0.,1.); vShell=aShell; vMat=aMat; vAo=aAo; { int o=int(aAnim.w+.5); vCol=texelFetch(uCols,ivec2(int(aMat+.5),o),0); vHairCol=texelFetch(uCols,ivec2(1,o),0).rgb; vSeed=float(o)*.137+.31; vGone=aBody.w; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FACE}`).replace('#include <color_fragment>', 'diffuseColor.rgb=paint();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', fine ? `#include <normal_fragment_maps>
        { float px=max(length(dFdx(vRest)),length(dFdy(vRest))); int m=int(vMat+.5); float amp=m==1?.42:m==0?.05:.10,fr=m==1?1.:m==0?1500.:950.; vec3 q=vRest*fr; { float ht=-.0135*gFold; vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 dh=vec2(dFdx(ht),dFdy(ht)); vec3 g=(r1*dh.x+r2*dh.y)*sign(dt)/max(abs(dt),1e-9); float gl=length(g); if(gl>1e-4) normal=normalize(normal-g*min(1.,1.1/gl)); } float on=smoothstep(m==1?.0022:.0009,m==1?.0006:.0002,px)*(1.-gEye);
          if(on>.01&&m==1){ float a=locks(vRest,640.,24.); vec3 g=vec3(locks(vRest+vec3(.0008,0.,0.),640.,24.)-a,locks(vRest+vec3(0.,.0008,0.),640.,24.)-a,locks(vRest+vec3(0.,0.,.0008),640.,24.)-a); normal=normalize(normal-mat3(viewMatrix)*g*amp*on*1.3); } else if(on>.01){ float a=n3(q); vec3 g=vec3(n3(q+vec3(.5,0.,0.))-a,n3(q+vec3(0.,.5,0.))-a,n3(q+vec3(0.,0.,.5))-a); normal=normalize(normal-mat3(viewMatrix)*g*amp*on*2.); } }` : '#include <normal_fragment_maps>')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { reflectedLight.indirectDiffuse*=gSkin>.01?pow(vec3(vAo),vec3(.45,.72,.80)):vec3(vAo); reflectedLight.indirectSpecular*=vAo*vAo; reflectedLight.directDiffuse*=mix(1.,vAo,.35); reflectedLight.directSpecular*=vAo;
          if(gSkin>.01) reflectedLight.indirectDiffuse+=gSkin*diffuseColor.rgb*vec3(.10,.028,.014)*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse); // light that travels under the skin
          float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.); reflectedLight.indirectDiffuse+=gSheen*rim*reflectedLight.indirectDiffuse*2.; }`);
  };
  mat.customProgramCacheKey = () => `person|${fine}`; shade(mat, { wet: 0.35, up: false });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = move(s.vertexShader).replace('if(aMat>7.5', 'if(aShell>.01||aMat>7.5').replace('&&aBody.z<.5)', '&&(aShell>.01||aBody.z<.5))'); }; depth.customProgramCacheKey = () => 'person-depth';
  return { mat, depth, U };
}
export function geometry(m) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3, true)); g.setAttribute('aMat', new THREE.BufferAttribute(m.mat, 1)); g.setAttribute('aAo', new THREE.BufferAttribute(m.ao, 1, true)); g.setAttribute('aShell', new THREE.BufferAttribute(m.shell, 1, true)); g.setAttribute('aBone', new THREE.BufferAttribute(m.bones, 4)); g.setAttribute('aWeight', new THREE.BufferAttribute(m.weights, 4, true)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); return g;
}
/** The same mesh for another crowd, with its own instance attributes. */
export function crowdOf(g, n) { const c = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(g.attributes)) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); c.setAttribute('aBody', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 < 2 ? 1 : 0)), 4)); return c; }
