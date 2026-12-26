// The date the city shows: today by default, or a day or season that somebody has chosen (kept in localStorage `year`). One store for the map, the walk mode and the workers; no other file asks `new Date()` for a month or a season.
// The hour belongs to walk/daytime.js, which takes its moments from here: the clock on the wall stays, sun, moon and length of the day follow the date. Trains, buses, arrivals, weekdays and prices keep Date.now().
//
//   year.now()              the moment shown, in milliseconds: the real one, or the chosen day at the real hour. year.now(t): the same for another real moment
//   year.date               the same as a Date: put it where `new Date()` stood
//   year.day                day of the year in New York, with its fraction: 1 = 1 January 0:00, 365.99 = the end of 31 December; 25 = 25 January, 309 = 5 November in every year (29 February shares a number with the 28th).
//                           After a choice it runs to the new day within four seconds (year.running): for what turns, thins and melts. now() and date are there at once
//   year.month, year.parts(t)   0..11, and { y, m: 0..11, d: 1..31 } of the shown day
//   year.season             'winter' | 'spring' | 'summer' | 'autumn' of the shown day;  year.at('summer') = 196, its day
//   year.set({ season: 'autumn' })   'date' (today), a season, or a day 1..365. Also weather: '' (nothing chosen) | 'real' | 'date' | a word walk/weather.js knows, and ground: 'auto' | 'none' | 'fresh' | 'old'. These two are only kept here: walk/weather.js and the snow act on them
//   year.state              what that day does to trees, lawns, beds, insects and air: { leaf, bare, young, colour, dry, fallen, blossom, petals, litter, grass, beds, heat, hot, cold, haze ... }, all told in pheno.js;  year.tree(species, x, y, out): one tree [leaf, young, colour, dry, blossom, lying, petals, row]
//   year.jump({ ... })      the same without the four seconds: tests, pictures, a reload
//   year.on((year, what) => {})   what: 'date' when another day was chosen, 'run' at most four times a second until year.day has arrived, 'weather' for the other two. Gives back what ends it. Midnight is not told: ask again now and then
//   worker.postMessage({ ..., year: year.plain() }), in the worker year.take(m.year): a worker has no localStorage and would show today
import { cityOn, treeOf } from './pheno.js';
const DAY = 86400000, HOUR = 3600000, KEY = 'year', RUN = 4000, { floor, abs, min, max } = Math;
/** The day in the middle of each season's best weeks: coldest; Kwanzan cherries open; high summer; the week of the colours. */
export const DAYS = { winter: 25, spring: 108, summer: 196, autumn: 309 };
const GROUND = ['auto', 'none', 'fresh', 'old'], NAMES = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
/** Is a moment in the summer time of New York (second Sunday in March to first Sunday in November, two in the morning)? Milliseconds between its clocks and universal time. */
export function zone(t) { const y = new Date(t - 5 * HOUR).getUTCFullYear(), sunday = (m, n) => { const d = new Date(Date.UTC(y, m, 1)).getUTCDay(); return Date.UTC(y, m, 1 + ((7 - d) % 7) + 7 * (n - 1)); }; return t >= sunday(2, 2) + 7 * HOUR && t < sunday(10, 1) + 6 * HOUR ? -4 * HOUR : -5 * HOUR; }
const known = (s) => (Object.hasOwn(DAYS, s) ? DAYS[s] : 0);
const wall = (t) => t + zone(t), leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; // what the clocks and calendars of the city say, as if it were universal time
const round = (d) => ((((d - 1) % 365) + 365) % 365) + 1;
/** Number of a day of the year: dayOf(10, 5) = 309, 5 November (months from 0). */
export const dayOf = (m, d) => floor((Date.UTC(2025, m, min(d, m === 1 ? 28 : 31)) - Date.UTC(2025, 0, 1)) / DAY) + 1;
/** The same for a moment, with the part of the day that has gone. */
export function dayAt(t) { const w = wall(t), y = new Date(w).getUTCFullYear(), n = (w - Date.UTC(y, 0, 1)) / DAY + 1; return !leap(y) || n < 59 ? n : n < 61 ? 59 + (n - 59) / 2 : n - 1; }
/** The moment on day n nearest to t (never more than half a year away, so that summer time and moon are real ones) at which the clocks show the same hour. */
export function onDay(t, n) {
  const w = wall(t), today = floor(w / DAY) * DAY, y = new Date(w).getUTCFullYear(); let best = Infinity; for (const q of [y, y - 1, y + 1]) { const d = Date.UTC(q, 0, n + (leap(q) && n > 59 ? 1 : 0)); if (abs(d - today) < abs(best - today)) best = d; }
  const s = best + w - today, a = s - zone(s + 5 * HOUR); return s - zone(a);
}
/** now(): the real time in milliseconds; store: where the choice is kept (localStorage), or null; wait: setTimeout, for the tests. */
export function createYear({ now = Date.now, store = null, wait = (f, ms) => { const h = setTimeout(f, ms); h?.unref?.(); return h; } } = {}) {
  const C = { season: 'date', weather: '', ground: 'auto' }, heard = new Set(); let from = 0, t0 = -1e15, turn = 0, kept = { key: '', shift: 0 };
  const chosen = () => (C.season === 'date' ? 0 : known(C.season) || C.season), tell = (what) => { for (const f of heard) f(api, what); };
  /** How far the shown moment is from the real one. It holds for a minute: only midnight and the change of the clocks alter it. */
  const shift = (t) => { const n = chosen(); if (!n) return 0; const key = `${n}|${floor(t / 60000)}`; if (kept.key !== key) kept = { key, shift: onDay(t, n) - t }; return kept.shift; };
  function read(o) {
    const s = o?.season, n = +s; let date = false; if (s !== undefined) { const v = s === 'date' || known(s) ? s : s !== '' && n >= 1 && n < 366 ? floor(n) : C.season; date = v !== C.season; C.season = v; }
    if (typeof o?.weather === 'string') C.weather = o.weather; if (GROUND.includes(o?.ground)) C.ground = o.ground; if (C.season !== 'date' && C.weather === 'real') C.weather = 'date'; /* the real weather of December makes no sense in July */ return date;
  }
  function set(o, slow) {
    const was = api.day, before = JSON.stringify(C), date = read(o); if (JSON.stringify(C) === before) return; try { store?.setItem(KEY, JSON.stringify(C)); } catch { /* a private window */ }
    if (!date) return tell('weather'); from = was; t0 = slow ? now() : -1e15; const n = ++turn; tell('date'); const step = () => { if (n !== turn) return; tell('run'); if (api.running) wait(step, 250); }; if (slow) wait(step, 250);
  }
  const S = { day: -1 }; // the city of the day, worked out anew when the day has moved by a fortieth
  const api = {
    get state() { const d = api.day; return abs(d - S.day) < 0.025 ? S : cityOn(d, S); }, tree: (no, x, y, out) => treeOf(no, x, y, api.day, out),
    get choice() { return { ...C }; }, get weather() { return C.weather; }, get ground() { return C.ground; }, /** Is it today's date? */ get real() { return C.season === 'date'; },
    now(t = now()) { return t + shift(t); }, get date() { return new Date(api.now()); }, get running() { return now() - t0 < RUN; },
    get day() { const d = dayAt(api.now()), k = max(0, min(1, (now() - t0) / RUN)); if (k >= 1) return d; const way = ((((from - d + 182.5) % 365) + 365) % 365) - 182.5; return round(d + way * (1 - k * k * (3 - 2 * k))); }, // the shorter way round the year
    parts(t) { const d = new Date(wall(api.now(t))); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() }; }, get month() { return api.parts().m; }, get season() { return NAMES[api.month]; }, at: (name) => known(name) || floor(api.day),
    set(o) { set(o, true); }, jump(o) { set(o, false); }, plain: () => ({ ...C }), take(p) { if (p) read(p); },
    on(f) { heard.add(f); return () => heard.delete(f); },
  };
  try { read(JSON.parse(store?.getItem(KEY) || 'null')); } catch { /* not ours */ } return api;
}
const box = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export const year = createYear({ store: box() });
