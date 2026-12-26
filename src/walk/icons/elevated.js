// The elevated lines as one sees them from the street: riveted posts with curved brackets, plate girders across the road and under every rail,
// ties with daylight between them, footways with pipe railings, stations with their houses and the landings of the street stairs.
// Everything stands where structure.js puts it (same posts, tracks and platforms); its plain slab steps aside near the walker.
import * as THREE from 'three';
import { lines } from '../../live/structure.js';
import { BRIDGES, place } from '../../city/spans.js';
import { Mason, material, surface, decal } from './kit.js';
import { hills } from '../../height.js'; import { dataUrl } from '../../city/source.js';
import { DARK_HIGH } from './steel.js';

const PI = Math.PI, BASE = import.meta.env?.BASE_URL || '/';
const Z = { rail: 8.32, tie: 8.17, seat: 7.97, foot: 6.87, girder: 7.72, low: 6.42 }; // top of rail, top and underside of the ties, underside of the track girders, cross girders
const STAIR = { run: 9, top: 5.7, land: 2.2, w: 1.95 }; // the street stairs of entrances.js: length, height of the landing, its length and width

let made = null;
function surfaces() {
  if (made) return made;
  const st = { kind: 'paint', layer: 13, rough: 0.62, c: '#737f70', joint: '#737f70', rust: 0.55 }, dark = '#35322d';
  const lace = decal('el lacing', 96, 192, (g, w, h) => { g.strokeStyle = '#fff'; g.lineWidth = w * 0.13; g.beginPath(); for (const s of [0, 1]) { g.moveTo(s ? w : 0, 0); g.lineTo(s ? 0 : w, h / 2); g.lineTo(s ? w : 0, h); } g.stroke(); g.fillStyle = '#888'; for (const [x, y] of [[0.5, 0.25], [0.5, 0.75], [0.04, 0.5], [0.96, 0.5]]) { g.beginPath(); g.arc(x * w, y * h, w * 0.045, 0, 7); g.fill(); } });
  const cross = decal('el bracing', 256, 164, (g, w, h) => { g.lineWidth = h * 0.062; g.strokeStyle = '#ddd'; g.beginPath(); g.moveTo(0, h * 0.04); g.lineTo(w, h * 0.96); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(0, h * 0.96); g.lineTo(w, h * 0.04); g.stroke(); g.fillStyle = '#eee'; g.fillRect(w * 0.44, h * 0.38, w * 0.12, h * 0.24); g.fillStyle = '#888'; for (const a of [-1, 1]) for (const b of [-1, 1]) { g.beginPath(); g.arc(w * (0.5 + a * 0.04), h * (0.5 + b * 0.08), h * 0.016, 0, 7); g.fill(); } });
  const pickets = decal('el pickets', 256, 100, (g, w, h) => { g.fillStyle = '#fff'; for (let i = 0; i < 10; i++) g.fillRect((i + 0.39) * w * 0.1, 0, w * 0.022, h); });
  const ties = decal('el ties', 256, 256, (g, w, h) => { const p = w / 8; for (let i = 0; i < 8; i++) { g.fillStyle = ['#fff', '#ddd', '#eee', '#d2d2d2'][i % 4]; g.fillRect(i * p + p * 0.2, 0, p * 0.58, h); } });
  made = {
    web: surface('el web', { ...st, carve: ['girder', 1.25, 1.1, 0.03] }), web2: surface('el cross web', { ...st, carve: ['girder', 1.1, 1.3, 0.03] }), low: surface('el low web', { ...st, carve: ['girder', 1.5, 0.5, 0.02] }),
    flange: surface('el flange', { ...st, carve: ['rivets', 0.36, 0.13, 0.03], rust: 0.8 }), plain: surface('el plate', { ...st }), post: surface('el post', { ...st, carve: ['rivets', 0.42, 0.14, 0.03], rust: 0.45 }), lace: surface('el lacing', { ...st, kind: 'decal', relief: 6, rough: 0.7 }), inner: surface('el inside', { ...st, c: '#434a42' }),
    tie: surface('el tie', { kind: 'paint', c: '#4d443b', layer: 14, rough: 0.92, vary: 0.2 }), ties: surface('el far ties', { kind: 'decal', c: '#4d443b', joint: '#4d443b', relief: 6, rough: 0.92 }), plank: surface('el planks', { kind: 'paint', c: '#77706a', layer: 14, rough: 0.9, carve: ['rolls', 1, 0.22, 0.012] }),
    rail: surface('el rail', { kind: 'paint', c: '#4b362a', layer: 13, rough: 0.7 }), shine: surface('el rail head', { kind: 'glass', c: '#c3c6c8', metal: 1, rough: 0.28 }), cover: surface('el third rail', { kind: 'paint', c: '#b09a6a', layer: 14, rough: 0.8 }),
    foot: surface('el footing', { tone: 0, c: '#8d8a83', block: [0, 0], layer: 6, relief: 0.8, soot: 0.7 }), conc: surface('el concrete', { c: '#a39e93', block: [6.1, 9], jw: 0.012, layer: 6, soot: 0.9 }), edge: surface('el yellow', { kind: 'paint', c: '#e3b62c', layer: 4, rough: 0.75 }),
    green: surface('el green', { kind: 'paint', c: '#3a5a49', layer: 4, rough: 0.5, rust: 0.2 }), ribs: surface('el ribbed', { kind: 'paint', c: '#3a5a49', layer: 4, rough: 0.5, carve: ['reeds', 0.2, 1, 0.05], rust: 0.25 }), roof: surface('el roof', { kind: 'paint', c: '#767c77', layer: 4, rough: 0.7, carve: ['reeds', 0.26, 1, 0.07], rust: 0.5 }),
    screen: surface('el screen', { kind: 'paint', c: '#c9c3a8', layer: 4, rough: 0.6, win: { y0: 0.1, h: 1.2, w: 1.14, d: 0.05, mx: 2, my: 2, fw: 0.06, bw: 0.035, frame: '#3a5a49', glass: '#9fb0ab', refl: 0.06, blind: 0.35, lit: 1, room: 0.9 } }),
    house: surface('el house', { kind: 'paint', c: '#3a5a49', layer: 4, rough: 0.5, rust: 0.2, win: { strip: 1.28, n: 1, y0: 1.02, h: 0.98, w: 1.2, d: 0.09, mx: 2, my: 2, fw: 0.05, bw: 0.04, frame: '#24443a', glass: '#7f8f8c', refl: 0.07, blind: 0.25, lit: 0.95, room: 1.5 } }), lamp: surface('el lamp', { kind: 'decal', c: '#fff6e0', joint: '#fff6e0' }),
    lamps: surface('el lamp shade', { kind: 'paint', c: '#d9d6c8', layer: 4, rough: 0.5 }), fence: surface('el fence', { kind: 'decal', c: '#3a5a49', joint: '#3a5a49', relief: 6, rough: 0.5 }), K: { lace, ties, cross, pickets },
  };
  return made;
}

