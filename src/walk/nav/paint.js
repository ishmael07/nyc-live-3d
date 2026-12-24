// Paints map tiles as flat, dark pictures for the minimap and the phone. Works in a worker or on the page.
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
export const C = { ground: '#262b32', water: '#17384d', park: '#2b4a37', sand: '#5b5440', plaza: '#30363e', lot: '#2c3138', yard: '#262e32', campus: '#2c3038', road: '#66707c', major: '#8a94a1', highway: '#b9955a', path: '#4d5964', rail: '#434a53', edge: '#1b1f25' };
const GREEN = new Set(['park', 'grass', 'garden', 'golf', 'wood', 'scrub', 'wetland', 'cemetery', 'dirt', 'rock', 'playground', 'track']), HOLD = new Set(['service', 'unknown']);
const fill = (k) => (GREEN.has(k) ? C.park : k === 'sand' ? C.sand : k === 'pier' || k === 'plaza' ? C.plaza : k === 'pitch' ? '#33563f' : k === 'parking' ? C.lot : k === 'yard' ? C.yard : C.campus);
const KM = 926.4; // metres across a zoom 15 tile

/** Draws a tile into a square of px pixels and returns the names on it: [{ k, name, r, x, y, a }] with x, y from 0 to 1. */
export function paintTile(g, data, z, px) {
  const m = (KM * 2 ** (15 - z)) / px; // metres per pixel
  g.fillStyle = C.ground; g.fillRect(0, 0, px, px); g.lineJoin = g.lineCap = 'round'; const names = []; if (!data) return names;
  const v = new VectorTile(new PbfReader(new Uint8Array(data)));
  const each = (name, fn) => { const L = v.layers[name]; if (!L) return; const k = px / L.extent; for (let i = 0; i < L.length; i++) { const f = L.feature(i); fn(f.properties, () => f.loadGeometry(), k, f); } };
  const trace = (rings, k, close) => { g.beginPath(); for (const r of rings) { r.forEach((p, i) => (i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k))); if (close) g.closePath(); } };
  const land = []; each('land', (p, geo, k) => { if (p.k !== 'industrial' && p.k !== 'pier') land.push([p.o || 0, p, geo, k]); }); land.sort((a, b) => a[0] - b[0]); for (const [, p, geo, k] of land) { trace(geo(), k, true); g.fillStyle = fill(p.k); g.fill('evenodd'); }
  each('water', (p, geo, k) => { trace(geo(), k, true); g.fillStyle = C.water; g.fill('evenodd'); });
  each('land', (p, geo, k) => { if (p.k === 'pier') { trace(geo(), k, true); g.fillStyle = C.plaza; g.fill('evenodd'); } });
  if (z >= 14) each('path', (p, geo, k) => { if (p.k === 'sidewalk' || p.k === 'crosswalk' || p.s === 't') return; trace(geo(), k); g.strokeStyle = C.path; g.lineWidth = Math.max(1, 2.6 / m); g.stroke(); });
  if (z >= 12) each('rail', (p, geo, k) => { if (p.s === 't') return; trace(geo(), k); g.strokeStyle = C.rail; g.lineWidth = Math.max(1, 3 / m); g.stroke(); });
  const roads = []; each('road', (p, geo, k) => { if (p.s !== 't') roads.push([(p.s === 'b' ? 100 : 0) + (p.w || 4), p, geo(), k]); }); roads.sort((a, b) => a[0] - b[0]);
  const wide = (p) => Math.max(HOLD.has(p.c) ? 1 : p.c === 'motorway' || p.c === 'trunk' ? 2.4 : p.c === 'primary' ? 2 : 1.2, ((p.w || 4) * (z >= 14 ? 0.92 : 1.1)) / m);
  if (z >= 13) for (const [, p, r, k] of roads) { trace(r, k); g.strokeStyle = C.edge; g.lineWidth = wide(p) + Math.max(1.5, 2.4 / m); g.lineCap = p.s === 'b' ? 'butt' : 'round'; g.stroke(); } g.lineCap = 'round';
  for (const [, p, r, k] of roads) { trace(r, k); g.strokeStyle = p.c === 'motorway' || p.c === 'trunk' ? C.highway : p.c === 'primary' || p.c === 'secondary' ? C.major : HOLD.has(p.c) ? '#4a525c' : p.c === 'pedestrian' ? '#59626d' : C.road; g.lineWidth = wide(p); g.stroke(); }
  // names: places from their own layer, streets on their longest piece in this tile
  each('label', (p, geo, k) => { const q = geo()[0][0]; if (q.x < 0 || q.y < 0 || q.x * k >= px || q.y * k >= px) return; names.push({ k: p.k, name: p.name, r: p.r || 50, x: (q.x * k) / px, y: (q.y * k) / px }); });
  if (z >= 14) { const by = new Map(); for (const [, p, r, k] of roads) if (p.name && !HOLD.has(p.c)) for (const l of r) { let len = 0; for (let i = 1; i < l.length; i++) len += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); len *= k; const o = by.get(p.name); if (!o || len > o.len) by.set(p.name, { len, l, k, w: p.w || 6 }); }
    for (const [name, o] of by) { let s = o.len / 2; for (let i = 1; i < o.l.length; i++) { const a = o.l[i - 1], b = o.l[i], d = Math.hypot(b.x - a.x, b.y - a.y) * o.k; if (s > d) { s -= d; continue; } const f = d ? s / d : 0, x = ((a.x + (b.x - a.x) * f) * o.k) / px, y = ((a.y + (b.y - a.y) * f) * o.k) / px; if (x > 0 && y > 0 && x < 1 && y < 1) names.push({ k: 'street', name, r: 60 - Math.min(20, o.w), x, y, a: Math.atan2(b.y - a.y, b.x - a.x), len: o.len / px }); break; } } }
  return names;
}
