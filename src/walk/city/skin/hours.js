// How many rooms have their lamps on at what hour: offices empty after work, homes fill up, and after one only a few people are still awake.
import * as THREE from 'three';
import { hourOf as clockOf } from '../../daytime.js';
const { sin, cos, asin, atan2, PI } = Math, LAT = (40.74 * PI) / 180, clamp = (x) => Math.max(-1, Math.min(1, x));
/** x homes, y offices: factors for the share of lit windows that every house has of its own. */
export const HOURS = { uShare: { value: new THREE.Vector2(1, 1) } };
// for every full hour of the day
// homes: kitchens from half past five, most people out by day, everybody in by eight, bed from eleven on. Offices: empty by ten but for the floors that are being cleaned and those who never go home
const HOME = [0.42, 0.25, 0.15, 0.12, 0.13, 0.27, 0.62, 0.8, 0.58, 0.4, 0.35, 0.35, 0.35, 0.35, 0.35, 0.45, 0.7, 0.95, 1.15, 1.25, 1.3, 1.28, 1.1, 0.75], WORK = [0.36, 0.33, 0.32, 0.32, 0.34, 0.45, 0.8, 1.3, 1.7, 1.9, 1.9, 1.9, 1.8, 1.9, 1.9, 1.9, 1.95, 1.9, 1.6, 1.22, 0.92, 0.7, 0.52, 0.42];
/** Saturday, Sunday and the great holidays: few come to the office. t: ms */
export const off = (t) => { const d = new Date(t - 5 * 3600000), w = d.getUTCDay(), m = d.getUTCMonth(), n = d.getUTCDate(); return w === 0 || w === 6 || (m === 11 && n === 25) || (m === 0 && n === 1) || (m === 6 && n === 4) ? 0.45 : 1; };
/** Clock of New York, 0..24, read from where the sun stands: env keeps its height and, by day and night, its direction over the ground. */
export function hourOf(env) {
  if (env.t > 0) return clockOf(env.t); // the direction is that of the moon by night
  const a = (env.altDeg * PI) / 180, d = env.sunDir, z = atan2(d.x, d.y), dec = asin(clamp(sin(LAT) * sin(a) + cos(LAT) * cos(a) * cos(z))), h = atan2(-sin(z) * cos(a), (sin(a) - sin(LAT) * sin(dec)) / cos(LAT)); // the angle that the sun still has to go to the south
  return (((12 + (h * 12) / PI - 0.07 + (dec > -0.09 ? 1 : 0)) % 24) + 24) % 24; // clocks are an hour ahead from March to the beginning of November
}
/** [homes, offices] at an hour, without steps. */
export function shares(h) { const i = Math.floor(h) % 24, j = (i + 1) % 24, f = h - Math.floor(h); return [HOME[i] + (HOME[j] - HOME[i]) * f, WORK[i] + (WORK[j] - WORK[i]) * f]; }
let seen = null;
/** Once per picture: sets the factors, but only when the sun has moved. */
export function strike(env) { const k = env.t > 0 ? Math.floor(env.t / 20000) : env.altDeg + env.sunDir.x * 100; if (k === seen) return; seen = k; const [a, b] = shares(hourOf(env)); HOURS.uShare.value.set(a, b * (env.t > 0 ? off(env.t) : 1)); }
