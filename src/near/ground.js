// The streets of the map go on where those of the walk end: a few hundred metres from the place one looks at there was one grey plate up to the horizon. Now and then the map paints its ground once more, nothing but fields, streets, markings and tracks; that picture is kept, and the plate (walk/far.js) looks up its colours in it, at the place where it was seen. Light, haze and shade stay those of the walk.
// Not in every picture: while one moves in one of ten, else every two seconds, and never where all one sees is loaded.
import * as THREE from 'three';
import { hills } from '../height.js';
import { MERC_PER_M, OX, OY } from '../geo.js';
import { LAID } from '../walk/far.js';
import { groundTone } from '../city/style.js';

const { hypot, log, max, min } = Math, NONE = { r: 0, g: 0, b: 0, a: 0 }, a = new THREE.Vector3(), b = new THREE.Vector3(), I = new THREE.Matrix4(), T = new THREE.Matrix4();
export const RARE = { move: 10 /* pictures */, still: 2000 /* ms */ };
const LOCAL = new THREE.Matrix4().set(MERC_PER_M, 0, 0, OX, 0, -MERC_PER_M, 0, OY, 0, 0, MERC_PER_M, 0, 0, 0, 0, 1);
/** The matrix our own layer will be given in this very picture (scene.js), asked before the map paints its first layer. c: what the painter hands to every layer. Null if it does not say. */
export const matrixAt = (c) => { const m = c?.projectedCamera?.mercatorMatrix; return m ? new THREE.Matrix4().fromArray(m).multiply(LOCAL) : null; };
/** Which layers of the map are the ground: all below our own (`from`), up to the first names, without what draws by itself (the water, in the middle of them). end: the layer that comes after the last of them. */
export function groundOf(order, from, typeOf) { const o = order.slice(0, order.indexOf(from)), n = o.findIndex((id) => typeOf(id) === 'symbol'); const S = new Set((n < 0 ? o : o.slice(0, n)).filter((id) => typeOf(id) !== 'custom')); S.end = n < 0 ? from : o[n]; return S; }
/** From the colours of the map to those of the walk, by what both have in common: map = how bright roadway and sidewalk are in its picture now, wet and white: 0 to 1. -> [brightness of the map's roadway, of the walk's, the power that leads from the one sidewalk to the other] */
export function toneOf([road, side], wet = 0, white = 0) { const R = 0.108 * (1 - 0.38 * max(wet, white)) /* in snow they are cleared, and wet */, S = 0.27 * (1 - 0.3 * wet) * (1 - white) + 0.72 * white, k = side / max(road, 1e-4); return [max(road, 1e-4), R, k > 1.15 ? max(0.4, min(2, log(S / R) / log(k))) : 1]; }
/** How far from (x, y) the ground lies that one sees at the upper edge of the picture, metres. */
export function farthest(M, x, y) { I.copy(M).invert(); let d = 0; for (const u of [-1, 1]) { a.set(u, 1, -1).applyMatrix4(I); b.set(u, 1, 0.9).applyMatrix4(I).sub(a); if (b.z > -1e-4 * b.length()) return Infinity; const s = -a.z / b.z; d = max(d, hypot(a.x + b.x * s - x, a.y + b.y * s - y)); } return d; }

export function createGround() {
  let gl = null, raw = null, tex = null, w = 0, h = 0, want = false, taken = false, count = 0, last = -1e9, since = 0, n = 0 /* pictures since the last one */, settled = false /* is there one of the view as it lies now? */; const was = new THREE.Matrix4();
  /** The canvas holds the ground of the map and nothing else: kept, and wiped for the names that come now. P: the painter of the map. */
  function take(P) {
    const c = P.context; gl = c.gl; c.setCustomLayerDefaults(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); if (!raw) { raw = gl.createTexture(); tex = new THREE.ExternalTexture(raw); w = 0; }
    gl.bindTexture(gl.TEXTURE_2D, raw); if (w !== W || h !== H) { w = W; h = H; gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, w, h, 0); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); } else gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    c.setDirty(); P.setBaseState(); c.clear({ color: NONE });
  }
  return {
    get wants() { return want; }, get count() { return count; }, get held() { return !!raw; },
    /** In the place of the painter's own way to draw a layer, while the walk draws the city. ground: those layers, pass: which of its rounds, go(): draws it. True: it was one of them. */
    layer(P, id, pass, ground, go) { if (ground.has(id)) { if (want) go(); return true; } if (want && pass === 'translucent' && ground.end === id) { want = false; taken = true; count++; take(P); } return false; },
    /** Each picture, after the map has painted its layers. M: what it was painted with, at: { x, y } the middle, me: { x, y } and reach: around whom and how far the streets are loaded, t: ms. */
    step(M, t, moving, at, me, reach, env, weather) {
      if (taken) { taken = false; const first = last < 0; last = t; was.copy(M).multiply(T.makeTranslation(at.x, at.y, 0)); LAID.uPic.value = tex; LAID.uPicM.value.copy(was); const [r, s, p] = toneOf(groundTone(env), weather?.wet || 0, weather?.white || 0); LAID.uPicT.value.set(r, s, p, 0); LAID.uPicK.value.y = at.x; LAID.uPicK.value.z = at.y; if (first) since = t; }
      LAID.uPicK.value.x = last > 0 ? min(1, (t - since) / 500) : 0; n++; if (moving) settled = false; const due = last < 0 || (n >= RARE.move /* also where a picture takes long: a slow computer would paint the ground in every second one */ && (moving || !settled || t - last >= RARE.still)); if (want || !due || hills.on || !(farthest(M, me.x, me.y) >= reach)) return; settled = !moving; want = true; n = 0;
    },
    /** The map paints for itself again, or somebody walks. */
    off() { want = taken = settled = false; last = -1e9; LAID.uPicK.value.x = 0; }, drop() { this.off(); if (raw) { gl.deleteTexture(raw); raw = null; tex = null; LAID.uPic.value = LAID.none; } },
  };
}
