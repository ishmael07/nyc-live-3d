// Famous buildings with a model of their own. The table src/city/icons.json says which are drawn; the rest keep their old shape.
import * as THREE from 'three';
import table from '../../city/icons.json';
import { setCut } from '../gfx/cut.js';
import { Mason, material, carver, pages, surface, renumber } from './kit.js';
import { FILES } from './files.js';
import { createWork } from '../work.js';
import { year } from '../../year.js';
import { createElevated } from './elevated.js';
import { createBridges } from './bridges.js';
import { slice as cutWalls, press, sight } from './slice.js';

const REACH = 860, KERB = 0.15; // the old city is cut only 900 m around the player: beyond that its own shape stands in
/** Pits, flower beds and glass pavilions of the models ("closed" in the table: boxes in the frame of the model) are closed ground for the people of the crowd, like a house. */
export function fence(c, H, list = table.list) {
  const n = Math.round(Math.sqrt(c.solid.length)); let k = 0;
  for (const e of list) if (e.closed && Math.hypot(e.at[0] - c.ox - n * H / 2, e.at[1] - c.oy - n * H / 2) < 260) { const C = Math.cos(e.turn), S = Math.sin(e.turn); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = c.ox + (i + 0.5) * H - e.at[0], Y = c.oy + (j + 0.5) * H - e.at[1], x = X * C + Y * S, y = Y * C - X * S; for (const r of e.closed) if (x > r[0] - 0.6 && x < r[2] + 0.6 && y > r[1] - 0.6 && y < r[3] + 0.6) { c.solid[j * n + i] = 1; k++; break; } } }
  return k;
}
/** Entries that have a model, checked once. */
export const modelled = (list = table.list) => list.filter((e) => e.mode === 'model');
const box = (rings) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [o] of rings) for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]); c = Math.max(c, o[i]); b = Math.min(b, o[i + 1]); d = Math.max(d, o[i + 1]); } return [a, b, c, d]; };

