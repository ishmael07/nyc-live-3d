// One stretch of the underground around the visitor: the tunnel, and the platforms in it with their vaults, girders, columns, lamps, pipes, tracks and furniture.
// Measures of the real thing: steel every five feet, a column every fifteen, lamps eight feet long with hardly a gap; the walls and signs of each line as they were built (walls.js, station.js).
import { slotOf, THING, detail } from './under.js'; import { DECK as P0, hang } from './tubes.js';
import { track, third, sweeper, straight, GAUGE } from './rails.js';
import { rgb, column, brace, post, lamp, block, tie, perch, bench, basket, rod, clamp, flange, totem, help, barred, filler, voice, pier, stop, part } from './parts.js';

export const TOP = 4.7, LAMP = 4.2, BAY = 1.524, STEP = 4.572, STAIR = 24, RISERS = 21; // ceiling and tubes over the rails; the stairs have 21 steps and begin 24 m from the middle of the platform
/** The ceilings over the platforms: rib: width of what runs across every five feet, low: its underside, spring and crown: the vault or panel between two of them. */
const CEIL = { ind: { rib: 0.17, low: 4.4, spring: 4.45, crown: 4.72, n: 8 }, irt: { rib: 0.36, low: 4.4, spring: 4.63, crown: 4.7, n: 4 }, bmt: { rib: 0, crown: 4.66 }, late: { rib: 0, crown: 4.62 }, new: { rib: 0, crown: 4.7 } };
/** What hangs in bundles on the columns between two tracks: [to the side, height, radius, colour]. */
const CABLES = [[0.135, 2.93, 0.034, '#1d1c1b'], [0.14, 3.01, 0.026, '#2b2927'], [0.13, 3.10, 0.041, '#191817'], [0.15, 3.36, 0.022, '#38342f'], [-0.13, 2.98, 0.038, '#201f1d'], [-0.145, 3.08, 0.024, '#33302c'], [-0.135, 3.42, 0.03, '#242220']];
const side = (p) => (p.w > 0 ? p.a : p.b), IN = 1.05; // the edge of a side platform; how far behind it the columns stand

/** Where the rows of tubes hang, up to four, to the right of our own track. */
export function rowsOf(f, k) {
  if (f.st < 0) return [f.hi - 0.08, f.lo + 0.08, 999, 999]; const o = [], more = [];
  for (const p of f.pl) { const W = p.b - p.a; if (p.w) { o.push(side(p) + p.w * 0.45); if (W > 3.2) more.push(side(p) + p.w * (k === 'ind' ? 1.66 : Math.min(3.1, W - 1.2))); } else { o.push(p.a + 0.45, p.b - 0.45); if (W > 6) more.push((p.a + p.b) / 2); } }
  const near = (a, b) => Math.abs(a) - Math.abs(b); o.sort(near); more.sort(near); const r = [...o, ...more].slice(0, 4); while (r.length < 4) r.push(999); return r;
}
/** Where the columns of a platform stand. */
export const colsOf = (T, p) => (T.none ? [] : p.w ? [side(p) + p.w * IN] : p.b - p.a > 5 ? [p.a + 1.15, p.b - 1.15] : [(p.a + p.b) / 2]);
const middle = (p) => (p.a + p.b) / 2, wallX = (p, d) => (p.w > 0 ? p.b - d : p.w < 0 ? p.a + d : middle(p)); // d: metres from the wall; on an island its middle
/** Where the things of a platform stand, in metres along from its middle, between the columns (one every STEP). The walk keeps feet and lens off them by the same numbers (layout() in station.js). */
export const FIT = { signs: [-62, -33, 0, 33, 62], names: [-66.29, -43.43, -20.57, 2.286, 20.57, 43.43, 66.29], clocks: [-45, -15, 15, 45], benches: [-52.58, -11.43, 11.43, 52.58], baskets: [-20.5, 7.2, 38], helps: [-34.29, 34.29], screens: [-16.8, 20.2] };
const signW = (p) => Math.min(3.66, p.b - p.a - 1.2), helpX = (p) => (p.w ? side(p) + p.w * IN : middle(p) - 0.9), screenX = (p) => (p.b - p.a < 4 ? null : p.w ? wallX(p, 1.35) : middle(p));
/** fn(o, x, half along, half across, height) for everything on platform p that nobody walks through, columns apart. */
export function standing(p, fn) { for (const o of FIT.benches) fn(o, wallX(p, 0.3), 1.56, p.w ? 0.28 : 0.54, 0.87); for (const o of FIT.baskets) fn(o, wallX(p, 0.4), 0.3, 0.3, 0.99); for (const o of FIT.helps) fn(o, helpX(p), 0.12, 0.13, 2.41); const x = screenX(p); if (x != null) for (const o of FIT.screens) fn(o, x, 0.16, 0.47, 2.2); }
/** fn(o, width, from, to) for the boards that hang over platform p; heights above the rails. */
export function overhead(p, fn) { const w = signW(p); for (const o of FIT.signs) fn(o, w, 3.5, 4.12); for (const o of FIT.clocks) fn(o, 1.76, 3.42, 3.9); }
export const stairOf = (p) => { const w = Math.min(2, p.b - p.a - 2.8); return w < 1.1 ? null : { w, x: p.w > 0 ? p.b - w / 2 : p.w < 0 ? p.a + w / 2 : (p.a + p.b) / 2 }; };

const made = new Map(), once = (key, fn) => { let p = made.get(key); if (!p) made.set(key, (p = fn())); return p; };
const speaker = () => once('speaker', () => part((P) => { P.as(THING.plain(0.3), '#17181a').lathe(0, 0, [[0, 0.02, 1], [0, 0.10], [0.025, 0.115, 1], [0.05, 0.115, 1]], 14); P.as(THING.metal(0.4), '#777a7b').lathe(0, 0, [[0.05, 0.05, 1], [0.16, 0.05, 1]], 10); }));
const camera = () => once('camera', () => part((P) => { P.as(THING.plain(0.5), '#c9cbc9').lathe(0, 0, [[0.0, 0.075, 1], [0.07, 0.085, 1], [0.075, 0.05]], 14); P.as(THING.plain(0.95), '#0b0c0e').lathe(0, 0, [[-0.055, 0.001], [-0.045, 0.036], [-0.02, 0.058], [0.0, 0.064, 1]], 14); }));
/** A box along the wall for wires, a fire hose cabinet, a drain grate: the small things nobody looks at and everybody would miss. */
const cabinet = () => once('cabinet', () => part((P) => { P.as(THING.paint(0.5), '#8b8f8c').box(-0.10, 0, -0.21, 0.21, 0, 0.62, 0.008, 'r'); P.as(THING.metal(0.5), '#5c5f60').box(-0.112, -0.10, 0.13, 0.165, 0.27, 0.35, 0.002); P.as(THING.paint(0.4), '#7b7e7b').tube([[-0.05, 0.05, 0.62], [-0.05, 0.05, 2.7]], 0.014, 6); }));
const manhole = () => once('manhole', () => part((P) => { const n = P.low ? 14 : 28; P.as(THING.metal(0.42), '#34302c'); const ring = (r0, r1, h) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283185, b = ((i + 1) / n) * 6.283185, q = (t, r) => [Math.cos(t) * r, Math.sin(t) * r, h]; P.quad(q(a, r0), q(b, r0), q(b, r1), q(a, r1), [0, 0, 1]); } }; ring(0, 0.285, 0.004); P.as(THING.metal(0.5), '#4a4540'); ring(0.295, 0.34, 0.006); if (!P.low) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (Math.hypot(i, j) < 4.4) P.box(i * 0.06 - 0.019, i * 0.06 + 0.019, j * 0.06 - 0.019, j * 0.06 + 0.019, 0.003, 0.008, 0, 'd'); }));

