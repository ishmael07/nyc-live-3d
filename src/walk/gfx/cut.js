// Which buildings the new, detailed layer draws: the old city folds these away. A mask of the ground around the player.
// Where the new layer has a whole square of ground, low things of the old city that no official record knows (blank kiosks and roofs) go too, except houses that are kept on purpose.
// The mask: 255 = drawn by the new layer, 110 = a square of the new layer, 0 = untouched. It repeats every 2,048 m. Every part of the old city asks at one point inside its own outline, and only within `reach` of the player, so the repeat never hits a distant tower.
import * as THREE from 'three';
import { inner } from '../../city/mesh.js';

const one = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); one.needsUpdate = true;
export const CUT = { uCut: { value: one }, uCutK: { value: new THREE.Vector4(1 / 2048, 900, 0, 0) }, uCutP: { value: new THREE.Vector2() } };
export const RINGS = new Map();
/** Counts up whenever the mask changes: whoever keeps a list of folded parts, or a shadow map, makes it again. */
export let cutVersion = 0;
let N = 2048, cell = 1, count = null, area = null, safe = null, data = null, tex = null, up = false; const cells = new Map(), dirty = [];

/** cell: 1 m on high (4 MB), 2 m on low (1 MB). */
export function initCut({ cell: c = 1 } = {}) {
  if (tex && c === cell) return; cell = c; N = Math.round(2048 / c); count = new Uint8Array(N * N); area = new Uint8Array(N * N); safe = new Uint8Array(N * N); data = new Uint8Array(N * N); tex?.dispose(); up = false; cells.clear(); dirty.length = 0;
  tex = new THREE.DataTexture(data, N, N, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.generateMipmaps = false; tex.unpackAlignment = 1; tex.needsUpdate = true;
  CUT.uCut.value = tex; CUT.uCutK.value.x = 1 / (N * cell); for (const [k, r] of RINGS) paint(k, ...r);
}
const wrap = (i) => ((i % N) + N) % N;
function touched(i0, j0, i1, j1) { // cells of the endless grid -> one to four rectangles of the picture
  if (i1 < i0) return; const W = Math.min(N, i1 - i0 + 1), H = Math.min(N, j1 - j0 + 1), a = wrap(i0), b = wrap(j0);
  for (const [x, w] of a + W > N ? [[a, N - a], [0, a + W - N]] : [[a, W]]) for (const [y, h] of b + H > N ? [[b, N - b], [0, b + H - N]] : [[b, H]]) dirty.push([x, y, w, h]);
  if (dirty.length > 24) { let x0 = N, y0 = N, x1 = 0, y1 = 0; for (const [x, y, w, h] of dirty) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); } dirty.length = 0; dirty.push([x0, y0, x1 - x0, y1 - y0]); }
}
// a cell counts when its middle or one of its four quarter points lies in the outline; the cell of the inner point always does (slivers)
const tone = (k) => { data[k] = count[k] ? 255 : area[k] && !safe[k] ? 110 : 0; };
function paint(key, rings, square = null, keep = []) {
  const out = [], kept = [], field = []; let I0 = 1e9, J0 = 1e9, I1 = -1e9, J1 = -1e9; const mine = new Set();
  const see = (i, j) => { I0 = Math.min(I0, i); I1 = Math.max(I1, i); J0 = Math.min(J0, j); J1 = Math.max(J1, j); };
  if (square) { const [x0, y0, x1, y1] = square.map((v) => Math.round(v / cell)); for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = wrap(j) * N + wrap(i); field.push(k); area[k]++; tone(k); } see(x0, y0); see(x1 - 1, y1 - 1); }
  for (const [R, mark, list] of [...keep.map((r) => [r, safe, kept]), ...rings.map((r) => [r, count, out])]) {
    mine.clear(); let y0 = 1e9, y1 = -1e9; for (let i = 1; i < R[0].length; i += 2) { y0 = Math.min(y0, R[0][i]); y1 = Math.max(y1, R[0][i]); }
    const hit = (i, j) => { const k = wrap(j) * N + wrap(i); if (mine.has(k)) return; mine.add(k); if (mark[k] === 255) return; list.push(k); mark[k]++; tone(k); see(i, j); };
    for (let j = Math.floor(y0 / cell); j * cell <= y1; j++) for (const [v, us] of [[0.25, [0.25, 0.75]], [0.5, [0.5]], [0.75, [0.25, 0.75]]]) {
      const y = (j + v) * cell, X = []; for (const r of R) for (let i = 0, n = r.length / 2, q = n - 1; i < n; q = i++) if (r[i * 2 + 1] > y !== r[q * 2 + 1] > y) X.push(((r[q * 2] - r[i * 2]) * (y - r[i * 2 + 1])) / (r[q * 2 + 1] - r[i * 2 + 1]) + r[i * 2]);
      X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (const u of us) for (let c = Math.ceil(X[i] / cell - u); (c + u) * cell < X[i + 1]; c++) hit(c, j);
    }
    const p = inner(R); hit(Math.floor(p[0] / cell), Math.floor(p[1] / cell));
  }
  cells.set(key, { lists: [[count, Uint32Array.from(out)], [safe, Uint32Array.from(kept)], [area, Uint32Array.from(field)]], box: [I0, J0, I1, J1] }); touched(I0, J0, I1, J1);
}
function rub(key) { const c = cells.get(key); if (!c) return; cells.delete(key); for (const [mark, l] of c.lists) for (const k of l) { if (mark[k]) mark[k]--; tone(k); } touched(...c.box); }
/** rings: [[outer, hole, ...], ...] in world metres (flat x, y lists) for the buildings drawn by `key` from this frame on; null gives them back.
 *  square: [x0, y0, x1, y1] of ground that `key` knows completely; keep: outlines in it that the old city goes on drawing. */
