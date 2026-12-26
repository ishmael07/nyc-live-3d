// How far away is the thing that throws a shadow? Each map of the sun is boiled down to blocks of 8 x 8 points that hold heights above sea level: the highest thing within reach, the highest
// of what stands low beside it, and the lowest point. From that every material knows how wide the edge of a shadow is there (daylight.js). The sun is half a degree wide, so an edge
// grows by 9.3 mm with every metre between the thing and the ground: sharp at a shoe, a hand wide under an awning, half a metre from a roof.
import * as THREE from 'three';
import { createField } from './field.js';
import { W } from '../shade.js';

export const NONE = -99; // where the sun shines to the ground
const VS = 'void main(){ /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }';
// one block: half of its points, in a chequered pattern that no thin line slips through. uAt: first point of the map in the atlas, first block of the map; uTo: height = row * x + depth * z + y
const FIND = /* glsl */ `precision highp sampler2D; uniform sampler2D t; uniform ivec4 uAt; uniform vec3 uTo;
void main(){ ivec2 b=(ivec2(gl_FragCoord.xy)-uAt.zw)*8; float h[32], c[16], hi=${NONE}., rows=1e4, cols=1e4; int k=0; for(int i=0;i<16;i++) c[i]=1e4; // the lowest point: a gap one point wide, as between two roofs, is none
  for(int j=0;j<8;j++){ float l1=1e4, l2=1e4; for(int i=0;i<4;i++){ ivec2 p=b+ivec2(i*2+(j&1),j); float d=texelFetch(t,uAt.xy+p,0).r, z=d>=1.?${NONE}.:(float(p.y)+.5)*uTo.x+uTo.y+d*uTo.z; h[k++]=z; hi=max(hi,z); l2=min(l2,max(l1,z)); l1=min(l1,z); int q=(i*2+(j&1))*2; c[q+1]=min(c[q+1],max(c[q],z)); c[q]=min(c[q],z); } rows=min(rows,l2); }
  for(int i=0;i<8;i++) cols=min(cols,c[i*2+1]); float lo=max(rows,cols), base=max(lo,min(hi,-.3)), cut=base+(hi-base)*.33, mi=${NONE}.; for(int i=0;i<32;i++) if(h[i]<cut) mi=max(mi,h[i]);
  gl_FragColor=vec4(hi,mi,lo,1.); }`;
// what throws a shadow into a block from the blocks beside it: those two blocks away only if it is high enough. uAt: first and last block of the map; uK: how high above the ground that is
const REACH = /* glsl */ `precision highp sampler2D; uniform sampler2D t; uniform ivec4 uAt; uniform float uK;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec3 a[17]; float lo=1e4, hi=${NONE}.; int k=0; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++) a[k++]=texelFetch(t,clamp(p+ivec2(i,j),uAt.xy,uAt.zw),0).rgb; for(int i=0;i<8;i++){ int q=i<4?i:i+1; a[k++]=texelFetch(t,clamp(p+ivec2(q%3-1,q/3-1)*2,uAt.xy,uAt.zw),0).rgb; }
  for(int i=0;i<17;i++) lo=min(lo,a[i].b); float base=max(lo,-.3); for(int i=0;i<17;i++) if(i<9||a[i].r-base>uK) hi=max(hi,a[i].r);
  base=min(base,hi); float cut=base+(hi-base)*.33, mi=${NONE}.; for(int i=0;i<17;i++){ if(i>8&&a[i].g-base<uK) continue; if(a[i].r<cut) mi=max(mi,a[i].r); else if(a[i].g<cut) mi=max(mi,a[i].g); }
  gl_FragColor=vec4(hi,mi,lo,1.); }`;

// The map seen from above, made small: share of a spot that something hangs over, and how high (times that share). uAt: first point of the map, first point here, points for one; uZ: what counts as overhead begins here
const LESS = /* glsl */ `precision highp sampler2D; uniform sampler2D t; uniform ivec4 uAt; uniform vec2 uZ;
void main(){ ivec2 b=(ivec2(gl_FragCoord.xy)-uAt.zw)*int(uZ.y); float s=0., h=0.; int k=int(uZ.y)/4; for(int j=0;j<4;j++) for(int i=0;i<4;i++){ float d=texelFetch(t,uAt.xy+b+ivec2(i,j)*k+((i+j)&1)*(k>>1),0).r, z=75.-80.*d; if(d<1.&&z>uZ.x&&z<74.){ s+=.0625; h+=z*.0625; } } gl_FragColor=vec4(s,h,0.,1.); }`;
// How much of the light of a level place the things overhead hide from the ground under and beside them: rays spread as the light of an even sky falls. The same four numbers as in field.js. uAt: first point of the small map, its points, first
// point here; uZ: ground, 1 / half size in metres
const OVER = /* glsl */ `precision highp sampler2D; uniform sampler2D t; uniform vec4 uAt; uniform vec3 uZ;
vec2 at(vec2 q){ vec4 s=textureLod(t,(uAt.xy+clamp(q,.5,uAt.z-.5))/vec2(textureSize(t,0)),0.); return vec2(s.x,s.x>.01?s.y/s.x-uZ.x:0.); }
void main(){ vec2 g=gl_FragCoord.xy-uZ.yz; float k=uAt.z*.5*uAt.w, F=0., H=0., a=0.; vec2 D=vec2(0.); const float N=56.; for(float i=0.;i<N;i++){ a+=2.39996323; float r=sqrt((i+.5)/N), c=sqrt(1.-r*r), T=min(r/c,6.); vec2 d=vec2(cos(a),sin(a)); float hit=0., hh=0.;
    for(int j=0;j<2;j++){ vec2 q=at(g+d*(j==0?2.8:7.)*T*k); if(q.x<=.01) continue; vec2 e=at(g+d*q.y*T*k); float f=e.x*smoothstep(1.8,.9,abs(e.y-q.y)); if(f>hit){ hit=f; hh=e.y; } }
    F+=hit; H+=hit*hh; D+=d*hit*T; }
  if(F<=0.){ gl_FragColor=vec4(0.); return; } H=H/F+uZ.x; D/=N; F=min(F/N,.985); float e=-log(1.-F); gl_FragColor=vec4(D*e/F,e*H,e); }`;

