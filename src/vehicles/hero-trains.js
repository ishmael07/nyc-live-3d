// Close-up subway cars: same measurements as trains.js, but with real openings, door leaves, a furnished interior, trucks and end equipment.
import { Face, halfWidthAt, roof, rgb, sideDigits } from './geom.js';
import { HB, rrect, skinCut, faceWindow, lampOn } from './hero-geom.js';
import { M } from './ids.js';
import { H, KIND } from './ids.js';
import { carClass } from './fleet.js';
import { FRONT } from './fronts.js';
import { layerOf } from './ids.js';
import { saloon, endwall, KIT } from './saloon.js';
import { lookOf, carLayout, solid, rim, rimCol, sidePaint } from './trains.js';

const C = { black: rgb('#0c0d0f'), dark: rgb('#1c1e21'), under: rgb('#2a2c2f'), rubber: rgb('#0b0b0b'), steel: rgb('#c6cacd'), steelDark: rgb('#8b9196'), rail: rgb('#c3c7ca'), yellow: rgb('#f2b91d'), white: rgb('#eceeee'), blue: rgb('#1a4c9c'), blue2: rgb('#0d3f94'), gold: rgb('#f5b81f'), wood: rgb('#7a5c3e'), hose: rgb('#101112'), cab: rgb('#565a5d'), chain: rgb('#a9aeb2') };
const decal = (key) => [layerOf(key) / 255, 0, 0];
const easeLean = (z, z0, z1, p) => Math.pow(Math.max(0, Math.min(1, (z - z0) / (z1 - z0))), p);

export function buildHeroCar(cls, cab) {
  const c = carClass(cls), L = lookOf(cls), b = new HB(), g = new HB(), y = carLayout(c, L, cab), { hx, hw, fl, zb, zw, sec, xf, xr, doorX, dw, dz0, dz1, holes, tc } = y;
  const S = rgb(L.steel), Rf = rgb(L.roof), W = rgb(L.walls), hi = hw - 0.085, zc = fl + 2.10, lastDoor = doorX[doorX.length - 1] + dw / 2, xc = cab ? Math.max(lastDoor + 0.22, xf - 1.45) : xf - 0.02, xb = xr + 0.02;
  const pole = L.yellow ? C.yellow : C.rail, pMat = L.yellow ? H.GLOSS : H.POLE, X = { c, L, b, g, cab, ...y, S, W, hi, zc, xc, xb, pole, pMat };
  // ---------------------------------------------------------------- outer walls
  const fz = L.flute[0], cuts = [zb, zw]; if (fz) cuts.push(fl + fz[0], fl + fz[1]);
  const stripes = L.stripe === 'r44' ? [[0.40, 0.62, C.blue2]] : []; for (const s of stripes) cuts.push(fl + s[0], fl + s[1]);
  const Z = [...new Set(cuts.map((z) => +z.toFixed(4)))].sort((p, q) => p - q), bands = [];
  for (let k = 0; k + 1 < Z.length; k++) { const m = (Z[k] + Z[k + 1]) / 2 - fl, st = stripes.find((s) => m > s[0] && m < s[1]); bands.push({ z0: Z[k], z1: Z[k + 1], mat: st ? H.GLOSS : fz && m > fz[0] && m < fz[1] ? M.FLUTE : M.STEEL, col: st ? st[2] : S }); }
  const wins = holes.filter((h) => !h.door);
  for (const s of [1, -1]) {
    b.set(1); b.wall(s, hw, xr, xf, bands, holes);
    if (L.bead) for (const [p, q] of solid(holes, xr, xf, fl + L.bead)) bar(b, s, hw, p, q, fl + L.bead, 0.022, 0.011, S); // the thick bead at waist height
    if (L.seam) for (const [p, q] of solid(holes, xr, xf, fl + 0.70)) b.panel(s, hw + 0.002, p, q, fl + 0.696, fl + 0.704, C.dark, M.PAINT);
    if (fz) for (const [p, q] of solid(holes, xr, xf, fl + fz[1])) bar(b, s, hw, p, q, fl + fz[1], 0.014, 0.008, S);
    bar(b, s, hw, xr, xf, zw + 0.03, 0.02, 0.022, S); // rain gutter
    b.quad([xr, s * hw, zb], [xf, s * hw, zb], [xf, s * (hw - 0.09), zb], [xr, s * (hw - 0.09), zb], [0, 0, -1], S, M.STEEL);
    for (const h of wins) {
      const col = h.cab ? C.cab : W; b.set(1).window(s, hw, h, 0.09, S, M.STEEL);
      b.set(h.cab ? 0.2 : 0.8).reveal(s, hw - 0.018, hi, h.x0, h.x1, h.z0, h.z1, col, h.cab ? M.PAINT : H.LINER);
      g.panel(s, hw - 0.016, h.x0 + 0.012, h.x1 - 0.012, h.z0 + 0.012, h.z1 - 0.012, [h.cab ? 0.42 : 0.80, 0, 0], 0);
      if (!h.cab && h.x1 - h.x0 > 0.7 && !L.stripe && L.led === 0) b.set(1).panel(s, hw - 0.010, h.x0 + 0.02, h.x1 - 0.02, h.z1 - 0.36, h.z1 - 0.335, C.rubber, H.RUBBER); // upper sash of the older cars
    }
    for (const h of holes) if (h.door) doorway(X, s, h);
    b.set(1); sidePaint(b, c, L, s, y, cab, C.blue, H.GLOSS); for (const h of wins) if (h.bar) b.box(h.x0, h.x1, Math.min(s * (hw - 0.02), s * (hw + 0.004)), Math.max(s * (hw - 0.02), s * (hw + 0.004)), h.bar - 0.035, h.bar, S, M.STEEL);
    // signs, numbers, logo
    const q = y.signAt, inWin = L.sideSign === 'window', ys = inWin ? hw - 0.030 : hw + 0.012; b.set(1);
    if (inWin) { b.box(q.x0 - 0.03, q.x1 + 0.03, Math.min(s * (ys - 0.10), s * (ys - 0.004)), Math.max(s * (ys - 0.10), s * (ys - 0.004)), q.z0 - 0.02, q.z1 + 0.02, C.dark, M.PAINT); if (L.kit) b.set(1).bbox(q.x0 - 0.05, q.x1 + 0.05, Math.min(s * (ys - 0.115), s * (ys - 0.012)), Math.max(s * (ys - 0.115), s * (ys - 0.012)), q.z0 - 0.045, q.z1 + 0.035, rgb('#8f9396'), H.PLASTIC, 0.012); if (!L.one) b.panel(s, ys - 0.002, q.x0 - 0.02, q.x1 + 0.02, q.z0 - 0.045, q.z0 - 0.005, C.steelDark, M.STEEL); }
    else { const F = (k, yy) => [[q.x0 - k, s * yy, q.z0 - k], [q.x1 + k, s * yy, q.z0 - k], [q.x1 + k, s * yy, q.z1 + k], [q.x0 - k, s * yy, q.z1 + k]]; b.strip(F(0.035, hw), F(0.028, hw + 0.016), C.black, H.GLOSS); b.strip(F(0.028, hw + 0.016), F(0, hw + 0.011), C.black, H.GLOSS); }
    b.panel(s, ys, q.x0, q.x1, q.z0, q.z1, C.black, M.SIDESIGN);
    const nx = lastDoor - dw - 0.1; sideDigits(b, s, hw + 0.004, s > 0 ? nx - 0.02 : nx - 0.30, fl + (L.bead || L.seam ? 0.56 : 0.72), 0.10, 4, C.black);
    if (cab) { const x = xf - 0.42, lo = L.flagLow; b.panel(s, hw + 0.004, x - 0.14, x + 0.14, fl + 0.50 + (L.led ? 0.24 : 0), fl + 0.78 + (L.led ? 0.12 : 0) + 0.0001, decal(lo ? 'flag' : 'mta'), M.DECAL); if (L.stripe !== 'r211') b.panel(s, hw + 0.004, x - 0.14, x + 0.14, fl + 1.68, fl + 1.96, decal(lo ? 'mta' : 'flag'), M.DECAL); }
    else b.panel(s, hw + 0.004, xr + 0.12, xr + 0.34, fl + 1.2, fl + 1.42, decal('mta'), M.DECAL);
  }
  // ---------------------------------------------------------------- roof
  b.set(1); roof(b, sec, xr, xf, (k) => (k > 2 ? { col: Rf, mat: M.ROOF } : { col: S, mat: M.STEEL }));
  const ac = (x0, x1, wide, hgt) => { const z1 = c.h + hgt; b.bbox(x0, x1, -wide, wide, c.h - 0.12, z1, Rf, M.PAINT, 0.03); const n = 3, lx = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * lx, r = lx * 0.36; for (let k = 0; k < 12; k++) { const p = (k / 12) * 2 * Math.PI, q = ((k + 1) / 12) * 2 * Math.PI; b.quad([x, 0, z1 + 0.008], [x + r * Math.cos(p), r * Math.sin(p), z1 + 0.006], [x + r * Math.cos(q), r * Math.sin(q), z1 + 0.006], [x, 0, z1 + 0.008], [0, 0, 1], [0, 0, 1], M.GRILLE); } } };
  const old75 = c.body > 20, acx = hx * 0.52, al = old75 ? 1.5 : 1.2; ac(-acx - al, -acx + al, old75 ? 0.72 : 0.62, old75 ? 0.08 : 0.06); ac(acx - al, acx + al, old75 ? 0.72 : 0.62, old75 ? 0.08 : 0.06);
  for (const x of [-0.9, 0.9]) b.bbox(x - 0.25, x + 0.25, -0.2, 0.2, c.h - 0.06, c.h + 0.07, Rf, M.PAINT, 0.02);
  if (cab) { b.tube([[xf - 1.0, 0.3, c.h - 0.04], [xf - 1.0, 0.3, c.h + 0.16]], 0.022, 6, C.white, H.GLOSS, true); if (L.roofBox) b.bbox(hx - 2.1, hx - 1.3, -0.35, 0.35, c.h - 0.07, c.h + 0.09, C.steelDark, M.PAINT, 0.02); }
  if (L.kit) saloon(X, L.kit); else interior(X); bulkheads(X); underfloor(X);
  end(X, -1, false); end(X, 1, cab);
  // ---------------------------------------------------------------- numbers for the shader
  const lg = dw * 0.25, sun = [...holes.filter((h) => h.door).flatMap((h) => [-1, 1].map((d) => { const m = (h.x0 + h.x1) / 2 + d * dw * 0.25; return [m - lg * 0.62, m + lg * 0.62, fl + 0.82, fl + 1.66]; })), ...wins.filter((h) => !h.cab).map((h) => [h.x0, h.x1, h.z0, h.z1])];
  const face = FRONT[cls]?.face ?? FRONT[c.name].face, shell = b.seal();
  return { solid: b, glass: g, tris: b.tris + g.tris, info: { shell, folk: b.folk || [], dim: [hw, fl, c.h, hx], inn: [hi, fl, zc], room: L.kit ? [' abc'.indexOf(L.kit), hi - 0.40, 0.084, fl + 1.885] : null, wall: L.kit ? rgb(KIT[L.kit].wall).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) : null, doors: L.kit ? [doorX[1] - doorX[0], doorX[0], dw / 2 + 0.1] : null, xin: [xb - 0.01, xc + 0.012], holes: sun, belly: zb, doorTop: dz1, face, sideLed: L.sideLed ?? (L.led ? 1 : 0) } };
}
// half-round moulding along the side
function bar(b, s, hw, x0, x1, z, r, d, col, mat = M.STEEL) {
  const P = [[0, -r], [d * 0.8, -r * 0.6], [d, 0], [d * 0.8, r * 0.6], [0, r]], N = [[0.3, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0.3, 1]].map(([a, q]) => { const l = Math.hypot(a, q); return [0, (s * a) / l, q / l]; });
  for (let i = 0; i < 4; i++) b.quad([x0, s * (hw + P[i][0]), z + P[i][1]], [x1, s * (hw + P[i][0]), z + P[i][1]], [x1, s * (hw + P[i + 1][0]), z + P[i + 1][1]], [x0, s * (hw + P[i + 1][0]), z + P[i + 1][1]], [0, s, 0], col, mat, null, [N[i], N[i], N[i + 1], N[i + 1]]);
}

