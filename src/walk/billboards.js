// Times Square: walls of moving signs. The adverts are for things that do not exist (posters.js).
// Every screen sits deep in a dark frame. Some run over several houses' widths or round a corner, and no two near each other show the same picture.
import * as THREE from 'three';
import { toLocal } from '../geo.js';
import { W } from './shade.js';
import { POSTERS, RECTS, drawPosters } from './posters.js';
const A = toLocal(-73.98690, 40.75540), B = toLocal(-73.98475, 40.75935), REACH = 105; // the bow tie, from 42 St to 47 St
const near = (x, y) => { const dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - A[0] - dx * t, y - A[1] - dy * t); };
const AX = [(B[0] - A[0]) / Math.hypot(B[0] - A[0], B[1] - A[1]), (B[1] - A[1]) / Math.hypot(B[0] - A[0], B[1] - A[1])], hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- which picture hangs where
/** Two pictures take turns on a screen. The pairs of one shape share no picture, so two screens with different pairs can never show the same. */
export const PAIRS = [[1, 1], [2, 1], [1, 2]].map(([w, h]) => { const l = POSTERS.map((p, i) => i).filter((i) => POSTERS[i][0] === w && POSTERS[i][1] === h), n = l.length >> 1; return l.slice(0, n).map((a, i) => [a, l[n + ((i + (n >> 1)) % n)]]); });
/** Gives a new screen the pair that is farthest from being seen next to itself. */
export function choose(b, all) { const L = PAIRS[b.shape]; let best = 0, bs = 1e9; for (let i = 0; i < L.length; i++) { let s = hash(b.seed, i) * 0.02; for (const o of all) { if (o === b || o.shape !== b.shape || o.pair !== i) continue; const d = Math.hypot(o.x - b.x, o.y - b.y, (o.z - b.z) * 0.8); s += 900 / (d * d + 30) + (d < 60 ? 0.3 : 0); } if (s < bs) { bs = s; best = i; } } b.pair = best; return b; }