// ---------------------------------------------------------------- where things are, sorted into squares
/** Pieces of the lines per square: tracks { x, y, dx, dy, l, s } (start, direction, length, distance along the track) and edges of the deck. */
export function sort(L) {
  const S = L.CELL, tracks = new Map(), edges = new Map(), posts = new Map(), all = [], add = (m, k, o) => (m.get(k) || m.set(k, []).get(k)).push(o);
  const run = (m, x, y, X, Y, s, extra) => { const l = Math.hypot(X - x, Y - y); if (l < 0.02) return; const dx = (X - x) / l, dy = (Y - y) / l, T = [0, l]; for (const [a, d] of [[x, dx], [y, dy]]) if (Math.abs(d) > 1e-9) for (let i = Math.ceil(Math.min(a, a + d * l) / S); i * S < Math.max(a, a + d * l); i++) T.push((i * S - a) / d); T.sort((a, b) => a - b);
    for (let i = 0; i + 1 < T.length; i++) { const a = T[i], b = T[i + 1]; if (b - a < 0.02) continue; const m2 = (a + b) / 2; add(m, `${Math.floor((x + dx * m2) / S)},${Math.floor((y + dy * m2) / S)}`, { x: x + dx * a, y: y + dy * a, dx, dy, l: b - a, s: s + a, ...extra }); } };
  L.tracks.forEach((f, id) => { let s = 0; for (let i = 0; i + 3 < f.length; i += 2) { run(tracks, f[i], f[i + 1], f[i + 2], f[i + 3], s, { id }); s += Math.hypot(f[i + 2] - f[i], f[i + 3] - f[i + 1]); } });
  L.decks.forEach((D, id) => { for (const r of D) for (let i = 0, s = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; run(edges, r[i], r[i + 1], r[j], r[j + 1], s, { id }); s += Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); } });
  for (let i = 0; i < L.columns.length; i += 2) { const o = { i: i / 2, x: L.columns[i], y: L.columns[i + 1] }; all.push(o); add(posts, `${Math.floor(o.x / S)},${Math.floor(o.y / S)}`, o); }
  const around = (m, x, y) => { const a = Math.floor(x / S), b = Math.floor(y / S), o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of m.get(`${a + i},${b + j}`) || []) o.push(q); return o; };
  /** Nearest track to a point: its direction and the way to it. */
  const near = (x, y, max = 30) => { let b = max, r = null; for (const t of around(tracks, x, y)) { const u = Math.max(0, Math.min(t.l, (x - t.x) * t.dx + (y - t.y) * t.dy)), X = t.x + t.dx * u, Y = t.y + t.dy * u, d = Math.hypot(X - x, Y - y); if (d < b) { b = d; r = { t, d, X, Y }; } } return r; };
  const mate = new Map(); /** The post on the other side of the street that carries the same girder. */
  function partner(c) {
    if (mate.has(c.i)) return mate.get(c.i); let r = null; const n = near(c.x, c.y, 9); if (n) { const { dx, dy } = n.t; let nx = -dy, ny = dx; if ((n.X - c.x) * nx + (n.Y - c.y) * ny < 0) { nx = -nx; ny = -ny; } let b = 1e9; for (const q of around(posts, c.x, c.y)) { if (q === c) continue; const a = Math.abs((q.x - c.x) * dx + (q.y - c.y) * dy), w = (q.x - c.x) * nx + (q.y - c.y) * ny; if (w < 3 || w > 34 || a > 8) continue; const k = a * 2 + w; if (k < b) { b = k; r = q; } } r = { post: r, nx, ny, dx, dy }; }
    mate.set(c.i, r); return r;
  }
  return { tracks, edges, posts, near, partner, around };
}

