// The entrances of the subway that lie in houses, near by: a frame of steel, limestone or glazed tile a hand's width before the wall, the black sign over it, and behind the opening a tiled, lit passage with its stairs.
// The frame is a model. The passage behind it is worked out in the shader, one ray per pixel against its walls, steps and ceiling: no wall has to be cut open, so it stands alike in the houses of the city, in the famous ones and in those that change with every bake.
// Where they lie and how wide they are comes from scripts/14_portals.mjs. Frame, lamps and canopy are a fixed draw per place; the colours of the tiles are those of the station.
import * as THREE from 'three';
import { Part } from '../live/parts.js';
import { drawBand, signText } from './stairs.js';
import { GLOW } from './kit.js';
import { TOP as S, TREAD, RISER } from './ground/pits.js';

const IRON = 0, TILE = 1, STEEL = 3, SIGN = 4, LAMP = 5, STONE = 6, BLACK = 7, HOLE = 8, STRIP = 9, TRIM = 10, SILL = 11;
export const HIGH = 2.42, BAND = 0.4, PLANE = 0.1, FRAMES = ['steel', 'stone', 'tile'], EDGE = [0.16, 0.32, 0.28], PROUD = 0.3; // the opening and the sign over it, how far before the wall the opening stands, the width of the three frames, how far the frame juts out
const DARK = [0.022, 0.024, 0.026], GREEN = [0.05, 0.105, 0.092], INK = [0.008, 0.0085, 0.0095], WHITE = [0.62, 0.6, 0.545], LIME = [0.44, 0.405, 0.335], CEIL = 2.95, LOW = 2.7;

/** A row of the list of entrances as a portal, or null. z: height of the platform: deep stations have stairs down right behind the opening, those in an open cut a small hall first, elevated ones stairs up. */
export function portal([x, y, h, k, id, , w], z = -9) {
  if (k % 10 !== 2 || !(w > 0)) return null; const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, r = n - Math.floor(n), q = (r * 7.31) % 1, style = r < 0.42 ? 0 : r < 0.72 ? 1 : 2;
  return { x, y, h, id, w, half: w / 2, exit: k > 9, c: Math.cos(h), s: Math.sin(h), seed: r, style, out: w / 2 + EDGE[style], canopy: style === 0 && q < 0.55, globes: style === 1, lit: style === 2 || (style === 0 && q > 0.3), fall: z > 2.5 ? -1 : 1, hall: z > -1.2 && z <= 2.5 };
}
/** All portals of the city, from the lists of entrances. */
export const portalsOf = (looks, net) => looks.entrances.map(([x, y, h, k, i, l, w]) => net.stops[looks.ids[i]] && portal([x, y, h, k, looks.ids[i], l, w], net.stops[looks.ids[i]].z)).filter(Boolean);
/** What the houses need to know of them. */
export const roomOf = (list) => list.map((f) => [f.x, f.y, f.out]);
/** The passage behind it: first and last step, their floor, where the ceiling begins to follow them and where it ends, the end wall. */
export const passage = (f) => { const n = f.hall ? 14 : 17, u0 = f.hall ? 3.6 : 0.62, foot = u0 + n * TREAD, zf = S - f.fall * n * RISER, c0 = f.fall > 0 ? (f.hall ? 6.2 : 2.3) : u0 - 0.2, C1 = zf + LOW; return { n, u0, foot, zf, c0, c1: c0 + (Math.abs(S + CEIL - C1) * TREAD) / RISER, C1, end: Math.max(foot + 2.6, c0 + (Math.abs(S + CEIL - C1) * TREAD) / RISER + 1.2) }; };
/** A place in the frame of the portal: u into the wall, v to the left. */
export const local = (f, x, y) => { const dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, dy * f.c - dx * f.s]; };

