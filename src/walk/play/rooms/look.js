// How a room is drawn: one material for everything solid (surfaces made in the shader by the pattern number of shape.js, pictures from two sheets), one for glass.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from '../../shade.js';
import { GLSL_MAT, MAT } from '../../mat/index.js';
import { paint, paintOwn, SHEET, OWN } from './pictures.js';

const VS = /* glsl */ `attribute vec4 aCol, aMat, aLit; varying vec3 vWpos, vN; varying vec2 vU; varying vec4 vC, vL; varying vec3 vM; flat varying int vP;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vWpos=w.xyz; vN=mat3(modelMatrix)*normal; vU=uv; vC=vec4(aCol.rgb*aCol.rgb,aCol.a); vM=aMat.xyz; vP=int(aMat.w*255.+.5); vL=vec4(aLit.xy*aLit.xy*4.,aLit.zw*aLit.zw); /*hill:level*/gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const COMMON = /* glsl */ `precision highp float; precision highp int; ${HEAD} varying vec3 vN; varying vec2 vU; varying vec4 vC, vL; varying vec3 vM; flat varying int vP; uniform sampler2D uPic, uOwn; uniform vec4 uRoom; // glow, how wet it is under the door, 1 under the open sky, -`;
const FS = OUT2 + COMMON + GLSL_MAT + /* glsl */ `
float lineAt(float x, float w, float px){ return 1.-smoothstep(w*.5-px*.5,w*.5+px,abs(x)); }
// tiles of size s with joints of j metres; returns how much joint, id = which tile, e = place in it from its middle
float tiles(vec2 p, vec2 s, float j, float off, vec2 aw, out vec2 id, out vec2 e){ vec2 q=p/s; q.x+=mod(floor(q.y),2.)*off; id=floor(q); e=(q-id-.5)*s; vec2 d=s*.5-abs(e); vec2 k=1.-smoothstep(vec2(j*.5)-aw*.5,vec2(j*.5)+aw,d); vec2 far=clamp(vec2(j)/max(aw,vec2(1e-5)),0.,1.); return max(k.x*far.x,k.y*far.y); }
void main(){
  vec3 V=normalize(uEyeW-vWpos), N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 q=rmAt(vWpos); if(hash2(gl_FragCoord.xy+17.)>=uRmS.y*1.001) discard;
  vec2 p=vU, aw=max(fwidth(p),vec2(1e-5)); vec3 c=vC.rgb; float par=vC.a, r=vM.x, m=vM.y, g=vM.z, ao=1., px=max(aw.x,aw.y), bump=1.; vec3 n=vec3(0.,0.,1.); vec2 id, e; int P=vP;
  // the frame of the uv on this face
  vec3 dx=dFdx(vWpos), dy=dFdy(vWpos); vec2 ux=dFdx(p), uy=dFdy(p); float det=ux.x*uy.y-uy.x*ux.y; vec3 T=abs(det)>1e-12?normalize((dx*uy.y-dy*ux.y)*sign(det)):vec3(1.,0.,0.); T=normalize(T-N*dot(N,T)+vec3(1e-5,0.,0.)); vec3 B=cross(N,T); if(abs(det)>1e-12&&dot(B,(dy*ux.x-dx*uy.x)*sign(det))<0.) B=-B;
  if(P==1||P==2){ vec4 t=P==1?texture2D(uPic,p):texture2D(uOwn,p); if(t.a<.5) discard; c*=t.rgb; if(g>0.) g*=.35+.65*dot(t.rgb,vec3(.3,.6,.1))/max(max(t.r,max(t.g,t.b)),.05); }
  else if(P==3){ float s=par>.32?.305:.6; float j=tiles(p,vec2(s),.004,0.,aw,id,e); vec4 h=m_hs4(id,3.); Surf t=stoneWall(p+h.xy*7.,5.,c,c,vec2(1.),0.,0.,.35,1.,0.,2.); c=t.c*(.93+.14*h.z*(.4+par)); r=mix(r*(.75+.5*m_vno(p*1.3,5.)),.85,j); c=mix(c,c*.45,j); n=vec3(t.n.xy*.12,1.); }
  else if(P==4){ float w=.095, k=p.x/w; vec4 h=m_hs4(vec2(floor(k),0.),4.); float L=1.6+h.x*1.2, y=p.y/L+h.y, i=floor(y); vec4 o=m_hs4(vec2(floor(k),i),5.); vec2 d=vec2((.5-abs(fract(k)-.5))*w,(.5-abs(fract(y)-.5))*L); Surf t=plain(vec2(p.x+o.x*5.,p.y+o.y*9.),14.,c,1.,1.); float j=max((1.-smoothstep(.0006,.0014+aw.x,d.x))*clamp(.003/aw.x,0.,1.),(1.-smoothstep(.0006,.0014+aw.y,d.y))*clamp(.003/aw.y,0.,1.)); c=t.c*(.78+.42*o.z); c=mix(c,c*vec3(1.08,.96,.86),o.w); c*=1.-.6*j; float wear=m_vno(p*vec2(.8,.6),7.); r=clamp(r*(.7+.6*wear)+j*.3,.1,1.); c*=.9+.18*wear; n=vec3(t.n.xy*.35,1.); }
  else if(P==5){ vec2 k=p*38.; vec4 h=m_hs4(floor(k),6.), h2=m_hs4(floor(k*.43+7.),7.); float a=step(length(fract(k)-.3-h.xy*.4),.14+.26*h.z)*step(.35,h.w), b=step(length(fract(k*.43)-.3-h2.xy*.4),.12+.24*h2.z)*step(.5,h2.w), f=clamp(1.3-px*30.,0.,1.); c*=mix(1.,.55+.75*h.x,a*f); c=mix(c,mix(vec3(.35,.12,.07),vec3(.05,.06,.06),step(.5,h2.x)),b*f*.7); r*=.6+.3*m_vno(p,8.); }
  else if(P==6){ const float S=.05; vec2 u=p/S, a=vec2(1.,1.732), i1=floor(u/a), f1=u-(i1+.5)*a, i2=floor((u-a*.5)/a), f2=u-a*.5-(i2+.5)*a; bool one=dot(f1,f1)<dot(f2,f2); vec2 f=one?f1:f2, hid=one?i1:i2+.5; f=abs(f); float d=.5-max(f.x,dot(f,vec2(.5,.866))), pw=px/S; float j=(1.-smoothstep(.03,.05+pw,d))*clamp(.12/pw,0.,1.); vec2 z=floor(hid*2.+.5); float fl=step(mod(z.x,8.)+mod(z.y,4.),.5); fl*=clamp(1.4-pw,0.,1.); c=mix(c*(.92+.12*m_hsh(z,9.)),vec3(.03,.03,.035),fl*step(.05,par)); r=mix(r*(.7+.5*m_vno(p*1.7,8.)),.9,j); c=mix(c,c*.42,j); n.xy=vec2(0.); }
  else if(P==7){ vec2 s=vec2(.152,.076); float j=tiles(p,s,.003,.5,aw,id,e); vec4 h=m_hs4(id,11.); vec2 d=s*.5-abs(e); n=vec3((h.xy-.5)*.05-sign(e)*vec2(1.-smoothstep(.0,.006+aw.x,d.x),1.-smoothstep(.0,.006+aw.y,d.y))*-.35*clamp(.006/px,0.,1.),1.); c*=.93+.1*h.z; c=mix(c,vec3(.33,.32,.29),j*.8); r=mix(r,.9,j); }
  else if(P==8){ Surf t=brickWall(p,0.,c,c*.75,c*1.25,vec3(.34,.31,.27),0.,.25,30.,7.); c=t.c; r=t.r; n=t.n; }
  else if(P==9){ Surf t=paintBrick(p,0.,c,vec3(.24,.10,.07),0.,.6,.1,30.,9.); c=t.c; r=t.r; n=t.n; }
  else if(P==10||P==0){ if(P==10||g<.01){ float w=m_vno(p*vec2(.9,.7),12.)*.6+m_vno(p*vec2(3.1,2.3),13.)*.4; c*=.94+.10*w; if(P==10){ Surf t=plain(p,4.,c,.6,1.); c=t.c; n=vec3(t.n.xy*.5,1.); r=max(r,.55); c*=1.-.16*smoothstep(1.1,.1,p.y)*m_vno(p*vec2(2.,5.),14.); } } }
  else if(P==11){ float j=tiles(p,vec2(.61),.022,0.,aw,id,e); vec4 h=m_hs4(id,15.); vec2 d=vec2(.305)-abs(e); float edge=1.-smoothstep(.011,.022+px,min(d.x,d.y)), hole=smoothstep(.62,.7,m_vno(p*vec2(120.,90.)+h.xy*40.,16.))*clamp(1.4-px*160.,0.,1.); c*=.92+.1*h.z; if(h.w>.955) c=mix(c,vec3(.45,.33,.16),smoothstep(.17,.05,length(e-(h.xy-.5)*.3)+.05*m_vno(p*20.,17.))*.6); c*=1.-.35*hole*(1.-j); c=mix(c,vec3(.8,.79,.74),j); c*=1.-.35*edge*(1.-j); r=mix(.95,.45,j); }
  else if(P==12){ vec2 s=vec2(.61), u=p/s; id=floor(u); e=fract(u)-.5; vec2 f=abs(e); float d=max(f.x,f.y), o=length(e), k=clamp(1.5-px*18.,0.,1.); float h1=smoothstep(.49,.46,d)-smoothstep(.43,.40,d)*.8; float ring=sin(o*52.)*smoothstep(.36,.3,o); vec2 dir=e/max(o,.01); n=vec3((-sign(e)*step(vec2(d-.001),f)*(smoothstep(.5,.47,d)-smoothstep(.45,.41,d))*.8+dir*cos(o*52.)*smoothstep(.36,.3,o)*.55)*k,1.); c*=1.-.25*(1.-h1)*step(.44,d)*k; c*=.97+.05*ring*k; r=.42; }
  else if(P==13){ Surf t=plain(p,14.,c,1.,1.); c=t.c; n=vec3(t.n.xy*.4,1.); r=clamp(r*(.8+.4*t.r),.06,1.); }
  else if(P==14){ float b=m_vno(vec2(p.x*3.,p.y*420.),18.)*.5+m_vno(vec2(p.x*9.,p.y*900.),19.)*.5, f=clamp(1.2-px*300.,0.,1.); c*=mix(1.,.86+.28*b,f); r=clamp(r+(b-.5)*.18*f+.12*smoothstep(.55,.8,m_vno(p*4.3,20.)),.08,1.); }
  else if(P==15){ float a=m_vno(p*90.,21.)*.6+m_vno(p*210.,22.)*.4; c*=.86+.2*a; n=vec3(vec2(m_vno(p*90.+.3,21.)-a,m_vno(p*90.+vec2(0.,.3),21.)-a)*.5*clamp(1.3-px*90.,0.,1.),1.); float s=abs(fract(p.x/.16)-.5)*.16; if(par>.4){ c*=1.-.35*(1.-smoothstep(.001,.006+aw.x,s)); n.x+=sign(fract(p.x/.16)-.5)*.35*smoothstep(.02,.0,s); } }
  else if(P==16){ Surf t=stoneWall(p,6.,c,c,vec2(1.),0.,.05,.7,1.,.12,5.); c=t.c; n=vec3(t.n.xy*.3,1.); float w=m_vno(p*.7,23.); r=clamp(r*(.6+.8*w),.12,.9); }
  else if(P==17){ float a=m_vno(p*240.,24.)*.5+m_vno(p*vec2(37.,51.),25.)*.3+m_vno(p*2.3,26.)*.2; c*=.62+.72*a; r=1.; }
  else if(P==18){ float a=m_rag(p*1.7+m_vno(p*2.1,27.)*1.4,28.), v=smoothstep(.10,.0,abs(a-.5))*.7+smoothstep(.03,.0,abs(m_rag(p*3.1+4.,29.)-.52))*.5; bool dark=dot(c,vec3(.33))<.12; c=mix(c*(.9+.2*a),dark?vec3(.35):c*vec3(.52,.53,.56),v*(dark?.35:.4)); r*=.7+.4*a; }
  else if(P==20){ vec2 u=p/.0254, f=fract(u)-.5; float o=(1.-smoothstep(.09,.13+px*40.,length(f)))*clamp(1.25-px*70.,0.,1.); c=mix(c*(.95+.08*m_vno(p*3.,30.)),c*.25,o); }
  else if(P==21){ float y=p.y/.1, f=fract(y), d=min(f,1.-f)*.1; float j=1.-smoothstep(.004,.008+aw.y,d); c*=1.-.62*j*clamp(.01/aw.y,0.,1.); c*=.93+.1*m_vno(vec2(floor(y)*3.,p.x*.7),31.); }
  else if(P==22){ r=.02; m=1.; c=vec3(.86,.9,.9)*(1.-.12*smoothstep(.55,.8,m_vno(p*3.,32.))); }
  else if(P==23){ float a=m_rag(p*46.,33.), b=m_vno(p*17.,34.); c*=mix(1.,.55+.9*a,.25+par); c*=.85+.3*b; r=clamp(r*(.8+.4*a),.2,1.); n=vec3(vec2(m_rag(p*46.+vec2(.4,0.),33.)-a,m_rag(p*46.+vec2(0.,.4),33.)-a)*1.4*clamp(1.2-px*40.,0.,1.),1.); }
  else if(P==24){ float w=sin(p.y*2600.)*sin(p.x*2600.)*clamp(1.-px*1500.,0.,1.), f=m_vno(vec2(p.x*13.+par*30.,p.y*1.3),35.); c*=.82+.30*f+.12*w; n=vec3((m_vno(vec2(p.x*13.+par*30.+.25,p.y*1.3),35.)-f)*1.5,0.,1.); r=.92; if(par>.86) c*=.55+.45*step(.5,fract(p.y/.045)); }
  else if(P==25){ float w=.026+.018*par, k=p.x/w, i=floor(k); vec4 h=m_hs4(vec2(i,floor(p.y*3.)),36.); float f=fract(k), top=.82+.16*h.w; vec3 b=h.x<.16?vec3(.62,.56,.42):h.x<.3?vec3(.03,.035,.05):h.x<.44?vec3(.30,.04,.03):h.x<.56?vec3(.03,.09,.22):h.x<.66?vec3(.04,.17,.09):h.x<.76?vec3(.55,.26,.05):h.x<.88?vec3(.68,.66,.6):vec3(.2,.13,.09); c=b*(.8+.3*h.y); float fw=aw.x/w; float j=(1.-smoothstep(.02,.1+fw,min(f,1.-f)))*clamp(1.4-fw,0.,1.); c*=1.-.6*j; r=.4+.4*h.z; }
  else if(P==28){ float y=fract(p.x/.018), k=clamp(1.3-aw.x/.012,0.,1.); c*=1.-.45*k*step(.5,y); c*=.8+.35*m_vno(p*9.,37.); r=.9; }
  else if(P==29){ vec2 s=vec2(.203,.102); float j=tiles(p,s,.008,.5,aw,id,e); vec4 h=m_hs4(id,38.); c*=.76+.45*h.x; c*=.85+.25*m_vno(p*31.,39.); r=mix(r*(.7+.5*m_vno(p*1.4,40.)),.9,j); c=mix(c,vec3(.11,.10,.09),j); }
  else if(P==30){ float j=tiles(p,vec2(.305),.0025,0.,aw,id,e); vec4 h=m_hs4(id,41.); float o=mod(id.x+id.y,2.), f=clamp(1.5-px/.2,0.,1.); vec3 d=mix(c*.72,vec3(.028,.03,.032),par); c=mix(mix(c,d,.5),mix(c,d,o),f)*(.92+.14*h.x); c*=.93+.1*m_rag(p*vec2(9.,7.)+h.yz*9.,42.); r=clamp(r*(.6+.9*m_vno(p*vec2(.9,1.2),43.)),.12,.9); c*=1.-.4*j; }
  else if(P==32){ c*=.86+.2*m_vno(p*330.,44.); r=1.; }
  bool floorish=N.z>.9&&q.z<.03; if(floorish){ float wk=uRoom.y*smoothstep(3.4,.7,length(q.xy-vec2(uRmS.z,uRmP.x>90.?0.:.76)))*smoothstep(.35,.62,m_vno(q.xy*2.7,51.)*.6+m_vno(q.xy*9.,52.)*.4); r=mix(r,.07,wk); c*=1.-.3*wk; n=normalize(mix(n,vec3(0.,0.,1.),wk*.8)); c*=.93+.09*m_vno(q.xy*1.1,53.); }
  n=normalize(n); N=normalize(T*n.x+B*n.y+N*n.z); float nv=max(dot(N,V),1e-3); vec2 ab=envAB(nv,r); float open=.35+.65*vL.w; ao*=open;
  vec3 E=uRmC*vL.x+uRmA*vL.y+uRmD*vL.z, f0=mix(vec3(.04),c,m), dif=c*(1.-m); bool air=uRoom.z>0.; if(air) E+=volE0(vWpos,N)*uRoom.z*(.4+.6*vL.w); float so=clamp(vL.w*1.25,0.,1.); vec3 R=reflect(-V,N), spec=(air?envL0(vWpos,R,r)*uRoom.z:rmEnv(vWpos,R,r))*(f0*ab.x+ab.y)*mix(so,1.,.35); float nl=dot(N,uSunV); vec3 dir=vec3(0.);
  if(nl>0.){ float s=air?(uRoom.z>.9?sunVis0(vWpos,N):0.):rmSun(q,vWpos); if(s>0.) dir=uSunE*nl*s*(dif*.31831+(f0*ab.x+ab.y)*.05); }
  vec3 ind=dif*E*.31831+spec, o=ind+dir+c*g*uRoom.x;
  gl_FragColor=vec4(min(o,vec3(4e3)),clamp(dot(ind,vec3(.3,.6,.1))/max(dot(o,vec3(.3,.6,.1)),1e-4),0.,1.));
  #ifdef TWO
    gB=vec4(octN(N),r,mix(.04,1.,m)*ab.x+ab.y);
  #endif
}`;
// Glass: what it mirrors lies over what one sees through it. A pane of the front mirrors the street to those outside and the room to those inside.
const GS = OUT2 + COMMON + /* glsl */ `
void main(){ if(hash2(gl_FragCoord.xy+17.)>=uRmS.y*1.001) discard; vec3 V=normalize(uEyeW-vWpos), N=normalize(vN); if(dot(N,V)<0.) N=-N; vec3 q=rmAt(vWpos); bool front=vP==9; float nv=max(dot(N,V),.02), F=.04+.96*pow(1.-nv,5.); F=2.*F/(1.+F); vec3 R=reflect(-V,N), c; float dirt=front?.012+.02*vno(q.xz*vec2(2.1,1.4)):.0;
  if(uRoom.z>0.) c=envL0(vWpos,R,.03); else if(front&&rmDir(N).y<0.){ c=envL0(vWpos,R,.03); vec3 H=normalize(V+uSunV); c+=uSunE*sunVis0(vWpos+N*.3,N)*pow(max(dot(N,H),0.),1800.)*120.*(1.-uVeil); } else c=rmEnv(vWpos,R,.03);
  vec3 E=uRmC*vL.x+uRmA*vL.y+uRmD*vL.z; float a=clamp(F+vC.a*(1.-nv*.5)+dirt,0.,.96); gl_FragColor=vec4(c*F+vC.rgb*E*.31831*(vC.a+dirt),a); }`;

