// Large pictures go to the graphics card a strip at a time: a sheet of 44 MB in one go stops the picture for as long as the bus needs to carry it.
// Only for compressed pictures whose files bring their own smaller sizes. While nobody walks no pictures are drawn that a strip could go with: then three.js sends them whole, as it always did.
import * as THREE from 'three';
const { min, max, ceil } = Math, LARGE = 1.2e6, STRIP = 0.75e6; // bytes: what is worth cutting up, and the size of a piece
const CUTS = new Set([THREE.RGBA_BPTC_Format, THREE.RGBA_ASTC_4x4_Format, THREE.RGB_S3TC_DXT1_Format, THREE.RGBA_S3TC_DXT1_Format, THREE.RGBA_S3TC_DXT3_Format, THREE.RGBA_S3TC_DXT5_Format, THREE.RGB_ETC2_Format, THREE.RGBA_ETC2_EAC_Format]); // blocks of four by four points that may be replaced row by row (PVRTC may not)
/** The pieces of a picture: [level, layer, first row of points, how many rows, where its bytes begin, how many]. */
export function strips(t, most = STRIP) {
  const deep = t.isCompressedArrayTexture ? t.image.depth : 1, out = []; t.mipmaps.forEach((m, i) => { const rows = ceil(m.height / 4), row = m.data.byteLength / deep / rows, n = max(1, Math.floor(most / row)); for (let l = 0; l < deep; l++) for (let r = 0; r < rows; r += n) { const k = min(n, rows - r); out.push([i, l, r * 4, min(m.height, (r + k) * 4) - r * 4, (l * rows + r) * row, k * row]); } }); return out;
}
export const sizeOf = (t) => (t.mipmaps || []).reduce((a, m) => a + (m.data?.byteLength || 0), 0);
export function createPour({ now = () => performance.now(), later = (f, ms) => setTimeout(f, ms), calm = 2e6, rush = 12e6 } = {}) {
  const list = []; let last = -1e9, began = 0, utils = null, timer = false;
  const end = (q, ok) => { const i = list.indexOf(q); if (i >= 0) list.splice(i, 1); if (!ok) { q.t.source.dataReady = true; if (q.on) q.t.needsUpdate = true; } q.done(ok); };
  const watch = () => { timer = false; if (!list.length) return; if (now() - last > 600) { for (const q of [...list]) end(q, false); return; } timer = true; later(watch, 300); };
  return {
    get waiting() { return list.length; },
    /** → true when all of it lies on the card, false when three.js has to send it whole. The texture must have all its settings and not have been used yet. */
    add(t) { if (now() - last > 400 || !t.isCompressedTexture || !CUTS.has(t.format) || sizeOf(t) < LARGE) return Promise.resolve(false); return new Promise((done) => { list.push({ t, done, on: false, cuts: null, k: 0 }); if (!timer) { timer = true; later(watch, 300); } }); },
    /** Once in every picture, after resetState(). */
    step(r) {
      const t0 = now(); if (t0 - last > 1000) began = t0; last = t0; if (!list.length) return 0; const gl = r.getContext(); if (gl.isContextLost()) { for (const q of [...list]) end(q, false); return 0; } let left = t0 - began < 5000 ? rush : calm, sent = 0; // the first seconds nobody sees anything yet
      while (left > 0 && list.length) {
        const q = list[0], t = q.t, flat = !t.isCompressedArrayTexture, kind = flat ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY; if (!q.on) { q.on = true; q.cuts = strips(t); const f = t.onUpdate; t.onUpdate = null; t.source.dataReady = false; t.needsUpdate = true; r.initTexture(t); t.onUpdate = f; } // only its place on the card
        const tex = r.properties.get(t).__webglTexture; if (!tex) { end(q, false); continue; } utils ||= new THREE.WebGLUtils(gl, r.extensions); const format = utils.convert(t.format, t.colorSpace); r.state.bindTexture(kind, tex, gl.TEXTURE0);
        for (; q.k < q.cuts.length && left > 0; q.k++) { const [i, l, y, h, at, n] = q.cuts[q.k], m = t.mipmaps[i], d = new Uint8Array(m.data.buffer, m.data.byteOffset + at, n); if (flat) gl.compressedTexSubImage2D(kind, i, 0, y, m.width, h, format, d); else gl.compressedTexSubImage3D(kind, i, 0, y, l, m.width, h, 1, format, d); left -= n; sent += n; }
        r.state.unbindTexture(); if (q.k >= q.cuts.length) end(q, true);
      } return sent;
    },
  };
}
export const pour = createPour();
