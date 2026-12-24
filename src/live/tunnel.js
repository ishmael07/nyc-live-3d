// The underground: two-track tunnel, tiled stations with name signs, built around the viewer from the real line geometry.
import * as THREE from 'three';
import { drawWall, columnColor } from './walls.js';
import { createStations } from './station.js'; import { uni } from './under.js';
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const HALF = 82; // half platform length, metres
const tex = (w, h, draw, rx = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = rx ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t; };
const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.6 ? '0,0,0' : '255,240,220'},${Math.random() * a})`; const s = 1 + Math.random() * 5; g.fillRect(Math.random() * w, Math.random() * h, s, s * (1 + Math.random() * 4)); } };

export function createTunnel(net, env, looks = {}, routes = {}, plats = {}, arrivals = () => []) {
  const group = new THREE.Group(); group.visible = false; const stations = createStations(net, looks, plats, routes, arrivals); let shown = new Set();
  const ballast = tex(256, 256, (g, w, h) => { g.fillStyle = '#777069'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = 70 + Math.random() * 90; g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.88})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } for (let i = 0; i < 4; i++) { g.fillStyle = '#5b4c3e'; g.fillRect(i * 64 + 8, 52, 26, 152); } });
  const eld = tex(256, 256, (g, w, h) => { g.fillStyle = '#23211f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const v = 96 + Math.random() * 26; g.fillStyle = `rgb(${v},${v * 0.86},${v * 0.72})`; g.fillRect(i * 51.2 + 5, 4, 27, 248); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(i * 51.2 + 32, 4, 4, 248); for (let k = 0; k < 12; k++) { g.fillStyle = 'rgba(40,30,22,.3)'; g.fillRect(i * 51.2 + 5, Math.random() * h, 27, 1); } } });
  const floor = tex(256, 256, (g, w, h) => { g.fillStyle = '#8d8a84'; g.fillRect(0, 0, w, h); noise(g, w, h, 1400, 0.1); g.strokeStyle = 'rgba(0,0,0,.16)'; g.strokeRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(30,28,26,.5)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 0, 7); g.fill(); } });
  const steel = tex(64, 256, (g, w, h) => { g.fillStyle = '#5c7a68'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 10, h); g.fillRect(54, 0, 10, h); g.fillStyle = 'rgba(0,0,0,.4)'; for (let y = 8; y < h; y += 16) for (const x of [18, 46]) { g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); } noise(g, w, h, 300, 0.12); });
  const column = tex(64, 256, (g, w, h) => { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, 9, h); g.fillRect(55, 0, 9, h); g.fillStyle = 'rgba(0,0,0,.30)'; for (let y = 8; y < h; y += 16) for (const x of [18, 44]) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); } noise(g, w, h, 160, 0.12); });
  const signs = new Map();
  function stationTex(id) {
    if (signs.has(id)) return signs.get(id);
    const s = net.stops[id], col = net.route(s.r[0]).c, name = s.n.replace(/-/g, '–');
    const lk = looks[id], wall = tex(2048, 640, (g, w, h) => drawWall(g, w, h, lk, s.n, col)); wall.anisotropy = 8;
    const sign = tex(1024, 160, (g, w, h) => { // hanging sign, 4 m x .62 m
      g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 14, w, 5); const rs = (routes[id]?.[0] || s.r.filter((r) => !/X$/.test(r))).slice(0, 6); let x = 62;
      for (const r of rs) { const q = net.route(r); g.fillStyle = q.c; g.beginPath(); g.arc(x, 92, 44, 0, 7); g.fill(); g.fillStyle = q.t; g.font = `700 58px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.n === 'SIR' ? 'S' : q.n, x, 96); x += 98; }
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `700 66px ${FONT}`; g.fillText(name, x - 24, 95, w - x);
    }, false);
    const plate = tex(256, 128, (g, w, h) => { g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 10, w, 3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 40px ${FONT}`; const p = name.split('–'); p.length > 1 ? (g.fillText(p[0], w / 2, 48, w - 16), g.fillText(p.slice(1).join('–'), w / 2, 92, w - 16)) : g.fillText(name, w / 2, 70, w - 16); }, false);
    const M = (map, side) => new THREE.MeshBasicMaterial({ map, vertexColors: true, side });
    const r = { wall: M(wall, THREE.DoubleSide), sign: M(sign, THREE.FrontSide), plate: M(plate, THREE.FrontSide), col: new THREE.MeshBasicMaterial({ map: column, color: columnColor(lk), vertexColors: true, side: THREE.DoubleSide }) }; signs.set(id, r); return r;
  }
  const mk = (map) => new THREE.MeshBasicMaterial({ ...(map && { map }), vertexColors: true, side: THREE.DoubleSide });
  const open = { floor: mk(floor), steel: mk(steel), flat: mk(), eld: mk(eld), ballast: mk(ballast) }; // tinted by daylight
  let key = '', O = [0, 0, 0]; const CH = 40, chunks = new Map(), memo = new Map();
  const buf = new Map(); // material -> arrays
  const B = (m) => { let b = buf.get(m); if (!b) buf.set(m, (b = { p: [], u: [], c: [], i: [] })); return b; };
  function quad(m, a, b, c, d, uv, col) { const q = B(m), s = q.p.length / 3; q.p.push(...a, ...b, ...c, ...d); q.u.push(...uv); for (let k = 0; k < 4; k++) q.c.push(...(col[k].length ? col[k] : [col[k], col[k], col[k]])); q.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }

  function build(path, dir, s0, s1) {
    buf.clear(); const step = 2.5, F = [], a = [0, 0, 0], b = [0, 0, 0]; path.point((s0 + s1) / 2, a); O = [...a];
    const hopAt = (s) => { let i = 0; while (i < path.at.length - 2 && s > path.at[i + 1]) i++; return [path.ids[i], path.ids[i + 1] || path.ids[i]]; };
    const at = (s) => { path.point(s - 1.5, a); path.point(s + 1.5, b); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2; return { s, x: x - O[0], y: y - O[1], z: z - O[2], abs: z, rx: (b[1] - a[1]) / L, ry: -(b[0] - a[0]) / L }; };
    const P = (f, l, h) => { if (typeof l === 'function') l = l(f); return [f.x + f.rx * l, f.y + f.ry * l, f.z + h]; };
    const stop = (s) => { for (let i = 0; i < path.at.length; i++) if (Math.abs(s - path.at[i]) < (path.cs[i]?.half || HALF)) return i; return -1; };
    // one stretch is built at a time; the frames around it are looked at too, so that neighbouring stretches agree
    const gapOf = (s) => { if (!memo.has(s)) { const f = at(s), h = hopAt(s); memo.set(s, h[0] === h[1] ? null : net.oppositeGap(h[0], h[1], dir, f.x + O[0], f.y + O[1], f.rx, f.ry)); } return memo.get(s); };
    for (let s = s0 - 110; s <= s1 + 110; s += step) { const f = at(s); f.g = gapOf(s); F.push(f); }
    // smooth the spacing to the other direction; 0 means no track beside us
    const raw = F.map((f) => (f.g == null ? (stop(f.s) >= 0 ? null : 0) : f.g < 3 || f.g > 24 ? 0 : f.g)); let last = raw.find((v) => v != null) ?? 0; for (let i = 0; i < raw.length; i++) raw[i] = last = raw[i] ?? last;
    F.forEach((f, i) => { let t = 0, n = 0, one = 0; for (let k = Math.max(0, i - 6); k <= Math.min(F.length - 1, i + 6); k++) { if (raw[k]) { t += raw[k]; n++; } else one++; } f.g = one > n ? 0 : t / n; f.n = f.g ? Math.max(1, Math.round(f.g / 4.4)) : 0; f.st = stop(f.s); f.isl = f.st >= 0 && f.g > 6 && net.platformSide(path.ids[f.st], dir) === 'L'; if (f.isl) f.n = 1; f.kind = f.abs < -1.2 ? 'u' : f.abs > 3 ? 'e' : 'g'; });
    F.splice(0, 44); F.length = Math.round((s1 - s0) / step) + 1;
    const near = (s) => F[Math.max(0, Math.min(F.length - 1, Math.round((s - F[0].s) / step)))];
    const pool = (s) => { const q = (((s % 15) + 15) % 15) - 7.5; return 0.2 + 0.62 * Math.exp((-q * q) / 9); };
    const trackLat = (k, n) => (f) => (n ? (-f.g * k) / n : 0);
    const add = (l, o) => (f) => (typeof l === 'function' ? l(f) : l) + o;
    for (let k = 0; k < F.length - 1; k++) {
      const f = F[k], g = F[k + 1], st = f.st; if (f.kind === 'u') continue; const U = false, inSt = st >= 0, n = f.g && g.g ? f.n : 0, la = U ? (inSt ? 0.92 : pool(f.s)) : 1, lb = U ? (inSt ? 0.92 : pool(g.s)) : 1, u0 = f.s, u1 = g.s, m = open;
      const strip = (mt, l0, h0, l1, h1, us, v0, v1, k0 = 1, k1 = k0) => quad(mt, P(f, l0, h0), P(g, l0, h0), P(g, l1, h1), P(f, l1, h1), [u0 / us, v0, u1 / us, v0, u1 / us, v1, u0 / us, v1], [la * k0, lb * k0, lb * k1, la * k1]);
      const tint = (c, q = 1) => [c, c, c, c].map((x) => x.map((y) => y * q));
      const solid = (l0, h0, l1, h1, c) => quad(m.flat, P(f, l0, h0), P(g, l0, h0), P(g, l1, h1), P(f, l1, h1), [0, 0, 0, 0, 0, 0, 0, 0], tint(c, U ? la : 1));
      const far = trackLat(n, n);
      for (let t = 0; t <= n; t++) {
        const c = trackLat(t, n);
        if (f.kind === 'e') strip(open.eld, add(c, 1.55), -0.16, add(c, -1.55), -0.16, 2.6, 0, 1); else strip(open.ballast, add(c, 2.3), -0.18, add(c, -2.3), -0.18, 2.4, 0, 1);
        for (const r of [-0.72, 0.72]) { solid(add(c, r - 0.04), 0, add(c, r + 0.04), 0, [0.8, 0.82, 0.85]); for (const e of [-0.045, 0.045]) solid(add(c, r + e * 1.2), -0.19, add(c, r + e), 0, [0.26, 0.2, 0.17]); }
        const w = t === 0 ? -1.42 : 1.42; solid(add(c, w - 0.05), 0.1, add(c, w + 0.05), 0.1, [0.4, 0.38, 0.36]); solid(add(c, w - 0.13), 0.24, add(c, w + 0.13), 0.24, U ? [0.42, 0.4, 0.37] : [0.62, 0.58, 0.5]); solid(add(c, w - 0.13), 0.24, add(c, w - 0.13), 0.12, [0.3, 0.28, 0.26]);
      }
      const T = inSt && stationTex(path.ids[st]), off = inSt && path.at[st], top = inSt ? 4.7 : 4.5;
      const plats = true ? [] : f.isl ? [[-1.62, add(far, 1.62), -1, 0]] : n ? [[1.62, 6.6, 1, 1], [add(far, -1.62), add(far, -6.6), -1, 1]] : [[1.62, 6.6, 1, 1]];
      for (const [e, w, d, wall] of plats) {
        strip(m.floor, e, 1.06, w, 1.06, 1.6, 0, 3, U ? 0.95 : 1); solid(e, -0.2, e, 1.06, [0.3, 0.29, 0.28]);
        for (const [q, o] of wall ? [[e, d]] : [[e, d], [w, -d]]) { solid(add(q, 0), 1.075, add(q, o * 0.6), 1.075, [0.93, 0.7, 0.1]); solid(q, 0.9, q, 1.07, [0.85, 0.64, 0.1]); }
        if (!wall) solid(w, -0.2, w, 1.06, [0.3, 0.29, 0.28]);
        const v = (s) => (d > 0 ? -1 : 1) * ((s - off) / 12) + 0.5;
        if (wall && U) quad(T.wall, P(f, w, 1.06), P(g, w, 1.06), P(g, w, top), P(f, w, top), [v(u0), 0, v(u1), 0, v(u1), 1, v(u0), 1], [0.95, 0.95, 1, 1]);
        if (wall && !U) { const post = Math.floor(u0 / 2.5) % 2; solid(w, 1.06, w, 2.15, post ? [0.33, 0.45, 0.4] : [0.36, 0.48, 0.43]); solid(w, 2.15, w, 3.1, post ? [0.72, 0.76, 0.72] : [0.76, 0.8, 0.76]); solid(w, 3.1, w, 3.18, [0.2, 0.28, 0.25]); solid(w, -0.4, w, 1.06, [0.3, 0.38, 0.34]); }
        if (!U && Math.abs(f.s - off) < 52) { solid(add(e, d * 0.25), 4.35, add(w, d * 0.3), 4.65, [0.42, 0.44, 0.42]); solid(add(e, d * 0.25), 4.18, add(e, d * 0.25), 4.36, [0.28, 0.4, 0.35]); }
      }
      const R1 = inSt && !f.isl ? 6.6 : 2.35, L1 = inSt && !f.isl && n ? add(far, -6.6) : add(far, -2.35);
      if (f.kind === 'e' && !inSt) for (const [l, d] of [[1.75, 1], [add(far, -1.75), -1]]) { // walkway, railing, girder
        strip(open.floor, l, -0.1, add(l, d * 0.75), -0.1, 1.6, 0, 1, 0.8); for (const h of [0.5, 1]) solid(add(l, d * 0.75), h, add(l, d * 0.75), h + 0.05, [0.35, 0.48, 0.42]); solid(add(l, d * 0.77), -1.5, add(l, d * 0.77), -0.05, [0.33, 0.46, 0.4]);
        const r = P(f, add(l, d * 0.75), -0.1), q = 0.03; quad(open.flat, [r[0] + f.ry * q, r[1] - f.rx * q, r[2]], [r[0] - f.ry * q, r[1] + f.rx * q, r[2]], [r[0] - f.ry * q, r[1] + f.rx * q, r[2] + 1.13], [r[0] + f.ry * q, r[1] - f.rx * q, r[2] + 1.13], [0, 0, 0, 0, 0, 0, 0, 0], tint([0.3, 0.42, 0.37]));
      } else if (f.kind === 'g' && !inSt) for (const l of [2.9, add(far, -2.9)]) { solid(l, -0.2, l, 1.0, [0.55, 0.54, 0.51]); solid(l, 1.0, l, 1.12, [0.7, 0.69, 0.66]); }
    }
    // columns, lamps and signs
    const box = (mt, f, l, h0, h1, w, d, c) => { const ax = -f.ry, ay = f.rx, q = (i, j, h) => { const e = P(f, add(l, i * w), h); return [e[0] + ax * j * d, e[1] + ay * j * d, e[2]]; }; for (const [i, j, I, J, k] of [[-1, -1, 1, -1, 1], [1, -1, 1, 1, 0.75], [1, 1, -1, 1, 1], [-1, 1, -1, -1, 0.75]]) quad(mt, q(i, j, h0), q(I, J, h0), q(I, J, h1), q(i, j, h1), [0, 0, 1, 0, 1, (h1 - h0) / 1.2, 0, (h1 - h0) / 1.2], [c * k, c * k, c * k, c * k]); };
    // a two-faced sign that reads correctly from both sides
    const board = (mt, f, l, h0, h1, len, across) => { const ax = -f.ry, ay = f.rx, e = (o, h, back) => { const p = P(f, across ? add(l, o) : add(l, back * 0.02), h), q = across ? back * 0.03 : o; return [p[0] + ax * q, p[1] + ay * q, p[2]]; }; for (const d of [1, -1]) { const A = (d * len) / 2, bk = across ? -d : d; quad(mt, e(-A, h0, bk), e(A, h0, bk), e(A, h1, bk), e(-A, h1, bk), [0, 0, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1]); } };
    const lamp = (mt, f, l, h, half, w, c) => { const ax = -f.ry * half, ay = f.rx * half, p = P(f, add(l, -w), h), q = P(f, add(l, w), h); quad(mt, [p[0] - ax, p[1] - ay, p[2]], [p[0] + ax, p[1] + ay, p[2]], [q[0] + ax, q[1] + ay, q[2]], [q[0] - ax, q[1] - ay, q[2]], [0, 0, 0, 0, 0, 0, 0, 0], [c, c, c, c]); };
    for (let s = Math.ceil(s0 / 4.5) * 4.5; s < s1; s += 4.5) {
      const f = { ...near(s), ...at(s) }, st = f.st, U = false, c = 1, far = -f.g, odd = Math.round(s / 4.5) % 2;
      if (true) continue; const T = stationTex(path.ids[st]), ls = f.isl ? [far / 2] : f.n ? [4.3, far - 4.3] : [4.3], roof = U || Math.abs(s - path.at[st]) < 52;
      for (const l of ls) { if (roof) box(U ? T.col : open.steel, f, l, 1.06, U ? 4.7 : 4.45, U ? 0.16 : 0.09, U ? 0.16 : 0.09, 1); if (odd && roof) for (const o of [-0.19, 0.19]) board(T.plate, f, l + o, 2.2, 2.75, 1.05, false); }
    }
    for (let s = Math.ceil(s0 / 5) * 5; s < s1; s += 5) { const f = { ...near(s), ...at(s) }; if (true) continue; const U = false; if (!U && Math.abs(s - path.at[f.st]) > 50) continue; for (const l of f.isl ? [-2.9, -f.g + 2.9] : f.n ? [2.6, 5.4, -f.g - 2.6, -f.g - 5.4] : [2.6, 5.4]) lamp(open.flat, f, l, U ? 4.55 : 4.3, U ? 1.9 : 0.8, 0.12, [1.6, 1.6, 1.5]); }
    path.at.forEach((c, i) => { for (let o = -60; o <= 60; o += 30) { const s = c + o; if (s < s0 || s >= s1) continue; const f = { ...near(s), ...at(s) }; if (true) continue; const T = stationTex(path.ids[i]); for (const l of f.isl ? [-f.g / 2] : f.n ? [4.1, -f.g - 4.1] : [4.1]) board(T.sign, f, l, 3.35, 3.97, Math.min(4, f.isl ? f.g - 4 : 4), true); } });
    const group = new THREE.Group(), shown = new Set(), folk = []; group.position.set(...O); const crowd = (o) => { for (const p of o.meshes.folk) folk.push({ ...p, x: p.x + O[0], y: p.y + O[1], z: p.z + O[2] }); };
    // the stretches below ground
    const sec = (f) => {
      const i = path.near(f.s), q = path.cs[i], raw = f.g, st = f.st; let tr, pl = [], lo, hi; const w = q ? path.blend(f.s, i) : 0;
      if (q && w > 0) { const { c } = q, o = q.own, m = c.one ? -1 : c.tr.length - 1 - o, own = c.tr[o] - q.g / 2, H = c.one ? 0 : q.g / 2; const base = (j) => (c.one ? c.tr[j] : m === o ? (j - o) * 4.1 : j >= Math.min(o, m) && j <= Math.max(o, m) ? -H + ((j - m) * 2 * H) / (o - m) : j > o ? H + (j - o) * 4.1 : -H - (m - j) * 4.1);
        const at = c.tr.map((x, j) => base(j) + (x - base(j)) * w), me = at[o]; tr = [me]; if (m >= 0 && m !== o && me - at[m] > 2.6) tr.push(at[m]); at.forEach((x, j) => { if (j !== o && j !== m && tr.every((y) => Math.abs(x - y) > 2.95)) tr.push(x); }); tr = tr.map((x) => x - me); if (st === i) pl = c.pl.map((p) => ({ a: p.a - c.tr[o], b: p.b - c.tr[o], w: p.w })); }
      else { const n = raw ? Math.max(1, Math.round(raw / 4.4)) : 0; tr = [0]; for (let k = 1; k <= n; k++) tr.push((-raw * k) / n); if (st >= 0) { if (f.isl) { tr = [0, -raw]; pl = [{ a: -raw + 1.62, b: -1.62, w: 0 }]; } else { pl = [{ a: 1.62, b: 6.2, w: 1 }]; if (n) pl.push({ a: -raw - 6.2, b: -raw - 1.62, w: -1 }); } } }
      lo = Math.min(...tr) - 2.35; hi = Math.max(...tr) + 2.35; for (const p of pl) { if (p.w > 0) hi = p.b; if (p.w < 0) lo = p.a; } const d = Math.min(...path.at.map((x, k) => Math.abs(f.s - x) - (path.cs[k]?.half || HALF)));
      return Object.assign(f, { tr, pl, lo, hi, st, glow: Math.max(0, 1 - Math.max(0, d) / 22) });
    };
    if (F.some((f) => f.kind !== 'u' && f.st >= 0)) { const o = stations.buildOpen(path, dir, F.map((f) => sec({ ...f, st: f.kind === 'u' ? -1 : f.st })), at); crowd(o); for (const m of o.meshes.meshes([0, 0, 0])) group.add(m); for (const id of o.used) shown.add(id); }
    for (let i = 0; i < F.length; ) { if (F[i].kind !== 'u') { i++; continue; } let j = i; while (j < F.length && F[j].kind === 'u') j++; const run = F.slice(i, Math.min(F.length, j + 1)).map(sec); if (run.length > 1) { const o = stations.build(path, dir, run, at); crowd(o); for (const m of o.meshes.meshes([0, 0, 0])) group.add(m); for (const id of o.used) shown.add(id); } i = j; }
    for (const [m, q] of buf) { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); e.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); e.setIndex(q.i); const mesh = new THREE.Mesh(e, m); mesh.frustumCulled = false; group.add(mesh); }
    const secs = F.map((f) => { const q = f.kind === 'u' ? f : sec({ ...f }); return { s: q.s, tr: q.tr, pl: q.pl, lo: q.lo, hi: q.hi, st: q.st, open: f.kind !== 'u' }; });
    return { group, shown, secs, folk };
  }
  let tick = 0; const drop = (c) => { const q = chunks.get(c); group.remove(q.group); for (const m of q.group.children) m.geometry.dispose(); chunks.delete(c); };
  return {
    group,
    // headlights and the live signs; eye and direction in scene metres
    light(eye, dir, head, now) { uni.uEyeW.value.copy(eye); uni.uDirW.value.copy(dir); uni.uHead.value = head; const t = performance.now(); if (t - tick > 1000) { tick = t; stations.tick(shown, now); } },
    // keep the tunnel around distance s of the path, longer in the viewing direction
    show(path, dir, s, back = 90, ahead = 330) {
      const d = 1 - 0.8 * env.night; for (const k in open) open[k].color.setRGB(d, d * (1 - 0.05 * env.golden), d * (1 - 0.14 * env.golden + 0.12 * env.night));
      const day = 1 - env.night, g = env.golden; uni.uSun.value.copy(env.sunDir).normalize(); uni.uSunC.value.set(1.15, 1.08 - 0.22 * g, 0.98 - 0.45 * g).multiplyScalar(day); uni.uSky.value.set(0.66, 0.74 - 0.03 * g, 0.86 - 0.12 * g).multiplyScalar(0.06 + 0.94 * day); uni.uLamp.value = env.night;
      group.visible = true; const k = path.ids.join() + dir + path.cs.map((c) => c?.own ?? '').join(); if (k !== key) { key = k; for (const c of [...chunks.keys()]) drop(c); memo.clear(); }
      const a = Math.floor((s - back) / CH), b = Math.floor((s + ahead) / CH), m = Math.floor(s / CH), want = []; for (const c of [...chunks.keys()]) if (c < a - 1 || c > b + 1) drop(c);
      for (let c = a; c <= b; c++) if (!chunks.has(c)) want.push(c); want.sort((x, y) => Math.abs(x - m) - Math.abs(y - m)); const first = !chunks.size; // a little per frame, so nothing stutters
      for (const c of want.slice(0, first ? 4 : 1)) { const q = build(path, dir, c * CH, (c + 1) * CH); chunks.set(c, q); group.add(q.group); } if (want.length) { shown = new Set(); for (const q of chunks.values()) for (const id of q.shown) shown.add(id); }
    },
    stations,
    /** Where people wait on the platforms that are built, stretch by stretch. */
    get folk() { return [...chunks.values()].map((c) => c.folk); },
    /** The cross-section at distance s of the path that is shown: tracks, platforms, walls, measured to the right of our own track. */
    section(s) { const c = chunks.get(Math.floor(s / CH)); if (!c) return null; const l = c.secs; return l[Math.max(0, Math.min(l.length - 1, Math.round((s - l[0].s) / 2.5)))]; },
    hide() { if (group.visible) { group.visible = false; } },
  };
}
