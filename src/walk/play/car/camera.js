// The camera behind a car: it hangs on a soft rope, so it swings out in a bend, falls back when the car leaps forward and comes close on the brakes; it looks into the turn, and it is never inside a wall.
// Pure numbers: give it the car and the world, take the place and the direction of the lens.
const { min, max, abs, hypot, cos, sin, exp, atan2, sign, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), TAU = PI * 2, wrap = (a) => ((((a + PI) % TAU) + TAU) % TAU) - PI, damp = (r, dt) => 1 - exp(-r * dt), mix = (a, b, k) => a + (b - a) * k;
/** Towards a goal without a jolt: k[a] is where it is, k[b] how fast it goes; tau: about the seconds it takes. */
const glide = (k, a, b, to, tau, dt) => { const w = 2 / tau, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), c = k[a] - to, t = ((k[b] || 0) + w * c) * dt; k[b] = ((k[b] || 0) - w * t) * e; k[a] = to + (c + t) * e; };
const LENS = 0.3, NONE = { posts: [], boxes: [], hang: [] };
/** Where the line a -> b enters a turned box grown by e: 0..1, or 1 when it does not. */
export function into(b, e, ax, ay, bx, by) {
  const c = cos(b.h), s = sin(b.h), X = ax - b.x, Y = ay - b.y, u = X * c + Y * s, v = Y * c - X * s, dx = bx - ax, dy = by - ay, p = dx * c + dy * s, q = dy * c - dx * s; let t0 = 0, t1 = 1; for (let k = 0; k < 2; k++) { const a = k ? v : u, d = k ? q : p, h = (k ? b.w : b.l) / 2 + e; if (abs(d) < 1e-9) { if (abs(a) >= h) return 1; continue; } const m = (-h - a) / d, n = (h - a) / d; t0 = max(t0, min(m, n)); t1 = min(t1, max(m, n)); if (t0 >= t1) return 1; } return t0;
}
export function createChase() {
  const R = { x: 0, y: 0, z: 3, tx: 1, ty: 0, tz: 1, fov: 60, yaw: 0, gap: 9 }, k = { yaw: 0, D: 6, lift: 0, ox: 0, oy: 0, idle: 9, fov: 60, swing: 0, lead: 0, pull: 0, z: 0, jolt: 0, jx: 0, jy: 0, back: 0, new: true, blend: 0, bx: 0, by: 0, bz: 0, btx: 0, bty: 0, btz: 0, near: 0 };
  return {
    R, k,
    /** from: { x, y, z, tx, ty, tz } the camera of the moment, so that getting in is one movement and not a cut. */
    reset(car, from = null) { k.yaw = car ? car.h : 0; k.ox = k.oy = k.swing = k.lead = k.pull = k.jolt = k.lift = 0; k.leadV = k.pullV = k.swingV = 0; k.new = true; k.idle = 9; k.near = 0; if (from) { k.blend = 1; k.bx = from.x; k.by = from.y; k.bz = from.z; k.btx = from.tx; k.bty = from.ty; k.btz = from.tz; } else k.blend = 0; },
    /** A knock: speed in m/s, and where it came from. */
    jolt(v, nx = 0, ny = 0) { k.jolt = max(k.jolt, min(1, v / 13)); k.jx = nx * min(1, v / 12); k.jy = ny * min(1, v / 12); },
    /** c: the car { x, y, z, h, v, len, high, b }, i: { dx, dy: the look, back: look behind, zoom }, o: { aspect, near: closer on small screens } */
    update(dt, c, world, i, o = {}) {
      const b = c.b || {}, vx = b.vx ?? cos(c.h) * c.v, vy = b.vy ?? sin(c.h) * c.v, sp = hypot(vx, vy), long = c.len || 4.8, high = c.high || 1.5, calm = o.calm;
      // ---- the look of the player on top of it: it goes home by itself once he lets go and the car moves
      k.ox = wrap(k.ox - (i.dx || 0)); k.oy = clamp(k.oy - (i.dy || 0), -0.5, 0.95); if (i.dx || i.dy) k.idle = 0; else k.idle += dt; if (k.idle > 1.1 && sp > 1.5) { const h = damp(clamp((k.idle - 1.1) * 2.2, 0, 3.2), dt); k.ox -= k.ox * h; k.oy -= k.oy * h; } if (i.zoom) k.near = clamp(k.near + (i.zoom > 0 ? 0.8 : -0.8), -1.6, 4);
      // ---- behind the car, or rather behind the way it goes when it slides
      const way = sp > 4 && c.v > 0 ? wrap(atan2(vy, vx) - c.h) : 0, goal = c.h + clamp(way, -0.9, 0.9) * 0.62, e = wrap(goal - k.yaw); k.yaw = wrap(k.yaw + e * damp(k.new ? 1e3 : 2.7 + min(3.6, sp * 0.16) + 3.4 * max(0, abs(e) - 0.7), dt));
      const lead = clamp((b.yr || 0) * 0.19 + (c.steer || 0) * min(1, sp / 9) * 0.16, -0.26, 0.26); glide(k, 'lead', 'leadV', lead, 0.48, dt); const pull = clamp((b.ax || 0) * 0.062, -0.75, 0.6); glide(k, 'pull', 'pullV', pull, 0.55, dt);
      const behind = i.back ? PI : 0, yaw = k.yaw + k.ox + behind, wide = (o.aspect || 1.7) < 0.9 ? 1.28 : 1, D = (long * 0.5 + 3.35 + (high - 1.45) * 1.5 + min(0.7, sp * 0.02) + k.near) * wide + k.pull * (behind ? -1 : 1), H = high + 0.56 + min(0.14, sp * 0.005) + (wide > 1 ? 0.35 : 0) /* low: the road runs away under the light instead of lying there like a map */, lookH = high * 0.5 + 0.5, tilt = k.oy, z0 = (c.z || 0) + 0; k.z = k.new ? z0 : k.z + (z0 - k.z) * damp(9, dt);
      const c1 = cos(yaw), s1 = sin(yaw), px = c.x, py = c.y, flat = D * cos(tilt * 0.8), T = world?.things?.(px, py, 11) || NONE; let f = 1; const tx = px - c1 * flat, ty = py - s1 * flat;
      // ---- walls: the rope gets shorter at once, and longer again slowly. Feelers to both sides notice a corner before it is there
      const probe = (a, w) => { const q = yaw + a, X = px - cos(q) * (flat + LENS), Y = py - sin(q) * (flat + LENS), g = world?.clear ? world.clear(px, py, X, Y, k.z + H) : 1; let h = g; for (const B of T.boxes) if (!B.plate && B.top > k.z + H + 0.9) h = min(h, into(B, 0.1, px, py, X, Y)); return 1 - (1 - max(0, h - LENS / (flat + LENS))) * w; };
      f = min(probe(0, 1), probe(0.05, 1), probe(-0.05, 1)); const soft = min(f, probe(0.2, 0.5), probe(-0.2, 0.5)), want = max(0.24, soft) * flat; if (k.new) k.D = want; k.D += (want - k.D) * damp(want < k.D ? 16 : 1.9, dt); k.D = min(k.D, max(0.2, f) * flat); const d = k.D, x = px - c1 * d, y = py - s1 * d;
      // ---- over what is lower: parked vans, a bus behind; the shorter the rope the higher the lens
      let lift = (1 - clamp(d / flat, 0, 1)) * 1.15; for (const B of T.boxes) { if (B.plate || B.top < k.z + H - 0.55 || B.top > k.z + H + 0.9) continue; if (into(B, 0.35, px, py, x, y) < 1) lift = max(lift, B.top + 0.45 - k.z - H); } k.lift += (lift - k.lift) * damp(lift > k.lift ? 7 : 2, dt); let z = k.z + H + k.lift - sin(tilt) * D * 0.9;
      const ground = world?.height ? world.height(x, y, k.z) : 0; z = max(z, ground + 0.42); if (world?.over) { const top = min(world.over(x, y, k.z + 0.5), world.over(px, py, k.z + 0.5)) - 0.42; /* under a bridge or in a tunnel it stays below the ceiling */ k.top = k.new || top > 1e8 ? top : (k.top ?? 1e9) > 1e8 ? min(top, max(z, top)) : k.top + (top - k.top) * damp(8, dt); z = max(ground + 0.42, min(z, k.top)); } for (const B of T.hang) if (B.lo > k.z + high && B.lo < z + 0.4 && into(B, 0.3, px, py, x, y) < 1) z = max(ground + 0.42, min(z, B.lo - 0.35));
      // ---- it looks ahead of the car, and into the bend
      const la = yaw + (behind ? 0 : k.lead * (1 - min(1, abs(k.ox) * 2))), ahead = 5.5 + min(6, sp * 0.22); let ax = px + cos(la) * ahead, ay = py + sin(la) * ahead, az = k.z + lookH + (tilt > 0 ? tilt * 6 : tilt * 2);
      // ---- shake: a knock throws it, fast driving and a lawn make it tremble
      k.jolt = max(0, k.jolt - dt * 2.4); const rough = (b.ground === 'grass' ? 0.5 : b.ground === 'walk' ? 0.12 : 0) * min(1, sp / 9) + max(0, sp - 30) * 0.014 + (b.hop || 0) * 0.8, J = calm ? 0 : (k.jolt * k.jolt * 0.34 + rough * 0.016) * min(1, (o.much ?? 1) * 1.2), t = (k.t = ((k.t || 0) + dt) % 1000); R.x = x + (k.jx * k.jolt * k.jolt * 0.5 + sin(t * 63) * J * -s1); R.y = y + (k.jy * k.jolt * k.jolt * 0.5 + sin(t * 63) * J * c1); R.z = z + sin(t * 51 + 1) * J; ax += sin(t * 57) * J * 2; az += sin(t * 71) * J * 1.6;
      const fov = (wide > 1 ? 68 : 56) + 10 * clamp((sp - 5) / 38, 0, 1) /* the car keeps its size, what rushes by makes the speed */ + (k.pull > 0 ? k.pull * 3 : 0); k.fov = k.new ? fov : k.fov + (fov - k.fov) * damp(2.4, dt); R.fov = k.fov; R.tx = ax; R.ty = ay; R.tz = az;
      if (k.blend > 0) { k.blend = max(0, k.blend - dt / 0.85); const q = k.blend * k.blend * (3 - 2 * k.blend); R.x = mix(R.x, k.bx, q); R.y = mix(R.y, k.by, q); R.z = mix(R.z, k.bz, q); R.tx = mix(R.tx, k.btx, q); R.ty = mix(R.ty, k.bty, q); R.tz = mix(R.tz, k.btz, q); }
      R.yaw = atan2(R.ty - R.y, R.tx - R.x); R.gap = hypot(R.x - px, R.y - py); k.new = false; return R;
    },
    /** From the seat: the head gives way in bends and on the brakes, and turns a little where the car will go. e: the eye in the frame of the car [x, y, z]. */
    seat(dt, c, e, i, o = {}) {
      const b = c.b || {}, sp = abs(c.v); k.ox = wrap(k.ox - (i.dx || 0)); k.ox = clamp(k.ox, -2.6, 2.6); k.oy = clamp(k.oy - (i.dy || 0), -0.75, 0.6); if (i.dx || i.dy) k.idle = 0; else k.idle += dt; if (k.idle > 1.4 && sp > 2) { const h = damp(clamp((k.idle - 1.4) * 2, 0, 3), dt); k.ox -= k.ox * h; k.oy -= k.oy * h; }
      const lead = clamp((b.yr || 0) * 0.15 + (c.steer || 0) * 0.1 * min(1, sp / 6), -0.19, 0.19); /* only a glance into the bend: a head that turns with the wheel makes every tap look like a swerve */ glide(k, 'lead', 'leadV', lead, 0.6, dt); glide(k, 'pull', 'pullV', clamp((b.ax || 0) * 0.009, -0.09, 0.06), 0.4, dt); glide(k, 'swing', 'swingV', clamp((b.ay || 0) * 0.008, -0.07, 0.07), 0.45, dt); k.jolt = max(0, k.jolt - dt * 2.4);
      const a = c.h + (i.back ? PI * 0.86 : k.ox + k.lead * (1 - min(1, abs(k.ox) * 2))), pit = (i.back ? -0.05 : k.oy - 0.045) - (c.dip || 0) * 0.7 - (b.nose || 0), cs = cos(c.h), sn = sin(c.h), t = (k.t = ((k.t || 0) + dt) % 1000), J = o.calm ? 0 : (o.much ?? 1) * k.jolt * k.jolt * 0.1 + (b.hop || 0) * 0.012 + (b.ground === 'grass' ? 0.008 * min(1, sp / 8) : 0) + min(1, sp / 30) * 0.0011, lean = c.lean || 0, X = e[0] - k.pull * 0.9 + (i.back ? 0.12 : 0), Y = e[1] - k.swing * 0.9 + lean * 0.4 * -e[2], Z = e[2] + (c.z || 0) + e[1] * lean - e[0] * (c.dip || 0) + sin(t * 47) * J - (b.nose || 0) * e[0] + (b.tilt || 0) * e[1];
      R.x = c.x + X * cs - Y * sn; R.y = c.y + X * sn + Y * cs; R.z = Z; const cp = cos(pit); R.tx = R.x + cos(a) * cp * 5; R.ty = R.y + sin(a) * cp * 5; R.tz = R.z + sin(pit) * 5 + sin(t * 61) * J * 2; const fov = ((o.aspect || 1.7) < 0.9 ? 80 : 68) + 9 * clamp((sp - 6) / 34, 0, 1); k.fov += (fov - k.fov) * damp(k.new ? 1e3 : 3, dt); R.fov = k.fov; R.roll = -lean * 0.6 - k.swing * 0.12; k.yaw = c.h; k.D = 1; R.yaw = a; R.gap = 0; k.new = false;
      if (k.blend > 0) { k.blend = max(0, k.blend - dt / 0.6); const q = k.blend * k.blend * (3 - 2 * k.blend); R.x = mix(R.x, k.bx, q); R.y = mix(R.y, k.by, q); R.z = mix(R.z, k.bz, q); R.tx = mix(R.tx, k.btx, q); R.ty = mix(R.ty, k.bty, q); R.tz = mix(R.tz, k.btz, q); } return R;
    },
  };
}
