// Map pipeline, step 25, last of all: what the page needs of the hills before its first picture, cut out of the two big files, so that nobody waits for the rest.
//   node --import ./test/lib/hook.mjs scripts/25_first_pieces.mjs [--check]     again after every change of public/data/map/height-far.bin or decks.bin (test/hills-start.test.js says so if it was forgotten)
//   height-first.bin   the far ground at every third point (145 m, the middle of the nine round it; water stays level): 0.11 MB in place of 0.75. The whole comes after the first picture, on the low setting never.
//   decks-lines.bin    decks.bin, only the tracks and the great bridges: 0.09 MB, for the trains of the map.   decks-roads.bin   the rest, for whoever walks.
import { readFileSync, writeFileSync } from 'node:fs'; import { gzipSync, gunzipSync } from 'node:zlib'; import { readFar } from '../src/height.js';
const MAP = new URL('../public/data/map/', import.meta.url).pathname, EVERY = 3, SEA = 72; // SEA: the level of the water in steps of 2 cm
const pack = (b) => gzipSync(b, { level: 9 }), read = (f) => { const b = readFileSync(MAP + f); return new Uint8Array(b[0] === 31 && b[1] === 139 ? gunzipSync(b) : b); };
export function firstFar(bytes) {
  const { n, x, y, cell, h } = readFar(bytes), s = EVERY, m = Math.floor((n - 1) / s) + 1, v = new Int16Array(m * m), wet = (q) => Math.abs(q - SEA) < 2; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const c = h[j * s * n + i * s]; let S = 0, k = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i * s + a, q = j * s + b; if (p < 0 || q < 0 || p >= n || q >= n || wet(h[q * n + p])) continue; S += h[q * n + p]; k++; } v[j * m + i] = wet(c) || !k ? c : Math.round(S / k); }
  const o = new Uint8Array(32 + 2 * m * m), d = new DataView(o.buffer); d.setUint32(0, 0x31524648, true); d.setUint32(4, m, true); d.setFloat64(8, x, true); d.setFloat64(16, y, true); d.setFloat64(24, cell * s, true); for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < m; i++, k++) { const l = i ? v[k - 1] : 0, b = j ? v[k - m] : 0, e = v[k] - (i && j ? l + b - v[k - m - 1] : l + b), r = ((e << 1) ^ (e >> 31)) & 0xffff; o[32 + k] = r & 255; o[32 + m * m + k] = r >> 8; } return o;
}
/** [tracks and bridges, roads and streets]: two files of the same form as the whole one. */
export function firstDecks(u) {
  let p = 0; const v = () => { let r = 0, s = 1, b; do { b = u[p++]; r += (b & 127) * s; s *= 128; } while (b > 127); return r; }, skip = (n) => { for (let i = 0; i < n; i++) v(); }, num = (n) => { const o = []; while (n > 127) { o.push((n & 127) | 128); n = Math.floor(n / 128); } o.push(n); return o; };
  if (v() !== 0x4b || v() !== 1) throw new Error('decks.bin: another file'); let m = v(); const L = [[], []];
  while (m--) { const a = p, kind = v(); const id = v(); if (kind) p += id; const n = v(); if (kind === 2) skip(3 * n); else if (kind === 3) skip(2 + 4 * n); else { v(); skip(n); p += n; skip(2 * n); if (!kind) p += n; } L[kind === 1 || kind === 2 ? 0 : 1].push(u.subarray(a, p)); }
  if (p !== u.length) throw new Error(`decks.bin: ${p} of ${u.length}`); return L.map((l) => Uint8Array.from(Buffer.concat([Uint8Array.from([0x4b, 1, ...num(l.length)]), ...l])));
}
export const pieces = () => { const [lines, roads] = firstDecks(read('decks.bin')); return { 'height-first.bin': firstFar(read('height-far.bin')), 'decks-lines.bin': lines, 'decks-roads.bin': roads }; };
export const stale = () => Object.entries(pieces()).filter(([f, b]) => { try { return Buffer.compare(Buffer.from(read(f)), Buffer.from(b)); } catch { return true; } }).map(([f]) => f);
if (process.argv[1]?.endsWith('25_first_pieces.mjs')) { if (process.argv.includes('--check')) { const s = stale(); console.log(s.length ? `out of date: ${s.join(', ')}` : 'up to date'); process.exitCode = s.length ? 1 : 0; } else for (const [f, b] of Object.entries(pieces())) { const z = pack(b); writeFileSync(MAP + f, z); console.log(f, z.length); } }
