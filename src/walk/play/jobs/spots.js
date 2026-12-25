// Where the story takes place, [lng, lat], all of it real corners.
import { year } from '../../../year.js';
export const SPOT = {
  bus: [-73.98974, 40.75709], cart: [-73.98415, 40.75455], door: [-73.98821, 40.72732], teddy: [-73.98913, 40.72678], bakery: [-73.99255, 40.71785], greene: [-73.97315, 40.68937], stairs: [-73.98979, 40.72379],
  rock: [-73.97871, 40.75829], rockend: [-73.97768, 40.75880], plaza: [-73.89235, 40.74705], corona: [-73.86235, 40.74984], barber: [-73.86010, 40.75024], tacos: [-73.85585, 40.75145], globe: [-73.84537, 40.74776], conc: [-73.92735, 40.81845], conc2: [-73.91690, 40.83410], conc3: [-73.89946, 40.86041], conc4: [-73.8898, 40.8738],
  redhook: [-74.01810, 40.67790], island: [-74.07295, 40.64535], arthur: [-73.88815, 40.85475], garage: [-73.94734, 40.74787], sunny: [-73.91855, 40.74335], times: [-73.98681, 40.75680], theatre: [-73.9874, 40.7588], astor: [-73.9912, 40.7298], central: [-73.97871, 40.75175], dock: [-73.99265, 40.7037], pebble: [-73.98995, 40.7043], roz2: [-73.99062, 40.70312], blue: [-73.98720, 40.70248], lou2: [-73.9958, 40.7031],
  house: [-73.98805, 40.72745], greenpoint: [-73.95485, 40.7301], burg: [-73.95749, 40.71776], dumbo: [-73.989, 40.7031], harbor: [-74.0445, 40.6828], corner: [-73.98901, 40.72607], hats: [-73.98895, 40.74173],
};
/** When the sun comes up today in New York, as people say it: 7:19. */
export function sunrise(t = year.now()) { const d = new Date(t), n = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), rad = Math.PI / 180, g = (2 * Math.PI / 365) * (n - 1), eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)), dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g), H = Math.acos(Math.cos(90.833 * rad) / (Math.cos(40.7276 * rad) * Math.cos(dec)) - Math.tan(40.7276 * rad) * Math.tan(dec)) / rad, utc = 720 - 4 * (-73.988 + H) - eq, u = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + utc * 6e4; return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(u).replace(/ [AP]M/, ''); }
/** The torn lid of the cake box: how many of the four parts one has. */
export function lastPart(J, n) { const s = J.play.store; if (n) s.flag?.('lid', Math.max(n, s.flag?.('lid') || 0)); }
export const LID = ['As long as somebody plays', 'music on this roof', 'once a year, by sunrise,', 'it stays hers. Shake on it. Abe Z.'];
