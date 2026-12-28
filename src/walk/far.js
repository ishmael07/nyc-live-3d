// The ground beyond the streets that are loaded: one wide plate just below street level, so that no bright strip shows between the last street and the houses behind it.
// It is cut out where a piece of street stands and where water lies (the same picture of the shore as the river uses), and takes its tone from a coarse map of parks and woods.
// The same map says where the far trees of the parks stand.
import * as THREE from 'three';
import { SEASON } from './ground/season.js';
import { W, HEAD, OUT2 } from './shade.js';
import { CS, chunkAt, chunkOrigin } from './tile.js';
import { CUT, GLSL_CUT } from './gfx/cut.js';
import { GLSL_AFAR } from './gfx/afar.js';
import { hills } from '../height.js';
import { dataUrl as kept } from '../city/source.js';
import { PACK, CROWNSNOW } from './pack.js';
import { loadShore } from './shore.js';

const G = 16, one = (f) => { const t = new THREE.DataTexture(new Uint8Array(f === THREE.RedFormat ? [0] : [0, 0]), 1, 1, f); t.needsUpdate = true; return t; };
/** What the plate knows; the small panorama for mirrors (gfx/cube.js) uses it as well. */
export const FAR = { uShore: { value: one(THREE.RedFormat) }, uGreen: { value: one(THREE.RGFormat) }, uShoreB: { value: new THREE.Vector4(0, 0, 1, 1) }, uLawn: SEASON.uLawn /* the green of the day, as on the ground */, uWoods: { value: new THREE.Vector3(0.052, 0.070, 0.026) } /* woods from above on that day: woodsOf() */ };
/** The colour of a wood from far off on a day of the year: the crowns as they are then (wear.js crowns: [green, how full], [autumn, how many]), and through what is bare the brown floor. Glides from day to day. */
export const woodsOf = ([green, turned]) => { const k = turned[3], f = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, green[3]))); return [[0.098, 0.88], [0.078, 0.82], [0.052, 0.74]].map(([floor, dim], i) => floor * (1 - f) + (green[i] * (1 - k) + turned[i] * 0.72 * k) * dim * f); };
/** How bare the city is, 0 in June .. .62 in January, for the frost on the lawns: glides as well. */
export const winterOf = (green, turned) => 0.62 * (1 - green[3]) + 0.3 * green[3] * turned[3];
/** Seen from above: the streets of the map in place of the plain tone (near/ground.js). uPicM: from metres beside (K.yz) to the picture, K.x: how much of it, 0 on foot, T: how bright its roadways are, how bright they are to be, the power that leads to the sidewalks. */
export const LAID = { none: one(THREE.RedFormat), uPic: { value: null }, uPicM: { value: new THREE.Matrix4() }, uPicK: { value: new THREE.Vector4() }, uPicT: { value: new THREE.Vector4(1, 1, 1, 0) } }; LAID.uPic.value = LAID.none;
const GLSL_LAID = /* glsl */ `uniform sampler2D uPic; uniform mat4 uPicM; uniform vec4 uPicK, uPicT;
vec4 laid(vec2 p, vec4 c){ if(uPicK.x<=0.) return c; vec4 q=uPicM*vec4(p-uPicK.yz,0.,1.); vec2 u=q.xy/max(q.w,1e-3)*.5+.5, e=min(u,1.-u); float k=uPicK.x*step(0.,q.w)*smoothstep(0.,.05,min(e.x,e.y)); if(k<=0.) return c;
  vec3 m=pow(texture2D(uPic,u).rgb,vec3(2.2)); float l=max(dot(m,vec3(.3,.6,.1)),1e-4); return mix(c,vec4(mix(vec3(1.),m/l,.85)*min(.8,uPicT.y*pow(l/uPicT.x,uPicT.z)),mix(c.w,1.,.3)),k); }
`;
export const GLSL_FAR = /* glsl */ `uniform sampler2D uShore, uGreen; uniform vec4 uShoreB, uLawn; uniform vec3 uWoods;
vec2 farAt(vec2 p){ return vec2(p.x-uShoreB.x,uShoreB.y-p.y)/uShoreB.zw; }
float farWater(vec2 p){ vec2 t=farAt(p); return t.x<0.||t.y<0.||t.x>1.||t.y>1.?200.:(texture2D(uShore,t).r-.502)*510.; } // metres from the shore, above 0 in the water
// mean colour of the ground from far off: roadways, sidewalks and yards together, or lawns and woods; w = how open to the sun
vec4 farTone(vec2 p){ vec2 g=texture2D(uGreen,farAt(p)).rg; float a=vno(p*.021), b=vno(p*.006+9.); vec3 town=mix(vec3(.120,.118,.113),vec3(.176,.171,.160),a*.6+b*.4), lawn=mix(mix(uLawn.rgb,vec3(.120,.108,.070),clamp(uLawn.w*(.35+.5*b)+.05,0.,1.)),vec3(.100,.083,.062),.10)*(.82+.3*a), wood=uWoods*(.88+.24*a);
  float near=1.-smoothstep(90.,420.,distance(p,uEyeW.xy)); if(near>0.){ float s=vno(p*.31)*.5+vno(p*.9+7.)*.3+vno(p*2.7+3.)*.2; lawn=mix(lawn,mix(lawn*(.66+.68*s),vec3(.105,.086,.060),.30*smoothstep(.60,.80,s)),near); wood*=mix(1.,.55+.9*s,near); town*=mix(1.,.86+.28*s,near); } /* where the streets have not come yet it is no flat sheet of paint: thick and thin grass, bare earth */
  vec3 c=mix(town,mix(lawn,wood,smoothstep(.45,.95,g.g)),smoothstep(.12,.7,g.r)); float white=uSnow*mix(.42,.9,g.r); return vec4(mix(c*(1.-.38*uWet*(1.-g.r*.5)),vec3(.76,.79,.84),white),mix(.4,1.,g.r)); }`;

