// Close-up buses: open windows and doors, furnished interior, wheels in real arches, lamps, mirrors, bellows. Measurements from buses.js.
import { Face, halfSection, halfWidthAt, roof, rgb, sideDigits } from './geom.js';
import { HB, skinCut, faceWindow, lampOn } from './hero-geom.js';
import { M } from './ids.js';
import { H, KIND } from './ids.js';
import { busModel } from './fleet.js';
import { layerOf } from './ids.js';
import { SHAPES, ARTIC, articJoint } from './buses.js';

const C = { black: rgb('#0b0c0e'), dark: rgb('#1c1e21'), under: rgb('#232528'), roof: rgb('#d9dcdd'), bumper: rgb('#1d1f22'), grey: rgb('#8d9296'), wall: rgb('#c9ccce'), wall2: rgb('#7f868c'), white: rgb('#e8ebec'), rim: rgb('#c2c6c9'), yellow: rgb('#f2c21d'), floor: rgb('#3a3d42'), fold: rgb('#4b4f53'), pad: rgb('#23262a') };
const FRONT = [1, 0, 0], REAR = [0, 1, 0], SIDE = [0, 0, 0];
const decal = (key) => [layerOf(key) / 255, 0, 0];
const lean = (z, z0, z1, p) => Math.pow(Math.max(0, Math.min(1, (z - z0) / (z1 - z0))), p);

