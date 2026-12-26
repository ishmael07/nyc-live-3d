// Draws what is loose: the same shapes, pictures and shadows as the street things (things/), but from a list of its own, because these copies move in every frame. And the small things that the city's file does not have, each a few hundred triangles.
import * as THREE from 'three';
import { Batch, List, Pool, look } from '../things/batch.js';
import { thingMaterial, thingShadow } from '../things/material.js';
import { shade } from '../shade.js';
import { hills } from '../../height.js';

const ORDER = [0, 0, 6];
export function createDraw({ things, group, low, room = 160 }) {
  const pool = new Pool(room), block = { ids: [], x: 0, y: 0, z: 0, r: 1e4, far: 1e5, cast: 31 }, eyeList = new List(), maps = new Map(), E = new THREE.Matrix4(), eye = new THREE.Vector3(), mid = new THREE.Vector3(); pool.blocks.add(block); let meshes = null, frame = 0, dirty = false;
  const lay = (list, camera, o) => { if (list.at === frame && list.v === pool.v && list.of === camera) return list; list.at = frame; list.of = camera; E.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); return look(pool, list, E.elements, o.eye, o); }, kept = (key) => { let l = maps.get(key); if (!l) { if (maps.size > 20) { const [k, q] = maps.entries().next().value; q.dispose(); maps.delete(k); } maps.set(key, (l = new List())); } return l; };
  const forEye = (camera) => { eye.setFromMatrixPosition(camera.matrixWorld); if (camera.isPerspectiveCamera && !camera.userData.other && camera.aspect !== 1) { mid.copy(eye); return lay(eyeList, camera, { eye, sure: 0.3, fade: !low, back: true }); } return lay(kept(camera), camera, { eye, scale: 0.5, from: 2, fade: false }); };
  const forMap = (camera) => { const m = camera.projectionMatrix.elements, flat = m[3] === 0 && m[7] === 0 && m[11] === 0, r = flat ? 1 / Math.hypot(m[0], m[4], m[8]) : 0, l = kept(flat ? Math.round(r * 4) : `l${Math.round(m[12] * 8)},${Math.round(m[13] * 8)}`); if (l.at === frame && l.v === pool.v) return l; l.at = frame; return look(pool, l, m, mid, { eye: mid, from: r > 0 && r < 20 ? 1 : flat ? 2 : 1, bits: !flat || r < 20 ? 1 : r < 70 ? 2 : r < 200 ? 4 : 8, fade: false, scale: 1.3 }); }; // as in things/index.js
  function start() {
    const M = things.meshes; if (meshes || M.length < 3) return !!meshes; const a = M[0].material, files = { a: a.map, n: a.normalMap, g: things.grime };
    meshes = M.map((o, y) => { const g = o.geometry.clone === undefined ? o.geometry : share(o.geometry), mat = thingMaterial(y, files, pool, !low), m = new Batch(g, mat, pool, y, ORDER[y]); mat.userData.hill = 'stand'; /* the solver has turned it as it lies */ m.name = `loose ${y}`; m.onBeforeRender = (r, s, camera) => m.show(forEye(camera)); if (y < 2) { m.castShadow = true; m.userData.cast = y ? 3 : 31; m.customDepthMaterial = thingShadow(y, files, forMap); } m.visible = false; group.add(m); return m; }); return true;
  }
  /** The numbers are those of the street things; only what three keeps beside them is our own. */
  const share = (g) => { const o = new THREE.BufferGeometry(); o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.userData = g.userData; return o; };
  return {
    pool, start, get ready() { return !!meshes; },
    /** One more copy: t as from props.take(). → its number, or -1 when the models are not there yet. */
    add(t) { if (!start()) return -1; if (!pool.free.length && pool.top >= pool.max) return -1; const i = pool.slot(); pool.kind[i] = t.kind; pool.hid[i] = pool.gone[i] = 0; pool.mats.image.data.set(t.matrix, i * 16); pool.more.image.data.set(t.look, i * 8); pool.more.needsUpdate = true; block.ids.push(i); this.moved(i); return i; },
    /** Its matrix (pool.mats, from i * 16 on) has been written anew, heights as they really are: the hill is taken off again, the shader puts it back. */
    moved(i, k = 1) { const M = pool.mats.image.data, q = i * 16, A = pool.at, a = i * 4, K = pool.kind[i], m = K?.mid || 0; A[a] = M[q + 12] + M[q + 8] * m; A[a + 1] = M[q + 13] + M[q + 9] * m; A[a + 2] = M[q + 14] + M[q + 10] * m; A[a + 3] = (K?.r || 1) * k * 1.05; dirty = true; },
    drop(i) { const n = block.ids.indexOf(i); if (n < 0) return; block.ids.splice(n, 1); pool.kind[i] = null; pool.free.push(i); dirty = true; },
    /** Once a frame, after all have moved. */
    flush(x, y) { frame++; block.x = x; block.y = y; if (dirty) { dirty = false; pool.v++; pool.mats.needsUpdate = true; } if (meshes) for (const m of meshes) m.visible = block.ids.length > 0; },
    get count() { return block.ids.length; }, get tris() { return eyeList.tris; }, dispose() { eyeList.dispose(); for (const l of maps.values()) l.dispose(); pool.mats.dispose(); pool.more.dispose(); for (const m of meshes || []) { m.removeFromParent(); m.material.dispose(); m.customDepthMaterial?.dispose(); } },
  };
}