let asked = null;
/** Loads the two pictures once; resolves with what the main thread reads itself: tree(x, y) 0..1. */
function maps(base) {
  return (asked ||= loadShore(base).then(({ m, shore, green, bytes, gn: N }) => {
    FAR.uShore.value = shore; FAR.uGreen.value = green; FAR.uShoreB.value.set(m.x0, m.y1, m.w, m.h);
    return { tree(px, py) { const i = Math.floor(((px - m.x0) / m.w) * N), j = Math.floor(((m.y1 - py) / m.h) * N); return i < 0 || j < 0 || i >= N || j >= N ? 0 : bytes[(j * N + i) * 2 + 1] / 252; } };
  }).catch(() => { asked = null; return null; }));
}

const rnd = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
/** Places for trees in a ring around the player, always the same ones: [x, y, number 0..1], the nearest first, at most `most`. The farther, the wider they stand and the larger they are. */
export function farTrees(tree, x, y, from, to, most) {
  const out = []; for (const [step, a, b, big] of [[13, from, Math.min(to, from * 1.8), 1.05], [21, from * 1.8, to, 1.35]]) {
    if (b <= a) continue; for (let j = Math.floor((y - b) / step); j <= (y + b) / step; j++) for (let i = Math.floor((x - b) / step); i <= (x + b) / step; i++) {
      const px = (i + 0.1 + 0.8 * rnd(i, j, 1)) * step, py = (j + 0.1 + 0.8 * rnd(i, j, 2)) * step, d = Math.hypot(px - x, py - y); if (d < a || d >= b || rnd(i, j, 3) >= tree(px, py) * 1.1) continue; out.push([px, py, rnd(i, j, 4), big, d]);
    }
  }
  if (out.length > most) { out.sort((p, q) => p[4] - q[4]); out.length = most; } return out;
}

