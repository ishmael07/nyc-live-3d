// Who has the shops of a house, and how much sidewalk lies before its door: public/data/walk/shops.pmtiles, made by scripts/11_shops.mjs from the city's registers and Overture Maps.
// One small tile per square of houses, in the order of the house records. Without the file everything still works: the shops are then made up from what the records say.
import { gunzipSync } from 'fflate';
import { openTiles } from '../../city/source.js';
import { Z, chunkTile } from '../tile.js';
import { KINDS, QUARTERS } from './trades.js';
import { fetchNumbers } from './numbers.js';

/** A number that changes when the houses of a square change, so that names never land on the wrong house. */
export const sumOf = (list) => { let s = list.length; for (const b of list) s = (Math.imul(s, 31) + b.bin) >>> 0; return s; };
/** Bytes (unzipped) in, { sum, n, quarter, depth, shops: Map record number -> { fronts, wide (they take the whole front, however few they are), vacant, names: [{ text ('' where only the trade is known), kind, x, y, all, f (what the papers say of its sign: MARK) }] } } out. */
export const MARK = { up: 1, lit: 2, dark: 4 }; // it stands out from the wall; lit; not lit
export function readNames(d) {
  let p = 0; const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; }, block = () => { const l = vi(), a = d.subarray(p, p + l); p += l; return a; };
  if (vi() !== 1) throw new Error('shops: another version'); const n = vi(), sum = (d[p] | (d[p + 1] << 8) | (d[p + 2] << 16) | (d[p + 3] << 24)) >>> 0; p += 4;
  const quarter = block(), depth = block(), at = block(), fronts = block(), vacant = block(), count = block(), kind = block(), px = block(), py = block(), text = new TextDecoder().decode(block()).split('\n'), marks = p < d.length ? block() : [], shops = new Map();
  let q = 0, i = 0, id = -1, k = 0; while (i < at.length) { let r = 0, s = 0, b; do { b = at[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); id += r + 1; const names = []; for (let j = 0; j < count[k]; j++, q++) names.push({ text: text[q], kind: KINDS[kind[q] & 127] || 'shop', all: kind[q] > 127, x: px[q] / 255, y: py[q] / 255, ...(marks[q] ? { f: marks[q] } : {}) }); shops.set(id, { fronts: fronts[k] & 127, ...(fronts[k] > 127 ? { wide: true } : {}), vacant: vacant[k], names }); k++; }
  return { n, sum, quarter, depth, shops };
}
/** The other way round, for the script. t: { sum, quarter, depth, shops: [[record number, { fronts, vacant, names }], ...] in order } */
export function writeNames(t) {
  const out = [], vi = (v, o = out) => { while (v > 127) { o.push((v & 127) | 128); v >>>= 7; } o.push(v); }, block = (a) => { vi(a.length); for (const v of a) out.push(v); }, S = t.shops, N = S.flatMap((s) => s[1].names), at = []; let last = -1; for (const [id] of S) { vi(id - last - 1, at); last = id; }
  vi(1); vi(t.quarter.length); for (let i = 0; i < 4; i++) out.push((t.sum >>> (i * 8)) & 255); block(t.quarter); block(t.depth); block(at); block(S.map((s) => Math.min(127, s[1].fronts) | (s[1].wide ? 128 : 0))); block(S.map((s) => Math.min(255, s[1].vacant))); block(S.map((s) => s[1].names.length));
  block(N.map((q) => KINDS.indexOf(q.kind) | (q.all ? 128 : 0))); block(N.map((q) => Math.round(q.x * 255))); block(N.map((q) => Math.round(q.y * 255))); block(new TextEncoder().encode(N.map((q) => q.text).join('\n'))); block(N.map((q) => q.f || 0)); return Uint8Array.from(out);
}

const tiles = new Map(); let file = null, base = '';
export const setTile = (tx, ty, t) => { tiles.delete(`${tx}/${ty}`); tiles.set(`${tx}/${ty}`, t); if (tiles.size > 14) tiles.delete(tiles.keys().next().value); };
export const useFile = (url) => { base = url; file = null; };
/** Fetches a square once. A square without shops, or a file that is not there, is remembered as such; a network in trouble is asked again with the next chunk, but holds nobody up. */
export function fetchTile(tx, ty) {
  const k = `${tx}/${ty}`; if (tiles.has(k)) return Promise.resolve(); if (!base) return Promise.resolve();
  const p = Promise.all([(file ||= openTiles(base)).getZxy(Z, tx, ty), fetchNumbers(tx, ty, base)]).then(([r]) => { if (!r) return setTile(tx, ty, null); let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = gunzipSync(u); setTile(tx, ty, readNames(u)); }, () => { if (tiles.get(k) === p) tiles.delete(k); }); tiles.set(k, p); return p;
}
/** What is known about the houses of a chunk, by record. Records say where they stand in their square (`at`) and what its check number is (`sum`), both set by relate() in lots.js. */
export function known(i, j) { const t = tiles.get(chunkTile(i, j).join('/')); return !t || t.then ? null : (b) => { if (b.at === undefined || b.sum !== t.sum) return null; const s = t.shops.get(b.at); return { quarter: QUARTERS[t.quarter[b.at] & 127] || 'main', grand: t.quarter[b.at] > 127, depth: t.depth[b.at] / 10, fronts: s?.fronts || 0, wide: !!s?.wide, vacant: s?.vacant || 0, names: s?.names || [] }; }; }

/** How dark the picture is, when the page says so with its requests: a day chosen by hand at night has open shops. */
export const clock = { night: undefined, hour: undefined }; // hour: 0..24 as the game shows it, when the page sends it; else night has to do
// In the worker: a chunk is only built when the names of its square are there. This hears each request before the worker does, keeps it back while the square is on its way (four seconds at most) and then hands it on.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.addEventListener('message', (e) => {
  const m = e.data; if (!m || m.held) return; if (m.base !== undefined) { if (!m.sample) useFile(new URL('../walk/shops.pmtiles', new URL(m.base, self.location.href)).href); return; }
  if (m.night !== undefined) clock.night = m.night; if (m.hour !== undefined) clock.hour = m.hour; if (!base || !Number.isFinite(m.i)) return; const [tx, ty] = chunkTile(m.i, m.j), t = tiles.get(`${tx}/${ty}`); if (t !== undefined && !t?.then) return;
  e.stopImmediatePropagation(); const go = () => { if (!go.done) { go.done = true; self.dispatchEvent(new MessageEvent('message', { data: { ...m, held: true } })); } }; setTimeout(go, 4000); fetchTile(tx, ty).then(go, go);
});