// ---------------------------------------------------------------- steelwork
/** Cut-out picture seen from both sides: three corners of a flat piece (start, end of the width, end of the height). */
function both(M, sid, uv, a, b, d) { const c = [0, 1, 2].map((i) => b[i] + d[i] - a[i]); M.use(sid).quad(a, b, c, d, { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] }).quad(b, a, d, c, { uv: [[uv[2], uv[1]], [uv[0], uv[1]], [uv[0], uv[3]], [uv[2], uv[3]]] }); }
/** Rolled or riveted I-beam along +x of the frame: web of height h, flanges w wide. x0 .. x1, lower edge at z0. */
function beam(M, S, x0, x1, z0, h, w, web, { t = 0.045, top = true } = {}) {
  M.push(0, 0, z0); M.use(web); M.quad([x0, -0.03, 0], [x1, -0.03, 0], [x1, -0.03, h], [x0, -0.03, h], { uv: [[x0, 0], [x1, 0], [x1, h], [x0, h]] }).quad([x1, 0.03, 0], [x0, 0.03, 0], [x0, 0.03, h], [x1, 0.03, h], { uv: [[-x1, 0], [-x0, 0], [-x0, h], [-x1, h]] });
  const plate = (z, up) => { M.use(S.flange); const q = (Z1, a) => (a > 0 ? [[x0, -w / 2, Z1], [x1, -w / 2, Z1], [x1, w / 2, Z1], [x0, w / 2, Z1]] : [[x0, w / 2, Z1], [x1, w / 2, Z1], [x1, -w / 2, Z1], [x0, -w / 2, Z1]]), k = 0.36 / w, uv = (a) => [[-a * w * k * 0.5, x0], [-a * w * k * 0.5, x1], [a * w * k * 0.5, x1], [a * w * k * 0.5, x0]]; M.quad(...q(z, -1), { uv: uv(1) }).quad(...q(z + t, 1), { uv: uv(1) }); M.use(S.plain).quad([x0, -w / 2, z], [x1, -w / 2, z], [x1, -w / 2, z + t], [x0, -w / 2, z + t]).quad([x1, w / 2, z], [x0, w / 2, z], [x0, w / 2, z + t], [x1, w / 2, z + t]); void up; };
  plate(0, false); if (top) plate(h - t, true); M.pop();
}
/** Post under the end of a cross girder, own frame: +x towards the other side of the street, +y along the line. */
function post(M, S, laced, n) {
  const a = 0.21, b = 0.23, z0 = 0.42, z1 = Z.low;
  M.use(S.foot); if (n) M.sweep([[-0.44, -0.44], [0.44, -0.44], [0.44, 0.44], [-0.44, 0.44]], [[0, -0.1], [0, 0.34], [-0.12, 0.44]], { closed: true }).cap([-0.32, -0.32, 0.32, -0.32, 0.32, 0.32, -0.32, 0.32], 0.44); else M.box(-0.44, -0.44, -0.1, 0.44, 0.44, 0.4);
  if (!n) { M.use(laced ? S.inner : S.post).box(-a, -b, z0, a, b, z1, 'bt'); return; }
  if (laced) { // two channels joined by crossed bars
    for (const s of [-1, 1]) { const x = s * a; M.use(S.post); M.box(Math.min(x, x - s * 0.02), -b, z0, Math.max(x, x - s * 0.02), b, z1, 'bt'); for (const y of [-1, 1]) M.use(S.plain).box(Math.min(x, x - s * 0.1), Math.min(y * b, y * (b - 0.02)), z0, Math.max(x, x - s * 0.1), Math.max(y * b, y * (b - 0.02)), z1, 'bt'); }
    const k = 11, h = (z1 - 0.5 - z0 - 0.5) / k; M.use(S.lace); for (const r of [0, PI]) { M.push(0, 0, 0, r); for (let i = 0; i < k; i++) { const uv = S.K.lace, z = z0 + 0.5 + i * h; M.quad([-a, -b - 0.008, z], [a, -b - 0.008, z], [a, -b - 0.008, z + h], [-a, -b - 0.008, z + h], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] }).quad([a, -b + 0.012, z], [-a, -b + 0.012, z], [-a, -b + 0.012, z + h], [a, -b + 0.012, z + h], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] }); } M.pop(); }
    M.use(S.post); for (const [p, q] of [[z0, z0 + 0.5], [z1 - 0.5, z1]]) M.box(-a, -b - 0.012, p, a, b + 0.012, q, 'btew');
  } else { M.use(S.post).box(-a, -b, z0, a, b, z1, 'bt'); M.use(S.plain); for (const x of [-1, 1]) for (const y of [-1, 1]) M.box(x * a - 0.05, y * (b + 0.012) - 0.012, z0, x * a + 0.05, y * (b + 0.012) + 0.012, z1, 'bt'); }
  M.use(S.plain).box(-a - 0.1, -b - 0.1, z0, a + 0.1, b + 0.1, z0 + 0.05, 'b').box(-a - 0.06, -b - 0.06, z1 - 0.05, a + 0.06, b + 0.06, z1, 't');
}
/** Curved bracket in the corner between a post and what it carries: from (0, 0) outwards along +x and down, thickness across y. */
function bracket(M, S, r, t, seg) {
  const P = Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * PI * 0.5; return [r - Math.sin(a) * r * 0.94, -r + Math.cos(a) * r * 0.94]; }); M.use(S.plain); // concave towards the open side
  for (let i = 0; i < seg; i++) { const [x0, z0] = P[i], [x1, z1] = P[i + 1]; M.tri([0, -t, 0], [x1, -t, z1], [x0, -t, z0]).tri([0, t, 0], [x0, t, z0], [x1, t, z1]); M.quad([x1, -0.09, z1], [x1, 0.09, z1], [x0, 0.09, z0], [x0, -0.09, z0]); if (seg > 3) M.quad([x0, -0.09, z0 + 0.02], [x0, 0.09, z0 + 0.02], [x1, 0.09, z1 + 0.02], [x1, -0.09, z1 + 0.02]); }
}
const inside = (st, x, y, pad = 0) => st.some((s) => { const u = (x - s.x) * s.dx + (y - s.y) * s.dy, v = (x - s.x) * s.dy - (y - s.y) * s.dx; return Math.abs(u) < s.H + pad && (s.isl ? v < 0.5 && v > -5.4 : v > 0.5 && v < 7); });

