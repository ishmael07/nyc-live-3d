// An ambulance and a fire engine for the street, drawn on the frames of the van and of the truck: the engine as it is, the ambulance until its real model has come (cars/table.js). They join the list of cars when this file is loaded, before the traffic is set up, and then look and move like every other car.
// Our own livery: white with a red band, red with a white one. No badge of a real department.
import { Kit } from '../../kit.js';
import { BODIES, TYPES, WHEEL, SPEC, body, wheels, kindOf, lump } from '../../cars.js';
import { TABLE } from '../../cars/kinds.js';
const PI = Math.PI, RED = 0xa80f12, REFL = 0xd9d6c8, STEEL = 0x9a9fa3, BLACK = 0x101113;
// letters of five by seven dots, as rows of bits
const FONT = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], I: [14, 4, 4, 4, 4, 4, 14], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], U: [17, 17, 17, 17, 17, 17, 14] };
/** Letters as thin plates. o: the lower left corner, u: which way it reads, up is up, n: outwards. h: how tall. */
function word(k, text, [x, y, z], [ux, uy], [nx, ny], h) { const s = h / 7, w = s * 6; [...text].forEach((c, i) => { const g = FONT[c]; if (!g) return; g.forEach((row, r) => { for (let b = 0; b < 5; b++) { if (!(row & (16 >> b))) continue; let e = b; while (e < 4 && row & (16 >> (e + 1))) e++; const a = i * w + b * s, d = i * w + (e + 1) * s, z1 = z + (7 - r) * s, z0 = z1 - s, X = x + nx * 0.006, Y = y + ny * 0.006; k.quad([X + ux * a, Y + uy * a, z0], [X + ux * d, Y + uy * d, z0], [X + ux * d, Y + uy * d, z1], [X + ux * a, Y + uy * a, z1]); b = e; } }); }); }
const wide = (text, h) => (text.length * 6 - 1) * (h / 7);
/** Slanted stripes across the back, so that nobody drives into it: from the middle down to both sides. */
function chevrons(k, x, W, z0, z1, n) { const w = W / n, c = (y) => Math.max(0, Math.min(W, y)); for (const s of [1, -1]) for (let i = 0; i <= n; i++) { k.set(i & 1 ? RED : 0xc9b71a, 0.35); const Q = [[x, s * c(i * w), z0], [x, s * c((i + 1) * w), z0], [x, s * c(i * w), z1], [x, s * c((i - 1) * w), z1]]; if (s > 0) Q.reverse(); k.quad(...Q); } }

