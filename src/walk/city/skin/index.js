// The skin of the houses: carved stone, traces of water, soot and rust, repairs, tags, ivy and what stands in the windows, as one array of pictures (scripts/build_skin.py). Nothing of it shows until the file is there.
import * as THREE from 'three';
import { loadPicture } from '../../assets/index.js';
export { GLSL_SKIN, GLSL_TRIM, GLSL_WALLS, GLSL_ROOF } from './glsl.js';

/** Order of the pictures in the file. */
export const LAYER = { runs: 0, curtain: 1, ends: 2, patches: 3, flakes: 4, tags: 5, panels: 6, bands: 7, pieces: 8, cards: 9, ivy: 10 };
const LAYERS = 11, NONE = [[0, 0, 0, 128], [0, 0, 0, 0], [0, 0, 0, 0], [0, 128, 128, 0], [255, 0, 0, 0], [0, 0, 0, 0], [128, 128, 128, 255], [128, 128, 128, 255], [128, 128, 128, 255], [0, 0, 0, 0], [128, 128, 160, 0]];
const none = (() => { const t = new THREE.DataArrayTexture(new Uint8Array(NONE.flat()), 1, 1, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; })();
/** Valid from the first frame. uSkinK.x goes from 0 to 1 when the pictures are up, .y = 1 on low quality. */
export const SKIN = { uSkin: { value: none }, uSkinK: { value: new THREE.Vector2(0, 0) } };
let busy = null, wait = [], tex = null, frame = -1, last = 0, size = 0;
/** Bytes the pictures take on the graphics card. */
export const skinBytes = () => size;
export function loadSkin({ renderer, quality }) {
  const low = quality === 'low'; SKIN.uSkinK.value.y = low ? 1 : 0; if (!renderer?.getContext) return null;
  return (busy ||= loadPicture(renderer, `walk/skin.${low ? 'low' : 'high'}.ktx2`, { srgb: false, repeat: true }).then((p) => {
    if (p.image.depth !== LAYERS) throw new Error(`${p.image.depth} layers`); const m = p.mipmaps;
    size = m.reduce((a, q) => a + q.data.byteLength, 0); tex = new THREE.CompressedArrayTexture(m, m[0].width, m[0].height, LAYERS, p.format, p.type); tex.colorSpace = THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.anisotropy = Math.min(low ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
    wait = [...Array(LAYERS).keys()]; renderer.domElement?.addEventListener?.('webglcontextrestored', () => { wait = []; tex = null; busy = null; SKIN.uSkin.value = none; SKIN.uSkinK.value.x = 0; loadSkin({ renderer, quality }); }, { once: true }); return true;
  }).catch((e) => { console.info('The skin of the houses is missing, walls stay clean:', e?.message || e); return false; }));
}
/** Uploads one picture a frame, then lets all of them fade in. Called while something is being drawn, when the state of the graphics card is known. */
export function flushSkin(renderer) {
  const f = renderer.info.render.frame; if (f === frame) return; frame = f; const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), K = SKIN.uSkinK.value; last = now;
  if (wait.length) { tex.addLayerUpdate(wait.shift()); tex.needsUpdate = true; renderer.initTexture(tex); if (!wait.length) { SKIN.uSkin.value = tex; for (const m of tex.mipmaps) m.data = new Uint8Array(0); tex.source.dataReady = false; } } else if (tex && K.x < 1) K.x = Math.min(1, K.x + dt * 1.5);
}
