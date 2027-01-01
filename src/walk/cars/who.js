// Which car it is: the shares of the street, of the kerb and of the driveways, and which one stands at a place of the kerb. The street (../traffic.js) and the map from above (scripts/21_map_kerbs.mjs) both ask here, so that nobody's car becomes another when one comes down.
import { PAINTS, WHITE, BLACK, YELLOW, GREENCAB } from '../cars.js';
import { carOf, isSteel } from './kinds.js'; import { columnAt, privateCar, hiredCar } from './mix.js'; import { coat } from './paint.js';
import { core } from '../people/places.js';

// 0 sedan 1 suv 2 cab (suv) 3 cab (sedan) 4 van 5 box truck 6 big suv 7 cab (minivan) 8 police 9 pickup 10 minivan 11 hatchback 12 low crossover 13 boxy off-roader 14 old sedan. South of Harlem every fifth moving car is a yellow cab (on photos every third: here room is left for what people drive themselves),
// in the other boroughs people drive their own. HERE and THERE move, KERB and HOME are parked. OWN: everybody's own car and those one calls; which ones is a matter of the neighbourhood (cars/mix.js, counted by the State).
export const OWN = -1, HERE = [[OWN, 0.62], [2, 0.12], [3, 0.055], [7, 0.045], [4, 0.09], [5, 0.05], [8, 0.02]], THERE = [[OWN, 0.78], [4, 0.09], [5, 0.045], [2, 0.035], [3, 0.03], [8, 0.015], [7, 0.005]];
const KERB = [[OWN, 0.83], [4, 0.12], [8, 0.02], [7, 0.01], [2, 0.01], [3, 0.01]], HOME = [[OWN, 0.895], [4, 0.06], [7, 0.01], [2, 0.01], [3, 0.01], [8, 0.015]], among = (L, r) => { for (const [t, w] of L) if ((r -= w) < 0) return t; return L[0][0]; };
export const isCab = (t) => t === 2 || t === 3 || t === 7; export const paintOf = (t, r, green = 0.04, black = 0.28) => (isCab(t) ? (r < green ? GREENCAB : YELLOW) : t === 8 ? WHITE : t === 4 || t === 5 ? (r < 0.7 ? WHITE : PAINTS[Math.floor(r * 97) % PAINTS.length]) : (t === 6 || t === 0 || t === 1) && r < black ? BLACK : PAINTS[Math.floor(r * 997) % PAINTS.length]);
export const fract = (x) => x - Math.floor(x);
const pick = { t: 0, no: 0, col: null, hired: false };
/** Which car it is: kind, number and paint. r, q, u: throws of 0..1 that decide, so that a parked one is the same for everybody and for ever. */
export function which(L, column, r, q, u, { kerb = false, cars1 = 0, green = 0.04 } = {}) {
  const t = among(L, r); pick.hired = false; if (t !== OWN) { pick.t = t; pick.no = Math.floor(fract(q * 7.31 + r * 5231) * 256); pick.col = paintOf(t, fract(u * 13.7), green); return pick; }
  const hired = !kerb && fract(u * 31.7) < cars1, [name, make] = hired ? hiredCar(fract(r * 523.1), q) : privateCar(column, fract(r * 523.1), q, { kerb }), [k, no] = carOf(name, fract(u * 97.3 + r * 11.9)); pick.t = k; pick.no = no; pick.hired = hired; pick.col = isSteel(k, no) ? PAINTS[3] : coat(make, fract(u * 389.1), hired); return pick;
}
/** Who is parked at x, y: s is the number that the kerb has given to the place (dress() in ../build.js). The object is used again. */
export function parkedAt(x, y, s) { const town = core(x, y); return which(town ? KERB : HOME, columnAt(x, y), fract(s * 7919.3), fract(s * 5231.7), (s * 97.31) % 1, { kerb: true, green: town ? 0.04 : 0.62 }); }
