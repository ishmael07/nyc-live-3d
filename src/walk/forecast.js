// What the weather is at this moment, and why: the report of today, the record of the chosen date, or what somebody has picked. Numbers only; walk/weather.js draws them.
//   words: 'real' today's weather | 'date' what this date brought | clear, clouds, rain, storm, snow, fog | blue, fair, broken, veil: single skies that stay | overcast: the dark sky before a storm, without one
// A picked weather stays until another is picked, and runs its ground faster: a minute is an hour for wet streets and melting snow, so that one sees it happen. Today's weather and that of a date keep the pace of the clock.
import { hourAt, pour, flurry } from './climate.js';
import { step, history, past, ground as groundOf, bare, bankOf, ageOf, heightAt } from './pack.js';
import { stormAt, askedAt } from './storm.js';
const { max, min, abs, floor, sin } = Math, HOUR = 3600000, clamp = (x, a = 0, b = 1) => max(a, min(b, x));
/** What is chosen, as [clouds, high ice, front of a storm, rain, snow, fog]. */
export const SKIES = { blue: [0.05, 0.1, 0], fair: [0.3, 0.12, 0], broken: [0.47, 0.25, 0], veil: [0.13, 0.95, 0], sheet: [0.86, 0, 0], lumps: [0.68, 0.2, 0], storm: [0.8, 0, 1] };
const TURN = { clear: ['fair', 'blue', 'veil', 'fair', 'broken', 'blue', 'fair', 'veil'], clouds: ['sheet', 'lumps', 'sheet', 'broken', 'sheet', 'lumps'] }, STAY = 2.6 * HOUR;
/** Which of them the sky wears at the moment t (ms). The same for everybody, and seldom the same two days running; storms come up on summer afternoons. */
export function skyFor(kind, t) { const L = TURN[kind]; if (!L) return null; const n = floor(t / STAY), h = Math.imul(n ^ (n >>> 7), 2654435761) >>> 0, d = new Date(t), m = d.getUTCMonth(), hr = d.getUTCHours(); return kind === 'clouds' && m > 4 && m < 9 && hr > 18 && hr < 23 && h % 3 === 0 ? 'storm' : L[(h >>> 8) % L.length]; }
export const WORDS = ['real', 'date', 'clear', 'clouds', 'rain', 'storm', 'snow', 'fog', 'blue', 'fair', 'broken', 'veil', 'overcast'];
/** time(): the moment shown, ms; pace(): seconds of the day in one second; year: the choices kept there (year.js); report: report.js, or null. */
export function createForecast({ time, pace = () => 1, year = null, report = null }) {
  let held = null, key = '', P = bare(), lastT = null, age = 0, told = false, ago = null; const q = {}, s = {}, N = { cloud: 0.25, rain: 0, snow: 0, fog: 0, ice: 0.1, front: 0, wet: 0, white: 0, mean: 1.5, gust: 2.5, from: 304, T: 10, damp: 0.6, haze: 0, anger: 0, far: 9, thunder: false, kind: 'clear', word: 'real' };
  const real = (t, o) => { hourAt(t, o); if (word() === 'real') report?.at(t, o); return o; };
  function word() { const w = held ?? (year?.weather || 'real'); return w === 'real' && year && !year.real ? 'date' : WORDS.includes(w) ? w : 'real'; }
  const auto = (w) => w === 'real' || w === 'date', snowy = (t) => { const m = new Date(t).getUTCMonth(); return m > 9 || m < 4 ? 34 : 4; };
  /** The picked weathers: what the date would have had, bent to the word. */
  function bend(w, t) {
    hourAt(t, q); q.storm = null; q.rain = q.snow = q.fog = 0; q.puff = 0.009; const slow = 0.5 + 0.5 * sin(age / 47) * sin(age / 19 + 1); // heavier and lighter in the course of minutes
    if (w === 'clear' || w === 'clouds') { const n = SKIES[skyFor(w, t)]; [q.cloud, q.ice, q.front] = n[2] ? SKIES.sheet : n; } else if (SKIES[w]) [q.cloud, q.ice, q.front] = SKIES[w]; else if (w === 'overcast') [q.cloud, q.ice, q.front] = SKIES.storm; else { q.cloud = 0.97; q.ice = q.front = 0; }
    if (w === 'rain') { q.rain = 5 + 9 * slow; q.wind = max(q.wind, 3.4); q.gust = max(q.gust, 7); q.T = max(2.5, q.T - 2); q.damp = 0.92; } else if (w === 'snow') { q.snow = 1.6 + 1.6 * slow; q.wind = clamp(q.wind, 2.2, 3.6); q.gust = clamp(q.gust, 5, 8); q.T = min(-1.5, q.T); q.damp = 0.85; } else if (w === 'fog') { q.cloud = 0.9; q.fog = 1; q.wind = 0.7; q.gust = 1; q.damp = 0.99; } else { q.wind = min(q.wind, 4); q.gust = min(q.gust, 9); q.damp = min(q.damp, w === 'clouds' ? 0.8 : 0.62); }
  }
  const clear = (p) => { p.swe[0] = p.swe[1] = p.depth[0] = p.depth[1] = p.bankA = p.fell = p.ice = p.salt = 0; };
  /** h hours pass over the ground under the weather q. A ground that was asked for stays as it is but for its water. */
  function go(h, w, G, t) {
    const up = heightAt(t), s0 = q.snow; if (!auto(w)) q.snow = P.depth[1] < 0.24 ? s0 * 0.35 : 0; if (G === 'none') q.snow = 0;
    while (h > 1e-9) { const d = min(1, h); h -= d; if (G !== 'fresh' && G !== 'old') { step(P, q, up, d); continue; } const { swe, depth, bankA, age: a, dirt, since, salt, ice } = P, k = { swe: [...swe], depth: [...depth] }; step(P, q, up, d); Object.assign(P, k, { bankA, dirt, age: a, since, salt, ice, fell: 0 }); }
    q.snow = s0; if (G === 'none') clear(P);
  }
  const api = {
    N, get pack() { return P; }, get choice() { return word(); }, get held() { return held; },
    /** A weather for this visit only (a job, a picture, a test): the ground begins bare. null: back to what is chosen on the panel. */
    hold(w) { held = w; age = 0; ago = null; P = bare(); key = 'x'; },
    /** → true when everything is new: another word, date or place in time. */
    update(dt) {
      const t = time(), w = word(), G = held === null ? year?.ground || 'auto' : 'auto', k = `${w}|${G}|${year?.choice?.season ?? ''}`, other = k !== key, was = key.split('|'); let fresh = other || lastT === null; if (other && was[0] !== w) age = 0; key = k; age += dt;
      if (auto(w)) { real(t, q); q.ice = q.cloud < 0.6 ? SKIES[skyFor('clear', t)][1] * clamp(1.6 - 2 * q.cloud) : 0; q.front = 0; } else bend(w, t);
      N.anger = 0; if (w === 'storm') { askedAt(age, s); q.cloud = 0.42; q.T = max(q.T, 12) - 6 * s.pour; Object.assign(q, { rain: 34 * s.pour, damp: 0.7 + 0.25 * s.pour }); } else if (q.storm !== null && q.storm !== undefined) stormAt(q.storm, q.last, s); else s.front = -1;
      if (s.front >= 0) { q.front = s.front; q.cloud = max(q.cloud, 0.8 + 0.17 * s.pour) * s.front + q.cloud * (1 - s.front); if (s.anger > 0.02) q.cloud = max(q.cloud, 0.6 * s.front); q.wind = q.wind * (1 - 0.75 * s.calm) + 8.5 * s.push; q.gust = max(q.gust * (1 - 0.8 * s.calm), 17 * s.push); if (s.push > 0.2) q.from = 290; N.anger = s.anger; N.far = s.far; }
      if (G === 'fresh') q.T = min(q.T, -1.5); else if (G === 'old') q.T = min(q.T, 2.5);
      // ---- what lies: a jump in time or another choice asks the past, else it goes on. The past is worked through some hours of it for each picture, and what lay before stays until it is known
      const hours = lastT === null ? 0 : (t - lastT) / HOUR, first = lastT === null, jump = fresh || hours < -0.02 || hours > 2, moved = other && was[2] !== k.split('|')[2]; lastT = t;
      if (jump) {
        if (auto(w)) { if (first) P = history(t, real, snowy(t)); else if (!ago) ago = past(t, real, snowy(t)); } else { ago = null; if (moved || first || G !== was[1]) P = bare(); } fresh = other || first || hours < -0.02 || hours > 2;
        if (G === 'fresh' || G === 'old') { ago = null; P = groundOf(G, q.T); if (q.rain > 0.3 && q.T > 0) P.water = 0.6; } else if (G === 'none') clear(P);
        if (w === 'snow' && G === 'auto' && P.depth[1] < 0.05) { P.swe = [6, 6]; P.depth = [0.06, 0.06]; P.age = 1; P.since = 0; P.fell = 0.04; P.water = max(P.water, 0.25); P.salt = 0.5; } if (w === 'rain') P.water = max(P.water, 0.6);
      } else go(auto(w) ? hours : dt / 60, w, G, t);
      if (told) { told = false; if (auto(w) && !ago && (G === 'auto' || G === 'none')) ago = past(t, real, snowy(t)); }
      if (ago) { for (let i = 0; i < 60; i++) if (ago.next().done) { const a = ago; ago = null; if (abs(t - a.t) > 2 * HOUR) ago = past(t, real, snowy(t)); else { P = a.P; if (G === 'none') clear(P); } break; } }
      Object.assign(N, { cloud: clamp(q.cloud), rain: pour(q.rain), snow: flurry(q.snow), fog: clamp(q.fog), ice: q.ice, front: q.front, mean: q.wind, gust: q.gust, from: q.from, T: q.T, damp: q.damp, haze: q.haze || 0, thunder: N.anger > 0.02, word: w }); if (N.rain < 0.02) N.rain = 0; if (N.snow < 0.02) N.snow = 0;
      N.wet = clamp(max(P.water / 0.5, N.rain * 3)); if (N.fog > 0.5) N.wet = max(N.wet, 0.3 * N.fog); N.white = clamp((0.6 * P.depth[0] + 0.4 * P.depth[1]) / 0.03); if (N.snow > 0.05 && N.white > 0.2) N.wet = max(N.wet, 0.3); // slush
      N.sun = P.depth[0]; N.shade = P.depth[1]; N.age = ageOf(P); N.dirt = P.dirt; N.since = min(999, P.since); N.bank = bankOf(P); N.black = P.ice; N.salt = P.salt; N.water = P.water;
      N.kind = N.snow > 0.05 ? 'snow' : N.rain > 0.08 ? 'rain' : N.fog > 0.45 ? 'fog' : N.cloud > 0.6 ? 'clouds' : 'clear'; return fresh;
    },
    /** New reports have come: the past is counted again. */
    news() { told = true; },
  };
  return api;
}