// ---------------------------------------------------------------- what stands on the roofs far off: tanks, houses of lifts, masts. Without them the city across the river is a row of boxes
const CELL = 512;
/** Reads skyline.bin (scripts/15_bridges.skyline.mjs): squares of 512 m, for each its things as eight numbers: x, y, foot, width, height, dice, kind, 0. */
export function readSkyline(buf) {
  const d = new DataView(buf), n = d.getUint32(0, true), out = []; let at = 4 + n * 8; for (let k = 0; k < n; k++) { const i = d.getInt16(4 + k * 8, true), j = d.getInt16(6 + k * 8, true), c = d.getUint32(8 + k * 8, true), kinds = [[], [], []]; let top = 0;
    for (let q = 0; q < c; q++, at += 8) { const s = d.getUint16(at + 6, true), z = d.getUint16(at + 4, true) / 10, a = d.getUint16(at, true), b = d.getUint16(at + 2, true); top = Math.max(top, z); kinds[Math.min(2, s >> 14)].push((i + a / 65536) * CELL, (j + b / 65536) * CELL, z, ((s >> 7) & 127) / 20, (s & 127) * 0.3, ((a * 31 + b * 17) & 1023) / 1023); }
    out.push({ x: (i + 0.5) * CELL, y: (j + 0.5) * CELL, top, kinds: kinds.map((v) => new Float32Array(v)) }); } return out;
}
/** Shape of a kind in units of its width and height. part: 0 staves, 1 lid, 2 steel, 3 wall, 4 roof. */
function shape(kind, low) {
  const p = [], n = [], idx = [], v = (x, y, z, a, b, c, part) => { p.push(x, y, z, part); n.push(a, b, c); return p.length / 4 - 1; }, quad = (A, B, C, D, N, part) => { const i = [A, B, C, D].map((q) => v(...q, ...N, part)); idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); };
  if (kind === 0) { const N = low ? 5 : 7, ring = (r, z, nz, part) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * 6.28319; return v(Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a), Math.sin(a), nz, part); }), a = ring(1, 0.36, 0, 0), b = ring(0.95, 0.84, 0, 0), c = ring(1.09, 0.835, 0.9, 1), top = v(0, 0, 1, 0, 0, 1, 1); for (let i = 0; i < N; i++) { idx.push(a[i], a[i + 1], b[i + 1], a[i], b[i + 1], b[i], c[i], c[i + 1], top); }
    for (const [x, y] of [[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]]) for (const [u, w] of [[0.07, 0], [0, 0.07]]) { quad([x - u, y - w, 0], [x + u, y + w, 0], [x + u, y + w, 0.37], [x - u, y - w, 0.37], [w ? 1 : 0, u ? -1 : 0, 0], 2); } }
  else if (kind === 1) { const c = [[-1, -0.8], [1, -0.8], [1, 0.8], [-1, 0.8]], N = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]]; for (let i = 0; i < 4; i++) quad([...c[i], 0], [...c[(i + 1) % 4], 0], [...c[(i + 1) % 4], 1], [...c[i], 1], N[i], 3); quad([...c[0], 1], [...c[1], 1], [...c[2], 1], [...c[3], 1], [0, 0, 1], 4); }
  else for (let i = 0; i < 3; i++) { const a = i * 2.0944, b = a + 2.0944, m = a + 1.0472; quad([Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b) * 0.5, Math.sin(b) * 0.5, 1], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1], [Math.cos(m), Math.sin(m), 0], 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position4', new THREE.BufferAttribute(new Float32Array(p), 4)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); return g;
}
const SKYLINE_VS = /* glsl */ `attribute vec4 position4, aP; attribute vec2 aS; varying vec3 vWpos, vNn; varying float vPart, vR, vH; uniform vec4 uSk; ${GLSL_CUT}
void main(){ float d=distance(aP.xy,uSk.xy), k=(1.-step(.5,cutAt(aP.xy)))*step(45.,d)*(1.-smoothstep(uSk.z*.9,uSk.z,d)), a=aS.y*6.2832, w=max(aP.w,d*uSk.w*step(1.5,position4.w)*step(position4.w,2.5)*step(aP.w,.35)); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vPart=position4.w; vR=aS.y; vH=position4.z*aS.x;
  vNn=vec3(R*normal.xy,normal.z); vWpos=vec3(aP.xy+R*(position4.xy*w)*k,aP.z+position4.z*aS.x*k); /*hill:stand aP.xy*/gl_Position=projectionMatrix*viewMatrix*vec4(vWpos,1.); }`;
