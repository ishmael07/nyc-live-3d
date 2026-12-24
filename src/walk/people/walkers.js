// Pedestrians: they follow the sidewalks, turn corners, wait for the walk signal, cross, and step around each other and you.
import { ped, phase } from '../signals.js';
const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function createWalkers({ streets, me, make, traffic, low, env }) {
  const N = low ? 26 : 84, FAR = low ? 62 : 95, list = [], pose = [0, 0, 0], q = [0, 0], g2 = [0, 0]; let first = true, slow = 0;
  const rnd = Math.random, G = (k) => streets.tiles.get(k);
  function at(e, o, s, out = pose) { const n = e.s.length; s = clamp(s, 0, e.len); let k = 1; while (k < n - 1 && e.s[k] < s) k++; const f = (s - e.s[k - 1]) / (e.s[k] - e.s[k - 1] || 1), ax = e.pts[k * 2 - 2], ay = e.pts[k * 2 - 1], bx = e.pts[k * 2], by = e.pts[k * 2 + 1], l = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / l, uy = (by - ay) / l; out[0] = ax + (bx - ax) * f - uy * o; out[1] = ay + (by - ay) * f + ux * o; out[2] = Math.atan2(uy, ux); return out; }
  // the streets that meet at each junction, by angle; a corner lies between two neighbours
  function prep(g) {
    if (g.feet) return g; g.feet = g.nodes.map(() => []); g.edges.forEach((e, i) => { if (!e.s) { const n = e.pts.length / 2, s = new Float32Array(n); for (let k = 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(e.pts[k * 2] - e.pts[k * 2 - 2], e.pts[k * 2 + 1] - e.pts[k * 2 - 1]); e.s = s; e.len = s[n - 1]; } if (e.rank > 4 || e.len < 1) return; for (const [n, end] of [[e.a, 0], [e.b, 1]]) { const p = at(e, 0, end ? e.len - 4 : 4), nd = g.nodes[n]; g.feet[n].push({ i, end, a: Math.atan2(p[1] - nd.y, p[0] - nd.x) }); } });
    for (const f of g.feet) f.sort((a, b) => a.a - b.a); g.long = g.edges.map((e, i) => i).filter((i) => g.edges[i].rank <= 4 && g.edges[i].len > 18); return g;
  }
  // half the width of the roadway, measured on the ground
  function half(e) { if (e.hw) return e.hw; let sum = 0, n = 0; for (const s of [-1, 1]) for (const f of [0.35, 0.5, 0.65]) { for (let o = 1.5; o < 17; o += 0.4) { const p = at(e, s * o, e.len * f); if (streets.get && !streets.get(p[0], p[1])) break; if (streets.kerb(p[0], p[1]) > 0.05) { sum += o; n++; break; } } } if (!n) return 5.5; return (e.hw = sum / n); }
  const other = (e, end) => (end ? e.a : e.b), mod = (i, n) => ((i % n) + n) % n;
  /** The place on the sidewalk at corner c of junction n: left of street c (looking away from the junction), right of street c + 1. */
  function corner(g, n, c) {
    const F = g.feet[n], nd = g.nodes[n], key = c; nd.cor ||= {}; if (nd.cor[key]) return nd.cor[key]; const A = F[c], B = F[mod(c + 1, F.length)], ha = half(g.edges[A.i]) + 1.7, hb = half(g.edges[B.i]) + 1.7; let x, y; const da = [Math.cos(A.a), Math.sin(A.a)], db = [Math.cos(B.a), Math.sin(B.a)], cr = da[0] * db[1] - da[1] * db[0];
    if (F.length > 1 && Math.abs(cr) > 0.35) { const px = nd.x - da[1] * ha, py = nd.y + da[0] * ha, qx = nd.x + db[1] * hb, qy = nd.y - db[0] * hb, t = ((qx - px) * db[1] - (qy - py) * db[0]) / cr; x = px + da[0] * t; y = py + da[1] * t; } else { x = nd.x - da[1] * ha; y = nd.y + da[0] * ha; }
    for (let k = 0; k < 8; k++) { const d = streets.kerb(x, y, g2); if (d > 0.9) break; const l = Math.hypot(g2[0], g2[1]); if (l < 0.05) break; x += (g2[0] / l) * (1.1 - d); y += (g2[1] / l) * (1.1 - d); } return (nd.cor[key] = { x, y });
  }
  /** Walk along street i away from junction end `end`, on its left (side 1) or right (-1) as seen from there. */
  function along(w, g, f, side, s0) { const e = g.edges[f.i]; w.leg = { kind: 'street', e: f.i, end: f.end, side, s: s0 ?? Math.min(e.len * 0.45, half(e) + 3) }; w.lat = 0.9 + rnd() * (e.rank <= 3 ? 2.4 : 1.5); w.wait = 0; }
  function choose(w, g, n, c, from, crossed) { // standing at a corner: which way now?
    const F = g.feet[n], L = F.length, A = c, B = mod(c + 1, L), opts = []; w.node = n; w.corner = c;
    if (A !== from) opts.push([crossed === A ? 0.35 : crossed != null ? 6 : 1.3, () => along(w, g, F[A], 1)]); if (B !== from && B !== A) opts.push([crossed === B ? 0.35 : crossed != null ? 6 : 1.3, () => along(w, g, F[B], -1)]);
    if (L > 1 && crossed == null) for (const [X, to] of [[A, mod(c - 1, L)], [B, B]]) if (!(X === from && L === 2)) opts.push([X === from ? 0.5 : L === 2 ? 0.1 : 4.5, () => { const a = corner(g, n, c), b = corner(g, n, to), e = g.edges[F[X].i], j = (rnd() - 0.5) * 2, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; if (l > 34) return along(w, g, F[from ?? A], from === B ? -1 : 1); w.leg = { kind: 'cross', x: w.x, y: w.y, bx: b.x - (dy / l) * j, by: b.y + (dx / l) * j, X, to, group: F[X].end ? e.gb : e.ga, sig: g.nodes[n].signal, go: false, sx: a.x - (dy / l) * j, sy: a.y + (dx / l) * j }; w.wait = rnd() * 0.6; }]);
    if (!opts.length) { const f = F[from ?? 0]; return along(w, g, f, w.leg?.side ? -w.leg.side : 1); } let r = rnd() * opts.reduce((s, o) => s + o[0], 0); for (const o of opts) if ((r -= o[0]) <= 0) return o[1](); opts[0][1]();
  }
  function hop(w) { // carry on in the neighbouring square of the map
    for (const [k, g] of streets.tiles) { if (!g || k === w.k) continue; prep(g); let best = null, bd = 13; for (const i of g.long) { const e = g.edges[i]; for (let j = 0; j + 3 < e.pts.length; j += 2) { const ax = e.pts[j], ay = e.pts[j + 1], dx = e.pts[j + 2] - ax, dy = e.pts[j + 3] - ay, l2 = dx * dx + dy * dy || 1, t = ((w.x - ax) * dx + (w.y - ay) * dy) / l2; if (t < -0.05 || t > 1.05) continue; const D = Math.hypot(w.x - ax - dx * t, w.y - ay - dy * t), a = wrap(Math.atan2(dy, dx) - w.dir), fwd = Math.abs(a) < 0.6; if ((!fwd && Math.abs(a) < 2.5) || D > bd) continue; const s = e.s[j / 2] + clamp(t, 0, 1) * Math.sqrt(l2), left = fwd ? e.len - s : s; if (left < 5) continue; bd = D; const o = ((w.y - ay) * dx - (w.x - ax) * dy) / Math.sqrt(l2); best = [i, fwd ? 0 : 1, fwd ? s : e.len - s, Math.sign(o || 1) * (fwd ? 1 : -1), Math.abs(o)]; } } if (best) { w.k = k; const e = g.edges[best[0]], lat = clamp(best[4] - half(e), 0.7, 4); along(w, g, { i: best[0], end: best[1] }, best[3], best[2]); w.lat = lat; return true; } } return false;
  }
  function spawn(px, py) {
    const keys = [...streets.tiles.keys()].filter((k) => G(k)); if (!keys.length) return null; for (let t = 0; t < 16; t++) { const k = keys[Math.floor(rnd() * keys.length)], g = prep(G(k)); if (!g.long.length) continue; const i = g.long[Math.floor(rnd() * g.long.length)], e = g.edges[i]; if (e.rank > 3 && rnd() < 0.55) continue; const s = 5 + rnd() * (e.len - 10), side = rnd() < 0.5 ? 1 : -1, end = rnd() < 0.5 ? 1 : 0, p0 = at(e, 0, s), D0 = Math.hypot(p0[0] - px, p0[1] - py); if (D0 > FAR * 1.1 || (first ? D0 < 5 : D0 < FAR * 0.55)) continue; const h = half(e), lat = 0.9 + rnd() * 2, p = at(e, (end ? -side : side) * (h + lat), end ? e.len - s : s); const x = p[0], y = p[1]; if (streets.kerb(x, y) < 0.3 || streets.blocked(x, y)) continue; if (!first && seen(x, y)) continue; const w = make(); Object.assign(w, { k, x, y, z: streets.height(x, y), top: (w.style === 'text' ? 1.0 : 1.18) + rnd() * 0.42, v: 1.2, off: 0, vo: 0, dodge: 0, age: 0, stuck: 0 }); along(w, g, { i, end }, side, s); w.lat = lat; w.heading = w.dir = wrap(p[2] + (end ? Math.PI : 0)); if (rnd() < 0.03) { w.style = 'run'; w.top = 2.9; } return w; } return null;
  }
  const seen = (x, y) => { const a = wrap(Math.atan2(y - me.y, x - me.x) - me.yaw); return Math.abs(a) < 0.75 && Math.hypot(x - me.x, y - me.y) < FAR * 0.8; };
  const hours = () => { const h = new Date(Date.now()).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }) % 24; return h < 1 ? 0.45 : h < 5 ? 0.16 : h < 7 ? 0.4 : h < 22 ? 1 : 0.65; };
  function step(w, dt, now) {
    const g = G(w.k); if (!g) return false; prep(g); const L = w.leg; let tx, ty, halt = false, dir; w.age += dt;
    if (L.kind === 'street') {
      const e = g.edges[L.e], h = half(e), sg = L.end ? -L.side : L.side, stop = e.len - (() => { const F = g.feet[other(e, L.end)]; return F.length > 1 ? Math.min(e.len * 0.45, 5.5) : 0.8; })(), s1 = Math.min(e.len, L.s + 2.2), o = h + w.lat, p = at(e, sg * o, L.end ? e.len - s1 : s1); tx = p[0]; ty = p[1]; dir = wrap(p[2] + (L.end ? Math.PI : 0)); const c = at(e, 0, L.end ? e.len - L.s : L.s), cs = Math.cos(dir), sn = Math.sin(dir); L.s = clamp(L.s + ((w.x - c[0]) * cs + (w.y - c[1]) * sn), 0, e.len);
      if (L.s >= stop) { const n = other(e, L.end), F = g.feet[n]; if (F.length < 2) { if (!hop(w)) { if (F.length === 1 && w.age > 2) { along(w, g, F[0], -L.side, 0.5); w.leg.side = L.side > 0 ? -1 : 1; } else return false; } } else { const from = F.findIndex((f) => f.i === L.e && f.end === (L.end ? 0 : 1)), left = L.side < 0; /* our right hand going out is the left hand coming in */ if (from < 0) return false; choose(w, g, n, left ? from : mod(from - 1, F.length), from, null); } }
    } else {
      if (!L.go) { tx = L.sx; ty = L.sy; if (Math.hypot(tx - w.x, ty - w.y) < 0.7) { const node = g.nodes[w.node], st = L.sig ? ped(L.group, phase(node.x, node.y, now)) : [0, 99], need = Math.hypot(L.bx - w.x, L.by - w.y) / w.top; w.wait -= dt; const clearRoad = L.sig || !traffic?.near?.length || !(traffic.cars || []).some((c) => { const dx = w.x - c.x, dy = w.y - c.y, f = dx * Math.cos(c.h) + dy * Math.sin(c.h); return f > 0 && f < 6 + c.v * 3.2 && Math.abs(-dx * Math.sin(c.h) + dy * Math.cos(c.h)) < 14 && c.v > 1; }); if (st[0] === 0 && st[1] + 13 > need && w.wait <= 0 && clearRoad) L.go = true; else halt = true; } dir = Math.atan2(L.by - L.sy, L.bx - L.sx); if (!halt) dir = Math.atan2(ty - w.y, tx - w.x); }
      if (L.go) { tx = L.bx; ty = L.by; dir = Math.atan2(ty - w.y, tx - w.x); if (Math.hypot(tx - w.x, ty - w.y) < 0.9) { const X = L.X; choose(w, g, w.node, L.to, null, X); } }
    }
    w.cross = L.kind === 'cross' && L.go; w.dir = dir;
    // step aside for whoever comes the other way, and do not run into somebody's back
    const want = halt ? 0 : w.cross && L.sig ? Math.max(w.top, 1.35) : w.top; let v = want, side = 0; const cs = Math.cos(dir), sn = Math.sin(dir);
    const meet = (x, y, hx, r) => { const dx = x - w.x, dy = y - w.y, f = dx * cs + dy * sn, l = -dx * sn + dy * cs; if (f < -0.35 || f > 3.4 || Math.abs(l) > 0.85 + r) return; const near = 1 - Math.max(0, f) / 3.4; if (hx > 0.3 && f > 0.2) { if (Math.abs(l) < 0.5 && f < 1.5) v = Math.min(v, Math.max(0, (f - 0.6) * 1.5)); side += (l >= 0 ? -1 : 1) * near * 0.35; } else { side += (l > 0.05 ? -1 : 1) * near * 1.1; if (f < 0.8 && f > 0 && Math.abs(l) < 0.4) v = Math.min(v, 0.35); } };
    for (const o of w.close) if (o !== w) meet(o.x, o.y, Math.cos(wrap(o.heading - dir)) * (o.speed > 0.2 ? 1 : 0), 0); if (Math.abs(me.z - w.z) < 1.2) meet(me.x, me.y, Math.cos(wrap(me.heading - dir)) * (me.speed > 0.4 ? 1 : 0), 0.15);
    if (halt) side = 0; w.vo += (clamp(side, -0.9, 0.9) - w.vo) * Math.min(1, dt * 5); w.v += (v - w.v) * Math.min(1, dt * (v < w.v ? 7 : 3.2));
    const D = Math.hypot(tx - w.x, ty - w.y) || 1, ux = (tx - w.x) / D, uy = (ty - w.y) / D; const ox = w.x, oy = w.y; q[0] = w.x + (ux * w.v - sn * w.vo * Math.min(1, w.v + 0.35)) * dt; q[1] = w.y + (uy * w.v + cs * w.vo * Math.min(1, w.v + 0.35)) * dt;
    if (!w.cross) { const d = streets.kerb(q[0], q[1], g2); if (d < 0.45) { const l = Math.hypot(g2[0], g2[1]); if (l > 0.05) { const k = Math.min(0.45 - d, 1.6 * dt); q[0] += (g2[0] / l) * k; q[1] += (g2[1] / l) * k; } } }
    if ((w.tick = (w.tick || 0) + 1) % (w.d < 25 ? 2 : 5) === 0) { const hit = streets.collide(q, 0.24, w.d < 12 && w.cross ? traffic?.near : null); if (hit && L.kind === 'street') { w.push = (w.push || 0) + 1; if (w.push > 14) { w.push = 0; w.lat = 0.7 + rnd() * 2; } } }
    w.x = q[0]; w.y = q[1]; const mv = Math.hypot(w.x - ox, w.y - oy) / Math.max(dt, 1e-3); w.speed += (Math.min(mv, 4) - w.speed) * Math.min(1, dt * 8); if (want > 0.5 && mv < 0.12) { w.stuck += dt; if (w.stuck > 9 && !seen(w.x, w.y)) return false; } else w.stuck = Math.max(0, w.stuck - dt * 2);
    const face = halt ? dir : mv > 0.15 ? Math.atan2(w.y - oy, w.x - ox) : w.heading, dh = wrap(face - w.heading); w.heading = wrap(w.heading + clamp(dh * Math.min(1, dt * 6), -3.6 * dt, 3.6 * dt)); w.z += (streets.height(w.x, w.y) - w.z) * Math.min(1, dt * 14); w.move = w.speed > 0.18 ? w.style : w.style === 'text' ? 'read' : w.style === 'pocket' ? 'cold' : 'stand'; return true;
  }
  const api = {
    list, density: 1, crossing: [], still: [] /* people who stay where they are: scenes.js */, hours,
    update(ctx) {
      const dt = Math.min(0.1, ctx.dt), now = ctx.now / 1000, n = Math.round(N * api.density * hours() * (ctx.env?.wet > 0.4 ? 0.6 : 1)); if (streets.near < 1) return; let k = 0; while (list.length < n && k++ < (first ? 40 : 1)) { const w = spawn(me.x, me.y); if (w) list.push(w); } if (list.length > n * 0.6) first = false; void slow;
      for (const w of list) { w.d = Math.hypot(w.x - me.x, w.y - me.y); w.close = []; } for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (Math.abs(a.x - b.x) < 3.6 && Math.abs(a.y - b.y) < 3.6) { a.close.push(b); b.close.push(a); } } for (const p of api.still) for (const w of list) if (Math.abs(p.x - w.x) < 3.6 && Math.abs(p.y - w.y) < 3.6) w.close.push(p);
      for (let i = list.length - 1; i >= 0; i--) { const w = list[i]; if (w.d > FAR * 1.35 || !step(w, dt, now) || (list.length > n + 3 && w.d > 40 && !seen(w.x, w.y))) list.splice(i, 1); } api.crossing.length = 0; for (const w of list) if (w.cross) api.crossing.push(w);
    },
    reset() { list.length = 0; first = true; },
  };
  return api;
}
