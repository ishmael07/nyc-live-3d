// The view from behind the player's shoulder. The lens keeps out of everything that stands in the city, and moves softly while it does:
// it looks over the shoulder with the freer view, walls pull it in (feelers left and right of the line of sight notice a corner before it gets there),
// it slides sideways past posts, trees, columns and bins, stays in front of a parked car or, where there is no room, looks just over its roof, and dips under hanging signs and scaffolds.
import { CS } from './tile.js';
import { cross } from './icons/slice.js';
import { plan } from './sheds.js';
import { TOP as S, SLAB, KERBW, depth, foot, local } from './ground/pits.js';
import { hills, CELL, CELLS, OFFSET } from '../height.js'; import { wallsOf } from './climb/earth.js';

const { min, max, abs, hypot, cos, sin, sign } = Math, clamp = (x, a, b) => max(a, min(b, x)), soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const LOW = 2.1; // what is lower than this is looked over; higher things are walls
const SOON = [0.08, 0.16, 0.24, 0.32], AHEAD = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], LENS = 0.22, SHOULDER = 0.55, OVER = 0.95, ROOF = 0.45, NEAR = 2.1, AIM = 1.25, RISE = 1.4, SLIDE = 1.15, LEAP = 10, FAN = [[0, 1], [0.06, 1], [-0.06, 1], [0.16, 0.8], [-0.16, 0.8], [0.32, 0.45], [-0.32, 0.45], [0.62, 0.2], [-0.62, 0.2]]; // m: room round the lens; beside the player; above the roof of a passing and of a parked car; how far back it stands over a roof; height of the player that should stay in sight; the most it rises and slides. Feelers: angle, weight

/** Where the line a -> b enters and leaves a turned box (grown by e): writes o[0], o[1] in 0..1 and returns true when it crosses it. */
function through(b, e, ax, ay, bx, by, o) {
  const c = cos(b.h), s = sin(b.h), X = ax - b.x, Y = ay - b.y, u = X * c + Y * s, v = Y * c - X * s, dx = bx - ax, dy = by - ay, p = dx * c + dy * s, q = dy * c - dx * s; let t0 = 0, t1 = 1;
  for (let k = 0; k < 2; k++) { const a = k ? v : u, d = k ? q : p, h = (k ? b.w : b.l) / 2 + e; if (abs(d) < 1e-9) { if (abs(a) >= h) return false; continue; } const m = (-h - a) / d, n = (h - a) / d; t0 = max(t0, min(m, n)); t1 = min(t1, max(m, n)); if (t0 >= t1) return false; }
  o[0] = t0; o[1] = t1; return true;
}
/** How far a point lies outside a box, 0 inside. */
const beside = (b, x, y) => { const c = cos(b.h), s = sin(b.h), X = x - b.x, Y = y - b.y; return hypot(max(0, abs(X * c + Y * s) - b.l / 2), max(0, abs(Y * c - X * s) - b.w / 2)); };
/** Moves v[0] (its speed in v[1]) towards a goal without a jolt; tau: about the time it takes, seconds. */
export function ease(v, goal, tau, dt) { const w = 2 / tau, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), c = v[0] - goal, t = (v[1] + w * c) * dt; v[1] = (v[1] - w * t) * e; v[0] = goal + (c + t) * e; }

