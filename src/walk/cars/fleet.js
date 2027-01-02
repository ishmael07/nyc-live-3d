// Draws the real cars: every model in four levels, each an instanced mesh (with a second one for its windows and lamps near by), so that a full avenue costs a few dozen draws.
// A model is fetched when the first car of its kind comes near, the nearest first; until it is there the computed body of cars.js stands in. A car that changes its level fades from one into the other.
import * as THREE from 'three';
import { loadModel, loadPicture, forget } from '../assets/index.js';
import { carPaint, numbers } from './paint.js';
import { modelOf, TABLE } from './kinds.js';
import { MODELS, sortOf } from './models.js';
import { createSlots } from './slots.js';
import { EASE } from '../ease.js';

const { min, sqrt, fround, cos, sin } = Math, FADE = 0.3; let live = null;
/** The fleet of the street one walks in, for whoever draws a car on his own (play/car/hero.js); null when there is none. */
export const present = () => live;
/** The model a car is drawn with at this moment, or null: a computed body. */
export const drawn = (c) => { const n = live && (live.ready(c.as) ? c.as : modelOf(c.t, c.no)); return n && live.ready(n) ? n : null; };
const KEYS = ['position', 'normal', 'uv', 'kit'], dyn = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
/** Only the part of a buffer that is new goes to the card. The ranges are cleared by the upload itself; a hidden street uploads nothing, so they must not pile up. */
export const send = (a, lo, hi) => { if (hi < lo) return; if (a.updateRanges.length > 6) { a.clearUpdateRanges(); lo = 0; hi = a.count - 1; } a.addUpdateRange(lo * a.itemSize, (hi - lo + 1) * a.itemSize); a.needsUpdate = true; };

