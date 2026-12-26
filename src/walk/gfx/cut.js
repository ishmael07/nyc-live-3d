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
  if (dirty.length > 24) squares();
}
// Many places at once: the squares of the picture they lie in, side by side ones together. One frame round all of them would be the whole picture (4 MB) as soon as two lie on both sides of its edge.
const SQ = 16, sq = new Uint8Array(SQ * SQ);
function squares() {
  const S = N / SQ; for (const [x, y, w, h] of dirty) for (let j = Math.floor(y / S); j * S < y + h; j++) for (let i = Math.floor(x / S); i * S < x + w; i++) sq[j * SQ + i] = 1; dirty.length = 0; rects.length = 0;
  for (let j = 0; j < SQ; j++) for (let i = 0; i < SQ; i++) if (sq[j * SQ + i]) { let e = i; while (e < SQ && sq[j * SQ + e]) sq[j * SQ + e++] = 0; rects.push([i * S, j * S, (e - i) * S, S]); i = e; } for (const r of rects) dirty.push(r);
}
const rects = [];
// a cell counts when its middle or one of its four quarter points lies in the outline; the cell of the inner point always does (slivers)
const tone = (k) => { data[k] = count[k] ? 255 : area[k] && !safe[k] ? 110 : 0; };
// Lists that are used again for every piece: thousands of cells in arrays that grow cost ten times as much, in the middle of a walk.
let list = new Uint32Array(1 << 15), mine = new Uint8Array(1 << 14), cross = new Float64Array(64);
function paint(key, rings, square = null, keep = []) {
  let I0 = 1e9, J0 = 1e9, I1 = -1e9, J1 = -1e9, n = 0; const push = (k) => { if (n === list.length) { const l = new Uint32Array(n * 2); l.set(list); list = l; } list[n++] = k; }, take = () => { const l = list.slice(0, n); n = 0; return l; };
  if (square) { const x0 = Math.round(square[0] / cell), y0 = Math.round(square[1] / cell), x1 = Math.round(square[2] / cell), y1 = Math.round(square[3] / cell); for (let j = y0; j < y1; j++) { const r = wrap(j) * N; for (let i = x0; i < x1; i++) { const k = r + wrap(i); push(k); area[k]++; tone(k); } } I0 = x0; J0 = y0; I1 = x1 - 1; J1 = y1 - 1; }
  const field = take(), lay = (R, mark) => {
    const o = R[0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < o.length; i += 2) { x0 = Math.min(x0, o[i]); x1 = Math.max(x1, o[i]); y0 = Math.min(y0, o[i + 1]); y1 = Math.max(y1, o[i + 1]); }
    const p = inner(R), pi = Math.floor(p[0] / cell), pj = Math.floor(p[1] / cell), a0 = Math.min(pi, Math.floor(x0 / cell) - 1), b0 = Math.min(pj, Math.floor(y0 / cell)), W = Math.max(pi, Math.floor(x1 / cell) + 1) - a0 + 1, H = Math.max(pj, Math.floor(y1 / cell)) - b0 + 1; if (mine.length < W * H) mine = new Uint8Array(W * H * 2); else mine.fill(0, 0, W * H);
    const hit = (i, j) => { const q = (j - b0) * W + i - a0; if (mine[q]) return; mine[q] = 1; const k = wrap(j) * N + wrap(i); if (mark[k] === 255) return; push(k); mark[k]++; tone(k); if (i < I0) I0 = i; if (i > I1) I1 = i; if (j < J0) J0 = j; if (j > J1) J1 = j; };
    for (let j = Math.floor(y0 / cell); j * cell <= y1; j++) for (let v = 1; v < 4; v++) {
      const y = (j + v / 4) * cell; let m = 0; for (const r of R) for (let i = 0, c = r.length / 2, q = c - 1; i < c; q = i++) if (r[i * 2 + 1] > y !== r[q * 2 + 1] > y) { if (m === cross.length) { const l = new Float64Array(m * 2); l.set(cross); cross = l; } const x = ((r[q * 2] - r[i * 2]) * (y - r[i * 2 + 1])) / (r[q * 2 + 1] - r[i * 2 + 1]) + r[i * 2]; let z = m++; while (z > 0 && cross[z - 1] > x) { cross[z] = cross[z - 1]; z--; } cross[z] = x; }
      for (let i = 0; i + 1 < m; i += 2) for (let u = v === 2 ? 0.5 : 0.25; u < 0.8; u += 0.5) for (let c = Math.ceil(cross[i] / cell - u); (c + u) * cell < cross[i + 1]; c++) hit(c, j);
    }
    hit(pi, pj);
  };
  for (const r of keep) lay(r, safe); const kept = take(); for (const r of rings) lay(r, count);
  cells.set(key, { lists: [[count, take()], [safe, kept], [area, field]], box: [I0, J0, I1, J1] }); touched(I0, J0, I1, J1);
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
  if (!tex) return; if (!CUT.uCutK.value.z) { CUT.uCutK.value.z = 1; cutVersion++; } if (!up) { up = true; dirty.length = 0; tex.needsUpdate = true; /* the map has drawn with the empty mask before the first frame on foot: without this the card keeps that one */ renderer.initTexture(tex); return; } if (!dirty.length) return;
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
