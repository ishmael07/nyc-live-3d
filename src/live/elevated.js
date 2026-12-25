// Platforms in the open air, on the elevated lines and in the cuts: a deck of concrete on a painted girder, a low roof on one row of columns with rafters and purlins, wind walls of ribbed sheet with
// pale panes above, past the roof a fence of pickets with curved lamp posts. After photos of 176 St, Woodlawn and the stations over Queens Boulevard. The light comes from the HEADED branch of under.js.
import { Mesh3, THING, deckOf, detail } from './under.js'; import { hang, DECK as P0 } from './tubes.js'; import { SLAB } from './fittings.js'; import { createOpenway } from './openway.js';
import { rgb, post, lamp, bench, basket, goose } from './parts.js';

export const LEN = 54, HALF = 82, COLS = 5, LAMP = 3.98, POLE = 7.62, POLE_H = 3.32; // m from the middle to the end of the roof and of the platform; between columns; height of the tubes; between lamp posts past the roof, their light above the deck
const middle = (p) => (p.a + p.b) / 2, wallX = (p, d) => (p.w > 0 ? p.b - d : p.w < 0 ? p.a + d : middle(p));
/** Where things stand, metres along from the middle, between the columns (one every 5 m). The walk uses the same numbers. */
export const FIT = { signs: [-35, 0, 35], clocks: [-9, 9, 46], benches: [-47.5, -12.5, 12.5, 47.5], baskets: [-42.5, -7.5, 32.5] };
export const colsOf = (p) => [p.w ? wallX(p, 1.5) : middle(p)];
export function standing(p, fn) { for (const o of FIT.benches) fn(o, wallX(p, 0.36), 1.56, p.w ? 0.28 : 0.54, 0.87); for (const o of FIT.baskets) fn(o, wallX(p, 0.46), 0.3, 0.3, 0.99); if (!p.w) for (let k = Math.ceil(LEN / POLE - 0.5); (k + 0.5) * POLE < HALF; k++) for (const g of [-1, 1]) fn(g * (k + 0.5) * POLE, middle(p), 0.08, 0.08, 3.4); }
const signW = (p) => Math.min(3.6, p.b - p.a - 1.2);
export function overhead(p, fn) { const w = signW(p); for (const o of FIT.signs) fn(o, w, 3.4, 3.98); for (const o of FIT.clocks) fn(o, 1.76, 3.36, 3.86); }

