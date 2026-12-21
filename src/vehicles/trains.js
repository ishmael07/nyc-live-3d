// Subway cars, built from measurements: 1 unit = 1 metre, x forward, y left, z up from the rail head, origin = middle of the car.
import { Builder, Face, halfSection, halfWidthAt, roof, rgb, sideDigits } from './geom.js';
import { M } from './material.js';
import { carClass } from './fleet.js';
import { layerOf } from './signs.js';

const K = { black: rgb('#0b0c0e'), dark: rgb('#1b1d20'), under: rgb('#26282b'), rail: rgb('#8f9499'), rubber: rgb('#0a0a0a'), white: rgb('#e9ecee'), grey: rgb('#9aa0a5'), blue: rgb('#1c4fa3'), blue2: rgb('#0d3f94'), gold: rgb('#f5b81f'), steelDark: rgb('#8b9196'), line: rgb('#33373b'), red: rgb('#c8202c') };
const decal = (key, mono) => [layerOf(key) / 255, mono === undefined ? 0 : 1, mono ?? 0];
const glass = (r = 0.16, outside = 1) => [0.5, r, outside]; // r = 2 x corner radius in metres

// ---- WHAT THE CARS LOOK LIKE. Read through web search summaries (December 2026): page bodies and photos could not be opened, so
// everything marked [m] is from general knowledge, without a source, and worth checking against photos.
//   [W:x]  = en.wikipedia.org, page of class x        [AD:x] = antennadesign.com project page of x (the designers of the new trains)
//   [CP]   = cptdb.ca, pages "Alstom R160A and Kawasaki R160B" and "Kawasaki R211"
//   [F1]   = nyctransitforums.com/topic/6795-car-identification    [F2] = .../23810-do-you-like-r46s-or-r68s-or-both
//   [F3]   = .../24651-r179-discussion-thread   [F4] = .../9911-compare-r44-and-r46   [F5] = .../10818-those-things-on-the-front...
//   [F6]   = .../15067-r62a and .../55139-r46r68-question   [UN] = untappedcities.com/orange-subway-seats-nyc   [FC] = fastcompany.com/91248513
// R62 / R62A  stainless steel body, fibreglass end bonnets [W:R62]; full-width cab at both ends of a 5-car set [W:R62A]; roll signs, one line of
//             text on the R62, two on the R62A [F6]; orange and yellow plastic seats along the walls only, no window seat, no wood pattern [UN]
//             (no source calls them red); R62 door sill darker, R62A lighter with diamonds [F6]. Ribbed lower side, lamp layout: [m]
// R142        stainless body, bonnet partly steel [W:R142]; cab in two pieces with a seam right below the LED sign, a seam along the side at
//             waist height, lighter "radial" trucks, wide panels beside the doors, door lights hanging below the header [F1]
// R142A R188  one-piece cab, one thick bead along the side at waist height, dark trucks, door lights above the door [F1]
//             R188: LED signs with green circle / red diamond on some sets [W:R188] (the 7X bullet is drawn as a diamond)
// all new     smooth steel sides [coordinator + F1], "friendly, recognisable face"; dark glossy floor, light walls and ceiling, seats hung from the
// (NTT)       wall without legs, a screen at each seat end [AD:R142]. LED front and side signs [W:R160]. Lamp positions of the A division: [m]
// R143 R160   black-accented front, headlights in a slanted line towards the middle [CP]; pole with a loop in its middle section [AD:R143/160];
//             light "periwinkle" blue seats (mari-kroin.medium.com colour archive); flag below the MTA logo on the R143, above it on the R160 [F1]
//             (so no silver bonnet on the R143, as drawn before). Which end of the slanted lamp pair is higher: [m]
// R179        front like the R160, slant of the headlights shallower, less steel around the end door [F3]; broader door frames [W:R179]
// R211        deep blue front, large windows, LED headlights, blue stripe with gold accents, side graphics from the bottom up to the roof;
//             big LED screen with the bullet at the end of the train, destination above the front door [W:R211]; 58" doors with coloured door lights,
//             all seats with the back to the windows, blue, folding seats gold, yellow grab rails [CP][AD:R211]. Exact shape of the front: [m]
// R46         stainless, plain sides, the blue stripe is gone [F4]; headlights side by side [F2]; digital side signs, not rolls [F2];
//             orange and yellow seats in an L-pattern, wood pattern and tan walls [UN][FC]
// R44         painted carbon-steel stripe along the side [F4], blue [m]
// R68 / R68A  stainless body, fibreglass bonnets [W:R68]; headlights one above the other, roll signs, recessed front door [F2]; orange/yellow seats in an
//             L-pattern, no wood pattern [UN]. Ribbed lower side: [m]
// couplings   sprung barriers between the cars instead of folding gates from the R44 on; folding gates on the ends of older classes [F5]
const NTT = { led: 1, flute: [], bead: 0.70, steel: '#c9cdd0', roof: '#7d8286', win: [0.86, 1.68], seatA: '#5f7fa8', seatB: '#5f7fa8', sign: '#ff7a14', face: 'ntt', lean: 0.30, plan: 0.10, sideSign: 'over', truck: '#26282b', floorCol: '#2b2d31', walls: '#d5d6d2' };
const ORANGE = { seatA: '#d2602a', seatB: '#e2a23c', alt: 1 };
const LOOK = {
  R62: { led: 0, flute: [[-0.16, 0.74]], steel: '#c4c8ca', roof: '#878b8d', win: [0.84, 1.76], ...ORANGE, sign: '#ffffff', face: 'r62', lean: 0.05, plan: 0.05, sideSign: 'window', gates: 1, sill: '#4a4d50', truck: '#26282b', floorCol: '#3c3a37', walls: '#cfc8b8' },
  R142: { ...NTT, bullet: 0.40, recess: 1, seam: 1, bead: 0, truck: '#5d6165', lightBelow: 1 }, R142A: { ...NTT, bullet: 0.47 }, R188: { ...NTT, bullet: 0.47, roofBox: 1 },
  R143: { ...NTT, bullet: 0.46, seatA: '#7389b5', seatB: '#7389b5', lean: 0.26, lamps: 'v', loop: 1, flagLow: 1 },
  R160: { ...NTT, bullet: 0.46, seatA: '#6f86bb', seatB: '#6f86bb', sign: '#ff6a10', lean: 0.26, lamps: 'v', loop: 1 },
  R179: { ...NTT, bullet: 0.50, seatA: '#4a6da6', seatB: '#4a6da6', sign: '#ff8a1c', lean: 0.12, plan: 0.07, lamps: 'v2', wideSign: 1, loop: 1 },
  R211: { led: 1, flute: [], steel: '#ccd0d3', roof: '#71767b', win: [0.80, 1.70], seatA: '#1f55a5', seatB: '#f0b41e', sign: '#ffffff', face: 'r211', lean: 0.34, plan: 0.14, sideSign: 'over', wideSign: 1, stripe: 'r211', doorLed: 1, bullet: 0.52, truck: '#2a2c2f', floorCol: '#33363c', walls: '#e4e6e6', yellow: 1, gold: 1 },
  R46: { led: 0, sideLed: 2, flute: [[-0.16, 0.30]], steel: '#bcc1c4', roof: '#7b8083', win: [0.78, 1.78], ...ORANGE, sign: '#e6ecc4', face: 'r46', lean: 0.16, plan: 0.08, sideSign: 'window', bullet: 0.52, ell: 1, sill: '#8b9196', truck: '#26282b', floorCol: '#45403a', walls: '#cdb48c' },
  R68: { led: 0, flute: [[-0.16, 0.52]], steel: '#b3b7b9', roof: '#74797c', win: [0.80, 1.76], ...ORANGE, sign: '#ffffff', face: 'r68', lean: 0.10, plan: 0.06, sideSign: 'window', bullet: 0.52, ell: 1, sill: '#8b9196', truck: '#26282b', floorCol: '#403d39', walls: '#d3cbb9' },
};
LOOK.R62A = { ...LOOK.R62, steel: '#bfc3c5', roof: '#7f8385', sill: '#9aa0a4' };
LOOK.R211A = LOOK.R211T = LOOK.R211S = LOOK.R211;
LOOK.R68A = { ...LOOK.R68, steel: '#b9bdbf', stripUnderSign: 0 };
LOOK.R44 = { ...LOOK.R46, stripe: 'r44', flute: [], sideLed: 0, sign: '#ffffff' };
export const lookOf = (cls) => LOOK[carClass(cls).name];

