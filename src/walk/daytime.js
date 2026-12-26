// The clock of the light. Live: the sun, the moon and the lamps of New York now. Day cycle: a whole day in 48 minutes. Or one hour that stays. Trains and buses keep their real times in all of them; only the light moves. The day it is comes from year.js.
import { sunPosition } from '../env.js';
import { year, zone } from '../year.js';
export { zone };
const DAY = 86400000, HOUR = 3600000, KEY = 'daytime', { floor, abs, max, min } = Math;
export const SPEED = 30; // the day cycle: seconds of the sky in one second
/** Clock of New York at a moment, 0..24. */
export const hourOf = (t) => ((((+t + zone(+t)) % DAY) + DAY) % DAY) / HOUR;
const height = (t) => (sunPosition(new Date(t)).alt * 180) / Math.PI;
/** The hours of one day of New York at which the light changes: { dawn (sun 6 degrees below), sunrise, noon, sunset, blue (6 below), golden (3 above, evening) }, each on the clock, 0..24. */
export function marksOf(t) {
  const m0 = floor((+t + zone(+t)) / DAY) * DAY - zone(+t); if (marksOf.day === m0) return marksOf.seen; let best = m0 + 12 * HOUR; for (let a = m0 + 11 * HOUR; a < m0 + 14 * HOUR; a += 60000) if (height(a) > height(best)) best = a;
  const cross = (deg, a, b) => { const up = height(b) > height(a); for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (height(c) > deg === up) b = c; else a = c; } return (a - m0) / HOUR; }; const n0 = best - 12 * HOUR, n1 = best + 12 * HOUR;
  marksOf.day = m0; return (marksOf.seen = { dawn: cross(-6, n0, best), sunrise: cross(-0.8, n0, best), noon: (best - m0) / HOUR, golden: cross(3, best, n1), sunset: cross(-0.8, best, n1), blue: cross(-6, best, n1) });
}
/** now(): the moment of the day that is shown, in milliseconds; real(): what the day cycle runs by; store: where the choice is kept (localStorage), or null; date: year.js, for whoever listens to it. */
export function createDaytime({ now = Date.now, real = now, store = null, date = null } = {}) {
  let mode = 'live', hour = 12, t0 = 0, real0 = 0, name = 'auto', quiet = false; const heard = new Set();
  const wrap = (h) => ((h % 24) + 24) % 24, day0 = (t) => floor((t + zone(t)) / DAY) * DAY - zone(t), tell = () => { if (!quiet) try { store?.setItem(KEY, api.light); } catch {} for (const f of heard) f(api); };
  const api = {
    get mode() { return mode; },
    /** The moment whose sky is shown, in milliseconds. */
    get t() { const n = now(); return mode === 'live' ? n : mode === 'cycle' ? t0 + (real() - real0) * SPEED : day0(n) + api.hour0 * HOUR; },
    get hour0() { const m = name === 'day' || name === 'golden' ? marksOf(now()) : null; return !m ? hour : name === 'day' ? 13 : m.golden; }, // what other parts of the game ask for by name follows the season
    get date() { return new Date(api.t); }, get hour() { return hourOf(api.t); }, get marks() { return marksOf(now()); },
    live() { mode = 'live'; name = 'auto'; tell(); }, cycle(h = api.hour) { t0 = day0(now()) + wrap(h) * HOUR; real0 = real(); mode = 'cycle'; name = 'cycle'; tell(); }, fix(h) { mode = 'fixed'; name = ''; hour = wrap(h); tell(); },
    /** All of it as one word, for whoever keeps it or puts it back: auto, cycle, day, golden, night or h and the hour. */
    get light() { return name === 'cycle' ? `cycle${api.hour.toFixed(2)}` : name || `h${hour.toFixed(2)}`; },
    set light(v) { v = String(v || 'auto'); const n = +(/^(?:h|cycle)([\d.]+)$/.exec(v)?.[1] ?? NaN); if (v.startsWith('cycle')) return api.cycle(Number.isFinite(n) ? n : undefined); if (v[0] === 'h' && Number.isFinite(n)) return api.fix(n); if (v === 'day' || v === 'golden' || v === 'night') { mode = 'fixed'; name = v; hour = v === 'night' ? 23 : 13; return tell(); } api.live(); },
    /** Another light for this visit only: a job, a bed, a link. The next visit opens with what the visitor chose himself. */
    show(v) { quiet = true; try { api.light = v; } finally { quiet = false; } },
    /** Calls f whenever somebody chooses another time; gives back what ends that. */
    on(f) { heard.add(f); return () => heard.delete(f); },
  };
  date?.on((_, what) => { if (what !== 'date') return; if (mode === 'cycle') { const h = api.hour; t0 = day0(now()) + h * HOUR; real0 = real(); } for (const f of heard) f(api); }); // another day: the same hour of it
  try { const kept = store?.getItem(KEY); if (kept) api.light = kept; } catch {} return api;
}
const box = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export const daytime = createDaytime({ now: () => year.now(), real: Date.now, store: box(), date: year });

