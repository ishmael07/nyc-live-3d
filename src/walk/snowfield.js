// Snow with a thickness: a skin over the ground around the player, as high as pack.js says and as ground/snow.js lays it, with the ridges of the ploughs and the heaps at the corners, and pressed down wherever somebody has walked or driven.
//
//   snow = createSnowfield({ streets, low, group, inside })   inside(x, y): is this in a house?
//   snow.update(ctx)                  every frame
//   snow.tracks = () => ({ feet: [[x, y, heading, side], ..], .. })  see tread()
//   snow.foot(x, y, heading, left)    a sole;  snow.wheel(id, x, y, width)  a tyre rolls on: from where this wheel was last to here;  snow.lift(id): it left the ground
//   snow.under(x, y, out)             what lies there: { snow metres, pressed 0..1, wet, slush, ice, salt 0..1 }, without a new object
//
// The marks are kept in tiles of 3.2 metres, in memory and in a stack of small pictures; only tiles with marks have one, so a way through a park is still there after a walk round the block. New snow fills them.
import { hills } from '../height.js';
import * as THREE from 'three';
import { GN, H } from './build.js';
import { CS, chunkAt, chunkOrigin } from './tile.js';
import { W, shade } from './shade.js';
import { GLSL_SNOW, NOISE, PACK, lie, sink } from './ground/snow.js';
import { dug } from './drifts.js';
import { sheltered } from './ground/roofs.js';
export { sheltered };

