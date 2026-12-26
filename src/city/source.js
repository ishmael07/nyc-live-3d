// Pieces of the big map files (PMTiles) over HTTP ranges, kept in our own cache.
// The browser's cache is left out on purpose: after every publish GitHub tags the same file differently (even from one server to
// the next), and a browser holding an older piece then gets the whole 39 MB file back instead of the few KB it asked for.
import { PMTiles, Protocol, SharedPromiseCache } from 'pmtiles';
import { decompressSync } from 'fflate';

/* global __DATA__ */
const DATA = typeof __DATA__ === 'undefined' ? { v: '', map: {} } : __DATA__; // filled in by vite.config.js: contents and size of each file
/** Address of a file under data/ that changes when its contents do, so it can be kept for good. */
export const dataUrl = (url) => (DATA.v ? `${url}?v=${versionOf(url)}` : url);
/** The timetables are built anew every week: whatever did not change keeps its address, so nobody fetches all the cars and people again. DATA.of: a version for each file or folder. */
function versionOf(url) { const [, a, b] = /(?:^|\/)(?:data\/|(?=audio\/))([^/?]+)(?:\/([^/?]+))?/.exec(url) || [], of = DATA.of || {}; return of[`${a}/${b}`] || of[a] || DATA.v; }
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const STORE = 'map-pieces'; let store; const openStore = () => (store ||= typeof caches === 'undefined' || !DATA.v ? Promise.resolve(null) : caches.open(STORE).catch(() => null));

// A file on the server that has changed means that the site has been published again. src/update.js listens on the page; a worker has to call over to it.
const LINE = 'nyc-live-3d', page = typeof document !== 'undefined'; let line = null; const phone = () => { try { line ||= new BroadcastChannel(LINE); } catch { /* none here */ } return line; };
const newer = () => { if (page) globalThis.dispatchEvent?.(new Event('newversion')); else phone()?.postMessage('newversion'); };
if (page && phone()) { line.onmessage = ({ data }) => { if (data === 'newversion') newer(); }; line.unref?.(); }

export class RangeSource {
  constructor(url) { this.url = url; this.info = DATA.map[url.split('/').pop()]; this.full = this.info ? `${url}?v=${this.info.v}` : url; }
  getKey() { return this.url; }
  async getBytes(offset, length, signal) {
    const c = await openStore(), key = `${this.full}${this.info ? '&' : '?'}r=${offset}-${length}`;
    const kept = async () => { const hit = c && (await c.match(key).catch(() => null)), data = hit && (await hit.arrayBuffer()); return data?.byteLength ? { data } : null; };
    const get = async (put) => { for (let k = 0; ; k++) {
      signal?.throwIfAborted();
      try {
        const data = await this.load(offset, length, signal, k); if (c) put(c.put(key, new Response(data.slice(0))).catch(() => {})); return { data };
      } catch (e) { if (signal?.aborted || k >= 4) throw e; await pause(250 * 2.2 ** k * (0.7 + Math.random() * 0.6)); }
    } };
    const had = await kept(); if (had) return had; const locks = c && globalThis.navigator?.locks; if (!locks) return get(() => {});
    // The page and its workers often want the same piece at the same moment: one of them fetches it, the others wait until it is kept.
    return new Promise((ok, no) => { locks.request(key, signal ? { signal } : {}, async () => { let saved = null; try { ok((await kept()) || (await get((p) => { saved = p; }))); } catch (e) { no(e); } await saved; }).catch(no); });
  }
  async load(offset, length, signal, k) {
    const ctl = new AbortController(), stop = () => ctl.abort(), late = setTimeout(stop, 12000 + 6000 * k); signal?.addEventListener('abort', stop, { once: true });
    try {
      const r = await fetch(this.full, { headers: { range: `bytes=${offset}-${offset + length - 1}` }, cache: 'no-store', signal: ctl.signal });
      if (r.status !== 206) { ctl.abort(); throw new Error(`The server sent ${r.status} instead of a piece of the map`); }
      const total = +(/\/(\d+)$/.exec(r.headers.get('content-range') || '')?.[1] || 0);
      if (this.info && total && total !== this.info.size) { newer(); throw new Error('The map on the server is newer than this page'); }
      const data = await r.arrayBuffer(); if (!data.byteLength || (total && data.byteLength !== Math.min(length, total - offset))) throw new Error('A piece of the map arrived incomplete'); return data;
    } finally { clearTimeout(late); signal?.removeEventListener('abort', stop); }
  }
}
// Chromium's DecompressionStream now and then rejects a perfectly good tile, so fall back to a plain inflate.
async function inflate(buf, compression) {
  if (compression < 2) return buf;
  try { return await new Response(new Response(buf).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch { return decompressSync(new Uint8Array(buf)).buffer; }
}
/** The library keeps the answer to a file's first piece for good, a failure too: this one forgets failures, so that the next question tries again. */
export class Forgetful extends SharedPromiseCache {
  getHeader(s) { const p = super.getHeader(s); p.catch(() => this.cache.delete(s.getKey())); return p; }
  getDirectory(s, offset, length, header) { const p = super.getDirectory(s, offset, length, header); p.catch(() => this.cache.delete(`${s.getKey()}|${header.etag || ''}|${offset}|${length}`)); return p; }
}
export const openTiles = (url) => new PMTiles(new RangeSource(url), new Forgetful(), inflate);
/** Forgets the pieces of earlier versions of the map. */
export const tidy = async () => { if (typeof caches === 'undefined' || !DATA.v) return; for (const k of await caches.keys()) if (/^map-/.test(k) && k !== STORE) await caches.delete(k); const c = await openStore(), good = new Map(Object.entries(DATA.map).map(([f, i]) => [f, i.v])); for (const r of (await c?.keys()) || []) { const u = new URL(r.url); if (good.get(u.pathname.split('/').pop()) !== u.searchParams.get('v')) await c.delete(r); } };

/** Handler for maplibregl.addProtocol('pmtiles', ...) */
export function tileProtocol() {
  const p = new Protocol({ metadata: true });
  return (request, abort) => {
    const url = request.url.slice(10).replace(/\/\d+\/\d+\/\d+$/, ''); if (!p.tiles.has(url)) p.add(openTiles(url));
    return p.tile(request, abort);
  };
}
