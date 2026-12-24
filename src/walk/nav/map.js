// The map store and one function that draws any map view: minimap or phone.
import { OX, OY, MERC_PER_M, tileToLocal } from '../../geo.js';
import { paintTile } from './paint.js';
import { createWork } from '../work.js';
export function createMapStore({ base, low }) {
  const w = createWork(() => new Worker(new URL('./nav.worker.js', import.meta.url), { type: 'module' })), wait = new Map(), tiles = new Map(); let n = 0, clock = 0; w.postMessage({ base });
  w.onmessage = ({ data: d }) => { const p = wait.get(d.id); if (!p) return; wait.delete(d.id); d.error ? p[1](new Error(d.error)) : p[0](d); };
  const ask = (q) => new Promise((a, b) => { const id = ++n; wait.set(id, [a, b]); w.postMessage({ ...q, id }); }), PX = low ? 768 : 1024, KEEP = low ? 40 : 90;
  function tile(z, x, y, load = true) {
    if (z < 8 || x < 0 || y < 0) return null; const k = `${z}/${x}/${y}`; let t = tiles.get(k); if (t) { t.used = ++clock; return t.bmp ? t : null; } if (!load) return null;
    t = { bmp: null, names: [], used: ++clock }; tiles.set(k, t); const px = z === 15 && !low ? 1536 : PX;
    ask({ do: 'tile', z, x, y, px }).then((d) => { if (d.r) Object.assign(t, d.r); else { const c = document.createElement('canvas'); c.width = c.height = px; t.names = paintTile(c.getContext('2d'), d.raw, z, px); t.bmp = c; } api.version++; }).catch(() => setTimeout(() => tiles.delete(k), 4000));
    if (tiles.size > KEEP) { const old = [...tiles].filter((q) => q[1].bmp).sort((a, b) => a[1].used - b[1].used).slice(0, tiles.size - KEEP); for (const [q, o] of old) { o.bmp.close?.(); tiles.delete(q); } }
    return null;
  }
  const api = { version: 0, tile, route: (from, to) => ask({ do: 'route', from, to }).then((d) => d.r), drive: (from, to, h) => ask({ do: 'drive', from, to, h }).then((d) => d.r), spot: (at) => ask({ do: 'spot', at }).then((d) => d.r), dispose() { w.terminate(); } }; return api;
}
/** view: centre x, y in metres, mpp metres per CSS pixel, rot: map turned so that this heading is up; cx, cy: where the centre goes on screen. */
export function view(v) {
  const a = (v.rot ?? Math.PI / 2) - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), k = 1 / v.mpp; // turn by -a, then flip y
  return { ...v, a, k, to: (x, y, o = [0, 0]) => { const dx = x - v.x, dy = y - v.y; o[0] = v.cx + (dx * c + dy * s) * k; o[1] = v.cy - (-dx * s + dy * c) * k; return o; }, from: (px, py) => { const X = (px - v.cx) / k, Y = -(py - v.cy) / k; return [v.x + X * c - Y * s, v.y + X * s + Y * c]; } };
}
export function drawTiles(g, store, V, w, h) {
  const z = Math.max(9, Math.min(15, Math.round(Math.log2(926.4 / (V.mpp * 560)) + 15))), R = Math.hypot(Math.max(V.cx, w - V.cx), Math.max(V.cy, h - V.cy)) * V.mpp, n = 2 ** z, X = (x) => Math.floor((OX + x * MERC_PER_M) * n), Y = (y) => Math.floor((OY - y * MERC_PER_M) * n), seen = [];
  g.save(); g.translate(V.cx, V.cy); g.rotate(V.a); g.scale(V.k, V.k);
  const put = (zz, i, j) => { const t = store.tile(zz, i, j, zz === z); if (!t) return false; const o = tileToLocal(zz, i, j), e = 0.6 * V.mpp; g.drawImage(t.bmp, o.x0 - V.x, V.y - o.y0, o.size + e, o.size + e); return t; };
  const i0 = X(V.x - R), i1 = X(V.x + R), j0 = Y(V.y + R), j1 = Y(V.y - R); if ((i1 - i0 + 1) * (j1 - j0 + 1) < 60) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { let t = put(z, i, j); if (!t) { for (let d = 1; d < 5 && z - d > 8; d++) { const o = tileToLocal(z, i, j); g.save(); g.beginPath(); g.rect(o.x0 - V.x, V.y - o.y0, o.size, o.size); g.clip(); const q = put(z - d, i >> d, j >> d); g.restore(); if (q) break; } } else seen.push([t, tileToLocal(z, i, j)]); }
  g.restore(); return seen;
}
export function drawPath(g, V, pts, color, width, dash, from = 0) {
  g.save(); g.lineJoin = g.lineCap = 'round'; const q = [0, 0]; g.beginPath(); for (let i = from; i < pts.length; i += 2) { V.to(pts[i], pts[i + 1], q); i === from ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); }
  g.setLineDash([]); g.strokeStyle = 'rgba(10,12,16,.75)'; g.lineWidth = width + 3; if (!dash) g.stroke(); g.strokeStyle = color; g.lineWidth = width; if (dash) g.setLineDash(dash); g.stroke(); g.restore();
}
const SIZES = { boro: [15, 700], town: [12, 600], hood: [11.5, 700], park: [11, 500], water: [11, 500], poi: [10.5, 500], street: [10.5, 500] };
export function drawNames(g, V, seen, font) {
  const boxes = [], all = [], q = [0, 0]; for (const [t, o] of seen) for (const n of t.names) all.push([n, o.x0 + n.x * o.size, o.y0 - n.y * o.size, n.len * o.size]);
  const rank = { boro: 0, town: 1, hood: 2, park: 3, water: 4, street: 5, poi: 6 }; all.sort((a, b) => rank[a[0].k] - rank[b[0].k] || a[0].r - b[0].r); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let count = 0; for (const [n, x, y, len] of all) {
    if (count > 70) break; if ((n.k === 'poi' && V.mpp > 1.3) || (n.k === 'street' && V.mpp > 2.6) || (n.k === 'boro' && V.mpp < 9) || (n.k === 'hood' && V.mpp < 0.9)) continue; V.to(x, y, q); const [size, wt] = SIZES[n.k] || SIZES.poi, text = n.k === 'hood' || n.k === 'boro' ? n.name.toUpperCase() : n.k === 'street' ? shorten(n.name) : n.name; g.font = `${wt} ${size}px ${font}`; const w = g.measureText(text).width; if (n.k === 'street' && len / V.mpp < w * 0.8) continue;
    let a = n.a ? n.a + V.a : 0; if (n.k !== 'street') a = 0; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; const bw = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * size) / 2 + 5, bh = (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * size) / 2 + 4;
    if (boxes.some((b) => Math.abs(b[0] - q[0]) < b[2] + bw && Math.abs(b[1] - q[1]) < b[3] + bh)) continue; boxes.push([q[0], q[1], bw, bh]); count++;
    g.save(); g.translate(q[0], q[1]); g.rotate(a); g.lineWidth = 3; g.strokeStyle = 'rgba(20,24,29,.85)'; g.strokeText(text, 0, 0); g.fillStyle = { park: '#9fc7a8', water: '#7fb2cc', poi: '#b9c0ca', street: '#dfe4ea', hood: '#a9b2bd' }[n.k] || '#eef1f4'; g.fillText(text, 0, 0); g.restore();
  }
}
const SHORT = [[/\b(\d+)(?:st|nd|rd|th)\b/gi, '$1'], [/\bStreet\b/g, 'St'], [/\bAvenue\b/g, 'Av'], [/\bBoulevard\b/g, 'Blvd'], [/\bPlace\b/g, 'Pl'], [/\bRoad\b/g, 'Rd'], [/\bSquare\b/g, 'Sq'], [/\bParkway\b/g, 'Pkwy'], [/\bExpressway\b/g, 'Expy'], [/^West /, 'W '], [/^East /, 'E '], [/^North /, 'N '], [/^South /, 'S '], [/\bDrive\b/g, 'Dr'], [/\bLane\b/g, 'Ln'], [/\bBrookyln\b/g, 'Brooklyn'], [/ \/ .*/, '']];
export const shorten = (s) => { for (const [a, b] of SHORT) s = s.replace(a, b); return s; };