export function createIcons({ quality, solids, streets, renderer = null, crew = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' ? () => createWork(() => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })) : null }) {
  const low = quality === 'low', group = new THREE.Group(), near = low ? 90 : 150, list = modelled().map((e) => ({ ...e, state: 'off', lod: -1, meshes: [null, null], tris: [0, 0] })), files = new Map(), lines = createElevated({ low }), spans = createBridges({ low }); let dead = false, seen = 0, slice = 5; carver.low = low; group.add(lines.group, spans.group); streets?.on?.add.push((c) => { if (c.solid) fence(c, streets.H); });
  const load = (f) => { if (!files.has(f)) { files.set(f, null); FILES[f]?.().then((m) => { if (!dead) files.set(f, m.MODELS); }).catch(() => setTimeout(() => files.delete(f), 12000)); } return files.get(f); };
  // ---- the worker builds; one model at a time, because each may draw something new on the common sheet
  let work = null, jobs = 0, asked = null, come = null; const helper = () => { if (!work && crew) { work = crew(); work.onmessage = ({ data }) => { if (asked?.id === data.id) come = data; }; } return work; };
  function ask(e, k) { asked = { id: ++jobs, e, k }; helper().postMessage({ id: jobs, file: e.file, bin: e.bin, near: k === 0, low, year: year.plain(), sheet: pages.state() }); }
  /** A model that has come: its numbers of surfaces become ours. */
  function take() {
    const { e, k } = asked, m = come; asked = come = null; if (dead) return; if (m.error) { console.warn(`${e.name}: built in the page (${m.error})`); (e.self ||= [])[k] = true; return; } if (m.when !== e.when || !pages.add(m.sheet, m.had)) return; // asked once more
    renumber(m.aS, new Map(m.specs.map(([id, { name, ...o }]) => [id, surface(name, o)]))); const g = new THREE.BufferGeometry(), at = (n, a, s, unit) => g.setAttribute(n, new THREE.BufferAttribute(a, s, unit)); at('position', m.pos, 3); at('normal', m.nor, 4, true); at('uv', m.uv, 2); at('aS', m.aS, 4); at('aB', m.aB, 2); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...m.sphere), m.sphere[3]); g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.box), new THREE.Vector3(...m.box.slice(3)));
    try { put(e, k, g, m.walls); } catch (q) { console.error(`${e.name}:`, q); (e.broken ||= [])[k] = true; }
  }
  /** Builds one level of one model: at most one per frame. Only where there is no worker, or where it could not. */
  function make(e, k) {
    const M = new Mason({ near: k === 0, low }), t = performance.now();
    if (k === 0 && !e.jobs) { // the near one: first learn what has to be carved, then carve for a few milliseconds a frame, then build all of it
      carver.jobs = e.jobs = []; try { e.model.build(M); } finally { carver.jobs = null; } e.keys = e.jobs.map((q) => q[0]); if (e.jobs.length) return;
    } else if (k === 0 && e.jobs.length) { while (e.jobs.length && performance.now() - t < slice) if (carver.step(e.jobs[0])) e.jobs.shift(); return; } else e.model.build(M);
    if (k === 0) { for (const q of e.keys) carver.done.delete(q); e.jobs = null; }
    put(e, k, M.done(), null);
  }
  function put(e, k, g, walls) {
    const m = new THREE.Mesh(g, material({ low })); m.position.set(e.model.at[0], e.model.at[1], KERB); m.rotation.z = e.model.at[2]; m.castShadow = m.receiveShadow = true; m.userData.cast = 0b1111; m.visible = false; m.name = `icon ${e.name} ${k ? 'far' : 'near'}`; if (e.model.more) for (const q of e.model.more({ low, near: !k, Mason })) m.add(q); const again = e.meshes[k]; if (again) { again.removeFromParent(); drop(again); m.visible = e.lod === k; } if (e.stale) e.stale[k] = false; group.add(m); e.meshes[k] = m; e.tris[k] = g.index.count / 3;
    if (k === 0 && (!e.solid || again)) { e.solid = walls || cutWalls(g.attributes.position.array, g.index.array, e.model.at); const S = e.solid.body.seg, B = (e.around = [1e9, 1e9, -1e9, -1e9]); for (let i = 0; i < S.length; i += 2) { B[0] = Math.min(B[0], S[i]); B[1] = Math.min(B[1], S[i + 1]); B[2] = Math.max(B[2], S[i]); B[3] = Math.max(B[3], S[i + 1]); } api.walls++; streets?.retidy(); }
  }
  const drop = (m) => m.traverse((q) => q.geometry?.dispose());
  const show = (e, k) => { e.meshes.forEach((m, i) => { if (m) m.visible = i === k; }); e.lod = k; };
  function off(e) { if (e.state !== 'on') return; e.state = 'off'; show(e, -1); setCut('icon:' + e.bin, null); }
  const inside = (R, x, y) => { let on = false; for (const q of R) for (let a = 0, n = q.length / 2, b = n - 1; a < n; b = a++) if (q[a * 2 + 1] > y !== q[b * 2 + 1] > y && x < ((q[b * 2] - q[a * 2]) * (y - q[a * 2 + 1])) / (q[b * 2 + 1] - q[a * 2 + 1]) + q[a * 2]) on = !on; return on; };
  const reach = (e, x, y, r) => e.solid && x > e.around[0] - r && y > e.around[1] - r && x < e.around[2] + r && y < e.around[3] + r;
  const api = {
    group, walls: 0,
    /** May the old walls round this point go? Not while they stand for a model that has none of its own yet. */
    own(x, y) { for (const e of list) if (e.state === 'on' && !e.solid && e.cut.some((r) => inside(r, x, y))) return false; return true; },
    /** Is every famous building within r metres there, with walls of its own? */
    known(x, y, r) { for (const e of list) { if (e.model?.none || e.solid || e.broken?.[0]) continue; if (e.box ? Math.hypot(Math.max(e.box[0] - x, 0, x - e.box[2]), Math.max(e.box[1] - y, 0, y - e.box[3])) < r : e.at && Math.hypot(e.at[0] - x, e.at[1] - y) < r + 160) return false; } return true; },
    /** Their walls near a place: lists of ax, ay, bx, by. */
    around(x, y, r, o = []) { o.length = 0; for (const e of list) if (reach(e, x, y, r)) o.push(e.solid); return spans.around(x, y, r, o); },
    /** Inside the outline of one of them? */
    has(x, y) { for (const e of list) if (e.box && x > e.box[0] && y > e.box[1] && x < e.box[2] && y < e.box[3] && e.model.rings.some((r) => inside(r, x, y))) return true; return false; },
    collide(p, r) { let hit = false; for (const e of list) if (reach(e, p[0], p[1], r) && press(e.solid.body, p, r)) hit = true; return spans.collide(p, r) || hit; },
    /** The paths of the great bridges lead up from the street: see bridges.js. */
    raise: spans.raise, get aloft() { return spans.aloft; }, spans,
    clear(ax, ay, bx, by) { let f = spans.clear(ax, ay, bx, by); for (const e of list) if (reach(e, ax, ay, 12)) f = Math.min(f, sight(e.solid.view, ax, ay, bx, by)); return f; },
    update(x, y) {
      const now = performance.now(); slice = Math.max(5, Math.min(60, (now - seen) * 0.3)); seen = now; // carving takes up to a third of a frame, so that a slow machine is not made to wait for ever
      lines.update(x, y); { const n = spans.walls; spans.update(x, y); if (spans.walls !== n) { api.walls++; streets?.retidy(); } } let made = false; if (renderer) pages.flush(renderer); if (come) { take(); made = true; } let next = null, first = 1e9; const wants = (e, k, d) => { if (!asked && d < first) { first = d; next = [e, k]; } }; for (const e of list) {
        if (!e.model) { const at = e.at; if (at && Math.hypot(at[0] - x, at[1] - y) > REACH + 400) continue; const L = load(e.file); if (!L) continue; e.model = L.find((m) => m.bin === e.bin); if (!e.model) { e.model = { none: true }; continue; } e.box = box(e.model.rings); }
        if (e.model.none) continue; const when = e.model.when; if (when !== e.when) { if (e.when !== undefined) e.stale = e.meshes.map(Boolean); e.when = when; } /* what changes with the season (the tree at Rockefeller Center) is built anew when another day is chosen; the old one stays until then */ const [a, b, c, d] = e.box, dist = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d)), far = Math.max(Math.abs(x - (a + c) / 2) + (c - a) / 2, Math.abs(y - (b + d) / 2) + (d - b) / 2);
        if (far > REACH + (e.state === 'on' ? 25 : 0)) { off(e); if (far > REACH + 500) for (let k = 0; k < 2; k++) if (e.meshes[k]) { e.meshes[k].removeFromParent(); drop(e.meshes[k]); e.meshes[k] = null; if (!k) e.solid = null; } continue; } // its walls go with the near model, not before: who comes back meanwhile finds both
        const want = dist < near * (e.lod === 0 ? 1.12 : 1) ? 0 : 1; if ((!e.meshes[want] || e.stale?.[want]) && !e.broken?.[want] && helper() && !e.self?.[want]) wants(e, want, dist + (e.lod < 0 ? 0 : 200)); else if ((!e.meshes[want] || e.stale?.[want]) && !made && !e.broken?.[want]) { try { make(e, want); } catch (q) { console.error(`${e.name}:`, q); (e.broken ||= [])[want] = true; } made = true; } if (want && !e.meshes[0] && dist < near + 110 && work && !e.self?.[0] && !e.broken?.[0]) wants(e, 0, dist + 400); /* the near one before he is there */ const k = e.meshes[want] ? want : e.meshes[1 - want] ? 1 - want : -1; if (k < 0) continue;
        if (e.state !== 'on') { e.state = 'on'; const rec = solids?.icons?.get(e.bin)?.rings, own = [...e.model.rings, ...(e.model.fold || [])].map((r) => r.map((o) => Float32Array.from(o))); e.cut = rec ? [...own, rec] : own; setCut('icon:' + e.bin, e.cut); /* `fold`: parts of the old shape that lie beside the true outline. A record holds the rings of one building, the mask wants a list of buildings */ } if (k !== e.lod) show(e, k);
      } if (next) ask(...next);
    },
    /** Points of interest for lamps and tests: models on screen now. */
    get on() { return list.filter((e) => e.state === 'on').map((e) => ({ bin: e.bin, name: e.name, lod: e.lod, tris: e.tris[e.lod] })); },
    stats() { const L = list.filter((e) => e.state === 'on'); const el = lines.stats(); return { models: L.length, triangles: L.reduce((s, e) => s + (e.tris[e.lod] || 0), 0), elevated: el.triangles, pieces: el.pieces, bridges: spans.stats() }; },
    dispose() { dead = true; work?.terminate(); for (const e of list) { off(e); for (const m of e.meshes) if (m) drop(m); e.meshes = [null, null]; } lines.dispose(); spans.dispose(); group.clear(); },
  };
  return api;
}
