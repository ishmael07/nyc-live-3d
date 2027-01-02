// Things that move by themselves. The past frames are looked up by depth and camera alone, which is right for walls and streets; for cars, people, trains and doors
// a box around each one says where every point in it was a frame ago. Nobody has to report anything: a thing is found again by its place and size (or by userData.ids).
// Only what is drawn from a table (the copies of a things Pool: kicked bags, parts of a car) cannot be seen from here and says itself where it is, through view.moves:
//   const end = view.moves({ n: 3, matrix: (i, M) => M.fromArray(body[i].matrix), box: (i) => body[i].box, id: (i) => body[i] });   end() when there are none any more
//   late: true: it hangs on another thing and comes after it, as the door of a car does
//   n: how many now, at most BODIES, nearest first (a getter if it changes); matrix: writes the place into a THREE.Matrix4, metres of the walk; box: { min, max } in the thing's own measures; id: the same OBJECT for the same body in every frame (no number, they are taken). Put them in place before view.render
import * as THREE from 'three';

import { hills } from '../../height.js';
import { HILL, liftAt } from '../hills.js';

const slope = [0, 0]; /** A thing where it stands in the picture: lifted and leaning with the ground under it (hills.js). */ const onHill = (e) => { if (!HILL.uHe.value.w) return; const x = e[12], y = e[13], [a, b] = hills.grade(x, y, slope); for (let k = 0; k < 12; k += 4) e[k + 2] += a * e[k] + b * e[k + 1]; e[14] += liftAt(x, y); };
const MAX = 640, BODIES = 40, REACH = 62, FAR = 230, LARGE = 1.3; // metres: farther off a step is less than a pixel, and the movement of the camera is all one sees. Cars and trains (LARGE: radius) are followed to FAR, for as long as they go more than half a pixel from one picture to the next: a car on an avenue at 100 m goes two, and wore a tail
const VS = /* glsl */ `in vec4 aM0, aM1, aM2, aD0, aD1, aD2; in vec3 aLo, aHi; in float aW; uniform mat4 uVP; flat out vec4 vI0, vI1, vI2, vD0, vD1, vD2; flat out vec3 vLo, vHi; flat out float vW;
void main(){ mat4 m=mat4(vec4(aM0.x,aM1.x,aM2.x,0.),vec4(aM0.y,aM1.y,aM2.y,0.),vec4(aM0.z,aM1.z,aM2.z,0.),vec4(aM0.w,aM1.w,aM2.w,1.)), i=transpose(inverse(m)); vI0=i[0]; vI1=i[1]; vI2=i[2]; vD0=aD0; vD1=aD1; vD2=aD2; vLo=aLo; vHi=aHi; vW=aW; /*hill:none*/gl_Position=uVP*(m*vec4(mix(aLo,aHi,position+.5),1.)); }`;
const FS = /* glsl */ `flat in vec4 vI0, vI1, vI2, vD0, vD1, vD2; flat in vec3 vLo, vHi; flat in float vW; uniform highp sampler2D tDepth; uniform mat4 uInv, uPrev; uniform vec2 uSize; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=ivec2(uSize)-1; float c=texelFetch(tDepth,p,0).r, n=c; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) n=min(n,texelFetch(tDepth,clamp(p+ivec2(i,j),ivec2(0),m),0).r); if(n>=.999999) discard;
  vec2 s=gl_FragCoord.xy/uSize*2.-1.; vec4 w=uInv*vec4(s,n*2.-1.,1.); w/=w.w; vec3 q=vec3(dot(vI0,w),dot(vI1,w),dot(vI2,w)); if(any(lessThan(q,vLo))||any(greaterThan(q,vHi))) discard;
  // the last number .05: it goes its own way, not only because the view turns
  vec4 b=uPrev*vec4(dot(vD0,w),dot(vD1,w),dot(vD2,w),1.), a=uPrev*w; o=vec4(s-b.xy/b.w,(c-n)>.02*(1.-n)?1.:0.,max(vW,length((b.xy/b.w-a.xy/a.w)*uSize)>.5?.05:0.)); }`;

