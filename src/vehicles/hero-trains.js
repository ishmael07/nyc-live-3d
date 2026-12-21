// Close-up subway cars: same measurements as trains.js, but with real openings, door leaves, a furnished interior, trucks and end equipment.
import { Face, halfWidthAt, roof, rgb, sideDigits } from './geom.js';
import { HB, skinCut, faceWindow, lampOn } from './hero-geom.js';
import { M } from './material.js';
import { H, KIND } from './hero-material.js';
import { carClass } from './fleet.js';
import { layerOf } from './signs.js';
import { lookOf, carLayout, solid } from './trains.js';

const C = { black: rgb('#0c0d0f'), dark: rgb('#1c1e21'), under: rgb('#2a2c2f'), rubber: rgb('#0b0b0b'), steel: rgb('#c6cacd'), steelDark: rgb('#8b9196'), rail: rgb('#c3c7ca'), yellow: rgb('#f2b91d'), white: rgb('#eceeee'), blue: rgb('#1a4c9c'), blue2: rgb('#0d3f94'), gold: rgb('#f5b81f'), wood: rgb('#7a5c3e'), hose: rgb('#101112'), cab: rgb('#565a5d'), chain: rgb('#a9aeb2') };
const decal = (key) => [layerOf(key) / 255, 0, 0];
const easeLean = (z, z0, z1, p) => Math.pow(Math.max(0, Math.min(1, (z - z0) / (z1 - z0))), p);

export function buildHeroCar(cls, cab) {
  const c = carClass(cls), L = lookOf(cls), b = new HB(), g = new HB(), y = carLayout(c, L, cab), { hx, hw, fl, zb, zw, sec, xf, xr, doorX, dw, dz0, dz1, holes, tc } = y;
  const S = rgb(L.steel), Rf = rgb(L.roof), W = rgb(L.walls), hi = hw - 0.085, zc = fl + 2.10, lastDoor = doorX[doorX.length - 1] + dw / 2, xc = cab ? Math.max(lastDoor + 0.22, xf - 1.45) : xf - 0.02, xb = xr + 0.02;
  const pole = L.yellow ? C.yellow : C.rail, pMat = L.yellow ? H.GLOSS : H.POLE, X = { c, L, b, g, cab, ...y, S, W, hi, zc, xc, xb, pole, pMat };
  // ---------------------------------------------------------------- outer walls
  const fz = L.flute[0], cuts = [zb, zw]; if (fz) cuts.push(fl + fz[0], fl + fz[1]);
  const stripes = L.stripe === 'r211' ? [[0.42, 0.68, C.blue], [0.36, 0.42, C.gold]] : L.stripe === 'r44' ? [[0.40, 0.62, C.blue2]] : []; for (const s of stripes) cuts.push(fl + s[0], fl + s[1]);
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
    // signs, numbers, logo
    const q = y.signAt, inWin = L.sideSign === 'window', ys = inWin ? hw - 0.030 : hw + 0.012; b.set(1);
    if (inWin) { b.box(q.x0 - 0.03, q.x1 + 0.03, Math.min(s * (ys - 0.10), s * (ys - 0.004)), Math.max(s * (ys - 0.10), s * (ys - 0.004)), q.z0 - 0.02, q.z1 + 0.02, C.dark, M.PAINT); b.panel(s, ys - 0.002, q.x0 - 0.02, q.x1 + 0.02, q.z0 - 0.045, q.z0 - 0.005, C.steelDark, M.STEEL); }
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
  interior(X); underfloor(X);
  end(X, -1, false); end(X, 1, cab);
  // ---------------------------------------------------------------- numbers for the shader
  const lg = dw * 0.25, sun = [...holes.filter((h) => h.door).flatMap((h) => [-1, 1].map((d) => { const m = (h.x0 + h.x1) / 2 + d * dw * 0.25; return [m - lg * 0.62, m + lg * 0.62, fl + 0.82, fl + 1.66]; })), ...wins.filter((h) => !h.cab).map((h) => [h.x0, h.x1, h.z0, h.z1])];
  const face = { r62: 0, ntt: c.name === 'R142' ? 2 : c.name === 'R179' ? 3 : 1, r46: c.name === 'R44' ? 7 : 4, r68: 5, r211: 6 }[L.face];
  return { solid: b, glass: g, tris: b.tris + g.tris, info: { dim: [hw, fl, c.h, hx], inn: [hi, fl, zc], xin: [xb - 0.01, xc + 0.012], holes: sun, belly: zb, doorTop: dz1, face, sideLed: L.sideLed ?? (L.led ? 1 : 0) } };
}
// half-round moulding along the side
function bar(b, s, hw, x0, x1, z, r, d, col, mat = M.STEEL) {
  const P = [[0, -r], [d * 0.8, -r * 0.6], [d, 0], [d * 0.8, r * 0.6], [0, r]], N = [[0.3, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0.3, 1]].map(([a, q]) => { const l = Math.hypot(a, q); return [0, (s * a) / l, q / l]; });
  for (let i = 0; i < 4; i++) b.quad([x0, s * (hw + P[i][0]), z + P[i][1]], [x1, s * (hw + P[i][0]), z + P[i][1]], [x1, s * (hw + P[i + 1][0]), z + P[i + 1][1]], [x0, s * (hw + P[i + 1][0]), z + P[i + 1][1]], [0, s, 0], col, mat, null, [N[i], N[i], N[i + 1], N[i + 1]]);
}

