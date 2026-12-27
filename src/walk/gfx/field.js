// Things take light from the ground they stand on: people, cars, posts, bins, stands, trunks. Each frame every one near by is drawn, as one or a few plain boxes, into two small pictures of the
// ground seen from above (near: 5 cm a point, far: 40 cm). A point holds how much of the light of a level place all things around hide from it, from which side, and how high the ground is that
// they stand on. The share is exact for a box (Lambert's formula for polygons, 1760), and shares of several things add up as thicknesses do: light left = exp(-sum). Under a car it is nearly
// black with a soft rim, beside it darker toward the car, and all of that needs one texture read. What hangs overhead (awnings, sheds, crowns, decks) comes from the map seen from above and
// lies in a third picture, which is only drawn again when that map is. Read by daylight.js: volE.
import * as THREE from 'three';

const LAY = 0.1, NL = 34, NB = 24, OVER = 2.15, MORE = 3; // height of a layer, layers looked at, columns across; what begins higher than that is overhead
/** Finds the few boxes that stand in for a model, a little with every step: [middle x, y, half x, half y, z0, z1, how much of its side view is filled, how much of its bottom the box below hides] each. Models that do not stand on the ground give none. Triangles from g.userData.holes on are nets, wires and slats cut out of a picture: they count half. */
export function* slabs(g, most = 3) {
  const holes = g.userData.holes ?? Infinity, P = g.attributes.position, I = g.index?.array, n = Math.floor((I ? I.length : P.count) / 3), step = Math.max(1, Math.ceil(n / 4000)); if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox, wx = max.x - min.x || 1e-3, wy = max.y - min.y || 1e-3; if (min.z > 0.3 || max.z < 0.12 || wx > 15 || wy > 15 || !(wx * wy >= 0)) return [];
  // for every layer: how much of each column is filled as seen from the front and from the side (sides turned to us and away are counted apart), how far the model reaches there, and between which heights
  const F = [0, 1, 2, 3].map(() => new Float32Array(NL * NB)), A = [0, 1].map(() => new Float32Array(NL * NB).fill(1e9)), E = [0, 1].map(() => new Float32Array(NL * NB).fill(-1e9)), L = [0, 1].map(() => new Float32Array(NL * NB).fill(9)), H = [0, 1].map(() => new Float32Array(NL * NB).fill(-9)), Z0 = new Float32Array(NL).fill(9), Z1 = new Float32Array(NL).fill(-9), D = [1e9, -1e9, 1e9, -1e9].map((v) => new Float32Array(NL).fill(v)) /* reach across the corners: x + y and x - y */, V = new Float32Array(9), O = [min.x, min.y], Q = [NB / wx, NB / wy], raw = P.array instanceof Float32Array && !P.isInterleavedBufferAttribute && P.itemSize === 3 ? P.array : null;
  for (let t = 0, done = 0; t < n; t += step) {
    if (++done % 250 === 0) yield null; let lo = 1e9, hi = -1e9; for (let j = 0; j < 3; j++) { const v = I ? I[t * 3 + j] : t * 3 + j; if (raw) { V[j * 3] = raw[v * 3]; V[j * 3 + 1] = raw[v * 3 + 1]; V[j * 3 + 2] = raw[v * 3 + 2]; } else { V[j * 3] = P.getX(v); V[j * 3 + 1] = P.getY(v); V[j * 3 + 2] = P.getZ(v); } const z = V[j * 3 + 2]; if (z < lo) lo = z; if (z > hi) hi = z; }
    const ax = V[3] - V[0], ay = V[4] - V[1], az = V[5] - V[2], bx = V[6] - V[0], by = V[7] - V[1], bz = V[8] - V[2], ny = az * bx - ax * bz, nx = ay * bz - az * by, per = ((t < holes ? 0.5 : 0.25) * step) / LAY, md = V[2] + V[5] + V[8] - lo - hi, wide = Math.max(hi - lo, 1e-6), below = (z) => (z <= lo ? 0 : z >= hi ? 1 : z < md ? ((z - lo) * (z - lo)) / ((md - lo) * wide) : 1 - ((hi - z) * (hi - z)) / Math.max((hi - md) * wide, 1e-12)); // share of the triangle under a height
    for (let k = Math.max(0, Math.floor(lo / LAY)); k < NL && k * LAY <= hi; k++) {
      const a = k * LAY, b = a + LAY; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; // the part of the triangle in this layer
      for (let j = 0; j < 9; j += 3) { const i = (j + 3) % 9, zj = V[j + 2], d = V[i + 2] - zj; let u = 0, w = 1; if (Math.abs(d) < 1e-9) { if (zj < a || zj > b) continue; } else { const p = (a - zj) / d, q = (b - zj) / d; u = Math.max(0, Math.min(p, q)); w = Math.min(1, Math.max(p, q)); if (u > w) continue; }
        for (let m = 0; m < 2; m++) { const s = m ? w : u, x = V[j] + (V[i] - V[j]) * s, y = V[j + 1] + (V[i + 1] - V[j + 1]) * s; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x + y < D[0][k]) D[0][k] = x + y; if (x + y > D[1][k]) D[1][k] = x + y; if (x - y < D[2][k]) D[2][k] = x - y; if (x - y > D[3][k]) D[3][k] = x - y; } }
      if (x1 < x0) continue; Z0[k] = Math.min(Z0[k], Math.max(a, lo)); Z1[k] = Math.max(Z1[k], Math.min(b, hi));
      const part = per * (below(b) - below(a)), za = Math.max(a, lo), zb = Math.min(b, hi); for (let m = 0; m < 2; m++) { const p = (m ? y0 : x0) - O[m], q = (m ? y1 : x1) - O[m], c = Q[m], i1 = Math.min(NB - 1, Math.floor(q * c)), l = m ? x0 : y0, h = m ? x1 : y1, v = m ? nx : ny, B = F[v > 0 ? m : m + 2], d = (Math.abs(v) * part * c) / Math.max(q - p, 1e-5) / c; for (let i = Math.max(0, Math.floor(p * c)); i <= i1; i++) { const e = k * NB + i; B[e] += d * (q - p > 1e-5 ? Math.max(0, Math.min(q * c, i + 1) - Math.max(p * c, i)) : 0); if (l < A[m][e]) A[m][e] = l; if (h > E[m][e]) E[m][e] = h; if (za < L[m][e]) L[m][e] = za; if (zb > H[m][e]) H[m][e] = zb; } }
    }
  }
  // the usual reach of a layer, not the farthest: a mirror does not make a car wider. Where most of a layer is empty, a few posts and a panel, all of them count
  const S = [], T = [], mid = (B, m, k, far) => { T.length = 0; for (let i = 0; i < NB; i++) if (E[m][k * NB + i] >= A[m][k * NB + i]) T.push(B[m][k * NB + i]); T.sort((a, b) => a - b); if (T.length < NB / 2) far = far < 0.5 ? 0 : 1; return T[Math.min(T.length - 1, Math.floor(T.length * far))]; };
  for (let k = 0; k < NL; k++) { if (Z1[k] < Z0[k]) continue; const l = { z0: Z0[k], z1: Z1[k], x0: mid(A, 1, k, 0.4), x1: mid(E, 1, k, 0.6), y0: mid(A, 0, k, 0.4), y1: mid(E, 0, k, 0.6), c: 0 }; if (l.x0 === undefined || l.y0 === undefined) continue;
    // whatever is round (its corners reach half as far as those of a square) gets a box of 0.76 of its width: beside posts, trunks and bins that comes within 0.04 of rays to a real cylinder, a box as wide as that hides 0.1 too much
    const full = mid(E, 1, k, 1) - mid(A, 1, k, 0) + mid(E, 0, k, 1) - mid(A, 0, k, 0), less = 0.12 * Math.max(0, Math.min(1, (0.85 - ((D[1][k] - D[0][k]) * (D[3][k] - D[2][k])) / (full * full)) / 0.3)), px = (l.x1 - l.x0) * less, py = (l.y1 - l.y0) * less; l.x0 += px; l.x1 -= px; l.y0 += py; l.y1 -= py; let s = 0, v = 0; for (let m = 0; m < 2; m++) for (let i = 0; i < NB; i++) { const u = O[m] + i / Q[m], o = Math.min(u + 1 / Q[m], m ? l.y1 : l.x1) - Math.max(u, m ? l.y0 : l.x0); if (o > 0) { const e = k * NB + i; v += o; s += Math.min(o, Math.min(Math.max(F[m][e], F[m + 2][e]) * LAY, Math.max(0, H[m][e] - L[m][e]) /* slats behind one another hide no more than one of them */) / Math.max(l.z1 - l.z0, 0.004) / Q[m]); } } l.c = v > 0 ? Math.min(1, (1.1 * s) / v) : 1; S.push(l); }
  yield null; const w = (q) => q.x1 - q.x0 + q.y1 - q.y0, cut = (a, m) => (a.z1 - a.z0) * (Math.abs(a.x0 - m.x0) + Math.abs(a.x1 - m.x1) + Math.abs(a.y0 - m.y0) + Math.abs(a.y1 - m.y1) + Math.abs(a.c - m.c) * w(m)), join = (a, b) => { const h = a.z1 - a.z0 || 1e-4, k = b.z1 - b.z0 || 1e-4, m = { z0: a.z0, z1: b.z1, x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), c: 0 }; m.c = Math.min(1, (h * a.c * w(a) + k * b.c * w(b)) / Math.max((m.z1 - m.z0) * w(m), 1e-4)); return m; };
  if (max.z > OVER) for (let i = 1; i < S.length; i++) if (S[i].z0 > 1.45 && w(S[i]) > w(S[i - 1]) + 0.35) S.length = i; // from there on it is a roof, an umbrella, a crown: overhead
  while (S.length > 1) { let at = 0, low = 1e9; for (let i = 0; i + 1 < S.length; i++) { const m = join(S[i], S[i + 1]), e = cut(S[i], m) + cut(S[i + 1], m) + 3 * Math.max(0, S[i + 1].z0 - S[i].z1 - 0.01); if (e < low) { low = e; at = i; } } if (S.length <= most && low > 0.012) break; S.splice(at, 2, join(S[at], S[at + 1])); }
  // what a box stands on hides its bottom: the last number says how much of that
  S.forEach((s, i) => { const b = S[i - 1], o = (a, c) => Math.max(0, Math.min(1, a / Math.max(c, 1e-3))); s.on = b && s.z0 - b.z1 < 0.02 ? b.c * o(Math.min(s.x1, b.x1) - Math.max(s.x0, b.x0), s.x1 - s.x0) * o(Math.min(s.y1, b.y1) - Math.max(s.y0, b.y0), s.y1 - s.y0) : 0; });
  const box = (s) => [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.x1 - s.x0) / 2, (s.y1 - s.y0) / 2, Math.max(0, s.z0), s.z1, s.c, s.on || 0], stay = S.filter((s) => s.z0 < OVER && s.c * (s.z1 - s.z0) * w(s) > 0.006), found = stay.map(box); if (stay.length) found.one = [box(stay.reduce(join))]; return found; // one: a single box for all of it, where a point is 40 cm wide
}
/** The same at one go. */
export function slabsOf(g, most) { const it = slabs(g, most); for (;;) { const q = it.next(); if (q.done) return q.value; } }
/** What has been found so far: geometry -> boxes. gfx/cube.js draws the cars from them. */
export const BOXES = new WeakMap();
/** Somebody 1.78 m tall whose pose nobody knows: legs a step apart, body with the arms, head. */
export const BODY = [[0, 0, 0.15, 0.16, 0, 0.84, 0.62], [0, 0, 0.13, 0.235, 0.84, 1.66, 0.9]];
/** What is this among the things that throw shadows? 2 people, 1 cars, 0 anything else, -1 people who are in the list already: whoever is near is drawn with a body of his own for the finest map of the sun and once more, with everybody else, for the others
 *  (people/stock.js). bits: the maps it is drawn into. */
