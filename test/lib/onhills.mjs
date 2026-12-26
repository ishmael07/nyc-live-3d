// HILLS=1 node --test test/play-*.test.js : the same tests on the real hills instead of the flat city. The heights come from public/data/map, the retaining walls and step streets too.
import { openSync, readSync, readFileSync } from 'node:fs';
import { PMTiles } from 'pmtiles';
const root = new URL('../../public/data/map/', import.meta.url), disk = (f) => { const d = openSync(new URL(f, root), 'r'); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => { const b = Buffer.alloc(l), k = readSync(d, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }); };
const { hills } = await import('../../src/height.js'); hills.start({ on: true, base: root.href, files: { 'height.pmtiles': disk('height.pmtiles'), 'feet.pmtiles': disk('feet.pmtiles') }, far: readFileSync(new URL('height-far.bin', root)) }); const { join } = await import('../../src/walk/climb/earth.js'); join();
