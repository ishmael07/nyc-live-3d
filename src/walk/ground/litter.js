// What trees, wind and people leave on the street: leaves and grit in the gutter, along the walls and round the trees, cigarette ends where one waits, paper, lids, caps, a cup beside the full basket.
// Runs in the worker, once for a block, after works(). The same block looks the same as long as the month does.
import { sampler, KERB } from '../build.js';
import { CS } from '../tile.js';
import { CELLS, PAGE } from './cells.js';
import { crowdOf, zone } from './where.js';
import { year } from '../../year.js';

export const BIT = 8; // numbers per thing: x, y, height of the ground, turn, size against the picture, number of the picture (NAMES), how far its corners stand up, seed
export const NAMES = Object.keys(CELLS).filter((k) => CELLS[k][0] >= PAGE.leaves), NO = Object.fromEntries(NAMES.map((k, i) => [k, i]));
const { PI, hypot, cos, sin, min, max, floor, abs } = Math;
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483587 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const soft = (x, y, k) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

/** How many leaves lie about, month by month, against the end of November, when most do. */
const LIE = [0.42, 0.34, 0.26, 0.12, 0.08, 0.07, 0.07, 0.10, 0.22, 0.70, 1, 0.62];
export const fallen = (now = year.date) => { const m = now.getMonth() + (now.getDate() - 15) / 30, i = floor(m), f = m - i; return LIE[(i + 12) % 12] * (1 - f) + LIE[(i + 13) % 12] * f; };
const OAK = ['oak1', 'oak2', 'oak3', 'oak1', 'curl2'], MAPLE = ['maple1', 'maple2', 'maple3', 'curl1'], PLAIN = ['linden', 'curl1', 'linden', 'curl2'];
/** The leaves of a tree by the number of its species (scripts/7_streets.py). */
export const leavesOf = (k) => (k === 1 ? ['plane1', 'plane1', 'maple3', 'curl1'] : k === 2 || k === 19 || k === 23 ? ['locust'] : k === 4 || k === 14 || (k > 27 && k < 30) ? OAK : k === 5 ? ['ginkgo1', 'ginkgo2'] : k >= 10 && k <= 12 || k === 17 ? MAPLE : k === 26 || k === 27 || k === 30 ? [] : PLAIN);