const SKYLINE_FS = /* glsl */ `varying vec3 vNn; varying float vPart, vR, vH;
void main(){ vec3 V=normalize(uEyeW-vWpos), n=normalize(vNn); if(vPart>1.5&&vPart<2.5&&dot(n,V)<0.) n=-n; float dist=distance(uEyeW,vWpos), px=dist*.0011; vec3 c=vPart<.5?mix(vec3(.150,.112,.082),vec3(.235,.215,.190),vR)*mix(1.,.62+.38*smoothstep(.02,.10,abs(fract(vH*1.6)-.5)),1.-smoothstep(.08,.4,px)):vPart<1.5?vec3(.115,.110,.105):vPart<2.5?vec3(.085,.075,.068):vPart<3.5?mix(vec3(.30,.215,.165),vec3(.40,.38,.34),step(.45,vR))*(.8+.35*fract(vR*7.)):vec3(.17,.165,.155);
  c=mix(c,vec3(.76,.79,.84),uSnow*.85*smoothstep(.4,.8,n.z)); c*=1.-.3*uWet; vec3 amb=volE(vWpos,n)+lampE(vWpos,n)*.5, dir=uSunE*max(dot(n,uSunV),0.)*sunVis(vWpos,n), lu=vec3(.3,.6,.1); gl_FragColor=vec4(c*(amb+dir)*.31831,clamp(dot(amb,lu)/max(dot(amb+dir,lu),1e-4),0.,1.));
  #ifdef TWO
    gB=vec4(octN(n),.85,.03);
  #endif
}`;
/** cells: from readSkyline. The things of the squares in view are copied into the buffers of the graphics card whenever the look has turned or the player has moved. */
export function createSkyline({ low, cells }) {
  const REACH = low ? 1500 : 3600, MOST = low ? [420, 420, 90] : [1700, 1700, 300], U = { ...W, ...CUT, uSk: { value: new THREE.Vector4(0, 0, REACH, low ? 0.0011 : 0.0007) } }, mat = new THREE.ShaderMaterial({ uniforms: U, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: SKYLINE_VS, fragmentShader: OUT2 + HEAD + SKYLINE_FS, side: THREE.DoubleSide }), group = new THREE.Group(), near = [];
  const sets = MOST.map((most, k) => { const g = shape(k, low), P = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), S = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); P.setUsage(THREE.DynamicDrawUsage); S.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', P); g.setAttribute('aS', S); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; group.add(m); return { most, g, P, S, m }; }); let sx = 1e9, sy = 0, sa = 9, wide = 0;
  const order = (a, b) => a.d - b.d;
  return {
    group, stats: () => ({ things: sets.map((s) => s.g.instanceCount), triangles: sets.reduce((n, s) => n + (s.m.visible ? (s.g.index.count / 3) * s.g.instanceCount : 0), 0) }),
    update(cam, x, y) {
      group.position.set(-x, -y, 0.06); U.uSk.value.x = x; U.uSk.value.y = y; const e = cam.matrixWorld.elements, a = Math.atan2(-e[9], -e[8]), half = Math.min(1.5, Math.atan(1 / cam.projectionMatrix.elements[0]) + 0.35); /* columns 8 and 9: where the camera looks */ if (Math.hypot(x - sx, y - sy) < 40 && Math.abs(((a - sa + 9.42478) % 6.28319) - 3.14159) < 0.25 && Math.abs(half - wide) < 0.1) return; sx = x; sy = y; sa = a; wide = half; const cx = Math.cos(a), cy = Math.sin(a), lim = Math.cos(half);
      near.length = 0; for (const c of cells) { const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy); if (d > REACH + 362 || (d > 700 && (dx * cx + dy * cy) / d < lim - 362 / d)) continue; c.d = d; near.push(c); } near.sort(order);
      sets.forEach((s, k) => { const P = s.P.array, S = s.S.array; let n = 0; for (const c of near) { const v = c.kinds[k]; for (let i = 0; i < v.length && n < s.most; i += 6, n++) { P[n * 4] = v[i]; P[n * 4 + 1] = v[i + 1]; P[n * 4 + 2] = v[i + 2]; P[n * 4 + 3] = v[i + 3]; S[n * 2] = v[i + 4]; S[n * 2 + 1] = v[i + 5]; } if (n >= s.most) break; } s.g.instanceCount = n; s.m.visible = n > 0; s.P.clearUpdateRanges(); s.S.clearUpdateRanges(); s.P.addUpdateRange(0, n * 4); s.S.addUpdateRange(0, n * 2); s.P.needsUpdate = s.S.needsUpdate = true; });
    },
    dispose() { for (const s of sets) s.g.dispose(); mat.dispose(); },
  };
}

