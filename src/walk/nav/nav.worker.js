// Map pictures and walking routes, away from the frame loop.
import { openTiles, dataUrl as kept } from '../../city/source.js';
import { decodeTile, tileAt, Z, SIZE } from '../tile.js';
import { Graph, corridor } from './graph.js';
import { paintTile } from './paint.js';
import { Roads, drive, drivable } from './roads.js';
import { hourOf } from './eta.js';
import { readLimits, limitAt } from './limits.js';
import { LEVELS, readBuildings } from '../homes.js';
import { tileToLocal } from '../../geo.js';
import { gunzipSync } from 'fflate';
import { readSolids } from '../city/solids.js';
import { readNames, sumOf } from '../city/names.js';
// the same tiles as streets for cars, and once more with lanes and park paths for bikes
const net = (o) => { let g = new Roads(o), had = new Map(); return async (tiles) => {
  if (g.tiles.size > 1400) { g = new Roads(o); had = new Map(); } let i = 0; const G = g, H = had, next = async () => { while (i < tiles.length) { const [x, y] = tiles[i++], k = `${x}/${y}`; let p = H.get(k); if (!p) { H.set(k, (p = raw(Z, x, y).then((d) => { if (d) G.add(decodeTile(d, x, y)); }))); p.catch(() => H.delete(k)); } await p; } };
  await Promise.all([next(), next(), next(), next(), next(), next(), next(), next()]); return G; }; }, driven = net({}), cycled = net({ bike: true }), whole = drivable({ c: 'motorway', s: 'b', l: 1 }) ? driven : net({ all: true }); // whole: every road, for the time and price of a cab. A net of its own only as long as one cannot drive the highways oneself
