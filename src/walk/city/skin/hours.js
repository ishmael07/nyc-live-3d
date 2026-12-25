// How many rooms have their lamps on at what hour: offices empty after work, homes fill up, and after one only a few people are still awake.
import * as THREE from 'three';
import { hourOf as clockOf } from '../../daytime.js';
const { sin, cos, asin, atan2, PI } = Math, LAT = (40.74 * PI) / 180, clamp = (x) => Math.max(-1, Math.min(1, x));
/** x homes, y offices: factors for the share of lit windows that every house has of its own. */
export const HOURS = { uShare: { value: new THREE.Vector2(1, 1) } };
// for every full hour of the day
const HOME = [0.5, 0.32, 0.2, 0.15, 0.14, 0.2, 0.45, 0.7, 0.55, 0.4, 0.35, 0.35, 0.35, 0.35, 0.35, 0.45, 0.7, 0.95, 1.15, 1.25, 1.3, 1.25, 1.05, 0.75], WORK = [0.45, 0.4, 0.38, 0.38, 0.4, 0.5, 0.8, 1.3, 1.7, 1.9, 1.9, 1.9, 1.8, 1.9, 1.9, 1.9, 1.95, 1.9, 1.6, 1.25, 1, 0.8, 0.65, 0.55];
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
export function strike(env) { const k = env.t > 0 ? Math.floor(env.t / 20000) : env.altDeg + env.sunDir.x * 100; if (k === seen) return; seen = k; const [a, b] = shares(hourOf(env)); HOURS.uShare.value.set(a, b); }
