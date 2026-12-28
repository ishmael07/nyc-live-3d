// The hills under the map: MapLibre lays its streets and parks over a relief that is read from the same squares of heights as the walk (src/height.js), and our own layers, the houses, trees, tracks and trains, are lifted by the same sum.
// Only with the hills on. Far out the map is flat: there a hill is a few points high and would only shake the picture.
import { hills } from '../height.js';
import { toLocal, OX, OY, MERC_PER_M } from '../geo.js';
import { W } from '../walk/shade.js';
import { createHills, hill, HILL, seeing } from '../walk/hills.js';
const { abs } = Math;
export const FROM = 12.6, TOP = 14, SEA = -4; // from this zoom on; the finest squares; how deep the bed lies under the water, so that the two never flicker

/** Metres over the sea of the points of a map square, n x n, row by row from the north. fine: from the squares of the streets, else from the far picture. */
export function heightsOf(...a) { const g = rows(...a); let r; while (!(r = g.next()).done); return r.value; }
/** The same row by row, so that no picture waits for it. */
function* rows(z, x, y, n, fine = z >= TOP) {
  const s = 1 / 2 ** z, X = (i) => ((x + (i + 0.5) / n) * s - OX) / MERC_PER_M, Y = (j) => (OY - (y + (j + 0.5) / n) * s) / MERC_PER_M, ask = fine ? hills.true.bind(hills) : hills.wide, o = new Float32Array(n * n), sea = (h) => abs(h - 1.44) < 0.015;
  for (let j = 0; j < n; j++) { const v = Y(j); for (let i = 0; i < n; i++) o[j * n + i] = ask(X(i), v); yield j; }
  const wet = new Uint8Array(n * n); for (let k = 0; k < o.length; k++) wet[k] = sea(o[k]) ? 1 : 0; // water is what is as high as water all round
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (wet[k] && (i < 1 || wet[k - 1]) && (i > n - 2 || wet[k + 1]) && (j < 1 || wet[k - n]) && (j > n - 2 || wet[k + n])) o[k] = SEA; } return o;
}
/** As a picture of the kind "terrarium": red * 256 + green + blue / 256 - 32768. */
export function terrarium(h) { const d = new Uint8ClampedArray(h.length * 4); for (let k = 0; k < h.length; k++) { const v = Math.round((h[k] + 32768) * 256); d[k * 4] = (v >> 16) & 255; d[k * 4 + 1] = (v >> 8) & 255; d[k * 4 + 2] = v & 255; d[k * 4 + 3] = 255; } return d; }

let known = false;
export function createRelief({ map, maplibregl, sc, low, base, walking = () => false }) {
  const n = low ? 128 : 256, land = createHills({ base, on: true, shared: true }), R = { on: false, lift: 0 }; let beat = 0, held = false;
  if (!known) { known = true; maplibregl.addProtocol('nyrelief', async ({ url }) => {
    const [z, x, y] = url.split('/').slice(-3).map(Number), [cx, cy] = [((x + 0.5) / 2 ** z - OX) / MERC_PER_M, (OY - (y + 0.5) / 2 ** z) / MERC_PER_M]; if (z < TOP && !low && map.getZoom() < TOP - 0.3) await hills.sharpen().catch(() => 0); if (!hills.region) await hills.around(cx, cy, 1); const k = 2 ** (15 - z);
    if (z >= TOP) { const L = []; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) L.push(hills.load(x * k + i, y * k + j).catch(() => null)); await Promise.all(L); } const g = rows(z, x, y, n); let r, t0 = performance.now(); while (!(r = g.next()).done) if (performance.now() - t0 > 4) { await new Promise((f) => setTimeout(f, 0)); t0 = performance.now(); }
    return { data: await createImageBitmap(new ImageData(terrarium(r.value), n, n), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) };
  }); }
  map.addSource('relief', { type: 'raster-dem', tiles: ['nyrelief://{z}/{x}/{y}'], tileSize: 512, minzoom: 9, maxzoom: TOP, encoding: 'terrarium' });
  const wear = (o) => { const m = o.material; if (Array.isArray(m)) m.forEach(hill); else if (m) hill(m); };
  Object.assign(R, {
    /** Before each picture of the map. eye: where the camera of a ride is, in the flat city; null: the map's own. */
    update(ctx) {
      const walk = walking(), z = map.getZoom(), ride = !walk && sc.override, under = !!sc.override?.clear, want = !walk && !under && (ride || z > FROM - (R.on ? 0.2 : 0)); if (want !== R.on) { R.on = want; queueMicrotask(() => { try { map.setTerrain(R.on ? { source: 'relief', exaggeration: 1 } : null); } catch (e) { console.warn('relief', e); } }); } if (walk) { held = false; return; }
      const c = map.getCenter(), [x, y] = ride ? [ctx.eye.x, ctx.eye.y] : toLocal(c.lng, c.lat); land.map?.(); land.look(x, y); hills.eye(x, y); HILL.uHr.value[1].z = 0; W.uEyeW.value.copy(ctx.eye); /* vehicles count from the eye */ HILL.uHe.value.set(x, y, ride ? hills.h(x, y) : 0, map.terrain && !under ? 1 : 0); if (!held || ++beat % 12 === 0) { held = true; sc.scene.traverse(wear); }
    },
    /** Round the drawing itself: what is in the picture is asked with the hills. */
    around(draw) { if (walking()) return draw(); seeing(true); try { return draw(); } finally { seeing(false); } },
    dispose() { if (R.on) map.setTerrain(null); },
  }); return R;
}
