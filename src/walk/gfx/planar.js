// Standing water shows the city upside down. The rays of gfx/rays.js can only mirror what is in the picture, and whoever stands over a puddle and looks along the street has the signs, windows and houses that belong into it above the edge of the picture: the water at his feet stayed brown under the brightest walls of Times Square.
// So in rain the city is drawn once more, small, as an eye under the road sees it, for one plane: the road where the player stands. Only that part of the picture where ground can be, only what stands large in it, and only at every second picture.
// Where a ray finds something in the picture itself, that stays; the mirror fills what is missing. Rough wet asphalt asks nothing here: its long streaks come from gfx/streaks.js.
import * as THREE from 'three';
import { W } from '../shade.js';
import { hills } from '../../height.js';
import { HILL } from '../hills.js';

const { max, min, abs, hypot } = Math, soft = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SIZE = { high: [576, 256], ultra: [896, 384] }; // the ground is the lower half of a picture
/** Things and triangles that are drawn at most: Times Square in rain had 224 and 1,030,000, half as much as the picture itself. */
export const MOST = { high: [70, 200000], ultra: [110, 400000] };
export const WIDE = 1.1; // ripples lean the rays: so much wider than the picture
/** The numbers the shader asks for. uPlaneM: from a place, measured from the eye, into the picture of the mirror; uPlaneI: the way back. uPlane: the way the mirror faces and how far from the eye it lies. uPlaneK: how much of it is there, how far a thing in it usually stands (a first guess, metres), what counts as rough. */
export const PLANE = { tPlane: { value: null }, tPlaneD: { value: null }, uPlaneM: { value: new THREE.Matrix4() }, uPlaneI: { value: new THREE.Matrix4() }, uPlane: { value: new THREE.Vector4(0, 0, 1, 1e6) }, uPlaneK: { value: new THREE.Vector4(0, 14, 0.13, 0) } };
/** w: a point of the water, measured from the eye; r: the way the ray leaves it. Where nothing stands in the mirror it gives nothing: the panorama knows the sky, and the far houses that were too many here. The depth of the mirror's picture tells how far the ray goes: kerb and road do not lie in one plane, and a ripple bends more the farther away the thing is. rgb: light, a: how much of it is known, l: how far away it stands. */
export const GLSL_PLANE = /* glsl */ `uniform sampler2D tPlane, tPlaneD; uniform mat4 uPlaneM, uPlaneI; uniform vec4 uPlane, uPlaneK;
vec4 inPlane(vec3 w, vec3 r, out float l){ l=uPlaneK.y; vec2 c=vec2(0.), m=vec2(0.); for(int i=0;i<3;i++){ vec4 q=uPlaneM*vec4(w+r*l,1.); if(q.w<.05) return vec4(0.); c=q.xy/q.w*.5+.5; m=smoothstep(vec2(0.),vec2(.03),min(c,1.-c)); if(m.x*m.y<=0.) return vec4(0.); if(i==2) break; float d=textureLod(tPlaneD,c,0.).r; vec4 X=uPlaneI*vec4(vec3(c,d)*2.-1.,1.); l=d>=.99999?600.:clamp(dot(X.xyz/X.w-w,r),.05,600.); } if(textureLod(tPlaneD,c,0.).r>=.99999) return vec4(0.); vec3 v=textureLod(tPlane,c,0.).rgb; return v.r+v.g+v.b<1e5?vec4(max(v,0.),m.x*m.y):vec4(0.); }
/** How much of this place is standing water in the plane: its slope, its height over it, how smooth it is. */
float asPlane(vec3 w, vec3 N, float rough, float z){ return uPlaneK.x*smoothstep(uPlaneK.z,uPlaneK.z*.6,rough)*smoothstep(.93,.97,dot(N,uPlane.xyz))*smoothstep(1.,.6,abs(dot(w,uPlane.xyz)-uPlane.w)/(.3+z*.008)); }
`;

