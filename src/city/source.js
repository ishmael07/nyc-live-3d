// PMTiles over HTTP ranges with a few quiet retries: a dropped request on a phone must not leave a hole in the city.
import { PMTiles, FetchSource, Protocol, EtagMismatch } from 'pmtiles';
import { decompressSync } from 'fflate';

// GitHub's servers tag one and the same file "time-size" with times a few seconds apart; only the size tells whether it is another file.
export const version = (etag) => etag?.replace(/^(W\/)?"[0-9a-f]+-([0-9a-f]+)"$/, '$2');
class RetrySource extends FetchSource {
  async getBytes(offset, length, signal, etag) {
    for (let k = 0; ; k++) {
      try {
        const r = await super.getBytes(offset, length, signal); r.etag = version(r.etag); if (!etag || !r.etag || r.etag === etag) return r;
        if (this.mustReload) throw new EtagMismatch('The map file changed on the server'); this.mustReload = true; // perhaps an old piece from the browser's cache
      } catch (e) {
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
