// Blades of grass around your feet, where the ground is lawn, and in the cold months fallen leaves. One field that wraps around the walker; a small picture of the lawns near by says what stands.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { GN } from './build.js';

const N = 64, frac = (v) => v - Math.floor(v), rnd = (i, k) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453); // N: points per side of the lawn picture
const PLACE = /* glsl */ `attribute vec4 at; uniform sampler2D uMask; uniform vec4 uAt; uniform vec2 uMe; uniform float uTime, uSnow, uBare; varying vec3 vWpos, vN; varying vec3 vK;
  vec2 spot(){ float S=uAt.w*2.; return at.xy+S*floor((uMe-at.xy)/S+.5); } vec2 lawn(vec2 p){ return texture2D(uMask,(p-uAt.xy)*uAt.z+.5).rg; }
  // the same clouds of thin turf as in the ground below (streets.js)
  float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
  float turfN(vec2 P){ return vno(P*.4+20.)*.56+vno(P*1.7+3.)*.28+vno(P*6.1)*.16; }`;
export function createGrass({ low, streets, bare }) {
  const R = low ? 7 : 13, SIDE = low ? 62 : 136, COUNT = SIDE * SIDE, LEAVES = low ? 260 : 900, L = R * 2, group = new THREE.Group();
  const data = new Uint8Array(N * N * 2), mask = new THREE.DataTexture(data, N, N, THREE.RGFormat); mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.unpackAlignment = 1;
  const U = { ...W, uMask: { value: mask }, uAt: { value: new THREE.Vector4(0, 0, 1 / (L + 6), R) }, uMe: { value: new THREE.Vector2() }, uBare: bare }, defines = low ? { OUT2_OFF: 1 } : {};
  const seats = (n, k) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = rnd(i, k) * L; a[i * 4 + 1] = rnd(i, k + 1) * L; a[i * 4 + 2] = rnd(i, k + 2) * 6.283; a[i * 4 + 3] = rnd(i, k + 3); } return new THREE.InstancedBufferAttribute(a, 4); };
  const rows = (n) => { const a = seats(n * n, 7), v = a.array, d = L / n; for (let i = 0; i < n * n; i++) { v[i * 4] = ((i % n) + 0.1 + 0.8 * rnd(i, 7)) * d; v[i * 4 + 1] = (Math.floor(i / n) + 0.1 + 0.8 * rnd(i, 8)) * d; } return a; }; // evenly, so that no bald spots are left
  // a tuft: three crossed cards, each with a row of twelve blades cut out of it; edge: bearing of the card, place along it, tone
  const pos = [], edge = [], idx = []; for (let b = 0; b < 3; b++) { const a = (b / 3) * Math.PI + rnd(b, 1) * 0.5, k = pos.length / 3, l = 0.03 * (rnd(b, 2) - 0.2), o = (rnd(b, 3) - 0.5) * 0.09; for (const [u, z] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const w = 0.115 * u * (z ? 1.2 : 1), n = o + z * l; pos.push(Math.cos(a) * w - Math.sin(a) * n, Math.sin(a) * w + Math.cos(a) * n, z); edge.push(a, u * 0.5 + 0.5, rnd(b, 6)); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 3)); g.setAttribute('at', rows(SIDE)); g.setIndex(idx); g.instanceCount = COUNT;
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, defines, vertexShader: PLACE + /* glsl */ ` attribute vec3 edge; varying vec2 vB; varying float vD, vThin;
    void main(){ vec2 p=spot(); float d=distance(p,uMe), clump=vno(mod(p,512.)*1.7), few=fract(at.w*57.31), use=turfN(mod(p,4096.)); vec2 on=lawn(p); on.y=smoothstep(.3,.8,on.y);
      float m=smoothstep(.5,.62,on.x)*smoothstep(few*.75,few*.75+.25,(1.-smoothstep(uAt.w*.25,uAt.w*.98,d))*(1.-smoothstep(.62,.80,use+on.y*.17+few*.08))*(1.-.7*on.y)*(1.-.6*uSnow))*smoothstep(.72,.30,uSnow), /* tufts get fewer with the distance, not all at one line */ c=cos(at.z), s=sin(at.z), k=position.z, h=.072*(.62+.4*at.w+.5*clump*clump)*m, a=edge.x+at.z;
      vec2 q=mat2(c,s,-s,c)*position.xy; q+=vec2(sin(uTime*1.7+p.x*.9+p.y*.4),cos(uTime*1.3+p.y*.8))*.006*k*k;
      vWpos=vec3(p+q,.148+k*h); vB=vec2(edge.y*12.,k); vD=d; vK=vec3(k,fract(edge.z*13.+at.z*7.),.7+.35*clump+.25*at.w); vN=normalize(vec3(-sin(a)*.16,cos(a)*.16,1.)); vThin=smoothstep(.44,.70,use); gl_Position=m<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vWpos,1.); }`,
  fragmentShader: OUT2 + HEAD + /* glsl */ `varying vec3 vN, vK; varying vec2 vB; varying float vD, vThin; uniform float uBare;
    void main(){ float row=floor(vK.y*991.), y=1e3, r=0., i0=floor(vB.x), far=smoothstep(4.,11.,vD); // a card holds twelve blades: broad at the root, pointed, each leaning its own way, the outer ones shorter
      for(float k=-1.;k<=1.;k++){ float i=i0+k; if(i<0.||i>11.) continue; float q=hash2(vec2(i,row)), u=(i-5.5)/6., top=(.42+.58*q)*(1.-.62*u*u), h=vB.y/top; if(h>=1.) continue; float x=i+.5+(hash2(vec2(i,row+3.))-.5)*.9+(u*1.6+(hash2(vec2(i,row+7.))-.5)*2.4)*vB.y*vB.y; if(abs(vB.x-x)<max(.40*(1.-h*h),far*.5)&&h<y){ y=h; r=q; } }
      if(y>1.) discard; vec2 P=mod(vWpos.xy,4096.); float t=fract(r*17.), b1=vno(P*.09), b2=vno(P*.63+7.);
      vec3 fresh=mix(vec3(.052,.082,.022),vec3(.088,.122,.036),b2), dry=mix(vec3(.150,.132,.072),vec3(.108,.110,.050),b2), c=mix(fresh,dry,clamp(uBare*(.35+.55*b1)+vThin*.42,0.,1.)); c=mix(c,dry*1.4,step(.86,t)*.75)*(.8+.42*t)*vK.z; c=mix(c,vec3(.78,.81,.86),uSnow*.7);
      lit(c*mix(.80,1.36,vB.y),normalize(normalize(vN)+normalize(uEyeW-vWpos)*.26+uSunV*.26),1.,0.,mix(.74,1.,vB.y),0.); }` });
  // leaves: small folded cards lying on the lawn and blown a little way onto the paths
  const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, -0.1, -0.42, 0.16, 0.5, 0, 0.02, -0.1, 0.42, 0.2], 3)); lg.setAttribute('at', seats(LEAVES, 21)); lg.setIndex([0, 1, 2, 0, 2, 3]); lg.instanceCount = LEAVES;
  const leaf = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, defines, vertexShader: PLACE + /* glsl */ `
    void main(){ vec2 p=spot(); float d=distance(p,uMe), grd=lawn(p).x, on=step(.12+.4*fract(at.w*13.),grd)*step(d,uAt.w*.97)*step(.05,uBare), c=cos(at.z), s=sin(at.z), k=(.05+.05*at.w)*on; vec2 q=mat2(c,s,-s,c)*position.xy*k; vWpos=vec3(p+q,.156+.02*fract(at.w*31.)+position.z*k); vK=vec3(position.y,at.w,fract(at.w*57.)); float t=position.y>0.?1.:-1.; vN=normalize(vec3(-s*t*.45,c*t*-.45,1.)); gl_Position=on<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vWpos,1.); }`,
  fragmentShader: OUT2 + HEAD + /* glsl */ `varying vec3 vN, vK; void main(){ if(uSnow>.3) discard; vec3 c=mix(vec3(.20,.115,.045),vec3(.34,.21,.07),vK.z); c=mix(c,vec3(.13,.055,.03),step(.7,vK.y)); c*=1.-.35*smoothstep(.03,.0,abs(vK.x)); lit(c*(1.-.45*uWet),normalize(vN),mix(.75,.35,uWet),0.,.9,0.); }` });
  const mesh = new THREE.Mesh(g, mat), fall = new THREE.Mesh(lg, leaf); for (const m of [mesh, fall]) { m.frustumCulled = false; m.visible = false; group.add(m); } let sx = 1e9, sy = 0, ver = -1, n = 0;
  const woods = (x, y) => { const c = streets.get(x, y); if (!c?.map) return 0; const i = Math.min(GN, Math.max(0, Math.round((x - c.ox) / streets.H))), j = Math.min(GN, Math.max(0, Math.round((y - c.oy) / streets.H))); return Math.max(0, Math.min(1, THREE.DataUtils.fromHalfFloat(c.map.image.data[(j * (GN + 1) + i) * 4 + 2]) - 1)) * 255; }; // green above 1: woods
  return {
    group, mesh, fall,
    update({ player: p }) {
      if (p.z > 3.5) { if (mesh.visible) { mesh.visible = fall.visible = false; streets.G.uTurf.value.z = 0; sx = 1e9; } return; } U.uMe.value.set(p.x, p.y); /* from a roof or a platform nobody sees a blade */ streets.G.uTurf.value.set(p.x, p.y, mesh.visible ? 1 : 0, R); const v = streets.loading; if (Math.hypot(p.x - sx, p.y - sy) < 2.5 && (v === ver || ++n % 10)) return; sx = p.x; sy = p.y; ver = v; let any = false; const step = (L + 6) / N;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const t = streets.turf(sx + (i + 0.5 - N / 2) * step, sy + (j + 0.5 - N / 2) * step); const q = (j * N + i) * 2; data[q] = Math.max(0, Math.min(255, 128 + t * 128)); data[q + 1] = t > -0.6 ? woods(sx + (i + 0.5 - N / 2) * step, sy + (j + 0.5 - N / 2) * step) : 0; any ||= t > -0.6; } // 128 = the edge; the second number: how much it is woods
      mask.needsUpdate = true; U.uAt.value.x = sx; U.uAt.value.y = sy; mesh.visible = any; fall.visible = any && bare.value > 0.05;
    },
    dispose() { g.dispose(); lg.dispose(); mat.dispose(); leaf.dispose(); mask.dispose(); },
  };
}