export function build(f, low = false) {
  const P = new Part(), w = f.half, e = EDGE[f.style], o = w + e, z1 = S + HIGH, b = low ? 0 : 0.01, sides = [-1, 1], pair = (fn) => { for (const s of sides) fn(s, (a, c) => [Math.min(s * a, s * c), Math.max(s * a, s * c)]); };
  P.as(HOLE, WHITE).quad([-PLANE, w, S], [-PLANE, -w, S], [-PLANE, -w, z1], [-PLANE, w, z1], [-1, 0, 0]); P.as(SILL, [0.11, 0.108, 0.104]).box(-PROUD, 0, -w, w, S - 0.02, S + 0.012, 0, 'dr');
  let face = -0.24, zs = z1 + 0.07, wide = w + 0.02; // where the sign hangs
  if (f.style === 0) { // steel: channels with a web and two edges, a header of the same, on some a thin canopy hung from two rods
    pair((s, m) => { P.as(IRON, DARK).box(-0.21, 0.04, ...m(w, o), S, z1 + BAND + 0.14, b, 'dr'); for (const [p, q] of [[w, w + 0.022], [o - 0.022, o]]) P.box(-0.25, -0.2, ...m(p, q), S, z1 + BAND + 0.14, 0, 'dr'); P.box(-0.262, -0.2, ...m(w - 0.006, o + 0.012), S, S + 0.16, b, 'dr'); if (!low) P.rivets(Array.from({ length: 7 }, (_, i) => [-0.21, s * (w + e / 2), S + 0.34 + i * 0.34]), [-1, 0, 0], 0.013); });
    P.as(IRON, DARK).box(-0.22, 0.04, -w, w, z1, z1 + BAND + 0.14, b, 'rlr'); P.box(-0.25, 0.04, -w, w, z1, z1 + 0.03, 0, 'r'); P.quad([-0.22, w, z1 + 0.03], [-0.22, -w, z1 + 0.03], [-0.22, -w, z1 + BAND + 0.14], [-0.22, w, z1 + BAND + 0.14], [-1, 0, 0]);
    if (f.canopy) { const t = z1 + BAND + 0.17, d = -1.02, a = o + 0.12; P.as(IRON, DARK).box(d, 0.04, -a, a, t, t + 0.05, b, 'r'); P.box(d - 0.012, d + 0.02, -a - 0.012, a + 0.012, t - 0.05, t + 0.09, b); for (const s of sides) P.box(d, 0.04, Math.min(s * a, s * (a + 0.012)), Math.max(s * a, s * (a + 0.012)), t - 0.05, t + 0.09, 0, 'r'); for (const u of [-0.42, -0.72]) P.as(STRIP, [1, 0.97, 0.9]).box(u - 0.02, u + 0.02, -w + 0.1, w - 0.1, t - 0.02, t, 0, 'u');
      for (const s of sides) { P.as(IRON, DARK).tube([[d + 0.14, s * (w - 0.05), t + 0.04], [0.02, s * (w - 0.05), t + 0.8]], 0.012, 6); P.box(-0.03, 0.02, s * (w - 0.05) - 0.05, s * (w - 0.05) + 0.05, t + 0.72, t + 0.88, 0, 'r'); P.box(d + 0.1, d + 0.18, s * (w - 0.05) - 0.03, s * (w - 0.05) + 0.03, t + 0.05, t + 0.075, 0, 'd'); } } else P.box(-0.29, 0.04, -o - 0.03, o + 0.03, z1 + BAND + 0.14, z1 + BAND + 0.18, b, 'r');
  } else if (f.style === 1) { // limestone: pilasters with foot and head, a beam and a cornice of three steps
    pair((s, m) => { P.as(STONE, [0.2, 0.19, 0.175]).box(-0.3, 0.04, ...m(w - 0.004, o), S, S + 0.34, b, 'dr'); P.as(STONE, LIME).box(-0.245, 0.04, ...m(w, o - 0.03), S + 0.34, z1 - 0.12, b, 'udr'); P.box(-0.262, 0.04, ...m(w - 0.002, o - 0.015), S + 0.34, S + 0.42, b, 'dr'); P.box(-0.262, 0.04, ...m(w - 0.002, o - 0.015), z1 - 0.2, z1 - 0.12, b, 'r'); P.box(-0.29, 0.04, ...m(w - 0.004, o), z1 - 0.12, z1, b, 'r');
      if (!low) P.box(-0.249, -0.24, ...m(w + 0.07, o - 0.1), S + 0.62, z1 - 0.4, 0, 'r'); });
    zs = z1 + 0.11; face = -0.26; P.as(STONE, LIME).box(-0.26, 0.04, -o + 0.01, o - 0.01, z1, z1 + BAND + 0.2, b, 'r'); let z = z1 + BAND + 0.2; for (const [d, h] of [[0.3, 0.05], [0.36, 0.07], [0.42, 0.045]]) { P.box(-d, 0.04, -o - d + 0.27, o + d - 0.27, z, z + h, b, 'r'); z += h; } if (!low) for (let v = -o + 0.07; v < o; v += 0.105) P.box(-0.298, -0.255, v - 0.03, v + 0.03, z1 + BAND + 0.145, z1 + BAND + 0.2, 0, 'ru');
    for (const s of sides) P.at(-0.46, s * (w + 0.145), 0, 0, () => { const c = S + 2.12, r = 0.135, n = low ? 8 : 14, ring = Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 + (i / n) * Math.PI; return [c + Math.sin(t) * r, Math.max(0.001, Math.cos(t) * r)]; }); // milk-glass globes on short arms: green below where one may enter, red where not
      P.as(LAMP, [1, 0.96, 0.86]).lathe(0, 0, ring.slice(n / 2), n + 4); P.as(LAMP, f.exit ? [1.1, 0.09, 0.05] : [0.05, 0.62, 0.2]).lathe(0, 0, ring.slice(0, n / 2 + 1), n + 4); P.as(IRON, GREEN).lathe(0, 0, [[c - 0.012, r + 0.003, 1], [c - 0.01, r + 0.009, 1], [c + 0.01, r + 0.009, 1], [c + 0.012, r + 0.003, 1]], n + 4); P.lathe(0, 0, [[c - r - 0.07, 0.02, 1], [c - r - 0.05, 0.045], [c - r + 0.012, 0.06, 1]], low ? 6 : 10); P.tube([[0, 0, c - r - 0.05], [0.03, 0, c - r - 0.13], [0.12, 0, c - r - 0.16], [0.22, 0, c - r - 0.14]], 0.014, 6); P.box(0.2, 0.222, -0.045, 0.045, c - r - 0.24, c - r - 0.02, 0, 'r'); });
  } else { // glazed tiles round the opening with a row in the colour of the station, edges of steel, the sign a flat box with light in it
    const t = z1 + BAND + 0.24, r = 0.076; P.as(TILE, WHITE); pair((s, m) => { P.box(-0.17, 0.04, ...m(w, o), S + 0.15, t, 0, 'dr'); P.as(STONE, [0.12, 0.118, 0.112]).box(-0.19, 0.04, ...m(w - 0.002, o + 0.01), S, S + 0.15, b, 'dr'); P.as(TRIM, [1, 1, 1]).box(-0.174, -0.165, ...m(o - 2 * r, o - r), S + 0.15, t - r, 0, 'dr'); P.as(STEEL, [0.5, 0.5, 0.48]).box(-0.176, -0.12, ...m(w - 0.004, w + 0.012), S, z1, 0, 'dr'); P.as(TILE, WHITE); });
    P.quad([-0.17, w, z1], [-0.17, -w, z1], [-0.17, -w, t], [-0.17, w, t], [-1, 0, 0]); P.as(TRIM, [1, 1, 1]).box(-0.174, -0.165, -o + r, o - r, t - 2 * r, t - r, 0, 'r'); P.as(STEEL, [0.5, 0.5, 0.48]).box(-0.176, 0, -w, w, z1 - 0.012, z1 + 0.004, 0, 'r'); P.as(STONE, [0.3, 0.29, 0.27]).box(-0.21, 0.04, -o - 0.02, o + 0.02, t, t + 0.05, b, 'r'); face = -0.17; zs = z1 + 0.035; wide = w - 0.02;
  }
  P.as(BLACK, [0.03, 0.03, 0.031]).box(face - 0.075, face, -wide - 0.014, wide + 0.014, zs - 0.014, zs + BAND + 0.014, b, 'r'); P.as(SIGN, [1, 1, 1]).quad([face - 0.0765, wide, zs], [face - 0.0765, -wide, zs], [face - 0.0765, -wide, zs + BAND], [face - 0.0765, wide, zs + BAND], [-1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const G = new THREE.BufferGeometry(), n = P.n, F = (a, z) => new THREE.BufferAttribute(new Float32Array(a), z); G.setAttribute('position', F(P.p, 3)); G.setAttribute('normal', F(P.a, 3)); G.setAttribute('uv', F(P.u, 2)); const c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = P.c[i * 4]; c[i * 4 + 1] = P.c[i * 4 + 1]; c[i * 4 + 2] = P.c[i * 4 + 2]; c[i * 4 + 3] = THREE.DataUtils.fromHalfFloat(P.k[i]); } G.setAttribute('tint', new THREE.BufferAttribute(c, 4)); G.setIndex(P.i); G.computeBoundingSphere(); return G;
}

