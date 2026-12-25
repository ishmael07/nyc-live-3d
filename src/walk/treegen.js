// Street trees, grown per species with plain numbers, so that a worker and the tests can do it. Thick wood is tubes; limbs under a hand's width are flat bands that turn to the eye;
// the last metre of every branch is a card with a drawn spray of twigs, bare or in leaf, that starts exactly where the branch leaves its limb.
const { PI, sin, cos, min, max, abs, sqrt, hypot, round, floor, pow } = Math, cl = (x, a, b) => max(a, min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const arch = (a, b, p) => (t) => pow(sin(PI * cl(a + t * b, 0, 1)), p);
// h height, cr crown radius, cb crown base (share of h) where the tree grows free, lead: how far one stem runs through, ang: angle of the limbs from the stem (low, high), lift: how they turn up again, n1 limbs,
// b1, b2 branches per metre of limb, prof outline of the crown (0 base .. 1 top), curl: how crooked, card: metres of the last shoots, twig: what is drawn on them
export const SPECIES = {
  plane: { h: 17, cr: 6.4, cb: 0.27, lead: 0.62, ang: [64, 30], lift: 0.34, n1: 13, b1: 1.25, b2: 1.55, prof: arch(0.16, 0.8, 0.55), curl: 0.34, dbh: 0.55, card: 1.25, leaf: 'plane', bark: 'plane', wood: [0x847b6a, 0x6b6355] },
  locust: { h: 12.5, cr: 5.2, cb: 0.27, lead: 0.3, ang: [52, 26], lift: 0.2, n1: 7, b1: 1.35, b2: 1.5, prof: arch(0.25, 0.68, 0.6), curl: 0.5, dbh: 0.3, card: 1.1, leaf: 'locust', bark: 'locust', wood: [0x6d665d, 0x59534c] },
  pear: { h: 9.5, cr: 2.9, cb: 0.22, lead: 0.45, ang: [36, 13], lift: 0.4, n1: 17, b1: 2.1, b2: 2.3, prof: (t) => arch(0.17, 0.8, 0.8)(t) * (1 - 0.18 * t), curl: 0.18, dbh: 0.25, card: 0.8, leaf: 'oval', bark: 'pear', wood: [0x66605a, 0x4f4a46] },
  pinoak: { h: 17, cr: 5.2, cb: 0.2, lead: 0.97, ang: [101, 36], lift: 0.03, n1: 34, b1: 1.8, b2: 2, prof: (t) => 0.18 + 0.86 * pow(1 - t, 0.75), curl: 0.17, dbh: 0.48, card: 1, leaf: 'oak', bark: 'pinoak', wood: [0x756d63, 0x5d564f] },
  ginkgo: { h: 12.5, cr: 3.4, cb: 0.24, lead: 0.92, ang: [62, 32], lift: 0.2, n1: 17, b1: 1.35, b2: 1.5, prof: (t) => 0.35 + 0.65 * arch(0.2, 0.72, 0.9)(t), curl: 0.13, dbh: 0.3, card: 1, leaf: 'fan', bark: 'ginkgo', wood: [0x8b8375, 0x736b5f] },
  maple: { h: 12, cr: 4.7, cb: 0.24, lead: 0.42, ang: [57, 22], lift: 0.28, n1: 13, b1: 1.7, b2: 1.9, prof: arch(0.17, 0.78, 0.5), curl: 0.22, dbh: 0.38, card: 0.95, leaf: 'maple', bark: 'maple', wood: [0x767069, 0x5f5953] },
  zelkova: { h: 12, cr: 4.9, cb: 0.22, lead: 0.24, ang: [38, 14], lift: 0.1, n1: 11, b1: 1.9, b2: 2.1, prof: (t) => pow(cl(0.12 + t * 1.05, 0, 1), 0.75) * pow(cl(1.12 - t, 0, 1), 0.32), curl: 0.17, dbh: 0.34, card: 0.95, leaf: 'oval', bark: 'zelkova', wood: [0x736a63, 0x5a534e] },
  pagoda: { h: 12.5, cr: 5.4, cb: 0.24, lead: 0.34, ang: [60, 28], lift: 0.25, n1: 10, b1: 1.5, b2: 1.7, prof: arch(0.2, 0.74, 0.5), curl: 0.5, dbh: 0.36, card: 1.05, leaf: 'locust', bark: 'maple', wood: [0x6c6d5c, 0x55554a] },
  linden: { h: 11.5, cr: 3.7, cb: 0.2, lead: 0.8, ang: [66, 24], lift: 0.3, n1: 22, b1: 1.9, b2: 2.1, prof: (t) => arch(0.22, 0.76, 0.62)(t) * (1 - 0.25 * t), curl: 0.18, dbh: 0.32, card: 0.85, leaf: 'maple', bark: 'maple', wood: [0x6d655d, 0x554e49] },
  conifer: { h: 12, cr: 2.9, cb: 0.07, lead: 0.98, ang: [96, 58], lift: 0.02, n1: 44, b1: 1.9, b2: 2, prof: (t) => 0.06 + 0.94 * pow(1 - t, 0.85), curl: 0.1, dbh: 0.3, card: 1.05, leaf: 'needle', bark: 'pear', wood: [0x5f564c, 0x4c443c], ever: true },
  // the undergrowth of the parks: bare stems from the root up, and evergreens such as rhododendron and holly
  shrub: { h: 2.1, cr: 1.25, cb: 0.03, lead: 0.12, ang: [62, 14], lift: 0.22, n1: 15, b1: 3, b2: 3, prof: (t) => sqrt(max(0, sin(PI * cl(0.2 + t * 0.75, 0, 1)))), curl: 0.5, dbh: 0.05, card: 0.55, leaf: 'oval', bark: 'pear', wood: [0x6f655a, 0x574f47] },
  laurel: { h: 1.8, cr: 1.2, cb: 0.02, lead: 0.2, ang: [80, 18], lift: 0.12, n1: 16, b1: 3.4, b2: 3, prof: (t) => sqrt(max(0, sin(PI * cl(0.36 + t * 0.6, 0, 1)))), curl: 0.3, dbh: 0.06, card: 0.5, skirt: true, leaf: 'oval', bark: 'pear', wood: [0x5f564c, 0x4c443c], ever: true },
};
/** Radius of a branch by its length, as botanists measure it: 5 m long = 9 cm thick, 1 m = 1 cm. */
export const girth = (len) => 0.005 * pow(max(len, 0.05), 1.36);
const dice = (seed) => { let q = (seed * 7919 + 13) % 2147483647; return () => (q = (q * 16807) % 2147483647) / 2147483647; };

/**
 * One tree. lod 0 near, 1 up to 50 m, 2 leafy ones up to 125 m. street: the crown starts at a height the city prunes to, or it hangs low as in a park.
 * wood: tubes { p, n, u, i }. fine: bands and cards { p, n, u, w, t, i }: a band has its axis in p, its direction in n, side and metres along in u and its half width in w (0 = card); t = tone 0..1.
 */
export function buildTree(S, seed = 1, lod = 0, { street = false, leafy = false } = {}) {
  street = street && S.h > 3; // nobody prunes a bush from below: it is closed down to the ground
  const R = dice(seed), wood = { p: [], n: [], u: [], i: [] }, fine = { p: [], n: [], u: [], w: [], t: [], i: [] }, ends = [], cb = street ? max(S.cb, 0.38) : S.cb, H = S.h;
  const TUBE = [0.021, 0.05, 0.08][lod], BAND = [0.0018, 0.004, 0.02][lod], lop = 1 + 0.16 * R(), f1 = R() * 6.28, f2 = R() * 6.28; // no crown is round
  const norm = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], frame = (d) => { const a = norm(abs(d[2]) > 0.9 ? cross([1, 0, 0], d) : cross([0, 0, 1], d)); return [a, cross(d, a)]; };
  const crown = (x, y, z) => { const t = (z / H - cb) / (1 - cb), a = Math.atan2(y, x); return t < 0 ? 0.3 : t > 1 ? 0 : S.prof(t) * S.cr * lop * (0.93 + 0.13 * sin(a + f1) + 0.09 * sin(2 * a + f2) + 0.05 * sin(5 * a + f1 * 3)); };
  // the stem widens into its roots: height, share of the radius, how deep the hollows between the roots are
  const FOOT = [[[-0.12, 2.2, 0.34], [-0.03, 1.95, 0.32], [0.02, 1.7, 0.28], [0.07, 1.47, 0.23], [0.14, 1.28, 0.16], [0.25, 1.12, 0.08]], [[-0.1, 2.3, 0.24], [0.04, 1.6, 0.18], [0.16, 1.2, 0.08]], [[-0.1, 1.7, 0], [0.12, 1.16, 0]]][lod];
  const root = (t) => { const w = 2 * t + f1 / 2 + 0.3 * sin(t + f2); return (sqrt(cos(w) * cos(w) + 0.012) * 2 - 1.1) * (1 + 0.3 * sin(t + f1 * 2)); }; // round ridges, narrow valleys, no two roots alike
  function tube(P, r, foot) {
    const n = P.length, s = r[0] > 0.1 ? [foot ? 30 : 13, foot ? 12 : 7, 5][lod] : r[0] > 0.05 ? [7, 5, 3][lod] : [5, 3, 3][lod], b = wood.p.length / 3, turns = max(1, round(6.283 * r[0])), k1 = turns / (6.283 * r[0]); let L = 0; // turns: how often the metre-wide picture of the bark goes round
    for (let i = 0; i < n; i++) {
      const A = P[max(0, i - 1)], B = P[min(n - 1, i + 1)], [a, e] = frame(norm([B[0] - A[0], B[1] - A[1], B[2] - A[2]])); if (i) L += hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      const F = foot && i < FOOT.length ? FOOT[i][2] : 0, up = F ? (r[max(0, i - 1)] - r[i + 1]) / (P[i + 1][2] - P[max(0, i - 1)][2]) : 0;
      for (let k = 0; k <= s; k++) {
        const t = (k / s) * 6.28318, c = cos(t), d = sin(t), x = a[0] * c + e[0] * d, y = a[1] * c + e[1] * d, z = a[2] * c + e[2] * d, q = r[i] * (1 + F * root(t) + (foot && !lod ? 0.030 * sin(t * 2 + L * 1.3 + f1) + 0.022 * sin(t * 3 - L * 2.1 + f2) + 0.012 * sin(t * 5 + L * 4.3) : 0)); wood.p.push(P[i][0] + x * q, P[i][1] + y * q, P[i][2] + z * q); wood.u.push((k / s) * turns, L * k1);
        if (!F) wood.n.push(x, y, z); else { const g = F * (root(t + 0.06) - root(t - 0.06)) / 0.12 / (1 + F * root(t)) * 0.8, tx = e[0] * c - a[0] * d, ty = e[1] * c - a[1] * d; wood.n.push(...norm([x - tx * g, y - ty * g, up])); } // hollows and ridges take the light
      }
    }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < s; k++) { const m = b + i * (s + 1) + k; wood.i.push(m, m + 1, m + s + 2, m, m + s + 2, m + s + 1); }
  }
  function band(P, r) {
    const n = P.length, b = fine.w.length, t = R(); let L = 0;
    for (let i = 0; i < n; i++) { const A = P[max(0, i - 1)], B = P[min(n - 1, i + 1)], d = norm([B[0] - A[0], B[1] - A[1], B[2] - A[2]]); if (i) L += hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); for (const s of [-1, 1]) { fine.p.push(...P[i]); fine.n.push(...d); fine.u.push(s, L); fine.w.push(r[i]); fine.t.push(t); } }
    for (let i = 0; i + 1 < n; i++) { const m = b + i * 2; fine.i.push(m, m + 1, m + 3, m, m + 3, m + 2); }
  }
  const thick = (P, r) => { if (r[0] >= TUBE) { let k = r.findIndex((v) => v < TUBE * 0.6); if (k < 0 || k > P.length - 2) return tube(P, r); k = max(1, k); tube(P.slice(0, k + 1), r.slice(0, k + 1)); band(P.slice(k), r.slice(k)); } else if (r[0] >= BAND) band(P, r); };
  // way of a limb: it steers up by `lift`, wanders, and gives way a little at every branch it sends off
  const path = (a, dir, len, n, curl, lift) => { const P = [a], d = [...dir], w = [R() - 0.5, R() - 0.5, R() - 0.5]; let sg = R() < 0.5 ? 1 : -1; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) w[k] = w[k] * 0.35 + (R() - 0.5) * 0.9; const [u] = frame(d); sg = -sg; for (let k = 0; k < 3; k++) d[k] += (w[k] + u[k] * sg * 0.3) * curl; d[2] += (lift / n) * 1.6; norm(d); const q = P[i]; P.push([q[0] + (d[0] * len) / n, q[1] + (d[1] * len) / n, q[2] + (d[2] * len) / n]); } return P; };
  const at = (P, f) => { const x = f * (P.length - 1), i = min(P.length - 2, floor(x)), t = x - i, A = P[i], B = P[i + 1]; return [[lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)], norm([B[0] - A[0], B[1] - A[1], B[2] - A[2]])]; };
  const inside = (p) => p[2] < H * 1.02 && hypot(p[0], p[1]) < crown(p[0], p[1], p[2]) * 1.12 + 0.35;
  // the stem
  const r0 = S.dbh / 2, one = S.lead > 0.8, top = max(H * S.lead, H * cb * (one ? 1 : 1.42)), n0 = lod === 2 ? 6 : 11, stem = path([0, 0, 0.32], norm([(R() - 0.5) * 0.1, (R() - 0.5) * 0.1, 1]), top - 0.32, n0, one ? 0.03 : 0.055, 0.05), rs = stem.map((_, i) => lerp(r0, one ? 0.02 : r0 * 0.5, pow(i / n0, 0.85)));
  stem.unshift(...FOOT.map((f) => [0, 0, f[0]])); rs.unshift(...FOOT.map((f) => r0 * f[1])); if (r0 < TUBE) band(stem, rs); else tube(stem, rs, H > 4);
  const free = stem.slice(FOOT.length), stemAt = (z) => at(free, cl((z - 0.32) / (top - 0.32), 0, 0.999)), rAt = (z) => rs[FOOT.length + min(n0, round(cl((z - 0.32) / (top - 0.32), 0, 1) * n0))];
  function limb(a, dir, len, r, lv) {
    if (lv === 3 || len < S.card * 0.8) { ends.push([a, dir]); return; }
    const n = lv === 1 ? (lod === 2 ? 4 : 7) : lod ? 3 : 4, P = path(a, dir, len, n, S.curl * (lv === 1 ? 0.5 : 0.7), S.lift * (lv === 1 ? 1 : 0.6)), tip = girth(0.5), rr = P.map((_, i) => lerp(r, tip, pow(i / n, 0.9))); thick(P, rr);
    const m = max(2, round(lv === 1 ? 2.5 + len * S.b1 : 1.2 + len * S.b2)), ph = R() * 6, fork = lv === 1 && len > 3 ? 1 + floor(R() * 2) : -1; // fork: one branch nearly as strong as the limb itself
    for (let k = 0; k < m; k++) {
      const f = lerp(lv === 1 ? 0.22 : 0.16, 1, (k + 0.3 + 0.6 * R()) / m), [p, d] = at(P, min(0.999, f)), [u, w] = frame(d), az = ph + k * 2.4 + (R() - 0.5) * 0.8, sp = k === fork ? 0.5 : lerp(1.05, 0.5, f), c = cos(az) * sp, s = sin(az) * sp * 0.8, l = len * (k === fork ? 0.62 : lerp(0.5, 0.26, f)) * (0.72 + 0.56 * R());
      if (!inside(p)) continue; if (street && p[2] < H * cb * 0.86) continue; const v = norm([d[0] + u[0] * c + w[0] * s, d[1] + u[1] * c + w[1] * s, d[2] + u[2] * c + w[2] * s]); limb(p, v, l, min(girth(l) * 1.05, rr[min(n, round(f * n))] * 0.86), lv + 1);
    }
    ends.push([P[n], at(P, 1)[1]]);
  }
  const N = S.n1; for (let k = 0; k < N; k++) {
    const f = (k + 0.5) / N, z = lerp(H * cb, one ? H * 0.97 : top, one ? f : pow(f, 0.7)), [p, d0] = stemAt(z), az = k * 2.4 + R() * 0.7, an = ((lerp(S.ang[0], S.ang[1], f) * PI) / 180) * (0.86 + 0.28 * R()), dir = norm([cos(az) * sin(an) + d0[0] * 0.3, sin(az) * sin(an) + d0[1] * 0.3, cos(an)]);
    if (street && dir[2] < 0.12) dir[2] = 0.12; let L = 0.5; for (; L < S.cr * 2.4; L += 0.25) { const x = p[0] + dir[0] * L, y = p[1] + dir[1] * L, q = p[2] + dir[2] * L + S.lift * L * 0.5; if (hypot(x, y) > crown(x, y, q) || q > H) break; } // long enough to reach the outline
    L *= 0.78 + 0.32 * R(); limb(p, dir, L, min(max(girth(L) * 1.12, 0.007), rAt(z) * 0.92), 1);
  }
  if (!one) ends.push([stem.at(-1), [0, 0, 1]]);
  // an evergreen bush is closed down to the ground: shoots all round its foot, those outside lie on the earth
  if (S.skirt) for (let k = 0, m = [60, 46, 34][lod]; k < m; k++) { const a = k * 2.4 + R() * 0.6, z = H * 0.30 * pow((k + 0.5) / m, 1.7), q = crown(cos(a), sin(a), H * 0.12) * (0.50 + 0.42 * Math.sqrt(R())); ends.push([[cos(a) * q, sin(a) * q, 0.02 + z * 0.8], norm([cos(a + 0.9), sin(a + 0.9), 0.05 + 0.4 * R()])]); }
  // the shoots: cards along the outer branches. In leaf their light is that of a round crown, so their normals point away from its middle
  const share = S.ever ? [1, 0.7, 0.42][lod] : leafy ? [1, 0.55, 0.2][lod] : [1, 0.62, 0.2][lod], size = min(H * 0.42, S.card * (S.ever ? [1.3, 1.5, 1.9][lod] : leafy ? [1.3, 1.75, 2.9][lod] : [1, 1.28, 2.2][lod])), cz = H * lerp(cb, 1, 0.45); let cards = 0, debt = 0; // evergreens keep small shoots further away too: with few large ones a fir is a bundle of giant leaves
  for (const [p, d] of ends) {
    debt += share; if (debt < 1) continue; debt -= 1; cards++; const sz = size * (0.72 + 0.5 * R()), sd = norm(cross(d, [R() - 0.5, R() - 0.5, (R() - 0.5) * 0.7])), b = fine.w.length, cell = floor(R() * 2), out = leafy ? cl(hypot(p[0], p[1]) / (crown(p[0], p[1], p[2]) + 0.3), 0, 1) * 0.55 + cl((p[2] / H - cb) / (1 - cb), 0, 1) * 0.45 : 0, col = leafy ? cl(out * 1.15 - 0.15 + (R() - 0.5) * 0.36, S.skirt ? 0.22 : 0, 1) : R(); // in leaf the tone is how much daylight gets there: little inside and below, all of it on top
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { const v = (y - 0.02) * sz; fine.p.push(p[0] + sd[0] * x * sz + d[0] * v, p[1] + sd[1] * x * sz + d[1] * v, p[2] + sd[2] * x * sz + d[2] * v); const X = p[0] + sd[0] * x * sz * 1.4 + d[0] * v, Y = p[1] + sd[1] * x * sz * 1.4 + d[1] * v, q = norm([X, Y, (p[2] + sd[2] * x * sz + d[2] * v - cz) * 0.8]); q[2] += 0.25; fine.n.push(...norm(q)); fine.u.push((x + 0.5 + cell) * 0.5, y); fine.w.push(0); fine.t.push(col); }
    fine.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const f32 = (a) => Float32Array.from(a), idx = (a, n) => (n < 65536 ? Uint16Array.from(a) : Uint32Array.from(a)); let reach = 0.1, up = 0.1; for (let i = 0; i < fine.p.length; i += 3) { reach = max(reach, hypot(fine.p[i], fine.p[i + 1])); up = max(up, fine.p[i + 2]); }
  return { wood: { p: f32(wood.p), n: f32(wood.n), u: f32(wood.u), i: idx(wood.i, wood.p.length / 3) }, fine: { p: f32(fine.p), n: f32(fine.n), u: f32(fine.u), w: f32(fine.w), t: f32(fine.t), i: idx(fine.i, fine.w.length) }, reach, up, cards, tris: (wood.i.length + fine.i.length) / 3 };
}

