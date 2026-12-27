// One flat mirror. The rays of gfx/rays.js can only mirror what is in the picture, and whoever stands before a shop window shows the picture his back: he was in no window of the city.
// So the city is drawn once more, as an eye behind the glass sees it, but for one plane only: the front of the shop somebody stands before, or the pond he looks over. Nothing of it is drawn where no such plane is near.
// A window gets people and cars only; the street behind them it knows already (gfx/mirror.js). A pond gets its shore: trees, houses, people, the ground. Where the picture stays empty (a < 0) the surface shows what it has always shown.
// The shaders take the point, the way the ray leaves it and how far to follow it: with a perfectly flat mirror the last does not matter, with a leaning pane or a wave it bends the image as it should.
import * as THREE from 'three';
import { W } from '../shade.js';
import { liftAt } from '../hills.js';

const SIZE = { high: [640, 360, 2], ultra: [960, 540, 1] }; // width, height, at every how many-th picture (a pond half as often: its shore stands still)
export const MOST = [60, 60], TRIS = [120000, 150000]; // things and triangles drawn at most for a shop window and for a pond. At the Lake in the park everything in sight was 124 things and 515,000 triangles, nearly as much as the picture itself
export const REACH = 8, OVER = 90; // metres: how near a shop front has to be, and a pond
/** The numbers the shaders ask for. uPlaneM: from a place, measured from the eye, into the picture of the mirror. uPlane: the way the mirror faces, how far from the eye it lies. uPlaneK: how much of it is there, 0 window or 1 pond, how far a thing in it usually stands. */
export const PLANE = { tPlane: { value: null }, uPlaneM: { value: new THREE.Matrix4() }, uPlane: { value: new THREE.Vector4(0, 0, 1, 1e6) }, uPlaneK: { value: new THREE.Vector4(0, 0, 4, 0) } };
export const GLSL_PLANE = 'uniform sampler2D tPlane; uniform mat4 uPlaneM; uniform vec4 uPlane, uPlaneK;\n// w: a point of the mirror as seen from the eye, r: where the ray goes from there, l: how far it is followed. rgb: light, a: how much of it is there\nvec4 inPlane(vec3 w, vec3 r, float l){ vec4 q=uPlaneM*vec4(w+r*l,1.); if(q.w<.05) return vec4(0.); vec2 c=q.xy/q.w*.5+.5; if(uPlaneK.y>.5) c.x=clamp(c.x,.05,.95); /* beside the picture of a pond stands more of the same shore, not the sky */ vec2 m=smoothstep(vec2(0.),vec2(.04),min(c,1.-c)); float s=m.x*m.y; if(s<=0.) return vec4(0.); vec4 v=textureLod(tPlane,c,0.); float a=clamp(v.a+1.,0.,1.); return a<.02?vec4(0.):vec4(max(v.rgb,0.)/a,smoothstep(.25,.75,a)*s); }\n';

/** The eye behind the mirror: looks where the image comes from. The picture is laterally reversed, as in a room behind the glass; whoever looks things up through uPlaneM never notices. n: the way the mirror faces, d: n·x on it. */
export function behind(cam, n, d, out) {
  const e = cam.matrixWorld.elements, f = new THREE.Vector3(-e[8], -e[9], -e[10]), u = new THREE.Vector3(e[4], e[5], e[6]), p = new THREE.Vector3(e[12], e[13], e[14]), turn = (v) => v.addScaledVector(n, -2 * n.dot(v)); turn(f); turn(u); p.addScaledVector(n, -2 * (n.dot(p) - d)); const r = new THREE.Vector3().crossVectors(f, u); f.negate();
  out.matrixWorld.makeBasis(r, u, f).setPosition(p); out.matrixWorldInverse.copy(out.matrixWorld).invert(); out.position.copy(p); return out;
}
/** What lies behind the glass must not stand before it: the near plane is laid into the mirror (E. Lengyel 2005, "Oblique view frustum depth projection and clipping"). */
export function lay(out, n, d, slack = 0.02) {
  const V = out.matrixWorldInverse, c = new THREE.Vector3(n.x * d, n.y * d, n.z * d).applyMatrix4(V), a = n.clone().transformDirection(V), k = new THREE.Vector4(a.x, a.y, a.z, -a.dot(c) + slack), p = out.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(k.x) + p[8]) / p[0], (Math.sign(k.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); k.multiplyScalar(2 / k.dot(q));
  p[2] = k.x; p[6] = k.y; p[10] = k.z + 1; p[14] = k.w; out.projectionMatrixInverse.copy(out.projectionMatrix).invert(); return out;
}
/** Which shop front does he stand before? S: [{ x, y, nx, ny }], the place on the front and the way out to the street. The one he looks at most straight and nearest. */
export function faced(S, x, y, fx, fy) { let best = null, most = 0.25; for (const s of S) { const d = (x - s.x) * s.nx + (y - s.y) * s.ny, side = Math.abs((x - s.x) * s.ny - (y - s.y) * s.nx), at = -(fx * s.nx + fy * s.ny); if (d < 0.2 || d > REACH || side > 9 || at < 0.2) continue; const v = at * (1 - d / (REACH * 1.4)) * (1 - side / 14); if (v > most) { most = v; best = s; } } return best; }

