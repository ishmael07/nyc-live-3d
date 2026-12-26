// What the weather has left on the ground: snow that has fallen, settled, got dirty and melted, the bank the ploughs made of it, water, ice, salt. One state for the whole city, worked on by the hour; walk/weather.js runs it and shows it.
//
// Read it as view.weather.pack (or `PACK` in a shader). It follows the state within a second or two, so nothing jumps:
//   sun, shade      m of snow that lies in the open where the winter sun gets to, and where it does not. Where nobody walks, drives or shovels
//   age             0 fresh .. 1 a week old (coarse, grey, sunken);  dirt 0..1
//   since           hours since it stopped snowing (0 while it falls; 999: long ago): ploughs come after 1 to 4 hours, sidewalks are cleared after 4 to 14
//   bank            m: height of the ridge that the ploughs leave at the kerb (0.72 m wide where it is 0.28 high); corners have heaps about four times as high, which stay a week longer
//   ice             0..1 black ice where water ran;  salt 0..1 white rims, grains, grey cars;  water: mm on the street (.5 is wet all over);  T: C, the air
// In a shader: { ...uniforms, ...PACK } and
//   uPack   x sun, y shade (m), z age, w dirt;   uPlow   x since (hours, up to 999), y bank (m), z ice, w salt
// weather.white and W.uSnow stay what they were, 0..1: white all over from three centimetres.
import * as THREE from 'three';
import { sunPosition } from '../env.js';
const { max, min, exp, sqrt, sin } = Math, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), S = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const PACK = { uPack: { value: new THREE.Vector4() }, uPlow: { value: new THREE.Vector4(999, 0, 0, 0) } };
export const GLSL_PACK = 'uniform vec4 uPack, uPlow;\n';
/** How much snow is still up in the twigs, in a shader with uSnow and uPack: it holds while it falls and for half a day; then wind and sun shake it down. After a day and a half the crowns are bare over white ground. */
export const CROWNSNOW = '(uSnow*(1.-smoothstep(.12,.42,uPack.z)))';
const DEG = [0.19, 0.125]; // mm of water that melts in an hour for each degree above zero: open ground in the sun, in the shade (4.5 and 3 mm a day; towns measure 3 to 8, and asphalt 1.7 to 6.5)
/** swe: mm of water in the snow, depth: m; both for sun and shade. */
export const bare = () => ({ swe: [0, 0], depth: [0, 0], fell: 0, bankA: 0, age: 200, dirt: 0, since: 999, water: 0, ice: 0, salt: 0, T: 10 });
/** One step of dt hours (at most one). q: as hourAt() gives it; up: sine of the height of the sun. */
export function step(P, q, up, dt) {
  const { T } = q, snow = q.snow * dt, rain = q.rain * dt, clear = 1 - 0.85 * clamp(q.cloud), sun = max(0, up) * clear; P.T = T; let run = 0;
  if (snow > 0) { const d = snow * q.puff; for (let i = 0; i < 2; i++) { P.swe[i] += snow; P.depth[i] += d; } P.fell += d; const k = clamp(d / 0.012); P.age *= 1 - k; P.dirt *= 1 - k; P.since = 0; if (T < 1) P.salt = max(P.salt, S(0, 0.02, P.fell) * 0.8); } else { P.since += dt; P.age += dt; }
  if (P.fell > 0 && P.since > 1) { const k = 1 - exp(-dt / 3), d = P.fell * k; P.fell -= d; if (P.fell < 1e-4) P.fell = 0; P.bankA += (P.depth[1] > 0.02 || d > 0.002 ? 3.3 * d * 0.22 : 0) * S(0.03, 0.05, P.fell + d + P.depth[1]); } // the ploughs push the lane of 3.3 metres to the kerb, five times as dense; from five centimetres on
  for (let i = 0; i < 2; i++) {
    if (!(P.swe[i] > 0)) { P.swe[i] = P.depth[i] = 0; continue; } const m = (DEG[i] * max(0, T) + (i ? 0.06 : 0.5) * sun * clamp((T + 4) / 4) * (0.6 + P.dirt)) * dt + rain * 0.0125 * max(0, T), melt = min(P.swe[i], m); run += melt / 2;
    const rho = P.swe[i] / max(P.depth[i], 1e-6), r = min(420, rho + max(0, 310 - rho) * (1 - exp(-dt * (0.010 + 0.025 * clamp(T / 5))))); P.swe[i] -= melt; P.depth[i] = P.swe[i] / max(r, 30); if (P.swe[i] < 0.05) P.swe[i] = P.depth[i] = 0; /* kg/m3 are mm of water a metre */
  }
  if (P.bankA > 0) P.bankA = max(0, P.bankA - ((DEG[1] * max(0, T) + 0.12 * sun * clamp((T + 4) / 4)) * dt * 0.9) / 500); if (P.depth[1] > 0 || P.bankA > 0) P.dirt = min(1, P.dirt + 0.006 * dt * (P.since > 6 ? 1 : 0)); else P.dirt = 0;
  // water, ice, salt on the street
  const dry = (0.05 + 0.25 * sun + 0.04 * q.wind) * clamp((T + 4) / 12, 0.15, 1.6); P.water = min(1.6, P.water + rain + min(run, 0.35 * dt) + (T > -3 ? min(snow, 0.25 * dt) : 0)); const frozen = T < -1 && P.salt < 0.75 ? min(P.water, 0.35 * dt * S(-1, -5, T)) : 0; P.water = max(0, P.water - dry * dt - frozen);
  P.ice = clamp(P.ice + frozen * 0.9 - dt * (T > 0 ? 0.15 + 0.1 * T : 0.02 * sun) - (P.salt > 0.4 && T > -9 ? 0.12 * dt : 0)); P.salt = max(0, P.salt - rain * 0.12 - dt * 0.002 * (P.since > 60 ? 1 : 0)); return P;
}
const heightOf = (t) => sin(sunPosition(new Date(t)).alt), HOUR = 3600000;
/** What lay in the streets at the moment t: begins a while earlier with bare ground and lets that weather pass. at(t, o): the weather of a moment, as hourAt(). Snow of more than a month ago does not count. */
export function history(t, at, days = 34) { const w = past(t, at, days); while (!w.next().done); return w.P; }
/** The same in small pieces, for a page that must not stop: call next() until it is done, then take P. Hour by hour, and the last six hours in fifths, so that a short storm just now is not missed. */
export function past(t, at, days = 34) { const P = bare(), q = {}, w = (function* () { for (let h = days * 24; h > 1e-6; ) { const d = h > 6.5 ? 1 : 0.2, s = t - (h - d / 2) * HOUR; at(s, q); step(P, q, heightOf(s), d); h -= d; yield; } })(); w.P = P; w.t = t; return w; }
/** The three grounds that can be asked for, without a history. */
export function ground(kind, T = -1) { const P = bare(); P.T = T; if (kind === 'fresh') { P.swe = [15, 15]; P.depth = [0.15, 0.15]; P.age = 2; P.since = 2; P.bankA = 0.05; P.salt = 0.5; } else if (kind === 'old') { P.swe = [15, 27]; P.depth = [0.05, 0.09]; P.age = 120; P.since = 120; P.bankA = 0.155; P.dirt = 0.62; P.salt = 0.7; P.water = T > 0 ? 0.3 : 0; P.ice = T < -1 ? 0.7 : 0.15; } return P; }
export const bankOf = (P) => sqrt(P.bankA * 0.78), ageOf = (P) => 1 - exp(-P.age / 70), heightAt = heightOf;