/** One square of the line. own: pieces of track and edge that somebody standing up there sees built already (tunnel.js): only the steel below them is drawn. */
export function square(M, S, G, L, key, n, own = null) {
  const st = L.stations.filter((s) => s.el);
  for (const t of G.tracks.get(key) || []) { // everything under and on one track
    const mine = own?.has(t), off = Math.round(t.s / 5) * 5, x0 = t.s - off, x1 = x0 + t.l; M.push(t.x - t.dx * x0, t.y - t.dy * x0, 0, Math.atan2(t.dy, t.dx)); // the pattern of stiffeners runs on from square to square
    for (const s of [-1, 1]) { M.push(0, s * 0.82, 0); beam(M, S, x0, x1, Z.foot, Z.seat - Z.foot, 0.36, S.web); M.pop(); if (mine) continue; const y = s * 0.75; M.use(S.rail); M.quad([x0, y - 0.04, Z.tie], [x1, y - 0.04, Z.tie], [x1, y - 0.04, Z.rail], [x0, y - 0.04, Z.rail]).quad([x1, y + 0.04, Z.tie], [x0, y + 0.04, Z.tie], [x0, y + 0.04, Z.rail], [x1, y + 0.04, Z.rail]).quad([x0, y + 0.07, Z.tie], [x1, y + 0.07, Z.tie], [x1, y - 0.07, Z.tie], [x0, y - 0.07, Z.tie]); M.use(S.shine).quad([x0, y - 0.036, Z.rail], [x1, y - 0.036, Z.rail], [x1, y + 0.036, Z.rail], [x0, y + 0.036, Z.rail]); }
    if (!mine) { M.use(S.cover).box(x0, 1.36, 8.46, x1, 1.62, 8.52, 'ew'); if (n) M.use(S.rail).box(x0, 1.44, 8.3, x1, 1.5, 8.42, 'ewt'); }
    if (n) {
      if (!mine) for (let i = Math.ceil(x0 / 0.5); i * 0.5 < x1; i++) { const x = i * 0.5, w = (i % 5 + 5) % 5 === 0 ? 1.75 : 1.32; M.seed = (i * 37) & 255; M.use(S.tie).box(x - 0.11, -w, Z.seat, x + 0.11, w, Z.tie, 't'); } M.seed = 0;
      for (let i = Math.floor(x0 / 2.5); i * 2.5 < x1; i++) { const x = i * 2.5; if (x < x0 || x + 2.5 > x1 + 0.3) continue; both(M, S.lace, S.K.cross, [x, 0.8, 7.0], [x + 2.5, 0.8, 7.0], [x, -0.8, 7.0]); if (i % 2 === 0) both(M, S.lace, S.K.cross, [x, 0.8, 7.0], [x, -0.8, 7.0], [x, 0.8, 7.85]); }
    } else if (!mine) { M.use(S.ties); const uv = S.K.ties; for (let x = Math.floor(x0 / 4) * 4; x < x1; x += 4) { const a = Math.max(x0, x), b = Math.min(x1, x + 4), u0 = uv[0] + ((a - x) / 4) * (uv[2] - uv[0]), u1 = uv[0] + ((b - x) / 4) * (uv[2] - uv[0]); if (b - a < 0.01) continue; M.quad([a, 1.4, 8.05], [b, 1.4, 8.05], [b, -1.4, 8.05], [a, -1.4, 8.05], { uv: [[u0, uv[1]], [u1, uv[1]], [u1, uv[3]], [u0, uv[3]]] }).quad([a, -1.4, 8.1], [b, -1.4, 8.1], [b, 1.4, 8.1], [a, 1.4, 8.1], { uv: [[u0, uv[1]], [u1, uv[1]], [u1, uv[3]], [u0, uv[3]]] }); } }
    M.pop();
  }
  for (const c of G.posts.get(key) || []) {
    const p = G.partner(c), laced = Math.floor(Math.sin(Math.floor(c.x / 900) * 12.9 + Math.floor(c.y / 900) * 7.2) * 100) % 3 === 0; if (!p) { M.push(c.x, c.y, 0, 0.5); post(M, S, laced, n); M.pop(); continue; }
    const q = p.post, ex = q ? q.x - c.x : p.nx * 7, ey = q ? q.y - c.y : p.ny * 7, l = Math.hypot(ex, ey), a = Math.atan2(ey, ex); M.push(c.x, c.y, 0, a); post(M, S, laced, n);
    if (n) { M.push(0.23, 0, Z.low); bracket(M, S, 1.35, 0.03, 5); M.pop(); M.push(-0.23, 0, Z.low, PI); bracket(M, S, 0.5, 0.03, 3); M.pop(); }
    if (!q || q.i > c.i || G.partner(q)?.post !== c) { // one of the two draws the girder
      beam(M, S, -0.62, l + (q ? 0.62 : 0), Z.low, Z.girder - Z.low, 0.44, S.web2); if (n) { M.use(S.plain); for (const x of [-0.62, l + 0.62]) M.box(x - 0.02, -0.22, Z.low, x + 0.02, 0.22, Z.girder, ''); }
    } M.pop();
  }
  for (const e of G.edges.get(key) || []) { if (own?.has(e)) continue; // footway along the edge, on brackets, with its railing
    const mx = e.x + (e.dx * e.l) / 2, my = e.y + (e.dy * e.l) / 2, t = G.near(mx, my, 14); if (!t || Math.abs(t.t.dx * e.dx + t.t.dy * e.dy) < 0.75) continue; const off = Math.round(e.s / 2.5) * 2.5, x0 = e.s - off, x1 = x0 + e.l, plat = inside(st, mx, my, 2); M.push(e.x - e.dx * x0, e.y - e.dy * x0, 0, Math.atan2(e.dy, e.dx));
    M.use(S.low).push(0, 0, 7.7).quad([x0, 0, 0], [x1, 0, 0], [x1, 0, 0.5], [x0, 0, 0.5], { uv: [[x0, 0], [x1, 0], [x1, 0.5], [x0, 0.5]] }).pop(); M.use(S.plain).box(x0, 0, 7.7, x1, 0.12, 7.75, 'ewst').box(x0, 0, 8.12, x1, 0.12, 8.2, 'ews').quad([x1, 0.02, 7.75], [x0, 0.02, 7.75], [x0, 0.02, 8.12], [x1, 0.02, 8.12]);
    if (!plat) {
      M.use(S.plank).quad([x0, 0.12, 8.18], [x1, 0.12, 8.18], [x1, 0.92, 8.18], [x0, 0.92, 8.18]).quad([x0, 0.92, 8.13], [x1, 0.92, 8.13], [x1, 0.12, 8.13], [x0, 0.12, 8.13]).quad([x1, 0.92, 8.13], [x0, 0.92, 8.13], [x0, 0.92, 8.18], [x1, 0.92, 8.18]);
      M.use(S.green); for (const z of n ? [8.55, 8.92, 9.28] : [8.7, 9.28]) M.box(x0, 0.03, z - 0.022, x1, 0.075, z + 0.022, n ? 'ew' : 'ewtn'); for (let i = Math.ceil(x0 / 2.5); i * 2.5 < x1; i++) { const x = i * 2.5; M.box(x - 0.03, 0.02, 8.2, x + 0.03, 0.085, 9.32, n ? 'b' : 'btn'); if (n) M.use(S.plain).box(x - 0.045, 0.12, 7.86, x + 0.045, Math.max(1, t.d - 0.85), 8.12, '').use(S.green); }
    } M.pop();
  }
}

