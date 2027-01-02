// Models and pictures made by the scripts under scripts/assets: fetched once, when they are first needed. Everything here can fail: then the caller keeps what it has.
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import * as THREE from 'three';
import { dataUrl } from '../../city/source.js';
import { createWork } from '../work.js'; import { pour } from './pour.js';

/** path: below public/data/ */
export const address = (path) => dataUrl(new URL(`data/${path}`, document.baseURI).href);
export function geometryOf(l) {
  const g = new THREE.BufferGeometry(); for (const [k, { a, k: n, unit }] of Object.entries(l.at)) g.setAttribute(k, new THREE.BufferAttribute(a, n, unit)); g.setIndex(new THREE.BufferAttribute(l.index, 1));
  g.userData.parts = Object.fromEntries(l.parts.map(([p, i, n]) => [p, [i * 3, n * 3]])); if (l.ball) { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...l.ball), l.ball[3]); g.boundingBox = new THREE.Box3(new THREE.Vector3(...l.box), new THREE.Vector3(...l.box.slice(3))); } else { g.computeBoundingSphere(); g.computeBoundingBox(); } return g;
}
let work = null, no = 0; const wait = new Map(), got = new Map(), pause = (ms) => new Promise((r) => setTimeout(r, ms));
const ask = (url, doors) => new Promise((ok, bad) => { if (!work) { work = createWork(() => new Worker(new URL('./model.worker.js', import.meta.url), { type: 'module' })); work.onmessage = ({ data: { id, m, no: e } }) => { const w = wait.get(id); wait.delete(id); if (m) w?.[0](m); else w?.[1](new Error(e)); }; } wait.set(++no, [ok, bad]); work.postMessage({ id: no, url, doors }); });
let open = 0; /** How many models and pictures are on their way just now. */ export const onTheWay = () => open;
const count = (p) => { open++; const end = () => { open--; }; p.then(end, end); return p; };
const again = async (f, n = 3) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= n - 1) throw e; await pause(1500 * 2.5 ** i); } };
/** → { info, lods: [BufferGeometry with userData.parts = { name: [first index, how many] }] }. The same promise for everybody who asks for it. doors: of a car, see hinge() in format.js. */
export function loadModel(path, doors) {
  if (!got.has(path)) got.set(path, count(again(() => ask(address(path), doors)).then((m) => ({ info: m.info, lods: m.lods.map(geometryOf) }), (e) => { got.delete(path); throw e; }))); return got.get(path);
}
/** Whoever has thrown a model away says so: else it would stay in memory for whoever asks next. */
export const forget = (path) => got.delete(path);
let ktx = null; const none = new Uint8Array(0);
/** Once the picture is on the card its copy in memory goes (70 MB in Times Square on a phone). Should the card ask for it again, because a phone slept and lost everything, it is fetched once more. */
export function lean(t, fetchAgain) {
  let busy = false; t.onUpdate = () => {
    if (t.source.dataReady) { for (const m of t.mipmaps) m.data = none; t.source.dataReady = false; return; }
    if (busy) return; busy = true; fetchAgain().then((f) => { t.mipmaps.forEach((m, i) => { m.data = f.mipmaps[i].data; }); t.source.dataReady = true; t.needsUpdate = true; }, () => {}).then(() => { busy = false; });
  }; return t;
}
/** A .ktx2 file as a texture (or an array of textures). srgb: colours, not numbers. */
/** The one decoder of .ktx2 files for the whole page: every other would fetch the same program again and start workers of its own. */
function decoder(renderer) {
  if (!ktx) { const m = new THREE.LoadingManager(); m.setURLModifier((u) => (/^(blob|data):|\?v=/.test(u) ? u : dataUrl(u))); ktx = new KTX2Loader(m).setTranscoderPath(new URL('data/walk/basis/', document.baseURI).href).setWorkerLimit(2).detectSupport(renderer); } return ktx;
}
/** For who opens the files himself: mat/index.js, posters.js. */
export const pictures = (renderer) => { const k = decoder(renderer); return { loadAsync: (url) => count(k.loadAsync(url)) }; };
export const loadPicture = (...a) => count(picture(...a));
async function picture(renderer, path, { srgb = true, repeat = false /* true, or 'x': only to the sides */, aniso = 4, whole = true /* false: it may go to the card a strip at a time before anybody gets it (pour.js); its bytes are gone then */ } = {}) {
  decoder(renderer);
  const fetchIt = () => again(async () => { const p = ktx.init(); try { await p; } catch (e) { if (ktx.transcoderPending === p) ktx.transcoderPending = null; throw e; } /* a decoder that did not arrive is asked for again */ return ktx.loadAsync(address(path)); }), t = lean(await fetchIt(), fetchIt); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = repeat === true ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(aniso, renderer.capabilities.getMaxAnisotropy()); if (!whole && await pour.add(t)) for (const m of t.mipmaps) m.data = none; else t.needsUpdate = true; return t;
}
