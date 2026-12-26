// What is true right now and right here: the street, the neighborhood, the hour, the weather, the trains, and what you have been up to. The lines are chosen by it.
import { toLocal, toLngLat } from '../../../geo.js';
import { openAreas } from '../../hud.js';
import { hourOf, heat } from '../../people/places.js';
import { parkAt } from '../../parks.js';
import { words, borough } from './say.js';
import { SIGHTS, open as openStories } from './places.js';
import { subway, isGrid, sight } from './ways.js';
import { year } from '../../../year.js'; import { dataUrl } from '../../../city/source.js';

export const sights = SIGHTS.map(([name, lng, lat]) => { const [x, y] = toLocal(lng, lat); return { name, x, y }; }), stories = () => openStories(toLocal);
const MEAN = [33, 35, 42, 53, 63, 72, 77, 76, 69, 57, 48, 39], DAY = typeof Intl === 'undefined' ? null : new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' });
/** What it is likely to be outside, in Fahrenheit: the month, the hour and the sky. */
export const degrees = (month, hour, W = {}) => { if (Number.isFinite(W.temp)) return W.temp * 1.8 + 32; /* the weather knows it: walk/weather.js */ const f = MEAN[month] + 9 * Math.cos(((hour - 15) / 24) * Math.PI * 2) + (W.rain > 0.3 ? -5 : 0) + (W.cloud < 0.35 && hour > 9 && hour < 18 ? 3 : 0); return W.snow > 0.2 ? Math.min(f, 31) : f; };
/** Trouble on the lines that stop near here: the letter of the first one with an alert that says so. */
export const trouble = (alerts, routes) => { for (const r of routes || []) for (const a of alerts(r)) if (/delay|suspend|no .{0,30}(service|trains)|slow|skip/i.test(a.header || '')) return r; return ''; };
export function createHere(play, you) {
  const { walk, me, app } = play; let areas = null, at = 0, C = null; const base = import.meta.env?.BASE_URL || '/'; const load = async () => { try { const r = await fetch(dataUrl(`${base}data/areas.json`)); areas = openAreas(r.ok ? await r.json() : []); } catch { areas = () => ''; } };
  let asked = false;
  /** { street, cross, hood, boro, station, hour, W, lng, lat, x, y, hot, grid, under } looked up again when you have moved on or some seconds have passed. */
  function now() {
    if (!asked) { asked = true; load(); } const t = play.t || 0; if (C && t - at < 4 && Math.hypot(me.x - C.x, me.y - C.y) < 12) return C; at = t; const [lng, lat] = toLngLat(me.x, me.y), S = walk.ins?.state, env = app.env || {}, W = { ...(walk.view?.weather || {}) }, hour = walk.people?.walkers.clock ?? hourOf(env.night), D = {}; for (const p of DAY?.formatToParts(play.now || Date.now()) || []) D[p.type] = p.value; const S0 = year.parts(play.now || Date.now()), month = S0.m; W.temp = (degrees(month, hour, W) - 32) / 1.8;
    const under = S ? S.kind : '', boro = borough(lng, lat); let street = '', cross = ''; if (!under) { street = walk.hud?.streetAt?.(me.x, me.y) || ''; for (let r = 16; r < 70 && !cross; r += 13) for (let a = 0; a < 8 && !cross; a++) { const s = walk.hud?.streetAt?.(me.x + Math.cos(a * 0.785) * r, me.y + Math.sin(a * 0.785) * r); if (s && s !== street) cross = s; } }
    const hood = areas?.(me.x, me.y) || '', park = under ? '' : parkAt(me.x, me.y) || '', sub = subway(walk.doors?.list || walk.doors || [], app.net, me.x, me.y), id = S?.id && app.net.stops[S.id] ? S.id : sub?.id, routes = id ? app.net.stops[id].r : [], live = app.live; const bad = live?.activeAlerts ? trouble((r) => live.activeAlerts(r), routes) : '';
    return (C = { x: me.x, y: me.y, lng, lat, hour, day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(D.weekday), month, date: S0.d, W, boro, street, cross, hood: park || hood, park, sub, bad: bad && (app.net.route?.(bad)?.n || bad), live: live?.status?.subway === 'live', under, hot: heat(me.x, me.y)[0], grid: isGrid(lng, lat, boro) });
  }
  return {
    now, forget() { C = null; },
    /** What can be said by this person to you: { T: the words that are true, V: the names for the blanks } */
    for(q) {
      const c = now(), tags = [...you()]; if (c.bad) tags.push('delays'); if (c.live) tags.push('live'); if (c.sub && !c.under) tags.push('station'); if (c.under === 'plat') tags.push('platform'); if (c.under === 'hall') tags.push('hall'); if (c.under === 'car') tags.push('train'); if (c.park) tags.push('park');
      const T = words({ q, hour: c.hour, day: c.day, month: c.month, date: c.date, W: c.W, boro: c.boro, tags }), f = c.W.temp * 1.8 + 32, s = sight(sights, me.x, me.y); return { c, T, V: { street: c.street, cross: c.cross, hood: c.hood, boro: c.boro, station: c.sub?.station, routes: c.sub?.routes, bad: c.bad, temp: f < 20 ? 'in the teens' : `in the ${Math.floor(f / 10) * 10}s`, sight: s?.name, sightAt: s, name: q?.name } };
    },
  };
}