function doorway({ cab, doorX, b, g, c, L, S, W, hw, hi, fl, dw, dz1, pole, pMat }, s, h) {
  const lastX = doorX[doorX.length - 1], mid = (h.x0 + h.x1) / 2, lw = dw / 2, yo = hw - 0.045, yi = hw - 0.072, dc = L.stripe === 'r211' && cab && h.x1 > lastX ? S.map((v, i) => v * [0.60, 0.62, 0.92][i]) : S.map((v) => v * 0.97);
  // jambs, header, sill
  b.set(0.75).reveal(s, hw, yo + 0.004, h.x0, h.x1, h.z0, h.z1, S, M.STEEL); b.set(0.7).reveal(s, yi - 0.002, hi, h.x0, h.x1, h.z0, h.z1, W, H.LINER);
  b.set(1); b.box(h.x0 - 0.02, h.x1 + 0.02, Math.min(s * (hw + 0.035), s * (hi - 0.02)), Math.max(s * (hw + 0.035), s * (hi - 0.02)), fl - 0.055, fl - 0.004, rgb(L.sill ?? '#9aa0a4'), H.STEP);
  for (const x of [h.x0, h.x1]) { const d = x < mid ? -1 : 1, wd = c.name === 'R179' ? 0.06 : 0.035; b.box(Math.min(x, x + d * wd), Math.max(x, x + d * wd), s > 0 ? hw : -hw - 0.007, s > 0 ? hw + 0.007 : -hw, fl - 0.02, dz1 + 0.03, S, M.STEEL); }
  bar(b, s, hw, h.x0 - 0.05, h.x1 + 0.05, dz1 + 0.045, 0.02, 0.028, S);
  for (const d of [-1, 1]) {
    const e0 = mid + d * 0.001, e1 = mid + d * lw, xa = Math.min(e0, e1), xb = Math.max(e0, e1), gw = lw * 0.60, g0 = (xa + xb) / 2 - gw / 2, q = { x0: g0, x1: g0 + gw, z0: fl + 0.82, z1: fl + 1.66 };
    b.set(0.92, KIND.LEAF, mid, lw); g.set(1, KIND.LEAF, mid, lw);
    b.wall(s, yo, xa, xb, [{ z0: h.z0, z1: h.z1, mat: H.DOOR, col: dc }], [q]); b.window(s, yo, q, 0.075, dc, H.DOOR, 0.018, yo - 0.010);
    b.wall(s, yi, xa, xb, [{ z0: h.z0, z1: h.z1, mat: H.DOOR, col: dc }], [q]); b.reveal(s, yo - 0.012, yi, q.x0, q.x1, q.z0, q.z1, C.rubber, H.RUBBER);
    g.panel(s, yo - 0.010, q.x0 + 0.01, q.x1 - 0.01, q.z0 + 0.01, q.z1 - 0.01, [0.80, 0, 0], 0);
    const r = mid + d * 0.017; b.box(Math.min(e0, r), Math.max(e0, r), Math.min(s * (yi - 0.003), s * (yo + 0.006)), Math.max(s * (yi - 0.003), s * (yo + 0.006)), h.z0, h.z1, C.rubber, H.RUBBER, 'zZ');
    b.quad([e0, s * yi, h.z0], [e0, s * yo, h.z0], [e0, s * yo, h.z1], [e0, s * yi, h.z1], [-d, 0, 0], C.rubber, H.RUBBER);
    b.panel(s, yo + 0.003, (xa + xb) / 2 - 0.09, (xa + xb) / 2 + 0.09, fl + 0.70, fl + 0.735, C.white, M.PAINT); if (L.kit) b.panel(-s, -(yi - 0.003), (xa + xb) / 2 - 0.15, (xa + xb) / 2 + 0.15, fl + 0.735, fl + 0.773, C.white, H.ADS, [[0, 0, -1, 0], [1, 0, -1, 0], [1, 1, -1, 0], [0, 1, -1, 0]]); // warning label
  }
  b.set(1);
  if (L.doorLed) for (const x of [h.x0 - 0.045, h.x1 + 0.045]) b.panel(s, hw + 0.008, x - 0.012, x + 0.012, fl + 0.72, fl + 1.72, C.white, M.DOORLED);
  else if (L.lightBelow) for (const x of [h.x0 + 0.1, h.x1 - 0.1]) b.box(x - 0.05, x + 0.05, s > 0 ? hw - 0.03 : -hw - 0.012, s > 0 ? hw + 0.012 : -hw + 0.03, dz1 - 0.035, dz1 - 0.002, C.gold, M.AMBER);
  else b.box(mid - 0.055, mid + 0.055, s > 0 ? hw : -hw - 0.03, s > 0 ? hw + 0.03 : -hw, dz1 + 0.075, dz1 + 0.105, C.gold, M.AMBER);
  // inside: grab handles beside the opening
  if (!L.kit) for (const x of [h.x0 - 0.05, h.x1 + 0.05]) b.tube([[x, s * hi, fl + 0.95], [x, s * (hi - 0.05), fl + 0.98], [x, s * (hi - 0.05), fl + 1.55], [x, s * hi, fl + 1.58]], 0.014, 6, pole, pMat);
}

