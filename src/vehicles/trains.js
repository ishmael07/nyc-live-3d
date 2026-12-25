// Subway cars, built from measurements: 1 unit = 1 metre, x forward, y left, z up from the rail head, origin = middle of the car.
import { Builder, Face, halfWidthAt, roof, rgb, sideDigits } from './geom.js';
import { M } from './ids.js';
import { carClass } from './fleet.js';
import { layerOf } from './ids.js';
import { FRONT } from './fronts.js';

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
const NTT = { led: 1, kit: 'a', flute: [], bead: 0.70, steel: '#c9cdd0', roof: '#7d8286', win: [0.90, 1.79], seatA: '#8792c6', seatB: '#8792c6', sign: '#ff7a14', face: 'ntt', lean: 0.30, plan: 0.10, sideSign: 'window', one: 1.50, truck: '#26282b', floorCol: '#2b2d31', walls: '#d5d6d2' };
const ORANGE = { seatA: '#e0702a', seatB: '#e6a02c', alt: 1 };
const LOOK = {
  R62: { led: 0, kit: 'd', mid: 1, one: 1.34, flute: [[-0.16, 0.74]], steel: '#c4c8ca', roof: '#878b8d', win: [0.84, 1.76], ...ORANGE, sign: '#ffffff', face: 'r62', lean: 0.05, plan: 0.05, sideSign: 'window', sill: '#4a4d50', truck: '#26282b', floorCol: '#3c3a37', walls: '#cfc8b8' },
  R142: { ...NTT, bullet: 0.40, recess: 1, seam: 1, bead: 0, truck: '#5d6165', lightBelow: 1 }, R142A: { ...NTT, bullet: 0.47 }, R188: { ...NTT, bullet: 0.47, roofBox: 1 },
  R143: { ...NTT, kit: 'b', one: 1.22, bullet: 0.46, seatA: '#86a0d0', seatB: '#86a0d0', lean: 0.26, lamps: 'v', loop: 1, flagLow: 1 },
  R160: { ...NTT, kit: 'b', one: 1.22, bullet: 0.46, seatA: '#86a0d0', seatB: '#86a0d0', sign: '#ff6a10', lean: 0.26, lamps: 'v', loop: 1 },
  R179: { ...NTT, kit: 'b', one: 1.22, bullet: 0.50, seatA: '#6a86c4', seatB: '#6a86c4', sign: '#ff8a1c', lean: 0.12, plan: 0.07, lamps: 'v2', wideSign: 1, loop: 1 },
  R211: { led: 1, kit: 'c', flute: [], steel: '#ccd0d3', roof: '#71767b', win: [0.90, 1.76], seatA: '#1f2f86', seatB: '#e2a51f', sign: '#ffffff', face: 'r211', lean: 0.34, plan: 0.14, sideSign: 'window', one: 1.0, wideSign: 1, stripe: 'r211', doorLed: 1, bullet: 0.52, truck: '#2a2c2f', floorCol: '#33363c', walls: '#e4e6e6', yellow: 1, gold: 1 },
  R46: { led: 0, kit: 'f', mid: 1, one: 1.62, sideLed: 2, flute: [[-0.16, 0.30]], steel: '#bcc1c4', roof: '#7b8083', win: [0.78, 1.78], ...ORANGE, sign: '#e6ecc4', face: 'r46', lean: 0.16, plan: 0.08, sideSign: 'window', bullet: 0.52, ell: 1, sill: '#8b9196', truck: '#26282b', floorCol: '#45403a', walls: '#cdb48c' },
  R68: { led: 0, kit: 'e', mid: 1, one: 1.62, flute: [[-0.16, 0.52]], steel: '#b3b7b9', roof: '#74797c', win: [0.80, 1.76], ...ORANGE, sign: '#ffffff', face: 'r68', lean: 0.10, plan: 0.06, sideSign: 'window', bullet: 0.52, ell: 1, sill: '#8b9196', truck: '#26282b', floorCol: '#403d39', walls: '#d3cbb9' },
};
LOOK.R62A = { ...LOOK.R62, steel: '#bfc3c5', roof: '#7f8385', sill: '#9aa0a4' };
LOOK.R211A = LOOK.R211T = LOOK.R211S = LOOK.R211;
LOOK.R68A = { ...LOOK.R68, steel: '#b9bdbf', stripUnderSign: 0 };
LOOK.R44 = { ...LOOK.R46, stripe: 'r44', flute: [], sideLed: 0, sign: '#ffffff' };
export const lookOf = (cls) => LOOK[carClass(cls).name];

