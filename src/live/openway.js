// The line in the open air. On steel: ties with daylight between them, rails, timbers along their ends, footways of narrow slats, railings, the girder at the edge. On the ground: ballast between low walls.
// After photos of the lines in Queens and the Bronx (36 Av, 30 Av, Woodlawn, Broad Channel). Drawn into the same mesh as the platforms (elevated.js), with the same light.
import { THING, detail } from './under.js'; import { rgb, part, perch, bumper } from './parts.js'; import { track, third, sweeper, straight, follow, loose, GAUGE, THIRD } from './rails.js';
const sides = [-1, 1], wood = THING.wood(0.1);
const beam = (near) => part((P) => { // a whole tie; what is left white takes the shade it gets when it is set down
  P.as(wood).box(-1.32, 1.32, -0.11, 0.11, -0.37, -0.165, 0, 'd'); if (!near || P.low) return;
  for (const e of sides) P.at(e * GAUGE, 0, 0, 0, () => { P.as(THING.paint(0.2), '#5a3826').box(-0.17, 0.17, -0.09, 0.09, -0.165, -0.147, 0, 'd'); for (const s of sides) P.as(THING.paint(0.26), '#4c3325').box(s > 0 ? 0.062 : -0.125, s > 0 ? 0.125 : -0.062, -0.03, 0.03, -0.147, -0.112, 0, 'd'); });
});
export const EDGE = 2.35; // m from the middle of the outermost track to the end of the footway

