// The map store and one function that draws any map view: minimap or phone.
import { OX, OY, MERC_PER_M, tileToLocal } from '../../geo.js';
import { paintTile } from './paint.js';
import { createWork } from '../work.js';
import { shorten } from './format.js';
import { onLegs } from './climb.js';
import { hills } from '../../height.js';
const felt = (way) => (hills.on ? onLegs(way, hills.wide) : way); // the far picture of the ground: one file that is there anyway
export function createMapStore({ base, low }) {
  const w = createWork(() => new Worker(new URL('./nav.worker.js', import.meta.url), { type: 'module' })), wait = new Map(), tiles = new Map(); let n = 0, clock = 0; w.postMessage({ base });
  w.onmessage = ({ data: d }) => { const p = wait.get(d.id); if (!p) return; wait.delete(d.id); d.error ? p[1](new Error(d.error)) : p[0](d); };
  const ask = (q) => new Promise((a, b) => { const id = ++n; wait.set(id, [a, b]); w.postMessage({ ...q, id }); }), PX = low ? 768 : 1024, ROOM = (low ? 60 : 130) * 1e6; let held = 0; // ROOM: bytes of finished pictures that are kept; four for each pixel
  /** Pixels along the side of a tile, and metres they cover. */
  const size = (z) => (z === 15 && !low ? 1536 : PX), fine = (z) => size(z) / (926.4 * 2 ** (15 - z));
  function tile(z, x, y, load = true) {
    if (z < 8 || x < 0 || y < 0) return null; const k = `${z}/${x}/${y}`; let t = tiles.get(k); if (t) { t.used = ++clock; return t.bmp ? t : null; } if (!load) return null;
    t = { bmp: null, names: [], used: ++clock }; tiles.set(k, t); const px = size(z);
    ask({ do: 'tile', z, x, y, px }).then((d) => { if (d.r) Object.assign(t, d.r); else { const c = document.createElement('canvas'); c.width = c.height = px; t.names = paintTile(c.getContext('2d'), d.raw, z, px, d.sub, d.houses); t.bmp = c; } t.bytes = px * px * 4; held += t.bytes; api.version++; }).catch(() => setTimeout(() => tiles.delete(k), 4000));
    if (held > ROOM) { const old = [...tiles].filter((q) => q[1].bmp && q[1].used < clock - 60).sort((a, b) => a[1].used - b[1].used); for (const [q, o] of old) { if (held < ROOM * 0.85) break; o.bmp.close?.(); held -= o.bytes; tiles.delete(q); } }
    return null;
  }
  const api = { version: 0, tile, fine, route: (from, to) => ask({ do: 'route', from, to }).then((d) => felt(d.r)), drive: (from, to, h, bike = !!h?.bike) => ask({ do: 'drive', from, to, h, bike }).then((d) => d.r), /** Several ways to choose from. o: { h, z, at: ms, most } */ ways: (by, from, to, o = {}) => ask({ do: 'ways', by, from, to, ...o }).then((d) => { if (by === 'walk') d.r?.forEach(felt); return d.r; }), /** What is useful nearby: { food, pharmacy, park }, each { name, x, y, d } or null. */ near: (at) => ask({ do: 'near', at }).then((d) => d.r), /** The street under the wheels: { name, one, wrong, cls, kind, limit, edge } or null. */ where: (at, h, z) => ask({ do: 'where', at, h, z }).then((d) => d.r), spot: (at) => ask({ do: 'spot', at }).then((d) => d.r), /** Without raised roads and tunnels: they could not be loaded. */ flat() { w.postMessage({ flat: true }); }, dispose() { w.terminate(); } }; return api;
}
/** view: centre x, y in metres, mpp metres per CSS pixel, rot: map turned so that this heading is up; cx, cy: where the centre goes on screen. */
export function view(v) {
  const a = (v.rot ?? Math.PI / 2) - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), k = 1 / v.mpp; // turn by -a, then flip y
  return { ...v, a, k, to: (x, y, o = [0, 0]) => { const dx = x - v.x, dy = y - v.y; o[0] = v.cx + (dx * c + dy * s) * k; o[1] = v.cy - (-dx * s + dy * c) * k; return o; }, from: (px, py) => { const X = (px - v.cx) / k, Y = -(py - v.cy) / k; return [v.x + X * c - Y * s, v.y + X * s + Y * c]; } };
}
export function drawTiles(g, store, V, w, h) {
  // the zoom at which a pixel of the picture is a pixel of the screen, or nearly; not more pictures at a time than a screen needs
  const need = (Math.max(1.7, V.dpr || 1.8) / V.mpp) * 0.8, R = Math.hypot(Math.max(V.cx, w - V.cx), Math.max(V.cy, h - V.cy)) * V.mpp; let z = 9; while (z < 17 && store.fine(z) < need) z++; while (z > 9 && (2 * R) / (926.4 * 2 ** (15 - z)) > (z > 15 ? 4 : 6)) z--; const n = 2 ** z, X = (x) => Math.floor((OX + x * MERC_PER_M) * n), Y = (y) => Math.floor((OY - y * MERC_PER_M) * n), seen = [];
  g.save(); g.translate(V.cx, V.cy); g.rotate(V.a); g.scale(V.k, V.k);
  const put = (zz, i, j) => { const t = store.tile(zz, i, j, zz === z); if (!t) return false; const o = tileToLocal(zz, i, j), e = 0.6 * V.mpp; g.drawImage(t.bmp, o.x0 - V.x, V.y - o.y0, o.size + e, o.size + e); return t; };
  const i0 = X(V.x - R), i1 = X(V.x + R), j0 = Y(V.y + R), j1 = Y(V.y - R); if ((i1 - i0 + 1) * (j1 - j0 + 1) < 60) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { let t = put(z, i, j); if (!t) { for (let d = 1; d < 6 && z - d > 8; d++) { const o = tileToLocal(z, i, j); g.save(); g.beginPath(); g.rect(o.x0 - V.x, V.y - o.y0, o.size, o.size); g.clip(); const q = put(z - d, i >> d, j >> d); g.restore(); if (q) break; } } else seen.push([t, tileToLocal(z, i, j)]); }
  g.restore(); return seen;
}
/** The next turn on the line: a white bend with a head, over the coloured line. pts: the line ahead; at: [x, y] of the turn; reach: metres before and after it. */
export function drawTurn(g, V, pts, at, reach, width) {
  let k = -1, bd = 400; for (let i = 0; i < pts.length; i += 2) { const d = (pts[i] - at[0]) ** 2 + (pts[i + 1] - at[1]) ** 2; if (d < bd) { bd = d; k = i; } if (i > 600 && k >= 0) break; } if (k < 0) return; const cut = (dir) => { const o = []; let l = reach, x = pts[k], y = pts[k + 1]; for (let i = k + dir * 2; i >= 0 && i < pts.length && l > 0; i += dir * 2) { const d = Math.hypot(pts[i] - x, pts[i + 1] - y); if (!d) continue; const f = Math.min(1, l / d); x += (pts[i] - x) * f; y += (pts[i + 1] - y) * f; o.push([x, y]); l -= d; } return o; };
  const L = [...cut(-1).reverse(), [pts[k], pts[k + 1]], ...cut(1)]; if (L.length < 2) return; const P = L.map((p) => V.to(p[0], p[1])), e = P[P.length - 1]; let b = P[0]; for (let i = P.length - 2; i >= 0; i--) if (Math.hypot(P[i][0] - e[0], P[i][1] - e[1]) > width * 0.8) { b = P[i]; break; } const a = Math.atan2(e[1] - b[1], e[0] - b[0]), h = width * 1.7;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'butt'; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = width; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.translate(e[0], e[1]); g.rotate(a); g.beginPath(); g.moveTo(h * 0.95, 0); g.lineTo(-h * 0.15, h * 0.8); g.lineTo(-h * 0.15, -h * 0.8); g.closePath(); g.fill(); g.restore();
}
export function drawPath(g, V, pts, color, width, dash, from = 0) {
  g.save(); g.lineJoin = g.lineCap = 'round'; const q = [0, 0]; g.beginPath(); for (let i = from; i < pts.length; i += 2) { V.to(pts[i], pts[i + 1], q); i === from ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); }
  g.setLineDash([]); g.strokeStyle = 'rgba(10,12,16,.75)'; g.lineWidth = width + 3; if (!dash) g.stroke(); g.strokeStyle = color; g.lineWidth = width; if (dash) g.setLineDash(dash); g.stroke(); g.restore();
}
const SIZES = { boro: [15, 700], town: [12, 600], hood: [11.5, 700], park: [11, 500], water: [11, 500], poi: [10.5, 500], street: [10.5, 500] };
/** taken: [x, y, half width, half height] on the screen where something else stands already. */
export function drawNames(g, V, seen, font, taken = []) {
  const boxes = taken.slice(), all = [], q = [0, 0]; for (const [t, o] of seen) for (const n of t.names) all.push([n, o.x0 + n.x * o.size, o.y0 - n.y * o.size, n.len * o.size]);
  const rank = { boro: 0, town: 1, hood: 2, park: 3, water: 4, street: 5, poi: 6 }; all.sort((a, b) => rank[a[0].k] - rank[b[0].k] || a[0].r - b[0].r); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let count = 0; for (const [n, x, y, len] of all) {
    if (count > 70) break; if ((n.k === 'poi' && V.mpp > 1.3) || (n.k === 'street' && V.mpp > 2.6) || (n.k === 'boro' && V.mpp < 9) || (n.k === 'hood' && V.mpp < 0.9)) continue; V.to(x, y, q); const [size, wt] = SIZES[n.k] || SIZES.poi, text = n.k === 'hood' || n.k === 'boro' ? n.name.toUpperCase() : n.k === 'street' ? shorten(n.name) : n.name; g.font = `${wt} ${size}px ${font}`; const w = g.measureText(text).width; if (n.k === 'street' && len / V.mpp < w * 0.8) continue;
    let a = n.a ? n.a + V.a : 0; if (n.k !== 'street') a = 0; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; const bw = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * size) / 2 + 5, bh = (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * size) / 2 + 4;
    if (boxes.some((b) => Math.abs(b[0] - q[0]) < b[2] + bw && Math.abs(b[1] - q[1]) < b[3] + bh)) continue; boxes.push([q[0], q[1], bw, bh]); count++;
    g.save(); g.translate(q[0], q[1]); g.rotate(a); g.lineWidth = 3; g.strokeStyle = 'rgba(20,24,29,.85)'; g.strokeText(text, 0, 0); g.fillStyle = { park: '#9fc7a8', water: '#7fb2cc', poi: '#b9c0ca', street: '#dfe4ea', hood: '#a9b2bd' }[n.k] || '#eef1f4'; g.fillText(text, 0, 0); g.restore();
  }
}
export { shorten };
