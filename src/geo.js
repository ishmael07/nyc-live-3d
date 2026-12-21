// Shared local coordinate frame for everything drawn in three.js:
//   x = metres east, y = metres north, z = metres up, relative to ORIGIN.
// It is a scaled web-mercator frame (scale fixed at ORIGIN's latitude), so it lines up exactly with MapLibre.
export const ORIGIN = [-73.98, 40.74];
const R = 40075016.68557849;
const mx = (lng) => (180 + lng) / 360;
const my = (lat) => (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360;
export const MERC_PER_M = 1 / (R * Math.cos((ORIGIN[1] * Math.PI) / 180));
export const OX = mx(ORIGIN[0]);
export const OY = my(ORIGIN[1]);
export function toLocal(lng, lat) {
  return [(mx(lng) - OX) / MERC_PER_M, -(my(lat) - OY) / MERC_PER_M];
}
export function toLngLat(x, y) {
  const X = OX + x * MERC_PER_M;
  const Y = OY - y * MERC_PER_M;
  return [X * 360 - 180, (360 / Math.PI) * Math.atan(Math.exp(((180 - Y * 360) * Math.PI) / 180)) - 90];
}
// mercator tile z/x/y -> local-frame origin (north-west corner) and size in metres
export function tileToLocal(z, x, y) {
  const n = 2 ** z;
  return { x0: (x / n - OX) / MERC_PER_M, y0: -(y / n - OY) / MERC_PER_M, size: 1 / n / MERC_PER_M };
}
