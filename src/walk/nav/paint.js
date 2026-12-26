// Paints map tiles as flat, dark pictures for the minimap and the phone. Works in a worker or on the page.
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
export const C = { ground: '#262b32', water: '#17384d', park: '#2b4a37', sand: '#5b5440', plaza: '#30363e', lot: '#2c3138', yard: '#262e32', campus: '#2c3038', road: '#66707c', major: '#8a94a1', highway: '#b9955a', path: '#4d5964', rail: '#434a53', edge: '#1b1f25', house: '#30363f', wall: '#3d4550', under: '#4b5561', way: 'rgba(232,238,245,.62)' };
const GREEN = new Set(['park', 'grass', 'garden', 'golf', 'wood', 'scrub', 'wetland', 'cemetery', 'dirt', 'rock', 'playground', 'track']), HOLD = new Set(['service', 'unknown']);
const fill = (k) => (GREEN.has(k) ? C.park : k === 'sand' ? C.sand : k === 'pier' || k === 'plaza' ? C.plaza : k === 'pitch' ? '#33563f' : k === 'parking' ? C.lot : k === 'yard' ? C.yard : C.campus);
const KM = 926.4; // metres across a zoom 15 tile

/** Draws a tile into a square of px pixels and returns the names on it: [{ k, name, r, x, y, a }] with x, y from 0 to 1. Closer than zoom 15 there is no data of its own: sub = [column, row, how many side by side] is the part of the tile to draw, sharp at any size.
 *  houses: [rings, ...] of the whole tile, x and y from 0 to 1. */