export function trainLook(cls) {
  const c = carClass(cls), l = LOOK[c.name];
  return { box: [c.w / 2 - 0.12, c.floor, c.floor + 2.12, c.body / 2 - 0.15], seatA: l.seatA, seatB: l.seatB, sign: l.sign, led: l.led, bus: 0, len: c.body, face: FRONT[c.name].face };
}

export const solid = (holes, x0, x1, z) => { // stretches of wall at height z that no opening interrupts
  let r = [[x0, x1]]; for (const h of holes) if (z > h.z0 && z < h.z1) r = r.flatMap(([a, e]) => (h.x1 <= a || h.x0 >= e ? [[a, e]] : [[a, h.x0], [h.x1, e]].filter(([p, q]) => q - p > 0.01))); return r;
};
// half cross-section: upright side, a round shoulder, then a shallow arch over the middle
function trainSection(w, h, zb, zw, r = 0.40) {
  const hw = w / 2, pts = [[hw, zb], [hw, zw]], ya = hw - r * 0.92, za = zw + (h - zw) * 0.70;
  for (let k = 1; k <= 5; k++) { const a = (k / 5) * 1.32; pts.push([ya + (hw - ya) * Math.cos(a), zw + (za - zw) * (Math.sin(a) / Math.sin(1.32))]); }
  const [y0, z0] = pts[pts.length - 1]; for (let k = 1; k <= 3; k++) { const y = y0 * (1 - k / 3); pts.push([y, z0 + (h - z0) * (1 - (y / y0) ** 2)]); } pts[pts.length - 1] = [0, h];
  return pts;
}
// where the doors, windows and signs are; shared by the normal and the close-up model
export function carLayout(c, L, cab) {
  const hx = c.body / 2, hw = c.w / 2, fl = c.floor, zb = fl - 0.2, zw = fl + 1.98, sec = trainSection(c.w, c.h, zb, zw);
  const xf = cab ? hx - L.lean - L.plan - 0.16 : hx - 0.06, xr = -hx + 0.06;
  const doorX = c.doors === 3 ? [-5.05, 0, 5.05] : c.body > 20 ? [-8.62, -2.9, 2.9, 8.62] : [-6.63, -2.21, 2.21, 6.63];
  const dw = c.doorW, dz0 = fl - 0.02, dz1 = fl + 1.9, [w0, w1] = L.win, gaps = [], holes = [];
  const win = (x0, x1, z0 = fl + w0, z1 = fl + w1) => { const h = { x0, x1, z0, z1 }; holes.push(h); return h; };
  for (const x of doorX) holes.push({ x0: x - dw / 2, x1: x + dw / 2, z0: dz0, z1: dz1, door: 1 });
  for (let k = 0; k + 1 < doorX.length; k++) gaps.push([doorX[k] + dw / 2, doorX[k + 1] - dw / 2]);
  let signAt = null;
  const post = c.body > 20 ? 0.20 : 0.13, mar = c.body > 20 ? 0.24 : c.doors === 3 ? 0.30 : 0.22, gSign = Math.floor((gaps.length - 0.5) / 2);
  gaps.forEach(([a, e], k) => {
    const mid = (a + e) / 2, w1 = L.one ? Math.min(L.one, e - a - 0.5) : 0, l = w1 ? win(mid - w1 / 2, mid + w1 / 2) : win(a + mar, mid - post / 2); if (w1) l.bar = l.z1 - 0.34; else win(mid + post / 2, e - mar);
    if (k === gSign) signAt = L.sideSign === 'window' ? L.one ? { x0: l.x0 + 0.04, x1: l.x1 - 0.04, z0: l.z1 - 0.30, z1: l.z1 - 0.045 } : { x0: l.x0 + 0.06, x1: l.x1 - 0.06, z0: l.z1 - 0.27, z1: l.z1 - 0.05 } : { x0: mid - (L.wideSign ? 0.85 : 0.66), x1: mid + (L.wideSign ? 0.85 : 0.66), z0: fl + 1.72, z1: fl + 1.90 };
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
  const stripes = L.stripe === 'r44' ? [[0.40, 0.62, K.blue2]] : [];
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
        b.panel(s, yi, h.x0, h.x1, h.z0, h.z1, glass(0.2), M.GLASS); if (h.bar) b.panel(s, hw - 0.008, h.x0, h.x1, h.bar - 0.035, h.bar, S, M.STEEL);
      }
    }
    const inWin = L.sideSign === 'window', ys = inWin ? hw - 0.012 : hw + 0.012;
    if (!inWin) b.panel(s, hw + 0.006, signAt.x0 - 0.03, signAt.x1 + 0.03, signAt.z0 - 0.03, signAt.z1 + 0.03, K.black, M.PAINT);
    else if (c.name === 'R68' || c.name === 'R62') b.panel(s, ys, signAt.x0 - 0.06, signAt.x1 + 0.06, signAt.z0 - 0.05, signAt.z0, S, M.STEEL); // metal strip below the roll sign
    b.panel(s, ys, signAt.x0, signAt.x1, signAt.z0, signAt.z1, K.black, M.SIDESIGN);
    sidePaint(b, c, L, s, { hw, fl, zb, zw, xf, xr, doorX, dw }, cab, K.blue, M.PAINT);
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
      for (const d of [-1, 1]) b.wheel(tx + d * wb, s * (gauge + 0.065), wr, wr, 0.13, s, 14, rgb('#3d3a37'), K.dark, wr * 0.55, M.PAINT);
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
function cabEnd(b, c, L, sec, zb, xe, S) { // the same measurements as the close-up model, laid on as flat patches
  const fl = c.floor, hw = c.w / 2, X = c.body / 2, H = c.h, kind = L.face, F = FRONT[c.name], bend = kind === 'ntt' ? 1.7 : kind === 'r211' ? 1.5 : 2.2, big = F.face === 6, full = F.step === 'full';
  const f = new Face(b, { f: (y, z) => X - L.lean * easeLean(z, fl + 0.55, H, bend) - L.plan * Math.pow(Math.min(1, Math.abs(y) / hw), 4), dir: 1, sec, zb, zt: H });
  const lamp = (y, z, r, mat, off = 0.022, col = [1, 0, 0]) => f.patch(y - r, y + r, fl + z - r, fl + z + r, off, col, mat);
  f.skin(8, 12, () => ({ col: S, mat: M.FRONT })).wrap(xe, () => ({ col: rimCol(F.face, S), mat: M.PAINT }));
  if (F.face <= 3 && F.face > 0 || big) rim(b, f, sec, fl, H, rimCol(F.face, S), M.PAINT);
  f.patch(-F.door[0], F.door[0], fl + F.door[1], fl + F.door[2], 0.014, glass(0.14, 0), M.WINDSHIELD, 1, 3);
  for (const [y0, y1, z0, z1] of F.win) f.patch(y0, y1, fl + z0, fl + z1, 0.014, glass(0.18, 0), M.WINDSHIELD, 3, 3);
  if (F.roll) { const [y, z, s] = F.roll, w = F.win[1]; if (!big) f.patch(w[0] > 0 ? w[0] : -w[1], w[0] > 0 ? w[1] : -w[0], fl + w[2], fl + w[3], 0.017, K.black, M.RPAINT, 3, 3); f.patch(y - s, y + s, fl + z - s, fl + z + s, 0.022, K.black, M.BULLET, 3, 3); }
  if (F.led) { const [z, s] = F.led; f.patch(-s - 0.03, s + 0.03, fl + z - s - 0.03, fl + z + s + 0.03, 0.012, K.dark, M.RPAINT, 2, 1); f.patch(-s, s, fl + z - s, fl + z + s, 0.018, [0, 0, 1], M.BULLET, 2, 2); }
  if (F.dest) { const [z, y, h] = F.dest; f.patch(-y - 0.03, y + 0.03, fl + z - h - 0.02, fl + z + h + 0.02, 0.012, K.black, M.RPAINT, 3, 1); f.patch(-y, y, fl + z - h, fl + z + h, 0.018, K.black, M.DEST, 3, 1); }
  for (const [y, z, r, k] of F.lamps) { lamp(y, z, r + 0.02, M.RDISC, 0.014, k === 'w' ? K.steelDark : K.grey); lamp(y, z, r, k === 'w' ? M.HEAD : M.TAIL, 0.022, [1, k === 'd' ? 1 : 0, 0]); }
  if (big) for (const s of [1, -1]) for (let k = 0; k < 6; k++) { const q = (k - 2.5) * 0.085; lamp(s * (1.0 - 0.625 * q), 0.42 - 0.78 * q, 0.032, M.HEAD); lamp(s * (1.06 - 0.625 * q), 0.372 - 0.78 * q, 0.016, M.TAIL); }
  if (F.flag) { const [y, z, w] = F.flag; f.patch(y - w, y + w, fl + z - w, fl + z + w, 0.020, decal('flag'), M.DECAL, 2, 1); }
  if (F.logo) { const [y, z, r] = F.logo; f.patch(y - r, y + r, fl + z - r, fl + z + r, 0.018, K.white, M.RDISC, 2, 2); f.patch(y - r * 0.68, y + r * 0.12, fl + z - r * 0.02, fl + z + r * 0.78, 0.024, decal('mta'), M.DECAL); }
  if (F.num) { const [y, z, h] = F.num; f.digits(y, fl + z, h, 3, 0.020, K.white); }
  // bumper, coupler and trip gear
  const aw = full ? hw * 0.965 : 0.60, bc = c.name === 'R44' ? K.gold : full ? K.dark : K.steelDark;
  for (let i = 0; i < 6; i++) { const y0 = -aw + (2 * aw * i) / 6, y1 = -aw + (2 * aw * (i + 1)) / 6, P = (y, o) => f.f(y, fl) + o; for (const z of [fl - 0.225, fl - 0.161, fl - 0.097]) { b.quad([P(y0, 0.10), y0, z], [P(y1, 0.10), y1, z], [P(y1, 0.10), y1, z + 0.044], [P(y0, 0.10), y0, z + 0.044], [1, 0, 0], bc, full ? M.PAINT : M.STEEL); b.quad([P(y0, -0.02), y0, z + 0.044], [P(y1, -0.02), y1, z + 0.044], [P(y1, 0.10), y1, z + 0.044], [P(y0, 0.10), y0, z + 0.044], [0, 0, 1], bc, full ? M.PAINT : M.STEEL); } }
  b.box(X - 0.9, X + 0.14, -0.17, 0.17, 0.52, 0.84, K.under, M.PAINT); b.box(X + 0.14, X + 0.24, -0.20, 0.20, 0.56, 0.80, K.steelDark, M.STEEL);
  for (const s of [1, -1]) b.box(X - 0.5, X - 0.2, s > 0 ? 0.55 : -0.9, s > 0 ? 0.9 : -0.55, 0.22, fl - 0.3, K.under, M.PAINT);
  // straps across the door
  for (const z of [0.62, 0.92, 1.24]) for (const s of [1, -1]) { const o = 0.012, q = [[s * 0.50, fl + z - o], [0, fl + z - 0.31 - o], [0, fl + z - 0.31 + o], [s * 0.50, fl + z + o]]; b.quad(...q.map((p) => f.P(p[0], p[1], 0.03)), [1, 0, 0], K.line, M.PAINT); }
  if (L.roofBox) b.box(X - 2.0, X - 1.1, -0.35, 0.35, H - 0.05, H + 0.09, K.grey, M.PAINT, 'z');
}
export const rimCol = (face, S) => (face === 6 ? [0.90, 0.92, 0.94] : face === 0 ? [0.69, 0.70, 0.71] : face === 5 ? [0.60, 0.61, 0.62] : face === 7 ? [0.76, 0.76, 0.73] : [0.77, 0.785, 0.80]);
// light edge that follows the outline of the front from the lower corners over the roof
export function rim(b, f, sec, fl, H, col, mat, off = 0.012, wd = 0.062) {
  const pts = sec.filter((p) => p[1] > fl + 0.1); pts.unshift([sec[0][0], fl + 0.75], [sec[0][0], fl + 1.4]); const P = [...pts, ...pts.slice(0, -1).reverse().map(([y, z]) => [-y, z])], cy = 0, cz = fl + 1.25;
  const O = P.map(([y, z]) => [y * 0.985, Math.min(z, H - 0.004)]), I = O.map(([y, z], i) => { const a = O[Math.max(0, i - 1)], e = O[Math.min(O.length - 1, i + 1)], dy = e[0] - a[0], dz = e[1] - a[1], l = Math.hypot(dy, dz) || 1; let n = [-dz / l, dy / l]; if (n[0] * (cy - y) + n[1] * (cz - z) < 0) n = [-n[0], -n[1]]; return [y + n[0] * wd, z + n[1] * wd]; });
  for (let i = 0; i + 1 < O.length; i++) b.quad(f.P(...O[i], off), f.P(...O[i + 1], off), f.P(...I[i + 1], off), f.P(...I[i], off), [f.dir, 0, 0], col, mat, null, [O[i], O[i + 1], I[i + 1], I[i]].map((p) => f.N(p[0], p[1])));
}
// paint on the sides that belongs to one class
export function sidePaint(b, c, L, s, { hw, fl, zb, zw, xf, xr, doorX, dw }, cab, blue, mat) {
  const y = s * (hw + 0.003), Q = (xa, xb, xc, xd, z0, z1, col, m = mat, o = 0) => b.quad([xa, y + s * o, z0], [xb, y + s * o, z0], [xc, y + s * o, z1], [xd, y + s * o, z1], [0, s, 0], col, m);
  if (L.stripe === 'r211') {
    const wh = [0.90, 0.92, 0.94]; Q(xr, xr + 0.10, xr + 0.10, xr, zb, zw, wh); if (!cab) Q(xf - 0.10, xf, xf, xf - 0.10, zb, zw, wh); if (!cab) return;
    const d = doorX[doorX.length - 1], x1 = d + dw / 2 + 0.03, x0 = d - dw / 2 - 0.03, g = 0.045, n = 5; Q(xf - 0.07, xf, xf, xf - 0.07, zb, zw, wh);
    // yellow line ahead of the first door, blue from there to behind the door
    for (let k = 0; k < n; k++) { const e = (t) => x1 + 0.10 + 0.17 * (1 - t) * (1 - t), r = (t) => x0 - 0.24 - 0.10 * t * t, a = k / n, q = (k + 1) / n, z = (t) => zb + (zw - zb) * t; Q(x1, e(a), e(q), x1, z(a), z(q), blue); Q(e(a), e(a) + g, e(q) + g, e(q), z(a), z(q), [0.96, 0.72, 0.12]); Q(r(a), x0, x0, r(q), z(a), z(q), blue); }
    Q(x0, x1, x1, x0, fl + 1.96, zw, blue);
  } else if (/^R(142|142A|188)$/.test(c.name)) { // dark red bar at the waist, ahead of and behind the first door
    if (!cab) return; const d = doorX[doorX.length - 1], red = [0.50, 0.28, 0.31]; Q(d + dw / 2 + 0.06, xf - 0.5, xf - 0.5, d + dw / 2 + 0.06, fl + 0.62, fl + 0.76, red, mat, 0.004); Q(d - dw / 2 - 0.50, d - dw / 2 - 0.06, d - dw / 2 - 0.06, d - dw / 2 - 0.50, fl + 0.62, fl + 0.76, red, mat, 0.004);
  }
}
export const trainLength = (cls) => carClass(cls).len;