// ---------------------------------------------------------------- the other bank of a wide river: low houses and trees by the water, from where the real houses and the pictures of trees end
/** Reads bank.bin (scripts/15_bridges.bank.mjs): squares of 512 m with h: x, y, half length, half depth, top, direction, tone (7 numbers per house) and t: x, y (2 per tree). */
export function readBank(buf) {
  const d = new DataView(buf), n = d.getUint32(0, true), out = []; let p = 4 + n * 8; for (let k = 0; k < n; k++) { const i = d.getInt16(4 + k * 8, true), j = d.getInt16(6 + k * 8, true), h = new Float32Array(d.getUint16(8 + k * 8, true) * 7), t = new Float32Array(d.getUint16(10 + k * 8, true) * 2);
    for (let q = 0; q < h.length; q += 7, p += 6) { h[q] = i * CELL + d.getUint8(p) * 2 + 1; h[q + 1] = j * CELL + d.getUint8(p + 1) * 2 + 1; h[q + 2] = d.getUint8(p + 2) / 4; h[q + 3] = d.getUint8(p + 3) / 4; h[q + 4] = d.getUint8(p + 4) * 0.3; h[q + 5] = (d.getUint8(p + 5) >> 3) * Math.PI / 32; h[q + 6] = d.getUint8(p + 5) & 7; }
    for (let q = 0; q < t.length; q += 2, p += 2) { t[q] = i * CELL + d.getUint8(p) * 2 + 1; t[q + 1] = j * CELL + d.getUint8(p + 1) * 2 + 1; } out.push({ x: (i + 0.5) * CELL, y: (j + 0.5) * CELL, h, t }); } return out;
}
/** kind 0: a house, z 0 ground, 1 eaves, 2 ridge (as high as the eaves where the roof is flat); kind 1: the crown of a tree, two rings of five and a tip. part: 0 wall, 1 roof, 2 leaves. */
function bankShape(kind) {
  const p = [], n = [], idx = [], v = (x, y, z, a, b, c, part) => { p.push(x, y, z, part); n.push(a, b, c); return p.length / 4 - 1; };
  if (!kind) { const quad = (A, B, C, D, N, part) => { const i = [A, B, C, D].map((q) => v(...q, ...N, part)); idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], N = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; quad([...a, 0], [...b, 0], [...b, 1], [...a, 1], N[i], 0); if (i & 1) idx.push(v(...a, 1, ...N[i], 0), v(...b, 1, ...N[i], 0), v(a[0], 0, 2, ...N[i], 0)); }
    quad([-1, -1, 1], [1, -1, 1], [1, 0, 2], [-1, 0, 2], [0, -1, 1], 1); quad([1, 1, 1], [-1, 1, 1], [-1, 0, 2], [1, 0, 2], [0, 1, 1], 1); }
  else { const ring = (r, z, nz, o) => Array.from({ length: 5 }, (_, i) => { const a = i * 1.25664 + o; return v(Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a), Math.sin(a), nz, 2); }), a = ring(0.72, 0.12, -0.4, 0), b = ring(1, 0.55, 0.45, 0.6), t = v(0, 0, 1, 0, 0, 1, 2); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; idx.push(a[i], a[j], b[i], a[j], b[j], b[i], b[i], b[j], t); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position4', new THREE.BufferAttribute(new Float32Array(p), 4)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); return g;
}
// a house stands a little inside the real one, so that where both are drawn only the real one shows. Both kinds rise out of the ground over some hundred metres of walking, never at once
const BANK_VS = /* glsl */ `attribute vec4 position4, aP; attribute vec4 aS; varying vec3 vWpos, vNn, vL; varying float vPart, vR, vT; uniform vec4 uBk; ${GLSL_CUT}
void main(){ float d=distance(aP.xy,uBk.xy), tree=step(1.5,position4.w), at=mix(uBk.z,uBk.z*.84,tree), k=(1.-step(.5,cutAt(aP.xy)))*smoothstep(at,at*1.12,d)*(1.-smoothstep(uBk.w*.88,uBk.w,d)), a=aS.y; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vPart=position4.w; vR=fract(aP.x*.137+aP.y*.311); vT=aS.z;
  float pitch=(1.-tree)*step(aS.x,13.)*step(aP.w,8.)*step(.3,vR), low=mix(1.,.70,pitch), z=tree>.5?position4.z*aS.x:(position4.z<.5?0.:position4.z<1.5?low:1.)*(aS.x-.35); vec3 n=normal; if(vPart>.5&&vPart<1.5) n=normalize(vec3(0.,normal.y*(1.-low)*aS.x,aP.w)); vNn=vec3(R*n.xy,n.z);
  vec2 q=position4.xy*(tree>.5?vec2(aP.zw)*(.85+.3*fract(vR*13.+position4.x*3.1)):aP.zw-.3); vL=vec3(abs(normal.x)>.5?q.y:q.x,z,aS.x); vWpos=vec3(aP.xy+R*q,z*k-.05*step(k,.001)); if(k<.001) vWpos.xy=aP.xy; /*hill:stand aP.xy*/gl_Position=projectionMatrix*viewMatrix*vec4(vWpos,1.); }`;