// ------------------------------------------------------------------ small things
const paint = (g, f) => { const P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const c = f(P.getX(i), P.getY(i), P.getZ(i)); C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; };
/** Turned about the upright: pairs of radius and height; sharp edges are said twice. */
const lathe = (L, n) => { const g = new THREE.LatheGeometry(L.map(([r, z]) => new THREE.Vector2(Math.max(1e-4, r), z)), n); g.rotateX(Math.PI / 2); return g; };
const ALU = [0.58, 0.59, 0.6], CAP = [0.75, 0.75, 0.73];
/** What each looks like: its lines, its colours by height, how smooth, how much metal. Copies are tinted: white takes the tint, grey metal and lids are painted over it. */
export function small(low) {
  const n = low ? 8 : 16, can = paint(lathe([[0, 0.006], [0.022, 0.004], [0.024, 0], [0.027, 0.001], [0.033, 0.012], [0.033, 0.013], [0.033, 0.107], [0.033, 0.108], [0.0275, 0.119], [0.0275, 0.1195], [0.0278, 0.122], [0.0262, 0.122], [0.0255, 0.1165], [0, 0.1165]], n), (x, y, z) => (z < 0.0125 || z > 0.1075 ? ALU : z > 0.05 && z < 0.085 ? [1, 1, 1] : [0.62, 0.62, 0.62]));
  const cup = paint(lathe([[0, 0.006], [0.028, 0.006], [0.0295, 0], [0.0295, 0.0005], [0.0425, 0.112], [0.0425, 0.1125], [0.0455, 0.1125], [0.0455, 0.117], [0.043, 0.121], [0.039, 0.127], [0.036, 0.127], [0.034, 0.122], [0, 0.122]], n), (x, y, z) => (z > 0.112 ? [0.05, 0.05, 0.05] : z > 0.035 && z < 0.09 ? [0.36, 0.23, 0.13] : [0.86, 0.84, 0.8]));
  const bottle = paint(lathe([[0, 0.008], [0.02, 0.003], [0.03, 0], [0.034, 0.006], [0.034, 0.05], [0.0315, 0.055], [0.034, 0.06], [0.034, 0.12], [0.031, 0.145], [0.0175, 0.178], [0.0135, 0.188], [0.0135, 0.192], [0.0145, 0.1925], [0.0145, 0.208], [0.013, 0.21], [0, 0.21]], n), (x, y, z) => (z > 0.1922 ? CAP : z > 0.062 && z < 0.118 ? [1, 1, 1] : [0.42, 0.47, 0.48]));
  const ball = paint(new THREE.SphereGeometry(0.12, low ? 14 : 28, low ? 10 : 20), (x, y, z) => { const seam = Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.hypot(x, z * 1.1) - 0.085)); return seam < 0.004 ? [0.03, 0.02, 0.015] : [1, 1, 1]; });
  return { can: [can, 0.32, 0.75], cup: [cup, 0.7, 0], bottle: [bottle, 0.16, 0], ball: [ball, 0.72, 0] };
}
const TINTS = { can: [[0.5, 0.02, 0.03], [0.02, 0.08, 0.3], [0.03, 0.26, 0.08], [0.62, 0.62, 0.62], [0.55, 0.2, 0.02], [0.04, 0.04, 0.05]], cup: [[1, 1, 1], [0.94, 0.95, 1], [1, 0.95, 0.9]], bottle: [[0.65, 0.72, 0.82], [0.75, 0.82, 0.7], [0.8, 0.8, 0.8]], ball: [[0.42, 0.13, 0.035], [0.38, 0.1, 0.03], [0.3, 0.03, 0.03]] };
export function createSmall({ group, low, most = low ? 12 : 40 }) {
  const all = {}, M = new THREE.Matrix4(), C = new THREE.Color(), shapes = small(low);
  for (const [name, [g, rough, metal]] of Object.entries(shapes)) { const m = new THREE.InstancedMesh(g, shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }), { wet: 0.6 }), most); m.name = `small ${name}`; m.material.userData.hill = 'stand'; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.cast = 1; m.userData.ids = []; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, C.set(1, 1, 1)); group.add(m); all[name] = m; }
  return {
    all, tint: (name, r) => TINTS[name][Math.floor(r * TINTS[name].length)],
    begin() { for (const m of Object.values(all)) { m.count = 0; m.userData.ids.length = 0; } },
    put(name, matrix, tint, id) { const m = all[name], i = m.count; if (i >= most) return; m.count++; M.fromArray(matrix); if (hills.on) M.elements[14] -= hills.h(M.elements[12], M.elements[13]); m.setMatrixAt(i, M); m.setColorAt(i, C.setRGB(tint[0], tint[1], tint[2])); m.userData.ids[i] = id; },
    end() { for (const m of Object.values(all)) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } },
    dispose() { for (const m of Object.values(all)) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); } },
  };
}
