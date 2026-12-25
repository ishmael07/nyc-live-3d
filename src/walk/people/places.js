// Where New York is full of people, and when. Own estimates from published pedestrian counts: [lng, lat, metres, how busy, how much of it stays at night].
import { toLocal } from '../../geo.js';
import { daytime } from '../daytime.js';

const AREAS = [
  [-73.9855, 40.7580, 430, 1, 0.75], [-73.9877, 40.7497, 300, 0.9, 0.3], [-73.9935, 40.7505, 300, 0.7, 0.4], [-73.9772, 40.7527, 350, 0.65, 0.2], [-73.9780, 40.7590, 330, 0.85, 0.25], [-73.9740, 40.7625, 260, 0.6, 0.15], [-73.9819, 40.7681, 240, 0.6, 0.3], [-73.9832, 40.7536, 220, 0.7, 0.2],
  [-73.9810, 40.7560, 1300, 0.36, 0.15], [-73.9889, 40.7414, 280, 0.5, 0.25], [-73.9903, 40.7359, 300, 0.75, 0.45], [-73.9985, 40.7235, 380, 0.7, 0.2], [-73.9955, 40.7225, 260, 0.45, 0.4], [-73.9985, 40.7170, 380, 0.75, 0.2], [-73.9973, 40.7308, 280, 0.55, 0.5], [-74.0035, 40.7330, 350, 0.4, 0.55],
  [-74.0060, 40.7415, 300, 0.5, 0.5], [-73.9885, 40.7290, 260, 0.5, 0.7], [-73.9875, 40.7215, 330, 0.35, 0.8], [-74.0115, 40.7075, 330, 0.65, 0.12], [-74.0115, 40.7120, 300, 0.75, 0.15], [-74.0040, 40.7128, 230, 0.5, 0.1], [-74.0150, 40.7030, 230, 0.45, 0.1], [-74.0030, 40.7065, 200, 0.4, 0.3],
  [-73.9833, 40.7725, 220, 0.35, 0.3], [-73.9815, 40.7785, 220, 0.3, 0.2], [-73.9632, 40.7794, 250, 0.45, 0.05], [-73.9740, 40.7813, 200, 0.35, 0.05], [-73.9555, 40.7790, 240, 0.4, 0.2], [-73.9715, 40.7737, 260, 0.35, 0.02], [-73.9490, 40.8090, 380, 0.5, 0.35], [-73.9637, 40.8075, 260, 0.35, 0.3],
  [-73.8970, 40.8620, 350, 0.5, 0.2], [-73.9170, 40.8165, 250, 0.45, 0.2], [-73.9885, 40.7033, 230, 0.55, 0.15], [-73.9845, 40.6910, 330, 0.55, 0.1], [-73.9770, 40.6845, 220, 0.45, 0.3], [-73.9573, 40.7175, 330, 0.5, 0.75], [-73.9225, 40.7060, 260, 0.35, 0.8], [-73.8302, 40.7595, 350, 0.8, 0.2],
  [-73.8913, 40.7466, 300, 0.65, 0.5], [-73.7960, 40.7043, 350, 0.5, 0.15], [-73.9180, 40.7640, 280, 0.35, 0.35], [-73.9800, 40.5745, 400, 0.4, 0.1], [-74.0080, 40.6355, 350, 0.5, 0.15], [-74.0735, 40.6437, 200, 0.35, 0.2],
  // the diamond block, the court and the ballpark on the Concourse, 181 St, Dyckman St, 116 St, Hudson Yards, Junction Blvd, Austin St, Nostrand Av, Brighton Beach Av, 7 Av in Park Slope, Flatbush and Church, Knickerbocker Av, 5 Av in Sunset Park, Stone St
  [-73.9800, 40.7576, 190, 0.66, 0.1], [-73.9245, 40.8275, 320, 0.5, 0.2], [-73.9345, 40.8493, 320, 0.5, 0.3], [-73.9270, 40.8655, 260, 0.4, 0.5], [-73.9415, 40.7985, 240, 0.4, 0.3], [-74.0015, 40.7538, 230, 0.5, 0.15], [-73.8695, 40.7490, 280, 0.5, 0.35], [-73.8455, 40.7200, 260, 0.38, 0.25],
  [-73.9500, 40.6805, 280, 0.42, 0.25], [-73.9610, 40.5776, 300, 0.42, 0.15], [-73.9775, 40.6715, 260, 0.3, 0.2], [-73.9630, 40.6505, 280, 0.5, 0.25], [-73.9215, 40.6985, 260, 0.38, 0.3], [-74.0040, 40.6470, 320, 0.45, 0.2], [-74.0103, 40.7043, 90, 0.7, 0.6],
].map(([lng, lat, r, k, late]) => [...toLocal(lng, lat), r, k, late]);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How busy a place is by nature: [0 a quiet block .. 1 Times Square, share of it that lasts into the night]. */
export function heat(x, y, o = [0, 0]) { o[0] = o[1] = 0; for (const [ax, ay, r, k, late] of AREAS) { const dx = x - ax, dy = y - ay; if (Math.abs(dx) > r * 1.35 || Math.abs(dy) > r * 1.35) continue; const v = k * (1 - smooth(r * 0.55, r * 1.35, Math.hypot(dx, dy))); if (v > o[0]) { o[0] = v; o[1] = late; } } return o; }
/** People per metre of sidewalk that a place of this heat has in its busiest hour even without a single shop: Wall Street is full because of its offices. */
export const crowded = (k) => 0.38 * k;
// The core of Manhattan, where the green cabs may not pick anybody up: below West 110th and East 96th Street, west of the East River
const [ax0, ay0] = toLocal(-73.958, 40.8005), EAST = [[-74.0120, 40.7005], [-73.9770, 40.7110], [-73.9725, 40.7350], [-73.9385, 40.7845]].map((p) => toLocal(...p)), LINE = [EAST[3][0] - ax0, EAST[3][1] - ay0];
export function core(x, y) { if ((x - ax0) * LINE[1] - (y - ay0) * LINE[0] < 0 || y < EAST[0][1]) return false; let k = 1; while (k < 3 && y > EAST[k][1]) k++; const a = EAST[k - 1], b = EAST[k]; return x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]); }

