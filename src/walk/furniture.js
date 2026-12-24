// New York street furniture, modelled after published sizes. Metres, z up, standing on the sidewalk, +x toward the roadway.
// Every piece comes in three levels: l = 0 at arm's length, 1 across the street, 2 down the block.
import * as THREE from 'three';
import { Kit } from './kit.js';

const GALV = [0x9b9fa0, 0.6, 0.35], DARK = [0x17191a, 0.45, 0.2], STEEL = [0x8f9496, 0.28, 0.9], pick = (l, a, b, c) => [a, b, c][l], TAU = Math.PI * 2;
const K = () => new Kit(), box = (k, x, y, z, w, d, h) => k.box(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, z > 0.03 ? '' : 'b');
const curve = (P, n) => new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))).getPoints(n).map((p) => [p.x, p.y, p.z]);
const ring = (k, z, r, t, n) => { const P = []; for (let i = 0; i <= n; i++) P.push([Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, z]); return k.tube(P, t, 4); };
const slats = (k, y0, y1, x, z, w, n, c) => { k.set(...c); for (let i = 0; i < n; i++) box(k, x + (i - (n - 1) / 2) * (w / n), (y0 + y1) / 2, z, (w / n) * 0.72, y1 - y0, 0.035); };

/** One tied rubbish sack: heavy at the bottom, pleats running up to the knot, a limp tuft on top. lean = how far the top hangs over toward `dir`. */
function sack(k, x, y, z, r, lean, dir, seed, seg, rings) {
  const at = (u, a) => { // u 0 bottom .. 1 end of the tuft
    const neck = 0.86, t = Math.min(1, u / neck), body = u < 0.09 ? 0.72 + (u / 0.09) * 0.2 : Math.pow(Math.max(0, 1 - Math.pow((t - 0.3) / 0.72, 2)), 0.62) * 1.02, up = u > neck ? (u - neck) / (1 - neck) : 0, ro = r * (u > neck ? 0.1 + 0.34 * up : Math.max(0.1, body)), pl = Math.min(1, Math.max(0, (t - 0.45) / 0.4));
    const lump = 0.075 * Math.sin(a * 2 + seed) * Math.sin(t * 4 + seed * 2) + 0.055 * Math.sin(a * 3 - seed * 1.7 + t * 5) + 0.035 * Math.sin(a * 5 + seed * 3.1 - t * 9), pleat = (0.10 * pl + 0.22 * up) * Math.sin(a * 9 + 2.2 * Math.sin(a * 2 + seed)) + 0.02 * pl * Math.sin(a * 17 + seed), R2 = ro * (1 + lump * (1 - 0.6 * pl) + pleat), h = r * (u < 0.09 ? u * 0.5 : 0.045 + 1.34 * Math.pow((t - 0.105) / 0.895, 0.92)) + up * r * 0.42, d = lean * r * t * t + up * lean * r * 0.9;
    return [x + Math.cos(a) * R2 + Math.cos(dir) * d, y + Math.sin(a) * R2 + Math.sin(dir) * d, z + h - up * up * r * 0.16]; };
  const b = k.p.length / 3, e = 0.012; for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const u = Math.min(1, Math.pow(i / rings, 0.92)), a = (j / seg) * TAU, p = at(u, a), q = at(Math.min(1, u + e), a), o = at(Math.max(0, u - e), a), s = at(u, a + 0.05), w = at(u, a - 0.05), ux = s[0] - w[0], uy = s[1] - w[1], uz = s[2] - w[2], vx = q[0] - o[0], vy = q[1] - o[1], vz = q[2] - o[2]; k.vert(...p, uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const q = b + i * (seg + 1) + j; k.i.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1); }
}
export const FURN = {
  /** The usual lamp: 30 ft octagonal steel pole, 8 ft arm, flat LED head. */
  cobra(l) {
    const s = pick(l, 8, 8, 4), k = K().set(...GALV); k.turn([[0.2, 0], [0.2, 0.03], [0.165, 0.03], [0.155, 0.9], [0.17, 0.9], [0.17, 0.95], [0.115, 0.95], [0.062, 9.14], [0, 9.16]].slice(l === 2 ? 6 : 0), s);
    if (l < 2) k.set(0x868a8b, 0.62, 0.35).box(0.15, -0.06, 0.35, 0.168, 0.06, 0.63); else k.turn([[0.165, 0], [0.16, 0.95]], s);
    k.set(...GALV).tube(curve([[0, 0, 8.5], [0.5, 0, 8.86], [1.4, 0, 9.1], [2.44, 0, 9.14]], pick(l, 14, 7, 3)), 0.032, pick(l, 8, 6, 3)); if (l < 2) k.tube([[0, 0, 9.05], [0.55, 0, 8.92]], 0.018, 6);
    k.set(0x8f9496, 0.5, 0.4); box(k, 2.72, 0, 9.08, 0.66, 0.3, 0.07); if (l < 2) { box(k, 2.58, 0, 9.15, 0.3, 0.2, 0.05); k.set(0x4a4d50, 0.5, 0.3).turn([[0.045, 0], [0.045, 0]], 3).at(2.6, 0, 9.2).turn([[0.04, 0], [0.04, 0.07], [0, 0.08]], 8).at(); }
    k.set(0xfff0d6, 0.3, 0, 14).quad([2.5, 0.11, 9.076], [2.98, 0.11, 9.076], [2.98, -0.11, 9.076], [2.5, -0.11, 9.076]); return k.done();
  },
  /** Bishop's crook, 1900: the lamp of the historic districts. */
  bishop(l) {
    const n = pick(l, 16, 8, 5), k = K().set(...DARK); k.turn(l === 2 ? [[0.22, 0], [0.13, 1.1], [0.075, 1.5], [0.05, 6.6]] : [[0.27, 0], [0.27, 0.1], [0.225, 0.14], [0.215, 0.42], [0.17, 0.52], [0.155, 0.95], [0.175, 1.02], [0.13, 1.1], [0.105, 1.32], [0.125, 1.38], [0.078, 1.46], [0.06, 4.2], [0.078, 4.24], [0.056, 4.3], [0.05, 6.5], [0.075, 6.55], [0.045, 6.62]], n);
    if (!l) for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU, c = Math.cos(a), s = Math.sin(a); k.tube([[c * 0.222, s * 0.222, 0.14], [c * 0.185, s * 0.185, 0.6], [c * 0.165, s * 0.165, 0.98]], 0.013, 4); }
    k.tube(curve([[0, 0, 6.6], [0.02, 0, 7.15], [0.2, 0, 7.62], [0.6, 0, 7.92], [1.02, 0, 7.84], [1.27, 0, 7.5], [1.25, 0, 7.16]], pick(l, 30, 14, 7)), 0.028, pick(l, 8, 6, 3));
    if (l < 2) { const S = []; for (let i = 0, m = pick(l, 40, 18); i <= m; i++) { const t = (i / m) * 9.2, r = 0.3 * Math.exp(-t * 0.19); S.push([0.62 + Math.cos(2.6 - t) * r, 0, 7.42 + Math.sin(2.6 - t) * r]); } k.tube(S, 0.014, 5).tube(curve([[0.04, 0, 7.2], [0.22, 0, 7.22], [0.36, 0, 7.38]], 6), 0.014, 5); }
    k.at(1.25, 0, 6.6).turn([[0.235, 0.17], [0.235, 0.2], [0.2, 0.3], [0.09, 0.4], [0.07, 0.5], [0.02, 0.56]], n).set(0xf6e3bd, 0.25, 0, 10).at(1.25, 0, 6.42).turn([[0, -0.02], [0.1, 0.02], [0.18, 0.12], [0.225, 0.26], [0.225, 0.35]], n); return k.done();
  },
  /** Traffic light pole; type 1 carries a 20 ft mast arm across the roadway. The heads are set by props.js. */
  signal(l, arm) {
    const s = pick(l, 8, 8, 5), H = arm ? 6.4 : 4.1, k = K().set(...GALV).turn([[0.26, 0], [0.24, 0.5], [0.2, 0.56], [0.145, 0.58], [arm ? 0.105 : 0.09, H], [arm ? 0.12 : 0.1, H], [0.09, H + 0.1], [0, H + 0.14]], s);
    if (arm) { k.tube(curve([[0, 0, 5.62], [0, -1.6, 5.76], [0, -3.4, 5.84], [0, -5.4, 5.86]], pick(l, 10, 5, 2)), 0.052, pick(l, 8, 6, 3)); if (l < 2) k.tube([[0, 0, 6.3], [0, -1.7, 5.8]], 0.02, 6).tube([[0, 0, 6.35], [0, -4.9, 5.9]], 0.009, 4); }
    if (l < 2) { k.set(0x8c9193, 0.45, 0.7).box(-0.25, -0.07, 0.12, -0.225, 0.07, 0.4); k.set(0xd29a10, 0.5, 0.1).box(-0.21, -0.065, 1.05, -0.13, 0.065, 1.28, '').set(0xb9bcbd, 0.3, 0.8).box(-0.225, -0.03, 1.13, -0.21, 0.03, 1.19, ''); } return k.done();
  },
  hydrant(l) {
    const n = pick(l, 18, 10, 6), k = K(), S = [0xb4b7b4, 0.42, 0.55]; k.set(0x1d1e1d, 0.48, 0.2).turn(l === 2 ? [[0.16, 0], [0.12, 0.08], [0.115, 0.55]] : [[0.175, 0], [0.175, 0.035], [0.125, 0.05], [0.118, 0.1], [0.118, 0.17], [0.15, 0.18], [0.15, 0.215], [0.115, 0.225], [0.112, 0.5], [0.145, 0.51], [0.145, 0.545], [0.122, 0.55]], n);
    k.set(...S).turn(l === 2 ? [[0.13, 0.55], [0.1, 0.68], [0.02, 0.76]] : [[0.13, 0.55], [0.128, 0.6], [0.105, 0.665], [0.06, 0.71], [0.034, 0.72], [0.034, 0.765], [0, 0.765]], n);
    for (const [a, r, L] of [[0, 0.072, 0.21], [Math.PI / 2, 0.045, 0.19], [-Math.PI / 2, 0.045, 0.19]]) { k.at(0, 0, 0.4, a, Math.PI / 2).turn([[r * 0.8, 0], [r * 0.8, L - 0.05], [r, L - 0.05], [r, L], [r * 0.3, L + 0.008], [r * 0.3, L + 0.045], [0, L + 0.045]], pick(l, 12, 8, 5)); } k.at();
    if (!l) { k.set(0x55564f, 0.5, 0.4); for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU + 0.2; for (const [r, z] of [[0.133, 0.215], [0.131, 0.545]]) k.at(Math.cos(a) * r, Math.sin(a) * r, z).turn([[0.012, 0], [0.012, 0.02], [0, 0.02]], 6); } k.at(); } return k.done();
  },
  /** Green wire basket. */
  basket(l) {
    const n = pick(l, 36, 18, 9), k = K().set(0x2c4a34, 0.5, 0.3); for (let q = 0; q < n; q++) { const a = (q / n) * TAU, c = Math.cos(a), s = Math.sin(a); k.tube(l ? [[c * 0.235, s * 0.235, 0.03], [c * 0.325, s * 0.325, 0.93]] : [[c * 0.235, s * 0.235, 0.03], [c * 0.285, s * 0.285, 0.62], [c * 0.325, s * 0.325, 0.93]], pick(l, 0.0045, 0.007, 0.012), 3); }
    for (const [z, r] of [[0.93, 0.325], [0.03, 0.235], [0.62, 0.285], [0.33, 0.262]].slice(0, pick(l, 4, 4, 2))) ring(k, z, r, 0.0085, pick(l, 28, 14, 8)); k.set(0x1c1d20, 0.35).turn([[0.222, 0.04], [0.29, 0.86], [0.2, 0.8], [0, 0.72]], pick(l, 16, 10, 6));
    if (!l) k.set(0xd7d2c6, 0.8).at(0.05, 0.04, 0.76, 0.6, 0.4).box(-0.06, -0.05, 0, 0.08, 0.05, 0.14).set(0x9c6a3a, 0.8).at(-0.08, -0.06, 0.74, 2, 0.5).turn([[0.035, 0], [0.045, 0.12]], 8).at(); return k.done();
  },
  /** The Better Bin of 2024: tapered basket of flat bars on a concrete foot with a hinged lid ring. */
  better(l) {
    const n = pick(l, 28, 16, 8), k = K().set(0x2a2d2e, 0.85).turn([[0.27, 0], [0.27, 0.07], [0.25, 0.09], [0, 0.09]], pick(l, 24, 14, 8)); k.set(0x2f5a45, 0.45, 0.25);
    for (let q = 0; q < n; q++) { const a = (q / n) * TAU, c = Math.cos(a), s = Math.sin(a), w = (TAU / n) * 0.17, p = (r, z, t) => [Math.cos(a + t * w) * r, Math.sin(a + t * w) * r, z]; k.quad(p(0.255, 0.09, -1), p(0.255, 0.09, 1), p(0.305, 0.86, 1), p(0.305, 0.86, -1)); if (!l) k.quad(p(0.247, 0.09, 1), p(0.247, 0.09, -1), p(0.297, 0.86, -1), p(0.297, 0.86, 1)); void c; void s; }
    k.turn([[0.31, 0.84], [0.33, 0.86], [0.335, 0.93], [0.31, 0.96], [0.2, 0.975], [0.19, 0.96], [0.19, 0.9]], pick(l, 28, 16, 8)); k.set(0x15181a, 0.7).turn([[0.235, 0.09], [0.285, 0.85]], pick(l, 18, 12, 7)).turn([[0.19, 0.88], [0, 0.82]], 10); return k.done();
  },
  /** Solar compactor. */
  belly(l) { const k = K().set(0x1f4a34, 0.42, 0.25); box(k, 0, 0, 0.04, 0.66, 0.64, 1.2); k.set(0x16382a, 0.4, 0.3).quad([-0.34, -0.33, 1.24], [0.34, -0.33, 1.24], [0.34, 0.33, 1.24], [-0.34, 0.33, 1.24]); k.set(0x0c1420, 0.12, 0.3).quad([-0.3, -0.29, 1.255], [0.3, -0.29, 1.255], [0.3, 0.29, 1.255], [-0.3, 0.29, 1.255]); k.set(0x0f1512, 0.6); if (l < 2) { k.box(-0.336, -0.24, 0.86, -0.33, 0.24, 1.06, '').set(0xc9ccca, 0.35, 0.7).box(-0.36, -0.12, 0.93, -0.336, 0.12, 0.96, '').set(0xe7ece8, 0.5).box(-0.334, -0.2, 0.3, -0.331, 0.2, 0.62, ''); } return k.done(); },
  /** United States mailbox, opening away from the traffic. */
  mail(l) {
    const k = K().set(0x1f3c78, 0.38, 0.1), n = pick(l, 12, 7, 4), w = 0.25, d = 0.26; k.box(-w, -d, 0.14, w, d, 0.98, 't'); for (const x of [-0.2, 0.2]) for (const y of [-0.21, 0.21]) k.box(x - 0.025, y - 0.025, 0, x + 0.025, y + 0.025, 0.15);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, P = (t, s) => [Math.cos(t) * w, s * d, 0.98 + Math.sin(t) * 0.27]; k.quad(P(a, -1), P(a, 1), P(b, 1), P(b, -1)); if (i) { k.quad(P(0, 1), P(b, 1), P(a, 1), P(0, 1)); k.quad(P(0, -1), P(a, -1), P(b, -1), P(0, -1)); } } // the end's fan starts in a corner: a point in the middle of the seam let light through
    if (l < 2) { k.set(0x101f45, 0.5, 0.2).box(-0.262, -0.2, 1.0, -0.22, 0.2, 1.06, '').set(0x9aa3b2, 0.35, 0.7).box(-0.275, -0.14, 1.07, -0.24, 0.14, 1.09, ''); k.set(0xe8e9ea, 0.5); for (const s of [1, -1]) k.box(-0.19, s * 0.262 - 0.001, 0.66, 0.19, s * 0.262 + 0.001, 0.74, ''); k.set(0xb9232c, 0.5); for (const s of [1, -1]) k.box(-0.19, s * 0.262 - 0.001, 0.62, 0.19, s * 0.262 + 0.001, 0.64, ''); } return k.done();
  },
  /** LinkNYC kiosk, 9 ft 6 in; the screens are drawn by props.js. */
  link(l) { const k = K().set(0x4b4e50, 0.42, 0.75); box(k, 0, 0, 0, 0.3, 0.92, 0.06); k.set(0x1d2022, 0.3, 0.4); box(k, 0, 0, 0.06, 0.27, 0.88, 2.84); if (l < 2) { k.set(0x9a9ea0, 0.28, 0.9); for (const s of [-1, 1]) box(k, 0, s * 0.444, 0.06, 0.276, 0.012, 2.84); k.set(0x14181a, 0.1); box(k, 0, -0.452, 1.02, 0.17, 0.012, 0.3); k.set(0xb7bbbd, 0.3, 0.8); box(k, 0, -0.455, 0.86, 0.17, 0.012, 0.1); k.set(0xd23127, 0.4).at(0, -0.455, 0.8, 0, 0, Math.PI / 2).turn([[0.022, 0], [0.022, 0.02], [0, 0.022]], 10).at(); k.set(0x2f7fd0, 0.3, 0, 3); box(k, 0, 0, 2.82, 0.276, 0.86, 0.02); } return k.done(); },
  /** Bus shelter, 14 x 5 ft. Open toward the roadway, advert box at the end where the bus comes from. */
  shelter(l) {
    const L = 4.27, D = 1.52, H = 2.72, k = K().set(...STEEL); for (const y of [-L / 2 + 0.12, 0, L / 2 - 0.12]) box(k, -D / 2 + 0.35, y, 0, 0.09, 0.09, H - 0.12); k.set(0x5f6466, 0.4, 0.6); box(k, 0, 0, H - 0.13, D, L, 0.07); k.set(...STEEL); box(k, D / 2 - 0.03, 0, H - 0.19, 0.06, L, 0.17); box(k, -D / 2 + 0.03, 0, H - 0.19, 0.06, L, 0.17);
    k.set(0x2c3032, 0.35, 0.4); box(k, 0.02, -L / 2 + 0.07, 0.22, 1.22, 0.13, 2.15);
    if (l < 2) { k.set(...STEEL); for (const z of [0.25, 1.2, 2.28]) box(k, -D / 2 + 0.35, 0, z, 0.03, L - 0.24, 0.03); for (let q = 0; q < 4; q++) box(k, -0.1, -0.5 + q * 0.62, 0.44, 0.4, 0.52, 0.045); for (const y of [-0.6, 0.45, 1.5]) box(k, -0.16, y, 0, 0.06, 0.06, 0.44); for (const x of [-0.42, 0.5]) box(k, x, L / 2 - 0.06, 0, 0.05, 0.05, H - 0.12); k.set(0xfff2da, 0.3, 0, 4).quad([-0.05, 1.7, H - 0.135], [0.05, 1.7, H - 0.135], [0.05, -1.7, H - 0.135], [-0.05, -1.7, H - 0.135]); } return k.done();
  },
  /** Panes of the shelter: drawn apart, see-through. */
  panes() { const L = 4.27, D = 1.52, k = K().set(0xcfe0e4, 0.06, 0); for (const s of [-1, 1]) box(k, -D / 2 + 0.35, s * (L / 4 - 0.01), 0.28, 0.012, L / 2 - 0.2, 2); box(k, -0.05, L / 2 - 0.06, 0.28, D - 0.75, 0.012, 2); return k.done(); },
  /** Newsstand, 10 x 5 ft: papers and sweets toward the building. */
  newsstand(l) {
    const W = 3.05, D = 1.52, H = 2.74, k = K().set(0x303436, 0.6, 0.3); box(k, 0, 0, 0, D, W, 0.22); k.set(0x3a4043, 0.35, 0.4); box(k, D / 2 - 0.05, 0, 0.2, 0.1, W, H - 0.5); k.set(0x44494c, 0.3, 0.5); for (const s of [-1, 1]) box(k, 0, s * (W / 2 - 0.05), 0.2, D, 0.1, H - 0.5);
    k.set(...STEEL); box(k, -0.05, 0, H - 0.32, D + 0.55, W + 0.12, 0.13); k.set(0x2a4f8c, 0.4, 0, 1.5); box(k, -0.26, 0, H - 0.52, D - 0.4, W - 0.2, 0.2); k.set(0x2b2f31, 0.5, 0.3); box(k, -D / 2 + 0.2, 0, 0.2, 0.35, W - 0.2, 0.75); k.set(...STEEL); box(k, -D / 2 + 0.16, 0, 0.95, 0.5, W - 0.2, 0.05); k.set(0x1a1c1e, 0.8); box(k, 0.5, 0, 0.95, 0.04, W - 0.2, 1.3);
    if (l < 2) { let q = 5; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, C = [0xc9302c, 0xf0c419, 0x2e7dc0, 0xf2f2ee, 0x3a9b57, 0xe07b22, 0x7d3f98]; for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { k.set(C[Math.floor(R() * 7)], 0.35, 0, 0.3); box(k, -D / 2 - 0.02 + r * 0.16, -W / 2 + 0.28 + i * 0.25, 1 + r * 0.18, 0.02, 0.2, 0.27); } for (let i = 0; i < 24; i++) { k.set(C[Math.floor(R() * 7)], 0.35, 0, 0.3); box(k, 0.46, -W / 2 + 0.22 + (i % 12) * 0.235, 1.45 + Math.floor(i / 12) * 0.36, 0.04, 0.2, 0.3); } } return k.done();
  },
  /** Bike hoop with its cross bar. */
  hoop(l) { const n = pick(l, 28, 14, 8), k = K().set(...GALV), C = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; C.push([0, Math.sin(a) * 0.4, 0.46 + Math.cos(a) * 0.4]); } k.tube(C, 0.028, pick(l, 8, 5, 3)); box(k, 0, 0, 0.43, 0.045, 0.76, 0.055); box(k, 0, 0, 0, 0.06, 0.16, 0.08); if (l < 2) k.turn([[0.09, 0], [0.09, 0.02], [0, 0.02]], 10); return k.done(); },
  /** Pay station for parking, solar panel on top; its face looks at the sidewalk. */
  meter(l) { const k = K().set(0x4b4f51, 0.42, 0.75).turn([[0.05, 0], [0.045, 0.62]], pick(l, 10, 6, 4)); k.set(0x2d3133, 0.4, 0.4); box(k, 0, 0, 0.62, 0.27, 0.33, 0.92); k.set(0x16323e, 0.12, 0.2).at(0, 0, 1.6, 0, 0.22); box(k, 0, 0, 0, 0.34, 0.36, 0.035); k.at(); if (l < 2) { k.set(0x9fb5a6, 0.15, 0, 0.7).box(-0.139, -0.12, 1.2, -0.135, 0.12, 1.37, '').set(0xc9cccc, 0.3, 0.8).box(-0.139, -0.12, 0.92, -0.135, 0.12, 1.14, '').set(0x1f6b45, 0.4).box(-0.139, -0.12, 1.4, -0.135, 0.12, 1.5, '').set(...GALV); k.at(0, 0, 1.54).turn([[0.02, 0], [0.02, 0.07]], 6).at(); } return k.done(); },
  /** Fire department connection on a building front. +x points away from the wall. */
  standpipe(l) { const n = pick(l, 14, 8, 5), k = K().set(0xa8231b, 0.4, 0.15).turn([[0.075, 0], [0.075, 0.7], [0, 0.76]], n); for (const s of [-1, 1]) { k.set(0xa8231b, 0.4, 0.15).tube(curve([[0, 0, 0.66], [0.05, s * 0.05, 0.78], [0.16, s * 0.12, 0.8]], pick(l, 6, 3, 1)), 0.055, n).set(0xb58a3c, 0.25, 0.9).at(0.16, s * 0.12, 0.8, s * 0.6, Math.PI / 2).turn([[0.064, 0], [0.064, 0.09], [0, 0.095]], n).at(); } if (l < 2) k.set(0xb58a3c, 0.25, 0.9).turn([[0.13, 0], [0.13, 0.02], [0, 0.021]], n); return k.done(); },
  /** CityBench, with a back. */
  bench(l) { const k = K(), S = [0x9ea3a5, 0.3, 0.85]; for (const y of [-1, 0, 1]) { k.set(0x6e7375, 0.35, 0.85); box(k, 0, y * 0.98, 0, 0.42, 0.05, 0.04); box(k, 0.12, y * 0.98, 0.04, 0.05, 0.05, 0.4); box(k, -0.14, y * 0.98, 0.04, 0.05, 0.05, 0.82); } slats(k, -1.05, 1.05, 0, 0.42, 0.44, pick(l, 8, 4, 1), S); if (l < 2) for (let i = 0; i < pick(l, 5, 3); i++) { k.set(...S); box(k, -0.2 - i * 0.012, 0, 0.52 + i * pick(l, 0.075, 0.13), 0.02, 2.1, pick(l, 0.055, 0.1)); } else { k.set(...S); box(k, -0.22, 0, 0.5, 0.02, 2.1, 0.36); } if (!l) for (const y of [-0.35, 0.35]) { k.set(0x6e7375, 0.35, 0.85); box(k, 0.02, y, 0.46, 0.4, 0.03, 0.16); } return k.done(); },
  /** Railing of a promenade, one panel: posts, a round handrail, thin bars. Runs along x. */
  railing(l) {
    const k = K(), C = [0x1c2124, 0.5, 0.3], h = 1.05, w = 2.1; k.set(...C); for (const x of l < 2 ? [-w / 2] : []) { box(k, x, 0, 0, 0.055, 0.055, h); if (l < 1) box(k, x, 0, 0, 0.16, 0.16, 0.015); }
    k.tube([[-w / 2 - 0.01, 0, h + 0.02], [w / 2 + 0.01, 0, h + 0.02]], 0.03, pick(l, 8, 5, 3)); box(k, 0, 0, 0.1, w, 0.03, 0.035); box(k, 0, 0, h - 0.13, w, 0.03, 0.035); const n = pick(l, 15, 8, 0); for (let i = 0; i < n; i++) box(k, -w / 2 + ((i + 0.5) * w) / n, 0, 0.12, 0.014, 0.014, h - 0.24); return k.done();
  },
  /** The same without a back. */
  benchlow(l) { const k = K(); for (const y of [-1, 0, 1]) { k.set(0x6e7375, 0.35, 0.85); box(k, 0, y * 0.98, 0, 0.42, 0.05, 0.04); for (const x of [-0.13, 0.13]) box(k, x, y * 0.98, 0.04, 0.05, 0.05, 0.38); } slats(k, -1.05, 1.05, 0, 0.42, 0.44, pick(l, 8, 4, 1), [0x9ea3a5, 0.3, 0.85]); return k.done(); },
  /** Refuse put out in the evening: tied sacks leaning on each other, and for `paper` a bundle of flattened boxes with twine. */
  refuse(l, paper) {
    const k = K(), seg = pick(l, 20, 11, 6), rings = pick(l, 15, 9, 5), BLACK = [0x101114, 0.24, 0], GREY = [0x3a4045, 0.2, 0];
    const L = paper ? [[0.05, -0.55, 0, 0.37, 0.3, 2.2], [-0.08, -1.2, 0, 0.33, -0.2, -1.4], [0.0, -0.9, 0.4, 0.3, 0.35, 0.4]] : [[0.02, -0.86, 0, 0.4, 0.25, -1.2], [0.1, -0.02, 0, 0.42, 0.2, 0.4], [-0.02, 0.8, 0, 0.38, 0.3, 1.5], [-0.5, 0.36, 0, 0.35, 0.35, 2.9], [0.03, 0.4, 0.44, 0.35, 0.4, 2], [0.04, -0.45, 0.45, 0.33, 0.35, -0.6]];
    L.forEach(([x, y, z, r, lean, dir], q) => sack(k.set(...(q % 5 === 3 ? GREY : BLACK)), x, y, z, r, lean, dir, q * 7.3 + (paper ? 31 : 0), seg, rings));
    if (paper) { let q = 9; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, n = pick(l, 11, 5, 1), h = 0.46 / n; for (let i = 0; i < n; i++) { const w = 0.62 + R() * 0.2, d = 0.86 + R() * 0.3, x = (R() - 0.5) * 0.06, y = 0.42 + (R() - 0.5) * 0.08; k.set([0x9b7a52, 0x8a6a45, 0xa88860, 0x7e6243][Math.floor(R() * 4)], 0.92).at(x, y, i * h, (R() - 0.5) * 0.16).box(-w / 2, -d / 2, 0, w / 2, d / 2, h * 0.86); } k.at(); if (l < 2) { k.set(0xe8e4d8, 0.8); box(k, 0, 0.42, 0, 0.86, 0.012, 0.475); box(k, 0, 0.42, 0, 0.012, 1.16, 0.475); } } return k.done();
  },
  /** Fire alarm box: the red iron pillar. old = with the pull handle under a little roof, otherwise two call buttons. */
  alarm(l, old) {
    const k = K().set(0xa31a17, 0.42, 0.15), n = pick(l, 8, 8, 4); k.turn([[0.2, 0], [0.2, 0.1], [0.15, 0.13], [0.11, 0.2], [0.085, 0.34], [0.07, 0.95], [0.12, 1.02], [0.12, 1.06]], n); if (l < 2) k.turn([[0.11, 0.33], [0.115, 0.37], [0.085, 0.4]], n);
    if (old) { box(k, 0, 0, 1.06, 0.2, 0.3, 0.38); k.quad([0.13, -0.19, 1.44], [0.13, 0, 1.56], [-0.13, 0, 1.56], [-0.13, -0.19, 1.44]).quad([0.13, 0, 1.56], [0.13, 0.19, 1.44], [-0.13, 0.19, 1.44], [-0.13, 0, 1.56]).quad([0.13, -0.19, 1.44], [0.13, 0.19, 1.44], [0.13, 0, 1.56], [0.13, -0.19, 1.44]).quad([-0.13, 0.19, 1.44], [-0.13, -0.19, 1.44], [-0.13, 0, 1.56], [-0.13, 0.19, 1.44]).quad([-0.13, 0.19, 1.44], [0.13, 0.19, 1.44], [0.13, -0.19, 1.44], [-0.13, -0.19, 1.44]); if (l < 2) { k.set(0xe9e6dc, 0.5); for (const s of [-1, 1]) k.box(s > 0 ? 0.1 : -0.104, -0.1, 1.28, s > 0 ? 0.104 : -0.1, 0.1, 1.38, ''); k.set(0xc7c9ca, 0.3, 0.8).box(-0.12, -0.05, 1.14, -0.1, 0.05, 1.22, ''); k.set(0xa31a17, 0.42, 0.15).at(0, 0, 1.55).turn([[0.03, 0], [0.045, 0.05], [0.02, 0.1], [0, 0.15]], 8).at(); } }
    else { box(k, 0, 0, 1.06, 0.2, 0.32, 0.46); if (l < 2) { k.set(0xd9dbdb, 0.35, 0.6).box(-0.104, -0.12, 1.12, -0.1, 0.12, 1.46, ''); k.set(0xb01512, 0.35, 0, 0.4).box(-0.112, -0.09, 1.2, -0.104, -0.02, 1.27, '').set(0x1440a8, 0.35, 0, 0.4).box(-0.112, 0.02, 1.2, -0.104, 0.09, 1.27, ''); k.set(0xf2f2ee, 0.5).box(-0.106, -0.1, 1.34, -0.104, 0.1, 1.42, ''); } } return k.done();
  },
  /** Food cart, 10 x 5 ft of stainless steel, open toward the sidewalk (-x), with its umbrella. The signs come from props.js. */
  cart(l) {
    const S = [0xb9bec1, 0.24, 0.9], k = K().set(...S); box(k, 0, 0, 0.42, 1.35, 2.9, 0.62); box(k, 0.6, 0, 1.04, 0.1, 2.9, 1.12); for (const y of [-1.4, 1.4]) box(k, 0.05, y, 1.04, 1.1, 0.06, 1.12); box(k, -0.05, 0, 2.16, 1.7, 3.05, 0.09); k.set(0x2b2d2f, 0.6, 0.4); box(k, 0, 0, 1.03, 1.25, 2.75, 0.02);
    k.set(0x141516, 0.85); for (const s of [-1, 1]) { k.at(s * 0.55 - (s > 0 ? 0 : 0.16), 0.75, 0.26, 0, Math.PI / 2); k.turn([[0, 0], [0.26, 0], [0.26, 0.16], [0, 0.16]], pick(l, 18, 10, 6)); } k.at();
    if (l < 2) {
      k.set(...S); box(k, -0.78, 0, 0.98, 0.26, 2.7, 0.03); for (const y of [-1.38, 1.38]) box(k, -0.78, y, 1.04, 0.04, 0.04, 1.12); k.set(0x33363a, 0.45, 0.5); box(k, 0.2, -0.75, 1.05, 0.7, 0.9, 0.12); box(k, 0.25, 0.55, 1.05, 0.6, 1.1, 0.26); let q = 11; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; // the grill, trays and bottles
      for (let i = 0; i < pick(l, 12, 5); i++) { k.set([0xc98a3c, 0x8a4a22, 0xd9b04a, 0x6d8f3a, 0xe4d7b6][Math.floor(R() * 5)], 0.75); box(k, 0.05 + R() * 0.4, 0.1 + R() * 0.9, 1.31, 0.1, 0.12, 0.05); } for (let i = 0; i < pick(l, 14, 6); i++) { k.set([0xc31a1a, 0xf0f0ee, 0xe2b714, 0x1c7a3a, 0x2060b8][Math.floor(R() * 5)], 0.3).at(-0.72 + R() * 0.12, -1.2 + i * (l ? 0.42 : 0.18), 1.01).turn([[0.032, 0], [0.032, 0.14], [0.012, 0.18], [0.012, 0.22], [0, 0.22]], pick(l, 8, 5)); } k.at(); k.set(0xffe9c0, 0.3, 0, 10); box(k, -0.1, 0, 2.13, 0.08, 2.3, 0.03);
    }
    k.set(...S).tube([[-0.55, 0.95, 1.04], [-0.55, 0.95, 2.75]], 0.02, pick(l, 6, 4, 3)); const n = 8; for (let i = 0; i < n; i++) { k.set(i % 2 ? 0xf3c81c : 0x1b56b4, 0.75); const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (t, r, z) => [-0.55 + Math.cos(t) * r, 0.95 + Math.sin(t) * r, z], top = [-0.55, 0.95, 2.85]; k.quad(P(a, 1.15, 2.42), P(b, 1.15, 2.42), top, P(a, 1.15, 2.42)).quad(P(b, 1.15, 2.42), P(a, 1.15, 2.42), [top[0], top[1], 2.835], P(b, 1.15, 2.42)).quad(P(a, 1.15, 2.3), P(b, 1.15, 2.3), P(b, 1.15, 2.42), P(a, 1.15, 2.42)); } return k.done();
  },
  /** Storm drain: a dark throat in the kerbstone and an iron grating in the gutter. */
  drain(l) { const k = K().set(0x050506, 0.95).box(-0.012, -0.72, 0.022, 0.004, 0.72, 0.125, ''); k.set(0x4a4b4c, 0.5, 0.6).box(-0.06, -0.8, 0.125, 0.012, 0.8, 0.156, ''); k.set(0x070708, 0.95).quad([0.05, -0.6, 0.005], [0.62, -0.6, 0.005], [0.62, 0.6, 0.005], [0.05, 0.6, 0.005]); k.set(0x3c3a38, 0.5, 0.6); for (let i = 0, n = pick(l, 13, 7, 3); i < n; i++) { const y = -0.58 + (i * 1.16) / (n - 1); k.box(0.05, y - 0.018, 0.005, 0.62, y + 0.018, 0.013); } for (const x of [0.03, 0.62]) k.box(x, -0.62, 0.004, x + 0.03, 0.62, 0.014); return k.done(); },
};
/** Three levels of one piece. */
export const levels = (name, ...a) => [0, 1, 2].map((l) => FURN[name](l, ...a));
