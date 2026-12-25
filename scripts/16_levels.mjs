// Map pipeline, step 16a: every road of the basemap for cars, in local metres and joined again across the edges of the tiles -> .cache/levels/roads.json, read by 16_levels.py.
//   node scripts/16_levels.mjs && python3 scripts/16_levels.py
import fs from 'node:fs'; import zlib from 'node:zlib'; import { PMTiles } from 'pmtiles'; import { decodeTile, SIZE, Z, tileAt } from '../src/walk/tile.js'; import { toLocal } from '../src/geo.js';
const { decks } = await import(process.env.SPANS || '../src/city/spans.js'); // SPANS: another copy of that file, while the bridges are worked on elsewhere
const DIR = new URL('../public/data/map/', import.meta.url), OUT = new URL('../.cache/levels/', import.meta.url), U = SIZE / 4096, fd = fs.openSync(new URL('basemap.pmtiles', DIR));
const pm = new PMTiles({ getKey: () => 'b', getBytes: async (o, l) => { const b = Buffer.alloc(l), n = fs.readSync(fd, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + n) }; } }, undefined, async (b, c) => { if (c < 2) return b; const u = zlib.gunzipSync(Buffer.from(b)); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); });
const CAR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service']), out = [], [ax, ay] = tileAt(...toLocal(-74.27, 40.93)), [bx, by] = tileAt(...toLocal(-73.68, 40.49));
/** The part of a line inside the square of its tile (tiles carry a margin); returns pieces. */
function clip(p) { const R = []; let c = null; for (let i = 0; i + 3 < p.length; i += 2) { const x = p[i], y = p[i + 1], dx = p[i + 2] - x, dy = p[i + 3] - y; let u = 0, v = 1; for (const [d, o] of [[dx, x], [dy, y]]) { if (!d) { if (o < 0 || o > SIZE) u = 2; continue; } const a = -o / d, b = (SIZE - o) / d; u = Math.max(u, Math.min(a, b)); v = Math.min(v, Math.max(a, b)); }
  if (u >= v) { c = null; continue; } if (!c || u > 0) { c = [x + dx * u, y + dy * u]; R.push(c); } c.push(x + dx * v, y + dy * v); if (v < 1) c = null; } return R; }
for (let tx = ax; tx <= bx; tx++) for (let ty = ay; ty <= by; ty++) {
  const d = await pm.getZxy(Z, tx, ty); if (!d) continue; const t = decodeTile(d.data, tx, ty);
  for (const r of t.roads) if (CAR.has(r.c) && r.sub !== 'driveway' && r.sub !== 'parking_aisle' && (r.c !== 'service' || r.s || r.l)) for (const p of clip(r.pts)) out.push({ c: r.c, s: r.s || '', l: r.l || 0, n: r.name || '', one: r.one ? 1 : 0, link: r.link ? 1 : 0, w: r.w, ln: r.ln, ref: r.ref || '', o: r.o ? 1 : 0, p: Array.from(p, (v, i) => +(v + (i & 1 ? t.y0 : t.x0)).toFixed(2)) });
}
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(new URL('roads.json', OUT), JSON.stringify(out)); fs.writeFileSync(new URL('decks.json', OUT), JSON.stringify(decks().filter((d) => !d.walk).map((d) => ({ b: d.bridge, key: d.key, one: d.oneway ? 1 : 0, w: d.w, p: Array.from(d.pts, (v) => +v.toFixed(2)) })))); console.log(out.length, 'pieces of road', U.toFixed(3));