/** On the stairs down to the subway. f: the flight (ground/pits.js) in whose opening the player stands, z: how high his shoulder is. From the sidewalk the lens looks over railings and sign; farther down the tiled walls hold it in the well, then the edge of the sidewalk over the stairs does, and at last it goes under that edge, into the passage. Each of them comes and goes little by little. */
export function createWell() {
  const p = [0, 0], q = [0, 0], LID = S - SLAB, RAIL = S + 1.24; let f = null, z = 0, side = 0, edge = 0, far = 0, gate = 0; const W = {
    get on() { return f; }, get deep() { return f && z < S + 1.35; }, /** Between two walls it stays nearer to the middle. */ get arm() { return f ? SHOULDER - 0.27 * side : SHOULDER; },
    set(g, h) { f = g || null; z = h; if (!f) return; side = 1 - soft(S + 1, S + 1.55, z); edge = soft(LID + 0.6, LID + 1.3, z) * side; far = z < LID ? 1 : 0; gate = f.gate ? S + 2.2 : 1e9; },
    /** 0..1: how far one sees from a to b. */
    clear(ax, ay, bx, by) {
      if (!f) return 1; local(f, ax, ay, p); local(f, bx, by, q); const du = q[0] - p[0], dv = q[1] - p[1]; let r = 1, t;
      if (side && abs(p[1]) < f.half && abs(q[1]) > f.half) { t = (f.half * sign(q[1]) - p[1]) / dv; r = min(r, 1 - side * soft(f.a - 0.1, f.a + 0.7, p[0] + du * t) * (1 - t)); }
      if (edge && p[0] < f.end && q[0] > f.end) { t = (f.end - p[0]) / du; r = min(r, 1 - edge * (1 - t)); } const e = max(foot(f), f.end) + 4.2; if (far && p[0] < e && q[0] > e) r = min(r, (e - p[0]) / du); return r;
    },
    /** The ground under the lens where the sidewalk lies over the stairs, else null. */
    floor(x, y) { if (!f || z > LID + 1.3) return null; local(f, x, y, p); return p[0] >= f.end && abs(p[1]) < f.half + KERBW ? S - depth(f, p[0]) : null; },
    /** How high the lens has to be at (x, y) to see over the sign at the far end of the opening (it is a solid board, live/entrances.js) what is at the height A of the player at (X, Y). */
    over(X, Y, A, x, y, g) { const f = W.on || g; if (!f || A > RAIL + 0.4) return -9; local(f, X, Y, p); local(f, x, y, q); const e = f.L / 2, d = q[0] - e; if (p[0] > e - 0.3 || d < -0.45) return -9; const t = d > 0 ? (e - p[0]) / (q[0] - p[0]) : 1; if (abs(p[1] + (q[1] - p[1]) * t) > f.half + 0.25) return -9; return (A < RAIL ? A + (RAIL + 0.1 - A) / t : RAIL + 0.1) + min(0, d) * 2.4; },
    /** How high the lens may be at (x, y) so that it sees the player at (X, Y, Z) under the edge, and under the sign over the way in. */
    lid(X, Y, Z, x, y) {
      if (!f) return 1e9; let o = 1e9; local(f, X, Y, p); local(f, x, y, q); const du = q[0] - p[0], lo = LID - 0.16; if (edge < 1 && z < LID + 1.3 && p[0] < f.end + 0.3 && q[0] > f.end - 0.6) { const t = q[0] > f.end ? clamp((f.end - p[0]) / (du || 1), 0.2, 1) : 1; o = (Z > lo ? Z - (Z - lo) / t : lo) + 2 * max(0, f.end - q[0]); } else if (p[0] >= f.end + 0.3) o = lo;
      const g = f.a + 0.04; if (z < gate && du < 0 && p[0] > g && q[0] < g + 0.6) { const t = clamp((g - p[0]) / du, 0.2, 1); o = min(o, Z + (gate - 0.2 - Z) / t); } return o;
    },
  }; return W;
}