/** T: the tile (see field() in streets.worker.js), fronts: the walls that face a street, b: posts, baskets and so on of dress(), X, Y: corner of the block in the tile. */
export function litter(T, fronts, b, { X, Y, low = false, lie = fallen(), summer = false }) {
  const { t, F } = T, at = sampler(F.road), green = sampler(F.green), wet = sampler(F.wet), out = [], cap = (low ? 260 : 1500) * BIT, gx = X + t.x0, gy = Y + t.y0, z = zone(gx + CS / 2, gy + CS / 2), busy = crowdOf(z, 1.5, gx + CS / 2, gy + CS / 2), few = low ? 0.3 : 1;
  const ramps = (F.geo?.ramps || []).filter((r) => abs((r.A[0] + r.B[0]) / 2 - X - CS / 2) < CS / 2 + 4 && abs((r.A[1] + r.B[1]) / 2 - Y - CS / 2) < CS / 2 + 4), sloped = (x, y) => ramps.some(({ A, B }) => { const dx = B[0] - A[0], dy = B[1] - A[1], f = max(0, min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1))); return hypot(x - A[0] - dx * f, y - A[1] - dy * f) < 1.9; });
  const inside = (x, y) => x >= X && y >= Y && x < X + CS && y < Y + CS;
  const put = (name, x, y, R, size = 1, bend = 0.4) => { if (!inside(x, y) || out.length >= cap || T.solid(x, y)) return; const d = at(x, y); if (d > 0.02 ? sloped(x, y) : d > -0.02) return; if (green(x, y) > 0.55 || wet(x, y) > 0.02) return; out.push(x, y, d > 0 ? KERB : 0, R() * 6.2832, size, NO[name], bend, floor(R() * 255)); };
  /** Draws a point towards the kerb until it is `d` metres from it (minus: on the road). */
  const g = [0, 0], toKerb = (x, y, d) => { for (let i = 0; i < 2; i++) { const a = at(x, y, g), l = hypot(g[0], g[1]); if (l < 0.3) return null; x += (g[0] / l) * (d - a); y += (g[1] / l) * (d - a); } return abs(at(x, y) - d) < 0.12 ? [x, y] : null; };
  const walls = []; for (let i = 0; i < fronts.length; i += 11) { const ax = fronts[i] - t.x0, ay = fronts[i + 1] - t.y0, bx = fronts[i + 2] - t.x0, by = fronts[i + 3] - t.y0, l = hypot(bx - ax, by - ay) || 1; walls.push([ax, ay, (bx - ax) / l, (by - ay) / l, l, fronts[i + 6], fronts[i + 7]]); }
  /** The same for the foot of a house wall. */
  const toWall = (x, y, d) => { let best = null, bd = 1.5; for (const w of walls) { const dx = x - w[0], dy = y - w[1], s = dx * w[2] + dy * w[3], o = dx * w[3] - dy * w[2]; if (s > 0 && s < w[4] && o > 0 && o < bd) { bd = o; best = [w[0] + w[2] * s + w[3] * d, w[1] + w[3] * s - w[2] * d]; } } return best; };
  const near = (R, s) => -Math.log(1 - 0.98 * R()) * s; // most lie close, a few far away

  // ---- leaves: from each tree a few stay in its pit, the rest is blown to the kerb, to the walls, into drifts
  for (const L of [T.listed, T.grown]) for (let i = 0; i < L.length; i += 4) {
    const x0 = L[i] - t.x0, y0 = L[i + 1] - t.y0; if (x0 < X - 9 || y0 < Y - 9 || x0 > X + CS + 9 || y0 > Y + CS + 9) continue; const kinds = leavesOf(L[i + 2]); if (!kinds.length) continue;
    const R = dice(Math.round(L[i] * 7) ^ Math.round(L[i + 1] * 13)), k = at(x0, y0), n = Math.round((14 + 3.2 * min(26, L[i + 3] || 6)) * lie * few * (0.35 + 1.3 * R())); if (k > 14) continue;
    for (let j = 0; j < n; j++) {
      const a = R() * 6.2832, r = 0.3 + near(R, 2.1), name = summer && R() < 0.5 ? 'plane2' : kinds[floor(R() * kinds.length)], size = 0.72 + 0.5 * R(), v = R(); let p = [x0 + cos(a) * r, y0 + sin(a) * r]; const d = at(p[0], p[1]);
      if (v < 0.20) p = [x0 + cos(a) * min(r, 0.75), y0 + sin(a) * min(r, 0.75)]; else if (v < 0.74 && abs(d) < 2.6) p = toKerb(p[0], p[1], -0.03 - near(R, 0.10)); else if (v < 0.92) p = toWall(p[0], p[1], 0.04 + near(R, 0.09)) || (R() < 0.35 ? p : null); else if (d < -1) p = null;
      if (p) put(name, p[0], p[1], R, size, 0.5 + R());
    }
    if (R() < 0.8 * lie) for (let j = floor(1 + 2 * R()); j > 0; j--) { const p = toKerb(x0 + (R() - 0.5) * 4, y0 + (R() - 0.5) * 4, -0.16); if (p) put(kinds[0] === 'locust' ? 'locust' : 'heap', p[0], p[1], R, 0.6 + 0.6 * R(), 0.3); }
    if (R() < 0.35) put('twig', x0 + (R() - 0.5) * 3, y0 + (R() - 0.5) * 3, R, 0.6 + 0.6 * R(), 0.2);
  }
  // ---- metre by metre along the kerb: sand in the gutter, ends of cigarettes, what fell out of pockets. It gathers in places
  const i0 = floor(gx), j0 = floor(gy); for (let j = j0; j <= gy + CS; j++) for (let i = i0; i <= gx + CS; i++) {
    const x = i + 0.5 - t.x0, y = j + 0.5 - t.y0, d = at(x, y); if (d > 7) continue; const R = dice(Math.imul(i, 73856093) ^ Math.imul(j, 19349663)), drift = max(0, soft(i / 6.5, j / 6.5, 3) * 1.7 - 0.5) * (0.6 + 0.8 * soft(i / 1.9, j / 1.9, 4));
    if (abs(d) < 0.72) {
      const along = (name, far, size, bend) => { const p = toKerb(x + R() - 0.5, y + R() - 0.5, -0.04 - near(R, far)); if (p) put(name, p[0], p[1], R, size, bend); }, f = 0.62 * few; // each metre of kerb is met about one and a half times
      if (R() < 0.75 * drift * few) along('grit', 0.13, 0.7 + 0.7 * R(), 0); if (R() < f * drift * busy) along('butts', 0.10, 0.8 + 0.4 * R(), 0); for (let q = 0; q < 3; q++) if (R() < f * (0.10 + 0.75 * drift) * busy) along('butt1', 0.10, 0.9 + 0.3 * R(), 0.1);
      const r = R() * 11; if (r < drift * (0.35 + busy) * few) { const q = R(); along(q < 0.24 ? 'receipt' : q < 0.36 ? 'wrap' : q < 0.48 ? 'cap' : q < 0.58 ? 'lid' : q < 0.68 ? 'straw' : q < 0.77 ? 'cup' : q < 0.84 ? 'napkin' : q < 0.90 ? 'ball' : q < 0.95 ? 'can' : q < 0.98 ? 'flyer' : 'bag', 0.13, 0.85 + 0.3 * R(), 0.6); }
      if (R() < 0.5 * drift * lie * few) along(R() < 0.5 ? 'curl1' : 'curl2', 0.09, 0.6 + 0.6 * R(), 1);
    }
    if (d < -1) { if (R() < 0.0016 * (0.4 + busy) * few) { const q = R(); put(q < 0.3 ? 'cup' : q < 0.5 ? 'can' : q < 0.7 ? 'cap' : q < 0.8 ? 'flyer' : q < 0.88 ? 'glove' : 'glass', x, y, R, 1, 0); } } // run over a hundred times
    else if (d > 0.3) { if (R() < 0.10 * busy * few) put('butt1', x + R() - 0.5, y + R() - 0.5, R, 0.9 + 0.3 * R(), 0.1); if (R() < 0.013 * busy * few) { const q = R(); put(q < 0.35 ? 'receipt' : q < 0.55 ? 'napkin' : q < 0.7 ? 'cap' : q < 0.8 ? 'flyer' : q < 0.9 ? 'wrap' : 'straw', x + R() - 0.5, y + R() - 0.5, R, 0.9 + 0.2 * R(), 0.6); } }
  }
  // ---- along the walls: people smoke beside doors, paper stays in the corners
  for (const [ax, ay, ux, uy, l, shop] of walls) { const R = dice(Math.round((ax + t.x0) * 9) ^ Math.round((ay + t.y0) * 5)), P = (s, o) => [ax + ux * s + uy * o, ay + uy * s - ux * o];
    for (let s = R(); s < l; s += 0.6 + R()) { const drift = max(0, soft((ax + ux * s + t.x0) / 4, (ay + uy * s + t.y0) / 4, 8) * 1.8 - 0.65); if (R() < 0.42 * drift * busy * few) put(R() < 0.25 ? 'butts' : 'butt1', ...P(s, 0.05 + near(R, 0.16)), R, 0.9 + 0.2 * R(), 0.1); if (R() < 0.40 * drift * lie * few) put(R() < 0.5 ? 'curl1' : R() < 0.5 ? 'linden' : 'curl2', ...P(s, 0.04 + near(R, 0.08)), R, 0.6 + 0.5 * R(), 1); if (R() < 0.05 * drift * few) put(R() < 0.5 ? 'receipt' : R() < 0.5 ? 'wrap' : 'ball', ...P(s, 0.06 + near(R, 0.10)), R, 0.9, 0.8); if (R() < 0.16 * drift * few) put('grit', ...P(s, 0.16), R, 0.5 + 0.4 * R(), 0); }
    if (shop && R() < 0.5 * busy) { const s = l * R(); for (let k = floor(3 + 5 * R() * few); k > 0; k--) put('butt1', ...P(s + (R() - 0.5) * 1.6, 0.1 + near(R, 0.35)), R, 1, 0.1); }
  }
  // ---- the water carries everything to the inlets
  for (let i = 0; i < (b?.inlets?.length || 0); i += 4) { const x = b.inlets[i], y = b.inlets[i + 1], a = b.inlets[i + 2], R = dice(Math.round((x + t.x0) * 5) ^ Math.round((y + t.y0) * 3)), full = R() * (0.4 + lie) * few; for (let k = floor(22 * full); k > 0; k--) { const u = (R() + R() - 1) * 0.75, v = -0.2 + 0.4 * R() * R(), q = R(); put(q < 0.42 ? 'curl1' : q < 0.7 ? 'curl2' : q < 0.8 ? 'linden' : q < 0.9 ? 'butt1' : q < 0.94 ? 'receipt' : q < 0.97 ? 'lid' : 'cup', x - sin(a) * u + cos(a) * v, y + cos(a) * u + sin(a) * v, R, 0.7 + 0.4 * R(), 0.6); } }
  // ---- beside baskets and where one waits for the bus
  for (const [list, n, r] of [[b?.bins, 4, 0.55], [b?.shelters, 9, 1.8], [b?.stops, 5, 1.2]]) for (let i = 0; i < (list?.length || 0); i += 4) { const R = dice(Math.round(list[i] * 11) ^ Math.round(list[i + 1] * 17)); for (let k = floor(n * (0.3 + busy) * R() * (low ? 0.5 : 1.4)); k > 0; k--) { const a = R() * 6.2832, q = R(), e = r * (0.6 + 0.9 * R()); put(q < 0.5 ? 'butt1' : q < 0.62 ? 'lid' : q < 0.72 ? 'napkin' : q < 0.82 ? 'cup' : q < 0.9 ? 'receipt' : q < 0.96 ? 'straw' : 'ball', list[i] + cos(a) * e, list[i + 1] + sin(a) * e, R, 0.95, 0.5); } }
  return out;
}
