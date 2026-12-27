// Mason's kit for the famous buildings: walls with real arches, mouldings swept round corners, columns, carved figures, and one material
// whose pixels know about window recesses, piers, frames, blinds and lit rooms, so that a tower needs few triangles and still looks built.
import { WIND } from '../gfx/wind.js';
import * as THREE from 'three';
import earcut from 'earcut';
import { W, HEAD, OUT2 } from '../shade.js';
import { GLSL_MAT, MAT, TONES } from '../mat/index.js';
import { rgb } from '../mat/tones.js';
import { flooding } from './flood.js';

// ---------------------------------------------------------------- surfaces: one row of numbers each, read by the shader
const TX = 14, ROWS = 1024, table = new Float32Array(TX * ROWS * 4), names = new Map(), specs = [];
const lin = (c) => (typeof c === 'string' ? rgb(c) : c);
/** Carved patterns the shader can draw. */
export const CARVE = { none: 0, flutes: 1, rosette: 2, egg: 3, leaves: 4, rustic: 5, key: 6, chevron: 7, wreath: 8, reeds: 9, diaper: 10, scales: 11, rolls: 12, slant: 13, girder: 14, rivets: 15, needles: 16, bolts: 17 };
/** A surface: kind stone, brick, paint, glass, decal or lace (steel one can see through: `lace` holds [cell width, height, bar, rim | posts every, post, rails every, rail | height of the sheet]). `win` describes window bays: see README of the shader below. Returns its number. */
export function surface(name, o) {
  if (names.has(name)) return names.get(name); const id = specs.length; if (id >= ROWS) throw new Error('too many surfaces'); names.set(name, id);
  const t = TONES.tones[o.tone ?? 0], c = lin(o.c ?? null) || t.c[0], c2 = o.c ? [c[0] * 0.8, c[1] * 0.78, c[2] * 0.76] : t.c[1] || c, kind = { stone: 0, brick: 1, paint: 2, glass: 3, decal: 4, lace: 5, road: 6 }[o.kind || (t.kind === 'brick' ? 'brick' : t.kind === 'stone' ? 'stone' : t.kind === 'none' ? 'stone' : 'paint')];
  const joint = lin(o.joint ?? null) || (t.joint?.length ? t.joint : [0.27, 0.24, 0.19]), block = o.block || t.block || [0, 0], w = o.win, f = table, b = id * TX * 4, put = (k, a) => a.forEach((v, i) => (f[b + k * 4 + i] = v));
  const sheet0 = kind > 1 && kind < 6 && o.tone == null; // paint and metal without a tone of the city's list: the smooth tile, hardly any relief
  put(0, [...c, kind]); put(1, [...(kind === 1 ? c2 : joint), o.layer ?? (sheet0 ? 4 : t.layer) ?? 3]); put(2, [block[0] || 1e3, block[1] || 1e3, block[0] ? o.jw ?? t.jw ?? 0.005 : 0, o.vary ?? t.vary ?? 0.04]); put(3, [o.relief ?? t.relief ?? (sheet0 ? 0.35 : 1), o.rough ?? t.rough ?? 1, o.soot ?? t.soot ?? 0.35, o.metal ?? (t.kind === 'metal' ? 1 : 0)]);
  const cv = o.carve || [0, 1, 1, 0]; put(4, [CARVE[cv[0]] ?? 0, cv[1], cv[2] ?? cv[1], cv[3] ?? 0.02]);
  if (w) {
    const sp = lin(w.span ?? null) || c, fr = lin(w.frame || '#2b2c2c'), gl = lin(w.glass || '#5c6a70');
    put(5, [w.strip || 0, w.d1 || 0, w.n || 1, w.gap || 0]); put(6, [w.y0 ?? 0.8, w.h ?? 1.8, w.d ?? 0.2, w.w ?? 1.2]); put(7, [w.mx || 1, w.my || 1, w.fw ?? 0.06, w.bw ?? 0.04]);
    put(8, [...gl, w.refl ?? 0.06]); put(9, [...sp, CARVE[w.carve?.[0]] ?? 0]); put(10, [...fr, w.fm ?? 0]); put(11, [w.blind ?? 0.45, w.lit ?? 0.35, w.room ?? 1, w.sm ?? 0]); // sm: how metallic the spandrels are
  } else put(5, kind === 4 ? [0, ...(o.glow || [0, 0]), 0] : [0, 0, 0, o.rust || 0]); // glow of a picture at night and by day; rust: how much of the paint has gone
  if (o.lace) for (let i = 0; i < 9; i++) f[b + 24 + i] = o.lace[i] || 0;
  if (o.road) for (let i = 0; i < 8; i++) f[b + 24 + i] = o.road[i] || 0; // carriageway: width, lanes, shoulder at its low side, at its high side | two ways, yellow line at the high side, -, -
  const fl = o.flood || [0, 0, 0]; put(12, [fl[0], fl[1], fl[2], o.band || (w?.shop ? -1 : 0)]); // flood: strength, from height, to height (metres above the street) of the light on the wall at night, height of a second row of lamps on the roof; band: how dark the wall is beside the windows, -1 a shop window with goods in it
  put(13, [...(lin(o.tint ?? null) || (fl[0] > 0 && fl[0] < 2 && fl[1] < 50 ? WARM : [1, 1, 1])), fl[3] || 0]); // tint: the colour of that light. Lamps in the street are warm unless told otherwise
  if (kind === 4 && o.behind) { put(6, [...lin(o.behind[0]), 1]); put(7, [o.behind[1] || 0, 0, 0, 0]); } // what shows through a cut out drawing, and how much it glows at night: far away both are drawn as one
  specs[id] = { name, ...o }; tex.needsUpdate = true; return id;
}
const tex = new THREE.DataTexture(table, TX, ROWS, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.unpackAlignment = 8;
const WARM = [1.18, 0.86, 0.5]; // 3000 K
/** How full the sheet of drawings is: pixels used of its height. */
export const sheetUse = () => (sky.reduce((m, q) => Math.max(m, q[1]), 0) + DEH - Math.min(...foot)) / DEH;
export const surfaceSpec = (id) => specs[id];

// ---------------------------------------------------------------- decals: inscriptions, clock faces, sign letters; drawn once on a canvas
const DEC = 2048, DEH = 3072, cells = [], sky = [[0, 0, DEC]], foot = [DEH, DEH]; let decTex = null; // sky: [x, how far down it is taken, width], from left to right; foot: long inscriptions pile up from the bottom in two columns
/** Reserves a strip of the sheet; draw(ctx, w, h) paints white on nothing (light = letters) or any colour. Returns [u0, v0, u1, v1]. */
export function decal(key, w, h, draw) {
  let c = cells.find((q) => q.key === key); if (c) return c.uv; const W = w + 4, H = h + 4; let x = -1, y = 1e9; // 4 pixels of air, so that small copies of the sheet do not run together
  const long = w > 900 && W <= DEC / 2, half = foot[0] >= foot[1] ? 0 : 1; if (long) { x = (half * DEC) / 2; y = foot[half] - H; } else for (let i = 0; i < sky.length; i++) { let t = 0, l = W; for (let k = i; l > 0 && k < sky.length; k++) { t = Math.max(t, sky[k][1]); l -= sky[k][2]; } if (l <= 0 && t < y) { y = t; x = sky[i][0]; } } // the place where it lies highest
  if (long ? y < Math.max(...sky.map((q) => q[1])) : y + H > Math.min(...foot)) { console.error(`famous buildings: no room for the drawing "${key}"`); return [0, 0, 0, 0]; }
  if (long) foot[half] = y; else { const L = sky.flatMap((q) => { const o = [], e = q[0] + q[2]; if (q[0] < x) o.push([q[0], q[1], Math.min(e, x) - q[0]]); if (e > x + W) { const a = Math.max(q[0], x + W); o.push([a, q[1], e - a]); } return o; }); L.push([x, y + H, W]); sky.splice(0, sky.length, ...L.sort((a, b) => a[0] - b[0])); }
  x += 2; y += 2; c = { key, x, y, w, h, draw, uv: [x / DEC, 1 - (y + h) / DEH, (x + w) / DEC, 1 - y / DEH] }; cells.push(c); if (decTex) paint(c); return c.uv;
}
/** Places taken so far, for the tests. */
export const drawings = cells;
function paint(c) { late.push(c); const g = decTex.image.getContext('2d'); if (c.pix) { g.putImageData(new ImageData(c.pix.data, c.pix.width, c.pix.height), c.x, c.y); return; } g.save(); g.translate(c.x, c.y); g.beginPath(); g.rect(0, 0, c.w, c.h); g.clip(); c.draw(g, c.w, c.h); g.restore(); }
function sheet() { if (decTex || typeof document === 'undefined') return decTex; const cv = document.createElement('canvas'); cv.width = DEC; cv.height = DEH; cv.getContext('2d', { willReadFrequently: true }); /* flush() reads what the page has drawn itself */ decTex = new THREE.CanvasTexture(cv); decTex.colorSpace = THREE.SRGBColorSpace; decTex.anisotropy = 8; decTex.premultiplyAlpha = false; for (const c of cells) paint(c); late.length = 0; decTex.needsUpdate = true; return decTex; }
const late = [], corner = new THREE.Vector2(); // drawn on the sheet, not on the card yet
/** The sheet between the page and the worker that builds the models (worker.js). One of them alone gives out the places: the page says how its sheet is taken, the worker answers with what it has added, and if the page has drawn something itself meanwhile the model is built once more. */
export const pages = {
  get size() { return cells.length; }, state: (from = -1) => ({ cells: cells.slice(Math.max(0, from)).map(({ key, x, y, w, h, uv, draw }) => (from >= 0 ? { key, x, y, w, h, uv, draw } : { key, x, y, w, h, uv })), sky: sky.map((q) => [...q]), foot: [...foot] }),
  take(s) { cells.splice(0, cells.length, ...s.cells); sky.splice(0, sky.length, ...s.sky.map((q) => [...q])); foot.splice(0, 2, ...s.foot); },
  /** What a drawing looks like, painted off the page. Its painter stays behind: a function cannot be sent. */
  pixels(c) { const { draw } = c; delete c.draw; if (typeof OffscreenCanvas === 'undefined') throw new Error('nothing to draw on'); const g = new OffscreenCanvas(c.w, c.h).getContext('2d', { willReadFrequently: true }); draw?.(g, c.w, c.h); const p = g.getImageData(0, 0, c.w, c.h); return { data: p.data, width: c.w, height: c.h }; },
  /** The page takes in what the worker has drawn. false: the sheet is not as the worker thought. */
  add(s, from) { if (from !== cells.length) return false; sky.splice(0, sky.length, ...s.sky); foot.splice(0, 2, ...s.foot); for (const c of s.cells) { cells.push(c); if (decTex) paint(c); } return true; },
  /** Sends what is new, one drawing at a time: the whole sheet is 25 MB. */
  flush(r) { if (!late.length) return; if (!r.properties.get(decTex).__webglTexture) { late.length = 0; decTex.needsUpdate = true; return; } const c = late.shift(), p = c.pix || decTex.image.getContext('2d').getImageData(c.x, c.y, c.w, c.h), t = new THREE.DataTexture(new Uint8Array(p.data.buffer, p.data.byteOffset, p.data.byteLength), c.w, c.h); r.copyTextureToTexture(t, decTex, null, corner.set(c.x, DEH - c.y - c.h)); },
};
/** The number of a surface as done() has packed it into the corners of a finished model, and the same corners with another number. */
export const sidOf = (s, v) => s[v] + 256 * ((s[v + 3] & 1) + 2 * (s[v + 1] & 1)), renumber = (s, of) => { for (let v = 0; v < s.length; v += 4) { const id = of.get(sidOf(s, v)); s[v] = id & 255; s[v + 1] = (s[v + 1] & 254) | (id >> 9); s[v + 3] = (s[v + 3] & 254) | ((id >> 8) & 1); } };
/** Eight turned posts side by side, shaded as if round. */
const posts = (g, w, h) => { const p = w / 8; for (let i = 0; i < 8; i++) for (let y = 0; y < h; y++) { const t = 1 - y / h, r = p * (t < 0.08 || t > 0.93 ? 0.4 : t < 0.42 ? 0.2 + 0.24 * Math.sin(((t - 0.08) / 0.34) * Math.PI) ** 0.8 : t < 0.5 ? 0.17 : 0.17 + 0.09 * ((t - 0.5) / 0.43)), G = g.createLinearGradient((i + 0.5) * p - r, 0, (i + 0.5) * p + r, 0); G.addColorStop(0, '#888'); G.addColorStop(0.45, '#fff'); G.addColorStop(1, '#777'); g.fillStyle = G; g.fillRect((i + 0.5) * p - r, y, r * 2, 1); } };
/** Stone tracery of a pointed window, drawn as holes in a sheet: n lights with trefoil heads and a wheel over them. */
export const tracery = (n, wheel = true) => (g, w, h) => { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = w * 0.045; const hs = w * 0.866, y0 = hs, arcs = (x0, x1, yb) => { const W = x1 - x0; g.beginPath(); g.arc(x1, yb, W, Math.PI, Math.PI * 4 / 3); g.moveTo(x1, yb); g.arc(x0, yb, W, 0, -Math.PI / 3, true); g.stroke(); }; const lw = w / n; for (let i = 0; i <= n; i++) g.fillRect(i * lw - w * 0.022, y0, w * 0.044, h); for (let i = 0; i < n; i++) { arcs(i * lw, (i + 1) * lw, y0 + lw * 0.55); } if (wheel) { const r = w * 0.27, cy = y0 - w * 0.12; g.beginPath(); g.arc(w / 2, cy, r, 0, 7); g.stroke(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.52; g.beginPath(); g.arc(w / 2 + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.36, 0, 7); g.stroke(); } } g.beginPath(); g.lineWidth = w * 0.06; g.arc(w, y0, w, Math.PI, Math.PI * 4 / 3); g.stroke(); g.beginPath(); g.arc(0, y0, w, 0, -Math.PI / 3, true); g.stroke(); };
/** Text painter: letters fill the strip. */
export const letters = (text, font = '600 64px Georgia, "Times New Roman", serif', color = '#fff', gap = 0) => (g, w, h) => { g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font.replace(/\d+px/, `${Math.round(h * 0.86)}px`); if ('letterSpacing' in g) g.letterSpacing = `${gap}px`; const m = g.measureText(text).width, k = Math.min(1.25, (w * 0.98) / m); g.translate(w / 2, h * 0.54); g.scale(k, 1); g.fillText(text, 0, 0); };

// ---------------------------------------------------------------- geometry
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
/** Ring moved outwards by d (inwards when negative), corners mitred. Rings are flat lists, outside on the right hand. */
export function grow(r, d) {
  const n = r.length / 2, o = new Array(n * 2);
  for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, q = (i + 1) % n; let ax = r[i * 2] - r[p * 2], ay = r[i * 2 + 1] - r[p * 2 + 1], bx = r[q * 2] - r[i * 2], by = r[q * 2 + 1] - r[i * 2 + 1]; const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb; const mx = ay + by, my = -ax - bx, k = Math.max(0.35, (mx * mx + my * my) / 2); o[i * 2] = r[i * 2] + (mx * d) / k; o[i * 2 + 1] = r[i * 2 + 1] + (my * d) / k; }
  return o;
}
export const rect = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
export const ngon = (x, y, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }).flat();
export const arcPts = (x, y, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

/** World ring in the frame `at` = [x, y, angle]. */
export function toFrame(ring, [x, y, a]) { const c = Math.cos(a), s = Math.sin(a), o = []; for (let i = 0; i < ring.length; i += 2) { const u = ring[i] - x, v = ring[i + 1] - y; o.push(u * c + v * s, v * c - u * s); } return o; }
/** Rounds the corners of a ring. r: one radius or a list. Gives the straight sides, the arcs (arc k sits at corner k, side k runs from corner k to k + 1) and the whole outline. */
export function fillet(ring, r, seg = 6) {
  const n = ring.length / 2, P = (i) => [ring[((i + n) % n) * 2], ring[((i + n) % n) * 2 + 1]], arcs = [], sides = [], flat = [];
  for (let i = 0; i < n; i++) { const R = Array.isArray(r) ? r[i] : r, p = P(i), a = P(i - 1), b = P(i + 1), d0 = unit([a[0] - p[0], a[1] - p[1], 0]), d1 = unit([b[0] - p[0], b[1] - p[1], 0]); if (!R) { arcs.push([p]); continue; } const half = Math.acos(d0[0] * d1[0] + d0[1] * d1[1]) / 2, t = R / Math.tan(half), m = unit([d0[0] + d1[0], d0[1] + d1[1], 0]), c = [p[0] + (m[0] * R) / Math.sin(half), p[1] + (m[1] * R) / Math.sin(half)], s = [p[0] + d0[0] * t, p[1] + d0[1] * t], e = [p[0] + d1[0] * t, p[1] + d1[1] * t], a0 = Math.atan2(s[1] - c[1], s[0] - c[0]); let a1 = Math.atan2(e[1] - c[1], e[0] - c[0]); while (a1 < a0) a1 += TAU; if (a1 - a0 > Math.PI) a1 -= TAU; const N = Array.isArray(seg) ? seg[i] : seg; arcs.push(arcPts(c[0], c[1], R, a0, a1, N)); }
  for (let i = 0; i < n; i++) sides.push([arcs[i][arcs[i].length - 1], arcs[(i + 1) % n][0]]); for (const a of arcs) for (const q of a) flat.push(...q); return { arcs, sides, ring: flat };
}
/** Point where two lines meet, each given by two points. */
export function meet(a, b, c, d) { const x = [b[0] - a[0], b[1] - a[1]], y = [d[0] - c[0], d[1] - c[1]], k = x[0] * y[1] - x[1] * y[0], t = ((c[0] - a[0]) * y[1] - (c[1] - a[1]) * y[0]) / k; return [a[0] + x[0] * t, a[1] + x[1] * t]; }

export class Mason {
  constructor({ near = true, low = false } = {}) { this.near = near; this.low = low; this.p = []; this.n = []; this.u = []; this.s = []; this.b = []; this.i = []; this.sid = 0; this.ao = 1; this.m = new THREE.Matrix4(); this.st = []; this.e = this.m.elements; this.seed = 0; }
  use(id, ao = 1) { this.sid = id; this.ao = ao; return this; }
  /** Moves the origin and turns by `a` around z for everything until pop(). */
  push(x = 0, y = 0, z = 0, a = 0, ry = 0, rx = 0) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, a, 'ZYX')).setPosition(x, y, z)); return this; }
  pop() { this.m.copy(this.st.pop()); return this; }
  in(x, y, z, a, f) { this.push(x, y, z, a); f(this); return this.pop(); }
  v(x, y, z, nx, ny, nz, u, v, bx = 0, by = 0) {
    const e = this.m.elements; this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    this.n.push(Math.round((e[0] * nx + e[4] * ny + e[8] * nz) * 127), Math.round((e[1] * nx + e[5] * ny + e[9] * nz) * 127), Math.round((e[2] * nx + e[6] * ny + e[10] * nz) * 127), 0); this.u.push(u, v); this.s.push(this.sid & 255, Math.round(this.ao * 255), this.seed, this.sid >> 8); this.b.push(bx, by); return this.p.length / 3 - 1;
  }
  get tris() { return this.i.length / 3; }
  /** Four corners seen from outside: bottom left, bottom right, top right, top left. */
  quad(a, b, c, d, { uv, B = [0, 0], n } = {}) {
    const e1 = sub(c, a), e2 = sub(d, b), N = n || unit(cross(e1, e2)), L = Math.hypot(...sub(b, a)), H = Math.hypot(...sub(d, a)), q = uv || [[0, 0], [L, 0], [L, H], [0, H]];
    const i = this.v(...a, ...N, ...q[0], ...B); this.v(...b, ...N, ...q[1], ...B); this.v(...c, ...N, ...q[2], ...B); this.v(...d, ...N, ...q[3], ...B); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  tri(a, b, c) { const N = unit(cross(sub(b, a), sub(c, a))), flat = Math.abs(N[2]) > 0.94, T = flat ? [1, 0, 0] : unit(cross([0, 0, 1], N)), Bt = cross(N, T), f = (p) => { const d = sub(p, a); return [d[0] * T[0] + d[1] * T[1] + d[2] * T[2], d[0] * Bt[0] + d[1] * Bt[1] + d[2] * Bt[2]]; }; const i = this.v(...a, ...N, ...f(a)); this.v(...b, ...N, ...f(b)); this.v(...c, ...N, ...f(c)); this.i.push(i, i + 1, i + 2); return this; }
  /** Flat face of any outline in space, corners counter-clockwise seen from outside. Storeys are counted in true height, so the floors of leaning glass line up round the corners. */
  facet(P, { B = [0, 0], o = P[0], z0 = 0 } = {}) {
    let N = [0, 0, 0]; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; N[0] += (a[1] - b[1]) * (a[2] + b[2]); N[1] += (a[2] - b[2]) * (a[0] + b[0]); N[2] += (a[0] - b[0]) * (a[1] + b[1]); }); N = unit(N); const T = unit(cross([0, 0, 1], N)), f = P.flatMap((p) => [(p[0] - o[0]) * T[0] + (p[1] - o[1]) * T[1], p[2] - z0]), I = earcut(f), b = this.p.length / 3; P.forEach((p, i) => this.v(...p, ...N, f[i * 2], f[i * 2 + 1], ...B)); for (let i = 0; i < I.length; i += 3) this.face3(b + I[i], b + I[i + 1], b + I[i + 2], N); return this;
  }
  /** Straight wall from a to b, outside on the right hand. pitch: width of a window bay, storey: height of a floor, margin: blank ends, rows: number of floors, foot: blank height below. */
  wall(ax, ay, bx, by, z0, z1, { pitch = 0, storey = 3.6, margin = 0, foot = 0, rows = 0, n = 0, u0 = 0, fit = false } = {}) {
    const L = Math.hypot(bx - ax, by - ay); if (L < 1e-3 || z1 - z0 < 1e-3) return this; const dx = (bx - ax) / L, dy = (by - ay) / L, N = [dy, -dx, 0], P = (t, z) => [ax + dx * t, ay + dy * t, z];
    const face = (t0, t1, a, b, B, uo, vo) => { if (t1 - t0 > 1e-3 && b - a > 1e-3) this.quad(P(t0, a), P(t1, a), P(t1, b), P(t0, b), { n: N, B, uv: [[t0 - uo, a - vo], [t1 - uo, a - vo], [t1 - uo, b - vo], [t0 - uo, b - vo]] }); };
    const room = L - 2 * margin, bays = n || (pitch ? Math.max(room > pitch * 0.6 ? 1 : 0, Math.round(room / pitch)) : 0), Hs = z1 - z0 - foot, R = rows || (fit ? Math.max(1, Math.round(Hs / storey)) : Math.floor(Hs / storey + 0.02)); if (!pitch && !n || !bays || !R) { face(0, L, z0, z1, [0, 0], -u0, z0); return this; }
    const W = room / bays, H = fit || rows ? Hs / R : storey, zt = Math.min(z1, z0 + foot + R * H); face(0, margin, z0, z1, [0, 0], 0, z0); face(L - margin, L, z0, z1, [0, 0], 0, z0); face(margin, L - margin, z0, z0 + foot, [0, 0], 0, z0); face(margin, L - margin, z0 + foot, zt, [W, H], margin, z0 + foot); face(margin, L - margin, zt, z1, [0, 0], 0, z0); return this;
  }
  /** Walls all round. opt: like wall(), or a function (edge number, length) => options or null to leave the edge out. */
  walls(ring, z0, z1, opt = {}) { const n = ring.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, L = Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1]), o = typeof opt === 'function' ? opt(i, L) : opt; if (o) this.wall(ring[i * 2], ring[i * 2 + 1], ring[j * 2], ring[j * 2 + 1], z0, z1, o); } return this; }
  /** A rounded wall: one run of windows round the bend, smooth shading. pts: [[x, y], ...] */
  bend(pts, z0, z1, { pitch = 0, storey = 3.6, foot = 0, rows = 0, n = 0, margin = 0, closed = false } = {}) {
    const P = closed ? [...pts, pts[0]] : pts, m = P.length, d = [0]; for (let i = 1; i < m; i++) d.push(d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = d[m - 1], room = L - 2 * margin, bays = n || (pitch ? Math.max(1, Math.round(room / pitch)) : 0), R = rows || Math.floor((z1 - z0 - foot) / storey + 0.02), W = bays ? room / bays : 0, H = rows ? (z1 - z0 - foot) / rows : storey, N = [];
    const nor = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], a2 = closed && i === 0 ? P[m - 2] : a, b2 = closed && i === m - 1 ? P[1] : b; return unit([b2[1] - a2[1], -(b2[0] - a2[0]), 0]); }; for (let i = 0; i < m; i++) N.push(nor(i));
    const strip = (a, b, B, vo) => { if (b - a < 1e-3) return; let q = -1; for (let i = 0; i < m; i++) { const k = this.v(P[i][0], P[i][1], a, ...N[i], d[i] - margin, a - vo, ...B); this.v(P[i][0], P[i][1], b, ...N[i], d[i] - margin, b - vo, ...B); if (i) this.i.push(q, k, k + 1, q, k + 1, q + 1); q = k; } };
    if (!bays || !R) strip(z0, z1, [0, 0], z0); else { const zt = Math.min(z1, z0 + foot + R * H); strip(z0, z0 + foot, [0, 0], z0); strip(z0 + foot, zt, [W, H], z0 + foot); strip(zt, z1, [0, 0], z0); } return this;
  }
  /** Flat roof or floor: outer ring counter-clockwise, then holes. */
  cap(rings, z, down = false) {
    const R = Array.isArray(rings[0]) ? rings : [rings], f = [], h = []; for (const r of R) { if (f.length) h.push(f.length / 2); for (const v of r) f.push(v); } const T = earcut(f, h.length ? h : null), b = this.p.length / 3; for (let i = 0; i < f.length; i += 2) this.v(f[i], f[i + 1], z, 0, 0, down ? -1 : 1, f[i], f[i + 1]);
    for (let i = 0; i < T.length; i += 3) { const [a, c, d] = [T[i], T[i + 1], T[i + 2]], s = (f[c * 2] - f[a * 2]) * (f[d * 2 + 1] - f[a * 2 + 1]) - (f[d * 2] - f[a * 2]) * (f[c * 2 + 1] - f[a * 2 + 1]) > 0; s !== down ? this.i.push(b + a, b + c, b + d) : this.i.push(b + a, b + d, b + c); } return this;
  }
  /** Moulding: profile [[out, height], ...] from bottom to top, carried along a path with the outside on its right. */
  sweep(path, prof, { closed = false, caps = true, z = 0, vz = false } = {}) {
    if (!this.near && prof.length > 3) { const m = Math.max(...prof.map((q) => q[0])), i = prof.findIndex((q) => q[0] === m), j = prof.length - 1 - [...prof].reverse().findIndex((q) => q[0] === m); prof = [prof[0], prof[i], prof[j], prof[prof.length - 1]].filter((q, k, a) => !k || Math.hypot(q[0] - a[k - 1][0], q[1] - a[k - 1][1]) > 0.03); caps = false; }
    else if (this.low && prof.length > 3) prof = prof.filter((q, i) => !i || i === prof.length - 1 || Math.hypot(q[0] - prof[i - 1][0], q[1] - prof[i - 1][1]) > 0.07);
    const P = Array.isArray(path[0]) ? path : Array.from({ length: path.length / 2 }, (_, i) => [path[i * 2], path[i * 2 + 1]]), n = P.length, E = [], D = [], ec = closed ? n : n - 1; let run = 0; const U = [0];
    for (let i = 0; i < ec; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; E.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); run += l; U.push(run); }
    for (let i = 0; i < n; i++) { const a = E[closed ? (i + ec - 1) % ec : Math.max(0, i - 1)], b = E[Math.min(i, ec - 1)], mx = a[0] + b[0], my = a[1] + b[1], k = Math.max(0.3, (mx * mx + my * my) / 2); D.push([mx / k, my / k, a[0] * b[0] + a[1] * b[1]]); }
    let vv = 0; for (let j = 0; j + 1 < prof.length; j++) {
      const [o0, h0] = prof[j], [o1, h1] = prof[j + 1], l = Math.hypot(o1 - o0, h1 - h0); if (l < 1e-6) continue; const nr = (h1 - h0) / l, nz = -(o1 - o0) / l, v0 = vz ? h0 : vv, v1 = vz ? h1 : vv + l; vv += l;
      for (let i = 0; i < ec; i++) { const k = (i + 1) % n, sm = (q, e) => (D[q][2] > 0.8 && D[q][2] < 0.99999 && (closed || (q > 0 && q < n - 1)) ? unit([D[q][0], D[q][1], 0]) : [...e, 0]), na = sm(i, E[i]), nb = sm(k, E[i]);
        const a = this.v(P[i][0] + D[i][0] * o0, P[i][1] + D[i][1] * o0, z + h0, na[0] * nr, na[1] * nr, nz, U[i], v0), b = this.v(P[k][0] + D[k][0] * o0, P[k][1] + D[k][1] * o0, z + h0, nb[0] * nr, nb[1] * nr, nz, U[i + 1], v0), c = this.v(P[k][0] + D[k][0] * o1, P[k][1] + D[k][1] * o1, z + h1, nb[0] * nr, nb[1] * nr, nz, U[i + 1], v1), d = this.v(P[i][0] + D[i][0] * o1, P[i][1] + D[i][1] * o1, z + h1, na[0] * nr, na[1] * nr, nz, U[i], v1); this.i.push(a, b, c, a, c, d); }
    }
    if (!closed && caps) for (const [q, e, s] of [[P[0], E[0], -1], [P[n - 1], E[ec - 1], 1]]) { const f = [...prof.flat(), 0, prof[prof.length - 1][1], 0, prof[0][1]], T = earcut(f), b = this.p.length / 3, nn = [-e[1] * s, e[0] * s, 0]; for (let i = 0; i < f.length; i += 2) this.v(q[0] + e[0] * f[i], q[1] + e[1] * f[i], z + f[i + 1], ...nn, f[i], f[i + 1]); for (let i = 0; i < T.length; i += 3) this.face3(b + T[i], b + T[i + 1], b + T[i + 2], nn); }
    return this;
  }
  /** Triangle of existing vertices, turned so that it faces along n (given in the present frame). */
  face3(a, b, c, n) { const p = this.p, e = this.m.elements, N = [e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]], A = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]], q = cross(sub([p[b * 3], p[b * 3 + 1], p[b * 3 + 2]], A), sub([p[c * 3], p[c * 3 + 1], p[c * 3 + 2]], A)); if (q[0] * N[0] + q[1] * N[1] + q[2] * N[2] > 0) this.i.push(a, b, c); else this.i.push(a, c, b); }
  /** Box by lowest and highest corner; skip holds letters of sides to leave out: b bottom, t top, s front (-y), n back (+y), e right (+x), w left. */
  box(x0, y0, z0, x1, y1, z1, skip = 'b') {
    const q = (a, b, c, d, u, v) => this.quad(a, b, c, d, { uv: [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]] }), Z = [z0, z1];
    if (!skip.includes('t')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, x1], [y0, y1]); if (!skip.includes('b')) q([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, x1], [y0, y1]);
    if (!skip.includes('s')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, x1], Z); if (!skip.includes('n')) q([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [-x1, -x0], Z); if (!skip.includes('e')) q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [y0, y1], Z); if (!skip.includes('w')) q([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-y1, -y0], Z); return this;
  }
  /** Extruded ring with a roof. */
  prism(ring, z0, z1, opt, roof) { this.walls(ring, z0, z1, opt); if (roof !== false) { const s = this.sid; if (roof != null) this.sid = roof; this.cap(ring, z1); this.sid = s; } return this; }
  /** Turned shape: [radius, height] from bottom to top; a repeated point makes a hard edge. sx, sy squash it. */
  turn(L, seg = 16, { a0 = 0, a1 = TAU, x = 0, y = 0, z = 0, smooth = false, sx = 1, sy = 1 } = {}) {
    if (this.low && seg > 8) seg = Math.max(8, Math.round(seg * 0.6)); let vv = 0; const slope = L.map((_, j) => { const k = Math.min(j, L.length - 2), a = L[k], b = L[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), at = (j, s) => { if (!smooth) return slope[s]; const a = slope[Math.max(0, j - 1)], b = slope[Math.min(j, L.length - 2)]; return a[0] * b[0] + a[1] * b[1] < 0.5 ? slope[s] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    for (let j = 0; j + 1 < L.length; j++) { const [r0, z0] = L[j], [r1, z1] = L[j + 1], l = Math.hypot(r1 - r0, z1 - z0); if (l < 1e-6) continue; const n0 = at(j, j), n1 = at(j + 1, j), b = this.p.length / 3, r = Math.max(r0, r1);
      for (let i = 0; i <= seg; i++) { const a = lerp(a0, a1, i / seg), c = Math.cos(a), s = Math.sin(a), u = a * r; const N0 = unit([(c * n0[0]) / sx, (s * n0[0]) / sy, n0[1]]), N1 = unit([(c * n1[0]) / sx, (s * n1[0]) / sy, n1[1]]); this.v(x + c * r0 * sx, y + s * r0 * sy, z + z0, ...N0, u, vv); this.v(x + c * r1 * sx, y + s * r1 * sy, z + z1, ...N1, u, vv + l); } vv += l;
      for (let i = 0; i < seg; i++) { const q = b + i * 2; if (r0 > 1e-6) this.i.push(q, q + 2, q + 1); if (r1 > 1e-6) this.i.push(q + 1, q + 2, q + 3); } } return this;
  }
  /** Bar or pipe through points. */
  tube(P, r, seg = 6) {
    if (this.low) seg = Math.max(3, seg - 2); const m = P.length, b = this.p.length / 3, d = new THREE.Vector3(), a = new THREE.Vector3(), e = new THREE.Vector3(), up = new THREE.Vector3(); let len = 0;
    for (let i = 0; i < m; i++) { const q = P[Math.max(0, i - 1)], w = P[Math.min(m - 1, i + 1)], R = Array.isArray(r) ? r[i] : r; if (i) len += Math.hypot(...sub(P[i], P[i - 1])); d.set(...sub(w, q)).normalize(); up.set(0, 0, 1); if (Math.abs(d.z) > 0.9) up.set(1, 0, 0); a.crossVectors(up, d).normalize(); e.crossVectors(d, a); for (let k = 0; k <= seg; k++) { const t = (k / seg) * TAU, c = Math.cos(t), s = Math.sin(t), n = [a.x * c + e.x * s, a.y * c + e.y * s, a.z * c + e.z * s]; this.v(P[i][0] + n[0] * R, P[i][1] + n[1] * R, P[i][2] + n[2] * R, ...n, t * R, len); } }
    for (let i = 0; i + 1 < m; i++) for (let k = 0; k < seg; k++) { const q = b + i * (seg + 1) + k; this.i.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1); } return this;
  }
  /** Square-cut bar between two points, for steel. */
  bar(p, q, w, h = w) { const d = unit(sub(q, p)), s0 = Math.abs(d[2]) > 0.98 ? [1, 0, 0] : unit(cross(d, [0, 0, 1])), u = cross(s0, d), o = (P, i, j) => [0, 1, 2].map((k) => P[k] + s0[k] * i * w * 0.5 + u[k] * j * h * 0.5), R = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let e = 0; e < 4; e++) { const [i, j] = R[e], [k, l] = R[(e + 1) % 4]; this.quad(o(p, k, l), o(p, i, j), o(q, i, j), o(q, k, l)); } if (this.near) this.quad(o(q, -1, -1), o(q, 1, -1), o(q, 1, 1), o(q, -1, 1)).quad(o(p, 1, -1), o(p, -1, -1), o(p, -1, 1), o(p, 1, 1)); return this; }

  // ---- walls with real openings
  /** Outline of an opening in wall coordinates, counter-clockwise from the lower left. o: { x (middle), w, z0, z1 (springing or head), arch: flat | round | point | seg, rise } */
  static outline(o, seg = 12, g = 0) {
    const w = o.w / 2 + g, x0 = o.x - w, x1 = o.x + w, zs = o.z1, P = [[x0, o.z0 - (o.floor === false ? g : 0)], [x1, o.z0 - (o.floor === false ? g : 0)]], A = o.arch || 'flat'; if (A === 'flat') return [...P, [x1, zs + g], [x0, zs + g]];
    if (A === 'round') for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI; P.push([o.x + Math.cos(a) * w, zs + Math.sin(a) * w * (o.rise ? (o.rise + g) / w : 1)]); }
    else if (A === 'seg') { const r = o.rise || o.w * 0.15, R = (w * w + (r + g * 0) ** 2) / (2 * r), a = Math.asin(Math.min(1, w / R)); for (let i = 0; i <= seg; i++) { const t = lerp(a, -a, i / seg); P.push([o.x + Math.sin(t) * R, zs + g * 0.9 + r - R + Math.cos(t) * R]); } }
    else { if (seg < 6) seg = 2; const k = o.k || 1, R = o.w * k + g, c = o.w * k - o.w / 2, top = Math.acos(c / R); const h = Math.ceil(seg / 2); for (let i = 0; i <= h; i++) { const a = (i / h) * top; P.push([o.x - c + Math.cos(a) * R, zs + Math.sin(a) * R]); } for (let i = h - 1; i >= 0; i--) { const a = (i / h) * top; P.push([o.x + c - Math.cos(a) * R, zs + Math.sin(a) * R]); } } return P;
  }
  /** Wall from a to b with openings. Each opening: outline fields plus d (depth of the reveal), fill (surface behind, or null for a passage), rs (surface of the reveal), B (pane size for a glass fill). */
  pierced(ax, ay, bx, by, z0, z1, ops, { d = 0.4, rs, back = false, seg = 12 } = {}) {
    if (!this.near) { const flat = ops.filter((o) => o.fill != null && !o.skip); if (flat.length) { const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l, was = this.sid; ops = ops.filter((o) => !flat.includes(o)); if (!ops.length) this.wall(ax, ay, bx, by, z0, z1); for (const o of flat) { this.sid = o.fill; this.plate((t, z, k) => [ax + ux * t - uy * k, ay + uy * t + ux * k, z], Mason.outline(o, 5), -0.12, [uy, -ux, 0], o); } this.sid = was; if (!ops.length) return this; } } // far away the openings are flat panes on a plain wall
    if (this.low) seg = Math.min(seg, ops.some((o) => o.w > 5) ? 16 : 8); const L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L, N = [dy, -dx, 0], In = (t, z, k) => [ax + dx * t - dy * k, ay + dy * t + dx * k, z], s0 = this.sid, base = [], holes = [];
    for (const o of ops) { const q = Mason.outline(o, o.seg || seg); if (o.z0 <= z0 + 1e-4) base.push([o, q]); else holes.push(q); } base.sort((a, b) => a[0].x - b[0].x);
    const ring = [[0, z0]]; for (const [, q] of base) { ring.push(q[0]); for (let i = q.length - 1; i >= 1; i--) ring.push(q[i]); } ring.push([L, z0], [L, z1], [0, z1]);
    const f = ring.flat(), h = []; for (const q of holes) { h.push(f.length / 2); for (const p of [...q].reverse()) f.push(...p); } const T = earcut(f, h.length ? h : null), b = this.p.length / 3;
    for (let i = 0; i < f.length; i += 2) this.v(...In(f[i], f[i + 1], 0), ...N, f[i], f[i + 1] - z0); for (let i = 0; i < T.length; i += 3) this.face3(b + T[i], b + T[i + 1], b + T[i + 2], N);
    for (const o of ops) {
      if (o.skip) continue; const q = Mason.outline(o, o.seg || seg), D = o.d ?? d, n = q.length; let run = 0; for (let i = 0; i < n; i++) { this.sid = (n > 5 && i > 1 && i < n - 1 && o.rv) || (o.rs ?? rs ?? s0); const a = q[i], c = q[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 1e-5 || (i === 0 && o.z0 <= z0 + 1e-4 && !o.sill)) { run += l; continue; } const A = In(...a, 0), C = In(...c, 0), A2 = In(...a, D), C2 = In(...c, D), t = i > 1 && i < n - 1 && n > 5; let nA, nC; if (t) { const nn = (k) => { const u = q[Math.max(2, k - 1)], w = q[Math.min(n - 1, k + 1)], m = unit([-(w[1] - u[1]), w[0] - u[0], 0]); return [dx * m[0], dy * m[0], m[1]]; }; nA = nn(i); nC = nn(i + 1); }
        const up = Math.abs(c[1] - a[1]) > Math.abs(c[0] - a[0]), uv = up ? [[0, a[1] - z0], [0, c[1] - z0], [D, c[1] - z0], [D, a[1] - z0]] : [[run, 0], [run + l, 0], [run + l, D], [run, D]]; this.quad(A, C, C2, A2, { uv }); if (t) { const v = this.n.length - 16, e = this.m.elements, w = (m, at) => { this.n[at] = Math.round((e[0] * m[0] + e[4] * m[1] + e[8] * m[2]) * 127); this.n[at + 1] = Math.round((e[1] * m[0] + e[5] * m[1] + e[9] * m[2]) * 127); this.n[at + 2] = Math.round((e[2] * m[0] + e[6] * m[1] + e[10] * m[2]) * 127); }; w(nA, v); w(nC, v + 4); w(nC, v + 8); w(nA, v + 12); } run += l; }
      if (o.fill != null) { this.sid = o.fill; this.plate(In, q, D, N, o); }
    }
    this.sid = s0; if (back) { const bb = this.p.length / 3; for (let i = 0; i < f.length; i += 2) this.v(...In(f[i], f[i + 1], back), -N[0], -N[1], 0, -f[i], f[i + 1] - z0); for (let i = 0; i < T.length; i += 3) this.face3(bb + T[i], bb + T[i + 1], bb + T[i + 2], [-N[0], -N[1], 0]); } return this;
  }
  /** Fills an outline at depth D. Panes are counted from the opening's lower left corner. */
  plate(In, q, D, N, o) { const f = q.flat(), T = earcut(f), b = this.p.length / 3, B = o.B || [0, 0]; for (let i = 0; i < f.length; i += 2) this.v(...In(f[i], f[i + 1], D), ...N, f[i] - (o.x - o.w / 2), f[i + 1] - o.z0, ...B); for (let i = 0; i < T.length; i += 3) this.face3(b + T[i], b + T[i + 1], b + T[i + 2], N); }
  /** Raised band that follows an opening: archivolt, window frame. w = width, out = projection; open = not along the floor. */
  surround(ax, ay, bx, by, o, w, out, { open = true, seg = 12, inn = 0 } = {}) {
    if (!this.near) { if (w < 0.45) return this; seg = Math.min(seg, 6); } else if (this.low) seg = Math.min(seg, o.w > 5 ? 16 : 8);
    const L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L, N = [dy, -dx, 0], at = (t, z, k) => [ax + dx * t + N[0] * k, ay + dy * t + N[1] * k, z], A = Mason.outline(o, seg, -inn), C = Mason.outline(o, seg, w), n = A.length, s = open ? 1 : 0; let run = 0;
    for (let i = s; i < n; i++) { const j = (i + 1) % n, a = A[i], b = A[j], c = C[i], d = C[j], l = Math.hypot(d[0] - c[0], d[1] - c[1]); if (l < 1e-5 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-5) continue;
      this.quad(at(...c, out), at(...d, out), at(...b, out), at(...a, out), { n: N, uv: [[run, 0], [run + l, 0], [run + l, w], [run, w]] }); if (this.near) this.quad(at(...c, 0), at(...d, 0), at(...d, out), at(...c, out), { uv: [[run, 0], [run + l, 0], [run + l, out], [run, out]] }); if (inn >= 0 && this.near) this.quad(at(...a, out), at(...b, out), at(...b, 0), at(...a, 0), { uv: [[run, 0], [run + l, 0], [run + l, out], [run, out]] }); run += l; } return this;
  }

  // ---- classical parts
  /** Column from z0 to z1. order: tuscan, ionic, corinthian. fl: surface for the fluted shaft. */
  column(x, y, z0, z1, r, { fine = !this.low, ...o } = {}) { const was = this.near; this.near = was && fine; this.half = was && !fine; this.pillar(x, y, z0, z1, r, o); this.near = was; this.half = false; return this; }
  pillar(x, y, z0, z1, r, o = {}) { if (!this.near && !this.half) { const s = this.sid, c = o.order === 'ionic' ? r * 1.1 : r * 2.2; this.push(x, y, 0, o.a || 0); if (o.fl != null) this.sid = o.fl; this.turn([[r, z0], [r * 0.86, z1 - c]], 6, { smooth: true }); this.sid = s; this.turn([[r * 0.86, z1 - c], [r * 1.5, z1]], 4, { a0: Math.PI / 4, a1: Math.PI / 4 + TAU }); return this.pop(); } return this.shaft(x, y, z0, z1, r, o); }
  shaft(x, y, z0, z1, r, { order = 'corinthian', fl, seg = this.near ? 16 : 8, plinth = true, taper = 0.85, a = 0, front = false } = {}) { // front: only the half towards -y, for columns that grow out of a wall
    if (this.low) seg = Math.min(seg, 8);
    const hf = front ? { a0: Math.PI, a1: TAU } : {}; if (front) seg = Math.ceil(seg / 2);
    const s = this.sid; this.push(x, y, z0, a); const H = z1 - z0, cap = order === 'corinthian' ? r * 2.3 : order === 'ionic' ? r * 1.1 : r * 0.8, bh = r; if (plinth) this.box(-r * 1.38, -r * 1.38, 0, r * 1.38, r * 1.38, r * 0.34);
    if (this.near) this.turn([[r * 1.36, r * 0.34], [r * 1.38, r * 0.5], [r * 1.24, r * 0.62], [r * 1.09, r * 0.74], [r * 1.19, r * 0.88], [r * 1.06, bh]], seg, { smooth: true, ...hf }); else this.turn([[r * 1.35, r * 0.34], [r * 1.08, bh]], seg, hf);
    if (fl != null) this.sid = fl; const zc = H - cap, rt = r * taper; this.turn(this.near ? [[r, bh], [r * 0.995, bh + (zc - bh) * 0.33], [r * lerp(1, taper, 0.45), bh + (zc - bh) * 0.7], [rt, zc]] : [[r, bh], [rt, zc]], seg, { smooth: true, ...hf }); this.sid = s;
    if (order === 'corinthian') this.corinth(rt, zc, cap, seg, hf); else if (order === 'ionic') this.ionic(rt, zc, cap, seg); else this.turn([[rt * 1.02, zc], [rt * 1.12, zc + cap * 0.1], [rt * 1.02, zc + cap * 0.18], [rt * 1.02, zc + cap * 0.45], [rt * 1.35, zc + cap * 0.72], [rt * 1.35, zc + cap * 0.72]], seg).box(-rt * 1.42, -rt * 1.42, zc + cap * 0.72, rt * 1.42, rt * 1.42, H, '');
    return this.pop();
  }
  corinth(r, z, h, seg, hf) {
    this.turn([[r * 1.08, z], [r * 0.99, z + h * 0.06], [r * 1.02, z + h * 0.45], [r * 1.35, z + h * 0.86]], seg, { smooth: true, ...hf }); const ab = z + h * 0.86, w = r * 1.62;
    const A = []; for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; for (const [u, v] of [[-0.93, 1], [-0.32, 0.8], [0.32, 0.8], [0.93, 1]]) A.push([w * (Math.cos(a) * u - Math.sin(a) * -v), w * (Math.sin(a) * u + Math.cos(a) * -v)]); } this.sweep(A, [[0, ab], [0.03 * r, ab + h * 0.05], [0.1 * r, ab + h * 0.09], [0.1 * r, z + h]], { closed: true }).cap(A.flat(), z + h).cap(A.flat(), ab, true); if (!this.near) return;
    const leaf = (a, z0, hh, wd, out) => { const ca = Math.cos(a), sa = Math.sin(a), Q = [[r * 1.0, 0, 1], [r * 1.17, 0.55, 1.05], [r * 1.2 + out * 0.55, 0.92, 0.78], [r * 1.2 + out, 0.97, 0.45], [r * 1.18 + out, 0.86, 0.1]], pt = (q, s, k) => { const R = q[0] - Math.abs(s) * r * 0.06 + (k || 0), t = s * wd * q[2]; return [ca * R - sa * t, sa * R + ca * t, z0 + hh * q[1]]; }; for (let i = 0; i + 1 < Q.length; i++) for (const s of [-1, 0]) this.quad(pt(Q[i], s), pt(Q[i], s + 1), pt(Q[i + 1], s + 1), pt(Q[i + 1], s)); };
    for (let k = 0; k < 8; k++) leaf(((k + 0.5) * TAU) / 8, z + h * 0.06, h * 0.36, r * 0.36, r * 0.26); for (let k = 0; k < 8; k++) leaf((k * TAU) / 8, z + h * 0.2, h * 0.45, r * 0.34, r * 0.3);
    for (let k = 0; k < 4; k++) { const a = ((k + 0.5) * TAU) / 4, c = Math.cos(a), s = Math.sin(a), P = []; for (let i = 0; i <= 6; i++) { const t = i / 6, R = t < 0.55 ? lerp(r * 1.15, r * 1.95, (t / 0.55) ** 1.4) : r * 1.85 + Math.cos(((t - 0.55) / 0.45) * 4.8) * r * 0.16, q = t < 0.55 ? lerp(0.45, 0.83, Math.sqrt(t / 0.55)) : 0.74 + Math.sin(((t - 0.55) / 0.45) * 4.8 + 0.4) * 0.07; P.push([c * R, s * R, z + h * q]); } this.tube(P, P.map((_, i) => r * lerp(0.11, 0.055, i / 6)), 3); }
    for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4; this.push(Math.cos(a) * r * 1.42, Math.sin(a) * r * 1.42, ab + h * 0.05, a); this.turn([[0, -r * 0.17], [r * 0.17, 0], [0, r * 0.17]], 5, { sx: 0.6 }).pop(); }
  }
  ionic(r, z, h, seg) {
    this.turn([[r * 1.04, z], [r * 1.04, z + h * 0.12], [r * 1.0, z + h * 0.16], [r * 1.28, z + h * 0.55]], seg, { smooth: true }); this.box(-r * 1.3, -r * 1.16, z + h * 0.5, r * 1.3, r * 1.16, z + h * 0.76, ''); this.sweep(rect(-r * 1.24, -r * 1.24, r * 1.24, r * 1.24), [[0, z + h * 0.76], [r * 0.12, z + h * 0.9], [r * 0.12, z + h]], { closed: true }).cap(rect(-r * 1.36, -r * 1.36, r * 1.36, r * 1.36), z + h);
    for (const sx of [-1, 1]) { this.push(sx * r * 1.14, 0, z + h * 0.34, 0, 0, Math.PI / 2); this.turn([[0, -r * 1.2], [r * 0.12, -r * 1.22], [r * 0.14, -r * 1.16], [r * 0.3, -r * 1.16], [r * 0.32, -r * 1.2], [r * 0.4, -r * 1.2], [r * 0.4, -r * 1.12], [r * 0.3, 0], [r * 0.4, r * 1.12], [r * 0.4, r * 1.2], [0, r * 1.2]], this.near ? 12 : 6).pop(); }
  }
  /** Flat pilaster on a wall facing -y: middle x, wall plane y. */
  pilaster(x, y, z0, z1, w, out, { cap = w * 0.9, fl, base = w * 0.4 } = {}) { const s = this.sid; const ring = (g) => [[x - w / 2 - g, y], [x - w / 2 - g, y - out - g], [x + w / 2 + g, y - out - g], [x + w / 2 + g, y]]; if (!this.near) { if (fl != null) this.sid = fl; for (let i = 0; i < 3; i++) this.wall(...ring(0)[i], ...ring(0)[i + 1], z0, z1); this.sid = s; return this; } const run = (P, a, b) => { for (let i = 0; i < 3; i++) this.wall(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], a, b); };
    if (this.low) { if (fl != null) this.sid = fl; run(ring(0), z0, z1 - cap * 0.5); this.sid = s; run(ring(w * 0.12), z1 - cap * 0.5, z1); return this; } if (base > 0) this.sweep(ring(0), [[w * 0.12, z0], [w * 0.12, z0 + base * 0.45], [w * 0.05, z0 + base * 0.8], [0, z0 + base]], { caps: false }); if (fl != null) this.sid = fl; run(ring(0), z0 + base, z1 - cap); this.sid = s; this.sweep(ring(0), [[0, z1 - cap], [w * 0.05, z1 - cap * 0.95], [w * 0.05, z1 - cap * 0.5], [w * 0.2, z1 - cap * 0.18], [w * 0.2, z1]], { caps: false }); return this; }
  /** Row of blocks under a cornice along a path: dentils, modillions. */
  blocks(ax, ay, bx, by, z0, z1, out, w, pitch, off = 0) { if (!this.near) return this; if (this.low) { pitch *= 1.8; w *= 1.6; } const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / pitch)), dx = (bx - ax) / L, dy = (by - ay) / L, a = Math.atan2(dy, dx); this.push(ax, ay, 0, a); for (let i = 0; i < n; i++) { const t = ((i + 0.5) * L) / n; this.box(t - w / 2, -off - out, z0, t + w / 2, -off, z1, 'tn'); } return this.pop(); }
  /** Railing of turned stone posts. */
  balustrade(ax, ay, bx, by, z, h, { pitch = 0.42, t = 0.3, solid = false, cut = false } = {}) {
    cut ||= this.low;     const L = Math.hypot(bx - ax, by - ay); this.push(ax, ay, z, Math.atan2(by - ay, bx - ax)); if (!this.near) { this.box(0, -t / 2, 0, L, t / 2, h, 'bew'); return this.pop(); } this.box(0, -t / 2, 0, L, t / 2, h * 0.16); this.box(0, -t / 2 - 0.03, h * 0.84, L, t / 2 + 0.03, h, ''); if (solid) this.box(0, -t * 0.25, h * 0.16, L, t * 0.25, h * 0.84, 'bt'); else if (cut) { // high up a picture of eight posts with holes between them is enough, front and back
      const o = specs[this.sid], s = this.sid, uv = decal('kit posts', 512, 104, posts), m = Math.max(1, Math.round(L / pitch / 8)), w = L / m; this.sid = surface(o.name + ' posts', { kind: 'decal', c: o.c, joint: o.c, relief: 6, rough: 0.9, layer: o.layer }); for (let i = 0; i < m; i++) { this.picture(i * w, -t * 0.3, h * 0.16, w, h * 0.68, uv); this.quad([(i + 1) * w, t * 0.3, h * 0.16], [i * w, t * 0.3, h * 0.16], [i * w, t * 0.3, h * 0.84], [(i + 1) * w, t * 0.3, h * 0.84], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] }); } this.sid = s; } else { const n = Math.max(2, Math.round(L / pitch)), H = h * 0.68, r = t * 0.32; for (let i = 0; i < n; i++) this.turn([[r * 0.7, 0], [r * 1.1, H * 0.36], [r * 0.5, H * 0.85]], 4, { x: ((i + 0.5) * L) / n, z: h * 0.16, smooth: true }); } return this.pop();
  }
  /** Horizontal moulding round a closed ring; a profile that starts where the last one of this ring ended is joined to it, so no gap stays open. */
  course(ring, prof, id) { if (id !== undefined) this.use(id); if (!this.near && prof.every((q) => q[0] < 0.26)) { this.last = null; return this.sweep(ring, [[0, prof[0][1]], [0, prof[prof.length - 1][1]]], { closed: true }); } const l = this.last; if (l && l[0] === ring && Math.abs(l[2] - prof[0][1]) < 0.03 && Math.abs(l[1] - prof[0][0]) > 0.004) prof = [[l[1], prof[0][1] - 1e-4], ...prof]; else if (!(l && l[0] === ring && Math.abs(l[2] - prof[0][1]) < 0.03) && prof[0][0] > 0.004) prof = [[0, prof[0][1] - 1e-4], ...prof]; const e = prof[prof.length - 1]; this.last = [ring, e[0], e[1]]; return this.sweep(ring, prof, { closed: true }); }
  /** Roof of a tier behind a low wall: coping, inner faces, floor. z = top of the wall. */
  terrace(ring, z, { h = 1.1, t = 0.4, roof, inner, cope = 0.06 } = {}) {
    if (!this.near) { const s = this.sid; if (roof != null) this.sid = roof; this.cap(ring, z); this.sid = s; return this; }
    const s = this.sid, q = grow(ring, -t), n = q.length / 2; this.sweep(ring, [[0, z - 0.02], [cope, z], [cope, z + 0.12], [-t, z + 0.14]], { closed: true }); if (inner != null) this.sid = inner; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.wall(q[j * 2], q[j * 2 + 1], q[i * 2], q[i * 2 + 1], z - h, z + 0.14); } if (roof != null) this.sid = roof; this.cap(q, z - h); this.sid = s; return this;
  }
  /** Triangular gable facing -y: middle x, wall plane y, foot z, half width, rise; a raking moulding round it, roof running back by `back`. */
  gable(x, y, z, w, h, { out = 0.5, t = 0.55, back = 0, roof, fill } = {}) {
    if (!this.near) { const s = this.sid; if (fill != null) this.sid = fill; this.tri([x - w, y - out, z], [x + w, y - out, z], [x, y - out, z + h]); this.sid = roof ?? s; if (back > 1) this.quad([x + w, y - out, z], [x + w, y + back, z], [x, y + back, z + h], [x, y - out, z + h]).quad([x - w, y + back, z], [x - w, y - out, z], [x, y - out, z + h], [x, y + back, z + h]); this.sid = s; return this; }
    const s = this.sid; if (fill != null) this.sid = fill; this.tri([x - w, y, z], [x + w, y, z], [x, y, z + h]); this.sid = s; const l = Math.hypot(w, h), nx = h / l, nz = w / l; // the two slopes
    for (const q of [-1, 1]) { const A = [x + q * w, z], B = [x, z + h], o = (p, k) => [p[0] + q * nx * k, p[1] + nz * k], T = (p, yy) => [p[0], yy, p[1]], F = (a, b, c, d) => (q < 0 ? this.quad(a, b, c, d) : this.quad(b, a, d, c)), a1 = o(A, t), b1 = [x, z + h + t / nz], a0 = [A[0] - q * nx * 0, A[1]], in0 = o(A, -t * 0.4), in1 = [x, z + h - (t * 0.4) / nz]; void a0; F(T(in0, y - out * 0.5), T(in1, y - out * 0.5), T(o(A, t * 0.35), y - out * 0.5), T(o(A, t * 0.35), y - out * 0.5)); F(T(in0, y - out * 0.55), T(in1, y - out * 0.55), T([x, z + h + (t * 0.35) / nz], y - out * 0.55), T(o(A, t * 0.35), y - out * 0.55)); F(T(o(A, t * 0.35), y - out), T([x, z + h + (t * 0.35) / nz], y - out), T(b1, y - out), T(a1, y - out)); F(T(in0, y), T(in1, y), T(in1, y - out * 0.55), T(in0, y - out * 0.55)); F(T(o(A, t * 0.35), y - out * 0.55), T([x, z + h + (t * 0.35) / nz], y - out * 0.55), T([x, z + h + (t * 0.35) / nz], y - out), T(o(A, t * 0.35), y - out)); if (roof != null && back) this.sid = roof; { const lo = T(a1, y - out), hi = T(b1, y - out), hb = T(b1, y + back), lb = T(a1, y + back), L = Math.hypot(b1[0] - a1[0], b1[1] - a1[1]), D = back + out; q < 0 ? this.quad(lb, lo, hi, hb, { uv: [[0, 0], [D, 0], [D, L], [0, L]] }) : this.quad(lo, lb, hb, hi, { uv: [[0, 0], [D, 0], [D, L], [0, L]] }); } this.sid = s; }
    return this;
  }
  /** Stairs that go down towards -y: x range, y and z of the top edge, number of steps, depth and height of one. */
  steps(x0, x1, y, z, n, dy = 0.34, dz = 0.16) { for (let i = 0; i < n; i++) { const a = y - i * dy, h = z - i * dz; this.quad([x0, a - dy, h - dz], [x1, a - dy, h - dz], [x1, a, h - dz], [x0, a, h - dz]).quad([x0, a, h - dz], [x1, a, h - dz], [x1, a, h], [x0, a, h]); } return this; }
  /** Upright metal strips on a wall from a to b at the distances `at`. */
  fins(ax, ay, bx, by, z0, z1, at, w = 0.12, out = 0.1) { const L = Math.hypot(bx - ax, by - ay); this.push(ax, ay, 0, Math.atan2(by - ay, bx - ax)); for (const t of at) if (t > 0 && t < L) this.box(t - w / 2, -out, z0, t + w / 2, 0, z1, 'bn'); return this.pop(); }
  /** Flat picture from the decal sheet on a wall: lower left corner, along +x of the frame, facing -y. */
  picture(x, y, z, w, h, uv) { return this.quad([x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] }); }

  /** Carved figure from soft blobs, see sculpt(). */
  figure(g) { const b = this.p.length / 3; for (let i = 0; i < g.p.length; i += 3) this.v(g.p[i], g.p[i + 1], g.p[i + 2], g.n[i], g.n[i + 1], g.n[i + 2], g.p[i], g.p[i + 2]); for (const k of g.i) this.i.push(b + k); return this; }

  done() { const g = this.closing(); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  /** done() in short pieces, for whoever builds while somebody walks past. */
  *closing() {
    { const S = this.s, spec = (v) => S[v * 4] + 256 * S[v * 4 + 3], K = (id, k) => table[id * TX * 4 + k]; // floodlight: see flood.js
      let any = false; const lit = new Set(); for (let v = 0; v < S.length / 4; v++) { if ((v & 16383) === 16383) yield; const id = spec(v), f = K(id, 48); if (f > 0 && f <= 2) { any = true; lit.add(id); } }
      yield; const oc = any && !this.plain && (yield* flooding(this.p, this.n, this.i, (v) => lit.has(spec(v)), (v) => K(spec(v), 3) < 4, { low: this.low })); for (let v = 0; v < S.length / 4; v++) { if ((v & 32767) === 32767) yield; const hi = S[v * 4 + 3]; S[v * 4 + 1] = (S[v * 4 + 1] & 254) | (hi >> 1); S[v * 4 + 3] = (hi & 1) + 2 * (oc ? oc[v] : 127); } }
    yield; const g = new THREE.BufferGeometry(), nv = this.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); yield; g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n), 4, true)); yield; g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); yield; g.setAttribute('aS', new THREE.BufferAttribute(Uint8Array.from(this.s), 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.b, 2));
    yield; g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); yield; g.computeBoundingBox(); yield; g.computeBoundingSphere(); return g;
  }
}

