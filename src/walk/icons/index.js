// Famous buildings with a model of their own. The table src/city/icons.json says which are drawn; the rest keep their old shape.
import * as THREE from 'three';
import table from '../../city/icons.json';
import { setCut } from '../gfx/cut.js';
import { Mason, material, carver } from './kit.js';
import { createElevated } from './elevated.js';

const FILES = { midtown: () => import('./midtown.js'), downtown: () => import('./downtown.js'), village: () => import('./village.js'), museums: () => import('./museums.js') };
const REACH = 860, KERB = 0.15; // the old city is cut only 900 m around the player: beyond that its own shape stands in
/** Entries that have a model, checked once. */
export const modelled = (list = table.list) => list.filter((e) => e.mode === 'model');
const box = (rings) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [o] of rings) for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]); c = Math.max(c, o[i]); b = Math.min(b, o[i + 1]); d = Math.max(d, o[i + 1]); } return [a, b, c, d]; };

export function createIcons({ quality, solids, streets }) {
  const low = quality === 'low', group = new THREE.Group(), near = low ? 90 : 150, list = modelled().map((e) => ({ ...e, state: 'off', lod: -1, meshes: [null, null], tris: [0, 0] })), files = new Map(), lines = createElevated({ low }); let dead = false, seen = 0, slice = 5; carver.low = low; void streets; group.add(lines.group);
  const load = (f) => { if (!files.has(f)) { files.set(f, null); FILES[f]?.().then((m) => { if (!dead) files.set(f, m.MODELS); }).catch(() => files.delete(f)); } return files.get(f); };
  /** Builds one level of one model: at most one per frame. */
  function make(e, k) {
    const M = new Mason({ near: k === 0, low }), t = performance.now();
    if (k === 0 && !e.jobs) { // the near one: first learn what has to be carved, then carve for a few milliseconds a frame, then build all of it
      carver.jobs = e.jobs = []; try { e.model.build(M); } finally { carver.jobs = null; } e.keys = e.jobs.map((q) => q[0]); if (e.jobs.length) return;
    } else if (k === 0 && e.jobs.length) { while (e.jobs.length && performance.now() - t < slice) if (carver.step(e.jobs[0])) e.jobs.shift(); return; } else e.model.build(M);
    if (k === 0) { for (const q of e.keys) carver.done.delete(q); e.jobs = null; }
    const g = M.done(), m = new THREE.Mesh(g, material({ low })); m.position.set(e.model.at[0], e.model.at[1], KERB); m.rotation.z = e.model.at[2]; m.castShadow = m.receiveShadow = true; m.userData.cast = 0b1111; m.visible = false; m.name = `icon ${e.name} ${k ? 'far' : 'near'}`; group.add(m); e.meshes[k] = m; e.tris[k] = g.index.count / 3;
  }
  const show = (e, k) => { e.meshes.forEach((m, i) => { if (m) m.visible = i === k; }); e.lod = k; };
  function off(e) { if (e.state !== 'on') return; e.state = 'off'; show(e, -1); setCut('icon:' + e.bin, null); }
  return {
    group,
    update(x, y) {
      const now = performance.now(); slice = Math.max(5, Math.min(60, (now - seen) * 0.3)); seen = now; // carving takes up to a third of a frame, so that a slow machine is not made to wait for ever
      lines.update(x, y); let made = false; for (const e of list) {
        if (!e.model) { const at = e.at; if (at && Math.hypot(at[0] - x, at[1] - y) > REACH + 400) continue; const L = load(e.file); if (!L) continue; e.model = L.find((m) => m.bin === e.bin); if (!e.model) { e.model = { none: true }; continue; } e.box = box(e.model.rings); }
        if (e.model.none) continue; const [a, b, c, d] = e.box, dist = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d)), far = Math.max(Math.abs(x - (a + c) / 2) + (c - a) / 2, Math.abs(y - (b + d) / 2) + (d - b) / 2);
        if (far > REACH + (e.state === 'on' ? 25 : 0)) { off(e); if (far > REACH + 500) for (let k = 0; k < 2; k++) if (e.meshes[k]) { e.meshes[k].removeFromParent(); e.meshes[k].geometry.dispose(); e.meshes[k] = null; } continue; }
        const want = dist < near * (e.lod === 0 ? 1.12 : 1) ? 0 : 1; if (!e.meshes[want] && !made && !e.broken?.[want]) { try { make(e, want); } catch (q) { console.error(`${e.name}:`, q); (e.broken ||= [])[want] = true; } made = true; } const k = e.meshes[want] ? want : e.meshes[1 - want] ? 1 - want : -1; if (k < 0) continue;
        if (e.state !== 'on') { e.state = 'on'; const rec = solids?.icons?.get(e.bin)?.rings, own = [...e.model.rings, ...(e.model.fold || [])].map((r) => r.map((o) => Float32Array.from(o))); setCut('icon:' + e.bin, rec ? [...own, rec] : own); /* `fold`: parts of the old shape that lie beside the true outline. A record holds the rings of one building, the mask wants a list of buildings */ } if (k !== e.lod) show(e, k);
      }
    },
    /** Points of interest for lamps and tests: models on screen now. */
    get on() { return list.filter((e) => e.state === 'on').map((e) => ({ bin: e.bin, name: e.name, lod: e.lod, tris: e.tris[e.lod] })); },
    stats() { const L = list.filter((e) => e.state === 'on'); const el = lines.stats(); return { models: L.length, triangles: L.reduce((s, e) => s + (e.tris[e.lod] || 0), 0), elevated: el.triangles, pieces: el.pieces }; },
    dispose() { dead = true; for (const e of list) { off(e); for (const m of e.meshes) m?.geometry.dispose(); e.meshes = [null, null]; } lines.dispose(); group.clear(); },
  };
}