export function createElevated({ net, S, fit, look, rider, seed, plats, D, exit }) {
  const O = {}, parts = {}, once = (k, f) => (parts[k] ||= f()), black = rgb('#0f1011'), cream = rgb('#c4b893'), brown = rgb('#8b7a62'), board = rgb('#9a8038'), tar = rgb('#55534e'), pane = rgb('#c9d3cd');
  const way = createOpenway({ S, D });
  return function build(path, dir, F, at) {
    if (!O.things) for (const k in S) O[k] = D(S[k]); const paint = (g) => ({ m: O.things, k: THING.paint(g) }), plain = (g) => ({ m: O.things, k: THING.plain(g) });
    const M = new Mesh3(F), used = new Set(), s0 = F[0].s, s1 = F[F.length - 1].s, near = (s) => ({ ...F[Math.max(0, Math.min(F.length - 1, Math.round((s - s0) / (F[1].s - F[0].s))))], ...at(s) }), blend = (f, g, t) => ({ ...f, s: f.s + (g.s - f.s) * t, x: f.x + (g.x - f.x) * t, y: f.y + (g.y - f.y) * t, z: f.z + (g.z - f.z) * t });
    const roofed = (s, c) => Math.abs(s - c) < LEN, rowsAt = (f, r) => [0, 1, 2, 3].map((k) => { const p = f.pl[k]; return p ? wallX(p, r ? 1.9 : 1.05) : 999; }), key = (i) => `open|${path.ids[i]}|${dir}`;
    if (F.some((f) => f.kind !== 'u')) way(M, F, at, (f) => { const i = f.st; M.base = i >= 0 ? path.at[i] : Math.round((s0 + s1) / 2); M.slot = i >= 0 ? deckOf(key(i), f.pl) : deckOf('open', []); M.rows = i >= 0 ? rowsAt(f, roofed(f.s, path.at[i])) : [999, 999, 999, 999]; M.st = 43.02; });
    path.at.forEach((c, i) => {
      const f0 = F.find((f) => f.st === i); if (!f0) return; const id = path.ids[i], T = look(id), p0 = plats[id] || {}; used.add(id); M.base = c; M.slot = deckOf(key(i), f0.pl);
      const steel = rgb(p0.c && p0.c !== '#d3c4a0' ? p0.c : '#35604c'), dim = steel.map((v) => v * 0.8);
      const set = (f) => { const r = roofed(f.s, c); M.rows = rowsAt(f, r); M.st = (r ? 0.48 : 0.02) + (r ? 42 : 43); };
      hang(F.filter((f) => f.st === i && roofed(f.s, c)), (f) => { set(f); return M.rows; }, 3.95);
      for (let k = 0; k + 1 < F.length; k++) {
        const f = F[k], n = F[k + 1]; if (f.st !== i) continue; const g = n.st === i && n.pl.length === f.pl.length ? n : { ...n, pl: f.pl }; set(f); const under = roofed(f.s, c) && roofed(n.s, c);
        const R = (m, a0, h0, a1, h1, b0, b1, us, v0, v1, col) => { const L = Math.hypot(a1 - a0, h1 - h0) || 1; M.quad(m, [[f, a0, h0, f.s / us, v0], [g, b0, h0, g.s / us, v0], [g, b1, h1, g.s / us, v1], [f, a1, h1, f.s / us, v1]], [-(h1 - h0) / L, 0, (a1 - a0) / L], col); };
        const bar = (m, l, h0, h1, w, da, col) => { R(m, l - w / 2, h0, l - w / 2, h1, l - w / 2 + da, l - w / 2 + da, 1, 0, 1, col); R(m, l + w / 2, h1, l + w / 2, h0, l + w / 2 + da, l + w / 2 + da, 1, 0, 1, col); R(m, l - w / 2, h1, l + w / 2, h1, l - w / 2 + da, l + w / 2 + da, 1, 0, 1, col); R(m, l + w / 2, h0, l - w / 2, h0, l + w / 2 + da, l - w / 2 + da, 1, 0, 1, col); };
        f.pl.forEach((p, j) => {
          const q = g.pl[j], da = q.a - p.a, db = q.b - p.b; R(O.floor, p.a, P0, p.b, P0, q.a, q.b, SLAB, 0, (p.b - p.a) / SLAB, [1.75, 2.25, 2.85]); R(paint(0.2), p.b, P0 - 0.3, p.a, P0 - 0.3, q.b, q.a, 1, 0, 1, dim);
          for (const [a, e, d] of [[p.a, da, 1], [p.b, db, -1]]) {
            if (p.w && p.w !== d) { // the side away from the tracks
              bar(paint(0.35), a, P0 - 0.5, P0 + 0.06, 0.1, e, steel); if (!under) { bar(paint(0.4), a, P0 + 0.12, P0 + 0.16, 0.035, e, black); bar(paint(0.4), a, P0 + 1.18, P0 + 1.23, 0.05, e, black); const bars = detail.low ? 8 : 20; for (let t = 0; t < bars; t++) M.box(paint(0.4), blend(f, g, (t + 0.5) / bars), a + (e * (t + 0.5)) / bars, 0, P0 + 0.16, P0 + 1.18, 0.018, 0.018, black, 1, false); continue; }
              const bay = ((Math.round((f.s - c) / 2.5) % 5) + 5) % 5, panes = bay === 1 || bay === 2, wall = (m, x, h0, h1, col, t0 = 0, t1 = 1) => { const A = blend(f, g, t0), B = blend(f, g, t1); M.quad(m, [[A, x + e * t0, h0, 0, h0], [B, x + e * t1, h0, 2.5 * (t1 - t0), h0], [B, x + e * t1, h1, 2.5 * (t1 - t0), h1], [A, x + e * t0, h1, 0, h1]], [-d, 0, 0], col); }; // boards between battens; in some bays with panes in the upper half
              for (let t = 0; t < 4; t++) { const v = 0.93 + 0.14 * (((k * 5 + t * 3 + j) % 7) / 7); wall(paint(0.3), a, P0 + 0.06, panes ? P0 + 1.24 : P0 + 2.46, cream.map((q) => q * v), t / 4, (t + 1) / 4); if (panes) wall(plain(0.8), a + d * 0.02, P0 + 1.3, P0 + 2.42, pane.map((q) => q * v), t / 4, (t + 1) / 4); if (t) M.box(paint(0.34), blend(f, g, t / 4), a + (e * t) / 4, 0, P0 + 0.06, P0 + 2.46, 0.05, 0.05, steel, 1, false); }
              bar(paint(0.4), a, P0 + 2.44, P0 + 2.54, 0.09, e, steel); if (panes) bar(paint(0.4), a, P0 + 1.24, P0 + 1.3, 0.07, e, steel);
              continue; }
            M.quad(O.edge, [[f, a, P0 + 0.012, (f.s - c) / 2.438, 0], [g, a + e, P0 + 0.012, (g.s - c) / 2.438, 0], [g, a + e + d * 0.61, P0 + 0.012, (g.s - c) / 2.438, 1], [f, a + d * 0.61, P0 + 0.012, (f.s - c) / 2.438, 1]], [0, 0, 1], [1.9, 1.85, 1.7]);
            const face = (m, x, h0, h1, col) => M.quad(m, [[f, x, h0, 0, 0], [g, x + e, h0, 0, 0], [g, x + e, h1, 0, 1], [f, x, h1, 0, 1]], [-d, 0, 0], col); face({ m: O.things, k: THING.wood(0.16) }, a, P0 - 0.15, P0 + 0.012, board); face(paint(0.34), a + d * 0.07, P0 - 0.66, P0 - 0.15, steel); R(paint(0.3), a + d * 0.07 - 0.05, P0 - 0.655, a + d * 0.07 + 0.05, P0 - 0.655, a + d * 0.07 - 0.05 + e, a + d * 0.07 + 0.05 + e, 1, 0, 1, dim);
            for (const t of [0.25, 0.75]) M.box(paint(0.34), blend(f, g, t), a + d * 0.045 + e * t, 0, P0 - 0.65, P0 - 0.16, 0.05, 0.014, steel, 1, false);
          }
          if (!under) return; const lo = p.w < 0 ? p.a - 0.1 : p.a + 0.35, hi = p.w > 0 ? p.b + 0.1 : p.b - 0.35, m = p.w ? wallX(p, 1.4) : middle(p), H = (x) => (x < m ? 4.15 + ((x - lo) / (m - lo)) * 0.35 : 4.28 + ((hi - x) / (hi - m)) * 0.22);
          for (const [x, y] of [[lo, m], [m, hi]]) { R(paint(0.22), y, H(y - (y === m && x === lo ? 1e-6 : 0)), x, H(x + 1e-6), y + da, x + da, 1, 0, 1, brown); const st = M.st; M.st = 43.02; R(paint(0.14), x, H(x + 1e-6) + 0.09, y, H(y - 1e-6) + 0.09, x + da, y + da, 1, 0, 1, tar); M.st = st;
            for (const t of detail.low ? [0.5] : [0.2, 0.5, 0.8]) { const l = x + (y - x) * t; bar(paint(0.3), l, H(l) - 0.075, H(l), 0.05, da, brown); } // purlins
            for (const t of [0, 0.5]) { const A = blend(f, g, t), n2 = Math.hypot(y - x, H(y - 1e-6) - H(x + 1e-6)); for (const s of [-0.03, 0.03]) M.quad(paint(0.32), [[A, x, H(x + 1e-6) - 0.17, 0, 0, 1, s], [A, y, H(y - 1e-6) - 0.17, 0, 0, 1, s], [A, y, H(y - 1e-6), 0, 0, 1, s], [A, x, H(x + 1e-6), 0, 0, 1, s]], [0, Math.sign(s), 0], steel); M.quad(paint(0.32), [[A, x, H(x + 1e-6) - 0.17, 0, 0, 1, -0.03], [A, y, H(y - 1e-6) - 0.17, 0, 0, 1, -0.03], [A, y, H(y - 1e-6) - 0.17, 0, 0, 1, 0.03], [A, x, H(x + 1e-6) - 0.17, 0, 0, 1, 0.03]], [(H(y - 1e-6) - H(x + 1e-6)) / n2, 0, -(y - x) / n2], steel); } } // rafters
          bar(paint(0.34), m, 4.08, 4.34, 0.11, da, steel); for (const [x, h] of [[lo, 4.15], [hi, 4.28]]) bar(paint(0.4), x, h - 0.1, h + 0.13, 0.05, da, steel); // the beam over the columns, the eaves
        });
      }
      const ok = (o) => { const s = c + o; if (s < s0 || s >= s1) return null; const f = near(s); return f.st === i ? f : null; }, row = (step, h, fn, off = 0) => { for (let k = Math.ceil((-h - off) / step); k * step + off < h; k++) { const f = ok(k * step + off); if (f) { set(f); fn(f, k * step + off, k); } } }, each = (list, fn) => { for (const o of list) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) fn(f, p, o); } };
      row(2.5, HALF, (f, o) => { for (const p of f.pl) if (p.w) { const u = Math.abs(o) <= LEN; M.box(paint(0.4), f, p.w > 0 ? p.b : p.a, 0, P0, P0 + (u ? 2.54 : 1.3), 0.085, 0.085, u ? steel : black, 1, !u); } });
      const col = once('col', () => post(0, 4.1 - P0, 0.19, 0.17, false)), light = once('lamp', () => lamp(false));
      row(COLS, LEN, (f, o, k) => { for (const p of f.pl) { const x = colsOf(p)[0]; M.put(O.things, col, c + o, x, P0, { tint: steel }); M.box(paint(0.4), f, x, 0, P0, P0 + 0.025, 0.34, 0.34, steel); for (const d of [-1, 1]) fit.brace(M, paint(0.4), f, x + d * 0.09, 3.5, x + d * 1.0, 4.13, 0.1, 0.05, steel); if (!(k & 1)) for (const d of [-1, 1]) fit.plate(M, D(T.plate), O.hang, f, x + d * 0.13, 0, 2.94, 3.46, 1.0, false); } });
      row(3.048, LEN, (f, o) => { for (const p of f.pl) M.put(O.things, light, c + o, wallX(p, 1.9), LAMP); });
      row(POLE, HALF, (f, o) => { if (Math.abs(o) < LEN + 1) return; for (const p of f.pl) M.put(O.things, p.w ? once('goose', () => goose(false)) : once('goose2', () => goose(true)), c + o, wallX(p, 0.14), P0, { mir: p.w > 0 ? -1 : 1 }); }, POLE / 2);
      each([-75, -60, 60, 75], (f, p) => { if (!p.w) return; const x = wallX(p, 0.09); fit.plate(M, D(T.plate), O.hang, f, x, 0, P0 + 1.55, P0 + 2.07, 1.0, false); for (const a of [-0.4, 0.4]) M.box(paint(0.4), f, wallX(p, 0.04), a, P0, P0 + 2.1, 0.05, 0.05, steel); });
      each(FIT.signs, (f, p) => { fit.plate(M, D(T.sign), O.hang, f, middle(p), 0, 3.4, 3.98, signW(p), true, 0.05); for (const e of [-1.1, 1.1]) M.box(O.hang, f, middle(p) + e, 0, 3.98, 4.2, 0.03, 0.03, black); });
      each(FIT.clocks, (f, p) => { const d = p.w < 0 ? (dir === 'N' ? 'S' : 'N') : dir, x = middle(p); M.board(T.clocks[d].m, f, x, 0, 3.4, 3.82, 1.68, true, 0.1); for (const h of [3.36, 3.82]) M.box(O.hang, f, x, 0, h, h + 0.04, 1.76, 0.14, black); M.box(O.hang, f, x, 0, 3.86, 4.2, 0.05, 0.05, black); });
      each([-20, 20], (f, p, o) => { const w = Math.min(1.9, p.b - p.a - 2.3); if (w < 0.9) return; const x = p.w > 0 ? p.b - w / 2 - 0.06 : p.w < 0 ? p.a + w / 2 + 0.06 : middle(p), g = Math.sign(o); // the stairhouse, open towards the middle of the platform
        M.box(paint(0.34), f, x, g * 1.5, P0, P0 + 1.1, w, 3, cream); M.box(plain(0.78), f, x, g * 1.5, P0 + 1.1, P0 + 2.3, w - 0.06, 2.94, pane); M.box(paint(0.4), f, x, g * 1.5, P0 + 2.3, P0 + 2.42, w + 0.16, 3.16, steel); for (const a of [0, 1, 2, 3]) for (const e of [-1, 1]) M.box(paint(0.4), f, x + (e * w) / 2, g * a, P0, P0 + 2.35, 0.07, 0.07, steel, 1, false); for (const h of [P0 + 1.08, P0 + 0.05]) for (const e of [-1, 1]) M.box(paint(0.4), f, x + (e * w) / 2, g * 1.5, h, h + 0.07, 0.05, 3, steel, 1);
        M.box(O.flat, f, x, -g * 0.02, P0, P0 + 2.1, w - 0.24, 0.05, rgb('#17191b')); M.board(D(exit), f, x, -g * 0.1, P0 + 2.12, P0 + 2.48, 1.4, true); });
      const B1 = once('bench1', () => bench(false)), B2 = once('bench2', () => bench(true)); each(FIT.benches, (f, p, o) => M.put(O.things, p.w ? B1 : B2, c + o, wallX(p, 0.36), P0, { mir: p.w < 0 ? -1 : 1 })); each(FIT.baskets, (f, p, o) => M.put(O.things, basket, c + o, wallX(p, 0.46), P0));
      const Q = seed(id + dir), n = Math.round(Math.min(26, 6 + Math.sqrt(net.stops[id].w || 300) * 0.4)); for (let k = 0; k < n; k++) { const o = (Q() - 0.5) * 140, j = (Q() * f0.pl.length) | 0, u = Q(), f = ok(o), rr = seed(id + dir + k); if (!f || !f.pl[j] || Math.abs(Math.abs(o) - 34.3) < 3.5) continue; const p = f.pl[j], lo = p.w < 0 ? p.a + 0.6 : p.a + 0.95, hi = p.w > 0 ? p.b - 0.6 : p.b - 0.95; set(f); rider(M, f, lo + (hi - lo) * u, 0, rr, O.folk, p, id + dir + k); }
    });
    return { meshes: M, used };
  };
}