const VERT = `attribute vec4 tint; varying vec3 vWpos, vP, vN; varying vec2 vU; varying vec4 vT;
  void main(){ vP=position; vN=normal; vU=uv; vT=tint; vWpos=(modelMatrix*vec4(position,1.)).xyz; /*hill:stand*/gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const v3 = (a) => `vec3(${a.join(',')})`, f3 = (x) => x.toFixed(4);
export const FRAG = `precision highp float;
#ifdef WALK
/*WALK*/
uniform vec2 uDir; uniform vec4 uBox; /* half the width, first step, last step, 1 down or -1 up */ uniform vec4 uEnd; /* height of the lower floor, where the ceiling slopes from and to, the end wall */ uniform vec4 uLook; /* share of the picture that is the sign, light in the sign, seed, number of steps */ uniform vec3 uBand; uniform float uGlow; uniform sampler2D uSign;
varying vec3 vP, vN; varying vec2 vU; varying vec4 vT;
const float S=${f3(S)}, TR=${f3(TREAD)}, RI=${f3(RISER)}, FALL=${f3(RISER / TREAD)}, HEAD_=${f3(S + HIGH)}, CE=${f3(S + CEIL)};
vec3 toW(vec3 v){ return vec3(v.x*uDir.x-v.y*uDir.y, v.x*uDir.y+v.y*uDir.x, v.z); }
vec3 toL(vec3 v){ return vec3(v.x*uDir.x+v.y*uDir.y, v.y*uDir.x-v.x*uDir.y, v.z); }
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+.0125*c; }
float floorAt(float u){ return S-uBox.w*FALL*clamp(u-uBox.y,0.,uBox.z-uBox.y); }
float ceilAt(float u){ return CE-uBox.w*FALL*clamp(u-uEnd.y,0.,uEnd.z-uEnd.y); }
vec3 side(vec3 a, vec3 b){ vec3 x=cross(a,b); float s=length(x); return x*(s>1e-5?atan(s,dot(a,b))/s:1.); }
/* share of the light of the street that reaches a place inside: the rectangle of the opening it sees, without what lies behind its surface, under the edge of the first step or over that of the ceiling */
float open(vec3 p, vec3 n){
  float x=max(p.x,.03), w=uBox.x; vec4 r=vec4(-w,w,S,HEAD_); if(n.y>.5) r.x=max(r.x,p.y); if(n.y<-.5) r.y=min(r.y,p.y); if(n.z>.5) r.z=max(r.z,p.z); if(n.z<-.3) r.w=min(r.w,p.z);
  if(uBox.w>0.){ if(p.x>uBox.y+.05) r.z=max(r.z,S+(S-p.z)*uBox.y/(p.x-uBox.y)); if(p.x>uEnd.z+.05){ float c=ceilAt(uEnd.z); r.w=min(r.w,c+(c-p.z)*uEnd.z/(p.x-uEnd.z)); } }
  if(r.x>=r.y||r.z>=r.w) return 0.; vec3 a=normalize(vec3(-x,r.x-p.y,r.z-p.z)), b=normalize(vec3(-x,r.y-p.y,r.z-p.z)), c=normalize(vec3(-x,r.y-p.y,r.w-p.z)), d=normalize(vec3(-x,r.x-p.y,r.w-p.z)); return clamp(abs(dot(side(a,b)+side(b,c)+side(c,d)+side(d,a),n))*.159155,0.,1.); }
