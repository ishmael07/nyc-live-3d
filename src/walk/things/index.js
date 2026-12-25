// The street things: models and pictures made by scripts/things, thousands of copies in three draw calls. Places come from props.js and the rules in rules.js.
import * as THREE from 'three';
import { loadModel, loadPicture } from '../assets/index.js';
import { Batch, List, Pool, look } from './batch.js';
import { thingMaterial, thingShadow } from './material.js';

export const hash = (x, y, k = 0) => { const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
const LAYERS = ['solid', 'cut', 'clear'], ORDER = [0, 0, 6];
/** Ranges of the three geometries for every kind of thing: { name: { r, mid, far, cast, from, lv: [level] = [[start in bytes, count] | null, x3] with .tris } } */
export function kinds(model, scale = 1) {
  const o = {}; for (const [name, i] of Object.entries(model.info.things)) o[name] = { name, r: i.r, mid: i.mid, far: i.far.map((d) => d * scale), cast: i.cast, from: 0, lv: [] };
  model.lods.forEach((g, y) => { const w = g.index.array.BYTES_PER_ELEMENT; for (const [key, [at, n]] of Object.entries(g.userData.parts)) { const c = key.lastIndexOf('.'), k = o[key.slice(0, c)], l = +key.slice(c + 1); if (!k || !n) continue; const v = (k.lv[l] ||= Object.assign([null, null, null], { tris: 0 })); v[y] = [at * w, n]; v.tris += n / 3; } });
  for (const k of Object.values(o)) { k.from = k.lv.findIndex(Boolean); if (k.from < 0) delete o[k.name]; } return o;
}
/** One kind of thing on the street, with the same handles as a Flock: add(key, rows), drop(key), rows, flush(). A row: [x, y, z, heading, size, r, g, b, size upwards, { more }]. */
class Sort {
  constructor(name, o) { this.name = name; this.o = o; this.rows = new Map(); this.blocks = new Map(); this.dirty = new Set(); }
  add(key, rows) { if (rows.length) { this.rows.set(key, rows); this.dirty.add(key); } else this.drop(key); }
  drop(key) { if (this.rows.delete(key)) this.dirty.add(key); }
  flush() { if (!this.dirty.size) return false; this.changed = true; return true; }
}
export function createThings({ quality, group, renderer = null, load = null }) {
  const low = quality === 'low', q = low ? 'low' : 'high', pool = new Pool(low ? 1024 : 3072), sorts = [], eyeList = new List(), sun = new Map(), cams = new Map(), e = new THREE.Matrix4(), BUDGET = low ? 45e3 : 150e3, eye = new THREE.Vector3(); let K = null, meshes = [], frame = 0, share = 1, seen = { v: -1, x: 1e9, y: 0, z: 0, e: new Float64Array(16) }, state = 'wait', turn = 0, hide = null, grime = null;
  const kindOf = (n) => K?.[n] || null;
  /** What varies from copy to copy follows from its place alone, so that it is the same after every walk around the block. */
  function copyOf(s, r) {
    const [x, y, z, h, k = 1, R, G, B, sz] = r, more = r[9] || {}, o = s.o, a = hash(x, y), b = hash(y, x, 1), c = hash(x, y, 2), d = hash(y, x, 3), tone = 1 + (b - 0.5) * (o.tone ?? 0.16), free = more.way === undefined; // `lean` with a `way` is meant exactly, alone it says how much of the usual
    return { x: x + (a - 0.5) * (o.shift || 0), y: y + (d - 0.5) * (o.shift || 0), z, h: h + (c - 0.5) * (o.turn ?? 0.05), k: k * (1 + (d - 0.5) * (o.size ?? 0.02)), sz: (sz ?? k) * (1 + (a - 0.5) * (o.size ?? 0.02)), r: (R ?? 1) * tone, g: (G ?? 1) * tone, b: (B ?? 1) * tone, seed: a, wear: (o.wear ?? 0.5) + (c - 0.5) * 0.7, dust: 0.45 + d * 1.0, glow: 1, ...more, lean: free ? (o.lean ?? 0.012) * (more.lean ?? 1) * a * a * 1.5 : more.lean ?? 0, way: free ? b * 6.283 : more.way, kind: kindOf(more.kind || (o.of ? o.of[Math.floor(hash(x, y, 5) * o.of.length)] : s.name)) };
  }
  function sync() { // new and changed blocks of rows become copies
    let did = false; for (const s of sorts) { if (!s.dirty.size) continue; for (const key of s.dirty) { const old = s.blocks.get(key); if (old) { pool.drop(old); s.blocks.delete(key); } const rows = s.rows.get(key); if (rows?.length) { const list = rows.map((r) => copyOf(s, r)).filter((c) => c.kind); if (list.length) s.blocks.set(key, pool.add(null, list)); } } s.dirty.clear(); did = true; } return did;
  }
  const same = (a, b, t) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > t) return false; return true; };
  /** The list of the eye, made anew when the eye has moved, turned or something has come. */
  function forEye(camera) {
    const m = e.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements; eye.setFromMatrixPosition(camera.matrixWorld);
    if (seen.v === pool.v && seen.at === frame) return eyeList; const turned = !same(m, seen.e, 0.012); if (seen.v === pool.v && !turned && Math.hypot(eye.x - seen.x, eye.y - seen.y, eye.z - seen.z) < 0.12) return eyeList;
    look(pool, eyeList, m, eye, { scale: share, sure: 0.3, fade: !low, back: true }); Object.assign(seen, { v: pool.v, x: eye.x, y: eye.y, z: eye.z, at: frame }); seen.e.set(m);
    const t = eyeList.tris / BUDGET; if (t > 1) share = Math.max(0.35, share * Math.max(0.9, 1 - (t - 1) * 0.5)); else if (t < 0.85 && share < 1) share = Math.min(1, share * 1.01); return eyeList;
  }
  /** Other cameras (the mirror picture of the sky and houses): coarse shapes, their own list. */
  function forOther(camera) { let l = cams.get(camera); if (!l) cams.set(camera, (l = new List())); if (l.at === frame && l.v === pool.v) return l; l.at = frame; e.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); eye.setFromMatrixPosition(camera.matrixWorld); return look(pool, l, e.elements, eye, { scale: 0.5, from: 2, fade: false }); }
  /** A map of the sun or of a lamp: only what can throw a shadow there, in the shape that is fine enough for its texels. */
  function forMap(camera) {
    const m = camera.projectionMatrix.elements, flat = m[3] === 0 && m[7] === 0 && m[11] === 0, r = flat ? 1 / Math.hypot(m[0], m[4], m[8]) : 0, down = flat && m[4] === 0 && m[8] === 0, key = flat ? Math.round(r) + (down ? 1000 : 0) : `l${Math.round(m[12] * 8)},${Math.round(m[13] * 8)}`; let l = sun.get(key);
    if (!l) { if (sun.size > 14) { const [k0, l0] = sun.entries().next().value; l0.dispose(); sun.delete(k0); } sun.set(key, (l = new List())); } if (l.v === pool.v && l.at === frame) return l; l.at = frame;
    const bits = down ? 16 : !flat ? 1 : r < 20 ? 1 : r < 70 ? 2 : r < 200 ? 4 : 8, mid = eye.set(seen.x, seen.y, seen.z); return look(pool, l, m, mid, { from: r > 0 && r < 20 ? 1 : !flat ? 1 : 2, bits, fade: false, scale: down ? 1 : 1.3 });
  }
  const main = (camera) => camera.isPerspectiveCamera && !camera.userData.other && camera.aspect !== 1;
  function start(model, files) {
    K = kinds(model, low ? 0.5 : 1); grime = files.g; meshes = model.lods.map((g, y) => {
      const m = new Batch(g, thingMaterial(y, files, pool, !low), pool, y, ORDER[y]); m.name = `things ${LAYERS[y]}`; m.onBeforeRender = (r, s, camera) => m.show(main(camera) ? forEye(camera) : forOther(camera));
      if (y < 2) { m.castShadow = true; m.userData.cast = y ? 3 : 31; m.customDepthMaterial = thingShadow(y, files, forMap); } group.add(m); return m;
    }); for (const s of sorts) for (const k of s.rows.keys()) s.dirty.add(k); state = 'here';
  }
  const ready = (load || (async () => { const at = 'walk/things/', [m, a, n, g] = await Promise.all([loadModel(`${at}things.${q}.mdl`), loadPicture(renderer, `${at}a.${q}.ktx2`, { aniso: low ? 2 : 8 }), loadPicture(renderer, `${at}n.${q}.ktx2`, { srgb: false, aniso: low ? 1 : 4 }), loadPicture(renderer, `${at}g.ktx2`, { srgb: false, repeat: true })]); return [m, { a, n, g }]; }))()
    .then(([m, f]) => { start(m, f); return true; }, (err) => { state = 'none'; console.warn('street things: the models did not come', err); return false; });
  return {
    pool, sorts, ready, get state() { return state; }, get meshes() { return meshes; }, get list() { return eyeList; }, get share() { return share; }, kindOf, /** The small picture of dirt that repeats. */ get grime() { return grime; },
    /** Copies of these models whose foot is within r metres, as they really stand (turned and leaning): for what signs.js sticks on posts. */
    standing(names, x, y, r) { const o = []; for (const s of sorts) if (names.includes(s.name)) for (const L of s.rows.values()) for (const q of L) if (Math.abs(q[0] - x) < r && Math.abs(q[1] - y) < r) o.push([s.name, copyOf(s, q)]); return o; },
    /** o: lean, turn (radians), size, shift, tone, wear: how much copies differ; of: shapes to choose from. */
    sort(name, o = {}) { const s = new Sort(name, o); sorts.push(s); return s; },
    /** Copies that change from one moment to the next, the lamps of the signals for one: set(list) puts them all, at(i, copy) puts one anew. A copy without a kind is not drawn. */
    live(reach = 420) { let block = null; const make = (c) => ({ ...c, kind: kindOf(c.kind) }); return { set(list) { if (block) pool.drop(block); block = K && list.length ? pool.add(null, list.map(make), reach) : null; }, at(i, c) { if (block) pool.put(block.ids[i], kindOf(c.kind), c); } }; },
    set hide(f) { hide = f; },
    /** Once per frame, before drawing. → something came or went */
    update(x, y) {
      frame++; if (!K) { let any = false; for (const s of sorts) if (s.dirty.size) any = true; return any; } const did = sync();
      if (hide && pool.top) for (let i = 0; i < 90; i++) { turn = (turn + 1) % pool.top; const k = pool.kind[turn], a = turn * 4, A = pool.at; if (!k) continue; const d = Math.hypot(A[a] - x, A[a + 1] - y), was = pool.hid[turn], h = d > 22 && d < k.far[2] * 1.1 && hide(A[a], A[a + 1], A[a + 2], k.r + 1.2, k.r + 1.2, k.r + 1.2) ? 1 : 0; if (h !== was) { pool.hid[turn] = h; seen.v = -1; } }
      return did;
    },
    dispose() { eyeList.dispose(); for (const l of [...sun.values(), ...cams.values()]) l.dispose(); pool.mats.dispose(); pool.more.dispose(); for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); } },
  };
}
