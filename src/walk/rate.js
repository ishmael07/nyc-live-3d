// How many pictures a second, in a small corner, for whoever wants to know (Settings, "Show the picture rate"): counted from the pictures that were really asked for, how evenly they come, and how fine they are drawn.
import { settings } from '../settings.js';
settings.register({ key: 'rate', label: 'Show the picture rate', kind: 'switch', default: false, group: 'Picture', note: 'Pictures a second, the longest wait between two of them, and how much of the full sharpness is drawn.' });
/** One line for it. L: ms between the pictures of the last half second; gov: gfx/govern.js. */
export function rateLine(L, gov) { const S = [...L].sort((a, b) => a - b), sum = S.reduce((a, b) => a + b, 0); return `${Math.round((S.length * 1000) / Math.max(1, sum))} a second · ${Math.round(S[Math.floor(S.length * 0.95)] || 0)} ms · ${Math.round(gov.lines * 100)} %${gov.gear > 1 ? ' · even' : ''}`; }
export function createRate(root) {
  let el = null, last = 0, sum = 0, foot = true; const L = [], show = () => { const v = foot && settings.get('rate'); if (v && !el) { el = document.createElement('div'); el.className = 'wk-rate'; el.setAttribute('aria-hidden', 'true'); root.append(el); last = 0; } else if (!v && el) { el.remove(); el = null; } }, off = settings.on('rate', show); show();
  return { /** on foot or not */ on(v) { foot = v; show(); }, /** At every picture, t in ms. */ frame(t, gov) { if (!el) return; const d = t - last; last = t; if (!(d > 0 && d < 1000)) { L.length = sum = 0; return; } L.push(d); if ((sum += d) < 500) return; el.textContent = rateLine(L, gov); L.length = sum = 0; }, dispose() { off?.(); el?.remove(); el = null; } };
}