const { floor, round, max, min, hypot, cos, sin, abs, ceil, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483587 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const TILE = 3.2; const KN = 128, FN = 256, FS = 0.4, IN = 32; // KN: points of the picture of kerbs and paths, H apart; FN: of what is dug, heaped, shaded and covered, FS apart; IN: tiles across the list of marks
const [GX, GY] = chunkOrigin(0, 0), MOD = (v, n) => ((v % n) + n) % n;

/** The marks. T: points across one tile, one of them on each side doubled from the neighbour. Two bytes a point: pressed (128 = as it fell, 0 = to the bottom, above = thrown up at the rim), trodden to slush. */
export class Marks {
  constructor(T, most) { this.T = T; this.in = T - 2; this.most = most; this.data = new Uint8Array(T * T * most * 2); for (let i = 0; i < this.data.length; i += 2) this.data[i] = 128; this.at = new Map(); this.used = new Float64Array(most); this.keys = new Array(most).fill(null); this.turn = 1; this.dirty = new Set(); /* to be sent to the graphics card */ this.fresh = new Set(); /* never sent since they were made: not to be shown yet */ this.v = 0; this.n = 0; }
  key(i, j) { return i * 67108864 + j; }
  layer(i, j, make) { const k = this.key(i, j); let l = this.at.get(k); if (l === undefined) { if (!make) return -1; l = 0; if (this.n < this.most) l = this.n++; else for (let q = 1; q < this.most; q++) if (this.used[q] < this.used[l]) l = q; if (this.keys[l] !== null) this.at.delete(this.keys[l]); this.keys[l] = k; this.at.set(k, l); const o = this.T * this.T * 2 * l; for (let q = 0; q < this.T * this.T * 2; q += 2) { this.data[o + q] = 128; this.data[o + q + 1] = 0; } this.dirty.add(l); this.fresh.add(l); this.v++; } this.used[l] = this.turn; return l; }
  /** f(x, y, o) fills o: [pressed 0..1, thrown up 0..1, slush 0..1] for every point of the box. */
  paint(x0, y0, x1, y1, f) {
    this.turn++; const s = TILE / this.in, o = [0, 0, 0], T = this.T, e = 1.01 * s; for (let j = floor((y0 - e) / TILE); j <= floor((y1 + e) / TILE); j++) for (let i = floor((x0 - e) / TILE); i <= floor((x1 + e) / TILE); i++) {
      const X = i * TILE - s / 2, Y = j * TILE - s / 2, a0 = max(0, floor((x0 - X) / s)), a1 = min(T - 1, ceil((x1 - X) / s)), b0 = max(0, floor((y0 - Y) / s)), b1 = min(T - 1, ceil((y1 - Y) / s)); if (a1 < a0 || b1 < b0) continue; const l = this.layer(i, j, true), O = T * T * 2 * l, D = this.data;
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { o[0] = o[1] = o[2] = 0; f(X + a * s, Y + b * s, o); if (!(o[0] + o[1] + o[2])) continue; const q = O + (b * T + a) * 2, was = D[q]; let v = was; if (o[0] > 0.01) v = min(was, round(128 - 128 * o[0])); if (o[1] > 0.01 && was >= 122 && v >= 122) v = max(v, round(128 + 60 * o[1])); D[q] = v; D[q + 1] = max(D[q + 1], round(255 * o[2])); } this.dirty.add(l);
    }
  }
  /** Pressed 0..1 at a place. */
  read(x, y) { const i = floor(x / TILE), j = floor(y / TILE), l = this.at.get(this.key(i, j)); if (l === undefined) return 0; const s = TILE / this.in, a = clamp(round((x - i * TILE) / s + 0.5), 0, this.T - 1), b = clamp(round((y - j * TILE) / s + 0.5), 0, this.T - 1); return max(0, (128 - this.data[(this.T * (this.T * l + b) + a) * 2]) / 128); }
  /** Snow falls into one of the tiles: k 0..1 is how much of a mark goes. */
  fill(l, k) { const o = this.T * this.T * 2 * l, D = this.data; for (let q = o, e = o + this.T * this.T * 2; q < e; q += 2) { if (D[q] !== 128) D[q] = round(128 + (D[q] - 128) * (1 - k)); if (D[q + 1]) D[q + 1] = floor(D[q + 1] * (1 - k)); } this.dirty.add(l); }
  clear() { if (!this.n) return; this.at.clear(); this.keys.fill(null); this.n = 0; this.v++; this.dirty.clear(); this.fresh.clear(); }
}
/** The outline of a sole of 30 cm that points along +u: how far inside it a place lies, about 1 in the middle, 0 at the rim. */
export function sole(u, v, left) { v -= 0.012 * left * (u > 0 ? 1 : -0.4); const w = u > 0.02 ? 0.053 : u > -0.06 ? 0.036 : 0.040, a = u > 0.02 ? [0.062, 0.085] : [-0.098, 0.052]; if (u > -0.075 && u < 0.03) { const t = (u + 0.075) / 0.105, W1 = 0.040 + t * 0.013 - 0.006 * sin(t * 3.14); return clamp((W1 - abs(v)) / 0.012); } const d = hypot((u - a[0]) / a[1], v / (w + 0.004)); return clamp((1 - d) * 4); }

/** The skin: squares of three sizes, the finer inside the coarser. Points: x, y from the middle, size of the square, half the width of its field. */
export function skin(levels) {
  const p = [], tiles = []; let hole = 0; const T = 8 /* each size is cut into so many by so many tiles, so that only those before the eye are drawn (view.js): behind one's back lay two thirds of 200,000 triangles */; levels.forEach(([s, half], k) => { const n = round((half * 2) / s), from = p.length / 4; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i * s - half, j * s - half, s, half + (k === levels.length - 1 ? 0.5 : 0)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * s - half, y = (j + 0.5) * s - half; if (abs(x) < hole && abs(y) < hole) continue; const idx = (tiles[k * T * T + floor((j * T) / n) * T + ((j * T) / n & 1 ? T - 1 - floor((i * T) / n) : floor((i * T) / n))] ||= []); idx.b ||= [1e9, 1e9, -0.6, -1e9, -1e9, 1.8]; const m = s * 5, b0 = idx.b; b0[0] = min(b0[0], x - m); b0[1] = min(b0[1], y - m); b0[3] = max(b0[3], x + m); b0[4] = max(b0[4], y + m); const a = from + j * (n + 1) + i, b = a + 1, c = a + n + 2, d = a + n + 1; if ((i ^ j) & 1) idx.push(a, b, c, a, c, d); else idx.push(a, b, d, b, c, d); } hole = half; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((p.length / 4) * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((p.length / 4) * 3).fill(0), 3)); g.setAttribute('place', new THREE.BufferAttribute(new Float32Array(p), 4)); const all = tiles.filter(Boolean), out = [], cells = []; for (const q of all) { cells.push({ start: out.length, count: q.length, b: q.b }); for (const v of q) out.push(v); } g.setIndex(out); g.userData.cells = cells; return g;
}
const LEVELS = { high: [[0.035, 3.36], [0.105, 10.08], [0.42, 36.96]], low: [[0.14, 5.04], [0.42, 16.8]] }, SNAP = 0.42;
export const AREA = { uSkin: { value: new THREE.Vector4(0, 0, 0, 0) } }; // for the ground: where the skin lies (modulo 4096), half its width, 1 = it is there

export function createSnowfield({ streets, low, group, inside = null }) {
  const levels = low ? LEVELS.low : LEVELS.high, HALF = levels[levels.length - 1][1], marks = new Marks(low ? 64 : 128, low ? 40 : 120);
  const kData = new Uint16Array(KN * KN * 4), kTex = new THREE.DataTexture(kData, KN, KN, THREE.RGBAFormat, THREE.HalfFloatType), fData = new Uint8Array(FN * FN * 4), fTex = new THREE.DataTexture(fData, FN, FN), iData = new Uint8Array(IN * IN), iTex = new THREE.DataTexture(iData, IN, IN, THREE.RedFormat); iTex.unpackAlignment = 1; for (const t of [fTex]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  let mTex = null, mesh = null, geo = null, mat = null, on = false, sx = 1e9, sy = 0, kx = 1e9, ky = 0, kver = -1, ix = 1e9, iy = 0, iv = -1, fell = 0, fillAt = -1, fillK = 0, job = null, ready = false; const wheels = new Map(), feet = new WeakMap(), bare = (x, y) => lies(x, y) < 0.012; // is there nothing to leave a mark in?
  const U = { ...PACK, uNoi: streets.G?.uNoi, uKerbs: { value: kTex }, uFree: { value: fTex }, uMarkI: { value: iTex }, uMark: { value: null }, uAt: { value: new THREE.Vector4() } /* the middle of the skin, and the same modulo 4096 */, uK0: { value: new THREE.Vector4() } /* a point of the kerb picture near by: its place and its number */, uSink: { value: 0.7 } };
  const HEADV = `precision highp sampler2DArray; uniform highp sampler2D uNoi, uKerbs; uniform sampler2D uFree, uMarkI; uniform sampler2DArray uMark; uniform vec4 uAt, uK0; uniform float uSink;\n${NOISE}\n${GLSL_SNOW}
vec2 markAt(vec2 w){ vec2 t=w/${TILE.toFixed(1)}, i=floor(t); int l=int(texelFetch(uMarkI,ivec2(i)&${IN - 1},0).r*255.+.5); if(l<1) return vec2(.50196,0.); vec2 f=t-i; return textureLod(uMark,vec3((f*${(marks.in).toFixed(1)}+1.)/${marks.T.toFixed(1)},float(l-1)),0.).rg; }`;
  function build() {
    mTex = new THREE.DataArrayTexture(marks.data, marks.T, marks.T, marks.most); mTex.format = THREE.RGFormat; mTex.magFilter = mTex.minFilter = THREE.LinearFilter; mTex.unpackAlignment = 1; mTex.needsUpdate = true; U.uMark.value = mTex; geo = skin(levels); mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
    /*hill:drape*/ mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEADV}
attribute vec4 place; varying vec4 vSt; varying vec3 vSn; varying vec4 vPl;
float kdAt, farK=0.; float topAt(vec2 w, out vec4 S, out float h){ vec2 g=(w-uK0.xy)/${H.toFixed(6)}, i=floor(g), f=g-i; ivec2 k=ivec2(i)+ivec2(uK0.zw); vec4 a=texelFetch(uKerbs,k&${KN - 1},0), b=texelFetch(uKerbs,(k+ivec2(1,0))&${KN - 1},0), c=texelFetch(uKerbs,(k+ivec2(0,1))&${KN - 1},0), d=texelFetch(uKerbs,(k+1)&${KN - 1},0), m=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
  kdAt=m.r; h=snowLie(w-uAt.xy+uAt.zw,m.r,m.g,max(0.,m.b),mix(textureLod(uFree,w/${(FN * FS).toFixed(1)}+.5/${FN}.,0.)-vec4(0.,0.,.5,0.),vec4(0.),vec4(vec3(farK),0.))+vec4(0.,0.,.5,0.),S); return ${(0.15).toFixed(2)}*smoothstep(-.05,.07,m.r)+h; }`)
        .replace('#include <beginnormal_vertex>', `farK=smoothstep(.55,.88,max(abs(place.x),abs(place.y))/${HALF.toFixed(2)}); /* towards its rim it lies as the ground beyond it draws it, which knows neither shade nor heaps: no edge walks along with the player */ snFine=1.-smoothstep(.12,.40,place.z*(1.+${low ? '2.' : '(place.z<.05?2.:3.)'}*smoothstep(.84,.96,max(abs(place.x),abs(place.y))/place.w))); /* the finer squares go over into the coarser ones */ vec2 off=place.xy-place.z*${low ? '3.' : '(place.z<.05?3.:4.)'}*floor(place.xy/(place.z*${low ? '3.' : '(place.z<.05?3.:4.)'})+.5), wp=uAt.xy+place.xy-off*smoothstep(.84,.96,max(abs(place.x),abs(place.y))/place.w); float hh, h1, e_=max(place.z,.1); vec4 S0, S1_; float t0=topAt(wp,S0,hh), kd0=kdAt, rim=smoothstep(.90,.99,max(abs(place.x),abs(place.y))/${HALF.toFixed(2)}), tx=topAt(wp+vec2(e_,0.),S1_,h1), ty=topAt(wp+vec2(0.,e_),S1_,h1);
  vec2 mk=vec2(.50196,0.); float near=1.-smoothstep(2.3,3.2,max(abs(place.x),abs(place.y))); if(near>0.) mk=mix(mk,markAt(wp),near); float pr=(.50196-mk.x)*1.99, dn=pr>0.?pr*uSink*max(hh,0.):pr*.30*min(max(hh,0.),.10); vSn=vec3(t0-tx,t0-ty,e_); vSt=S0; vPl=vec4(hh*(1.-rim)-rim*.02,wp-uAt.xy+uAt.zw,max(hh,0.)); vec3 objectNormal=normalize(vSn);`)
        .replace('#include <begin_vertex>', 'vec3 transformed=vec3(wp-uAt.xy,t0-dn-rim*max(hh,0.)*.8+.004);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEADV}\nvarying vec4 vSt; varying vec3 vSn; varying vec4 vPl; vec3 snN; float snR;`)
        .replace('#include <map_fragment>', `{ vec2 P=vPl.yz, w=P-uAt.zw+uAt.xy;${hills.on ? ' vec2 gx_=dFdx(P), gy_=dFdy(P); float hx_=dFdx(vHill), hy_=dFdy(vHill); if(length(vec2(hx_*gy_.y-hy_*gx_.y,hy_*gx_.x-hx_*gy_.x))>1.4*abs(gx_.x*gy_.y-gx_.y*gy_.x)) discard; /* no sheet of snow hangs from the edge of a wall to its foot */' : ''} float px=max(length(dFdx(P)),length(dFdy(P))), f2=1.-smoothstep(.05,.16,px), f3=1.-smoothstep(.012,.05,px), f4=1.-smoothstep(.004,.014,px); vec3 q1=nzd(P*4.3+2.), q2=nzd(P*13.+8.), q3=nzd(P*47.+3.); float n1=nz(P*1.35+11.), n2=mix(.5,q1.x,f2), n3=mix(.5,q2.x,f3), n4=mix(.5,q3.x,f4), rough=vSt.y+vSt.x*.8;
          float h=vPl.x+((n3-.5)*.020+(n4-.5)*.006)*(.35+rough); if(h<.003) discard; // it ends where it is thinner than a grain
          vec2 mk=vec2(.50196,0.), mg=vec2(0.); if(px<.05){ const float e=${(TILE / marks.in).toFixed(4)}; mk=markAt(w); mg=vec2(markAt(w+vec2(e,0.)).x-markAt(w-vec2(e,0.)).x,markAt(w+vec2(0.,e)).x-markAt(w-vec2(0.,e)).x)/(2.*e); } float pr=clamp((.50196-mk.x)*1.99,0.,1.), thick=min(vPl.w,.30);
          vec2 sl=vSn.xy/vSn.z*-1.+q1.yz*4.3*f2*(.004+.030*rough+.030*vSt.y)+q2.yz*13.*f3*(.0016+.012*rough+.018*vSt.y+.004*pr)+q3.yz*47.*f4*(.0007+.0030*rough+.0030*vSt.y)+mg*1.99*uSink*thick*smoothstep(.0,.02,thick);
          vec3 de=px<.06&&vSt.x>.02?dents(P)*vSt.x*(1.-smoothstep(.02,.06,px)):vec3(0.); sl+=de.yz*.30*smoothstep(.01,.04,thick); /* outwards and up */ vec3 c=snowTone(vSt,n1,n2,n3*.7+n4*.3); c*=1.-vSt.y*(.42*smoothstep(.55,.25,n3*.6+n4*.4)+.20*smoothstep(.5,.25,n2)); /* it is dark between the lumps */ c*=1.-.16*de.x; c*=1.-.20*pr*smoothstep(.02,.10,thick); float slush=mk.y; c=mix(c,vec3(.27,.265,.255)*(.7+.6*n3),slush*.75); c*=mix(.80,1.,smoothstep(.0,.030,h)); /* thin at the edge: grey, soaked */ c*=.96+.08*n4;
          snR=mix(mix(.86,.55,vSt.w),.35,slush*.8); snN=normalize(vec3(-sl,1.)); ${low ? '' : `if(px<.006){ vec4 g=h4(P*310.,13.); if(g.x>.9972){ snN=normalize(snN+(g.yzw-.5)*1.3); snR=.16; c*=1.05; } } /* single crystals throw the sun back */`}
          diffuseColor.rgb=c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=snR;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(snN,0.)).xyz), nonPerturbedNormal=normal;');
    };
    mat.customProgramCacheKey = () => `snowskin${low}`; shade(mat, { wet: 0.3 }); mesh = new THREE.Mesh(geo, [mat]); geo.addGroup(0, geo.index.count, 0); mesh.userData.tiles = geo.userData; mesh.name = 'snow'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 3; group.add(mesh);
  }
  /** Kerbs and paths, copied out of the blocks around: they have the same points. */
  function kerbs(x, y) {
    const I = round((x - GX) / H), J = round((y - GY) / H), h = KN / 2; for (let q = 0; q < kData.length; q += 4) { kData[q] = 0x4200; kData[q + 1] = 0x3c00; kData[q + 2] = 0; }
    for (let ci = floor((I - h) / GN); ci <= floor((I + h - 1) / GN); ci++) for (let cj = floor((J - h) / GN); cj <= floor((J + h - 1) / GN); cj++) { const c = streets.chunks.get(`${ci},${cj}`); if (!c?.map) continue; const s = c.map.image.data; for (let j = max(J - h, cj * GN); j < min(J + h, (cj + 1) * GN); j++) for (let i = max(I - h, ci * GN); i < min(I + h, (ci + 1) * GN); i++) { const a = ((j - cj * GN) * (GN + 1) + i - ci * GN) * 4, b = (MOD(j, KN) * KN + MOD(i, KN)) * 4; kData[b] = s[a]; kData[b + 1] = s[a + 1]; kData[b + 2] = s[a + 2]; } }
    kTex.needsUpdate = true; U.uK0.value.set(GX + I * H, GY + J * H, MOD(I, KN), MOD(J, KN));
  }
  /** What is dug free, heaped up, in the shade or under a roof: worked out a few rows at a time, then handed over whole. */
  function* free(x, y) {
    const I = round(x / FS), J = round(y / FS), h = FN / 2, o = new Uint8Array(FN * FN * 4), x0 = (I - h) * FS, y0 = (J - h) * FS, S = FN * FS, at = (px, py) => (px < 0 || py < 0 || px >= FN || py >= FN ? -1 : (MOD(J - h + py, FN) * FN + MOD(I - h + px, FN)) * 4), C = streets.around(x, y, S / 2).filter(Boolean);
    const disc = (cx, cy, r, k, f) => { for (let q = max(0, floor((cy - r - y0) / FS)); q <= min(FN - 1, (cy + r - y0) / FS); q++) for (let p = max(0, floor((cx - r - x0) / FS)); p <= min(FN - 1, (cx + r - x0) / FS); p++) { const v = f(hypot(x0 + p * FS - cx, y0 + q * FS - cy)), b = at(p, q) + k; if (v > 0) o[b] = max(o[b], round(255 * min(1, v))); } };
    for (const c of C) { for (const [a, b, r] of dug(c, streets.around(c.ox + CS / 2, c.oy + CS / 2, CS))) disc(a, b, r * 0.62 + 0.3, 0, (d) => (r * 0.62 + 0.3 - d) / 0.6 + 0.2); yield; }
    for (const c of C) { for (const [a, b, r, t] of heaps(c, (u, v, g) => streets.kerb(u, v, g))) disc(a, b, r, 1, (d) => t * (1 - (d / r) ** 1.35)); yield; }
    for (const c of C) for (const r of c.under || []) { const [ax, ay, ux, uy, nx, ny, L, D] = r, X = [ax, ax + ux * L, ax + nx * D, ax + ux * L + nx * D], Y = [ay, ay + uy * L, ay + ny * D, ay + uy * L + ny * D]; for (let q = max(0, floor((min(...Y) - y0) / FS)); q <= min(FN - 1, (max(...Y) - y0) / FS); q++) for (let p = max(0, floor((min(...X) - x0) / FS)); p <= min(FN - 1, (max(...X) - x0) / FS); p++) { const b = at(p, q) + 3; o[b] = max(o[b], round(255 * sheltered(r, x0 + p * FS, y0 + q * FS))); } yield; }
    for (const f of streets.flights) if (abs(f.x - x) < S / 2 && abs(f.y - y) < S / 2) for (let u = -f.L / 2; u <= f.L / 2; u += 0.4) for (let v = -f.W / 2; v <= f.W / 2; v += 0.4) disc(f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c, 0.35, 3, () => 1);
    const G = 8, m = FN / G, sh = new Float32Array((m + 1) * (m + 1)); for (let q = 0; q <= m; q++) { for (let p = 0; p <= m; p++) sh[q * (m + 1) + p] = 1 - clamp(streets.clear(x0 + p * G * FS, y0 + q * G * FS, x0 + p * G * FS , y0 + q * G * FS - 26)); if (q & 1) yield; } // is there a house within 26 metres in the direction of the winter's noon sun?
    for (let q = 0; q < FN; q++) { for (let p = 0; p < FN; p++) { const X = x0 + p * FS, Y = y0 + q * FS, b = at(p, q), i = p / G, j = q / G, u = i | 0, v = j | 0, f = i - u, g = j - v, k = v * (m + 1) + u; o[b + 2] = round(255 * ((sh[k] * (1 - f) + sh[k + 1] * f) * (1 - g) + (sh[k + m + 1] * (1 - f) + sh[k + m + 2] * f) * g)); if (!(p & 1) && !(q & 1)) { if (streets.kerb(X, Y) > 1.2 && ((inside && inside(X, Y)) || streets.levels?.hole?.(X, Y) || (!inside && streets.blocked(X, Y)))) for (const [e, w] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const z = at(p + e, q + w); if (z >= 0) o[z + 3] = 255; } } } if (q % 6 === 5) yield; }
    fData.set(o); fTex.needsUpdate = true; ready = true;
  }
  function list(x, y) { const I = floor(x / TILE), J = floor(y / TILE); if (I === ix && J === iy && iv === marks.v) return; ix = I; iy = J; iv = marks.v; iData.fill(0); const h = IN / 2; for (let j = J - h; j < J + h; j++) for (let i = I - h; i < I + h; i++) { const l = marks.layer(i, j, false); if (l >= 0 && !marks.fresh.has(l)) iData[MOD(j, IN) * IN + MOD(i, IN)] = l + 1; } iTex.needsUpdate = true; }
  const lies = (x, y) => { const X = (x - GX) / H, Y = (y - GY) / H, i = floor(X), j = floor(Y), f = X - i, g = Y - j, F = THREE.DataUtils.fromHalfFloat, s = (o) => { const v = (a, b) => F(kData[(MOD(b, KN) * KN + MOD(a, KN)) * 4 + o]); return (v(i, j) * (1 - f) + v(i + 1, j) * f) * (1 - g) + (v(i, j + 1) * (1 - f) + v(i + 1, j + 1) * f) * g; }, b = (MOD(round(y / FS), FN) * FN + MOD(round(x / FS), FN)) * 4; FR[0] = fData[b] / 255; FR[1] = fData[b + 1] / 255; FR[2] = fData[b + 2] / 255; FR[3] = fData[b + 3] / 255; return lie(s(0), s(1), max(0, s(2)), FR); }, FR = [0, 0, 0, 0], O = { snow: 0, pressed: 0, wet: 0, slush: 0, ice: 0, salt: 0 };
  const api = {
    marks, get on() { return on; }, get mesh() { return mesh; }, tracks: null,
    foot(x, y, h, left = 1) { if (!on || abs(x - sx) > 45 || abs(y - sy) > 45 || bare(x, y)) return; const c = cos(h), s = sin(h), a = 0.03 * (hash(round(x * 50), round(y * 50)) - 0.5); marks.paint(x - 0.22, y - 0.22, x + 0.22, y + 0.22, (X, Y, o) => { const dx = X - x, dy = Y - y, u = dx * c + dy * s, v = -dx * s + dy * c + u * a, k = sole(u, v, left); o[0] = k; if (k < 0.02) o[1] = clamp(1 - (hypot(u / 1.6, v) - 0.075) / 0.035) * (hypot(u / 1.6, v) > 0.04 ? 0.55 : 0); o[2] = 0; }); },
    wheel(id, x, y, w = 0.2, slush = 0) { let p = wheels.get(id); if (!p) { wheels.set(id, [x, y, marks.turn]); return; } p[2] = marks.turn; const dx = x - p[0], dy = y - p[1], l = hypot(dx, dy); if (l < 0.10) return; const ax = p[0], ay = p[1]; p[0] = x; p[1] = y; if (!on || l > 4 || abs(x - sx) > 45 || abs(y - sy) > 45 || bare(x, y)) return; const c = dx / l, s = dy / l, r = w / 2, m = r + 0.10; marks.paint(min(ax, x) - m, min(ay, y) - m, max(ax, x) + m, max(ay, y) + m, (X, Y, o) => { const u = (X - ax) * c + (Y - ay) * s, v = abs(-(X - ax) * s + (Y - ay) * c); if (u < -0.03 || u > l + 0.03) return; const run = (X * c + Y * s) / 0.075, lug = abs(((run % 1) + 1) % 1 - 0.5) > 0.28 && v > r * 0.35 ? 0.86 : 1; o[0] = clamp((r - v) / 0.025) * lug; o[1] = v > r ? clamp(1 - (v - r) / 0.08) * 0.8 : 0; o[2] = o[0] * slush; }); },
    lift(id) { wheels.delete(id); },
    /** What lies there. */
    under(x, y, out = O) { const p = PACK.uPlow.value, s = on ? lies(x, y) : 0, k = s > 0 ? marks.read(x, y) : 0; out.snow = s * (1 - k * U.uSink.value); out.pressed = k; out.wet = W.uWet.value * (s > 0.01 ? 0.3 : 1); out.slush = s > 0.005 && s < 0.05 && W.uWet.value > 0.2 ? 1 : 0; out.ice = p.z * (s > 0.01 ? 0.3 : 1); out.salt = s > 0.01 ? 0 : p.w; return out; },
    /** Soles and tyres of everybody near: T = { me, feet, walkers, cars }. Somebody whose feet are known by the motion (`feet`: [{ on, wx, wy }]) leaves them where they stand, others a step every seventy centimetres. */
    tread(T) {
      if (T.me && !T.me.seat && T.me.z < 1) step(T.me, T.feet); let n = 0; for (const w of T.walkers || []) { if (n > 40) break; if (!w || w.x == null || hypot(w.x - sx, w.y - sy) > (low ? 9 : 16)) continue; n++; step(w, null); }
      for (const c of T.cars || []) { if (!c || c.x == null || hypot(c.x - sx, c.y - sy) > 26) continue; const h = c.h ?? c.heading ?? 0, L = (c.l || 4.7) * 0.29, B = (c.w || 1.85) * 0.42, k = c.id ?? c; for (const [i, a, b] of [[0, L, B], [1, L, -B], [2, -L, B], [3, -L, -B]]) { const id = wheelOf(k, i); if (c.v === 0 && !wheels.has(id)) continue; api.wheel(id, c.x + cos(h) * a - sin(h) * b, c.y + sin(h) * a + cos(h) * b, 0.21, 0.5); } }
    },
    update(ctx) {
      const P = PACK.uPack.value, B = PACK.uPlow.value.y, most = max(P.x, P.y, B), want = W.uUnder.value < 0.5 && most > 0.004 && ctx.player.z < 40; if (!want) { if (on) { on = false; mesh.visible = false; AREA.uSkin.value.w = 0; if (most < 0.002) marks.clear(); } return; }
      const { x, y } = ctx.player; if (!mesh) build(); if (!job && (hypot(x - kx, y - ky) > 9 || kver !== streets.loading + (streets.roofed || 0))) { kx = x; ky = y; kver = streets.loading + (streets.roofed || 0); kerbs(x, y); job = free(x, y); }
      if (job) { const t0 = performance.now(); do { if (job.next().done) { job = null; break; } } while (performance.now() - t0 < (ready ? 0.7 : 6)); } if (!ready) return; on = true; mesh.visible = true;
      sx = round(x / SNAP) * SNAP; sy = round(y / SNAP) * SNAP; mesh.position.set(sx, sy, 0); U.uAt.value.set(sx, sy, MOD(sx, 4096), MOD(sy, 4096)); AREA.uSkin.value.set(MOD(sx, 4096), MOD(sy, 4096), HALF, 1); U.uSink.value = sink(1, P.z);
      if (most > fell + 0.004 && fell > 0) { fillK = clamp((most - fell) / 0.05); fillAt = 0; fell = most; } else if (most < fell || !fell) fell = most; if (fillAt >= 0) { if (fillAt < marks.n) marks.fill(fillAt++, fillK); else fillAt = -1; }
      const T = api.tracks?.(); if (T) api.tread(T); if (marks.dirty.size) { let n = 0; for (const l of marks.dirty) { mTex.addLayerUpdate(l); marks.dirty.delete(l); if (marks.fresh.delete(l)) iv = -1; if (++n > (low ? 3 : 8)) break; } mTex.needsUpdate = true; } list(x, y); if (wheels.size > 400) for (const [k, p] of wheels) if (p[2] < marks.turn - 4000) wheels.delete(k);
    },
    dispose() { geo?.dispose(); mat?.dispose(); mTex?.dispose(); kTex.dispose(); fTex.dispose(); iTex.dispose(); },
  };
  const ids = new WeakMap(); let last = 0; const wheelOf = (k, i) => { if (typeof k !== 'object') return `${k}:${i}`; let n = ids.get(k); if (!n) ids.set(k, (n = ++last * 4)); return n + i; };
  function step(w, known) { let f = feet.get(w); if (!f) feet.set(w, (f = { x: w.x, y: w.y, left: 1, on: [false, false] })); if (known?.length) { known.forEach((q, i) => { if (q.on && !f.on[i] && q.wx != null) api.foot(q.wx, q.wy, w.heading ?? w.h ?? 0, i ? -1 : 1); f.on[i] = q.on; }); f.x = w.x; f.y = w.y; return; } const dx = w.x - f.x, dy = w.y - f.y, d = hypot(dx, dy); if (d > 3) { f.x = w.x; f.y = w.y; return; } if (d < 0.68) return; const c = dx / d, s = dy / d; f.x = w.x; f.y = w.y; f.left = -f.left; api.foot(w.x - s * 0.09 * f.left, w.y + c * 0.09 * f.left, Math.atan2(dy, dx), f.left); }
  return api;
}
/** Heaps at the corners, where the plough turned: beside every second end of a crossing. [x, y, radius, height 0..1] */
export function heaps(c, kerb) {
  const X = c.cross || [], o = [], g = [0, 0]; for (let i = 0; i < X.length; i += 6) for (const k of [0, 2]) { const x = X[i + k], y = X[i + k + 1], r = hash(round(x * 2), round(y * 2), 5); if (r > 0.55) continue; const d0 = kerb(x, y, g), l = hypot(g[0], g[1]); if (l < 0.4 || abs(d0) > 3) continue; const nx = g[0] / l, ny = g[1] / l, s = r < 0.27 ? 1 : -1, px = x - nx * (d0 + 0.35) - ny * s * 3.4, py = y - ny * (d0 + 0.35) + nx * s * 3.4, e = kerb(px, py, g); if (e < -2.2 || e > 1) continue;
    for (let q = 0; q < 6; q++) { const a = (hash(q, round(x), 1) - 0.5) * 3.2, b = (hash(q, round(y), 2) - 0.5) * 0.9, t = 0.45 + 0.55 * hash(q, round(x + y), 3); o.push([px - ny * a + nx * b, py + nx * a + ny * b, 0.7 + 0.8 * t, t]); } }
  return o;
}