const BANK_FS = /* glsl */ `varying vec3 vNn, vL; varying float vPart, vR, vT;
uniform vec4 uCrown, uTurn, uPack; /* the green of the crowns and how full they are; the colour of autumn and how many have it */ void main(){ vec3 n=normalize(vNn); float dist=distance(uEyeW,vWpos), px=dist*.0011, glow=0.; vec3 c;
  if(vPart>1.5){ float own=fract(vR*9.7), hue=fract(vR*23.1); vec3 turned=uTurn.rgb*mix(vec3(1.25,.62,.55),vec3(1.,1.15,.9),hue); c=mix(mix(vec3(.078,.069,.062),vec3(.118,.103,.090),vR),mix(uCrown.rgb*(.8+.45*vR),turned,smoothstep(own-.12,own+.12,uTurn.w*1.24-.12)),own<.08?1.:smoothstep(hue*.5,hue*.5+.5,uCrown.w)); if(own<.08) c=vec3(.030,.046,.026); c*=.55+.6*smoothstep(0.,.9,vL.y/vL.z); }
  else if(vPart>.5) c=mix(vec3(.095,.088,.082),vec3(.200,.180,.160),fract(vR*7.3));
  else { float l=mod(vT,4.), warm=step(3.5,vT); c=mix(vec3(.30,.31,.31),vec3(.33,.19,.13),warm)*(.62+.34*l)*(.85+.3*fract(vR*5.1)); vec2 g=vec2(vL.x/2.7+vR*9.,vL.y/3.), f=abs(fract(g)-.5), i=floor(g); float see=1.-smoothstep(.5,1.6,px), w=mix(.19,step(f.x,.2)*step(f.y,.28),see)*step(vL.y,vL.z-.8), h=fract(sin(dot(i,vec2(12.98,78.23))+vR*631.)*43758.5); c=mix(c,vec3(.035,.042,.05),w*.8);
    glow=uDark*w*mix(.24,step(.70,h)*(.5+h*.5),1.-smoothstep(1.6,4.,px))*(see>.5?1.:.8); }
  c=mix(c,vec3(.76,.79,.84),(vPart>1.5?${CROWNSNOW}*.4:uSnow*.9)*smoothstep(.35,.8,n.z)); c*=1.-.3*uWet; vec3 amb=volE(vWpos,n)+lampE(vWpos,n)*.5, dir=uSunE*(vPart>1.5?.35+.65*max(dot(n,uSunV),0.):max(dot(n,uSunV),0.))*sunVis(vWpos,n)*AFAR(vWpos,vL.z,vR), lu=vec3(.3,.6,.1); gl_FragColor=vec4(c*(amb+dir)*.31831+mix(vec3(1.,.60,.28),vec3(1.,.82,.58),fract(vR*3.7))*glow*.55,clamp(dot(amb,lu)/max(dot(amb+dir,lu),1e-4),0.,1.));
  #ifdef TWO
    gB=vec4(octN(n),.92,.03);
  #endif
}`;
/** cells: from readBank. Drawn only when wide water is near or the eye is high; the squares in view are copied over when the look has turned or the player has moved. */
/** What the crowns beyond the water wear; trees.js sets it by the day. */
export const CROWNS = { uCrown: { value: new THREE.Vector4(0.060, 0.098, 0.030, 1) }, uTurn: { value: new THREE.Vector4(0.24, 0.13, 0.03, 0) } };
export function createBank({ low, cells }) {
  const FROM = low ? 950 : 1500, REACH = low ? 2300 : 4600, U = { ...W, ...CUT, ...CROWNS, uPack: PACK.uPack, uBk: { value: new THREE.Vector4(0, 0, FROM, REACH) } }, mat = new THREE.ShaderMaterial({ name: 'other bank', uniforms: U, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: BANK_VS, fragmentShader: OUT2 + HEAD + (low ? '#define AFAR(w,t,d) 1.\n' : GLSL_AFAR + '#define AFAR afar\n') + BANK_FS, side: THREE.DoubleSide }), group = new THREE.Group(), near = [], order = (a, b) => a.d - b.d;
  const sets = (low ? [700, 900] : [3600, 5200]).map((most, k) => { const g = bankShape(k), P = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); P.setUsage(THREE.DynamicDrawUsage); Q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', P); g.setAttribute('aS', Q); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; group.add(m); return { most, g, P, Q, m }; }); let sx = 1e9, sy = 0, sa = 9, wide = 0;
  return {
    group, stats: () => ({ houses: sets[0].g.instanceCount, trees: sets[1].g.instanceCount, triangles: sets.reduce((n, s) => n + (s.m.visible ? (s.g.index.count / 3) * s.g.instanceCount : 0), 0) }),
    update(cam, x, y) {
      group.position.set(-x, -y, 0.06); U.uBk.value.x = x; U.uBk.value.y = y; const e = cam.matrixWorld.elements, a = Math.atan2(-e[9], -e[8]), half = Math.min(1.5, Math.atan(1 / cam.projectionMatrix.elements[0]) + 0.35); if (Math.hypot(x - sx, y - sy) < 40 && Math.abs(((a - sa + 9.42478) % 6.28319) - 3.14159) < 0.25 && Math.abs(half - wide) < 0.1) return; sx = x; sy = y; sa = a; wide = half; const cx = Math.cos(a), cy = Math.sin(a), lim = Math.cos(half);
      near.length = 0; let by = e[14] > 22; for (const c of cells) { const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy); if (d < 560) by = true; if (d > REACH + 362 || d < FROM * 0.8 - 362 || (dx * cx + dy * cy) / d < lim - 362 / d) continue; c.d = d; near.push(c); } if (!by) near.length = 0; near.sort(order);
      const [H, T] = sets; let n = 0, m = 0; const P = H.P.array, Q = H.Q.array, p = T.P.array, q = T.Q.array;
      for (const c of near) { const h = c.h, t = c.t; for (let i = 0; i < h.length && n < H.most; i += 7, n++) { const o = n * 4; P[o] = h[i]; P[o + 1] = h[i + 1]; P[o + 2] = h[i + 2]; P[o + 3] = h[i + 3]; Q[o] = h[i + 4]; Q[o + 1] = h[i + 5]; Q[o + 2] = h[i + 6]; }
        for (let i = 0; i < t.length && m < T.most; i += 2, m++) { const o = m * 4, r = (t[i] * 0.0713 + t[i + 1] * 0.0391) % 1, u = r < 0 ? r + 1 : r; p[o] = t[i]; p[o + 1] = t[i + 1]; p[o + 2] = 5 + 4 * u; p[o + 3] = 5 + 3.5 * ((u * 7.3) % 1); q[o] = 9 + 8 * ((u * 13.7) % 1); q[o + 1] = u * 6.28; q[o + 2] = 0; } }
      for (const [s, k] of [[H, n], [T, m]]) { s.g.instanceCount = k; s.m.visible = k > 0; if (!k) continue; s.P.clearUpdateRanges(); s.Q.clearUpdateRanges(); s.P.addUpdateRange(0, k * 4); s.Q.addUpdateRange(0, k * 4); s.P.needsUpdate = s.Q.needsUpdate = true; }
    },
    dispose() { for (const s of sets) s.g.dispose(); mat.dispose(); },
  };
}