// ---------------------------------------------------------------- where the screens hang
/** The screens of a row of fronts, five numbers each: both ends, seen from the street left and right, and the height. */
export function arrange(F) {
  const S = [], out = [], bands = []; for (let i = 0; i < F.length; i += 5) {
    const ax = F[i], ay = F[i + 1], bx = F[i + 2], by = F[i + 3], top = F[i + 4], l = Math.hypot(bx - ax, by - ay); if (l < 6.5 || top < 12) continue; const tx = (bx - ax) / l, ty = (by - ay) / l, nx = ty, ny = -tx, side = Math.abs(nx * AX[0] + ny * AX[1]) > 0.6; if (near((ax + bx) / 2, (ay + by) / 2) > (side ? 62 : REACH)) continue; // round the corner the signs soon end
    S.push({ ax, ay, bx, by, l, tx, ty, nx, ny, top, side, a: 0.2, b: l - 0.2, s: hash(Math.round(ax), Math.round(ay)) });
  }
  const put = (f, u, w, z, H, shape, o = {}) => { const m = u + w / 2, D = Math.min(0.75, 0.38 + w * 0.018); out.push({ x: f.ax + f.tx * m, y: f.ay + f.ty * m, z: z + H / 2, tx: f.tx, ty: f.ty, nx: f.nx, ny: f.ny, w, H, D, shape, seed: hash(f.ax + u, f.ay, z), u0: 0, u1: 1, joint: 0, pair: 0, side: f.side, ...o }); return out.at(-1); };
  // one screen round a corner: the picture runs on from one side to the other
  for (const f of S) for (const g of S) { if (f === g || Math.hypot(f.bx - g.ax, f.by - g.ay) > 0.8 || f.tx * g.ty - f.ty * g.tx < 0.6 || f.l < 9 || g.l < 9 || f.round || g.round || (f.side && g.side) || hash(f.bx | 0, f.by | 0) < 0.3) continue; const top = Math.min(f.top, g.top) - 1.5, z = 6.6; let W2 = Math.min(f.l * 0.75, 17) + Math.min(g.l * 0.75, 17); const H = Math.min(W2 / 2, top - z, 13); if (H < 5) continue; W2 = H * 2; const wf = Math.min(f.l * 0.75, Math.max(W2 - g.l * 0.75, W2 * 0.5)), wg = W2 - wf, seed = hash(f.bx, f.by), D = 0.6; f.round = g.round = true;
    const p = put(f, f.l - wf, wf + D, z, H, 1, { D, seed, u1: wf / W2, joint: 2 }), q = put(g, -D, wg + D, z, H, 1, { D, seed, u0: wf / W2, joint: 1, twin: p }); p.b = q; f.b = f.l - wf - 0.6; g.a = wg + 0.6; if (top - z - H > 9) for (const [e, a, w] of [[f, f.l - wf, wf], [g, 0, wg]]) if (w > 7) { const h = Math.min(w * 0.96, top - z - H - 1); if (h > 5) put(e, a + (w - h / 0.96) / 2, h / 0.96, z + H + 0.6, h, 0); } }
  for (const f of S) { // the rest in columns of different widths
    let u = f.a, k = 0; while (f.b - u > 6) { const r = hash(f.s * 91, k++), left = f.b - u; let w = r < 0.28 ? 9.5 : r < 0.62 ? 13.5 : r < 0.86 ? 19 : 27; if (left - w < 7) w = left > 32 ? left / 2 : left; const c = Math.min(w - 0.7, w * 0.95), x = u + (w - c) / 2, lim = Math.min(f.top - 1, 24 + hash(f.s, k) * 34); let z = 6 + hash(f.s, k, 3) * 1.2, j = 0; const z0 = z;
      while (j < 5) { const room = lim - z, q = hash(f.s * 7, k, j), can = [c * 0.96 <= room && c < 23, c * 0.5 <= room && c > 8.6, c * 1.92 <= room && c < 15]; let shape = q < 0.46 ? 0 : q < 0.66 ? 1 : 2; if (!can[shape]) shape = can[0] ? 0 : can[1] ? 1 : can[2] ? 2 : -1; if (shape < 0) break; const H = c * [0.96, 0.5, 1.92][shape]; if (hash(q * 31, j) > 0.07) put(f, x, c, z, H, shape); z += H + 0.45; j++; }
      if (!j && lim - z > 3.6) { const H = Math.min(lim - z, c * 0.5); put(f, x + (c - H * 2) / 2, H * 2, z, H, 1); z += H; j = 1; } if (j) bands.push([f.ax + f.tx * x, f.ay + f.ty * x, f.ax + f.tx * (x + c), f.ay + f.ty * (x + c), z0, z]); u += w; }
    if (f.side === false && f.l > 15 && hash(f.s, 5) < 0.5) put(f, 0.3, f.l - 0.6, 4.75, 1.05, 3, { D: 0.36, pair: Math.floor(hash(f.s, 8) * 4) }); // news runs along under them
  }
  for (const b of out) if (b.joint) bands.push([b.x - b.tx * b.w / 2, b.y - b.ty * b.w / 2, b.x + b.tx * b.w / 2, b.y + b.ty * b.w / 2, b.z - b.H / 2, b.z + b.H / 2]); return { boards: out, bands };
}