const SIZES = new Map(), BALL = new THREE.Sphere();
/** Only what can be seen in the mirror stays in the lists, and of that not more than `most` in all: the things that stand largest in it. Lights always stay and do not count. With a limit for triangles the cheap ones go first and one that does not fit is left out: the far shore on its cards stays, the full leaves of the next tree do not. look: what the eye behind the mirror sees, p: where it is. */
const cost = (o) => { const g = o.geometry; if (!g) return 0; const n = g.index ? g.index.count : g.attributes.position?.count || 0, d = g.drawRange.count; return (Math.min(n, d) / 3) * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? Math.min(g.instanceCount, 1e5) : 1); };
export function few(lists, look, p, most, tris = Infinity) {
  let lamps = 0; SIZES.clear(); for (const L of lists) { let k = 0; for (const o of L) { let v = 1; if (o.isLight) { v = 2; lamps++; } else if (o.geometry.attributes.aBone || o.geometry.attributes.aBody) v = 1.5; else if (o.frustumCulled) { if (!look.intersectsObject(o)) continue; BALL.copy(o.boundingSphere || o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); v = Math.min(1, BALL.radius / Math.max(BALL.center.distanceTo(p), 1e-3)); } SIZES.set(o, v); L[k++] = o; } L.length = k; }
  if (SIZES.size - lamps > most || tris < Infinity) { const worth = ([o, v]) => (v > 1 ? v * 9 : tris < Infinity ? v / (1 + cost(o) / 3e4) : v), keep = new Set(); let room = most + lamps, left = tris; for (const [o] of [...SIZES].sort((a, b) => worth(b) - worth(a))) { if (!room) break; const c = tris < Infinity && !o.isLight ? cost(o) : 0; if (c > left) continue; left -= c; room--; keep.add(o); } for (const L of lists) { let k = 0; for (const o of L) if (keep.has(o)) L[k++] = o; L.length = k; } } const n = SIZES.size - lamps; SIZES.clear(); return n;
}