/** One level's buffers and meshes. Whoever fills it calls put for every car and flush at the end of the frame. */
export class Row {
  constructor(n, lod, meshes) { // meshes: [[material, part names of the file or null for all, userData]]
    this.cap = n; this.lod = lod; this.n = 0; this.own = new Array(n).fill(null); this.matrix = dyn(n, 16); this.color = dyn(n, 3); this.at = [1e9, -1, 1e9, -1, 1e9, -1]; this.extra = lod.attributes.kit ? { drive: dyn(n, 4), pose: dyn(n, 4), fade: dyn(n, 1) } : {}; const parts = lod.userData.parts;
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
    const D = this.extra.drive.array, Q = this.extra.pose.array, F = this.extra.fade.array, k = i * 4, on = o.hire + 2 * o.no, pk = o.look + (o.sig && wink ? 2048 * (o.sig === 2 ? 3 : o.sig > 0 ? 1 : 2) : 0) + (o.flash ? 16384 : 0) + (o.sat === false ? 32768 : 0);
    if (D[k] !== fround(o.roll) || D[k + 1] !== fround(o.brake) || D[k + 2] !== o.on || D[k + 3] !== on || Q[k + 3] !== pk || Q[k] !== fround(o.steer) || Q[k + 1] !== fround(o.dip) || Q[k + 2] !== fround(o.lean) || F[i] !== fround(fade)) { D[k] = o.roll; D[k + 1] = o.brake; D[k + 2] = o.on; D[k + 3] = on; Q[k] = o.steer; Q[k + 1] = o.dip; Q[k + 2] = o.lean; Q[k + 3] = pk; F[i] = fade; if (i < at[4]) at[4] = i; at[5] = i; }
    return true;
  }
  flush() { const a = this.at, n = this.n; for (const m of this.meshes) { m.count = n; m.visible = n > 0; } send(this.matrix, a[0], a[1]); send(this.color, a[2], a[3]); for (const k in this.extra) send(this.extra[k], a[4], a[5]); a[0] = a[2] = a[4] = 1e9; a[1] = a[3] = a[5] = -1; for (let i = n; i < this.cap && this.own[i]; i++) this.own[i] = null; this.n = 0; }
  dispose() { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); /* gives the buffers of the places and colours back, which belong to no geometry */ } }
}
/** The body as the sun sees it: a finger's width inside the one we see, or it would throw shadows on its own doors. */
export function hollow(lod, by) {
  const g = new THREE.BufferGeometry(), p = lod.attributes.position, n = lod.attributes.normal, a = new Float32Array(p.count * 3), at = new Map(), key = (i) => ((Math.round(p.getX(i) * 500) + 8192) * 16384 + Math.round(p.getY(i) * 500) + 8192) * 16384 + Math.round(p.getZ(i) * 500) + 8192 /* one number for a place to 2 mm, cars up to 16 m either way: words took five times as long */; for (let i = 0; i < p.count; i++) { const k = key(i), q = at.get(k) || [0, 0, 0]; q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); at.set(k, q); }
  for (let i = 0; i < p.count; i++) { const q = at.get(key(i)), l = by / Math.max(Math.hypot(...q), 0.3); a[i * 3] = p.getX(i) - q[0] * l; a[i * 3 + 1] = p.getY(i) - q[1] * l; a[i * 3 + 2] = p.getZ(i) - q[2] * l; } // corners that several faces share go the same way: each along its own face, the body tore open at every crease, and the sun drew bright scratches on the road under the car
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(1), 1)); /* tells the map seen from above that this moves */ const I = lod.index.array, K = lod.attributes.kit, P = {}, L = []; // what only a cab has on its roof throws none: most cars of the same model carry nothing
  for (const [k, [a, b]] of Object.entries(lod.userData.parts).sort((p, q) => p[1][0] - q[1][0])) { const s = L.length; for (let i = a; i < a + b; i += 3) if (K.getX(I[i]) !== 10) L.push(I[i], I[i + 1], I[i + 2]); P[k] = [s, L.length - s]; }
  g.setIndex(L); g.userData.parts = P; g.boundingSphere = lod.boundingSphere; g.boundingBox = lod.boundingBox; return g;
}
/** Fetched when the first of its kind comes this near, in metres (before that the computed body stands in, out there nobody sees the difference); from FULL metres on with its full picture. Whatever has not come near is fetched one by one once the street has been quiet for a while: at the start everything else is waiting for the same line. */
export const NEAR = [90, 55], FULL = 20, QUIET = 90, PAUSE = 6;
const CLOSE = 45 * 45, any = () => true, lit = (M) => !!MODELS[M.name]?.lamp;
export function createFleet({ group, low, files = { loadModel, loadPicture, forget } }) {
  // for each level: room for one model, how far it reaches in metres seen through the usual lens, how many cars of all models at most
  const CAP = low ? [0, 4, 30, 160] : [5, 20, 70, 400], FAR = low ? [0, 9, 34] : [8, 24, 62], MOST = low ? [0, 2, 9] : [2, 6, 17], reach = FAR.slice(), used = [0, 0, 0, 0], more = [0, 0, 0] /* how many would come in if a level reached one step farther */, step1 = (i) => min(FAR[i] * EASE.reach, reach[i] * 1.01 + 0.02), models = new Map(), unseen = new THREE.MeshBasicMaterial({ visible: false });
  // The programs are built beside the page (gfx/warm.js), and what wears one that is not ready is left out of the picture. So somebody wears them all from the start: no car goes missing when the first of its kind comes round the corner.
  const some = numbers(Object.values(TABLE)[0], null, low), wardrobe = [['near'], ['glass'], ['far'], ['near', true], ['glass', true]].map(([what, doors]) => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['kit', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), n)); const o = new THREE.InstancedMesh(g, carPaint(what, some, { low, doors }), 1); o.setColorAt(0, new THREE.Color(1, 1, 1)); o.count = 0; o.visible = false; o.frustumCulled = false; o.userData.still = true; group.add(o); return o; });
  let renderer = null, busy = 0, idle = QUIET, frame = 0, lens = 1, ex = 0, ey = 0, ez = 0, dt = 0.016, time = 0;
  function build(M) { // a level a frame, so that nothing stops
    const { lods } = M.got, U = (M.U ||= Object.assign(numbers(M.I, null, low), { uCarPic: M.pic })), mats = (M.mats ||= { near: carPaint('near', U, { low }), glass: carPaint('glass', U, { low }), far: carPaint('far', U, { low }) }), i = M.rows.length;
    if (i < 4) { const r = CAP[i] ? new Row(CAP[i], lods[i], i < 2 ? [[mats.near, 'solid'], [mats.glass, 'glass', { still: true }]] : [[mats.far, null]]) : null; M.rows.push(r); if (r) for (const m of r.meshes) group.add(m); return; }
    M.sun = [new Row(low ? 12 : 40, hollow(lods[2], 0.022), [[unseen, 'solid', { cast: 7, still: true }]]), new Row(low ? 160 : 300, hollow(lods[3], 0.03), [[unseen, null, { cast: 6, still: true }]])]; for (const r of M.sun) for (const m of r.meshes) group.add(m); M.ready = true; M.got = null;
  }
  const slots = createSlots({ low, reach: NEAR[+low] ** 2, let: letGo }), far = { low: null, small: null, large: null }, plain = (M) => { const q = MODELS[M.name] || {}; return (q.odd ? 1 : 0) + (q.rare ? 2 : 0) + (q.cls === 'coupe' ? 1 : 0) - (q.lamp ? 0.5 : 0); }, stays = (M) => far[M.sort] === M, cab = (o) => (o.look >> 9) & 1;
  /** Gives back all a model has: its place, its rows, its pictures. Its cars take a likeness when they are seen next. */
  function letGo(M) { for (const r of M.rows) r?.dispose(); for (const r of M.sun || []) r.dispose(); M.pic.value?.dispose(); for (const k in M.mats) M.mats[k].dispose(); for (const f of ['.mdl', '.in.mdl']) files.forget?.(`walk/cars/${M.name}${f}`); M.gone = true; M.ready = M.slot = false; models.delete(M.name); }
  /** The one that is drawn for all of its sort far away: once chosen it stays, or half the avenue would change at once. */
  function faces() { for (const s in far) if (!far[s]?.ready) { far[s] = null; for (const M of models.values()) if (M.ready && M.sort === s && (!far[s] || plain(M) < plain(far[s]))) far[s] = M; } }
  function load() {
    if (busy > (low ? 0 : 1)) return; let best = null; for (const M of models.values()) if (M.slot && !M.ready && !M.asked && time > M.wait && (!best || M.near < best.near)) best = M; if (!best) return sharpen(); best.asked = true; busy++; idle = Math.max(idle, time + PAUSE); const f = `walk/cars/${best.name}`, small = low || best.near > FULL * FULL;
    Promise.all([files.loadModel(`${f}.mdl`, best.I.doors), files.loadPicture(renderer, `${f}${small ? '.s' : ''}.ktx2`, { srgb: false, aniso: low ? 2 : 8, whole: false })]).then(([m, t]) => { if (best.gone || live !== api) return t.dispose(); best.got = m; best.pic.value = t; best.full = !small; }, (e) => { console.warn('cars:', best.name, e?.message || e); best.asked = best.slot = false; best.wait = time + 60; }).finally(() => { busy--; });
  }
  /** The full picture for the nearest model that has only the small one: it takes its place without a step, as the coarse levels of both are the same. */
  function sharpen() {
    if (low) return; let best = null; for (const M of models.values()) if (M.ready && !M.full && time > M.wait && (M.near < FULL * FULL || M.room) && (!best || M.near < best.near)) best = M; if (!best) return; best.full = true; busy++;
    files.loadPicture(renderer, `walk/cars/${best.name}.ktx2`, { srgb: false, aniso: 8, whole: false }).then((t) => { if (best.gone || live !== api) return t.dispose(); const was = best.pic.value; best.pic.value = t; was?.dispose(); }, () => { best.full = false; best.wait = time + 60; }).finally(() => { busy--; });
  }
  const of = (name) => { let M = models.get(name); if (!M) { models.set(name, (M = { name, I: TABLE[name], near: 1e9, pull: 0, wait: 0, asked: false, got: null, pic: { value: null }, full: false, ready: false, rows: [], sun: null, sort: sortOf(name), slot: false, since: 0, last: -1e9, close: -1e9, leaves: false, gone: false })); } return M; };
  const api = {
    models, used, reach, low, slots,
    /** Can a car of this model be shown as what it is, now or in a moment? */
    open: (name) => slots.open(models.get(name)),
    /** A car nearby that is not in the picture: its model stays. */
    pass(o, d2) { if (d2 < CLOSE) { const M = models.get(o.as); if (M) M.close = time; } },
    /** Has the model of that name been fetched, so that it can be drawn? */
    ready: (name) => !!models.get(name)?.ready,
    /** What the car one sits in is drawn with: { I: its row in table.js, pic: { value } the picture, a finer one may take its place, lod: the model of the street, more: all that a driver sees of the inside, null while it is on its way (then the street's own has to do), done: nothing more will come }. null as long as there is nothing. */
    inside(name) {
      const M = models.get(name); if (!M?.ready) return null; let R = M.room; if (R) return R; R = M.room = { I: M.I, pic: M.pic, lod: (M.rows[0] || M.rows[1]).lod, more: null, done: false };
      files.loadModel(`walk/cars/${name}.in.mdl`, M.I.doors).then(({ lods }) => { R.more = lods[0]; /* the one car somebody sits in: in full on a phone too, the file is here anyway */ }, (e) => console.warn('cars:', name, e?.message || e)).finally(() => { R.done = true; }); return R;
    },
    /** Only the shadow of a car that somebody else draws. */
    shade(o) { const M = models.get(o.hero?.real || modelOf(o.t, o.no)); if (M?.ready) { M.last = M.close = time; M.pull += 1; /* the car one drives is never the one that has to go */ M.sun[0].put(o, 1, false); } }, get renderer() { return renderer; }, set renderer(r) { renderer = r; },
    /** Start of a frame: where the eye is and how long its lens. */
    begin(cam, step) { frame++; dt = step; time += step; const p = cam.position; ex = p.x; ey = p.y; ez = p.z; lens = cam.fov ? Math.tan((cam.fov * Math.PI) / 360) / 0.4663 : 1; used.fill(0); more.fill(0); for (const M of models.values()) { M.near = 1e9; M.pull = 0; } faces(); },
    /** Draws a car if its model is there. false: somebody else has to. */
    put(o, wink) {
      const name = o.model === undefined ? (o.model = modelOf(o.t, o.no)) : o.model; if (!name) return false; const own = of(name), dx = o.x - ex, dy = o.y - ey, dz = o.z + 0.8 - ez, d2 = dx * dx + dy * dy + dz * dz; if (d2 < own.near) own.near = d2; if (d2 < 8100) own.pull += 1 / (d2 + 400);
      // Which model it wears: its own if that is there. Else its nearest likeness, and it keeps that as long as one looks at it; only far away, where one model stands for all of its sort, it may change unseen.
      const d = sqrt(d2) * lens, on = o.seen === frame - 1; let M = o.as === undefined ? null : models.get(o.as); if (M && !M.ready) M = null; if (!M && on) { M = far[o.wore]; if (!M?.ready) M = null; else o.as = M.name; }
      if (M !== own && (!M || (own.ready && !own.leaves && (on ? o.lv === 3 && o.lf >= 1 && d > reach[2] && far[own.sort] && far[own.sort] === far[M.sort] : d2 > 900)))) { M = own.ready && !own.leaves ? own : own.slot && !own.ready && d < reach[2] ? null : slots.like(name, models.values(), cab(o) ? lit : any); o.as = M?.name; o.wore = M?.sort; }
      if (!M) return false; if (d2 < CLOSE) M.close = time; let L = d < reach[0] ? 0 : d < reach[1] ? 1 : d < reach[2] ? 2 : 3; if (on && L !== o.lv && (L > o.lv ? d < reach[o.lv] * 1.06 + 0.3 : d > reach[L] * 0.95 - 0.2)) L = o.lv;
      if (!on || low) { o.lv = L; o.lf = 1; } else if (o.lf < 1) o.lf = min(1, o.lf + dt / FADE); else if (L !== o.lv) { o.lw = o.lv; o.lv = L; o.lf = 0.04; } o.seen = frame; for (let k = 0; k < 3; k++) if (o.lv > k && d < step1(k) * 0.96) more[k]++;
      const Z = far[M.sort], F = Z && (!cab(o) || lit(Z)) ? Z : M; if (o.lv < 3 || o.lf < 1) M.last = time; let i = o.lv; while (i < 4 && !(i > 2 ? F : M).rows[i]?.put(o, o.lf, wink)) i++; if (i < 4) used[i]++; if (o.lf < 1) (o.lw > 2 ? F : M).rows[o.lw]?.put(o, -o.lf, wink); if (!(d2 < 900 && M.sun[0].put(o, 1, false)) && d2 < 22500) F.sun[1].put(o, 1, false); return true;
    },
    end() {
      slots.deal([...models.values()], time, time > idle, stays); if (renderer) load(); let one = true; for (const M of models.values()) { if (M.got && !M.ready && one) { build(M); one = false; } if (M.ready) { for (const r of M.rows) r?.flush(); for (const r of M.sun) r.flush(); } }
      for (let i = 0; i < 3; i++) if (used[i] > MOST[i] || reach[i] > FAR[i] * EASE.reach) reach[i] *= 0.97; else if (used[i] + more[i] <= MOST[i]) reach[i] = step1(i); // a jam brings more cars near than one can pay for: the levels draw closer. Farther again only if nobody comes in who would be one too many: else cars that stand still changed their level all the time, each time as two sets of dots
    },
    dispose() { if (live === api) live = null; for (const o of wardrobe) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); o.dispose(); } for (const M of [...models.values()]) letGo(M); unseen.dispose(); },
  };
  return (live = api);
}