// ---------------------------------------------------------------- stations
/** Platform of one direction with its windscreen and roof, own frame: x along the track, y = distance from the track's middle to the platform's side. */
function platform(M, S, s, n) {
  M.push(s.x, s.y, 0, Math.atan2(s.dy, s.dx)); const side = s.isl ? 1 : -1, { H, C0, z } = s, T = z + 1.05, Y = (v) => side * v, bx = (x0, v0, z0, x1, v1, z1, skip = 'b') => M.box(x0, Math.min(Y(v0), Y(v1)), z0, x1, Math.max(Y(v0), Y(v1)), z1, skip), w1 = s.isl ? 4.2 : 5.2;
  M.use(S.conc); bx(-H, 1.75, T - 0.2, H, w1, T, ''); M.use(S.edge); bx(-H, 1.72, T - 0.03, H, 2.3, T + 0.02, 'b'); // slab, yellow strip
  for (const v of s.isl ? [2.1] : [2.1, 4.9]) { M.push(0, Y(v), 0); beam(M, S, -H, H, T - 0.78, 0.58, 0.24, S.low, { top: false }); M.pop(); } const k = n ? 4 : 8; for (let x = -H + 1; x <= H; x += k) { M.use(S.plain); bx(x - 0.07, 1.75, T - 0.5, x + 0.07, w1 + 0.25, T - 0.2, 't'); M.bar([x, Y(w1 - 0.3), T - 0.55], [x, Y(1.0), Math.max(7.2, z - 1.45)], 0.11, 0.13); } // struts back to the track girder
  if (!s.isl) {
    M.use(S.ribs); bx(-C0, 5.1, T - 0.25, C0, 5.22, T + 1.1, ''); const m = Math.round((2 * C0) / 3), P = (2 * C0) / m; const face = (v, flip) => { const a = [-C0, Y(v)], b = [C0, Y(v)], [p, q] = flip ? [b, a] : [a, b]; M.use(S.screen).wall(p[0], p[1], q[0], q[1], T + 1.1, T + 2.5, { n: m * 2, rows: 1 }); }; if (side < 0) { face(5.2, false); face(5.12, true); } else { face(5.2, true); face(5.12, false); }
    M.use(S.green); bx(-C0, 5.06, T + 2.5, C0, 5.26, T + 2.68, ''); bx(-C0, 5.06, T + 1.04, C0, 5.26, T + 1.14, ''); for (let i = 0; i <= m; i++) { const x = -C0 + i * P; bx(x - 0.08, 5.02, T - 0.6, x + 0.08, 5.3, T + 3.35, 'bt'); }
    for (const q of [-1, 1]) for (let i = 0, c = Math.floor((H - C0) / 2.4); i <= c; i++) { const x = q * (C0 + i * 2.4); bx(x - 0.045, 5.1, T, x + 0.045, 5.19, T + 1.16, 'b'); } for (const q of [-1, 1]) { const a = Math.min(q * C0, q * H), b = Math.max(q * C0, q * H); bx(a, 5.12, T + 1.04, b, 5.18, T + 1.1, ''); bx(a, 5.13, T + 0.14, b, 5.17, T + 0.19, ''); for (let i = 0, k = Math.max(1, Math.round((b - a) / 3)); i < k; i++) { const p = a + ((b - a) * i) / k, r = a + ((b - a) * (i + 1)) / k; both(M, S.fence, S.K.pickets, [p, Y(5.15), T + 0.18], [r, Y(5.15), T + 0.18], [p, Y(5.15), T + 1.05]); } }
  }
  // roof on posts with brackets, lamps beyond it
  const r0 = T + 3.35; M.use(S.roof).quad([-C0, side < 0 ? Y(5.5) : Y(1.9), r0 + (side < 0 ? 0.02 : 0.2)], [C0, side < 0 ? Y(5.5) : Y(1.9), r0 + (side < 0 ? 0.02 : 0.2)], [C0, side < 0 ? Y(1.9) : Y(5.5), r0 + (side < 0 ? 0.2 : 0.02)], [-C0, side < 0 ? Y(1.9) : Y(5.5), r0 + (side < 0 ? 0.2 : 0.02)]).quad([-C0, side < 0 ? Y(1.9) : Y(5.5), r0 + (side < 0 ? 0.12 : -0.06)], [C0, side < 0 ? Y(1.9) : Y(5.5), r0 + (side < 0 ? 0.12 : -0.06)], [C0, side < 0 ? Y(5.5) : Y(1.9), r0 + (side < 0 ? -0.06 : 0.12)], [-C0, side < 0 ? Y(5.5) : Y(1.9), r0 + (side < 0 ? -0.06 : 0.12)]);
  M.use(S.green); bx(-C0, 1.84, r0 - 0.12, C0, 1.92, r0 + 0.24, ''); bx(-C0, 5.46, r0 - 0.12, C0, 5.54, r0 + 0.06, ''); bx(-C0, 3.2, r0 - 0.1, C0, 3.36, r0 + 0.05, 't');
  for (let x = -C0 + 3; x <= C0 - 2; x += 6) { M.use(S.green); bx(x - 0.09, 3.2, T, x + 0.09, 3.38, r0, 'bt'); if (n) for (const v of [-1, 1]) { M.push(x, Y(3.29) + v * 0.08, r0 - 0.1, (v * PI) / 2); bracket(M, S, 0.85, 0.025, 3); M.pop(); } M.use(S.green); bx(x - 0.05, 1.9, r0 - 0.08, x + 0.05, 5.5, r0 + 0.02, 't'); }
  for (let x = -H + 6; x <= H; x += 12) if (Math.abs(x) > C0) { M.use(S.green); bx(x - 0.05, 4.65, T, x + 0.05, 4.75, T + 3.95, 'bt'); M.use(S.lamps).turn([[0.24, T + 3.92], [0.2, T + 4.05], [0.05, T + 4.2]], n ? 10 : 5, { x, y: Y(4.7) }); }
  M.pop();
}
/** The house under the tracks where one pays: floor on beams, ribbed lower half, a band of windows, boards above. */
function house(M, S, h, n) {
  M.push(h.x, h.y, 0, Math.atan2(h.dy, h.dx)); const l = 9, w = h.w - 0.06, z0 = h.z0, z1 = h.z1, R = [-l, -w, l, -w, l, w, -l, w], H = z1 - z0; for (let i = 0; i < 4; i++) { const a = [R[i * 2], R[i * 2 + 1]], j = ((i + 1) % 4) * 2, b = [R[j], R[j + 1]]; M.use(S.house).wall(a[0], a[1], b[0], b[1], z0, z1, { n: Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)), rows: 1 }); }
  M.use(S.ribs); const g = [-l, -w, l, -w, l, w, -l, w]; M.sweep(g, [[0.03, z0 - 0.02], [0.03, z0 + 0.94]], { closed: true, vz: true }); M.use(S.green).sweep(g, [[0, z0 + 0.92], [0.09, z0 + 0.94], [0.09, z0 + 1.0], [0, z0 + 1.02]], { closed: true }).sweep(g, [[0, z0 + 2.02], [0.07, z0 + 2.04], [0.07, z0 + 2.14], [0, z0 + 2.16]], { closed: true }).sweep(g, [[0, z1 - 0.25], [0.16, z1 - 0.1], [0.16, z1], [0, z1 + 0.02]], { closed: true });
  M.use(S.plain).cap(R, z0 - 0.02, true); for (let x = -l + 0.2; x <= l; x += n ? 2.2 : 4.4) { M.push(x, 0, 0, PI / 2); beam(M, S, -w - 0.12, w + 0.12, z0 - 0.38, 0.36, 0.18, S.low, { top: false }); M.pop(); } for (const y of [-w + 0.3, w - 0.3]) { M.push(0, y, 0); beam(M, S, -l - 0.1, l + 0.1, z0 - 0.62, 0.3, 0.2, S.low, { top: false }); M.pop(); }
  for (let x = -l; x <= l + 0.1; x += 4.5) for (const y of [-w, w]) M.use(S.green).box(x - 0.09, y - 0.09, z0 - 0.4, x + 0.09, y + 0.09, z1, 'bt'); void H; M.pop();
}
/** Covered landing at the head of a street stair and the bridge from it into the station. e: [x, y, heading] of the stair's foot. */
function landing(M, S, e, G, n) {
  const c = Math.cos(e[2]), s = Math.sin(e[2]), a = STAIR.run, b = a + STAIR.land + 0.25, w = STAIR.w / 2 + 0.12, z = STAIR.top, top = z + 2.65, mx = e[0] + (c * (a + b)) / 2, my = e[1] + (s * (a + b)) / 2, t = G.near(mx, my, 24); if (!t || t.d < 1.2) return;
  const box = (l0, l1, w0, w1, open) => { // walls with windows on three or four sides, floor and roof
    const R = [l0, w0, l1, w0, l1, w1, l0, w1]; M.use(S.plain).cap(R, z - 0.18, true); M.use(S.conc).cap(R, z); for (let i = 0; i < 4; i++) { if (open.includes(i)) continue; const j = (i + 1) % 4, p = [R[i * 2], R[i * 2 + 1]], q = [R[j * 2], R[j * 2 + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.round(L / 1.4)); M.use(S.house).wall(...p, ...q, z - 0.16, top, { n: k, rows: 1 }); M.wall(...q, ...p, z, top, { n: k, rows: 1 }); M.use(S.ribs).wall(p[0], p[1], q[0], q[1], z - 0.2, z + 0.86); M.use(S.green); }
    const o = [l0 - 0.2, w0 - 0.2, l1 + 0.2, w0 - 0.2, l1 + 0.2, w1 + 0.2, l0 - 0.2, w1 + 0.2]; M.use(S.green).walls(o, top - 0.02, top + 0.16); M.use(S.roof).cap(o, top + 0.16); M.use(S.green).cap(o, top - 0.02, true); for (const [x, y] of [[l0, w0], [l1, w0], [l1, w1], [l0, w1]]) M.box(x - 0.08, y - 0.08, z - 0.2, x + 0.08, y + 0.08, top, 'bt'); };
  M.push(e[0], e[1], 0, e[2]); box(a - 0.02, b, -w, w, [3]); M.use(S.plain); for (const x of [a + 0.15, b - 0.15]) M.box(x - 0.08, -w - 0.05, z - 0.45, x + 0.08, w + 0.05, z - 0.18, ''); for (const y of [-w + 0.1, w - 0.1]) { M.use(S.post).box(b - 0.3, y - 0.1, 0.1, b - 0.1, y + 0.1, z - 0.45, 'bt'); M.use(S.foot).box(b - 0.45, y - 0.25, -0.1, b + 0.05, y + 0.25, 0.3); } M.pop();
  const L = t.d - 4.7; if (L > 1.3) { M.push(mx, my, 0, Math.atan2(t.Y - my, t.X - mx)); box(0.9, L + 0.35, -1.05, 1.05, [1, 3]); for (let x = 2; x < L; x += 2.4) M.use(S.plain).box(x - 0.08, -1.1, z - 0.45, x + 0.08, 1.1, z - 0.18, ''); M.pop(); } void n;
}

// ---------------------------------------------------------------- around the walker
export function createElevated({ low = false } = {}) {
  const group = new THREE.Group(), near = low ? 20 : 56, reach = low ? 130 : 250, made = new Map(); let L = null, G = null, S = null, stairs = null, asked = false, frame = 0;
  // squares along a great bridge: there the tracks lie in the bridge itself (bridges.js), high above the plain ones of the map
  const over = new Set(); for (const b of BRIDGES) if (b.rails) for (let t = b.from; t <= (b.rails.el ? b.rails.to : b.to); t += 6) for (let o = -16; o <= 16; o += 8) { const p = place(b, t, o); over.add(`${Math.floor(p[0] / 64)},${Math.floor(p[1] / 64)}`); }
  /** The steel is drawn for rails 8.32 m above the street; here it takes the height at which the trains really run. */
  function raise(p) { for (let i = 0; i < p.length; i += 3) if (p[i + 2] > 0.45) p[i + 2] += (0.28 + L.lift(p[i], p[i + 1])) * Math.min(1, (p[i + 2] - 0.45) / (Z.low - 0.45)); }
  /** On the hills the corners hold their height over the sea. Squares: posts stand in the ground, everything from the cross girders up goes with the rails; platforms and the houses below them go with the rails as a whole; a landing keeps its foot on the street and its floor level with the house. */
  function sea(p, how, x, y) {
    const H = L.lift.high, g0 = hills.true(x, y), up = how === 'e' ? H(x, y) - 8.6 : 0;
    for (let i = 0; i < p.length; i += 3) { const X = p[i], Y = p[i + 1], z = p[i + 2]; if (how === 's') p[i + 2] = z + H(X, Y) - 8.6; else if (how === 'e') p[i + 2] = z > 0.45 ? z + up + (g0 - up) * (1 - Math.min(1, (z - 0.45) / 4.8)) : hills.true(X, Y) + z - 0.4; else { const k = Math.max(0, Math.min(1, (z - 0.45) / (Z.low - 0.45))), h = hills.true(X, Y); p[i + 2] = z > 0.45 ? (h + z) * (1 - k) + (z + 0.28 + H(X, Y) - 8.6) * k : h + z - (z < 0.05 ? 0.4 : 0); } }
  }
  const HOW = { s: 's', h: 's', e: 'e' };
  function build(key, n, f, x, y, cell) { const high = hills.on && !!L.lift.high; if (high && !hills.settled(x, y, 100)) return undefined; const M = new Mason({ near: n, low }); f(M, n); if (!M.i.length) return null; const p = M.p; if (high) sea(p, cell ? '' : HOW[key[0]], x, y); else if (cell) raise(p); for (let i = 0; i < p.length; i += 3) { p[i] -= x; p[i + 1] -= y; } const m = new THREE.Mesh(M.done(), material({ low, high })); m.position.set(x, y, 0); if (high) { m.customDepthMaterial = DARK_HIGH(); m.geometry.computeBoundingSphere(); m.geometry.boundingSphere.radius += 45; } m.castShadow = m.receiveShadow = true; m.userData.cast = 0b1111; m.name = `elevated ${key}`; m.visible = false; group.add(m); return m; }
  const middle = (t) => [t.x + (t.dx * t.l) / 2, t.y + (t.dy * t.l) / 2];
  function gather(x, y, way) { // what stands within reach: squares, platforms, houses, landings
    mine = []; const C = L.CELL, want = []; for (let i = Math.floor((x - reach) / C); i <= Math.floor((x + reach) / C); i++) for (let j = Math.floor((y - reach) / C); j <= Math.floor((y + reach) / C); j++) { const k = `${i},${j}`; if (over.has(k) || (!G.tracks.has(k) && !G.posts.has(k) && !G.edges.has(k))) continue; const d = Math.hypot(Math.max(i * C - x, 0, x - (i + 1) * C), Math.max(j * C - y, 0, y - (j + 1) * C)); if (d > reach) continue;
      let own = null, name = k; if (way) { const l = [...(G.tracks.get(k) || []), ...(G.edges.get(k) || [])], b = l.map((t) => way.has(...middle(t))); if (b.includes(true)) { own = new Set(l.filter((_, q) => b[q])); name += '|' + BigInt('0b1' + b.map(Number).join('')).toString(36); } }
      want.push({ key: name, cell: k, d, x: (i + 0.5) * C, y: (j + 0.5) * C, f: (M, n) => square(M, S, G, L, k, n, own) }); }
    for (const s of L.stations) if (s.el) { const u = Math.max(-s.H, Math.min(s.H, (x - s.x) * s.dx + (y - s.y) * s.dy)), d = Math.hypot(s.x + s.dx * u - x, s.y + s.dy * u - y); if (d >= reach) continue; if (way?.has(s.x, s.y)) { mine.push(s); continue; } want.push({ key: 's' + s.key, st: s, d, x: s.x, y: s.y, f: (M, n) => platform(M, S, s, n) }); }
    for (const h of L.houses) { const d = Math.max(0, Math.hypot(h.x - x, h.y - y) - 9); if (d < reach) want.push({ key: 'h' + h.key, st: h, d, x: h.x, y: h.y, f: (M, n) => house(M, S, h, n) }); }
    if (stairs) for (const e of stairs) { const d = Math.hypot(e[0] - x, e[1] - y); if (d < Math.min(reach, 180)) want.push({ key: `e${e[0]},${e[1]}`, d, x: e[0], y: e[1], f: (M, n) => landing(M, S, e, G, n) }); }
    return want.sort((a, b) => a.d - b.d);
  }
  let want = [], at = [1e9, 1e9], mine = [], known; // mine: stations whose platforms are built around the viewer
  return {
    group,
    update(x, y) {
      if (lines.now !== L) { L = lines.now; G = null; } if (!L) return; if (L.riding) { group.visible = false; return; } const way = L.way; if (way === null) return;
      if (!G) { S = surfaces(); G = sort(L); } if (!asked) { asked = true; fetch(dataUrl(`${BASE}data/stations.json`)).then((r) => r.json()).then((d) => { stairs = d.entrances.filter((e) => e[3] % 10 === 3).map((e) => e.slice(0, 3)); at = [1e9, 1e9]; }).catch(() => {}); }
      L.early?.(); frame++; if (Math.hypot(x - at[0], y - at[1]) > 4 || way?.key !== known) { at = [x, y]; known = way?.key; want = gather(x, y, way); for (const w of want) w.n = w.d < near * (made.get(w.key)?.lod === 1 ? 1.15 : 1); }
      let busy = false; const cells = new Set(over), gone = [...mine]; for (const w of want) {
        let m = made.get(w.key); if (!m) made.set(w.key, (m = { mesh: [undefined, undefined], lod: -1 })); const k = w.n ? 1 : 0; if (m.mesh[k] === undefined && !busy) { m.mesh[k] = build(w.key, w.n, w.f, w.x, w.y, w.cell); busy = true; }
        const use = m.mesh[k] !== undefined ? k : m.mesh[1 - k] !== undefined ? 1 - k : -1; m.used = frame; m.lod = use; if (use < 0) continue; m.mesh.forEach((q, i) => { if (q) q.visible = i === use; }); if (w.cell) cells.add(w.cell); if (w.st) gone.push(w.st);
      }
      for (const [k, m] of made) if (m.used !== frame) { m.mesh.forEach((q) => { if (q) q.visible = false; }); if (frame - (m.used || 0) > 1500) { for (const q of m.mesh) if (q) { q.removeFromParent(); q.geometry.dispose(); } made.delete(k); } }
      group.visible = true; if (cells.size || gone.length) L.gone(cells, gone, x, y);
    },
    stats() { let t = 0, n = 0; for (const m of group.children) if (m.visible) { t += m.geometry.index.count / 3; n++; } return { pieces: n, triangles: t }; },
    dispose() { for (const m of [...group.children]) { m.removeFromParent(); m.geometry.dispose(); } made.clear(); },
  };
}
