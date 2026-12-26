// The street as loose things feel it: true heights (with the hills, when they are on), kerbs with an edge, walls and posts. Asked some hundred times a step, so whatever is near is kept in squares of two metres and nothing here leaves rubbish behind.
import { hills } from '../../height.js';
const { abs, floor, max, min, sqrt, sin, cos } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c), KERB = 0.15, SIZE = 2, REACH = 3, KEEP = 96;
/** streets: walk/streets.js; solids, icons: functions that give the new houses and the famous buildings, once they are there; wind: gfx/wind.js; floor(x, y): the stairs of the subway or null; climb(): the step streets of the hills (climb/index.js) */
export function createGround({ streets, solids = () => null, icons = () => null, wind = null, stairs = null, surface = null, climb = () => null }) {
  const g = [0, 0], s = [0, 0], q = [0, 0], cells = new Map(), spare = [], around = [], near = []; let time = 0, age = 0, last = null, H = streets.H;
  /** Metres from the kerb, positive on the sidewalk, the way up in g; the block of the last question is kept. */
  function kerb(x, y) {
    let c = last; if (!c || x < c.ox || y < c.oy || x >= c.ox + c.gn * H || y >= c.oy + c.gn * H || !c.of.floor) { const o = streets.get(x, y); if (!o) { last = null; return 3; } H = streets.H; c = last = o.mark ||= { of: o, ox: o.ox, oy: o.oy, gn: Math.round(sqrt(o.sdf.length)) - 1, sdf: o.sdf, ramps: o.ramps?.length > 0, brim: !!o.brim }; }
    const n = c.gn, n1 = n + 1, u = max(0, min(n - 0.001, (x - c.ox) / H)), v = max(0, min(n - 0.001, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, S = c.sdf, o = j * n1 + i, a = S[o] / 10, b = S[o + 1] / 10, d = S[o + n1] / 10, e = S[o + n1 + 1] / 10; g[0] = ((b - a) * (1 - k) + (e - d) * k) / H; g[1] = ((d - a) * (1 - f) + (e - b) * f) / H; return (a * (1 - f) + b * f) * (1 - k) + (d * (1 - f) + e * f) * k;
  }
  const lines = (k) => cells.get(k);
  function gather(x, y) {
    const i = floor(x / SIZE), j = floor(y / SIZE), key = i * 131071 + j; let c = lines(key); if (c && c.age === age && time - c.t < 0.7) return c;
    if (!c) { if (cells.size >= KEEP) { const [k0, c0] = cells.entries().next().value; cells.delete(k0); spare.push(c0); } c = spare.pop() || { walls: { n: 0, a: [], t: [] }, posts: { n: 0, a: [] }, icon: false, t: 0, age: 0 }; cells.set(key, c); } c.t = time; c.age = age; const X = (i + 0.5) * SIZE, Y = (j + 0.5) * SIZE, R = REACH + SIZE * 0.71, W = c.walls, P = c.posts; W.n = P.n = 0;
    const wall = (ax, ay, bx, by, top = 1e6) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = max(0, min(1, ((X - ax) * dx + (Y - ay) * dy) / l)); if (hypot(ax + dx * t - X, ay + dy * t - Y) > R) return; const o = W.n++ * 4; W.a[o] = ax; W.a[o + 1] = ay; W.a[o + 2] = bx; W.a[o + 3] = by; W.t[o / 4] = top < 9 ? top + (hills.on ? hills.h(ax + dx * t, ay + dy * t) : 0) : 1e6; };
    for (const b of streets.around(X, Y, R, around)) { if (!b) continue; const L = b.walls, low = b.lows, n0 = low ? L.length - low.length * 4 : 1e9; for (let k = 0; k < L.length; k += 4) { const ax = L[k], bx = L[k + 2], ay = L[k + 1], by = L[k + 3]; if (min(ax, bx) - R > X || max(ax, bx) + R < X || min(ay, by) - R > Y || max(ay, by) + R < Y) continue; wall(ax, ay, bx, by, k >= n0 ? low[(k - n0) / 4] : 1e6); } const Q = b.posts, T = b.tops || [], F = b.free; for (let k = 0; k < Q.length; k += 3) { const dx = Q[k] - X, dy = Q[k + 1] - Y; if (dx > R || dx < -R || dy > R || dy < -R || !(Q[k + 2] > 0) || F?.has(k)) continue; const o = P.n++ * 4; P.a[o] = Q[k]; P.a[o + 1] = Q[k + 1]; P.a[o + 2] = Q[k + 2] * 0.85; P.a[o + 3] = (T[k / 3] || 4) + (hills.on ? hills.h(Q[k], Q[k + 1]) : 0); } }
    const S = solids(); if (S) { near.length = 0; for (const b of S.around?.(X, Y, R, near) || []) { const L = b.walls; for (let k = 0; k < L.length; k += 5) { const h = L[k + 3] / 2, x0 = b.x + L[k], y0 = b.y + L[k + 1]; if (abs(x0 - X) > h + R || abs(y0 - Y) > h + R) continue; const tx = cos(L[k + 2]), ty = sin(L[k + 2]), px = x0 + ty * 0.15, py = y0 - tx * 0.15; wall(px - tx * h, py - ty * h, px + tx * h, py + ty * h); } }
      for (const b of S.near?.(X, Y) || []) { const cs = cos(b.h), sn = sin(b.h), l = b.l / 2, w = b.w / 2, p = (u, v) => [b.x + u * cs - v * sn, b.y + u * sn + v * cs], A = p(-l, -w), B = p(l, -w), C = p(l, w), D = p(-l, w); wall(...A, ...B); wall(...B, ...C); wall(...C, ...D); wall(...D, ...A); } }
    const I = icons(); c.icon = false; if (I?.collide) { s[0] = X; s[1] = Y; c.icon = I.collide(s, REACH) || false; } c.own = W.n; return c;
  }
  const api = {
    /** Once a frame. */ tick(dt) { time += dt; surface?.tick(dt); }, /** Something was taken away or put up. */ changed() { age++; }, kerb,
    /** Height of the water, NaN on land. */ water(x, y) { return surface ? surface.height(x, y) : NaN; },
    /** For the solver (world.js): see step(env) there. */
    ground(x, y, z, o) {
      const up = hills.on ? hills.h(x, y) : 0; if (hills.on) { hills.grade(x, y, q); const l = 1 / hypot(q[0], q[1], 1); o[0] = -q[0] * l; o[1] = -q[1] * l; o[2] = l; } else { o[0] = o[1] = 0; o[2] = 1; } o[3] = 9;
      if (hills.on) { const C = climb(), t = C?.loose?.(x, y, o); if (t === t && t !== undefined && t > up - 0.05) return t; /* a step street */ if (hills.edge(x, y, o, 3, 0.75)) { const k = kerb(x, y), h = k > 0 ? stairs?.(x, y) ?? KERB : 0; o[6] += hills.true(x, y) + h; return up + h; } o[3] = 9; const e = C?.height?.(x, y, 1e9) ?? null; if (e !== null) return e + up; /* rock, and whatever else one can stand on there */ } /* the step of a retaining wall: a face like that of a kerb, only higher */
      const d = kerb(x, y); if (last?.brim) { const w = streets.dry(x, y, q); if (w < 0.75 && last.brim) { const l = hypot(q[0], q[1]) || 1; o[3] = -w; o[4] = -q[0] / l; o[5] = -q[1] / l; o[6] = KERB + up; return w > 0 ? streets.height(x, y) + up : up - 7; } } /* the quay: a face down to the bottom of the water */ if (d > 0.75 && !last?.ramps) { return (stairs?.(x, y) ?? KERB) + up; } if (d > 1.75) return (stairs?.(x, y) ?? KERB) + up; if (d < -0.75) return up; const l = hypot(g[0], g[1]), nx = l > 0.2 ? g[0] / l : 0, ny = l > 0.2 ? g[1] / l : 0;
      if (last?.ramps) { const h = streets.height(x, y), flat = d > 0.1 ? KERB : d < -0.1 ? 0 : KERB * (d + 0.1) * 5; if (abs(h - flat) > 1e-4) return h + up; if (abs(d) < 0.75 && streets.height(x + nx * (0.14 - d), y + ny * (0.14 - d)) < KERB - 0.012) return h + up; } // on a ramp, or before one: no edge here
      if (l <= 0.2 || abs(d) >= 0.75) return (d > 0 ? KERB : 0) + up; o[3] = -d; o[4] = -nx; o[5] = -ny; o[6] = KERB + up; return (d > 0 ? KERB : 0) + up;
    },
    walls(x, y, r) { const c = gather(x, y), W = c.walls; W.n = c.own; if (c.icon) { s[0] = x; s[1] = y; const R = r + 0.4; if (icons().collide(s, R)) { const dx = s[0] - x, dy = s[1] - y, l = hypot(dx, dy); if (l > 1e-4 && l < R) { const nx = dx / l, ny = dy / l, px = x - nx * (R - l), py = y - ny * (R - l), o = W.n++ * 4; W.t[o / 4] = 1e6; W.a[o] = px - ny * 1.5; W.a[o + 1] = py + nx * 1.5; W.a[o + 2] = px + ny * 1.5; W.a[o + 3] = py - nx * 1.5; } } } return W; },
    posts(x, y) { return gather(x, y).posts; },
    wind(x, y, o) { if (wind) { wind.at(x, y, o); o[0] *= 0.55; o[1] *= 0.55; } else o[0] = o[1] = 0; }, // near the ground it blows about half as hard as where it is measured
    get cells() { return cells.size; }, /** The way up of the last kerb(). */ way(o) { o[0] = g[0]; o[1] = g[1]; return o; },
  }; return api;
}