/** size: points of one map along a side. The result has a quarter for each of the four maps, as the atlas, and beside them the three pictures of gfx/field.js. */
export function createBlocks(atlas, size, low) {
  const B = size >> 3, S = 128, make = (w) => { const t = new THREE.WebGLRenderTarget(w, B * 2, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.scissorTest = true; return t; }, raw = make(B * 2), out = make(B * 5), field = createField({ low });
  const mat = (f, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms, depthTest: false, depthWrite: false, toneMapped: false }), find = mat(FIND, { t: { value: atlas }, uAt: { value: [0, 0, 0, 0] }, uTo: { value: new THREE.Vector3() } }), reach = mat(REACH, { t: { value: raw.texture }, uAt: { value: [0, 0, 0, 0] }, uK: { value: 1 } }), less = mat(LESS, { t: { value: atlas }, uAt: { value: [0, 0, 0, 0] }, uZ: { value: new THREE.Vector2() } }), over = mat(OVER, { t: { value: raw.texture }, uAt: { value: new THREE.Vector4() }, uZ: { value: new THREE.Vector3() } }), none = mat('void main(){ gl_FragColor=vec4(0.); }', {});
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const tri = new THREE.Mesh(g, find), scene = new THREE.Scene(), cam = new THREE.Camera(); tri.frustumCulled = false; scene.add(tri); scene.matrixWorldAutoUpdate = false; let plain = null, dead = false; 
  const ask = (gl) => { if (dead || !gl.createSampler) return false; if (plain) return true; plain = gl.createSampler(); if (!plain) { dead = true; return false; } for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(plain, k, v); return true; }; // the maps only answer "nearer or not": this asks them for the depth itself
  const paint = (r, m, t, x, y, n) => { tri.material = m; t.viewport.set(x, y, n, n); t.scissor.copy(t.viewport); r.setRenderTarget(t); r.render(scene, cam); };
  const spots = [[2, 0, 2], [4, 0, 1]].map(([x, y, n]) => [x * B, y * B, n * B]), group = new THREE.Scene(); group.matrixWorldAutoUpdate = false; // near and far field: place in the picture, points
  return {
    texture: out.texture,
    field, /** where the three fields lie in the picture: first point, points a side, all as shares of it */ rects: [[0.4, 0, 0.4, 1], [0.8, 0, 0.2, 0.5], [0.8, 0.5, S / (B * 5), S / (B * 2)]],
    clear(r) { for (const t of [raw, out]) { tri.material = none; t.viewport.set(0, 0, t.width, t.height); t.scissor.copy(t.viewport); r.setRenderTarget(t); r.render(scene, cam); } },
    /** What stands around: i = 0 the near picture, 1 the far one; x, y = where its middle should be. Gives its middle and half size. */
    around(r, i, list, x, y) { const [px, py, n] = spots[i], s = field.aim(i, list, x, y, n); paint(r, none, out, px, py, n); if (s.n) { group.children[0] = s.mesh; r.render(group, cam); } return s; },
    /** The map from above has just been drawn: n = its points a side, r0 = its half size in metres, z = height of the ground one stands on. */
    above(r, n, r0, z) { const gl = r.getContext(); if (!ask(gl)) return; const x = 2 * B - S, u = less.uniforms, w = over.uniforms; u.uAt.value[0] = size * 1.5; u.uAt.value[1] = size; u.uAt.value[2] = x; u.uAt.value[3] = B; u.uZ.value.set(z + 2.1, n / S); gl.bindSampler(0, plain); paint(r, less, raw, x, B, S); gl.bindSampler(0, null); w.uAt.value.set(x, B, S, 1 / r0); w.uZ.value.set(z, 4 * B, B); paint(r, over, out, 4 * B, B, S); },
    /** Map i has just been drawn: cy, cz = its middle in the light's frame, half = half its side in metres, n = points along a side; ly, lz = how much of the light's y and z axis points up; zs, zo: depth = z * zs + zo. */
    map(r, i, { cy, half, n, ly, lz, zs, zo }) {
      const gl = r.getContext(); if (!ask(gl)) return;
      const b = n >> 3, x = (i & 1) * B, y = (i >> 1) * B, u = find.uniforms, w = reach.uniforms; u.uAt.value[0] = (i & 1) * size; u.uAt.value[1] = (i >> 1) * size; u.uAt.value[2] = x; u.uAt.value[3] = y; u.uTo.value.set((ly * 2 * half) / n, ly * (cy - half) - (lz * zo) / zs, lz / zs);
      gl.bindSampler(0, plain); paint(r, find, raw, x, y, b); gl.bindSampler(0, null);
      w.uAt.value[0] = x; w.uAt.value[1] = y; w.uAt.value[2] = x + b - 1; w.uAt.value[3] = y + b - 1; w.uK.value = ((2 * half) / b / (0.00465 + 0.04 * W.uVeil.value ** 2)) * lz; paint(r, reach, out, x, y, b);
    },
    dispose() { raw.dispose(); out.dispose(); for (const m of [find, reach, less, over, none]) m.dispose(); field.dispose(); g.dispose(); plain = null; },
  };
}
