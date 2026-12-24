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
// the same surfaces, their noise taken from a table: a sidewalk asks for it forty times per point
const MAT_G = GLSL_MAT.replace(/float m_vno\(vec2 p, float k\) \{[\s\S]*?\n.*?return mix\(w\.x, w\.y, f\.y\); \}/, 'float m_vno(vec2 p, float k) { return nz(p + floor(vec2(k * 37.3, k * 91.7))); }');
export function createStreets({ quality, base }) {
  const low = quality === 'low', group = new THREE.Group(), chunks = new Map(), tiles = new Map(), pending = new Map(), on = { add: [], drop: [] }, told = []; let nextId = 1, R = low ? 210 : 330, homeTiles = new Set();
  const workers = Array.from({ length: low ? 1 : 2 }, () => createWork(() => new Worker(new URL('./streets.worker.js', import.meta.url), { type: 'module' })));
  workers.forEach((w, i) => { w.postMessage({ base, surfaces: i === 0 }); w.onmessage = ({ data: m }) => { if (m.surfaces) { surf.image.data.set(m.surfaces); surf.needsUpdate = true; return; } const p = pending.get(m.id); pending.delete(m.id); if (!p) return; if (m.error) { console.warn('walk', m.error); setTimeout(() => (p.fail || (() => {}))(), 1500); return; } if (m.chunk) ready.push(m.chunk); else p.done(m.graph); }; });
  const ready = [], surf = new THREE.DataArrayTexture(new Uint8Array(TEX * TEX * 16).fill(128), TEX, TEX, 4); surf.wrapS = surf.wrapT = THREE.RepeatWrapping; surf.generateMipmaps = true; surf.minFilter = THREE.LinearMipmapLinearFilter; surf.magFilter = THREE.LinearFilter; surf.anisotropy = low ? 4 : 8; surf.needsUpdate = true;

  // ---------------------------------------------------------------- materials
  const dots = new Uint8Array(256 * 256 * 4); { let s = 7; for (let i = 0; i < dots.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; dots[i] = s >>> 24; } } const noi = new THREE.DataTexture(dots, 256, 256); noi.wrapS = noi.wrapT = THREE.RepeatWrapping; noi.magFilter = noi.minFilter = THREE.LinearFilter; noi.needsUpdate = true; // loose numbers; one look between four of them is the soft noise that used to cost four hashes
  const G = { uNoi: { value: noi }, uSurf: { value: surf }, uTurf: { value: new THREE.Vector4(0, 0, 0, 1) } /* where blades of grass stand: around x, y; on; how far */, uWinter: { value: 0 }, ...MAT };
  // Each block has materials of its own (the program is shared): three.js does not send new values between two things of the same material.
  const pool = [], own = () => ({ uMap: { value: null }, uSide: { value: null }, uOrg: { value: new THREE.Vector4() } }), makeGround = (mine) => { const ground = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  ground.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, mine);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; attribute vec2 loc; varying float vKind; varying vec2 vP, vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=kind; vP=position.xy; vL=loc;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2D uNoi; float nz(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNoi,fract(i/256.)+(f+.5)/256.,0.).r; }
      ${MAT_G}
      uniform sampler2DArray uSurf; uniform sampler2D uMap, uSide; uniform vec4 uOrg; uniform float uWinter; uniform vec4 uTurf; varying float vKind; varying vec2 vP, vL; vec3 gN; float gR, gM=0., gD=0., gH=0.;
      float cells(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+vec2(hash2(i+g),hash2(i+g+37.))-f; float d=length(r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }
      float gline(float d,float w,float px){ return clamp((w-abs(d))/max(px,1e-4)+.5,0.,1.)*min(1.,2.*w/max(px,1e-4)); }
      vec4 surfAt(vec2 p, float k){ return texture(uSurf,vec3(p,k)); }
      // the scanned tiles once they are there, packed like the drawn ones: slope x, y, shade around .5, roughness
      vec4 tileAt(vec2 P, float layer, float T, vec4 old){ if(uMatK.x<.5) return old; vec4 a,n; m_smp(P/T,dFdx(P)/T,dFdy(P)/T,layer,a,n); return vec4(n.xy*.5+.502,a.g*.5,n.z); }
      // one cut in the roadway per cell: a box between the sizes h0 and h1, square to the street but laid by hand. Looked up in the middle of the cut: is there roadway, how worn is it, are there stones? Metres to its edge, id = what it was filled with
      float cut(vec2 Q, vec2 dir, vec2 nd, vec2 S, vec2 h0, vec2 h1, float p0, float p1, float k, out float id){ vec2 i=floor(Q/S), f=(Q/S-i-.5)*S, h=mix(h0,h1,vec2(hash2(i+k+11.),hash2(i+k+23.))); id=hash2(i+k+71.); float e=hash2(i+k); if(e>p0+p1) return 9.;
        vec2 q=f-(vec2(hash2(i+k+31.),hash2(i+k+43.))-.5)*2.*max(S*.5-h-.16,0.); ivec2 at=clamp(ivec2(floor((vP-dir*q.x-nd*q.y)/${H.toFixed(6)}+.5)),ivec2(0),ivec2(${GN})); if(texelFetch(uMap,at,0).r>-.7) return 9.; vec4 sd=texelFetch(uSide,at,0); if(e>(p0+p1*clamp((9.6-sd.g*10.2)/5.,0.,1.))*(1.-.6*sd.a)) return 9.;
        float a=(hash2(i+k+57.)-.5)*.07, b=(hash2(i+k+61.)-.5)*.10; q=vec2(q.x+q.y*a,q.y-q.x*a)*vec2(1.+q.y/h.y*b*.4,1.+q.x/h.x*b); q=abs(q)-h+.07; return length(max(q,0.))+min(max(q.x,q.y),0.)-.07; }
      // marks that the gas, water and power companies spray on the ground before they dig: a line with an arrow head, one to a crack in six
      vec4 spray(vec2 Q, vec2 S, float k, float px){ vec2 i=floor(Q/S); float e=hash2(i+k); if(e>.17) return vec4(0.); vec2 q=Q-(i+.5)*S-(vec2(hash2(i+k+13.),hash2(i+k+17.))-.5)*S*.45; float an=floor(hash2(i+k+5.)*2.)*1.5708+(hash2(i+k+9.)-.5)*.2, L=.45+.9*hash2(i+k+21.); q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; if(abs(q.x)>L+.3||abs(q.y)>.6) return vec4(0.); q.y+=(nz(Q*1.7)-.5)*.10;
        float d=length(vec2(max(abs(q.x)-L,0.),q.y)), r=L-q.x; if(r>-.05&&r<.26) d=min(d,abs(r-abs(q.y))*.707); if(e<.06&&q.x<0.) d=min(d,length(vec2(q.x+L*.6,max(abs(q.y)-.2,0.)))); float m=(1.-smoothstep(.014,.042+px,d))*min(1.,.05/px)*smoothstep(.12,.62,nz(Q*43.)*.5+nz(Q*9.)*.35+hash2(i+k+27.)*.5), h=hash2(i+k+29.);
        return vec4(h<.28?vec3(.62,.62,.60):h<.50?vec3(.045,.16,.40):h<.68?vec3(.58,.20,.035):h<.84?vec3(.60,.44,.04):h<.94?vec3(.50,.055,.05):vec3(.58,.14,.27),m*.82); }
      // how thin the grass stands, 0..1. The blades in grass.js ask the same question
      float turfN(vec2 P){ return vno(P*.4+20.)*.56+vno(P*1.7+3.)*.28+vno(P*6.1)*.16; }`)
      .replace('#include <map_fragment>', `
      { // blended by hand: the card's own blending of half floats goes in steps of half a centimetre, which showed as stripes in the concrete
        vec2 P=vP+uOrg.xy, mg=vP/${H.toFixed(6)}, mf; ivec2 mi=clamp(ivec2(floor(mg)),ivec2(0),ivec2(${GN - 1})); mf=clamp(mg-vec2(mi),0.,1.); vec4 wq=vec4((1.-mf.x)*(1.-mf.y),mf.x*(1.-mf.y),(1.-mf.x)*mf.y,mf.x*mf.y), m0=texelFetch(uMap,mi,0), m1=texelFetch(uMap,mi+ivec2(1,0),0), m2=texelFetch(uMap,mi+ivec2(0,1),0), m3=texelFetch(uMap,mi+1,0), m=m0*wq.x+m1*wq.y+m2*wq.z+m3*wq.w;
        vec4 s0=texelFetch(uSide,mi,0), s1=texelFetch(uSide,mi+ivec2(1,0),0), s2=texelFetch(uSide,mi+ivec2(0,1),0), s3=texelFetch(uSide,mi+1,0), an=vec4(s0.r,s1.r,s2.r,s3.r), sb=s0*wq.x+s1*wq.y+s2*wq.z+s3*wq.w; float kd=m.r, pd=m.g, gr=max(0.,m.b), sa=max(0.,-m.b), pz=max(0.,m.a), tr=max(0.,-m.a), wear=clamp((9.6-sb.g*10.2)/5.,0.,1.), lanes=1.-smoothstep(.1,.7,sb.b), stone=smoothstep(.46,.54,sb.a), bc=0., th=an.x;
        for(int i=0;i<4;i++){ float k=dot(wq,vec4(lessThan(abs(an-an[i]),vec4(.006)))); if(k>bc){ bc=k; th=an[i]; } } // the direction most of the points around agree on: smooth borders between two streets, not steps of a metre
        th*=(255./256.)*3.14159265; float dist=distance(vWpos,uEyeW), nr=1.-smoothstep(18.,60.,dist), px=max(length(dFdx(vP)),length(dFdy(vP))); vec2 dir=vec2(cos(th),sin(th)), nd=vec2(-dir.y,dir.x), Q=vec2(dot(P,dir),dot(P,nd));
        float b1=vno(P*.09), b2=vno(P*.63+7.), b3=nz(P*2.7+3.), melt=0.; vec3 c; vec4 t; gR=.9; vec2 tilt=vec2(0.);
        if(vKind<.5){ // roadway: grey old asphalt or black new one, or granite blocks; seams along the lanes, cuts of the utilities square to the street
          float D=-kd, id=0., pe=9.; vec2 rag=vec2(nz(P*1.9+4.)-.5,nz(P*8.3)-.5); if(dist<110.){ pe=cut(Q,dir,nd,vec2(9.7,4.9),vec2(.45,.35),vec2(2.9,1.5),.10,.55,3.,id);${low ? '' : ' float i2=0., e2=cut(Q,dir,nd,vec2(47.,6.1),vec2(6.,.24),vec2(19.,.55),.16,.60,19.,i2); if(e2<pe){ pe=e2; id=i2; } e2=cut(Q,dir,nd,vec2(21.,14.5),vec2(.28,2.),vec2(.5,5.6),.12,.60,37.,i2); if(e2<pe){ pe=e2; id=i2; }'} pe+=rag.x*.09+rag.y*.035; } // a patch, a long trench, a trench across
          float in1=clamp(.5-pe/max(px*1.5,.018),0.,1.), age=mix(wear,id<.45?.0:id<.75?.22:.95,in1);
          if(stone>.5&&in1<.5){ // courses of granite run across the street; no two blocks have the same tone, wheels have polished them
            vec2 sp=(vec2(Q.y,Q.x)+(vec2(nz(P*.55),nz(P*.55+9.))-.5)*.20+rag*.02)/3.2; t=surfAt(sp,3.); float bn=floor(t.a*255.+.5), h1=hash2(vec2(bn,7.)+floor(sp+.5)*3.), h2=hash2(vec2(bn,31.)+floor(sp+.5)*5.), far=smoothstep(.012,.05,px), jt=smoothstep(.16,.42,t.b);
            vec3 st=mix(vec3(.128,.126,.124),vec3(.232,.222,.206),h1*.8+b2*.2); st=mix(st,st*vec3(1.12,.94,.84),step(.72,h2)); st=mix(st,st*vec3(.86,.93,1.04),step(h2,.18)); st=mix(st,vec3(.170,.164,.154),far); c=st*(.40+1.05*t.b)*(.84+.32*b2); c=mix(vec3(.044,.038,.030)*(.6+.8*b3),c,mix(jt,.84,far)); gR=mix(.88,mix(.42,.62,h1),jt); tilt=(vec2(h1,h2)-.5)*.14*jt*(1.-far)+(vec2(b2,nz(P*.63+31.))-.5)*.05; t.a=gR; }
          else {
            ${low ? `t=surfAt(P*1.15,0.); t.rg=mix(vec2(.502),t.rg,.62); if(uMatK.x>.5) t=mix(tileAt(P,9.,2.,t),tileAt(P*.93+.4,10.,2.,t),smoothstep(.35,.7,age+(b2-.5)*.3)); float v=t.b*.6+surfAt(P*.137+.37,0.).b*.4; c=mix(vec3(.040,.040,.042),vec3(.100,.101,.101),clamp(.30+.62*age+(b1-.5)*.35,0.,1.))*(.62+.76*v); gR=mix(t.a,.84,.4)-.06*(1.-age);`
            : `Surf su=asphalt(P,age,3.); t=vec4(su.n.xy*.5+.502,.5,su.r); c=su.c*(.90+.2*b1); gR=su.r;`}
            float lane=D-1.15-2.3, trk=abs(abs(fract(lane/3.2)-.5)*3.2-.78), oil=abs(fract(lane/3.2)-.5)*3.2; c*=1.+(.13*(1.-smoothstep(.10,.46,trk))-.24*(1.-smoothstep(.08,.62,oil))*(.35+b2))*lanes*smoothstep(2.4,3.3,D)*mix(.4,1.,age); // polished wheel tracks, oil between them
            float so=(fract(D/3.3+.03)-.5)*3.3+(nz(vec2(Q.x*.31,D*.3))-.5)*.08+(nz(P*3.1)-.5)*.03+rag.y*.02, tar=smoothstep(.42,.58,nz(vec2(Q.x*.11,floor(D/3.3)*7.+3.))+wear*.25), sw=mix(.006,.013+.011*b3+.006*nz(P*13.),tar), seam=gline(so,sw,px)*lanes*step(1.,D)*(1.-in1)*smoothstep(.12,.4,wear); c=mix(c,vec3(.022),seam*mix(.70,.88,tar)); gR=mix(gR,.76,seam*tar); // the joint between two passes of the paver, sealed with tar here and there
            float rim=in1*(1.-smoothstep(.0,.035+.05*b3,-pe)); c=mix(c,vec3(.018),rim*(.35+.5*step(.4,hash2(vec2(id*91.,4.))))); gR=mix(gR,.64,rim*.6); }
          if(dist<60.){ vec2 vi=floor(Q/vec2(11.,5.3)), vc=(vec2(hash2(vi+61.),hash2(vi+67.))*.8+.1)*vec2(11.,5.3); float vd=length(Q-vi*vec2(11.,5.3)-vc), on=step(hash2(vi+71.),.42)*step(.5,D), vr=.085+.05*hash2(vi+73.); if(on>0.&&vd<.4){ float iron=1.-smoothstep(vr,vr+.008+px,vd); c=mix(c,vec3(.022),on*(1.-smoothstep(vr+.03,vr+.05+.05*b3,vd))*.6); c=mix(c,vec3(.085,.078,.072)*(.7+.6*b3)*(1.-.7*gline(vd-vr*.72,.007,px)),iron); gR=mix(gR,.55,iron); gM=iron*.4; } } // caps of the water and gas valves
          if(px<.08) c=mix(c,vec3(.020,.019,.018),smoothstep(.72,.84,nz(P*2.9+51.)*.55+nz(P*9.7+3.)*.45)*.40*smoothstep(.05,.5,sb.b)*(1.-smoothstep(.02,.08,px))); // drops of oil where cars wait
          float gut=smoothstep(.62,.05,D+(b3-.5)*.22+rag.y*.1); c=mix(c,vec3(.105,.096,.082)*(.40+.8*b3),gut*.72); c*=1.-.42*smoothstep(.11,.0,D); gR=mix(gR,.93,gut*.6); melt=in1; }
        else if(vKind<1.5){ // kerbstones: long blocks of granite or plain concrete, at the corners concrete with a steel face
          t=surfAt(vL*vec2(1.3,2.2)+.3,1.); float corner=smoothstep(.06,.12,sb.b), gran=step(.46,hash2(floor(Q.yy/60.)+3.))*(1.-corner), steel=max(corner,(1.-gran)*step(.62,hash2(floor(Q.yy/60.)+9.))), len=mix(3.05,1.9,gran), si=floor(vL.x/len), sm=abs(fract(vL.x/len)-.5)*len-len*.5, face=smoothstep(.140,.128,vL.y), sp=nz(P*83.)*.6+nz(P*190.)*.4;
          vec3 gc=mix(vec3(.265,.262,.258),vec3(.300,.284,.268),hash2(vec2(si,5.)))*(.80+.28*hash2(vec2(si,2.)))*(.78+.44*mix(.5,sp,smoothstep(.02,.004,px))); c=mix(vec3(.235,.226,.210)*(.62+.68*t.b),gc,gran)*(.84+.24*b2); // granite is speckled grey, some stones pinkish
          vec3 ru=mix(vec3(.105,.098,.092),vec3(.120,.070,.042),smoothstep(.35,.75,nz(vL*vec2(1.7,9.))*.6+nz(vL*vec2(9.,31.))*.4)); c=mix(c,ru*(.7+.6*b3),steel*face*.88); gM=steel*face*.55; float bolt=1.-smoothstep(.010,.014+px,length(vec2((fract(vL.x/.61)-.5)*.61,vL.y-.09))); c*=1.-.4*bolt*steel;
          c=mix(c,vec3(.040),gline(sm,mix(.0045,.007,gran),px)); float sc=smoothstep(.60,.78,nz(vL*vec2(2.1,11.)+9.)); c*=1.-.35*sc*face*(1.-gran*.5); c*=mix(.45,1.,smoothstep(-.01,.11,vL.y+(b3-.5)*.04)); gR=mix(.74,.52,steel*face); tilt=vec2(sp-.5)*.1*gran; }
        else if(vKind>2.5&&vKind<3.5){ t=surfAt(vec2(P.x+P.y,vWpos.z)*.4,3.); c=vec3(.2,.19,.17)*(.4+t.b)*mix(.5,1.,smoothstep(-2.2,-.6,vWpos.z)); }
        else if(vKind>5.5&&vKind<6.5){ // subway gratings: steel bars over the dark
          t=vec4(.5,.5,.5,.5); vec2 g=vL; vec3 vd=normalize(uEyeW-vWpos); float pb=.0302, fw=px/pb, bar=smoothstep(.30-fw,.30+fw,abs(fract(g.x/pb)-.5)*1.), rod=gline(fract(g.y/.102)*.102-.051,.004,px), fr=gline(fract(g.y/1.52)*1.52-.76,.016,px); fr=max(fr,gline(fract(g.x/3.05)*3.05-1.525,.016,px)); float m1=mix(max(1.-bar,rod*.8),.46,smoothstep(.6,1.6,fw)); m1=max(m1,fr); vec3 hole=vec3(.012)*(.4+vd.z); c=mix(hole,vec3(.125,.121,.116)*(.72+.45*b3),m1); c=mix(c,vec3(.115,.085,.062),.30*smoothstep(.45,.75,nz(P*1.9+3.))*m1); gM=.35*m1; gR=mix(.95,.60,m1); melt=1.; }
        else if(vKind>4.5&&vKind<5.5){ t=surfAt(vL,1.); vec2 q=(fract(vL/.0605)-.5)*.0605; float dq=length(q), dome=1.-smoothstep(.0105,.0135,dq), k=1.-smoothstep(.006,.022,px); vec3 base=mix(vec3(.30,.055,.040),vec3(.52,.36,.05),step(.72,hash2(floor(Q/23.)))); float dirt=smoothstep(.3,.8,nz(P*1.7+3.)*.6+nz(P*7.)*.4); base=mix(base,vec3(.115,.090,.075),dirt*.5); c=base*(.72+.4*t.b)*(1.+.22*dome*k)*(1.-.30*k*(smoothstep(.013,.015,dq)-smoothstep(.015,.021,dq))); vec2 pl=abs(fract(vL/vec2(.61,1.22))-.5)*vec2(.61,1.22); c*=1.-.6*max(gline(pl.x-.305,.004,px),gline(pl.y-.61,.004,px)); tilt=(dq>.004&&dq<.0135)?(dir*q.x+nd*q.y)/.0135*.75*k:vec2(0.); gR=.62; }
        else { // sidewalks: concrete flags five feet square, laid out from each street's own kerb; some new, some stained, some cracked
          t=surfAt(P*.5,1.); vec4 t2=surfAt(P*.11+.2,1.); float ramp=step(3.5,vKind)*step(vKind,4.5), deep=kd<13.8?kd-.16:Q.y, row=deep/1.524; vec2 F=vec2(Q.x/1.524,row), fi=floor(F), ff=fract(F); float fh=hash2(fi+3.), fh2=hash2(fi+71.), je=min(min(ff.x,1.-ff.x),min(ff.y,1.-ff.y))*1.524;
          float age=smoothstep(.35,.75,nz(P*.021+11.)); c=mix(vec3(.262,.252,.234),vec3(.176,.170,.159),clamp(age*.75+(fh-.5)*.42+(fh2>.94?-.6:0.),0.,1.))*(.60+.56*t.b+.24*t2.b)*(.88+.22*b1); tilt=(vec2(hash2(fi+5.),hash2(fi+8.))-.5)*.022;
          float jo=gline(je,.0048,px); if(ramp>.5) jo=0.; c*=1.-.66*jo; float edge=(1.-smoothstep(.0,.075,je-.006)); c*=1.+.05*edge*nr; // tooled margin
          float ca=fh2*3.14159, cd=dot(ff-.5,vec2(cos(ca),sin(ca)))*1.524+(fh-.5)*.5+(nz(P*2.3)-.5)*.34+(nz(P*9.)-.5)*.05; c=mix(c,vec3(.055),gline(cd,.0032,px)*step(.915,hash2(fi+23.))*nr*.85);
          if(uMatK.x>.5&&ramp<.5){ float dk=step(.90,hash2(vec2(floor(fi.x/8.),floor(Q.y/40.))+17.)); Surf su=sidewalk(vec2(Q.x,deep),7.,8.,dk*.75,.8+1.1*smoothstep(.02,.5,sb.b)); c=su.c*(.94+.12*b1)*(fh2>.955?.74:1.); t=vec4((dir*su.n.x+nd*su.n.y)*.5+.502,.5,su.r); c=mix(c,vec3(.045),gline(cd,.0026,px)*step(.93,hash2(fi+23.))*nr*.8); }
          if(ramp<.5) c=mix(c,vec3(.050,.044,.038),gline((bc-.5)*1.1,.006,px)*step(bc,.999)*.7); // where the flags of two streets meet
          vec2 gc=floor(P*2.6), go=vec2(hash2(gc),hash2(gc+9.))-.5; float gum=smoothstep(.075,.055,length(fract(P*2.6)-.5-go*.7))*step(.70+.2*b1,hash2(gc+4.)); c*=1.-.42*gum*(1.-uMatK.x)*(1.-smoothstep(.02,.12,px)); float st=smoothstep(.62,.85,nz(P*.9+60.)*.6+b3*.25); c*=1.-.20*st;
          c*=mix(.86,1.,smoothstep(.0,.9,kd)); gR=uMatK.x>.5&&ramp<.5?t.a:.66+.24*t.a; vec4 gT=t;
          float wp=smoothstep(.42,.58,pz+(b3-.5)*.05); if(wp>0.&&ramp<.5){ vec2 pv=Q/vec2(.61,.305); pv.x+=.5*mod(floor(pv.y),2.); vec2 pi=floor(pv), pf=fract(pv); float pj=min(min(pf.x,1.-pf.x)*.61,min(pf.y,1.-pf.y)*.305); vec3 cp=mix(vec3(.150,.146,.142),vec3(.215,.208,.199),hash2(pi+2.))*(.62+.5*t.b)*(.86+.25*b2); cp*=1.-.6*gline(pj,.0035,px); c=mix(c,cp,wp); gR=mix(gR,.70,wp); tilt*=1.-wp; }
          float wt=smoothstep(.42,.58,tr+(b3-.5)*.08); if(wt>0.){ vec4 u=surfAt(P*.5,0.); c=mix(c,vec3(.11,.108,.105)*(.45+1.1*u.b),wt); gT=mix(gT,u,wt); gR=mix(gR,.88,wt); }
          float fz=nz(P*5.3+8.), rim=smoothstep(.35,.5,gr)*smoothstep(.45,.65,kd+(fz-.5)*.12); c=mix(c,vec3(.092,.076,.056)*(.5+.6*fz+.3*t.b),rim); float wg=smoothstep(.42,.6,gr+(b3-.5)*.35)*smoothstep(-.12,.16,pd+(b3-.5)*.25+(fz-.5)*.30)*smoothstep(.5,.75,kd+(fz-.5)*.12); if(wg>0.){ // lawn; under the trees of the woods last year's leaves
            vec4 u=surfAt(P*.9,2.), u2=surfAt(P*.23,2.); float lv=u.b*.7+u2.b*.4, wood=clamp(gr-1.05,0.,1.), use=turfN(P)+wood*.17+.10*(1.-smoothstep(.0,.9,pd)), thin=smoothstep(.44,.70,use), bald=smoothstep(-.12,.30,(use-.68)*2.2+(u.b-.5)*.8*smoothstep(.12,.02,px))*(.8+.2*wood), turf=uTurf.z*(1.-smoothstep(uTurf.w*.25,uTurf.w*.98,distance(vWpos.xy,uTurf.xy)))*smoothstep(.0,.35,pd)*(1.-uSnow);
            vec3 fresh=mix(vec3(.052,.082,.022),vec3(.088,.122,.036),b2), dry=mix(vec3(.150,.132,.072),vec3(.108,.110,.050),b2), soil=mix(vec3(.066,.047,.032),vec3(.110,.084,.060),b2*.6+fz*.4)*(.7+.6*u.b), cg=mix(fresh,dry,clamp(uWinter*(.35+.55*b1)+thin*.42,0.,1.))*(.50+1.15*lv)*mix(1.,.74,turf)*(1.+(nz(P*3.3+40.)*.34+nz(P*11.)*.36+nz(P*vec2(31.,27.))*.30*smoothstep(.09,.03,px)-.42)*.55*(1.-turf));
            float lf=smoothstep(.02,.004,px), lh=hash2(floor(P*21.+vec2(nz(P*9.),nz(P*9.+7.))*2.)), litter=uWinter*smoothstep(.30,.62,wood*.75+nz(P*.37+61.)*.45-.12)*step(.35,mix(.6,lh,lf)); vec3 lc=mix(vec3(.120,.074,.040),vec3(.215,.140,.078),mix(.5,fract(lh*7.),lf))*(.58+.44*b3);
            cg=mix(cg,soil,bald); cg=mix(cg,lc,litter*(.45+.45*wood)); c=mix(c,cg,wg); gT=mix(gT,mix(u,vec4(.5,.5,.5,.9),bald*.5),wg); gR=mix(gR,1.,wg); tilt*=1.-wg; gD=wg; }
          float pw=smoothstep(.12,-.1,pd+(fz-.5)*.14)*smoothstep(.4,.6,gr); if(pw>0.){ // paths in the parks: old asphalt, darker at the rims, leaves and grit along them
            vec4 u=surfAt(P*.5,0.); if(uMatK.x>.5) u=tileAt(P,10.,2.,u); float rimP=smoothstep(-.55,.0,pd+(b3-.5)*.3); vec3 cp=vec3(.150,.146,.139)*(.45+1.1*u.b)*(.82+.30*b1+.12*b2); cp=mix(cp,vec3(.085,.070,.052)*(.6+.8*fz),rimP*.55); ${low ? '' : 'if(px<.05){ float ck=m_crack(P,2.7,9.); cp=mix(cp,vec3(.030),(1.-smoothstep(.001,.005+px,ck))*smoothstep(.45,.62,nz(P*.17+5.))*.8); }'} c=mix(c,cp,pw); gT=mix(gT,u,pw); gR=mix(gR,.88,pw); }
          float ws=smoothstep(.4,.6,sa); if(ws>0.){ c=mix(c,vec3(.56,.46,.32)*(.6+.8*t.b),ws); gR=mix(gR,.95,ws); gD=max(gD,ws); }
          t=gT; }
        if(vKind>6.5&&vKind<7.5){ float w=gline(fract((vL.x+vL.y)/3.4)*3.4-1.7,.22,px); vec4 u=surfAt(P*.5,0.); c=mix(vec3(.075,.074,.074)*(.6+.8*u.b),vec3(.60,.60,.57)*(.72+.4*u.b),w*smoothstep(.2,.5,nz(P*1.3)*.5+nz(P*7.)*.3+u.b*.45)); gR=.8; t=u; }
        if(vKind>8.5){ // schist: grey, glittering, in layers that run north-east; lichen on top, earth at the foot
          vec3 rq=vWpos; float zl=rq.z-.15, ru=dot(P,vec2(.4976,.8674))+nz(P*.6)*.5, rv=dot(P,vec2(-.8674,.4976))+rq.z*.9+nz(P*.45+9.)*.6, l1=nz(vec2(ru*.30,rv*3.1)), l2=nz(vec2(ru*1.3,rv*13.)), sp=nz(P*6.+rq.z*5.); vec3 fn=inverseTransformDirection(normalize(vNormal),viewMatrix); vec4 u=mix(surfAt(vec2(dot(P,vec2(.6,.8))+dot(P,vec2(-.8,.6))*.4,rq.z*1.1)*.7,0.),surfAt(P*.6,0.),smoothstep(.35,.7,abs(fn.z)));
          vec2 jc=vec2(ru*.31+nz(vec2(ru*.5,floor(rv*.7)*7.))*1.9+nz(P*.7)*.5,rv*.7+nz(P*1.7+3.)*.25), jf=abs(fract(jc)-.5), jh=vec2(hash2(vec2(floor(jc.x),floor(jc.y+.5))),hash2(vec2(floor(jc.x+.5)+40.,floor(jc.y)))); float ja=(.5-jf.y)/.7, jb=(.5-jf.x)/.31, jw=.010+.035*nz(P*2.3+5.), jl=min(ja+step(jh.x,.45)*9.,jb+step(jh.y,.72)*9.), gap=(1.-smoothstep(jw*.4,jw+px,jl))*smoothstep(.25,.5,nz(P*1.1+21.)); // cracks along the layers, now and then one across
          c=mix(vec3(.082,.080,.082),vec3(.180,.175,.170),l1*.55+l2*.45)*(.55+.85*u.b)*(.86+.28*hash2(floor(jc))); c=mix(c,vec3(.215,.212,.175)*(.7+.6*u.b),smoothstep(.62,.80,nz(P*1.3+rq.z+17.)*.7+sp*.3)*.6); c*=1.-.72*gap; c+=step(.988,hash2(floor(P*90.)+floor(rq.z*90.)))*smoothstep(.012,.004,px)*.08;
          c=mix(c,vec3(.050,.066,.026)*(.6+.9*sp),smoothstep(.40,.05,zl+(sp-.5)*.4)*.7); c=mix(c,vec3(.075,.056,.038)*(.6+.8*u.b),smoothstep(.14,-.02,zl+(sp-.5)*.15)*.85); gR=.82; t=u; gD=.55; gH=l1*.09+l2*.022*nr-(1.-smoothstep(.0,.10,jl))*.035; }
${low ? '' : `        if(dist<45.&&vKind<2.5&&(vKind<.5||vKind>1.5)){ vec4 sm=spray(Q+vec2(0.,vKind*4.),vKind<.5?vec2(13.,6.7):vec2(19.,4.3),83.,px); sm.a*=(1.-gD)*(1.-stone*.6)*step(vKind<.5?.7:.4,abs(kd)); c=mix(c,sm.rgb,sm.a); }
`}        // weather. Water stands along the kerb, in the wheel tracks and in dips
        float dip=nz(P*.31+80.)+(vKind<.5?smoothstep(-1.5,-.05,kd)*.34*smoothstep(.25,.6,nz(vec2(Q.x*.13,floor(kd*.0+Q.y/9.)*5.)))+stone*.03*(1.-t.b):-.05), pud=uWet*smoothstep(.46,.60,dip)*step(.0,uWet-.2)*(vKind<1.5&&vKind>.5?0.:1.);
        float film=smoothstep(.0,.65,uWet)*(1.-gD); c*=mix(1.,.46,film); c=mix(c,c*.72,pud*film); gR=mix(gR,mix(vKind<.5?.17:.24,.03,pud)+.05*b3,film); vec2 rip=vec2(0.); if(uRain>.05&&px<.02){ for(int i=0;i<2;i++){ vec2 rp=P*(2.3+float(i)*1.1)+float(i)*7.3, ri=floor(rp); float rt=uTime*1.25+hash2(ri+13.)*9., rf=fract(rt); vec2 ro=vec2(hash2(ri+floor(rt)*3.1),hash2(ri+floor(rt)*5.7+4.))-.5, rd=fract(rp)-.5-ro*.5; float rl=length(rd)+1e-4, rw=rl-rf*.42; rip+=rd/rl*sin(rw*70.)*smoothstep(.07,.0,abs(rw))*(1.-rf)*step(hash2(ri+floor(rt)),.75*uRain); } rip*=film*(.2+.8*pud)*.2*(1.-px*50.); }
        float sn=0.; if(uSnow>.01){ // fresh snow lies on lawns and roofs; cars turn it to grey slush with dark wheel tracks, feet tread a way along the sidewalk, ploughs leave a bank at the kerb
          float s1=nz(P*.5), s4=nz(P*4.), s9=nz(P*11.), full=smoothstep(.0,.25,uSnow-.62+.55*(s1*.5+s4*.35+s9*.15)); vec3 wc=vec3(.78,.81,.86)*(.88+.16*b3);
          if(vKind<.5){ vec2 mu=(mg+.5)/float(${GN + 1}), mn=nd*(1.1/(${H.toFixed(6)}*float(${GN + 1}))); float mid=abs(texture2D(uMap,mu+mn).r-texture2D(uMap,mu-mn).r); // small in the middle of the street, where a third track would begin
            float D=-kd, la=(fract((D-3.45)/3.2)-.5)*3.2, ed=abs(abs(la)-.80)+(nz(P*vec2(.45,.45)+13.)-.5)*.30+(s9-.5)*.10, track=mix(.55,(1.-smoothstep(.16,.36,ed))*smoothstep(.5,1.5,mid),lanes*smoothstep(2.1,2.9,D)), bank=smoothstep(1.35,.25,D+(s4-.5)*.6+(s1-.5)*.7), lay=smoothstep(.22,.62,uSnow+(s4-.5)*.3+(s9-.5)*.2);
            float sl=lay*(1.-track)*smoothstep(.12,.55,s1*.35+s4*.40+s9*.25+uSnow*.30); wc=mix(mix(vec3(.30,.285,.265),vec3(.56,.56,.57),smoothstep(.3,.8,s4*.5+s9*.3+s1*.3)),vec3(.70,.72,.75),bank*.55); c=mix(c,c*vec3(.50,.51,.54),lay*(1.-sl)); gR=mix(gR,.24,lay*(1.-sl)*.85); sn=max(sl*.92,bank*smoothstep(.10,.45,uSnow)); wc*=.86+.28*s9; }
          else { float walkw=(1.-gD)*smoothstep(.7,1.2,kd)*smoothstep(4.6,3.4,kd)*step(vKind,4.5), trod=max(walkw,smoothstep(.0,-.35,pd)*smoothstep(.4,.6,gr))*smoothstep(.35,.7,s1*.35+s4*.4+s9*.25+.18); sn=full*(1.-trod*.78); wc=mix(wc,vec3(.50,.50,.51),trod*.7); if(vKind>.5&&vKind<1.5) sn*=smoothstep(.09,.15,vL.y+(s4-.5)*.06); if(vKind>5.5&&vKind<8.5) sn*=.35; if(vKind>8.5) sn*=smoothstep(.55,.85,inverseTransformDirection(normalize(vNormal),viewMatrix).z); }
          c=mix(c,wc,sn); gR=mix(gR,.82,sn); tilt=mix(tilt,(vec2(nz(P*3.+vec2(.25,0.))-nz(P*3.),nz(P*3.+vec2(0.,.25))-nz(P*3.))*.9+vec2(nz(P*13.+vec2(.3,0.))-nz(P*13.),nz(P*13.+vec2(0.,.3))-nz(P*13.))*.35*nr)*-1.,sn); }
        gN=normalize(vec3(((t.rg*255.-128.)/127.*mix(.35,1.,nr)*(1.-sn*.85)+tilt)*(1.-pud)*(1.-film*.55)+rip,1.)); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', 'if(vKind<.5||vKind>1.5&&vKind<2.5||vKind>4.5&&vKind<8.5) normal=normalize((viewMatrix*vec4(gN,0.)).xyz); else if(vKind>8.5){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), flatN=normalize(cross(sx,sy)), q=normalize(mix(normal,flatN,.20)), r1=cross(sy,q), r2=cross(q,sx); float det=dot(sx,r1); normal=normalize(abs(det)*q-sign(det)*(dFdx(gH)*r1+dFdy(gH)*r2)); normal=normalize(normal+(viewMatrix*vec4(gN.xy,0.,0.)).xyz*.3); } else normal=normalize(normal+(viewMatrix*vec4(gN.xy,0.,0.)).xyz*.6);');
  };
  ground.customProgramCacheKey = () => 'ground'; return shade(ground, { wet: 0 }); };
  const glyph = { value: glyphs() }, makePaint = (mine) => { const paintM = new THREE.MeshStandardMaterial({ roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  paintM.onBeforeCompile = (s) => {
    s.uniforms.uSurf = G.uSurf; s.uniforms.uOrg = mine.uOrg;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ink; attribute vec2 loc; varying float vInk; varying vec2 vQ, vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk=ink; vQ=position.xy; vL=loc;');
    s.uniforms.uGlyph = glyph;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uSurf; uniform sampler2D uGlyph; uniform vec4 uOrg; varying float vInk; varying vec2 vQ, vL;').replace('#include <map_fragment>', `{ vec2 P=vQ+uOrg.xy; vec4 t=texture(uSurf,vec3(P*.55,0.)); float w=vno(P*1.3)*.5+vno(P*7.)*.3+t.b*.45, ink=floor(vInk+.5), a=.95; vec3 c=vec3(.70,.70,.67); if(ink==1.) c=vec3(.68,.42,.035); else if(ink==3.){ c=vec3(.040,.215,.085)*(.75+.5*vno(P*.4)); a=.90; } else if(ink==4.){ c=vec3(.235,.050,.036)*(.75+.5*vno(P*.4)); a=.90; } else if(ink==5.){ float q=abs(fract((vL.x+vL.y)/2.2)-.5)*2.2; a*=1.-smoothstep(.10,.10+max(fwidth(q),.004),q); }
        else if(ink>5.5&&ink<7.5){ // a collar round a manhole: a square with soft corners cut into the road
          vec2 q=abs(vL)-(.62+.05*vno(P*.7)); float e=length(max(q+.12,0.))+min(max(q.x,q.y)+.12,0.)-.12+(vno(P*9.)-.5)*.035, px=max(fwidth(vL.x),fwidth(vL.y)), rm=1.-smoothstep(.0,.03+px,abs(e+.015)); c=ink<6.5?mix(vec3(.040,.040,.042),vec3(.075,.075,.076),smoothstep(.2,.8,vno(P*.31+7.))):vec3(.205,.200,.188); c*=.72+.56*t.b; c=mix(c,vec3(.022),rm*.6); a=(1.-smoothstep(-px*.5,px*.5+.004,e))*.94*smoothstep(.33,.36,length(vL)); diffuseColor=vec4(c*(1.-.38*uWet),a*(1.-uSnow*.9)); }
        else if(ink>9.5){ float g=ink-10.; vec2 u=vec2(mod(g,4.)+clamp(.5-vL.y,.01,.99),floor(g/4.)+clamp(.5-vL.x,.01,.99))/vec2(4.,2.); a*=texture2D(uGlyph,vec2(u.x,1.-u.y)).r; }
        if(ink==3.||ink==4.){ float old=smoothstep(.25,.80,vno(P*.11+40.)*.7+vno(P*.6+5.)*.3), wh=1.-smoothstep(.10,.50,abs(abs(vL.y)-.82)), dr=1.-smoothstep(.05,.5,abs(vL.y)), sc=smoothstep(.42,.86,vno(P*47.)*.42+vno(P*113.)*.20+t.b*.55); c=mix(c,vec3(dot(c,vec3(.40)))+vec3(.018,.018,.016),.10+.18*old+.22*wh); c*=1.-.16*dr*(.4+old); a*=1.-(.05+.10*old+.20*wh)*sc-.05*wh; } // broad coloured lanes wear along the two wheel tracks, stone by stone, and get dirty with oil between them
        if(ink<5.5||ink>9.5){ float use=smoothstep(.30,.72,vno(P*.057+9.))*.6+smoothstep(.35,.75,vno(P*.41+27.))*.4, bare=mix(.12,.40,use), chip=vno(P*23.)*.16+vno(P*57.)*.10; // here just repainted, there worn down to the stones by wheels
        diffuseColor.rgb=c*(.74+.38*t.b)*mix(1.04,.80,use)*(1.-.38*uWet); diffuseColor.a=a*smoothstep(bare,bare+.22,w+chip-.08)*(1.-uSnow*.9*smoothstep(.25,.5,vno(P*.5+3.)+uSnow*.2)); } if(diffuseColor.a<.01) discard; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.6,.2,uWet);');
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
    chunks.set(`${c.i},${c.j}`, c); for (const f of on.add) told.push(f, c); // the others (props, signs, trees, parked cars) hear of it a few at a time: tell()
  }
  /** Hands new blocks to everybody who waits for them, for about `ms`; the rest waits for the next frame, so that no single frame carries a whole block. */
  function tell(ms) { const t0 = performance.now(); let n = 0; while (n < told.length && (!n || performance.now() - t0 < ms)) { told[n](told[n + 1]); n += 2; } if (n) told.splice(0, n); }
  function drop(k, c) { chunks.delete(k); if (!c.ox) return; for (let i = told.length - 2; i >= 0; i -= 2) if (told[i + 1] === c) told.splice(i, 2); for (const f of on.drop) f(c); for (const b of c.big || []) if (b[3]) setCut(b[3], null); group.remove(c.body); c.body.geometry.dispose(); c.map.dispose(); c.sideMap.dispose(); pool.push(c.look); if (c.lines) { group.remove(c.lines); c.lines.geometry.dispose(); } }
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
    height: (x, y) => { const d = kerb(x, y); if (d > -0.4 && d < 1.7) { const R = get(x, y)?.ramps; if (R) for (let k = 0; k < R.length; k += 6) { const dx = x - R[k], dy = y - R[k + 1]; if (Math.abs(dx) > 2.6 || Math.abs(dy) > 2.6) continue; const c = Math.cos(R[k + 2]), s = Math.sin(R[k + 2]), u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c) - R[k + 3], dp = R[k + 4]; if (u < -0.35 || u > dp || v > R[k + 5]) continue; if (u < 0) return 0; return Math.max(0.012 + (KERB - 0.012) * u / dp, v > 0 ? KERB * v / R[k + 5] : 0); } } return d > 0.1 ? KERB : d < -0.1 ? 0 : KERB * (d + 0.1) * 5; }, // down the ramps at the corners
    get loading() { return pending.size + ready.length + told.length / 2; }, get near() { let n = 0; const [i, j] = chunkAt(lx, ly); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (chunks.get(`${i + a},${j + b}`)?.ox) n++; return n; },
    /** Is everything that stands within r metres there, with the old walls gone where new ones stand? */
    known(x, y, r) { tidy(); return around(x, y, r).every(Boolean); },
    ask, setRadius(r) { R = r; lx = 1e9; },
    update(x, y) {
      if (told.length) tell(this.near < 9 ? 12 : 3); else if (ready.length) { ready.sort((a, b) => (a.d ??= Math.hypot(a.ox + CS / 2 - x, a.oy + CS / 2 - y)) - (b.d ??= Math.hypot(b.ox + CS / 2 - x, b.oy + CS / 2 - y))); const c = ready.shift(), had = chunks.get(`${c.i},${c.j}`); if (had && !had.ox) { build(c); tidied = -1; } } // one per frame; walking away and back asks twice, the second answer is not needed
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