function interior(X) {
  const { b, g, c, L, S, W, hw, hx, hi, fl, zc, xb, xc, xf, xr, holes, doorX, dw, dz1, gaps, pole, pMat, cab } = X, A = c.div === 'A', zs = fl + 1.94, fc = rgb(L.floorCol), A1 = rgb(L.seatA), seatT = { n: 0 };
  b.set(1); const fx = 12; for (let i = 0; i < fx; i++) { const p = xb + ((xc - xb) * i) / fx, q = xb + ((xc - xb) * (i + 1)) / fx; for (const [y0, y1, a0, a1] of [[-hi, -hi + 0.5, 0.35, 1], [-hi + 0.5, hi - 0.5, 1, 1], [hi - 0.5, hi, 1, 0.35]]) { const u = b.x.length; b.quad([p, y0, fl], [q, y0, fl], [q, y1, fl], [p, y1, fl], [0, 0, 1], fc, H.FLOOR); for (let k = u; k < b.x.length; k += 4) b.x[k] = Math.abs(b.p[(k / 4) * 3 + 1] - y0) < 1e-6 ? a0 : a1; } }
  b.set(0.95);
  for (const s of [1, -1]) {
    b.wall(s, hi, xb, xc, [{ z0: fl, z1: fl + 0.12, mat: H.LINER, col: C.dark }, { z0: fl + 0.12, z1: zs, mat: H.LINER, col: W }], holes);
    // cove with advertising, light strip, ceiling
    const P = [[hi, zs], [hi - 0.24, zc - 0.03], [hi - 0.29, zc - 0.012], [hi - 0.45, zc - 0.004], [hi - 0.50, zc], [0, zc]], n = Math.round((xc - xb) / 0.72);
    b.quad([xb, s * P[0][0], P[0][1]], [xc, s * P[0][0], P[0][1]], [xc, s * P[1][0], P[1][1]], [xb, s * P[1][0], P[1][1]], [0, -s, -1], C.white, H.ADS, [[0, 0, 0, 0], [n, 0, 0, 0], [n, 1, 0, 0], [0, 1, 0, 0]]);
    b.quad([xb, s * P[1][0], P[1][1]], [xc, s * P[1][0], P[1][1]], [xc, s * P[2][0], P[2][1]], [xb, s * P[2][0], P[2][1]], [0, -s, -1], W, H.LINER);
    for (let x = xb + 0.05; x < xc - 0.3; x += 1.5) { const e = Math.min(xc - 0.03, x + 1.44); b.quad([x, s * P[2][0], P[2][1]], [e, s * P[2][0], P[2][1]], [e, s * P[3][0], P[3][1]], [x, s * P[3][0], P[3][1]], [0, 0, -1], C.white, H.LAMPIN); }
    b.quad([xb, s * P[2][0], P[2][1] + 0.004], [xc, s * P[2][0], P[2][1] + 0.004], [xc, s * P[3][0], P[3][1] + 0.004], [xb, s * P[3][0], P[3][1] + 0.004], [0, 0, -1], C.steelDark, H.LINER);
    b.quad([xb, s * P[3][0], P[3][1]], [xc, s * P[3][0], P[3][1]], [xc, 0, zc], [xb, 0, zc], [0, 0, -1], W, H.LINER);
    // seats
    const rows = gaps.map(([p, q]) => [p + 0.10, q - 0.10]); rows.unshift([xb + 0.06, doorX[0] - dw / 2 - 0.10]); if (!cab && xc - doorX[doorX.length - 1] - dw / 2 > 0.8) rows.push([doorX[doorX.length - 1] + dw / 2 + 0.10, xc - 0.06]);
    rows.forEach(([p, q], k) => {
      if (q - p < 0.85) return; const old = !L.led, end = k === 0 || k === rows.length - 1;
      if (L.ell && q - p > 2.4) { const t = (s > 0) === (k % 2 === 0) ? 1 : -1, pair = t > 0 ? q - 0.62 : p + 0.62; bench(X, s, t > 0 ? p : pair + 0.42, t > 0 ? pair - 0.42 : q, true); cross2(X, s, pair, t); cross2(X, s, pair + t * 0.50, -t); }
      else bench(X, s, p, q, L.alt, L.gold && end ? 1 : 0);
      if (!old) for (const [x, d] of [[p, -1], [q, 1]]) { // screen at the seat end, with the grab rail running into the ceiling
        const xx = x + d * 0.03; b.set(0.9).box(xx - 0.012, xx + 0.012, Math.min(s * (hi - 0.44), s * hi), Math.max(s * (hi - 0.44), s * hi), fl + 0.34, fl + 1.12, S, H.PARTITION, 'xX');
        for (const e of [-0.012, 0.012]) b.quad([xx + e, s * hi, fl + 0.34], [xx + e, s * (hi - 0.44), fl + 0.34], [xx + e, s * (hi - 0.44), fl + 1.12], [xx + e, s * hi, fl + 1.12], [e, 0, 0], S, H.PARTITION, [[0, 0, 0, 0], [0.44, 0, 0, 0], [0.44, 0.78, 0, 0], [0, 0.78, 0, 0]]);
        b.tube([[xx, s * (hi - 0.44), fl + 0.30], [xx, s * (hi - 0.44), fl + 1.12], [xx, s * (hi - 0.50), fl + 1.5], [xx, s * (hi - 0.44), zc - 0.01]], 0.016, 6, pole, pMat);
      } else if (!L.ell || k % 2 === 0) for (const x of [p, q]) b.tube([[x, s * (hi - 0.45), fl], [x, s * (hi - 0.45), zc - 0.01]], 0.016, 6, pole, pMat);
      b.set(1).tube([[p, s * (hi - 0.44), fl + 1.82], [q, s * (hi - 0.44), fl + 1.82]], 0.015, 6, pole, pMat); // long rail overhead
      // passengers sitting here
      const n = Math.floor((q - p) / 0.46); if (!L.ell || q - p < 2.4) for (let i = 0; i < n; i++) if ((i * 7 + k * 3 + (s > 0 ? 1 : 0)) % 2 === 0) b.person(p + (i + 0.5) * ((q - p) / n), s * (hi - 0.24), fl, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1 + ((k * 31 + i * 7 + (s > 0 ? 50 : 0)) % 97), true); else if (i < n - 3) b.person((s > 0) === (k % 2 === 0) ? p + (i + 0.5) * 0.46 : q - (i + 0.5) * 0.46, s * (hi - 0.24), fl, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1 + ((k * 31 + i * 7 + (s > 0 ? 50 : 0)) % 97), true);
      if (L.led && !L.stripe && s > 0 === (k % 2 === 0) && !end) b.set(1).panel(-s, -(hi - 0.006), (p + q) / 2 - 0.75, (p + q) / 2 + 0.75, zs - 0.145, zs - 0.02, C.black, H.LEDMAP, [[-0.75, -0.6, 0, 0], [0.75, -0.6, 0, 0], [0.75, 0.6, 0, 0], [-0.75, 0.6, 0, 0]].map(([a, d]) => [a + 0.75, d, 0, 0]));
      if (L.stripe === 'r211' && !end) for (const m of [0.28, 0.72]) { const x = p + (q - p) * m; b.set(1).panel(-s, -(hi - 0.012), x - 0.34, x + 0.34, fl + 1.72, fl + 1.92, C.black, H.SCREEN, [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [0, 1, 0, 0]]); }
    });
  }
  // poles in the middle, standing passengers
  doorX.forEach((x, k) => { b.set(1); if (cab && x > xc) return;
    if (L.loop) { b.tube([[x, 0, fl], [x, 0, fl + 0.75]], 0.018, 8, pole, pMat); for (const s of [1, -1]) b.tube([[x, 0, fl + 0.75], [x + s * 0.06, 0, fl + 0.86], [x + s * 0.075, 0, fl + 1.1], [x + s * 0.06, 0, fl + 1.5], [x, 0, fl + 1.62]], 0.015, 6, pole, pMat); b.tube([[x, 0, fl + 1.62], [x, 0, zc]], 0.018, 8, pole, pMat); }
    else b.tube([[x, 0, fl], [x, 0, zc]], 0.018, 8, pole, pMat);
    b.person(x + 0.22, 0.16, fl, 2.6 + k, 101 + k * 5, false); if (k % 2 === 0) b.person(x - 0.30, -0.18, fl, 0.5 + k * 1.7, 104 + k * 6, false); b.person(x + (k % 2 ? 0.55 : -0.62), k % 2 ? 0.36 : -0.30, fl, k * 2.1, 140 + k * 3, false);
  });
  for (const [p, q] of gaps) for (const x of c.body > 20 ? [p + (q - p) * 0.33, p + (q - p) * 0.67] : [(p + q) / 2]) b.set(1).tube([[x, 0, fl], [x, 0, zc]], 0.018, 8, pole, pMat);
}
function bulkheads(X) { // the ends of the room: a wall with a windowed door
  const { b, c, L, S, W, hx, hi, fl, zc, xb, xc, xf, holes, cab } = X;
  for (const [x, d] of [[xc, 1], [xb, -1]]) {
    if (c.gangway && !(cab && d > 0)) continue; const back = d > 0 && cab, win = { y0: -0.24, y1: 0.24 }; if (L.kit) endwall(X, L.kit, x, d, back); b.set(0.85);
    const Q = (y0, y1, z0, z1, col, mat, xx = x) => b.quad([xx, y0, z0], [xx, y1, z0], [xx, y1, z1], [xx, y0, z1], [-d, 0, 0], col, mat), wz = fl + 0.95, wt = fl + 1.70;
    const sw = hi - 0.14, side = !back; // windows beside the door only at the blind end
    if (!L.kit) {
    for (const s of [1, -1]) { const y0 = Math.min(s * 0.42, s * hi), y1 = Math.max(s * 0.42, s * hi); if (side) { const a = s * 0.50, e = s * sw, z0 = fl + 1.0, z1 = fl + 1.68; Q(y0, y1, fl, z0, W, H.LINER); Q(y0, y1, z1, zc, W, H.LINER); Q(Math.min(s * 0.42, a), Math.max(s * 0.42, a), z0, z1, W, H.LINER); Q(Math.min(e, s * hi), Math.max(e, s * hi), z0, z1, W, H.LINER); } else Q(y0, y1, fl, zc, W, H.LINER); }
    Q(-0.42, 0.42, fl + 1.95, zc, W, H.LINER); Q(-0.42, 0.42, fl, wz, back ? W : S, back ? H.LINER : H.DOOR); Q(-0.42, 0.42, wt, fl + 1.95, back ? W : S, back ? H.LINER : H.DOOR); for (const s of [1, -1]) Q(Math.min(s * 0.24, s * 0.42), Math.max(s * 0.24, s * 0.42), wz, wt, back ? W : S, back ? H.LINER : H.DOOR);
    for (const s of [1, -1]) Q(s * 0.40 - 0.006, s * 0.40 + 0.006, fl, fl + 1.95, C.dark, M.PAINT, x - d * 0.004); b.box(Math.min(x - d * 0.05, x), Math.max(x - d * 0.05, x), 0.28, 0.32, fl + 0.88, fl + 1.02, C.rail, H.POLE); }
    if (back) { // the cab side of the same wall, unlit
      b.set(0.10); const xx = x + 0.03; for (const [y0, y1, z0, z1] of [[-hi, -0.24, fl, zc], [0.24, hi, fl, zc], [-0.24, 0.24, fl, wz], [-0.24, 0.24, wt, zc]]) b.quad([xx, y0, z0], [xx, y1, z0], [xx, y1, z1], [xx, y0, z1], [1, 0, 0], C.cab, M.PAINT);
      b.set(0.12); for (const s of [1, -1]) b.wall(s, hi, xx, xf, [{ z0: fl, z1: zc + 0.1, mat: M.PAINT, col: C.cab }], holes); b.set(0.08).quad([xx, -hi, fl], [hx - 0.06 - L.plan, -hi, fl], [hx - 0.06 - L.plan, hi, fl], [xx, hi, fl], [0, 0, 1], C.dark, M.PAINT); b.quad([xx, -hi, zc], [xf + 0.12, -hi * 0.8, zc], [xf + 0.12, hi * 0.8, zc], [xx, hi, zc], [0, 0, -1], C.cab, M.PAINT);
      const py = -hi * 0.60; b.set(0.22); b.bbox(xf - 0.24, xf + 0.02, -hi + 0.03, -0.42, fl + 0.55, fl + 0.88, C.dark, M.PAINT, 0.03); // desk
      b.set(0.45).box(xf - 0.20, xf - 0.08, py - 0.16, py + 0.14, fl + 0.885, fl + 0.90, C.black, H.SCREEN); b.bbox(xc + 0.10, xc + 0.24, py - 0.2, py + 0.2, fl + 0.45, fl + 1.0, C.dark, M.PAINT, 0.04);
      b.person(Math.min(xc + 0.42, xf - 0.62), py, fl + 0.06, 0, 3, true, KIND.DRIVER);
    }
  }
}
const PROFILE = [[0.03, 0.335], [0.44, 0.365], [0.475, 0.415], [0.45, 0.452], [0.30, 0.438], [0.12, 0.428], [0.065, 0.50], [0.028, 0.80], [0.018, 0.872], [0, 0.875]]; // distance from the wall, height
function bench({ b, L, hi, fl, S }, s, x0, x1, alt = 0, second = 0) { // seats along the wall
  const n = Math.max(1, Math.round((x1 - x0) / 0.455)), last = PROFILE.length - 1, N = PROFILE.map((_, i) => { const a = PROFILE[Math.max(0, i - 1)], e = PROFILE[Math.min(last, i + 1)], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1; return [0, (-s * Math.abs(e[1] - a[1])) / l, Math.abs(e[0] - a[0]) / l]; });
  b.set(1); for (let i = 0; i < last; i++) { const [d0, z0] = PROFILE[i], [d1, z1] = PROFILE[i + 1], y0 = s * (hi - 0.004 - d0), y1 = s * (hi - 0.004 - d1), u = i === 0 ? 0.35 : 1; b.ax[0] = u; b.quad([x0, y0, fl + z0], [x1, y0, fl + z0], [x1, y1, fl + z1], [x0, y1, fl + z1], [0, -s, 1], [1, 1, 1], H.SEAT, [[0, 0, alt ? 1 : 0, second], [n - 0.001, 0, alt ? 1 : 0, second], [n - 0.001, 1, alt ? 1 : 0, second], [0, 1, alt ? 1 : 0, second]], [N[i], N[i], N[i + 1], N[i + 1]]); }
  b.set(0.8); for (const x of [x0, x1]) for (let i = 1; i < last; i++) b.quad([x, s * hi, fl + PROFILE[i][1]], [x, s * (hi - PROFILE[i][0]), fl + PROFILE[i][1]], [x, s * (hi - PROFILE[i + 1][0]), fl + PROFILE[i + 1][1]], [x, s * hi, fl + PROFILE[i + 1][1]], [x === x0 ? -1 : 1, 0, 0], [1, 1, 1], H.SEAT, Array(4).fill([(x === x0 ? 0 : n - 1) + 0.5, 1, alt ? 1 : 0, second]));
  if (!L.led) { b.set(0.45); b.box(x0 + 0.05, x1 - 0.05, Math.min(s * (hi - 0.30), s * hi), Math.max(s * (hi - 0.30), s * hi), fl + 0.02, fl + 0.34, S, M.STEEL, 'zZ'); } // heater box; the newer seats hang from the wall
}
function cross2({ b, hi, fl, S }, s, x, t) { // two seats across the car, looking to t
  const w = 0.92, last = PROFILE.length - 1; b.set(1);
  b.at(x - t * 0.24, s * (hi - w / 2), 0, t > 0 ? 0 : Math.PI, () => { for (let i = 0; i < last; i++) { const [d0, z0] = PROFILE[i], [d1, z1] = PROFILE[i + 1]; for (const k of [0, 1]) b.quad([d0, (k - 1) * w / 2, fl + z0], [d0, k * w / 2, fl + z0], [d1, k * w / 2, fl + z1], [d1, (k - 1) * w / 2, fl + z1], [1, 0, 1], [1, 1, 1], H.SEAT, Array(4).fill([k + 0.5, 1, 1, 0])); }
    b.quad([-0.012, -w / 2, fl + 0.3], [-0.012, w / 2, fl + 0.3], [-0.012, w / 2, fl + 0.875], [-0.012, -w / 2, fl + 0.875], [-1, 0, 0], [1, 1, 1], H.SEAT, Array(4).fill([1.5, 1, 1, 0])); b.set(0.5).box(0.02, 0.32, -w / 2 + 0.04, w / 2 - 0.04, fl + 0.02, fl + 0.34, S, M.STEEL, 'zZ'); });
  b.person(x - t * 0.02, s * (hi - 0.24), fl, t > 0 ? 0 : Math.PI, 60 + Math.round(Math.abs(x) * 13) + (s > 0 ? 7 : 0), true); b.person(x - t * 0.02, s * (hi - 0.70), fl, t > 0 ? 0 : Math.PI, 61 + Math.round(Math.abs(x) * 17) + (s > 0 ? 5 : 0), true);
}

