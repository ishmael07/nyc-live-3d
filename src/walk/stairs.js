// The stairs of the subway in the sidewalk, near by: an opening with its stone, railings, signs and lamps, and below it real steps between tiled walls down to a short lit passage.
// Measured on the entrance of 23 St (F, M): posts 0.16 m wide and 1.24 m high, a sign 1.39 m wide on the closed end, a gate 2.9 m high. Where the stairs lie and how large they are comes from the city's survey (scripts/13_entrances.py, ground/pits.js).
// Above the sidewalk the light is that of the street. In the well it is worked out here: how much of the sky over the opening a place sees (Lambert's sum over the edges of a rectangle), the sun where its ray passes the opening, what the walls throw back, and the tubes of the passage.
import * as THREE from 'three';
import { Part } from '../live/parts.js';
import { longName } from '../live/station.js';
import { GLOW } from './kit.js';
import { setWell } from './gfx/well.js';
import { TOP as S, TREAD, RISER, KERBW, SLAB, AD, edges, foot, depth, stepAt, local } from './ground/pits.js';

const IRON = 0, TILE = 1, STEP = 2, STEEL = 3, SIGN = 4, LAMP = 5, STONE = 6, BLACK = 7, SCREEN = 8, ROUGH = 9, FLOOR = 10, STAR = 11, PAPER = 12, FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
export const STONEH = 0.17, SIDE = [1.9, 2.4]; // height of the stone round the opening; width and length of the corridor into which the passage turns
const GREEN = [0.05, 0.105, 0.092], GREY = [0.072, 0.07, 0.066], INK = [0.008, 0.0085, 0.0095], KERB = [0.02, 0.019, 0.018], WHITE = [0.62, 0.6, 0.545], CONC = [0.3, 0.288, 0.264];
/** Where things of a flight stand, for the model and for the lamps. */
export const measure = (f) => { const ft = foot(f); return { K: S + STONEH, o: f.half + KERBW, mid: f.half + KERBW / 2, u0: -f.L / 2, u1: f.L / 2, top: S - SLAB, deep: S - f.n * RISER, ft, far: Math.max(ft, f.end) + 4.4, turn: f.seed < 0.5 ? 1 : -1 }; };

/** Three sheets hang behind glass at the closed end, where everybody who goes down looks at them; one or two where the stairs are narrow. → [middle v, height, which poster][]. All posters lie on one picture, eight by two, that every flight shares. */
export const SHEET = 390 / 600, PAPERS = 16, papers = (f) => { const half = Math.min(f.half - 0.05, 0.82), h = 0.78, w = h * SHEET + 0.025, n = Math.max(1, Math.min(3, Math.floor((2 * half - 0.02) / w))); return Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * -w, h, (Math.floor(f.seed * 7919) + i * 5) % PAPERS]); };
const place = (i) => { const x = i % 8, y = (i / 8) | 0, e = 0.002; return [x / 8 + e, 1 - (y + 1) / 2 + e, (x + 1) / 8 - e, 1 - y / 2 - e]; };