export function buildHeroBus(id, part = 'front') {
  const m = busModel(id), s = SHAPES[m.shape], b = new HB(), g = new HB(), L = m.len, k = m.artic ? L / 18.6 : 1, hw = s.w / 2, coach = !!s.floor, sec = halfSection(s.w, s.h, s.skirt, s.h - 0.42, s.e, 9);
  const dx = part === 'rear' ? -articJoint(id) : 0, at = (d) => L / 2 - d + dx, axles = m.artic ? ARTIC.axles.map((a) => a * k) : s.axles, doors = m.artic ? ARTIC.doors.map((d) => d.map((v) => v * k)) : s.doors;
  const jf = m.artic ? (ARTIC.joint - ARTIC.half) * k : L, jr = m.artic ? (ARTIC.joint + ARTIC.half) * k : L, d0 = part === 'rear' ? jr : 0, d1 = part === 'rear' ? L : jf, hasFront = part !== 'rear', hasRear = part === 'rear' || !m.artic;
  const xf = at(hasFront ? s.lean + s.plan + 0.16 : d0), xr = at(hasRear ? L - 0.30 : d1), inside = (a) => a > d0 && a < d1, ax = axles.filter(inside).map(at), drs = doors.filter((d) => inside(d[0])).map(([a, c]) => ({ x0: at(c), x1: at(a) }));
  const hi = hw - 0.075, fl = coach ? 1.5 : 0.40, zc = coach ? 3.33 : s.h - 0.42, xEnd = hasRear ? xr + (coach ? 0.9 : 1.15) : xr + 0.01, xi = hasFront ? xf + 0.12 : xf - 0.01;
  const archR = s.r + 0.10, za = s.r, archTop = za + archR + 0.03, band0 = s.sill - 0.05, band1 = s.top + 0.05, doorTop = coach ? 2.75 : s.top + 0.08, sun = [];
  const bandEnd = hasRear ? xr + (coach ? 0.9 : m.shape === 'lfs' ? 0.5 : 0.75) : xr, bandFront = xf - 0.02;
  // ---------------------------------------------------------------- sides
  for (const side of [1, -1]) {
    const right = side < 0, arches = ax.map((x) => ({ x0: x - archR - 0.02, x1: x + archR + 0.02, z0: s.skirt, z1: archTop, arch: x })), dh = right ? drs.map((d) => ({ ...d, z0: s.skirt + 0.02, z1: doorTop, door: 1 })) : [], wins = [];
    let segs = [[bandEnd + 0.06, bandFront - 0.04]]; for (const d of dh) segs = segs.flatMap(([p, q]) => (d.x1 + 0.05 <= p || d.x0 - 0.05 >= q ? [[p, q]] : [[p, d.x0 - 0.05], [d.x1 + 0.05, q]])).filter(([p, q]) => q - p > 0.35);
    for (const [p, q] of segs) { const n = Math.max(1, Math.round((q - p) / s.pane)), w = (q - p) / n; for (let i = 0; i < n; i++) { const first = hasFront && i === n - 1 && q > bandFront - 0.2; wins.push({ x0: p + i * w + 0.03, x1: p + (i + 1) * w - 0.03, z0: s.sill, z1: s.top, first }); } }
    const holes = [...arches, ...dh, ...wins];
    b.set(1); b.wall(side, hw, xr, xf, [{ z0: s.skirt, z1: band0, mat: M.BUS, col: SIDE }, { z0: band0, z1: band1, mat: M.BUS, col: SIDE }, { z0: band1, z1: s.h - 0.42, mat: M.BUS, col: SIDE }], [...holes, { x0: bandEnd, x1: bandFront, z0: band0, z1: band1 }]);
    b.wall(side, hw, bandEnd, bandFront, [{ z0: band0, z1: band1, mat: H.GLOSS, col: C.black }], holes);
    b.quad([xr, side * hw, s.skirt], [xf, side * hw, s.skirt], [xf, side * (hw - 0.05), s.skirt], [xr, side * (hw - 0.05), s.skirt], [0, 0, -1], C.black, H.RUBBER);
    for (const h of wins) {
      const drv = h.first; b.set(1).window(side, hw, h, 0.07, C.black, H.GLOSS, 0.014, hw - 0.007); b.set(drv ? 0.35 : 0.8).reveal(side, hw - 0.012, hi, h.x0, h.x1, h.z0, h.z1, C.wall2, H.LINER);
      g.set(1).panel(side, hw - 0.009, h.x0 + 0.01, h.x1 - 0.01, h.z0 + 0.01, h.z1 - 0.01, [coach ? 0.38 : drv ? 0.78 : 0.62, 0, 0], 0); if (!right) sun.push([h.x0, h.x1, h.z0, h.z1]);
      if (!coach && !drv) { b.set(1).box(h.x0 + 0.01, h.x1 - 0.01, Math.min(side * (hw - 0.03), side * (hw - 0.002)), Math.max(side * (hw - 0.03), side * (hw - 0.002)), h.z1 - 0.345, h.z1 - 0.315, C.black, H.GLOSS); }
      if (drv && !right && !coach) b.set(1).box((h.x0 + h.x1) / 2 - 0.012, (h.x0 + h.x1) / 2 + 0.012, hw - 0.03, hw - 0.004, h.z0, h.z1, C.black, H.GLOSS); // sliding driver's window
    }
    // wheel arches, wheels
    for (const h of arches) {
      const x = h.arch, y = side * hw, n = 18, arc = [], out = [], fix = (px, pz) => { const u = Math.max(Math.abs(px) / (archR + 0.02), pz / (archR + 0.03), 1e-3); return [px / u, pz / u]; }; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI, c = Math.cos(t), e = Math.sin(t); arc.push([x + archR * c, za + archR * e]); const [ox, oz] = fix(c, e); out.push([x + ox, za + oz]); }
      arc.unshift([x + archR, s.skirt]); out.unshift([h.x1, s.skirt]); arc.push([x - archR, s.skirt]); out.push([h.x0, s.skirt]);
      const P = (o, yy, r = 1) => o.map(([px, pz]) => [x + (px - x) * r, yy, pz > s.skirt ? za + (pz - za) * r : pz]); b.set(1).strip(P(out, y), P(arc, y), SIDE, M.BUS, false); b.strip(P(arc, y + side * 0.004), P(arc, y + side * 0.004, 0.965), C.black, H.RUBBER, false); b.set(0.5).strip(P(arc, y, 0.965), P(arc, side * (hw - 0.44), 0.965), C.under, H.CAST, false); b.set(0.3).panel(side, hw - 0.44, x - archR, x + archR, s.skirt - 0.05, archTop, C.under, H.CAST);
      const R = s.r, rear = !hasFront || x !== ax[0], Y = (a) => side * (hw - 0.03 - a), rr = R * 0.60; b.set(0.9, rear ? KIND.WHEEL : KIND.STEER, x, R);
      b.lathe(x, R, [[R * 0.96, Y(0.30)], [R, Y(0.26)], [R, Y(0.03)], [R * 0.965, Y(0.006)], [R * 0.80, Y(0.0)], [rr + 0.01, Y(0.022)]], 28, C.black, H.TYRE, R);
      b.lathe(x, R, rear ? [[rr + 0.012, Y(0.018)], [rr - 0.01, Y(0.022)], [rr - 0.02, Y(0.12)], [0.15, Y(0.14)], [0.13, Y(0.02)], [0.08, Y(-0.01)], [0, Y(-0.015)]] : [[rr + 0.012, Y(0.018)], [rr - 0.01, Y(0.022)], [rr - 0.03, Y(0.06)], [0.17, Y(0.015)], [0.10, Y(0.01)], [0.085, Y(-0.02)], [0, Y(-0.03)]], 28, C.rim, H.RIM, R);
      for (let q = 0; q < 10; q++) { const t = (q / 10) * 2 * Math.PI, e = 0.135 + (rear ? 0.03 : 0), px = x + e * Math.cos(t), pz = R + e * Math.sin(t), y0 = Y(rear ? 0.14 : 0.03), y1 = Y(rear ? 0.10 : -0.005); b.box(px - 0.012, px + 0.012, Math.min(y0, y1), Math.max(y0, y1), pz - 0.012, pz + 0.012, C.grey, H.RIM); }
      if (!rear) for (let q = 0; q < 8; q++) { const t = (q / 8) * 2 * Math.PI, px = x + 0.215 * Math.cos(t), pz = R + 0.215 * Math.sin(t), o = []; for (let i = 0; i < 9; i++) { const a = (i / 8) * 2 * Math.PI; o.push([px + 0.03 * Math.cos(a), Y(0.028), pz + 0.03 * Math.sin(a)]); } for (let i = 0; i < 8; i += 2) b.quad([px, Y(0.028), pz], o[i], o[i + 1], o[i + 2], [0, side, 0], C.black, H.CAST); }
    }
    // doors
    for (const d of dh) {
      const mid = (d.x0 + d.x1) / 2, zA = d.z0, yi = hw - 0.045; b.set(0.8).reveal(side, hw, hi, d.x0, d.x1, zA, doorTop, C.black, H.PLASTIC); b.set(1).box(d.x0 - 0.02, d.x1 + 0.02, -hw - 0.004, -hi, zA - 0.03, zA + 0.012, C.yellow, H.STEP);
      for (const [xa, xb, hinge, sg] of coach ? [[d.x0, d.x1, d.x1, -1]] : [[d.x0, mid, d.x0, 1], [mid, d.x1, d.x1, -1]]) {
        const q = { x0: xa + 0.055, x1: xb - 0.055, z0: zA + 0.10, z1: doorTop - 0.08 }; b.set(1, KIND.SWING, hinge, sg); g.set(1, KIND.SWING, hinge, sg);
        b.wall(side, yi, xa + 0.004, xb - 0.004, [{ z0: zA + 0.015, z1: doorTop, mat: H.GLOSS, col: C.black }], [q]); b.window(side, yi, q, 0.05, C.black, H.GLOSS, 0.012, yi - 0.012); b.reveal(side, yi, yi - 0.03, q.x0, q.x1, q.z0, q.z1, C.black, H.GLOSS); g.panel(side, yi - 0.014, q.x0, q.x1, q.z0, q.z1, [0.70, 0, 0], 0);
        const gx = hinge === xa ? xb - 0.10 : xa + 0.10; b.tube([[gx, -(yi - 0.03), zA + 0.8], [gx, -(yi - 0.09), zA + 0.84], [gx, -(yi - 0.09), zA + 1.45], [gx, -(yi - 0.03), zA + 1.49]], 0.014, 6, C.yellow, H.GLOSS);
        b.box(Math.min(hinge === xa ? xb : xa, (hinge === xa ? xb : xa) + (hinge === xa ? -0.012 : 0.012)), Math.max(hinge === xa ? xb : xa, (hinge === xa ? xb : xa) + (hinge === xa ? -0.012 : 0.012)), -yi - 0.008, -yi + 0.012, zA + 0.02, doorTop, C.black, H.RUBBER);
      }
      b.set(1).box(mid - 0.10, mid + 0.10, -hw - 0.02, -hw, doorTop + 0.03, doorTop + 0.06, C.white, M.DOORLED);
    }
    // reflectors, side turn lamps, access flaps, texts
    b.set(1); for (const q of [0.25, 0.55, 0.85]) { const x = xr + (xf - xr) * q; if (!ax.some((a) => Math.abs(a - x) < archR + 0.12) && !dh.some((d) => x > d.x0 - 0.1 && x < d.x1 + 0.1)) b.box(x - 0.055, x + 0.055, side > 0 ? hw : -hw - 0.012, side > 0 ? hw + 0.012 : -hw, s.skirt + 0.30, s.skirt + 0.345, C.yellow, M.AMBER); }
    if (hasRear) { b.panel(side, hw + 0.004, xr + 0.05, xr + 1.0, s.skirt + 0.30, s.skirt + 0.66, [0, 0, 0], M.GRILLE); }
    if (hasFront) {
      const xl = right ? (drs[0]?.x0 ?? xf) - 0.45 : xf - 0.55, zl = coach ? 1.55 : band0 - 0.36, free = !ax.some((a) => Math.abs(a - xl) < archR + 0.16); b.panel(side, hw + 0.004, xl - 0.15, xl + 0.15, free ? zl - 0.02 : band1 + 0.03, free ? zl + 0.28 : band1 + 0.33 > s.h - 0.42 ? s.h - 0.43 : band1 + 0.33, decal('mta'), M.DECAL);
      if (right && drs[0]) { const x1 = drs[0].x0 - 0.12; b.panel(side, hw - 0.022, x1 - 1.22, x1, s.top - 0.27, s.top - 0.05, C.black, M.DEST); b.box(x1 - 1.25, x1 + 0.03, -(hw - 0.026), -(hw - 0.12), s.top - 0.30, s.top - 0.02, C.black, H.PLASTIC); }
      sideDigits(b, side, hw + 0.004, xf - (right ? 2.9 : 0.9), band1 + 0.05, 0.13, 4, C.black, 1); const xs = at(4.6 * k); b.panel(side, hw + 0.004, xs - 0.18, xs + 0.18, band0 - 0.42, band0 - 0.06, decal('sbs'), M.SBSTEXT);
    }
  }
  // ---------------------------------------------------------------- roof, bottom, joint
  b.set(1); roof(b, sec, xr, xf, (i) => (i > 5 ? { col: C.roof, mat: H.PLASTIC } : { col: SIDE, mat: M.BUS })); b.set(0.25).quad([xr, -hw + 0.02, s.skirt + 0.02], [xf, -hw + 0.02, s.skirt + 0.02], [xf, hw - 0.02, s.skirt + 0.02], [xr, hw - 0.02, s.skirt + 0.02], [0, 0, -1], C.under, H.CAST);
  const unit = (dA, dB, wide, hgt, bus) => { b.set(1).bbox(at(dB), at(dA), -wide, wide, s.h - 0.16, s.h + hgt, bus ? SIDE : C.roof, bus ? M.BUS : H.PLASTIC, 0.07); if (!bus) { const x0 = at(dB) + 0.25, x1 = at(dA) - 0.25; b.quad([x0, -wide * 0.7, s.h + hgt + 0.006], [x1, -wide * 0.7, s.h + hgt + 0.006], [x1, wide * 0.7, s.h + hgt + 0.006], [x0, wide * 0.7, s.h + hgt + 0.006], [0, 0, 1], [0, 0, 1], M.GRILLE); } }, eq = m.roof;
  if (coach) { if (hasFront) unit(8.6, 10.4, 0.7, 0.03); } else if (!m.artic || hasRear) { const e = L - 0.5; if (eq === 'cng') unit(1.6, e - 2.6, 1.12, 0.34, 1); else if (eq === 'electric') unit(m.artic ? jr + 0.4 : 2.2, e - 2.5, 1.10, 0.27, 1); else if (eq === 'battery') unit(m.artic ? jr + 0.4 : 3.4, m.artic ? jr + 2.8 : 6.6, 1.08, 0.26, 1); unit(e - 2.2, e - 0.1, 1.05, 0.20); }
  if (m.artic && hasFront) { if (eq === 'electric') unit(2.2, jf - 1.0, 1.10, 0.27, 1); else unit(5.2, 7.2, 1.0, 0.16); }
  if (!coach && hasFront) b.bbox(at(3.0), at(2.3), -0.35, 0.35, s.h - 0.05, s.h + 0.06, C.roof, H.PLASTIC, 0.03);
  if (m.artic) {
    const O = (y, z0, z1, r) => { const o = []; for (const [cy, cz, a] of [[y - r, z1 - r, 0], [-y + r, z1 - r, 1], [-y + 0.05, z0 + 0.05, 2], [y - 0.05, z0 + 0.05, 3]]) for (let i = 0; i <= 3; i++) { const t = ((a + i / 3) * Math.PI) / 2, q = a < 2 ? r : 0.05; o.push([cy + q * Math.cos(t), cz + q * Math.sin(t)]); } return o; };
    const xe = hasFront ? xr : xf, d = hasFront ? -1 : 1, big = O(hw - 0.004, s.skirt + 0.01, s.h - 0.02, 0.36), hole = O(0.86, fl, zc - 0.10, 0.12), P = (o, x) => o.map(([y, z]) => [x, y, z]); b.set(0.6).strip(P(big, xe), P(hole, xe), C.dark, H.PLASTIC);
    if (!hasFront) { // folds between both halves; the vertex shader spreads the bend over them
      const N = 26, half = ARTIC.half * k; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, r0 = i & 1 ? 0.075 : 0.012, r1 = i & 1 ? 0.012 : 0.075, ring = (t, r) => P(O(hw - r, s.skirt + 0.05 + r, s.h - 0.03 - r, 0.34), -half + 2 * half * t), A = ring(t0, r0), B = ring(t1, r1);
        for (let j = 0; j < A.length; j++) { const n = (j + 1) % A.length, u = b.x.length; b.set(1, KIND.FOLD, 0, 0); b.quad(A[j], A[n], B[n], B[j], [0, 0, 1], C.fold, H.FOLD); for (let q = u; q < b.x.length; q += 4) { const px = b.p[(q / 4) * 3]; b.x[q + 2] = (px + half) / (2 * half); b.x[q] = Math.abs(px - A[0][0]) < 1e-5 ? (i & 1 ? 0.45 : 1) : i & 1 ? 1 : 0.45; } } }
    }
  }
  inside_(b, { m, s, k, hw, hi, fl, zc, coach, xi, xEnd, xf, xr, ax, drs, hasFront, hasRear, archR, doorTop, at });
  if (hasFront) front(b, g, s, m, at, sec, xf); if (hasRear) rear(b, g, s, m, at, sec, xr, L);
  return { solid: b, glass: g, tris: b.tris + g.tris, info: { folk: b.folk || [], dim: [hw, fl, s.h, L / 2], inn: [hi, fl, zc], xin: [xEnd - 0.01, hasFront ? at(1.9) : xi + 0.01], holes: sun, belly: s.skirt + 0.015, doorTop, face: 0, sideLed: 1 } };
}

