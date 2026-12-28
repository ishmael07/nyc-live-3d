// What the day that the city shows (year.js) brings to the map from above: snow on roofs, lawns and sidewalks, wet streets, a grey sky, fog, straw-coloured lawns. The numbers are those of the walk mode (src/walk/forecast.js): the same snow lies in both views.
// Loaded once the map stands; until then it is a dry day. Asked every two seconds; it draws only when something has changed.
import { createForecast } from '../walk/forecast.js';
import { createReport } from '../walk/report.js';
import { fromAbove, ABOVE } from '../walk/ground/snow.js';
import { year } from '../year.js';
import { daytime } from '../walk/daytime.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** How far the lawns have turned to straw on a day of the year, 0..1: green from May to October. */
export const straw = (day) => { const s = (a, b) => clamp((day - a) / (b - a)); return Math.max(s(288, 325), 1 - s(72, 118)); };
/** tell(): draws the map anew with the light and the colours of now. */
export function createToday({ tell, clock = daytime, dates = year, report = createReport({ store: globalThis.localStorage }) }) {
  const F = createForecast({ time: () => clock.t, year: dates, report }), N = F.N, now = { white: 0, wet: 0, falling: 0, grey: 0, fog: 0, straw: straw(dates.day), way: 0, rags: 0, soak: 0, bloom: 0, ridge: 0, tone: [0.5, 0.5, 0.5], path: ABOVE }, sky = {}; let t0 = performance.now(), first = true;
  const ends = [report.on(() => F.news()), dates.on((_, what) => step(what !== 'run'))];
  function step(all = false) {
    if (dates.real) report.ask(); const t = performance.now(); F.update(Math.min(10, (t - t0) / 1000)); t0 = t; const k = first || all ? 1 : 0.5, { tone, ...lies } = fromAbove(N) /* the streets under it: ploughed, shovelled, trodden, by the rule of the ground on foot */, aim = { ...lies, white: N.white, wet: N.wet * (1 - 0.6 * N.white), falling: N.snow, grey: clamp((N.cloud - 0.45) / 0.5), fog: N.fog, straw: straw(dates.day) }; let far = 0; now.tone = tone;
    for (const n in aim) { const d = aim[n] - now[n]; far = Math.max(far, Math.abs(d)); now[n] = Math.abs(d) < 0.02 ? aim[n] : now[n] + d * k; } if (far > 0.004 || first) { first = false; tell(now); }
  }
  return {
    now, forecast: F, step,
    /** Bends the light of a clear day (env.js) to the sky of now. On foot walk/light.js does this by itself. */
    wear(env) {
      env.sky = Object.assign(sky, N, { temp: N.T }); // what the air of the map is made of (src/air.js)
      const g = now.grey, f = now.fog, day = 1 - env.night; env.sunIntensity *= 1 - 0.82 * g * day - 0.4 * g * env.night; env.ambientIntensity *= 1 + 0.12 * g * day + 0.25 * g * env.night; const grey = (c, r, a, k) => { const l = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * a; c.r += (l * r[0] - c.r) * k; c.g += (l * r[1] - c.g) * k; c.b += (l * r[2] - c.b) * k; };
      grey(env.skyColor, [0.98, 1, 1.03], 0.94, 0.75 * g); grey(env.fogColor, env.night > 0.5 ? [1.25, 1.0, 0.82] : [0.98, 1, 1.02], 1 + 0.9 * env.night * g, 0.8 * Math.max(g, f)); env.golden *= 1 - 0.85 * g; return env;
    },
    dispose() { for (const e of ends) e?.(); },
  };
}
