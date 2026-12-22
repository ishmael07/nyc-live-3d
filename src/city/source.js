// PMTiles over HTTP ranges with a few quiet retries: a dropped request on a phone must not leave a hole in the city.
import { PMTiles, FetchSource, Protocol } from 'pmtiles';
import { decompressSync } from 'fflate';

class RetrySource extends FetchSource {
  async getBytes(offset, length, signal, etag) {
    for (let k = 0; ; k++) {
      try { return await super.getBytes(offset, length, signal, etag); } catch (e) {
        if (k >= 3 || signal?.aborted || !(e instanceof TypeError)) throw e; // TypeError = the network failed, not the archive
        this.mustReload = true; await new Promise((r) => setTimeout(r, 200 * 3 ** k));
      }
    }
  }
}
// Chromium's DecompressionStream now and then rejects a perfectly good tile, so fall back to a plain inflate.
async function inflate(buf, compression) {
  if (compression < 2) return buf;
  try { return await new Response(new Response(buf).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch { return decompressSync(new Uint8Array(buf)).buffer; }
}
export const openTiles = (url) => new PMTiles(new RetrySource(url), undefined, inflate);

/** Handler for maplibregl.addProtocol('pmtiles', ...) */
export function tileProtocol() {
  const p = new Protocol({ metadata: true });
  return (request, abort) => {
    const url = request.url.slice(10).replace(/\/\d+\/\d+\/\d+$/, ''); if (!p.tiles.has(url)) p.add(openTiles(url));
    return p.tile(request, abort);
  };
}