// share of the busiest hour that is out on the street, from midnight on: the usual two humps are nearly gone in New York, it fills until one and stays so until seven
const STREET = [0.30, 0.20, 0.14, 0.10, 0.08, 0.09, 0.22, 0.48, 0.76, 0.80, 0.83, 0.92, 1, 1, 0.97, 0.95, 0.97, 1, 1, 0.95, 0.88, 0.78, 0.62, 0.45], PARK = [0.02, 0.01, 0.01, 0.01, 0.02, 0.10, 0.40, 0.70, 0.75, 0.70, 0.75, 0.85, 0.95, 1, 1, 1, 1, 0.95, 0.80, 0.55, 0.32, 0.18, 0.09, 0.04];
const WHEELS = [0.5, 0.4, 0.32, 0.28, 0.3, 0.42, 0.66, 0.86, 0.96, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.96, 0.88, 0.8, 0.7, 0.6];
/** park: 1 paths and lawns, 2 cars. */
export const share = (h, park) => { const T = park === 2 ? WHEELS : park ? PARK : STREET, i = Math.floor(h) % 24, f = h - Math.floor(h); return T[i] * (1 - f) + T[(i + 1) % 24] * f; };

let mark = -1, hour = 12; const clock = typeof Intl === 'undefined' ? null : new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hour12: false });
/** The hour of the day in New York, 0 to 24. Asking the calendar is slow, so it is asked once a minute. */
export function hourNow(t = Date.now()) { const m = Math.floor(t / 60000); if (m !== mark) { mark = m; let h = 0, q = 0; for (const p of clock?.formatToParts(t) || []) { if (p.type === 'hour') h = +p.value % 24; if (p.type === 'minute') q = +p.value; } hour = h + q / 60; } return hour; }
let asked = 0, chosen = 12;
/** The hour the street lives by: that of daytime.js when somebody has chosen the day cycle or an hour (then it empties and fills with the light), else the clock, unless somebody has asked for daylight at night or the other way round. night: 0 day .. 1 dark. */
export function hourOf(night, t) { if (t === undefined && daytime.mode !== 'live') { const n = Date.now(); if (Math.abs(n - asked) > 500) { asked = n; chosen = daytime.hour; } return chosen; } const h = hourNow(t); return night == null ? h : night < 0.1 && (h < 7.5 || h > 19.5) ? 14 : night > 0.9 && h > 8.5 && h < 16 ? 21 : h; }
