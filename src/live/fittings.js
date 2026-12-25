// What a station is fitted out with: stairs between tiled walls, handrails, benches, litter baskets, pipes, name plates, turnstile arms.
// A place is given as at(o) = [frame, offset along the track], o metres away from the start of the thing; so the same stair follows a curved platform and stands in a hall.
// The walk mode computes places in metres from the middle of the city, so two faces less than about 2 cm apart fight for the same pixel from afar: nothing here lies on top of something else.
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.pow(v / 255, 2.2); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
/** Metres of wall that the picture of the white tiles shows, and metres of floor on that of the slabs. */
export const WHITE = 2.438, SLAB = 4.572;
export const GOING = 0.3, RISE = 0.175, PITCH = RISE / GOING, FIRST = -GOING / 2; // a step's middle lies at 0, .3, .6 ...; the first riser half a step before it
const YELLOW = rgb('#e2b021'), LIP = rgb('#8b8e90'), CAP = rgb('#a9a493'), RAIL = rgb('#c3c8cb'), BASE = rgb('#5d5a52'), BLACK = rgb('#1b1c1e'), WOOD = [0.92, 0.9, 0.86], CAN = rgb('#34403b'), BAG = rgb('#0c0d0e'), STEP = rgb('#857b6e');

export function createFittings(S) {
  // cuts a line of points [o, value, value ...] into pieces short enough to follow a curve
  const fine = (P, step = 1.6) => { const out = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / step)); for (let k = 1; k <= n; k++) out.push(a.map((v, j) => v + ((b[j] - v) * k) / n)); } return out; };
  const all = () => true;
  // an upright face at l; P: [o, from, to, shade below, shade above]
  function face(M, m, at, l, nx, P, us, col, own = all) {
    const Q = fine(P.map(([o, a, b, k = 1, q = 1]) => [o, a, b, k, q])); for (let i = 0; i + 1 < Q.length; i++) { const [o, a, b, k, q] = Q[i], [O, A, B, K, X] = Q[i + 1]; if (!own((o + O) / 2)) continue; const [f, s] = at(o), [g, t] = at(O); M.quad(m, [[f, l, a, o / us, a / us, k, s], [g, l, A, O / us, A / us, K, t], [g, l, B, O / us, B / us, X, t], [f, l, b, o / us, b / us, q, s]], [nx, 0, 0], col); }
  }
  // a level or sloping face between a and b; P: [o, height, shade]
  function deck(M, m, at, a, b, nz, P, us, col, own = all, x = 0, step = 1.6) {
    const Q = fine(P.map(([o, h, k = 1]) => [o, h, k]), step); for (let i = 0; i + 1 < Q.length; i++) { const [o, h, k] = Q[i], [O, H, K] = Q[i + 1]; if (!own((o + O) / 2)) continue; const [f, s] = at(o), [g, t] = at(O), L = Math.hypot(O - o, H - h) || 1, D = Math.sign(g.s + t - f.s - s) || 1; M.quad(m, [[f, a, h, (a - x) / us, o / us, k, s], [f, b, h, (b - x) / us, o / us, k, s], [g, b, H, (b - x) / us, O / us, K, t], [g, a, H, (a - x) / us, O / us, K, t]], [0, (-(H - h) / L) * D * nz, ((O - o) / L) * nz * Math.sign(O - o || 1)], col); }
  }
  // a wall across the way at o, seen from the side n points to (+1: from further away)
  function across(M, m, at, o, a, b, h0, h1, n, us, col, k0 = 1, k1 = 1, x = 0) { const [f, s] = at(o), [g, t] = at(o + 0.1), D = Math.sign(g.s + t - f.s - s) || 1, u = (a - x) / us, v = (b - x) / us; M.quad(m, [[f, a, h0, u, h0 / us, k0, s], [f, b, h0, v, h0 / us, k0, s], [f, b, h1, v, h1 / us, k1, s], [f, a, h1, u, h1 / us, k1, s]], [0, n * D, 0], col); }
  // a tube along P: [o, height], across at l
  function rail(M, m, at, l, P, r, col, own = all, n = 6) {
    const Q = fine(P); for (let i = 0; i + 1 < Q.length; i++) { const [o, h] = Q[i], [O, H] = Q[i + 1]; if (!own((o + O) / 2)) continue; const [f, s] = at(o), [g, t] = at(O);
      for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, c = (a + b) / 2, x = Math.cos(a) * r, y = Math.sin(a) * r, X = Math.cos(b) * r, Y = Math.sin(b) * r; M.quad(m, [[f, l + x, h + y, 0, 0, 1, s], [g, l + x, H + y, 1, 0, 1, t], [g, l + X, H + Y, 1, 1, 1, t], [f, l + X, h + Y, 0, 1, 1, s]], [Math.cos(c), 0, Math.sin(c)], col); } }
  }
  /** Steps between l = a and b, n risers, going up (k = 1) or down (-1) from h. Yellow edges on the first and the last one, steel on the others. */
  function steps(M, at, a, b, n, h, k, own = all, i0 = 0, i1 = n, dark = null) {
    const x = (a + b) / 2, lit = (i) => (k > 0 ? 1 : 1 - 0.012 * i);
    for (let i = i0; i < i1; i++) {
      const e = FIRST + i * GOING, lo = h + k * (i + (k > 0 ? 0 : 1)) * RISE, hi = lo + RISE, y = i === 0 || i === n - 1, c = y ? YELLOW : LIP; if (!own(e + 0.15)) continue;
      across(M, dark && !i ? S.steel : S.stone, at, e, a, b, lo, hi - 0.035, -k, 9, dark ? (i ? dark : YELLOW) : STEP, 0.6, 1, x - 1.5); // riser
      deck(M, S.stone, at, a, b, 1, k > 0 ? [[e + 0.05, hi, 1.15], [e + GOING, hi, 0.72]] : [[e, lo, 0.72], [e + GOING - (i === n - 1 ? 0 : 0.05), lo, 1.15]], 9, (dark || STEP).map((v) => v * lit(i)), all, x - 1.5); // tread, darker in the corner
      deck(M, S.flat, at, a, b, 1, k > 0 ? [[e - 0.012, hi + 0.005], [e + 0.05, hi + 0.005]] : [[e - 0.05, hi + 0.005], [e + 0.012, hi + 0.005]], 1, c); across(M, S.flat, at, e - k * 0.012, a, b, hi - 0.035, hi + 0.005, -k, 1, c, 0.8, 0.9);
    }
  }
  /** Steel handrail with brackets on the wall at l, n: the side it stands off to; P: [o, height of the steps]. */
  function handrail(M, at, l, n, P, own = all) {
    const x = l + n * 0.075, Q = P.map(([o, h]) => [o, h + 0.9]); rail(M, S.gloss, at, x, Q, 0.021, RAIL, own);
    for (const [e, d] of [[Q[0], 1], [Q[Q.length - 1], -1]]) if (own(e[0] + d * 0.05)) { const [f, s] = at(e[0]); M.box(S.gloss, f, l + n * 0.04, s, e[1] - 0.021, e[1] + 0.021, 0.075, 0.042, RAIL, 1); } // the ends turn into the wall
    for (let i = 1; i < P.length; i++) { const [o, h] = Q[i - 1], [O, H] = Q[i], m = Math.floor((O - o) / 1.25); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, p = o + (O - o) * t; if (!own(p)) continue; const y = h + (H - h) * t, [f, s] = at(p); M.box(S.gloss, f, l + n * 0.0375, s, y - 0.055, y - 0.035, 0.075, 0.018, RAIL, 1); M.box(S.gloss, f, l + n * 0.006, s, y - 0.085, y - 0.005, 0.012, 0.05, RAIL, 1); } }
  }
  /** A stair from the platform into the ceiling. x: its middle, w: width, sides: for each side of it [-1 or 1, true = an own tiled wall, false = the station's wall],
   *  n steps, P0 floor, TOP ceiling. The well goes on above the ceiling to a landing with light. */
  function platformStair(M, at, own, { x, w, sides, n, P0, TOP, open = null, low = false }) {
    const line = (o) => P0 + RISE + (o - FIRST) * PITCH, end = FIRST + (n - 1) * GOING, high = P0 + n * RISE, up = 0.95, meet = FIRST + (TOP - P0 - RISE - up) / PITCH, a = x - w / 2, b = x + w / 2, { from, top, land } = well(P0, TOP, n), was = [M.rows, M.st];
    const deep = () => { M.rows = [x, x, 999, 999]; M.st = 64.48; }, flat = () => { [M.rows, M.st] = was; };
    const half = Math.ceil((from - FIRST) / GOING); steps(M, at, a, b, n, P0, 1, own, 0, half, open); deep(); steps(M, at, a, b, n, P0, 1, own, half, n, open); flat();
    for (const [d, wall] of sides) {
      const l = x + (d * w) / 2, L = l + d * 0.12;
      if (wall && open) { // a stair of steel: stringers, a railing of pickets, two posts that carry the sign, tiles only under it
        const T_ = L - d * 0.03, o_ = (h) => FIRST + (h - P0 - RISE) / PITCH, hi = (o) => line(o) + 0.05, lo = (o) => Math.max(P0, line(o) - 0.27), C = o_(TOP - 0.05), E = o_(TOP + 0.27), G = o_(P0 + 0.27), U = o_(P0 + 0.42), st = S.steel;
        face(M, st, at, T_, d, [[FIRST - 0.03, P0, hi(FIRST)], [G, P0, hi(G)], [C, lo(C), TOP], [E, TOP, TOP]], 1, BLACK, own); deck(M, st, at, Math.min(l, T_), Math.max(l, T_), 1, [[FIRST - 0.03, hi(FIRST)], [C, TOP]], 1, BLACK, own); deck(M, st, at, Math.min(l, T_), Math.max(l, T_), -1, [[G, P0], [E, TOP]], 1, BLACK, own); face(M, st, at, l, -d, [[FIRST - 0.03, P0, hi(FIRST)], [from, line(from) - RISE, hi(from)]], 1, BLACK, own); if (own(FIRST - 0.03)) across(M, st, at, FIRST - 0.03, Math.min(l, T_), Math.max(l, T_), P0, hi(FIRST), -1, 1, BLACK);
        face(M, S.white, at, l + d * 0.06, d, [[U, P0 + 0.14, P0 + 0.15], [E, P0 + 0.14, TOP], [6.9, P0 + 0.14, TOP]], WHITE, [1, 1, 1], own); face(M, S.gloss, at, l + d * 0.075, d, [[U - 0.2, P0, P0 + 0.15, 0.6, 1], [6.912, P0, P0 + 0.15, 0.6, 1]], 1, BASE, own);
        const m = l + d * 0.045, bar = (o, h0, h1, t) => { if (own(o)) { const [f, s] = at(o); M.box(st, f, m, s, h0, h1, t, t, BLACK, 1, false); } }, K = o_(TOP - 1.0), step = low ? 0.3 : 0.13; bar(FIRST - 0.07, P0, TOP, 0.075); for (let o = FIRST + step; o < C - 0.02; o += step) bar(o, hi(o) - 0.02, Math.min(TOP, line(o) + 1.0), 0.016); for (const o of [1.4, 2.8]) bar(o, hi(o) - 0.02, line(o) + 1.0, 0.045);
        rail(M, st, at, m, [[FIRST - 0.07, line(FIRST) + 1.0], [K, TOP]], 0.024, BLACK, own); rail(M, st, at, m, [[FIRST - 0.07, line(FIRST) + 0.14], [C - 0.12, TOP]], 0.013, BLACK, own, low ? 4 : 6); rail(M, S.gloss, at, l - d * 0.045, [[FIRST - 0.32, P0 + RISE + 0.78], [FIRST, line(FIRST) + 0.78], [end, high + 0.78]], 0.02, RAIL, own, low ? 4 : 6);
        deep(); face(M, st, at, l, -d, [[from, line(from) - RISE, hi(from)], [C, line(C) - RISE, TOP]], 1, BLACK, own); face(M, S.white, at, l, -d, [[C, line(C) - RISE, TOP + 0.001, 0.7, 1], [end, line(end) - RISE, TOP + 0.05, 0.7, 1]], WHITE, [1, 1, 1], own);
      } else if (wall) {
        const Q = [[-0.3, P0 + RISE + up], [FIRST, P0 + RISE + up], [meet, TOP]];
        face(M, S.white, at, L, d, [[-0.3, P0 + 0.14, Q[0][1], 0.72, 1], [FIRST, P0 + 0.14, Q[1][1], 0.72, 1], [meet, P0 + 0.14, TOP, 0.72, 1], [6.9, P0 + 0.14, TOP, 0.72, 1]], WHITE, [1, 1, 1], own); face(M, S.gloss, at, L + d * 0.012, d, [[-0.312, P0, P0 + 0.15, 0.6, 1], [6.912, P0, P0 + 0.15, 0.6, 1]], 1, BASE, own); // outside, with a stone base
        face(M, S.white, at, l, -d, [[-0.3, P0, Q[0][1]], [FIRST, P0, Q[1][1], 0.7, 1]], WHITE, [1, 1, 1], own); face(M, S.white, at, l, -d, [[FIRST, P0, line(FIRST) + up, 0.7, 1], [from, line(from) - RISE, line(from) + up, 0.7, 1]], WHITE, [1, 1, 1], own); // inside
        if (own(-0.3)) { across(M, S.white, at, -0.3, Math.min(l, L), Math.max(l, L), P0, Q[0][1], -1, WHITE, [1, 1, 1], 0.72, 1); }
        // the coping: a sloping stone, a little wider than the wall
        const c0 = Math.min(l, L) - 0.028, c1 = Math.max(l, L) + 0.028, C = [[-0.33, Q[0][1]], [FIRST, Q[1][1]], [meet - 0.02, TOP - 0.02]]; deck(M, S.gloss, at, c0, c1, 1, C.map(([o, h]) => [o, h + 0.055]), 1, CAP, own); for (const [q, s] of [[c0, -1], [c1, 1]]) face(M, S.gloss, at, q, s, C.map(([o, h]) => [o, h - 0.012, h + 0.055, 0.8, 1]), 1, CAP, own); if (own(-0.33)) across(M, S.gloss, at, -0.33, c0, c1, Q[0][1] - 0.012, Q[0][1] + 0.055, -1, 1, CAP);
        deep(); face(M, S.white, at, l, -d, [[from, line(from) - RISE, line(from) + up, 0.7, 1], [meet, line(meet) - RISE, TOP + 0.001, 0.7, 1]], WHITE, [1, 1, 1], own); face(M, S.white, at, l, -d, [[meet, line(meet) - RISE, TOP, 0.7, 1], [end, line(end) - RISE, TOP + 0.05, 0.7, 1]], WHITE, [1, 1, 1], own);
      } else deep();
      face(M, S.white, at, l, -d, [[from, TOP - 0.13, top(from)], [land, TOP - 0.13, top(land)], [land + 2.3, TOP, top(land)]], WHITE, [1, 1, 1], own); flat();
      if (!(wall && open)) handrail(M, at, l, -d, [[-0.28, P0 + 0.02], [FIRST, P0 + 0.09], [end, high]], own);
    }
    deep(); // the well: edge of the opening, sloping ceiling with a light, landing
    if (own(from)) { const [f, s] = at(from - 0.07); M.box(S.flat, f, x, s, TOP - 0.2, top(from) + 0.02, w, 0.14, rgb('#cfc9ba'), 1, false); }
    deck(M, S.plaster, at, a, b, -1, [[from, top(from)], [land, top(land)], [land + 2.3, top(land)]], 4, [1.1, 1.08, 1.02], own); deck(M, S.floor, at, a, b, 1, [[end + GOING, high], [land + 2.3, high]], SLAB, [1, 1, 1], own, x - 0.76);
    if (own(land + 2.3)) across(M, S.white, at, land + 2.3, a, b, high, top(land), -1, WHITE, [1, 1, 1]);
    const lamp = (o0, o1) => { deck(M, S.flat, at, x - 0.11, x + 0.11, -1, [[o0 - 0.04, top(o0) - 0.05], [o1 + 0.04, top(o1) - 0.05]], 1, rgb('#d6d8d8'), own); deck(M, S.glow, at, x - 0.065, x + 0.065, -1, [[o0, top(o0) - 0.085], [o1, top(o1) - 0.085]], 1, [1, 0.97, 0.9], own); for (const d of [-1, 1]) face(M, S.glow, at, x + d * 0.065, d, [[o0, top(o0) - 0.085, top(o0) - 0.05], [o1, top(o1) - 0.085, top(o1) - 0.05]], 1, [0.9, 0.87, 0.8], own); }; lamp(from + 0.6, from + 1.9); lamp(land + 0.5, land + 1.8);
    flat();
    { const o = 6.9; if (own(o - 0.01)) { across(M, S.white, at, o, a - 0.12, b + 0.12, P0 + 0.14, TOP, 1, WHITE, [1, 1, 1], 0.72, 1); across(M, S.gloss, at, o + 0.012, a - 0.13, b + 0.13, P0, P0 + 0.15, 1, 1, BASE, 0.6, 1); } } // the back
  }
  /** Where the ceiling is open above such a stair: from, to, and the height of the sloping ceiling. */
  function well(P0, TOP, n) { const from = 1.7, land = FIRST + (n - 1) * GOING, top = (o) => TOP + 0.25 + Math.max(0, Math.min(o, land) - from) * 0.52; return { from, to: land, land, top }; }

  /** The oak bench of the platforms: slats, a low back against the wall (w: side of it, 0 = in the middle, open on both sides), partitions that keep people from lying down. */
  function bench(M, m, f, x, w, at = 0) {
    const P0 = 1.06, L = 2.6, N = 5; for (const o of [-0.165, 0, 0.165]) M.box(m.wood, f, x + o, at, P0 + 0.4, P0 + 0.445, 0.15, L, WOOD, 1);
    M.box(m.flat, f, x, at, P0 + 0.36, P0 + 0.4, 0.4, L - 0.1, BLACK, 1, false); if (w) for (const h of [0.56, 0.74]) M.box(m.wood, f, x + w * 0.245, at, P0 + h, P0 + h + 0.14, 0.035, L, WOOD, 1);
    for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * (L - 0.05), out = i === 0 || i === N; M.box(m.wood, f, x, at + a, out ? P0 : P0 + 0.445, P0 + 0.66, 0.5, 0.045, WOOD, 1); }
  }
  /** A steel slat basket with a bag in it. */
  function can(M, m, f, x, at = 0) {
    const P0 = 1.06, n = 18, pt = (t, h, r, u) => [f, x + Math.cos(t) * r, h, u, h, 1, at + Math.sin(t) * r];
    for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832, d = 0.115, c = [Math.cos(t), Math.sin(t), 0.1]; M.quad(m.flat, [pt(t - d, P0 + 0.06, 0.245, 0), pt(t + d, P0 + 0.06, 0.245, 1), pt(t + d, P0 + 0.88, 0.29, 1), pt(t - d, P0 + 0.88, 0.29, 0)], c, CAN); }
    M.round(m.flat, f, x, at, [[P0 + 0.03, 0.225], [P0 + 0.86, 0.262]], BAG, 9); for (const [h, r] of [[0.02, 0.252], [0.45, 0.275], [0.85, 0.3]]) M.round(m.flat, f, x, at, [[P0 + h, r], [P0 + h + 0.05, r]], CAN, 12); M.round(m.flat, f, x, at, [[P0 + 0.9, 0.3], [P0 + 0.905, 0.25], [P0 + 0.8, 0.2], [P0 + 0.78, 0.01]], BAG, 9);
  }
  /** A sign with a body: enamel on both sides and black edges between them. */
  function plate(M, m, flat, f, l, a, h0, h1, len, across_, t = 0.03) {
    M.board(m, f, l, a, h0, h1, len, across_, t); const c = (u, w, h) => (across_ ? [f, l + (u * len) / 2, h, 0, 0, 1, a + (w * t) / 2] : [f, l + (w * t) / 2, h, 0, 0, 1, a + (u * len) / 2]), n = (d) => (across_ ? [d, 0, 0] : [0, d, 0]);
    for (const [h, d] of [[h0, -1], [h1, 1]]) M.quad(flat, [c(-1, -1, h), c(1, -1, h), c(1, 1, h), c(-1, 1, h)], [0, 0, d], BLACK); for (const d of [-1, 1]) M.quad(flat, [c(d, -1, h0), c(d, 1, h0), c(d, 1, h1), c(d, -1, h1)], n(d), BLACK);
  }
  /** A beam under the ceiling from l0 to l1, w wide: underside and two sides, darker where they meet the ceiling. */
  function beam(M, m, f, l0, l1, a, h0, h1, w, col) {
    M.quad(m, [[f, l0, h0, l0 / 4, 0, 1, a - w / 2], [f, l1, h0, l1 / 4, 0, 1, a - w / 2], [f, l1, h0, l1 / 4, w / 4, 1, a + w / 2], [f, l0, h0, l0 / 4, w / 4, 1, a + w / 2]], [0, 0, -1], col);
    for (const d of [-1, 1]) M.quad(m, [[f, l0, h0, l0 / 4, 0.3, 0.95, a + (d * w) / 2], [f, l1, h0, l1 / 4, 0.3, 0.95, a + (d * w) / 2], [f, l1, h1, l1 / 4, 0.3 + (h1 - h0) / 4, 0.6, a + (d * w) / 2], [f, l0, h1, l0 / 4, 0.3 + (h1 - h0) / 4, 0.6, a + (d * w) / 2]], [0, d, 0], col);
  }
  /** A slanting bar across the way, from (l0, h0) to (l1, h1), d deep and t thick: the knee braces under a canopy. */
  function brace(M, m, f, l0, h0, l1, h1, d, t, col) {
    const L = Math.hypot(l1 - l0, h1 - h0), x = (-(h1 - h0) / L) * (d / 2), y = ((l1 - l0) / L) * (d / 2), P = [[l0 + x, h0 + y], [l1 + x, h1 + y], [l1 - x, h1 - y], [l0 - x, h0 - y]];
    for (const e of [-1, 1]) M.quad(m, P.map(([l, h]) => [f, l, h, 0, 0, 1, (e * t) / 2]), [0, e, 0], col); for (const [a, b, e] of [[0, 1, 1], [3, 2, -1]]) M.quad(m, [[f, ...P[a], 0, 0, 1, -t / 2], [f, ...P[b], 1, 0, 1, -t / 2], [f, ...P[b], 1, 1, 1, t / 2], [f, ...P[a], 0, 1, 1, t / 2]], [(x / d) * 2 * e, 0, (y / d) * 2 * e], col);
  }
  /** The three arms of a turnstile on the cabinet side l, pointing in direction d. */
  function arms(M, f, l, a, h, d) {
    const bar = (v) => { const L = 0.44, r = 0.017, [x, y, z] = v, n = [[0, 1, 0], [0, 0, 1], [0, -1, 0], [0, 0, -1]], p = (u, t) => { const c = n[t % 4], e = n[(t + 1) % 4]; return [f, l + x * u, h + z * u + (c[2] + e[2]) * r, 0, 0, 1, a + y * u + (c[1] + e[1]) * r]; }; for (let t = 0; t < 4; t++) M.quad(S.gloss, [p(0.03, t), p(L, t), p(L, t + 1), p(0.03, t + 1)], [0, n[(t + 1) % 4][1], n[(t + 1) % 4][2]], RAIL); };
    M.box(S.gloss, f, l + d * 0.02, a, h - 0.07, h + 0.07, 0.05, 0.14, RAIL, 1); bar([d, 0, 0]); bar([d * 0.42, 0.52, -0.74]); bar([d * 0.42, -0.52, -0.74]);
  }
  return { face, deck, across, rail, steps, handrail, platformStair, well, bench, can, plate, arms, beam, brace };
}