export function trainLook(cls) {
  const c = carClass(cls), l = LOOK[c.name];
  return { box: [c.w / 2 - 0.12, c.floor, c.floor + 2.12, c.body / 2 - 0.15], seatA: l.seatA, seatB: l.seatB, sign: l.sign, led: l.led, bus: 0, len: c.body };
}

export const solid = (holes, x0, x1, z) => { // stretches of wall at height z that no opening interrupts
  let r = [[x0, x1]]; for (const h of holes) if (z > h.z0 && z < h.z1) r = r.flatMap(([a, e]) => (h.x1 <= a || h.x0 >= e ? [[a, e]] : [[a, h.x0], [h.x1, e]].filter(([p, q]) => q - p > 0.01))); return r;
};
// where the doors, windows and signs are; shared by the normal and the close-up model
export function carLayout(c, L, cab) {
  const hx = c.body / 2, hw = c.w / 2, fl = c.floor, zb = fl - 0.2, zw = fl + 1.98, sec = halfSection(c.w, c.h, zb, zw);
  const xf = cab ? hx - L.lean - L.plan - 0.16 : hx - 0.06, xr = -hx + 0.06;
  const doorX = c.doors === 3 ? [-5.05, 0, 5.05] : c.body > 20 ? [-8.62, -2.9, 2.9, 8.62] : [-6.63, -2.21, 2.21, 6.63];
  const dw = c.doorW, dz0 = fl - 0.02, dz1 = fl + 1.9, [w0, w1] = L.win, gaps = [], holes = [];
  const win = (x0, x1, z0 = fl + w0, z1 = fl + w1) => { const h = { x0, x1, z0, z1 }; holes.push(h); return h; };
  for (const x of doorX) holes.push({ x0: x - dw / 2, x1: x + dw / 2, z0: dz0, z1: dz1, door: 1 });
  for (let k = 0; k + 1 < doorX.length; k++) gaps.push([doorX[k] + dw / 2, doorX[k + 1] - dw / 2]);
  let signAt = null;
  const post = c.body > 20 ? 0.20 : 0.13, mar = c.body > 20 ? 0.24 : c.doors === 3 ? 0.30 : 0.22, gSign = Math.floor((gaps.length - 0.5) / 2);
  gaps.forEach(([a, e], k) => {
    const mid = (a + e) / 2, l = win(a + mar, mid - post / 2); win(mid + post / 2, e - mar);
    if (k === gSign) signAt = L.sideSign === 'window' ? { x0: l.x0 + 0.06, x1: l.x1 - 0.06, z0: l.z1 - 0.27, z1: l.z1 - 0.05 } : { x0: mid - (L.wideSign ? 0.85 : 0.66), x1: mid + (L.wideSign ? 0.85 : 0.66), z0: fl + 1.72, z1: fl + 1.90 };
  });
  const endGap = hx - doorX[doorX.length - 1] - dw / 2;
  win(xr + 0.42, doorX[0] - dw / 2 - 0.30);
  if (cab) win(xf - Math.min(0.72, endGap * 0.42), xf - 0.10, fl + 0.92, fl + 1.62).cab = 1; else win(doorX[doorX.length - 1] + dw / 2 + 0.30, xf - 0.42);
  return { hx, hw, fl, zb, zw, sec, xf, xr, doorX, dw, dz0, dz1, gaps, holes, signAt, tc: c.body > 20 ? 8.23 : c.doors === 3 ? 5.49 : 6.79 };
}

