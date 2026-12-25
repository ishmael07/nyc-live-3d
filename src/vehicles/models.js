// Model meshes from the worker (or, where workers are not available, built here).
import * as THREE from 'three';

let worker, seq = 0, busy = 0; const waiting = new Map(), queue = [[], []]; // plain models go before close-up ones
function local(q) { return import('./geo-worker.js').then((m) => m.buildModel(q.kind, q.id, q.part, q.lite)); }
function start() {
  try {
    worker = new Worker(new URL('./geo-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { busy--; send(); const w = waiting.get(data.n); waiting.delete(data.n); if (data.error) { console.warn('vehicle model', data.error); w?.no(new Error(data.error)); } else w?.ok(data); };
    worker.onerror = (e) => { e.preventDefault?.(); worker = null; for (const w of waiting.values()) local(w.q).then(w.ok, w.no); waiting.clear(); queue[0].length = queue[1].length = 0; }; // could not start: build here
  } catch { worker = null; }
}
function send() { while (worker && busy < 2) { const q = queue[0].shift() ?? queue[1].shift(); if (!q) return; busy++; worker.postMessage(q); } }
/** kind 'car' | 'bus' | 'heroCar' | 'heroBus' ; part 'cab' | 'mid' | 'front' | 'rear' ; lite: fewer triangles (buses) -> Promise<{ raw, info, tris }> */
export function requestModel(kind, id, part, lite = false) {
  if (worker === undefined) start(); const q = { n: ++seq, kind, id, part, lite };
  if (!worker) return local(q);
  return new Promise((ok, no) => { waiting.set(q.n, { ok, no, q }); queue[/^hero/.test(kind) ? 1 : 0].push(q); send(); });
}
const SIZE = { position: 3, normal: 3, aCol: 4, aUv: 4, aX: 4 };
export function toGeometry(raw) {
  const g = new THREE.InstancedBufferGeometry();
  for (const k in raw) if (k !== 'index') g.setAttribute(k, new THREE.BufferAttribute(raw[k], SIZE[k], k === 'normal' || k === 'aCol'));
  g.setIndex(new THREE.BufferAttribute(raw.index, 1)); return g;
}