const PROF = [[0.0, 0.40], [0.43, 0.40], [0.455, 0.43], [0.43, 0.46], [0.08, 0.44], [0.03, 0.56], [-0.05, 0.98], [-0.075, 1.0], [-0.10, 0.98], [-0.04, 0.42]];
function inside_(b, o) {
  const { m, s, k, hw, hi, fl, zc, coach, xi, xEnd, ax, drs, hasFront, hasRear, archR, at } = o, xDrv = hasFront ? at(1.95) : xi, rearAx = hasRear ? ax[0] !== undefined ? Math.max(...ax.filter((x) => x < (hasFront ? 0 : xi))) : xEnd : null, step = !coach && hasRear && !m.artic ? 0.36 : !coach && hasRear ? 0.36 : 0, xs = step ? rearAx + archR + 0.75 : xEnd;
  const floor = (x0, x1, z) => { if (x1 > x0) b.set(0.9).quad([x0, -hi, z], [x1, -hi, z], [x1, hi, z], [x0, hi, z], [0, 0, 1], C.floor, H.FLOOR); }; floor(xs, xi, fl + 0.002); if (step) { floor(xEnd, xs, fl + step); b.set(0.6).quad([xs, -hi, fl], [xs, hi, fl], [xs, hi, fl + step], [xs, -hi, fl + step], [1, 0, 0], C.yellow, H.STEP); }
  for (const side of [1, -1]) {
    const dh = side < 0 ? drs.map((d) => ({ ...d, z0: 0, z1: o.doorTop })) : [], x1 = xi - 0.05; b.set(0.9);
    b.wall(side, hi, xEnd, x1, [{ z0: fl, z1: s.sill - 0.001, mat: H.LINER, col: C.wall2 }, { z0: s.sill, z1: s.top, mat: H.LINER, col: C.wall }, { z0: s.top + 0.001, z1: zc - 0.12, mat: H.LINER, col: C.wall }], [...dh, { x0: xEnd + 0.05, x1, z0: s.sill, z1: s.top }]);
    const P = [[hi, zc - 0.12], [hi - 0.22, zc - 0.03], [hi - 0.27, zc - 0.012], [hi - 0.41, zc - 0.004], [0, zc]], Q = (i, col, mat, uv) => b.quad([xEnd, side * P[i][0], P[i][1]], [x1, side * P[i][0], P[i][1]], [x1, side * P[i + 1][0], P[i + 1][1]], [xEnd, side * P[i + 1][0], P[i + 1][1]], [0, -side, -1], col, mat, uv), n = Math.round((x1 - xEnd) / 0.8);
    Q(0, C.white, coach ? H.LINER : H.ADS, [[0, 0, 0, 0], [n, 0, 0, 0], [n, 1, 0, 0], [0, 1, 0, 0]]); Q(1, C.wall, H.LINER); Q(2, C.white, H.LAMPIN); Q(3, C.wall, H.LINER);
    b.set(1).tube([[xEnd + 0.4, side * (hi - 0.62), zc - 0.24], [xDrv - 0.4, side * (hi - 0.62), zc - 0.24]], 0.016, 6, C.yellow, H.GLOSS);
    // wheel housings
    for (const x of ax) if (!(step && x < xs) && !coach) b.set(0.7).bbox(Math.max(xEnd, x - archR - 0.05), Math.min(x1, x + archR + 0.05), ...(side > 0 ? [hi - 0.42, hi] : [-hi, -hi + 0.42]), fl, s.r * 2 + 0.14, C.wall2, H.PLASTIC, 0.04);
    // seats, two and two, looking forward
    let id = side > 0 ? 7 : 40; for (let x = xEnd + 0.55; x < xDrv - 1.0; x += coach ? 0.80 : 0.76) {
      if (dh.some((d) => x > d.x0 - 0.75 && x < d.x1 + 0.35)) continue; const nearAx = !coach && !(step && x < xs) && ax.some((a) => Math.abs(a - x - 0.2) < archR + 0.25); if (nearAx) continue;
      const z = step && x < xs ? fl + step : fl, w = 0.88, y0 = side > 0 ? hi - w - 0.02 : -hi + 0.02; b.set(1); for (const q of [0, 1]) { const ya = y0 + (q * w) / 2, yb = ya + w / 2; for (let i = 0; i + 1 < PROF.length; i++) b.quad([x + PROF[i][0], ya, z + PROF[i][1]], [x + PROF[i][0], yb, z + PROF[i][1]], [x + PROF[i + 1][0], yb, z + PROF[i + 1][1]], [x + PROF[i + 1][0], ya, z + PROF[i + 1][1]], [0.3, 0, 1], [1, 1, 1], H.SEAT, Array(4).fill([q + 0.5, 1, 0, q])); for (const y of [ya + 0.01, yb - 0.01]) { b.quad([x - 0.04, y, z + 0.42], [x + 0.44, y, z + 0.40], [x + 0.44, y, z + 0.46], [x + 0.05, y, z + 0.46], [0, 1, 0], [1, 1, 1], H.SEAT, Array(4).fill([q + 0.5, 1, 0, q])); b.quad([x - 0.05, y, z + 0.42], [x + 0.05, y, z + 0.46], [x - 0.05, y, z + 0.98], [x - 0.10, y, z + 0.98], [0, 1, 0], [1, 1, 1], H.SEAT, Array(4).fill([q + 0.5, 1, 0, q])); } }
      b.tube([[x + 0.2, side * (hi - w * 0.55), z], [x + 0.2, side * (hi - w * 0.55), z + 0.41]], 0.03, 6, C.grey, H.POLE); b.tube([[x - 0.08, side * (hi - w + 0.02), z + 0.98], [x - 0.08, side * (hi - w + 0.02), z + 1.05], [x - 0.10, side * (hi - w * 0.5), z + 1.06]], 0.013, 5, C.yellow, H.GLOSS);
      if (Math.round(x * 3) % 3 === 0) b.tube([[x - 0.10, side * (hi - w), z + 0.9], [x - 0.10, side * (hi - 0.62), zc - 0.24]], 0.015, 6, C.yellow, H.GLOSS);
      b.person(x + 0.13, side * (hi - 0.25), z, 0, id++, true); if (id % 2) b.person(x + 0.13, side * (hi - 0.68), z, 0, id + 100, true);
    }
  }
  if (!coach) for (const d of drs) { const x = (d.x0 + d.x1) / 2; for (const xx of [d.x0 - 0.05, d.x1 + 0.05]) b.set(1).tube([[xx, -hi + 0.5, fl], [xx, -hi + 0.5, zc - 0.02]], 0.017, 7, C.yellow, H.GLOSS); if (x < xDrv - 1) { b.person(x + 0.4, 0.05, fl, 1.9, 200, false); b.person(x - 0.35, -0.1, fl, -1.3, 202, false); } }
  if (hasRear) { b.set(0.9); const x = xEnd; b.quad([x, -hi, fl], [x, hi, fl], [x, hi, zc], [x, -hi, zc], [1, 0, 0], C.wall, H.LINER); }
  if (hasFront) { // driver
    const z = coach ? fl - 0.25 : fl + 0.12, x = at(coach ? 1.75 : 1.72), y = hw - 0.72; b.set(0.75).bbox(x - 0.30, x - 0.18, y - 0.24, y + 0.24, z + 0.45, z + 1.25, C.pad, H.PLASTIC, 0.04); b.bbox(x - 0.2, x + 0.28, y - 0.24, y + 0.24, z + 0.34, z + 0.47, C.pad, H.PLASTIC, 0.03); b.person(x - 0.05, y, z + 0.02, 0, 3, true, KIND.DRIVER);
    const sx = x + 0.55, ring = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * 2 * Math.PI; ring.push([sx + 0.10 * Math.cos(a) * 0.9, y + 0.23 * Math.sin(a), z + 0.78 + 0.20 * Math.cos(a)]); } b.tube(ring, 0.014, 6, C.black, H.PLASTIC); b.tube([[sx, y, z + 0.78], [sx + 0.2, y, z + 0.5]], 0.03, 6, C.black, H.PLASTIC);
    b.set(0.6).bbox(sx + 0.05, at(0.62), -hw + 0.35, hw - 0.12, fl + 0.05, z + 0.62, C.dark, H.PLASTIC, 0.05); if (!coach) { b.bbox(at(1.55), at(1.30), 0.0, 0.24, fl, fl + 1.02, C.grey, H.POLE, 0.03); b.set(0.9).box(x - 0.42, x - 0.40, 0.10, hi, fl, zc - 0.3, C.wall2, H.PLASTIC); }
    b.set(0.8).quad([x - 0.42, -hi, zc], [at(0.75), -hi, zc - 0.05], [at(0.75), hi, zc - 0.05], [x - 0.42, hi, zc], [0, 0, -1], C.wall, H.PLASTIC);
  }
}