let paved = driven; // where the player drives
let limits = null, asked = null, home = ''; const signs = () => (asked ||= fetch(kept(new URL('../walk/limits.bin', home).href)).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) limits = readLimits(new Uint8Array(b)); }, () => { /* 25 mph then, as nearly everywhere */ }));
let src = null, graph = new Graph(); const have = new Map();
const raw = (z, x, y) => src.getZxy(z, x, y).then((d) => d?.data || null);
async function ready(tiles) {
  if (graph.tiles.size + tiles.length > 160) { graph = new Graph(); have.clear(); }
  let i = 0; const g = graph, next = async () => { while (i < tiles.length) { const [x, y] = tiles[i++], k = `${x}/${y}`; let p = have.get(k); if (!p) { have.set(k, (p = raw(Z, x, y).then((d) => { if (d) g.add(decodeTile(d, x, y)); }))); p.catch(() => have.delete(k)); } await p; } };
  await Promise.all([next(), next(), next(), next(), next(), next()]); return g;
}
// outlines of the houses of a tile, x and y from 0 to 1. The tallest ones come from two rougher zooms
const blocks = new Map(), files = new Map();
function houses(X, Y) {
  const key = `${X}/${Y}`; let p = blocks.get(key); if (p) return p; const T = tileToLocal(Z, X, Y); p = Promise.all(LEVELS.map(async (l) => { let f = files.get(l.file); if (!f) files.set(l.file, (f = openTiles(home + l.file))); const s = Z - l.z, d = await f.getZxy(l.z, X >> s, Y >> s); if (!d) return []; const o = tileToLocal(l.z, X >> s, Y >> s), out = []; for (const b of readBuildings(new Uint8Array(d.data), { x0: o.x0, y0: o.y0, size: o.size, extent: l.extent }).list) { if (b.base > 4 || b.x1 < T.x0 || b.x0 > T.x0 + T.size || b.y1 < T.y0 - T.size || b.y0 > T.y0) continue; out.push(b.rings.slice(0, 1).map((r) => { const a = new Float32Array(r.length); for (let i = 0; i < r.length; i += 2) { a[i] = (r[i] - T.x0) / T.size; a[i + 1] = (T.y0 - r[i + 1]) / T.size; } return a; })); } return out; })).then((l) => l.flat()).catch(() => []);
  blocks.set(key, p); if (blocks.size > 9) blocks.delete(blocks.keys().next().value); return p;
}
// useful places around a point: something to eat, a pharmacy, a park. Shops are kept by house (city/names.js), so the houses are read to know where they stand
const FOOD = new Set(['restaurant', 'deli', 'fast', 'cafe', 'bakery']), shopTiles = new Map(); let shopFile = null, lists = null;
const flat = (d) => { const u = new Uint8Array(d.data); return u[0] === 31 && u[1] === 139 ? gunzipSync(u) : u; };
function shops(X, Y) {
  const key = `${X}/${Y}`; let p = shopTiles.get(key); if (p) return p; lists ||= fetch(kept(home + 'solids.json')).then((r) => r.json()).then((j) => j.files.map((f) => ({ z: f.z15, t: openTiles(new URL(f.url, home).href) }))).catch(() => { lists = null; return []; }); shopFile ||= openTiles(new URL('../walk/shops.pmtiles', home).href);
  p = (async () => { const F = (await lists).find((f) => !f.z || (X >= f.z[0] && X <= f.z[2] && Y >= f.z[1] && Y <= f.z[3])); if (!F) return []; const [a, b] = await Promise.all([F.t.getZxy(Z, X, Y), shopFile.getZxy(Z, X, Y)]); if (!a || !b) return []; const { list } = readSolids(flat(a), SIZE), T = readNames(flat(b)), o = tileToLocal(Z, X, Y), out = []; if (T.sum !== sumOf(list)) return [];
    for (const [i, s] of T.shops) { const r = list[i]?.rings[0]; if (!r) continue; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); y0 = Math.min(y0, r[k + 1]); y1 = Math.max(y1, r[k + 1]); } for (const n of s.names) if (n.text && (FOOD.has(n.kind) || n.kind === 'pharmacy')) out.push({ kind: n.kind, name: n.text, x: o.x0 + x0 + (x1 - x0) * n.x, y: o.y0 - o.size + y0 + (y1 - y0) * n.y }); } return out; })().catch(() => { shopTiles.delete(key); return []; });
  shopTiles.set(key, p); if (shopTiles.size > 8) shopTiles.delete(shopTiles.keys().next().value); return p;
}
async function near(x, y) {
  const T = []; for (const a of [-260, 260]) for (const b of [-260, 260]) { const k = tileAt(x + a, y + b); if (!T.some((o) => o[0] === k[0] && o[1] === k[1])) T.push(k); } const S = (await Promise.all(T.map((k) => shops(...k)))).flat(), best = (ok) => { let b = null; for (const s of S) { if (!ok(s)) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < (b?.d ?? 900)) b = { ...s, d }; } return b; };
  const [cx, cy] = tileAt(x, y); let park = null; await Promise.all([-1, 0, 1].flatMap((i) => [-1, 0, 1].map(async (j) => { const d = await raw(Z, cx + i, cy + j).catch(() => null); if (!d) return; const t = decodeTile(d, cx + i, cy + j); for (const l of t.labels) if (l.k === 'park' && l.pts) { const X = t.x0 + l.pts[0], Y = t.y0 + l.pts[1], e = Math.hypot(X - x, Y - y); if (e < (park?.d ?? 1600)) park = { name: l.name, x: X, y: Y, d: e }; } })));
  return { food: best((s) => FOOD.has(s.kind)), pharmacy: best((s) => s.kind === 'pharmacy'), park };
}
onmessage = async ({ data: q }) => {
  if (q.flat) { paved = net({ flat: true }); return; }
  if (q.base) { home = new URL(q.base, globalThis.location.href).href; src = openTiles(q.base + 'basemap.pmtiles'); return; }
  try {
    if (q.do === 'route') { const t = corridor(...q.from, ...q.to, tileAt); postMessage({ id: q.id, r: t ? (await ready(t)).route(...q.from, ...q.to) : null }); return; }
    if (q.do === 'drive') { postMessage({ id: q.id, r: await drive(q.from, q.to, tileAt, q.bike ? cycled : paved, q.h ?? null) }); return; }
    if (q.do === 'ways') { // several ways to choose from. by: 'walk' | 'bike' | 'car'
      if (q.by === 'walk') { const t = corridor(...q.from, ...q.to, tileAt); postMessage({ id: q.id, r: t ? (await ready(t)).ways(...q.from, ...q.to, q.most || 3) : [] }); return; }
      postMessage({ id: q.id, r: (await drive(q.from, q.to, tileAt, q.by === 'bike' ? cycled : q.by === 'cab' ? whole : paved, { h: q.h ?? null, z: q.z ?? null, when: q.by === 'bike' ? null : hourOf(q.at), most: q.most || 3 })) || [] }); return;
    }
    if (q.do === 'near') { postMessage({ id: q.id, r: await near(...q.at) }); return; }
    if (q.do === 'where') { // the street under the wheels and its speed limit
      signs(); const [x, y] = q.at, t = []; for (const [a, b] of [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]]) { const k = tileAt(x + a, y + b); if (!t.some((o) => o[0] === k[0] && o[1] === k[1])) t.push(k); } const s = (await paved(t)).where(x, y, q.h, q.z ?? null); if (s) s.limit = limitAt(limits, x, y, q.h, s.kind & 1 && s.kind & 2 && !s.name ? 3 : s.kind & 2 && !/Bridge|Avenue|Street/.test(s.name) ? 2 : s.kind & 14 ? 1 : 0); postMessage({ id: q.id, r: s }); return;
    }
    if (q.do === 'spot') { // a place on the pavement near a point, facing it
      const [x, y] = q.at, g = await ready(corridor(x, y, x, y, tileAt)), s = g.snap(x, y, 600); if (!s) { postMessage({ id: q.id, r: null }); return; }
      const e = s.e, a = Math.atan2(g.y[g.to[e]] - g.y[g.to[e + 1]], g.x[g.to[e]] - g.x[g.to[e + 1]]), side = Math.sign((x - s.x) * -Math.sin(a) + (y - s.y) * Math.cos(a)) || 1; postMessage({ id: q.id, r: { x: s.x, y: s.y, nx: -Math.sin(a) * side, ny: Math.cos(a) * side, a, street: g.names[g.name[e]] } }); return;
    }
    if (q.z > Z) { // closer than the data goes: a part of the zoom 15 tile, drawn anew at this size, with the houses in it
      const n = 2 ** (q.z - Z), X = q.x >> (q.z - Z), Y = q.y >> (q.z - Z), sub = [q.x - X * n, q.y - Y * n, n], [d, H] = await Promise.all([raw(Z, X, Y), houses(X, Y)]); if (typeof OffscreenCanvas === 'undefined') { postMessage({ id: q.id, raw: d, sub, houses: H }); return; }
      const c = new OffscreenCanvas(q.px, q.px), names = paintTile(c.getContext('2d'), d, q.z, q.px, sub, H), bmp = c.transferToImageBitmap(); postMessage({ id: q.id, r: { bmp, names } }, [bmp]); return;
    }
    const d = await raw(q.z, q.x, q.y); if (typeof OffscreenCanvas === 'undefined') { postMessage({ id: q.id, raw: d }); return; }
    const c = new OffscreenCanvas(q.px, q.px), names = paintTile(c.getContext('2d'), d, q.z, q.px), bmp = c.transferToImageBitmap(); postMessage({ id: q.id, r: { bmp, names } }, [bmp]);
  } catch (e) { postMessage({ id: q.id, error: String(e?.message || e) }); }
};
