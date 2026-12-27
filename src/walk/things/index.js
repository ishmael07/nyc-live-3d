// The street things: models and pictures made by scripts/things, thousands of copies in three draw calls. Places come from props.js and the rules in rules.js.
// To take one off the street, because somebody kicked, hit or picked it up: ask props.take(x, y, kind), which also takes away the round obstacle it was (not what the thing leaned on, and that of a heap only with its last bag); take() here is the picture alone.
//   const t = props.take(me.x, me.y, ['bag0', 'bag1', 'bag2', 'bag3'], 1.2); // the nearest within 1.2 m by its model (LISTS in props.js, rules.js), a name, several, or null for any; null when nothing is there
//   t.name, t.kind (radius, levels), t.x, t.y, t.z, t.matrix (16 numbers, column by column), t.look (8: r, g, b, seed, wear, dust, glow, flag): what a body needs to look exactly the same where it stood
//   t.giveBack()          it stands there again, wherever the body has got to;  props.giveBack() all of them
// A taken thing is gone for the eye, the mirrors and all shadows, and stays gone when its block is laid again or comes back after a walk. It is known by model and place, so rubbish of another day is other rubbish.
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
/** A printed cloth is there twice, once for each side, with one picture: on its back the words ran backwards. Here the back gets the picture the other way round, as merchants have it printed. */
export function readable(g, name = 'banner') {
  const P = g.attributes.position.array, U = g.attributes.uv.array, I = g.index.array, big = 0.03 /* twice the square metres of a piece: cloth, no tube */; let turned = 0;
  for (const [key, [at, n]] of Object.entries(g.userData.parts)) { if (key.slice(0, key.lastIndexOf('.')) !== name) continue; const back = new Set(); let u0 = Infinity, u1 = -Infinity;
    for (let t = at; t < at + n; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], e = (i, k) => P[i * 3 + k] - P[a * 3 + k], x = e(b, 1) * e(c, 2) - e(b, 2) * e(c, 1), y = e(b, 2) * e(c, 0) - e(b, 0) * e(c, 2), z = e(b, 0) * e(c, 1) - e(b, 1) * e(c, 0); if (Math.hypot(x, y, z) < big) continue; const s = (U[b * 2] - U[a * 2]) * (U[c * 2 + 1] - U[a * 2 + 1]) - (U[b * 2 + 1] - U[a * 2 + 1]) * (U[c * 2] - U[a * 2]); for (const i of [a, b, c]) { u0 = Math.min(u0, U[i * 2]); u1 = Math.max(u1, U[i * 2]); if (s > 0) back.add(i); } }
    for (const i of back) U[i * 2] = u0 + u1 - U[i * 2]; turned += back.size; } return turned;
}
/** One kind of thing on the street, with the same handles as a Flock: add(key, rows), drop(key), rows, flush(). A row: [x, y, z, heading, size, r, g, b, size upwards, { more }]. */
class Sort {
  constructor(name, o) { this.name = name; this.o = o; this.rows = new Map(); this.blocks = new Map(); this.dirty = new Set(); }
  add(key, rows) { if (rows.length) { this.rows.set(key, rows); this.dirty.add(key); } else this.drop(key); }
  drop(key) { if (this.rows.delete(key)) this.dirty.add(key); }
  flush() { if (!this.dirty.size) return false; this.changed = true; return true; }
}
export function createThings({ quality, group, renderer = null, load = null }) {
  const low = quality === 'low', q = low ? 'low' : 'high', pool = new Pool(low ? 1024 : 3072), sorts = [], eyeList = new List(), sun = new Map(), cams = new Map(), e = new THREE.Matrix4(), BUDGET = low ? 45e3 : 150e3, eye = new THREE.Vector3(); let K = null, meshes = [], frame = 0, share = 1, seen = { v: -1, x: 1e9, y: 0, z: 0, e: new Float64Array(16) }, state = 'wait', turn = 0, hide = null, grime = null; const soon = [], was = { x: 0, y: 0, vx: 0, vy: 0 };
  const kindOf = (n) => K?.[n] || null;
  /** What varies from copy to copy follows from its place alone, so that it is the same after every walk around the block. */
  function copyOf(s, r) {
    const [x, y, z, h, k = 1, R, G, B, sz] = r, more = r[9] || {}, o = s.o, a = hash(x, y), b = hash(y, x, 1), c = hash(x, y, 2), d = hash(y, x, 3), tone = 1 + (b - 0.5) * (o.tone ?? 0.16), free = more.way === undefined; // `lean` with a `way` is meant exactly, alone it says how much of the usual
    return { x: x + (a - 0.5) * (o.shift || 0), y: y + (d - 0.5) * (o.shift || 0), z, h: h + (c - 0.5) * (o.turn ?? 0.05), k: k * (1 + (d - 0.5) * (o.size ?? 0.02)), sz: (sz ?? k) * (1 + (a - 0.5) * (o.size ?? 0.02)), r: (R ?? 1) * tone, g: (G ?? 1) * tone, b: (B ?? 1) * tone, seed: a, wear: (o.wear ?? 0.5) + (c - 0.5) * 0.7, dust: 0.45 + d * 1.0, glow: 1, ...more, lean: free ? (o.lean ?? 0.012) * (more.lean ?? 1) * a * a * 1.5 : more.lean ?? 0, way: free ? b * 6.283 : more.way, kind: kindOf(more.kind || (o.of ? o.of[Math.floor(hash(x, y, 5) * o.of.length)] : s.name)) };
  }
  let leaves = 1; const heap = (r) => r[9]?.kind?.startsWith('leaves'), there = (r) => !heap(r) || hash(r[0], r[1], 12) < leaves; // heaps of leaves lie at the kerb when leaves lie in the streets, a few old ones all year
  const marks = new Map(), name = (M, q, kind) => `${kind.name}|${M[q + 12]}|${M[q + 13]}`; // what was taken: name and place -> its handle
  /** Every copy of a block of rows that is marked is gone again. */
  const strike = (ids) => { const M = pool.mats.image.data; for (const i of ids) if (marks.has(name(M, i * 16, pool.kind[i]))) pool.gone[i] = 1; };
  function sync() { // new and changed blocks of rows become copies
    let did = false; for (const s of sorts) { if (!s.dirty.size) continue; for (const key of s.dirty) { const old = s.blocks.get(key); if (old) { pool.drop(old); s.blocks.delete(key); } const rows = s.rows.get(key); if (rows?.length) { const list = rows.filter(there).map((r) => copyOf(s, r)).filter((c) => c.kind); if (list.length) { const b = pool.add(null, list); s.blocks.set(key, b); if (marks.size) strike(b.ids); } } } s.dirty.clear(); did = true; } return did;
  }
  const same = (a, b, t) => { for (let i = 0; i < 12; i++) /* how it looks and how wide: where the eye is, is asked in metres (as part of the matrix every step of two centimetres counted) */ if (Math.abs(a[i] - b[i]) > t) return false; return true; };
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
  const slack = (r, down) => (down ? 3 : r < 20 ? 1 : r < 70 ? 2 : r < 200 ? 5 : 12); // metres by which a map may go on before its list is made anew: the list holds that much more on every side
  function forMap(camera) {
    const m = camera.projectionMatrix.elements, flat = m[3] === 0 && m[7] === 0 && m[11] === 0, r = flat ? 1 / Math.hypot(m[0], m[4], m[8]) : 0, down = flat && m[4] === 0 && m[8] === 0, key = flat ? Math.round(r) + (down ? 1000 : 0) : `l${Math.round(m[12] * 8)},${Math.round(m[13] * 8)}`; let l = sun.get(key);
    if (!l) { if (sun.size > 14) { const [k0, l0] = sun.entries().next().value; l0.dispose(); sun.delete(k0); } sun.set(key, (l = new List())); } if (l.v === pool.v && l.at === frame) return l; l.at = frame;
    const S = flat ? slack(r, down) : 0.01, w = l.of ||= new Float64Array(19).fill(NaN); if (l.v === pool.v && Math.hypot(w[16] - seen.x, w[17] - seen.y, w[18] - seen.z) < (flat ? S : 2) && Math.max(Math.abs(w[12] - m[12]), Math.abs(w[13] - m[13])) * (r || 1) < S && w[0] === m[0] && w[1] === m[1] && w[4] === m[4] && w[5] === m[5] && w[8] === m[8] && w[9] === m[9]) return l; w.set(m); w[16] = seen.x; w[17] = seen.y; w[18] = seen.z;
    const bits = down ? 16 : !flat ? 1 : r < 20 ? 1 : r < 70 ? 2 : r < 200 ? 4 : 8, mid = eye.set(seen.x, seen.y, seen.z); return look(pool, l, m, mid, { from: r > 0 && r < 20 ? 1 : !flat ? 1 : 2, bits, fade: false, scale: down ? 1 : 1.3, sure: S });
  }
  const main = (camera) => camera.isPerspectiveCamera && !camera.userData.other && camera.aspect !== 1;
  function start(model, files) {
    if (model.lods[0]) readable(model.lods[0]); K = kinds(model, low ? 0.5 : 1); grime = files.g; meshes = model.lods.map((g, y) => {
      const m = new Batch(g, thingMaterial(y, files, pool, !low), pool, y, ORDER[y]); m.name = `things ${LAYERS[y]}`; m.onBeforeRender = (r, s, camera) => m.show(main(camera) ? forEye(camera) : forOther(camera));
      if (y < 2) { m.castShadow = true; m.userData.cast = y ? 3 : 31; m.customDepthMaterial = thingShadow(y, files, forMap); } group.add(m); return m;
    }); for (const s of sorts) for (const k of s.rows.keys()) s.dirty.add(k); state = 'here';
  }
  const ready = (load || (async () => { const at = 'walk/things/', [m, a, n, g] = await Promise.all([loadModel(`${at}things.${q}.mdl`), loadPicture(renderer, `${at}a.${q}.ktx2`, { aniso: low ? 2 : 8, whole: false }), loadPicture(renderer, `${at}n.${q}.ktx2`, { srgb: false, aniso: low ? 1 : 4, whole: false }), loadPicture(renderer, `${at}g.ktx2`, { srgb: false, repeat: true })]); return [m, { a, n, g }]; }))()
    .then(([m, f]) => { start(m, f); return true; }, (err) => { state = 'none'; console.warn('street things: the models did not come', err); return false; });
  /** The numbers of all copies within some metres: asked for many times a second about the same place (phys/index.js). */
  const close = { v: -1, x: 1e9, y: 0, ids: [] }; function round(x, y, r) {
    const R = r + 5; if (close.v === pool.v && close.M === pool.mats.image.data && Math.hypot(x - close.x, y - close.y) + r < close.R) return close.ids; const M = pool.mats.image.data; close.v = pool.v; close.M = M; close.x = x; close.y = y; close.R = R; close.ids.length = 0;
    for (const s of sorts) for (const b of s.blocks.values()) { if (Math.abs(b.x - x) > b.r + R + 1 || Math.abs(b.y - y) > b.r + R + 1) continue; for (const i of b.ids) if (Math.abs(M[i * 16 + 12] - x) < R && Math.abs(M[i * 16 + 13] - y) < R) close.ids.push(i); } return close.ids;
  }
  return {
    pool, sorts, ready, get state() { return state; }, get meshes() { return meshes; }, get list() { return eyeList; }, get share() { return share; }, kindOf, /** The small picture of dirt that repeats. */ get grime() { return grime; },
    /** Copies of these lists (names; null: all) whose foot is within r metres, as they really stand (turned and leaning), without what was taken: for what signs.js sticks on posts. */
    standing(names, x, y, r) { const o = []; for (const s of sorts) if (!names || names.includes(s.name)) for (const [at, L] of s.rows) { const b = s.dirty.has(at) ? null : s.blocks.get(at); if (b && (Math.abs(b.x - x) > b.r + r + 1 || Math.abs(b.y - y) > b.r + r + 1)) continue; for (const q of L) if (Math.abs(q[0] - x) < r && Math.abs(q[1] - y) < r) { const c = copyOf(s, q); if (!marks.size || !c.kind || !marks.has(`${c.kind.name}|${Math.fround(c.x)}|${Math.fround(c.y)}`)) o.push([s.name, c]); } } return o; },
    /** Takes the nearest copy off the street, see the top of this file. kind: name of a model, several, or nothing for any; r: how far its foot may be from (x, y) in metres. → { name, kind, x, y, z, matrix, look, giveBack() } | null. Lamps of signals (live) and old shapes cannot be taken. */
    take(x, y, kind = null, r = 0.6) {
      const M = pool.mats.image.data, want = kind && [].concat(kind); let best = -1, d = r; { for (const i of round(x, y, r)) { const u = M[i * 16 + 12] - x, w = M[i * 16 + 13] - y; if (u > d || -u > d || w > d || -w > d) continue; const k = pool.kind[i]; if (!k || pool.gone[i] || (want && !want.includes(k.name))) continue; const e = Math.hypot(u, w); if (e < d) { d = e; best = i; } } } if (best < 0) return null;
      const q = best * 16, k = pool.kind[best], id = name(M, q, k), x0 = M[q + 12], y0 = M[q + 13], all = (v) => { const m = pool.mats.image.data; for (const s of sorts) for (const b of s.blocks.values()) { if (Math.abs(b.x - x0) > b.r + 1 || Math.abs(b.y - y0) > b.r + 1) continue; for (const i of b.ids) if (pool.kind[i] === k && m[i * 16 + 12] === x0 && m[i * 16 + 13] === y0) pool.gone[i] = v; } pool.v++; };
      const t = { name: k.name, kind: k, x: M[q + 12], y: M[q + 13], z: M[q + 14], matrix: Array.from(M.subarray(q, q + 16)), look: Array.from(pool.more.image.data.subarray(best * 8, best * 8 + 8)), giveBack() { if (marks.get(id) !== t) return false; marks.delete(id); all(0); return true; } }; marks.set(id, t); all(1); return t;
    },
    /** All that was taken stands there again. */ giveBack() { const n = marks.size; for (const t of [...marks.values()]) t.giveBack(); return n; }, /** What is taken now. */ get taken() { return [...marks.values()]; },
    /** o: lean, turn (radians), size, shift, tone, wear: how much copies differ; of: shapes to choose from. */
    sort(name, o = {}) { const s = new Sort(name, o); sorts.push(s); return s; },
    /** Copies that change from one moment to the next, the lamps of the signals for one: set(list) puts them all, at(i, copy) puts one anew. A copy without a kind is not drawn. */
    live(reach = 420) { let block = null; const make = (c) => ({ ...c, kind: kindOf(c.kind) }); return { set(list) { if (block) pool.drop(block); block = K && list.length ? pool.add(null, list.map(make), reach) : null; }, at(i, c) { if (block) pool.put(block.ids[i], kindOf(c.kind), c); } }; },
    set hide(f) { hide = f; },
    /** Once per frame, before drawing. → something came or went */
    /** How much of the year's leaves lies in the streets, 0..1 (ground/season.js): so many of the heaps are there. */
    fallen(v) { const w = Math.max(0.05, Math.min(1, Math.round(v * 16) / 16)); if (w === leaves) return; leaves = w; for (const s of sorts) for (const [key, rows] of s.rows) if (rows.some(heap)) s.dirty.add(key); },
    get leaves() { return leaves; },
    update(x, y) {
      frame++; if (!K) { let any = false; for (const s of sorts) if (s.dirty.size) any = true; return any; } const did = sync();
      if (hide && pool.top) { // What was behind a house and is nearer than forty metres is asked first and every few frames, those in the way of walking before the others: it must be there when the corner opens. Hidden is only what is hidden from here and from where the eye will be in half a second: a step of the eye is a step of the thing the other way
        const vx = Math.abs(x - was.x) < 2 ? x - was.x : 0, vy = Math.abs(y - was.y) < 2 ? y - was.y : 0; was.x = x; was.y = y; was.vx += (vx - was.vx) * 0.15; was.vy += (vy - was.vy) * 0.15; const A = pool.at, ax = was.vx * 30, ay = was.vy * 30, l = Math.hypot(ax, ay) || 1;
        const ask = (i) => { const k = pool.kind[i], a = i * 4; if (!k) return; const d = Math.hypot(A[a] - x, A[a + 1] - y), r = k.r + 1.2, h = d > 22 && d < k.far[2] * 1.1 && hide(A[a], A[a + 1], A[a + 2], r, r, r) && (l < 0.05 || hide(A[a] - ax, A[a + 1] - ay, A[a + 2], r, r, r)) ? 1 : 0; if (h !== pool.hid[i]) { pool.hid[i] = h; seen.v = -1; } };
        if (frame % 4 === 0) { soon.length = 0; const late = []; for (let i = 0; i < pool.top; i++) if (pool.hid[i] && pool.kind[i]) { const dx = A[i * 4] - x, dy = A[i * 4 + 1] - y; if (dx * dx + dy * dy < 1600) ((dx * ax + dy * ay) / l >= -4 ? soon : late).push(i); } for (const i of late) soon.push(i); } const n = Math.min(60, Math.ceil(soon.length / 4)), from = (frame % 4) * n; for (let q = from; q < Math.min(soon.length, from + n); q++) ask(soon[q]); for (let i = 0; i < 90 - n; i++) { turn = (turn + 1) % pool.top; ask(turn); }
      }
      return did;
    },
    dispose() { eyeList.dispose(); for (const l of [...sun.values(), ...cams.values()]) l.dispose(); pool.mats.dispose(); pool.more.dispose(); for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); } },
  };
}
