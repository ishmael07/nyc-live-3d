// The bodies that are there: which looks are fetched, how finely each person is drawn, and when a body may go again. What is near comes first, two files at a time and one picture for the graphics card per frame;
// whoever has no body yet, and everybody far away, is drawn by one call from the pack of far bodies.
import * as THREE from 'three';
import { loadBody, loadCrowd, loadWeave } from './body.js';

/** Levels: the material, which list of triangles, up to how many metres, how many of one look. After the last one everybody is a far body. */
export const LEVELS = { high: [['fine', 0, 7, 6], ['mid', 1, 14, 14], ['lean', 2, 30, 30]], low: [['mid', 0, 3.4, 3], ['mid', 1, 9, 8], ['lean', 2, 20, 16]] };
const RANK = { high: [3, 13], low: [1, 5] }; // in a crowd only the first few are drawn with everything, however many stand around you
const KEEP = 120, TWICE = 25, STAY = 1.2; // seconds: how long a body stays that nobody wears any more, how long the full pictures of somebody who was close; how long one has to stay close to be worth them: they weigh three times what the small ones do
const now = () => performance.now() / 1000;

/** looks: [{ file, cloth }] in the order of the numbers that people carry in p.look. moves, outfits: the textures all share. */
export function createStock({ low, group, moves, outfits, looks, invisible, load = loadBody, crowd = loadCrowd, weave = loadWeave }) {
  const LV = LEVELS[low ? 'low' : 'high'], FAR = LV.length, R = RANK[low ? 'low' : 'high'], MOST = low ? 130 : 360, files = new Map(), of = looks.map((l) => { let e = files.get(l.file); if (!e) files.set(l.file, (e = { file: l.file, cloth: l.cloth, st: 0, body: null, up: [], full: 0, seen: 0, near: -9, since: 0, want: 1e9, sets: LV.map(() => null), n: LV.map(() => 0), tries: 0, at: 0 })); return e; });
  const dyn = (o) => { o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.count = 0; o.visible = false; group.add(o); return o; };
  let far = null, busy = 0, renderer = null, started = false, packs = 0;
  // ---------------------------------------------------------------- far bodies: seen, and once more only for the sun, with everybody who is about
  async function pack() {
    packs++; const c = await crowd(renderer), m = c.material(moves, outfits), one = (n, mat, cast) => { const g = c.geometry(n), o = dyn(new THREE.InstancedMesh(g, mat, n)); o.customDepthMaterial = m.depth; o.castShadow = cast > 0; o.receiveShadow = true; o.userData.cast = cast; return { o, a: g.attributes.aAnim, b: g.attributes.aBody, n: 0, max: n }; };
    const row = looks.map((l) => c.rows[l.file] ?? -1), some = Object.values(c.rows)[0] ?? 0; far = { c, m, row: row.map((r) => (r < 0 ? some : r)), seen: one(MOST, m.mat, 0), sun: one(MOST, invisible, low ? 7 : 6), close: low ? null : one(60, invisible, 1) }; for (const q of [far.sun, far.close]) if (q) q.o.userData.still = true;
    far.m.depth.userData.bones = moves; // see skin.js
  }
  const add = (q, M, a, set, h, wide, row, fade) => { if (q.n >= q.max) return false; const i = q.n++; q.a.setXYZW(i, a, a, 0, set); q.b.setXYZW(i, h, wide, row, fade); q.o.setMatrixAt(i, M); return true; };
  const flush = (o, n, ...more) => { o.count = n; if (o.geometry.instanceCount !== undefined) o.geometry.instanceCount = n; o.visible = n > 0; if (!n) return; for (const a of [o.instanceMatrix, ...more]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }; // only what is in use goes out
  // ---------------------------------------------------------------- near bodies
  async function fetch(e) {
    e.st = 1; busy++; try { const b = await load(e.file, { small: true, cloth: e.cloth }); e.body = b; e.up.push(...b.rest, ...(await b.fetch(renderer, true))); e.st = 2; } catch (x) { e.body?.dispose(); e.body = null; e.st = 0; e.up.length = 0; e.tries++; e.at = now() + 4 * 2 ** Math.min(6, e.tries); if (e.tries < 2) console.warn(`people: ${e.file} is missing`, x?.message || x); } busy--;
  }
  async function sharpen(e) { e.full = 1; busy++; try { const t = await e.body.fetch(renderer, false); if (e.st === 3) { e.up.push(...t); e.full = 2; } } catch { e.full = 0; e.near = 0; e.soft = now() + 30; } busy--; }
  function set(e, q) {
    const [level, k, , cap] = LV[q], m = e.body.material(moves, outfits, level), o = dyn(new THREE.InstancedMesh(e.body.crowd(cap, k), m.mat, cap)); o.customDepthMaterial = m.depth; o.receiveShadow = true; o.castShadow = !low; o.userData.cast = low ? 0 : 1; if (!low) o.userData.shadowGeometry = e.body.crowd(1, 2); return (e.sets[q] = o); // near bodies throw their shadow into the finest map only, the far bodies serve for the others
  }
  function drop(e) { for (const o of e.sets) if (o) { o.removeFromParent(); o.userData.shadowGeometry?.dispose(); o.geometry.dispose(); o.dispose(); } e.sets.fill(null); e.n.fill(0); e.body?.dispose(); Object.assign(e, { body: null, st: 0, full: 0 }); e.up.length = 0; }
  const api = {
    FAR, LV, files, get far() { return !!far; }, get pack() { return far; }, get renderer() { return renderer; }, get ready() { let n = 0; for (const e of files.values()) if (e.st === 3) n++; return n; },
    /** Is the body of this look there? */ has: (look) => of[look].st === 3, /** How far away the next one of this look was in the last picture. */ near: (look) => of[look].want, /** Nothing is being fetched. */ get calm() { return busy === 0; },
    /** Somebody with this look is about, d metres from the eye. Far away the pack is enough. */
    want(look, d) { const e = of[look]; if (d < e.want && d < LV[FAR - 1][2] * 1.3) e.want = d; },
    begin() { for (const e of files.values()) { e.n.fill(0); e.want = 1e9; } if (far) far.seen.n = far.sun.n = 0; if (far?.close) far.close.n = 0; },
    /** How finely this person is drawn; whoever has a level keeps it a little longer, so that nobody flickers between two. rank: how many are closer. */
    level(p, dist, rank) { const e = of[p.look], was = p.q ?? -1; if (e.st !== 3) return FAR; let q = rank < R[0] + (was === 0 ? 1 : 0) ? 0 : rank < R[1] + (was === 1 ? 2 : 0) ? 1 : 2; while (q < FAR && (dist > LV[q][2] * (was >= 0 && was <= q ? 1.07 : 1) || e.n[q] >= LV[q][3])) q++; return q; },
    /** One person at one level. a, b, f: the rows of his pose and how far between them; fade: see skin.js; false: there was no room. */
    show(p, q, M, a, b, f, fade, hand = 0) {
      if (q >= FAR) return !!far && add(far.seen, M, f < 0.5 ? a : b, p.set, p.h, p.wide, far.row[p.look], fade); const e = of[p.look]; if (e.st !== 3 || e.n[q] >= LV[q][3]) return false;
      const o = e.sets[q] || set(e, q), i = e.n[q]++, g = o.geometry.attributes; g.aAnim.setXYZW(i, a, b, f, p.set); g.aBody.setXYZW(i, p.h, p.wide, hand, fade); o.setMatrixAt(i, M); return true;
    },
    /** His shadow in the sun. near: a body in the finest map does it already. */
    shade(p, M, a, near) { if (!far) return; add(far.sun, M, a, p.set, p.h, p.wide, far.row[p.look], 0); if (!near && far.close) add(far.close, M, a, p.set, p.h, p.wide, far.row[p.look], 0); },
    /** Somebody from the crowd in the distance who is nobody in particular: file number and outfit. */
    dot(M, a, look, outfit, h, fade) { return !!far && add(far.seen, M, a, outfit, h, 1, far.row[look], fade); },
    end(inside) {
      for (const e of files.values()) for (let q = 0; q < FAR; q++) { const o = e.sets[q]; if (o) flush(o, e.n[q], o.geometry.attributes.aAnim, o.geometry.attributes.aBody); }
      if (far) { flush(far.seen.o, far.seen.n, far.seen.a, far.seen.b); for (const q of [far.sun, far.close]) if (q) flush(q.o, inside ? 0 : q.n, q.a, q.b); }
    },
    /** Once a frame, with the renderer: sends one picture, asks for what is wanted most, lets go of what nobody wears. first: looks to have in stock even if nobody is about yet; sharp: from how many metres on the full pictures are worth it. */
    tick(r, first = [], sharp = 4.5) {
      renderer = r; if (!r) return; if (!started) { started = true; weave(r); } if (!packs) pack().catch((x) => { console.warn('people: the pack of far bodies is missing', x?.message || x); setTimeout(() => { packs = 0; }, 8000); }); const t = now();
      let e = null; for (const q of files.values()) if (q.up.length && (!e || q.want < e.want)) e = q; /* the nearest first: at a change of season twenty bodies come at once */ if (e) { r.initTexture(e.up.shift()); if (!e.up.length) { if (e.st === 2) { e.body.use(true); e.st = 3; e.seen = t; } else if (e.full === 2) { e.body.use(false); e.full = 3; } } }
      let best = null, bw = 1e9, sharpest = null, full = 0; for (const i of first) { const e = of[i]; if (e.want > 900) e.want = 900; }
      for (const e of files.values()) { if (e.want < 200) e.seen = t; if (e.want < sharp) { if (t - e.near > 0.6) e.since = t; e.near = t; } if (e.full) full++; if (e.st === 0 && e.want < bw && t > e.at) { bw = e.want; best = e; } if (e.st === 3 && !e.full && e.want < sharp && t - e.since > STAY && t > (e.soft || 0) && (!sharpest || e.want < sharpest.want)) sharpest = e; if (e.full === 3 && t - e.near > TWICE) { e.full = 0; e.body.use(true); e.body.drop(false); } if (e.st === 3 && e.want > 800 && !first.some((i) => of[i] === e) && t - e.seen > KEEP) drop(e); }
      if (busy < 2 && best) fetch(best); if (!low && busy < 2 && sharpest && full < 8 && !(best && bw < sharpest.want)) sharpen(sharpest);
    },
    dispose() { for (const e of files.values()) drop(e); },
  };
  return api;
}
