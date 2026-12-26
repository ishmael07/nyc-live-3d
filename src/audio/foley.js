// Short sounds and loops worked out once, as plain arrays: footsteps on what you walk on, voices of a crowd, wings, rain. No recordings.
const TAU = Math.PI * 2;
export const rngOf = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const ring = (fs, SR) => { const m = fs.map(([f, d, g]) => { const r = Math.exp(-1 / (d * SR)), w = (TAU * f) / SR; return { a: 2 * r * Math.cos(w), b: -r * r, g: g * Math.sin(w), y: 0, z: 0 }; }); return (x) => { let o = 0; for (const q of m) { const y = q.a * q.y + q.b * q.z + x * q.g; q.z = q.y; q.y = y; o += y; } return o; }; };
/** What a floor does to a shoe: [tones of the blow: Hz, seconds, strength], how bright the scrape of the sole is, how loud it is, how much of the toe is heard. */
export const FLOORS = {
  stone: { ring: [[118, 0.020, 1], [265, 0.013, 0.7], [640, 0.007, 0.42], [1650, 0.0035, 0.30], [3300, 0.002, 0.16]], scrape: 0.16, tone: 0.42, toe: 0.55 },
  road: { ring: [[105, 0.018, 1], [230, 0.011, 0.6], [560, 0.005, 0.28], [1400, 0.0025, 0.16]], scrape: 0.24, tone: 0.34, toe: 0.5 },
  grass: { ring: [[82, 0.022, 0.6], [150, 0.012, 0.25]], scrape: 0.42, tone: 0.16, toe: 0.8 },
  tile: { ring: [[132, 0.022, 0.9], [310, 0.016, 0.8], [780, 0.010, 0.6], [2100, 0.006, 0.42], [3900, 0.003, 0.28]], scrape: 0.12, tone: 0.55, toe: 0.6 },
  // what weather puts on the ground. grain: [how many small breaks, first and last second, samples each lasts, how strong, how bright 0..1]
  snow: { ring: [[70, 0.024, 0.35], [140, 0.012, 0.15]], scrape: 0.30, tone: 0.30, toe: 0.5, grain: [170, 0.012, 0.2, 34, 0.5, 0.42] }, slush: { ring: [[90, 0.020, 0.6], [210, 0.011, 0.3]], scrape: 0.42, tone: 0.3, toe: 0.8, grain: [90, 0.02, 0.23, 60, 0.4, 0.22] },
  wet: { ring: [[118, 0.018, 0.9], [265, 0.012, 0.6], [640, 0.006, 0.4]], scrape: 0.34, tone: 0.62, toe: 0.7, grain: [46, 0.03, 0.22, 26, 0.34, 0.85] }, leaves: { ring: [[100, 0.016, 0.6], [240, 0.010, 0.3]], scrape: 0.26, tone: 0.5, toe: 0.7, grain: [110, 0.004, 0.24, 18, 0.7, 0.95] },
  floor: { ring: [[74, 0.040, 1.1], [142, 0.030, 0.8], [318, 0.014, 0.4], [900, 0.005, 0.14]], scrape: 0.09, tone: 0.30, toe: 0.45 }, // the sheet floor of a train or a bus
};
/** One footfall: heel, roll of the sole, toe. */
export function footfall(kind, SR, seed) {
  const K = FLOORS[kind], r = rngOf(seed * 7919 + 13), n = Math.floor(SR * 0.26), d = new Float32Array(n), k = 0.9 + r() * 0.2, body = ring(K.ring.map(([f, t, g]) => [f * k, t * (0.85 + r() * 0.3), g * (0.8 + r() * 0.4)]), SR), toe = 0.075 + r() * 0.03; let lp = 0, l2 = 0, pk = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, w = r() * 2 - 1, heel = Math.exp(-t / 0.0022) * Math.min(1, t / 0.0006), tt = t - toe, tip = tt > 0 ? Math.exp(-tt / 0.004) * Math.min(1, tt / 0.002) * K.toe * 0.45 : 0; lp += (w - lp) * K.tone; l2 += (lp - l2) * 0.045; const roll = Math.exp(-(((t - 0.055) / 0.034) ** 2)) * K.scrape * (0.6 + 0.4 * Math.sin(t * 900 + seed)); d[i] = body(w * (heel + tip) * 0.55) * 0.5 + (lp - l2) * (roll + heel * 0.2 * K.tone); pk = Math.max(pk, Math.abs(d[i])); }
  if (K.grain) { const [N, t0, t1, len, g, bright] = K.grain, L = (len * SR) / 22050, top = pk; for (let q = 0; q < N; q++) { const at = Math.floor(SR * (t0 + (t1 - t0) * (0.5 + 0.5 * (r() - r()))) ), s = top * g * r() ** 2.2; let l = 0; for (let i = 0; i < L * 6 && at + i < n; i++) { const w = r() * 2 - 1; l += (w - l) * bright; d[at + i] += l * s * Math.exp(-i / L); } } pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); }
  const e = Math.floor(SR * 0.03); for (let i = 0; i < n; i++) d[i] *= (0.9 / pk) * Math.min(1, (n - i) / e); return d;
}
const VOWELS = [[730, 1090, 2440], [270, 2290, 3010], [300, 870, 2240], [530, 1840, 2480], [570, 840, 2410], [440, 1020, 2240], [490, 1350, 1690], [660, 1720, 2410]];
/** People talking some way off: voices with a melody, syllables, breaks and hisses, in no language. It loops. */
export function babble(SR, sec, voices, seed = 5) {
  const n = Math.floor(SR * sec), L = new Float32Array(n), Rr = new Float32Array(n), r = rngOf(seed);
  for (let v = 0; v < voices; v++) {
    const high = r() < 0.5, f0 = high ? 175 + r() * 60 : 92 + r() * 38, size = high ? 1.14 : 0.98, pan = r(), g = 0.35 + r() * 0.65, st = [0, 0, 0, 0, 0, 0], F = VOWELS[0].slice(); let t = Math.floor(r() * SR * 2), ph = 0, lp = 0;
    while (t < n) {
      const words = 3 + Math.floor(r() * 9), rise = r() < 0.25; let c0 = 1.12;
      for (let k = 0; k < words && t < n; k++) {
        const len = Math.floor(SR * (0.11 + r() * 0.13)), V = VOWELS[Math.floor(r() * VOWELS.length)], hiss = r() < 0.32 ? Math.floor(SR * 0.055) : Math.floor(SR * 0.012), c1 = (rise && k > words - 3 ? 1.25 : 1.1 - (0.3 * k) / words) * (0.94 + r() * 0.12), s = 0.55 + r() * 0.45, hot = 0.25 + r() * 0.3;
        for (let i = 0; i < len + hiss && t < n; i++, t++) {
          let x, e; if (i < hiss) { const w = r() * 2 - 1; lp += (w - lp) * 0.5; x = (w - lp) * hot * Math.sin((Math.PI * i) / hiss); e = 1; ph += (f0 * c0) / SR; } else { const u = (i - hiss) / len; e = Math.min(1, u * 7, (1 - u) * 4.5) * s; ph += (f0 * (c0 + (c1 - c0) * u)) / SR; ph -= Math.floor(ph); x = (Math.exp(-ph * 9) - 0.11) * e; for (let q = 0; q < 3; q++) F[q] += (V[q] * size - F[q]) * 0.0022; }
          let o = 0; if (i >= hiss) for (let q = 0; q < 3; q++) { const w = (TAU * F[q]) / SR, rr = 1 - (Math.PI * (70 + q * 45)) / SR, y = 2 * rr * Math.cos(w) * st[q * 2] - rr * rr * st[q * 2 + 1] + x * Math.sin(w); st[q * 2 + 1] = st[q * 2]; st[q * 2] = y; o += y * [1, 0.55, 0.28][q]; } else o = x * 0.5;
          L[t] += o * g * (1 - pan * 0.8); Rr[t] += o * g * (0.2 + pan * 0.8);
        } c0 = c1;
      } t += Math.floor(SR * (r() < 0.4 ? 1.2 + r() * 2.2 : 0.18 + r() * 0.5));
    }
  }
  const m = Math.floor(SR * 0.4); let pk = 0; for (const d of [L, Rr]) { for (let i = 0; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i] * (1 - k) + d[i] * k; } for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); } for (const d of [L, Rr]) for (let i = 0; i < n; i++) d[i] *= 0.8 / pk; return [L.subarray(m), Rr.subarray(m)]; // the end runs into the beginning
}
/** Pigeons taking off: fast beats that die away. */
export function wings(SR, seed = 3) { const r = rngOf(seed), n = Math.floor(SR * 1.3), d = new Float32Array(n); let a = 0, b = 0, pk = 0; const birds = Array.from({ length: 5 }, () => [r() * 0.22, 8.2 + r() * 2.4, r()]); for (let i = 0; i < n; i++) { const t = i / SR, w = r() * 2 - 1; a += (w - a) * 0.34; b += (a - b) * 0.05; let e = 0; for (const [t0, f, p] of birds) if (t > t0) { const u = (t - t0) * f + p; e += Math.exp(-(u - Math.floor(u)) * 5.5) * Math.exp(-(t - t0) / 0.36); } d[i] = (a - b) * e; pk = Math.max(pk, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] *= (0.9 / pk) * Math.min(1, (n - i) / 900); return d; }
/** Rain on the pavement: a hiss and thousands of single drops. */
export function rain(SR, sec, seed = 9) { const r = rngOf(seed), n = Math.floor(SR * sec), d = new Float32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = r() * 2 - 1; a += (w - a) * 0.55; b += (a - b) * 0.09; d[i] = (a - b) * 0.16; } const drops = Math.floor(sec * 420); for (let k = 0; k < drops; k++) { const at = Math.floor(r() * (n - 900)), f = 900 + r() * r() * 5200, g = 0.03 + r() ** 4 * 0.38, q = 60 + r() * 160; for (let i = 0; i < 800; i++) d[at + i] += Math.sin((TAU * f * i) / SR) * Math.exp(-i / q) * g; } const m = Math.floor(SR * 0.3); for (let i = 0; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i] * (1 - k) + d[i] * k; } return d.subarray(m); }