/* glazed tiles, 15 by 7.5 cm, half over each other. x: their own shade, y: the joint, z: the row's middle */
vec3 tiles(vec2 q, float px){ vec2 c=q/vec2(.1524,.0762); float row=floor(c.y); c.x+=.5*mod(row,2.); vec2 f=fract(c), e=min(f,1.-f), thin=vec2(.016,.032), h=max(thin,px*vec2(4.,8.)), l=(1.-smoothstep(h*.5,h*1.5,e))*thin/h; float fade=1.-smoothstep(.03,.07,px); /* a joint is drawn at least a pixel wide, and as much fainter */ return vec3(hash2(vec2(floor(c.x),row)+7.),min(max(l.x,l.y)*1.6,1.)*fade+.07*(1.-fade),(row+.5)*.0762); }
/* a rod: how far along the ray, 1e9 if it passes by */
float rod(vec3 o, vec3 d, vec3 a, float r, out vec3 n){ vec3 D=d-a*dot(d,a), O=o-a*dot(o,a); float A=dot(D,D), B=dot(O,D), C=dot(O,O)-r*r, q=B*B-A*C; n=vec3(0.); if(q<0.) return 1e9; float t=(-B-sqrt(q))/A; n=(O+D*t)/r; return t>0.?t:1e9; }