// ---------------------------------------------------------------- the drawn sprays
const rgb = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
/** A sheet to paint on: strokes with soft true edges and filled outlines. Colour and cover are kept apart, so that nothing dark creeps into thin twigs. */
class Sheet {
  constructor(w, h) { this.w = w; this.h = h; this.a = new Float32Array(w * h); this.c = new Float32Array(w * h * 3); this.clip = [0, w]; }
  dot(i, k, c) { if (k <= 0) return; const A = this.a, C = this.c, o = 1 - k; A[i] = A[i] * o + k; for (let q = 0; q < 3; q++) C[i * 3 + q] = C[i * 3 + q] * o + c[q] * k; }
  /** A tapered stroke, half widths a and b in points. Thinner than a point it covers only its share. */
  line(x0, y0, x1, y1, a, b, c, round = 0) {
    const m = max(a, b) + 1, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-9, X0 = max(this.clip[0], floor(min(x0, x1) - m)), X1 = min(this.clip[1] - 1, Math.ceil(max(x0, x1) + m)), Y0 = max(0, floor(min(y0, y1) - m)), Y1 = min(this.h - 1, Math.ceil(max(y0, y1) + m));
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const px = x + 0.5 - x0, py = y + 0.5 - y0, t = cl((px * dx + py * dy) / l2, 0, 1), ex = px - dx * t, ey = py - dy * t, d = sqrt(ex * ex + ey * ey), w = lerp(a, b, t), k = cl(w - d + 0.5, 0, min(1, 2 * w)); if (k > 0) { const s = 1 - round * 0.35 * (d / (w + 0.5)); this.dot(y * this.w + x, k, s === 1 ? c : [c[0] * s, c[1] * s, c[2] * s]); } }
  }
  /** Fills an outline [x, y, ...]; four rows per point, exact shares along the row. */
  fill(P, c, shade) {
    let y0 = 1e9, y1 = -1e9; const n = P.length; for (let i = 1; i < n; i += 2) { y0 = min(y0, P[i]); y1 = max(y1, P[i]); } const xs = [], row = new Float32Array(this.w);
    for (let y = max(0, floor(y0)); y <= min(this.h - 1, floor(y1)); y++) {
      let a = this.w, b = -1; for (let s = 0; s < 4; s++) { const Y = y + (s + 0.5) / 4; xs.length = 0; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if (P[i + 1] > Y !== P[j + 1] > Y) xs.push(P[i] + ((Y - P[i + 1]) * (P[j] - P[i])) / (P[j + 1] - P[i + 1])); xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) { const u = max(this.clip[0], xs[k]), v = min(this.clip[1], xs[k + 1]); for (let x = floor(u); x < v; x++) { row[x] += max(0, min(v, x + 1) - max(u, x)) / 4; a = min(a, x); b = max(b, x); } } }
      for (let x = a; x <= b; x++) { if (row[x]) { const t = shade ? shade(x, y) : 1; this.dot(y * this.w + x, row[x], t === 1 ? c : [c[0] * t, c[1] * t, c[2] * t]); row[x] = 0; } }
    }
  }
  /** Bytes, sRGB, first row = bottom of the card; empty points carry the mean colour. */
  bytes(bg) { const { w, h, a, c } = this, o = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, q = ((h - 1 - y) * w + x) * 4, k = a[i]; for (let e = 0; e < 3; e++) o[q + e] = round(cl(k > 0.004 ? lerp(bg[e], c[i * 3 + e] / k, min(1, k * 3)) : bg[e], 0, 1) * 255); o[q + 3] = round(k * 255); } return o; }
}
const ring = (n, f) => { const o = []; for (let i = 0; i < n; i++) o.push(...f((i / n) * 2 * PI)); return o; };
// outlines of the leaves: base at 0, 0, the tip towards +y, one unit long; how many metres long, how wide a blade lies open to the eye
const blade = (lobes, cut, p, wide = 1) => ring(44, (a) => { const r = 0.5 * (1 - cut + cut * pow(abs(cos((a * lobes) / 2)), p)) * (0.86 + 0.14 * cos(a)); return [sin(a) * r * wide, 0.42 + cos(a) * r * 1.12]; });
const LEAVES = {
  plane: [0.15, blade(5, 0.42, 0.8, 1.15)], maple: [0.12, blade(5, 0.46, 1.1, 1.12)], oval: [0.075, ring(20, (a) => [sin(a) * 0.27 * (1 - 0.25 * cos(a)), 0.5 + cos(a) * 0.5])],
  oak: [0.12, ring(52, (a) => { const b = 0.36 + 0.64 * pow(abs(sin(a * 3.5)), 0.7); return [sin(a) * 0.36 * b, 0.5 + cos(a) * 0.5 * (0.8 + 0.2 * b)]; })],
  fan: [0.065, [0, 0, ...Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.5, r = 0.98 - (abs(i - 6) < 0.6 ? 0.22 : 0) - 0.05 * (i & 1); return [sin(a) * r, cos(a) * r]; }).flat()]],
};
const TWIG = { // sh: shoots per metre, len: their share of the card, an: angle, zig: how much the axis breaks at each bud, two: buds in pairs, sub: shoots on shoots, bud: metres, spur: short knobs instead of shoots
  plane: { sh: 11, len: 0.42, an: 0.95, zig: 0.2, sub: 0.55, bud: 0.004, ball: true }, locust: { sh: 9, len: 0.4, an: 1, zig: 0.34, sub: 0.35, bud: 0.003 }, oval: { sh: 16, len: 0.4, an: 0.8, zig: 0.1, sub: 0.65, bud: 0.004, spur: 0.35 },
  oak: { sh: 16, len: 0.4, an: 1.05, zig: 0.12, sub: 0.7, bud: 0.004, kept: true }, fan: { sh: 13, len: 0.3, an: 1, zig: 0.05, sub: 0.1, bud: 0.004, spur: 0.75 }, maple: { sh: 13, len: 0.44, an: 0.85, zig: 0.07, sub: 0.6, bud: 0.004, two: true }, needle: { sh: 22, len: 0.42, an: 0.95, zig: 0.04, sub: 0.8, bud: 0.002, two: true },
};
/** Two sprays side by side, RGBA bytes (sRGB, cover in alpha), 2W x W points. season: 'bare' | 'leaf' | 'flower' */
export function twigs(S, season, W = 512) {
  const T = TWIG[S.leaf], s = new Sheet(W * 2, W), R = dice(77 + S.h * 10), px = W / S.card, base = rgb(S.wood[0]), leaf = LEAVES[S.leaf], ends = [], tone = (k) => base.map((v) => v * k);
  for (let cell = 0; cell < 2; cell++) {
    s.clip = [cell * W, cell * W + W]; ends.length = 0;
    const shoot = (x, y, a, len, r, lv) => { // len, r in metres; a = 0 points up the card
      const n = max(2, round(len * T.sh)), step = (len / n) * px, k0 = 0.86 + 0.26 * R(), c = tone(k0 * (lv ? 1.06 : 1)); let sg = R() < 0.5 ? -1 : 1, bend = (R() - 0.5) * 0.12; const tip = 0.0011;
      for (let i = 0; i < n; i++) {
        const f = (i + 1) / n, u = x + sin(a) * step, v = y - cos(a) * step, r1 = lerp(r, tip, f); s.line(x, y, u, v, lerp(r, tip, i / n) * px, r1 * px, c, 1); x = u; y = v; ends.push([x, y, a, lv]); if (T.bud) s.line(x, y, x + sin(a) * 0.004 * px, y - cos(a) * 0.004 * px, (r1 + T.bud * 0.32) * px, 0.4, tone(k0 * 0.8), 1);
        if (i < n - 1) for (const g of T.two ? [-1, 1] : [sg]) {
          const an = a + g * T.an * (0.75 + 0.5 * R()); if (T.spur && R() < T.spur) { const q = 0.008 + 0.018 * R(); s.line(x, y, x + sin(an) * q * px, y - cos(an) * q * px, 0.0026 * px, 0.0034 * px, tone(k0 * 0.86), 1); ends.push([x + sin(an) * q * px, y - cos(an) * q * px, an, lv]); }
          else if (lv < 1 || (lv < 2 && R() < T.sub)) { const l = (lv ? len * 0.42 : S.card * T.len * (1.05 - 0.75 * f)) * (0.55 + 0.7 * R()); if (l > 0.03) shoot(x, y, an, l, max(0.0012, min(girth(l) * 1.15, r1 * 0.8)), lv + 1); }
        }
        a += (R() - 0.5) * (0.06 + S.curl * 0.22) + sg * T.zig * (lv ? 0.8 : 0.6) + bend - a * (lv ? 0.05 : 0.10); sg = -sg;
      }
    };
    shoot(cell * W + W / 2, W * 0.985, (R() - 0.5) * 0.1, S.card * 0.9, girth(S.card) * 1.05, 0);
    if (T.ball && season !== 'flower') for (let k = 0; k < 5; k++) { const [x, y] = ends[floor(R() * ends.length)], l = (0.05 + 0.05 * R()) * px, u = x + (R() - 0.5) * l * 0.5; s.line(x, y, u, y + l, 0.0008 * px, 0.0008 * px, tone(0.9)); s.line(u, y + l, u + 0.1, y + l + 0.1, 0.0135 * px, 0.0135 * px, season === 'bare' ? [0.40, 0.33, 0.25] : [0.45, 0.47, 0.27], 0.8); } // the seed balls that hang on planes all winter
    const put = (x, y, a, size, k, c) => { const q = cos(a), z = sin(a), P = leaf[1], o = new Float32Array(P.length), sx = size * px * (0.55 + 0.45 * R()), sy = size * px * (0.62 + 0.38 * R()); for (let i = 0; i < P.length; i += 2) { const u = P[i] * sx, v = P[i + 1] * sy; o[i] = x + u * q + v * z; o[i + 1] = y + u * z - v * q; } s.fill(o, c.map((v) => v * k), (X, Y) => 1 + 0.10 * Math.sign((X - x) * q + (Y - y) * z)); }; // the two halves of a blade stand at a slight angle
    if (T.kept && season === 'bare') for (const [x, y, a] of ends) if (R() < 0.007) put(x, y, a + PI + (R() - 0.5) * 1.4, leaf[0] * 0.62, 0.8 + 0.3 * R(), [0.43, 0.335, 0.245]); // a few brown leaves that a pin oak never lets go
    if (season === 'flower') for (const [x, y] of ends) for (let j = 0; j < 7; j++) { const u = x + (R() - 0.5) * 0.07 * px, v = y + (R() - 0.5) * 0.07 * px, k = 0.86 + 0.14 * R(); s.line(u, v, u + 0.1, v, 0.009 * px, 0.009 * px, [k, k, k * 0.97]); }
    else if (season !== 'bare') {
      const all = ends.slice().sort((p, q) => p[1] - q[1]); // the lower ones lie on top, as tiles do
      for (const [x, y, a] of all) {
        if (S.leaf === 'needle') { const k = 0.7 + 0.42 * R(), c = [k, k, k * 0.95]; for (let j = 0; j < 9; j++) { const b = a + (j / 8 - 0.5) * 2.6, l = (0.05 + 0.03 * R()) * px; s.line(x, y, x + sin(b) * l, y - cos(b) * l, 0.0014 * px, 0.0009 * px, c); } continue; }
        if (S.leaf === 'locust') { const b = a + (R() - 0.5) * 2.4 + (R() < 0.5 ? 1 : -1) * 0.5, l = (0.13 + 0.08 * R()) * px, k = 0.78 + 0.3 * R(), c = [k, k, k * 0.96]; s.line(x, y, x + sin(b) * l, y - cos(b) * l, 0.0009 * px, 0.0006 * px, c); for (let j = 1; j < 11; j++) for (const g of [-1, 1]) { const f = j / 10.5, u = x + sin(b) * l * f, v = y - cos(b) * l * f, e = b + g * 1.25, q = 0.026 * px; s.line(u, v, u + sin(e) * q, v - cos(e) * q, 0.0052 * px, 0.0042 * px, c); } continue; } // small leaflets in two rows
        for (let m = S.leaf === 'plane' || S.leaf === 'maple' ? 2 : 3; m > 0; m--) { const k = 0.74 + 0.36 * R(); put(x + (R() - 0.5) * 0.03 * px, y + (R() - 0.5) * 0.03 * px, a + (R() - 0.5) * 2.8 + (R() < 0.4 ? PI : 0), leaf[0] * (0.7 + 0.45 * R()), k, [1, 1, 0.97]); }
      }
    }
  }
  const m = [0, 0, 0]; let n = 0; for (let i = 0; i < s.a.length; i++) if (s.a[i] > 0.5) { n += s.a[i]; for (let k = 0; k < 3; k++) m[k] += s.c[i * 3 + k]; } return { data: s.bytes(n ? m.map((v) => v / n) : base), w: W * 2, h: W, cover: s.a.reduce((p, q) => p + q, 0) / s.a.length };
}

/** Which trees get a picture when there are more of them than `cap`: the near ones all, of the far ones a share, picked by a number of their own, so that the same ones stay. at(i) = distance of the i-th nearest. Returns the number of the first one that has to draw lots, and its chance. */
export function thin(count, cap) { if (count <= cap) return [count, 1]; const from = floor(cap * 0.55); return [from, (cap - from) / (count - from)]; }
