// How long things take. Everything that says "12 min" comes from here: real speeds of the city by hour and part of town, how fast this player really goes, the meter of a yellow cab, and a number that counts down without jumping.
import { toLocal } from '../../geo.js';
import { nyParts } from '../../live/timetable.js';
export const MPH = 0.44704;
/* Average speeds of whole rides, door to door, mph for each hour of the day. Measured from the city's own records of single rides (NYC Open Data, TLC trip records): yellow cabs on Wednesday 15 October 2025 and
   Saturday 18 October 2025 (irx2-vgm4), rides of 0.4 to 4 miles that begin and end in the same part of town; the outer boroughs from app rides of Wednesday 18 October 2023 (u253-aew4). 74,000 and 24,000 rides.
   Hours with too few rides (2 to 5 in the morning) are filled from their neighbours. The lights, the turns and the jams are all inside these numbers. mid: 34th to 59th Street; cbd: the rest below 60th; up: Manhattan above; out: the other boroughs. */
const WEEK = {
  mid: [10.1, 10.7, 10.8, 12.0, 11.8, 10.8, 9.3, 7.6, 5.9, 5.2, 4.7, 4.4, 4.2, 4.6, 5.0, 5.1, 4.8, 5.0, 5.3, 5.9, 6.9, 7.3, 7.4, 8.7],
  cbd: [10.7, 10.9, 12.0, 12.2, 12.2, 12.0, 11.4, 10.1, 8.0, 7.0, 6.9, 6.5, 6.9, 6.9, 7.2, 7.3, 6.8, 7.0, 7.3, 7.9, 8.7, 9.0, 9.1, 9.6],
  up: [12.5, 11.9, 12.4, 13.4, 14.0, 13.5, 12.0, 9.0, 8.6, 8.4, 7.8, 7.3, 7.1, 7.4, 7.1, 6.9, 8.3, 8.5, 8.4, 9.0, 10.0, 10.4, 11.0, 11.8],
  out: [12.2, 12.3, 12.9, 12.5, 13.7, 13.8, 12.1, 10.6, 8.8, 10.0, 10.0, 10.1, 9.6, 9.9, 9.1, 8.8, 8.8, 8.8, 9.1, 9.7, 10.4, 11.3, 11.8, 11.7],
}, REST = {
  mid: [8.0, 9.5, 10.5, 10.8, 11.7, 11.8, 11.2, 10.4, 8.9, 7.7, 6.5, 4.5, 4.2, 4.2, 5.5, 5.9, 5.5, 5.3, 5.1, 4.9, 5.6, 5.9, 5.3, 5.8],
  cbd: [8.4, 8.7, 9.1, 9.8, 10.6, 11.3, 11.9, 11.9, 10.0, 9.7, 8.8, 7.6, 6.7, 6.6, 6.3, 6.5, 6.6, 6.7, 6.7, 6.8, 7.0, 7.0, 7.5, 7.7],
  up: [12.0, 12.3, 11.8, 11.8, 13.3, 12.8, 13.1, 13.2, 11.6, 10.7, 10.2, 9.6, 9.1, 8.8, 8.8, 8.8, 8.7, 9.0, 9.2, 9.5, 10.4, 10.4, 11.0, 11.1],
  out: [10.9, 11.2, 11.4, 12.1, 12.4, 13.0, 14.2, 12.1, 11.3, 10.8, 9.8, 9.7, 10.1, 9.6, 10.0, 10.8, 9.8, 9.7, 10.0, 9.5, 10.2, 11.3, 11.6, 11.1],
};
/* Highways: from 2,354 rides of more than 11 miles between the outer boroughs on the same Wednesday (18 miles on average), after taking three miles on streets off each. Weekends run about as weekday middays. */
const HIGH = [44, 44.1, 45.5, 44, 42, 38.2, 33.5, 26.6, 25.8, 27.2, 34.7, 30.5, 34.1, 29.6, 27.4, 21.8, 20.5, 21.9, 25.7, 31.6, 41.8, 41.4, 39.9, 40], HIGH_REST = HIGH.map((v, h) => (h < 7 || h > 20 ? v : h < 10 ? 42 : 33));
// How a street of a class compares with the average of its part of town: an avenue with a green wave runs above it, a side street with double-parked trucks below. A sensible split, chosen so that whole rides come out as measured (test/nav-eta.test.js)
const LIKE = { primary: 1.1, secondary: 1.02, tertiary: 0.95, residential: 0.82, unclassified: 0.82, living_street: 0.5, service: 0.4, unknown: 0.35 };
export const PARTS = ['mid', 'cbd', 'up', 'out'];
const ring = (l) => l.map(([a, b]) => toLocal(a, b)), MAN = ring([[-74.022, 40.698], [-74.017, 40.722], [-74.0125, 40.752], [-73.998, 40.773], [-73.968, 40.815], [-73.950, 40.844], [-73.936, 40.872], [-73.918, 40.8785], [-73.909, 40.874], [-73.921, 40.856], [-73.933, 40.836], [-73.935, 40.812], [-73.9285, 40.8015], [-73.9395, 40.7785], [-73.9595, 40.7555], [-73.9695, 40.7425], [-73.9715, 40.728], [-73.974, 40.7105], [-73.998, 40.7065], [-74.010, 40.700]]);
const [CX, CY] = toLocal(-73.9819, 40.7681), UP = [Math.cos(61 * Math.PI / 180), Math.sin(61 * Math.PI / 180)]; // Columbus Circle, 59th Street; uptown along the avenues
/** Metres up the avenues from 59th Street: the 80 m between two streets give the number. */
export const along = (x, y) => (x - CX) * UP[0] + (y - CY) * UP[1];
export const inManhattan = (x, y) => { let on = false; for (let i = 0, j = MAN.length - 1; i < MAN.length; j = i++) { const a = MAN[i], b = MAN[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
/** 0 midtown, 1 below 60th Street, 2 Manhattan above, 3 the other boroughs. */
export function partOf(x, y) { if (!inManhattan(x, y)) return 3; const u = along(x, y); return u > 60 ? 2 : u > -2070 ? 0 : 1; }
/** Legal holidays, when the streets run as on a weekend and the meter knows no rush: New Year, King, Presidents, Memorial, Juneteenth, July 4, Labor, Columbus, Veterans, Thanksgiving, Christmas. m: 1 to 12, wd: 0 is Sunday. */
export function holiday(y, m, d) { const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(), k = m * 100 + d, nth = Math.ceil(d / 7), mon = wd === 1; return k === 101 || k === 619 || k === 704 || k === 1111 || k === 1225 || (mon && (((m === 1 || m === 2) && nth === 3) || (m === 5 && d > 24) || (m === 9 && nth === 1) || (m === 10 && nth === 2))) || (m === 11 && wd === 4 && nth === 4); }
/** The hour in New York as a number (15.5) and whether it is a weekend or a holiday. ms: a moment. */
export function hourOf(ms = Date.now()) { const p = nyParts(ms), d = new Date(Date.UTC(+p.year, p.month - 1, +p.day)).getUTCDay(); return { h: (+p.hour % 24) + p.minute / 60, rest: d === 0 || d === 6 || holiday(+p.year, +p.month, +p.day) }; }
const at = (T, h) => { const i = Math.floor(h) % 24, f = h - Math.floor(h); return T[i] * (1 - f) + T[(i + 1) % 24] * f; };
/** Metres per second on a street of class c in a part of town at an hour. link: a ramp. */
export function speed(c, part, when, link = false) {
  if (c === 'motorway' || c === 'trunk') { const v = at(when.rest ? HIGH_REST : HIGH, when.h) * (c === 'trunk' ? 0.72 : 1); return Math.min(v, 47) * MPH * (link ? 0.62 : 1); }
  return at((when.rest ? REST : WEEK)[PARTS[part]], when.h) * (LIKE[c] || 0.8) * MPH * (link ? 0.9 : 1);
}
export const FASTEST = 47 * MPH;

/** The yellow meter as it stands since 19 December 2022 (TLC, "Taxi fare") with what is added in 2025 and 2026, as the ride records show it: $3.00 to begin; 70 cents for each fifth of a mile, or for each minute below 12 mph; $1.00 improvement,
 *  50 cents MTA; $2.50 below 96th Street and 75 cents more below 60th (the congestion zone); $1.00 from 8 PM to 6 AM, $2.50 on weekdays from 4 to 8 PM; $5 extra at LaGuardia; $70 flat between Manhattan and Kennedy, $5 more in the rush.
 *  o: { time: seconds, when: hourOf(), from, to: [x, y] }. Without them the simple price for a distance. */
export function fare(m, o = {}) {
  const mi = m / 1609.344, w = o.when, A = o.from, B = o.to, zone = (p, u) => p && inManhattan(p[0], p[1]) && along(p[0], p[1]) < u, S96 = 2970, S60 = 60, port = (p, [lng, lat], r) => { if (!p) return false; const q = toLocal(lng, lat); return Math.hypot(p[0] - q[0], p[1] - q[1]) < r; };
  const units = o.time ? Math.max(mi * 5, slowUnits(mi, o.time)) : mi * 5, rush = w && !w.rest && w.h >= 16 && w.h < 20, night = w && (w.h >= 20 || w.h < 6); let v = 3 + Math.ceil(units) * 0.7;
  const jfk = port(A, [-73.7822, 40.6441], 2600) || port(B, [-73.7822, 40.6441], 2600), man = (A && inManhattan(...A)) || (B && inManhattan(...B)); if (jfk && man) v = 70 + (rush ? 5 : 0); else { if (rush) v += 2.5; if (night) v += 1; }
  if (port(A, [-73.8726, 40.7743], 1500) || port(B, [-73.8726, 40.7743], 1500)) v += 5;
  const low = A || B ? zone(A, S96) || zone(B, S96) : true, core = A || B ? zone(A, S60) || zone(B, S60) : true; return Math.round((v + 1.5 + (low ? 2.5 : 0) + (core ? 0.75 : 0)) * 20) / 20;
}
/** Fifths of a mile and slow minutes together: a ride at 7 mph stands still for a good half of its time and rolls at 18 for the rest; against 97,000 metered rides of that Wednesday the middle one comes out right and nine in ten within a tenth. */
function slowUnits(mi, time) { const v = (mi / time) * 3600, still = Math.max(0, Math.min(0.8, 1 - v / 18)); return mi * 5 + (still * time) / 60 * 0.8; }
/** Seconds until a free cab stops, by part of town (median waits for a ride, the same records as above: three minutes in Manhattan, four outside, a little more in the evening). */
export const cabWait = (part, when) => ([185, 185, 215, 260][part] + (when.h >= 18 && when.h < 24 ? 60 : when.h >= 8 && when.h < 9.5 ? 50 : 0));

/** Seconds at a crossing with lights on foot: the hand is up for a little more than half of a 90 second cycle, but who walks through a grid crosses first where it is green. */
export const LIGHT = 7;
export const WALKING = [1.3, 5.6]; // m/s: slower than that nobody goes who wants to arrive; the player's run
export const RIDING = 4.3; // m/s on a bike through town, lights included: Citi Bike's own trips average 8 to 10 mph

/** How fast the player gets on, over the last minute, standing still at a kerb left out. */
export class Pace {
  constructor(v = 1.55, lo = WALKING[0], hi = WALKING[1]) { this.lo = lo; this.hi = hi; this.v = v; this.d = v * 25; this.t = 25; }
  /** moved: metres, dt: seconds. */
  add(moved, dt) { if (!(dt > 0) || moved > 60 || moved < 0) return; const keep = Math.exp(-dt / 60), v = moved / dt; if (v < 0.35) return; this.d = this.d * keep + moved; this.t = this.t * keep + dt; this.v = Math.max(this.lo, Math.min(this.hi, this.d / this.t)); }
}
/** By how much a plan and the truth differ: what was foreseen for the last kilometres against what they took. One minute foreseen in vain does not say much, so it starts from what was learned before. */
export class Truth {
  constructor(k = 1) { this.reset(k); }
  reset(k = this.k) { this.k = Math.max(0.12, Math.min(2.5, k || 1)); this.p = 75; this.a = 75 * this.k; }
  add(foreseen, took) { if (!(took > 0) || foreseen < 0 || foreseen > 120) return; const f = Math.exp(-took / 200); this.p = this.p * f + foreseen; this.a = this.a * f + took; if (this.p > 20) this.k = Math.max(0.12, Math.min(2.5, this.a / this.p)); }
}
/** The number on the screen. It runs like a clock, a little faster when things go better than thought and slower when they go worse, and it never goes up: only a new way (set) may do that. */
export class Countdown {
  constructor() { this.left = null; this.min = null; this.end = null; this.t = null; }
  set(s) { this.left = Math.max(0, s); this.min = null; this.end = null; }
  /** s: what the plan says now; dt: seconds since the last call; now: unix seconds. Returns { left, min: whole minutes, at: unix seconds of arrival, kept on its minute }. */
  step(s, dt, now) {
    if (this.left == null || (this.t != null && now - this.t > dt + 3 && s < this.left)) this.set(s); this.t = now; /* the page was asleep and the trains went on */ const e = s - (this.left - dt), rate = Math.min(3, 0.35 + Math.abs(e) / 45); this.left = Math.max(0, Math.min(this.left, this.left - dt + Math.max(-rate * dt, Math.min(rate * dt, e))));
    const m = this.left / 60; if (this.min == null || m < this.min - 0.62) this.min = Math.max(1, Math.round(m)); // half a minute of play, so that the figure does not flicker
    const end = now + this.left; if (this.end == null || Math.abs(end - this.end) > 50) this.end = end; return { left: this.left, min: this.min, at: this.end };
  }
}