function front(b, g, s, m, at, sec, xf) {
  const hw = s.w / 2, X = at(0) - 0.03, kind = s.front, Ht = s.h, coach = !!s.floor, round = kind === 'lf' || kind === 'mci';
  const f = new Face(b, { f: (y, z) => X - s.lean * lean(z, 0.75, Ht, kind === 'lfs' ? 1.5 : 1.25) - s.plan * Math.pow(Math.min(1, Math.abs(y) / hw), kind === 'lfs' ? 2.6 : 3.4) - 0.04 * lean(1.2 - z, 0, 0.9, 1), dir: 1, sec, zb: s.skirt, zt: Ht }), w = (z) => halfWidthAt(sec, z) * 0.985;
  const [w0, w1] = s.ws, [s0, s1] = s.sign, q = hw - 0.13, gap = kind === 'lfs' || kind === 'coach' ? 0.012 : 0.03, one = kind === 'lfs', H1 = one ? [{ y0: -q, y1: q, z0: w0, z1: w1 }] : [{ y0: gap, y1: q, z0: w0, z1: w1 }, { y0: -q, y1: -gap, z0: w0, z1: w1 }], zA = w0 - 0.05, zB = Math.min(Ht - 0.08, s1 + 0.07);
  const ys = [0, gap, 0.2, 0.42, 0.64, 0.84, 1.0, q, hw - 0.055, hw], zs = [s.skirt, 0.5, 0.7, 0.85, zA, w0, ...[0.2, 0.4, 0.6, 0.8].map((t) => w0 + (w1 - w0) * t), w1, s0, s1, zB]; for (const p of sec) if (p[1] > w1 - 0.3) zs.push(p[1]);
  let zz = [...new Set(zs.map((z) => +z.toFixed(3)))].sort((a, e) => a - e).filter((z) => z <= Ht); zz = zz.filter((z, i) => i === 0 || z - zz[i - 1] > 0.012 || z === w0 || z === w1); for (const h of H1) { h.y0 = +h.y0.toFixed(4); h.y1 = +h.y1.toFixed(4); }
  b.set(1); skinCut(f, ys, zz, H1, (y, z) => (z > zA && z < zB && Math.abs(y) < hw - 0.055 ? { col: C.black, mat: H.GLOSS } : { col: FRONT, mat: M.BUS }), () => ({ col: SIDE, mat: M.BUS }), xf);
  for (const h of H1) faceWindow(f, g, h, round ? 0.18 : one ? 0.12 : 0.07, 0.72, C.black, H.GLOSS, 0.012, 0.012, one ? 12 : 4); // the Nova LFS has a windshield in one piece
  const PL = H.PLASTIC, tubeOn = (pts, off, r, col, mat) => b.tube(pts.map(([y, z]) => f.P(y, z, off)), r, 6, col, mat);
  for (const t of [-1, 1]) { const y0 = t < 0 ? -0.62 : 0.30, y1 = y0 + 0.38; tubeOn([[y0, w0 - 0.02], [(y0 + y1) / 2, w0 + 0.30], [y1 - 0.02, w0 + 0.50]], 0.025, 0.010, C.black, PL); tubeOn([[y1 - 0.30, w0 + 0.12], [y1 + 0.10, w0 + 0.74]], 0.010, 0.009, C.black, H.RUBBER); }
  const sw = Math.min(1.02, w(s1) - 0.16); f.patch(-sw, sw, s0, s1, 0.004, C.black, M.DEST, 10, 2);
  // bumper with fog lamps, plate
  const B = (z, o) => { const r = []; for (let i = 0; i <= 14; i++) { const y = -(hw - 0.02) + (2 * (hw - 0.02) * i) / 14; r.push(f.P(y, z, o)); } return r; }, z0 = s.skirt - 0.03, z1 = s.skirt + 0.27; for (const [a, oa, c, oc] of [[z0, 0, z0 + 0.03, 0.055], [z0 + 0.03, 0.055, z1 - 0.10, 0.07], [z1 - 0.10, 0.07, z1 - 0.02, 0.05], [z1 - 0.02, 0.05, z1, 0]]) b.strip(B(a, oa), B(c, oc), C.bumper, PL, false);
  b.strip(B(z1 - 0.13, 0.072), B(z1 - 0.115, 0.072), C.black, PL, false); f.patch(-0.16, 0.16, s.skirt + 0.04, s.skirt + 0.20, 0.074, [0.93, 0.80, 0.35], PL);
  const lens = (y, z, r, t = H.LENS) => lampOn(f, y, z, r, t), small = (y, z, a, e, t) => { f.patch(y - a - 0.012, y + a + 0.012, z - e - 0.012, z + e + 0.012, 0.004, C.black, H.GLOSS); f.patch(y - a, y + a, z - e, z + e, 0.009, [1, 0, 0], t); };
  for (const t of [1, -1]) {
    const y = t * (hw - 0.34);
    if (kind === 'lfs') { f.patch(y - 0.17, y + 0.17, 0.60, 0.95, 0.003, C.dark, M.RPAINT, 3, 3); lens(y - t * 0.06, 0.82, 0.078); lens(y + t * 0.03, 0.665, 0.052); small(y + t * 0.115, 0.81, 0.022, 0.06, H.LENSA); }
    else if (coach) { f.patch(y - 0.26, y + 0.26, 0.74, 1.02, 0.003, C.dark, M.RPAINT, 4, 2); lens(y - 0.12, 0.88, 0.088); lens(y + 0.12, 0.88, 0.088); small(y, 1.06, 0.18, 0.018, H.LENSA); }
    else { f.patch(y - 0.25, y + 0.25, 0.64, 0.92, 0.003, C.dark, M.RPAINT, 4, 2); lens(y - 0.115, 0.78, 0.085); lens(y + 0.105, 0.78, 0.085); small(y, 0.615, 0.20, 0.016, H.LENSA); }
    small(t * 0.95 * (w(Ht - 0.12) - 0.08), Ht - 0.12, 0.05, 0.014, H.LENSA);
    const zm = coach ? 2.25 : 1.92, p = f.P(t * (hw - 0.12), coach ? 2.95 : 2.42), xm = p[0] + 0.30, ym = t * (hw + 0.17), arm = [p, [p[0] + 0.18, t * (hw + 0.02), p[2] + 0.05], [xm, ym, p[2] - 0.02], [xm, ym, zm + 0.18]]; b.tube(arm, 0.018, 7, C.black, PL); b.bbox(xm - 0.055, xm + 0.075, ym - 0.125, ym + 0.125, zm - 0.24, zm + 0.22, C.black, H.GLOSS, 0.03);
    for (const [za, zb] of [[-0.05, 0.20], [-0.215, -0.07]]) b.quad([xm - 0.059, ym - 0.10, zm + za], [xm - 0.059, ym + 0.10, zm + za], [xm - 0.059, ym + 0.10, zm + zb], [xm - 0.059, ym - 0.10, zm + zb], [-1, 0, 0], C.white, H.MIRROR);
  }
  if (!coach) { // bike rack for two, folded up against the front; shown on routes that have it
    const x0 = X + 0.10, x1 = X + 0.24, z0 = s.skirt + 0.20, z1 = z0 + 0.74, R = 0.016, st = C.grey, t = (p) => b.tube(p, R, 6, st, H.POLE); b.set(1, KIND.RACK);
    for (const y of [-0.62, -0.21, 0.21, 0.62]) t([[x0, y, z0], [x1 - 0.03, y, z0 + 0.05], [x1, y, z1]]); for (const [z, x] of [[z0, x0], [z1, x1], [z0 + 0.36, x1 - 0.02]]) t([[x, -0.66, z], [x, 0.66, z]]);
    for (const y of [-0.42, 0.42]) { b.bbox(x1 - 0.015, x1 + 0.02, y - 0.055, y + 0.055, z0 + 0.10, z1 - 0.06, C.dark, H.PLASTIC, 0.01); b.tube([[x1 + 0.03, y - 0.10, z0 + 0.12], [x1 + 0.05, y - 0.10, z0 + 0.55], [x1 + 0.03, y - 0.02, z0 + 0.60]], 0.012, 6, C.yellow, H.GLOSS); }
    for (const y of [-0.35, 0.35]) b.bbox(X - 0.02, x0 + 0.03, y - 0.03, y + 0.03, z0 - 0.05, z0 + 0.03, C.dark, H.CAST, 0.01); b.set(1);
  }
  for (const y of [-0.15, 0, 0.15]) small(y, Math.min(Ht - 0.07, s1 + 0.10), 0.03, 0.012, H.LENSA);
  f.patch(-0.13, 0.13, 0.70, 0.96, 0.004, decal('mta'), M.DECAL, 2, 2); f.digits(-0.62, w0 - 0.24, 0.12, 4, 0.004, C.black, 1);
}
function rear(b, g, s, m, at, sec, xr, L) {
  const hw = s.w / 2, X = at(L), Ht = s.h, coach = !!s.floor, f = new Face(b, { f: (y, z) => X + 0.10 * lean(z, 1.4, Ht, 1.6) + 0.12 * Math.pow(Math.min(1, Math.abs(y) / hw), 4), dir: -1, sec, zb: s.skirt, zt: Ht });
  const zz = [s.skirt, 0.6, 0.9, 1.2, 1.45, 1.8, 2.1, 2.4]; for (const p of sec) if (p[1] > 2.45) zz.push(p[1]); b.set(1); skinCut(f, [0, 0.3, 0.6, 0.85, 1.05, hw - 0.05, hw], [...new Set(zz.map((z) => +z.toFixed(3)))].sort((a, e) => a - e), [], () => ({ col: REAR, mat: M.BUS }), () => ({ col: SIDE, mat: M.BUS }), xr);
  f.patch(-0.84, 0.84, 0.62, 1.44, 0.004, C.dark, H.PLASTIC, 6, 3); f.patch(-0.78, 0.78, 0.68, 1.02, 0.009, [0, 0, 0], M.GRILLE, 6, 2); f.patch(-0.78, 0.78, 1.08, 1.38, 0.009, [0, 0, 0], M.GRILLE, 6, 2); for (const y of [-0.7, 0.7]) b.box(X - 0.03, X, y - 0.05, y + 0.05, 1.03, 1.07, C.grey, H.POLE);
  if (coach || m.shape === 'orion' || m.shape === 'lfs') f.patch(-0.85, 0.85, Ht - 1.42, Ht - 0.72, 0.006, C.black, H.OPGLASS, 6, 3);
  f.patch(-0.46, 0.46, Ht - 0.59, Ht - 0.31, 0.006, C.black, H.GLOSS, 4, 2); f.patch(-0.42, 0.42, Ht - 0.56, Ht - 0.34, 0.011, [0.5, 0, 0], M.DEST, 4, 2);
  const B = (z, o) => { const r = []; for (let i = 0; i <= 12; i++) r.push(f.P(-(hw - 0.03) + (2 * (hw - 0.03) * i) / 12, z, o)); return r; }, z0 = s.skirt - 0.03, z1 = s.skirt + 0.26; for (const [a, oa, c, oc] of [[z0, 0, z0 + 0.03, 0.055], [z0 + 0.03, 0.055, z1 - 0.04, 0.065], [z1 - 0.04, 0.065, z1, 0]]) b.strip(B(a, oa), B(c, oc), C.bumper, H.PLASTIC, false);
  const small = (y, z, a, e, t) => { f.patch(y - a - 0.012, y + a + 0.012, z - e - 0.012, z + e + 0.012, 0.004, C.black, H.GLOSS); f.patch(y - a, y + a, z - e, z + e, 0.009, [1, 0, 0], t); };
  for (const t of [1, -1]) { const y = t * (hw - 0.17); lampOn(f, y, 1.36, 0.066, H.LENSR); lampOn(f, y, 1.18, 0.066, H.LENSR); lampOn(f, y, 1.00, 0.066, H.LENSA); lampOn(f, y, 0.82, 0.05, H.OPGLASS); small(t * (hw - 0.42), Ht - 0.42, 0.08, 0.02, H.LENSR); } small(0, Ht - 0.24, 0.16, 0.014, H.LENSR);
  f.digits(0.42, s.skirt + 0.10, 0.13, 4, 0.070, C.white); f.patch(-1.12, -0.90, Ht - 0.98, Ht - 0.76, 0.004, decal('mta'), M.DECAL); f.patch(-0.50, -0.18, s.skirt + 0.07, s.skirt + 0.21, 0.068, [0.93, 0.80, 0.35], H.PLASTIC);
}