export function createPlanar({ walk, view }) {
  const Q = SIZE[view.tier]; if (!Q || !view.parts.m.mirror) return null; const none = new THREE.DataTexture(new Float32Array([0, 0, 0, -1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); none.needsUpdate = true; PLANE.tPlane.value = none; Object.assign(view.parts.m.mirror.uniforms, PLANE);
  const eye = new THREE.PerspectiveCamera(), town = new THREE.Camera(), n = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), T = new THREE.Matrix4(), S = new THREE.Vector3(), ball = new THREE.Sphere(), look = new THREE.Frustum(), was = new THREE.Color(), solid = [], far = []; eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = town.matrixAutoUpdate = town.matrixWorldAutoUpdate = false;
  let rt = null, d = 0, on = 0, kind = -1, want = -1, wd = 0, tick = 0, drawn = false, idle = 0; const wn = new THREE.Vector3(), stats = { things: 0 /* how many there would be to see */, draws: 0, triangles: 0, kind: -1, on: 0 }, BOTH = [solid, far], look2 = new THREE.Frustum();
  /** The plane for this picture: a shop front, then a pond. */
  function pick(cam) {
    const e = cam.matrixWorld.elements, p = cam.position; want = -1; const s = walk.solids?.shops ? faced(walk.solids.shops(p.x, p.y, 14), p.x, p.y, -e[8], -e[9]) : null; if (s) { want = 0; wn.set(s.nx, s.ny, 0); wd = s.x * s.nx + s.y * s.ny; return; }
    let best = OVER; for (const m of api.pools) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); ball.copy(g.boundingSphere).applyMatrix4(m.matrixWorld); const h = p.z - ball.center.z; if (h < 0.2 || h > 25) continue; const l = Math.hypot(ball.center.x - p.x, ball.center.y - p.y) - ball.radius; if (l < best && look.intersectsSphere(ball)) { best = l; want = 1; wn.set(0, 0, 1); wd = ball.center.z; S.fromBufferAttribute(g.attributes.position, 0).applyMatrix4(m.matrixWorld); } /* a point of the water itself: the middle of its ball may lie on a hill */ } if (want === 1) wd = S.z + liftAt(S.x, S.y);
  }
  const keeps = (o) => { const a = o.geometry?.attributes; if (!a || o.isPoints || o.isLine) return false; const who = a.aBone || a.aBody || a.drive || a.aAnim; if (kind === 0) return !!who; const m = Array.isArray(o.material) ? null : o.material; return !(m?.defines?.POND || m?.uniforms?.uShore || m?.uniforms?.uVP || m?.uniforms?.uTile); };
  const api = {
    /** The ponds that are there: meshes that lie flat. water.js keeps the list. */ pools: (view.ponds ||= new Set()), stats, get plane() { return on > 0 ? { n, d, kind } : null; }, off: false,
    update(r, now) {
      const { cam } = now, K = PLANE.uPlaneK.value; if (now.fresh || tick++ % 8 === 0) { look.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); if (now.inside || now.soft <= 0 || api.off) want = -1; else pick(cam); }
      // another mirror: the old one goes first
      const same = want === kind && (want < 0 || (wn.dot(n) > 0.999 && Math.abs(wd - d) < 0.05)); if (!same) { on = kind < 0 || now.fresh ? 0 : Math.max(0, on - 0.1); if (!on) { kind = want; n.copy(wn); d = wd; drawn = false; } } else if (kind >= 0) { if (kind === 1) d = wd; on = Math.min(1, on + 0.1); }
      stats.kind = kind; stats.on = on; K.set(kind < 0 ? 0 : on * now.soft, Math.max(kind, 0), kind === 1 ? 70 : Math.max(1, Math.min(REACH, n.dot(cam.position) - d)), 0); if (K.x <= 0) { stats.draws = stats.triangles = 0; if (rt && ++idle > 1800) { rt.dispose(); rt = null; PLANE.tPlane.value = none; drawn = false; } return; } idle = 0;
      const p = cam.position; PLANE.uPlane.value.set(n.x, n.y, n.z, d - n.dot(p)); if (drawn && now.frame % (kind === 1 ? Q[2] * 2 : Q[2])) { PLANE.uPlaneM.value.multiplyMatrices(M2, T.makeTranslation(p.x, p.y, p.z)); return; }
      if (!rt) rt = new THREE.WebGLRenderTarget(Q[0], Q[1], { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: true });
      eye.fov = cam.fov * (kind === 1 ? 1.12 : 1.04); eye.aspect = cam.aspect; eye.near = 0.1; eye.far = kind === 1 ? 2500 : 90; eye.updateProjectionMatrix(); behind(cam, n, d, eye); lay(eye, n, d); M2.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); town.projectionMatrix.copy(M2); town.projectionMatrixInverse.copy(M2).invert(); PLANE.uPlaneM.value.multiplyMatrices(M2, T.makeTranslation(p.x, p.y, p.z));
      solid.length = far.length = 0; for (const o of now.flat.solid) if (o.isLight || keeps(o)) solid.push(o); if (kind === 1) for (const o of now.flatC.solid) if (o.isLight || keeps(o)) far.push(o);
      stats.things = few(BOTH, look2.setFromProjectionMatrix(M2), eye.position, MOST[kind], TRIS[kind]);
      const at = W.uEyeW.value.clone(), c0 = r.getClearColor(was), a0 = r.getClearAlpha(), i = r.info.render; PLANE.tPlane.value = none; W.uEyeW.value.copy(eye.position); r.setRenderTarget(rt); r.setClearColor(0x000000, -1); r.clear(true, true, false); stats.draws = stats.triangles = 0;
      const pass = (scene, list, cam1) => { if (!list.length) return; const kids = scene.children; scene.children = list; try { r.render(scene, cam1); } finally { scene.children = kids; } stats.draws += i.calls; stats.triangles += i.triangles; now.count(r); }; pass(now.scene, solid, eye); pass(now.citys, far, town);
      W.uEyeW.value.copy(at); r.setClearColor(was, a0); PLANE.tPlane.value = rt.texture; drawn = true;
    },
    dispose() { rt?.dispose(); rt = null; none.dispose(); PLANE.uPlaneK.value.x = 0; },
  }; const M2 = new THREE.Matrix4(); return api;
}