export const kindOf = (o, bits) => { const a = o.geometry?.attributes; return !a || o.userData.hull ? 0 : a.aBone || a.aBody ? (a.aBone || bits & 1 ? 2 : -1) : a.drive || a.aAnim ? 1 : 0; };
// Points of a body in the pose its mesh is stored in, between men and women (people/bones.js), with the bone they hang on: heel, tip of the shoe, ankle and knee of the left leg, the same of the right one, hips, neck
const JOINTS = [13, -0.108, 0.102, 0, 14, 0.167, 0.171, 0, 13, -0.04, 0.119, 0.1, 12, -0.008, 0.108, 0.5, 17, -0.108, -0.102, 0, 18, 0.167, -0.171, 0, 17, -0.04, -0.119, 0.1, 16, -0.008, -0.108, 0.5, 0, 0, 0, 0.918, 3, -0.043, 0, 1.5], Q = new Float64Array(30);
/** Where they are now: rows a and b of the texture with the poses (three rows of a 3x4 matrix per bone), f of the way from a to b. false: nobody has worked out this row yet. */
function joints(T, a, b, f) {
  const D = T.data, R = T.width * 4; for (let n = 0; n < 10; n++) { const j = n * 4, x = JOINTS[j + 1], y = JOINTS[j + 2], z = JOINTS[j + 3], k = a * R + JOINTS[j] * 12, m = b * R + JOINTS[j] * 12; for (let i = 0; i < 3; i++) { const q = i * 4; let v = D[k + q] * x + D[k + q + 1] * y + D[k + q + 2] * z + D[k + q + 3]; if (f > 0.004) v += (D[m + q] * x + D[m + q + 1] * y + D[m + q + 2] * z + D[m + q + 3] - v) * f; Q[n * 3 + i] = v; } }
  return Q[26] !== 0 || Q[29] !== 0;
}

