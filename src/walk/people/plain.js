// Somebody 25 pixels high: 600 triangles wrapped in rings around the same solids the fine bodies are made of, so outline, colours, folds and bones agree with them.
import { ARM, SH, UP, FORE } from './rig.js';
const { hypot, sin, cos, abs, max, min, PI } = Math, unit = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const slope = (f, p) => { const e = 0.006; return unit([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]); };
/** rings: middles; U, V: the two directions of a ring; k sides; f: distance to the thing; from: 0 = walk outwards from inside, else inwards from that far; what(p): which material a corner has. */
function wrap(out, rings, U, V, k, f, skin, what, { from = 0, ao = () => 0.92, caps = 3 } = {}) {
  const bags = new Map(), bag = (m) => { let b = bags.get(m); if (!b) bags.set(m, (b = { pos: [], nor: [], idx: [], ao: [], at: new Map() })); return b; }, P = [], N = [], K = [], S = [];
  const put = (p, c) => { P.push(p); N.push(slope(f, p)); const [m, s] = what(p, c); K.push(m); S.push(s || 0); };
  for (const c of rings) for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI + PI / k, d = [0, 1, 2].map((q) => U[q] * cos(a) + V[q] * sin(a)); let r = from || 0.002; for (let i = 0; i < 16; i++) { const v = f(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r); r = max(0.002, r - v * 0.9); } put([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r], c); }
  const tri = (a, b, c) => { const o = bag(`${K[c]}|${S[c]}`), v = (i) => { let q = o.at.get(i); if (q === undefined) { o.at.set(i, (q = o.pos.length / 3)); o.pos.push(...P[i]); o.nor.push(...N[i]); o.ao.push(ao(P[i])); } return q; }; o.idx.push(v(a), v(b), v(c)); };
  const n = rings.length; for (let i = 0; i + 1 < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k), c = a + k, d = b + k; tri(a, b, c); tri(b, d, c); }
  for (let j = 1; j + 1 < k; j++) { if (caps & 1) tri(0, j + 1, j); if (caps & 2) { const q = (n - 1) * k; tri(q, q + j, q + j + 1); } }
  for (const [key, o] of bags) { const [mat, seed] = key.split('|').map(Number); out.push({ mat, raw: { pos: o.pos, nor: o.nor, idx: o.idx, ao: o.ao, seed, shell: 0, simple: 1 }, skin }); }
}
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
/** list: the parts of shape.js with their kit (the solids by name). */
export function plain(look, list, MAT) {
  const K = list.kit, out = [], sa = sin(ARM), ca = cos(ARM), of = (...m) => list.filter((p) => p.sdf && !p.worn && m.includes(p.mat)), least = (L) => (x, y, z) => { let d = 9; for (const p of L) d = min(d, p.sdf(x, y, z)); return d; }, which /* cropped hair counts too, thin as it is */ = (L, other) => (p) => { let d = 9, m = [other, 0]; for (const q of L) { const v = q.sdf(p[0], p[1], p[2]) - (q.mat === MAT.hair ? 0.006 : 0); if (v < d - 1e-4) { d = v; m = [q.mat, q.seed || 0]; } } return m; };
  // legs, bare below shorts; what the coat covers is left out
  const legs = of(MAT.bottom, MAT.skin, look.bottom === 'skirt' ? MAT.shirt : MAT.bottom).filter((p) => p.box[2] < 0.7 && p.box[5] < 1.2 && !(look.bottom === 'skirt' && p.mat === MAT.bottom)), leg = least(legs), top0 = look.bottom === 'skirt' ? 0.62 : K.hem < 0.71 ? K.hem + 0.06 : 0.93;
  for (const s of [1, -1]) wrap(out, [0.07, 0.2, 0.36, 0.5, 0.64, 0.79, 0.93].filter((z, i, a) => z <= top0 + 1e-6 || a[i - 1] < top0).map((z) => [z > 0.8 ? 0 : -0.006, s * (z > 0.85 ? 0.082 : 0.098), min(z, top0)]), X, Y, 6, (x, y, z) => max(leg(x, y, z), -s * y - 0.002), K.legSkin, which(legs, MAT.bottom), { ao: (p) => (abs(p[1]) < 0.07 ? 0.55 : 0.9), caps: 0 });
  if (look.bottom === 'skirt') { const sk = of(MAT.bottom); wrap(out, [0.535, 0.7, 0.9, 1.03].map((z) => [0, 0, z]), X, Y, 8, least(sk), sk[0].skin, which(sk, MAT.bottom), { caps: 0 }); }
  // the top: a barrel and two sleeves; a scarf's ends and an open front only change the colour of the corners that lie under them
  const on = of(MAT.extra, MAT.shirt).filter((p) => p.box[5] > 1.3 && p.box[0] > -0.25), body = (p) => { let m = [MAT.top, 0]; if (K.vee && p[0] > 0.03 && K.vee(p[1], p[2]) < 0.034 && p[2] > K.hem - 0.01) m = [look.top === 'shirt' ? MAT.skin : MAT.shirt, look.top === 'shirt' ? 0 : 0.15]; for (const q of on) if (q.mat === MAT.extra && q.sdf(...p) < 0.012) m = [q.mat, q.seed || 0]; return m; };
  const zs = K.hem < 0.71 ? [K.hem + 0.022, 0.74, 0.92, 1.06, 1.2, 1.32, 1.40, 1.475] : [K.hem + 0.022, 0.96, 1.06, 1.2, 1.32, 1.40, 1.475]; wrap(out, zs.map((z) => [z > 1.45 ? -0.02 : 0.002, 0, z]), X, Y, 8, K.bodyD, K.topSkin, body, { ao: (p) => (p[2] < 1.36 && abs(p[1]) > 0.14 && p[2] > 1.05 ? 0.6 : 0.92), caps: 3 });
  for (const s of [1, -1]) {
    const at = (t) => [SH[0], s * (SH[1] + sa * t), SH[2] - ca * t], short = look.top === 'tee', B = [0, s * ca, sa]; wrap(out, (short ? [-0.02, 0.06, 0.14, 0.21] : [-0.02, 0.07, 0.17, UP, 0.38, 0.47, UP + FORE]).map(at), X, s > 0 ? B.map((v) => -v) : B, 5, K.slvD, K.topSkin, () => [MAT.top, 0], { ao: (p) => (abs(p[1]) < 0.24 && p[2] < 1.3 ? 0.7 : 0.95), caps: 2 });
    wrap(out, (short ? [0.2, UP, 0.42, 0.53, 0.60, 0.68] : [0.53, 0.60, 0.68]).map(at), X, s > 0 ? B.map((v) => -v) : B, 4, K.handD, K.handSkin, () => [MAT.skin, 0], { caps: 2 });
    const f = of(MAT.shoe, MAT.sole), F = least(f); wrap(out, [-0.066, -0.01, 0.07, 0.13, 0.172].map((x) => [x, s * 0.106, x > 0.12 ? 0.032 : 0.04]), Y, Z, 5, F, K.footSkin, (p) => (p[2] < 0.026 ? [MAT.sole, 0] : [MAT.shoe, 0]), {});
  }
  // neck, face, hair, hat, hood and scarf: whatever lies outermost
  const head = of(MAT.skin, MAT.hair, MAT.extra, MAT.top, MAT.shirt).filter((p) => p.box[5] > 1.52 && p.box[2] > 1.05 || p.mat === MAT.hair).filter((p) => p.box[0] > -0.3), H = least(head); const w = which(head, MAT.skin); if (head.length) wrap(out, [1.462, 1.505, 1.555, 1.60, 1.64, 1.685, 1.73, 1.765, 1.79].map((z) => [z < 1.57 ? -0.02 : 0.0, 0, z]), X, Y, 8, H, K.headSkin, w, { from: 0.2, ao: (p) => (p[2] < 1.57 && p[2] > 1.52 ? 0.55 : 0.92), caps: 2 });
  for (const p of list) if (p.sdf && p.mat === MAT.extra && p.box[2] < 1.02) { const b = p.box, c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2], pack = look.bag === 'backpack', k = pack ? [1.01, 1.36, 1.41] : [0.785, 1.05]; wrap(out, k.map((z) => [pack ? -0.215 : c[0], c[1], z]), X, Y, 4, p.sdf, p.skin, () => [p.mat, p.seed || 0], { caps: 3 }); }
  return out;
}