// ---------------------------------------------------------------- carved figures: a soft union of rods and eggs, turned into a mesh (surface nets)
/** blobs: ['rod', ax, ay, az, bx, by, bz, ra, rb] | ['egg', x, y, z, rx, ry, rz, turnZ, turnY] ; a minus sign in front of the word cuts away. k = softness, n = cells along the longest side. */
export function sculpt(blobs, o = {}) { if (carver.low) o = { ...o, n: Math.max(9, Math.round((o.n ?? 40) * 0.6)) }; const key = JSON.stringify([blobs, o]), g = carver.done.get(key); if (g) return g; if (!carver.jobs) { const c = carve3(blobs, o); let r; while (!(r = c.next()).done); return r.value; } if (!carver.jobs.some((q) => q[0] === key)) carver.jobs.push([key, blobs, o]); return { p: [], n: [], i: [] }; }
/** Carving takes most of the time of a model. index.js builds once with a list in `jobs` to learn what has to be carved, does that piece by piece over some frames, and then builds for good. */
export const carver = { low: false, jobs: null, done: new Map(), step(q) { q[3] ||= carve3(q[1], q[2]); const r = q[3].next(); if (r.done) this.done.set(q[0], r.value); return !!r.done; } };
function* carve3(blobs, { k = 0.08, n = 40 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], B = blobs.map((b) => { const t = b[0].replace('-', ''), cut = b[0][0] === '-', R = t === 'rod' ? Math.max(b[7], b[8]) : Math.max(b[4], b[5], b[6]); const P = t === 'rod' ? [[b[1], b[2], b[3]], [b[4], b[5], b[6]]] : [[b[1], b[2], b[3]]]; if (!cut) for (const p of P) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - R); hi[i] = Math.max(hi[i], p[i] + R); } if (t === 'rod') { const d = [b[4] - b[1], b[5] - b[2], b[6] - b[3]]; return { t, cut, a: P[0], d, l: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, r: b[7], q: b[8] - b[7] }; } const a = b[7] || 0, e = b[8] || 0; return { t, cut, a: P[0], r: [b[4], b[5], b[6]], m: Math.min(b[4], b[5], b[6]), c: Math.cos(a), s: Math.sin(a), ce: Math.cos(e), se: Math.sin(e) }; });
  const h = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / n; for (let i = 0; i < 3; i++) { lo[i] -= h * 1.6; hi[i] += h * 1.6; } const N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const f = (x, y, z) => { let v = 1e3; for (const b of B) { const X = x - b.a[0], Y = y - b.a[1], Z = z - b.a[2]; let d; if (b.t === 'rod') { const t = Math.max(0, Math.min(1, (X * b.d[0] + Y * b.d[1] + Z * b.d[2]) / b.l)); d = Math.hypot(X - b.d[0] * t, Y - b.d[1] * t, Z - b.d[2] * t) - b.r - b.q * t; } else { const u = X * b.c + Y * b.s, w = -X * b.s + Y * b.c, u2 = u * b.ce + Z * b.se, z2 = -u * b.se + Z * b.ce, q = Math.hypot(u2 / b.r[0], w / b.r[1], z2 / b.r[2]); d = (q - 1) * (q > 1 ? b.m : b.m) * (q > 1 ? 1.15 : 1); } if (b.cut) v = Math.max(v, -d); else if (v > 900) v = d; else { const e = Math.max(k - Math.abs(v - d), 0) / k; v = Math.min(v, d) - e * e * k * 0.25; } } return v; };
  const V = new Float32Array(N[0] * N[1] * N[2]), id = (i, j, l) => i + N[0] * (j + N[1] * l); for (let l = 0; l < N[2]; l++) { yield; for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) V[id(i, j, l)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + l * h); }
  const p = [], nn = [], I = [], at = new Int32Array(V.length).fill(-1), E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let l = 0; l + 1 < N[2]; l++) for (let j = l % 4 ? 0 : (yield, 0); j + 1 < N[1]; j++) for (let i = 0; i + 1 < N[0]; i++) { const c = [], q = [0, 0, 0]; let m = 0, neg = 0; for (let e = 0; e < 8; e++) { const v = V[id(i + (e & 1), j + ((e >> 1) & 1), l + (e >> 2))]; c.push(v); if (v < 0) neg++; } if (!neg || neg === 8) continue; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); q[0] += lerp(a & 1, b & 1, t); q[1] += lerp((a >> 1) & 1, (b >> 1) & 1, t); q[2] += lerp(a >> 2, b >> 2, t); m++; } const x = lo[0] + (i + q[0] / m) * h, y = lo[1] + (j + q[1] / m) * h, z = lo[2] + (l + q[2] / m) * h, e = h * 0.4, g = unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]); at[id(i, j, l)] = p.length / 3; p.push(x, y, z); nn.push(...g); }
  for (let l = 1; l + 1 < N[2]; l++) for (let j = 1; j + 1 < N[1]; j++) for (let i = 1; i + 1 < N[0]; i++) { const v = V[id(i, j, l)] < 0; for (const [d, a, b] of [[1, N[0], N[0] * N[1]], [N[0], N[0] * N[1], 1], [N[0] * N[1], 1, N[0]]]) { const o = id(i, j, l); if (v === V[o + d] < 0) continue; const q = [at[o], at[o - a], at[o - a - b], at[o - b]]; if (q.some((t) => t < 0)) continue; if (v) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return { p, n: nn, i: I };
}

// ---------------------------------------------------------------- the material
const VS = /* glsl */ `
attribute vec4 aS; attribute vec2 aB; uniform float uTime; uniform vec4 uWindV; varying vec3 vWpos;
#ifdef PIT
uniform vec3 uEyeW, uRink; varying vec3 vPm; varying vec3 vEye;
#endif
varying vec3 vN; varying vec2 vP; varying vec2 vB; varying float vAo; varying float vOc; flat varying ivec2 vS;
void main(){ vP=uv; vB=aB; float hi=mod(floor(aS.w+.5),2.), h2=mod(floor(aS.y+.5),2.); vOc=(aS.w-hi)/254.; vAo=(aS.y-h2)/254.; vS=ivec2(int(aS.x+.5)+256*int(hi+h2*2.+.5),int(aS.z+.5)); vec3 P=position, Nm=normal;
  if(aB.x<0.&&aB.x>-1.) P.xy-=Nm.xy*sign(dot(Nm.xy,vec2(-.45,.9)))*aB.x*(sin(uTime*2.6+aB.y*5.-uv.x*2.4)+.5*sin(uTime*4.3+aB.y*3.-uv.x*4.1))*.45*clamp(.22+.2*uWindV.z,.3,1.5); // a flag in the wind (gfx/wind.js): aB.x says how far this corner may swing, in still air it hardly does
  #ifdef PIT
  if(aB.x<-1.5){ float id=-aB.x-2., h=fract(sin(id*12.99+4.1)*43758.5), l=fract(id*.618+.13), rx=16.6*(.45+.53*l), ry=7.6*(.35+.62*l), v=(1.5+1.9*h)*1.4/(rx+ry), q=uTime*v+id*2.399, a=atan(ry*cos(q),-rx*sin(q)), st=sin(uTime*(2.4+h)+id*3.); // SKATE: every skater on an oval of its own, leaning into the bend, pushing off to the sides
    P.x+=st*sign(P.y)*.24*max(0.,1.-P.z/.9); P.y=P.y+sign(P.y)*max(0.,-st*sign(P.y))*.12*max(0.,1.-P.z/.9)+P.z*(.05+.05*h); P.x+=P.z*P.z*.05; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); P.xy=r*P.xy+uRink.xy+vec2(cos(q)*rx,sin(q)*ry); P.z+=uRink.z; Nm.xy=r*Nm.xy; }
  vPm=P; vEye=(inverse(modelMatrix)*vec4(uEyeW,1.)).xyz;
  #endif
  vN=mat3(modelMatrix)*Nm; vec4 w=modelMatrix*vec4(P,1.); HIGH_AT vWpos=w.xyz; /*hill:level*/gl_Position=projectionMatrix*viewMatrix*w; }`;
// Window rows (texels 5-11): strip width, depth of the strip, windows in it, gap | sill height, window height, depth of the glass, window width | panes across, panes up, frame, bar |
// glass colour, reflection | spandrel colour, carving | frame colour, metal | share of blinds, share lit at night, brightness of the rooms, metal of the spandrel.
const FS = /* glsl */ `
#ifdef PIT
uniform mat4 projectionMatrix; uniform vec4 uPit; varying vec3 vPm; varying vec3 vEye;
#endif
uniform sampler2D uSurf, uDecal; varying vec3 vN; varying vec2 vP; varying vec2 vB; varying float vAo; varying float vOc; flat varying ivec2 vS;
#define T(k) texelFetch(uSurf,ivec2(k,vS.x),0)
struct Pix { vec3 c; vec3 n; float r; float m; float ao; float s; float g; };
Pix pmix(Pix a, Pix b, float t){ return Pix(mix(a.c,b.c,t),mix(a.n,b.n,t),mix(a.r,b.r,t),mix(a.m,b.m,t),mix(a.ao,b.ao,t),mix(a.s,b.s,t),mix(a.g,b.g,t)); }
float aa(float d, float w){ return clamp(d/max(w,1e-5)+.5,0.,1.); }
float band(float x, float a, float b, float w){ return clamp(aa(x-a,w)+aa(b-x,w)-1.,0.,1.); }
// share of the pixel (width w) covered by [a,b) of every period P
float per(float x, float P, float a, float b, float w){ w=max(w,1e-4); vec2 X=(x+vec2(.5,-.5)*w-a)/P, F=floor(X)*(b-a)+min(fract(X)*P,vec2(b-a)); return clamp((F.x-F.y)/w,0.,1.); }
float rosette(vec2 q){ float r=length(q), a=atan(q.y,q.x), p=.62+.3*cos(a*6.); return smoothstep(p+.12,p-.12,r)*(.45+.55*smoothstep(.0,.55,r))*step(.16,r)+smoothstep(.2,.1,r)*.9; }
// height of carved patterns, 0 deep .. 1 proud
float gPx=0.;
float carve(int t, vec2 p, vec2 k){
  if(t==1){ float x=fract(p.x/k.x)-.5; return 1.-smoothstep(.0,1.,1.-abs(x)*2.6)*.9; }
  if(t==2){ vec2 q=(fract(p/k)-.5)*2.; float e=max(abs(q.x),abs(q.y)); return max(smoothstep(.80,.86,e),rosette(q*1.35)*.75)+.12*smoothstep(.62,.66,e)*step(e,.8); }
  if(t==3){ vec2 q=vec2(fract(p.x/k.x)-.5,p.y/k.y-.5); float e=length(vec2(q.x*2.9,(q.y+.05)*2.1)), d=abs(q.x*2.); return max(smoothstep(1.,.55,e),smoothstep(.9,.97,d)*step(-.35,q.y)); }
  if(t==4){ vec2 q=p/k; float c=floor(q.x), x=abs(fract(q.x)-.5)*2., y=fract(q.y); vec2 s=vec2(x*1.7,y*2.); float st=sin(s.x*3.4+sin(s.y*3.1)*1.5), a=length(vec2(fract(s.x*1.3+.25*sin(s.y*4.))-.5,fract(s.y*1.15)-.5)); float v=m_vno(vec2(x*5.+c*7.,y*5.),3.)*.5+m_vno(vec2(x*11.,y*11.+c*3.),4.)*.3; return smoothstep(.42,.12,a)*.8+smoothstep(.75,.95,st)*.6*(1.-smoothstep(.42,.12,a))+v*.35; }
  if(t==5){ float row=floor(p.y/k.y), o=mod(row,2.)*.5; vec2 f=vec2(fract(p.x/k.x+o)*k.x,p.y-row*k.y), e=min(f,k-f); return smoothstep(.005,.05,min(e.x,e.y)); }
  if(t==6){ vec2 q=fract(p/k)*vec2(8.,7.), i=floor(q); float a=(i.y==0.||i.y==6.)?1.:0.; if(i.y==5.&&i.x<7.) a=1.; if(i.x==0.||(i.x==6.&&i.y>1.)||(i.y==1.&&i.x>1.)||(i.x==2.&&i.y<4.)||(i.y==3.&&i.x>1.&&i.x<5.)) a=1.; return a; }
  if(t==7){ vec2 q=vec2(abs(fract(p.x/k.x)-.5)*2.,fract(p.y/k.y)); float d=q.y-q.x*.55, f=fract(d*4.); return smoothstep(.0,.25,f)*smoothstep(1.,.6,f)*.8+.2*step(q.x,.06); }
  if(t==8){ vec2 q=vec2((fract(p.x/k.x)-.5)*k.x/k.y,p.y/k.y-.5)*2.; float r=length(q), a=atan(q.y,q.x), w=smoothstep(.2,.08,abs(r-.62))*(.65+.35*sin(a*22.+r*9.)); float g=smoothstep(.13,.04,abs(q.y+.05+.55*exp(-pow(abs(abs(q.x)-k.x/k.y),2.)*2.6)-.35))*step(.95,r)*(.7+.3*sin(q.x*26.)); return max(max(w,g),smoothstep(.34,.2,r)*.8); }
  if(t==9){ float x=fract(p.x/k.x)-.5; return sqrt(max(0.,1.-x*x*4.)); }
  if(t==10){ vec2 q=p/k; q=vec2(q.x+q.y,q.x-q.y); vec2 f=abs(fract(q)-.5); return smoothstep(.36,.46,max(f.x,f.y))+smoothstep(.2,.08,length(f))*.7; }
  if(t==11){ vec2 q=p/k; float r=floor(q.y); vec2 f=vec2(fract(q.x+mod(r,2.)*.5)-.5,fract(q.y)); return 1.-smoothstep(.3,.62,length(vec2(f.x,f.y*.62)))*.9; }
  if(t==12){ float x=fract(p.y/k.y)-.5; return sqrt(max(0.,1.-x*x*4.)); }
  if(t==13) return fract((p.x+p.y*1.4)/k.x);
  if(t==14){ // web of a riveted girder k.y high: angle irons along both edges and across it every k.x, with their rivets
    float y=min(p.y,k.y-p.y), x=abs(fract(p.x/k.x)-.5)*k.x, a=max(smoothstep(.10,.09,y),smoothstep(.055,.045,x)*.85), r=1.-smoothstep(.006,.022,gPx); vec2 u=vec2((fract(p.x/.13)-.5)*.13,y-.05), v=vec2(x-.02,(fract(p.y/.13)-.5)*.13);
    return .25+.4*a+.35*r*max(smoothstep(.024,.008,length(u)),y>.12?smoothstep(.024,.008,length(v)):0.); }
  if(t==15){ // plate k.x wide with a row of rivets k.y apart along each edge
    float x=(.5-abs(fract(p.x/k.x+.5)-.5))*k.x-.045, r=1.-smoothstep(.006,.022,gPx); return .5+.5*r*smoothstep(.024,.008,length(vec2(x,(fract(p.y/k.y)-.5)*k.y))); }
  if(t==17){ vec2 u=(fract(p/k)-.5)*k; return .5+.5*(1.-smoothstep(.006,.022,gPx))*smoothstep(.024,.008,length(u)); } // rivets or bolts in rows, k.x apart along the bar and k.y across it
  return 0.; }
vec3 bump(int t, vec2 p, vec4 k, float px){ // normal.xy and height
  float f=min(k.y,k.z), fade=1.-smoothstep(.16,.5,px/f); if(t==0||fade<=0.) return vec3(0.,0.,.7); gPx=px; float e=t>13?max(.004,px*.6):max(f*.018,px*.6), h=carve(t,p,k.yz); vec2 g=vec2(carve(t,p+vec2(e,0.),k.yz),carve(t,p+vec2(0.,e),k.yz))-h; return vec3(-clamp(g/e*k.w,-1.6,1.6)*fade,mix(.7,h,fade)); }
// steel one can see through: crossed lacing, posts, rails and a rim. A bar thinner than a pixel shows in as many frames as it covers, so ropes and trusses neither flicker nor grow fat far away
float lace(vec2 p, vec2 fw){ vec4 a=T(6), b=T(7); float o=1., h=T(8).x;
  if(a.x>0.){ float l=length(a.xy), P=a.x*a.y/l; vec2 s=vec2(p.y*a.x-p.x*a.y,p.y*a.x+p.x*a.y)/l, w=(abs(dFdx(s))+abs(dFdy(s)))*.8; o*=(1.-per(s.x+a.z*.5,P,0.,a.z,w.x))*(1.-per(s.y+a.z*.5,P,0.,a.z,w.y)); }
  if(b.y>0.) o*=1.-per(p.x+b.y*.5,b.x,0.,b.y,fw.x); if(b.w>0.) o*=1.-per(p.y+b.w*.5,b.z,0.,b.w,fw.y); if(a.w>0.) o*=band(p.y,a.w,h-a.w,fw.y); o=1.-o; return o*smoothstep(.02,.18,o); } // the faintest net would only be scattered dots: it fades out
// a carriageway of a bridge: worn wheel tracks, oil between them, tar in the cracks, joints of steel, and its painted lines. p.x along, p.y across from the low side
void roadway(inout Pix q, vec2 p, vec2 fw, float px){ vec4 a=T(6), b=T(7); float W=a.x, n=max(a.y,1.), y=p.y-a.z, S=W-a.z-a.w, lw=S/n, in1=band(y,0.,S,fw.y), l=(fract(y/lw)-.5)*lw, nz=m_vno(p*vec2(.045,.35),3.), track=exp(-pow((abs(l)-.86)/.3,2.))*in1, oil=exp(-pow(l/.42,2.))*in1;
  q.c*=.86+.28*m_vno(p*vec2(.012,.09)+7.,5.); q.c*=mix(1.,.82,track*(.45+.55*nz)); q.c*=mix(1.,.72,oil*smoothstep(.35,.75,m_vno(p*vec2(.11,.8),9.)*.6+nz*.4)); q.c=mix(q.c,q.c*1.18,(1.-in1)*.7); q.r=mix(q.r,q.r*.86,track);
  #ifndef PLAIN
  if(px<.12){ float f=1.-smoothstep(.05,.12,px), wx=p.x+(m_vno(p*vec2(.3,.9),2.)-.5)*2.2, cr=m_hsh(vec2(floor(wx/9.),3.),5.), tar=band(abs(fract(wx/9.)-.5)*9.,0.,.03+.03*nz,fw.x)*step(.45,cr), ln=band(abs(fract(y/lw+.5)-.5)*lw-.16+(m_vno(p*vec2(.5,2.),4.)-.5)*.1,-.02,.03,fw.y)*step(.3,m_vno(p*vec2(.06,.0),6.)); float t=max(tar,ln)*f*in1; q.c=mix(q.c,vec3(.018),t*.8); q.r=mix(q.r,.45,t*.6); }
  #endif
  float J=36.6, j=per(p.x,J,0.,.5,fw.x), jt=per(p.x,J,.2,.3,fw.x); q.c=mix(q.c,vec3(.20,.195,.185),j*.75); q.r=mix(q.r,.55,j*.7); q.m=mix(q.m,.5,j*.5); q.c*=1.-.85*jt; // expansion joint
  float wear=mix(1.,smoothstep(.12,.62,m_vno(p*vec2(1.1,6.),8.)*.5+m_vno(p*9.,7.)*.5+.16),1.-smoothstep(.03,.25,px)), edge=.14, w0=band(y,-.02,edge,fw.y), w1=band(y,S-edge,S+.02,fw.y), dash=per(y+.07,lw,0.,.14,fw.y)*band(y,lw*.5,S-lw*.5,fw.y)*per(p.x,12.2,0.,3.05,fw.x); vec3 Wh=vec3(.60,.60,.57), Ye=vec3(.60,.36,.045);
  float hi=step(.5,b.y), two=step(.5,b.x), mid=two*max(band(y-S*.5,-.24,-.1,fw.y),band(y-S*.5,.1,.24,fw.y)); if(two>.5) dash*=1.-band(y-S*.5,-.4,.4,fw.y)*step(.5,1.-mod(n,2.)); float ye=max(two>.5?0.:mix(w0,w1,hi),mid), wh=max(max(two>.5?max(w0,w1):mix(w1,w0,hi),dash)*(1.-ye),0.); float pa=max(ye,wh)*wear*.92;
  q.c=mix(q.c,mix(Wh,Ye,ye/max(ye+wh,1e-3)),pa); q.r=mix(q.r,.6,pa); q.n=normalize(mix(q.n,vec3(0.,0.,1.),pa*.5)); }
float gGl=0.; vec3 gF0=vec3(0.);
// what a pane mirrors: the sky above a rough skyline that sinks as one looks from higher up, sunlit fronts below it
vec3 mirror(vec3 R, float bl){ float e=R.z, hz=mix(.60,.06,smoothstep(4.,170.,vWpos.z)); vec3 sky=uHaze.rgb*mix(vec3(1.02,1.02,1.),vec3(.40,.58,.84),smoothstep(0.,.8,e)); float k=1.;
  #ifndef PLAIN
  float a=atan(R.y,R.x)*7.; vec2 b=vec2(floor(a),floor(vWpos.z*.03)); k=hash2(b+3.); hz*=mix(.62+.6*k,.62+.6*hash2(b+vec2(4.,3.)),smoothstep(.9,1.,fract(a)));
  if(e>.02){ vec2 q=R.xy/(e+.22)*1.3; float c=vno(q+7.)*.55+vno(q*2.7+3.)*.3+vno(q*6.1)*.15; sky=mix(sky,uHaze.rgb*1.28,smoothstep(.5,.72,c)*.75*smoothstep(.02,.2,e)); }
  #endif
  return mix(uHaze.rgb*mix(vec3(.23,.21,.19),vec3(.40,.35,.29),k)*smoothstep(-1.2,.1,e),sky,smoothstep(hz-bl,hz+bl,e)); }
void main(){
  #ifdef PIT
  // a pit in ground that has no hole: what lies below the street shows only through the opening, and is written just in front of the ground there, deeper things a little less so
  gl_FragDepth=gl_FragCoord.z; if(vPm.z<-.001){ vec3 d=vPm-vEye; float k=-vEye.z/d.z; vec2 o=vEye.xy+d.xy*k; if(vEye.z<=0.||any(lessThan(o,uPit.xy))||any(greaterThan(o,uPit.zw))) discard; float l=length(d)*(1.-k); vec4 c=projectionMatrix*viewMatrix*vec4(uEyeW+(vWpos-uEyeW)*k*mix(.988,.998,l/(l+30.)),1.); gl_FragDepth=c.z/c.w*.5+.5; }
  #endif
  vec4 k0=T(0),k1=T(1),k2=T(2),k3=T(3),k4=T(4),k5=T(5),kF=T(12); vec3 N=normalize(vN); float sd=float(vS.y)*7.+1.;
  vec3 Tg=abs(N.z)>.97?vec3(1.,0.,0.):normalize(cross(vec3(0.,0.,1.),N)), Bt=cross(N,Tg), V=normalize(uEyeW-vWpos); vec2 p=vP, fw=max(abs(dFdx(p)),abs(dFdy(p)))*1.1+1e-5; float px=max(fw.x,fw.y);
  int kind=int(k0.w+.5), cv=int(k4.x+.5); vec4 dec=texture2D(uDecal,kind==4?vP:vec2(0.)); if(kind==4) p=vWpos.xz; float thin=0.; if(kind==5){ thin=lace(vP,fw); if(thin<ignW(gl_FragCoord.xy)*.96+.02) discard; thin=step(thin,.9); }
  // the wall itself
  Surf s; if(kind==1) s=brickWall(p,k1.w,k0.rgb,k1.rgb,k0.rgb*1.16,vec3(.27,.24,.19),1.,k3.z,60.,sd); else { bool pl=kind==0&&k1.w==14.; /* boards: the grain of the scan runs upright, theirs along x */ s=stoneWall(pl?p.yx+vec2(0.,1960.):p,k1.w,k0.rgb,k1.rgb,pl?k2.yx:k2.xy,k2.z,k2.w,k3.x,k3.y,kind==0?k3.z:0.,sd); if(pl) s.n.xy=s.n.yx; if(kind>=2&&kind<6) s.c=mix(s.c,k0.rgb,.6); }
  Pix q=Pix(s.c,s.n,kind>=2&&kind<6?k3.y:s.r,k3.w,s.ao,1.,0.);
  if(cv==16){ // bough of a fir: twigs that slant towards its tip, ragged with needles. vP: along and across in units of its half width, vB.y: 0 at its rim, 1 in the middle
    float f=abs(fract((p.x-abs(p.y)*.8)/k4.y)-.5)*2., fz=m_vno(p*19.,3.)*.6+m_vno(p*43.,5.)*.4, th=mix(.02,1.15,smoothstep(0.,.62,vB.y))+(fz-.5)*.75+smoothstep(.09,.04,abs(p.y)), far=smoothstep(.05,.22,px/k4.y); if(mix(step(f,th),clamp(th,0.,1.),far)<=ignW(gl_FragCoord.xy)*far*.96+.02) discard;
    float up=1.-smoothstep(.1,1.,f), rim=1.-vB.y; q.c*=mix(.5,1.25,up*(1.-far)+.55*far)*mix(.62,1.5,rim*rim)*(.8+.4*fz); q.n=normalize(vec3(q.n.xy+vec2(0.,(fz-.5)*.9),q.n.z)); q.ao*=mix(.45,1.,up*.6+rim*.4); }
  else if(cv>0){ vec3 b=bump(cv,p,k4,px); q.n=normalize(vec3(q.n.xy+b.xy,q.n.z)); q.ao*=mix(.42,1.,smoothstep(0.,.75,b.z)); q.c*=mix(.72,1.04,smoothstep(0.,.8,b.z)); }
  if(kind!=4&&vB.x<=0.&&k5.w>0.){ // rust: runs down from seams, blooms in patches
    float ru=m_vno(p*vec2(1.7,.45)+sd,7.)*.5+m_vno(p*vec2(7.,1.6)+sd,8.)*.32+m_vno(p*23.,9.)*.18, a=smoothstep(.74-.22*k5.w,.86-.20*k5.w,ru); q.c=mix(q.c,mix(vec3(.13,.055,.025),vec3(.24,.11,.05),m_vno(p*9.,4.)),a*.85); q.r=mix(q.r,.95,a); q.c*=1.-.25*k5.w*smoothstep(.35,.7,m_vno(p*vec2(.6,.25)+3.,5.)); }
  if(kind==4){ // cut out drawings: a sharp edge from near; bars thinner than a pixel show in as many frames as they cover, else they would run together or vanish
    float a=dec.a, tx=max(length(dFdx(vP)*vec2(2048.,3072.)),length(dFdy(vP)*vec2(2048.,3072.))); vec4 bh=T(6); float ig=ignW(gl_FragCoord.xy); bool one=bh.w>.5&&ig<smoothstep(1.3,2.6,tx); if(k3.x>5.&&!one&&a<mix(.5,ig*.96+.02,smoothstep(.7,1.6,tx))) discard; q.c=mix(q.c,min(dec.rgb/max(a,.04),vec3(1.))*k1.rgb,k3.x>5.?1.:a); if(one){ q.c=mix(bh.rgb,q.c,a); q.g+=T(7).x*uDark*(1.-a); } q.g=k5.y*uDark*a+k5.z*a; q.n=mix(q.n,vec3(0.,0.,1.),a*.7); }
  if(kind==6) roadway(q,p,fw,px);
  if(vB.x>0.&&kind<4){ // windows: piers in front, spandrels behind them, glass behind those
    vec4 k6=T(6),k7=T(7),k8=T(8),k9=T(9),kA=T(10),kB=T(11); float P=vB.x, H=vB.y, nw=max(k5.z,1.), gap=k5.w, w=k6.w, ws=min(k5.x>0.?k5.x:nw*w+(nw-1.)*gap,P), d1=k5.y, a1=(P-ws)*.5, b1=a1+ws; w=(ws-(nw-1.)*gap)/nw; float ip=w+gap, y0=k6.x, h=min(k6.y,H-y0), d2=k6.z;
    vec3 vt=vec3(dot(V,Tg),dot(V,Bt),dot(V,N)), lt=vec3(dot(uSunV,Tg),dot(uSunV,Bt),dot(uSunV,N)); vec2 sl=clamp(vt.xy/max(vt.z,.09),-9.,9.), ls=clamp(lt.xy/max(lt.z,.04),-20.,20.); float day=step(0.,lt.z);
    if(kF.w>0.){ float yb=p.y-floor(p.y/H)*H, bb=mix(band(yb,y0-.08,y0+h+.08,fw.y),(h+.16)/H,smoothstep(.3,.9,fw.y/H)); q.c=mix(q.c,q.c*(1.-kF.w),bb); }
    float id=floor(p.x/P), row=floor(p.y/H), xl=p.x-id*P, fx=smoothstep(.2,.6,fw.x/ws), cS=per(p.x,P,a1,b1,fw.x);
    if(cS>0.){
      vec2 p1=vec2(xl,p.y)-sl*d1; float bS=mix(band(p1.x,a1,b1,fw.x),clamp(1.-abs(sl.x)*d1/ws,0.,1.),fx), q1=p1.x+ls.x*d1, sS=d1>0.?mix(band(q1,a1,b1,max(fw.x,.012+.02*d1)),clamp(1.-abs(ls.x)*d1/ws,0.,1.),fx):1.;
      vec3 spc=k9.rgb; Pix st=Pix(d1>0.||k9.w>0.||kB.w>0.?spc:q.c,d1>0.?vec3(0.,0.,1.):q.n,kB.w>0.?.42:q.r,kB.w,1.-.45*exp(-min(p1.x-a1,b1-p1.x)/max(d1*1.3,.02))*step(.01,d1),sS,0.); if(d1>0.&&kB.w<=0.) st.c*=mix(vec3(1.),s.c/max(k0.rgb,vec3(.02)),.8);
      float r1=floor(p1.y/H), yl=p1.y-r1*H; int sc=int(k9.w+.5); if(sc>0){ vec3 b=bump(sc,vec2(p1.x-a1,yl-y0-h),vec4(k9.w,ws/max(1.,floor(ws/max(H-h,.2)+.5)),H-h,.03),px); st.n=normalize(vec3(b.xy,1.)); st.ao*=mix(.45,1.,b.z); st.c*=mix(.7,1.05,b.z); }
      float xs=p1.x-a1, j=clamp(floor((xs+gap*.5)/ip),0.,nw-1.), x2=xs-j*ip, fi=smoothstep(.3,.9,fw.x/ip), fy=smoothstep(.3,.9,fw.y/H), cW=mix(band(x2,0.,w,fw.x),w*nw/ws,fi)*mix(band(yl,y0,y0+h,fw.y),h/H,fy);
      if(cW>0.){
        vec2 p2=vec2(x2,yl)-sl*d2, q2=p2+ls*d2; float far=max(fi,fy), bW=mix(band(p2.x,0.,w,fw.x)*band(p2.y,y0,y0+h,fw.y),clamp(1.-abs(sl.x)*d2/w,0.,1.)*clamp(1.-abs(sl.y)*d2/h,0.,1.),far);
        float pen=.01+.012*d2, sW=mix(band(q2.x,0.,w,max(fw.x,pen))*band(q2.y,y0,y0+h,max(fw.y,pen)),clamp(1.-abs(ls.x)*d2/w,0.,1.)*clamp(1.-abs(ls.y)*d2/h,0.,1.),far); if(d1>0.) sW*=mix(band(a1+j*ip+p2.x+ls.x*(d1+d2),a1,b1,max(fw.x,pen+.02*d1)),clamp(1.-abs(ls.x)*d1/ws,0.,1.),fx);
        float tx=(sl.x>0.?x2:w-x2)/max(abs(sl.x),1e-3), ty=(sl.y>0.?yl-y0:y0+h-yl)/max(abs(sl.y),1e-3); Pix rv=Pix(st.c*.96,tx<ty?vec3(sign(sl.x),0.,.02):vec3(0.,sign(sl.y),.02),q.r,0.,.62,1.,0.); if(d2<.02) rv=st;
        // frame, panes and what stands behind them
        vec2 g=vec2(p2.x,p2.y-y0); float fr=k7.z, bw=k7.w, open=mix(band(g.x,fr,w-fr,fw.x),1.-2.*fr/w,fi)*mix(band(g.y,fr,h-fr,fw.y),1.-2.*fr/h,fy); if(k7.x>1.) open*=1.-per(g.x+bw*.5,w/k7.x,0.,bw,fw.x); if(k7.y>1.) open*=1.-per(g.y+bw*.5,h/k7.y,0.,bw,fw.y);
        vec2 wi=vec2(id*nw+j+float(vS.y)*31.,r1+100.); float h1=m_hsh(wi,1.),h2=m_hsh(wi,2.),h3=m_hsh(wi,3.),h4=m_hsh(vec2(floor(wi.x/3.),wi.y),4.), lit=step(mix(h3,h4,.35),kB.y)*uDark;
        vec3 rc=mix(vec3(.62,.57,.5),vec3(.5,.52,.54),h4), in3=rc*.055*mix(.55,1.45,h1)*mix(.6,1.3,smoothstep(y0,y0+h,yl)); float drop=h2<kB.x?mix(.15,1.,h1*h1):0., bl=aa(g.y/h-(1.-drop),fw.y/h);
        #ifndef PLAIN
        if(px<.09){ // a room behind the pane, met by the ray
          vec3 rd=vec3(-vt.xy,max(vt.z,.05)); vec3 ro=vec3(p2.x+(h1-.5)*.6,yl,0.), lo3=vec3(-.7-h1*1.4,.05,-.01), hi3=vec3(w+.7+h3*1.4,min(H-.25,y0+h+.35),3.2+h4*2.5); bool shop=kF.w<-.5; vec2 sw=vec2(0.);
          if(shop){ sw=vec2(floor(dot(vWpos.xy,Tg.xy)-p.x+.5),r1+id*7.); h4=m_hsh(sw,21.); rc=h4<.4?vec3(.66,.60,.50):h4<.6?vec3(.20,.24,.29):h4<.8?vec3(.34,.13,.11):vec3(.17,.25,.21); ro.x=p2.x; lo3=vec3(-.12,.06,-.01); hi3=vec3(w+.12,h-.02,1.9); }
          vec3 tt=(mix(lo3,hi3,step(0.,rd))-ro)/(abs(rd)+1e-4)*sign(rd+1e-6); tt=max(tt,0.); float tm=min(tt.x,min(tt.y,tt.z)); vec3 hp=ro+rd*tm; float fall=exp(-hp.z*.55); vec3 rm=tm==tt.y?(rd.y>0.?rc*1.1:vec3(.2,.16,.12)):tm==tt.z?rc*.8:rc*.9;
          if(tm==tt.y&&rd.y>0.) rm+=lit*2.2*band(fract(hp.x*.55),.3,.7,.06)*band(fract(hp.z*.45),.25,.75,.06); if(tm==tt.z) rm*=.75+.5*m_hsh(floor(hp.xy*vec2(1.6,1.1)),h1*9.); vec3 inn=rm*(.03+.12*fall)*kB.z;
          if(shop){ // spots under the ceiling, and in front of the wall what is for sale: coats on figures, bags on stands
            float dd=hi3.y-hp.y, sa=abs(fract(hp.x/1.15)-.5)*1.15, zg=.85/rd.z; float spot=.28+1.5*smoothstep(dd*.42+.12,dd*.12,abs(sa-.575))/(.7+dd*.8); rm=tm==tt.y?(rd.y>0.?vec3(.22)+6.*step(length(vec2(sa-.575,hp.z-.9)),.055):vec3(.30,.22,.15)*(1.-.6*smoothstep(.42,.12,length(vec2(sa,hp.z-.85))))*spot):rc*spot;
            if(zg<tm){ vec2 g3=(ro+rd*zg).xy, q=vec2((fract(g3.x/1.15)-.5)*1.15,g3.y-.08); vec2 ci=sw+vec2(floor(g3.x/1.15)*3.,5.); float hA=m_hsh(ci,31.), hB=m_hsh(ci,32.), a=abs(q.x), y=q.y, wd=0.; vec3 oc=hB<.25?vec3(.42,.07,.06):hB<.5?vec3(.07,.11,.25):hB<.75?vec3(.55,.42,.27):vec3(.06,.06,.065);
              if(hA<.5){ if(y>.5&&y<1.44) wd=mix(mix(.215,.145,smoothstep(.5,1.02,y)),.205,smoothstep(1.02,1.34,y))*smoothstep(1.5,1.36,y); else if(y<=.5&&abs(a-.08)<.05){ wd=.14; oc=vec3(.05); } if(a>=wd&&(length(vec2(a,(y-1.63)*.78))<.09||(a<.045&&y>1.36&&y<1.6))){ wd=.1; oc=vec3(.70,.66,.60); } }
              else if(hA<.88){ float ph=.4+.55*hB; if(y<ph){ wd=.23; if(a<wd) oc=vec3(.72,.70,.66); } else if(y<ph+.25) wd=.17; else if(abs(length(vec2(a,y-ph-.24))-.085)<.012) wd=.2; }
              if(a<wd&&y>0.) rm=oc*(.35+.75*sqrt(max(0.,1.-a*a/(wd*wd)*.8)))*(.65+.45*clamp(y/1.6,0.,1.)); }
            inn=rm*.075*kB.z*mix(1.,.58,uDark); }
          in3=mix(inn,shop?rc*.05*kB.z*mix(1.,.58,uDark):in3,smoothstep(.05,.09,px)); }
        #endif
        vec3 blc=mix(vec3(.62,.58,.5),vec3(.44,.45,.45),h3)*(.93+.07*sin(g.y*125.)*(1.-smoothstep(.006,.02,fw.y))); in3=mix(in3,blc*.34,bl*step(.001,drop));
        vec3 warm=mix(vec3(1.,.70,.40),vec3(.92,.95,1.),step(.45,h4)); in3=mix(in3,in3*warm*2.2+warm*.03,lit); in3*=mix(vec3(1.),k8.rgb*1.6,.7);
        vec3 wob=vec3((m_vno(g*1.1+wi*3.,5.)-.5)*.022+(h1-.5)*.012,(m_vno(g*.9+wi*5.,6.)-.5)*.022+(h2-.5)*.012,1.); wob.xy*=1.-far;
        gGl=cS*bS*cW*bW*open; gF0=k8.rgb/max(max(k8.r,k8.g),max(k8.b,.01))*k8.w; Pix gl=Pix(in3,normalize(wob),.045+.12*far,0.,.86,sW,lit*2.6*kB.z+max(kB.z-1.,0.)*.15), fm=Pix(kA.rgb,vec3(0.,0.,1.),.5,kA.w,.9,sW,0.); gl=pmix(fm,gl,open); gl=pmix(rv,gl,bW); st=pmix(st,gl,cW); }
      Pix jm=Pix(q.c*.98,vec3(sign(sl.x),0.,.03),q.r,q.m,.7,1.,0.); st=pmix(jm,st,bS); st.s*=mix(1.,day,step(.001,d1+d2)); q=pmix(q,st,cS); } }
  vec3 gF=vec3(0.); if(kF.x>0.){ // above 2 the thing glows by itself (lamps, crowns, signs); below, floodlights stand at the foot of the wall every 7 m and shine up: undersides and relief catch the light, ledges stay dark, the pools melt together higher up
    vec3 L=normalize(vec3(N.xy*.55,-.8)), w=normalize(Tg*q.n.x+Bt*q.n.y+N*q.n.z); vec4 kT=T(13); float z=vWpos.z, h=max(z-kF.y,0.), hz=clamp(h/max(kF.z-kF.y,1.),0.,1.), pool=.5+.5*cos(dot(vWpos.xy,Tg.xy)*.9), on=uDark*(1.-gGl)*smoothstep(kF.y-.5,kF.y+.5,z)*(1.-smoothstep(kF.z-1.,kF.z+6.,z)*step(kF.x,2.));
    if(kF.x>2.) q.g+=kF.x*on*mix(1.,.3,hz);
    else { float far=kF.y>30.&&kF.z-kF.y>35.?3.:1., up=mix(.34,.12,hz)+1.05*exp(-h/(9.*far))+.35*exp(-h/(26.*far)), roof=kT.w>0.?smoothstep(kT.w-2.,kT.w+2.,z)*(.18+.95*exp(-max(z-kT.w,0.)/16.)):0.; // strong at the foot, darker in the middle, bright again where lamps stand on the roof
      gF=kF.x*on*q.ao*vAo*mix(.13,1.,vOc*vOc)*clamp(dot(w,L)*1.7-.2,.03,1.3)*(up*mix(1.,.4+.85*pool,smoothstep(9.,0.,h)*step(.3,length(N.xy)))*kT.rgb+roof*mix(kT.rgb,vec3(.92,.98,1.08),.75)); } }
  if(kind==3){ q.c=k0.rgb; q.m=k3.w; q.r=k3.y; q.n=vec3(0.,0.,1.); }
  vec3 wn=normalize(Tg*q.n.x+Bt*q.n.y+N*q.n.z); float up=max(wn.z,0.), wet=uWet*.6; q.c*=1.-.35*wet; q.r=mix(q.r,q.r*.45,wet); float sn=uSnow*smoothstep(.45,.8,wn.z+vno(vWpos.xy*7.)*.2-.1); q.c=mix(q.c,vec3(.82,.85,.9),sn); q.r=mix(q.r,.85,sn); q.m*=1.-sn;
  gSun=q.s; lit(q.c,wn,q.r,q.m,q.ao*vAo,q.g);
  gl_FragColor.rgb+=q.c*gF*(1.-hazeAt(distance(vWpos,uEyeW)));
  if(wn.z<-.1&&uUnder<.5){ // what hangs high over a river or a street gets the light that water and ground throw up; the coarse light of the city leaves such undersides black
    vec3 dn=max(vec3(uOpen[0].x+uOpen[0].w,uOpen[1].x+uOpen[1].w,uOpen[2].x+uOpen[2].w),0.)+uSunE*max(uSunV.z,0.); gl_FragColor.rgb+=q.c*(1.-q.m)*mix(.45,1.,q.ao*vAo)*dn*vec3(.040,.042,.039)*smoothstep(-.1,-.8,wn.z)*smoothstep(5.,26.,vWpos.z)*(1.-hazeAt(distance(vWpos,uEyeW))); }
  #ifdef TWO
    gl_FragColor.a+=2.*thin; // ropes and lattice thinner than a pixel: some frames show them, the frames together draw them, as they do with twigs
  #endif
  if(gGl>.002&&uUnder<.5){ float f=1.-max(dot(wn,V),0.); gl_FragColor.rgb+=gGl*(1.-sn)*(gF0+(1.-gF0)*f*f*f*f*f)*mirror(reflect(-V,wn),.03); }
  else if(q.m>.3&&uUnder<.5){ vec3 R=reflect(-V,wn); gl_FragColor.rgb+=q.m*q.c*q.ao*vAo*(mirror(R,.05+q.r*.6)-envL(vWpos,R,q.r)*.9)*.85; }
}`;
/** HEAD with one more factor for the sun: the shade of a window's own recess. */
export function sunHead(head = HEAD) { const i = head.indexOf('void lit('); if (i < 0) return `float gSun=1.;\n${head}`; return `float gSun=1.;\n${head.slice(0, i)}${head.slice(i).replace(/sunVis\(vWpos,\s*(\w+)\)/, 'gSun*sunVis(vWpos,$1)')}`; }
/** The same material for a place below the street: rect = the opening in the frame of the model, whose z = 0 is the ground; rink: middle and height of the ice for the skaters. */
export function sunken({ low = false, rect: r, rink = [0, 0, 0] }) { const a = material({ low }), m = new THREE.ShaderMaterial({ name: 'icons, sunken', defines: { ...a.defines, PIT: 1 }, uniforms: { ...a.uniforms, uPit: { value: new THREE.Vector4(...r) }, uRink: { value: new THREE.Vector3(...rink) } }, vertexShader: a.vertexShader, fragmentShader: a.fragmentShader, toneMapped: false }); m.onBeforeRender = a.onBeforeRender; return m; }
let made = null;
/** high: for bridges and railways on the hills, whose corners hold their height over the sea (levels/true.js): only here it becomes one over the ground. */
let lofty = null; export const HIGH = (v) => v.replace('HIGH_AT ', 'w.z-=hillAt(w.xy);').replace('/*hill:level*/', '/*hill:drape w.xy*/');
export function material({ low = false, high = false } = {}) {
  if (high) { if (lofty) return lofty; const a = material({ low }); lofty = new THREE.ShaderMaterial({ name: 'icons, over the sea', defines: { ...a.defines }, uniforms: a.uniforms, vertexShader: HIGH(VS), fragmentShader: a.fragmentShader, toneMapped: false }); lofty.onBeforeRender = a.onBeforeRender; return lofty; }
  if (made) return made; const D = {}; if (low) D.PLAIN = 1;
  made = new THREE.ShaderMaterial({ name: 'icons', defines: { ...D, ...(low ? { OUT2_OFF: 1 } : {}) }, uniforms: { ...W, ...MAT, uSurf: { value: tex }, uDecal: { value: null } }, vertexShader: VS.replace('HIGH_AT ', ''), fragmentShader: OUT2 + sunHead() + GLSL_MAT + FS, toneMapped: false });
  made.uniforms.uWindV = WIND.uWindV; made.onBeforeRender = () => { if (!made.uniforms.uDecal.value) made.uniforms.uDecal.value = sheet(); }; tex.needsUpdate = true; return made;
}
