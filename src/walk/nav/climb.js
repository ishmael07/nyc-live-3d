// A way over the hills: how many metres on the flat it is worth to the legs. The player goes slower uphill (feel.js), so the clock has to know it. No three.js, no DOM.
import { pace } from '../feel.js';
const STEP = 24; // m between two looks at the ground
/** Adds way.legs: for every point of a walk the metres on the flat that take as long as the way there. h(x, y): height of the ground in metres. On flat ground nothing is added. */
export function onLegs(way, h) {
  if (!way?.pts || way.bare) return way; const { pts, at } = way, n = at.length, legs = new Array(n).fill(0); let sum = 0, more = false, z = h(pts[0], pts[1]);
  for (let i = 1; i < n; i++) { const ax = pts[i * 2 - 2], ay = pts[i * 2 - 1], bx = pts[i * 2], by = pts[i * 2 + 1], L = at[i] - at[i - 1], k = Math.max(1, Math.round(L / STEP)); for (let j = 1; j <= k; j++) { const q = h(ax + ((bx - ax) * j) / k, ay + ((by - ay) * j) / k), s = L ? (q - z) / (L / k) : 0; if (s) more = true; sum += L / k / pace(Math.max(-0.45, Math.min(0.45, s))); z = q; } legs[i] = sum; }
  if (more) way.legs = legs; return way;
}
/** Metres on the flat from a place on the way to its end. */
export function legsLeft(way, s = 0) {
  const A = way.legs, at = way.at; if (!A) return Math.max(0, way.len - s); const n = at.length; if (s <= 0) return A[n - 1]; if (s >= at[n - 1]) return 0; let i = 1; while (i < n - 1 && at[i] < s) i++; const l = at[i] - at[i - 1]; return A[n - 1] - A[i - 1] - (A[i] - A[i - 1]) * (l > 0 ? (s - at[i - 1]) / l : 0);
}