// On the hills the plate is a net that lies on the land: fine meshes near, wide ones far off, with a hem that hangs down where two sizes meet. It moves in steps of 192 m, so that no corner within 2.3 km ever slides over a hill and the fine part always reaches 480 m.
export function farNet(low) {
  const L = low ? [[576, 32], [1152, 64], [3072, 192], [12288, 768]] : [[576, 16], [1152, 32], [2304, 96], [12288, 384]], p = [], idx = []; let hole = 0; for (const [r, c] of L) {
    const n = (2 * r) / c + 1, v0 = p.length / 3; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push(i * c - r, j * c - r, 0); for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) { const x = (i + 0.5) * c - r, y = (j + 0.5) * c - r; if (Math.max(Math.abs(x), Math.abs(y)) < hole) continue; const a = v0 + j * n + i; if ((i + j) & 1) idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); else idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
    for (let k = 0; k + 1 < n; k++) for (const [a, b] of [[k, k + 1], [k * n + n - 1, (k + 1) * n + n - 1], [(n - 1) * n + k + 1, (n - 1) * n + k], [(k + 1) * n, k * n]]) { const q = p.length / 3; for (const [v, z] of [[a, 0], [b, 0], [b, -24], [a, -24]]) p.push(p[(v0 + v) * 3], p[(v0 + v) * 3 + 1], z); idx.push(q, q + 1, q + 2, q, q + 2, q + 3); } hole = r;
  } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.userData.step = 192; return g;
}
export function createFar({ low, streets, base = `${import.meta.env?.BASE_URL || '/'}data/map/` }) {
  const there = new Uint8Array(G * G), mask = new THREE.DataTexture(there, G, G, THREE.RedFormat), { none, ...laid } = LAID, U = { ...W, ...FAR, ...laid, uMask: { value: mask }, uGrid: { value: new THREE.Vector4() } }; mask.unpackAlignment = 1; mask.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ uniforms: U, defines: low ? { OUT2_OFF: 1 } : {}, vertexShader: 'varying vec3 vWpos; void main(){ vec4 q=modelMatrix*vec4(position,1.); vWpos=q.xyz; /*hill:base*/gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: OUT2 + HEAD + GLSL_FAR + GLSL_LAID + /* glsl */ `uniform sampler2D uMask; uniform vec4 uGrid;
    void main(){ ivec2 k=ivec2(floor((vWpos.xy-uGrid.xy)/${CS.toFixed(6)})); if(max(abs(k.x),abs(k.y))<${G / 2}&&texelFetch(uMask,(k+ivec2(uGrid.zw))&${G - 1},0).r>.5) discard; // a piece of street stands here
      if(farWater(vWpos.xy)>=0.) discard; vec4 c=farTone(vWpos.xy); c=laid(vWpos.xy,c); vec3 n=vec3(0.,0.,1.), amb=volE(vWpos,n)*mix(1.,1.7,(c.w-.4)*1.67)+lampE(vWpos,n), dir=uSunE*max(uSunV.z,0.)*c.w*sunVis(vWpos,n); // between houses most of the street lies in the shade
      vec3 lu=vec3(.3,.6,.1); gl_FragColor=vec4(c.rgb*(amb+dir)*.31831,clamp(dot(amb,lu)/max(dot(amb+dir,lu),1e-4),0.,1.));
      #ifdef TWO
        gB=vec4(octN(n),.96,.04);
      #endif
    }` });
  if (hills.on) { const put = (k, a, b) => { if (!mat[k].includes(a)) throw new Error(`far: ${a}`); mat[k] = mat[k].replace(a, b); }; mat.side = THREE.DoubleSide; // slopes to the sun are brighter; a lake up in the hills is not the river that lies far below
    put('vertexShader', 'varying vec3 vWpos;', 'varying vec3 vWpos, vLand;'); put('vertexShader', '/*hill', '\n#ifdef HILL_AT\n vec2 e=vec2(clamp(distance(q.xy,uEyeW.xy)*.02,8.,60.),0.); vLand=vec3(hillR(q.xy+e)-hillR(q.xy-e),hillR(q.xy+e.yx)-hillR(q.xy-e.yx),hillR(q.xy)); vLand.xy/=2.*e.x;\n#endif\n /*hill');
    put('fragmentShader', 'void main(){', 'varying vec3 vLand;\n void main(){'); put('fragmentShader', 'if(farWater(vWpos.xy)>=0.) discard; vec4 c=farTone(vWpos.xy); c=laid(vWpos.xy,c); vec3 n=vec3(0.,0.,1.)', 'bool lake=farWater(vWpos.xy)>=0.; if(lake&&vLand.z<3.) discard; vec4 c=lake?vec4(.045,.055,.052,1.):farTone(vWpos.xy); vec3 n=lake?vec3(0.,0.,1.):normalize(vec3(-vLand.xy,1.))'); put('fragmentShader', 'dir=uSunE*max(uSunV.z,0.)*c.w', 'dir=uSunE*max(dot(n,uSunV),0.)*c.w'); }
  const mesh = new THREE.Mesh(hills.on ? farNet(low) : new THREE.RingGeometry(0.01, 12000, 40, 1), mat), grid = mesh.geometry.userData.step || 0; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; mesh.position.z = -0.06; let know = null, dead = false;
  const at = (c) => (((c.j % G) + G) % G) * G + (((c.i % G) + G) % G); streets.on.add.push((c) => { there[at(c)] = 255; mask.needsUpdate = true; }); streets.on.drop.push((c) => { there[at(c)] = 0; mask.needsUpdate = true; });
  const load = (wait) => maps(base).then((m) => { if (dead) return; if (!m) { setTimeout(load, wait, Math.min(60000, wait * 1.6)); return; } know = m; mesh.visible = true; }); load(4000); // a weak connection: ask again
  let sky = null; const roofs = (wait) => fetch(kept(`${base}skyline.bin`)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { if (dead) return; sky = createSkyline({ low, cells: readSkyline(b) }); mesh.add(sky.group); }).catch(() => { if (!dead) setTimeout(roofs, wait, Math.min(60000, wait * 1.6)); }); roofs(5000);
  let bank = null; const shores = (wait) => fetch(kept(`${base}bank.bin`)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { if (dead) return; bank = createBank({ low, cells: readBank(b) }); mesh.add(bank.group); }).catch(() => { if (!dead) setTimeout(shores, wait, Math.min(60000, wait * 1.6)); }); shores(6000);
  return {
    mesh, get ready() { return !!know; }, get skyline() { return sky; }, get bank() { return bank; },
    /** Trees beyond the loaded streets, or null while the map is still coming. */
    trees: (x, y, from, to, most) => know && farTrees(know.tree, x, y, from, to, most),
    update({ player: p, camera }) { if (camera) { sky?.update(camera, p.x, p.y); bank?.update(camera, p.x, p.y); } const [i, j] = chunkAt(p.x, p.y), [ox, oy] = chunkOrigin(i, j); mesh.position.x = grid ? Math.round(p.x / grid) * grid : p.x; mesh.position.y = grid ? Math.round(p.y / grid) * grid : p.y; if (grid) for (const g of [sky?.group, bank?.group]) if (g) { g.position.x = -mesh.position.x; g.position.y = -mesh.position.y; } U.uGrid.value.set(ox, oy, ((i % G) + G) % G, ((j % G) + G) % G); },
    dispose() { dead = true; sky?.dispose(); bank?.dispose(); mesh.geometry.dispose(); mat.dispose(); mask.dispose(); },
  };
}