// The share of a box: F = 1/(2 pi) * sum over the edges of its outline of (angle of the edge) * (normal of the plane through the edge and the point). Sides turned to the point show their upper edge, sides turned
// away the lower one, so that a box in the air shows its bottom. If it stands on another box (vC.w: how much of its bottom that one hides), the two together hide what they cover both only once. The whole vector and not only its upward part is kept: it says at once how much an upright face loses.
const VS = 'attribute vec4 aA, aB, aC; uniform vec3 uAt; varying vec2 vP; flat varying vec4 vA, vB, vC; void main(){ vec2 q=position.xy*(aB.xy+aC.z); vP=q; vA=aA; vB=aB; vC=aC; vec2 w=aA.xy+vec2(aA.z*q.x-aA.w*q.y,aA.w*q.x+aA.z*q.y); /*hill:none*/gl_Position=vec4((w-uAt.xy)*uAt.z,0.,1.); }';
const FS = /* glsl */ `precision highp float; uniform vec2 uRim; varying vec2 vP; flat varying vec4 vA, vB, vC;
float arc(float x, float s2){ float y=abs(x), g=1.570661+y*(-.99217+y*(.711311+y*(-.400932+y*.111266))); return x<0.?3.1415927*inversesqrt(max(s2,1e-12))-g:g; } // angle over sine of two directions, from their cosine (and the square of the sine): a fit, 0.0001 off at most
vec3 ed(vec3 a, vec3 b){ vec3 c=cross(a,b); return c*arc(dot(a,b),dot(c,c)); }
float turn(vec2 a, vec2 b){ a=normalize(a); b=normalize(b); float s=a.x*b.y-a.y*b.x; return s*arc(dot(a,b),s*s); }
void main(){ vec2 h=vB.xy, p=vP, o=max(abs(p)-h,0.)/vC.z; float t=dot(o,o); if(t>=1.) discard; vec2 c0=-h-p, c2=h-p, c1=vec2(c2.x,c0.y), c3=vec2(c0.x,c2.y); float z0=max(vB.z,.004), z1=vB.w; bvec4 n=bvec4(c0.y>0.,c2.x<0.,c2.y<0.,c0.x>0.);
  vec4 q=vec4(dot(c0,c0),dot(c1,c1),dot(c2,c2),dot(c3,c3)), i=inversesqrt(q+z0*z0), j=inversesqrt(q+z1*z1); vec3 a0=vec3(c0,z0)*i.x, a1=vec3(c1,z0)*i.y, a2=vec3(c2,z0)*i.z, a3=vec3(c3,z0)*i.w, b0=vec3(c0,z1)*j.x, b1=vec3(c1,z1)*j.y, b2=vec3(c2,z1)*j.z, b3=vec3(c3,z1)*j.w;
  vec3 s0=ed(a0,a1), s1=ed(a1,a2), s2=ed(a2,a3), s3=ed(a3,a0), f=(n.x?ed(b0,b1):s0)+(n.y?ed(b1,b2):s1)+(n.z?ed(b2,b3):s2)+(n.w?ed(b3,b0):s3);
  if(n.x!=n.y) f+=n.x?ed(b1,a1):ed(a1,b1); if(n.y!=n.z) f+=n.y?ed(b2,a2):ed(a2,b2); if(n.z!=n.w) f+=n.z?ed(b3,a3):ed(a3,b3); if(n.w!=n.x) f+=n.w?ed(b0,a0):ed(a0,b0);
  if(vC.w>.01){ float a=any(n)?0.:6.2831853; if(n.x) a+=s0.z-turn(c0,c1); if(n.y) a+=s1.z-turn(c1,c2); if(n.z) a+=s2.z-turn(c2,c3); if(n.w) a+=s3.z-turn(c3,c0); f=(f-vC.w*(s0+s1+s2+s3))/max(.02,1.-vC.w*a*.1591549); } // less its bottom; a: what the box below covers
  t=1.-t*t; f*=.1591549*vC.x*t*t; float F=clamp(f.z,0.,.985); if(F<=0.) discard; float e=-log(1.-F); if(vB.z<.05){ float k=max(0.,1.-length(max(abs(p)-h,0.))/uRim.y); e+=uRim.x*min(1.,vC.x*1.5)*k*k*smoothstep(.02,.08,vB.w); } f.xy*=e/F; gl_FragColor=vec4(vA.z*f.x-vA.w*f.y,vA.w*f.x+vA.z*f.y,e*vC.y,e); }`;

