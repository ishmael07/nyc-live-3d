// Far versions: ~26 triangle boxes, textured with pictures of the detailed models taken once with the app's own renderer.
import * as THREE from 'three';
import { Builder } from './geom.js';
import { toGeometry } from './models.js';
import { M, classUniforms, vehicleMaterial } from './material.js';

// atlas cells as fractions [u0, v0, u1, v1]
const T = { A: [0, 0, 1, 0.25], B: [0, 0.25, 1, 0.5], top: [0, 0.5, 1, 0.75], front: [0, 0.75, 0.25, 1], rear: [0.25, 0.75, 0.5, 1] };
const R5 = (r) => [r / 5, (r + 1) / 5];
const BUS = { right: [0, 0.4], left: [0.4, 0.8], front: [0.8, 0.9], rear: [0.9, 1] };
const at = (cell, u, v) => [cell[0] + (cell[2] - cell[0]) * u, cell[1] + (cell[3] - cell[1]) * v];

// dims { x0, x1, w, h, zw, lean } ; cells { right, left, top, front, rear } ; metal: body reflects like steel ; bullet: [y, z, half size, x]
function box(b, d, cells, metal, bullet) {
  const { x0, x1, w, h, zw, lean = 0 } = d, hw = w / 2, U = (x) => (x - x0) / (x1 - x0), V = (z) => z / h, zm = zw * 0.45, W = [1, 1, 1];
  const xf = (z) => x1 - lean * Math.max(0, (z - zm) / (h - zm)) ** 1.3, uv = (c, u, v) => [...at(c, u, v), metal, 0], yt = hw * 0.70, zt = h - 0.03;
  for (const s of [1, -1]) {
    const c = s > 0 ? cells.left : cells.right, mu = (x) => (s > 0 && cells.left !== cells.right ? 1 - U(x) : U(x));
    const lv = [[hw, 0.05], [hw, zm], [hw, zw], [yt, zt]];
    for (let k = 0; k < 3; k++) { const [ya, za] = lv[k], [yb, zb] = lv[k + 1]; b.quad([x0, s * ya, za], [xf(za), s * ya, za], [xf(zb), s * yb, zb], [x0, s * yb, zb], [0, s, 0], W, M.BAKED, [uv(c, mu(x0), V(za)), uv(c, mu(xf(za)), V(za)), uv(c, mu(xf(zb)), V(zb) - (k === 2 ? 0.02 : 0)), uv(c, mu(x0), V(zb) - (k === 2 ? 0.02 : 0))]); }
  }
  const tu = (y) => y / w + 0.5;
  b.quad([x0, -yt, zt], [xf(zt), -yt, zt], [xf(zt), yt, zt], [x0, yt, zt], [0, 0, 1], W, M.BAKED, [[...at(cells.top, 0, tu(-yt)), 0, 0], [...at(cells.top, U(xf(zt)), tu(-yt)), 0, 0], [...at(cells.top, U(xf(zt)), tu(yt)), 0, 0], [...at(cells.top, 0, tu(yt)), 0, 0]]);
  for (const s of [1, -1]) {
    const c = s > 0 ? cells.front : cells.rear, X = s > 0 ? xf : () => x0, lv = [[hw, 0.3], [hw, zm], [hw, zw], [yt, zt]], u = (y) => 0.5 + (s * y) / w;
    for (let k = 0; k < 3; k++) { const [ya, za] = lv[k], [yb, zb] = lv[k + 1]; b.quad([X(za), -ya, za], [X(za), ya, za], [X(zb), yb, zb], [X(zb), -yb, zb], [s, 0, 0], W, M.BAKED, [uv(c, u(-ya), V(za)), uv(c, u(ya), V(za)), uv(c, u(yb), V(zb)), uv(c, u(-yb), V(zb))]); }
  }
  if (bullet) { const [y, z, r] = bullet, x = xf(z) + 0.05; b.quad([x, y - r, z - r], [x, y + r, z - r], [x - 0.02, y + r, z + r], [x - 0.02, y - r, z + r], [1, 0, 0], [0, 0, 0], M.BULLET, [[-r, -r, r, r], [r, -r, r, r], [r, r, r, r], [-r, r, r, r]]); }
}
export function farTrain(c, cab) {
  const b = new Builder(), hx = c.body / 2, k = cab ? T.A : T.B;
  box(b, { x0: -hx, x1: hx, w: c.w, h: c.h, zw: c.floor + 1.98, lean: cab ? 0.3 : 0 }, { right: k, left: k, top: T.top, front: cab ? T.front : T.rear, rear: T.rear }, 1, cab ? [c.w * 0.33, c.floor + 1.42, 0.24] : null);
  return toGeometry(b.raw());
}
export function farBus(s, x0, x1, livery) {
  const b = new Builder(), [v0, v1] = R5(livery), cell = (k) => [BUS[k][0], v0, BUS[k][1], v1], [t0, t1] = R5(4);
  box(b, { x0, x1, w: s.w, h: s.h, zw: s.h - 0.42, lean: s.lean && (s.far ?? s.lean) }, { right: cell('right'), left: cell('left'), front: cell('front'), rear: cell('rear'), top: [0, t0, 0.4, t1] }, 0, null);
  return toGeometry(b.raw());
}