SPEC.ambu = { ...SPEC.van, dlo: [0.98, 0.98] };
SPEC.engine = { ...SPEC.cabover, ax: [2.42, -2.35] };
function ambulance(fine) {
  const S = SPEC.ambu, k = new Kit(), zero = (f, kind = 0) => kindOf(k, f, kind, 0); body(k, S, fine); wheels(k, S, fine, 2, [S.ax[0]]); wheels(k, S, fine, 2, [S.ax[1]], S.W + 0.06);
  const X0 = -3.42, X1 = 0.78, W = 1.14, Z0 = 0.98, Z1 = 2.92; zero(() => {
    k.set(0xdcdddb, 0.34).box(X0, -W, Z0, X1, W, Z1, ''); for (const s of [1, -1]) { k.set(0xdcdddb, 0.34).box(X0, s > 0 ? W - 0.05 : -W, 0.5, -2.25, s > 0 ? W : -W + 0.05, Z0, ''); k.box(-1.25, s > 0 ? W - 0.05 : -W, 0.42, X1, s > 0 ? W : -W + 0.05, Z0, ''); } // the box and its skirts, open over the wheels
    k.set(BLACK, 0.7).box(X0 - 0.22, -W + 0.06, 0.46, X0, W - 0.06, 0.60, ''); k.set(STEEL, 0.4, 0.7).box(X0 - 0.2, -W + 0.1, 0.6, X0, W - 0.1, 0.615, '');
    for (const s of [1, -1]) { const y = s * (W + 0.004), n = [0, s], u = [-s, 0], at = (x, z) => [x, y, z], band = (a, b, z0, z1, c, r = 0.35) => { k.set(c, r); const A = at(s > 0 ? b : a, z0), B = at(s > 0 ? a : b, z0), C = at(s > 0 ? a : b, z1), D = at(s > 0 ? b : a, z1); k.quad(A, B, C, D); }; band(X0, X1, 1.24, 1.56, RED); band(X0, X1, 1.60, 1.64, REFL, 0.25); if (fine === null) continue; band(X0, X1, 1.17, 1.20, REFL, 0.25);
      const T = 0.27, L = wide('AMBULANCE', T); k.set(RED, 0.4); word(k, 'AMBULANCE', [s > 0 ? -1.32 + L / 2 : -1.32 - L / 2, y, 2.33], u, n, T);
      if (fine) { k.set(0x8d9193, 0.5, 0.3); for (const x of [0.70, 0.02, -1.22, -2.36, -3.30]) k.box(x - 0.006, s > 0 ? W : -W - 0.004, 0.52 + (x < -1 && x > -2.4 ? 0.5 : 0), x + 0.006, s > 0 ? W + 0.004 : -W, 2.2, ''); k.box(X0 + 0.1, s > 0 ? W : -W - 0.004, 2.195, X1 - 0.08, s > 0 ? W + 0.004 : -W, 2.206, ''); k.set(0x2a2c2e, 0.4, 0.5); for (const x of [0.12, -1.12, -2.46]) k.box(x - 0.05, s > 0 ? W : -W - 0.02, 1.38, x + 0.05, s > 0 ? W + 0.02 : -W, 1.44, ''); if (s < 0) k.set(0x16191c, 0.1).box(-0.55, -W - 0.008, 1.72, -0.1, -W, 2.1, ''); }
    }
    // the front of the box above the cab, and its back with two doors
    k.set(RED, 0.4); const H = 0.17, L = wide('AMBULANCE', H); if (fine !== null) word(k, 'AMBULANCE', [X1 + 0.004, -L / 2, 2.64], [0, 1], [1, 0], H); if (fine !== null) { chevrons(k, X0 - 0.005, W - 0.03, 0.66, 1.5, 6); k.set(0x15181b, 0.1); for (const s of [1, -1]) k.box(X0 - 0.012, s * 0.5 - 0.26, 1.78, X0, s * 0.5 + 0.26, 2.34, ''); k.set(0x75797b, 0.4, 0.5).box(X0 - 0.01, -0.008, 0.66, X0, 0.008, 2.6, ''); for (const s of [1, -1]) k.box(X0 - 0.05, s * 0.1 - 0.02, 1.5, X0, s * 0.1 + 0.02, 1.74, ''); k.set(RED, 0.4); word(k, 'AMBULANCE', [X0 - 0.004, wide('AMBULANCE', 0.15) / 2, 2.42], [0, -1], [-1, 0], 0.15); }
    for (const [x, y, z, a, b, c] of [...[1, -1].flatMap((s) => [[X1 + 0.02, s * 0.93, 2.78, 0.02, 0.16, 0.07], [X0 - 0.02, s * 0.93, 2.78, 0.02, 0.16, 0.07], [X1 - 0.25, s * (W + 0.02), 2.78, 0.16, 0.02, 0.07], [X0 + 0.25, s * (W + 0.02), 2.78, 0.16, 0.02, 0.07]]), [1.05, 0, 2.60, 0.10, 0.5, 0.05]]) k.set(0x9c1114, 0.12).box(x - a, y - b, z - c, x + a, y + b, z + c, ''); // lamps, dark as long as it only drives
  }); for (const s of [1, -1]) zero(() => { k.set(0x8c0d10, 0.2).box(X0 - 0.03, s * 0.98 - 0.08, 1.56, X0, s * 0.98 + 0.08, 1.72, ''); }, 2);
  return k.done();
}
function engine(fine) {
  const S = SPEC.engine, k = new Kit(), zero = (f, kind = 0) => kindOf(k, f, kind, 0), paint = (f) => { k.set(0xffffff, 0.3); kindOf(k, f, 0, 1); }; body(k, S, fine); const X0 = -4.5, W = 1.17, WX = (s, a, b) => (s > 0 ? [a, b] : [-b, -a]);
  wheels(k, S, fine, 2, [S.ax[0]]); wheels(k, S, fine, 2, [S.ax[1]], W + 0.02, true);
  paint(() => { k.box(0.62, -1.0, 0.72, 1.50, 1.0, 2.30, ''); for (const s of [1, -1]) { const [a, b] = WX(s, W - 0.1, W); k.box(X0, a, 0.62, -2.92, b, 1.42, ''); k.box(-1.78, a, 0.62, 0.0, b, 1.42, ''); k.box(X0, a, 1.42, 0.0, b, 1.52, ''); k.box(X0, a, 2.22, 0.0, b, 2.36, ''); k.box(-2.92, a, 1.02, -1.78, b, 1.42, ''); } k.box(X0, -W, 0.62, X0 + 0.08, W, 1.0, ''); k.box(X0, -W + 0.02, 2.0, -0.0, W - 0.02, 2.22, ''); });
  zero(() => {
    k.set(0x0b0b0c, 0.85).box(X0 + 0.1, -0.5, 0.5, 3.0, 0.5, 0.86, ''); k.set(0x26282a, 0.8).box(X0 + 0.06, -W + 0.08, 0.7, 0.0, W - 0.08, 2.1, ''); // frame, and the dark inside
    for (const s of [1, -1]) { const [a, b] = WX(s, W - 0.06, W - 0.03); k.set(STEEL, 0.38, 0.65); for (const [x0, x1] of [[X0 + 0.08, -2.96], [-2.88, -1.82], [-1.74, -0.06]]) { k.box(x0, a, 1.54, x1, b, 2.2, ''); if (fine) { k.set(0x6f7376, 0.45, 0.6); for (let z = 1.6; z < 2.18; z += 0.075) k.box(x0, s > 0 ? b : a - 0.003, z, x1, s > 0 ? b + 0.003 : a, z + 0.012, ''); k.set(STEEL, 0.38, 0.65); } } // roller shutters
      const band = (x0, x1, z0, z1, y) => k.quad([s > 0 ? x1 : x0, s * y, z0], [s > 0 ? x0 : x1, s * y, z0], [s > 0 ? x0 : x1, s * y, z1], [s > 0 ? x1 : x0, s * y, z1]); k.set(REFL, 0.25); band(X0, 0, 1.10, 1.24, W + 0.004); band(0.62, 3.1, 1.10, 1.24, 1.012);
      if (fine === null) continue; const [pa, pb] = WX(s, 0.6, W - 0.02); k.set(STEEL, 0.3, 0.8).box(0.04, pa, 0.62, 0.60, pb, 2.2, ''); if (fine) { const y = s * (W - 0.015); for (let i = 0; i < 6; i++) { const x = 0.13 + (i % 3) * 0.19, z = 1.78 + (i > 2 ? 0.2 : 0); k.set(0xe8e8e4, 0.3); k.at(x, y, z, 0, 0, (-s * PI) / 2).turn([[0.07, 0], [0.07, 0.02], [0, 0.022]], 12).at(); } k.set(0xc9a227, 0.3, 0.8); for (const [x, z] of [[0.18, 1.0], [0.46, 1.0], [0.32, 1.32]]) k.at(x, y, z, 0, 0, (-s * PI) / 2).turn([[0.075, 0], [0.075, 0.09], [0.06, 0.1], [0, 0.1]], 12).at(); k.set(0x15161a, 0.7); k.tube(Array.from({ length: 13 }, (_, i) => [0.62 + 0.9 * Math.sin((i / 12) * PI), s * (1.06 + 0.02), 0.9 + 0.55 * (i / 12)]), 0.055, 6); } // the pump with its dials and couplings, a thick hose
      k.set(0x14171a, 0.12).box(0.78, s > 0 ? 1.0 : -1.008, 1.5, 1.36, s > 0 ? 1.008 : -1.0, 2.05, ''); if (fine) { k.set(0xe9e9e6, 0.35); word(k, 'FIRE', [s > 0 ? 2.92 : 2.2, s * 1.03, 0.86], [-s, 0], [0, s], 0.17); k.set(STEEL, 0.35, 0.8); k.tube([[0.66, s * 1.06, 1.0], [0.66, s * 1.06, 1.9]], 0.018, 5); k.tube([[X0 + 0.02, s * (W - 0.1), 0.9], [X0 - 0.05, s * (W - 0.1), 1.0], [X0 - 0.05, s * (W - 0.1), 2.0], [X0 + 0.02, s * (W - 0.1), 2.1]], 0.018, 5); }
    }
    k.set(0xb9bdbf, 0.22, 0.95).box(3.36, -1.06, 0.44, 3.66, 1.06, 0.68, ''); k.set(BLACK, 0.7).box(X0 - 0.42, -W + 0.05, 0.5, X0, W - 0.05, 0.58, ''); k.set(0xe9e9e6, 0.35).box(3.665, -1.0, 0.52, 3.668, 1.0, 0.6, '');
    // hoses lie folded on top, ladders beside them
    k.set(0xcfc7a8, 0.9); for (let i = 0; i < (fine ? 7 : 3); i++) { const w = 1.5 / (fine ? 7 : 3); k.box(X0 + 0.25 + (i % 2) * 0.12, -0.35 + i * w * 0.9 - 0.3, 2.22, -0.5 - (i % 2) * 0.1, -0.35 + (i + 0.86) * w * 0.9 - 0.3, 2.42 + (i % 2) * 0.03, ''); } if (fine !== null) { k.set(0xc4c8ca, 0.35, 0.8); for (const z of [2.40, 2.72]) k.box(X0 + 0.1, 1.02, z, -0.1, 1.08, z + 0.05, ''); const n = fine ? 13 : 6; for (let i = 0; i <= n; i++) k.box(X0 + 0.14 + (i * 4.2) / n, 1.035, 2.42, X0 + 0.17 + (i * 4.2) / n, 1.065, 2.74, ''); chevrons(k, X0 - 0.006, W - 0.02, 1.02, 1.95, 7); }
    for (const [x, y, z, a, b, c] of [[2.62, 0, 2.47, 0.14, 0.86, 0.07], ...[1, -1].flatMap((s) => [[X0 + 0.1, s * 1.0, 2.46, 0.09, 0.14, 0.08], [3.40, s * 0.55, 1.0, 0.02, 0.09, 0.05]])]) k.set(0x9c1114, 0.12).box(x - a, y - b, z - c, x + a, y + b, z + c, '');
  }); for (const s of [1, -1]) zero(() => { k.set(0x8c0d10, 0.2).box(X0 - 0.03, s * 1.0 - 0.07, 0.70, X0, s * 1.0 + 0.07, 0.94, ''); }, 2); if (fine) for (const s of [1, -1]) { k.set(BLACK, 0.6); k.flag = 0; zero(() => { lump(k, 3.22, s * 1.17, 1.95, 0.05, 0.10, 0.20, 0.5, 8); k.tube([[3.2, s * 0.97, 2.2], [3.24, s * 1.12, 2.22], [3.22, s * 1.15, 2.1]], 0.012, 4); }); }
  return k.done();
}
const join = (spec, geo, size, name, len, w) => { let b = BODIES.findIndex((q) => q.spec === spec); if (b >= 0) return TYPES.findIndex((t) => t.body === b); b = BODIES.push({ spec, geo, far: BODIES.length, size }) - 1; WHEEL.push(SPEC[spec].r); return TYPES.push({ name, body: b, len, w }) - 1; };
/** Their numbers in the list of kinds (see TYPES in cars.js). */
export const AMBULANCE = join('ambu', ambulance, [6.5, 2.28, 2.92], 'ambulance', 6.5, 2.28), ENGINE = join('engine', engine, [8.3, 2.4, 2.5], 'engine', 8.3, 2.42);
/** Where the lamps of each kind are that blink: [x, y, z, colour 0 red 1 blue 2 white 3 amber, which half: 0 or 1, size]. A real model knows its own. */
export const LAMPS = {
  8: TABLE.cop?.beacon || [[-0.02, 0.42, 1.93, 0, 0, 1.15], [-0.02, -0.42, 1.93, 1, 1, 1.15], [-0.02, 0.05, 1.93, 2, 2, 0.75], [2.42, 0.34, 0.76, 0, 1, 0.5], [2.42, -0.34, 0.76, 1, 0, 0.5], [-2.44, 0.45, 1.36, 0, 1, 0.55], [-2.44, -0.45, 1.36, 1, 0, 0.55]],
  [AMBULANCE]: TABLE.medic?.beacon || [[0.82, 0.93, 2.78, 0, 0, 0.9], [0.82, -0.93, 2.78, 0, 1, 0.9], [1.17, 0, 2.6, 2, 2, 0.9], [-3.46, 0.93, 2.78, 0, 1, 0.8], [-3.46, -0.93, 2.78, 0, 0, 0.8], [0.5, 1.18, 2.78, 0, 1, 0.7], [0.5, -1.18, 2.78, 0, 0, 0.7], [2.95, 0.4, 0.76, 0, 0, 0.45], [2.95, -0.4, 0.76, 2, 1, 0.45]],
  [ENGINE]: [[2.62, 0.55, 2.5, 0, 0, 1.2], [2.62, -0.55, 2.5, 0, 1, 1.2], [2.70, 0, 2.5, 2, 2, 0.8], [-4.46, 1.0, 2.48, 0, 1, 0.9], [-4.46, -1.0, 2.48, 3, 0, 0.9], [3.44, 0.55, 1.0, 2, 1, 0.5], [3.44, -0.55, 1.0, 0, 0, 0.5]],
};