const two = (n) => String(n).padStart(2, '0'); /** 16.5 as 4:30 PM. */
export const say = (h) => { const m = floor((((h % 24) + 24) % 24) * 60 + 0.5) % 1440, a = floor(m / 60); return `${a % 12 || 12}:${two(m % 60)} ${a < 12 ? 'AM' : 'PM'}`; };
/** The buttons of the map's panel: they choose, and show what was chosen anywhere else. An hour or a day cycle, for which there is no button, stands in the title. */
export function lightButtons(el, title, clock = daytime) {
  const show = () => { for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.v === clock.light); title.textContent = clock.mode === 'cycle' ? 'Light: day cycle' : /^h/.test(clock.light) ? `Light: ${say(clock.hour)}` : 'Light'; };
  el.onclick = (e) => { const v = e.target.dataset.v; if (v) clock.light = v; }; show(); return clock.on(show);
}
const CSS = `.dt{display:flex;flex-direction:column;gap:14px;padding:4px 16px 20px;color:inherit;font:inherit}.dt-now{text-align:center;padding:6px 0 0}.dt-now b{display:block;font-size:40px;font-weight:300;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.dt-now span{opacity:.65;font-size:13px}
.dt-seg{display:flex;background:rgba(127,127,127,.18);border-radius:10px;padding:2px}.dt .dt-seg button{flex:1;text-align:center;border:0;background:none;color:inherit;font:inherit;font-size:14px;padding:9px 4px;border-radius:8px;cursor:pointer}.dt .dt-seg button[aria-pressed=true]{background:rgba(255,255,255,.92);color:#111;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.dt-sky{position:relative;height:84px;border-radius:14px;overflow:hidden}.dt-sky svg{position:absolute;inset:0;width:100%;height:100%}.dt input[type=range]{width:100%;margin:0;height:32px;accent-color:#ffb340;cursor:pointer;touch-action:none}
.dt-marks{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.dt .dt-marks button{text-align:center;border:0;border-radius:10px;background:rgba(127,127,127,.16);color:inherit;font:inherit;font-size:12px;padding:9px 2px;line-height:1.35;cursor:pointer}.dt-marks button span{display:block;opacity:.6;font-size:11px;font-variant-numeric:tabular-nums}.dt-marks button:focus-visible,.dt-seg button:focus-visible,.dt input:focus-visible{outline:2px solid #ffb340;outline-offset:1px}`;
const SKY = [[-18, [8, 11, 24]], [-10, [16, 24, 52]], [-6, [38, 58, 108]], [-2, [120, 108, 132]], [0, [226, 140, 96]], [5, [196, 178, 168]], [14, [128, 172, 220]], [30, [88, 148, 214]]], colour = (a) => { let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] < a) i++; const [x, u] = SKY[i], [y, v] = SKY[i + 1], f = max(0, min(1, (a - x) / (y - x))); return `rgb(${u.map((q, k) => Math.round(q + (v[k] - q) * f))})`; };
/**
 * Fills an element with the clock: live, day cycle or a fixed hour, a slider over the day with its sky behind it, and the marks. For an app of the phone: `show: (scr, { back }) => renderClock(scr.querySelector('.ph-body'))`.
 * Gives back { tick() } to call about once a second and { off() }.
 */