export function setCut(key, rings, square = null, keep = []) {
  if (!tex) initCut(); if (!rings && !RINGS.has(key)) return; rub(key); cutVersion++;
  if (rings) { RINGS.set(key, [rings, square, keep]); paint(key, rings, square, keep); } else RINGS.delete(key);
}
/** Leaving walk mode: the whole old city stands again. The key list stays, so that coming back needs no new `setCut`. */
export function clearCut() { if (CUT.uCutK.value.z) cutVersion++; CUT.uCutK.value.z = 0; }
/** Once per walk frame, after resetState(). Uploads only what changed. */
export function flushCut(renderer) {
  if (!tex) return; if (!CUT.uCutK.value.z) { CUT.uCutK.value.z = 1; cutVersion++; } if (!up) { up = true; dirty.length = 0; renderer.initTexture(tex); return; } if (!dirty.length) return;
  const gl = renderer.getContext(), t = renderer.properties.get(tex).__webglTexture; if (!t) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, N); // three's own state is put back by resetState below
  for (const [x, y, w, h] of dirty) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, data); }
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); dirty.length = 0; renderer.resetState();
}
/** The same answer as cutAt() in the shader, for lists made on the processor and for tests. */
export function folded(x, y) { const K = CUT.uCutK.value, p = CUT.uCutP.value; return !!data && K.z > 0.5 && Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= K.y && data[wrap(Math.floor(y / cell)) * N + wrap(Math.floor(x / cell))] > 200; }
/** True where a low thing of the old city is folded away without anything new in its place. */
export function lost(x, y) { const K = CUT.uCutK.value; return !!data && K.z > 0.5 && data[wrap(Math.floor(y / cell)) * N + wrap(Math.floor(x / cell))] === 110; }
export const GLSL_CUT = /* glsl */ `uniform highp sampler2D uCut; uniform vec4 uCutK; uniform vec2 uCutP;
float cutAt(vec2 w){ vec2 d=abs(w-uCutP); if(uCutK.z<.5||max(d.x,d.y)>uCutK.y) return 0.; return texture2D(uCut,w*uCutK.x).r; }
`;
