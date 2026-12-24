// The ground around the player: loads chunks from the worker, draws them, and answers "how high is it here, what blocks me".
import * as THREE from 'three';
import { MAT, GLSL_MAT } from './mat/index.js';
import { CS, chunkAt, chunkOrigin, tileAt } from './tile.js';
import { GN, H, KERB } from './build.js';
import { shade } from './shade.js';
import { TEX } from './surface.js';
import { cutVersion, lost, folded, setCut } from './gfx/cut.js';
import { lines } from '../live/structure.js';
import { createWork } from './work.js';

const n1 = GN + 1;
let glyphT = null; function glyphs() { // marks on the asphalt: bicycles, arrows, words
  if (glyphT) return glyphT; const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), at = (i, f) => { g.save(); g.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); f(); g.restore(); }; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  at(0, () => { g.lineWidth = 11; for (const x of [-58, 58]) { g.beginPath(); g.arc(x, 36, 44, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-58, 36); g.lineTo(-26, -34); g.lineTo(40, -34); g.lineTo(2, 36); g.lineTo(-58, 36); g.moveTo(2, 36); g.lineTo(-32, -50); g.moveTo(-50, -52); g.lineTo(-16, -52); g.moveTo(58, 36); g.lineTo(34, -62); g.lineTo(58, -70); g.stroke(); });
  const stem = () => { g.fillRect(-13, -30, 26, 150); }; at(1, () => { stem(); g.beginPath(); g.moveTo(0, -122); g.lineTo(62, -20); g.lineTo(-62, -20); g.fill(); });
  for (const s of [-1, 1]) at(s < 0 ? 2 : 3, () => { g.scale(s, 1); g.lineWidth = 30; g.beginPath(); g.moveTo(-38, 116); g.lineTo(-38, 0); g.quadraticCurveTo(-38, -50, 14, -50); g.stroke(); g.beginPath(); g.moveTo(104, -50); g.lineTo(8, 14); g.lineTo(8, -114); g.fill(); });
  g.textAlign = 'center'; g.textBaseline = 'middle'; ['BUS', 'ONLY', 'STOP'].forEach((w, i) => at(4 + i, () => { g.font = '800 200px "Arial Narrow", Arial, sans-serif'; const m = g.measureText(w).width; g.scale(236 / m, 1.55); g.fillText(w, 0, 10); }));
  glyphT = new THREE.CanvasTexture(c); glyphT.anisotropy = 8; return glyphT;
}
export function createStreets({ quality, base }) {
  const low = quality === 'low', group = new THREE.Group(), chunks = new Map(), tiles = new Map(), pending = new Map(), on = { add: [], drop: [] }; let nextId = 1, R = low ? 210 : 330, homeTiles = new Set();
  const workers = Array.from({ length: low ? 1 : 2 }, () => createWork(() => new Worker(new URL('./streets.worker.js', import.meta.url), { type: 'module' })));
  workers.forEach((w, i) => { w.postMessage({ base, surfaces: i === 0 }); w.onmessage = ({ data: m }) => { if (m.surfaces) { surf.image.data.set(m.surfaces); surf.needsUpdate = true; return; } const p = pending.get(m.id); pending.delete(m.id); if (!p) return; if (m.error) { console.warn('walk', m.error); setTimeout(() => (p.fail || (() => {}))(), 1500); return; } if (m.chunk) ready.push(m.chunk); else p.done(m.graph); }; });
  const ready = [], surf = new THREE.DataArrayTexture(new Uint8Array(TEX * TEX * 16).fill(128), TEX, TEX, 4); surf.wrapS = surf.wrapT = THREE.RepeatWrapping; surf.generateMipmaps = true; surf.minFilter = THREE.LinearMipmapLinearFilter; surf.magFilter = THREE.LinearFilter; surf.anisotropy = low ? 4 : 8; surf.needsUpdate = true;

  // ---------------------------------------------------------------- materials
  const G = { uSurf: { value: surf }, uTurf: { value: new THREE.Vector4(0, 0, 0, 1) } /* where blades of grass stand: around x, y; on; how far */, uWinter: { value: 0 }, ...MAT };
  // Each block has materials of its own (the program is shared): three.js does not send new values between two things of the same material.
  const pool = [], own = () => ({ uMap: { value: null }, uSide: { value: null }, uOrg: { value: new THREE.Vector4() } }), makeGround = (mine) => { const ground = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  ground.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, mine);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; attribute vec2 loc; varying float vKind; varying vec2 vP, vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=kind; vP=position.xy; vL=loc;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${GLSL_MAT}
      uniform sampler2DArray uSurf; uniform sampler2D uMap, uSide; uniform vec4 uOrg; uniform float uWinter; uniform vec4 uTurf; varying float vKind; varying vec2 vP, vL; vec3 gN; float gR, gM=0., gD=0.;
      float cells(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+vec2(hash2(i+g),hash2(i+g+37.))-f; float d=length(r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }
      float gline(float d,float w,float px){ return clamp((w-abs(d))/max(px,1e-4)+.5,0.,1.)*min(1.,2.*w/max(px,1e-4)); }
      vec4 surfAt(vec2 p, float k){ return texture(uSurf,vec3(p,k)); }
      // the scanned tiles once they are there, packed like the drawn ones: slope x, y, shade around .5, roughness
      vec4 tileAt(vec2 P, float layer, float T, vec4 old){ if(uMatK.x<.5) return old; vec4 a,n; m_smp(P/T,dFdx(P)/T,dFdy(P)/T,layer,a,n); return vec4(n.xy*.5+.502,a.g*.5,n.z); }`)
      .replace('#include <map_fragment>', `
      { // blended by hand: the card's own blending of half floats goes in steps of half a centimetre, which showed as stripes in the concrete
        vec2 P=vP+uOrg.xy, uvM=(vP/${H.toFixed(6)}+.5)/${n1.toFixed(1)}, mg=vP/${H.toFixed(6)}, mf; ivec2 mi=clamp(ivec2(floor(mg)),ivec2(0),ivec2(${GN - 1})); mf=clamp(mg-vec2(mi),0.,1.); vec4 m=mix(mix(texelFetch(uMap,mi,0),texelFetch(uMap,mi+ivec2(1,0),0),mf.x),mix(texelFetch(uMap,mi+ivec2(0,1),0),texelFetch(uMap,mi+1,0),mf.x),mf.y), sd=texture2D(uSide,uvM); float kd=m.r, pd=m.g, gr=max(0.,m.b), sa=max(0.,-m.b), pz=max(0.,m.a), tr=max(0.,-m.a), wear=clamp((9.6-sd.g*10.2)/5.,0.,1.), lanes=1.; { vec2 tq=uvM*97.-.5, f=fract(tq); ivec2 q=clamp(ivec2(floor(tq)),ivec2(0),ivec2(95)); lanes=1.-smoothstep(.1,.7,mix(mix(texelFetch(uSide,q,0).b,texelFetch(uSide,q+ivec2(1,0),0).b,f.x),mix(texelFetch(uSide,q+ivec2(0,1),0).b,texelFetch(uSide,q+ivec2(1,1),0).b,f.x),f.y)); }
        float dist=distance(vWpos,uEyeW), nr=1.-smoothstep(18.,60.,dist), px=max(length(dFdx(vP)),length(dFdy(vP))), th=texelFetch(uSide,clamp(ivec2(floor(uvM*97.)),ivec2(0),ivec2(96)),0).r*(255./256.)*3.14159265; vec2 dir=vec2(cos(th),sin(th)), nd=vec2(-dir.y,dir.x), Q=vec2(dot(P,dir),dot(P,nd));
        float b1=vno(P*.09), b2=vno(P*.63+7.), b3=vno(P*2.7+3.); vec3 c; vec4 t; gR=.9; vec2 tilt=vec2(0.);
        if(vKind<.5){ // roadway: grey old asphalt or black new one, seams along the lanes, patches and utility cuts square to the street
          t=surfAt(P*1.15,0.); t.rg=mix(vec2(.502),t.rg,.62); if(uMatK.x>.5) t=mix(tileAt(P,9.,2.,t),tileAt(P*.93+.4,10.,2.,t),smoothstep(.35,.7,wear+(b2-.5)*.3)); vec4 t2=surfAt(P*.137+.37,0.); float v=t.b*.6+t2.b*.4, D=-kd; vec3 fresh=vec3(.040,.040,.043), old=vec3(.118,.115,.110); c=mix(fresh,old,clamp(.30+.62*wear+(b1-.5)*.35,0.,1.))*(.62+.76*v);
          float lane=D-1.15-2.3, trk=abs(abs(fract(lane/3.2)-.5)*3.2-.78); c*=1.+.10*(1.-smoothstep(.10,.42,trk))*lanes*smoothstep(2.4,3.2,D)-.13*lanes*(1.-smoothstep(.15,.5,abs(fract(lane/3.2)-.5)*3.2))*smoothstep(2.4,3.4,D)*(.5+b2); // polished wheel tracks, oil between them
          float seam=gline(fract(D/3.3+.03)*3.3-1.65+(vno(vec2(Q.x*.7,D*.3))-.5)*.05,.010,px); c=mix(c,vec3(.016),seam*lanes*(.35+.6*wear)*step(1.,D));
          vec2 pc=vec2(floor(Q.x/11.7),floor(D/3.3)); float ph=hash2(pc+13.), ph2=hash2(pc+57.); vec2 ps=vec2(1.6+4.4*ph2,mix(.8,2.7,hash2(pc+31.))), pq=vec2((fract(Q.x/11.7)-.5)*11.7+(ph2-.5)*3.,(fract(D/3.3)-.5)*3.3); float pe=max(abs(pq.x)-ps.x*.5,abs(pq.y)-ps.y*.5)+(b3-.5)*.05; float has=step(1.-(.08+.34*wear),ph)*step(.4,D)*step(.5,lanes);
          float in1=clamp(.5-pe/max(px,.01),0.,1.)*has; c=mix(c,(ph2>.5?fresh*1.05:old*1.08)*(.68+.62*v),in1*.85); c=mix(c,vec3(.017),gline(pe,.028,px)*has*.85);
          vec2 wv=vec2(vno(P*1.1+17.),vno(P*1.1+53.))-.5+(vec2(vno(P*4.7),vno(P*4.7+9.))-.5)*.28; float tc=floor(Q.x/6.3), tx=(fract(Q.x/6.3)-.5)*6.3+(hash2(vec2(tc,3.))-.5)*3.6+wv.x*.75, lc=floor(D/3.3), ly=(fract(D/3.3)-.5)*3.3+(hash2(vec2(lc,floor(Q.x/19.)))-.5)*1.5+wv.y*.6;
          float ck1=gline(tx,.0045+.004*b3,px)*step(.93-.62*wear,hash2(vec2(tc,floor(D/9.)+5.)))*smoothstep(.35,.5,vno(vec2(tc*7.3,D*.31))), ck2=gline(ly,.0045+.004*b3,px)*step(.97-.55*wear,hash2(vec2(floor(Q.x/19.),lc+8.)))*smoothstep(.42,.56,vno(vec2(Q.x*.23,lc*5.1))); c=mix(c,vec3(.017),max(ck1,ck2)*.82*lanes*step(.5,D)); float am=smoothstep(.72,1.,wear+.12*b1)*smoothstep(.64,.80,vno(P*.31+71.))*nr; if(am>.01&&px<.03){ float ce=cells(P*vec2(8.3,7.1)+(vec2(vno(P*6.),vno(P*6.+31.))-.5)*.9)*.13; c*=1.-.38*am*(1.-smoothstep(.0015,.0045+px,ce))*(1.-smoothstep(.006,.03,px)); }
          float gut=smoothstep(.55,.05,D+(b3-.5)*.12); c=mix(c,vec3(.115,.108,.096)*(.45+.75*b3),gut*.7); c*=1.-.35*smoothstep(.09,.0,D); gR=mix(t.a,.84,.4)-.06*(1.-wear); }
        else if(vKind<1.5){ // kerbstones: steel-faced concrete on the busy streets, else granite
          t=surfAt(vL*vec2(1.3,2.2)+.3,1.); float gran=step(.52,hash2(floor(Q.yy/60.)+3.)), len=mix(3.05,1.9,gran), sm=abs(fract(vL.x/len)-.5)*len-len*.5, face=smoothstep(.145,.125,vL.y); c=mix(vec3(.215,.210,.199),vec3(.255,.250,.243)*(.82+.3*hash2(floor(vL.xx/len))),gran)*(.62+.68*t.b)*(.84+.24*b2); c=mix(c,vec3(.10,.085,.075)*(.6+.8*vno(vL*vec2(1.7,9.))),(1.-gran)*face*.78); gM=(1.-gran)*face*.45; c=mix(c,vec3(.045),gline(sm,.0055,px)); float sc=smoothstep(.60,.78,vno(vL*vec2(2.1,11.)+9.)); c*=1.-.4*sc*face; c*=mix(.52,1.,smoothstep(-.01,.10,vL.y)); gR=mix(.72,.55,(1.-gran)*face); }
        else if(vKind>2.5&&vKind<3.5){ t=surfAt(vec2(P.x+P.y,vWpos.z)*.4,3.); c=vec3(.2,.19,.17)*(.4+t.b)*mix(.5,1.,smoothstep(-2.2,-.6,vWpos.z)); }
        else if(vKind>5.5&&vKind<6.5){ // subway gratings: steel bars over the dark
          t=vec4(.5,.5,.5,.5); vec2 g=vL; vec3 vd=normalize(uEyeW-vWpos); float pb=.0302, fw=px/pb, bar=smoothstep(.30-fw,.30+fw,abs(fract(g.x/pb)-.5)*1.), rod=gline(fract(g.y/.102)*.102-.051,.004,px), fr=gline(fract(g.y/1.52)*1.52-.76,.030,px); fr=max(fr,gline(fract(g.x/3.05)*3.05-1.525,.030,px)); float m1=mix(max(1.-bar,rod*.8),.46,smoothstep(.6,1.6,fw)); m1=max(m1,fr); vec3 hole=vec3(.012)*(.4+vd.z); c=mix(hole,vec3(.19,.18,.17)*(.7+.5*b3),m1); gM=.6*m1; gR=mix(.95,.42,m1); }
        else if(vKind>4.5&&vKind<5.5){ t=surfAt(vL,1.); vec2 q=(fract(vL/.0605)-.5)*.0605; float dq=length(q), dome=1.-smoothstep(.0105,.0135,dq), k=1.-smoothstep(.006,.022,px); vec3 base=mix(vec3(.30,.055,.040),vec3(.52,.36,.05),step(.72,hash2(floor(Q/23.)))); c=base*(.72+.4*t.b)*(1.+.22*dome*k)*(1.-.30*k*(smoothstep(.013,.015,dq)-smoothstep(.015,.021,dq))); tilt=(dq>.004&&dq<.0135)?(dir*q.x+nd*q.y)/.0135*.75*k:vec2(0.); gR=.62; }
        else { // sidewalks: concrete flags five feet square, laid out from each street's own kerb; some new, some stained, some cracked
          t=surfAt(P*.5,1.); vec4 t2=surfAt(P*.11+.2,1.); float ramp=step(3.5,vKind)*step(vKind,4.5), deep=kd<13.8?kd-.16:Q.y, row=deep/1.524; vec2 F=vec2(Q.x/1.524,row), fi=floor(F), ff=fract(F); float fh=hash2(fi+3.), fh2=hash2(fi+71.), je=min(min(ff.x,1.-ff.x),min(ff.y,1.-ff.y))*1.524;
          float age=smoothstep(.35,.75,vno(P*.021+11.)); c=mix(vec3(.262,.252,.234),vec3(.176,.170,.159),clamp(age*.75+(fh-.5)*.42+(fh2>.94?-.6:0.),0.,1.))*(.60+.56*t.b+.24*t2.b)*(.88+.22*b1); tilt=(vec2(hash2(fi+5.),hash2(fi+8.))-.5)*.022;
          float jo=gline(je,.0048,px); if(ramp>.5) jo=0.; c*=1.-.66*jo; float edge=(1.-smoothstep(.0,.075,je-.006)); c*=1.+.05*edge*nr; // tooled margin
          float ca=fh2*3.14159, cd=dot(ff-.5,vec2(cos(ca),sin(ca)))*1.524+(fh-.5)*.5+(vno(P*2.3)-.5)*.34+(vno(P*9.)-.5)*.05; c=mix(c,vec3(.055),gline(cd,.0032,px)*step(.915,hash2(fi+23.))*nr*.85);
          if(uMatK.x>.5&&ramp<.5){ float dk=smoothstep(.60,.66,vno(P*.013+31.)); Surf su=sidewalk(vec2(Q.x,deep),7.,8.,dk*.8,1.); c=su.c*(.92+.16*b1)*(fh2>.955?.72:1.); t=vec4((dir*su.n.x+nd*su.n.y)*.5+.502,.5,su.r); c=mix(c,vec3(.045),gline(cd,.0026,px)*step(.93,hash2(fi+23.))*nr*.8); }
          vec2 gc=floor(P*2.6), go=vec2(hash2(gc),hash2(gc+9.))-.5; float gum=smoothstep(.075,.055,length(fract(P*2.6)-.5-go*.7))*step(.70+.2*b1,hash2(gc+4.)); c*=1.-.42*gum*(1.-uMatK.x)*(1.-smoothstep(.02,.12,px)); float st=smoothstep(.62,.85,vno(P*.9+60.)*.6+b3*.25); c*=1.-.20*st;
          c*=mix(.84,1.,smoothstep(.0,.9,kd)); gR=uMatK.x>.5&&ramp<.5?t.a:.66+.24*t.a; vec4 gT=t;
          float wp=smoothstep(.42,.58,pz+(b3-.5)*.05); if(wp>0.&&ramp<.5){ vec2 pv=Q/vec2(.61,.305); pv.x+=.5*mod(floor(pv.y),2.); vec2 pi=floor(pv), pf=fract(pv); float pj=min(min(pf.x,1.-pf.x)*.61,min(pf.y,1.-pf.y)*.305); vec3 cp=mix(vec3(.150,.146,.142),vec3(.215,.208,.199),hash2(pi+2.))*(.62+.5*t.b)*(.86+.25*b2); cp*=1.-.6*gline(pj,.0035,px); c=mix(c,cp,wp); gR=mix(gR,.70,wp); tilt*=1.-wp; }
          float wt=smoothstep(.42,.58,tr+(b3-.5)*.08); if(wt>0.){ vec4 u=surfAt(P*.5,0.); c=mix(c,vec3(.11,.108,.105)*(.45+1.1*u.b),wt); gT=mix(gT,u,wt); gR=mix(gR,.88,wt); }
          float wg=smoothstep(.42,.6,gr+(b3-.5)*.35)*smoothstep(-.12,.14,pd+(b3-.5)*.25)*smoothstep(.5,.75,kd); if(wg>0.){ vec4 u=surfAt(P*.9,2.), u2=surfAt(P*.23,2.); float lv=u.b*.7+u2.b*.4; vec3 fresh=mix(vec3(.055,.095,.022),vec3(.10,.145,.035),b2), dry=mix(vec3(.17,.15,.075),vec3(.12,.125,.05),b2), soil=vec3(.085,.062,.043); vec3 cg=mix(fresh,dry,uWinter*(.45+.5*b1)); cg=mix(cg,soil,smoothstep(.62,.85,vno(P*.4+20.))*.7); c=mix(c,cg*(.35+1.35*lv)*mix(1.,.5,uTurf.z*(1.-smoothstep(uTurf.w*.45,uTurf.w*.95,distance(vWpos.xy,uTurf.xy)))*smoothstep(.0,.35,pd)*(1.-uSnow)),wg); gT=mix(gT,u,wg); gR=mix(gR,1.,wg); tilt*=1.-wg; gD=wg; }
          float pw=smoothstep(.12,-.1,pd)*smoothstep(.4,.6,gr); if(pw>0.){ vec4 u=surfAt(P*.5,0.); c=mix(c,vec3(.17,.165,.155)*(.5+u.b),pw); gT=mix(gT,u,pw); gR=mix(gR,.88,pw); }
          float ws=smoothstep(.4,.6,sa); if(ws>0.){ c=mix(c,vec3(.56,.46,.32)*(.6+.8*t.b),ws); gR=mix(gR,.95,ws); gD=max(gD,ws); }
          t=gT; }
        if(vKind>6.5){ float w=gline(fract((vL.x+vL.y)/3.4)*3.4-1.7,.22,px); vec4 u=surfAt(P*.5,0.); c=mix(vec3(.075,.074,.074)*(.6+.8*u.b),vec3(.60,.60,.57)*(.72+.4*u.b),w*smoothstep(.2,.5,vno(P*1.3)*.5+vno(P*7.)*.3+u.b*.45)); gR=.8; t=u; }
        // weather
        float pud=uWet*smoothstep(.46,.62,vno(P*.31+80.)+(vKind<.5?smoothstep(-1.6,-.1,kd)*.22:-.05))*step(.0,uWet-.2); float film=smoothstep(.0,.65,uWet)*(1.-gD); c*=mix(1.,.46,film); gR=mix(gR,mix(vKind<.5?.17:.24,.03,pud)+.05*b3,film); vec2 rip=vec2(0.); if(uRain>.05&&px<.02){ for(int i=0;i<2;i++){ vec2 rp=P*(2.3+float(i)*1.1)+float(i)*7.3, ri=floor(rp); float rt=uTime*1.25+hash2(ri+13.)*9., rf=fract(rt); vec2 ro=vec2(hash2(ri+floor(rt)*3.1),hash2(ri+floor(rt)*5.7+4.))-.5, rd=fract(rp)-.5-ro*.5; float rl=length(rd)+1e-4, rw=rl-rf*.42; rip+=rd/rl*sin(rw*70.)*smoothstep(.07,.0,abs(rw))*(1.-rf)*step(hash2(ri+floor(rt)),.75*uRain); } rip*=film*(.2+.8*pud)*.2*(1.-px*50.); }
        float sn=uSnow*(vKind<.5?smoothstep(.5,.75,vno(P*.5)*.6+vno(P*4.)*.3+smoothstep(-2.4,-.3,kd)*.45-.1):smoothstep(.25,.45,vno(P*1.7)*.5+vno(P*.23)*.5+gr*.5)); c=mix(c,vec3(.78,.81,.86)*(.86+.2*b3),sn); gR=mix(gR,.8,sn);
        gN=normalize(vec3(((t.rg*255.-128.)/127.*mix(.35,1.,nr)+tilt)*(1.-pud)*(1.-film*.55)*(1.-sn*.6)+rip,1.)); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', 'if(vKind<.5||vKind>1.5&&vKind<2.5||vKind>4.5) normal=normalize((viewMatrix*vec4(gN,0.)).xyz); else normal=normalize(normal+(viewMatrix*vec4(gN.xy,0.,0.)).xyz*.6);');
  };
  ground.customProgramCacheKey = () => 'ground'; return shade(ground, { wet: 0 }); };
  const glyph = { value: glyphs() }, makePaint = (mine) => { const paintM = new THREE.MeshStandardMaterial({ roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  paintM.onBeforeCompile = (s) => {
    s.uniforms.uSurf = G.uSurf; s.uniforms.uOrg = mine.uOrg;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ink; attribute vec2 loc; varying float vInk; varying vec2 vQ, vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk=ink; vQ=position.xy; vL=loc;');
    s.uniforms.uGlyph = glyph;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uSurf; uniform sampler2D uGlyph; uniform vec4 uOrg; varying float vInk; varying vec2 vQ, vL;').replace('#include <map_fragment>', `{ vec2 P=vQ+uOrg.xy; vec4 t=texture(uSurf,vec3(P*.55,0.)); float w=vno(P*1.3)*.5+vno(P*7.)*.3+t.b*.45, ink=floor(vInk+.5), a=.95; vec3 c=vec3(.70,.70,.67); if(ink==1.) c=vec3(.68,.42,.035); else if(ink==3.){ c=vec3(.040,.215,.085)*(.75+.5*vno(P*.4)); a=.90; } else if(ink==4.){ c=vec3(.235,.050,.036)*(.75+.5*vno(P*.4)); a=.90; } else if(ink==5.){ float q=abs(fract((vL.x+vL.y)/2.2)-.5)*2.2; a*=1.-smoothstep(.10,.10+max(fwidth(q),.004),q); }
        else if(ink>9.5){ float g=ink-10.; vec2 u=vec2(mod(g,4.)+clamp(.5-vL.y,.01,.99),floor(g/4.)+clamp(.5-vL.x,.01,.99))/vec2(4.,2.); a*=texture2D(uGlyph,vec2(u.x,1.-u.y)).r; }
        diffuseColor.rgb=c*(.74+.38*t.b); diffuseColor.a=a*smoothstep(.16,.46,w+.03)*(1.-uSnow*.8*smoothstep(.3,.6,vno(P*.5+3.))); if(diffuseColor.a<.01) discard; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.6,.2,uWet);');
  };
  paintM.customProgramCacheKey = () => 'paint'; return shade(paintM, { wet: 0 }); };
  const coat = () => { const c = pool.pop(); if (c) return c; const mine = own(); return { mine, ground: makeGround(mine), paint: makePaint(mine) }; };

  function build(c) {
    const m = c.mesh, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(m.kind, 1)); g.setAttribute('loc', new THREE.BufferAttribute(m.loc, 2)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(CS / 2, CS / 2, 0), CS * 0.72);
    const tex = new THREE.DataTexture(c.tex, n1, n1, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; c.map = tex; const side = new THREE.DataTexture(c.side, n1, n1); side.needsUpdate = true; c.sideMap = side;
    const look = (c.look = coat()), { ground, paint: paintM } = look; look.mine.uMap.value = tex; look.mine.uSide.value = side; look.mine.uOrg.value.set(((c.ox % 4096) + 4096) % 4096, ((c.oy % 4096) + 4096) % 4096, Math.cos(c.ang), Math.sin(c.ang));
    c.body = new THREE.Mesh(g, ground); c.body.position.set(c.ox, c.oy, 0); c.body.receiveShadow = true; c.body.renderOrder = 2; group.add(c.body); c.mesh = null;
    if (c.paint) { const q = c.paint, p = new THREE.BufferGeometry(), k = new Float32Array((q.pos.length / 2) * 3); for (let i = 0; i < q.pos.length / 2; i++) { k[i * 3] = q.pos[i * 2]; k[i * 3 + 1] = q.pos[i * 2 + 1]; k[i * 3 + 2] = 0.006; } p.setAttribute('position', new THREE.BufferAttribute(k, 3)); p.setAttribute('normal', new THREE.BufferAttribute(new Int8Array((k.length / 3) * 4).map((v, i) => (i % 4 === 2 ? 127 : 0)), 4, true)); p.setAttribute('ink', new THREE.BufferAttribute(q.col, 1)); p.setAttribute('loc', new THREE.BufferAttribute(q.uv, 2)); p.setIndex(new THREE.BufferAttribute(q.idx, 1)); p.boundingSphere = g.boundingSphere; c.lines = new THREE.Mesh(p, paintM); c.lines.position.copy(c.body.position); c.lines.receiveShadow = true; c.lines.renderOrder = 3; group.add(c.lines); c.paint = null; }
    c.posts = []; c.tops = []; // round things you walk around: [x, y, radius], and how high they are (4 m where nothing is said): the camera looks over the low ones
    for (const [k, st, r, top] of [['lamps', 4, 0.2, 9], ['hydrants', 4, 0.22, 0.95], ['bins', 4, 0.34, 1.2], ['mail', 4, 0.38, 1.5], ['signals', 6, 0.17, 4], ['kiosks', 4, 0.5, 3], ['boxes', 4, 0.4, 1.4], ['meters', 4, 0.16, 1.6], ['racks', 4, 0.3, 1.05], ['benches', 4, 0.5, 1.05], ['alarms', 4, 0.2, 2], ['stands', 4, 1.0, 2.8], ['shelters', 4, 0.35, 2.6]]) for (let i = 0; i < c.props[k].length; i += st) { c.posts.push(c.props[k][i], c.props[k][i + 1], r); c.tops.push(top); } for (const p of c.poles) if (p.on < 2 || p.on > 3) c.posts.push(p.x, p.y, 0.05); if (c.survey) for (let i = 0; i < c.wood.length; i += 4) c.posts.push(c.wood[i], c.wood[i + 1], 0.05 + c.wood[i + 3] * 0.0127); for (let i = 0; i < c.trees.length; i += 3) c.posts.push(c.trees[i], c.trees[i + 1], 0.05 + c.trees[i + 2] * 0.0127);
    const P = lines.now?.columns; if (P) for (let i = 0; i < P.length; i += 2) if (P[i] >= c.ox && P[i] < c.ox + CS && P[i + 1] >= c.oy && P[i + 1] < c.oy + CS) c.posts.push(P[i], P[i + 1], 0.44); // the elevated lines stand on these
    chunks.set(`${c.i},${c.j}`, c); for (const f of on.add) f(c);
  }
  function drop(k, c) { chunks.delete(k); if (!c.ox) return; for (const f of on.drop) f(c); for (const b of c.big || []) if (b[3]) setCut(b[3], null); group.remove(c.body); c.body.geometry.dispose(); c.map.dispose(); c.sideMap.dispose(); pool.push(c.look); if (c.lines) { group.remove(c.lines); c.lines.geometry.dispose(); } }
  const get = (x, y) => { const [i, j] = chunkAt(x, y), c = chunks.get(`${i},${j}`); return c?.ox ? c : null; };
  function kerb(x, y, g) { // metres from the kerb, positive on the sidewalk
    const c = get(x, y); if (!c) { if (g) g[0] = g[1] = 0; return 3; } const u = Math.max(0, Math.min(GN - 0.001, (x - c.ox) / H)), v = Math.max(0, Math.min(GN - 0.001, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, S = c.sdf, q = j * n1 + i, a = S[q] / 10, b = S[q + 1] / 10, d = S[q + n1] / 10, e = S[q + n1 + 1] / 10;
    if (g) { g[0] = ((b - a) * (1 - k) + (e - d) * k) / H; g[1] = ((d - a) * (1 - f) + (e - b) * f) / H; } return (a * (1 - f) + b * f) * (1 - k) + (d * (1 - f) + e * f) * k;
  }
  const blocked = (x, y) => { const c = get(x, y); if (!c) return false; const i = Math.min(GN - 1, Math.max(0, ((x - c.ox) / H) | 0)), j = Math.min(GN - 1, Math.max(0, ((y - c.oy) / H) | 0)); return c.solid[j * GN + i] > 0; };
  /** What is folded away of the old city takes its walls along: low things nobody knows, and houses whose new shape has walls of its own (`own(x, y)`: false where a famous building is not ready yet). */
  const gone = (x, y, small) => (small && lost(x, y)) || (folded(x, y) && api.own(x, y));
  let beat = 0, tidied = -1; function tidy() {
    if (tidied === cutVersion) return; tidied = cutVersion;
    for (const c of chunks.values()) for (const b of c.big || []) if (!b[3] && !folded(b[0], b[1])) { let n = 0; for (let k = 0; k < b[2].length; k += 2) if (folded(b[2][k], b[2][k + 1])) n++; if (n > b[2].length * 0.375) { const [x, y] = b; b[3] = `old:${x},${y}`; setCut(b[3], [[[x - 0.4, y - 0.4, x + 0.4, y - 0.4, x + 0.4, y + 0.4, x - 0.4, y + 0.4]]]); } } // one old block under several new houses, its middle in a yard between them: it goes too
    for (const c of chunks.values()) if (c.loose?.length) { const all = (c.allWalls ||= c.walls), L = c.loose, o = []; let at = 0; for (let k = 0; k < L.length; k += 5) if (gone(L[k + 2], L[k + 3], L[k + 4])) { o.push(...all.subarray(at, L[k])); at = L[k + 1]; } c.walls = at ? Float32Array.from([...o, ...all.subarray(at)]) : all; c.high = c.tall - (all.length - c.walls.length); }
  }
  /** Pushes a circle out of walls and posts. p = [x, y] is changed in place; returns true when something was touched. */
  function collide(p, r, extra) {
    let hit = false; const [ci, cj] = chunkAt(p[0], p[1]);
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const c = chunks.get(`${ci + di},${cj + dj}`); if (!c?.ox || p[0] < c.ox - 1 || p[1] < c.oy - 1 || p[0] > c.ox + CS + 1 || p[1] > c.oy + CS + 1) continue; const L = c.walls;
        for (let k = 0; k < L.length; k += 4) {
          const ax = L[k], ay = L[k + 1], bx = L[k + 2], by = L[k + 3]; if (Math.min(ax, bx) - r > p[0] || Math.max(ax, bx) + r < p[0] || Math.min(ay, by) - r > p[1] || Math.max(ay, by) + r < p[1]) continue;
          const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), ex = p[0] - ax - dx * t, ey = p[1] - ay - dy * t, d = Math.hypot(ex, ey); if (d >= r || d < 1e-6) continue; p[0] += (ex / d) * (r - d); p[1] += (ey / d) * (r - d); moved = hit = true;
        }
        const Q = c.posts; for (let k = 0; k < Q.length; k += 3) { const ex = p[0] - Q[k], ey = p[1] - Q[k + 1], R = Q[k + 2] + r, d2 = ex * ex + ey * ey; if (d2 < R * R && d2 > 1e-6) { const d = Math.sqrt(d2); p[0] += (ex / d) * (R - d); p[1] += (ey / d) * (R - d); moved = hit = true; } }
      }
      if (extra) for (const b of extra) { const c = Math.cos(b.h), s = Math.sin(b.h), dx = p[0] - b.x, dy = p[1] - b.y, u = dx * c + dy * s, v = -dx * s + dy * c, a = b.l / 2 + r, w = b.w / 2 + r; if (Math.abs(u) >= a || Math.abs(v) >= w) continue; let U = u, V = v; if (a - Math.abs(u) < w - Math.abs(v)) U = Math.sign(u) * a; else V = Math.sign(v || 1) * w; p[0] = b.x + U * c - V * s; p[1] = b.y + U * s + V * c; moved = hit = true; }
      if (!moved) break;
    }
    return hit;
  }
  /** Metres from the open water, positive on ground one can stand on: land, or the roadway of a bridge. */
  function dry(x, y, g) {
    const c = get(x, y); if (!c) return -9; if (!c.brim) return 9; const u = Math.max(0, Math.min(GN - 0.001, (x - c.ox) / H)), v = Math.max(0, Math.min(GN - 0.001, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, S = c.brim, q = j * n1 + i, a = S[q], b = S[q + 1], d = S[q + n1], e = S[q + n1 + 1]; if (!(a | b | d | e)) return 9;
    const land = (0.5 - ((a * (1 - f) + b * f) * (1 - k) + (d * (1 - f) + e * f) * k) / 255) * H, road = -kerb(x, y, g); if (road >= land) { if (g) { g[0] *= -1; g[1] *= -1; } return road; } if (g) { g[0] = ((a - b) * (1 - k) + (d - e) * k) / 255; g[1] = ((a - d) * (1 - f) + (b - e) * f) / 255; } return land;
  }
  const last = [1e9, 0], slope = [0, 0];
  /** Nobody walks onto open water, or onto ground that is not loaded yet: pushes a point back from the bank. Who stands out there already (just put down) can walk to the land. */
  function bank(p, r) {
    let d = dry(p[0], p[1], slope); if (d < r && d > -H / 2) for (let k = 0; k < 3 && d < r; k++) { const l = Math.hypot(slope[0], slope[1]); if (l < 1e-3) break; p[0] += (slope[0] / l) * (r - d); p[1] += (slope[1] / l) * (r - d); d = dry(p[0], p[1], slope); }
    if (d >= Math.min(r, 0.1)) { last[0] = p[0]; last[1] = p[1]; return false; } if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 1) return false; p[0] = last[0]; p[1] = last[1]; return true;
  }
  /** How far one can look along a straight line before the wall of a house stops it (0..1). Railings and shores do not. */
  function clear(ax, ay, bx, by) {
    let best = 1; const c0 = chunkAt(Math.min(ax, bx) - 1, Math.min(ay, by) - 1), c1 = chunkAt(Math.max(ax, bx) + 1, Math.max(ay, by) + 1), ux = bx - ax, uy = by - ay;
    for (let i = c0[0]; i <= c1[0]; i++) for (let j = c0[1]; j <= c1[1]; j++) { const c = chunks.get(`${i},${j}`); if (!c?.ox) continue; const L = c.walls, n = c.high ?? c.tall; for (let k = 0; k < n; k += 4) { const px = L[k] - ax, py = L[k + 1] - ay, vx = L[k + 2] - L[k], vy = L[k + 3] - L[k + 1], den = ux * vy - uy * vx; if (Math.abs(den) < 1e-9) continue; const f = (px * vy - py * vx) / den, h = (px * uy - py * ux) / den; if (f >= 0 && f < best && h >= -0.01 && h <= 1.01) best = f; } }
    return best;
  }
  /** The blocks that touch the square of r metres round a place; `null` for each that is not there yet. */
  function around(x, y, r, o = []) { o.length = 0; const [i0, j0] = chunkAt(x - r, y - r), [i1, j1] = chunkAt(x + r, y + r); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = chunks.get(`${i},${j}`); o.push(c?.ox ? c : null); } return o; }
  const ask = (msg, ok, i = 0) => new Promise((done, fail) => { const id = nextId++; pending.set(id, { done, fail, ...ok }); workers[i % workers.length].postMessage({ id, ...msg }); });
  function wantTile(tx, ty) { const k = `${tx}/${ty}`; if (tiles.has(k)) return; tiles.set(k, null); ask({ graph: [tx, ty] }, {}, tx + ty).then((g) => { if (tiles.has(k)) { tiles.set(k, g); api.version++; } }, () => tiles.delete(k)); }
  let lx = 1e9, ly = 0;
  const api = {
    group, chunks, tiles, version: 0, on, own: () => true, retidy() { tidied = -1; }, kerb, blocked, collide, clear, dry, bank, around, H, get, G, get reach() { return R; },
    /** In the river? */
    wet(x, y) { const c = get(x, y); return !!c?.wet && c.wet[Math.min(GN - 1, Math.max(0, ((y - c.oy) / H) | 0)) * GN + Math.min(GN - 1, Math.max(0, ((x - c.ox) / H) | 0))] > 0; },
    /** The nearest place on dry land, as far as it is loaded. */
    shore(x, y) { for (let r = 3; r < 420; r += 3) for (let k = 0, n = Math.ceil(r * 1.2); k < n; k++) { const a = (k / n) * 6.2832, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; if (!get(u, v)?.ox || api.wet(u, v)) continue; const p = [u + Math.cos(a) * 2.5, v + Math.sin(a) * 2.5]; return api.wet(...p) || blocked(...p) ? [u, v] : p; } return null; },
    /** Grass underfoot? */
    lawn(x, y) { const c = get(x, y); if (!c) return false; const i = Math.min(GN, Math.max(0, Math.round((x - c.ox) / H))), j = Math.min(GN, Math.max(0, Math.round((y - c.oy) / H))), d = c.map.image.data, q = (j * n1 + i) * 4; return d[q + 2] > 0x3800 && d[q + 2] < 0x8000 && d[q + 1] < 0x8000 && d[q] < 0x8000; }, // half floats: over 0.5 green, off the path and the road
    /** The same with exact edges, for the blades: how far inside the lawn, metres (negative: outside). */
    turf(x, y) { const c = get(x, y); if (!c?.map) return -1; const d = c.map.image.data, u = Math.min(GN - 0.001, Math.max(0, (x - c.ox) / H)), v = Math.min(GN - 0.001, Math.max(0, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, q = (j * n1 + i) * 4, s = (o) => { const F = THREE.DataUtils.fromHalfFloat; return (F(d[q + o]) * (1 - f) + F(d[q + 4 + o]) * f) * (1 - k) + (F(d[q + n1 * 4 + o]) * (1 - f) + F(d[q + n1 * 4 + 4 + o]) * f) * k; }; const g = s(2); return g < 0.3 ? -1 : Math.min((g - 0.5) * H, s(1), s(0) - 0.35); },
    height: (x, y) => { const d = kerb(x, y); if (d > -0.4 && d < 1.7) { const R = get(x, y)?.ramps; if (R) for (let k = 0; k < R.length; k += 6) { const dx = x - R[k], dy = y - R[k + 1]; if (Math.abs(dx) > 2.6 || Math.abs(dy) > 2.6) continue; const c = Math.cos(R[k + 2]), s = Math.sin(R[k + 2]), u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c) - R[k + 3], dp = R[k + 4]; if (u < 0 || u > dp || v > R[k + 5]) continue; return Math.max(0.012 + (KERB - 0.012) * u / dp, v > 0 ? KERB * v / R[k + 5] : 0); } } return d > 0.1 ? KERB : d < -0.1 ? 0 : KERB * (d + 0.1) * 5; }, // down the ramps at the corners
    get loading() { return pending.size + ready.length; }, get near() { let n = 0; const [i, j] = chunkAt(lx, ly); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (chunks.get(`${i + a},${j + b}`)?.ox) n++; return n; },
    /** Is everything that stands within r metres there, with the old walls gone where new ones stand? */
    known(x, y, r) { tidy(); return around(x, y, r).every(Boolean); },
    ask, setRadius(r) { R = r; lx = 1e9; },
    update(x, y) {
      if (ready.length) { ready.sort((a, b) => (a.d ??= Math.hypot(a.ox + CS / 2 - x, a.oy + CS / 2 - y)) - (b.d ??= Math.hypot(b.ox + CS / 2 - x, b.oy + CS / 2 - y))); const c = ready.shift(), had = chunks.get(`${c.i},${c.j}`); if (had && !had.ox) { build(c); tidied = -1; } } // one per frame; walking away and back asks twice, the second answer is not needed
      if (!(++beat % 20)) tidy();
      if (Math.hypot(x - lx, y - ly) < 18) return; lx = x; ly = y;
      const [ci, cj] = chunkAt(x, y), k = Math.ceil(R / CS), want = []; for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) { const [ox, oy] = chunkOrigin(i, j), d = Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)); if (d < R && !chunks.has(`${i},${j}`)) want.push([d, i, j]); }
      want.sort((a, b) => a[0] - b[0]); for (const [, i, j] of want) { const key = `${i},${j}`; chunks.set(key, { i, j }); const id = nextId++; pending.set(id, { fail: () => { if (!chunks.get(key)?.ox) chunks.delete(key); lx = 1e9; } }); const [tx, ty] = tileAt(...chunkOrigin(i, j).map((v) => v + 5)); workers[(tx + ty) % workers.length].postMessage({ id, i, j }); }
      for (const [key, c] of chunks) { const [ox, oy] = chunkOrigin(c.i, c.j); if (Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)) > R * 1.25 + 20) drop(key, c); }
      homeTiles = new Set(); for (const dx of [-260, 260]) for (const dy of [-260, 260]) { const [tx, ty] = tileAt(x + dx, y + dy); homeTiles.add(`${tx}/${ty}`); wantTile(tx, ty); } if (tiles.size > 9) for (const key of tiles.keys()) if (!homeTiles.has(key)) { tiles.delete(key); api.version++; }
    },
    setSeason(bare) { G.uWinter.value = bare; },
    dispose() { for (const [k, c] of [...chunks]) drop(k, c); workers.forEach((w) => w.terminate()); surf.dispose(); glyph.value.dispose(); for (const l of pool) { l.ground.dispose(); l.paint.dispose(); } },
  };
  return api;
}