/** Pictures, materials and meshes of the room that is shown. Only one exists at a time; the sheet of goods is painted once, a few pictures a frame. */
export function createLook({ low }) {
  const S = low ? 1024 : SHEET, canvas = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; }, tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = low ? 2 : 6; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  let sheet = null, own = null, at = 0, done = false; const grey = new THREE.DataTexture(new Uint8Array([150, 145, 135, 255]), 1, 1); grey.colorSpace = THREE.SRGBColorSpace; grey.needsUpdate = true;
  const uRoom = { value: new THREE.Vector4(1, 0, 0, 0) }, uPic = { value: grey }, uOwn = { value: grey }, U = { ...W, ...MAT, uRoom, uPic, uOwn }, defines = low ? { OUT2_OFF: 1 } : {};
  const solid = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, side: THREE.DoubleSide, defines: { ...defines } }), glass = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: GS, uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: false, defines: { OUT2_OFF: 1 }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const geo = (a) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(a.col, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(a.mat, 4, true)); g.setAttribute('aLit', new THREE.BufferAttribute(a.lit, 4, true)); g.setIndex(new THREE.BufferAttribute(a.idx, 1)); g.computeBoundingSphere(); return g; };
  return {
    U, solid, glass, get ready() { return done; },
    /** Paints on for at most `ms` milliseconds. */
    work(ms = 3) { if (done) return true; if (!sheet) { sheet = canvas(S); sheet.g = sheet.getContext('2d'); } const t = performance.now(); let more = true; while (more && performance.now() - t < ms) more = paint(sheet.g, at++, S); if (!more) { done = true; uPic.value = tex(sheet); } return done; },
    /** The sheet of this one shop: name, menu, prices, hours. */
    paper(o) { const s = low ? 512 : OWN, c = canvas(s); paintOwn(c.getContext('2d'), o, s); return tex(c); }, own(t) { own?.dispose(); uOwn.value = own = t; },
    mesh(a, m = solid) { const g = geo(a), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = false; if (m === glass) o.renderOrder = 6; return o; },
    dispose() { own?.dispose(); if (uPic.value !== grey) uPic.value.dispose(); solid.dispose(); glass.dispose(); own = sheet = null; done = false; at = 0; uPic.value = uOwn.value = grey; },
  };
}
