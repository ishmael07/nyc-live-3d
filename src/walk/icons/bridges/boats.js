// Boats on the rivers and in the harbour: the fast catamarans of the city, the great orange ferry to Staten Island, tugs that push a barge. Each runs round a closed course that is worked out from the time alone,
// so that every player sees the same boat at the same place. Lengths and speeds are the published ones: 26 m and 20 knots, 94.5 m and 15 knots, a tow of 90 m and 7 knots.
import * as THREE from 'three';
import { W, HEAD, OUT2 } from '../../shade.js';

const { hypot, abs, max, min, cos, sin, atan2, PI, ceil } = Math, BOTH = [-1, 1], lerp = (a, b, k) => a + (b - a) * k;
/** Middle of the fairway, in metres of the map (kept 30 m clear of every bank, test/bridges.test.js). */
export const WAYS = {
  east: [[-2066, -4184], [-1718, -4122], [-1395, -3784], [-911, -3617], [-429, -3623], [119, -3590], [607, -3223], [658, -2949], [928, -2115], [1054, -1224], [1012, -334], [1160, 420], [1510, 800], [1390, 1040], [1480, 1290], [1575, 1470]],
  north: [[1575, 1470], [1914, 1963], [2404, 2642], [2836, 3302], [3300, 3920]],
  island: [[-3050, -4700], [-3600, -5000], [-4400, -5700], [-4750, -6676], [-5904, -8455], [-7169, -10012]],
  hudson: [[-3560, -4500], [-3650, -3750], [-3542, -3005], [-3289, -1336], [-2952, 557], [-2295, 2459], [-1538, 3932], [-675, 5457], [337, 7574], [1434, 9803], [2193, 11921], [2699, 13370]],
};
/** way, kind, how many, speed in m/s, metres to the right of the middle */
export const FLEET = [['east', 0, 4, 10.3, 24], ['north', 0, 1, 10.3, 20], ['hudson', 0, 4, 10.3, 60], ['island', 1, 2, 7.7, 60], ['east', 2, 1, 3.4, 10], ['hudson', 2, 2, 3.6, 25]];
export const SIZE = [[26, 4.2], [94.5, 10.6], [92, 7.6]]; // length, half the width

/** The closed course: up on the right-hand side, a turn, down on the other; corners rounded. Every 12 m a point. */
export function course(P, off) {
  const Q = [], side = (R) => { for (let i = 0; i < R.length; i++) { const a = R[max(0, i - 1)], b = R[min(R.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); Q.push([R[i][0] + ((b[1] - a[1]) / l) * off, R[i][1] - ((b[0] - a[0]) / l) * off]); } }; side(P); side([...P].reverse());
  let C = Q; for (let k = 0; k < 4; k++) C = C.flatMap((a, i) => { const b = C[(i + 1) % C.length]; return [[lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)], [lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)]]; });
  const S = [0]; for (let i = 1; i <= C.length; i++) S.push(S[i - 1] + hypot(C[i % C.length][0] - C[i - 1][0], C[i % C.length][1] - C[i - 1][1])); const L = S[C.length];
  return { L, at(s, o) { s = ((s % L) + L) % L; let a = 0, b = C.length; while (b - a > 1) { const m = (a + b) >> 1; S[m] <= s ? (a = m) : (b = m); } const p = C[a], q = C[(a + 1) % C.length], k = (s - S[a]) / (S[a + 1] - S[a] || 1); o[0] = lerp(p[0], q[0], k); o[1] = lerp(p[1], q[1], k); return o; } };
}
let courses = null; const way = (i) => (courses ||= FLEET.map(([w, , , , o]) => course(WAYS[w], o)))[i];
/** Where boat k of line i is at time t: [x, y, heading]. */
export function where(i, k, t, out) { const [, , n, v] = FLEET[i], c = way(i), s = (t * v + (k / n) * c.L + i * 733) % c.L; c.at(s - 9, out); const x = out[0], y = out[1]; c.at(s + 9, out); out[2] = atan2(out[1] - y, out[0] - x); out[0] = (out[0] + x) / 2; out[1] = (out[1] + y) / 2; return out; }