const F = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Vector3(), A = new THREE.Vector3(), Q4 = new THREE.Vector4(), K4 = new THREE.Vector4();
/** The eye behind the mirror: looks where the image comes from. The picture is laterally reversed and stands on its head; whoever looks things up through uPlaneM never notices. n: the way the mirror faces, d: n·x on it. */
export function behind(cam, n, d, out) {
  const e = cam.matrixWorld.elements; F.set(-e[8], -e[9], -e[10]); U.set(e[4], e[5], e[6]); P.set(e[12], e[13], e[14]); F.addScaledVector(n, -2 * n.dot(F)); U.addScaledVector(n, -2 * n.dot(U)); P.addScaledVector(n, -2 * (n.dot(P) - d)); R.crossVectors(F, U); F.negate();
  out.matrixWorld.makeBasis(R, U, F).setPosition(P); out.matrixWorldInverse.copy(out.matrixWorld).invert(); out.position.copy(P); return out;
}
/** Which rows of the picture can hold points of the plane, -1 at its lower edge, 1 at the upper: writes [from, to]; none when it is all above the horizon. room: rows beyond that, for ripples. */
export function rows(cam, n, out, room = 0.1) {
  const e = cam.matrixWorld.elements, ty = Math.tan((cam.fov * Math.PI) / 360), f = -(n.x * e[8] + n.y * e[9] + n.z * e[10]), r = abs(n.x * e[0] + n.y * e[1] + n.z * e[2]) * ty * cam.aspect, u = (n.x * e[4] + n.y * e[5] + n.z * e[6]) * ty;
  out[0] = -1 - room; out[1] = u < 0.02 ? 1 + room : min(1 + room, (r - f) / u + room); return out[1] > -1 + room; // the horizon of the plane, on the side where it stands higher
}
/** Only the rows b to t of what a camera sees, and s times as wide. */
export function crop(cam, b, t, s = 1) { const p = cam.projectionMatrix.elements, k = 1 / (t - b); p[0] /= s; p[8] /= s; p[5] *= 2 * k; p[9] = (2 * p[9] + t + b) * k; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); return cam; }
/** What lies under the road must not stand before it: the near plane is laid into the mirror (E. Lengyel 2005, "Oblique view frustum depth projection and clipping"). */
export function lay(out, n, d, slack = 0.02) {
  const V = out.matrixWorldInverse, p = out.projectionMatrix.elements; C.set(n.x * d, n.y * d, n.z * d).applyMatrix4(V); A.copy(n).transformDirection(V); K4.set(A.x, A.y, A.z, slack - A.dot(C)); Q4.set((Math.sign(K4.x) + p[8]) / p[0], (Math.sign(K4.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); K4.multiplyScalar(2 / K4.dot(Q4));
  p[2] = K4.x; p[6] = K4.y; p[10] = K4.z + 1; p[14] = K4.w; out.projectionMatrixInverse.copy(out.projectionMatrix).invert(); return out;
}

const around = [0, 0]; /** How far the ground is one plane round the player: 1 on a level street, 0 where it falls by more than six in a hundred (no water stands there either) or bends away. H: { h(x, y), grade(x, y, out) } */
export function level(H, x, y, fx, fy) { H.grade(x, y, around); const [a, b] = around, s = hypot(a, b); if (s > 0.06) return 0; const z = H.h(x, y); let e = 0; for (let i = 0; i < 4; i++) { const u = i < 2 ? (i ? 14 : 7) : 0, v = i < 2 ? 0 : i === 2 ? 7 : -7, dx = fx * u - fy * v, dy = fy * u + fx * v; e = max(e, abs(H.h(x + dx, y + dy) - z - a * dx - b * dy)); } return (1 - soft(0.03, 0.06, s)) * (1 - soft(0.12, 0.35, e)); }

export const cost = (o) => { const g = o.geometry, n = g.index ? g.index.count : g.attributes.position?.count || 0; return (min(n, g.drawRange.count) / 3) * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? min(g.instanceCount, 1e5) : 1); };
const BALL = new THREE.Sphere(), STEPS = 48, many = new Int32Array(STEPS), much = new Float64Array(STEPS), worth = [new Uint8Array(4096), new Uint8Array(4096)];
/** Out of what is in the picture: only what can be seen in the mirror, and of that the things that stand largest in it and cost least, at most `most` of them with `tris` triangles together. Lights always stay. from, to: two lists each. No memory is made: the things are counted into steps of their worth, and the last step that still fits is the limit. held.s: that limit the last time; more is let in only when there is room to spare, or a passing car would make a row of houses come and go in the water. */
export function few(from, to, look, p, most, tris, keeps, held = null) {
  many.fill(0); much.fill(0); for (let l = 0; l < 2; l++) { const L = from[l], T = to[l], V = worth[l]; let k = 0; for (let i = 0; i < L.length && k < V.length; i++) { const o = L[i]; if (o.isLight) { V[k] = 255; T[k++] = o; continue; } if (!keeps(o)) continue; let v = 0.3; const c = cost(o), first = o.userData.mirror; if (!c) continue; // first: whoever made it says that no mirror is right without it, as the screens of Times Square, which are one drawing
    if (o.frustumCulled) { if (!look.intersectsObject(o)) continue; BALL.copy(o.boundingSphere || o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); v = min(1, BALL.radius / max(BALL.center.distanceTo(p), 0.1)); }
    const w = first ? STEPS - 1 : min(STEPS - 2, max(0, Math.floor(STEPS + 4 * Math.log2(v / (1 + c / 12000))))); many[w]++; much[w] += c; V[k] = w; T[k++] = o; } T.length = k; }
  let s = STEPS, n = 0, c = 0; while (s > 0 && n + many[s - 1] <= most && c + much[s - 1] <= tris) { s--; n += many[s]; c += much[s]; } // from the worthiest down
  if (held) { while (s < held.s && (n > most * 0.9 || c > tris * 0.9)) { n -= many[s]; c -= much[s]; s++; } held.s = s; }
  for (let l = 0; l < 2; l++) { const T = to[l], V = worth[l]; let k = 0; for (let i = 0; i < T.length; i++) if (V[i] >= s) T[k++] = T[i]; T.length = k; } return n;
}

/** away: is the player in a shop, on a train or on a bus? Its floor is no road. */
export function createPlanar({ streets, me, view, away = () => false }) {
  const S = SIZE[view.tier]; if (!S) return null; const none = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); none.needsUpdate = true; PLANE.tPlane.value = PLANE.tPlaneD.value = none; const [N, TRIS] = MOST[view.tier], H = THREE.HalfFloatType, BYTE = THREE.UnsignedByteType;
  const eye = new THREE.PerspectiveCamera(), open = new THREE.PerspectiveCamera(), town = new THREE.Camera(), n = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), T = new THREE.Matrix4(), was = new THREE.Color(), at = new THREE.Vector3(), look = new THREE.Frustum(), solid = [], far = [], from = [null, null], to = [solid, far], held = { s: 0 }, g = [0, 0], span = [0, 0], stats = { things: 0, draws: 0, triangles: 0, on: 0, drawn: 0 /* how often */ }; for (const c of [eye, open, town]) c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; eye.userData.other = true; /* street things keep one list for the eye of the picture (things/index.js): this is not that eye */
  let rt = null, d = 0, foot = 0 /* how high the road lies over the ground of the flat city: a deck, a bridge */, ref = 0, flatness = 1, drawn = false, idle = 0, turn = 0;
  const keeps = (o) => { const m = o.material, a = o.geometry?.attributes; return !!a && m.visible !== false && m.colorWrite !== false /* only there to throw a shadow */ && !o.isPoints && !o.isLine && !o.isSprite && !o.isBatchedMesh /* street things: they stand low, so the rays find them in the picture, and to ask what the mirror sees of them costs a list of its own */ && !(m.uniforms && m.uniforms.uVP) /* it has a camera of its own */ && !a.kind /* the ground */ && !m.defines?.GRASS; };
  const pass = (r, now, scene, list, cam) => { if (!list.length) return; const kids = scene.children; scene.children = list; try { r.render(scene, cam); } finally { scene.children = kids; } stats.draws += r.info.render.calls; stats.triangles += r.info.render.triangles; now.count(r); };
  return {
    stats, get target() { return rt; }, eye,
    /** Right before the picture itself: see view.js. */
    update(r, now) {
      const { cam } = now, K = PLANE.uPlaneK.value, p = cam.position, e = cam.matrixWorld.elements; stats.draws = stats.triangles = stats.things = 0; let on = now.inside || view.off.planar || away() ? 0 : now.soft * soft(0.1, 0.3, W.uWet.value) * (1 - soft(0.02, 0.15, W.uSnow.value)); if (on > 0) { // when there is water at all
        if (me.grounded !== false) foot = me.z - (streets.kerb(me.x, me.y) > 0 ? 0.15 : 0); if (hills.on) { const l = hypot(e[8], e[9]) || 1; flatness = foot > 1 ? 0 : level(hills, me.x, me.y, -e[8] / l, -e[9] / l); hills.grade(me.x, me.y, g); n.set(-g[0], -g[1], 1).normalize(); } const z = foot + (HILL.uHe.value.w ? hills.h(me.x, me.y) - HILL.uHe.value.z : 0); d = n.x * me.x + n.y * me.y + n.z * z;
        const h = n.dot(p) - d; on *= flatness * soft(0.08, 0.2, h) * (1 - soft(12, 20, h)); if (on > 0 && !rows(cam, n, span)) on = 0;
      }
      stats.on = K.x = on; if (on <= 0) { drawn = false; if (rt && ++idle > 1800) { rt.dispose(); rt = null; PLANE.tPlane.value = PLANE.tPlaneD.value = none; } return; } idle = 0; PLANE.uPlane.value.set(n.x, n.y, n.z, d - n.dot(p)); const zero = HILL.uHe.value.w ? HILL.uHe.value.z : 0;
      if (drawn && !now.fresh && ++turn & 1) { PLANE.uPlaneM.value.multiplyMatrices(M, T.makeTranslation(p.x, p.y, p.z + zero - ref)); PLANE.uPlaneI.value.copy(PLANE.uPlaneM.value).invert(); return; } // the picture of the last time, asked from where the eye is now
      if (!rt) { rt = new THREE.WebGLRenderTarget(S[0], S[1], { type: H, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: true, depthTexture: new THREE.DepthTexture(S[0], S[1], THREE.UnsignedIntType), count: 3 }); for (const k of [1, 2]) { const q = rt.textures[k]; q.type = view.tier === 'ultra' && k === 1 ? H : BYTE; q.minFilter = q.magFilter = THREE.NearestFilter; } } // as many outputs as the picture has, of the same kinds: with another number some drivers build every program anew, and the first shower would be a jerk
      eye.fov = cam.fov; eye.aspect = cam.aspect; eye.near = 0.1; eye.far = 6000; eye.updateProjectionMatrix(); behind(cam, n, d, eye); crop(eye, span[0], span[1], WIDE); open.projectionMatrix.copy(eye.projectionMatrix); open.projectionMatrixInverse.copy(eye.projectionMatrixInverse); open.matrixWorld.copy(eye.matrixWorld); open.matrixWorldInverse.copy(eye.matrixWorldInverse); open.position.copy(eye.position);
      lay(eye, n, d); M.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); ref = zero; town.projectionMatrix.copy(M); town.projectionMatrixInverse.copy(M).invert(); PLANE.uPlaneM.value.multiplyMatrices(M, T.makeTranslation(p.x, p.y, p.z)); PLANE.uPlaneI.value.copy(PLANE.uPlaneM.value).invert();
      from[0] = now.flat.solid; from[1] = now.flatC.solid; if (!drawn || now.fresh) held.s = 0; stats.things = few(from, to, look.setFromProjectionMatrix(M), eye.position, N, TRIS, keeps, held);
      at.copy(W.uEyeW.value); r.getClearColor(was); const a0 = r.getClearAlpha(); PLANE.tPlane.value = PLANE.tPlaneD.value = none; W.uEyeW.value.copy(eye.position); r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(true, true, false);
      pass(r, now, now.scene, solid, eye); pass(r, now, now.citys, far, town); r.render(now.heaven, open); now.count(r); stats.draws += r.info.render.calls; stats.triangles += r.info.render.triangles; W.uEyeW.value.copy(at); r.setClearColor(was, a0); PLANE.tPlane.value = rt.texture; PLANE.tPlaneD.value = rt.depthTexture; drawn = true; turn = 0; stats.drawn++;
    },
    dispose() { rt?.dispose(); rt = null; none.dispose(); PLANE.uPlaneK.value.x = 0; },
  };
}