export function buildCar(cls, cab) {
  const c = carClass(cls), L = LOOK[c.name], b = new Builder(), S = rgb(L.steel), roofCol = rgb(L.roof);
  const { hx, hw, fl, zb, zw, sec, xf, xr, doorX, dw, holes, signAt } = carLayout(c, L, cab);
  // ---- walls in horizontal bands: ribbed or smooth, coloured stripes
  let cuts = [zb, zw]; for (const [a, e] of L.flute) cuts.push(fl + a, fl + e);
  const stripes = L.stripe === 'r211' ? [[0.42, 0.68, K.blue], [0.36, 0.42, K.gold]] : L.stripe === 'r44' ? [[0.40, 0.62, K.blue2]] : [];
  for (const s of stripes) cuts.push(fl + s[0], fl + s[1]);
  cuts = [...new Set(cuts.map((z) => +z.toFixed(4)))].sort((a, e) => a - e);
  const bands = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const m = (cuts[k] + cuts[k + 1]) / 2 - fl, st = stripes.find((s) => m > s[0] && m < s[1]), fluted = L.flute.some((f) => m > f[0] && m < f[1]);
    bands.push({ z0: cuts[k], z1: cuts[k + 1], mat: st ? M.PAINT : fluted ? M.FLUTE : M.STEEL, col: st ? st[2] : S });
  }
  for (const s of [1, -1]) {
    b.wall(s, hw, xr, xf, bands, holes);
    if (L.bead) for (const [a, e] of solid(holes, xr, xf, fl + L.bead)) b.panel(s, hw + 0.006, a, e, fl + L.bead - 0.02, fl + L.bead + 0.02, K.steelDark, M.STEEL);
    for (const h of holes) {
      if (h.door) {
        const yi = hw - 0.055, mid = (h.x0 + h.x1) / 2, lw = dw / 2;
        b.reveal(s, hw, yi, h.x0, h.x1, h.z0, h.z1, K.steelDark, M.STEEL);
        b.box(h.x0, h.x1, s > 0 ? hw - 0.02 : -hw - 0.03, s > 0 ? hw + 0.03 : -hw + 0.02, fl - 0.06, fl - 0.02, K.steelDark, M.STEEL); // threshold
        for (const d of [-1, 1]) {
          const xa = Math.min(mid, mid + d * lw), xb = xa + lw;
          const gw = lw * 0.60, g0 = (xa + xb) / 2 - gw / 2, gz0 = fl + 0.82, gz1 = fl + 1.66;
          const sheet = [{ z0: h.z0, z1: h.z1, mat: M.STEEL, col: S }];
          b.wall(s, yi, xa, xb, sheet, [{ x0: g0, x1: g0 + gw, z0: gz0, z1: gz1 }]);
          b.panel(s, yi - 0.012, g0, g0 + gw, gz0, gz1, glass(0.2), M.GLASS);
        }
        b.panel(s, yi + 0.004, mid - 0.018, mid + 0.018, h.z0, h.z1, K.rubber, M.PAINT);
        if (L.doorLed) for (const d of [-1, 1]) b.panel(s, hw + 0.004, mid + d * (lw + 0.045) - 0.014, mid + d * (lw + 0.045) + 0.014, fl + 0.72, fl + 1.72, K.white, M.DOORLED);
        else { b.panel(s, hw + 0.006, h.x1 + 0.05, h.x1 + 0.11, fl + 1.72, fl + 1.86, [0.5, 0, 0], M.AMBER); } // door light
      } else {
        const yi = hw - 0.022;
        b.reveal(s, hw, yi, h.x0, h.x1, h.z0, h.z1, K.steelDark, M.STEEL);
        b.panel(s, yi, h.x0, h.x1, h.z0, h.z1, glass(0.2), M.GLASS);
      }
    }
    const inWin = L.sideSign === 'window', ys = inWin ? hw - 0.012 : hw + 0.012;
    if (!inWin) b.panel(s, hw + 0.006, signAt.x0 - 0.03, signAt.x1 + 0.03, signAt.z0 - 0.03, signAt.z1 + 0.03, K.black, M.PAINT);
    else if (c.name === 'R68' || c.name === 'R62') b.panel(s, ys, signAt.x0 - 0.06, signAt.x1 + 0.06, signAt.z0 - 0.05, signAt.z0, S, M.STEEL); // metal strip below the roll sign
    b.panel(s, ys, signAt.x0, signAt.x1, signAt.z0, signAt.z1, K.black, M.SIDESIGN);
    // car number, MTA logo and flag
    const nx = doorX[doorX.length - 1] - dw / 2 - 0.1, h = 0.10;
    sideDigits(b, s, hw + 0.004, s > 0 ? nx - 0.02 : nx - 0.30, fl + 0.70, h, 4, L.stripe === 'r211' ? K.black : K.black);
    if (cab) { const x = xf - 0.42; b.panel(s, hw + 0.005, x - 0.14, x + 0.14, fl + 0.50, fl + 0.78, decal('mta'), M.DECAL); if (L.stripe !== 'r211') b.panel(s, hw + 0.005, x - 0.14, x + 0.14, fl + 1.68, fl + 1.96, decal('flag'), M.DECAL); }
    else b.panel(s, hw + 0.005, xr + 0.12, xr + 0.34, fl + 1.2, fl + 1.42, decal('mta'), M.DECAL);
  }
  // ---- roof, vents and air conditioning
  roof(b, sec, xr, xf, (k) => (k > 2 ? { col: roofCol, mat: M.ROOF } : { col: S, mat: M.STEEL }));
  const ac = (x0, x1, wide, hgt) => {
    const z0 = c.h - 0.10, z1 = c.h + hgt; b.box(x0, x1, -wide, wide, z0, z1, roofCol, M.PAINT, 'zZ');
    b.quad([x0, -wide, z1], [x1, -wide, z1], [x1, wide, z1], [x0, wide, z1], [0, 0, 1], roofCol, M.PAINT);
    const n = 3, lx = (x1 - x0) / n; for (let i = 0; i < n; i++) b.quad([x0 + i * lx + 0.1, -wide * 0.8, z1 + 0.006], [x0 + (i + 1) * lx - 0.1, -wide * 0.8, z1 + 0.006], [x0 + (i + 1) * lx - 0.1, wide * 0.8, z1 + 0.006], [x0 + i * lx + 0.1, wide * 0.8, z1 + 0.006], [0, 0, 1], [0, 0, 1], M.GRILLE);
  };
  const acx = hx * 0.52;
  if (L.face === 'r46' || L.face === 'r68') { ac(-acx - 1.6, -acx + 1.4, 0.72, 0.07); ac(acx - 1.4, acx + 1.6, 0.72, 0.07); } else { ac(-acx - 1.2, -acx + 1.2, 0.62, 0.05); ac(acx - 1.2, acx + 1.2, 0.62, 0.05); }
  for (const x of [-0.9, 0.9]) b.box(x - 0.25, x + 0.25, -0.2, 0.2, c.h - 0.06, c.h + 0.06, roofCol, M.PAINT, 'z');
  // ---- underfloor
  const tc = c.body > 20 ? 8.23 : c.doors === 3 ? 5.49 : 6.79;
  b.box(-hx + 0.1, hx - 0.1, -hw + 0.06, hw - 0.06, zb - 0.10, zb, K.under, M.PAINT, 'Z');
  const boxes = [[-0.42, -0.12, 0.42], [-0.08, 0.16, 0.36], [0.2, 0.42, 0.46]], room = tc - 1.7;
  boxes.forEach(([a, e, d], k) => { for (const s of [1, -1]) b.box(a * 2 * room, e * 2 * room, s > 0 ? hw * 0.35 : -hw + 0.16, s > 0 ? hw - 0.16 : -hw * 0.35, zb - 0.1 - d - (k & 1 ? 0.05 : 0), zb - 0.1, k & 1 ? K.dark : K.under, M.PAINT, 'Z'); });
  const wr = 0.43, wb = 1.04, gauge = 0.7175;
  for (const tx of [-tc, tc]) {
    for (const s of [1, -1]) {
      for (const d of [-1, 1]) b.wheel(tx + d * wb, s * (gauge + 0.065), wr, wr, 0.13, s, 14, K.rail, K.dark, wr * 0.55, M.PAINT);
      const y0 = s > 0 ? 0.86 : -1.04, y1 = s > 0 ? 1.04 : -0.86;
      b.box(tx - 1.42, tx + 1.42, y0, y1, 0.40, 0.58, rgb(L.truck), M.PAINT);
      b.box(tx - 0.34, tx + 0.34, y0, y1 + s * 0.02, 0.26, 0.86, K.dark, M.PAINT);
      for (const d of [-1, 1]) b.box(tx + d * wb - 0.17, tx + d * wb + 0.17, y0, y1 + s * 0.03, 0.30, 0.56, K.dark, M.PAINT);
      b.box(tx - 0.12, tx + 0.12, s > 0 ? 1.04 : -1.36, s > 0 ? 1.36 : -1.04, 0.16, 0.22, K.line, M.PAINT); // contact shoe
    }
    b.box(tx - 1.0, tx + 1.0, -0.6, 0.6, 0.35, 0.75, K.dark, M.PAINT);
  }
  // ---- ends
  blindEnd(b, c, L, sec, zb, -1, xr, S);
  if (cab) cabEnd(b, c, L, sec, zb, xf, S); else blindEnd(b, c, L, sec, zb, 1, xf, S);
  return b;
}

