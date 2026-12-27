// Small modelling kit: boxes, tubes and turned shapes collected into one geometry. Colour, roughness, metal and glow live in the vertices, so one material does for all.
import * as THREE from 'three';
import { shade } from './shade.js';
import { grime } from './car-decals.js';

const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.u = []; this.i = []; this.m = new THREE.Matrix4(); this.set(0x888888); }
  /** Colour for what follows; rough 0..1, metal 0..1, glow = how strongly it shines at night. */
  set(color, rough = 0.6, metal = 0, glow = 0) { this.col = new THREE.Color(color); this.kk = [rough, metal, glow]; return this; }
  at(x = 0, y = 0, z = 0, rz = 0, ry = 0, rx = 0) { this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')).setPosition(x, y, z); return this; }
  vert(x, y, z, nx, ny, nz, s = 0, t = 0) { v.set(x, y, z).applyMatrix4(this.m); nm.setFromMatrix4(this.m); n.set(nx, ny, nz).applyMatrix3(nm).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(this.col.r, this.col.g, this.col.b); this.k.push(...this.kk); this.u.push(s, t); return this.p.length / 3 - 1; }
  quad(a, b, c, d, uv = [0, 0, 1, 1]) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], e = d[0] === a[0] && d[1] === a[1] && d[2] === a[2] ? c : d, wx = e[0] - a[0], wy = e[1] - a[1], wz = e[2] - a[2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const q = this.vert(...a, nx, ny, nz, uv[0], uv[1]); this.vert(...b, nx, ny, nz, uv[2], uv[1]); this.vert(...c, nx, ny, nz, uv[2], uv[3]); this.vert(...d, nx, ny, nz, uv[0], uv[3]); this.i.push(q, q + 1, q + 2, q, q + 2, q + 3); return this; }
  /** Box given by its lowest and highest corner. `skip` holds letters of sides to leave out (b = bottom). */
  box(x0, y0, z0, x1, y1, z1, skip = 'b') {
    if (!skip.includes('t')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (!skip.includes('b')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); return this;
  }
  /** Turned shape around z: list of [radius, height]; a repeated point makes a hard edge. */
  turn(L, seg = 12, a0 = 0, a1 = Math.PI * 2) {
    for (let j = 0; j + 1 < L.length; j++) { const [r0, z0] = L[j], [r1, z1] = L[j + 1], l = Math.hypot(r1 - r0, z1 - z0); if (l < 1e-6) continue; const nr = (z1 - z0) / l, nz = -(r1 - r0) / l, b = this.p.length / 3;
      for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, c = Math.cos(a), s = Math.sin(a); this.vert(c * r0, s * r0, z0, c * nr, s * nr, nz, i / seg, 0); this.vert(c * r1, s * r1, z1, c * nr, s * nr, nz, i / seg, 1); } for (let i = 0; i < seg; i++) { const q = b + i * 2; if (r0 > 1e-6) this.i.push(q, q + 2, q + 1); if (r1 > 1e-6) this.i.push(q + 1, q + 2, q + 3); } }
    return this;
  }
  /** Tube through points, radius r (a number, or one per point). */
  tube(P, r, seg = 8) {
    const m = P.length, b = this.p.length / 3, d = new THREE.Vector3(), a = new THREE.Vector3(), e = new THREE.Vector3(), up = new THREE.Vector3();
    for (let i = 0; i < m; i++) { const q = P[Math.max(0, i - 1)], w = P[Math.min(m - 1, i + 1)], R = Array.isArray(r) ? r[i] : r; d.set(w[0] - q[0], w[1] - q[1], w[2] - q[2]).normalize(); up.set(0, 0, 1); if (Math.abs(d.z) > 0.9) up.set(1, 0, 0); a.crossVectors(up, d).normalize(); e.crossVectors(d, a); for (let k = 0; k <= seg; k++) { const t = (k / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nx = a.x * c + e.x * s, ny = a.y * c + e.y * s, nz = a.z * c + e.z * s; this.vert(P[i][0] + nx * R, P[i][1] + ny * R, P[i][2] + nz * R, nx, ny, nz); } }
    for (let i = 0; i + 1 < m; i++) for (let k = 0; k < seg; k++) { const q = b + i * (seg + 1) + k; this.i.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1); } return this;
  }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('kit', new THREE.Float32BufferAttribute(this.k, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
/** The material for everything made with the kit. `glow` is a shared uniform: how much lamps are on. */
export const GLOW = { value: 0 };
/** What stands outdoors is not clean: dust in clouds, streaks that run down, specks; more of it near the ground. Colour and polish change, by one look into the small picture of dirt the cars have (car-decals.js); high and ultra only (TWO), nothing that shines by itself. In the measures of the thing itself, so that it goes with what moves. */
const DIRT = `
#ifdef TWO
 { vec4 dg=texture2D(uDirt,vec2(vKp.x*.61+vKp.y*.47,vKp.z*.43+vKp.y*.11)); float lo=1.-smoothstep(.0,.9,vKp.z), dk=clamp((smoothstep(.40,.74,dg.r)*.55+smoothstep(.38,.72,dg.g)*.55+dg.b*.5)*(.55+.75*lo),0.,1.)*(1.-min(1.,vKit.z*4.)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.62+vec3(.018,.016,.013),dk*.6); roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.78),dk*.75); }
#endif
`;
export function kitMaterial(o = {}) {
  const { extra, thru = 0, dirt = !extra && !o.map, ...rest } = o, m = new THREE.MeshStandardMaterial({ vertexColors: true, ...rest });
  /*hill:stand*/ m.onBeforeCompile = (s) => { s.uniforms.uGlow = GLOW; if (dirt) s.uniforms.uDirt = { value: grime() }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 kit; varying vec3 vKit;${dirt ? ' varying vec3 vKp;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvKit=kit;${dirt ? ' vKp=position;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vKit; uniform float uGlow;${dirt ? ' varying vec3 vKp; uniform sampler2D uDirt;' : ''}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vKit.x;').replace('#include <metalnessmap_fragment>', `float metalnessFactor=vKit.y;${dirt ? DIRT : ''}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor.rgb*vKit.z*uGlow;'); extra?.(s); };
  m.customProgramCacheKey = () => `kit${dirt ? 'dirt' : ''}${extra || ''}`; return shade(m, { wet: 0.5, up: true, thru });
}
/** What the camera can see, as a wedge on the ground a little wider than the picture. `v` counts up when the view has turned or moved so far that lists filled from it are out of date; what stands close by is always in, for its shadow. */
export function createGaze({ near = 34, turn = 0.2, step = 4 } = {}) {
  const G = { v: 0, x: 0, y: 0, c: 1, s: 0, ch: 0, sh: 1, all: true, half: 0, yaw: 0 }, d = new THREE.Vector3();
  G.from = (cam) => {
    cam.getWorldDirection(d); const flat = Math.hypot(d.x, d.y), yaw = Math.atan2(d.y, d.x), t = Math.tan((cam.fov * Math.PI) / 360), low = flat - Math.abs(d.z) * t, half = Math.atan2(t * cam.aspect, Math.max(low, 1e-3)), all = low < 0.12, x = cam.position.x, y = cam.position.y;
    if (G.v && all === G.all && (all || (Math.abs(Math.atan2(Math.sin(yaw - G.yaw), Math.cos(yaw - G.yaw))) < turn && Math.abs(half - G.half) < 0.06)) && Math.hypot(x - G.x, y - G.y) < step) return G;
    const H = Math.min(3, half + turn + 0.07); G.v++; G.all = all; G.yaw = yaw; G.half = half; G.x = x; G.y = y; G.c = Math.cos(yaw); G.s = Math.sin(yaw); G.ch = Math.cos(H); G.sh = Math.sin(H); return G;
  };
  /** Is something of radius r at (x, y) in the wedge? */
  G.has = (x, y, r = 2) => { if (G.all) return true; const a = x - G.x, b = y - G.y; if (a * a + b * b < near * near) return true; return Math.abs(a * G.s - b * G.c) * G.ch - (a * G.c + b * G.s + step) * G.sh < r; };
  return G;
}
/** Keeps instances of many chunks in one InstancedMesh: add(key, rows), drop(key). Rebuilt at most once per frame. With a gaze only what the camera can see is drawn. */
export class Herd {
  constructor(geo, mat, group, { cast = true, max = 64, order = 0 } = {}) { this.geo = geo; this.mat = mat; this.group = group; this.cast = cast; this.order = order; this.rows = new Map(); this.dirty = false; this.make(max); }
  make(max) { this.mesh?.removeFromParent(); this.mesh?.dispose(); const m = (this.mesh = new THREE.InstancedMesh(this.geo, this.mat, max)); m.castShadow = this.cast; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; m.userData.still = true; m.count = 0; m.renderOrder = this.order; this.max = max; this.group.add(m); }
  add(key, rows) { if (rows.length) { this.rows.set(key, rows); this.dirty = true; } }
  drop(key) { if (this.rows.delete(key)) this.dirty = true; }
  /** rows: [x, y, z, heading, scale, r, g, b, scale upwards] each */
  flush(x, y, gaze) {
    const was = this.dirty; if (!was && (!gaze || gaze.v === this.gv)) return false; this.dirty = false; this.gv = gaze?.v; let n = 0; for (const r of this.rows.values()) n += r.length; if (n > this.max) this.make(Math.ceil(n * 1.4)); let i = 0;
    for (const R of this.rows.values()) for (const r of R) { if (gaze && !gaze.has(r[0], r[1])) continue; const k = r[4] ?? 1; M.makeRotationZ(r[3]).scale(S.set(k, k, r[8] ?? k)).setPosition(r[0], r[1], r[2]); this.mesh.setMatrixAt(i, M); if (r[5] !== undefined) this.mesh.setColorAt(i, C.setRGB(r[5], r[6], r[7])); i++; }
    this.mesh.count = i; this.mesh.visible = i > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; return was;
  }
}
/** A Herd with levels: geo is a list from fine to coarse, `far` the distance where each ends. The nearest pieces get the fine model, those past the last distance are left out. */
export class Flock {
  constructor(geos, mat, group, { far = [14, 45, 170], cast = [true, true, false], max = 32, order = 0 } = {}) { this.far = far; this.rows = new Map(); this.dirty = false; this.x = this.y = 1e9; this.parts = geos.map((g, i) => new Herd(g, mat, group, { cast: cast[i], max, order })); }
  add(key, rows) { if (rows.length) { this.rows.set(key, rows); this.dirty = true; } }
  drop(key) { if (this.rows.delete(key)) this.dirty = true; }
  get mesh() { return this.parts[0].mesh; }
  get counts() { return this.parts.map((p) => p.mesh.count); }
  flush(x, y, gaze) {
    const was = this.dirty; if (!was && Math.hypot(x - this.x, y - this.y) < 4 && (!gaze || gaze.v === this.gv)) return false; this.dirty = false; this.gv = gaze?.v; if (was || Math.hypot(x - this.x, y - this.y) >= 4) { this.x = x; this.y = y; } const out = this.parts.map(() => []);
    for (const R of this.rows.values()) for (const r of R) { const d = Math.hypot(r[0] - this.x, r[1] - this.y); for (let i = 0; i < out.length; i++) if (d < this.far[i]) { if (!gaze || gaze.has(r[0], r[1])) out[i].push(r); break; } }
    this.parts.forEach((p, i) => { p.rows.clear(); if (out[i].length) p.rows.set(0, out[i]); p.dirty = true; p.flush(); }); return was;
  }
}
const M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color();
