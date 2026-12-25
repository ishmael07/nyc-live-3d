// Map pictures and walking routes, away from the frame loop.
import { openTiles } from '../../city/source.js';
import { decodeTile, tileAt, Z } from '../tile.js';
import { Graph, corridor } from './graph.js';
import { paintTile } from './paint.js';
import { Roads, drive } from './roads.js';
import { hourOf } from './eta.js';
import { readLimits, limitAt } from './limits.js';
// the same tiles as streets for cars, and once more with lanes and park paths for bikes
const net = (o) => { let g = new Roads(o), had = new Map(); return async (tiles) => {
  if (g.tiles.size > 1400) { g = new Roads(o); had = new Map(); } let i = 0; const G = g, H = had, next = async () => { while (i < tiles.length) { const [x, y] = tiles[i++], k = `${x}/${y}`; let p = H.get(k); if (!p) { H.set(k, (p = raw(Z, x, y).then((d) => { if (d) G.add(decodeTile(d, x, y)); }))); p.catch(() => H.delete(k)); } await p; } };
  await Promise.all([next(), next(), next(), next(), next(), next(), next(), next()]); return G; }; }, paved = net({}), cycled = net({ bike: true });
let limits = null, asked = null, home = ''; const signs = () => (asked ||= fetch(new URL('../walk/limits.bin', home)).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) limits = readLimits(new Uint8Array(b)); }, () => { /* 25 mph then, as nearly everywhere */ }));
let src = null, graph = new Graph(); const have = new Map();
const raw = (z, x, y) => src.getZxy(z, x, y).then((d) => d?.data || null);
async function ready(tiles) {
  if (graph.tiles.size + tiles.length > 160) { graph = new Graph(); have.clear(); }
  let i = 0; const g = graph, next = async () => { while (i < tiles.length) { const [x, y] = tiles[i++], k = `${x}/${y}`; let p = have.get(k); if (!p) { have.set(k, (p = raw(Z, x, y).then((d) => { if (d) g.add(decodeTile(d, x, y)); }))); p.catch(() => have.delete(k)); } await p; } };
  await Promise.all([next(), next(), next(), next(), next(), next()]); return g;
}
onmessage = async ({ data: q }) => {
  if (q.base) { home = new URL(q.base, self.location.href).href; src = openTiles(q.base + 'basemap.pmtiles'); return; }
  try {
    if (q.do === 'route') { const t = corridor(...q.from, ...q.to, tileAt); postMessage({ id: q.id, r: t ? (await ready(t)).route(...q.from, ...q.to) : null }); return; }
    if (q.do === 'drive') { postMessage({ id: q.id, r: await drive(q.from, q.to, tileAt, q.bike ? cycled : paved, q.h ?? null) }); return; }
    if (q.do === 'ways') { // several ways to choose from. by: 'walk' | 'bike' | 'car'
      if (q.by === 'walk') { const t = corridor(...q.from, ...q.to, tileAt); postMessage({ id: q.id, r: t ? (await ready(t)).ways(...q.from, ...q.to, q.most || 3) : [] }); return; }
      postMessage({ id: q.id, r: (await drive(q.from, q.to, tileAt, q.by === 'bike' ? cycled : paved, { h: q.h ?? null, z: q.z ?? null, when: q.by === 'car' ? hourOf(q.at) : null, most: q.most || 3 })) || [] }); return;
    }
    if (q.do === 'where') { // the street under the wheels and its speed limit
      signs(); const [x, y] = q.at, t = []; for (const [a, b] of [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]]) { const k = tileAt(x + a, y + b); if (!t.some((o) => o[0] === k[0] && o[1] === k[1])) t.push(k); } const s = (await paved(t)).where(x, y, q.h, q.z ?? null); if (s) s.limit = limitAt(limits, x, y, q.h, !!(s.kind & 14)); postMessage({ id: q.id, r: s }); return;
    }
    if (q.do === 'spot') { // a place on the pavement near a point, facing it
      const [x, y] = q.at, g = await ready(corridor(x, y, x, y, tileAt)), s = g.snap(x, y, 600); if (!s) { postMessage({ id: q.id, r: null }); return; }
      const e = s.e, a = Math.atan2(g.y[g.to[e]] - g.y[g.to[e + 1]], g.x[g.to[e]] - g.x[g.to[e + 1]]), side = Math.sign((x - s.x) * -Math.sin(a) + (y - s.y) * Math.cos(a)) || 1; postMessage({ id: q.id, r: { x: s.x, y: s.y, nx: -Math.sin(a) * side, ny: Math.cos(a) * side, a, street: g.names[g.name[e]] } }); return;
    }
    const d = await raw(q.z, q.x, q.y); if (typeof OffscreenCanvas === 'undefined') { postMessage({ id: q.id, raw: d }); return; }
    const c = new OffscreenCanvas(q.px, q.px), names = paintTile(c.getContext('2d'), d, q.z, q.px), bmp = c.transferToImageBitmap(); postMessage({ id: q.id, r: { bmp, names } }, [bmp]);
  } catch (e) { postMessage({ id: q.id, error: String(e?.message || e) }); }
};
