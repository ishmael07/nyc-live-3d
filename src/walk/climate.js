// The weather of a day in New York as it really was: what Central Park measured (days.js), spread over the hours of that day. A date that nobody has measured yet shows what the same date brought a year before.
//   on(n)          the day n (dayNo): { max, min (C), rain, snow (mm: all of the water; depth of the new snow), lying (m), wind, gust (m/s), from (degrees), fog, thunder, haze, ice (0/1), damp (0..1), year, k: number of the measured day }
//   hourAt(t, o)   the moment t (milliseconds, as year.now() and daytime.t give it): { T (C), rain, snow (mm of water an hour), puff (metres of snow that one of them makes), cloud 0..1, fog 0..1, wind, gust (m/s), from, damp 0..1, haze 0..1, storm: hours since its first drop (minus: before) or null, last: how long it rains, h }
// What hour the rain came is not in the record: that is a throw of the dice of the day, the same for everybody. The sums of the day are kept.
import { zone } from '../year.js';
import { warmth } from '../pheno.js';
import { FIRST, BYTES, DAYS } from './days.js';
const DAY = 86400000, HOUR = 3600000, { floor, max, min, cos, PI } = Math, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), S = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const D = Uint8Array.from(atob(DAYS), (c) => c.charCodeAt(0)), N = D.length / BYTES, F = Date.parse(FIRST) / DAY;
/** Number of the day on which a moment falls in New York, and the hour of it. */
export const dayNo = (t) => floor((t + zone(t)) / DAY), hourNo = (t) => (t + zone(t)) / HOUR - 24 * dayNo(t);
const dice = (n, k) => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 77, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** The measured day that stands for day n. */
export function measured(n) { let k = n - F; if (k >= 0 && k < N) return k; const d = new Date(n * DAY), y = d.getUTCFullYear(); for (let i = 1; i < 60; i++) { const q = Date.UTC(k < 0 ? y + i : y - i, d.getUTCMonth(), d.getUTCMonth() === 1 ? min(28, d.getUTCDate()) : d.getUTCDate()) / DAY - F; if (q >= 0 && q < N) return q; } return N - 1; }
const days = new Map();
export function on(n) {
  const k = measured(n); let o = days.get(k); if (o) return o; const b = k * BYTES, v = (i) => D[b + i], w = v(9); o = { k, max: v(0) / 2 - 40, min: v(1) / 2 - 40, rain: (v(2) + 256 * v(3)) / 10, snow: v(4) * 5, lying: v(5) / 100, wind: v(6) / 10, gust: max(v(7) / 5, v(6) / 10), from: v(8) * 10, fog: w & 1, thunder: (w >> 1) & 1, haze: (w >> 2) & 1, ice: (w >> 3) & 1, damp: v(10) / 100, year: new Date((F + k) * DAY).getUTCFullYear() };
  // how grey it was: a clear day warms up much and cools down much, a grey one hardly
  const doy = floor((F + k - Date.UTC(o.year, 0, 1) / DAY) % 366) + 1, usual = warmth(doy), swing = (o.max - o.min) / (usual[1] - usual[2]); o.grey = clamp(1.12 - 0.74 * swing + 0.3 * (dice(k, 1) - 0.5) + 0.35 * (o.damp - 0.6)); o.summer = doy > 118 && doy < 285; o.falls = falls(o, k); if (days.size > 400) days.clear(); days.set(k, o); return o;
}
/** When it fell: [{ a, b: hours of the day, mm: water, puff: metres of snow for a millimetre, 0: rain, storm }] */
function falls(o, k) {
  const L = [], add = (len, a, mm, puff = 0, storm = false) => { if (mm > 0.05) L.push({ a, b: a + len, mm, puff, storm }); }; if (o.rain < 0.2) return L;
  const ice = o.snow > 0 ? (o.max <= 0.6 ? o.rain : min(o.rain, o.snow / 8)) : 0, wet = o.rain - ice;
  if (o.thunder && o.summer && wet > 1) { const two = wet > 30, m = (wet * 0.88) / (two ? 2 : 1), len = clamp(m / 24, 0.35, 1.5), a = 14.2 + 4.5 * dice(k, 2); add(len, a, m, 0, true); add(1.4, a + len * 0.9, wet * 0.12); if (two) add(len, min(23.9 - len, a + len + 1.4 + 1.5 * dice(k, 3)), m, 0, true); return L; }
  const spell = (mm, puff, from, to, rate) => { const len = clamp(mm / rate, 0.6, (to - from) * 0.96), a = from + dice(k, puff ? 5 : 4) * (to - from - len); if (len < 6 && len > 1.4 && dice(k, 6) < 0.5) { const h = len / 2; add(h, a * 0.6 + from * 0.4, mm * 0.6, puff); add(h, min(to - h, a + len * 1.3), mm * 0.4, puff); } else add(len, a, mm, puff); };
  const first = o.max > 1 && dice(k, 7) < 0.6, morning = (i) => (i >= 0 && i < N ? D[i * BYTES + 5] / 100 : 0), deep = o.snow / 1000, late = deep > 0.02 && morning(k + 1) - o.lying > 0.3 * deep, early = !late && deep > 0.02 && o.lying - morning(k - 1) > 0.3 * deep, cut = ice && wet > 0.3 ? 24 * clamp(first ? ice / o.rain : wet / o.rain, 0.2, 0.8) : 0; if (ice) spell(ice, o.snow / 1000 / ice, cut && !first ? cut : !cut && late ? (o.max > 1.5 ? 15.5 : 7) : 0, cut && first ? cut : !cut && early ? 7.5 : 24, 1.3 + 1.2 * dice(k, 8)); /* the depth is measured at seven in the morning: it tells on which side of that hour a snow fell, and on a day that was too warm for it, that the cold came in the evening */ if (wet > 0.05) spell(wet, 0, cut && first ? cut : 0, cut && !first ? cut : 24, 1.1 + 2.2 * dice(k, 9)); return L;
}
/** How strong a fall is at the part u of its way, 1 on the mean: it comes, holds and goes; a storm is hardest at the beginning. */
const shape = (u, f) => { if (u <= 0 || u >= 1) return 0; if (f.storm) return 1.9 * S(0, 0.1, u) * (1 - S(0.12, 1.02, u) ** 0.9) * 1.009; const w = min(0.5, 0.6 / (f.b - f.a)); return (S(0, w, u) * (1 - S(1 - w, 1, u))) / (1 - w); };
const near = (f, h, pre, post) => S(f.a - pre, f.a, h) * (1 - S(f.b, f.b + post, h));
export function hourAt(t, o = {}) {
  const n = dayNo(t), h = hourNo(t), d = on(n), p = on(n - 1), q = on(n + 1), half = h < 12 ? on(n - 1) : q, k = h < 12 ? 0.5 - h / 24 : h / 24 - 0.5, mix = (f) => f(d) + (f(half) - f(d)) * k, wave = (a, b, u) => a + (b - a) * (0.5 - 0.5 * cos(PI * u)); // coldest at six in the morning, warmest at three
  o.h = h; o.T = h < 6 ? wave(p.max, d.min, (h + 9) / 15) : h < 15 ? wave(d.min, d.max, (h - 6) / 9) : wave(d.max, q.min, (h - 15) / 15);
  o.rain = o.snow = 0; o.puff = 0.01; o.storm = null; o.last = 0; let cloud = mix((e) => e.grey), over = 0, cool = 0; const sure = (e, s) => { for (const f of e.falls) { const g = h + s; if (g < f.a - 4 || g > f.b + 5) continue; const r = (f.mm / (f.b - f.a)) * shape((g - f.a) / (f.b - f.a), f); if (f.puff) { o.snow += r; if (r > 0) o.puff = f.puff; } else o.rain += r; over = max(over, f.storm ? near(f, g, 0.7, 0.8) : near(f, g, 2.5, 2)); if (f.storm) { cool = max(cool, S(f.a - 0.08, f.a + 0.25, g) * (1 - S(f.b + 1, f.b + 5, g))); if (o.storm === null || g > f.a - 0.7) { o.storm = g - f.a; o.last = f.b - f.a; } } } }; sure(p, 24); sure(d, 0); sure(q, -24); { const m = t / 60000, w = 1 + 0.24 * Math.sin(m / 3.7) + 0.16 * Math.sin(m / 1.31 + 2); o.rain *= w; o.snow *= 0.5 + 0.5 * w; } // heavier and lighter within minutes, the sum stays
  o.cloud = cloud + (0.97 - cloud) * over; o.T -= cool * min(8, max(0, o.T - 19)); o.damp = clamp(mix((e) => e.damp) + 0.14 * cos(((h - 5) / 12) * PI) + 0.2 * over); o.haze = mix((e) => e.haze) * (1 - over); // a storm on a hot day leaves cool air behind
  o.wind = mix((e) => e.wind) * (1 + 0.25 * cos(((h - 15) / 12) * PI)); o.gust = max(o.wind * 1.4, mix((e) => e.gust) * (0.75 + 0.25 * cos(((h - 15) / 12) * PI))); o.from = d.from; if (half !== d) { let w = ((half.from - d.from + 540) % 360) - 180; o.from = (d.from + w * k + 360) % 360; }
  o.fog = mix((e) => e.fog) * S(0.72, 0.95, o.damp) * (1 - S(0.2, 1.5, o.wind - 1.6)) * (1 - S(0, 0.3, o.snow)) * 0.55 * S(9.5, 6, h < 12 ? h : 24 - h + 3); return o;
}
/** Rain and snow as the picture counts them, 0..1: a drizzle of half a millimetre an hour is a quarter, a cloudburst nearly one. */
export const pour = (mm) => 1 - Math.exp(-((mm / 3) ** 0.7)), flurry = (mm) => 1 - Math.exp(-((mm / 1.2) ** 0.8));
