// Builds the underground piece of a line around the viewer: tunnels, platforms, tiled walls, roof beams, columns, signs, furniture, riders.
import { Mesh3, mat, tex, surfaces, uni } from './under.js';
import { drawWall, columnColor } from './walls.js';
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif', TOP = 4.7, LAMP = 44.02, P0 = 1.06, E = 1.62;
const rgb = (hex) => { if (hex[0] === 'r') return hex.match(/\d+/g).map((v) => Math.pow(v / 255, 2.2)); const n = parseInt(hex.replace('#', ''), 16), f = (v) => Math.pow(v / 255, 2.2); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
const seed = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const COAT = ['#1d2230', '#2b2b2e', '#4a3b32', '#6b2a2a', '#22402f', '#7d7a72', '#28406b', '#b7a78c', '#101114', '#8a4a2a', '#5a5f68', '#c9c4b8'].map(rgb), LEG = ['#1a1c22', '#23304a', '#2e2a28', '#4b4a48', '#0f1012'].map(rgb), SKIN = ['#f0c8a8', '#d9a27c', '#b07850', '#7f5236', '#5b3a28', '#e6b894'].map(rgb), HAIR = ['#15110e', '#2c1d14', '#5a3b22', '#a07b45', '#77736e', '#0d0d0f'].map(rgb);

export function createStations(net, looks, plats, routes, arrivals) {
  const S = surfaces(), cache = new Map(), dark = [0.02, 0.02, 0.022], black = rgb('#1b1c1e');
  const exit = mat(tex(512, 128, (g, w, h) => { g.fillStyle = '#c4161c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 10, w, 4); g.font = `700 72px ${FONT}`; g.textBaseline = 'middle'; g.fillText('Exit', 34, 72); g.lineWidth = 11; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(410, 104); g.lineTo(410, 40); g.moveTo(382, 66); g.lineTo(410, 38); g.lineTo(438, 66); g.stroke(); }), { gloss: 0.3 });
  const lookOf = (id) => { const l = looks[id], p = plats[id]; if (!l) return l; return p?.w && l.guess ? { ...l, b: p.w[0], e: p.w[1], l: p.w[2], t: p.w[3] } : l; };
  const stripes = tex(256, 64, (g, w, h) => { g.fillStyle = '#e8b81a'; g.fillRect(0, 0, w, h); g.fillStyle = '#16171a'; for (let i = -1; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, h); g.lineTo(i * 64 + 32, h); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 32, 0); g.fill(); } }), warn = mat(stripes, { gloss: 0.2 });
  function look(id) {
    if (cache.has(id)) return cache.get(id);
    const s = net.stops[id], lk = lookOf(id), p = plats[id] || {}, name = s.n.replace(/-/g, '–'), wall = tex(2048, 640, (g, w, h) => drawWall(g, w, h, lk, s.n, net.route(s.r[0]).c));
    const sign = tex(1024, 160, (g, w, h) => { // hanging sign, 4 m x .62 m
      g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 14, w, 5); const rs = (routes[id]?.[0] || s.r.filter((r) => !/X$/.test(r))).slice(0, 6); let x = 62;
      for (const r of rs) { const q = net.route(r); g.fillStyle = q.c; g.beginPath(); g.arc(x, 92, 44, 0, 7); g.fill(); g.fillStyle = q.t; g.font = `700 58px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.n === 'SIR' ? 'S' : q.n, x, 96); x += 98; }
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `700 66px ${FONT}`; g.fillText(name, x - 24, 95, w - x); });
    const plate = tex(256, 128, (g, w, h) => { g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 10, w, 3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 40px ${FONT}`; const q = name.split('–'); q.length > 1 ? (g.fillText(q[0], w / 2, 48, w - 16), g.fillText(q.slice(1).join('–'), w / 2, 92, w - 16)) : g.fillText(name, w / 2, 70, w - 16); });
    const clocks = {}; for (const d of 'NS') { const c = document.createElement('canvas'); c.width = 768; c.height = 192; const m = mat(tex(768, 192, () => 0, 4), { glow: 1.15 }); clocks[d] = { m, g: m.uniforms.map.value.image.getContext('2d'), k: '' }; }
    const tiled = p.ct === 1, r = { k: lk?.k, wall: mat(wall, { gloss: lk?.k === 'late' ? 0.35 : 0.75, bump: 0 }), sign: mat(sign, { gloss: 0.3 }), plate: mat(plate, { gloss: 0.3 }), clocks, none: p.ct === 2 || (lk?.k === 'new' && !p.c), tiled, col: rgb(p.c || (tiled ? '#e8e4d8' : columnColor(lk))) }; cache.set(id, r); return r;
  }
  // the same surfaces in daylight
  const outdoor = new Map(), D = (m) => { if (!outdoor.has(m)) { const q = m.clone(); q.uniforms = { ...m.uniforms, uOpen: { value: 1 } }; outdoor.set(m, q); } return outdoor.get(m); };
  function drawClock(id, d, now) {
    const q = look(id).clocks[d], a = arrivals(id, d, now), k = a.map((x) => x.r + x.m).join() || '-'; if (k === q.k) return; q.k = k; const g = q.g; g.fillStyle = '#05070a'; g.fillRect(0, 0, 768, 192); g.textBaseline = 'middle';
    a.slice(0, 2).forEach((x, i) => { const y = 50 + i * 92, c = net.route(x.r); g.fillStyle = '#f3f4f2'; g.font = `600 50px ${FONT}`; g.textAlign = 'left'; g.fillText(`${i + 1}.`, 20, y); g.fillStyle = c.c; g.beginPath(); g.arc(112, y, 37, 0, 7); g.fill(); g.fillStyle = c.t; g.textAlign = 'center'; g.font = `700 50px ${FONT}`; g.fillText(c.n, 112, y + 3); g.fillStyle = '#f3f4f2'; g.textAlign = 'left'; g.font = `600 46px ${FONT}`; g.fillText(x.to, 168, y + 2, 410); g.textAlign = 'right'; g.fillStyle = x.m < 1 ? '#ffb43a' : '#f3f4f2'; g.fillText(x.m < 1 ? 'Now' : `${x.m} min`, 750, y + 2); });
    if (!a.length) { g.fillStyle = '#f3f4f2'; g.font = `600 44px ${FONT}`; g.textAlign = 'center'; g.fillText('No trains expected', 384, 96); } q.m.uniforms.map.value.needsUpdate = true;
  }
  function rider(M, f, l, a, rnd, F = S.flat) {
    const k = 0.93 + rnd() * 0.13, c = COAT[(rnd() * COAT.length) | 0], g = LEG[(rnd() * LEG.length) | 0], sk = SKIN[(rnd() * SKIN.length) | 0], h = HAIR[(rnd() * HAIR.length) | 0], z = P0, turn = rnd() < 0.5, dx = turn ? 0 : 0.1, da = turn ? 0.1 : 0;
    for (const o of [-1, 1]) { M.round(F, f, l + o * dx, a + o * da, [[z + 0.06, 0.055], [z + 0.45 * k, 0.07], [z + 0.86 * k, 0.09]], g, 6); M.box(F, f, l + o * dx, a + o * da + 0.04, z, z + 0.08, 0.1, 0.26, rgb('#15161a')); M.round(F, f, l + o * dx * 2.05, a + o * da * 2.05, [[z + 0.78 * k, 0.04], [z + 1.12 * k, 0.05], [z + 1.42 * k, 0.062]], c, 6); }
    M.round(F, f, l, a, [[z + 0.72 * k, 0.17], [z + 0.95 * k, 0.17], [z + 1.3 * k, 0.19], [z + 1.44 * k, 0.17], [z + 1.5 * k, 0.07]], c, 8, 0.85); M.round(F, f, l, a, [[z + 1.47 * k, 0.05], [z + 1.55 * k, 0.05]], sk, 6);
    M.round(F, f, l, a, [[z + 1.53 * k, 0.045], [z + 1.58 * k, 0.082], [z + 1.65 * k, 0.092]], sk, 8); M.round(F, f, l, a, [[z + 1.65 * k, 0.096], [z + 1.72 * k, 0.09], [z + 1.77 * k, 0.05], [z + 1.785 * k, 0.004]], h, 8);
    if (rnd() < 0.35) M.box(F, f, l + (turn ? 0.2 : 0), a + (turn ? 0 : 0.2), z + 0.95 * k, z + 1.38 * k, 0.24, 0.2, COAT[(rnd() * COAT.length) | 0]);
  }
  // frames: [{s, x, y, z, rx, ry, st, i, cx: {tr, pl, lo, hi, own}}]
  function build(path, dir, F, at) {
    const M = new Mesh3(), used = new Set(); const same = (a, b) => a.st === b.st && a.tr.length === b.tr.length && a.pl.length === b.pl.length;
    const rowsOf = (f) => { if (f.st < 0) return [f.hi - 0.08, f.lo + 0.08, 999, 999]; const o = []; for (const p of f.pl) p.w ? o.push(p.w > 0 ? p.a + 1.5 : p.b - 1.5) : o.push(p.a + 1.45, p.b - 1.45); o.sort((a, b) => Math.abs(a) - Math.abs(b)); while (o.length < 4) o.push(999); return o.slice(0, 4); };
    for (let k = 0; k + 1 < F.length; k++) {
      const f = F[k], n = F[k + 1], g = same(f, n) ? n : { ...n, tr: f.tr, pl: f.pl, lo: f.lo, hi: f.hi }, inSt = f.st >= 0, T = inSt && look(path.ids[f.st]), off = inSt ? path.at[f.st] : 0; if (inSt) used.add(path.ids[f.st]);
      M.rows = rowsOf(f); M.st = LAMP + (inSt ? 0.48 : 0.3 * f.glow); const top = inSt ? TOP : 4.5;
      const R = (m, a0, h0, a1, h1, b0, b1, us, v0, v1, col, k0, k1) => { const L = Math.hypot(a1 - a0, h1 - h0) || 1; M.quad(m, [[f, a0, h0, f.s / us, v0, k0], [g, b0, h0, g.s / us, v0, k0], [g, b1, h1, g.s / us, v1, k1], [f, a1, h1, f.s / us, v1, k1]], [-(h1 - h0) / L, 0, (a1 - a0) / L], col); };
      const flat = (m, a, b, c, d, h, us, vs, col, w = 0) => M.quad(m, [[f, a, h, f.s / us, w], [g, c, h, g.s / us, w], [g, d, h, g.s / us, w + (d - c) / vs], [f, b, h, f.s / us, w + (b - a) / vs]], [0, 0, 1], col);
      const upr = (m, a, b, h0, h1, us, v0, v1, col, k0 = 1, k1 = 1) => R(m, a, h0, a, h1, b, b, us, v0, v1, col, k0, k1);
      f.tr.forEach((c, j) => { const d = g.tr[j]; R(S.bed, c - 1.9, -0.2, c + 1.9, -0.2, d - 1.9, d + 1.9, 2.44, 0, 1, [0.9, 0.9, 0.9], 1, 1);
        for (const r of [-0.752, 0.752]) { flat(S.gloss, c + r - 0.036, c + r + 0.036, d + r - 0.036, d + r + 0.036, 0, 1, 1, rgb('#cfd3d6')); for (const e of [-0.036, 0.036]) upr(S.flat, c + r + e, d + r + e, -0.19, 0, 1, 0, 1, rgb('#4a3529')); }
        const near = f.pl.some((p) => Math.abs(p.a - c - E) < 0.4), w = near ? -1.42 : 1.42; // the third rail lies on the side away from the platform
        flat(S.flat, c + w - 0.04, c + w + 0.04, d + w - 0.04, d + w + 0.04, 0.1, 1, 1, rgb('#8a8580')); flat(S.flat, c + w - 0.14, c + w + 0.14, d + w - 0.14, d + w + 0.14, 0.26, 1, 1, rgb('#b5a988')); for (const e of [-0.14, 0.14]) upr(S.flat, c + w + e, d + w + e, 0.19, 0.26, 1, 0, 1, rgb('#8f8468')); });
      flat(S.concrete, f.lo, f.hi, g.lo, g.hi, -0.23, 4, 4, [0.4, 0.4, 0.4]);
      for (const [j, p] of f.pl.entries()) {
        const q = g.pl[j]; flat(S.floor, p.a, p.b, q.a, q.b, P0, 4.5, 4.5);
        for (const [a, b, d] of [[p.a, q.a, 1], [p.b, q.b, -1]]) { if (p.w && p.w === d) { /* the edge */ } else if (p.w) continue; const x = [a, a + d * 0.61, b, b + d * 0.61]; M.quad(S.edge, [[f, x[0], P0 + 0.012, f.s / 0.61, 0], [g, x[2], P0 + 0.012, g.s / 0.61, 0], [g, x[3], P0 + 0.012, g.s / 0.61, 1], [f, x[1], P0 + 0.012, f.s / 0.61, 1]], [0, 0, 1]); upr(S.flat, a - d * 0.02, b - d * 0.02, P0 - 0.2, P0 + 0.01, 1, 0, 1, rgb('#b8952a')); upr(S.concrete, a + d * 0.35, b + d * 0.35, -0.2, P0 - 0.02, 4, 0, 0.3, [0.5, 0.5, 0.5]); }
      }
      // roof and side walls
      flat(inSt ? (T.k === 'new' ? S.gloss : S.plaster) : S.concrete, f.lo, f.hi, g.lo, g.hi, top, 4, 4, inSt ? (T.k === 'new' ? [0.74, 0.75, 0.75] : [1.08, 1.06, 1.0]) : [0.8, 0.8, 0.8]);
      for (const [a, b, d] of [[f.hi, g.hi, 1], [f.lo, g.lo, -1]]) {
        if (inSt) { const v = (s) => (d > 0 ? -1 : 1) * ((s - off) / 12) + 0.5, plat = f.pl.some((p) => p.w === d); M.quad(T.wall, [[f, a, P0, v(f.s), 0], [g, b, P0, v(g.s), 0], [g, b, TOP, v(g.s), 1], [f, a, TOP, v(f.s), 1]], [-d, 0, 0]); if (!plat) upr(S.concrete, a, b, -0.25, P0, 4, 0, 0.3); }
        else { upr(S.concrete, a, b, -0.25, top, 4, 0, 1); for (const [h, r, c] of [[1.5, 0.035, '#2c2a28'], [1.62, 0.03, '#3a3632'], [2.1, 0.05, '#35312e'], [3.6, 0.045, '#232120']]) { upr(S.flat, a - d * (r + 0.05), b - d * (r + 0.05), h - r, h + r, 1, 0, 1, rgb(c), 0.6, 1.4); flat(S.flat, ...(d > 0 ? [a - r - 0.05, a, b - r - 0.05, b] : [a, a + r + 0.05, b, b + r + 0.05]), h + r, 1, 1, rgb(c)); } flat(S.concrete, ...(d > 0 ? [a - 0.42, a, b - 0.42, b] : [a, a + 0.42, b, b + 0.42]), 0.75, 4, 4, [0.8, 0.8, 0.8]); upr(S.concrete, a - d * 0.42, b - d * 0.42, -0.25, 0.75, 4, 0, 0.3); }
      }
      // where the section changes: close the ends
      if (!same(f, n)) for (const [a, b] of [[f.lo, n.lo], [f.hi, n.hi]]) if (Math.abs(a - b) > 0.3) { M.st = LAMP + 0.48; M.quad(S.concrete, [[n, a, -0.25, a / 4, 0], [n, b, -0.25, b / 4, 0], [n, b, TOP, b / 4, 1], [n, a, TOP, a / 4, 1]], [0, inSt ? -1 : 1, 0], [0.9, 0.9, 0.9]); }
      if (!same(f, n) || f.st !== n.st) for (const [q, o] of [[f, 1], [n, -1]]) for (const p of q.pl) M.quad(S.concrete, [[n, p.a, -0.25, 0, 0], [n, p.b, -0.25, 1, 0], [n, p.b, P0, 1, 0.3], [n, p.a, P0, 0, 0.3]], [0, o, 0]);
    }
    const near = (s) => { const k = Math.max(0, Math.min(F.length - 1, Math.round((s - F[0].s) / (F[1].s - F[0].s)))); return { ...F[k], ...at(s) }; }, s0 = F[0].s, s1 = F[F.length - 1].s, set = (f) => { M.rows = rowsOf(f); M.st = LAMP + (f.st >= 0 ? 0.48 : 0.3 * f.glow); };
    const each = (step, fn, o = 0) => { for (let s = Math.ceil((s0 - o) / step) * step + o; s < s1; s += step) { const f = near(s); set(f); fn(f, s, Math.round((s - o) / step)); } };
    // steel between the tracks, ribs on the tunnel walls
    const post = (m, f, l, h0, h1, w, col) => { const t = 0.022; M.box(m, f, l - w / 2, 0, h0, h1, t, w, col, 1.2, false); M.box(m, f, l + w / 2, 0, h0, h1, t, w, col, 1.2, false); M.box(m, f, l, 0, h0, h1, w, t, col, 1.2, false); };
    each(1.524 * 3, (f) => { const tr = [...f.tr].sort((a, b) => a - b); for (let j = 1; j < tr.length; j++) { const m = (tr[j] + tr[j - 1]) / 2; if (tr[j] - tr[j - 1] > 3.3 && tr[j] - tr[j - 1] < 6.4 && !f.pl.some((p) => m > p.a && m < p.b)) post(S.iron, f, m, -0.22, 4.45, 0.24, f.st >= 0 ? [1.5, 1.45, 1.4] : [1, 1, 1]); } });
    each(1.524, (f, s, i) => { // roof beams
      if (f.st >= 0) { const T = look(path.ids[f.st]), big = T.k === 'ind' ? i % 3 === 0 : true; if (T.k !== 'new' && big) M.box(T.k === 'ind' ? S.plaster : S.steel, f, (f.lo + f.hi) / 2, 0, T.k === 'ind' ? 4.36 : 4.5, TOP, f.hi - f.lo, T.k === 'ind' ? 0.36 : 0.16, T.k === 'ind' ? [0.95, 0.93, 0.89] : [0.62, 0.59, 0.52], 1, false); }
      else { M.box(S.iron, f, (f.lo + f.hi) / 2, 0, 4.28, 4.5, f.hi - f.lo, 0.15, undefined, 1, false); for (const x of [f.lo + 0.09, f.hi - 0.09]) M.box(S.iron, f, x, 0, 0.75, 4.3, 0.18, 0.15, undefined, 1.2, false); } });
    // lamps in the tunnel
    each(15, (f) => { if (f.st < 0) for (const x of [f.hi - 0.24, f.lo + 0.24]) { M.box(S.glow, f, x, 0, 3.07, 3.24, 0.1, 0.11, [1.0, 0.72, 0.36]); M.box(S.flat, f, x, 0, 3.24, 3.3, 0.16, 0.16, dark); } }, 7.5);
    each(75, (f) => { if (f.st < 0) M.box(S.glow, f, f.hi - 0.24, 0, 2.5, 2.62, 0.1, 0.1, [0.05, 0.25, 1.2]); }, 33); // blue light: emergency phone
    // station furniture
    path.at.forEach((c, i) => {
      const id = path.ids[i]; if (c < s0 - 100 || c > s1 + 100 || !F.some((f) => f.st === i)) return; const T = look(id), f0 = F.find((f) => f.st === i), ok = (o) => { const s = c + o; if (s < s0 || s >= s1) return null; const f = near(s); return f.st === i ? f : null; }; const half = path.cs[i]?.half || 82;
      const row = (step, fn) => { for (let k = Math.ceil(-half / step); k * step < half; k++) { const f = ok(k * step); if (f) { set(f); fn(f, k * step, k); } } };
      row(3.048, (f) => { for (const x of M.rows) if (x < 900) { M.box(S.flat, f, x, 0, 4.42, 4.5, 0.2, 2.75, rgb('#b9bcbc')); M.box(S.glow, f, x, 0, 4.385, 4.42, 0.13, 2.6, [1.0, 0.97, 0.9]); } });
      const colsAt = (p) => (T.none ? [] : p.w ? [p.w > 0 ? p.a + 1.05 : p.b - 1.05] : p.b - p.a > 5 && T.k !== 'ind' ? [p.a + 1.3, p.b - 1.3] : p.b - p.a > 5 ? [p.a + 1.9, p.b - 1.9] : [(p.a + p.b) / 2]);
      row(4.572, (f, o, k) => { for (const p of f.pl) for (const x of colsAt(p)) { if (T.tiled) M.box(S.white, f, x, 0, P0, TOP, 0.55, 0.55, undefined, 1); else post(S.steel, f, x, P0, T.k === 'ind' ? 4.36 : 4.5, 0.26, T.col); if (k & 1) for (const d of [-1, 1]) M.board(T.plate, f, x + d * (T.tiled ? 0.31 : 0.165), 0, 2.2, 2.72, 1.0, false, 0.03); } });
      const R = seed(id + dir), mid = (p) => (p.a + p.b) / 2;
      for (const o of [-62, -33, 0, 33, 62]) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) { M.board(T.sign, f, mid(p), 0, 3.3, 3.92, Math.min(4, p.b - p.a - 1.2), true); for (const e of [-1.2, 1.2]) M.box(S.flat, f, mid(p) + e, 0, 3.92, TOP, 0.03, 0.03, black); } }
      for (const o of [-45, -15, 15, 45]) { const f = ok(o); if (!f) continue; set(f); f.pl.forEach((p) => { const d = p.w < 0 || (!p.w && mid(p) < f.lo / 2 + f.hi / 2 - 1) ? (dir === 'N' ? 'S' : 'N') : dir, x = mid(p); M.board(T.clocks[d].m, f, x, 0, 3.2, 3.62, 1.68, true, 0.1); M.box(S.flat, f, x, 0, 3.62, 3.66, 1.76, 0.14, black); M.box(S.flat, f, x, 0, 3.16, 3.2, 1.76, 0.14, black); M.box(S.flat, f, x, 0, 3.66, TOP, 0.05, 0.05, black); }); }
      const wood = rgb('#8d6238'), wallX = (p, d) => (p.w > 0 ? p.b - d : p.w < 0 ? p.a + d : mid(p));
      for (const o of [-51, -11, 11, 51]) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) { const x = wallX(p, 0.42); M.box(S.gloss, f, x, 0, P0 + 0.38, P0 + 0.45, 0.5, 2.6, wood); for (const a of [-1.3, -0.65, 0, 0.65, 1.3]) M.box(S.gloss, f, x, a, P0 + 0.45, P0 + 0.62, 0.46, 0.05, wood); M.box(S.gloss, f, x + (p.w || 0) * 0.24, 0, P0 + 0.45, P0 + 0.85, 0.05, 2.6, wood); for (const a of [-1.1, 1.1]) M.box(S.flat, f, x, a, P0, P0 + 0.38, 0.4, 0.07, black); } }
      for (const o of [-20.5, 7.2, 38]) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) { const x = wallX(p, 0.38); M.round(S.steel, f, x, 0, [[P0, 0.27], [P0 + 0.86, 0.3], [P0 + 0.9, 0.3], [P0 + 0.9, 0.24], [P0 + 0.7, 0.22]], rgb('#3d4a42'), 12); M.round(S.flat, f, x, 0, [[P0 + 0.72, 0.23], [P0 + 0.78, 0.1], [P0 + 0.76, 0.01]], rgb('#101112'), 8); } }
      for (const sg of [-1, 1]) for (const p0 of f0.pl) { // stairs up to the street or the mezzanine
        const W = Math.min(2, p0.b - p0.a - 2.8), j = f0.pl.indexOf(p0); if (W < 1.1) continue;
        for (let k = 0; k < 21; k++) { const o = sg * (24 + k * 0.3), f = ok(o); if (!f) continue; set(f); const p = f.pl[j], x = p.w > 0 ? p.b - W / 2 : p.w < 0 ? p.a + W / 2 : mid(p), h = P0 + (k + 1) * 0.175; M.box(S.floor, f, x, 0, P0, h, W, 0.31, [0.8, 0.8, 0.8], 2); M.box(S.flat, f, x, -sg * 0.13, h, h + 0.012, W, 0.045, rgb('#d8a91c')); for (const e of p.w ? [-p.w] : [-1, 1]) { M.box(S.white, f, x + e * (W / 2 + 0.06), 0, P0, Math.min(TOP, h + 1.0), 0.12, 0.31, undefined, 1); M.box(S.gloss, f, x + e * (W / 2 - 0.06), 0, h + 0.86, h + 0.91, 0.045, 0.31, rgb('#b9bdc0')); } }
        const f = ok(sg * 23.7); if (f) { set(f); const p = f.pl[j], x = p.w > 0 ? p.b - W / 2 : p.w < 0 ? p.a + W / 2 : mid(p); M.board(exit, f, x, 0, 3.55, 3.95, 1.6, true); } const e = ok(sg * 30.6); if (e) { set(e); const p = e.pl[j], x = p.w > 0 ? p.b - W / 2 : p.w < 0 ? p.a + W / 2 : mid(p); M.box(S.white, e, x, 0, P0, TOP, W + 0.24, 0.12, undefined, 1, false); }
      }
      { const f = ok(half - 1.2), g = ok(-half + 1.2); for (const q of [f, g]) if (q) { set(q); for (const p of q.pl) for (const a of [p.a + 0.4, p.b - 0.4]) M.board(warn, q, a, 0, P0, P0 + 1.1, 0.7, true, 0.04); } }
      const n = Math.round(Math.min(34, 8 + Math.sqrt(net.stops[id].w || 400) * 0.5)); for (let k = 0; k < n; k++) { const o = (R() - 0.5) * 2 * (half - 6), j = (R() * f0.pl.length) | 0, u = R(), f = ok(o); const rr = seed(id + dir + k); if (!f || !f.pl[j] || Math.abs(Math.abs(o) - 34.3) < 3.5) continue; const p = f.pl[j], lo = p.w < 0 ? p.a + 0.6 : p.a + 0.95, hi = p.w > 0 ? p.b - 0.6 : p.b - 0.95; if (Math.abs(Math.abs(o) - 27.5) < 5 && Math.abs(lo + (hi - lo) * u - mid(p)) < 1.9) continue; set(f); rider(M, f, lo + (hi - lo) * u, 0, rr); }
    });
    return { meshes: M, used };
  }
  // Stations in the open: platforms on steel, windscreens, a canopy over the middle, the same signs and furniture.
  function buildOpen(path, dir, F, at) {
    const M = new Mesh3(), used = new Set(), s0 = F[0].s, s1 = F[F.length - 1].s, near = (s) => ({ ...F[Math.max(0, Math.min(F.length - 1, Math.round((s - s0) / (F[1].s - F[0].s))))], ...at(s) }), O = {}; for (const k in S) O[k] = D(S[k]);
    path.at.forEach((c, i) => {
      const f0 = F.find((f) => f.st === i); if (!f0) return; const id = path.ids[i], T = look(id), p0 = plats[id] || {}; used.add(id); const steel = rgb(p0.c && p0.c !== '#d3c4a0' ? p0.c : '#3f6b57'), panel = rgb('#cfc5a8'), roofC = rgb('#8d8f88'), LEN = 54, roofed = (s) => Math.abs(s - c) < LEN;
      const set = (f) => { M.rows = []; for (const p of f.pl) M.rows.push(p.w > 0 ? p.a + 1.9 : p.w < 0 ? p.b - 1.9 : (p.a + p.b) / 2); while (M.rows.length < 4) M.rows.push(999); M.st = (roofed(f.s) ? 0.48 : 0.02) + 42; };
      for (let k = 0; k + 1 < F.length; k++) {
        const f = F[k], n = F[k + 1]; if (f.st !== i) continue; const g = n.st === i && n.pl.length === f.pl.length ? n : { ...n, pl: f.pl }; set(f); const sh = roofed(f.s) && roofed(n.s);
        const R = (m, a0, h0, a1, h1, b0, b1, us, v0, v1, col) => { const L = Math.hypot(a1 - a0, h1 - h0) || 1; M.quad(m, [[f, a0, h0, f.s / us, v0], [g, b0, h0, g.s / us, v0], [g, b1, h1, g.s / us, v1], [f, a1, h1, f.s / us, v1]], [-(h1 - h0) / L, 0, (a1 - a0) / L], col); };
        f.pl.forEach((p, j) => { const q = g.pl[j]; R(O.floor, p.a, P0, p.b, P0, q.a, q.b, 4.5, 0, (p.b - p.a) / 4.5); R(O.flat, p.a, P0 - 0.25, p.b, P0 - 0.25, q.a, q.b, 1, 0, 1, black);
          for (const [a, b, d] of [[p.a, q.a, 1], [p.b, q.b, -1]]) { if (p.w && p.w !== d) { // windscreen
              for (const [h0, h1, m, col] of [[P0 - 0.25, P0 + 0.1, O.flat, steel], [P0 + 0.1, P0 + 1.25, O.flat, panel], [P0 + 1.25, P0 + 1.33, O.flat, steel], [P0 + 1.33, P0 + 2.35, O.gloss, rgb('#dfe3dc')], [P0 + 2.35, P0 + 2.45, O.flat, steel]]) R(m, a, h0, a, h1, b, b, 1, 0, 1, col);
              continue; }
            M.quad(O.edge, [[f, a, P0 + 0.012, f.s / 0.61, 0], [g, b, P0 + 0.012, g.s / 0.61, 0], [g, b + d * 0.61, P0 + 0.012, g.s / 0.61, 1], [f, a + d * 0.61, P0 + 0.012, f.s / 0.61, 1]], [0, 0, 1]); R(O.flat, a, P0 - 0.25, a, P0 + 0.012, b, b, 1, 0, 1, rgb('#b8952a')); }
          if (sh) { const lo = p.w < 0 ? p.a - 0.1 : p.a + 0.35, hi = p.w > 0 ? p.b + 0.1 : p.b - 0.35, m = p.w > 0 ? p.b - 1.4 : p.w < 0 ? p.a + 1.4 : (p.a + p.b) / 2, da = q.a - p.a; for (const [x, y, hx, hy] of [[lo, m, 4.15, 4.5], [m, hi, 4.5, 4.28]]) { R(O.flat, x, hx, y, hy, x + da, y + da, 1, 0, 1, rgb('#b9b7a6')); const st = M.st; M.st = 42.02; R(O.flat, x, hx + 0.08, y, hy + 0.08, x + da, y + da, 1, 0, 1, roofC); M.st = st; } for (const [x, h] of [[lo, 4.15], [hi, 4.28]]) R(O.flat, x, h - 0.16, x, h + 0.09, x + da, x + da, 1, 0, 1, steel); } });
      }
      const ok = (o) => { const s = c + o; if (s < s0 || s >= s1) return null; const f = near(s); return f.st === i ? f : null; }, row = (step, h, fn) => { for (let k = Math.ceil(-h / step); k * step < h; k++) { const f = ok(k * step); if (f) { set(f); fn(f, k * step, k); } } }, mid = (p) => (p.a + p.b) / 2, wallX = (p, d) => (p.w > 0 ? p.b - d : p.w < 0 ? p.a + d : mid(p));
      const post = (f, l, h0, h1, w) => { const t = 0.02; M.box(O.steel, f, l - w / 2, 0, h0, h1, t, w, steel, 1.2, false); M.box(O.steel, f, l + w / 2, 0, h0, h1, t, w, steel, 1.2, false); M.box(O.steel, f, l, 0, h0, h1, w, t, steel, 1.2, false); };
      row(2.5, 82, (f, o, k) => { for (const p of f.pl) if (p.w) M.box(O.flat, f, p.w > 0 ? p.b - 0.03 : p.a + 0.03, 0, P0, P0 + 2.45, 0.07, 0.07, steel, 1, false); });
      row(1.25, LEN, (f) => { for (const p of f.pl) { const a = p.w < 0 ? p.a : p.a + 0.4, b = p.w > 0 ? p.b : p.b - 0.4; M.box(O.flat, f, (a + b) / 2, 0, 4.06, 4.16, b - a, 0.06, steel, 1, false); } });
      row(5, LEN, (f, o, k) => { for (const p of f.pl) { const x = p.w ? wallX(p, 1.5) : mid(p); post(f, x, P0, 4.3, 0.2); for (const d of [-1, 1]) for (let q = 0; q < 5; q++) M.box(O.flat, f, x + d * (0.12 + q * 0.22), 0, 3.42 + q * 0.14, 3.6 + q * 0.14, 0.24, 0.05, steel, 1, false); if (!(k & 1)) for (const d of [-1, 1]) M.board(D(T.plate), f, x + d * 0.13, 0, 2.2, 2.72, 1.0, false, 0.03); } });
      row(5, 82, (f, o, k) => { if (Math.abs(o) < LEN || k % 3) return; for (const p of f.pl) { const x = wallX(p, 0.2); M.box(O.flat, f, x, 0, P0, 5, 0.1, 0.1, steel); M.box(O.flat, f, x - (p.w || 1) * 0.5, 0, 4.9, 5, 1.1, 0.1, steel); M.board(D(T.plate), f, x - (p.w || 0) * 0.13, 0, 2.3, 2.82, 1.0, false, 0.03); } });
      row(3.048, LEN, (f) => { for (const x of M.rows) if (x < 900) { M.box(O.flat, f, x, 0, 3.98, 4.05, 0.2, 2.4, rgb('#b9bcbc')); M.box(uni.uLamp.value > 0.3 ? S.glow : O.flat, f, x, 0, 3.94, 3.98, 0.13, 2.3, [1, 0.97, 0.9]); } });
      for (const o of [-35, 0, 35]) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) { M.board(D(T.sign), f, mid(p), 0, 3.2, 3.78, Math.min(3.6, p.b - p.a - 1.2), true); for (const e of [-1.1, 1.1]) M.box(O.flat, f, mid(p) + e, 0, 3.78, 4.1, 0.03, 0.03, black); } }
      for (const o of [-16, 16, 46]) { const f = ok(o); if (!f) continue; set(f); f.pl.forEach((p) => { const d = p.w < 0 ? (dir === 'N' ? 'S' : 'N') : dir, x = mid(p); M.board(T.clocks[d].m, f, x, 0, 3.15, 3.57, 1.68, true, 0.1); for (const h of [3.11, 3.57]) M.box(O.flat, f, x, 0, h, h + 0.04, 1.76, 0.14, black); M.box(O.flat, f, x, 0, 3.6, 4.1, 0.05, 0.05, black); }); }
      const wood = rgb('#8d6238'); for (const o of [-43, -8, 27, 62]) { const f = ok(o); if (!f) continue; set(f); for (const p of f.pl) { const x = wallX(p, 0.42) + (p.w ? 0 : 0.6); M.box(O.gloss, f, x, 0, P0 + 0.38, P0 + 0.45, 0.5, 2.6, wood); for (const a of [-1.3, -0.65, 0, 0.65, 1.3]) M.box(O.gloss, f, x, a, P0 + 0.45, P0 + 0.62, 0.46, 0.05, wood); M.box(O.gloss, f, x + (p.w || 0) * 0.24, 0, P0 + 0.45, P0 + 0.85, 0.05, 2.6, wood); for (const a of [-1.1, 1.1]) M.box(O.flat, f, x, a, P0, P0 + 0.38, 0.4, 0.07, black); const b = ok(o + 3); if (b) M.round(O.flat, b, wallX(p, 0.4), 0, [[P0, 0.27], [P0 + 0.88, 0.3], [P0 + 0.9, 0.24], [P0 + 0.7, 0.2]], rgb('#3d4a42'), 10); } }
      const R = seed(id + dir), n = Math.round(Math.min(26, 6 + Math.sqrt(net.stops[id].w || 300) * 0.4)); for (let k = 0; k < n; k++) { const o = (R() - 0.5) * 140, j = (R() * f0.pl.length) | 0, u = R(), f = ok(o), rr = seed(id + dir + k); if (!f || !f.pl[j] || Math.abs(Math.abs(o) - 34.3) < 3.5) continue; const p = f.pl[j], lo = p.w < 0 ? p.a + 0.6 : p.a + 0.95, hi = p.w > 0 ? p.b - 0.6 : p.b - 0.95; set(f); rider(M, f, lo + (hi - lo) * u, 0, rr, O.flat); }
    });
    return { meshes: M, used };
  }
  return { build, buildOpen, tick(ids, now) { for (const id of ids) for (const d of 'NS') drawClock(id, d, now); }, S };
}