export function createOpenway({ S, D }) {
  const parts = {}, once = (k, f) => (parts[k] ||= f()), same = (a, b) => a.kind === b.kind && a.st === b.st && a.tr.length === b.tr.length && a.pl.length === b.pl.length, DARK = rgb('#54463a'), grey = rgb('#7a6c5e'), stones = rgb('#8a8377');
  /** F: frames of the stretch, each with kind 'u' (below ground, left out), 'e' (on steel) or 'g'; at(s): a frame at any place; light(f): sets the light that goes with a frame. */
  return function draw(M, F, at, light) {
    const m = D(S.things), paint = (g, c) => ({ m, k: THING.paint(g), c }), slab = (c) => ({ m, k: THING.stone(), c }), steel = rgb('#35604c'), dim = steel.map((v) => v * 0.7), rust = '#5b3a29', board = '#aaa698', long = straight(F, same), s0 = F[0].s, s1 = F[F.length - 1].s, dF = F[1].s - F[0].s;
    const near = (s) => ({ ...F[Math.max(0, Math.min(F.length - 1, Math.round((s - s0) / dF)))], ...at(s) });
    for (let k = 0; k + 1 < F.length; k++) {
      const f = F[k], e = long[k]; if (f.kind === 'u' || !e) continue; const n = F[e], g = same(f, n) ? n : follow(f, n); light(f); const run = sweeper(M, f, g), T = f.tr.map((c, j) => [c, g.tr[j]]).sort((a, b) => a[0] - b[0]);
      for (const [c, d] of T) { track(run, m, c, d, third(c, f.pl), { rust, board }); if (f.kind === 'e') for (const s of sides) { const x = s * 1.17, w = third(c, f.pl); if (Math.sign(w) === s) continue; run({ m, k: wood, c: DARK }, c + x, d + x, [[0.075, -0.17], [0.075, -0.045], [-0.075, -0.045], [-0.075, -0.17]]); } }
      const first = T[0], last = T[T.length - 1], open = [f.pl.some((p) => p.b < first[0] && first[0] - p.b < 3), f.pl.some((p) => p.a > last[0] && p.a - last[0] < 3)].map((v) => !v); // on which side there is no platform
      if (f.kind === 'e') {
        const slats = (a, b, a1, b1) => { const wide = detail.low ? 0.19 : 0.076, n1 = Math.round((b - a) / wide); for (let i = 0; i < n1; i++) { const x = a + (i + 0.5) * wide, y = a1 + ((b1 - a1) * (i + 0.5)) / n1; run(paint(0.16, rgb(i % 5 ? '#8f918c' : '#7d7f79')), x, y, [[wide * 0.32, -0.085], [-wide * 0.32, -0.085]]); } };
        for (let j = 0; j + 1 < T.length; j++) { const [a, a1] = T[j], [b, b1] = T[j + 1], q = f.pl.some((p) => p.a > a && p.b < b), w = THIRD + 0.24; if (!q && b - a > 2 * w + 0.35 && b - a < 9) slats(a + w, b - w, a1 + w, b1 - w); }
        sides.forEach((s, i) => { if (!open[i]) return; const [c, d] = i ? last : first, x = (v) => c + s * v, y = (v) => d + s * v; if (s < 0) slats(x(EDGE - 0.04), x(1.6), y(EDGE - 0.04), y(1.6)); else slats(x(1.6), x(EDGE - 0.04), y(1.6), y(EDGE - 0.04));
          const E = (P) => (s > 0 ? P : P.map(([l, h]) => [-l, h]).reverse()); run(paint(0.34, steel), x(EDGE), y(EDGE), E([[0.05, -0.06], [0.02, -0.06], [0.02, -1.35], [0.12, -1.35], [0.12, -1.39]].reverse())); run(paint(0.3, dim), x(EDGE), y(EDGE), E([[0, -1.35], [0, -0.06], [0.05, -0.06]].reverse())); // the girder at the edge: its outer and its inner face
          for (const h of [0.36, 0.7, 1.06]) { const r = h > 1 ? 0.027 : 0.02, P = [], n = detail.low ? 4 : 6; for (let q = 0; q <= n; q++) { const t = (q / n) * 6.283185; P.push([Math.cos(t) * r, h + Math.sin(t) * r]); } run(paint(0.45, steel), x(EDGE - 0.03), y(EDGE - 0.03), P, [0, h]); } });
      } else {
        // ballast up to the tops of the ties, a little lower between the tracks and falling away at the sides
        const bed = { m, k: THING.ballast() }, P = [open[0] ? [first[0] - 2.92, first[1] - 2.92, -0.36] : [first[0] - 1.76, first[1] - 1.76, -0.25]]; T.forEach(([c, d], j) => { if (j && c - T[j - 1][0] > 3.1) P.push([(c + T[j - 1][0]) / 2, (d + T[j - 1][1]) / 2, -0.27]); P.push([c - 1.42, d - 1.42, -0.186], [c + 1.42, d + 1.42, -0.186]); }); P.push(open[1] ? [last[0] + 2.92, last[1] + 2.92, -0.36] : [last[0] + 1.76, last[1] + 1.76, -0.25]);
        for (let j = 0; j + 1 < P.length; j++) { const [x, y, h] = P[j], [X, Y, H] = P[j + 1], w = Math.hypot(X - x, H - h) || 1; if (X - x < 0.02) continue; M.quad(bed, [[f, x, h, x, f.s - M.base], [g, y, h, y, g.s - M.base], [g, Y, H, Y, g.s - M.base], [f, X, H, X, f.s - M.base]], [-(H - h) / w, 0, (X - x) / w], stones); }
        sides.forEach((s, i) => { if (!open[i]) return; const [c, d] = i ? last : first, x = c + s * 2.9, y = d + s * 2.9, E = (P) => (s > 0 ? P : P.map(([l, h]) => [-l, h]).reverse());
          run(slab(rgb('#8f8b80')), x, y, E([[0.3, 0.9], [-0.05, 0.9], [-0.05, 0.78], [0, 0.78], [0, -0.4]].reverse())); for (const h of [1.5, 2.1]) run(paint(0.4, dim), x + s * 0.12, y + s * 0.12, [[0.02, h - 0.02], [0.02, h + 0.02], [-0.02, h + 0.02], [-0.02, h - 0.02], [0.02, h - 0.02]]); });
      }
    }
    for (let k = 0; k + 1 < F.length; k++) { const f = F[k], n = F[k + 1]; if (f.kind === 'u' || n.kind === 'u') continue; light(n); for (const c of loose(f, n)) M.put(m, bumper, n.s - 0.4, c, 0); for (const c of loose(n, f)) M.put(m, bumper, n.s + 0.4, c, 0, { turn: 2 }); }
    // the mouth of a tunnel: a front of concrete over the opening, walls that come down to the ground beside the tracks
    for (let k = 0; k + 1 < F.length; k++) { const f = F[k], n = F[k + 1], w = f.kind === 'u' ? 1 : -1; if ((f.kind === 'u') === (n.kind === 'u')) continue; light(w > 0 ? n : f); const lo = Math.min(f.lo, n.lo), hi = Math.max(f.hi, n.hi), l = (lo + hi) / 2, W = hi - lo, old = slab(rgb('#8d877b')), top = slab(rgb('#a39d90'));
      M.box(old, n, l, w * 0.3, 4.52, 6.1, W + 1.6, 0.6, old.c); M.box(top, n, l, w * 0.32, 6.1, 6.26, W + 1.84, 0.8, top.c); for (const s of sides) { const a = s > 0 ? hi : lo, x = a + s * 0.42, q = (o, h, d = 0) => [n, x + s * d, h, o / 3, h / 3, 1, w * o]; M.box(old, n, a + s * 0.4, w * 0.3, -0.5, 4.52, 0.8, 0.6, old.c);
        const L = 13; M.quad(old, [q(0.6, -0.5), q(L, -0.5), q(L, 1), q(0.6, 5.6)], [-s, 0, 0], old.c); M.quad(old, [q(0.6, -0.5, 0.36), q(L, -0.5, 0.36), q(L, 1, 0.36), q(0.6, 5.6, 0.36)], [s, 0, 0], old.c); M.quad(top, [q(0.6, 5.6), q(L, 1), q(L, 1, 0.36), q(0.6, 5.6, 0.36)], [0, w * 0.35, 0.94], top.c); M.quad(old, [q(L, -0.5), q(L, -0.5, 0.36), q(L, 1, 0.36), q(L, 1)], [0, w, 0], old.c); } }
    // what comes again and again along the line
    const each = (step, fn) => { for (let i = Math.ceil(s0 / step - 1e-6); i * step < s1 - 1e-6; i++) { const s = i * step, f = near(s); if (f.kind === 'u') continue; light(f); fn(f, s, i); } }, by = (f, fn) => { const T = [...f.tr].sort((a, b) => a - b); sides.forEach((q, i) => { const c = i ? T[T.length - 1] : T[0]; if (!f.pl.some((p) => (q > 0 ? p.a > c && p.a - c < 3 : p.b < c && c - p.b < 3))) fn(c, q); }); };
    const T1 = once('tie', () => beam(true)), T2 = once('far', () => beam(false));
    each(0.5, (f, s, i) => { const dark = f.kind === 'e' ? DARK : grey; for (const [j, c] of f.tr.entries()) { const v = 0.72 + 0.5 * Math.abs(Math.sin(i * 12.9898 + j * 4.1) * 43758.5453 % 1), own = Math.abs(c) < 1 || f.pl.some((p) => Math.abs(p.a - c - 1.62) < 0.5 || Math.abs(c - p.b - 1.62) < 0.5); M.put(m, own ? T1 : T2, s, c, 0, { tint: [dark[0] * v, dark[1] * v, dark[2] * v] }); } });
    each(2.438, (f, s) => { for (const c of f.tr) { const w = third(c, f.pl); M.put(m, perch, s, c + w, 0, { mir: Math.sign(w) }); } });
    each(2.5, (f) => by(f, (c, q) => { if (f.kind === 'e') { M.box(paint(0.45), f, c + q * (EDGE - 0.03), 0, -0.08, 1.06, 0.05, 0.05, steel, 1, false); M.box(paint(0.3), f, c + q * (EDGE + 0.055), 0, -1.35, -0.06, 0.07, 0.014, steel, 1, false); M.box(paint(0.3), f, c + q * (EDGE - 0.42), 0, -0.24, -0.1, 0.84, 0.07, dim, 1, false); } else M.box(paint(0.4), f, c + q * 3.02, 0, 0.9, 2.14, 0.06, 0.06, dim, 1); }));
    each(1.25, (f, s, i) => { if (i & 1 && f.kind === 'e') by(f, (c, q) => M.box(paint(0.3), f, c + q * (EDGE + 0.055), 0, -1.35, -0.06, 0.07, 0.014, steel, 1, false)); });
  };
}