/** Where one can walk and sit in the front part of a bus, in its own metres (x forward from the middle, y to the left). */
export function busRoom(id) {
  const m = busModel(id), s = SHAPES[m.shape], L = m.len, k = m.artic ? L / 18.6 : 1, hw = s.w / 2, coach = !!s.floor, at = (d) => L / 2 - d, ax = (m.artic ? ARTIC.axles.map((a) => a * k) : s.axles), jf = m.artic ? (ARTIC.joint - ARTIC.half) * k : L, axles = ax.filter((a) => a < jf).map(at);
  const drs = (m.artic ? ARTIC.doors.map((d) => d.map((v) => v * k)) : s.doors).filter((d) => d[0] < jf).map(([a, c]) => ({ x0: at(c), x1: at(a) })), hi = hw - 0.075, fl = coach ? 1.5 : 0.40, zc = coach ? 3.33 : s.h - 0.42, xr = at(m.artic ? jf : L - 0.30), xEnd = m.artic ? xr + 0.01 : xr + (coach ? 0.9 : 1.15), xDrv = at(1.95), archR = s.r + 0.10;
  const step = !coach && !m.artic ? 0.36 : 0, xs = step ? Math.max(...axles.filter((x) => x < 0)) + archR + 0.75 : xEnd, seats = [], rows = []; let first = xEnd;
  for (const side of [1, -1]) { const dh = side < 0 ? drs : []; let n = side > 0 ? 7 : 40; for (let x = xEnd + 0.55; x < xDrv - 1.0; x += coach ? 0.80 : 0.76) { if (dh.some((d) => x > d.x0 - 0.75 && x < d.x1 + 0.35)) continue; if (!coach && !(step && x < xs) && axles.some((a) => Math.abs(a - x - 0.2) < archR + 0.25)) continue; first = Math.max(first, x + 0.5); rows.push([side, x - 0.1, x + 0.48]); n++; if (n % 2 === 0) seats.push({ u: x + 0.13, v: side * (hi - 0.68), z: step && x < xs ? fl + step : fl, h: 0 }); } }
  return { hw, hi, fl, zc, step, xs, x0: xEnd + 0.3, x1: at(1.2), drs, rows, seats, axles, arch: archR, driver: at(1.72) - 0.42, len: L, coach };
}
