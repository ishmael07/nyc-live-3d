// Pedestrians: they follow the sidewalks, turn corners, wait for the walk signal in rows, cross on the right, walk in pairs, look into shop windows, stroll through squares and parks, and step around each other and you.
// How many there are follows from the place (kind of street, shops, height of the houses, the busy spots of the city), the hour and the weather. Nobody appears or vanishes in plain view.
import { FLASH, crossing, phase } from '../signals.js';
import { createGround } from './ground.js';
import { heat, share, hourOf, crowded } from './places.js';
import { stage } from './gear.js';
import { bring } from './company.js';
import { chat } from './face.js';
import { world, local, depth, foot, TOP } from '../ground/pits.js';
const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), { abs, sin, cos, hypot, sqrt, atan2, min, max } = Math;
const BASE = [0.05, 0.04, 0.075, 0.11, 0.10], FAN = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2], BODY = 0.5; // people per metre of an ordinary sidewalk in the busiest hour, by rank of the street
/** Seconds until the cars get green if people may set out now, 0 while the hand is up. */
export const walkFor = (group, p) => { const l = crossing(group, p); return l > FLASH ? l : 0; };
/** flights: the stairs down to the subway (ground/pits.js); people go down there and come up in groups when a train has come in. */
export function createWalkers({ streets, me, make, traffic, low, env, sight = streets.clear, flights = [] }) {
  const N = low ? 40 : 160, FAR = low ? 60 : 80, HIDE = low ? 44 : 60, list = [], pose = [0, 0, 0], q = [0, 0], g2 = [0, 0], ground = createGround(streets), rnd = Math.random, G = (k) => streets.tiles.get(k); let first = true, beat = 0, lx = 1e9, ly = 0, aim = 0, due = 0, born = 0, idle = 0;
  function at(e, o, s, out = pose) { const n = e.s.length; s = clamp(s, 0, e.len); let k = 1; while (k < n - 1 && e.s[k] < s) k++; const f = (s - e.s[k - 1]) / (e.s[k] - e.s[k - 1] || 1), ax = e.pts[k * 2 - 2], ay = e.pts[k * 2 - 1], bx = e.pts[k * 2], by = e.pts[k * 2 + 1], l = hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / l, uy = (by - ay) / l; out[0] = ax + (bx - ax) * f - uy * o; out[1] = ay + (by - ay) * f + ux * o; out[2] = atan2(uy, ux); return out; }
  // the streets that meet at each junction, by angle; a corner lies between two neighbours
  function prep(g) {
    if (g.feet) return g; g.feet = g.nodes.map(() => []); g.edges.forEach((e, i) => { if (!e.s) { const n = e.pts.length / 2, s = new Float32Array(n); for (let k = 1; k < n; k++) s[k] = s[k - 1] + hypot(e.pts[k * 2] - e.pts[k * 2 - 2], e.pts[k * 2 + 1] - e.pts[k * 2 - 1]); e.s = s; e.len = s[n - 1]; } if (e.rank > 4 || e.len < 1) return; for (const [n, end] of [[e.a, 0], [e.b, 1]]) { const p = at(e, 0, end ? e.len - 4 : 4), nd = g.nodes[n]; g.feet[n].push({ i, end, a: atan2(p[1] - nd.y, p[0] - nd.x) }); } });
    for (const f of g.feet) f.sort((a, b) => a.a - b.a); g.long = g.edges.map((e, i) => i).filter((i) => g.edges[i].rank <= 4 && g.edges[i].len > 18);
    for (const i of g.long) { const e = g.edges[i], b = (e.box = [1e9, 1e9, -1e9, -1e9]); for (let k = 0; k < e.pts.length; k += 2) { b[0] = min(b[0], e.pts[k]); b[1] = min(b[1], e.pts[k + 1]); b[2] = max(b[2], e.pts[k]); b[3] = max(b[3], e.pts[k + 1]); } } return g;
  }
  const UNKNOWN = { h: 5.5, w: 3.2, n: 0 };
  /** One side of a street (sg 1: left of the drawn line), measured on the ground: h from the line to the kerb, w from the kerb to the houses, n people per metre in the busiest hour, late: share that stays at night. */
  function flank(e, sg) {
    const S = (e.flank ||= [null, null]), o = S[sg > 0 ? 1 : 0]; if (o) return o; let hs = 0, w = 9, n = 0, top = 0, tops = 0, shops = 0, known = 0;
    for (const f of [0.3, 0.5, 0.7]) { let h = 0; for (let o = 1.5; o < 19; o += 0.4) { at(e, sg * o, e.len * f); if (!ground.find(pose[0], pose[1])) break; if (ground.kerb(pose[0], pose[1]) > 0.05) { h = o; break; } } if (!h) continue; known++; hs += h; n++; let d = 1; for (; d < 9; d += 0.5) { at(e, sg * (h + d), e.len * f); if (ground.blocked(pose[0], pose[1]) || ground.kerb(pose[0], pose[1]) < 0) break; } w = min(w, d); }
    if (!known) return UNKNOWN; const h = hs / n; if (known < 3 && e.len > 40) return { h, w: max(1.3, w), n: 0 }; // not all of it is there yet: ask again
    for (const f of [0.15, 0.5, 0.85]) { at(e, sg * (h + w), e.len * f); const r = ground.find(pose[0], pose[1]), F = r?.c.fronts; if (!F) continue; for (let i = 0; i < F.length; i += 11) { if (abs((F[i] + F[i + 2]) / 2 - pose[0]) > 16 || abs((F[i + 1] + F[i + 3]) / 2 - pose[1]) > 16) continue; tops++; top += F[i + 4]; if (F[i + 6] > 0) shops++; } }
    at(e, 0, e.len / 2); const [k, late] = heat(pose[0], pose[1]), town = clamp((tops ? top / tops : 5) / 15 - 0.2, 0.22, 1); return (S[sg > 0 ? 1 : 0] = { h, w: max(1.3, w), n: max(BASE[e.rank] * town * (1 + 2.4 * min(1, shops / 7)) * (1 + 6 * k), crowded(k) * min(1, 0.4 + w * 0.2)), late, shop: min(1, shops / 6) });
  }
  const other = (e, end) => (end ? e.a : e.b), mod = (i, n) => ((i % n) + n) % n, away = (f, s) => (f.end ? -s : s); // away: which side of the drawn line is left (1) or right (-1) as seen from a junction
  const room = (w) => min(1.7, w * 0.55 + 0.1);
  /** The place on the sidewalk at corner c of junction n: left of street c (looking away from the junction), right of street c + 1. */
  function corner(g, n, c) {
    const F = g.feet[n], nd = g.nodes[n]; nd.cor ||= {}; if (nd.cor[c]) return nd.cor[c]; const A = F[c], B = F[mod(c + 1, F.length)], fa = flank(g.edges[A.i], away(A, 1)), fb = flank(g.edges[B.i], away(B, -1)), ha = fa.h + room(fa.w), hb = fb.h + room(fb.w); let x, y; const ax = cos(A.a), ay = sin(A.a), bx = cos(B.a), by = sin(B.a), cr = ax * by - ay * bx;
    if (F.length > 1 && abs(cr) > 0.35) { const px = nd.x - ay * ha, py = nd.y + ax * ha, qx = nd.x + by * hb, qy = nd.y - bx * hb, t = ((qx - px) * by - (qy - py) * bx) / cr; x = px + ax * t; y = py + ay * t; } else { x = nd.x - ay * ha; y = nd.y + ax * ha; }
    for (let k = 0; k < 8; k++) { const d = ground.kerb(x, y, g2); if (d > 0.9) break; const l = hypot(g2[0], g2[1]); if (l < 0.05) break; x += (g2[0] / l) * (1.1 - d); y += (g2[1] / l) * (1.1 - d); }
    if (ground.blocked(x, y)) look: for (let r = 1; r < 9; r++) for (let a = 0; a < 6.2; a += 0.52) { const u = x + cos(a) * r, v = y + sin(a) * r; if (ground.blocked(u, v) || ground.kerb(u, v) < 0.8) continue; x = u; y = v; break look; } // a house stands on the corner itself
    const o = { x, y }; if (ground.find(x, y) && fa.n && fb.n) nd.cor[c] = o; return o;
  }
  /** How far from the junction, along street f, its corner c lies. */
  const reachOf = (g, n, f, c) => { const p = corner(g, n, c), nd = g.nodes[n]; return max(0.5, (p.x - nd.x) * cos(f.a) + (p.y - nd.y) * sin(f.a)); };
  /** Walk along street i away from junction end `end`, on its left (side 1) or right (-1) as seen from there. */
  function along(w, g, f, side, s0) {
    const e = g.edges[f.i], F = flank(e, away(f, side)), n2 = other(e, f.end), F2 = g.feet[n2]; let stop = e.len - 0.8, to = -1, from = -1; if (F2.length > 1) { for (let i = 0; i < F2.length; i++) if (F2[i].i === f.i && F2[i].end === (f.end ? 0 : 1)) from = i; if (from >= 0) { to = side < 0 ? from : mod(from - 1, F2.length); stop = e.len - min(e.len * 0.45, reachOf(g, n2, F2[from], to)); } } // our right hand going out is the left hand coming in
    w.leg = { kind: 'street', e: f.i, end: f.end, side, s: s0 ?? min(e.len * 0.45, reachOf(g, f.end ? e.b : e.a, f, w.corner ?? 0) + 0.3), stop, from, to, shop: null }; w.lat = 0.8 + max(0.1, F.w - 1.35) * (rnd() * 0.72 + (side > 0 ? 0 : 0.28)); if (w.style !== 'run' && !w.with && rnd() < 0.1 + 0.24 * F.shop) window_(w, e, F, away(f, side));
  }
  /** A shop on the way whose window is worth a look. */
  function window_(w, e, F, sg) {
    const L = w.leg; at(e, 0, L.end ? e.len - L.s : L.s); const d = pose[2] + (L.end ? Math.PI : 0), c = cos(d), s = sin(d), px = pose[0], py = pose[1], r = ground.find(w.x, w.y), A = r?.c.fronts; if (!A) return; let n = 0; for (let i = 0; i < A.length; i += 11) { if (!(A[i + 6] > 0)) continue; const mx = (A[i] + A[i + 2]) / 2, my = (A[i + 1] + A[i + 3]) / 2, u = (mx - px) * c + (my - py) * s, l = abs(-(mx - px) * s + (my - py) * c) - F.h; if (u < 7 || L.s + u > L.stop - 2 || l < 0.5 || l > F.w + 2 || Math.sign(-(mx - px) * s + (my - py) * c) !== L.side) continue; const dx = A[i + 2] - A[i], dy = A[i + 3] - A[i + 1], k = hypot(dx, dy); if (k < 3 || rnd() * ++n > 1) continue; const nx = dy / k, ny = -dx / k, f = (rnd() - 0.5) * 0.6; L.shop = { s: L.s + u - 1, x: mx + dx * f + nx * (0.7 + rnd() * 0.4), y: my + dy * f + ny * (0.7 + rnd() * 0.4), face: atan2(-ny, -nx) + (rnd() - 0.5) * 0.7 }; } void sg;
  }
  /** The city goes on where nobody looks, but those who have a choice rather take the way that leads past you. */
  const pull = (x, y, dx, dy) => { const fx = me.x + cos(aim) * 20 - x, fy = me.y + sin(aim) * 20 - y, d = hypot(fx, fy), l = hypot(dx, dy) || 1; return d < 16 ? 0 : (fx * dx + fy * dy) / (d * l); };
  function choose(w, g, n, c, from, crossed, now) { // standing at a corner: which way now?
    const F = g.feet[n], L = F.length, A = c, B = mod(c + 1, L), opts = [], nd = g.nodes[n]; w.node = n; w.corner = c; const like = (f, s) => (0.35 + min(1.6, flank(g.edges[f.i], away(f, s)).n * 4)) * Math.exp(1.2 * pull(w.x, w.y, cos(f.a), sin(f.a)));
    if (A !== from) opts.push([crossed === A ? 0.35 : (crossed != null ? 5 : 1.3) * like(F[A], 1), () => along(w, g, F[A], 1)]); if (B !== from && B !== A) opts.push([crossed === B ? 0.35 : (crossed != null ? 5 : 1.3) * like(F[B], -1), () => along(w, g, F[B], -1)]);
    if (L > 1 && crossed == null) for (const [X, to] of [[A, mod(c - 1, L)], [B, B]]) if (!(X === from && L === 2)) { const e = g.edges[F[X].i], group = F[X].end ? e.gb : e.ga, on = nd.signal && walkFor(group, phase(nd.x, nd.y, now)) > 0; opts.push([(X === from ? 0.5 : L === 2 ? 0.1 : 4) * (on ? 1.7 : 1) * Math.exp(1.2 * pull(w.x, w.y, corner(g, n, to).x - w.x, corner(g, n, to).y - w.y)), () => over(w, g, n, c, X, to, group) || along(w, g, F[from ?? A], from === B ? -1 : 1)]); }
    if (!opts.length) return along(w, g, F[from ?? 0], w.leg?.side ? -w.leg.side : 1); let r = rnd() * opts.reduce((s, o) => s + o[0], 0); for (const o of opts) if ((r -= o[0]) <= 0) return o[1](); opts[0][1]();
  }
  /** Over street X to the opposite corner: everybody keeps to the right of the crosswalk, the first row waits at the kerb. */
  function over(w, g, n, c, X, to, group) {
    const a = corner(g, n, c), b = corner(g, n, to), nd = g.nodes[n], dx = b.x - a.x, dy = b.y - a.y, l = hypot(dx, dy) || 1; if (l > 34 || l < 3) return false; const ux = dx / l, uy = dy / l; let ox = -uy, oy = ux; if (((a.x + b.x) / 2 - nd.x) * ox + ((a.y + b.y) / 2 - nd.y) * oy < 0) { ox = -ox; oy = -oy; } const right = uy * ox - ux * oy > 0 ? 1 : -1, o = 0.75 + right * (0.15 + rnd() * 1.35);
    const back = 0.6 + rnd() * rnd() * 1.6; w.leg = { kind: 'cross', bx: b.x + ox * o, by: b.y + oy * o, X, to, group, sig: nd.signal, go: false, sx: a.x + ox * o + ux * back, sy: a.y + oy * o + uy * back }; w.wait = rnd() * 0.9; return true;
  }
  function hop(w, any) { // carry on in the neighbouring square of the map, or, coming out of a park, on the nearest sidewalk
    for (const [k, g] of streets.tiles) { if (!g || (k === w.k && !any)) continue; prep(g); let best = null, bd = any ? 16 : 13; for (const i of g.long) { const e = g.edges[i], b = e.box; if (w.x < b[0] - bd || w.x > b[2] + bd || w.y < b[1] - bd || w.y > b[3] + bd) continue; for (let j = 0; j + 3 < e.pts.length; j += 2) { const ax = e.pts[j], ay = e.pts[j + 1], dx = e.pts[j + 2] - ax, dy = e.pts[j + 3] - ay, l2 = dx * dx + dy * dy || 1, t = ((w.x - ax) * dx + (w.y - ay) * dy) / l2; if (t < -0.05 || t > 1.05) continue; const D = hypot(w.x - ax - dx * t, w.y - ay - dy * t), a = wrap(atan2(dy, dx) - w.dir), fwd = abs(a) < (any ? 1.57 : 0.6); if ((!fwd && !any && abs(a) < 2.5) || D > bd) continue; const s = e.s[j / 2] + clamp(t, 0, 1) * sqrt(l2), left = fwd ? e.len - s : s; if (left < 8) continue; bd = D; const o = ((w.y - ay) * dx - (w.x - ax) * dy) / sqrt(l2); best = [i, fwd ? 0 : 1, fwd ? s : e.len - s, Math.sign(o || 1) * (fwd ? 1 : -1), abs(o)]; } } if (best) { w.k = k; const f = { i: best[0], end: best[1] }, F = flank(g.edges[best[0]], away(f, best[3])); along(w, g, f, best[3], best[2]); w.lat = clamp(best[4] - F.h, 0.7, max(0.8, F.w - 0.5)); return true; } } return false;
  }

  // ---------------------------------------------------------------- away from the streets: squares, paths, the drives of the parks
  const walkable = (x, y, open) => { if (ground.lane(x, y)) return !ground.blocked(x, y); const k = ground.kerb(x, y); if (k < 0.8) return false; const t = ground.kind(x, y); return open ? t === 2 : t > 0; };
  /** The next few metres: straight on if possible, else the way that bends least. False at a dead end. */
  function onward(w, L) {
    const R = L.open ? 8 : 5.5; let best = -9; for (let k = 0; k < FAN.length; k++) { const a = w.dir + FAN[k], c = cos(a), s = sin(a); let v = rnd() * (L.open ? 0.8 : 0.45) - abs(FAN[k]) * 0.32 + 0.3 * pull(w.x, w.y, c, s); for (let f = 1; f < 4; f++) { const x = w.x + (c * R * f) / 3, y = w.y + (s * R * f) / 3; if (ground.sea(x, y, 1.4)) v -= 9; else if (!walkable(x, y, L.open)) v -= f === 1 ? 4 : f === 2 ? 2 : 1.1; } if (v > best) { best = v; L.x = w.x + c * R; L.y = w.y + s * R; q[0] = L.x + s * 0.55; q[1] = L.y - c * 0.55; } }
    if (best < -2.6) return false; if (walkable(q[0], q[1], L.open)) { L.x = q[0]; L.y = q[1]; } return true; // to the right, as everywhere
  }
  const roam = (w, open) => { w.leg = { kind: 'roam', open, x: w.x, y: w.y, pause: 0, move: 'stand', lost: 0, far: 60 + rnd() * 240, face: 0 }; };

  // ---------------------------------------------------------------- rain and snow
  const sky = { rain: 0, snow: 0 }; stage.walkers = list;
  /** How somebody walks in this weather. In the rain most without a hood have an umbrella, some pull the shoulders up and hurry, in the snow the steps get short. w.dry: how he walks otherwise. */
  function outfit(w, at) {
    if (w.dry === 'leash' || w.dry === 'push' || w.dry === 'run' || w.dry === 'shop') { w.pace = 1; return; } const u = w.luck, wet = sky.rain > 0.25, white = sky.snow > 0.3, s = w.dry; let k = s;
    if (wet) k = w.hood ? (u < 0.5 ? 'hurry' : 'pocket') : u < 0.62 ? 'umbrella' : u < 0.82 ? 'hurry' : s === 'text' || s === 'stroll' ? 'walk' : s; else if (white) k = u < 0.08 ? 'umbrella' : u < 0.30 ? 'hurry' : u < 0.58 ? 'pocket' : s === 'text' || s === 'stroll' || s === 'walk' ? 'shuffle' : s; w.style = k; w.pace = wet ? (k === 'umbrella' ? 1.06 : 1.2) : white ? 0.84 : 1; if (at) w.open = k === 'umbrella' ? 1 : 0;
  }

  // ---------------------------------------------------------------- who belongs here now
  const nightly = (h) => (h >= 18 || h < 1 ? 1 : h < 5 ? (5 - h) / 4 : 0); // the places that never sleep doze off towards five
  let seenV = -1; const cand = [], total = { sum: 0, pick: 0, want: 0, reach: FAR, share: 0, front: 0, side: 0, back: 0 }; let nc = 0;
  const cand_ = (kind, n) => { const c = (cand[nc] ||= { kind: 0, n: 0, k: '', g: null, i: 0, sg: 1, a: 0, b: 0, r: null }); nc++; c.kind = kind; c.n = n; total.sum += n; return c; };
  /** How much of a sidewalk or a square one can see from here, asked bit by bit: where nobody can see them, few people are needed. */
  const look = (c) => { if (c.kind && !c.r?.spots) return; /* a square that was just left behind at the speed of a car */ const o = c.kind ? c.r : flank(c.g.edges[c.i], c.sg); if (c.kind) { const A = c.kind > 1 ? c.r.spots.open : c.r.spots.path, i = Math.floor((rnd() * A.length) / 2) * 2; q[0] = A[i]; q[1] = A[i + 1]; } else { at(c.g.edges[c.i], c.sg * (o.h + 1.5), c.a + rnd() * (c.b - c.a)); q[0] = pose[0]; q[1] = pose[1]; } const v = hypot(q[0] - me.x, q[1] - me.y) < 12 || sight(me.x, me.y, q[0], q[1]) > 0.97 ? 1 : 0; o.vis = o.vis == null || o.vis < 0 ? v : o.vis + (v - o.vis) * 0.3; };
  /** The sidewalks, paths and squares in reach, each with the number of people that belong there at this hour. */
  function survey(E) {
    const R = total.reach, h = api.clock ?? hourOf(E.night), day = share(h), park = share(h, true), wet = sky.rain > 0.2, snow = sky.snow > 0.2, by = wet ? 0.6 : snow ? 0.75 : 1, dark = nightly(h), px = me.x, py = me.y; nc = 0; total.sum = 0; total.share = day; let fresh = 0;
    for (const [k, g] of streets.tiles) { if (!g) continue; prep(g); for (const i of g.long) {
      const e = g.edges[i], b = e.box; if (px < b[0] - R || px > b[2] + R || py < b[1] - R || py > b[3] + R) continue; let s0 = 1e9, s1 = -1;
      for (let j = 0; j + 1 < e.s.length; j++) { const ax = e.pts[j * 2] - px, ay = e.pts[j * 2 + 1] - py, dx = e.pts[j * 2 + 2] - e.pts[j * 2], dy = e.pts[j * 2 + 3] - e.pts[j * 2 + 1], A = dx * dx + dy * dy || 1, B = ax * dx + ay * dy, D = B * B - A * (ax * ax + ay * ay - R * R); if (D <= 0) continue; const z = sqrt(D), t0 = max(0, (-B - z) / A), t1 = min(1, (-B + z) / A); if (t1 <= t0) continue; const l = sqrt(A); s0 = min(s0, e.s[j] + t0 * l); s1 = max(s1, e.s[j] + t1 * l); }
      s0 = max(s0, 3); s1 = min(s1, e.len - 3); if (s1 - s0 < 2) continue; for (let sg = -1; sg < 2; sg += 2) { if (!e.flank?.[sg > 0 ? 1 : 0] && ++fresh > 40) continue; const F = flank(e, sg); if (!F.n) continue; const O = e.flank[sg > 0 ? 0 : 1] /* the other side: whoever walks along an avenue passes the church and the park wall as well */, c = cand_(0, max(F.n, 0.7 * (O?.n || 0)) * (s1 - s0) * (day + (max(day, 0.62) - day) * F.late * dark) * by); c.k = k; c.g = g; c.i = i; c.sg = sg; c.a = s0; c.b = s1; }
    } }
    for (const r of ground.all()) { if (px < r.ox - R || py < r.oy - R || px > r.ox + 116 + R || py > r.oy + 116 + R || (!r.spots && (fresh += 8) > 50)) continue; const S = ground.spots(r); r.heat ||= heat(r.ox + 58, r.oy + 58); for (const open of [0, 1]) { const A = open ? S.open : S.path; if (!A.length) continue; let n = 0; for (let j = 0; j < A.length; j += 2) if ((A[j] - px) ** 2 + (A[j + 1] - py) ** 2 < R * R) n++; if (n) cand_(1 + open, n * (open ? 0.10 + 1.1 * r.heat[0] : 0.12 + 0.3 * r.heat[0]) * (S.park ? park * (wet ? 0.15 : snow ? 0.4 : 1) * (env?.winter ? 0.7 : 1) : day + (max(day, 0.62) - day) * r.heat[1] * dark) * by).r = r; } }
    total.pick = 0; for (let i = 0; i < nc; i++) { const c = cand[i]; if (first) look(c); const v = (c.kind ? c.r : flank(c.g.edges[c.i], c.sg)).vis ?? 0.5; c.q = c.n * (0.1 + 0.9 * v); total.pick += c.q; }
    const cap = N * api.density, all = (total.sum * FAR * FAR) / (R * R); total.want = Math.round(cap * (1 - Math.exp(-total.sum / max(1, cap)))); total.reach += (clamp(FAR * sqrt((1.5 * cap) / max(1, all)), FAR * 0.8, FAR) - total.reach) * 0.5; // where there are more than can be drawn they come closer together
  }
  const inCone = (x, y, a = 1.05) => abs(wrap(atan2(y - me.y, x - me.x) - me.yaw)) < a;
  // Most of the crowd is kept where one looks, or is about to look while one turns: two thirds ahead, a quarter to the sides, the rest behind.
  let spin = 0, last = 0; const zone = (x, y) => { const a = abs(wrap(atan2(y - me.y, x - me.x) - aim)); return a < 1.05 ? 0 : a < 1.9 ? 1 : 2; };
  /** In plain view? Behind a house or far enough away does not count. */
  const seen = (x, y) => { const d = hypot(x - me.x, y - me.y); return d < 3 || (inCone(x, y) && sight(me.x, me.y, x, y) > 0.985); };
  /** The nearest shop door on this side of the street: its place just in front of the glass, in q. */
  function door(x, y) {
    const A = ground.find(x, y)?.c.fronts; if (!A) return false; let best = 11, found = false; for (let i = 0; i < A.length; i += 11) { if (!(A[i + 6] > 0)) continue; const dx = A[i + 2] - A[i], dy = A[i + 3] - A[i + 1], l = hypot(dx, dy); if (l < 3) continue; const u = A[i] + dx * 0.5 + (dy / l) * 0.5, v = A[i + 1] + dy * 0.5 - (dx / l) * 0.5, d = hypot(u - x, v - y); if (d < best && ground.kerb(u, v) > 0.6) { best = d; q[0] = u; q[1] = v; found = true; } } return found;
  }
  const crowded = () => (total.front < total.want * 0.5 ? 0.34 : 0.15); // on an open avenue nobody can step into the view near by: while it is thin, more come out of the distance
  let looks = 0, opened = 0; // one long look between the houses per frame is enough
  function spawn() {
    if (!nc || !total.sum) return null; let v = rnd() * total.pick, c = null; for (let i = 0; i < nc; i++) { c = cand[i]; if ((v -= c.q) <= 0) break; } let x, y, dir = 0, s = 0; const px = me.x, py = me.y;
    if (c.kind && !c.r?.spots) return null; if (c.kind) { const A = c.kind > 1 ? c.r.spots.open : c.r.spots.path, i = Math.floor((rnd() * A.length) / 2) * 2; x = A[i] + (rnd() - 0.5) * 2; y = A[i + 1] + (rnd() - 0.5) * 2; if (!walkable(x, y, c.kind > 1)) return null; } else { const e = c.g.edges[c.i], F = flank(e, c.sg); s = c.a + rnd() * (c.b - c.a); at(e, c.sg * (F.h + 0.8 + rnd() * max(0.1, F.w - 1.35)), s); x = pose[0]; y = pose[1]; dir = pose[2]; if (ground.kerb(x, y) < 0.35 || ground.blocked(x, y)) return null; }
    const D = hypot(x - px, y - py), front = inCone(x, y), z = zone(x, y), n = total.want; if (D > FAR || D < (first ? 3 : 10) || rnd() > (D < 26 ? 1 : (front && !first && D > HIDE ? 40 : 26) / D) || (z && !first && D > 36) || (z === 1 && total.side > n * 0.28) || (z === 2 && total.back > n * 0.2) || (!first && !z && D > HIDE && total.far > n * crowded())) return null; let far = false, out = false; if (!first && front) { if (D > HIDE) far = true; else { if (looks++ > 0) return null; if (sight(px, py, x, y) > 0.97) { if (c.kind || D < 25 || beat - opened < 16 || total.share < 0.3 || !door(x, y) || hypot(q[0] - px, q[1] - py) < 23) return null; opened = beat; x = q[0]; y = q[1]; far = out = true; } } } // in plain view people only come out of a shop
    for (const o of list) if (abs(o.x - x) < 0.8 && abs(o.y - y) < 0.8) return null;
    const w = begin(x, y); w.gone = far ? 1 : 0; w.k = c.k;
    if (c.kind) { w.heading = w.dir = rnd() * TAU; roam(w, c.kind > 1); if (c.kind === 1 && rnd() < 0.24) { w.style = 'run'; w.top = 2.5 + rnd() * 0.8; } if (!onward(w, w.leg)) return null; w.heading = w.dir = atan2(w.leg.y - y, w.leg.x - x); }
    else { const to = (me.x + cos(aim) * 24 - x) * cos(dir) + (me.y + sin(aim) * 24 - y) * sin(dir) > 0 ? 0 : 1, end = rnd() < (first || out ? 0.5 : z ? 0.94 : 0.84) ? 1 - to : to, side = end ? -c.sg : c.sg, /* most come this way */ e = c.g.edges[c.i]; along(w, c.g, { i: c.i, end }, side, end ? e.len - s : s); w.lat = clamp(ground.kerb(x, y), 0.8, 9); w.heading = w.dir = wrap(dir + (end ? Math.PI : 0)); if (rnd() < 0.025) { w.style = 'run'; w.top = 2.7; } }
    if (w.style !== 'run' && w.style !== 'text') { const r = rnd(), calm = c.kind === 1 ? 1 : c.kind ? 0.12 : c.n / max(1, c.b - c.a) < 0.35 ? 0.75 : 0.14; if (r < 0.10 * calm) { w.with = bring('dog', w); w.style = 'leash'; w.top = 0.95 + rnd() * 0.3; } else if (r < (0.10 + 0.055) * calm) { w.with = bring('chair', w); w.style = 'push'; w.top = 1 + rnd() * 0.2; } }
    if (w.style === 'walk' || w.style === 'stroll') { const r = rnd(), h = api.clock ?? hourOf(api.night), shops = c.kind ? 0.03 : 0.02 + 0.09 * (flank(c.g.edges[c.i], c.sg).shop || 0); if (r < shops) w.style = 'shop'; else if (r > (h > 6 && h < 11 ? 0.86 : h < 18 ? 0.93 : 0.98)) w.style = 'cup'; } // a bag from a shop, a coffee to take along
    w.dry = w.style; outfit(w, true); list.push(w); if (z === 0) total.front++; else if (z === 1) total.side++; else total.back++; if (w.style !== 'run') { const r = rnd(); if (r < 0.27) mate(w, 1); if (r < 0.055) mate(w, 2); } return w;
  }
  /** Somebody new who stands at x, y and has nowhere to go yet. */
  function begin(x, y) {
    const w = fresh(x, y); w.x = x; w.y = y; w.z = streets.levels?.top?.(x, y) || streets.height(x, y); if (w.style === 'text' && w.luck > 0.76) w.style = 'call'; w.top = (w.style === 'text' ? 1.0 : 1.16) + rnd() * 0.42; w.way ||= w.top > 1.42 ? 'brisk' : w.top < 1.24 ? 'calm' : w.luck < 0.3 ? 'cool' : 'easy'; w.v = 1.1; w.speed = 1.1; w.vo = w.vx = w.vy = w.age = w.stuck = w.push = w.tries = w.hit = w.over = w.mad = w.due = w.d = w.gone = 0; w.lead = w.sub = null; w.slot = 0; w.halt = w.cross = w.leave = w.hid = false; w.with = null; w.corner = null; return w;
  }
  // ---------------------------------------------------------------- the stairs of the subway
  const wells = [], DOWN = 0.64, UP = 0.54; // the flights close enough to look into; metres along per second on the steps
  /** The way of somebody on a flight: from in front of it over the steps, on the right hand side, along the passage and round its corner, where nobody looks. up: the same from below. */
  function steps(w, f, up) { const r = f.half * (0.4 + rnd() * 0.22), v = up ? r : -r, ft = foot(f), far = max(ft, f.end) + 3.45, t = f.seed < 0.5 ? 1 : -1, P = [[-f.L / 2 - 1, v], [f.first - 0.1, v], [ft + 0.3, v], [far, v], [far, t * (f.half + 1.8)]]; w.leg = { kind: 'stairs', f, P: up ? P.reverse() : P, i: 0, up, ft }; w.sub = f; w.lead = null; w.with = null; w.edge = false; w.over = 0; }
  /** Which flights there are round here, and how many go down: more at the busy stations and in the rush hours. */
  function around() {
    const R = low ? 32 : 54, keep = wells.filter((o) => hypot(o.f.x - me.x, o.f.y - me.y) < R + 4); wells.length = 0; wells.push(...keep);
    for (const f of flights) { if (abs(f.x - me.x) > R || abs(f.y - me.y) > R || hypot(f.x - me.x, f.y - me.y) > R || wells.length >= (low ? 3 : 7) || wells.some((o) => o.f === f)) continue; const k = heat(f.x, f.y)[0]; const free = [-1, 1].map((e) => { let m = 9; for (const u of [-f.L / 2, 0, f.L / 2]) { world(f, u, e * (f.half + 0.62), q); m = min(m, ground.blocked(q[0], q[1]) ? -1 : ground.kerb(q[0], q[1])); } return m > 0.4; }); wells.push({ f, k, load: 0, next: rnd() * 25, at: world(f, -f.L / 2 - 1, 0), free }); }
  }
  /** A train has come in below: a group comes up, one after the other. */
  function rising(dt) {
    let n = 0; for (const w of list) if (w.leg?.kind === 'stairs' && w.leg.up) n++;
    for (const o of wells) {
      if ((o.next -= dt) > 0) continue; const f = o.f, busy = total.share * api.density; if (o.load <= 0) { o.load = Math.ceil((1 + rnd() * 5 + rnd() * 12 * o.k) * min(1, 0.25 + busy)); } if (n >= (low ? 5 : 18)) { o.next = 1; continue; }
      const p = world(f, max(foot(f), f.end) + 3.45, (f.seed < 0.5 ? 1 : -1) * (f.half + 1.8)); let free = true; for (const w of list) if (abs(w.x - p[0]) < 0.7 && abs(w.y - p[1]) < 0.7 && w.z < -1) free = false; if (!free) { o.next = 0.3; continue; }
      const w = begin(p[0], p[1]); steps(w, f, true); w.z = TOP - depth(f, 99); w.heading = w.dir = f.h + Math.PI; w.dry = w.style === 'stroll' ? 'walk' : w.style; outfit(w, false); w.open = 0; list.push(w); n++; o.load--; o.next = o.load > 0 ? 0.5 + rnd() * 1.5 : 30 + rnd() * 95;
    }
  }
  /** Passing the way in: some go down, and their company with them. */
  function tempted(w) {
    for (const o of wells) { const f = o.f; if (w.sub === f || abs(o.at[0] - w.x) > 4.2 || abs(o.at[1] - w.y) > 4.2 || local(f, w.x, w.y, g2)[0] > 0.4 - f.L / 2) continue; w.sub = f; if (f.exit || rnd() > 0.10 + 0.14 * o.k) continue; for (const m of list) if (m.lead === w) steps(m, f, false); steps(w, f, false); w.pal = null; return true; }
    return false;
  }
  /** Nobody falls into the opening: who comes along the middle of the sidewalk goes round the stairs, on the side where there is room. The way aside, left positive; p is kept out of it. */
  function past(p, cs, sn) {
    let out = 0; for (const o of wells) {
      const f = o.f; if (abs(f.x - p[0]) > 8 || abs(f.y - p[1]) > 8) continue; local(f, p[0], p[1], g2); const u = g2[0], v = g2[1], du = cs * f.c + sn * f.s, R = f.half + 0.55, near = du > 0 ? -f.L / 2 - 0.25 - u : u - f.L / 2 - 0.25;
      if (near > -0.4 && near < 3.6 && abs(du) > 0.5 && abs(v) < R + 0.1) { const e = o.free[0] === o.free[1] ? (v >= 0 ? 1 : -1) : o.free[1] ? 1 : -1; out += e * Math.sign(du) * clamp((R + 0.25 - e * v) * 1.1 / max(near + 0.4, 0.35), 0.25, 1); }
      if (u > f.first - 0.32 && u < 0 && abs(v) < f.half + 0.05) world(f, f.first - 0.32, v, p);
    } return out;
  }
  /** Somebody new, dressed like nobody close by: of a few people the one whose double is farthest away, clothes first, then the face. */
  const up = (l) => l.hood === 2, wet = () => { let n = 0, h = 0; for (const o of list) { n++; if (o.hood) h++; } return h < n * 0.24; }; // in the rain about every fourth has the hood up
  function fresh(x, y) {
    let best = null, bv = -1; for (let k = 0; k < 7; k++) { const w = sky.rain > 0.25 && !(sky.T > 17) && k < 2 && wet() ? make(rnd(), up) : make(); let v = 30; for (let j = 0; j < 2; j++) for (const o of j ? api.still : list) { if (o.base ? o.base !== w.base : o.look !== w.look) continue; const d = max(abs(o.x - x), abs(o.y - y)); if (o.set === w.set) v = min(v, d); else if (d < 16) v = min(v, 9 + d); } if (v > bv) { bv = v; best = w; } if (v >= 25) break; }
    best.luck = rnd(); best.open = best.ex = best.ey = best.ux = best.uy = 0; best.pace = 1; return best;
  }
  /** Friends, couples, colleagues: whoever comes along walks beside or just behind the first. */
  function mate(w, i) {
    const m = fresh(w.x, w.y), s = i > 1 ? -w.side2 : (w.side2 = rnd() < 0.5 ? 1 : -1), c = cos(w.dir), n = sin(w.dir), x = w.x - n * s * 0.64, y = w.y + c * s * 0.64; if (ground.kerb(x, y) < 0.4 || ground.blocked(x, y)) return; w.top = m.top = min(w.top, 1.18); m.dry = m.style === 'text' ? 'walk' : m.style; m.way ||= w.way === 'brisk' ? 'easy' : 'calm'; if (w.dry === 'text' || w.dry === 'call') { w.dry = 'stroll'; outfit(w, true); } w.pal ||= m; if (s < 0 && w.style === 'umbrella' && m.luck > 0.3) m.luck = 0.9; /* two under one umbrella */ outfit(m, true);
    m.x = x; m.y = y; m.z = w.z; m.v = m.speed = 1.1; m.vo = m.vx = m.vy = m.age = m.stuck = m.push = m.tries = m.hit = m.over = m.mad = m.due = m.d = 0; m.gone = w.gone || (seen(x, y) ? 1 : 0) /* the first one stands behind a corner, the other already looks round it */; m.lead = w; m.slot = s * (0.58 + rnd() * 0.12); m.back = i > 1 ? 0.55 : rnd() * 0.2; m.halt = m.cross = m.leave = false; m.k = w.k; m.with = null; m.corner = null; m.heading = m.dir = w.dir; m.lat = w.lat; m.leg = w.leg; list.push(m);
  }

  // ---------------------------------------------------------------- who is near whom: everybody once per frame into cells of 3.4 m
  const HEAD = new Int16Array(4096), NEXT = new Int16Array(512), WHO = new Array(512).fill(null), CX = new Float32Array(512), CY = new Float32Array(512); let nw = 0;
  const cellOf = (x, y) => (Math.floor(x / 3.4) & 63) | ((Math.floor(y / 3.4) & 63) << 6), enter = (o) => { if (nw >= 512) return; const q = cellOf(o.x, o.y); WHO[nw] = o; CX[nw] = cos(o.heading); CY[nw] = sin(o.heading); NEXT[nw] = HEAD[q]; HEAD[q] = nw++; };

  /** Two who are out together talk by turns, on the way and at the kerb: whether it is the turn of the first. Close by their mouths have something to say. */
  const turnOf = (w, now) => { const n = Math.floor(now / 5.4 + w.luck * 9), mine = (n + (n >> 2)) & 1; if (w.d < 16 && w.said !== n) { w.said = n; const p = mine ? w : w.pal; if (!w.style.startsWith('call') && rnd() < 0.85) chat(p, Math.floor(rnd() * 97)); } return mine; };
  function step(w, dt, now) {
    const lead = w.lead && !w.lead.dead ? w.lead : null; if (w.lead && !lead) { w.lead = null; w.lat = clamp(ground.kerb(w.x, w.y), 0.8, 6); if (!hop(w, true)) roam(w, !!w.leg.open); } /* the way of the first is not his: it may lie in another square of the map */ const L = w.leg; let tx, ty, halt = false, dir = w.dir, want = w.top * w.pace, pose_ = null, wait = false; w.age += dt;
    if (lead) { // beside the first; in single file where it gets narrow
      const c = cos(lead.dir), s = sin(lead.dir); let sl = w.slot, bk = w.back; tx = lead.x - s * sl - c * bk; ty = lead.y + c * sl - s * bk; if (!lead.cross && (ground.kerb(tx, ty) < 0.45 || ground.blocked(tx, ty))) { bk = 0.85; tx = lead.x - c * bk; ty = lead.y - s * bk; } const gx = tx - w.x, gy = ty - w.y, gap = gx * c + gy * s, D = hypot(gx, gy); w.cross = lead.cross; w.k = lead.k;
      if (lead.speed < 0.2 && D < 0.4) { halt = true; dir = lead.halt ? lead.dir - Math.sign(sl) * 0.55 : lead.dir; pose_ = lead.move === 'talk' ? 'listen' : lead.move === 'listen' ? (lead.pal === w ? 'talk' : 'listen') : lead.move; } else { want = clamp(lead.speed + gap * 1.3, 0.25, lead.top * 1.4 * lead.pace); tx += c * 1.1; ty += s * 1.1; dir = atan2(ty - w.y, tx - w.x); }
    } else if (L.kind === 'street') {
      const g = G(w.k); if (!g || !g.edges[L.e]) return false; prep(g); const e = g.edges[L.e], sg = L.end ? -L.side : L.side, F = flank(e, sg); at(e, 0, L.end ? e.len - L.s : L.s); dir = L.end ? wrap(pose[2] + Math.PI) : pose[2]; const c = cos(dir), s = sin(dir), o = (F.h + w.lat) * L.side; tx = pose[0] + c * 2.2 - s * o; ty = pose[1] + s * 2.2 + c * o; L.s = clamp(L.s + max(0, (w.x - pose[0]) * c + (w.y - pose[1]) * s), 0, e.len); /* only ever on: round the outside of a bend it went to and fro */
      if (L.shop && L.s >= L.shop.s) { const v = L.shop; L.shop = null; w.leg = { kind: 'shop', x: v.x, y: v.y, face: v.face, t: 4 + rnd() * 9, back: L, late: 7 }; }
      else if (L.s >= L.stop || (w.edge && L.s > L.stop - 6)) { w.edge = false; if (L.to < 0) { const n = other(e, L.end), F2 = g.feet[n]; if (!hop(w)) { if (F2.length === 1 && w.age > 2) { along(w, g, F2[0], -L.side, 0.5); } else return false; } } else choose(w, g, other(e, L.end), L.to, L.from, null, now); }
      if (wells.length && ((beat + w.luck * 64) & 7) === 0 && !w.with && w.style !== 'run' && w.style !== 'push' && w.style !== 'leash') tempted(w);
    } else if (L.kind === 'stairs') {
      const f = L.f, P = L.P[L.i]; world(f, P[0], P[1], q); tx = q[0]; ty = q[1]; const u = local(f, w.x, w.y, g2)[0]; dir = atan2(ty - w.y, tx - w.x); if (u > f.first - 0.15 && u < L.ft + 0.2) want = min(want, (L.up ? UP : DOWN) * (0.9 + w.luck * 0.25)); else want = min(want, 1.15);
      if (hypot(tx - w.x, ty - w.y) < 0.32) { if (++L.i >= L.P.length) { if (!L.up) { w.hid = true; return false; } w.dir = dir; if (!hop(w, true)) roam(w, false); } }
    } else if (L.kind === 'cross') {
      const g = G(w.k); if (!g) return false; const nd = g.nodes[w.node]; dir = atan2(L.by - L.sy, L.bx - L.sx);
      if (!L.go) {
        tx = L.sx; ty = L.sy; const D = hypot(tx - w.x, ty - w.y); if (D < 0.6 || (D < 6 && (w.behind || L.hold || w.stuck > 0.6))) { halt = true; if (D > 0.6 && !L.hold) L.hold = true; wait = true; const need = hypot(L.bx - w.x, L.by - w.y) / 1.35, t = L.sig ? walkFor(L.group, phase(nd.x, nd.y, now)) : 99; if (t > 0 && (w.wait -= dt) <= 0 && t > need - 4 && !(w.behind && w.wait > -3) && (L.sig || free(w, dir))) { L.go = true; halt = false; } if (halt && w.pal && !w.pal.dead && w.pal.halt) { pose_ = turnOf(w, now) ? 'talk' : 'listen'; dir += 0.42 * Math.sign(w.pal.slot); } } else if (D > 0.9) dir = atan2(ty - w.y, tx - w.x);
      }
      if (L.go) { tx = L.bx; ty = L.by; const D = hypot(tx - w.x, ty - w.y); dir = atan2(ty - w.y, tx - w.x); if (L.sig) { const p = phase(nd.x, nd.y, now), left = crossing(L.group, p); want = left > 0 && left < D / 1.35 ? 2.3 : max(want, 1.35); } if (D < 0.9) { w.cross = false; choose(w, g, w.node, L.to, null, L.X, now); } }
    } else if (L.kind === 'shop') { // at a window
      tx = L.x; ty = L.y; const D = hypot(tx - w.x, ty - w.y); if (D < 0.35 || (L.late -= dt) < 0) { halt = true; dir = L.face; if (!w.pal) pose_ = w.luck < 0.16 ? 'folded' : w.luck > 0.9 ? 'akimbo' : null; if (!w.behind || L.t < 3) L.t -= dt; if (L.t < 0) { w.leg = L.back; dir = w.dir; } } else { dir = atan2(ty - w.y, tx - w.x); want = min(want, 0.5 + D); }
    } else {
      const D = hypot(L.x - w.x, L.y - w.y); tx = L.x; ty = L.y; if (L.pause > 0) { L.pause -= dt; halt = true; dir = L.face; pose_ = L.move; } else { dir = atan2(ty - w.y, tx - w.x); if (D < 1.3) { L.far -= 6; if (L.open && w.style !== 'run' && rnd() < 0.10) { L.pause = 4 + rnd() * 12; L.face = w.dir + (rnd() - 0.5) * 2.4; const r = rnd(); L.move = r < 0.26 ? 'read' : r < 0.48 ? 'photo' : r < 0.66 ? 'gaze' : 'stand'; } w.dir = dir; if (((L.far < 0 || ground.kerb(w.x, w.y) < 4) && rnd() < 0.35 && hop(w, true)) || onward(w, L)) L.lost = 0; else if (!hop(w, true)) { w.dir = wrap(w.dir + Math.PI); if (++L.lost > 3) return false; } } }
    }
    if (!lead) { w.cross = w.leg.kind === 'cross' && w.leg.go; if (w.over > 0) { w.over -= dt; w.cross = true; if (w.over < 0.2 && ground.kerb(w.x, w.y) < 0.5) w.over = 0.4; } } if (w.mad > 0) { w.mad -= dt; halt = true; dir = atan2(me.y - w.y, me.x - w.x); pose_ = 'scold'; } if (w.pal && !w.pal.dead && w.d < 16) turnOf(w, now); if (w.hasten > 0) { w.hasten -= dt; if (w.cross && !halt) want = max(want, 2.7); } /* a horn right beside him: a few quick steps */ w.dir = dir; w.halt = halt;
    // step aside for whoever comes the other way, do not run into somebody's back, and never stand in each other
    if (halt) want = 0; let v = want, side = 0, px = 0, py = 0, behind = false; const cs = cos(dir), sn = sin(dir), X = w.x, Y = w.y, ci = Math.floor(X / 3.4), cj = Math.floor(Y / 3.4);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let n = HEAD[((ci + a) & 63) | (((cj + b) & 63) << 6)]; n >= 0; n = NEXT[n]) {
      const o = WHO[n]; if (o === w) continue; const dx = o.x - X, dy = o.y - Y, d2 = dx * dx + dy * dy; if (d2 > 12 || abs(o.z - w.z) > 1) continue; const pal = o === lead || o.lead === w || (lead && o.lead === lead);
      const near = pal ? (o.kind ? 0.2 : 0.46) : BODY; if (d2 < near * near) { const d = sqrt(d2) || 0.01, f = ((near - d) / d) * (o.lat == null && o !== me ? 1 : 0.55); px -= dx * f; py -= dy * f; } if (pal) continue; const f = dx * cs + dy * sn; if (f < -0.35 || f > 3.4) continue; const l = -dx * sn + dy * cs, al = abs(l); if (o.halt && wait && f > 0.05 && f < 0.85 && al < 0.42) behind = true; if (al > (o === me ? 1 : 0.85)) continue; const k = 1 - max(0, f) / 3.4;
      if ((o.speed || 0) > 0.2 && CX[n] * cs + CY[n] * sn > 0.3 && f > 0.2) { if (al < 0.5 && f < 1.5) v = min(v, max(0, (f - 0.6) * 1.5)); side += (l >= 0 ? -1 : 1) * k * 0.35; } else { side += (l > 0.05 ? -1 : 1) * k * (o === me && me.speed > 2.4 ? 2.4 : 1.1); if (f < 0.8 && f > 0 && al < 0.4) v = min(v, 0.35); }
    }
    w.behind = behind; if (!halt) { const p = w.d < 45 ? ground.post(X, Y, cs, sn) : 0; if (p) side += clamp(p * 3.2, -1, 1); if (wells.length && L.kind !== 'stairs') { q[0] = X; q[1] = Y; side += past(q, cs, sn) * 1.2; } } else side = 0;
    const lim = me.speed > 2.4 && w.d < 4 ? 1.7 : 0.9; w.vo += (clamp(side, -lim, lim) - w.vo) * min(1, dt * 5); w.v += (v - w.v) * min(1, dt * (v < w.v ? 7 : 3.2)); const D = hypot(tx - X, ty - Y) || 1, slip = w.vo * min(1, w.v + 0.35), soft = min(1, dt * 9); { const k = 1 - Math.exp(-dt * 9), ux = ((tx - X) / D) * w.v - sn * slip, uy = ((ty - Y) / D) * w.v + cs * slip; w.ux += (ux - w.ux) * k; w.uy += (uy - w.uy) * k; } /* legs change the way within a step, not at once */ q[0] = X + w.ux * dt + px * soft; q[1] = Y + w.uy * dt + py * soft;
    if (w.hit > 0) { q[0] += w.hx * w.hit * dt; q[1] += w.hy * w.hit * dt; w.hit = max(0, w.hit - dt * 2.2); }
    const shaft = L.kind === 'stairs' && w.leg === L && (L.up || L.i > 0); if (shaft) { const f = L.f, h = f.half - 0.27, side = L.up ? L.i < 2 : L.i > 3; local(f, q[0], q[1], g2); if (!side) { const v = clamp(g2[1], -h, h); world(f, g2[0], v, q); } }
    else if (!w.cross) { const d = ground.kerb(q[0], q[1], g2); if (d < 0.45 && !(L.kind === 'roam' || lead ? ground.lane(q[0], q[1]) : false)) { const l = hypot(g2[0], g2[1]); if (l > 0.05) { const k = min(0.45 - d, 1.6 * dt + 0.02); q[0] += (g2[0] / l) * k; q[1] += (g2[1] / l) * k; if (L.kind === 'street' && !lead) { w.edge = true; if (g2[0] * cs + g2[1] * sn < -0.5 * l && L.s < L.stop - 6) drive(w, cs, sn); w.lat = clamp(w.lat + ((g2[1] * cs - g2[0] * sn) * L.side > 0 ? 1.4 : -1.4) * dt, 0.6, 9); } } } else w.edge = false; if (w.tin) wheels(w, dt); } else wheels(w, dt);
    if (wells.length && L.kind !== 'stairs') past(q, cs, sn); if (!shaft && ground.push(q, 0.24) && L.kind === 'street' && !lead) { if ((w.push += dt) > 0.6) { w.push = 0; const e = G(w.k)?.edges[L.e]; if (e) w.lat = 0.8 + rnd() * max(0.1, flank(e, L.end ? -L.side : L.side).w - 1.35); } }
    { const d = hypot(q[0] - X, q[1] - Y), top = (w.v + 3 + (w.hit || 0)) * dt + 0.05; if (d > top && w.age > 0.5) { q[0] = X + ((q[0] - X) * top) / d; q[1] = Y + ((q[1] - Y) * top) / d; } } // out of a railing or a wall in a quick step, not at once
    if (!shaft && ground.through(X, Y, q)) { q[0] = X; q[1] = Y; if (L.kind === 'street' && !lead) w.lat = max(0.8, w.lat - 0.5); } // no step leads through a wall
    if (L.kind === 'roam' && ground.sea(q[0], q[1], 0.3) && !ground.sea(X, Y, 0.3)) { q[0] = X; q[1] = Y; } else if (w.age < 1 && L.kind === 'roam' && ground.sea(X, Y, 0)) w.leave = true; // the bank ends here: he stops, and soon turns round; whoever came into being beside somebody, over the water, goes at once
    w.vx = (q[0] - X) / max(dt, 1e-3); w.vy = (q[1] - Y) / max(dt, 1e-3); w.x = q[0]; w.y = q[1]; const mv = hypot(w.vx, w.vy); { const top = w.v * 1.3 + 0.3 + (w.hit || 0); if (mv > top) { w.vx *= top / mv; w.vy *= top / mv; } } /* a shove aside is no speed to go on with */ w.speed += (min(mv, 4) - w.speed) * min(1, dt * 8); if (want > 0.5 && mv < 0.12) { w.stuck += dt; if (w.stuck > 5 && !lead && L.kind === 'roam') { w.stuck = 0; w.dir = wrap(w.dir + 2); onward(w, L); } if (w.stuck > 2.6 && L.kind === 'street' && !lead) { w.stuck = 1; if (w.tries++ % 2) w.dir = wrap(w.dir + Math.PI); if (w.tries > 4) w.leave = true; hop(w, true); } else if (w.stuck > 9) w.leave = true; } else w.stuck = max(0, w.stuck - dt * 2);
    const face = halt ? dir : mv > 0.15 ? (px || py ? dir : atan2(w.vy, w.vx)) : w.heading, dh = wrap(face - w.heading); w.heading = wrap(w.heading + clamp(dh * min(1, dt * 6), -3.6 * dt, 3.6 * dt)); w.z += (streets_(w) - w.z) * min(1, dt * 14); w.move = w.speed > 0.18 && !halt ? w.style : w.style === 'umbrella' ? 'shelter' : w.style === 'cup' ? 'cupstand' : w.style === 'shop' && pose_ !== 'talk' && pose_ !== 'scold' ? 'shopstand' : pose_ && pose_ !== w.style && (w.style !== 'call' || pose_ === 'scold') ? pose_ : w.style === 'text' ? 'read' : w.style === 'call' ? 'callstand' : w.style === 'pocket' || w.style === 'hurry' ? 'cold' : wait ? 'wait' : 'stand'; return true;
  }
  /** The sidewalk is cut by a drive into a yard: straight over it, if there is sidewalk again within a few metres. */
  function drive(w, c, s) { for (let d = 3; d < 16; d++) if (ground.kerb(w.x + c * d, w.y + s * d) > 0.5) { w.over = d / 1.1; return; } }
  /** Height of the sidewalk or the road; the ramps at the corners matter only close by. */
  const streets_ = (w) => { const L = w.leg; if (L?.kind === 'stairs' && (L.up || L.i)) { const u = local(L.f, w.x, w.y, g2)[0]; if (u > L.f.a) return TOP - depth(L.f, u); } const t = streets.levels?.top?.(w.x, w.y) || 0; if (t > 0.05 && t < w.z + 1.3) return t + 0.15; /* a street that crosses over another one */ if (w.d < 25) return streets.height(w.x, w.y); const d = ground.kerb(w.x, w.y); return d > 0.1 ? 0.15 : d < -0.1 ? 0 : 0.15 * (d + 0.1) * 5; };
  const onRoad = (w) => (w.leg?.kind !== 'stairs' && !(w.z < -1) && !(w.z > 2) && ground.kerb(w.x, w.y) < 0.2);
  /** Paved ground over which the cars drive all the same: islands, yards, plazas. Whoever has one coming at him counts as on the roadway. */
  const inWay = (w) => { const C = traffic?.cars; if (C) for (const c of C) { const V = c.v || 0; if (V < 0.8) continue; const dx = w.x - c.x, dy = w.y - c.y; if (dx > 34 || dx < -34 || dy > 34 || dy < -34 || abs((c.z || 0) - w.z) > 2) continue; const h = cos(c.h), k = sin(c.h), u = dx * h + dy * k; if (u > 0 && u < 9 + V * 2.6 && abs(-dx * k + dy * h) < c.w / 2 + 1) return true; } return false; };
  /** No car comes: where there is no signal one looks first. Cars of the traffic, buses, and those that somebody else drives. */
  /** A car or bus right beside him, one that stands across the sidewalk too: he goes round it, not only while he crosses. */
  const tin = (w) => { for (let j = 0; j < 2; j++) { const C = j ? traffic?.bodies : traffic?.cars; if (C) for (const c of C) { const dx = w.x - c.x, dy = w.y - c.y; if (dx > 14 || dx < -14 || dy > 14 || dy < -14 || abs((c.z || 0) - w.z) > 2) continue; const h = cos(c.h), k = sin(c.h), u = dx * h + dy * k, V = abs(c.v || 0); if (u > -c.len / 2 - 1.5 && u < c.len / 2 + 1.5 + V && abs(-dx * k + dy * h) < c.w / 2 + 1.5) return true; } } return false; };
  function free(w) { for (let j = 0; j < 2; j++) { const C = j ? traffic?.bodies : traffic?.cars; if (C) for (const c of C) { const V = abs(c.v || 0); if (V < 1) continue; const dx = w.x - c.x, dy = w.y - c.y, k = c.v < 0 ? -1 : 1, h = cos(c.h) * k, n = sin(c.h) * k, f = dx * h + dy * n; if (f > 0 && f < 6 + V * 3.2 && abs(-dx * n + dy * h) < 14) return false; } } return true; }
  /** On the roadway: nobody walks into the side of a car that stands on the crosswalk, or in front of one that cannot stop. q is changed. */
  function wheels(w, dt) { for (let j = 0; j < 2; j++) { const C = j ? traffic?.bodies : traffic?.cars; if (C) for (const c of C) { const R = c.len > 9 ? 14 : 9, dx = q[0] - c.x, dy = q[1] - c.y; if (dx > R || dx < -R || dy > R || dy < -R || abs((c.z || 0) - w.z) > 2) continue; const h = cos(c.h), k = sin(c.h), u = dx * h + dy * k, v = -dx * k + dy * h, a = c.len / 2 + 0.34, b = c.w / 2 + 0.34, V = c.v || 0; if (abs(v) >= b || u < -a) continue; if (u < a) { let U = u, S = v; if (a - abs(u) < b - abs(v)) U = Math.sign(u) * a; else { S = Math.sign(v || 1) * b; if (V < 0.3) U += (u < 0 ? -1.1 : 1.1) * dt; } /* round the end of a car that stands in the way */ q[0] = c.x + U * h - S * k; q[1] = c.y + U * k + S * h; } else if (V > 2 && u < a + V * 0.7) { q[0] = w.x; q[1] = w.y; w.v = 0; } } } }

  /** Pushed into a house by the crowd? */
  const inside = (w) => { for (let k = 0; k < 9; k++) if (!ground.blocked(w.x + ((k % 3) - 1) * 1.3, w.y + (Math.floor(k / 3) - 1) * 1.3)) return false; return true; };
  const api = {
    list, at, pose, flank, sky, density: 1, crossing: [], still: [] /* people who stay where they are: scenes.js */, more: [] /* src/walk/play/folk */, ground, clock: null /* set an hour here to see the street at that time */, total,
    /** How much of the usual crowd is out at this hour, 0 .. 1; near the busy places of the night it stays up. */
    hours() { const h = api.clock ?? hourOf(api.night), v = share(h); return max(0.12, api.late ? v + (max(v, 0.62) - v) * api.late : v); },
    update(ctx) {
      const dt = min(0.1, ctx.dt), now = ctx.now / 1000, E = ctx.env || env || {}, W = ctx.weather || E; sky.rain = W.rain || 0; sky.snow = W.snow || 0; sky.T = W.temp; stage.fresh = true; stage.walkers = list; api.night = E.night; if (streets.near < 1) return; if (lx < 1e8) { // put down somewhere else, or on arriving moved a little and turned to what there is to see: the crowd is laid out anew for that view
        const d = hypot(me.x - lx, me.y - ly); if (d > 60 || (now - born < 20 && (d > 1.8 || (abs(wrap(me.yaw - last)) > 0.7 && me.yaw === me.heading && !(me.speed > 0.1))))) api.reset(); } else born = now; lx = me.x; ly = me.y; beat++; const slow = clamp(dt * 60, 1, 6); /* few pictures a second: more is done for each */ looks = 1 - Math.round(slow);
      if (nc && !first) for (let i = 0; i < 3; i++) look(cand[(beat * 3 + i) % nc]); if (first || now >= due) { due = now + 0.66; if (!first || beat % 6 === 0 || !nc || ground.version !== seenV) { seenV = ground.version; survey(E); } const k = heat(me.x, me.y); api.late = k[1] * min(1, k[0] * 1.4) * nightly(api.clock ?? hourOf(E.night)); } const n = total.want;
      { const v = first ? 0 : clamp(wrap(me.yaw - last) / max(dt, 0.004), -6, 6); last = me.yaw; spin += (v - spin) * min(1, dt * 8); aim = me.yaw + clamp(spin * 0.7, -1.7, 1.7); const turning = abs(spin) > 0.35; // whoever is far behind you makes room for somebody ahead
        if (turning || first || beat % 5 === 0) { total.front = total.side = total.back = total.far = 0; let old = null, od = 0, off = null, fd = HIDE + 4; for (const w of list) { const z = zone(w.x, w.y); if (z === 0) { total.front++; if (w.d > HIDE && !w.leave) { total.far++; const g = w.d * ((w.x - me.x) * cos(w.dir) + (w.y - me.y) * sin(w.dir) > 0 ? 1 : 0); if (g > fd && !w.lead) { fd = g; off = w; } } } else if (z === 1) total.side++; else total.back++; if (z && !w.lead && !w.leave && w.d > od && w.d > 14 && !inCone(w.x, w.y, 1.15) && (z === 2 ? total.back > n * 0.21 + 1 || w.d > 40 : total.side > n * 0.35 + 1)) { od = w.d; old = w; } } if (off && !first && total.far > n * crowded() + n * 0.01) off.leave = true; /* who walks off into the distance makes room for somebody who comes in close by */ if (old && !first) { old.leave = true; if (turning) { let k = 5; for (const w of list) if (k && !w.leave && !w.lead && w.d > 14 && zone(w.x, w.y) === 2 && !inCone(w.x, w.y, 1.15) && total.back - 6 + k > n * 0.21) { w.leave = true; k--; } } } else if (list.length > n * 1.15 + 4) for (const w of list) if (w.d > HIDE && !w.lead) { w.leave = true; break; } }
        const till = first ? performance.now() + 7 : 0, had = list.length; for (let k = first ? 900 : (turning ? 40 : 12) * slow, all = list.length + (turning ? 7 : 3) * slow; k > 0 && list.length < n && (first ? (k & 15) || performance.now() < till : list.length < all); k--) spawn(); if (first && nc) { idle = list.length > had || streets.loading ? 0 : idle + 1; if (list.length >= n * 0.92 || beat > 240 || idle > 20) first = false; } }
      if (flights.length) { if (beat % 40 === 1) around(); if (!first) rising(dt); }
      nw = 0; HEAD.fill(-1); for (const w of list) { enter(w); if (w.with) enter(w.with); } for (const p of api.still) enter(p); if (abs(me.z) < 3) enter(me); for (let i = nw; i < 512 && WHO[i]; i++) WHO[i] = null;
      for (const p of api.more) if (!p.dead) enter(p); // the doorman, the preacher: folk who belong to the game are walked around too
      let m = 0; for (let i = 0; i < list.length; i++) {
        if (list[i].folk) { list[i].d = hypot(list[i].x - me.x, list[i].y - me.y); list[m++] = list[i]; continue; } // somebody else tells him what to do for now (src/walk/play/folk)
        const w = list[i]; w.d = hypot(w.x - me.x, w.y - me.y); if ((w.asked = (w.asked ?? w.luck) - ctx.dt) < 0) { w.asked = 0.9; outfit(w); } /* by the clock: counted in pictures, a slow phone kept its umbrellas open for half a minute after the rain */ w.open = w.style === 'umbrella' && w.z > -0.6 ? min(1, w.open + dt * 2) : max(0, w.open - dt * 1.6); /* no open umbrella down the stairs */ w.due += dt; const every = w.d < 24 || w.hit ? 1 : min(w.d < 48 ? 2 : 4, max(1, Math.floor(0.25 / max(dt, 1e-3)))); let ok = true; if (w.due > every * dt - 1e-4) { /* counted for each of them: by the place in the list somebody could miss his turn again and again */ w.x -= w.ex; w.y -= w.ey; w.ex = w.ey = 0; ok = step(w, min(0.25, w.due), now); w.due = 0; } else { w.x += w.vx * dt; w.y += w.vy * dt; w.ex += w.vx * dt; w.ey += w.vy * dt; } // whoever is far away thinks less often: between two steps he glides on, and the next step starts from where the last one ended, or he would go nearly twice as fast
        if (!ok || w.d > FAR * 1.3 || ((beat + i) % 97 === 0 && w.leg?.kind !== 'stairs' && inside(w))) w.leave = true; if (w.leave && (w.gone >= 1 || w.hid || !seen(w.x, w.y))) { w.dead = true; continue; } list[m++] = w;
      } list.length = m; // everybody the drivers have to know: who crosses, who was pushed off the kerb or strays onto the roadway, officers and medics on foot, who stands there with a sign. The kerb is asked now and then only
      let c = 0; for (let i = 0; i < list.length; i++) { const w = list[i]; if (w.folk ? (beat + i) % 6 === 0 : (beat + i) % 16 === 0 || w.hit > 0) { w.road = onRoad(w) || inWay(w); w.tin = tin(w); } if (w.cross || w.road) api.crossing[c++] = w; } for (let i = 0; i < api.more.length; i++) { const p = api.more[i]; if ((beat + i) % 6 === 0 || p.road === undefined) p.road = onRoad(p); if (p.road && !p.dead) api.crossing[c++] = p; } for (let i = 0; i < api.still.length; i++) { const p = api.still[i]; if ((beat + i) % 64 === 0 || p.road === undefined) p.road = onRoad(p); if (p.road) api.crossing[c++] = p; } api.crossing.length = c;
    },
    reset() { for (const w of list) w.dead = true; list.length = wells.length = 0; first = true; beat = 0; nc = 0; due = 0; idle = 0; total.sum = total.want = total.front = total.side = total.back = 0; total.reach = FAR; lx = 1e9; opened = 0; },
  };
  return api;
}