export const FIELD_MAX = 640; const now = () => performance.now();
/** paint(material, region [x, y, w, h] in points, mesh or null = whole region): draws into the picture that gfx/blocks.js keeps. */
export function createField({ low }) {
  const R = low ? [10, 40] : [13, 48], sets = R.map((half, i) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const max = FIELD_MAX, B = ['aA', 'aB', 'aC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; const mesh = new THREE.Mesh(g, null); mesh.frustumCulled = false; return { half, g, B, A: B.map((a) => a.array), max, n: 0, x: 0, y: 0, mesh, thin: 0 }; });
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uAt: { value: new THREE.Vector3() }, uRim: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false }); for (const s of sets) s.mesh.material = mat;
  const kinds = BOXES, none = []; let work = null, left = 0;
  /** The boxes of a model (key: its geometry) or of one kind of street thing (key: the kind, o: the mesh that draws them all). They are worked out once, for at most `ms` in a frame; until then it hides nothing. */
  function boxesOf(key, o, list) {
    const b = kinds.get(key); if (b) return b; if (left <= 0 || (work && work.key !== key)) return none; if (!work) { const q = key === o.geometry ? o.userData.shadowGeometry || key : shapeOf(key, o.pool, list); if (!q.attributes.position) return none; work = { key, it: slabs(q), old: 0 }; }
    const t = now(); let r; do r = work.it.next(); while (!r.done && now() - t < left); left -= now() - t; if (!r.done) return none; work = null; kinds.set(key, r.value); return r.value;
  }
  /** One kind of street thing as a model of its own: its part of the solid layer, then its part of the one that is cut out of a picture. */
  function shapeOf(k, pool, list) {
    const lv = k.lv[1] || k.lv.find(Boolean), g = new THREE.BufferGeometry(), P = []; for (let y = 0; y < 2; y++) { if (y) g.userData.holes = P.length / 9; for (let l = 0; l < list.length; l += 2) { const m = list[l]; if (m.pool !== pool || m.layer !== y || !lv[y]) continue; const I = m.geometry.index.array, A = m.geometry.attributes.position.array, a = lv[y][0] / I.BYTES_PER_ELEMENT; for (let i = a; i < a + lv[y][1]; i++) P.push(A[I[i] * 3], A[I[i] * 3 + 1], A[I[i] * 3 + 2]); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); return g;
  }
  /** One box: place, heading as cos and sin, box, size, height of its ground, size of the body (1 = as made), how far above its ground it begins. */
  function put(s, x, y, c, w, b, k, up, base, lift = 0) {
    const hx = b[2] * k, hy = b[3] * k, z0 = b[4] * up + lift, z1 = b[5] * up + lift, cov = b[6] * share, far = Math.min(6, 0.25 + 2.2 * Math.min(z1, 1.6) * Math.min(1, 0.35 + 0.65 * (hx + hy))); const px = x + c * b[0] * k - w * b[1] * k, py = y + w * b[0] * k + c * b[1] * k, r = Math.max(hx, hy) + far; if (s.n >= s.max || Math.abs(px - s.x) > s.half + r || Math.abs(py - s.y) > s.half + r) return;
    // in the coarse picture nothing is thinner than its points, or it would come and go while it moves
    const t = s.thin, ax = Math.max(hx, t), ay = Math.max(hy, t), f = t ? (hx + hy) / (ax + ay) : 1; if (t && cov * f * (z1 - z0) * (hx + hy) < 0.09) return; const i = s.n++ * 4, [A, B, C] = s.A; A[i] = px; A[i + 1] = py; A[i + 2] = c; A[i + 3] = w; B[i] = ax; B[i + 1] = ay; B[i + 2] = z0; B[i + 3] = z1; C[i] = cov * f; C[i + 1] = base; C[i + 2] = far; C[i + 3] = b[7] || 0;
  }
  /** The box around some points of the body, a little wider: n = how many, x0 .. z1 = by how much, then how much of its side view is filled. */
  const span = (n, rx, ry, z0, z1, full) => { let ax = 9, bx = -9, ay = 9, by = -9, az = 9, bz = -9; for (let i = 0; i < n; i++) { const k = SPAN[i] * 3, x = Q[k], y = Q[k + 1], z = Q[k + 2]; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (z < az) az = z; if (z > bz) bz = z; } PB[0] = (ax + bx) / 2; PB[1] = (ay + by) / 2; PB[2] = (bx - ax) / 2 + rx; PB[3] = (by - ay) / 2 + ry; PB[4] = Math.max(0, az - z0); PB[5] = Math.max(PB[4] + 0.05, bz + z1); PB[6] = Math.min(1, full / (PB[2] + PB[3])); return PB; };
  const SPAN = [0, 0, 0, 0, 0], PB = [0, 0, 0, 0, 0, 0, 0];
  /** People: both shoes and shins where the step has them, thighs, body with arms and head; far away one box for the legs. Whoever fades from one body into another counts as one. The sizes are
   *  those that come closest to rays into the real bodies, standing, walking, running and sitting: 0.046 rms of the light left on the ground around them (0.09 with boxes as big as the limbs, which hide too much where they overlap). */
  function crowd(s, o, reach) {
    const A = o.instanceMatrix.array, a = o.geometry.attributes, size = a.aBody?.array, anim = a.aAnim?.array, T = o.customDepthMaterial?.userData.bones?.image, W = o.matrixWorld.elements, near = !s.thin; for (let i = 0; i < o.count; i++) {
      const j = i * 16, x = A[j + 12] + W[12], y = A[j + 13] + W[13]; if (Math.abs(x - s.x) > reach || Math.abs(y - s.y) > reach) continue; const q = Math.hypot(A[j], A[j + 1]); if (!(q > 1e-4)) continue; const c = A[j] / q, w = A[j + 1] / q, z = A[j + 14] + W[14], h = q * (size ? size[i * 4] || 1 : 1), gone = size ? size[i * 4 + 3] : 0; share = gone > 0 ? 1 - gone : gone < 0 ? -gone : 1; if (share < 0.02) continue;
      if (!T || !anim || A[j + 10] < 0.9 * q || !joints(T, Math.round(anim[i * 4]), Math.round(anim[i * 4 + 1]), anim[i * 4 + 2])) { for (const b of BODY) put(s, x, y, c, w, b, h, A[j + 10] * (h / q), z); continue; }
      if (near) for (let k = 0; k < 24; k += 12) {
        const dx = Q[k + 3] - Q[k], dy = Q[k + 4] - Q[k + 1], l = Math.max(0.06, Math.sqrt(dx * dx + dy * dy)), cf = dx / l, sf = dy / l, lo = Math.min(Q[k + 2], Q[k + 5]), up = Math.abs(Q[k + 5] - Q[k + 2]); PB[0] = PB[1] = 0; PB[2] = l / 2; PB[3] = 0.034; PB[4] = Math.max(0, lo + up * 0.3); PB[5] = Math.max(PB[4], lo + up * 0.5) + 0.062; PB[6] = 0.75; // the shoe looks where it goes, not where the body does
        const mx = ((Q[k] + Q[k + 3]) / 2) * h, my = ((Q[k + 1] + Q[k + 4]) / 2) * h; put(s, x + c * mx - w * my, y + w * mx + c * my, c * cf - w * sf, w * cf + c * sf, PB, h, h, z); SPAN[0] = k / 3 + 2; SPAN[1] = k / 3 + 3; put(s, x, y, c, w, span(2, 0.039, 0.039, 0.02, 0, 0.08), h, h, z);
      }
      SPAN[0] = 3; SPAN[1] = 7; SPAN[2] = 8; SPAN[3] = 2; SPAN[4] = 6; if (near) put(s, x, y, c, w, span(3, 0.035, 0.019, 0.04, 0.05, 0.44), h, h, z); else put(s, x, y, c, w, span(5, 0.075, 0.05, 0.1, 0, 0.23), h, h, z);
      SPAN[0] = 8; SPAN[1] = 9; put(s, x, y, c, w, span(2, 0.219, 0.296, 0.02, 0.06 + 0.2 * Math.max(0, Math.min(1, (Q[29] - Q[26]) / 0.5)), 0.28), h, h, z);
    } share = 1;
  }
  /** Street things: one mesh draws them all, and its list (things/batch.js) knows where every copy stands and what it is. Whatever lies on another or hangs on a post hides light from the street below it. */
  function street(s, o, list) {
    const pool = o.pool, M = pool.mats.image.data, reach = s.half + 4; let c = (s.close ||= new Map()).get(pool); if (!c) s.close.set(pool, (c = { v: -1, x: 1e9, y: 0, ids: [] }));
    if (c.v !== pool.v || Math.abs(c.x - s.x) > MORE || Math.abs(c.y - s.y) > MORE) { // who could stand here: looked for among all only when something came or went, or after some steps
      const far = reach + MORE; c.v = pool.v; c.x = s.x; c.y = s.y; c.ids.length = 0; for (const b of pool.blocks) { if (!(b.cast & 3) || Math.abs(b.x - s.x) > far + b.r || Math.abs(b.y - s.y) > far + b.r) continue; for (const i of b.ids) { const k = pool.kind[i], j = i * 16, z = M[j + 14]; if (k && !pool.gone[i] && k.cast & 3 && z <= OVER && z >= -1 && Math.abs(M[j + 12] - s.x) <= far && Math.abs(M[j + 13] - s.y) <= far) c.ids.push(i); } }
    }
    { for (const i of c.ids) {
        const k = pool.kind[i], j = i * 16, x = M[j + 12], y = M[j + 13], z = M[j + 14]; if (Math.abs(x - s.x) > reach || Math.abs(y - s.y) > reach) continue; const E = boxesOf(k, o, list), B = (s.thin && E.one) || E, q = Math.hypot(M[j], M[j + 1]), lift = z > 0.3 ? z - 0.15 : 0; if (q > 1e-4) for (const e of B) put(s, x, y, M[j] / q, M[j + 1] / q, e, q, M[j + 10], z - lift, lift);
      }
    }
  }
  let share = 1; // how much of somebody is there: less than one while he fades out or into another body
  function gather(s, list) {
    s.n = 0; const reach = s.half + 6; for (let k = 0; k < list.length; k += 2) {
      const o = list[k]; if (o.userData.cells || !o.geometry?.attributes) continue; if (o.isBatchedMesh) { if (o.pool && !o.layer) street(s, o, list); continue; } const kind = kindOf(o, list[k + 1]); if (kind < 0) continue; if (kind > 1 && o.isInstancedMesh) { crowd(s, o, s.half + 2.7); continue; } const hull = o.userData.hull, B = hull || (!kind && !o.isInstancedMesh && o.geometry.isInstancedBufferGeometry) /* only its shader knows where the copies are */ ? none : kind > 1 ? BODY : boxesOf(o.geometry, o, list); if (!hull && !B.length) continue; const W = o.matrixWorld.elements, ox = W[12], oy = W[13], oz = W[14];
      if (!o.isInstancedMesh) { if (Math.abs(ox - s.x) > reach || Math.abs(oy - s.y) > reach) continue; const q = Math.hypot(W[0], W[1]) || 1; for (const b of B) put(s, ox, oy, W[0] / q, W[1] / q, b, q, W[10], oz); continue; }
      const A = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) {
        const j = i * 16, x = A[j + 12] + ox, y = A[j + 13] + oy; if (Math.abs(x - s.x) > reach || Math.abs(y - s.y) > reach) continue; const q = Math.hypot(A[j], A[j + 1]); if (!(q > 1e-4)) continue; const c = A[j] / q, w = A[j + 1] / q, z = A[j + 14] + oz;
        if (hull) { const l = q / 2, h = Math.hypot(A[j + 4], A[j + 5]) / 2, up = A[j + 10] / 2, base = hull[i]; if (z - up - base > OVER) continue; HB[2] = l; HB[3] = h; HB[4] = Math.max(0, z - up - base); HB[5] = z + up - base; HB[7] = i % 4 === 1 ? 1 : 0; /* the round shoulders of a bus stand on its body: gfx/hulls.js */ put(s, x, y, c, w, HB, 1, 1, base); continue; }
        for (const b of B) put(s, x, y, c, w, b, q, A[j + 10], z);
      }
    }
    s.g.instanceCount = s.n; for (const a of s.B) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * 4); a.needsUpdate = true; }
  }
  const HB = [0, 0, 0, 0, 0, 0, 1, 0];
  return {
    sets, mat, /** The last hand's breadth around whatever stands on the ground (soles, tyres, bins): how much darker, over how many points of the near picture. A box ends where it ends, a real sole is dirty, bent and pressed on: without this line people seem to float in shade, and a phone has nothing else to draw it with (the others: GTAO in passes.js). */ rim: low ? [1.5, 2.2] : [1.1, 2.4], /** milliseconds in a frame for new models */ ms: 1,
    /** Lists what stands around the picture i whose middle lies near x, y, n = its points along a side. */
    aim(i, list, x, y, n) { const s = sets[i], p = (2 * s.half) / n; if (!i) { left = this.ms; if (work && ++work.old > 90) work = null; /* its owner is gone */ } s.x = Math.round(x / p) * p; s.y = Math.round(y / p) * p; s.thin = i ? p * 0.55 : 0; gather(s, list); mat.uniforms.uAt.value.set(s.x, s.y, 1 / s.half); mat.uniforms.uRim.value.set(i ? 0 : this.rim[0], p * this.rim[1]); mat.uniformsNeedUpdate = true; return s; },
    dispose() { for (const s of sets) s.g.dispose(); mat.dispose(); },
  };
}