export function createStretch({ net, S, fit, look, rider, seed, posters }) {
  const black = rgb('#1b1c1e'), soot = rgb('#1a1917'), light = { flat: lamp(false), trough: lamp(true) }, T_ = THING;
  const openings = (f, off) => { const W = fit.well(P0, TOP, RISERS), o = []; for (const p of f.pl) { const t = stairOf(p); if (t) for (const sg of [-1, 1]) { const a = off + sg * (STAIR + W.from), b = off + sg * (STAIR + W.to); o.push({ l0: t.x - t.w / 2, l1: t.x + t.w / 2, s0: Math.min(a, b), s1: Math.max(a, b) }); } } return o.sort((a, b) => a.l0 - b.l0); };
  const same = (a, b) => a.st === b.st && a.tr.length === b.tr.length && a.pl.length === b.pl.length;

  /** frames: [{ s, x, y, z, rx, ry, st, tr, pl, lo, hi, glow }], at(s): place and direction of the line, M: the mesh it goes into. */
  return function build(M, path, dir, F, at) {
    const low = detail.low, used = new Set(), s0 = F[0].s, s1 = F[F.length - 1].s, dF = F.length > 1 ? F[1].s - s0 : 1; M.F = F;
    const row = (f) => rowsOf(f, f.st >= 0 && look(path.ids[f.st]).k); hang(F, row, LAMP);
    const set = (f) => { // the light that goes with this place: rows of tubes, and the slot with what walls and ceiling give back
      const T = f.st >= 0 ? look(path.ids[f.st]) : null, r = row(f); M.rows = r; M.st = Math.round(LAMP * 10) + (T ? 0.48 : 0.3 * f.glow); M.base = T ? path.at[f.st] : Math.round((s0 + s1) / 30) * 15;
      if (!T) { M.slot = slotOf('tunnel', { lo: -6.4, hi: 2.35, bed: -0.2, floor: P0, top: 4.5, pl: [], white: 0.1, dark: 0.1, ground: 0.1, wall: 0.15, track: 0.07 }, [], LAMP); return; }
      const q = (v) => Math.round(v * 4) / 4, sec = { lo: q(f.lo), hi: q(f.hi), bed: -0.2, floor: P0, top: TOP, pl: f.pl.map((p) => ({ a: q(p.a), b: q(p.b), w: p.w })), white: T.k === 'new' ? 0.72 : 0.55, dark: 0.045, ground: T.pave ? 0.4 : 0.17, wall: T.k === 'late' ? 0.5 : 0.66, track: 0.07 };
      const cols = T.none ? [] : f.pl.flatMap((p) => colsOf(T, p)).slice(0, 4), C = CEIL[T.k] || CEIL.late; M.slot = slotOf(`${T.k}|${T.pave}|${sec.lo}|${sec.hi}|${sec.pl.map((p) => `${p.a},${p.b}`)}|${r.map((x) => x.toFixed(1))}`, sec, r, LAMP, cols, T.tone, C.rib ? C.low : 99);
    };
    const near = (s) => { const k = Math.max(0, Math.min(F.length - 1, Math.round((s - s0) / dF))); return { ...F[k], ...at(s) }; };
    // the section between two frames, straight from one to the next as everything that runs along the track is
    const mid = (k, t) => { const f = F[k], n = F[k + 1], g = same(f, n) ? n : { ...n, tr: f.tr, pl: f.pl, lo: f.lo, hi: f.hi }, o = { st: f.st, s: f.s + (g.s - f.s) * t }; for (const e of ['x', 'y', 'z', 'rx', 'ry', 'lo', 'hi']) o[e] = f[e] + (g[e] - f[e]) * t; o.pl = f.pl.map((p, i) => ({ a: p.a + (g.pl[i].a - p.a) * t, b: p.b + (g.pl[i].b - p.b) * t, w: p.w })); return o; };
    const cut = (s, back = false) => { const u = (s - s0) / dF, k = Math.max(0, Math.min(F.length - 2, Math.floor(back ? u - 1e-6 : u + 1e-6))); return mid(k, u - k); }; // back: at a joint, the end of the piece before it
    const gap = (l0, l1, holes) => { const o = []; let x = l0; for (const q of holes) { if (q.l1 < x || q.l0 > l1) continue; if (q.l0 - x > 0.01) o.push([x, q.l0]); x = Math.max(x, q.l1); } if (l1 - x > 0.01) o.push([x, l1]); return o; };
    const paint = (g, hex) => ({ m: S.things, k: g, c: typeof hex === 'string' ? rgb(hex) : hex });
    // where the track runs straight, what lies along it is drawn in pieces of up to ten metres
    const long = straight(F, same);
    for (let k = 0; k + 1 < F.length; k++) {
      const f = F[k], n = F[k + 1], g = same(f, n) ? n : { ...n, tr: f.tr, pl: f.pl, lo: f.lo, hi: f.hi }, inSt = f.st >= 0, T = inSt && look(path.ids[f.st]), off = inSt ? path.at[f.st] : 0; if (inSt) used.add(path.ids[f.st]); set(f); const top = inSt ? TOP + 0.12 : 4.5, B = M.base;
      const R = (m, a0, h0, a1, h1, b0, b1, us, v0, v1, col, k0, k1) => { const L = Math.hypot(a1 - a0, h1 - h0) || 1; M.quad(m, [[f, a0, h0, (f.s - B) / us, v0, k0], [g, b0, h0, (g.s - B) / us, v0, k0], [g, b1, h1, (g.s - B) / us, v1, k1], [f, a1, h1, (f.s - B) / us, v1, k1]], [-(h1 - h0) / L, 0, (a1 - a0) / L], col); };
      const flat = (m, a, b, c, d, h, us, vs, col, w = 0) => M.quad(m, [[f, a, h, (f.s - B) / us, w], [g, c, h, (g.s - B) / us, w], [g, d, h, (g.s - B) / us, w + (d - c) / vs], [f, b, h, (f.s - B) / us, w + (b - a) / vs]], [0, 0, 1], col);
      const upr = (m, a, b, h0, h1, us, v0, v1, col, k0 = 1, k1 = 1) => R(m, a, h0, a, h1, b, b, us, v0, v1, col, k0, k1);
      /** An outline P that runs along at a (here) and b (at the next frame). round: smooth, with the middle c. */
      const far = long[k] ? F[long[k]] : null, G_ = far && same(f, far) ? far : g; // b: how far to the right it lies at the end of a short piece; on a straight run that is where it lies at the end of the long one
      const run = far && sweeper(M, f, G_), sweep = (...o) => { if (run) run(...o); };
      const pipe = (q, a, b, h, r, n = 8) => { if (low) { if (r < 0.03) return; n = 5; } const P = []; for (let i = 0; i <= n; i++) { const t = (i / n) * 6.283185; P.push([Math.cos(t) * r, h + Math.sin(t) * r]); } sweep(q, a, b, P, [0, h]); };

      // ---- tracks
      const order = f.tr.map((c, j) => [c, g.tr[j]]).sort((a, b) => a[0] - b[0]); order.forEach(([c, d], j) => {
        const l = j ? Math.min(1.9, (c - order[j - 1][0]) / 2) : 1.9, r = j + 1 < order.length ? Math.min(1.9, (order[j + 1][0] - c) / 2) : 1.9; R(S.bed, c - l, -0.2, c + r, -0.2, d - l, d + r, 3.8, 0.5 - l / 3.8, 0.5 + r / 3.8);
        track(sweep, S.things, c, d, third(c, f.pl));
        if (j && T?.k !== 'new') { const [c0, d0] = order[j - 1], m = (c + c0) / 2, w = c - c0; if (w > 3.3 && w < 6.4 && !f.pl.some((p) => m > p.a - 0.2 && m < p.b + 0.2)) for (const [e, h, r, col] of CABLES) pipe(paint(T_.plain(0.34), col), m + e, (d + d0) / 2 + e, h, r, 6); }
      });
      flat(S.concrete, f.lo, f.hi, g.lo, g.hi, -0.23, 4, 4, [0.4, 0.4, 0.4]);

      // ---- platforms
      for (const [j, p] of f.pl.entries()) {
        const q = g.pl[j], z = P0, F_ = T.pave ? S.pave : S.floor, u = T.pave ? 4.877 : 4.572, strip = (x, y, k0 = 1, k1 = 1) => { const e = q.a - p.a, w = (l) => (l - p.a - 0.61) / u; M.quad(F_, [[f, x, z, (f.s - B) / u, w(x), k0], [g, x + e, z, (g.s - B) / u, w(x), k0], [g, y + e, z, (g.s - B) / u, w(y), k1], [f, y, z, (f.s - B) / u, w(y), k1]], [0, 0, 1]); };
        const A = p.w < 0 ? p.a : p.a + 0.61, Z = p.w > 0 ? p.b : p.b - 0.61, red = T.k === 'ind' && !T.pave ? 0.3 : 0, a1 = p.w < 0 ? A : A + red, b1 = p.w > 0 ? Z : Z - red; strip(a1, a1 + 0.4, 0.72, 1); strip(a1 + 0.4, b1 - 0.4); strip(b1 - 0.4, b1, 1, 0.72); // it gets darker where nobody cleans: along the yellow strip and at the foot of the wall
        for (const [a, b, d] of [[p.a, q.a, 1], [p.b, q.b, -1]]) {
          if (p.w && p.w !== d) continue; const x = [a, a + d * 0.61, b, b + d * 0.61], h = P0 + 0.011; if (red) { const m = paint(T_.stone(), '#5f3a2e'); M.quad(m, [[f, x[1], z, 0, 0], [g, x[3], z, 0, 0], [g, x[3] + d * red, z, 0, 0], [f, x[1] + d * red, z, 0, 0]], [0, 0, 1], m.c, m.k); }
          M.quad(S.edge, [[f, x[0], h, (f.s - B) / 2.438, 0], [g, x[2], h, (g.s - B) / 2.438, 0], [g, x[3], h, (g.s - B) / 2.438, 1], [f, x[1], h, (f.s - B) / 2.438, 1]], [0, 0, 1]); M.quad(S.flat, [[f, x[1], z, 0, 0], [g, x[3], z, 0, 0], [g, x[3], h, 0, 0], [f, x[1], h, 0, 0]], [d, 0, 0], rgb('#8d6d1c'));
          const E = (P) => (d > 0 ? P : P.map(([l, y]) => [-l, y]).reverse()); sweep(paint(T_.wood(0.2), '#8f7328'), a, b, E([[-0.045, P0 - 0.13], [-0.045, h - 0.012], [-0.033, h], [0, h]].reverse()).map((v) => v)); sweep(paint(T_.stone(), '#3b3631'), a, b, E([[0, P0 - 0.13], [-0.045, P0 - 0.13]])); sweep(paint(T_.stone(), '#46403a'), a, b, E([[0.42, P0 - 0.34], [0.0, P0 - 0.30], [0, P0 - 0.13]])); upr(S.concrete, a + d * 0.42, b + d * 0.42, -0.21, P0 - 0.33, 4, 0, 0.3, [0.55, 0.52, 0.48], 0.6, 1);
        }
      }

      // ---- ceilings between the frames: over the tracks, and flat ones over the platforms; the vaults follow below, bay by bay
      if (!inSt) flat(S.concrete, f.lo, f.hi, g.lo, g.hi, top, 4, 4, [0.6, 0.58, 0.55]);
      else {
        const own = f.pl.map((p, j) => { const q = g.pl[j], w = 0.16; return p.w > 0 ? [p.a + IN, f.hi, q.a + IN, g.hi, p] : p.w < 0 ? [f.lo, p.b - IN, g.lo, q.b - IN, p] : [p.a + IN + 0.1 - w * 0, p.b - IN - 0.1, q.a + IN + 0.1, q.b - IN - 0.1, p]; }).sort((a, b) => a[0] - b[0]); let x = [f.lo, g.lo];
        for (const [a, b, c, d] of [...own, [f.hi, null, g.hi, null]]) { if (a - x[0] > 0.02) { const m = T.k === 'new' ? paint(T_.paint(0.3), '#3c3e40') : paint(T_.stone(), '#1d1b19'); M.quad(m, [[f, x[0], top, 0, 0], [g, x[1], top, 0, 0], [g, c, top, 0, 0], [f, a, top, 0, 0]], [0, 0, -1], m.c, m.k); } x = [b, d]; }
        // what runs along the edge of the platform over people's heads
        for (const [j, p] of f.pl.entries()) for (const d of p.w ? [p.w] : [1, -1]) {
          const q = g.pl[j], a = d > 0 ? p.a : p.b, b = d > 0 ? q.a : q.b, box = (m, x0, x1, h0, h1) => { const l = Math.min(d * x0, d * x1), r = Math.max(d * x0, d * x1); sweep(m, a, b, [[r, h0], [r, h1]]); sweep(m, a, b, [[l, h1], [l, h0]]); sweep(m, a, b, [[l, h0], [r, h0]]); }, inner = CEIL[T.k]?.crown ?? TOP;
          if (T.k === 'ind') { box(paint(T_.paint(0.3), '#2a2b2a'), IN - 0.16, IN + 0.16, 4.36, top); if (p.w) { box(paint(T_.metal(0.5), '#8b8d8c'), 1.5, 1.82, 4.31, 4.5); for (let i = 0; i < 6; i++) box(paint(T_.metal(0.45), '#a5a7a5'), 1.505 + i * 0.054, 1.53 + i * 0.054, 4.297, 4.312); } pipe(paint(T_.paint(0.6), '#a2413a'), a + d * 0.12, b + d * 0.12, 4.36, 0.075, 12); pipe(paint(T_.paint(0.3), '#77756e'), a + d * 0.78, b + d * 0.78, 4.33, 0.022); }
          else if (T.k === 'irt') { box(paint(T_.paint(0.34), '#a59775'), IN - 0.2, IN + 0.2, 4.34, top); pipe(paint(T_.paint(0.6), '#9c3a33'), a + d * 0.14, b + d * 0.14, 4.4, 0.095, 12); pipe(paint(T_.paint(0.3), '#8b877c'), a + d * (IN + 0.25), b + d * (IN + 0.25), 4.36, 0.024); pipe(paint(T_.paint(0.3), '#8b877c'), a + d * (IN + 0.31), b + d * (IN + 0.31), 4.362, 0.018); pipe(paint(T_.paint(0.3), '#3a3835'), a + d * 0.72, b + d * 0.72, 4.42, 0.03); }
          else if (T.k === 'bmt') { box(paint(T_.paint(0.4), '#121314'), 0.27, 0.63, 4.335, top); box(paint(T_.paint(0.3), '#8f8b7e'), IN - 0.17, IN + 0.17, 4.5, top); pipe(paint(T_.paint(0.3), '#a39d8d'), a + d * (IN + 0.3), b + d * (IN + 0.3), 4.55, 0.035); pipe(paint(T_.paint(0.3), '#a39d8d'), a + d * (IN + 0.4), b + d * (IN + 0.4), 4.56, 0.024); pipe(paint(T_.paint(0.3), '#8f8a7b'), a + d * 0.74, b + d * 0.74, 4.42, 0.026); }
          else { box(paint(T_.metal(0.5), T.k === 'new' ? '#c4c8ca' : '#77797a'), 0.25, 0.65, 4.315, 4.46); box(paint(T_.paint(0.3), '#2b2c2d'), IN - 0.12, IN + 0.12, inner - 0.06, top); }
        }
      }

      // ---- side walls
      for (const [a, b, d] of [[f.hi, g.hi, 1], [f.lo, g.lo, -1]]) {
        if (inSt) {
          const v = (s) => (d > 0 ? -1 : 1) * ((s - off) / 12) + 0.5, plat = f.pl.some((p) => p.w === d); M.quad(plat || !T.piers ? T.wall : T.hall(), [[f, a, P0, v(f.s), 0], [g, b, P0, v(g.s), 0], [g, b, TOP + 0.12, v(g.s), 3.76 / 3.64], [f, a, TOP + 0.12, v(f.s), 3.76 / 3.64]], [-d, 0, 0]); if (!plat) upr(S.concrete, a, b, -0.25, P0, 4, 0, 0.3, [0.5, 0.47, 0.44]);
          if (!plat && T.bars) { // nobody can stand here: black up to the knee of those on the platform, red and white bars over it
            const e = d * 0.03, h0 = P0 + 0.62, h1 = P0 + 0.92, k = low ? 5 : 12, w = 1 / k, c = [paint(T_.paint(0.4), '#a82018'), paint(T_.paint(0.4), '#cfcabd')], at_ = (t) => [f, a - e + (b - a) * t, t * (g.s - f.s)]; sweep(paint(T_.paint(0.3), '#171615'), a - e, b - e, d > 0 ? [[0, 0.1], [0, h0]] : [[0, h0], [0, 0.1]]); for (let i = 0; i < k * 2; i++) { const [, l0, y0] = at_((i * w) / 2), [, l1, y1] = at_(((i + 1) * w) / 2), y = 0.17; M.quad(c[i & 1], [[f, l0, h0, 0, 0, 1, y0 - y / 2], [f, l1, h0, 0, 0, 1, y1 - y / 2], [f, l1, h1, 0, 0, 1, y1 + y / 2], [f, l0, h1, 0, 0, 1, y0 + y / 2]], [-d, 0, 0], c[i & 1].c, c[i & 1].k); }
          }
          if (plat && !low && T.k !== 'new' && !openings(f, off).some((q) => f.s < q.s1 + 1.3 && g.s > q.s0 - 1.3 && Math.abs(d > 0 ? q.l1 - a : q.l0 - a) < 0.2)) { const y = CEIL[T.k]?.rib ? CEIL[T.k].low : CEIL[T.k].crown; for (const [e, r, c] of [[0.13, 0.017, '#a9a491'], [0.18, 0.017, '#a9a491'], [0.24, 0.026, '#9a9584']]) pipe(paint(T_.paint(0.35), c), a - d * e, b - d * e, y - r - 0.012, r, 7); } // conduits along the ceiling
        } else {
          upr(S.concrete, a, b, -0.25, top, 4, 0, 1, [0.72, 0.70, 0.67]); for (const [h, r, c] of [[1.5, 0.035, '#2c2a28'], [1.6, 0.03, '#3a3632'], [2.1, 0.05, '#35312e'], [2.22, 0.03, '#2a2826'], [3.6, 0.045, '#232120']]) pipe(paint(T_.plain(0.3), c), a - d * (r + 0.1), b - d * (r + 0.1), h, r, 7);
          flat(S.concrete, ...(d > 0 ? [a - 0.42, a, b - 0.42, b] : [a, a + 0.42, b, b + 0.42]), 0.75, 4, 4, [0.7, 0.68, 0.65]); upr(S.concrete, a - d * 0.42, b - d * 0.42, -0.25, 0.75, 4, 0, 0.3, [0.7, 0.68, 0.65]);
        }
      }
      // where the section changes: close the ends
      if (!same(f, n)) for (const [a, b] of [[f.lo, n.lo], [f.hi, n.hi]]) if (Math.abs(a - b) > 0.3) { M.st = Math.round(LAMP * 10) + 0.48; M.quad(S.concrete, [[n, a, -0.25, a / 4, 0], [n, b, -0.25, b / 4, 0], [n, b, TOP + 0.12, b / 4, 1], [n, a, TOP + 0.12, a / 4, 1]], [0, inSt ? -1 : 1, 0], [0.8, 0.78, 0.74]); }
      if (!same(f, n) || f.st !== n.st) for (const [q, o] of [[f, 1], [n, -1]]) for (const p of q.pl) M.quad(S.concrete, [[n, p.a, -0.25, 0, 0], [n, p.b, -0.25, 1, 0], [n, p.b, P0, 1, 0.3], [n, p.a, P0, 0, 0.3]], [0, o, 0]);
    }

    // ---- bay by bay. o: number of bays from the middle of the station (in the tunnel from the start of the line)
    const each = (step, fn, o = 0) => { for (let s = Math.ceil((s0 - o) / step - 1e-6) * step + o; s < s1 - 1e-6; s += step) { const f = near(s); set(f); fn(f, s, Math.round((s - o) / step)); } };
    const between = (f, fn) => { const tr = [...f.tr].sort((a, b) => a - b); for (let j = 1; j < tr.length; j++) { const m = (tr[j] + tr[j - 1]) / 2, w = tr[j] - tr[j - 1]; if (w > 3.3 && w < 6.4 && !f.pl.some((p) => m > p.a - 0.2 && m < p.b + 0.2)) fn(m); } };
    each(0.6096, (f, s) => { for (const c of f.tr) { const near = f.st < 0 ? Math.abs(c) < 1 : f.pl.some((p) => Math.abs(p.a - c - 1.62) < 0.5 || Math.abs(c - p.b - 1.62) < 0.5); for (const e of [-GAUGE, GAUGE]) M.put(S.things, near && !low ? block : tie, s, c + e, 0); } });
    each(low ? 4.877 : 2.438, (f, s) => { for (const c of f.tr) { const w = third(c, f.pl); M.put(S.things, perch, s, c + w, 0, { mir: Math.sign(w) }); } }, 0.3);
    const girder = paint(T_.paint(0.26), '#211f1d'), dust = paint(T_.paint(0.2), '#4a443c');
    const beam = (f, l0, l1, a, h0, h1, w) => { const q = (l, h, y) => [f, l, h, 0, 0, 1, a + y], t = 0.022, W = w / 2; M.quad(girder, [q(l0, h0, -W), q(l1, h0, -W), q(l1, h0, W), q(l0, h0, W)], [0, 0, -1], girder.c, girder.k); for (const d of [-1, 1]) { M.quad(dust, [q(l0, h0, d * W), q(l1, h0, d * W), q(l1, h0 + t, d * W), q(l0, h0 + t, d * W)], [0, d, 0], dust.c, dust.k); M.quad(girder, [q(l0, h0 + t, d * 0.012), q(l1, h0 + t, d * 0.012), q(l1, h1, d * 0.012), q(l0, h1, d * 0.012)], [0, d, 0], girder.c, girder.k); if (!low) M.quad(dust, [q(l0, h0 + t, d * W), q(l1, h0 + t, d * W), q(l1, h0 + t, d * 0.012), q(l0, h0 + t, d * 0.012)], [0, 0, 1], dust.c, dust.k); } };
    each(BAY, (f, s) => { // tunnel: steel ribs in the walls, beams, and the row of columns between the tracks
      if (f.st >= 0) return; beam(f, f.lo, f.hi, 0, 4.24, 4.5, 0.19); between(f, (m) => M.put(S.things, once('post-t', () => post(-0.21, 4.24)), s, m, 0, { tint: rgb('#242220') })); for (const [x, d] of [[f.lo, 1], [f.hi, -1]]) M.put(S.things, once('rib', () => post(0.75, 4.24, 0.05, 0.095, false)), s, x + d * 0.05, 0, { tint: rgb('#2b2825') });
    });
    each(15, (f) => { if (f.st < 0) for (const x of [f.hi - 0.24, f.lo + 0.24]) { M.quad(S.things, [[f, x - 0.05, 3.07, 0, 0, 1, -0.05], [f, x + 0.05, 3.07, 0, 0, 1, -0.05], [f, x + 0.05, 3.07, 0, 0, 1, 0.05], [f, x - 0.05, 3.07, 0, 0, 1, 0.05]], [0, 0, -1], [1, 0.72, 0.36], T_.light(9)); M.box({ m: S.things, k: T_.light(9) }, f, x, 0, 3.07, 3.22, 0.09, 0.1, [1, 0.72, 0.36]); M.box(S.flat, f, x, 0, 3.22, 3.3, 0.16, 0.16, soot); } }, 7.5);
    each(75, (f) => { if (f.st < 0) M.box({ m: S.things, k: T_.light(9) }, f, f.hi - 0.24, 0, 2.5, 2.62, 0.1, 0.1, [0.05, 0.25, 1.0]); }, 33); // blue light: emergency phone

    // ---- stations
    path.at.forEach((c, i) => {
      const id = path.ids[i]; if (c < s0 - 100 || c > s1 + 100 || !F.some((f) => f.st === i)) return; const T = look(id), f0 = F.find((f) => f.st === i), ok = (o) => { const s = c + o; if (s < s0 - 1e-6 || s >= s1 - 1e-6) return null; const f = near(s); return f.st === i ? f : null; }, half = path.cs[i]?.half || 82, C = CEIL[T.k] || CEIL.late, ink = T.col;
      const list = (step, fn, o = 0) => { for (let k = Math.ceil((-half - o) / step); k * step + o < half; k++) { const f = ok(k * step + o); if (f) { set(f); fn(f, k * step + o, k); } } };
      // ceilings over the platforms, open where a stair goes up
      const sa = Math.max(s0, F.find((f) => f.st === i).s), sb = Math.min(s1, (F.findLast((f) => f.st === i)?.s ?? s1) + (F[F.length - 1].st === i ? 0 : dF)), holes = openings(f0, c), P = [];
      if (C.rib) { const r = C.rib / 2, n = low ? Math.max(2, C.n / 2) : C.n; P.push([[0, C.low], [r - 0.018, C.low], [0, 0, -1], [0, 0, -1]], [[r - 0.018, C.low], [r, C.low + 0.018], [0, 0, -1], [0, 1, 0]], [[r, C.low + 0.018], [r, C.spring], [0, 1, 0], [0, 1, 0]]); const h = (t) => C.spring + (C.crown - C.spring) * (1 - (2 * t - 1) ** 2), W = BAY - 2 * r, N = (t) => { const d = ((C.crown - C.spring) * -4 * (2 * t - 1)) / W, l = Math.hypot(1, d); return [0, d / l, -1 / l]; }; for (let j = 0; j < n; j++) P.push([[r + (W * j) / n, h(j / n)], [r + (W * (j + 1)) / n, h((j + 1) / n)], N(j / n), N((j + 1) / n)]); P.push([[BAY - r, C.spring], [BAY - r, C.low + 0.018], [0, -1, 0], [0, -1, 0]], [[BAY - r, C.low + 0.018], [BAY - r + 0.018, C.low], [0, -1, 0], [0, 0, -1]], [[BAY - r + 0.018, C.low], [BAY, C.low], [0, 0, -1], [0, 0, -1]]); }
      else P.push([[0, C.crown], [0.006, C.crown + 0.02], [0, 0.6, -0.8], [0, 0.6, -0.8]], [[0.006, C.crown + 0.02], [0.018, C.crown], [0, -0.6, -0.8], [0, -0.6, -0.8]], [[0.018, C.crown], [BAY, C.crown], [0, 0, -1], [0, 0, -1]]); // panels with a joint every five feet
      const stuff = T.k === 'new' ? { m: S.things, k: T_.plain(0.55) } : S.plaster, tone = T.k === 'new' ? [0.72, 0.73, 0.73] : T.k === 'irt' ? [0.70, 0.62, 0.46] : T.k === 'bmt' ? [1.0, 0.98, 0.92] : [0.98, 0.94, 0.84];
      for (let b = Math.floor((sa - c) / BAY); b * BAY + c < sb; b++) for (const [u, v, nu, nv] of P) {
        const base = c + b * BAY, cuts = [base + u[0], base + v[0]], up = v[0] - u[0] < 1e-6; if (up ? cuts[0] < sa || cuts[0] >= sb : cuts[1] <= sa || cuts[0] >= sb) continue; if (!up) for (const q of holes) for (const x of [q.s0, q.s1]) if (x > cuts[0] && x < cuts[1]) cuts.push(x); cuts.sort((x, y) => x - y); if (!up) { cuts[0] = Math.max(cuts[0], sa); cuts[cuts.length - 1] = Math.min(cuts[cuts.length - 1], sb); }
        for (let e = 0; e + 1 < cuts.length; e++) { const x = cuts[e], y = cuts[e + 1]; if (!up && y - x < 1e-4) continue; const A = cut(x), Bf = up ? A : cut(y, true), t0 = up ? 0 : (x - base - u[0]) / (v[0] - u[0]), t1 = up ? 1 : (y - base - u[0]) / (v[0] - u[0]), h0 = u[1] + (v[1] - u[1]) * t0, h1 = u[1] + (v[1] - u[1]) * t1, m = (x + y) / 2, open = holes.filter((q) => m > q.s0 && m < q.s1); A.st = i; set(A);
          for (const [j, p] of A.pl.entries()) { const q = Bf.pl[j], l0 = p.w > 0 ? p.a + IN : p.w < 0 ? A.lo : p.a + IN, l1 = p.w > 0 ? A.hi : p.w < 0 ? p.b - IN : p.b - IN, d0 = p.w < 0 ? Bf.lo - A.lo : q.a - p.a, d1 = p.w > 0 ? Bf.hi - A.hi : q.b - p.b;
            for (const [a, z] of gap(l0, l1, open)) { const D = a === l0 ? d0 : 0, E = z === l1 ? d1 : 0, U = (s) => (s - c) / 4 + (up ? 0 : 0); M.quad(stuff, [[A, a, h0, U(x) + (up ? h0 / 4 : 0), a / 4], [Bf, a + D, h1, U(y) + (up ? h1 / 4 : 0), a / 4], [Bf, z + E, h1, U(y) + (up ? h1 / 4 : 0), z / 4], [A, z, h0, U(x) + (up ? h0 / 4 : 0), z / 4]], [nu, nv, nv, nu], tone); } } }
      }
      // black steel over the tracks, and the columns between them
      if (T.k !== 'new') list(BAY, (f, o) => { let x = f.lo; const own = f.pl.map((p) => (p.w > 0 ? [p.a + 0.05, f.hi] : p.w < 0 ? [f.lo, p.b - 0.05] : [p.a + 0.05, p.b - 0.05])).sort((a, b) => a[0] - b[0]); for (const [a, b] of [...own, [f.hi, 0]]) { if (a - x > 0.3) beam(f, x, a, 0, 4.4, TOP + 0.12, 0.2); x = b; } for (const p of f.pl) for (const d of p.w ? [p.w] : [1, -1]) { const e = d > 0 ? p.a : p.b; beam(f, Math.min(e, e + d * (IN - 0.15)), Math.max(e, e + d * (IN - 0.15)), 0, T.k === 'bmt' ? 4.52 : 4.5, TOP + 0.12, 0.2); } between(f, (m) => M.put(S.things, once('post', () => post(-0.21, 4.4)), c + o, m, 0, { tint: soot })); });
      // columns
      const tall = (C.rib ? 4.36 : T.k === 'bmt' ? 4.5 : C.crown - 0.06) - P0, col = T.tiled ? null : once(`${T.k}${tall}`, () => column(T.k === 'irt' || T.k === 'bmt' ? 'irt' : 'ind', tall));
      list(STEP, (f, o, k) => { for (const p of f.pl) for (const x of colsOf(T, p)) { const t = stairOf(p); if (t && Math.abs(x - t.x) < t.w / 2 + 0.3 && Math.abs(Math.abs(o) - 27.4) < 3.9) continue; if (T.tiled) M.box(S.white, f, x, 0, P0, P0 + tall, 0.58, 0.58, undefined, 2.438); else M.put(S.things, col, c + o, x, P0, { tint: ink }); if (T.k === 'irt' && !T.tiled) for (const d of p.w ? [p.w] : [1, -1]) if (p.w || Math.sign(middle(p) - x) === d || colsOf(T, p).length < 2) M.put(S.things, brace, c + o, x, 4.4, { mir: -d, tint: ink });
        for (const d of [-1, 1]) { const A = d * (T.tiled ? 0.302 : T.k === 'ind' ? 0.158 : 0.168); M.quad(T.plates[(k & 1) && T.plates[1] ? 1 : 0], [[f, x + (d * 0.155), P0 + T.low, 0, 0, 1, A], [f, x - (d * 0.155), P0 + T.low, 1, 0, 1, A], [f, x - (d * 0.155), P0 + 2.1, 1, 1, 1, A], [f, x + (d * 0.155), P0 + 2.1, 0, 1, 1, A]], [0, d, 0]); M.quad(S.flat, [[f, x - 0.16, P0 + T.low - 0.005, 0, 0, 1, A - d * 0.010], [f, x + 0.16, P0 + T.low - 0.005, 0, 0, 1, A - d * 0.010], [f, x + 0.16, P0 + 2.105, 0, 0, 1, A - d * 0.010], [f, x - 0.16, P0 + 2.105, 0, 0, 1, A - d * 0.010]], [0, d, 0], black); if ((k * 7 + 403 + d) % 9 < 2 && T.k !== 'new') { const y = P0 + T.low - 0.40, u = (k & 3) * 0.008 - 0.012; M.quad(T.notes[k & 1], [[f, x + d * 0.11 + u, y, 0, 0, 1, A], [f, x - d * 0.11 + u, y + u * 0.6, 1, 0, 1, A], [f, x - d * 0.11 + u, y + 0.284 + u * 0.6, 1, 1, 1, A], [f, x + d * 0.11 + u, y + 0.284, 0, 1, 1, A]], [0, d, 0]); } } } });
      // lamps
      list(3.048, (f, o) => { M.rows.slice(0, 4).forEach((x) => { if (x > 900) return; const edge = f.pl.some((p) => (p.w >= 0 && Math.abs(x - p.a - 0.45) < 0.02) || (p.w <= 0 && Math.abs(p.b - 0.45 - x) < 0.02)), big = T.k === 'bmt' && edge; M.put(S.things, big ? light.trough : light.flat, c + o, x, LAMP); if (!big && (T.k === 'irt' || (T.k === 'ind' && edge))) for (const e of [-0.95, 0.95]) M.box(S.flat, f, x, e, LAMP + 0.105, (edge ? TOP + 0.12 : C.low), 0.03, 0.03, black, 1, false); }); });
      if (T.piers) list(BAY, (f, o) => { for (const [x, d] of [[f.hi, 1], [f.lo, -1]]) if (!f.pl.some((p) => p.w === d)) M.put(S.things, once('pier', () => pier(-0.2, 4.4)), c + o, x, 0, { mir: -d, tint: soot }); });
      if (T.k === 'bmt') list(6.096, (f, o) => { for (const p of f.pl) for (const x of p.w ? [side(p) + p.w * 0.45] : [p.a + 0.45, p.b - 0.45]) M.put(S.things, voice, c + o, x, LAMP); }, 1.524);
      if (T.slide) list(T.slide, (f, o) => { const m = (f.tr.reduce((a, b) => a + b, 0) / f.tr.length); for (const p of f.pl) { const d = middle(p) < m ? -1 : 1, x = d > 0 ? p.a : p.b; if (p.w && p.w !== d) continue; M.put(S.things, once('filler', () => filler()), c + o, x, P0, { mir: d }); fit.plate(M, T.mind, S.hang, near(c + o + 4.4), x + d * 0.42, 0, 3.5, 3.82, 2.25, false, 0.05); } }, 2.1);
      const boxes = (list_, fn) => { for (const o of list_) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) fn(f, p, o); } };
      if (!low && (T.k === 'ind' || T.k === 'irt')) list(3.048, (f, o, k) => { for (const p of f.pl) for (const d of p.w ? [p.w] : [1, -1]) { const e = d > 0 ? p.a : p.b, r = T.k === 'ind' ? 0.075 : 0.095, y = T.k === 'ind' ? 0.12 : 0.14, h = T.k === 'ind' ? 4.36 : 4.4; M.put(S.things, once(`clamp${r}`, () => clamp(r, TOP + 0.12 - h)), c + o, e + d * y, h); if (!(k % 2)) M.put(S.things, once(`flange${r}`, () => flange(r)), c + o + 0.9, e + d * y, h, { tint: rgb(T.k === 'ind' ? '#a2413a' : '#9c3a33') }); } }, 0.6);
      boxes([-57, -39.5, -21, -6.1, 9.4, 21.6, 41.2, 58.4], (f, p, o) => M.put(S.things, speaker(), c + o, wallX(p, p.w ? 1.55 : 0) + (p.w ? 0 : 0.6), (C.rib ? C.crown - 0.17 : C.crown - 0.16)));
      boxes([-52.3, -18.2, 18.9, 47.7], (f, p, o) => M.put(S.things, camera(), c + o, wallX(p, p.w ? 2.0 : 0) - (p.w ? 0 : 0.7), C.rib ? C.low - 0.0 : C.crown - 0.075));
      if (!T.pave) boxes([-41.3, 2.4, 33.6], (f, p, o) => M.put(S.things, manhole(), c + o, wallX(p, p.w ? 1.75 : 0), P0));
      if (T.k !== 'new') boxes([-47.2, -14.4, 29.9 + 6, 60.3], (f, p, o) => { if (p.w) M.put(S.things, cabinet(), c + o, wallX(p, 0), P0 + 1.15, { mir: p.w > 0 ? 1 : -1 }); });
      // signs, clocks
      for (const o of FIT.signs) { const f = ok(o); if (!f) continue; set(f); f.pl.forEach((p) => { const w = signW(p), d = p.w < 0 || (!p.w && middle(p) < f.lo / 2 + f.hi / 2 - 1) ? (dir === 'N' ? 'S' : 'N') : dir; fit.plate(M, o === 0 || Math.abs(o) === 62 ? T.sign : T.ways[d], S.hang, f, middle(p), 0, 3.5, 4.12, w, true, 0.06); const r = once('rod', () => rod(0.42)); for (const e of [-1.15, 1.15]) if (Math.abs(e) < w / 2) M.put(S.hang, r, c + o, middle(p) + e, 4.12, { tint: black }); }); }
      // the name in large letters along both edges, for those who look out of the train
      if (T.long && !T.none) for (const o of FIT.names) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) for (const x of colsOf(T, p)) { fit.plate(M, T.long, S.hang, f, x, 0, 3.40, 3.98, T.long.w, false, 0.05); for (const e of [-0.36, 0.36]) M.put(S.hang, once('rod4', () => rod(0.4)), c + o + e * T.long.w, x, 3.98, { tint: black }); } }
      for (const o of FIT.clocks) { const f = ok(o); if (!f) continue; set(f); f.pl.forEach((p) => { const d = p.w < 0 || (!p.w && middle(p) < f.lo / 2 + f.hi / 2 - 1) ? (dir === 'N' ? 'S' : 'N') : dir, x = middle(p); M.board(T.clocks[d].m, f, x, 0, 3.46, 3.86, 1.68, true, 0.17); M.box(S.hang, f, x, 0, 3.86, 3.9, 1.76, 0.2, black); M.box(S.hang, f, x, 0, 3.42, 3.46, 1.76, 0.2, black); for (const e of [-0.86, 0.86]) M.box(S.hang, f, x + e, 0, 3.46, 3.86, 0.04, 0.2, black, 1, false); for (const e of [-0.6, 0.6]) M.put(S.hang, once('rod2', () => rod(0.62)), c + o, x + e, 3.9, { tint: black }); }); }
      // things to sit on, to throw into, to ask
      const B1 = once('bench1', () => bench(false)), B2 = once('bench2', () => bench(true)); boxes(FIT.benches, (f, p, o) => M.put(S.things, p.w ? B1 : B2, c + o, wallX(p, 0.3), P0, { mir: p.w < 0 ? -1 : 1 }));
      boxes(FIT.baskets, (f, p, o) => M.put(S.things, basket, c + o, wallX(p, 0.4), P0));
      boxes(FIT.helps, (f, p, o) => M.put(S.things, help, c + o, helpX(p), P0));
      boxes(FIT.screens, (f, p, o) => { const x = screenX(p); if (x == null) return; M.put(S.things, totem, c + o, x, P0); for (const d of [-1, 1]) { const [u0, v0, u1, v1] = posters.at((o > 0 ? 3 : 9) + d); M.quad(posters.screen, [[f, x + d * 0.36, P0 + 0.84, u0, v0, 1, d * 0.089], [f, x - d * 0.36, P0 + 0.84, u1, v0, 1, d * 0.089], [f, x - d * 0.36, P0 + 1.95, u1, v1, 1, d * 0.089], [f, x + d * 0.36, P0 + 1.95, u0, v1, 1, d * 0.089]], [0, d, 0]); } });
      // posters in their black frames, three side by side, where the wall leaves room between the names
      if (T.k !== 'new') for (let g = Math.ceil(-half / 6); g * 6 < half; g++) for (const e of [-1, 0, 1]) { const o = g * 6 + e * 0.86, f = ok(o); if (!f || Math.abs(Math.abs(o) - 27.4) < 5 || FIT.benches.some((q) => Math.abs(o - q) < 2.1) || (g * 7 + 400) % 10 < 3) continue; set(f); for (const p of f.pl) if (p.w) { const x = wallX(p, 0), d = p.w, y0 = P0 + 0.86, no = ((g + 80) * 5 + e + 1 + (d > 0 ? 5 : 0)) % posters.n, [u0, v0, u1, v1] = posters.at(no), D = (l) => x - d * l, fr = 0.028; M.quad(posters.m, [[f, D(0.018), y0, u0, v0, 1, d * 0.38], [f, D(0.018), y0, u1, v0, 1, -d * 0.38], [f, D(0.018), y0 + 1.17, u1, v1, 1, -d * 0.38], [f, D(0.018), y0 + 1.17, u0, v1, 1, d * 0.38]], [-d, 0, 0]);
        const bar = (a0, a1, h0, h1) => { M.quad(S.gloss, [[f, D(fr), h0, 0, 0, 1, a0], [f, D(fr), h0, 0, 0, 1, a1], [f, D(fr), h1, 0, 0, 1, a1], [f, D(fr), h1, 0, 0, 1, a0]], [-d, 0, 0], black); for (const [a, n] of [[a0, -1], [a1, 1]]) M.quad(S.gloss, [[f, D(0), h0, 0, 0, 1, a], [f, D(fr), h0, 0, 0, 1, a], [f, D(fr), h1, 0, 0, 1, a], [f, D(0), h1, 0, 0, 1, a]], [0, n, 0], black); for (const [h, n] of [[h0, -1], [h1, 1]]) M.quad(S.gloss, [[f, D(0), h, 0, 0, 1, a0], [f, D(0), h, 0, 0, 1, a1], [f, D(fr), h, 0, 0, 1, a1], [f, D(fr), h, 0, 0, 1, a0]], [0, 0, n], black); }; bar(-0.415, -0.375, y0 - 0.035, y0 + 1.205); bar(0.375, 0.415, y0 - 0.035, y0 + 1.205); bar(-0.375, 0.375, y0 - 0.035, y0 + 0.005); bar(-0.375, 0.375, y0 + 1.165, y0 + 1.205); } }
      // stairs up to the street or the mezzanine
      for (const sg of [-1, 1]) for (const p of (F.find((f) => f.st === i && Math.abs(f.s - c - sg * 27) < 6) || f0).pl) {
        const t = stairOf(p), memo = new Map(); if (!t) continue; const at1 = (o) => { let q = memo.get(o); if (!q) memo.set(o, (q = [near(c + sg * (STAIR + o)), 0])); return q; }, own = (o) => { const s = c + sg * (STAIR + o); return s >= s0 && s < s1; }; if (s1 < c + Math.min(sg * 23, sg * 34) || s0 > c + Math.max(sg * 23, sg * 34)) continue;
        set({ ...near(Math.max(s0, Math.min(s1, c + sg * 27))), st: i }); fit.platformStair(M, at1, own, { ...t, sides: p.w ? [[-p.w, true], [p.w, false]] : [[-1, true], [1, true]], n: RISERS, P0, TOP });
        const f = ok(sg * 23.6); if (f) { set(f); fit.plate(M, T.exit, S.hang, f, t.x, 0, 3.55, 3.95, 1.6, true, 0.05); for (const e of [-0.6, 0.6]) M.put(S.hang, once('rod3', () => rod(0.6)), c + sg * 23.6, t.x + e, 3.95, { tint: black }); }
      }
      { const f = ok(half - 1.2), g = ok(-half + 1.2); for (const q of [f, g]) if (q) { set(q); for (const p of q.pl) { const x0 = p.w < 0 ? p.a + 0.05 : p.a + 0.85, x1 = p.w > 0 ? p.b - 0.05 : p.b - 0.85, w = Math.round((x1 - x0) * 10) / 10; if (w > 0.6) { M.put(S.things, once(`stop${w}`, () => stop(w)), q.s, (x0 + x1) / 2, P0); fit.plate(M, T.keep, S.flat, near(q.s + (q === f ? -0.03 : 0.03)), (x0 + x1) / 2, 0, P0 + 0.70, P0 + 0.944, 1.0, true, 0.012); } } for (const p of q.pl) for (const a of p.w > 0 ? [p.a + 0.4] : p.w < 0 ? [p.b - 0.4] : [p.a + 0.4, p.b - 0.4]) M.put(S.things, once('barred', () => barred(0.7, 0.95)), q.s, a, P0 + 0.12, { turn: q === f ? 2 : 0 }); } }
      const Q = seed(id + dir), n = Math.round(Math.min(34, 8 + Math.sqrt(net.stops[id].w || 400) * 0.5)); for (let k = 0; k < n; k++) { const o = (Q() - 0.5) * 2 * (half - 6), j = (Q() * f0.pl.length) | 0, u = Q(), f = ok(o); const rr = seed(id + dir + k); if (!f || !f.pl[j] || Math.abs(Math.abs(o) - 34.3) < 3.5) continue; const p = f.pl[j], lo = p.w < 0 ? p.a + 0.6 : p.a + 0.95, hi = p.w > 0 ? p.b - 0.6 : p.b - 0.95; if (Math.abs(Math.abs(o) - 27.5) < 5 && Math.abs(lo + (hi - lo) * u - middle(p)) < 1.9) continue; set(f); rider(M, f, lo + (hi - lo) * u, 0, rr, S.folk, p, id + dir + k); }
    });
    return { meshes: M, used };
  };
}