function underfloor({ b, c, L, hx, hw, zb, tc }) {
  const T = rgb(L.truck), light = L.seam ? 1 : 0; b.set(0.3).box(-hx + 0.1, hx - 0.1, -hw + 0.09, hw - 0.09, zb - 0.06, zb, C.under, H.CAST, 'Z');
  // equipment boxes, different on both sides
  const room = tc - 1.75; let k = 0;
  for (const s of [1, -1]) { let x = -room; const sizes = s > 0 ? [1.5, 0.7, 1.9, 0.5, 1.2, 0.9, 1.6, 0.8] : [0.8, 1.7, 1.1, 0.6, 2.0, 0.7, 1.3, 1.0]; let i = 0;
    while (x < room - 0.3) { const l = Math.min(sizes[i++ % 8], room - x), d = 0.34 + 0.16 * ((k * 0.618) % 1), y0 = hw * 0.32, y1 = hw - 0.13 - 0.05 * (k % 2), z0 = zb - 0.06 - d, col = k % 3 === 1 ? C.under : k % 3 === 2 ? rgb('#3a3d40') : C.dark, sy = (a, e) => (s > 0 ? [a, e] : [-e, -a]); k++;
      b.set(0.85).bbox(x, x + l - 0.09, ...sy(y0, y1), z0, zb - 0.06, col, k % 4 ? H.CAST : M.PAINT, 0.018);
      if (l > 0.6) { if (k % 2) { b.panel(s, y1 + 0.004, x + 0.10, x + l - 0.19, z0 + 0.07, zb - 0.14, [0, 0, 0], M.GRILLE); } else { b.box(x + 0.07, x + l - 0.16, ...sy(y1, y1 + 0.012), z0 + 0.05, zb - 0.12, col, M.PAINT); for (const q of [0.25, 0.7]) b.box(x + l * q, x + l * q + 0.05, ...sy(y1 + 0.01, y1 + 0.03), z0 + 0.09, z0 + 0.13, C.steelDark, M.STEEL); } }
      x += l; }
    b.set(0.6).tube([[-room - 0.4, s * (hw - 0.16), zb - 0.10], [room + 0.4, s * (hw - 0.16), zb - 0.10]], 0.022, 6, C.dark, H.CAST); b.tube([[-room - 0.4, s * (hw - 0.23), zb - 0.13], [room + 0.4, s * (hw - 0.23), zb - 0.13]], 0.016, 6, C.steelDark, H.CAST);
  }
  b.set(0.7); b.tube([[-0.9, 0.25, zb - 0.32], [0.9, 0.25, zb - 0.32]], 0.17, 12, C.dark, H.CAST, true); // air tank
  // trucks
  const R = 0.43, wb = 1.04, ga = 0.7175;
  for (const tx of [-tc, tc]) {
    for (const d of [-1, 1]) {
      const ax = tx + d * wb; b.set(0.75, KIND.WHEEL, ax, R); b.lathe(ax, R, [[0.075, -ga - 0.02], [0.075, ga + 0.02]], 10, C.steelDark, H.CAST);
      for (const s of [1, -1]) { const y = (a) => s * (ga + a); b.lathe(ax, R, [[R + 0.028, y(-0.035)], [R + 0.026, y(-0.012), H.TREAD], [R + 0.002, y(0.006), H.TREAD], [R - 0.004, y(0.10), H.TREAD, C.rail], [R - 0.02, y(0.112), H.CAST], [R - 0.075, y(0.112)], [R - 0.095, y(0.075)], [0.17, y(0.055)], [0.13, y(0.115)], [0.0, y(0.12)]], 24, rgb('#4a4541'), H.CAST, R); for (let q = 0; q < 6; q++) { const a = (q / 6) * 2 * Math.PI, px = ax + 0.09 * Math.cos(a), pz = R + 0.09 * Math.sin(a); b.box(px - 0.012, px + 0.012, Math.min(y(0.11), y(0.135)), Math.max(y(0.11), y(0.135)), pz - 0.012, pz + 0.012, C.steelDark, H.CAST); } }
      b.set(0.6).tube([[ax - d * 0.42, -0.46, 0.50], [ax - d * 0.42, 0.30, 0.50]], 0.21, 12, C.dark, H.CAST, true); b.bbox(ax - 0.17, ax + 0.17, 0.30, 0.52, 0.27, 0.62, C.dark, H.CAST, 0.04); // motor and gear case
    }
    b.set(0.6).bbox(tx - 0.22, tx + 0.22, -0.98, 0.98, 0.42, 0.68, T, H.CAST, 0.03); b.bbox(tx - 0.30, tx + 0.30, -0.35, 0.35, 0.62, zb - 0.06, C.dark, H.CAST, 0.03);
    for (const s of [1, -1]) {
      const sy = (a, e) => (s > 0 ? [a, e] : [-e, -a]), y0 = 0.90, y1 = 1.02; b.set(0.95);
      const beam = light ? [[-1.32, 0.42, 0.52], [-1.1, 0.40, 0.58], [-0.6, 0.38, 0.60], [-0.32, 0.30, 0.56], [0.32, 0.30, 0.56], [0.6, 0.38, 0.60], [1.1, 0.40, 0.58], [1.32, 0.42, 0.52]] : [[-1.38, 0.47, 0.60], [-1.18, 0.45, 0.66], [-0.82, 0.42, 0.66], [-0.48, 0.27, 0.54], [0.48, 0.27, 0.54], [0.82, 0.42, 0.66], [1.18, 0.45, 0.66], [1.38, 0.47, 0.60]];
      b.plate(beam.map(([x, a, e]) => [tx + x, a, e]), ...sy(y0, y1), T, H.CAST);
      for (const d of [-1, 1]) { const ax = tx + d * wb; b.bbox(ax - 0.16, ax + 0.16, ...sy(y0 - 0.02, y1 + 0.05), R - 0.13, R + 0.10, T, H.CAST, 0.03); b.tube([[ax, s * (y1 + 0.04), R], [ax, s * (y1 + 0.085), R]], 0.09, 12, C.dark, H.CAST, true); // journal boxes
        for (const q of [-0.25, 0.25]) b.tube([[ax + q, s * 0.965, R + (light ? 0.0 : 0.02)], [ax + q, s * 0.965, R + 0.24]], 0.05, 8, C.dark, H.SPRING); b.bbox(ax - 0.33, ax + 0.33, ...sy(y0, y1), R + 0.22, R + 0.29, T, H.CAST, 0.015);
        b.bbox(ax + d * 0.47, ax + d * 0.54, ...sy(0.70, 0.84), 0.20, 0.62, C.dark, H.CAST, 0.01); } // brake shoe
      if (light) b.tube([[tx, s * 0.96, 0.52], [tx, s * 0.96, zb - 0.06]], 0.17, 12, C.rubber, H.FOLD); else { for (const q of [-0.14, 0.14]) b.tube([[tx + q, s * 0.965, 0.46], [tx + q, s * 0.965, zb - 0.16]], 0.075, 10, C.dark, H.SPRING); b.bbox(tx - 0.26, tx + 0.26, ...sy(0.86, 1.06), zb - 0.17, zb - 0.06, T, H.CAST, 0.015); }
      b.tube([[tx + 0.42, s * 1.04, 0.44], [tx + 0.50, s * 1.05, zb - 0.08]], 0.03, 8, C.steelDark, H.TREAD); // damper
      // wooden beam with the contact shoe for the third rail
      b.set(1).bbox(tx - 0.86, tx + 0.86, ...sy(1.09, 1.15), 0.30, 0.42, C.wood, H.WOOD, 0.01); for (const q of [-0.7, 0.7]) b.bbox(tx + q - 0.04, tx + q + 0.04, ...sy(1.0, 1.10), 0.30, 0.46, C.dark, H.CAST, 0.01);
      b.bbox(tx - 0.10, tx + 0.10, ...sy(1.15, 1.21), 0.20, 0.42, C.dark, H.CAST, 0.01); b.plate([[tx - 0.15, 0.175, 0.195], [tx - 0.10, 0.165, 0.20], [tx + 0.10, 0.165, 0.20], [tx + 0.15, 0.175, 0.195]], ...sy(1.19, 1.34), C.rail, H.TREAD); b.tube([[tx + 0.12, s * 1.18, 0.36], [tx + 0.35, s * 1.10, 0.30], [tx + 0.6, s * 0.95, 0.62], [tx + 0.5, s * 0.8, zb - 0.1]], 0.018, 6, C.hose, H.RUBBER);
    }
  }
}