function blindEnd(b, c, L, sec, zb, dir, xe, S) {
  const fl = c.floor, X = dir * c.body / 2, f = new Face(b, { f: (y) => X - dir * 0.05 * Math.pow(Math.abs(y) / (c.w / 2), 4), dir, sec, zb, zt: c.h });
  const dirtS = S.map((x) => x * 0.8);
  f.skin(1, 2, () => ({ col: dirtS, mat: M.STEEL })).wrap(xe, () => ({ col: S, mat: M.STEEL }));
  if (c.gangway) { // open gangway: a wide bellows instead of a door
    const g = 0.78, z0 = fl - 0.05, z1 = fl + 2.05, x1 = X + dir * 0.18, bl = [0.16, 0.17, 0.19];
    for (const s of [1, -1]) { b.quad([X - dir * 0.02, s * g, z0], [x1, s * g, z0], [x1, s * g, z1], [X - dir * 0.02, s * g, z1], [0, s, 0], bl, M.PAINT); }
    b.quad([X, -g, z1], [x1, -g, z1], [x1, g, z1], [X, g, z1], [0, 0, 1], bl, M.PAINT); b.quad([X, -g, z0], [x1, -g, z0], [x1, g, z0], [X, g, z0], [0, 0, -1], bl, M.PAINT);
    f.patch(-g - 0.06, g + 0.06, z0 - 0.05, z1 + 0.05, 0.01, K.dark, M.PAINT);
    b.quad([x1, -g, z0], [x1, g, z0], [x1, g, z1], [x1, -g, z1], [dir, 0, 0], K.black, M.PAINT);
  } else {
    f.patch(-0.40, 0.40, fl - 0.05, fl + 1.95, 0.008, S, M.STEEL); f.patch(-0.415, -0.395, fl, fl + 1.95, 0.012, K.line, M.PAINT); f.patch(0.395, 0.415, fl, fl + 1.95, 0.012, K.line, M.PAINT);
    f.patch(-0.24, 0.24, fl + 0.95, fl + 1.72, 0.014, glass(0.2, 0), M.GLASS);
    for (const s of [-1, 1]) f.patch(Math.min(s * 0.52, s * (c.w / 2 - 0.22)), Math.max(s * 0.52, s * (c.w / 2 - 0.22)), fl + 1.0, fl + 1.68, 0.010, glass(0.2, 0), M.GLASS);
  }
  const x0 = X - dir * 0.05, x1 = X + dir * 0.16;
  b.box(Math.min(x0, x1), Math.max(x0, x1), -0.45, 0.45, fl - 0.24, fl - 0.08, K.dark, M.PAINT); // anticlimber and walk plate
  b.box(Math.min(x0 - dir * 0.8, x1), Math.max(x0 - dir * 0.8, x1), -0.16, 0.16, 0.50, 0.82, K.under, M.PAINT);
}

