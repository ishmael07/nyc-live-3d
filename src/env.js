// Real place of the sun and the moon over New York -> light colours used by the map style, the buildings and the vehicles. On foot walk/light.js makes them finer.
import * as THREE from 'three';
import { moonAt } from './walk/gfx/heavens.js';
const RAD = Math.PI / 180;
export function sunPosition(date, lat = 40.74, lng = -73.98) {
  const d = date.getTime() / 86400000 - 10957.5; // days since J2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lng) * RAD - ra;
  const alt = Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * RAD) - Math.sin(lat * RAD) * Math.cos(ha));
  return { alt, az }; // az clockwise from north
}
const C = (h) => new THREE.Color(h);
export const env = {
  sunDir: new THREE.Vector3(0.4, -0.5, 0.75), // unit vector pointing TO the light (sun by day, moon by night)
  sunColor: C(0xffffff), sunIntensity: 2.2,
  skyColor: C(0xcfe3ff), groundColor: C(0x8c8578), ambientIntensity: 1.3,
  fogColor: C(0xc9d6e2),
  night: 0,   // 0 = full day, 1 = full night: how far the eye has opened
  golden: 0,  // 0..1 low-sun warmth
  glow: 0, lamps: 0, // how strong lit windows and signs look, and the light that street lamps throw, 0..1: at sunset windows shine already while the lamps are still lost in the light of the sky
  cloud: 0, pace: 1, // how much of the sky is closed, how fast the clock of the light runs
  altDeg: 40, az: 0, t: 0, // true height of the sun in degrees, its direction (radians counter-clockwise from east), and the moment all this is for, in milliseconds
  moon: { dir: [0, 0, -1], alt: -1, az: 0, k: 0, size: 0.0045, sun: [1, 0, 0], north: [0, 0, 1] },
};
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x), T1 = new THREE.Color(), T2 = new THREE.Color(), N = { sun: C(0x8fa8d8), sky: C(0x25345c), ground: C(0x1a1c26), fog: C(0x0d1426) }, D = { sun: [C(0xfff6e8), C(0xffb066)], sky: [C(0xcfe3ff), C(0xffd9b8)], ground: C(0x8c8578), fog: [C(0xc9d9e8), C(0xf0c8a4)] };
let moonT = -1e15;
/** Where sun and moon stand and how dark it is. Cheap enough for every frame: the moon is worked out anew when it has moved by a fortieth of a degree. */
export function heavensAt(date) {
  const { alt, az } = sunPosition(date), deg = alt / RAD; env.t = +date; env.altDeg = deg; env.az = Math.PI / 2 - az; if (Math.abs(env.t - moonT) > 6000) { moonT = env.t; Object.assign(env.moon, moonAt(date)); }
  env.night = ease(clamp((1 - deg) / 10.5)); env.golden = clamp(1 - Math.abs(deg - 3) / 11); env.glow = ease(clamp((1.5 - deg) / 7)); env.lamps = ease(clamp((-2 - deg) / 7)); return env;
}
export function updateEnv(date) {
  heavensAt(date); const deg = env.altDeg, az = Math.PI / 2 - env.az, m = env.moon, up = deg <= -2 && m.alt > 0.14 && m.k > 0.02;
  if (up) env.sunDir.set(...m.dir); else { const a = deg > -2 ? Math.max(deg, 3) * RAD : 50 * RAD; env.sunDir.set(Math.sin(az) * Math.cos(a), Math.cos(az) * Math.cos(a), Math.sin(a)).normalize(); } // without a moon the map keeps a faint light from above, or the houses would have no shape
  env.sunColor.lerpColors(D.sun[0], D.sun[1], env.golden).lerp(N.sun, env.night);
  env.sunIntensity = 2.5 * (1 - env.night) * ease(clamp((deg + 2) / 2.8)) + 0.35 * env.night; // the last light goes with the disc of the sun: at 2 degrees below the light that keeps the shapes stands elsewhere, and nobody sees it jump
  env.skyColor.copy(T1.lerpColors(D.sky[0], D.sky[1], env.golden * 0.6)).lerp(N.sky, env.night);
  env.groundColor.copy(D.ground).lerp(N.ground, env.night);
  env.ambientIntensity = 1.35 * (1 - env.night) + 0.9 * env.night;
  env.fogColor.copy(T2.lerpColors(D.fog[0], D.fog[1], env.golden * 0.7)).lerp(N.fog, env.night);
  return env;
}