function end(X, dir, cab) {
  const { b, g, c, L, S, W, hw, fl, zb, sec, xf, xr, hx, hi, pole } = X, kind = cab ? L.face : 'blind', Ht = c.h, xe = dir > 0 ? xf : xr, Xe = dir * hx, bend = kind === 'ntt' ? 1.7 : kind === 'r211' ? 1.5 : 2.2;
  const f = new Face(b, { f: cab ? (y, z) => Xe - L.lean * easeLean(z, fl + 0.55, Ht, bend) - L.plan * Math.pow(Math.min(1, Math.abs(y) / hw), 4) : (y) => Xe - dir * 0.05 * Math.pow(Math.abs(y) / hw, 4), dir, sec, zb, zt: Ht }), w = (z) => halfWidthAt(sec, z) * 0.985;
  const mat = cab ? H.FACE : H.SKIN, col = S, big = kind === 'r211', A = c.div === 'A';
  // openings
  const FR = cab ? FRONT[c.name] : null, dw = cab ? FR.door[0] : 0.24, wi = 0.52, wo = hw - 0.22, H1 = [];
  if (cab) { H1.push({ y0: -dw, y1: dw, z0: fl + FR.door[1], z1: fl + FR.door[2], r: FR.door[3], t: 0.34 }); for (const [y0, y1, z0, z1, r] of FR.win) H1.push({ y0, y1, z0: fl + z0, z1: fl + z1, r, t: 0.34 }); }
  else { H1.push({ y0: -dw, y1: dw, z0: fl + 0.94, z1: fl + 1.72, r: 0.09, t: 0.75 }); if (!c.gangway) for (const s of [1, -1]) H1.push({ y0: Math.min(s * wi, s * wo), y1: Math.max(s * wi, s * wo), z0: fl + 1.0, z1: fl + 1.68, r: 0.08, t: 0.75 }); }
  if (c.gangway && !cab) H1[0] = { y0: -0.78, y1: 0.78, z0: fl - 0.02, z1: fl + 2.02, open: 1 };
  const ys = [0, 0.12, dw, 0.37, wi, (wi * 2 + wo) / 3, (wi + 2 * wo) / 3, wo, (wo + hw) / 2, hw - 0.04, hw]; if (cab) { ys.length = 0; ys.push(0, 0.12, dw, 0.37, 0.48, ...FR.win.flatMap((h) => [Math.abs(h[0]), Math.abs(h[1]), Math.abs(h[0] * 2 + h[1]) / 3, Math.abs(h[0] + 2 * h[1]) / 3]), (hw + 1.28) / 2, hw - 0.04, hw); } else if (c.gangway) ys.push(0.78);
  const zs = [zb, fl - 0.02, fl + 0.12, fl + 0.3, fl + 0.5, fl + 0.7, ...H1.flatMap((h) => [h.z0, h.z1]), fl + 1.15, fl + 1.4, fl + 1.6]; for (const p of sec) if (p[1] > fl + 1.9) zs.push(p[1]); zs.push(fl + 1.98, fl + 2.02);
  let zz = [...new Set(zs.map((z) => +Math.min(z, Ht).toFixed(3)))].sort((p, q) => p - q); zz = zz.filter((z, i) => i === 0 || z - zz[i - 1] > 0.012 || H1.some((h) => Math.abs(h.z0 - z) < 0.002 || Math.abs(h.z1 - z) < 0.002));
  for (const h of H1) { h.z0 = +h.z0.toFixed(3); h.z1 = +h.z1.toFixed(3); h.y0 = +h.y0.toFixed(4); h.y1 = +h.y1.toFixed(4); }
  const rc = cab ? rimCol(FR.face, S) : S; b.set(1); skinCut(f, ys, zz, H1, col, mat); f.wrap(xe, () => ({ col: rc, mat: cab ? H.GLOSS : mat })); if (cab && ((FR.face > 0 && FR.face <= 3) || big)) rim(b, f, sec, fl, Ht, rc, H.GLOSS);
  for (const h of H1) if (!h.open) faceWindow(f, g, h, h.r, h.t, col, mat);
  const n4 = (p, q) => [Math.min(p, q), Math.max(p, q)], box = (x0, x1, y0, y1, z0, z1, k, m, e = 0.01) => b.bbox(...n4(x0, x1), ...n4(y0, y1), z0, z1, k, m, e);
  const rail = (y, za, zc, off = 0.055, r = 0.013) => { const p = f.P(y, za, 0), q = f.P(y, zc, 0), P = f.P(y, za + 0.05, off), Q = f.P(y, zc - 0.05, off); b.tube([p, [P[0], y, za + 0.01], P, Q, [Q[0], y, zc - 0.01], q], r, 6, C.rail, H.POLE); };
  // shared end equipment: step plate, coupler, hoses
  b.set(1); const xs = Xe - dir * 0.10; b.quad([xs, -0.46, fl - 0.035], [Xe + dir * 0.13, -0.46, fl - 0.035], [Xe + dir * 0.13, 0.46, fl - 0.035], [xs, 0.46, fl - 0.035], [0, 0, 1], C.steelDark, H.STEP);
  const full = FR?.step === 'full', aw = cab ? (full ? hw * 0.965 : 0.60) : 0.5, yellow = c.name === 'R44' && cab, at = yellow ? C.yellow : full ? rgb('#3a3d40') : rgb('#6c7175'), am = full || yellow ? M.PAINT : M.STEEL;
  for (let k = 0; k < 3; k++) ridge(b, f, aw, fl - 0.225 + k * 0.064, 0.044, dir, Xe, at, am, full ? 0.09 : 0.11);
  if (full) b.quad([f.f(aw, fl) + 0.02, -aw, fl - 0.028], [Xe + 0.085, 0, fl - 0.028], [f.f(aw, fl) + 0.02, aw, fl - 0.028], [xe, 0, fl - 0.028], [0, 0, 1], C.dark, M.PAINT);
  b.set(0.7); box(Xe - dir * 0.95, Xe + dir * 0.04, -0.12, 0.12, 0.56, 0.80, C.under, H.CAST, 0.02);
  if (cab) { // automatic coupler with its electric contacts box
    b.set(0.95); box(Xe + dir * 0.02, Xe + dir * 0.13, -0.20, 0.20, 0.54, 0.86, C.under, H.CAST, 0.025); b.quad([Xe + 0.134, -0.17, 0.57], [Xe + 0.134, 0.17, 0.57], [Xe + 0.134, 0.17, 0.83], [Xe + 0.134, -0.17, 0.83], [1, 0, 0], C.steelDark, H.TREAD);
    b.tube([[Xe + 0.13, -0.09, 0.71], [Xe + 0.20, -0.09, 0.71], [Xe + 0.25, -0.09, 0.71]], [0.055, 0.045, 0.012], 10, C.steelDark, H.TREAD); b.tube([[Xe + 0.137, 0.09, 0.71], [Xe + 0.139, 0.09, 0.71]], [0.062, 0.004], 12, C.black, M.PAINT);
    box(Xe - 0.02, Xe + 0.12, -0.24, 0.24, 0.34, 0.51, C.dark, M.PAINT, 0.02); for (const y of [-0.12, 0, 0.12]) b.box(Xe + 0.12, Xe + 0.126, y - 0.05, y + 0.05, 0.37, 0.48, C.steelDark, M.STEEL);
    for (const s of [1, -1]) { b.tube([[Xe - 0.25, s * 0.42, fl - 0.24], [Xe - 0.05, s * 0.44, 0.60], [Xe - 0.02, s * 0.36, 0.42], [Xe - 0.05, s * 0.26, 0.50]], 0.022, 7, C.hose, H.RUBBER); b.set(0.8); box(Xe - 0.55, Xe - 0.18, s * 0.62, s * 0.95, 0.30, fl - 0.27, C.under, H.CAST, 0.02); }
  } else for (const s of [1, -1]) { // jumper cables and sprung barriers to the next car
    b.set(0.8).tube([[Xe - dir * 0.02, s * 0.62, fl - 0.12], [Xe + dir * 0.12, s * 0.62, fl - 0.42], [Xe + dir * 0.17, s * 0.62, fl - 0.46]], 0.028, 7, C.hose, H.RUBBER); b.tube([[Xe - dir * 0.02, s * 0.74, fl - 0.12], [Xe + dir * 0.13, s * 0.74, fl - 0.36], [Xe + dir * 0.17, s * 0.74, fl - 0.38]], 0.02, 7, C.hose, H.RUBBER);
    if (!c.gangway) for (const z of [0.42, 0.78, 1.14]) b.set(0.9).tube([[Xe - dir * 0.03, s * (hw - 0.14), fl + z], [Xe + dir * 0.165, s * (hw - 0.14), fl + z]], 0.032, 7, C.steelDark, H.SPRING);
  }
  if (!cab) {
    if (c.gangway) { // open gangway with folds, lit like the inside
      const x1 = Xe + dir * 0.17, g0 = 0.78, za = fl - 0.02, zt = fl + 2.02, N = 5; for (let i = 0; i < N; i++) for (const o of [0, 1]) { const p = xe + dir * 0.02 + ((x1 - xe - dir * 0.02) * (i + o * 0.5)) / N, q = xe + dir * 0.02 + ((x1 - xe - dir * 0.02) * (i + 0.5 + o * 0.5)) / N, r0 = o ? 0.05 : 0, r1 = o ? 0 : 0.05, U = (x, r) => [[x, -g0 - r, za - r], [x, g0 + r, za - r], [x, g0 + r, zt + r], [x, -g0 - r, zt + r]]; b.set(0.8).strip(U(p, r0), U(q, r1), C.under, H.FOLD); }
      b.set(1).quad([xe - dir * 0.05, -0.7, fl + 0.006], [x1, -0.7, fl + 0.006], [x1, 0.7, fl + 0.006], [xe - dir * 0.05, 0.7, fl + 0.006], [0, 0, 1], C.steelDark, H.STEP); return;
    }
    b.set(1); for (const s of [1, -1]) { f.patch(s * 0.41 - 0.012, s * 0.41 + 0.012, fl, fl + 1.96, 0.006, C.steelDark, M.STEEL); rail(s * 0.47, fl + 0.55, fl + 1.35); } f.patch(-0.42, 0.42, fl + 1.95, fl + 1.98, 0.006, C.steelDark, M.STEEL); b.box(...n4(Xe, Xe + dir * 0.04), 0.27, 0.32, fl + 0.80, fl + 0.94, C.rail, H.POLE); return;
  }
  // ---------------------------------------------------------------- front of the train
  const lens = (y, z, r, k) => lampOn(f, y, z, r, k === 'w' ? H.LENS : H.LENSR, k === 'w' ? [0.30, 0.31, 0.32] : [0.62, 0.64, 0.66], k === 'd' ? 1 : 0);
  if (FR.roll) { const [y, z, s] = FR.roll, o = big ? -0.006 : -0.016; b.set(1); f.patch(y - s, y + s, fl + z - s, fl + z + s, o, C.black, M.BULLET, 3, 3); if (!big) { const w0 = FR.win[1] ?? FR.win[0], y0 = Math.max(...FR.win.map((q) => q[0])); f.patch(y0 + 0.012, w0[1] > 0 ? w0[1] - 0.012 : -w0[0] - 0.012, fl + w0[2] + 0.012, fl + w0[3] - 0.012, -0.024, C.black, M.PAINT, 3, 3); } }
  if (FR.led) { const [z, s] = FR.led; b.set(1); f.patch(-s - 0.035, s + 0.035, fl + z - s - 0.03, fl + z + s + 0.03, 0.004, [0.09, 0.09, 0.095], M.RPAINT, 2, 1); f.patch(-s, s, fl + z - s, fl + z + s, 0.010, [0, 0, 1], M.BULLET, 2, 2); }
  if (FR.dest) { const [z, y, e] = FR.dest; f.patch(-y - 0.03, y + 0.03, fl + z - e - 0.025, fl + z + e + 0.025, 0.004, C.black, M.RPAINT, 3, 1); f.patch(-y, y, fl + z - e, fl + z + e, 0.010, C.black, M.DEST, 3, 1); }
  for (const [y, z, r, k] of FR.lamps) lens(y, fl + z, r, k);
  if (big) for (const s of [1, -1]) for (let k = 0; k < 6; k++) { const q = (k - 2.5) * 0.085; lampOn(f, s * (1.0 - 0.625 * q), fl + 0.42 - 0.78 * q, 0.026, H.LENS, [0.05, 0.05, 0.055]); lampOn(f, s * (1.055 - 0.625 * q), fl + 0.376 - 0.78 * q, 0.013, H.LENSR, [0.05, 0.05, 0.055]); }
  const n8 = (o) => { b.set(1); if (FR.flag) { const [y, z, w2] = FR.flag; f.patch(y - w2, y + w2, fl + z - w2, fl + z + w2, o, decal('flag'), M.DECAL, 2, 1); } if (FR.logo) { const [y, z, r] = FR.logo; f.patch(y - r, y + r, fl + z - r, fl + z + r, o, [0.93, 0.94, 0.94], H.DISC, 2, 2); f.patch(y - r * 0.68, y + r * 0.12, fl + z - r * 0.02, fl + z + r * 0.78, o + 0.004, decal('mta'), M.DECAL); } if (FR.num) { const [y, z, h] = FR.num; f.digits(y, fl + z, h, 3, o, C.white); } }; n8(FR.roll || FR.led ? 0.005 : -0.014);
  if (!FR.roll && !FR.led && !FR.dest) f.patch(FR.win[0][0] + 0.012, FR.win[0][1] - 0.012, fl + FR.win[0][2] + 0.012, fl + FR.win[0][3] - 0.012, -0.022, C.black, M.PAINT, 3, 3);
  if (big) f.patch(-0.07, 0.07, fl + 0.20, fl + 0.34, 0.006, decal('mta'), M.DECAL);
  // raised surround of the end door, hand rails and hinges
  if (FR.frame) { const [q, z1] = FR.frame, pth = [[-q, 0.0], [-q, z1 - 0.09], [-q + 0.03, z1 - 0.025], [-q + 0.10, z1], [q - 0.10, z1], [q - 0.03, z1 - 0.025], [q, z1 - 0.09], [q, 0.0]]; b.tube(pth.flatMap(([y, z], i) => (i === 1 ? [[y, z * 0.35], [y, z * 0.7], [y, z]] : i === 7 ? [[y, z1 * 0.7], [y, z1 * 0.35], [y, z]] : [[y, z]])).map(([y, z]) => f.P(y, fl + z, 0.004)), 0.022, 6, S, M.PAINT); }
  const hr = FR.frame ? FR.frame[0] + 0.035 : 0.47; for (const s of [1, -1]) { b.set(1); rail(s * hr, fl + 0.24, fl + 0.72, 0.045, 0.010); rail(s * hr, fl + 1.0, fl + 1.52, 0.045, 0.010); if (FR.step === 'full' && FR.led) rail(s * (hw - 0.10), fl + 0.95, fl + 1.75, 0.035, 0.010); }
  // wiper in front of the operator, hanging from above
  { const [y, z] = FR.wiper, w0 = FR.win[0], zt = Math.min(fl + z, Ht - 0.25); b.set(1); b.tube([f.P(y, zt, 0.012), f.P(y + 0.03, zt - 0.05, 0.03), f.P(y + 0.17, fl + (w0[2] + w0[3]) / 2 + 0.06, 0.014)], 0.010, 5, C.black, H.RUBBER); b.tube([f.P(y + 0.10, zt - 0.16, 0.007), f.P(y + 0.23, fl + w0[2] + 0.30, 0.007)], 0.008, 4, C.black, H.RUBBER); b.tube([f.P(y, zt, -0.01), f.P(y, zt, 0.02)], 0.022, 8, C.black, H.GLOSS, true); }
  // rubber straps across the door, meeting in the middle
  b.set(1); b.box(f.P(0.30, fl + 0.8)[0], f.P(0.30, fl + 0.8)[0] + 0.03, 0.29, 0.32, fl + 0.78, fl + 0.92, C.rail, H.POLE);
  const strap = [0.62, 0.92, 1.24]; for (const z of strap) { const o = []; for (let k = -4; k <= 4; k++) { const q = k / 4; o.push(f.P(q * (hr - 0.02), fl + z - 0.30 * (1 - Math.abs(q)) - 0.03 * Math.sin(Math.PI * Math.abs(q)), 0.035 + 0.05 * (1 - q * q))); } b.tube(o, 0.011, 5, [0.17, 0.17, 0.175], H.RUBBER); }
  b.tube([f.P(0, fl + strap[0] - 0.31, 0.085), f.P(0, fl + strap[2] - 0.29, 0.085)], 0.010, 5, [0.17, 0.17, 0.175], H.RUBBER);
  if (FR.gates) for (const s of [1, -1]) { // folding gates tied back beside the door
    const O = (y, z) => f.P(s * y, fl + z, 0.06); for (const z of [0.06, 0.46, 0.88]) b.tube([O(0.84, z), O(1.24, z)], 0.013, 5, C.steelDark, H.POLE); for (let k = 0; k < 5; k++) { const y0 = 0.84 + k * 0.10; b.tube([O(y0, 0.06), O(y0, 0.88)], 0.010, 5, C.steelDark, H.POLE); if (k < 4) { b.tube([O(y0, 0.10), O(y0 + 0.10, 0.46)], 0.007, 4, C.steelDark, H.POLE); b.tube([O(y0 + 0.10, 0.46), O(y0, 0.86)], 0.007, 4, C.steelDark, H.POLE); } }
  }
}
function ridge(b, f, aw, z, h, dir, X, col, mat, out = 0.11) { // one rib of the anticlimber with a rounded nose, following the curve of the front
  const n = 8, m = z + h / 2, Q = [[-0.03, z], [out - h * 0.3, z], [out, z + h * 0.3], [out, z + h * 0.7], [out - h * 0.3, z + h], [-0.03, z + h]], P = (t, [o, zz]) => { const y = t * aw; return [f.f(y, m) + dir * o, y, zz]; };
  for (let i = 0; i < n; i++) { const t0 = -1 + (2 * i) / n, t1 = -1 + (2 * (i + 1)) / n; for (let k = 0; k < 5; k++) b.quad(P(t0, Q[k]), P(t1, Q[k]), P(t1, Q[k + 1]), P(t0, Q[k + 1]), k === 0 ? [0, 0, -1] : k === 4 ? [0, 0, 1] : [dir, 0, k - 2], col, mat); }
  for (const t of [-1, 1]) { b.quad(P(t, Q[0]), P(t, Q[1]), P(t, Q[4]), P(t, Q[5]), [0, t, 0], col, mat); b.quad(P(t, Q[1]), P(t, Q[2]), P(t, Q[3]), P(t, Q[4]), [0, t, 0], col, mat); }
}
function pod(f, y, z, a, e, r, rim, fill, mat = H.GLOSS) { // lamp housing: raised rim around a dark plate
  const { b } = f, O = (k, off) => rrect(y - a - k, y + a + k, z - e - k, z + e + k, Math.max(0.01, r + k), 3).map(([p, q]) => f.P(p, q, off));
  b.strip(O(0.016, 0.001), O(0.010, 0.014), rim, mat); b.strip(O(0.010, 0.014), O(0, 0.013), rim, mat); b.strip(O(0, 0.013), O(-0.008, 0.003), fill, H.GLOSS);
  const c = f.P(y, z, 0.003), I = O(-0.008, 0.003), n = I.length; for (let k = 0; k < n; k += 2) b.quad(c, I[k], I[(k + 1) % n], I[(k + 2) % n], [f.dir, 0, 0], fill, H.GLOSS);
}
