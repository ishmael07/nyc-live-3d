// What one hears where one is: how far a train carries, and how loud each part of the city lies under everything else at a spot. Numbers only; sound.js and walk/play/sounds.js play them, walk/play/sounds-place.js finds out what is around.
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ease = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How far a train in the open can be made out, in metres: by day, and in the quiet of the night. */
export const OPEN = 250, NIGHT = 350, /** How near one has to stand to a grate in the sidewalk or to the mouth of a station to hear a train below it, and how near the train has to be to that spot. */ VENT = 25, BELOW = 70;
/** How loud a train is for somebody in the city, 0..1. d: metres to its nearest part, flat: the same without the height, under: it runs below the street, vent: metres to the nearest grate or stairs of the subway, riding: one sits in a car or a bus, calm: 0..1, a quiet night. */
export function trainCarries(d, { flat = d, under = false, vent = 1e9, riding = false, calm = 0 } = {}) {
  if (under) return riding || !(vent < VENT) || flat > BELOW ? 0 : 0.075 * (1 - vent / VENT) ** 1.2 * (1 - ease(20, BELOW, flat)); // the street is a thick lid: only through an opening, and only while the train passes just there
  const far = OPEN + (NIGHT - OPEN) * cl(calm); if (d >= far) return 0; return (1 / (1 + (d / 34) ** 1.7)) * (1 - ease(far * 0.3, far, d)) * (riding ? 0.45 : 1);
}
/** A bus or a truck at a distance: at the next corner but one it is gone. */
export const busCarries = (d) => (1 / (1 + (d / 17) ** 1.6)) * (1 - ease(60, 190, d));
/** How awake the city is, 0.3 at three in the morning .. 1 by day. */
export const awake = (h) => 0.3 + 0.7 * (h < 12 ? ease(4.5, 7.5, h) : 1 - ease(20.5, 25.5, h));
/** The cars on a highway by the hour: it never sleeps. */
export const flowing = (h) => 0.42 + 0.58 * (h < 12 ? ease(4, 6.5, h) : 1 - ease(20, 25, h));
/** What is around when nobody has looked yet: an ordinary street. */
export const nowhere = () => ({ hour: 12, hw: 1e9, hwk: 1, on: 0, ave: 60, big: 0.8, heat: 0, late: 0.3, walkers: 0, cars: 0, trees: 0, lawn: 0, water: 1e9, span: 0, works: 0, rain: 0, wet: 0, white: 0, riding: 0 });
/** The mix of a spot, 0..1 each:
 *   hum: the traffic of the streets all around, humCut: where its top ends (Hz);  roar: tyres of a highway, roarCut;  crowd: many voices;  works: fans and motors of industry;  wind: how open the place lies to it (times);
 *   horns: how often one hoots some blocks off (1: every twelve seconds);  sirens: how often one wails;  events: how often something happens in the streets;  joints: cars over the seams of a bridge, a second.
 *   quiet, green, shore: what kind of place it is, for cityEvents() in walk/play/sounds-rules.js. */
export function mixOf(F, M = {}) {
  const day = awake(F.hour), snow = 1 - 0.45 * cl(F.white), A = (F.big || 0) / (1 + (Math.max(0, F.ave - 6) / 45) ** 1.7), heat = F.heat * (F.late + (1 - F.late) * ease(0.35, 0.95, day)), near = F.hw < 320 ? (F.hwk || 1) / (1 + (Math.max(0, F.hw) / 30) ** 1.35) * (1 - ease(150, 320, F.hw)) : 0;
  M.green = cl(F.lawn * 1.1 + F.trees / 60); M.shore = 1 - ease(25, 170, F.water); M.works = F.works * (0.35 + 0.65 * day); M.quiet = cl((1 - 0.85 * A) * (1 - heat) * (1 - cl(near * 1.6)) * (1 - 0.6 * F.works));
  M.hum = cl((0.05 + 0.2 * A + 0.2 * heat + 0.03 * F.works) * (0.35 + 0.65 * day) * (1 - 0.45 * M.green) * (1 - 0.3 * M.shore) * snow * (1 - 0.5 * cl(F.on))); M.humCut = 650 + 3800 * cl(A * 0.7 + heat * 0.5);
  M.roar = cl(0.62 * near * flowing(F.hour) * (0.7 + 0.3 * cl(F.cars / 10)) * (F.on ? 0.55 : 1) * snow * (1 + 0.25 * F.wet)); M.roarCut = (900 + 6500 / (1 + Math.max(0, F.hw) / 40)) * (1 + 0.3 * F.wet);
  M.crowd = cl((heat - 0.42) / 0.58) * (1 - 0.55 * cl(F.rain * 1.4)) * 0.12 * (F.walkers > 8 ? 1 : 0.45 + F.walkers * 0.07); M.wind = 1 + 0.9 * (F.span ? 1 : 0) + 0.5 * M.shore;
  const away = (1 - 0.85 * M.green) * (1 - 0.6 * M.shore) * (F.on || F.span ? 0.25 : 1); M.horns = (0.05 + 0.85 * A + 1.1 * heat) * (0.12 + 0.88 * day) * away * (1 - 0.3 * cl(F.white)); M.sirens = (0.3 + 0.9 * cl(A * 0.6 + heat)) * (0.5 + 0.5 * day); M.events = F.on || F.span ? 0 : (0.25 + 0.75 * cl(A + heat + F.works)) * (0.45 + 0.55 * day) * (1 - 0.5 * M.green);
  M.joints = F.span ? 0.4 * flowing(F.hour) : 0; return M;
}
/** Goes from one mix to the next without a step: after T seconds two thirds of the way. A mix that is empty takes the new one as it is. */
export function toward(now, to, dt, T = 2) { const k = 1 - Math.exp(-Math.max(0, dt) / T); for (const n in to) now[n] = now[n] === undefined ? to[n] : now[n] + (to[n] - now[n]) * k; return now; }