// ---------------------------------------------------------------- shapes. x ahead, y to port, z above the water; what: 0 paint, 1 panes, 2 lamp
const rgb = (c) => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; };
class Yard {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.col = [1, 1, 1]; this.what = 0; }
  use(c, what = 0) { this.col = rgb(c); this.what = what; return this; }
  face(...V) { const [a, b, c] = V, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1, k = this.p.length / 3; for (const v of V) { this.p.push(...v); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...this.col, this.what); } for (let i = 2; i < V.length; i++) this.i.push(k, k + i - 1, k + i); return this; }
  box(x0, x1, y0, y1, z0, z1, rake = 0) { const a = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], t = [[x0, y0], [x1 - rake, y0], [x1 - rake, y1], [x0, y1]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.face([...a[i], z0], [...a[j], z0], [...t[j], z1], [...t[i], z1]); } return this.face(...t.map((q) => [...q, z1])); }
  /** A hull: stations [x, half width below, half width above, z of the keel, z of the deck], from stern to bow, its middle at y = o. */
  hull(T, o = 0, deck = null) { const side = this.col; for (let i = 0; i + 1 < T.length; i++) { const [x0, a0, b0, k0, d0] = T[i], [x1, a1, b1, k1, d1] = T[i + 1]; this.col = side; this.face([x0, o - a0, k0], [x1, o - a1, k1], [x1, o - b1, d1], [x0, o - b0, d0]).face([x1, o + a1, k1], [x0, o + a0, k0], [x0, o + b0, d0], [x1, o + b1, d1]); if (deck) this.use(deck); this.face([x0, o - b0, d0], [x1, o - b1, d1], [x1, o + b1, d1], [x0, o + b0, d0]); } this.col = side; const [x, a, b, k, d] = T[0]; this.face([x, o + a, k], [x, o - a, k], [x, o - b, d], [x, o + b, d]); const e = T[T.length - 1]; if (e[2] > 0.1) this.face([e[0], o - e[1], e[3]], [e[0], o + e[1], e[3]], [e[0], o + e[2], e[4]], [e[0], o - e[2], e[4]]); return this; }
  /** Rows of panes just outside a box. */
  panes(x0, x1, y, z0, z1, ends = '') { const e = 0.03; this.use('#20282c', 1); this.face([x0, -y - e, z0], [x1, -y - e, z0], [x1, -y - e, z1], [x0, -y - e, z1]).face([x1, y + e, z0], [x0, y + e, z0], [x0, y + e, z1], [x1, y + e, z1]); if (ends.includes('f')) this.face([x1 + e, -y, z0], [x1 + e, y, z0], [x1 + e, y, z1], [x1 + e, -y, z1]); if (ends.includes('b')) this.face([x0 - e, y, z0], [x0 - e, -y, z0], [x0 - e, -y, z1], [x0 - e, y, z1]); return this; }
  rail(x0, x1, y, z, c = '#c9cdcd') { this.use(c); for (const e of BOTH) { this.box(x0, x1, e * y - 0.03, e * y + 0.03, z + 1, z + 1.06); this.box(x0, x1, e * y - 0.02, e * y + 0.02, z + 0.5, z + 0.54); for (let k = 0, n = ceil((x1 - x0) / 2.4); k <= n; k++) { const x = lerp(x0, x1, k / n); this.box(x - 0.03, x + 0.03, e * y - 0.03, e * y + 0.03, z, z + 1); } } return this; }
  lamp(x, y, z, c, r = 0.16) { return this.use(c, 2).box(x - r, x + r, y - r, y + r, z - r, z + r); }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
