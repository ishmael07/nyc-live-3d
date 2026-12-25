// What is in a picture, by place and direction; and the sights worth one.
import { toLocal } from '../../../geo.js';
import { clamp, wrap } from './ground.js';
/** key: [name, lng, lat, height up to which it is worth seeing, half its width, from how far it still counts, [lng, lat] a good place to stand, one true sentence] */
const RAW = {
  empire: ['the Empire State Building', -73.98565, 40.74845, 380, 45, 2600, [-73.98612, 40.74655], 'It went up in one year and 45 days, and for years so few floors were rented that people called it the Empty State Building.'],
  flatiron: ['the Flatiron Building', -73.98965, 40.74105, 87, 20, 420, [-73.98885, 40.7422], 'At its tip it is about six feet wide. People took bets on how far the rubble would fly when the wind knocked it down.'],
  chrysler: ['the Chrysler Building', -73.97535, 40.75165, 319, 30, 1800, [-73.97815, 40.7527], 'The spire was put together inside in secret and pushed out through the roof in about 90 minutes.'],
  grand: ['Grand Central', -73.97725, 40.7527, 40, 45, 320, [-73.97805, 40.75205], 'It has 44 platforms, more than any other station in the world.'],
  library: ['the lions of the library', -73.98185, 40.7532, 22, 40, 260, [-73.98085, 40.75315], 'The lions are called Patience and Fortitude. Mayor La Guardia named them, in the Depression, for what the city needed.'],
  times: ['the tower with the New Year’s ball', -73.98643, 40.7564, 110, 15, 520, [-73.98495, 40.7588], 'The first ball came down in 1907: iron and wood, with a hundred light bulbs of 25 watts.'],
  rock: ['30 Rockefeller Plaza', -73.97935, 40.75905, 250, 40, 900, [-73.9776, 40.7582], 'The rink in front was meant to last one winter, 1936. Nobody took it away.'],
  brooklynbridge: ['the Brooklyn Bridge', -73.9966, 40.70595, 84, 60, 1600, [-73.99095, 40.7036], 'In 1884 twenty-one elephants walked over it to show that it would hold.'],
  manhattanbridge: ['the Manhattan Bridge', -73.99065, 40.70715, 98, 60, 1300, [-73.98955, 40.70315], 'Four subway tracks run along its outer edges, and it bent under them for most of a century before somebody fixed that.'],
  liberty: ['the Statue of Liberty', -74.0445, 40.68925, 93, 12, 4200, [-74.01735, 40.70265], 'She came in 350 pieces in 214 crates. The seven rays stand for the seven continents and seas.'],
  washington: ['the arch in Washington Square', -73.99709, 40.73121, 23, 10, 240, [-73.99634, 40.73208], 'There is a door in one of its legs. In 1917 six friends climbed up through it at night and declared the Village an independent republic.'],
  onewtc: ['One World Trade Center', -74.01325, 40.71295, 417, 30, 3200, [-74.0133, 40.71115], 'It is 1,776 feet to the tip, for the year of the Declaration of Independence.'],
  woolworth: ['the Woolworth Building', -74.00825, 40.7124, 241, 25, 900, [-74.0065, 40.71255], 'Mr. Woolworth paid for it in cash: 13.5 million dollars, made in nickels and dimes.'],
  unisphere: ['the Unisphere', -73.84505, 40.7464, 43, 18, 520, [-73.84505, 40.7478], 'Twelve stories of steel, left from the fair of 1964. The three rings are for the first man in space, the first American in orbit and the first satellite that passed on a phone call.'],
  yankee: ['Yankee Stadium', -73.9262, 40.8296, 38, 110, 420, [-73.926, 40.8276], 'The ball park before this one stood across the street. Where its diamond was there is a public park now, and kids play ball on it.'],
  bethesda: ['the angel of Bethesda', -73.97085, 40.7743, 9, 6, 160, [-73.97105, 40.7736], 'Emma Stebbins made her: the first woman to be given a public sculpture by the city.'],
  cube: ['the cube at Astor Place', -73.991, 40.72985, 5, 3, 110, [-73.9908, 40.7296], 'It turns. Two people and a bit of conviction are enough.'],
  coney: ['the Wonder Wheel', -73.97895, 40.57415, 46, 22, 700, [-73.979, 40.5727], 'It has turned since 1920. Sixteen of its cars slide along the inside, which nobody tells you before you get in.'],
};
export const SIGHTS = Object.fromEntries(Object.entries(RAW).map(([k, [name, lng, lat, high, wide, far, from, fact]]) => { const [x, y] = toLocal(lng, lat), [fx, fy] = toLocal(from[0], from[1]); return [k, { key: k, name, x, y, high, wide, far, from: { x: fx, y: fy }, fact }]; }));
/** Is it in the picture? P: { x, y, z, yaw, pitch, fov: degrees up and down, aspect, selfie }, clear(ax, ay, bx, by) -> share of the way that is free, front(ax, ay, bx, by) -> height of the houses that cut off the view. -> [yes, what is wrong] */
export function sees(T, P, { clear = null } = {}) {
  if (P.selfie && !T.selfie) return [false, 'That is you. Nice, but not what was asked for.']; const dx = T.x - P.x, dy = T.y - P.y, d = Math.hypot(dx, dy), hf = Math.atan(Math.tan(((P.fov / 2) * Math.PI) / 180) * P.aspect), vf = ((P.fov / 2) * Math.PI) / 180, off = Math.abs(wrap(Math.atan2(dy, dx) - P.yaw)), wide = Math.atan2(T.wide || 2, Math.max(1, d));
  if (d > (T.far || 200)) return [false, 'Too far away. Get closer.']; if (off > hf + wide * 0.4 - Math.min(0.09, hf * 0.2)) return [false, off > 1.6 ? 'It is behind you.' : 'It is not in the picture.'];
  const lo = Math.atan2((T.low || 0) - P.z, d), hi = Math.atan2((T.high || 2) - P.z, d), a = P.pitch - vf * 0.92, b = P.pitch + vf * 0.92, part = Math.max(0, Math.min(hi, b) - Math.max(lo, a)) / Math.max(1e-3, Math.min(hi - lo, b - a)); if (part < 0.3) return [false, P.pitch > (lo + hi) / 2 ? 'Too much sky. Lower.' : 'Half of it is missing. Look up.'];
  if (clear) { const f = clear(P.x, P.y, T.x, T.y), free = f * d; if (free < Math.min(d - (T.wide || 2) * 1.3 - 6, d * 0.93)) { const over = Math.atan2(26, Math.max(6, free)); if (hi < over || (T.high || 2) < 30) return [false, 'Something is in the way.']; } } return [true, ''];
}
/** Which sight a picture shows, the best one, or null. */
export function recognise(P, o) { let b = null, bk = 1e9; for (const s of Object.values(SIGHTS)) { if (Math.hypot(s.x - P.x, s.y - P.y) > s.far) continue; if (!sees(s, P, o)[0]) continue; const k = Math.abs(wrap(Math.atan2(s.y - P.y, s.x - P.x) - P.yaw)) + Math.hypot(s.x - P.x, s.y - P.y) / s.far * 0.3; if (k < bk) { bk = k; b = s; } } return b; }
/** What the lens of a three.js camera sees. */
export function lensOf(cam, selfie = false) { const e = cam.matrixWorld.elements, x = -e[8], y = -e[9], z = -e[10]; return { x: e[12], y: e[13], z: e[14], yaw: Math.atan2(y, x), pitch: Math.asin(clamp(z, -1, 1)), fov: cam.fov, aspect: cam.aspect, selfie }; }