export function paintTile(g, data, z, px0, sub = null, houses = null) {
  const m = (KM * 2 ** (15 - z)) / px0, parts = sub ? sub[2] : 1, px = px0 * parts, near = z >= 16; // m: metres per pixel; px: the whole zoom 15 tile in pixels
  if (sub) g.setTransform(1, 0, 0, 1, -sub[0] * px0, -sub[1] * px0); const inside = (x, y) => { if (sub) { x = x * parts - sub[0]; y = y * parts - sub[1]; } return x >= 0 && y >= 0 && x < 1 && y < 1 ? [x, y] : null; };
  g.fillStyle = C.ground; g.fillRect(0, 0, px, px); g.lineJoin = g.lineCap = 'round'; const names = []; if (!data) return names;
  const v = new VectorTile(new PbfReader(new Uint8Array(data)));
  const each = (name, fn) => { const L = v.layers[name]; if (!L) return; const k = px / L.extent; for (let i = 0; i < L.length; i++) { const f = L.feature(i); fn(f.properties, () => f.loadGeometry(), k, f); } };
  const trace = (rings, k, close) => { g.beginPath(); for (const r of rings) { r.forEach((p, i) => (i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k))); if (close) g.closePath(); } };
  const land = []; each('land', (p, geo, k) => { if (p.k !== 'industrial' && p.k !== 'pier') land.push([p.o || 0, p, geo, k]); }); land.sort((a, b) => a[0] - b[0]); for (const [, p, geo, k] of land) { trace(geo(), k, true); g.fillStyle = fill(p.k); g.fill('evenodd'); }
  each('water', (p, geo, k) => { trace(geo(), k, true); g.fillStyle = C.water; g.fill('evenodd'); });
  each('land', (p, geo, k) => { if (p.k === 'pier') { trace(geo(), k, true); g.fillStyle = C.plaza; g.fill('evenodd'); } });
  if (houses) { g.beginPath(); for (const h of houses) for (const r of h) { for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * px, r[i + 1] * px) : g.moveTo(r[0] * px, r[1] * px); g.closePath(); } g.fillStyle = C.house; g.fill('nonzero'); g.strokeStyle = C.wall; g.lineWidth = Math.max(1, 0.7 / m); g.stroke(); }
  if (z >= 14) each('path', (p, geo, k) => { if (p.k === 'sidewalk' || p.s === 't' || (p.k === 'crosswalk' && !near)) return; trace(geo(), k); g.strokeStyle = C.path; if (p.k === 'crosswalk') { g.setLineDash([0.7 / m, 0.8 / m]); g.lineCap = 'butt'; } g.lineWidth = Math.max(1, (p.k === 'crosswalk' ? 2.4 : 2.6) / m); if (p.k !== 'crosswalk') g.stroke(); g.setLineDash([]); g.lineCap = 'round'; });
  if (z >= 12) each('rail', (p, geo, k) => { if (p.s === 't') return; trace(geo(), k); g.strokeStyle = C.rail; g.lineWidth = Math.max(1, 3 / m); g.stroke(); });
  // roads by their height: tunnels below everything and only hinted at, then the ground, then each bridge over what it crosses
  const roads = [], tubes = []; each('road', (p, geo, k) => { const t = p.s === 't'; if (t && HOLD.has(p.c)) return; (t ? tubes : roads).push([(p.s === 'b' ? Math.max(1, p.l || 1) : Math.max(0, p.l || 0)) * 100 + (p.w || 4), p, geo(), k]); }); const rise = (a, b) => a[0] - b[0]; roads.sort(rise);
  const wide = (p) => Math.max(HOLD.has(p.c) ? 1 : p.c === 'motorway' || p.c === 'trunk' ? 2.4 : p.c === 'primary' ? 2 : 1.2, ((p.w || 4) * (z >= 14 ? 0.92 : 1.1)) / m), tint = (p) => (p.c === 'motorway' || p.c === 'trunk' ? C.highway : p.c === 'primary' || p.c === 'secondary' ? C.major : HOLD.has(p.c) ? '#4a525c' : p.c === 'pedestrian' ? '#59626d' : C.road);
  if (z >= 12) for (const [, p, r, k] of tubes) { trace(r, k); g.lineCap = 'butt'; g.globalAlpha = 0.55; g.strokeStyle = tint(p); g.lineWidth = wide(p); g.stroke(); g.globalAlpha = 1; g.strokeStyle = C.ground; g.lineWidth = Math.max(1, wide(p) - Math.max(2, 2.6 / m)); g.stroke(); g.lineCap = 'round'; }
  for (let i = 0; i < roads.length; ) { const lev = Math.floor(roads[i][0] / 100); let j = i; while (j < roads.length && Math.floor(roads[j][0] / 100) === lev) j++;
    if (z >= 13) for (let n = i; n < j; n++) { const [, p, r, k] = roads[n]; trace(r, k); g.strokeStyle = C.edge; g.lineWidth = wide(p) + (p.s === 'b' ? Math.max(2.5, 3.4 / m) : Math.max(1.5, 2.4 / m)); g.lineCap = p.s === 'b' ? 'butt' : 'round'; g.stroke(); } g.lineCap = 'round';
    for (let n = i; n < j; n++) { const [, p, r, k] = roads[n]; trace(r, k); g.strokeStyle = tint(p); g.lineWidth = wide(p); g.stroke(); } i = j; }
  // which way a one-way street runs, close by
  if (near) { g.strokeStyle = C.way; g.lineWidth = Math.max(1.2, 0.62 / m); g.lineCap = g.lineJoin = 'round'; const step = 46 / m, a = 1.7 / m; for (const [, p, r, k] of roads) { if (!p.one || HOLD.has(p.c) || (p.w || 4) < 3.5) continue; for (const l of r) { let s = step * 0.5; for (let i = 1; i < l.length; i++) { const x = l[i - 1].x * k, y = l[i - 1].y * k, dx = l[i].x * k - x, dy = l[i].y * k - y, d = Math.hypot(dx, dy); if (!d) continue; const c = dx / d, n = dy / d; while (s < d) { const X = x + c * s, Y = y + n * s; s += step; if (!inside(X / px, Y / px)) continue; g.beginPath(); g.moveTo(X - c * a - n * a, Y - n * a + c * a); g.lineTo(X + c * a, Y + n * a); g.lineTo(X - c * a + n * a, Y - n * a - c * a); g.stroke(); } s -= d; } } } }
  // names: places from their own layer, streets on their longest piece in this tile
  each('label', (p, geo, k) => { const q = geo()[0][0], at = inside((q.x * k) / px, (q.y * k) / px); if (at) names.push({ k: p.k, name: p.name, r: p.r || 50, x: at[0], y: at[1] }); });
  if (z >= 14) { const by = new Map(); for (const [, p, r, k] of roads) if (p.name && !HOLD.has(p.c)) for (const l of r) { let len = 0; for (let i = 1; i < l.length; i++) len += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); len *= k; const o = by.get(p.name); if (!o || len > o.len) by.set(p.name, { len, l, k, w: p.w || 6 }); }
    for (const [name, o] of by) { let s = o.len / 2; for (let i = 1; i < o.l.length; i++) { const a = o.l[i - 1], b = o.l[i], d = Math.hypot(b.x - a.x, b.y - a.y) * o.k; if (s > d) { s -= d; continue; } const f = d ? s / d : 0, x = ((a.x + (b.x - a.x) * f) * o.k) / px, y = ((a.y + (b.y - a.y) * f) * o.k) / px, at = inside(x, y); if (at) names.push({ k: 'street', name, r: 60 - Math.min(20, o.w), x: at[0], y: at[1], a: Math.atan2(b.y - a.y, b.x - a.x), len: o.len / px0 }); break; } } }
  if (sub) g.setTransform(1, 0, 0, 1, 0, 0); return names;
}