const easeLean = (z, z0, z1, p) => Math.pow(Math.max(0, Math.min(1, (z - z0) / (z1 - z0))), p);
function cabEnd(b, c, L, sec, zb, xe, S) {
  const fl = c.floor, hw = c.w / 2, X = c.body / 2, H = c.h, A = c.div === 'A', kind = L.face;
  const bend = kind === 'ntt' ? 1.7 : kind === 'r211' ? 1.5 : 2.2, z0 = fl + 0.55;
  const f = new Face(b, { f: (y, z) => X - L.lean * easeLean(z, z0, H, bend) - L.plan * Math.pow(Math.min(1, Math.abs(y) / hw), 4), dir: 1, sec, zb, zt: H });
  const w = (z) => halfWidthAt(sec, z) * 0.985;
  // front coupler, anticlimber and trip gear: the same idea on all of them
  const under = () => {
    b.box(X - 0.12, X + 0.10, -hw * 0.80, hw * 0.80, fl - 0.24, fl - 0.10, kind === 'r211' ? K.dark : K.steelDark, kind === 'r211' ? M.PAINT : M.STEEL);
    for (const z of [fl - 0.21, fl - 0.17, fl - 0.13]) b.quad([X + 0.105, -hw * 0.8, z], [X + 0.105, hw * 0.8, z], [X + 0.105, hw * 0.8, z + 0.014], [X + 0.105, -hw * 0.8, z + 0.014], [1, 0, 0], K.black, M.PAINT);
    b.box(X - 0.9, X + 0.14, -0.17, 0.17, 0.52, 0.84, K.under, M.PAINT); b.box(X + 0.14, X + 0.24, -0.20, 0.20, 0.56, 0.80, K.steelDark, M.STEEL);
    for (const s of [1, -1]) b.box(X - 0.5, X - 0.2, s > 0 ? 0.55 : -0.9, s > 0 ? 0.9 : -0.55, 0.22, fl - 0.3, K.under, M.PAINT);
  };
  const lamp = (y, z, r, mat, off = 0.022) => f.patch(y - r, y + r, z - r, z + r, off, [1, 0, 0], mat);
  const doorLines = (y, za, zc, col) => { for (const s of [1, -1]) f.patch(s * y - 0.008, s * y + 0.008, za, zc, 0.014, col, M.PAINT, 1, 4); f.patch(-y, y, zc - 0.008, zc + 0.008, 0.014, col, M.PAINT); };
  const rail = (y, za, zc) => b.box(...(() => { const p = f.P(y, (za + zc) / 2, 0.05); return [p[0] - 0.012, p[0] + 0.012]; })(), y - 0.012, y + 0.012, za, zc, K.rail, M.STEEL);
  const dHalf = 0.37;

  if (kind === 'ntt') {
    const bon = L.bonnet ? rgb(L.bonnet) : K.black, boxy = c.name === 'R179';
    f.skin(8, 12, (y, z) => ({ col: z > fl + 1.98 ? bon : S, mat: z > fl + 1.98 ? M.PAINT : M.STEEL })).wrap(xe, (z) => (z > fl + 1.98 ? { col: S, mat: M.STEEL } : { col: S, mat: M.STEEL }));
    // black mask with both windows and the storm door
    const zl = fl + (A ? 0.74 : 0.70), zt = fl + 2.0, e = A ? 0.07 : 0.09, m = (z) => w(z) - e, rows = [[zl, -(m(zl) - 0.22), m(zl) - 0.22], [zl + 0.07, -(m(zl) - 0.05), m(zl) - 0.05], [zl + 0.16, -m(zl), m(zl)]];
    for (let k = 1; k <= 6; k++) { const z = zl + 0.16 + ((zt - zl - 0.16) * k) / 6; rows.push([z, -m(z), m(z)]); }
    f.shape(rows, 0.010, K.black, M.PAINT, 10);
    const top = [], tc = L.bonnet ? bon : K.black; for (let k = 0; k <= 4; k++) { const z = zt + ((H - 0.03 - zt) * k) / 4; const q = Math.max(0.02, w(z) - 0.06); top.push([z, -q, q]); } f.shape(top, 0.011, tc, M.PAINT, 8);
    // storm door
    doorLines(dHalf, fl - 0.02, fl + 1.93, K.steelDark);
    f.patch(-0.25, 0.25, fl + 0.90, fl + 1.72, 0.018, glass(boxy ? 0.10 : 0.18, 0), M.WINDSHIELD, 1, 3);
    f.patch(0.27, 0.31, fl + 0.72, fl + 0.88, 0.03, K.rail, M.RSTEEL);
    const wo = hw - (A ? 0.20 : 0.21), wi = 0.45, wz0 = fl + (A ? 0.92 : 0.88), wz1 = fl + 1.80;
    for (const s of [1, -1]) f.patch(Math.min(s * wi, s * wo), Math.max(s * wi, s * wo), wz0, wz1, 0.018, glass(boxy ? 0.10 : 0.2, 0), M.WINDSHIELD, 3, 4);
    // route bullet: window on the operator's left, upper corner
    const bs = L.bullet / 2, by = (wi + wo) / 2, bz = wz1 - bs - 0.04;
    f.patch(by - bs - 0.025, by + bs + 0.025, bz - bs - 0.025, bz + bs + 0.025, L.recess ? 0.019 : 0.024, K.black, M.RPAINT, 2, 2); f.patch(by - bs, by + bs, bz - bs, bz + bs, L.recess ? 0.022 : 0.030, K.black, M.BULLET, 2, 2);
    // lamps
    for (const s of [1, -1]) {
      const lx = hw - (A ? 0.30 : 0.34);
      if (L.lamps) { const k = L.lamps === 'v' ? 0.085 : 0.05; f.patch(s * lx - 0.22, s * lx + 0.20, fl + 0.10, fl + 0.44, 0.012, K.dark, M.RPAINT); lamp(s * (lx + 0.09), fl + 0.27 + k, 0.08, M.HEAD); lamp(s * (lx - 0.10), fl + 0.27 - k, 0.08, M.HEAD); f.patch(s * lx - 0.18, s * lx + 0.16, fl + 0.48, fl + 0.53, 0.022, [0.6, 0, 0], M.TAIL); }
      else { f.patch(s * lx - 0.21, s * lx + 0.21, fl + 0.08, fl + 0.32, 0.012, K.dark, M.RPAINT); lamp(s * lx - 0.10, fl + 0.20, 0.082, M.HEAD); lamp(s * lx + 0.10, fl + 0.20, 0.082, M.HEAD); f.patch(s * lx - 0.10, s * lx + 0.10, fl + 0.38, fl + 0.44, 0.02, [0.6, 0, 0], M.TAIL); }
      const mz = fl + 1.96, my = w(mz) - 0.20; lamp(s * my, mz, 0.05, M.TAIL, 0.026);
      rail(s * (dHalf + 0.055), fl + 0.1, fl + 0.68);
    }
    f.digits(-(hw * 0.5) - 0.13, fl + 0.55, 0.10, 4, 0.016, K.black);
    f.patch(hw * 0.5 - 0.10, hw * 0.5 + 0.10, fl + 0.46, fl + 0.66, 0.016, decal('mta'), M.DECAL);
    f.patch(-0.09, 0.09, fl + 0.46, fl + 0.64, 0.02, decal('flag'), M.DECAL);
  } else if (kind === 'r62') {
    const fg = rgb('#aab0b3');
    f.skin(8, 12, () => ({ col: fg, mat: M.PAINT })).wrap(xe, (z) => (z > fl + 1.98 ? { col: fg, mat: M.PAINT } : { col: S, mat: M.STEEL }));
    const wo = hw - 0.17, wi = 0.44, wz0 = fl + 0.94, wz1 = fl + 1.78;
    for (const s of [1, -1]) { f.patch(Math.min(s * (wi - 0.03), s * (wo + 0.05)), Math.max(s * (wi - 0.03), s * (wo + 0.05)), wz0 - 0.05, wz1 + 0.05, 0.008, K.black, M.RPAINT, 2, 2); f.patch(Math.min(s * wi, s * wo), Math.max(s * wi, s * wo), wz0, wz1, 0.014, glass(0.14, 0), M.WINDSHIELD, 2, 2); }
    f.patch(-dHalf, dHalf, fl - 0.05, fl + 1.92, 0.008, S, M.STEEL, 2, 3); doorLines(dHalf, fl - 0.04, fl + 1.92, K.line);
    f.patch(-0.23, 0.23, fl + 0.94, fl + 1.72, 0.016, glass(0.16, 0), M.WINDSHIELD);
    f.patch(0.24, 0.30, fl + 0.70, fl + 0.86, 0.03, K.steelDark, M.RSTEEL);
    const bs = 0.23, by = (wi + wo) / 2, bz = wz1 - bs - 0.03; f.patch(by - bs - 0.03, by + bs + 0.03, bz - bs - 0.03, bz + bs + 0.03, 0.018, K.black, M.RPAINT); f.patch(by - bs, by + bs, bz - bs, bz + bs, 0.024, K.black, M.BULLET);
    for (const s of [1, -1]) {
      const lx = hw - 0.33; f.patch(s * lx - 0.23, s * lx + 0.23, fl + 0.10, fl + 0.34, 0.010, K.steelDark, M.RSTEEL); lamp(s * lx - 0.11, fl + 0.22, 0.09, M.HEAD); lamp(s * lx + 0.11, fl + 0.22, 0.09, M.HEAD);
      lamp(s * lx, fl + 0.46, 0.055, M.TAIL); lamp(s * (hw - 0.34), fl + 1.96, 0.05, M.TAIL); rail(s * (dHalf + 0.055), fl + 0.05, fl + 0.85);
    }
    f.digits(-0.14, fl + 0.50, 0.11, 4, 0.02, K.black); f.patch(hw * 0.55 - 0.09, hw * 0.55 + 0.09, fl + 0.62, fl + 0.80, 0.014, decal('mta'), M.DECAL);
    f.patch(-hw * 0.55 - 0.10, -hw * 0.55 + 0.10, fl + 0.60, fl + 0.80, 0.014, decal('flag'), M.DECAL);
    f.patch(-0.30, 0.30, fl + 2.02, fl + 2.10, 0.012, K.line, M.RPAINT);
  } else if (kind === 'r46' || kind === 'r68') {
    const r68 = kind === 'r68', fg = r68 ? S : rgb('#a9afb3');
    f.skin(8, 12, () => ({ col: fg, mat: r68 ? M.STEEL : M.STEEL })).wrap(xe, () => ({ col: S, mat: M.STEEL }));
    const zl = fl + (r68 ? 0.84 : 0.80), zt = fl + (r68 ? 1.90 : 1.98), e = r68 ? 0.12 : 0.08, rows = []; for (let k = 0; k <= 6; k++) { const z = zl + ((zt - zl) * k) / 6, q = w(z) - e; rows.push([z, -q, q]); }
    f.shape(rows, 0.009, K.black, M.PAINT, 10);
    const wo = hw - 0.20, wi = 0.46, wz0 = zl + 0.06, wz1 = zt - 0.07;
    for (const s of [1, -1]) f.patch(Math.min(s * wi, s * wo), Math.max(s * wi, s * wo), wz0, wz1, 0.016, glass(0.12, 0), M.WINDSHIELD, 2, 3);
    if (r68) { f.patch(-dHalf, dHalf, fl - 0.04, fl + 1.92, 0.012, S, M.STEEL, 2, 3); doorLines(dHalf, fl - 0.04, fl + 1.92, K.line); } else { f.patch(-dHalf, dHalf, fl - 0.04, zl, 0.012, S, M.STEEL); doorLines(dHalf, fl - 0.04, fl + 1.94, K.steelDark); }
    f.patch(-0.24, 0.24, fl + 0.92, fl + 1.74, 0.020, glass(0.14, 0), M.WINDSHIELD, 1, 2); f.patch(0.27, 0.32, fl + 0.66, fl + 0.82, 0.03, K.rail, M.RSTEEL);
    const bs = L.bullet / 2, by = (wi + wo) / 2, bz = wz1 - bs - 0.02; f.patch(by - bs - 0.04, by + bs + 0.04, bz - bs - 0.03, bz + bs + 0.03, 0.020, K.black, M.RPAINT, 1, 2); f.patch(by - bs, by + bs, bz - bs, bz + bs, 0.028, K.black, M.BULLET, 1, 2);
    if (c.name === 'R44') { f.patch(-w(fl + 0.6) + 0.06, w(fl + 0.6) - 0.06, fl + 0.58, fl + 0.74, 0.010, K.blue2, M.PAINT, 6, 1); }
    for (const s of [1, -1]) {
      const lx = hw - 0.36;
      if (r68) { f.patch(s * lx - 0.12, s * lx + 0.12, fl + 0.06, fl + 0.52, 0.012, K.dark, M.RPAINT); lamp(s * lx, fl + 0.18, 0.09, M.HEAD); lamp(s * lx, fl + 0.40, 0.09, M.HEAD); lamp(s * lx, fl + 0.64, 0.055, M.TAIL); }
      else { f.patch(s * lx - 0.24, s * lx + 0.24, fl + 0.12, fl + 0.36, 0.012, K.dark, M.RPAINT); lamp(s * lx - 0.11, fl + 0.24, 0.09, M.HEAD); lamp(s * lx + 0.11, fl + 0.24, 0.09, M.HEAD); lamp(s * lx, fl + 0.47, 0.05, M.TAIL); }
      lamp(s * (w(fl + 1.98) - 0.18), fl + 2.02, 0.055, M.TAIL); rail(s * (dHalf + 0.06), fl + 0.05, fl + 0.72);
    }
    f.digits(-hw * 0.5 - 0.14, fl + (r68 ? 0.66 : 0.42), 0.11, 4, 0.02, K.black); f.patch(hw * 0.5 - 0.1, hw * 0.5 + 0.1, fl + (r68 ? 0.60 : 0.36), fl + (r68 ? 0.80 : 0.56), 0.02, decal('mta'), M.DECAL);
  } else { // R211: blue frame with gold edges around a black glass front
    f.skin(9, 12, () => ({ col: K.blue, mat: M.PAINT })).wrap(xe, () => ({ col: K.blue, mat: M.PAINT }));
    const mrows = [[0.60, 0.62], [0.66, 0.80], [0.76, 0.95], [0.95, 1.06], [1.20, 1.13], [1.45, 1.15], [1.70, 1.12], [1.90, 1.05], [2.08, 0.93], [2.24, 0.72], [2.36, 0.46]].map(([z, y]) => [Math.min(fl + z, H - 0.02), -Math.min(y * hw / 1.32, w(fl + z) - 0.10), Math.min(y * hw / 1.32, w(fl + z) - 0.10)]);
    f.shape(mrows, 0.010, K.black, M.PAINT, 10);
    // gold line along the lower edge of the glass and down to the corners
    for (const s of [1, -1]) f.shape([[fl + 0.10, s * (hw - 0.16), s * (hw - 0.10)], [fl + 0.35, s * (hw - 0.30), s * (hw - 0.22)], [fl + 0.52, s * (hw - 0.52), s * (hw - 0.42)], [fl + 0.60, s * (hw - 0.80), s * (hw - 0.68)]], 0.014, K.gold, M.PAINT, 1);
    f.patch(-(hw - 0.68), hw - 0.68, fl + 0.545, fl + 0.60, 0.014, K.gold, M.PAINT, 4, 1);
    f.shape([[fl - 0.20, -(hw - 0.12), hw - 0.12], [fl + 0.06, -(hw - 0.14), hw - 0.14]], 0.012, S, M.STEEL, 10);
    doorLines(dHalf + 0.02, fl - 0.02, fl + 1.95, K.line);
    f.patch(-0.27, 0.27, fl + 0.78, fl + 1.80, 0.018, glass(0.14, 0), M.WINDSHIELD, 1, 4);
    for (const s of [1, -1]) f.patch(Math.min(s * 0.45, s * (hw - 0.33)), Math.max(s * 0.45, s * (hw - 0.33)), fl + 0.84, fl + 1.80, 0.018, glass(0.24, 0), M.WINDSHIELD, 3, 4);
    const bs = L.bullet / 2, by = (0.45 + hw - 0.33) / 2, bz = fl + 1.80 - bs; f.patch(by - bs - 0.03, by + bs + 0.03, bz - bs - 0.03, bz + bs + 0.03, 0.024, K.black, M.RPAINT, 2, 2); f.patch(by - bs, by + bs, bz - bs, bz + bs, 0.031, K.black, M.BULLET, 2, 2);
    f.patch(-0.36, 0.36, fl + 1.98, fl + 2.11, 0.026, K.black, M.DEST, 2, 1);
    for (const s of [1, -1]) { // LED strips
      const lx = hw - 0.42; f.patch(s * lx - 0.25, s * lx + 0.25, fl + 0.14, fl + 0.34, 0.016, K.black, M.RPAINT, 2, 1);
      f.patch(s * lx - 0.21, s * lx + 0.21, fl + 0.255, fl + 0.305, 0.024, [0.5, 0, 0], M.HEAD, 2, 1); f.patch(s * lx - 0.21, s * lx + 0.21, fl + 0.175, fl + 0.215, 0.024, [0.5, 0, 0], M.TAIL, 2, 1);
      const mz = fl + 2.10; lamp(s * Math.min(0.80, w(mz) - 0.12), mz, 0.045, M.TAIL, 0.024);
    }
    f.digits(-hw * 0.5 - 0.13, fl + 0.40, 0.10, 4, 0.02, K.white); f.patch(hw * 0.42 - 0.09, hw * 0.42 + 0.09, fl + 0.36, fl + 0.54, 0.02, decal('mta'), M.DECAL); f.patch(-0.09, 0.09, fl + 0.34, fl + 0.52, 0.024, decal('flag'), M.DECAL);
    // blue sweeps back over the first part of the side, with a gold edge
    for (const s of [1, -1]) for (let k = 0; k < 6; k++) {
      const za = zb + ((fl + 1.98 - zb) * k) / 6, zc = zb + ((fl + 1.98 - zb) * (k + 1)) / 6, e = (z) => xe - 0.03 - 0.55 * Math.pow(1 - (z - zb) / 2.18, 1.6), y = s * (hw + 0.003), y2 = s * (hw + 0.004);
      const clear = za > fl + 0.85 && za < fl + 1.62; if (clear) continue; // cab window
      b.quad([e(za), y, za], [xe, y, za], [xe, y, zc], [e(zc), y, zc], [0, s, 0], K.blue, M.PAINT); b.quad([e(za) - 0.05, y2, za], [e(za), y2, za], [e(zc), y2, zc], [e(zc) - 0.05, y2, zc], [0, s, 0], K.gold, M.PAINT);
    }
  }
  under();
  if (L.roofBox) b.box(X - 2.0, X - 1.1, -0.35, 0.35, H - 0.05, H + 0.09, K.grey, M.PAINT, 'z');
}
export const trainLength = (cls) => carClass(cls).len;
