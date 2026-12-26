// The numbers of houses that have more than one, each at its own door: public/data/walk/numbers.pmtiles, made by scripts/19_numbers.py from the city's address points. Without the file every house has the one number of its record.
import { gunzipSync } from 'fflate';
import { openTiles } from '../../city/source.js';
import { Z, chunkTile, chunkOrigin, CH } from '../tile.js';

/** Bytes (unzipped) in, Map building number -> [x, y, number, ...] out, metres from the south-west corner of the square. */
export function readNumbers(d) {
  let p = 0; const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; }, zz = () => { const v = vi(); return (v >>> 1) ^ -(v & 1); }, out = new Map(); let bin = 0;
  for (let n = vi(); n > 0; n--) { bin += vi(); const L = []; let x = 0, y = 0, no = 0; for (let k = vi(); k > 0; k--) { x += zz(); y += zz(); no += zz(); L.push(x / 10, y / 10, no); } out.set(bin, L); } return out;
}
const tiles = new Map(); let file = null;
export const setNumbers = (tx, ty, t) => { const k = `${tx}/${ty}`; tiles.delete(k); tiles.set(k, t); if (tiles.size > 14) tiles.delete(tiles.keys().next().value); };
/** Fetches a square once. A file that is not there, or a network in trouble, costs only the extra numbers. */
export async function fetchNumbers(tx, ty, shops) { const k = `${tx}/${ty}`; if (tiles.has(k)) return; tiles.set(k, null); try { const r = await (file ||= openTiles(shops.replace(/shops(?=\.pmtiles)/, 'numbers'))).getZxy(Z, tx, ty); if (!r) return; let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = gunzipSync(u); setNumbers(tx, ty, readNumbers(u)); } catch { tiles.delete(k); } }
/** For a chunk: (building number, x, y in the chunk, how far) -> the number that belongs to the door there, or 0. */
export function numbers(i, j) {
  const t = tiles.get(chunkTile(i, j).join('/')); if (!t) return () => 0; const m = (v) => ((v % CH) + CH) % CH, [x0, y0] = chunkOrigin(i - m(i), j - m(j)), [x1, y1] = chunkOrigin(i, j);
  return (bin, x, y, far = 7) => { const L = t.get(bin); let b = 0, bd = far; if (L) for (let k = 0; k < L.length; k += 3) { const d = Math.hypot(L[k] + x0 - x1 - x, L[k + 1] + y0 - y1 - y); if (d < bd) { bd = d; b = L[k + 2]; } } return b; };
}