export function renderClock(el, clock = daytime) {
  const doc = el.ownerDocument; if (!doc.getElementById('dt-css')) { const s = doc.createElement('style'); s.id = 'dt-css'; s.textContent = CSS; doc.head.append(s); }
  const m = clock.marks, m0 = clock.t - clock.hour * HOUR, W = 288, y = (h) => 50 - 0.52 * height(m0 + h * HOUR), stops = Array.from({ length: 49 }, (_, i) => `<stop offset="${((i / 48) * 100).toFixed(1)}%" stop-color="${colour(height(m0 + (i / 2) * HOUR))}"/>`).join(''), line = Array.from({ length: 97 }, (_, i) => `${i ? 'L' : 'M'}${((i / 96) * W).toFixed(1)} ${y(i / 4).toFixed(1)}`).join('');
  const list = [['Sunrise', m.sunrise + 0.12, m.sunrise], ['Noon', m.noon], ['Sunset', m.sunset - 0.12, m.sunset], ['Blue hour', m.blue - 0.08], ['Night', 23]]; // the button goes to the finest light close to it, but says the true minute, as the table below does
  el.innerHTML = `<div class="dt"><div class="dt-now"><b></b><span></span></div><div class="dt-seg" role="group" aria-label="Clock of the light"><button data-m="live">Live</button><button data-m="cycle">Day cycle</button><button data-m="fixed">Fixed</button></div>
    <div><div class="dt-sky"><svg viewBox="0 0 ${W} 84" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="dt-g">${stops}</linearGradient></defs><rect width="${W}" height="84" fill="url(#dt-g)"/><path d="M0 50H${W}" stroke="#fff" stroke-opacity=".35" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="${line}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg><i class="dt-dot"></i></div>
    <input type="range" min="0" max="24" step="0.05" aria-label="Hour of the day"></div><div class="dt-marks">${list.map(([t, h, h1 = h], i) => `<button data-h="${i}">${t}<span>${say(h1)}</span></button>`).join('')}</div></div>`;
  const big = el.querySelector('.dt-now b'), small = el.querySelector('.dt-now span'), range = el.querySelector('input'), dot = el.querySelector('.dt-dot'), segs = [...el.querySelectorAll('[data-m]')]; dot.style.cssText = 'position:absolute;width:14px;height:14px;margin:-7px;border-radius:50%;box-shadow:0 0 12px 3px rgba(255,220,150,.7)'; let held = false;
  const tick = () => { const h = clock.hour, a = height(clock.t); big.textContent = say(h); small.textContent = clock.mode === 'live' ? 'The light of New York now' : clock.mode === 'cycle' ? 'A day in 48 minutes. Trains keep their real times' : 'This hour stays. Trains keep their real times'; for (const b of segs) b.setAttribute('aria-pressed', b.dataset.m === clock.mode); if (!held) range.value = h; range.setAttribute('aria-valuetext', say(h)); dot.style.left = `${(h / 24) * 100}%`; dot.style.top = `${(y(h) / 84) * 100}%`; dot.style.background = a > -0.8 ? '#ffe9b0' : '#c9d4e8'; };
  el.querySelector('.dt').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.m === 'live') clock.live(); else if (b.dataset.m === 'cycle') clock.cycle(); else if (b.dataset.m === 'fixed') clock.fix(clock.hour); else if (b.dataset.h) { const h = list[+b.dataset.h][1]; if (clock.mode === 'cycle') clock.cycle(h); else clock.fix(h); } tick(); };
  range.oninput = () => { held = true; const h = min(23.99, +range.value); if (clock.mode === 'cycle') clock.cycle(h); else clock.fix(h); tick(); }; range.onchange = () => { held = false; tick(); }; const end = clock.on(tick); tick(); let rest = 0; return { /** dt: seconds since the last call, if somebody calls it for every picture */ tick(dt) { if (dt > 0 && (rest += dt) < 0.4) return; rest = 0; tick(); }, off: end };
}