const GAIN = 5; // how strongly the screens light the street
const SHEEN = 2.8; // and how bright they stand in it when it is wet
const LOOK = /* glsl */ `uniform sampler2D map; uniform vec4 uR[${RECTS.length}]; uniform float uTime; float hs(float a){ return fract(sin(a*91.7)*4375.5); }
vec3 pic(int i,vec2 u,vec2 dx,vec2 dy){ vec4 r=uR[i]; return textureGrad(map,r.xy+clamp(u,.004,.996)*r.zw,dx*r.zw,dy*r.zw).rgb; }
/** Which two pictures, and how far the change from one to the other has come: x new, y old, z 0..1. */
vec3 turn(vec4 s){ float T=uTime/(8.+6.*hs(s.x))+hs(s.x*3.1)*2., i=floor(T); bool k=mod(i,2.)<1.; return vec3(k?s.y:s.z,k?s.z:s.y,smoothstep(0.,.08,fract(T))); }`;
export function createBillboards({ streets, lamps, low, solids = null }) {
  const group = new THREE.Group(), MAX = 420, tiles = new Map(), light = POSTERS.map((p) => new THREE.Color(p[2])); let tex = null, mesh = null, dirty = false, stock = [];
  const U = { map: { value: null }, uR: { value: RECTS.map((r) => new THREE.Vector4(...r)) }, uTime: W.uTime, uDark: W.uDark, uHaze: W.uHaze, uHazeK: W.uHazeK };
  function begin() { // drawn the first time somebody comes near
    tex = new THREE.CanvasTexture(drawPosters(low ? 224 : 400)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.flipY = false; tex.wrapS = THREE.RepeatWrapping; U.map.value = tex;
    // a frame as deep as an arm and the screen a hand's breadth inside it. Corners are given as sides (-1, 1) and how far in from the edge they lie.
    const P = [], N = [], Q = [], I = [], quad = (c, n, part) => { const b = P.length / 3; for (const [x, y, z, e] of c) { P.push(x, y, z); N.push(...n); Q.push(e, part); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }; // y: 0 the wall, 1 the front, 2 the screen
    for (const [n, a, b] of [[[1, 0, 0], [1, -1], [1, 1]], [[-1, 0, 0], [-1, 1], [-1, -1]], [[0, 0, 1], [1, 1], [-1, 1]], [[0, 0, -1], [-1, -1], [1, -1]]]) { quad([[a[0], 0, a[1], 0], [b[0], 0, b[1], 0], [b[0], 1, b[1], 0], [a[0], 1, a[1], 0]], n, 0); quad([[a[0], 1, a[1], 0], [b[0], 1, b[1], 0], [b[0], 1, b[1], 1], [a[0], 1, a[1], 1]], [0, 1, 0], 1); quad([[a[0], 1, a[1], 1], [b[0], 1, b[1], 1], [b[0], 2, b[1], 1], [a[0], 2, a[1], 1]], n.map((v) => -v), 2); } quad([[-1, 2, -1, 1], [1, 2, -1, 1], [1, 2, 1, 1], [-1, 2, 1, 1]], [0, 1, 0], 3);
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); geo.setIndex(I); for (const k of ['aP', 'aQ', 'aS', 'aU']) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); // middle and direction; width, height, depth, open side; seed and pictures; share of the picture
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: `attribute vec4 aP,aQ,aS,aU; varying vec2 q; varying vec3 n; flat varying vec4 vQ,vS,vU; flat varying float vPart; varying float vD; void main(){ float c=cos(aP.w),s=sin(aP.w), b=clamp(.034*min(aQ.x,aQ.y),.07,.26)*uv.x, open=(aQ.w>.5&&aQ.w<1.5&&position.x<0.)||(aQ.w>1.5&&position.x>0.)?0.:1.; vec2 h=vec2(aQ.x*.5-b*open,aQ.y*.5-b);
        bool corner=aQ.w>.5; vec3 p=vec3(position.x*h.x,position.y<.5?0.:position.y<1.5||corner?aQ.z:aQ.z-min(.24,.35*aQ.z),position.z*h.y); q=vec2(position.x,-position.z)*.5+.5; vQ=aQ; vS=aS; vU=aU; vPart=uv.y; n=vec3(c*normal.x+s*normal.y,s*normal.x-c*normal.y,normal.z); vec4 w=vec4(aP.x+c*p.x+s*p.y,aP.y+s*p.x-c*p.y,aP.z+p.z,1.); vec4 v=viewMatrix*w; vD=length(v.xyz); gl_Position=projectionMatrix*v; if(open<.5&&uv.y<.5&&abs(normal.x)>.5) gl_Position=vec4(2.,2.,2.,1.); }`, // two screens that meet at a corner have no side there
      fragmentShader: `${LOOK} uniform float uDark; uniform vec4 uHaze,uHazeK; varying vec2 q; varying vec3 n; flat varying vec4 vQ,vS,vU; flat varying float vPart; varying float vD;
        void main(){ vec3 c; vec2 u=vec2(mix(vU.x,vU.y,q.x),q.y); vec3 t=turn(vS); int a=int(t.x+.5), b=int(t.y+.5);
          if(vU.z>.5){ u.x=u.x*vU.w+uTime*.06; vec2 dx=dFdx(u),dy=dFdy(u); vec4 r=uR[int(vS.y+.5)]; c=textureGrad(map,vec2(u.x,r.y+clamp(u.y,.03,.97)*r.w),dx*r.zw,dy*r.zw).rgb*1.2; }
          else { u=(u-.5)*.965+.5+vec2(sin(uTime*.21+vS.x*9.),cos(uTime*.17+vS.x*5.))*.012; vec2 dx=dFdx(u),dy=dFdy(u); float w=hs(vS.x*5.)<.5?u.x:u.y, f=t.z; c=mix(pic(b,u+vec2(f*f*.12*step(.5,hs(vS.x*7.)),0.),dx,dy),pic(a,u,dx,dy),smoothstep(w-.03,w+.03,f*1.06)); float sw=exp(-pow((fract(uTime*.09+vS.x)*3.-u.x-q.y*.4)*5.,2.)); c*=1.+.3*sw; }
          if(vPart>2.5){ vec2 g=fract(q*vQ.xy*22.)-.5; float px=max(fwidth(q.x)*vQ.x,fwidth(q.y)*vQ.y)*22.; c*=mix(1.35*smoothstep(.62,.2,length(g)),1.,smoothstep(.25,.7,px)); vec2 e=min(q,1.-q)*vQ.xy; if(vQ.w>.5) e.x=vQ.w<1.5?(1.-q.x)*vQ.x:q.x*vQ.x; c*=.8+.2*smoothstep(0.,.35,min(e.x,e.y)); c*=mix(1.05,1.15,uDark); }
          else { vec3 m=textureLod(map,uR[a].xy+clamp(u,.1,.9)*uR[a].zw,5.).rgb; float day=1.-uDark; c=vec3(.012)+vec3(.085,.09,.1)*day*(.55+.45*max(n.z,0.)+.25*max(dot(n.xy,vec2(.4,-.6)),0.)); c+=m*(vPart>1.5?.34:vPart>.5?.035:.0); } // dark metal, and inside the frame the glow of the picture
          float h=max(0.,(vD-uHazeK.x)*uHazeK.y); c=mix(c,uHaze.rgb,1.-exp(-h*sqrt(h)-h*.35)); gl_FragColor=vec4(c,1.); }` });
    mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; group.add(mesh);
  }
  // The boards hang on the street fronts of the real houses; where there are none (plain walls), on the fronts of the map. F: five numbers a front, both ends and the height.
  /** A front of many small steps and corners gets one plane before it, as wide screens do. t runs along the square, v away from its middle. */
  function bridge(F) {
    const S = [[], []], big = [], out = [], T = (x, y) => (x - A[0]) * AX[0] + (y - A[1]) * AX[1], V = (x, y) => (x - A[0]) * AX[1] - (y - A[1]) * AX[0];
    for (let i = 0; i < F.length; i += 5) { const t0 = T(F[i], F[i + 1]), t1 = T(F[i + 2], F[i + 3]), v0 = V(F[i], F[i + 1]), v1 = V(F[i + 2], F[i + 3]), q = { a: Math.min(t0, t1), b: Math.max(t0, t1), v: (v0 + v1) / 2, near: Math.min(Math.abs(v0), Math.abs(v1)), top: F[i + 4] }; if (F[i + 4] < 12) continue; if (Math.hypot(t1 - t0, v1 - v0) < 6.5) S[q.v > 0 ? 1 : 0].push(q); else if (q.b - q.a > 5) big.push(q); }
    for (const [side, l] of S.entries()) { l.sort((p, q) => p.a - q.a); let run = []; const end = () => { if (run.length > 2) { const a = run[0].a, b = Math.max(...run.map((q) => q.b)), v = (side ? 1 : -1) * (Math.min(...run.map((q) => q.near)) - 0.1), top = run.map((q) => q.top).sort((p, q) => p - q)[run.length >> 1]; if (b - a > 8 && Math.abs(v) < REACH && !big.some((q) => q.v > 0 === side > 0 && Math.min(q.b, b) - Math.max(q.a, a) > (b - a) * 0.4 && Math.abs(q.v) < Math.abs(v) + 14)) { const at = (t) => [A[0] + AX[0] * t + AX[1] * v, A[1] + AX[1] * t - AX[0] * v], p = at(a), q = at(b); out.push(...(side ? [...q, ...p] : [...p, ...q]), top); } } run = []; };
      for (const q of l) { if (run.length && (q.a - Math.max(...run.map((r) => r.b)) > 8 || Math.abs(q.near - run.at(-1).near) > 7)) end(); run.push(q); } end(); }
    return out;
  }
  function hang(key, F0, ox = 0, oy = 0) {
    const F = []; for (let i = 0; i < F0.length; i += 5) F.push(F0[i] + ox, F0[i + 1] + oy, F0[i + 2] + ox, F0[i + 3] + oy, F0[i + 4]); F.push(...bridge(F)); const { boards, bands } = arrange(F); if (!boards.length) return;
    const G = new Map(); for (const b of boards) { if (b.shape === 3) continue; if (b.twin) b.pair = b.twin.pair; else choose(b, stock); stock.push(b); const [i, j] = PAIRS[b.shape][b.pair], k = `${Math.round(b.x)},${Math.round(b.y)}`, area = b.w * b.H; let g = G.get(k); if (!g) G.set(k, (g = { b, a: 0, r: 0, g: 0, b2: 0, z: 0, w: 0 })); const p = light[i], q = light[j]; g.a += area; g.r += (p.r + q.r) * area; g.g += (p.g + q.g) * area; g.b2 += (p.b + q.b) * area; g.w = Math.max(g.w, b.w); }
    // every column of screens lights the street as one tall bright wall
    const L = []; for (const g of G.values()) { const k = (GAIN * Math.min(1.5, 0.35 + g.a / 220)) / (2 * g.a); L.push([g.b.x + g.b.nx, g.b.y + g.b.ny, 46, g.r * k, g.g * k, g.b2 * k, g.b.nx, g.b.ny, g.w / 2]); }
    tiles.set(key, boards); lamps.add(`b${key}`, L); backs.set(key, bands); dirty = true;
  }
  const backs = new Map(), hung = new Set(), drop = (key) => { const L = tiles.get(key); if (!L) return; tiles.delete(key); const gone = new Set(L); stock = stock.filter((b) => !gone.has(b)); lamps.drop(`b${key}`); backs.delete(key); dirty = true; }; let wait = 0;
  if (!solids) { streets.on.add.push((c) => { const F = []; for (let i = 0; i < c.fronts.length; i += 11) F.push(...c.fronts.slice(i, i + 5)); hang(`${c.i},${c.j}`, F); }); streets.on.drop.push((c) => drop(`${c.i},${c.j}`)); }
  function watch(dt) { if (!solids || (wait -= dt) > 0) return; wait = 0.4; for (const k of hung) if (!solids.chunks.has(k)) { hung.delete(k); drop(k); } for (const [k, c] of solids.chunks) if (!hung.has(k)) { hung.add(k); if (c.fronts?.length && near(c.x + 58, c.y + 58) < REACH + 90) hang(k, c.fronts, c.x, c.y); } }
  function show() {
    const { aP, aQ, aS, aU } = mesh.geometry.attributes; let n = 0; for (const L of tiles.values()) for (const b of L) if (n < MAX) { const [i, j] = b.shape === 3 ? [POSTERS.length + b.pair, POSTERS.length + b.pair] : PAIRS[b.shape][b.pair]; aP.setXYZW(n, b.x, b.y, b.z, Math.atan2(b.ty, b.tx)); aQ.setXYZW(n, b.w, b.H, b.D, b.joint); aS.setXYZW(n, b.seed, i, j, 0); aU.setXYZW(n++, b.u0, b.u1, b.shape === 3 ? 1 : 0, b.w / b.H / (POSTERS.length ? 32 : 1)); }
    mesh.geometry.instanceCount = n; mesh.visible = n > 0; for (const a of [aP, aQ, aS, aU]) a.needsUpdate = true;
  }
  // ---------------------------------------------------------------- the screens on wet ground: each one drawn out towards the viewer into a long band of its colours
  const K = low ? 6 : 12, B0 = [], B1 = [], B2 = [], B3 = [], slots = Array.from({ length: K }, () => ({ b: null, w: 0, on: false })); for (let i = 0; i < K; i++) { B0.push(new THREE.Vector4()); B1.push(new THREE.Vector4()); B2.push(new THREE.Vector4()); B3.push(new THREE.Vector4()); }
  const wetM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, uniforms: { map: U.map, uR: U.uR, uTime: W.uTime, uEyeW: W.uEyeW, uK: { value: 0 }, b0: { value: B0 }, b1: { value: B1 }, b2: { value: B2 }, b3: { value: B3 } }, vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${LOOK} uniform vec3 uEyeW; uniform float uK; uniform vec4 b0[${K}],b1[${K}],b2[${K}],b3[${K}]; varying vec3 vP; float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); } float cum(float x){ return x/sqrt(1.+x*x); }
      void main(){ vec3 V=vP-uEyeW; float L=length(V.xy), m=-V.z/max(L,.1); vec2 d=V.xy/max(L,.1); vec3 sum=vec3(0.); if(m<=0.||L>120.) discard; vec2 g=mod(vP.xy,512.); float n=vn(g*7.), n2=vn(g*vec2(1.3,1.1)), rough=.10+.45*m+.05*n2; // the rough wet road tilts the mirror image up and down far more than sideways
        for(int i=0;i<${K};i++){ float w=b1[i].w; if(w<=0.) continue; vec2 t=b1[i].xy, nn=vec2(t.y,-t.x); float dn=dot(d,nn); if(dn>-.04) continue; float k=dot(b0[i].xy-vP.xy,nn)/dn; if(k<.5) continue;
          float W=b0[i].w, s=dot(vP.xy+d*k-b0[i].xy,t)/W+.5+(n-.5)*.05*k*m/W, e=(.012+.22*rough*m)*k/W; float a=smoothstep(-e,e,s)*smoothstep(-e,e,1.-s); if(a<=0.) continue;
          float z0=b0[i].z-b1[i].z*.5-vP.z, z1=z0+b1[i].z; a*=.5*(cum((z1/k-m)/rough)-cum((z0/k-m)/rough)); vec3 q=turn(b2[i]); vec2 u=vec2(mix(b3[i].x,b3[i].y,clamp(s,.04,.96)),1.-clamp((m*k-z0)/b1[i].z,.12,.88)); vec4 r0=uR[int(q.x+.5)], r1=uR[int(q.y+.5)];
          sum+=mix(textureLod(map,r1.xy+u*r1.zw,4.4).rgb,textureLod(map,r0.xy+u*r0.zw,4.4).rgb,q.z)*a*w*smoothstep(-.04,-.2,dn); }
        float f=1.-m/sqrt(1.+m*m); f*=f*f; sum*=(.05+.8*f)*uK*(.72+.56*n)*(.8+.4*n2)*smoothstep(120.,60.,L); gl_FragColor=vec4(min(sum,vec3(3.)),1.); }` });
  const floors = new Map(), cone = new THREE.Vector3(); let pick = 0;
  function mirror(ctx) {
    const wet = ctx.wet ?? W.uWet.value, on = mesh?.visible && wet > 0.2 && W.uSnow.value < 0.6 && W.uUnder.value < 0.5, P = ctx.player; const k = on ? Math.min(1, (wet - 0.2) / 0.5) * (0.12 + 0.88 * W.uDark.value) * (1 - W.uSnow.value) * SHEEN : 0; wetM.uniforms.uK.value = k;
    if (k > 0.004 && (pick -= ctx.dt) < 0) { pick = 0.25; ctx.camera.getWorldDirection(cone); const l = Math.hypot(cone.x, cone.y) || 1, fx = cone.x / l, fy = cone.y / l, best = []; for (const L of tiles.values()) for (const b of L) { b.see = 0; if (b.shape === 3) continue; const dx = b.x - P.x, dy = b.y - P.y, D = Math.hypot(dx, dy), face = -(dx * b.nx + dy * b.ny) / (D || 1); if (D > 150 || face < 0.05 || (dx * fx + dy * fy) / (D || 1) < 0.35) continue; b.see = (b.w * b.H * (face + 0.15)) / (D * D + 60) * (b.z < 40 ? 1 : 0.5); best.push(b); }
      best.sort((p, q) => q.see - p.see); let n = 0; for (const s of slots) s.on = false; for (const b of best) { if (n >= K) break; if (streets.clear(P.x, P.y, b.x + b.nx * 2.5, b.y + b.ny * 2.5) < 0.96) continue; n++; const s = slots.find((q) => q.b === b) || slots.find((q) => q.w <= 0 && !q.on && (!q.b || !best.slice(0, K).includes(q.b))); if (s) { if (s.b !== b) { s.b = b; s.w = 0; } s.on = true; } } }
    for (let i = 0; i < K; i++) { const s = slots[i], b = s.b; s.w = Math.max(0, Math.min(1, s.w + (s.on && on ? ctx.dt : -ctx.dt) * 2)); if (b) { const [p, q] = PAIRS[b.shape][b.pair]; B0[i].set(b.x + b.nx * b.D, b.y + b.ny * b.D, b.z, b.w); B1[i].set(b.tx, b.ty, b.H, s.w); B2[i].set(b.seed, p, q, 0); B3[i].set(b.u0, b.u1, 0, 0); if (s.w <= 0 && !s.on) s.b = null; } else B1[i].w = 0; }
    for (const [c, f] of floors) if (k <= 0.004 || streets.chunks.get(`${c.i},${c.j}`) !== c || !c.body) { f.removeFromParent(); floors.delete(c); }
    if (k > 0.004) for (const c of streets.chunks.values()) { if (!c.body || c.ox == null) continue; let f = floors.get(c); const D = Math.hypot(c.ox + 58 - P.x, c.oy + 58 - P.y); if (!f && D < 170) { f = new THREE.Mesh(c.body.geometry, wetM); f.position.copy(c.body.position); f.renderOrder = 5; f.updateMatrixWorld(); group.add(f); floors.set(c, f); } if (f) f.visible = D < 170; }
  }
  return { group, tiles, update(ctx) { watch(ctx?.dt ?? 0.016); if (dirty) { dirty = false; solids?.setPanels([...backs.values()].flat()); if (tiles.size || mesh) { if (!mesh) begin(); show(); } } if (mesh && ctx?.player && ctx.camera) mirror(ctx); } };
}