export function createMotion() {
  const g = new THREE.InstancedBufferGeometry(), cube = new THREE.BoxGeometry(1, 1, 1); g.index = cube.index; g.setAttribute('position', cube.attributes.position); g.instanceCount = 0;
  const A = {}; for (const [k, n] of [['aM0', 4], ['aM1', 4], ['aM2', 4], ['aD0', 4], ['aD1', 4], ['aD2', 4], ['aLo', 3], ['aHi', 3], ['aW', 1]]) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
  const rowsM = [A.aM0.array, A.aM1.array, A.aM2.array], rowsD = [A.aD0.array, A.aD1.array, A.aD2.array];
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tDepth: { value: null }, uVP: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uSize: { value: new THREE.Vector2() } } });
  const mesh = new THREE.Mesh(g, mat), scene = new THREE.Scene(), eyeless = new THREE.Camera(); mesh.frustumCulled = false; scene.add(mesh);
  const state = new WeakMap(), M = new THREE.Matrix4(), D = new THREE.Matrix4(), B = new THREE.Matrix4(), box = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  // pieces of one patch of ground hang together in a chain (next), so that no frame has to make lists
  let old = new Map(), now = new Map(), said = new Set(), pool = null, past = null, chain = null, n = 0, frame = 0, step = 0.5, focus = 580, reset = true, ride = null; const P = new THREE.Matrix4(), C = new THREE.Matrix4(); const key = (x, y) => Math.floor(x / 3) * 100003 + Math.floor(y / 3);
  const boxOf = (geo) => { if (!geo.boundingBox) geo.computeBoundingBox(); return geo.boundingBox; };
  // measured from the eye: miles from the middle of the map, a number of the graphics chip is only good to 2 mm, which is two pixels on things close by
  function put(geo, bend, w, on = false) { // M = where it is, B = where it was
    if (n >= MAX) return; const b = boxOf(geo), e = M.elements; if (api.lift) { const q = B.elements; q[14] += api.lift(q[12], q[13]); e[14] += api.lift(e[12], e[13]); } if (!b || !(b.max.x >= b.min.x)) return; if (on) B.elements[14] -= ride.climb || 0; /* in a cabin all stands on one floor (hills.js: cabin), only the ground that counts as 0 went on */ else { onHill(e); onHill(B.elements); } D.copy(M).invert().premultiply(B); const d = D.elements, i = n++; if (!Number.isFinite(d[0])) { n--; return; }
    for (let r = 0, k = i * 4; r < 3; r++) { const c = eye.getComponent(r), a = rowsM[r], q = rowsD[r]; a[k] = e[r]; a[k + 1] = e[r + 4]; a[k + 2] = e[r + 8]; a[k + 3] = e[r + 12] - c; q[k] = d[r]; q[k + 1] = d[r + 4]; q[k + 2] = d[r + 8]; q[k + 3] = d[r + 12] - c + d[r] * eye.x + d[r + 4] * eye.y + d[r + 8] * eye.z; }
    const p = bend ? 0.4 : 0.03, lo = A.aLo.array, hi = A.aHi.array, k = i * 3; lo[k] = b.min.x - p; lo[k + 1] = b.min.y - p; lo[k + 2] = b.min.z + (bend ? (api.lawn?.(e[12], e[13]) ? 0.1 : 0.004) : 0); hi[k] = b.max.x + p; hi[k + 1] = b.max.y + p; hi[k + 2] = b.max.z + (bend ? 0.15 : p); A.aW.array[i] = w;
  }
  const near = (e, size) => { const x = e[12] - eye.x, y = e[13] - eye.y, r = size > LARGE ? FAR : REACH; return x * x + y * y < r * r && x * look.x + y * look.y > -4 - size; };
  /** Half a pixel or more between two places that far away? Close by everything counts. */
  const seen = (a, b) => { const x = b[12] - eye.x, y = b[13] - eye.y, d = x * x + y * y; if (d < REACH * REACH) return true; const u = b[12] - a[12], v = b[13] - a[13], w = b[14] - a[14]; return (u * u + v * v + w * w) * focus * focus > 0.25 * d; };
  /** In a moving train the riders sit in rows and pass the place of their neighbour within a frame or two. So what is on board is looked for where the car has carried it: P = its place a frame ago if it did not stir. */
  function aboard() { if (!ride) return false; const e = M.elements, c = C.elements, x = e[12], y = e[13], z = e[14], u = c[0] * x + c[4] * y + c[8] * z + c[12], v = c[1] * x + c[5] * y + c[9] * z + c[13], h = c[2] * x + c[6] * y + c[10] * z + c[14]; if (Math.abs(v) > ride.cab.hw + 0.5 || Math.abs(u) > (ride.cab.len || 14) + 1 || h < -1.5 || h > 5) return false; P.multiplyMatrices(ride.carry, M); return true; }
  const still = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > (i > 11 ? 3e-3 : 1e-3)) return false; return true; };
  /** One piece: finds it among the pieces of the last frame. */
  function piece(o, geo, size, id, bend, w) {
    const e = M.elements; if (!near(e, size)) return; const on = aboard(), was = on ? P.elements : e, x = was[12], y = was[13], z = was[14]; let hit = null;
    if (id !== undefined) hit = old.get(id); else { let best = step * step; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { for (let q = old.get(key(x + i * 3, y + j * 3)); q; q = q.next) { const f = q.m, dx = f[12] - x, dy = f[13] - y, dz = f[14] - z, d = dx * dx + dy * dy + dz * dz; if (d < best && Math.abs(q.size - size) < size * 0.3) { best = d; hit = q; } } } }
    const q = pool || { m: new Float64Array(16), size: 0, next: null, all: null }; pool = pool && pool.all; q.all = chain; chain = q; q.m.set(e); q.size = size; const k = id !== undefined ? id : key(e[12], e[13]); q.next = id !== undefined ? null : now.get(k) || null; now.set(k, q);
    if (!hit || reset || (on && !bend && still(hit.m, was))) return; let same = w > 0.55; for (let i = 0; i < 16 && !same; i++) if (Math.abs(hit.m[i] - e[i]) > (i > 11 ? 5e-4 : 2e-4)) same = true; if ((!same && !bend) || !seen(hit.m, e)) return; B.fromArray(hit.m); put(geo, bend, w, on);
  }
  /** late: what hangs on another thing and turns by itself (the door of a car). Its box comes after that of the whole thing, or the points of the door would be looked for where the car was. */
  const tell = (late) => { for (const s of said) if (!!s.late === late) for (let i = 0, k = Math.min(BODIES, s.n); i < k; i++) { const b = s.box(i); s.matrix(i, M); if (b) piece(null, { boundingBox: b }, 1, s.id(i), false, 0); } };
  const api = {
    may: () => true, /** Is there grass at (x, y)? Its blades stand round the feet and stay where they are. */ lawn: null, /** (x, y) => how much higher than its flat place a thing there is drawn, where the ground has hills */ lift: null,
    /** Start of a frame. board: { cab, carry } in a train or a bus, see view.js. */
    begin(cam, dt, fresh, board = null) { frame++; reset = fresh; ride = board; if (ride) C.copy(ride.cab.m).invert(); step = Math.max(0.6, Math.min(2.9, 32 * dt)); n = 0; focus = 350 / Math.tan(((cam.fov || 62) * Math.PI) / 360); eye.copy(cam.position); cam.getWorldDirection(look); old.clear(); const t = old; old = now; now = t; while (past) { const q = past.all; past.all = pool; pool = past; past = q; } past = chain; chain = null; tell(false); },
    /** Bodies that no mesh knows of, see the top. → ends it */ moves(s) { said.add(s); return () => said.delete(s); },
    /** Every solid thing one can see comes by here. */
    see(o) {
      const geo = o.geometry, u = o.userData; if (u.still || !geo || o.material.transparent || o.material.colorWrite === false) return; const w0 = u.reactive ? 0.6 : 0;
      if (o.isInstancedMesh) {
        if (!o.count || o.count > 400) return; let s = state.get(o); if (!s) state.set(o, (s = { ver: -1, at: -9 })); const v = o.instanceMatrix.version; if (v === s.ver) return; const again = frame - s.at < 2; s.ver = v; s.at = frame; if (!again && !u.ids) return;
        if (!geo.boundingSphere) geo.computeBoundingSphere(); const size = geo.boundingSphere?.radius || 1, bend = !!o.customDepthMaterial, a = o.instanceMatrix.array, world = o.matrixWorld; for (let i = 0; i < o.count; i++) { M.fromArray(a, i * 16).premultiply(world); piece(o, geo, size, u.ids?.[i], bend, Math.max(w0, bend ? 0.35 : 0)); }
      } else if (geo.attributes.iA?.isInterleavedBufferAttribute) { // trains and buses: place from the eye, size, direction and slope
        const ia = geo.attributes.iA, a = ia.data.array, st = ia.data.stride, c = eye; if (!geo.instanceCount) return; if (!geo.boundingSphere) geo.computeBoundingSphere(); const size = geo.boundingSphere.radius || 1;
        for (let i = 0; i < geo.instanceCount; i++) { const k = i * st, s = a[k + 3], C = a[k + 4], S = a[k + 5], p = a[k + 6], q = Math.sqrt(Math.max(0, 1 - p * p)); M.set(C * q * s, -S * s, -C * p * s, a[k] + c.x, S * q * s, C * s, -S * p * s, a[k + 1] + c.y, p * s, 0, q * s, a[k + 2] + c.z, 0, 0, 0, 1); piece(o, geo, size, undefined, false, Math.max(w0, 0.15)); }
      } else {
        const e = o.matrixWorld.elements; let s = state.get(o); if (!s) { state.set(o, { m: Float64Array.from(e), at: frame }); return; } let moved = w0 > 0; for (let i = 0; i < 16 && !moved; i++) if (Math.abs(s.m[i] - e[i]) > (i > 11 ? 5e-4 : 2e-4)) moved = true; if (!moved) { s.at = frame; return; }
        M.copy(o.matrixWorld); const on = aboard(), was = on ? P.elements : e, hop = Math.abs(s.m[12] - was[12]) + Math.abs(s.m[13] - was[13]) + Math.abs(s.m[14] - was[14]); if (!(on && still(s.m, was)) && frame - s.at < 2 && hop < step * 1.5 && !reset && near(e, 30) && seen(s.m, e)) { if (!geo.boundingSphere) geo.computeBoundingSphere(); if (geo.boundingSphere?.radius < 30) { M.copy(o.matrixWorld); B.fromArray(s.m); put(geo, false, w0, on); } } s.m.set(e); s.at = frame;
      }
    },
    /** Writes over the picture of movement. vp, prev: both cameras. */
    draw(r, target, depth, vp, prev, w, h) {
      tell(true); const there = api.may(mesh, mat, scene); g.instanceCount = n; if (!n || !there) return 0; for (const k in A) { const a = A[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } const u = mat.uniforms; u.tDepth.value = depth; D.makeTranslation(eye); u.uVP.value.multiplyMatrices(vp, D); u.uInv.value.copy(u.uVP.value).invert(); u.uPrev.value.multiplyMatrices(prev, D); u.uSize.value.set(w, h); r.setRenderTarget(target); r.render(scene, eyeless); return n;
    },
    get count() { return n; }, dispose() { g.dispose(); cube.dispose(); mat.dispose(); },
  };
  return api;
}