// ---- taking the pictures
const cam = new THREE.Camera(), scene = new THREE.Scene(), m4 = new THREE.Matrix4();
function shoot(renderer, rt, geo, mat, cell, view, d, livery, W, H, roof) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'aCol', 'aUv']) g.setAttribute(k, geo.attributes[k]); g.instanceCount = 1;
  const f = (...v) => new THREE.InstancedBufferAttribute(new Float32Array(v), 4);
  g.setAttribute('iA', f(0, 0, 0, 1)); g.setAttribute('iB', f(1, 0, 0, 0)); g.setAttribute('iC', f(0, 0, 0, 0)); g.setAttribute('iD', f(0, 0, 0, livery));
  const sx = 2 / (d.x1 - d.x0), cx = ((d.x0 + d.x1) / 2) * sx, sz = 2 / d.h, sy = 2 / d.w;
  if (view === 'right') m4.set(sx, 0, 0, -cx, 0, 0, sz, -1, 0, 0.4, 0, 0, 0, 0, 0, 1);
  else if (view === 'left') m4.set(-sx, 0, 0, cx, 0, 0, sz, -1, 0, -0.4, 0, 0, 0, 0, 0, 1);
  else if (view === 'top') m4.set(sx, 0, 0, -cx, 0, sy, 0, 0, 0, 0, -0.2, 0, 0, 0, 0, 1);
  else if (view === 'front') m4.set(0, sy, 0, 0, 0, 0, sz, -1, -0.05, 0, 0, 0, 0, 0, 0, 1);
  else m4.set(0, -sy, 0, 0, 0, 0, sz, -1, 0.05, 0, 0, 0, 0, 0, 0, 1);
  mat.uniforms.uVP.value.copy(m4);
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; scene.add(mesh);
  const x = Math.round(cell[0] * W), y = Math.round(cell[1] * H), w = Math.round(cell[2] * W) - x, h = Math.round(cell[3] * H) - y;
  rt.viewport.set(x, y, w, h); rt.scissor.set(x, y, w, h); rt.scissorTest = true;
  if (roof) { rt.scissor.set(x, y + Math.round(h * 0.62), w, h - Math.round(h * 0.62)); renderer.setRenderTarget(rt); renderer.setClearColor(0xa4a8ab, 1); renderer.clear(); rt.scissor.set(x, y, w, h); } // steel, not black, beside the rounded roof
  renderer.setRenderTarget(rt); renderer.render(scene, cam); scene.remove(mesh);
  // only the instance attributes are ours to free
  for (const k of ['position', 'normal', 'aCol', 'aUv']) g.deleteAttribute(k); g.index = null; g.dispose();
}
function target(W, H) {
  const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 });
  return rt;
}
let bm = null; const cc = new THREE.Color();
export function bakeMaterial(shared) { // one for all classes, so its shader is compiled only once
  return bm ?? (bm = vehicleMaterial(classUniforms({ ...shared, uVP: { value: new THREE.Matrix4() } }, { box: [1, 0, 1, 1], seatA: '#fff', seatB: '#fff' }), 'bake'));
}
function session(renderer, rt, look, shared, clear, fn) {
  const mat = bakeMaterial(shared), u = classUniforms(shared, look); for (const k in u) if (k !== 'uVP' && k !== 'uBaked') mat.uniforms[k] = u[k]; mat.uniformsNeedUpdate = true;
  const ac = renderer.autoClear, ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
  renderer.resetState(); renderer.autoClear = false; renderer.setClearColor(0x151515, 1);
  rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height); renderer.setRenderTarget(rt); if (clear) renderer.clear();
  fn(mat);
  renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.resetState();
  return rt.texture;
}
export function bakeTrain(renderer, shared, look, c, geoA, geoB, S, step, rt) { // steps 0-4, one picture each. Returns the target to pass on
  rt ??= target(S, S / 2); const d = { x0: -c.body / 2, x1: c.body / 2, w: c.w, h: c.h }, [geo, cell, view] = [[geoA, T.A, 'right'], [geoB, T.B, 'right'], [geoB, T.top, 'top'], [geoA, T.front, 'front'], [geoB, T.rear, 'rear']][step];
  session(renderer, rt, look, shared, step === 0, (mat) => shoot(renderer, rt, geo, mat, cell, view, d, 0, S, S / 2, step > 2));
  return rt;
}
export function bakeBus(renderer, shared, look, s, geo, x0, x1, S, step, rt) { // steps 0-3: one paint scheme each, 4: roof. Returns the target to pass on
  rt ??= target(S, S / 2); const d = { x0, x1, w: s.w, h: s.h };
  session(renderer, rt, look, shared, step === 0, (mat) => {
    if (step < 4) for (const k of ['right', 'left', 'front', 'rear']) shoot(renderer, rt, geo, mat, [BUS[k][0], step / 5, BUS[k][1], (step + 1) / 5], k, d, step, S, S / 2);
    else shoot(renderer, rt, geo, mat, [0, 0.8, 0.4, 1], 'top', d, 0, S, S / 2);
  });
  return rt;
}
