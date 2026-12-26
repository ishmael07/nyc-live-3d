// A terrace that was built and not only levelled: Bethesda Terrace in Central Park, 1863 (Calvert Vaux, Jacob Wrey Mould). The heights of the hills are a grid of 4.8 m and know a bank there; what stands in it are two broad flights of steps, between them the front of a hall that lies below the upper terrace, and south of the road a third flight down into that hall.
// Only numbers, for the ground (earth.js), for feet and for the model (../arcade.js). The plan comes from open data: the outline of the terrace in the city's building footprints (number 1090516: a front of 22.7 m between two arms of 13 m that reach 12 m farther out), the lines of the three flights and the way through the hall in the map, both levels from the city's survey of the heights.
// Frame: u along the front, v towards the lake; the middle of the fountain is the origin.
const { cos, sin, hypot } = Math;
export const AT = [773.1, 3821, -0.2897], LOW = 17.55, HIGH = 23.35, LEVEL = 23.15 /* the ground at the head of the steps */, KERB = 0.15 /* the paving of squares and paths lies so far over all these heights, as a sidewalk over its road: so do the steps and the stone */;
export const TERRACE = { bins: [1090516, 1091041], half: 11.35, front: -52.5, arm: 24.4, back: -79.4, wide: 10.4, foot: -40.25, side: 17.875, mid: 0.6, narrow: 7 };
export const world = (u, v) => [AT[0] + u * cos(AT[2]) - v * sin(AT[2]), AT[1] + u * sin(AT[2]) + v * cos(AT[2])];
export const frame = (x, y) => { const a = x - AT[0], b = y - AT[1]; return [a * cos(AT[2]) + b * sin(AT[2]), b * cos(AT[2]) - a * sin(AT[2])]; };
/** A straight flight from (u, v0) along v (way: 1 or -1), steps in runs with landings between them: what flights.js plans for the step streets, here as it was built. */
function flight(u, v0, way, w, z0, z1, runs, rest, go) {
  const n = runs.reduce((a, b) => a + b, 0), r = (z1 - z0) / n, parts = []; z0 += KERB; z1 += KERB; let s = 0, z = z0; runs.forEach((k, i) => { if (i) { parts.push({ a: s, b: s + rest, za: z, zb: z, n: 0 }); s += rest; } parts.push({ a: s, b: s + k * go, za: z, zb: z + k * r, n: k }); s += k * go; z += k * r; }); parts[parts.length - 1].zb = z1; parts.push({ a: s, b: s + 1.4, za: z1, zb: z1, n: 0 }); s += 1.4; // a landing at the head, over the last of the slope
  const a = world(u, v0), b = world(u, v0 + way * s), x = [a[0], b[0]], y = [a[1], b[1]]; return { L: s, w, x, y, s: [0, s], parts, r, go, z0, z1, n, deep: 0, dig: 0, built: true, name: 'Bethesda Terrace, Central Park', x0: Math.min(...x) - w, x1: Math.max(...x) + w, y0: Math.min(...y) - w, y1: Math.max(...y) + w };
}
/** West and east of the front, then the one from the Mall. */
export const FLIGHTS = [-1, 1].map((k) => flight(k * TERRACE.side, TERRACE.foot, -1, TERRACE.wide, LOW + 0.03, LEVEL, [18, 17], 4, 0.375)).concat(flight(TERRACE.mid, -81.6, -1, TERRACE.narrow, LOW + 0.03, 23.08, [11, 11, 11], 4.1, 0.36));
/** Height of the steps, less the paving, at v on an outer flight (k = 0) or on the one from the Mall (k = 2). */
export function stepsAt(v, k = 0) { const D = FLIGHTS[k], s = (k === 2 ? -81.6 : TERRACE.foot) - v; if (s <= 0) return D.z0 - KERB; for (const p of D.parts) if (s <= p.b) return p.za - KERB + ((p.zb - p.za) * (s - p.a)) / (p.b - p.a); return D.z1 - KERB; }
/** A wall along [u, v, height on its left, height on its right] ...: pieces as climb/shape.js makes them of the city's walls. up: how far it stands over the higher side; nobody gets over it. */
const run = (P, up) => { const o = []; for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], p = world(a[0], a[1]), q = world(b[0], b[1]); o.push({ ax: p[0], ay: p[1], bx: q[0], by: q[1], l: hypot(q[0] - p[0], q[1] - p[1]), la: a[2], lb: b[2], ra: a[3], rb: b[3], ha: Math.max(a[2], a[3]), hb: Math.max(b[2], b[3]), za: Math.max(a[2], a[3]) + up, zb: Math.max(b[2], b[3]) + up, fa: Math.min(a[2], a[3]) - 0.7, fb: Math.min(b[2], b[3]) - 0.7, d: (a[2] - a[3] + b[2] - b[3]) / 2 }); } o.built = true; return o; };
const { half, front, arm, foot, mid, narrow, back } = TERRACE, UNDER = 0.35, V = [-40.4, -41.6, -44, -47, -48.8, -51, front], N = narrow / 2 + 0.55, M = [-103, -101.9, -101.6, -100, -96, -92, -88, -84, -82];
const flat = (L) => { for (const q of L) q.flat = true; /* level on both sides, not on the way to the grid */ return L; }, court = (o) => Object.assign(o, { built: true }), low = (v) => stepsAt(v) - UNDER, down = (v) => (v < -101.8 ? 23.07 : stepsAt(v, 2) - UNDER);
export const WALLS = [
  // round the court before the front: down one flight, along the front, up the other
  flat(court([...run(V.map((v) => [-half, v, LOW, low(v)]), 0.95), ...run([[-half, front, LOW, HIGH], [half, front, LOW, HIGH]], 0.95), ...run(V.slice().reverse().map((v) => [half, v, LOW, low(v)]), 0.95)])),
  // the lawns on the other side, as the survey has them
  ...[-1, 1].map((k) => run([[-41, 18.4], [-44, 19.2], [-48, 20.1], [-52, 21.2], [-56, 22.3], [-57.8, 22.7]].map(([v, z]) => (k < 0 ? [k * arm, v, low(v), z] : [k * arm, v, z, low(v)])), 0.5)),
  // beside the upper half of the steps the terrace lies level already, and it begins at their head
  ...[-1, 1].map((k) => flat(run([[k * half, front - 0.25], [k * half, -55], [k * half, -57.4]].map(([u, v]) => (k < 0 ? [u, v, HIGH, low(v)] : [u, v, low(v), HIGH])), 0.95))),
  ...[-1, 1].map((k) => Object.assign(run([[k * (half + 0.05), -57.5], [k * (arm - 0.05), -57.5]].map(([u, v]) => (k < 0 ? [u, v, LEVEL, LEVEL - 0.5] : [u, v, LEVEL - 0.5, LEVEL])), 0), { level: true })),
  // the way down from the Mall into the hall
  flat(run([...M.map((v) => [mid - N, v, 23.2, down(v)]), [mid - N, back, HIGH, LOW], [mid + N, back, HIGH, LOW], ...M.slice().reverse().map((v) => [mid + N, v, 23.2, down(v)])], 0.95)),
];
/** Where the ground is only made level: at the foot and at the head of the outer flights. */
const level = (a, b, z) => Object.assign(run([[...a, z, z], [...b, z, z]], 0), { level: true });
export const LEVELS = [-1, 1].flatMap((k) => [level([k * (half + 0.4), -39.6], [k * arm, -39.6], LOW + 0.05), level([k * (half + 0.4), -59.6], [k * arm, -59.6], LEVEL)]);
/** What belongs to the square whose south-west corner lies at (x0, y0). */
const HOME = world(0, -60); export const builtIn = (x0, y0, size) => HOME[0] >= x0 && HOME[0] < x0 + size && HOME[1] >= y0 && HOME[1] < y0 + size;
