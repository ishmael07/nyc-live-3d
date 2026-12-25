// Words and numbers of the directions: distances, minutes, clock times, and what a turn is called on the screen and by the voice. Pure, so that the tests can read every sentence.
import { nyParts } from '../../live/timetable.js';
const FT = 3.28084, MILE = 1609.344;
/** 40 ft, 250 ft, 0.3 mi, 12 mi: as road signs and phones say it. */
export const miles = (m) => { const ft = Math.max(0, m) * FT; if (ft < 975) { const k = ft < 95 ? 10 : 50; return `${Math.max(10, Math.round(ft / k) * k)} ft`; } const mi = m / MILE; return `${mi < 9.95 ? mi.toFixed(1) : Math.round(mi)} mi`; };
export const mins = (s) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
/** ms -> 3:42 PM in New York. */
export const clock = (t = Date.now()) => { const p = nyParts(t), h = +p.hour % 24; return `${h % 12 || 12}:${p.minute} ${h < 12 ? 'AM' : 'PM'}`; };
const SHORT = [[/\b(\d+)(?:st|nd|rd|th)\b/gi, '$1'], [/\bStreet\b/g, 'St'], [/\bAvenue\b/g, 'Av'], [/\bBoulevard\b/g, 'Blvd'], [/\bPlace\b/g, 'Pl'], [/\bRoad\b/g, 'Rd'], [/\bSquare\b/g, 'Sq'], [/\bParkway\b/g, 'Pkwy'], [/\bExpressway\b/g, 'Expwy'], [/^West /, 'W '], [/^East /, 'E '], [/^North /, 'N '], [/^South /, 'S '], [/\bDrive\b/g, 'Dr'], [/\bLane\b/g, 'Ln'], [/\bTerrace$/g, 'Ter'], [/\bHighway\b/g, 'Hwy'], [/\bBrookyln\b/g, 'Brooklyn'], [/ \/ .*/, ''], [/–/g, '-']];
/** A name as it stands on the green sign at the corner: W 42 St, 6 Av. */
export const shorten = (s) => { for (const [a, b] of SHORT) s = s.replace(a, b); return s; };
/** Names that take an article: the Brooklyn Bridge, the FDR Drive. */
const the = (n) => (/Bridge|Tunnel|Expressway|Parkway|Highway|Thruway|FDR Drive|Harlem River Drive|Greenway|Expwy|Pkwy|Hwy|FDR Dr/.test(n) && !/^the /i.test(n) && !/^Eastern Parkway|^Ocean Parkway|^Eastern Pkwy|^Ocean Pkwy/.test(n) ? `the ${n}` : n);
const TURN = { left: 'Turn left', right: 'Turn right', 'slight-left': 'Bear left', 'slight-right': 'Bear right', ahead: 'Continue', back: 'Turn around', start: 'Head out', arrive: 'Arrive' };
const side = (k) => (/left/.test(k) ? 'left' : /right/.test(k) ? 'right' : '');
/** What to do at a step, in as few words as possible. s: a step of a way { kind, name, what, toward }; by: 'walk' | 'bike' | 'car'. long: whole names, for the voice. */
export function tell(s, by = 'walk', long = false) {
  const N = long ? (n) => n.replace(/–/g, '-').replace(/ \/ .*/, '') : shorten, name = s.name ? N(s.name) : '', to = s.toward ? N(s.toward) : '', sd = side(s.kind), fast = by === 'car' || by === 'bike';
  if (s.what === 'ramp') return `Take the ramp${sd ? ` on the ${sd}` : ''}${to ? ` to ${the(to)}` : ''}`;
  if (s.what === 'merge') return `Merge onto ${the(name)}`;
  if (s.what === 'fork') return `Keep ${sd || 'straight'}${name || to ? ` for ${the(name || to)}` : ''}`;
  if (s.what === 'take') return `${s.kind === 'ahead' ? 'Take' : `${TURN[s.kind] || 'Turn'} and take`} ${the(name)}`;
  if (s.stay && sd) return `Follow ${name ? the(name) : 'the path'} to the ${sd}`;
  if (s.kind === 'back' && fast) return `Make a U-turn${name ? ` on ${name}` : ''}`;
  if (s.kind === 'ahead') return name ? `Continue on ${the(name)}` : 'Continue straight';
  if (s.what === 'path') return `${TURN[s.kind]} on the path`;
  return `${TURN[s.kind] || 'Continue'}${name ? ` on ${the(name)}` : ''}`;
}
/** The strip on top wants the street's name large and the deed small: { big, small }. */
export function sign(s, by) { const n = s.name || (s.what === 'fork' && s.toward) ? shorten(s.name || s.toward) : '', w = tell(s, by); if (s.what === 'ramp') return { big: s.toward ? shorten(s.toward) : 'Ramp', small: `Ramp${side(s.kind) ? ` on the ${side(s.kind)}` : ''}` }; if (!n) return { big: w, small: '' }; const deed = s.what === 'merge' ? 'Merge onto' : s.what === 'fork' ? `Keep ${side(s.kind) || 'straight'}` : s.what === 'take' ? (/Bridge|Tunnel/.test(n) ? `Take the ${/Bridge/.test(n) ? 'bridge' : 'tunnel'}` : 'Take') : s.kind === 'back' && by !== 'walk' ? 'U-turn' : (TURN[s.kind] || 'Continue'); return { big: n, small: deed }; }
/** Distances as somebody would say them. */
export function spoken(m) { const ft = m * FT; if (ft < 1000) { const v = Math.max(50, Math.round(ft / (ft < 300 ? 50 : 100)) * (ft < 300 ? 50 : 100)); return `${v} feet`; } const mi = m / MILE; return mi < 0.35 ? 'a quarter mile' : mi < 0.62 ? 'half a mile' : mi < 0.9 ? 'three quarters of a mile' : mi < 1.3 ? 'one mile' : `${Math.round(mi)} miles`; }
/** The words of the voice. when: 'early' | 'near' | 'now'. */
export function voiceOf(s, by, when, d, target = '') {
  const lower = (t) => t[0].toLowerCase() + t.slice(1);
  if (s.kind === 'arrive') return when === 'now' ? `You have arrived${s.side ? `. ${target || 'It'} is on your ${s.side}` : ''}.` : `In ${spoken(d)}, you will reach ${target || 'your destination'}.`;
  const t = tell(s, by, true); return when === 'now' ? `${t}.` : when === 'near' && by === 'walk' ? `${t}, just ahead.` : `In ${spoken(d)}, ${lower(t)}.`;
}
/** Which side the goal lies on, seen along the last piece of the way. h: heading there; dx, dy: from its end to the goal. */
export const sideOf = (h, dx, dy) => (Math.hypot(dx, dy) < 4 ? '' : Math.cos(h) * dy - Math.sin(h) * dx > 0 ? 'left' : 'right');
export const dollars = (v) => `$${Number.isInteger(v) ? v : v.toFixed(2)}`;

const plainName = (n) => (n || '').replace(/^(East|West|North|South) (?=\d|[A-Z])/, '');
/** Straight on where West 16th Street becomes East 16th Street is nothing to say. */
export function sameStreet(steps) { let was = ''; return steps.filter((s) => { const go = s.kind === 'ahead' && !s.what && s.name && plainName(s.name) === plainName(was); was = s.name || was; return !go; }); }
