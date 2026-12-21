// Real sun position over New York -> light colours used by the map style, the buildings and the vehicles.
import * as THREE from 'three';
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
const mix = (t, x, y) => C(x).lerp(C(y), t);
export const env = {
  sunDir: new THREE.Vector3(0.4, -0.5, 0.75), // unit vector pointing TO the light (sun by day, moon by night)
  sunColor: C(0xffffff), sunIntensity: 2.2,
  skyColor: C(0xcfe3ff), groundColor: C(0x8c8578), ambientIntensity: 1.3,
  fogColor: C(0xc9d6e2),
  night: 0,   // 0 = full day, 1 = full night
  golden: 0,  // 0..1 low-sun warmth
  altDeg: 40,
};
const clamp = (x) => Math.max(0, Math.min(1, x));
export function updateEnv(date) {
  const { alt, az } = sunPosition(date);
  const deg = alt / RAD;
  env.altDeg = deg;
  env.night = clamp((2 - deg) / 9);              // starts at 2 deg up, full night at -7
  env.golden = clamp(1 - Math.abs(deg - 3) / 11);
  const a = deg > -2 ? Math.max(alt, 6 * RAD) : 50 * RAD; // moonlight comes from a fixed height
  env.sunDir.set(Math.sin(az) * Math.cos(a), Math.cos(az) * Math.cos(a), Math.sin(a)).normalize();
  env.sunColor.copy(mix(env.golden, 0xfff6e8, 0xffb066)).lerp(C(0x8fa8d8), env.night);
  env.sunIntensity = 2.5 * (1 - env.night) + 0.35 * env.night;
  env.skyColor.copy(mix(env.golden * 0.6, 0xcfe3ff, 0xffd9b8)).lerp(C(0x25345c), env.night);
  env.groundColor.copy(C(0x8c8578).lerp(C(0x1a1c26), env.night));
  env.ambientIntensity = 1.35 * (1 - env.night) + 0.9 * env.night;
  env.fogColor.copy(mix(env.golden * 0.7, 0xc9d9e8, 0xf0c8a4)).lerp(C(0x0d1426), env.night);
  return env;
}
