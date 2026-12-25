// Surface tiles for walls, roofs and ground: two arrays of 18 layers shared by every material. Grey until the files are there.
import * as THREE from 'three';
import raw from '../../../public/data/walk/tones.json';
import { dataUrl } from '../../city/source.js';
import { parseTones } from './tones.js';
import { PARTS, LAYERS, roomFor, place } from './parts.js';
import { PAGE } from '../ground/cells.js';
export { GLSL_MAT } from './glsl.js';

export const LAYER = { brick: 0, brickDark: 1, brickSmooth: 2, stone: 3, smooth: 4, granite: 5, concrete: 6, flag: 7, flagWorn: 8, asphalt: 9, asphaltOld: 10, felt: 11, gravel: 12, steel: 13, wood: 14, barkPlane: 15, bark: 16, grass: 17 };
export const TILE = [1.6256, 1.6256, 1.6256, 2, 2, 2, 2, 1.524, 1.524, 2, 2, 2, 2, 1, 1, 1, 1, 2];
const grey = (r, g, b, a, srgb, n = LAYERS, clear = n) => { const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) d.set([r, g, b, i < clear ? a : 0], i * 4); const t = new THREE.DataArrayTexture(d, 1, 1, n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const plainA = grey(188, 188, 188, 255, true), plainN = grey(128, 128, 204, 255, false), PAGES = Object.keys(PAGE).length, bareA = grey(188, 188, 188, 128, true, PAGES, PAGE.covers) /* no irons, no marks yet */, bareN = grey(128, 128, 216, 255, false, PAGES);
/** Valid from the first frame. uMatK.x goes 0 to 1 when the first part (brick, stone, flags, asphalt) is up, .y when the rest is; .z = 1 on low quality. */
export const MAT = { uMatA: { value: plainA }, uMatN: { value: plainN }, uMatK: { value: new THREE.Vector4(0, 0, 0, 0) }, uGndA: { value: bareA }, uGndN: { value: bareN } };
// uGndA, uGndN: what lies on the ground (../ground/cells.js), pictures of their own
export const TONES = parseTones(raw);

const wait = [], up = [0, 0], TRIES = 6, pause = (n) => 5000 * 1.7 ** n; let last = 0, busy = null, round = 0;
/** Fetches the tiles; never throws, the grey stays when they are missing, and they are asked for again some more times. Resolves true when the first part waits for its upload. */
export function loadMaterials(o, n = 0) { return (busy ||= load(o).catch((e) => { console.info('Surface tiles are missing, walls stay plain:', e?.message || e); busy = null; if (n < TRIES) setTimeout(() => loadMaterials(o, n + 1), pause(n)); return false; })); }
async function load({ renderer, base, quality }) {
  const mine = ++round;
  const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js'), q = quality === 'low' ? 'low' : 'high', mgr = new THREE.LoadingManager(); mgr.setURLModifier((u) => (/^(blob|data):/.test(u) ? u : dataUrl(u)));
  const ld = new KTX2Loader(mgr).setTranscoderPath(`${base}basis/`).setWorkerLimit(2).detectSupport(renderer), room = [null, null];
  const get = async (k, part) => { const t = await ld.loadAsync(`${base}mat/${k}${part}.${q}.ktx2`); return { format: t.format, type: t.type, mipmaps: t.mipmaps, layers: t.image.depth }; };
  const part = async (p) => {
    const t = await Promise.all(['a', 'n'].map((k) => get(k, p))); t.forEach((x, i) => { room[i] ||= roomFor(x); }); if (!t.every((x, i) => place(room[i], x, p))) throw new Error(`part ${p} does not fit`);
    wait.push({ p, i: 0, room, low: q === 'low' }, { p, i: 1, room, low: q === 'low' });
  };
  try { await part(0); } catch (e) { ld.dispose(); throw e; }
  // irons, marks, sprayed signs, leaves: without them the streets are only plainer
  const floor = async () => { for (const [k, slot] of [['a', MAT.uGndA], ['n', MAT.uGndN]]) { const t = await ld.loadAsync(`${base}mat/ground_${k}.${q}.ktx2`); if (mine !== round) return t.dispose(); t.colorSpace = k === 'a' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(q === 'low' ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; wait.push({ tex: t, slot }); } };
  try { await floor(); } catch (e) { console.info('Covers and road marks are missing:', e?.message || e); }
  const rest = (n) => part(1).then(() => ld.dispose(), (e) => { if (mine !== round) return ld.dispose(); console.info('Some surface tiles are missing:', e?.message || e); if (n < TRIES) return setTimeout(rest, pause(n), n + 1); wait.push({ room, end: true }); ld.dispose(); }); rest(0);
  // a lost context takes the pictures with it: fetch them again (the files come out of the cache)
  renderer.domElement.addEventListener('webglcontextrestored', () => { wait.length = 0; up.fill(0); MAT.uMatK.value.set(0, 0, 0, 0); MAT.uMatA.value = plainA; MAT.uMatN.value = plainN; MAT.uGndA.value = bareA; MAT.uGndN.value = bareN; busy = null; loadMaterials({ renderer, base, quality }); }, { once: true });
  return true;
}
/** Waiting uploads, one texture a frame; then the relief fades in. Called by the view once per frame after resetState(). */
export function flush(renderer) {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), K = MAT.uMatK.value; last = now; if (up[0] && K.x < 1) K.x = Math.min(1, K.x + dt * 2.5); if (up[1] && K.y < 1) K.y = Math.min(1, K.y + dt * 2.5);
  const w = wait.shift(); if (!w) return; if (w.end) { w.room.forEach(free); return; } if (w.tex) { renderer.initTexture(w.tex); w.slot.value = w.tex; free({ tex: w.tex, mipmaps: w.tex.mipmaps }); return; } const slot = w.i ? MAT.uMatN : MAT.uMatA, r = w.room[w.i]; K.z = w.low ? 1 : 0;
  let t = r.tex; if (!t) {
    t = r.tex = new THREE.CompressedArrayTexture(r.mipmaps, r.mipmaps[0].width, r.mipmaps[0].height, LAYERS, r.format, r.type); t.colorSpace = w.i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = Math.min(w.low ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  }
  for (const id of PARTS[w.p]) t.addLayerUpdate(id); t.needsUpdate = true; renderer.initTexture(t); slot.value = t; if (w.i) up[w.p] = 1;
  if (w.p) free(r);
}
// all that will come is on the card: give the memory back
function free(r) { if (!r?.tex) return; for (const m of r.mipmaps) m.data = new Uint8Array(0); r.tex.source.dataReady = false; }