/** The model of one flight in its own frame (u down the stairs, v to the left, heights above the road). */
export function build(f, low = false) {
  const P = new Part(), { K, o, mid, u0, u1, top, deep, ft, far, turn } = measure(f), w = f.half, E = edges(f), sides = [-1, 1], b = low ? 0 : 0.012;
  // ---- the stone round the opening, and the sill before the first step
  P.as(STONE, KERB); for (const s of sides) P.box(u0, u1, Math.min(s * w, s * o), Math.max(s * w, s * o), -0.05, K, b, 'd'); P.box(f.end, u1, -w, w, -0.05, K, b, 'dfb'); /* down to the road: some stand right at its edge */ P.as(STEP, CONC).quad([u0 + 0.05, -w, S + 0.001], [f.first, -w, S + 0.001], [f.first, w, S + 0.001], [u0 + 0.05, w, S + 0.001], [0, 0, 1], [[f.first - u0, -w], [0, -w], [0, w], [f.first - u0, w]]);
  // ---- the steps: a rounded steel edge that juts out two centimetres over the riser
  E.forEach(([u, d], i) => {
    const z = S - d, zn = z - RISER, next = i + 1 < E.length ? E[i + 1][0] : ft, j = 0.02; P.as(STEP, CONC);
    P.quad([u, -w, z], [u + j * 0.6, -w, z - 0.004], [u + j * 0.6, w, z - 0.004], [u, w, z], [[0, 0, 1], [0.5, 0, 0.87], [0.5, 0, 0.87], [0, 0, 1]], [[0.001, -w], [0.001, -w], [0.001, w], [0.001, w]]); P.quad([u + j * 0.6, -w, z - 0.004], [u + j, -w, z - 0.014], [u + j, w, z - 0.014], [u + j * 0.6, w, z - 0.004], [[0.5, 0, 0.87], [1, 0, 0], [1, 0, 0], [0.5, 0, 0.87]], [[0.002, -w], [0.002, -w], [0.002, w], [0.002, w]]); P.quad([u + j, -w, z - 0.014], [u + j, -w, z - 0.042], [u + j, w, z - 0.042], [u + j, w, z - 0.014], [1, 0, 0], [[0.003, -w], [0.004, -w], [0.004, w], [0.003, w]]);
    P.quad([u + j, -w, z - 0.042], [u, -w, z - 0.045], [u, w, z - 0.045], [u + j, w, z - 0.042], [0, 0, -1], [[-0.05, -w], [-0.05, -w], [-0.05, w], [-0.05, w]]); P.quad([u, -w, z - 0.045], [u, -w, zn], [u, w, zn], [u, w, z - 0.045], [1, 0, 0], [[-0.05, -w], [-RISER, -w], [-RISER, w], [-0.05, w]]); P.quad([u, -w, zn], [next, -w, zn], [next, w, zn], [u, w, zn], [0, 0, 1], [[next - u, -w], [i + 1 < E.length ? 0 : 9, -w], [i + 1 < E.length ? 0 : 9, w], [next - u, w]]);
  });
  // ---- walls, the edge of the sidewalk over the stairs, the passage below and the corridor into which it turns
  P.as(TILE, WHITE); for (const s of sides) { const n = [0, -s, 0]; P.quad([u0, s * w, deep], [f.end, s * w, deep], [f.end, s * w, S - 0.06], [u0, s * w, S - 0.06], n); const e = s === turn ? far - SIDE[0] : far; P.quad([f.end, s * w, deep], [e, s * w, deep], [e, s * w, top], [f.end, s * w, top], n); }
  const cy = turn * w, ce = turn * (w + SIDE[1]), c0 = far - SIDE[0]; P.quad([far, -w * turn, deep], [far, ce, deep], [far, ce, top], [far, -w * turn, top], [-1, 0, 0]); P.quad([c0, cy, deep], [c0, ce, deep], [c0, ce, top], [c0, cy, top], [1, 0, 0]); P.quad([c0, ce, deep], [far, ce, deep], [far, ce, top], [c0, ce, top], [0, -turn, 0]);
  P.as(ROUGH, [0.42, 0.41, 0.38]).quad([f.end, -w, S - 0.06], [f.end, w, S - 0.06], [f.end, w, top], [f.end, -w, top], [-1, 0, 0]); P.quad([f.end, -w, top], [far, -w, top], [far, w, top], [f.end, w, top], [0, 0, -1]); P.quad([c0, cy, top], [far, cy, top], [far, ce, top], [c0, ce, top], [0, 0, -1]);
  P.as(FLOOR, [0.2, 0.193, 0.18]).quad([ft, -w, deep], [far, -w, deep], [far, w, deep], [ft, w, deep], [0, 0, 1]); P.quad([c0, cy, deep], [far, cy, deep], [far, ce, deep], [c0, ce, deep], [0, 0, 1]);
  for (const u of [f.end + 1.15, Math.min(ft + 0.9, c0 - 0.75)]) { P.as(STEEL, [0.45, 0.45, 0.44]).box(u - 0.64, u + 0.64, -0.075, 0.075, top - 0.045, top, 0, 'u'); P.as(LAMP, [1, 0.97, 0.9]).tube([[u - 0.6, 0, top - 0.065], [u + 0.6, 0, top - 0.065]], 0.02, 6); }
  // ---- handrails of steel on both walls, on wide stairs one more in the middle
  const line = [[u0 + 0.3, S], [u0 + 0.3, S + 0.8], [u0 + 0.33, S + 0.87], [u0 + 0.39, S + 0.9], [f.first + 0.04, S + 0.9]]; if (f.turn) { const t = f.first + f.turn * TREAD; line.push([t, S + 0.9 - f.turn * RISER], [t + f.rest, S + 0.9 - f.turn * RISER]); } line.push([ft, deep + 0.9], [ft + 0.32, deep + 0.9]);
  const rail = (v, h = 0) => P.tube(line.map(([u, z]) => [u, v, z + h]), 0.021, low ? 5 : 8, true), under = (u) => S - depth(f, u); P.as(STEEL, [0.56, 0.55, 0.53]);
  for (const s of sides) { rail(s * (w - 0.075)); for (let u = f.first + 0.5; u < ft; u += 1.3) { const z = under(u) + 0.9; P.tube([[u, s * (w - 0.075), z - 0.02], [u, s * (w - 0.06), z - 0.07], [u, s * w, z - 0.08]], 0.009, 5); } }
  if (f.half > 1.2) { rail(0); rail(0, -0.42); for (let u = f.first + 0.1; u < ft; u += 1.35) P.tube([[u, 0, under(u) - 0.09], [u, 0, under(u) + 0.9]], 0.021, low ? 5 : 8); }
  // ---- railings on the two long sides
  const H = S + 1.1, a = u0 + 0.2, z0 = K + 0.075, gap = low ? 0.23 : 0.115, e = u1 - 0.2, N = Math.max(1, Math.round((e - a) / 1.45));
  for (const s of sides) {
    const v = s * mid; P.as(IRON, GREEN); P.box(a, e, v - 0.028, v + 0.028, H - 0.032, H, low ? 0 : 0.008); P.box(a, e, v - 0.013, v + 0.013, H - 0.17, H - 0.145, 0); P.box(a, e, v - 0.013, v + 0.013, z0, z0 + 0.025, 0);
    for (let i = 1; i < N; i++) { const u = a + ((e - a) * i) / N; P.box(u - 0.024, u + 0.024, v - 0.024, v + 0.024, K, H + 0.05, low ? 0 : 0.006, 'd'); P.box(u - 0.045, u + 0.045, v - 0.045, v + 0.045, K, K + 0.03, 0, 'd'); }
    const n = Math.floor((e - a) / gap), g = (e - a) / n; for (let i = 1; i < n; i++) { const u = a + i * g; P.box(u - 0.008, u + 0.008, v - 0.008, v + 0.008, z0 + 0.02, H - 0.16, 0, 'ud'); if (!low && i % 2) P.box(u - 0.008, u + 0.008, v - 0.008, v + 0.008, H - 0.15, H - 0.03, 0, 'ud'); }
  }
  // ---- the closed end: two square posts of cast iron, between them the black sign in a dark frame
  const post = (u, v, h1, r = 0.078) => P.at(u, v, 0, 0, () => { P.as(IRON, GREEN).box(-r - 0.014, r + 0.014, -r - 0.014, r + 0.014, K, K + 0.4, b, 'd'); P.as(STAR, GREEN).box(-r, r, -r, r, K + 0.4, h1 - 0.03, b, 'ud'); P.as(IRON, GREEN).box(-r - 0.012, r + 0.012, -r - 0.012, r + 0.012, h1 - 0.03, h1, b); });
  const T = S + 1.24, x = u1 - 0.05; for (const s of sides) post(u1 - 0.1, s * mid, T - 0.01);
  P.as(BLACK, GREY).box(x - 0.09, x, -w - 0.02, w + 0.02, K + 0.005, T, b, 'd'); const half = Math.min(w - 0.05, 0.82), z1 = T - 0.115; P.as(BLACK, INK).box(x, x + 0.012, -half, half, K + 0.03, z1, 0, 'l'); P.as(SIGN, [1, 1, 1]).quad([x + 0.0125, -half, K + 0.03], [x + 0.0125, half, K + 0.03], [x + 0.0125, half, z1], [x + 0.0125, -half, z1], [1, 0, 0], [[0, 0.25], [1, 0.25], [1, 1], [0, 1]]);
  P.as(BLACK, INK).box(x - 0.1, x - 0.09, -half, half, K + 0.03, z1, 0, 'r');
  for (const [v, h, i] of papers(f)) { const z = K + 0.03 + (z1 - K - 0.03 - h) / 2, d = (h * SHEET) / 2, [a, b1, c, e] = place(i); P.as(PAPER, [1, 1, 1]).quad([x - 0.102, v + d, z], [x - 0.102, v - d, z], [x - 0.102, v - d, z + h], [x - 0.102, v + d, z + h], [-1, 0, 0], [[a, b1], [c, b1], [c, e], [a, e]]); }
  // ---- the way in: a gate with a sign across it, or two lamps
  const g0 = u0 + 0.1; if (f.gate) {
    for (const s of sides) post(g0, s * mid, S + 2.62, 0.066); P.as(IRON, GREEN); const R = 0.2, m = low ? 5 : 9, y = o + 0.03, zz = S + 2.6; for (let i = 0; i < m; i++) { const q = (i / m) * Math.PI, r = ((i + 1) / m) * Math.PI, A = [Math.cos(q), Math.sin(q)], B = [Math.cos(r), Math.sin(r)], U = (k) => g0 + k[0] * 0.17, Z = (k) => zz + 0.05 + k[1] * (R - 0.05); P.quad([U(A), -y, Z(A)], [U(A), y, Z(A)], [U(B), y, Z(B)], [U(B), -y, Z(B)], [[A[0], 0, A[1]], [A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], 0, B[1]]]); for (const s of sides) P.quad([g0, s * y, zz + 0.05], [U(A), s * y, Z(A)], [U(B), s * y, Z(B)], [g0, s * y, zz + 0.05], [0, s, 0]); }
    P.box(g0 - 0.17, g0 + 0.17, -y, y, zz, zz + 0.05, 0); const h = w - 0.01; P.as(BLACK, INK).box(g0 - 0.045, g0 + 0.045, -h, h, S + 2.2, S + 2.56, 0.006); for (const s of sides) P.as(SIGN, [1, 1, 1]).quad([g0 + s * 0.0455, -s * h, S + 2.2], [g0 + s * 0.0455, s * h, S + 2.2], [g0 + s * 0.0455, s * h, S + 2.56], [g0 + s * 0.0455, -s * h, S + 2.56], [s, 0, 0], [[0, 0], [1, 0], [1, 0.235], [0, 0.235]]);
  } else for (const s of sides) {
    post(g0, s * mid, S + 1.36, 0.09); P.at(g0, s * mid, 0, 0, () => { const n = low ? 8 : 14; P.as(IRON, GREEN).lathe(0, 0, [[S + 1.36, 0.075, 1], [S + 1.42, 0.05], [S + 1.52, 0.042], [S + 2.28, 0.036], [S + 2.3, 0.06], [S + 2.34, 0.06], [S + 2.36, 0.09], [S + 2.42, 0.115, 1], [S + 2.435, 0.115, 1]], n);
      const c = S + 2.61, r = 0.205, ring = (i, k) => { const q = -1 + (i / k) * 2, t = Math.asin(Math.max(-1, Math.min(1, q))); return [c + Math.sin(t) * r, Math.max(0.001, Math.cos(t) * r)]; }, k = low ? 8 : 14, L = Array.from({ length: k + 1 }, (_, i) => ring(i, k)); P.as(LAMP, [1, 0.96, 0.86]).lathe(0, 0, L.slice(1, k / 2 + 1), n + 4); P.as(LAMP, f.exit ? [1.1, 0.09, 0.05] : [0.05, 0.62, 0.2]).lathe(0, 0, L.slice(k / 2), n + 4); P.as(IRON, GREEN).lathe(0, 0, [[c - 0.014, r + 0.004, 1], [c - 0.012, r + 0.01, 1], [c + 0.012, r + 0.01, 1], [c + 0.014, r + 0.004, 1]], n + 4); });
  }
  if (f.ad) { const v = f.ad * (o + AD[2]), d = AD[3], p = u0 + AD[0], q = u0 + AD[1], t = S + 3.1; P.as(BLACK, [0.012, 0.012, 0.013]).box(p, q, v - d, v + d, S, t, low ? 0 : 0.02, 'd'); P.as(LAMP, [0.06, 0.75, 0.25]).box(p + 0.03, q - 0.03, v - d + 0.03, v + d - 0.03, t, t + 0.1, low ? 0 : 0.01, 'd'); for (const s of sides) { const y = v + s * (d + 0.002), A = s > 0 ? q - 0.06 : p + 0.06, B = s > 0 ? p + 0.06 : q - 0.06; P.as(SCREEN, [1, 1, 1]).quad([A, y, S + 1.12], [B, y, S + 1.12], [B, y, S + 2.4], [A, y, S + 2.4], [0, s, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  const G = new THREE.BufferGeometry(), n = P.n, F = (a, z) => new THREE.BufferAttribute(new Float32Array(a), z); G.setAttribute('position', F(P.p, 3)); G.setAttribute('normal', F(P.a, 3)); G.setAttribute('uv', F(P.u, 2)); const c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = P.c[i * 4]; c[i * 4 + 1] = P.c[i * 4 + 1]; c[i * 4 + 2] = P.c[i * 4 + 2]; c[i * 4 + 3] = THREE.DataUtils.fromHalfFloat(P.k[i]); } G.setAttribute('tint', new THREE.BufferAttribute(c, 4)); G.setIndex(P.i); G.computeBoundingSphere(); return G;
}

const VERT = `attribute vec4 tint; varying vec3 vWpos, vP, vN; varying vec2 vU; varying vec4 vT; uniform vec2 uDir;
  void main(){ vP=position; vN=normal; vU=uv; vT=tint; vWpos=(modelMatrix*vec4(position,1.)).xyz; /*hill:stand*/gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const FRAG = `precision highp float;
#ifdef WALK
/*WALK*/
uniform vec2 uDir; uniform vec4 uHole; /* the opening: from, to along the stairs, half its width, the first step */ uniform vec4 uPit; /* foot, depth of the floor, height of the ceiling, end of the passage */ uniform vec4 uRest; /* landing: where, how long, width of the corridor, its side */ uniform vec3 uBand; uniform float uGlow; uniform sampler2D uSign, uAd, uPaper; uniform vec4 uAdAt;
varying vec3 vP, vN; varying vec2 vU; varying vec4 vT;
const float S=${S.toFixed(3)}, FALL=${(RISER / TREAD).toFixed(4)};
vec3 toW(vec3 v){ return vec3(v.xy.x*uDir.x-v.y*uDir.y, v.x*uDir.y+v.y*uDir.x, v.z); }
vec3 toL(vec3 v){ return vec3(v.x*uDir.x+v.y*uDir.y, v.y*uDir.x-v.x*uDir.y, v.z); }
float line(float u){ float d=max(u-uHole.w,0.); if(uRest.y>0.&&d>uRest.x) d=max(uRest.x,d-uRest.y); return max(uPit.y,S-d*FALL); } // height of the edges of the steps
vec3 side(vec3 a, vec3 b){ vec3 x=cross(a,b); float s=length(x); return x*(s>1e-5?atan(s,dot(a,b))/s:1.); }
/* share of the light over the opening that reaches a place in the well: the rectangle of sky it sees, without what lies behind its surface; past the edge of the sidewalk it looks out under that edge */
float open(vec3 p, vec3 n){
  vec4 r=vec4(uHole.x,uHole.y,-uHole.z,uHole.z); if(n.x>.5) r.x=max(r.x,p.x+.002); if(n.x<-.5) r.y=min(r.y,p.x-.002); if(n.y>.5) r.z=max(r.z,p.y); if(n.y<-.5) r.w=min(r.w,p.y); if(r.x>=r.y||r.z>=r.w) return 0.;
  float h=max(S-p.z,.004), k=p.x>uHole.y?uPit.z-p.z:h; if(k<=0.) return 0.; vec3 a=normalize(vec3(r.x-p.x,r.z-p.y,h)), b=normalize(vec3(r.y-p.x,r.z-p.y,k)), c=normalize(vec3(r.y-p.x,r.w-p.y,k)), d=normalize(vec3(r.x-p.x,r.w-p.y,h)); return clamp(dot(side(a,b)+side(b,c)+side(c,d)+side(d,a),n)*.159155,0.,1.); }
float within(vec2 q, float s){ return smoothstep(-s,s,q.x-uHole.x)*smoothstep(-s,s,uHole.y-q.x)*smoothstep(-s,s,uHole.z-abs(q.y)); }
/* a tube on the ceiling of the passage: seen only under the edge of the sidewalk */
float tube(vec3 p, vec3 n, vec3 t){ vec3 d=t-p; d.x-=clamp(d.x,-.55,.55); float q=dot(d,d), l=sqrt(q); d/=l; float e=max(dot(n,d),0.)*(.25+.75*max(d.z,0.))/(q+.12); if(p.x<uHole.y&&t.x>uHole.y){ float z=mix(p.z,t.z,(uHole.y-p.x)/(t.x-p.x)); e*=smoothstep(.03,-.06,z-uPit.z); } return e; }
float star(vec2 p){ vec2 q=vec2(p.x,(fract(p.y/.155)-.5)*.155); float f=max(abs(q.x),abs(q.y)), x=abs(abs(q.x)-abs(q.y)); return max(smoothstep(.053,.058,f),max((1.-smoothstep(.005,.011,x))*step(f,.054),1.-smoothstep(.014,.02,length(q)))); } // a square panel with a cross and a boss in it, again and again
void main(){
  int k=int(vT.w+.5); vec3 P=vP, L=normalize(vN), alb=vT.rgb; float px=max(length(dFdx(P)),length(dFdy(P))), ro=.6, me=0., ao=1., glow=0., far=smoothstep(.004,.02,px); vec2 q=abs(L.x)>.7?P.yz:abs(L.y)>.7?P.xz:P.xy; bool well=P.z<S-.0005&&k!=${LAMP};
  float n1=vno(q*7.+3.), n2=vno(q*41.), fine=mix(hash2(floor(q*900.)),.5,smoothstep(.0008,.003,px));
  if(k==${IRON}||k==${STAR}){ // many coats of paint, dust where it lies flat, rust low down and at the edges
    if(k==${STAR}&&px<.02){ vec2 e=vec2(max(.0015,px),0.); float h=star(vU), hx=star(vU+e.xy)-h, hy=star(vU+e.yx)-h; vec3 t=abs(L.x)>.7?vec3(0.,1.,0.):vec3(1.,0.,0.); L=normalize(L-(t*hx+vec3(0.,0.,1.)*hy)*.005/e.x); ao*=mix(.72,1.,h); }
    alb*=.82+.3*n1; alb=mix(alb,vec3(.2,.19,.17),.4*smoothstep(.5,1.,L.z)*(.4+n2)); float r=smoothstep(.83,.91,n2*.62+n1*.5)*smoothstep(1.15,.1,P.z-S); alb=mix(alb,vec3(.115,.045,.022),r*.85); ro=mix(.34,.55,n1)+.25*r; ao*=.6+.4*smoothstep(0.,.05,P.z-S-${STONEH}); }
  else if(k==${TILE}){ // glazed tiles, 15 by 7.5 cm, half over each other; a row of colour under the edge above, one along the passage
    float top=P.x<uHole.y&&abs(P.y)<uHole.z+.01?S-.06:uPit.z; vec2 c=vec2(q.x,top-P.z)/vec2(.1524,.0762); float row=floor(c.y); c.x+=.5*mod(row,2.); vec2 id=vec2(floor(c.x),row), f=fract(c); float j=hash2(id+7.), g=max(max(smoothstep(.022,.008,f.x),smoothstep(.978,.992,f.x)),max(smoothstep(.044,.016,f.y),smoothstep(.956,.984,f.y)))*(1.-smoothstep(.006,.03,px))+.09*smoothstep(.006,.03,px);
    alb*=.9+.14*j; float bh=P.z-uPit.y; if(P.x>uHole.y||abs(P.y)>uHole.z+.01){ if(row>5.&&row<9.) alb=uBand*(.85+.3*j); } alb*=1.-.16*n1; float foot=smoothstep(.35,0.,P.z-line(P.x)); alb*=1.-.45*foot*(.5+n1); alb=mix(alb,vec3(.17,.155,.13),g*.85); if(j>.985) alb*=.35; ro=mix(.13+.1*j,.8,g); vec3 t=abs(L.x)>.7?vec3(0.,1.,0.):vec3(1.,0.,0.); if(px<.01) L=normalize(L+(t*(j-.5)+vec3(0.,0.,hash2(id+31.)-.5))*.035);
    ao=.55+.45*smoothstep(0.,.22,P.z-line(P.x)); ao*=.7+.3*smoothstep(0.,.18,top-P.z); }
  else if(k==${STEP}){ // concrete with a ribbed steel edge, trodden dark and smooth where all walk
    float d=vU.x, walk=exp(-pow(abs(abs(P.y)-uHole.z*.42)/(uHole.z*.3),2.)); alb*=.72+.36*n1+.14*(fine-.5); alb*=1.-.3*walk; ro=mix(.8,.55,walk); if(d<-.02) alb*=.62+.3*smoothstep(-.17,-.06,d);
    if(d>=0.&&d<.062){ float rib=.5+.5*sin(d*6.2832/.0095); alb=mix(vec3(.10,.095,.088),vec3(.2,.195,.185),mix(rib,.5,smoothstep(.002,.006,px))); float bare=smoothstep(.02,.008,d)*(.55+.45*walk); alb=mix(alb,vec3(.5,.49,.46),bare); alb*=.75+.4*n2; ro=.42-.1*bare; me=.35; }
    float gum=vno(P.xy*34.+uDir*40.); if(L.z>.5&&d>.062) alb=mix(alb,vec3(.045,.043,.04),smoothstep(.93,.955,gum)*.75*(1.-far*.5)); ao=mix(.6,1.,smoothstep(0.,.16,uHole.z-abs(P.y))); if(d<-.02) ao*=.55+.45*smoothstep(-.183,-.08,d); else if(d<8.) ao*=.5+.5*smoothstep(${TREAD.toFixed(2)},.13,d); }
  else if(k==${FLOOR}){ vec2 c=P.xy/.61, f=fract(c); float g=max(smoothstep(.985,.995,f.x),smoothstep(.985,.995,f.y)); alb*=(.75+.35*n1)*(1.-.5*g); ro=.55; ao=.6+.4*smoothstep(0.,.3,min(uHole.z-abs(P.y),uPit.w-P.x)); }
  else if(k==${STEEL}){ me=1.; ro=.26+.12*n2; alb*=.88+.16*n1; }
  else if(k==${SIGN}){ vec3 c=texture2D(uSign,vU).rgb; alb=mix(${'vec3(' + INK.join(',') + ')'},vec3(.72),c.r); alb=c*c*(c*.305306+.682171)+.0125*c; alb=max(alb*.82,${'vec3(' + INK.join(',') + ')'}); ro=.46; }
  else if(k==${PAPER}){ vec3 c=texture2D(uPaper,vU).rgb; c=c*c*(c*.305306+.682171)+.0125*c; alb=max(c*.8,vec3(.004)); ro=.16; }
  else if(k==${SCREEN}){ vec3 c=texture2D(uAd,uAdAt.xy+vU*uAdAt.zw).rgb; c=c*c*(c*.305306+.682171)+.0125*c; alb=max(c,vec3(.002)); ro=.12; glow=mix(.22,4.2,uGlow); }
  else if(k==${LAMP}){ float up=smoothstep(S+2.4,S+2.8,P.z); glow=P.z<uPit.z?mix(.4,14.,uGlow):mix(.02,7.,uGlow); ro=.18; if(P.z>S+2.9) glow=mix(.12,6.,uGlow); }
  else if(k==${STONE}){ alb*=.75+.5*n1+.5*(fine-.5); alb=mix(alb,vec3(.15,.145,.135),smoothstep(.62,.9,n2)*.18+.3*smoothstep(.5,1.,L.z)*n1); ro=.62; if(P.z<S+.02) ao*=.8; }
  else if(k==${BLACK}){ alb*=.9+.3*n1; ro=.3+.15*n1; alb=mix(alb,vec3(.12,.115,.105),.35*smoothstep(.6,1.,L.z)); }
  else { alb*=.72+.4*n1; alb*=.93+.14*fine; ro=.82; if(L.z<-.5) ao=.75+.25*smoothstep(0.,.5,uHole.z-abs(P.y)); }
  if(!well){ // on the street: rain and snow lie on what is flat
    float flat_=smoothstep(.6,.95,L.z); if(k!=${LAMP}&&k!=${SCREEN}){ alb*=1.-.35*uWet*(me>.5?0.:1.)*(k==${SIGN}||k==${PAPER}?.2:1.); ro=mix(ro,.12,uWet*.7); if(uSnow>0.){ float s=uSnow*flat_*smoothstep(.2,.5,n1+uSnow*.5); alb=mix(alb,vec3(.82,.84,.88),s); ro=mix(ro,.9,s); me*=1.-s; } }
    lit(alb,normalize(toW(L)),ro,me,ao,glow); return; }
  // ---- below the sidewalk
  vec3 N=normalize(toW(L)), up=vec3(0.,0.,1.), V=normalize(uEyeW-vWpos), VL=toL(V), mid=vWpos+toW(vec3((uHole.x+uHole.y)*.5-P.x,-P.y,S+.5-P.z)); if(P.z>S-.7&&uWet>0.) { alb*=1.-.3*uWet; ro=mix(ro,.2,uWet*.6); }
  vec3 E0=volE(mid,up); E0+=lampE(mid,up); vec3 E=E0*open(P,L), dir=vec3(0.), ls=toL(uSunV); float deep=max(S-P.z,0.);
  if(uSunV.z>.03){ float sv=0.; vec3 at=vWpos+uSunV*((S+.03-P.z)/uSunV.z); float t=(S+.03-P.z)/uSunV.z, nl=dot(L,ls); if(nl>0.){ float m=within(P.xy+ls.xy*t,.004+t*.0047); if(P.z<uPit.z&&P.x+ls.x*(uPit.z-P.z)/ls.z>uHole.y) m=0.; if(m>0.) dir=uSunE*nl*m*sunVis(at,up); }
    E0+=uSunE*uSunV.z*.75*citySun(mid); }
  float walls=k==${TILE}?.24:.2; E+=E0*walls*exp(-deep/1.7)*(P.x>uHole.y?exp(-(P.x-uHole.y)/1.6):1.); // light thrown to and fro between the walls
  vec3 warm=vec3(1.,.97,.88)*mix(.25,26.,uGlow); float a1=uHole.y+1.15, a2=min(uPit.x+.9,uPit.w-uRest.z-.75), c=uPit.w-uRest.z*.5; vec3 T=vec3(tube(P,L,vec3(a1,0.,uPit.z-.07))+tube(P,L,vec3(a2,0.,uPit.z-.07))); if(P.x>uPit.x-2.) T+=tube(P,L,vec3(c,uRest.w*(uHole.z+1.1),uPit.z-.07)); E+=warm*(T+.035*smoothstep(uHole.y-1.5,uHole.y+1.,P.x)*smoothstep(uPit.z+.3,uPit.z-.4,P.z));
  // what it mirrors: the light over the opening if the ray leaves through it, else the walls
  float nv=max(dot(L,VL),1e-3); vec2 ab=envAB(nv,ro); vec3 f0=mix(vec3(.04),alb,me), R=reflect(-VL,L), m=E*.31831*.45; if(R.z>.02){ float t=(S-P.z)/R.z, s=.02+t*ro*.5; float w=within(P.xy+R.xy*t,s); if(P.z<uPit.z&&P.x+R.x*(uPit.z-P.z)/R.z>uHole.y) w=0.; if(w>0.) m=mix(m,envL(vWpos+toW(R)*t,toW(R),ro),w); }
  vec3 dif=alb*(1.-me)*(1.-.04*ab.x-ab.y), ind=(dif*E*.31831+m*(f0*ab.x+ab.y))*ao, col=ind+dif*dir*.31831+alb*glow;
  #ifdef HAZE
    col=mix(col,uHaze.rgb,hazeAt(distance(vWpos,uEyeW)));
  #endif
  gl_FragColor=vec4(col,.45);
  #ifdef TWO
    gB=vec4(octN(N),ro,0.);
  #endif
}
#else
void main(){ gl_FragColor=vec4(.1,.1,.1,1.); }
#endif`;

/** The letters: the big sign on the closed end above, the sign across the way in below it. */
const PATH = { D17: 1, D18: 1, D19: 1 }; // stations next to one of the PATH trains
const WORD = '#f4f3ee', word = (g, t, x, y, px, max) => { g.font = `700 ${px}px ${FONT}`; g.fillStyle = WORD; g.fillText(t, x, y, max); };
const dot = (g, r, x, y, R) => { g.fillStyle = r.c; g.beginPath(); if (r.x) { g.moveTo(x, y - R * 1.12); g.lineTo(x + R * 1.12, y); g.lineTo(x, y + R * 1.12); g.lineTo(x - R * 1.12, y); } else g.arc(x, y, R, 0, 7); g.fill(); g.fillStyle = r.t; g.font = `700 ${R * 1.32}px ${FONT}`; g.textAlign = 'center'; g.fillText(r.n, x, y + R * 0.47); g.textAlign = 'left'; };
export function drawSigns(g, w, h, { name, routes, exit, more }) {
  const H = h * 0.75; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.textBaseline = 'alphabetic';
  g.fillStyle = WORD; g.fillRect(w * 0.012, H * 0.035, w * 0.976, H * 0.012); const x = w * 0.035, many = routes.length > 6, R = w * (many ? 0.062 : 0.095), step = R * 2.3; g.font = `700 100px ${FONT}`; const big = Math.min(w * 0.122, (w * 93) / g.measureText(name).width); word(g, name, x, H * 0.075 + big * 0.86, big, w * 0.93); let y = H * 0.245 + w * 0.028; if (more) { word(g, more, x, H * 0.33, w * 0.066, w * 0.93); y = H * 0.36 + w * 0.012; }
  y += R; let cx = x + R; for (const r of routes) { if (cx + R > w * 0.98) { cx = x + R; y += R * 2.25; } dot(g, r, cx, y, R); cx += step; } if (exit) word(g, 'PATH to NJ', x, H * 0.945, w * 0.058, w * 0.9);
  drawBand(g, w, H + h * 0.015, h * 0.985 - H, { name, routes, more });
}
/** The band across an entrance: the name on the left, the lines on the right. y0, h: where on the picture. */
export function drawBand(g, w, y0, h, { name, routes, more }) {
  const R = h * 0.27, n = Math.min(routes.length, 8), max = w * 0.94 - n * R * 2.3; g.fillStyle = '#000'; g.fillRect(0, y0, w, h); g.textBaseline = 'alphabetic'; g.fillStyle = WORD; g.fillRect(0, y0 + h * 0.07, w, h * 0.022); word(g, name, w * 0.02, y0 + h * (more ? 0.52 : 0.69), h * (more ? 0.42 : 0.48), max); if (more) word(g, more, w * 0.02, y0 + h * 0.85, h * 0.29, w * 0.6); for (let i = 0; i < n; i++) dot(g, routes[i], w - R * 1.4 - (n - 1 - i) * R * 2.3, y0 + h * 0.57, R);
}
/** What the signs of an entrance say. */
export const signText = (f, net, data) => { const s = net.stops[f.id]; return { plain: longName(s.n), name: /Station$/.test(longName(s.n)) ? longName(s.n) : `${longName(s.n)} Station`, exit: !!PATH[f.id], more: f.exit ? 'Exit only' : f.way || '', routes: (data.routes?.[f.id]?.[1] || s.r.filter((r) => !/X$/.test(r))).slice(0, 14).map((r) => { const q = net.route(r); return { n: q.n === 'SIR' ? 'S' : q.n, c: q.c, t: q.t, x: /X$/.test(r) }; }) }; };

const linear = (hex) => new THREE.Color(hex);
/** list: all flights (ground/pits.js). near(x, y, r): those in reach. update(): builds what stands near the walker, one at a time, and lets go of what lies behind. */
export function createStairs({ list, net, data, low = false, ads = null, poster = null }) {
  const group = new THREE.Group(), cells = new Map(), C = 80, shown = new Map(), REACH = low ? 34 : 58, MOST = low ? 3 : 7, near = new Set(), key = (o) => `${o.x},${o.y}`; group.matrixAutoUpdate = false;
  for (const f of list) { const k = `${Math.floor(f.x / C)},${Math.floor(f.y / C)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f); }
  const around = (x, y, r) => { const o = [], a = Math.floor((x - r) / C), b = Math.floor((x + r) / C), c = Math.floor((y - r) / C), d = Math.floor((y + r) / C); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (const f of cells.get(`${i},${j}`) || []) { const q = Math.hypot(f.x - x, f.y - y); if (q < r) o.push([q, f]); } return o.sort((p, q) => p[0] - q[0]); };
  const blank = new THREE.DataTexture(new Uint8Array([20, 22, 26, 255]), 1, 1); blank.needsUpdate = true;
  // the sheets are painted one in a frame, once for all flights, as soon as the first stairs stand there
  const PX = low ? 128 : 224, PY = Math.round(PX / SHEET), paper = { value: blank }; let sheet = null, drawn = 0; function print() { if (!sheet) { sheet = document.createElement('canvas'); sheet.width = PX * 8; sheet.height = PY * 2; } sheet.getContext('2d').drawImage(poster(drawn, PX), (drawn % 8) * PX, ((drawn / 8) | 0) * PY, PX, PY); if (++drawn < PAPERS) return; const t = new THREE.CanvasTexture(sheet); t.anisotropy = low ? 2 : 6; paper.value = t; sheet = null; }
  function signOf(f) {
    const w = low ? 384 : 768, h = Math.round(w * 0.8), c = document.createElement('canvas'); c.width = w; c.height = h; drawSigns(c.getContext('2d'), w, h, signText(f, net, data)); const t = new THREE.CanvasTexture(c); t.anisotropy = low ? 2 : 8; return t;
  }
  let half = null; /** Makes one flight in three pictures: its sign, its advertisement, then all of it. They come while it is still far off. null: not finished yet. */
  function make(f) {
    if (half?.f !== f) { lay(); half = { f, sign: signOf(f), ad: undefined }; return null; } if (half.ad === undefined) { half.ad = f.ad ? adOf(f) : null; if (half.ad) return null; }
    const { sign, ad } = half, m = measure(f), look = data.look?.[f.id], mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uDir: { value: new THREE.Vector2(f.c, f.s) }, uHole: { value: new THREE.Vector4(f.a, f.end, f.half, f.first) }, uPit: { value: new THREE.Vector4(m.ft, m.deep, m.top, m.far) }, uRest: { value: new THREE.Vector4(f.turn * TREAD, f.rest, SIDE[0], m.turn) }, uBand: { value: linear(look?.b || '#2f5a4e') }, uGlow: GLOW, uSign: { value: sign }, uAd: { value: ad?.map || blank }, uPaper: paper, uAdAt: { value: new THREE.Vector4(...(ad?.at || [0, 0, 1, 1])) } } });
    const q = new THREE.Mesh(build(f, low), mat); q.position.set(f.x, f.y, 0); q.rotation.z = f.h; q.updateMatrix(); q.matrixAutoUpdate = false; q.updateMatrixWorld(true); q.castShadow = true; q.userData.still = true; q.name = 'stairs'; half = null; return q;
  }
  const lay = () => { half?.sign.dispose(); half?.ad?.map.dispose(); half = null; }; // begun, and not wanted any more
  const adOf = (f) => { const c = ads?.(f); if (!c) return null; const t = new THREE.CanvasTexture(c); t.anisotropy = low ? 2 : 6; return { map: t }; };
  const drop = (f, q) => { const a = q.material.uniforms.uAd.value; if (a !== blank) a.dispose(); q.removeFromParent(); q.geometry.dispose(); q.material.uniforms.uSign.value.dispose(); q.material.dispose(); shown.delete(f); near.delete(key(f)); };
  let version = 0, by = [], byX = 1e9, byY = 1e9; const uv = [0, 0]; // by: the flights within reach of the feet
  /** The flight in whose opening a place lies, or null. */
  function at(x, y) {
    if (Math.abs(x - byX) + Math.abs(y - byY) > 14) { byX = x; byY = y; by = around(x, y, 26).map((q) => q[1]); } // asked for many times in every frame, always about the same place
    for (const f of by) { local(f, x, y, uv); if (uv[0] > f.a && uv[0] < f.end && Math.abs(uv[1]) < f.half) return f; } return null;
  }
  /** The flight one is about to go down, up to 1.6 m before its opening: for the camera, which has to rise over its sign (eye.js). */
  function soon(x, y) { if (at(x, y)) return null; for (const f of by) { local(f, x, y, uv); if (uv[0] > f.a - 1.6 && uv[0] <= f.a && Math.abs(uv[1]) < f.half + 0.3) return f; } return null; }
  return {
    group, at, soon, /** For the simple models of live/entrances.js, which stand back where these are. */ real: { get v() { return version; }, has: (o) => near.has(key(o)) },
    /** The height of the steps where the sidewalk is open, else null. */
    /** Every frame: the light of the flight next to one falls on whoever walks in it. Not in a station: there is none of it. */
    light(x, y, inside) { let b = null, bd = low ? 9 : 16; if (!inside) for (const f of shown.keys()) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; b = f; } } setWell(b, b && measure(b), 0.25 + (26 - 0.25) * GLOW.value); },
    floor(x, y) { const f = at(x, y); return f && S - depth(f, uv[0]); },
    tread(x, y) { const f = at(x, y); return f && S - stepAt(f, uv[0]); }, // the step as it is drawn, for the feet
    update(x, y) {
      const want = around(x, y, REACH).slice(0, MOST); for (const [f, q] of shown) if (Math.hypot(f.x - x, f.y - y) > REACH + 14 || (shown.size > MOST && !want.some((w) => w[1] === f))) { drop(f, q); version++; }
      for (const [, f] of want) if (!shown.has(f) && net.stops[f.id]) { const q = make(f); if (!q) break; shown.set(f, q); near.add(key(f)); group.add(q); version++; break; } // one in a frame
      if (poster && drawn < PAPERS && shown.size) print();
    },
    reset() { lay(); for (const [f, q] of shown) drop(f, q); version++; },
  };
}
