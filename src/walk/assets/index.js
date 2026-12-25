// Models and pictures made by the scripts under scripts/assets: fetched once, when they are first needed. Everything here can fail: then the caller keeps what it has.
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import * as THREE from 'three';
import { dataUrl } from '../../city/source.js';
import { createWork } from '../work.js';

/** path: below public/data/ */
export const address = (path) => dataUrl(new URL(`data/${path}`, document.baseURI).href);
export function geometryOf(l) {
  const g = new THREE.BufferGeometry(); for (const [k, { a, k: n, unit }] of Object.entries(l.at)) g.setAttribute(k, new THREE.BufferAttribute(a, n, unit)); g.setIndex(new THREE.BufferAttribute(l.index, 1));
  g.userData.parts = Object.fromEntries(l.parts.map(([p, i, n]) => [p, [i * 3, n * 3]])); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
let work = null, no = 0; const wait = new Map(), got = new Map(), pause = (ms) => new Promise((r) => setTimeout(r, ms));
const ask = (url) => new Promise((ok, bad) => { if (!work) { work = createWork(() => new Worker(new URL('./model.worker.js', import.meta.url), { type: 'module' })); work.onmessage = ({ data: { id, m, no: e } }) => { const w = wait.get(id); wait.delete(id); if (m) w?.[0](m); else w?.[1](new Error(e)); }; } wait.set(++no, [ok, bad]); work.postMessage({ id: no, url }); });
const again = async (f, n = 3) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= n - 1) throw e; await pause(1500 * 2.5 ** i); } };
/** → { info, lods: [BufferGeometry with userData.parts = { name: [first index, how many] }] }. The same promise for everybody who asks for it. */
export function loadModel(path) {
  if (!got.has(path)) got.set(path, again(() => ask(address(path))).then((m) => ({ info: m.info, lods: m.lods.map(geometryOf) }), (e) => { got.delete(path); throw e; })); return got.get(path);
}
let ktx = null;
/** A .ktx2 file as a texture (or an array of textures). srgb: colours, not numbers. */
export async function loadPicture(renderer, path, { srgb = true, repeat = false, aniso = 4 } = {}) {
  if (!ktx) { const m = new THREE.LoadingManager(); m.setURLModifier((u) => (/^(blob|data):|\?v=/.test(u) ? u : dataUrl(u))); ktx = new KTX2Loader(m).setTranscoderPath(new URL('data/walk/basis/', document.baseURI).href).setWorkerLimit(2).detectSupport(renderer); }
  const t = await again(async () => { const p = ktx.init(); try { await p; } catch (e) { if (ktx.transcoderPending === p) ktx.transcoderPending = null; throw e; } /* a decoder that did not arrive is asked for again */ return ktx.loadAsync(address(path)); }); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(aniso, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}