export function createEye() {
  const well = createWell();
  /** Where the place it should have leaps (a corner has come between, a gap is over), the lens does not leap with it: what is left of the way (rest, seen along the view) it goes in a fifth of a second, along the walls and never through one. While it is on the way the corner may hide the player for some pictures. */
  function glide(dt, wall, o, c, s, mx, my, x, y, z, boxes) {
    const X = x - o.x, Y = y - o.y; q3[0] = X * c + Y * s; q3[1] = Y * c - X * s; q3[2] = z - o.z; let on = false; if (known && !(dt > 0)) { q3[0] = x + rest[0] * c - rest[1] * s; q3[1] = y + rest[0] * s + rest[1] * c; q3[2] = z + rest[2]; return; } // time stands still
    if (known && dt > 0 && hypot(mx, my) < 1.5 + dt * 60) { const a = q3[0] - arm0[0], b = q3[1] - arm0[1], e = q3[2] - arm0[2], l = hypot(a, b, e), most = LEAP * dt; if (l > most) { const k = 1 - most / l; rest[0] -= a * k; rest[1] -= b * k; rest[2] -= e * k; } on = abs(rest[0]) + abs(rest[1]) + abs(rest[2]) > 1e-3; } else { rest.fill(0); drift.fill(0); }
    known = true; for (let k = 0; k < 3; k++) arm0[k] = q3[k]; let nx = x, ny = y, nz = z;
    if (hypot(o.x - trail[foot], o.y - trail[foot + 1]) > 0.3) { foot = (foot + 2) % 24; trail[foot] = o.x; trail[foot + 1] = o.y; } let pulled = false; if (on) { const r0 = rest[0], r1 = rest[1]; for (let k = 0; k < 3; k++) { E3[0] = rest[k]; E3[1] = drift[k]; ease(E3, 0, 0.2, dt); rest[k] = E3[0]; drift[k] = E3[1]; } const vx = o.vx ?? mx / dt, vy = o.vy ?? my / dt, own = hypot(mx, my) <= hypot(vx, vy) * dt + 0.03, fx = lx + (own ? 0 : mx - vx * dt), fy = ly + (own ? 0 : my - vy * dt) /* the train he stands in takes the lens along */;
      let gx = x + rest[0] * c - rest[1] * s - fx, gy = y + rest[0] * s + rest[1] * c - fy; const tx = x - fx, ty = y - fy; if (hypot(tx, ty) > 0.05 && wall(fx, fy, x, y) < 1) for (let k = 0; k < 24; k += 2) { const i = (foot - k + 24) % 24, a = trail[i] - fx, b = trail[i + 1] - fy, l = hypot(a, b); if (l > 6 || wall(fx, fy, trail[i], trail[i + 1]) < 1) continue; const v = min(l, dt * clamp(hypot(lx - was[0], ly - was[1]) / dt + 90 * dt, 3, 13)); gx = (a / (l || 1)) * v; gy = (b / (l || 1)) * v; pulled = true; break; } /* a corner in between: the way he went himself leads round it */ const reach = hypot(gx, gy) + LENS; let slid = false /* a wall took a part of the step: then what is left of the way counts from where the lens really stands, also when the second look finds no wall any more, or it makes up for it in one leap */, pu = 0, pv = 0; for (let n = 0; n < 2; n++) { let least = 1, u = 0, v = 0; for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12, C = cos(a), S = sin(a); if (C * gx + S * gy <= 0 || C * pu + S * pv > 0.4) continue; const f = wall(fx, fy, fx + C * reach, fy + S * reach); if (f < least) { least = f; u = C; v = S; } } pu = u; pv = v; const g = gx * u + gy * v, free = max(0, least * reach - LENS); if (least === 1 || g <= free) break; gx -= u * (g - free); gy -= v * (g - free); slid = true; }
      if (wall(fx, fy, fx + gx, fy + gy) < 1) gx = gy = 0; const far = hypot(fx + gx - x, fy + gy - y); stuck = wall(o.x, o.y, fx + gx, fy + gy) < 1 ? stuck + dt : 0;
      if (stuck > 0.45 || far > 7 || wall(fx, fy, fx + gx * 1.01, fy + gy * 1.01) < 1) { rest.fill(0); drift.fill(0); stuck = 0; } else { nx = fx + gx; ny = fy + gy; nz = z + rest[2]; const a = nx - x, b = ny - y; if (slid || pulled) { rest[0] = a * c + b * s; rest[1] = b * c - a * s; drift[0] = clamp((rest[0] - r0) / dt, -15, 15); drift[1] = clamp((rest[1] - r1) / dt, -15, 15); } for (const b of boxes) if (b.top < nz + 1 && beside(b, nx, ny) < 0.1) nz = max(nz, b.top + 0.17); }
    } else { rest.fill(0); drift.fill(0); stuck = 0; } was[0] = known1 ? lx : nx; was[1] = known1 ? ly : ny; known1 = true; lx = q3[0] = nx; ly = q3[1] = ny; q3[2] = nz;
  }
  const d = [2, 0], side = [0.55, 0], up = [0, 0], slip = [0, 0], cut = [0, 0], none = { posts: [], boxes: [], hang: [] }; let free = 1, zLast = null, hand = 0, held = 0, wish = 0, px0 = null, py0 = 0, pace = 0, gx = 0, gy = 0, yaw0 = null, spin = 0; const arm0 = [0, 0, 0], rest = [0, 0, 0], drift = [0, 0, 0], q3 = [0, 0, 0], E3 = [0, 0], was = [0, 0]; let known = false, known1 = false, lx = 0, ly = 0, stuck = 0, foot = 0; const trail = new Float32Array(24); /* where he came from, a step every 30 cm */ const R = { x: 0, y: 0, z: 0, dx: 1, dy: 0, dz: 0, gap: 9, dist: 2 }; // gap: from the lens to the player's head
  const reset = (v = 1.6) => { known = false; stuck = 0; rest.fill(0); drift.fill(0); known1 = false; trail.fill(1e9); d[0] = v; hand = 0; px0 = yaw0 = null; pace = spin = gx = gy = 0; up[0] = slip[0] = d[1] = side[1] = up[1] = slip[1] = 0; free = 1; zLast = null; };
  return {
    R, reset,
    /** o: x, y, z (feet), h (height of the shoulder), lagX, lagY, yaw, pitch, D (wanted distance), turn: see the end, quick: the distance was just chosen. world: clear(ax, ay, bx, by, z) 0..1 to the next wall, height, top, things(x, y) -> { posts: x, y, radius, top ...; boxes: x, y, h, l, w, top, v, plate (a board on a post: only the lens keeps off it); hang: x, y, h, l, w, lo, hi }. */
    update(dt, world, o) {
      const c = cos(o.yaw), s = sin(o.yaw), cp = cos(o.pitch), sp = sin(o.pitch), T = (well.set(world.well?.(o.x, o.y), o.z + o.h), well.deep) ? none : world.things?.(o.x, o.y, o.D) || none /* below the sidewalk nothing of the street is in the way */, { posts, boxes, hang } = T, ceil = world.top ?? 1e9, ground = o.z, wall = (ax, ay, bx, by) => { let f = min(well.clear(ax, ay, bx, by), world.clear(ax, ay, bx, by, o.z + o.h)); for (const b of boxes) if (b.top - ground > LOW && beside(b, ax, ay) > 0 && through(b, 0.05, ax, ay, bx, by, cut)) f = min(f, cut[0]); return f; };
      // the shoulder with the freer view: it changes over only when the other one has been clearly better for a moment. Nearer to the player where a wall is close
      const mx = px0 == null ? 0 : o.x - px0, my = px0 == null ? 0 : o.y - py0; if (px0 != null && dt > 0) { const ax = o.vx ?? (o.x - px0) / dt, ay = o.vy ?? (o.y - py0) / dt /* how fast he goes himself, not the train he stands in */, v = hypot(ax, ay); if (v < 12) { pace += (v - pace) * min(1, dt * 6); const k = min(1, dt * 12); gx += (ax - gx) * k; gy += (ay - gy) * k; } } px0 = o.x; py0 = o.y;
      if (yaw0 != null && dt > 0) { const e = Math.atan2(sin(o.yaw - yaw0), cos(o.yaw - yaw0)) / dt; spin += (clamp(e, -6, 6) - spin) * min(1, dt * 14); } yaw0 = o.yaw; // how fast the view turns: the lens at the end of the arm sweeps sideways with it
      const room = (h) => max(0, wall(o.x, o.y, o.x + s * h * 0.9, o.y - c * h * 0.9) * 0.9 - 0.24), rr = room(1), rl = room(-1), back = o.D * cp, load = (h, r) => {
        const x = o.x + s * h * SHOULDER, y = o.y - c * h * SHOULDER, lx = x - c * back, ly = y - s * back; let k = 1.4 * (1 - min(1, r / 0.6)) + 1.2 * (1 - wall(x, y, lx, ly));
        for (const b of boxes) if (!b.plate && b.top - ground > 0.9 && b.top - ground <= LOW) { k += 0.7 * max(0, 1 - beside(b, x - c * back * 0.5, y - s * back * 0.5) / 1.3) + 0.5 * max(0, 1 - beside(b, lx, ly) / 1.3); if (through(b, 0.2, x, y, lx, ly, cut)) k += 0.5; } return k; };
      const kr = load(1, rr), kl = load(-1, rl); if (!hand) { hand = kl + 0.2 < kr ? -1 : 1; side[0] = hand * min(0.5, hand > 0 ? rr : rl); side[1] = 0; held = 0; } held += dt; wish = pace < 3.2 && (hand > 0 ? kl + 0.35 < kr : kr + 0.2 < kl) ? wish + dt : 0; if (wish > 0.3 && held > 1.6) { hand = -hand; held = wish = 0; }
      const wx = (o.wx ?? gx) - gx, wy = (o.wy ?? gy) - gy, wl = hypot(wx, wy), go = gx * gx + gy * gy > 0.2 || (o.wx ?? 0) ** 2 + (o.wy ?? 0) ** 2 > 0.2, turned = (t) => (wl < 0.1 ? 0 : t < wl / 15 ? (7.5 * t * t) / wl : t - wl / 30); /* where he will be: he goes as he goes, and turns to where he wants to go with the force of his legs (player.js) */ let rr1 = rr, rl1 = rl; if (go) for (const t of AHEAD) { const T = turned(t), x = o.x + gx * t + wx * T, y = o.y + gy * t + wy * T, h = hand > 0 ? 1 : -1; if (wall(o.x, o.y, x, y) < 1) break; const r = max(0, wall(x, y, x + s * h * 0.9, y - c * h * 0.9) * 0.9 - 0.24) + max(0, t - 0.15) * 0.7; if (h > 0) rr1 = min(rr1, r); else rl1 = min(rl1, r); } /* a wall that will be beside him in a moment */
      let arm = clamp(hand * (d[0] < 1.5 ? 0.28 : well.arm), -rl1, rr1); if (abs(arm) > abs(side[0]) + 0.02 && arm * side[0] >= 0) for (const e of [0.06, 0.14]) { const q = side[0] + sign(arm) * min(e, abs(arm - side[0])), x = o.x + s * q, y = o.y - c * q, b = d[0] * cp + LENS, w = sign(arm) * 0.075 * b; if (wall(x, y, x - c * b + s * w, y - s * b - c * w) < 0.9 || wall(x, y, x - c * b, y - s * b) < 0.9) { arm = side[0] + sign(arm) * (e - 0.06) * 0.5; side[1] *= 0.6; break; } } /* not out over the shoulder to where a corner behind him is in the way */
      ease(side, arm, rr1 < rr || rl1 < rl ? 0.12 : held < 1.2 ? 0.45 : 0.22, dt); side[0] = clamp(side[0], -rl, rr); const X = o.x - o.lagX + s * side[0], Y = o.y - o.lagY - c * side[0];
      const Z = min(o.z + o.h + 0.16 * (1 - min(1, abs(side[0]) / SHOULDER)) + 0.2 * (1 - soft(0.5, 1.4, d[0])), ceil - 0.24);
      // walls: the feelers in the middle are the lens itself, the others only warn
      const L = o.D * cp + LENS; let wide = o.D * 1.25, goal = o.D; for (const [a, k] of FAN) { const C = cos(a), S = sin(a), bx = -(c * C - s * S), by = -(s * C + c * S), l = k === 1 ? L * 1.25 : L, f = max(0, (wall(X, Y, X + bx * l, Y + by * l) * l - LENS) / max(cp, 0.2)); if (k === 1) wide = min(wide, f); else goal = min(goal, o.D - (o.D - min(o.D, f)) * k); }
      let due = 9; if (abs(spin) > 0.5) for (const t of SOON) { const a = o.yaw + spin * t, C = cos(a), D = sin(a), f = max(0, (wall(X, Y, X - C * L, Y - D * L) * L - LENS) / max(cp, 0.2)), g = f + max(0, t - 0.12) * 4; if (g < d[0] - 0.02) due = min(due, 0.28); goal = min(goal, g); } // the view turns: the lens gives way before it gets to the wall, not in one frame when it is there
      if (go) for (const t of AHEAD) { const T = turned(t), x = X + gx * t + wx * T, y = Y + gy * t + wy * T; if (wall(X, Y, x, y) < 1) break; for (let k = 0; k < (abs(spin) > 0.5 ? 2 : 1); k++) { const a = o.yaw + spin * k * min(t, 0.35), f = max(0, (wall(x, y, x - cos(a) * L, y - sin(a) * L) * L - LENS) / max(cp, 0.2)), g = f + (k ? max(0, t - 0.12) * 4 : max(0, t - 0.3) * 6); if (g < d[0] - 0.02) due = min(due, t); goal = min(goal, g); } } // he comes past the end of a wall: the same
      const hard = min(o.D, wide), walls = min(goal, hard); if (hard < d[0]) due = 0; // hard: as far as it may stand; wide: as far as it may step back for a moment, to let a post pass
      for (const b of boxes) { const h = b.top - ground; if (b.plate || h > LOW || h < 0.9) continue; // a parked car behind: in front of it where there is room for the lens, otherwise close over its roof; for a runner things go by too fast for that
        if (abs(b.v || 0) > 1 || pace > 3.2) { goal = min(goal, o.D * (0.84 + 0.16 * soft(0, 1, beside(b, X - c * back, Y - s * back)))); continue; } if (!through(b, LENS + 0.12, X, Y, X - c * L, Y - s * L, cut)) continue; const f = (cut[0] * L) / max(cp, 0.2); goal = min(goal, f > 1.5 ? f : NEAR); }
      goal = min(goal, hard);
      let hurry = false; for (let k = 0; k < posts.length; k += 4) { // a post that sweeps right through the lens, with no room to slide: let it pass in front, or step in front of it
        const px = posts[k] - X, py = posts[k + 1] - Y, u = -(px * c + py * s), r = posts[k + 2], ahead = d[0] * cp - u; if (u < 0.9 || abs(ahead) > r + 0.45 || posts[k + 3] < Z) continue; const q = px * s - py * c - slip[0], gap = abs(q) - r - (q * spin > 0 ? min(1.3, abs(spin) * u * 0.21) : 0); if (gap > 0.5) continue; // what the sweep brings nearer counts early
        const back = (u + r + 0.36) / max(cp, 0.2), to = ahead > 0 && back < wide && (back < hard || !boxes.some((b) => b.top - ground > 0.9 && beside(b, X - c * back * cp, Y - s * back * cp) < 0.5)) ? back : (u - r - 0.32) / max(cp, 0.2); goal += (min(to, wide) - goal) * (1 - soft(0.1, 0.5, gap)); hurry = true;
      }
      free = goal > d[0] + 0.05 ? min(1, free + dt * (abs(spin) > 0.6 ? 0.2 : 1)) : 0; if (goal < d[0] || hurry || o.quick || free > (pace > 3.2 ? 0.4 : 0.5)) ease(d, goal, hurry ? (pace > 3.2 ? 0.14 : 0.2) : goal < d[0] && walls < d[0] ? clamp(due * 0.5, 0.1, 0.3) /* in time for the moment when the wall is there, and no faster */ : goal < d[0] ? 0.45 : o.quick ? 0.3 : pace > 3.2 ? 0.55 : 0.9 /* back again without haste: along parked cars it would go in and out all the time; at once when somebody asks for another distance */, dt); else d[1] = 0; if (d[0] > wide) { d[0] = wide; d[1] = 0; } d[0] = max(0.06, d[0]);
      const far = d[0] * cp, zc = Z - sp * d[0];
      // posts, trees, columns: aside, to where they are not in front of the lens
      let lo = -9, hi = 9; for (let k = 0; k < posts.length; k += 4) {
        const px = posts[k] - X, py = posts[k + 1] - Y, u = -(px * c + py * s), r = posts[k + 2], low = posts[k + 3] < min(zc, Z) + 0.1; if (u < 0.12 || u > far + 0.9 || (low && (pace > 3.2 || posts[k + 3] < ground + 0.35 + (zc - ground - 0.35) * min(1, u / far)))) continue; const v = px * s - py * c, ahead = far - u, w = low ? 0.9 * soft(0.4, 0.9, u) * soft(-0.3, 0.3, ahead) : (ahead > 0 ? 1 - soft(1.1, 2.4, ahead) : 1 - soft(0.1, 0.8, -ahead)) * soft(0.12, 0.4, u); if (w <= 0) continue; // low: a bin that would hide the legs
        const need = (r + 0.34) * w, q = far / max(u, 0.3), e = low ? side[0] : 0; if (v > (slip[0] * u) / max(far, 0.3) - e * (1 - u / max(far, 0.3))) hi = min(hi, (v - need + e) * q - e); else lo = max(lo, (v + need + e) * q - e); // e: for a bin the line runs to the player's feet, not over the shoulder
      }
      let aside = lo > hi ? clamp(slip[0], hi, lo) : clamp(0, lo, hi); aside = clamp(aside, -SLIDE, SLIDE); const bx = X - c * far, by = Y - s * far; if (abs(aside) > 0.02 || abs(slip[0]) > 0.02) {
        const reach = (g, e) => { const x = bx - c * e, y = by - s * e; return max(0, wall(x, y, x + s * g * 1.5, y - c * g * 1.5) * 1.5 - LENS); }, g = sign(slip[0] || aside), q = reach(g, 0), h = sign(aside); aside = h * min(abs(aside), h === g ? q : reach(h, 0), far + 0.6 < hard * cp ? reach(h, 0.6) : 9); ease(slip, aside, 0.2, dt); // room at the lens, and a little behind it, where it may go next
        if (abs(slip[0]) > q && sign(slip[0]) === g) { slip[0] = g * (abs(slip[0]) < q + LENS * 0.7 ? max(q, abs(slip[0]) - dt * 6) : q); slip[1] = 0; }
      } else { slip[0] = aside; slip[1] = 0; }
      const x = bx + s * slip[0], y = by - c * slip[0];
      // roofs below and things that hang above: over the one, under the other
      let base = (well.floor(x, y) ?? world.height(x, y, o.z)) + 0.26, over = -9; const lid = well.lid(X, Y, Z, x, y); if (lid > 1e8) over = well.over(X, Y, ground + AIM, x, y, world.soon?.(o.x, o.y)); let under = min(ceil - 0.18, lid); const aim = ground + AIM, soon = o.yaw + spin * 0.1, xs = x + (c - cos(soon)) * far, ys = y + (s - sin(soon)) * far; for (const b of boxes) {
        const t = b.top; if (t - ground > LOW) continue; const q = min(beside(b, x, y), beside(b, xs, ys)), /* also where the lens will be in a moment, when the view turns fast */ v = abs(b.v || 0), fast = v > 1 || pace > 3.2; if (q < 1.1 + v * 0.3) over = max(over, t + (b.plate ? 0.24 : fast ? OVER * min(1, (t - ground) / 1.4) : ROOF) - (fast ? 1.2 : 1.8) * max(0, q - v * 0.22)); if (beside(b, x, y) < 0.1) base = max(base, t + 0.17);
        if (!b.plate && through(b, 0.1, X, Y, x, y, cut) && cut[1] > 0.1) over = max(over, aim + (t + 0.1 - aim) / max(cut[0], 0.24));
      }
      for (const b of hang) { const q = beside(b, x, y); if (q < 0.9 && zc < b.hi + 0.3) under = min(under, b.lo - 0.2 + q * 1.1); if (through(b, 0.1, X, Y, x, y, cut) && zc < b.hi + 1) under = min(under, max(b.lo - 0.12, aim + 0.2 + (b.lo - 0.1 - aim - 0.2) / max(cut[1], 0.2))); }
      let to = max(base, over); to = to > zc ? min(to - zc, max(ceil < 1e8 ? 0.45 : RISE, base - zc)) : 0; to = min(to, under - zc); ease(up, to, to > up[0] ? 0.2 : lid < 1e8 ? 0.16 : 0.5, dt); let z = zc + up[0]; const most = dt * 14; if (z > lid + 0.06) z = zLast == null ? lid + 0.06 : max(lid + 0.06, min(z, zLast - most / 3)); if (z < base) z = zLast == null ? base : min(base, max(z, zLast + most)); if (z > ceil - 0.14) z = ceil - 0.14; up[0] = z - zc; zLast = z;
      // it goes on looking at the same place some metres ahead of the player; but where it steps aside (a tree, a sign) the view keeps the direction of the hand: only on a narrow screen it turns a part of the way (o.turn), so that he stays in the picture
      const A = 3, turn = (1 - (o.turn ?? 0)) * slip[0], tx = X + s * turn + c * cp * A - x, ty = Y - c * turn + s * cp * A - y, tz = Z + sp * A - z, tl = hypot(tx, ty, tz) || 1; glide(dt, wall, o, c, s, mx, my, x, y, z, boxes); R.x = q3[0]; R.y = q3[1]; R.z = q3[2]; R.dx = tx / tl; R.dy = ty / tl; R.dz = tz / tl; R.gap = hypot(R.x - o.x, R.y - o.y, R.z - o.z - o.h - 0.05); R.dist = d[0]; return R;
    },
  };
}

