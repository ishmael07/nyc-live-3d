// Stickers and notes round the posts that one passes at arm's length. The models carry them too (street.py, dirtypole), but a post nine metres high has a hundred points of its picture to the metre: fine from ten metres, a smear from one.
// Close by, curved pieces of the sheet of stickers that signs.js paints lie exactly over those smears.
import * as THREE from 'three';
import { shade } from '../shade.js';

/** Height, angle (degrees), width, height of the piece, tip (degrees): the same dice as in scripts/things/street.py. R: how thick the post is at z. */
export const POSTS = {
  lamp: { R: [0.104, -0.00503], on: [[1.147, 195.9, 0.083, 0.074, 11.4], [1.437, 198.3, 0.084, 0.079, 3.9], [1.777, 241.7, 0.088, 0.08, 9.1], [1.743, 331.6, 0.084, 0.082, -11.3], [1.824, 307.9, 0.091, 0.083, 2.4]] },
  crook: { R: [0.1071, -0.00913], on: [[1.563, 134.4, 0.068, 0.085, 2.9], [1.434, 337.1, 0.2, 0.27, 1.6], [1.552, 261, 0.051, 0.06, 13.7], [2.019, 73.8, 0.102, 0.082, -2.9], [1.442, 15.6, 0.2, 0.27, -3.6]] },
  signal0: { R: [0.074, -0.00337], on: [[1.023, 248.3, 0.183, 0.24, 3.9], [1.441, 346.8, 0.085, 0.071, 2.4], [0.894, 285.8, 0.049, 0.059, -13], [1.244, 179.1, 0.087, 0.088, -11.5], [1.892, 7, 0.079, 0.079, -13], [1.584, 262.7, 0.084, 0.069, -9.9], [1.609, 188, 0.178, 0.233, 1], [1.044, 61.2, 0.085, 0.087, -7.1]] },
  signal1: { R: [0.108, -0.005], on: [[2.094, 50.5, 0.08, 0.09, 10.6], [1.87, 28.7, 0.067, 0.052, 5.2], [2.047, 254.9, 0.093, 0.085, -8.9], [0.951, 191.1, 0.2, 0.27, -1.4], [1.252, 66.4, 0.106, 0.086, 9.1], [1.701, 66.6, 0.058, 0.071, 0.5], [1.56, 143, 0.079, 0.073, 4.9], [0.933, 281.2, 0.075, 0.084, -11.3], [2.009, 61.7, 0.062, 0.064, -1.6]] },
};
export const REACH = 13, CELLS = 24;
const frac = (v) => v - Math.floor(v), dice = (x, y, k) => frac(Math.abs(Math.sin(x * 12.9898 + y * 78.233 + k * 37.719)) * 43758.5453);
/** The pieces on one post, eight numbers each: x, y, height, angle, radius, half width, half height, seed (its whole part is the picture). A note as tall as a hand is long gets several stickers. */
export function onPost(o, name, { x, y, z, h: turn, k: wide = 1, sz = 1, lean = 0, way = 0 }) {
  const lx = Math.sin(lean) * Math.cos(way), ly = Math.sin(lean) * Math.sin(way);
  const P = POSTS[name]; P.on.forEach(([h, a, w, l, tip], i) => { const put = (dh, dx, W, L, k) => { const R = (P.R[0] + P.R[1] * (h + dh)) * wide, up = (h + dh) * sz; o.push(x + lx * up, y + ly * up, z + up, turn + (a * Math.PI) / 180 + dx / R, R, W / 2, L / 2, Math.floor(dice(x, y, i * 7 + k) * CELLS) + 0.02 + 0.96 * dice(y, x, i * 7 + k + 3)); };
    if (l < 0.12) put(0, 0, Math.max(w, l * 1.1) * 1.3, l * 1.24, 1); else for (let k = 0; k < 4; k++) put(l * (0.36 - 0.24 * k), w * 0.18 * (k & 1 ? 1 : -1) * dice(x, i, k), Math.min(w * 0.98, 0.17), l * 0.36, 10 + k); });
  return o;
}
const VERT = /* glsl */ `attribute vec4 sA, sB; varying vec4 vSl; uniform float uFar;
void slapAt(vec3 q, out vec3 P, out vec3 N){ float s=fract(sB.w), t=(fract(s*37.7)-.5)*.42, c=cos(t), e=sin(t), k=1.-smoothstep(uFar*.72,uFar,distance(cameraPosition.xy,sA.xy)); vec2 p=mat2(c,e,-e,c)*(q.xy*sB.yz)*k;
  float peel=max(0.,dot(q.xy,vec2(s<.5?-1.:1.,fract(s*9.1)<.6?-1.:1.))-1.25)*step(.55,fract(s*23.3))*.011, r=sB.x+.0016+.0012*fract(s*71.)+peel, a=sA.w+p.x/sB.x; N=vec3(cos(a),sin(a),0.); P=vec3(sA.xy+N.xy*r,sA.z+p.y); vSl=vec4(q.xy,floor(sB.w),s); }
`;
export function createSlaps({ tex, strip, group }) {
  const n = 7, P = [], I = [], g = new THREE.InstancedBufferGeometry(), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, alphaTest: 0.5 }), U = { uFar: { value: REACH }, uSt: { value: new THREE.Vector4(...strip) } };
  for (const v of [-1, 0, 1]) for (let i = 0; i <= n; i++) P.push((i / n) * 2 - 1, v, 0); for (const r of [0, n + 1]) for (let i = 0; i < n; i++) I.push(r + i, r + i + 1, r + i + n + 2, r + i, r + i + n + 2, r + i + n + 1);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(192 * 8), 8); buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('sA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('sB', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.instanceCount = 0;
  /*hill:stand*/ mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal, slP; slapAt(position,slP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=slP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSl; uniform vec4 uSt; float slR=.6;').replace('#include <map_fragment>', /* glsl */ `{ vec2 q=vSl.xy, on2=vec2(.47,-.47)*uSt.zw*vec2(1./12.,.5), at=uSt.xy+(vec2(mod(vSl.z,12.),floor(vSl.z/12.))+.5)*vec2(1./12.,.5)*uSt.zw+q*on2; vec4 t=textureGrad(map,at,dFdx(q)*on2,dFdy(q)*on2);
      float s=vSl.w, old=fract(s*7.3), a=vno(q*2.3+s*60.), b=vno(q*9.+s*90.), c=vno(q*31.+s*40.), rag=a*.55+b*.30+c*.15+max(abs(q.x),abs(q.y))*.10*old, torn=smoothstep(.80-.24*old,.82-.24*old,rag), gone=smoothstep(.86-.20*old,.88-.20*old,rag); /* the printed face tears off first, white paper stays under it */
      vec3 k=mix(t.rgb,vec3(dot(t.rgb,vec3(.33)))*.75+.12,old*.5); k*=1.-.30*smoothstep(.45,.75,vno(q*vec2(6.,1.4)+s*20.))*old; k=mix(k,vec3(.42,.40,.36)*(.7+.5*c),torn); k*=.74+.26*smoothstep(1.,.86,max(abs(q.x),abs(q.y))); diffuseColor=vec4(k,min(t.a,1.-gone)); slR=mix(mix(.34,.7,old),.92,torn); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=slR;'); };
  mat.customProgramCacheKey = () => 'slaps'; shade(mat, { wet: 0.4 });
  const m = new THREE.Mesh(g, mat); m.name = 'slaps'; m.frustumCulled = m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false; m.visible = false; m.userData.still = true; group.add(m);
  return { mesh: m, get count() { return g.instanceCount; },
    fill(L) { const k = Math.min(192, L.length / 8); for (let i = 0; i < k * 8; i++) buf.array[i] = L[i]; g.instanceCount = k; m.visible = k > 0; buf.clearUpdateRanges(); buf.addUpdateRange(0, k * 8); buf.needsUpdate = true; }, dispose() { g.dispose(); mat.dispose(); } };
}