function doorway({ b, g, c, L, S, W, hw, hi, fl, dw, dz1, pole, pMat }, s, h) {
  const mid = (h.x0 + h.x1) / 2, lw = dw / 2, yo = hw - 0.045, yi = hw - 0.072, dc = S.map((v) => v * 0.97);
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
    b.panel(s, yo + 0.003, (xa + xb) / 2 - 0.09, (xa + xb) / 2 + 0.09, fl + 0.70, fl + 0.735, C.white, M.PAINT); // warning label
  }
  b.set(1);
  if (L.doorLed) for (const x of [h.x0 - 0.045, h.x1 + 0.045]) b.panel(s, hw + 0.008, x - 0.012, x + 0.012, fl + 0.72, fl + 1.72, C.white, M.DOORLED);
  else if (L.lightBelow) for (const x of [h.x0 + 0.1, h.x1 - 0.1]) b.box(x - 0.05, x + 0.05, s > 0 ? hw - 0.03 : -hw - 0.012, s > 0 ? hw + 0.012 : -hw + 0.03, dz1 - 0.035, dz1 - 0.002, C.gold, M.AMBER);
  else b.box(mid - 0.055, mid + 0.055, s > 0 ? hw : -hw - 0.03, s > 0 ? hw + 0.03 : -hw, dz1 + 0.075, dz1 + 0.105, C.gold, M.AMBER);
  // inside: grab handles beside the opening
  for (const x of [h.x0 - 0.05, h.x1 + 0.05]) b.tube([[x, s * hi, fl + 0.95], [x, s * (hi - 0.05), fl + 0.98], [x, s * (hi - 0.05), fl + 1.55], [x, s * hi, fl + 1.58]], 0.014, 6, pole, pMat);
}