// ---------------------------------------------------------------- what stands on the street
const TOP = new Map([[4.88, 1.52], [4.63, 1.76], [4.95, 1.86], [5.18, 1.82], [5.89, 2], [5.94, 2.57], [7, 3.4], [12.4, 3.2], [4.08, 1.55], [4.86, 1.68], [4.44, 1.95], [5.3, 1.52]]); // a vehicle's roof by its length: src/walk/cars.js and the city bus
/** The cars on a raised road or in a tunnel as the lens has to know them: their roofs count from the height of that road. into: a list that is filled again each time. */
export function carsAt(cars, into) { let n = 0; for (const q of cars || []) { if (!(q.w > 0.8)) continue; const b = (into[n++] ||= { x: 0, y: 0, h: 0, l: 0, w: 0, top: 0, v: 0 }), v = q.v || 0, tall = (q.top ??= TOP.get(q.l) ?? 1.8) > LOW && v > 1 ? v : 0; b.x = q.x + cos(q.h) * tall * 0.22; b.y = q.y + sin(q.h) * tall * 0.22; b.h = q.h; b.l = q.l + tall * 0.45; b.w = q.w; b.top = (q.z || 0) + q.top; b.v = v; } into.length = n; return into; }
/** The same for the street, from the lists the walker bumps into. Walls and posts near the player are looked up again when he has moved or something has arrived. */
/** ups: the stairs up to the elevated, [x, y, heading, ...] of their lowest step (live/entrances.js): the lens does not stand between their sides. */
export function createSight({ streets, solids, icons, traffic, ups = [] }) {
  const out = { posts: [], boxes: [], hang: [] }, blocks = [], houses = [], models = [], decks = new WeakMap(), still = []; let W = new Float32Array(4096), n = 0, at = [1e9, 0], when = 0;
  const wall = (ax, ay, bx, by, x, y, r) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (hypot(ax + dx * t - x, ay + dy * t - y) > r) return; if (n + 4 > W.length) { const o = W; W = new Float32Array(o.length * 2); W.set(o); } W[n++] = ax; W[n++] = ay; W[n++] = bx; W[n++] = by; };
  const deck = (c) => { let l = decks.get(c); if (!l) { l = []; const S = c.sheds || []; for (let k = 0; k < S.length; k += 4) { const P = plan(S[k], S[k + 1], S[k + 2], S[k + 3], (x, y) => streets.kerb(x, y)); if (P) l.push({ x: S[k] + P.ux * P.L / 2 + P.nx * P.depth / 2, y: S[k + 1] + P.uy * P.L / 2 + P.ny * P.depth / 2, h: Math.atan2(P.uy, P.ux), l: P.L, w: P.depth + 0.7, lo: 2.66, hi: 4.2 }); } decks.set(c, l); } return l; }; // sidewalk sheds: the planks and what hangs under them
  function look(x, y, r) {
    at = [x, y]; when = performance.now(); n = 0; out.posts.length = out.hang.length = still.length = 0;
    for (const c of streets.around(x, y, r, blocks)) if (c) {
      const L = c.walls, m = c.high ?? c.tall, P = c.posts; for (let k = 0; k < m; k += 4) wall(L[k], L[k + 1], L[k + 2], L[k + 3], x, y, r);
      for (let k = 0, i = 0; k < P.length; k += 3, i++) { const R = P[k + 2], top = c.tops[i] ?? 4; if (hypot(P[k] - x, P[k + 1] - y) > r) continue; if (R > 0.75 || top < LOW) still.push({ x: P[k], y: P[k + 1], h: 0, l: R * 2, w: R * 2, top, v: 0 }); else out.posts.push(P[k], P[k + 1], R, top); }
      for (const q of deck(c)) if (beside(q, x, y) < r) out.hang.push(q);
    }
    if (solids) { for (const c of solids.around(x, y, r, houses)) { const B = c.walls; for (let k = 0; k < B.length; k += 5) { const h = B[k + 3] / 2, tx = cos(B[k + 2]), ty = sin(B[k + 2]), u = c.x + B[k] + ty * 0.15, v = c.y + B[k + 1] - tx * 0.15; wall(u - tx * h, v - ty * h, u + tx * h, v + ty * h, x, y, r); } } for (const b of solids.near(x, y)) still.push({ ...b, top: 1.5, v: 0 }); const g = hills.on ? hills.land(x, y) : 0; for (const b of solids.blocks?.(x, y, r) || []) { const lo = b.lo - g, hi = b.hi - g; if (b.post) out.posts.push(b.x, b.y, b.l / 2, hi); else if (lo > 2) { if (lo < 9) out.hang.push({ x: b.x, y: b.y, h: b.h, l: b.l, w: b.w, lo, hi }); } else if (hi > 0.3) still.push({ x: b.x, y: b.y, h: b.h, l: b.l, w: b.w, top: hi, v: 0 }); } /* the platforms, blocks and columns before the famous houses: city/holds.js */ }
    if (hills.on && hills.joined) { const g = hills.land(x, y), S = CELL * CELLS, no = (v, k) => Math.floor((v + OFFSET[k]) / S); for (let i = no(x - r, 0); i <= no(x + r, 0); i++) for (let j = no(y - r, 1); j <= no(y + r, 1); j++) for (const W of wallsOf(i, j) || []) for (const q of W) { const u = (q.ax + q.bx) / 2, v = (q.ay + q.by) / 2, top = max(q.za, q.zb) - g; if (top > 0.3 && hypot(u - x, v - y) < r + q.l / 2) still.push({ x: u, y: v, h: Math.atan2(q.by - q.ay, q.bx - q.ax), l: q.l + 0.1, w: 0.52, top, v: 0 }); } } /* the retaining walls of the hills: from below they are walls, from above a parapet to look over */
    for (const u of ups) { const X = u[0] + cos(u[2]) * 5.6, Y = u[1] + sin(u[2]) * 5.6; if (hypot(X - x, Y - y) < r + 6) still.push({ x: X, y: Y, h: u[2], l: 11.2, w: 2.3, top: 8, v: 0 }); }
    if (icons) for (const m of icons.around(x, y, r, models)) { const { seg, grid } = m.view; for (let i = Math.floor((x - r) / 6); i <= Math.floor((x + r) / 6); i++) for (let j = Math.floor((y - r) / 6); j <= Math.floor((y + r) / 6); j++) for (const k of grid.get(`${i},${j}`) || []) wall(seg[k], seg[k + 1], seg[k + 2], seg[k + 3], x, y, r); }
    blocks.length = houses.length = models.length = 0;
  }
  return {
    clear(ax, ay, bx, by) { let f = 1; const ux = bx - ax, uy = by - ay; for (let k = 0; k < n; k += 4) f = min(f, cross(ax, ay, ux, uy, W[k], W[k + 1], W[k + 2], W[k + 3])); return f; },
    things(x, y, D = 4) {
      if (hypot(x - at[0], y - at[1]) > 1.5 || performance.now() - when > 700) look(x, y, min(CS / 2, D * 1.1 + 3.5)); const B = out.boxes; B.length = 0; for (const b of still) B.push(b);
      for (const q of traffic()) if (q.w > 0.8) { q.top ??= TOP.get(q.l) ?? 1.8; const v = q.v || 0; if (q.top > LOW && v > 1) B.push({ x: q.x + cos(q.h) * v * 0.22, y: q.y + sin(q.h) * v * 0.22, h: q.h, l: q.l + v * 0.45, w: q.w, top: q.top, v }); else B.push(q); } return out; // a bus that comes along counts a little before it is there
    },
    get walls() { return n / 4; },
  };
}