const lights = (Y, w, x, z, top) => Y.lamp(x, w, z, '#ff1a10').lamp(x, -w, z, '#10ff50').lamp(top[0], 0, top[1], '#fff2d8', 0.2);
function catamaran() {
  const Y = new Yard(), WHITE = '#e4e8e8', BLUE = '#1d4f86'; for (const e of BOTH) Y.use(BLUE).hull([[-13, 1.0, 1.25, -0.6, 1.7], [-6, 1.05, 1.3, -0.8, 1.7], [4, 0.9, 1.3, -0.8, 1.8], [10, 0.4, 1.0, -0.7, 2.1], [13, 0.05, 0.3, -0.2, 2.4]], e * 2.95, '#8d9596');
  Y.use('#5f6a70').box(-12.4, 9.4, -2.6, 2.6, 0.9, 1.72); Y.use(WHITE).box(-9.4, 8.2, -4.1, 4.1, 1.72, 4.2, 1.6).box(-12.4, -9.4, -4.1, 4.1, 1.72, 1.95); Y.panes(-9, 6.2, 4.1, 2.45, 3.6, 'b'); Y.use('#20282c', 1).face([8.0, -3.8, 2.4], [8.0, 3.8, 2.4], [7.2, 3.8, 3.65], [7.2, -3.8, 3.65]); Y.use(BLUE).box(-9.45, 8.25, -4.14, 4.14, 1.75, 2.1, 0.2);
  Y.use('#9aa2a3').box(-9.6, 6.4, -4.2, 4.2, 4.2, 4.3); Y.rail(-9.4, 0.6, 4.05, 4.3).rail(8.4, 11.4, 3.3, 2); Y.use('#3d5a78'); for (let i = 0; i < 6; i++) for (const o of [-2.6, -0.9, 0.9, 2.6]) Y.box(-8.6 + i * 1.35, -8.1 + i * 1.35, o - 0.7, o + 0.7, 4.3, 5.05); // benches on the open deck
  Y.use(WHITE).box(1, 5.2, -2.5, 2.5, 4.3, 6.7, 0.8); Y.panes(1.6, 4.2, 2.5, 5.3, 6.3, 'b'); Y.use('#20282c', 1).face([4.95, -2.4, 5.2], [4.95, 2.4, 5.2], [4.55, 2.4, 6.35], [4.55, -2.4, 6.35]); Y.use('#d9dede').box(0.8, 4.8, -2.7, 2.7, 6.7, 6.8); Y.use('#cfd3d3').box(1.6, 1.8, -0.1, 0.1, 6.8, 9.4).box(1.4, 2, -1.1, 1.1, 8, 8.12); lights(Y, 2.6, 4, 6.5, [1.7, 9.5]); return Y.done();
}
function orange() {
  const Y = new Yard(), O = '#d9691b', D = '#b9551a'; Y.use('#2d2f30').hull([[-47, 3, 5, -0.8, 1.4], [-38, 7.5, 9.2, -0.8, 1.4], [-24, 9.8, 10.5, -0.8, 1.4], [24, 9.8, 10.5, -0.8, 1.4], [38, 7.5, 9.2, -0.8, 1.4], [47, 3, 5, -0.8, 1.4]], 0); Y.use(O).hull([[-47.2, 5, 5.6, 1.4, 4.6], [-38, 9.2, 9.8, 1.4, 4.6], [-24, 10.5, 10.6, 1.4, 4.6], [24, 10.5, 10.6, 1.4, 4.6], [38, 9.2, 9.8, 1.4, 4.6], [47.2, 5, 5.6, 1.4, 4.6]], 0, '#6d6a63');
  for (const [z, x, y] of [[4.6, 39, 9.7], [7.6, 37, 9.7], [10.5, 31, 8.6]]) { Y.use(O).box(-x, x, -y, y, z, z + 2.85); Y.panes(-x + 1.2, x - 1.2, y, z + 1.0, z + 2.15, 'fb'); Y.use(D).box(-x - 1.4, x + 1.4, -y - 0.35, y + 0.35, z + 2.85, z + 2.98); } Y.rail(-41, -37.5, 7.4, 4.65, '#c9b9a0').rail(37.5, 41, 7.4, 4.65, '#c9b9a0').rail(-36, 36, 9.7, 10.55, '#d8cdb8');
  for (const e of BOTH) { Y.use('#e6e2d6').box(e * 26 - 3.2, e * 26 + 3.2, -4.6, 4.6, 13.5, 16.6); Y.panes(e * 26 - 3, e * 26 + 3, 4.6, 14.8, 16, 'fb'); Y.use(D).box(e * 26 - 3.6, e * 26 + 3.6, -5, 5, 16.6, 16.75); Y.use('#cfd0cc').box(e * 26 - 0.12, e * 26 + 0.12, -0.12, 0.12, 16.7, 22.4); Y.use(O).box(e * 9 - 2.4, e * 9 + 2.4, -1.9, 1.9, 13.4, 19.2); Y.use('#1f2122').box(e * 9 - 2.45, e * 9 + 2.45, -1.95, 1.95, 19.2, 20.6); for (const s of BOTH) Y.use('#d86a1c').box(e * 17 - 3.4, e * 17 + 3.4, s * 7.6 - 0.9, s * 7.6 + 0.9, 14.4, 15.5); }
  Y.lamp(26, 0, 22.5, '#fff2d8', 0.3); return lights(Y, 10.8, 30, 9.6, [-26, 22.5]).done();
}
function tow() {
  const Y = new Yard(); Y.use('#3a2a24').hull([[-16, 7, 7.6, -0.6, 2.3], [38, 7.4, 7.6, -0.6, 2.3], [44, 6.4, 7.4, 0.3, 2.4], [46, 5.4, 7, 1.2, 2.5]], 0, '#54483f'); Y.use('#6d6153').hull([[-13, 6.4, 5.8, 2.3, 3.4], [36, 6.4, 5.8, 2.3, 3.4]], 0); for (let i = 0; i < 6; i++) { const x = -11 + i * 8.4; Y.use(i & 1 ? '#8d8471' : '#7e7565').hull([[x - 3.6, 5.4, 0.4, 3.4, 3.5], [x, 5.5, 1.2, 3.4, 5.1 + (i % 3) * 0.3], [x + 3.7, 5.4, 0.4, 3.4, 3.5]], 0); } // heaps of sand and stone
  Y.use('#1d1f21').hull([[-46, 3, 3.8, -0.9, 1.5], [-40, 4.2, 4.8, -0.9, 1.5], [-24, 4.2, 4.8, -0.9, 2], [-17.6, 2.6, 3.8, -0.5, 2.9]], 0, '#7b3b2c'); Y.use('#c23a22').hull([[-45.8, 3.86, 3.95, 1.2, 1.5], [-40, 4.84, 4.95, 1.2, 1.5], [-24, 4.84, 4.95, 1.7, 2]], 0, '#7b3b2c'); Y.use('#e2dfd4').box(-36, -23, -2.9, 2.9, 1.8, 4.5).box(-31, -24, -2.5, 2.5, 4.5, 7).box(-28.6, -24.6, -2.1, 2.1, 7, 9.6); Y.panes(-35, -24, 2.9, 2.9, 3.7).panes(-30.4, -24.6, 2.5, 5.4, 6.3, 'f').panes(-28.3, -24.8, 2.1, 7.9, 9.1, 'fb'); Y.use('#b3341f').box(-29, -24.2, -2.4, 2.4, 9.6, 9.75); Y.use('#23262a').box(-34.6, -32.8, 1.1, 2.3, 4.5, 8.4).box(-34.6, -32.8, -2.3, -1.1, 4.5, 8.4); Y.use('#c9ccc8').box(-27, -26.8, -0.1, 0.1, 9.7, 13.6);
  Y.use('#17191a'); for (const e of BOTH) for (let i = 0; i < 5; i++) Y.box(-41 + i * 4, -39.4 + i * 4, e * 4.95 - 0.25, e * 4.95 + 0.25, 0.4, 1.6); /* old tyres */ Y.lamp(45, 0, 3.4, '#fff2d8', 0.2); return lights(Y, 2.35, -25.5, 9.3, [-26.9, 13.6]).done();
}
export const MAKE = [catamaran, orange, tow];
const VS = 'attribute vec4 tone; varying vec3 vWpos, vNn, vP; varying vec4 vC; void main(){ vC=tone; vP=position; vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; vNn=mat3(modelMatrix)*normal; /*hill:level 1.45*/gl_Position=projectionMatrix*viewMatrix*q; }';
const FS = /* glsl */ `varying vec3 vNn, vP; varying vec4 vC;
void main(){ vec3 N=normalize(vNn), V=normalize(uEyeW-vWpos), c=vC.rgb, emi=vec3(0.); float dist=distance(uEyeW,vWpos), px=dist*.0011, rough=.42, F=.04+.5*pow(1.-max(dot(N,V),0.),5.);
  float dirt=smoothstep(1.3,.0,vP.z)*step(vC.a,.5); c=mix(c,vec3(.05,.052,.035),dirt*.55*(.6+.4*sin(vP.x*3.1+sin(vP.x*.7)*4.))); c*=1.-.25*uWet;
  if(vC.a>.5&&vC.a<1.5){ float u=abs(N.x)>.7?vP.y:vP.x, f=abs(fract(u/1.55)-.5)*1.55, bar=smoothstep(.70-px,.70+px+.01,f)*(1.-smoothstep(.5,1.4,px)); float r=fract(sin(floor(u/1.55)*12.99+floor(vP.z/2.9)*78.2)*43758.5); rough=.08; F=.06+.94*pow(1.-max(dot(N,V),0.),5.); c=mix(vec3(.030,.036,.038),vec3(.30),bar); emi=uDark*vec3(1.,.80,.52)*(.45+.45*r)*(1.-bar); F*=1.-bar; }
  if(vC.a>1.5) emi=c*(.05+uDark*26.);
  vec3 amb=volE(vWpos,N)+lampE(vWpos,N)*.5, dir=uSunE*max(dot(N,uSunV),0.)*sunVis(vWpos,N), R=reflect(-V,N), H=normalize(V+uSunV), lu=vec3(.3,.6,.1); R.z=abs(R.z); float a2=rough*rough*rough*rough+1e-3, nh=max(dot(N,H),0.), dn=nh*nh*(a2-1.)+1.;
  vec3 ind=c*amb*.3183+litAll(textureLod(uEnvC,R,rough*5.).rgb,R)*F, sun=dir*(c*.3183+min(a2/(3.14159*dn*dn)*.25,12.)*.04); gl_FragColor=vec4(ind+sun+emi,clamp(dot(ind,lu)/max(dot(ind+sun+emi,lu),1e-4),0.,1.));
  #ifdef TWO
    gB=vec4(octN(N),rough,0.);
  #endif
}`;
/** water: takes the wakes (water.js). tide: height of the water. */
export function createBoats({ low, water = null, tide = -1.45, now = () => Date.now() / 1000 }) {
  const REACH = low ? 1800 : 4200, MOST = low ? 3 : 6, group = new THREE.Group(), mat = new THREE.ShaderMaterial({ uniforms: { ...W }, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: VS, fragmentShader: OUT2 + HEAD + FS }), geo = [null, null, null], all = [], wakes = [], q = [0, 0, 0]; group.name = 'boats';
  FLEET.forEach(([, kind, n, v], i) => { for (let k = 0; k < n; k++) all.push({ i, k, kind, v, d: 1e9, mesh: null, x: 0, y: 0, a: 0 }); }); const byD = (a, b) => a.d - b.d;
  return {
    group, get list() { return all; }, stats: () => ({ boats: all.filter((b) => b.mesh?.visible).length, triangles: all.reduce((n, b) => n + (b.mesh?.visible ? b.mesh.geometry.index.count / 3 : 0), 0) }),
    update(px, py) {
      const t = now(); for (const b of all) { where(b.i, b.k, t, q); b.x = q[0]; b.y = q[1]; b.a = q[2]; b.d = hypot(b.x - px, b.y - py); } all.sort(byD); let built = false; wakes.length = 0;
      for (let j = 0; j < all.length; j++) { const b = all[j], on = j < MOST && b.d < REACH; if (on && !b.mesh) { if (!geo[b.kind]) { if (built) continue; built = true; geo[b.kind] = MAKE[b.kind](); } b.mesh = new THREE.Mesh(geo[b.kind], mat); b.mesh.renderOrder = 4; group.add(b.mesh); } if (!b.mesh) continue; b.mesh.visible = on; if (!on) continue; // one shape in a frame
        const m = SIZE[b.kind][0], s = min(1, 26 / m), f = t + b.k * 7 + b.i * 13; b.mesh.position.set(b.x, b.y, tide + sin(f * 0.9) * 0.10 * s); b.mesh.rotation.set(sin(f * 0.71) * 0.022 * s, -sin(f * 0.83) * 0.012 * s - (b.kind ? 0 : 0.022), b.a, 'ZYX'); if (wakes.length < 4) wakes.push([b.x, b.y, b.a, m, SIZE[b.kind][1], b.v]); }
      water?.boats(wakes); return wakes.length;
    },
    dispose() { for (const g of geo) g?.dispose(); mat.dispose(); },
  };
}