vec4 passage(vec3 o, vec3 d, float reach, float pix, out vec3 NL, out float ro){
  float w=uBox.x, u0=uBox.y, u1=uBox.z, dn=uBox.w, T=1e9, t, u, e=9., rise=0.; int id=0; /* 0 wall, 1 end wall, 2 floor, 3 step, 4 ceiling, 5 steel, 6 the rolled up gate */ vec3 N=vec3(0.,-sign(d.y),0.), nn; d.x=max(d.x,1e-4);
  T=abs(d.y)>1e-5?(sign(d.y)*w-o.y)/d.y:1e9; t=(uEnd.w-o.x)/d.x; if(t<T){ T=t; id=1; N=vec3(-1.,0.,0.); }
  if(d.z<0.){ t=(S-o.z)/d.z; if(t<T&&o.x+d.x*t<u0){ T=t; id=2; N=vec3(0.,0.,1.); } t=(uEnd.x-o.z)/d.z; if(t>0.&&t<T&&o.x+d.x*t>=u1){ T=t; id=2; N=vec3(0.,0.,1.); } }
  /* the steps: where the ray falls below the line over their edges, it ends on the step of that place */
  float m=d.z+dn*FALL*d.x, h0=o.z-S-(dn<0.?RI:0.)+dn*FALL*(o.x-u0);
  if(dn<0.){ t=(u0-o.x)/d.x; float z=o.z+d.z*t; if(t<T&&z>S&&z<S+RI){ T=t; id=3; e=z-S; rise=1.; N=vec3(-1.,0.,0.); } }
  if(m<0.){ t=-h0/m; u=o.x+d.x*t; if(t>0.&&t<T&&u>=u0&&u<u1){ float k=floor((u-u0)/TR); if(dn>0.){ t=(S-(k+1.)*RI-o.z)/d.z; if(t<T){ T=t; id=3; e=u0+(k+1.)*TR-o.x-d.x*t; N=vec3(0.,0.,1.); } }
    else { float a=d.z<0.?(S+(k+1.)*RI-o.z)/d.z:1e9, b=(u0+(k+1.)*TR-o.x)/d.x; if(min(a,b)<T){ T=min(a,b); id=3; if(a<b){ e=o.x+d.x*a-u0-k*TR; N=vec3(0.,0.,1.); } else { e=o.z+d.z*b-S-(k+1.)*RI; rise=1.; N=vec3(-1.,0.,0.); } } } } }
  if(d.z>0.){ t=(CE-o.z)/d.z; if(t<T&&o.x+d.x*t<uEnd.y){ T=t; id=4; N=vec3(0.,0.,-1.); } t=(ceilAt(99.)-o.z)/d.z; if(t>0.&&t<T&&o.x+d.x*t>uEnd.z){ T=t; id=4; N=vec3(0.,0.,-1.); } }
  t=-(o.z-CE+dn*FALL*(o.x-uEnd.y))/m; u=o.x+d.x*t; if(t>0.&&t<T&&u>=uEnd.y&&u<=uEnd.z){ T=t; id=4; N=normalize(vec3(-dn*FALL,0.,-1.)); }
  /* handrails on both walls and, on wide stairs, in the middle; the roller of the gate under the head */
  vec3 ax=normalize(vec3(1.,0.,-dn*FALL)); float over=S+.92+(dn<0.?RI:0.);
  for(int i=0;i<RAILS;i++){ float v=i==0?w-.085:i==1?.085-w:0.; if(i==2&&w<1.45) break; t=rod(o-vec3(u0,v,over),d,ax,.022,nn); u=o.x+d.x*t; if(t<T&&u>u0-.28&&u<u1+.2){ T=t; id=5; N=nn; } }
  #if RAILS>2
    if(w>=1.45) for(int i=0;i<4;i++){ float U=mix(u0-.2,u1+.1,float(i)/3.); t=rod(o-vec3(U,0.,0.),d,vec3(0.,0.,1.),.022,nn); float z=o.z+d.z*t; if(t<T&&z<floorAt(U)+.92){ T=t; id=5; N=nn; } }
  #endif
  t=rod(o-vec3(.24,0.,HEAD_+.13),d,vec3(0.,1.,0.),.165,nn); if(t<T){ T=t; id=6; N=nn; }
  vec3 p=o+d*T, alb=${v3(WHITE)}; float px=pix*(reach+T)/sqrt(max(-dot(N,d),.03)), me=0., ao=1., glow=0., fl=floorAt(p.x), ce=ceilAt(p.x), n1=vno((id<2?p.xz:p.xy)*vec2(5.,5.)+uDir*40.), n2=vno((abs(N.y)>.5?p.xz:p.xy)*37.), high=p.z-fl; ro=.6;
  if(id<2){ vec2 q=id==0?p.xz:p.yz; vec3 i3=tiles(vec2(q.x,q.y-uEnd.x),px); float bh=i3.z+uEnd.x-(id==0?floorAt((floor(q.x/.1524)+.5)*.1524):uEnd.x), g=i3.y; alb*=.9+.14*i3.x; if(bh>1.98&&bh<2.2) alb=uBand*(.85+.3*i3.x); else if((bh>1.9&&bh<1.98)||(bh>2.2&&bh<2.28)) alb*=.5;
    if(high-(dn<0.&&id==0?RI*smoothstep(u0-.27,u0,p.x):0.)<.15){ alb=vec3(.06)*(.8+.4*n2); g=0.; } /* the skirting follows the steps */ alb*=1.-.07*n1; alb*=1.-.4*smoothstep(.7,.0,high)*(.4+n1); alb=mix(alb,vec3(.17,.155,.13),g*.85); ro=mix(.14+.1*i3.x,.8,g); if(px<.03) N=normalize(N+(vec3(abs(N.y),abs(N.x),0.)*(i3.x-.5)+vec3(0.,0.,hash2(i3.xz*31.)-.5))*.035*step(.01,i3.x));
    ao=(.55+.45*smoothstep(0.,.25,high))*(.7+.3*smoothstep(0.,.25,ce-p.z));
    if(id==0){ if(p.x<.16&&p.x>.07){ alb=vec3(.2); me=.8; ro=.4; if(abs(p.x-.115)<.018){ alb=vec3(.01); me=0.; } } /* the slot in which the gate runs */
      vec2 b=vec2(p.x-(dn>0.&&uBox.y<1.?1.05:1.7),p.z-S-1.5); vec2 c=abs(b)-vec2(.36,.5); float inb=max(c.x,c.y); if(inb<0.&&(p.y>0.)==(uLook.z>.5)){ me=0.; ro=.12; if(inb>-.035){ alb=vec3(.35); me=1.; ro=.3; } else { alb=vec3(.6,.62,.6); float l=vno(b*vec2(5.,4.)+uLook.z*90.), k=vno(b.yx*vec2(6.,5.)+uLook.z*50.); alb=mix(alb,vec3(.28,.42,.5),smoothstep(.55,.6,l)*.8); alb=mix(alb,uBand,smoothstep(.03,.015,abs(k-.5))*.9); alb=mix(alb,vec3(.5,.06,.04),smoothstep(.02,.01,abs(l-.42))*.9); if(b.y>.36) alb=vec3(.03); } } } /* a map of the lines behind glass */
    else { vec2 b=vec2(-p.y/min(.95,w*.72),(p.z-uEnd.x-1.72)/.27); if(max(abs(b.x),abs(b.y))<1.){ vec3 c=texture2D(uSign,vec2(b.x*.5+.5,mix(uLook.x+.012,1.,b.y*.5+.5))).rgb; alb=lin(c)*.8*(.9+.2*i3.x); ro=.3; } } }
  else if(id==2){ vec2 f=fract(p.xy/.61); float g=max(smoothstep(.982,.994,f.x),smoothstep(.982,.994,f.y))*(1.-smoothstep(.01,.04,px)); alb=vec3(.17,.164,.152)*(.85+.2*n1)*(1.-.45*g); if(p.x>.08&&p.x<.5&&uBox.y>.55){ float s=sin(p.x*6.2832/.028); alb=mix(vec3(.045),vec3(.12),mix(s*.5+.5,.4,smoothstep(.006,.02,px))); ro=.5; } ro=.5; if(dn>0.&&p.x<u0&&u0-p.x<.062){ alb=vec3(.42,.41,.38); me=.35; ro=.4; } ao=.55+.45*smoothstep(0.,.3,w-abs(p.y)); }
  else if(id==3){ float walk=exp(-pow(abs(abs(p.y)-w*.42)/(w*.3),2.)); alb=vec3(.3,.288,.264)*(.7+.4*n1)*(1.-.3*walk); ro=mix(.8,.55,walk); if(rise>.5){ alb*=.7; ao=.6+.4*smoothstep(0.,.1,e); if(e>RI-.035) alb=vec3(.34,.32,.28); } else { if(e<.062){ float rib=.5+.5*sin(e*6.2832/.0095); alb=mix(vec3(.10,.095,.088),vec3(.2,.195,.185),mix(rib,.5,smoothstep(.002,.006,px))); alb=mix(alb,vec3(.5,.49,.46),smoothstep(.02,.008,e)*(.55+.45*walk)); ro=.42; me=.35; } ao=.5+.5*smoothstep(TR,TR-.14,e); } ao*=.6+.4*smoothstep(0.,.16,w-abs(p.y)); }
  else if(id==4){ alb=vec3(.4,.39,.36)*(.94+.09*n1); ro=.85; ao=.6+.4*smoothstep(0.,.35,w-abs(p.y)); float s=mod(p.x-.75,1.9), a=abs(p.y); if(a<.11&&s<1.34){ alb=vec3(.5); if(a<.075&&s>.05&&s<1.29) glow=1.; } }
  else if(id==5){ alb=vec3(.56,.55,.53); me=1.; ro=.28; }
  else { float s=p.z*0.+atan(N.x,N.z)*.165; alb=vec3(.23,.225,.21)*(.7+.5*n1); alb*=1.-.55*smoothstep(.35,.5,abs(fract(s/.055)-.5))*(1.-smoothstep(.01,.03,px)); me=.6; ro=.45; ao=.7; }
  NL=N; vec3 V=-d, out_=toW(vec3(-1.,0.,0.)), mid=vWpos+toW(vec3(-.35-o.x,-o.y,S+1.3-o.z)), E0=volE(mid,out_)+lampE(mid,out_), E=E0*open(p,N), dir=vec3(0.), ls=toL(uSunV);
  if(ls.x<-.02&&uSunV.z>0.){ float nl=dot(N,ls); t=-p.x/ls.x; vec3 q=p+ls*t; if(nl>0.&&t>0.){ float s=.006+t*.0047, k=smoothstep(-s,s,w-abs(q.y))*smoothstep(-s,s,HEAD_-q.z)*smoothstep(-s,s,q.z-S); if(k>0.) dir=uSunE*nl*k*sunVis(vWpos+toW(q-o+vec3(-.45,0.,0.)),out_); } E0+=uSunE*max(-ls.x,0.)*.3*citySun(mid); }
  vec3 warm=vec3(1.,.97,.88)*mix(.34,26.,uGlow); E+=E0*.16*exp(-p.x/2.4);
  /* the row of tubes along the ceiling, taken as one line of light */
  float under=max(ce-p.z,.02)*.836; vec2 to=vec2(-p.y,under); float dl=length(to)+.12; vec3 dn_=vec3(0.,to.x/dl,to.y/dl); E+=warm*(max(dot(N,dn_),0.)*(.3+.7*dn_.z)*.85/dl+abs(N.x)*.3/dl+.05)*smoothstep(-1.2,1.2,p.x);
  float nv=max(dot(N,V),1e-3); vec2 ab=envAB(nv,ro); vec3 f0=mix(vec3(.04),alb,me), R=reflect(d,N), mi=(E+warm*.08)*.31831*.5; if(R.x<-.01){ t=-p.x/R.x; vec3 q=p+R*t; float s=.03+t*ro*.5, k=smoothstep(-s,s,w-abs(q.y))*smoothstep(-s,s,HEAD_-q.z)*smoothstep(-s,s,q.z-S); if(k>0.) mi=mix(mi,E0*.31831,k); }
  if(R.z>.05&&id<4){ t=under/max(R.z+uBox.w*FALL*R.x*step(uEnd.y,p.x),.05); float s=.09+t*ro*ro*1.6, v=abs(p.y+R.y*t); mi+=warm*.55*(.09/s)*smoothstep(s,s*.3,v)*step(t,7.); }
  vec3 dif=alb*(1.-me)*(1.-.04*ab.x-ab.y), c=dif*(E+dir)*.31831*ao+mi*(f0*ab.x+ab.y)*ao; if(glow>0.) c=warm*mix(1.6,.54,uGlow);
  #ifdef HAZE
    c=mix(c,uHaze.rgb,hazeAt(reach+T));
  #endif
  return vec4(c,T);
}
void main(){
  int k=int(vT.w+.5); vec3 P=vP, L=normalize(vN), alb=vT.rgb; float px=max(length(dFdx(P)),length(dFdy(P))), ro=.6, me=0., ao=1., glow=0.; vec2 q=abs(L.x)>.7?P.yz:abs(L.y)>.7?P.xz:P.xy;
  if(k==${HOLE}){ vec3 e=toL(vWpos-uEyeW), n; float far=length(e), pix=px/max(far,.05)*max(.2,e.x/far); vec4 c=passage(P,e/far,far,pix,n,ro); gl_FragColor=vec4(c.rgb,.45);
    #ifdef TWO
      gB=vec4(octN(normalize(toW(n))),ro,0.);
    #endif
    return; }
  float n1=vno(q*7.+3.), n2=vno(q*41.), fine=mix(hash2(floor(q*900.)),.5,smoothstep(.0008,.003,px)), foot=smoothstep(.5,0.,P.z-S);
  if(k==${IRON}){ alb*=.82+.3*n1; alb=mix(alb,vec3(.2,.19,.17),.35*smoothstep(.5,1.,L.z)*(.4+n2)); float r=smoothstep(.85,.93,n2*.62+n1*.5)*foot; alb=mix(alb,vec3(.115,.045,.022),r*.85); ro=mix(.34,.5,n1)+.25*r; ao=.7+.3*smoothstep(0.,.08,P.z-S); }
  else if(k==${TILE}||k==${TRIM}){ vec3 i3=tiles(k==${TRIM}&&abs(P.y)>uBox.x+.05&&P.z<HEAD_?q.yx*vec2(1.,1.):q,px); alb=k==${TRIM}?uBand*(.8+.4*i3.x):alb*(.9+.14*i3.x); alb*=1.-.14*n1-.3*foot*(.4+n1); alb=mix(alb,vec3(.17,.155,.13),i3.y*.85); if(i3.x>.988) alb*=.4; ro=mix(.13+.1*i3.x,.8,i3.y); if(px<.01) L=normalize(L+(vec3(abs(L.y),abs(L.x),0.)*(i3.x-.5)+vec3(0.,0.,hash2(i3.xz*31.)-.5))*.03); }
  else if(k==${STONE}){ alb*=.82+.28*n1+.22*(fine-.5); float j=min(abs(fract((P.z-S-.42)/.62+.5)-.5)*.62,1.); if(P.z>S+.5&&P.z<HEAD_-.25&&vT.r>.4) alb*=1.-.45*(1.-smoothstep(.002,.002+max(px,.003),j)); alb=mix(alb,alb*vec3(.5,.47,.42),.55*foot*(.3+n1)+.25*smoothstep(.55,.9,vno(vec2(q.x*9.,q.y*.9)))); ro=.78; }
  else if(k==${STEEL}){ me=1.; ro=.3+.12*n2; alb*=.85+.2*n1; }
  else if(k==${SILL}){ alb*=.7+.4*n1+.3*(fine-.5); ro=.62; ao=.75; }
  else if(k==${SIGN}){ vec3 c=texture2D(uSign,vec2(vU.x,vU.y*uLook.x)).rgb; alb=max(lin(c)*.82,${v3(INK)}); ro=uLook.y>.5?.16:.46; if(uLook.y>.5) glow=mix(.05,2.6,uGlow); }
  else if(k==${LAMP}){ glow=mix(.02,7.,uGlow); ro=.18; }
  else if(k==${STRIP}){ glow=mix(.4,14.,uGlow); ro=.2; }
  else { alb*=.9+.3*n1; ro=.3+.15*n1; alb=mix(alb,vec3(.12,.115,.105),.35*smoothstep(.6,1.,L.z)); }
  if(k!=${LAMP}&&k!=${STRIP}){ alb*=1.-.3*uWet*(1.-me)*(k==${SIGN}?.2:1.); ro=mix(ro,.12,uWet*(k==${SILL}?.7:.4)); if(uSnow>0.){ float s=uSnow*smoothstep(.6,.95,L.z)*smoothstep(.2,.5,n1+uSnow*.5)*(k==${SILL}?.4:1.); alb=mix(alb,vec3(.82,.84,.88),s); ro=mix(ro,.9,s); me*=1.-s; } }
  lit(alb,normalize(toW(L)),ro,me,ao,glow);
}
#else
void main(){ gl_FragColor=vec4(.1,.1,.1,1.); }
#endif`;