function interior(X) {
  const { b, g, c, L, S, W, hw, hi, fl, zc, xb, xc, xf, xr, holes, doorX, dw, dz1, gaps, pole, pMat, cab } = X, A = c.div === 'A', zs = fl + 1.94, fc = rgb(L.floorCol), A1 = rgb(L.seatA), seatT = { n: 0 };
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
  // ends of the saloon: bulkhead with a windowed door
  for (const [x, d] of [[xc, 1], [xb, -1]]) {
    if (c.gangway && !(cab && d > 0)) continue; const back = d > 0 && cab, win = { y0: -0.24, y1: 0.24 }; b.set(0.85);
    const Q = (y0, y1, z0, z1, col, mat, xx = x) => b.quad([xx, y0, z0], [xx, y1, z0], [xx, y1, z1], [xx, y0, z1], [-d, 0, 0], col, mat), wz = fl + 0.95, wt = fl + 1.70;
    const sw = hi - 0.14, side = !back; // windows beside the door only at the blind end
    for (const s of [1, -1]) { const y0 = Math.min(s * 0.42, s * hi), y1 = Math.max(s * 0.42, s * hi); if (side) { const a = s * 0.50, e = s * sw, z0 = fl + 1.0, z1 = fl + 1.68; Q(y0, y1, fl, z0, W, H.LINER); Q(y0, y1, z1, zc, W, H.LINER); Q(Math.min(s * 0.42, a), Math.max(s * 0.42, a), z0, z1, W, H.LINER); Q(Math.min(e, s * hi), Math.max(e, s * hi), z0, z1, W, H.LINER); } else Q(y0, y1, fl, zc, W, H.LINER); }
    Q(-0.42, 0.42, fl + 1.95, zc, W, H.LINER); Q(-0.42, 0.42, fl, wz, back ? W : S, back ? H.LINER : H.DOOR); Q(-0.42, 0.42, wt, fl + 1.95, back ? W : S, back ? H.LINER : H.DOOR); for (const s of [1, -1]) Q(Math.min(s * 0.24, s * 0.42), Math.max(s * 0.24, s * 0.42), wz, wt, back ? W : S, back ? H.LINER : H.DOOR);
    for (const s of [1, -1]) Q(s * 0.40 - 0.006, s * 0.40 + 0.006, fl, fl + 1.95, C.dark, M.PAINT, x - d * 0.004); b.box(Math.min(x - d * 0.05, x), Math.max(x - d * 0.05, x), 0.28, 0.32, fl + 0.88, fl + 1.02, C.rail, H.POLE);
    if (back) { // the cab side of the same wall, unlit
      b.set(0.10); const xx = x + 0.03; for (const [y0, y1, z0, z1] of [[-hi, -0.24, fl, zc], [0.24, hi, fl, zc], [-0.24, 0.24, fl, wz], [-0.24, 0.24, wt, zc]]) b.quad([xx, y0, z0], [xx, y1, z0], [xx, y1, z1], [xx, y0, z1], [1, 0, 0], C.cab, M.PAINT);
      b.set(0.12); for (const s of [1, -1]) b.wall(s, hi, xx, xf, [{ z0: fl, z1: zc + 0.1, mat: M.PAINT, col: C.cab }], holes); b.set(0.08).quad([xx, -hi, fl], [xf + 0.3, -hi, fl], [xf + 0.3, hi, fl], [xx, hi, fl], [0, 0, 1], C.dark, M.PAINT); b.quad([xx, -hi, zc], [xf + 0.12, -hi * 0.8, zc], [xf + 0.12, hi * 0.8, zc], [xx, hi, zc], [0, 0, -1], C.cab, M.PAINT);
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
  const dw = big ? 0.27 : 0.24, dz = big ? [0.78, 1.80] : kind === 'ntt' ? [0.90, 1.72] : [0.94, 1.72], H1 = [{ y0: -dw, y1: dw, z0: fl + dz[0], z1: fl + dz[1], r: 0.09, t: cab ? 0.34 : 0.75 }];
  const wi = cab ? (big ? 0.45 : kind === 'r62' ? 0.44 : 0.45) : 0.52, wo = cab ? (big ? hw - 0.33 : kind === 'r62' ? hw - 0.17 : hw - 0.20) : hw - 0.22, wz = !cab ? [1.0, 1.68] : big ? [0.84, 1.80] : kind === 'ntt' ? [A ? 0.92 : 0.88, 1.80] : kind === 'r62' ? [0.94, 1.78] : kind === 'r68' ? [0.90, 1.83] : [0.86, 1.91];
  if (!c.gangway || cab) for (const s of [1, -1]) H1.push({ y0: Math.min(s * wi, s * wo), y1: Math.max(s * wi, s * wo), z0: fl + wz[0], z1: fl + wz[1], r: big ? 0.12 : 0.08, t: cab ? 0.34 : 0.75 });
  if (c.gangway && !cab) H1[0] = { y0: -0.78, y1: 0.78, z0: fl - 0.02, z1: fl + 2.02, open: 1 };
  const ys = [0, 0.12, dw, 0.37, wi, (wi * 2 + wo) / 3, (wi + 2 * wo) / 3, wo, (wo + hw) / 2, hw - 0.04, hw]; if (c.gangway && !cab) ys.push(0.78);
  const zs = [zb, fl - 0.02, fl + 0.12, fl + 0.3, fl + 0.5, fl + 0.7, ...H1.flatMap((h) => [h.z0, h.z1]), fl + 1.15, fl + 1.4, fl + 1.6]; for (const p of sec) if (p[1] > fl + 1.9) zs.push(p[1]); zs.push(fl + 1.98, fl + 2.02);
  let zz = [...new Set(zs.map((z) => +Math.min(z, Ht).toFixed(3)))].sort((p, q) => p - q); zz = zz.filter((z, i) => i === 0 || z - zz[i - 1] > 0.012 || H1.some((h) => Math.abs(h.z0 - z) < 0.002 || Math.abs(h.z1 - z) < 0.002));
  for (const h of H1) { h.z0 = +h.z0.toFixed(3); h.z1 = +h.z1.toFixed(3); h.y0 = +h.y0.toFixed(4); h.y1 = +h.y1.toFixed(4); }
  b.set(1); skinCut(f, ys, zz, H1, col, mat, xe);
  for (const h of H1) if (!h.open) faceWindow(f, g, h, h.r, h.t, col, mat);
  const n4 = (p, q) => [Math.min(p, q), Math.max(p, q)], box = (x0, x1, y0, y1, z0, z1, k, m, e = 0.01) => b.bbox(...n4(x0, x1), ...n4(y0, y1), z0, z1, k, m, e);
  const rail = (y, za, zc, off = 0.055, r = 0.013) => { const p = f.P(y, za, 0), q = f.P(y, zc, 0), P = f.P(y, za + 0.05, off), Q = f.P(y, zc - 0.05, off); b.tube([p, [P[0], y, za + 0.01], P, Q, [Q[0], y, zc - 0.01], q], r, 6, C.rail, H.POLE); };
  // shared end equipment: step plate, coupler, hoses
  b.set(1); const xs = Xe - dir * 0.10; b.quad([xs, -0.46, fl - 0.035], [Xe + dir * 0.13, -0.46, fl - 0.035], [Xe + dir * 0.13, 0.46, fl - 0.035], [xs, 0.46, fl - 0.035], [0, 0, 1], C.steelDark, H.STEP);
  const aw = cab ? hw * 0.82 : 0.5, at = kind === 'r211' ? C.dark : C.steelDark, am = kind === 'r211' ? M.PAINT : M.STEEL;
  for (let k = 0; k < 4; k++) { const z = fl - 0.235 + k * 0.048; ridge(b, f, aw, z, 0.026, dir, Xe, at, am); }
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
  const bs = (L.bullet ?? 0.46) / 2, wt = fl + wz[1], by = (wi + wo) / 2, bz = wt - bs - 0.045, bo = L.recess ? -0.012 : 0.006;
  const bx = [[-bs - 0.03, -bs - 0.03], [bs + 0.03, -bs - 0.03], [bs + 0.03, bs + 0.03], [-bs - 0.03, bs + 0.03]], ring = (k, off) => bx.map(([p, q]) => f.P(by + p * k, bz + q * k, off)); b.set(0.8).strip(ring(1, -0.09), ring(1, bo + 0.004), C.black, H.GLOSS); b.strip(ring(1, bo + 0.004), ring(bs / (bs + 0.03), bo), C.black, H.GLOSS); b.set(1); f.patch(by - bs, by + bs, bz - bs, bz + bs, bo, C.black, M.BULLET, 3, 3);
  if (big) { f.patch(-0.40, 0.40, fl + 1.965, fl + 2.125, 0.004, C.black, H.GLOSS, 2, 2); f.patch(-0.36, 0.36, fl + 1.98, fl + 2.11, 0.010, C.black, M.DEST, 2, 1); }
  // lamps
  const lens = (y, z, r, m = H.LENS) => { b.set(1); lampOn(f, y, z, r, m); }, bar2 = (y, z, a, e, m) => { f.patch(y - a - 0.015, y + a + 0.015, z - e - 0.012, z + e + 0.012, 0.006, C.black, H.GLOSS, 2, 1); const F = f.P; for (const q of [-0.5, 0.5]) b.quad(F.call(f, y + (q - 0.5) * a, z - e, 0.011), F.call(f, y + (q + 0.5) * a, z - e, 0.011), F.call(f, y + (q + 0.5) * a, z + e, 0.011), F.call(f, y + (q - 0.5) * a, z + e, 0.011), [1, 0, 0], [1, 0, 0], m, [[(q - 0.5) * a, -e, a, e], [(q + 0.5) * a, -e, a, e], [(q + 0.5) * a, e, a, e], [(q - 0.5) * a, e, a, e]]); };
  for (const s of [1, -1]) {
    b.set(1);
    if (kind === 'ntt') {
      const lx = hw - (A ? 0.32 : 0.35); if (L.lamps) { const k = L.lamps === 'v' ? 0.085 : 0.05; f.patch(s * lx - 0.23, s * lx + 0.23, fl + 0.08, fl + 0.46, 0.003, C.dark, M.RPAINT, 3, 3); lens(s * (lx + 0.10), fl + 0.27 + k, 0.080); lens(s * (lx - 0.105), fl + 0.27 - k, 0.080); bar2(s * lx, fl + 0.52, 0.15, 0.022, H.LENSR); }
      else { f.patch(s * lx - 0.23, s * lx + 0.23, fl + 0.06, fl + 0.34, 0.003, C.dark, M.RPAINT, 3, 2); lens(s * lx - 0.105, fl + 0.20, 0.080); lens(s * lx + 0.105, fl + 0.20, 0.080); bar2(s * lx, fl + 0.41, 0.10, 0.026, H.LENSR); }
      const mz = fl + 1.95; lens(s * (w(mz) - 0.18), mz, 0.040, H.LENSR); rail(s * 0.44, fl + 0.08, fl + 0.72);
    } else if (kind === 'r62') { const lx = hw - 0.33; f.patch(s * lx - 0.24, s * lx + 0.24, fl + 0.08, fl + 0.36, 0.003, C.steelDark, M.RSTEEL, 3, 2); lens(s * lx - 0.115, fl + 0.22, 0.090); lens(s * lx + 0.115, fl + 0.22, 0.090); lens(s * lx, fl + 0.47, 0.050, H.LENSR); lens(s * (hw - 0.36), fl + 1.93, 0.045, H.LENSR); rail(s * 0.44, fl + 0.06, fl + 0.86); }
    else if (kind === 'r68') { const lx = hw - 0.36; f.patch(s * lx - 0.13, s * lx + 0.13, fl + 0.05, fl + 0.54, 0.003, C.dark, M.RPAINT, 2, 3); lens(s * lx, fl + 0.18, 0.090); lens(s * lx, fl + 0.41, 0.090); lens(s * lx, fl + 0.64, 0.050, H.LENSR); lens(s * (w(fl + 2.0) - 0.2), fl + 2.0, 0.050, H.LENSR); rail(s * 0.44, fl + 0.06, fl + 0.74); }
    else if (kind === 'r46') { const lx = hw - 0.38; f.patch(s * lx - 0.25, s * lx + 0.25, fl + 0.10, fl + 0.38, 0.003, C.dark, M.RPAINT, 3, 2); lens(s * lx - 0.115, fl + 0.24, 0.090); lens(s * lx + 0.115, fl + 0.24, 0.090); lens(s * lx, fl + 0.48, 0.045, H.LENSR); lens(s * (w(fl + 2.03) - 0.2), fl + 2.03, 0.050, H.LENSR); rail(s * 0.44, fl + 0.06, fl + 0.72); }
    else { const lx = hw - 0.42; f.patch(s * lx - 0.26, s * lx + 0.26, fl + 0.13, fl + 0.36, 0.003, C.black, M.RPAINT, 3, 1); bar2(s * lx, fl + 0.29, 0.21, 0.030, H.LENS); bar2(s * lx, fl + 0.20, 0.21, 0.020, H.LENSR); const mz = fl + 2.10; lens(s * Math.min(0.80, w(mz) - 0.12), mz, 0.036, H.LENSR); rail(s * 0.45, fl + 0.10, fl + 0.72); }
    // wipers: arm and blade
    const k = s, p0 = f.P(k * (wi + 0.10), fl + wz[0] - 0.03, 0.02), p1 = f.P(k * (wi + 0.22), fl + wz[0] + 0.30, 0.018); b.set(1); b.tube([p0, p1], 0.009, 5, C.black, H.RUBBER); b.tube([f.P(k * (wi + 0.12), fl + wz[0] + 0.08, 0.008), f.P(k * (wi + 0.30), fl + wz[0] + 0.50, 0.008)], 0.007, 4, C.black, H.RUBBER); b.tube([f.P(k * (wi + 0.10), fl + wz[0] - 0.03, -0.01), p0], 0.02, 8, C.black, H.GLOSS, true);
  }
  // end door: handle, hinge side, chains or folding gates
  b.set(1); b.box(f.P(0.31, fl + 0.8)[0], f.P(0.31, fl + 0.8)[0] + 0.035, 0.29, 0.325, fl + 0.72, fl + 0.88, C.rail, H.POLE);
  const chain = (z, sag) => { const o = []; for (let k = 0; k <= 8; k++) { const t = k / 4 - 1, zz2 = fl + z - sag * (1 - t * t); o.push(f.P(t * 0.44, zz2, 0.07)); } b.tube(o, 0.010, 5, C.chain, H.SPRING); };
  if (L.gates) for (const s of [1, -1]) { // gates folded against the front, beside the door
    const O = (y, z) => f.P(s * y, fl + z, 0.045); for (const z of [0.10, 0.42, 0.74]) b.tube([O(0.50, z), O(0.74, z)], 0.011, 5, C.chain, H.POLE); for (let k = 0; k < 3; k++) { const y0 = 0.50 + k * 0.08; b.tube([O(y0, 0.10), O(y0 + 0.08, 0.74)], 0.009, 5, C.chain, H.POLE); b.tube([O(y0 + 0.08, 0.10), O(y0, 0.74)], 0.009, 5, C.chain, H.POLE); }
  } chain(0.36, 0.05); chain(0.66, 0.05);
  // number, logo, flag
  const N = (y, z, k, h = 0.105) => f.digits(y, fl + z, h, 4, 0.004, k), D = (y, z, r, k) => f.patch(y - r, y + r, fl + z - r, fl + z + r, 0.004, decal(k), M.DECAL);
  if (kind === 'ntt') { N(-(hw * 0.5) - 0.18, 0.56, C.black, 0.09); D(hw * 0.5 + 0.02, 0.60, 0.075, 'mta'); D(0, 0.55, 0.085, 'flag'); } else if (kind === 'r62') { N(-0.14, 0.52, C.black); D(hw * 0.55, 0.70, 0.085, 'mta'); D(-hw * 0.55, 0.70, 0.09, 'flag'); }
  else if (big) { N(-hw * 0.5 - 0.10, 0.44, C.white, 0.085); D(hw * 0.44, 0.47, 0.07, 'mta'); D(0, 0.38, 0.085, 'flag'); } else { N(-hw * 0.5 - 0.14, kind === 'r68' ? 0.70 : 0.60, C.black); D(hw * 0.5, kind === 'r68' ? 0.74 : 0.64, 0.085, 'mta'); }
  if (big) for (const s of [1, -1]) for (let k = 0; k < 12; k++) { // blue and gold swept over the side, from the bottom to the roof
    const top = fl + 1.98, za = zb + ((top - zb) * k) / 12, zc2 = zb + ((top - zb) * (k + 1)) / 12, e = (z) => xe - 0.03 - 0.60 * Math.pow(Math.max(0, 1 - (z - zb) / 2.18), 1.6), y = s * (hw + 0.0035), zm = (za + zc2) / 2; if (zm > fl + 0.90 && zm < fl + 1.64) { b.quad([xe - 0.09, y, za], [xe, y, za], [xe, y, zc2], [xe - 0.09, y, zc2], [0, s, 0], C.blue, H.GLOSS); continue; }
    b.quad([e(za), y, za], [xe, y, za], [xe, y, zc2], [e(zc2), y, zc2], [0, s, 0], C.blue, H.GLOSS); b.quad([e(za) - 0.05, y, za], [e(za), y, za], [e(zc2), y, zc2], [e(zc2) - 0.05, y, zc2], [0, s, 0], C.gold, H.GLOSS);
  }
}
function ridge(b, f, aw, z, h, dir, X, col, mat) { // one rib of the anticlimber, following the curve of the front
  const n = 8, P = (t, off) => { const y = t * aw; return [f.f(y, z) + dir * off, y]; };
  for (let i = 0; i < n; i++) { const t0 = -1 + (2 * i) / n, t1 = -1 + (2 * (i + 1)) / n, a = P(t0, 0.10), c = P(t1, 0.10), e = P(t0, -0.06), g = P(t1, -0.06); b.quad([...a, z], [...c, z], [...c, z + h], [...a, z + h], [dir, 0, 0], col, mat); b.quad([...e, z + h], [...g, z + h], [...c, z + h], [...a, z + h], [0, 0, 1], col, mat); b.quad([...e, z], [...g, z], [...c, z], [...a, z], [0, 0, -1], col, mat); }
}
