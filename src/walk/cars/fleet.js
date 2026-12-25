// Draws the real cars: every model in four levels, each an instanced mesh (with a second one for its windows and lamps near by), so that a full avenue costs a few dozen draws.
// A model is fetched when the first car of its kind comes near, the nearest first; until it is there the computed body of cars.js stands in. A car that changes its level fades from one into the other.
import * as THREE from 'three';
import { loadModel, loadPicture } from '../assets/index.js';
import { carPaint, numbers } from './paint.js';
import { modelOf, TABLE } from './kinds.js';

const { min, sqrt, fround, cos, sin } = Math, FADE = 0.3;
const KEYS = ['position', 'normal', 'uv', 'kit'], dyn = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
/** Only the part of a buffer that is new goes to the card. The ranges are cleared by the upload itself; a hidden street uploads nothing, so they must not pile up. */
export const send = (a, lo, hi) => { if (hi < lo) return; if (a.updateRanges.length > 6) { a.clearUpdateRanges(); lo = 0; hi = a.count - 1; } a.addUpdateRange(lo * a.itemSize, (hi - lo + 1) * a.itemSize); a.needsUpdate = true; };

/** One level's buffers and meshes. Whoever fills it calls put for every car and flush at the end of the frame. */
export class Row {
  constructor(n, lod, meshes) { // meshes: [[material, part names of the file or null for all, userData]]
    this.cap = n; this.n = 0; this.own = new Array(n).fill(null); this.matrix = dyn(n, 16); this.color = dyn(n, 3); this.at = [1e9, -1, 1e9, -1, 1e9, -1]; this.extra = lod.attributes.kit ? { drive: dyn(n, 4), pose: dyn(n, 4), fade: dyn(n, 1) } : {}; const parts = lod.userData.parts;
    this.meshes = meshes.map(([mat, part, data]) => {
      const g = new THREE.BufferGeometry(); for (const k in lod.attributes) g.setAttribute(k, lod.attributes[k]); for (const k in this.extra) g.setAttribute(k, this.extra[k]); g.setIndex(lod.index); if (part) g.setDrawRange(...(parts[part] || [0, 0])); g.boundingSphere = lod.boundingSphere; g.boundingBox = lod.boundingBox;
      const m = new THREE.InstancedMesh(g, mat, 0); m.instanceMatrix = this.matrix; if (lod.attributes.kit) m.instanceColor = this.color; m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; Object.assign(m.userData, { ids: this.own }, data); return m;
    });
  }
  /** fade: 1 all there, 0..1 coming, -1..0 the same share gone. */
  put(o, fade, wink) {
    if (this.n >= this.cap) return false; const i = this.n++, A = this.matrix.array, at = this.at, m = i * 16, ax = fround(cos(o.h)), ay = fround(sin(o.h)), x = fround(o.x), y = fround(o.y), z = fround(o.z);
    if (A[m + 12] !== x || A[m + 13] !== y || A[m] !== ax || A[m + 1] !== ay || A[m + 14] !== z || A[m + 15] !== 1) { A[m] = ax; A[m + 1] = ay; A[m + 4] = -ay; A[m + 5] = ax; A[m + 10] = 1; A[m + 12] = x; A[m + 13] = y; A[m + 14] = z; A[m + 15] = 1; if (i < at[0]) at[0] = i; at[1] = i; }
    if (this.own[i] !== o) { this.own[i] = o; o.col.toArray(this.color.array, i * 3); if (i < at[2]) at[2] = i; at[3] = i; } if (!this.extra.drive) return true;
    const D = this.extra.drive.array, Q = this.extra.pose.array, F = this.extra.fade.array, k = i * 4, on = o.hire + 2 * o.no, pk = o.look + (o.sig && wink ? 2048 * (o.sig === 2 ? 3 : o.sig > 0 ? 1 : 2) : 0) + (o.flash ? 16384 : 0);
    if (D[k] !== fround(o.roll) || D[k + 1] !== fround(o.brake) || D[k + 2] !== o.on || D[k + 3] !== on || Q[k + 3] !== pk || Q[k] !== fround(o.steer) || Q[k + 1] !== fround(o.dip) || Q[k + 2] !== fround(o.lean) || F[i] !== fround(fade)) { D[k] = o.roll; D[k + 1] = o.brake; D[k + 2] = o.on; D[k + 3] = on; Q[k] = o.steer; Q[k + 1] = o.dip; Q[k + 2] = o.lean; Q[k + 3] = pk; F[i] = fade; if (i < at[4]) at[4] = i; at[5] = i; }
    return true;
  }
  flush() { const a = this.at, n = this.n; for (const m of this.meshes) { m.count = n; m.visible = n > 0; } send(this.matrix, a[0], a[1]); send(this.color, a[2], a[3]); for (const k in this.extra) send(this.extra[k], a[4], a[5]); a[0] = a[2] = a[4] = 1e9; a[1] = a[3] = a[5] = -1; for (let i = n; i < this.cap && this.own[i]; i++) this.own[i] = null; this.n = 0; }
  dispose() { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); } }
}
/** The body as the sun sees it: a finger's width inside the one we see, or it would throw shadows on its own doors. */
function hollow(lod, by) {
  const g = new THREE.BufferGeometry(), p = lod.attributes.position, n = lod.attributes.normal, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i) - n.getX(i) * by; a[i * 3 + 1] = p.getY(i) - n.getY(i) * by; a[i * 3 + 2] = p.getZ(i) - n.getZ(i) * by; }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(1), 1)); /* tells the map seen from above that this moves */ g.setIndex(lod.index); g.userData.parts = lod.userData.parts; g.boundingSphere = lod.boundingSphere; g.boundingBox = lod.boundingBox; return g;
}
export function createFleet({ group, low }) {
  // for each level: room for one model, how far it reaches in metres seen through the usual lens, how many cars of all models at most
  const CAP = low ? [0, 4, 30, 90] : [5, 20, 70, 260], FAR = low ? [0, 9, 34] : [8, 24, 62], MOST = low ? [0, 2, 9] : [3, 9, 30], reach = FAR.slice(), used = [0, 0, 0, 0], models = new Map(), unseen = new THREE.MeshBasicMaterial({ visible: false });
  let renderer = null, busy = 0, frame = 0, lens = 1, ex = 0, ey = 0, ez = 0, dt = 0.016, time = 0;
  function build(M) { // a level a frame, so that nothing stops
    const { lods } = M.got, U = (M.U ||= numbers(M.I, M.pic, low)), mats = (M.mats ||= { near: carPaint('near', U, { low }), glass: carPaint('glass', U, { low }), far: carPaint('far', U, { low }) }), i = M.rows.length;
    if (i < 4) { const r = CAP[i] ? new Row(CAP[i], lods[i], i < 2 ? [[mats.near, 'solid'], [mats.glass, 'glass', { still: true }]] : [[mats.far, null]]) : null; M.rows.push(r); if (r) for (const m of r.meshes) group.add(m); return; }
    M.sun = [new Row(low ? 12 : 40, hollow(lods[2], 0.022), [[unseen, 'solid', { cast: 7, still: true }]]), new Row(low ? 90 : 200, hollow(lods[3], 0.03), [[unseen, null, { cast: 6, still: true }]])]; for (const r of M.sun) for (const m of r.meshes) group.add(m); M.ready = true; M.got = null;
  }
  function load() {
    if (busy > (low ? 0 : 1)) return; let best = null; for (const M of models.values()) if (!M.ready && !M.asked && time > M.wait && M.near < 1e9 && (!best || M.near < best.near)) best = M; if (!best) return; best.asked = true; busy++; const f = `walk/cars/${best.name}`;
    Promise.all([loadModel(`${f}.mdl`), loadPicture(renderer, `${f}${low ? '.s' : ''}.ktx2`, { srgb: false, aniso: low ? 2 : 8 })]).then(([m, t]) => { best.got = m; best.pic = t; }, (e) => { console.warn('cars:', best.name, e?.message || e); best.asked = false; best.wait = time + 60; }).finally(() => { busy--; });
  }
  const of = (name) => { let M = models.get(name); if (!M) models.set(name, (M = { name, I: TABLE[name], near: 1e9, wait: 0, asked: false, got: null, ready: false, rows: [], sun: null })); return M; };
  return {
    models, used, reach, get renderer() { return renderer; }, set renderer(r) { renderer = r; },
    /** Start of a frame: where the eye is and how long its lens. */
    begin(cam, step) { frame++; dt = step; time += step; const p = cam.position; ex = p.x; ey = p.y; ez = p.z; lens = cam.fov ? Math.tan((cam.fov * Math.PI) / 360) / 0.4663 : 1; used.fill(0); for (const M of models.values()) M.near = 1e9; },
    /** Draws a car if its model is there. false: somebody else has to. */
    put(o, wink) {
      const name = o.model === undefined ? (o.model = modelOf(o.t, o.no)) : o.model; if (!name) return false; const M = of(name), dx = o.x - ex, dy = o.y - ey, dz = o.z + 0.8 - ez, d2 = dx * dx + dy * dy + dz * dz; if (d2 < M.near) M.near = d2; if (!M.ready) return false;
      const d = sqrt(d2) * lens, on = o.seen === frame - 1; let L = d < reach[0] ? 0 : d < reach[1] ? 1 : d < reach[2] ? 2 : 3; if (on && L !== o.lv && (L > o.lv ? d < reach[o.lv] * 1.06 + 0.3 : d > reach[L] * 0.95 - 0.2)) L = o.lv;
      if (!on || low) { o.lv = L; o.lf = 1; } else if (o.lf < 1) o.lf = min(1, o.lf + dt / FADE); else if (L !== o.lv) { o.lw = o.lv; o.lv = L; o.lf = 0.04; } o.seen = frame;
      let i = o.lv; while (i < 4 && !M.rows[i]?.put(o, o.lf, wink)) i++; if (i < 4) used[i]++; if (o.lf < 1) M.rows[o.lw]?.put(o, -o.lf, wink); const s = M.sun; if (!(d2 < 900 && s[0].put(o, 1, false)) && d2 < 22500) s[1].put(o, 1, false); return true;
    },
    end() {
      if (renderer) load(); let one = true; for (const M of models.values()) { if (M.got && !M.ready && one) { build(M); one = false; } if (M.ready) { for (const r of M.rows) r?.flush(); for (const r of M.sun) r.flush(); } }
      for (let i = 0; i < 3; i++) reach[i] = used[i] > MOST[i] ? reach[i] * 0.97 : min(FAR[i], reach[i] * 1.01 + 0.02); // a jam brings more cars near than one can pay for: the levels draw closer
    },
    dispose() { for (const M of models.values()) { for (const r of M.rows) r?.dispose(); for (const r of M.sun || []) r.dispose(); M.pic?.dispose(); for (const k in M.mats) M.mats[k].dispose(); } models.clear(); unseen.dispose(); },
  };
}