/** The picture of one portal: below the black band with name and lines, above it the name in tiles for the end of the passage. -> share of the band */
export function drawPortal(g, w, h, h1, text, colour) {
  g.save(); g.translate(0, h - h1); drawBand(g, w, 0, h1, text); g.restore(); const H = h - h1 - 2, name = text.plain; g.fillStyle = '#e9e3d2'; g.fillRect(0, 0, w, H); g.fillStyle = colour; g.fillRect(H * 0.09, H * 0.09, w - H * 0.18, H * 0.82); g.fillStyle = '#e9e3d2'; g.fillRect(H * 0.15, H * 0.15, w - H * 0.3, H * 0.025); g.fillRect(H * 0.15, H * 0.825, w - H * 0.3, H * 0.025);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 100px Georgia, "Times New Roman", serif`; const px = Math.min(H * 0.46, (w * 84) / g.measureText(name.toUpperCase()).width); g.font = `700 ${px}px Georgia, "Times New Roman", serif`; g.fillText(name.toUpperCase(), w / 2, H * 0.51, w * 0.86); g.textAlign = 'left';
}

/** list: all portals. update(): builds what stands near the walker, one in a frame, and lets go of what lies behind. */
export function createPortals({ list, net, data, low = false }) {
  const group = new THREE.Group(), shown = new Map(), near = new Set(), REACH = low ? 34 : 60, MOST = low ? 3 : 8, cells = new Map(), C = 80, key = (o) => `${o.x},${o.y}`; group.name = 'portals'; group.matrixAutoUpdate = false; let version = 0;
  for (const f of list) { const k = `${Math.floor(f.x / C)},${Math.floor(f.y / C)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f); }
  const each = (x, y, r, fn) => { const a = Math.floor((x - r) / C), b = Math.floor((x + r) / C), c = Math.floor((y - r) / C), d = Math.floor((y + r) / C); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const L = cells.get(`${i},${j}`); if (L) for (const f of L) { const q = Math.hypot(f.x - x, f.y - y); if (q < r) fn(f, q); } } };
  function make(f) {
    const p = passage(f), colour = data.look?.[f.id]?.b || '#2f5a4e', w = low ? 512 : 1024, wide = f.style === 2 ? f.w - 0.04 : f.w + 0.04, h1 = Math.round((w * BAND) / wide), h = h1 + Math.round(w * 0.27), c = document.createElement('canvas'); c.width = w; c.height = h; drawPortal(c.getContext('2d'), w, h, h1, signText(f, net, data), colour); const t = new THREE.CanvasTexture(c); t.anisotropy = low ? 2 : 8;
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { RAILS: low ? 2 : 3 }, side: THREE.DoubleSide, uniforms: { uDir: { value: new THREE.Vector2(f.c, f.s) }, uBox: { value: new THREE.Vector4(f.half, p.u0, p.foot, f.fall) }, uEnd: { value: new THREE.Vector4(p.zf, p.c0, p.c1, p.end) }, uLook: { value: new THREE.Vector4(h1 / h, f.lit ? 1 : 0, f.seed, p.n) }, uBand: { value: new THREE.Color(colour) }, uGlow: GLOW, uSign: { value: t } } });
    const q = new THREE.Mesh(build(f, low), mat); q.position.set(f.x, f.y, 0); q.rotation.z = f.h; q.updateMatrix(); q.matrixAutoUpdate = false; q.updateMatrixWorld(true); q.castShadow = true; q.userData.still = true; q.name = 'portal'; return q;
  }
  const drop = (f, q) => { q.removeFromParent(); q.geometry.dispose(); q.material.uniforms.uSign.value.dispose(); q.material.dispose(); shown.delete(f); near.delete(key(f)); version++; };
  let wait = 0, by = [], bx = 1e9, by_ = 1e9;
  return {
    group, list, shown, real: { get v() { return version; }, has: (o) => near.has(key(o)) },
    update(x, y) {
      if (wait-- > 0) return; const want = []; each(x, y, REACH, (f, d) => want.push([d, f])); want.sort((a, b) => a[0] - b[0]); want.length = Math.min(want.length, MOST); for (const [f, q] of shown) if (Math.hypot(f.x - x, f.y - y) > REACH + 14 || (shown.size > MOST && !want.some((w) => w[1] === f))) drop(f, q);
      wait = 7; for (const [, f] of want) if (!shown.has(f) && net.stops[f.id]) { const q = make(f); shown.set(f, q); near.add(key(f)); group.add(q); version++; wait = 0; break; }
    },
    /** The frame juts out before the wall: nobody walks into it, nor through the opening (one goes in by the offer). */
    collide(p, r) {
      if (Math.abs(p[0] - bx) + Math.abs(p[1] - by_) > 14) { bx = p[0]; by_ = p[1]; by = []; each(bx, by_, 26, (f) => by.push(f)); } let hit = false;
      for (const f of by) { const [u, v] = local(f, p[0], p[1]), a = Math.abs(v) - f.out; if (u > 0.4 || u < -PROUD - r || a > r) continue; let U = u, V = v; if (a <= 0) U = -PROUD - r; else { const du = Math.max(0, -PROUD - u), d = Math.hypot(du, a); if (d >= r) continue; const k = d > 1e-6 ? r / d : 1; U = du ? -PROUD - du * k : u; V = Math.sign(v) * (f.out + a * k); } p[0] = f.x + f.c * U - f.s * V; p[1] = f.y + f.s * U + f.c * V; hit = true; } return hit;
    },
    reset() { for (const [f, q] of [...shown]) drop(f, q); },
  };
}
