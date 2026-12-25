// Blades of grass around your feet, where the ground is lawn, and in the cold months fallen leaves. One field that wraps around the walker; a small picture of the lawns near by says what stands.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from './shade.js';
import { GN } from './build.js';
import { MAT } from './mat/index.js';
import { LAWN } from './ground/glsl.js';
import { PAGE } from './ground/cells.js';

const N = 64, frac = (v) => v - Math.floor(v), rnd = (i, k) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453); // N: points per side of the lawn picture
const PLACE = /* glsl */ `attribute vec4 at; uniform sampler2D uMask; uniform vec4 uAt; uniform vec2 uMe; uniform float uTime, uSnow, uBare; varying vec3 vWpos, vN; varying vec3 vK;
  vec2 spot(){ float S=uAt.w*2.; return at.xy+S*floor((uMe-at.xy)/S+.5); } vec2 lawn(vec2 p){ return texture2D(uMask,(p-uAt.xy)*uAt.z+.5).rg; }
  // the same clouds of thin turf as in the ground below (streets.js)
  float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
  float turfN(vec2 P){ return vno(P*.4+20.)*.56+vno(P*1.7+3.)*.28+vno(P*6.1)*.16; }`;
export function createGrass({ low, streets, bare }) {
  // The ground below is a picture of the same grass (ground.py, turf). Blades only stand where one sees them stand: a step or two away, thin and short as a lawn is in the city, and they sink into the picture before one could count them.
  const R = low ? 4.5 : 7.5, SIDE = low ? 56 : 112, COUNT = SIDE * SIDE, LEAVES = low ? 240 : 900, L = R * 2, FAR = low ? 9 : 15, group = new THREE.Group();
  const data = new Uint8Array(N * N * 2), mask = new THREE.DataTexture(data, N, N, THREE.RGFormat); mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.unpackAlignment = 1;
  const G = streets.G, U = { ...W, uMask: { value: mask }, uAt: { value: new THREE.Vector4(0, 0, 1 / (FAR * 2 + 6), R) }, uMe: { value: new THREE.Vector2() }, uBare: bare, uSurf: G.uSurf || { value: null }, uFrost: G.uFrost || { value: 0 }, uGndA: MAT.uGndA }, UL = { ...U, uAt: { value: new THREE.Vector4(0, 0, 1 / (FAR * 2 + 6), FAR) } }, defines = low ? { OUT2_OFF: 1 } : {};
  const seats = (n, k, l = L) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = rnd(i, k) * l; a[i * 4 + 1] = rnd(i, k + 1) * l; a[i * 4 + 2] = rnd(i, k + 2) * 6.283; a[i * 4 + 3] = rnd(i, k + 3); } return new THREE.InstancedBufferAttribute(a, 4); };
  const rows = (n) => { const a = seats(n * n, 7), v = a.array, d = L / n; for (let i = 0; i < n * n; i++) { v[i * 4] = ((i % n) + rnd(i, 7)) * d; v[i * 4 + 1] = (Math.floor(i / n) + rnd(i, 8)) * d; } return a; }; // evenly, so that no bald spots are left
  // a tuft: two cards that cross, leaning apart, each with a row of twenty blades cut out of it; edge: bearing of the card, place along it, tone
  const pos = [], edge = [], idx = []; for (let b = 0; b < 2; b++) { const a = b * 1.4 + rnd(b, 1) * 0.5, k = pos.length / 3, l = b ? 0.03 : -0.026; for (const [u, z] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const w = 0.092 * u * (z ? 1.12 : 1), n = (b - 0.5) * 0.03 + z * l; pos.push(Math.cos(a) * w - Math.sin(a) * n, Math.sin(a) * w + Math.cos(a) * n, z); edge.push(a, u * 0.5 + 0.5, rnd(b, 6)); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 3)); g.setAttribute('at', rows(SIDE)); g.setIndex(idx); g.instanceCount = COUNT;
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, defines, vertexShader: 'precision highp sampler2DArray; uniform sampler2DArray uSurf;' + LAWN + PLACE + /* glsl */ ` attribute vec3 edge; varying vec2 vB; varying float vD; varying vec3 vC;
    void main(){ vec2 p=spot(), P=mod(p,4096.); float d=distance(p,uMe), clump=vno(P*1.3), few=fract(at.w*57.31), use=turfN(P); vec2 on=lawn(p); on.y=smoothstep(.3,.8,on.y);
      float m=smoothstep(.5,.60,on.x)*(1.-smoothstep(uAt.w*(.35+.40*few),uAt.w*(.55+.42*few),d))*(1.-smoothstep(.56,.74,use+on.y*.17+few*.12))*(1.-.7*on.y)*(1.-.6*uSnow)*smoothstep(.72,.30,uSnow), c=cos(at.z), s=sin(at.z), k=position.z, h=mix(.050,.036,min(uBare*1.6,1.))*(.62+.40*at.w+.62*clump*clump)*m, a=edge.x+at.z;
      vec2 q=mat2(c,s,-s,c)*position.xy; q+=vec2(sin(uTime*1.7+p.x*.9+p.y*.4),cos(uTime*1.3+p.y*.8))*.004*k*k;
      vWpos=vec3(p+q,.149+k*h); vB=vec2(edge.y*20.,k); vD=d; vK=vec3(k,fract(edge.z*13.+at.z*7.),.86+.28*at.w); vN=normalize(vec3(-sin(a)*.22,cos(a)*.22,1.)); vC=lawnTint(textureLod(uSurf,vec3(P/37.,0.),0.),smoothstep(.44,.70,use),uBare); /*hill:drape*/gl_Position=m<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vWpos,1.); }`,
  fragmentShader: OUT2 + HEAD + /* glsl */ `varying vec3 vN, vK, vC; varying vec2 vB; varying float vD; uniform float uBare, uFrost;
    void main(){ float row=floor(vK.y*991.), y=1e3, r=0., e=0., i0=floor(vB.x), pw=fwidth(vB.x)*.5; // a card holds twenty blades: three millimetres wide, pointed, each leaning its own way; one thinner than a pixel is drawn a pixel wide, but not every one of them
      for(float k=-1.;k<=1.;k++){ float i=i0+k; if(i<0.||i>19.) continue; float q=hash2(vec2(i,row)), u=(i-9.5)/10., top=(.30+.70*q*q)*(1.-.45*u*u), h=vB.y/top; if(h>=1.) continue; float x=i+.5+(hash2(vec2(i,row+3.))-.5)*.9+(u*1.2+(hash2(vec2(i,row+7.))-.5)*4.6)*vB.y*vB.y, w=.20*(1.-h*h)+.02; if(hash2(vec2(i+31.,row))>w/max(pw,1e-3)*1.25) continue; w=max(w,pw); if(abs(vB.x-x)<w&&h<y){ y=h; r=q; e=(vB.x-x)/w; } }
      if(y>1.) discard; float t=fract(r*17.), t2=fract(r*53.); // most are green, some straw to the tip, some only at the tip
      vec3 c=vC*mix(vec3(.82,.94,.86),vec3(1.08,1.,1.06),t2)*(.70+.50*t)*vK.z, straw=mix(vC*vec3(1.45,1.22,1.30),vec3(.118,.099,.070),.6)*(.7+.5*t2); float dr=step(.90-.22*uBare,t)*.85; c=mix(c,straw,max(dr,.6*smoothstep(.62,1.,y)*step(.45,t2)*(.3+uBare))); c*=1.+.18*e; c=mix(c,vec3(.50,.54,.58),uFrost*.42*smoothstep(.15,.9,y)); c=mix(c,vec3(.78,.81,.86),uSnow*.7);
      c*=1.+.75*pow(max(dot(normalize(vWpos-uEyeW),uSunV),0.),2.); /* seen towards the sun a blade glows, it does not go black */ vec3 gn=normalize(normalize(vN)+normalize(uEyeW-vWpos)*.22); gn=normalize(gn+uSunV*max(0.,max(uSunV.z,0.)+.12-dot(gn,uSunV))); /* light goes through a blade: it never has less of the sun than the lawn it stands in */ lit(c*mix(.72,1.14,y),gn,mix(.92,.55,uWet),0.,mix(.78,1.,y),0.); }` });
  // fallen leaves: the pictures of the streets' own leaves (page of ground.py) on small curled cards, where the wind has left them
  const lp = [], lu = [], li = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const u = i / 2, v = j; lp.push(u - 0.5, v - 0.5, i === 1 ? 0 : 0.15 + 0.08 * ((i + j) % 2)); lu.push(u, v); if (i && j) { const k = lp.length / 3 - 1; li.push(k - 4, k - 3, k, k - 4, k, k - 1); } }
  const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2)); lg.setAttribute('at', seats(LEAVES, 21, FAR * 2)); lg.setIndex(li); lg.instanceCount = LEAVES;
  const leaf = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: UL, defines, vertexShader: PLACE + /* glsl */ ` varying vec3 vU;
    void main(){ vec2 p=spot(), P=mod(p,4096.); float d=distance(p,uMe), grd=lawn(p).x, on=step(.12+.4*fract(at.w*13.),grd)*step(d,uAt.w*.97)*step(.05,uBare)*step(fract(at.w*37.),smoothstep(.20,.62,vno(P*.23+9.)*.65+vno(P*.9)*.35)), c=cos(at.z), s=sin(at.z), k=(.075+.055*fract(at.w*71.))*on*smoothstep(uAt.w*.97,uAt.w*.80,d), cv=.25+1.3*fract(at.w*19.); vec2 q=mat2(c,s,-s,c)*position.xy*vec2(1.,1.-.22*cv*abs(position.x))*k;
      float n=floor(fract(at.w*131.)*11.99); n=n>9.5?n+2.:n; vU=vec3((vec2(mod(n,4.),floor(n/4.))+vec2(uv.x,1.-uv.y))*.25,${PAGE.leaves}.); // n: sixteen fields, the compound leaf, the twig and the heap left out
      vWpos=vec3(p+q,.158+.016*fract(at.w*31.)*step(.5,grd)+position.z*k*cv); vK=vec3(position.y,at.w,fract(at.w*57.)); float t=position.x*cv*.55; vN=normalize(vec3(-c*t,-s*t,1.)); /*hill:drape*/gl_Position=on<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vWpos,1.); }`,
  fragmentShader: 'precision highp sampler2DArray; uniform sampler2DArray uGndA;\n' + OUT2 + HEAD + /* glsl */ `varying vec3 vN, vK, vU; void main(){ if(uSnow>.3) discard; vec4 a=texture(uGndA,vU); if(a.a<.72) discard; vec3 c=mix(a.rgb,vec3(dot(a.rgb,vec3(.4,.5,.1)))*vec3(1.35,1.,.68),.35+.4*fract(vK.y*91.))*(.62+.5*vK.z); if(!gl_FrontFacing) c=mix(c,vec3(dot(c,vec3(.33))),.4)*1.25; lit(c*(1.-.5*uWet),normalize(vN)*(gl_FrontFacing?1.:-1.),mix(.70,.32,uWet),0.,.9,0.); }` });
  const mesh = new THREE.Mesh(g, mat), fall = new THREE.Mesh(lg, leaf); for (const m of [mesh, fall]) { m.frustumCulled = false; m.visible = false; group.add(m); } let sx = 1e9, sy = 0, ver = -1, n = 0;
  const woods = (x, y) => { const c = streets.get(x, y); if (!c?.map) return 0; const i = Math.min(GN, Math.max(0, Math.round((x - c.ox) / streets.H))), j = Math.min(GN, Math.max(0, Math.round((y - c.oy) / streets.H))); return Math.max(0, Math.min(1, THREE.DataUtils.fromHalfFloat(c.map.image.data[(j * (GN + 1) + i) * 4 + 2]) - 1)) * 255; }; // green above 1: woods
  return {
    group, mesh, fall,
    update({ player: p, env, weather }) {
      if (p.z > 3.5) { if (mesh.visible) { mesh.visible = fall.visible = false; streets.G.uTurf.value.z = 0; sx = 1e9; } return; } U.uMe.value.set(p.x, p.y); if (G.uFrost && env) { const h = env.altDeg ?? 30, c = weather?.wet || 0; G.uFrost.value = bare.value > 0.3 && env.sunDir.x > 0 && h < 11 ? Math.min(1, (11 - h) / 8) * (1 - Math.min(1, c * 3)) : 0; } /* from a roof or a platform nobody sees a blade */ streets.G.uTurf.value.set(p.x, p.y, mesh.visible ? 1 : 0, R); const v = streets.loading; if (Math.hypot(p.x - sx, p.y - sy) < 2.5 && (v === ver || ++n % 10)) return; sx = p.x; sy = p.y; ver = v; let any = false; const step = (FAR * 2 + 6) / N;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const t = streets.turf(sx + (i + 0.5 - N / 2) * step, sy + (j + 0.5 - N / 2) * step); const q = (j * N + i) * 2; data[q] = Math.max(0, Math.min(255, 128 + t * 128)); data[q + 1] = t > -0.6 ? woods(sx + (i + 0.5 - N / 2) * step, sy + (j + 0.5 - N / 2) * step) : 0; any ||= t > -0.6; } // 128 = the edge; the second number: how much it is woods
      mask.needsUpdate = true; U.uAt.value.x = UL.uAt.value.x = sx; U.uAt.value.y = UL.uAt.value.y = sy; mesh.visible = any; fall.visible = any && bare.value > 0.05;
    },
    dispose() { g.dispose(); lg.dispose(); mat.dispose(); leaf.dispose(); mask.dispose(); },
  };
}
