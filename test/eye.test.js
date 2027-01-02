// The camera behind the player: a walk along a made-up street full of the things that used to get in front of it.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
const { createEye } = await import('../src/walk/eye.js'), { cross } = await import('../src/walk/icons/slice.js');
const DT = 1 / 60, { hypot, cos, sin, abs, max, min, sign, PI } = Math;
/** A street along x: house fronts at y = 4 and y = -14, a passage at x = 20..21.6, parked cars at the kerb (y = 0), posts and trees between. */
function town() {
  const walls = [[-30, 4, 20, 4], [20, 4, 20, 9], [20, 9, 21.6, 9], [21.6, 9, 21.6, 4], [21.6, 4, 70, 4], [-30, -14, 70, -14]], posts = [], boxes = [], hang = [{ x: 45, y: 2, h: 0, l: 10, w: 4.6, lo: 2.66, hi: 4.2 }];
  for (let k = 0; k < 12; k++) { boxes.push({ x: -20 + k * 5.6, y: -0.9, h: k % 3 ? 0 : 0.03, l: 4.8, w: 1.85, top: k === 7 ? 2.57 : [1.52, 1.76, 1.86][k % 3] }); posts.push(-17.2 + k * 5.6, 0.7, k % 2 ? 0.2 : 0.3, 4); } for (let x = 40; x <= 50; x += 2.5) posts.push(x, 0.5, 0.07, 4);
  const bus = { x: -80, y: -5, h: 0, l: 12.4, w: 2.6, top: 3.2, v: 11 }, cab = { x: 60, y: -5.4, h: PI, l: 4.7, w: 1.87, top: 1.9, v: 13 }, now = { posts, hang, boxes: [] };
  return { walls, posts, boxes, hang, bus, cab, world: { height: (x, y) => (y > 0.1 ? 0.15 : 0), clear: (ax, ay, bx, by) => { let f = 1; for (const w of walls) f = min(f, cross(ax, ay, bx - ax, by - ay, ...w)); return f; }, things: () => { now.boxes = [...boxes, { ...bus, x: bus.x + 2.4, l: bus.l + 5 }, cab]; return now; } }, step(dt) { bus.x += bus.v * dt; cab.x -= cab.v * dt; if (bus.x > 90) bus.x = -80; if (cab.x < -60) cab.x = 80; } };
}
const inBox = (b, x, y, e = 0) => { const c = cos(b.h), s = sin(b.h), X = x - b.x, Y = y - b.y; return abs(X * c + Y * s) < b.l / 2 + e && abs(Y * c - X * s) < b.w / 2 + e; };
/** Runs the camera along a path: pose(t) -> [x, y, yaw, pitch]. */
function film(pose, T, seconds, look = () => {}) {
  const E = createEye(), r = { step: 0, forced: 0, inWall: 0, inCar: 0, post: 9, touch: 0, dist: [], frames: 0, worst: null }; let last = null;
  for (let t = 0; t < seconds; t += DT) {
    T.step(DT); const [x, y, yaw, pitch] = pose(t), z = T.world.height(x, y), e = E.update(DT, T.world, { x, y, z, h: 1.55, lagX: 0, lagY: 0, yaw, pitch, D: +(process.env.D || 4.15) }); r.frames++; r.dist.push(e.dist);
    const d = last ? hypot(e.x - last[0], e.y - last[1], e.z - last[2]) : 0, hard = T.world.clear(x, y, e.x - (e.x - x) * 0, e.y) < 1 || e.dist < (last?.[3] ?? 9) - 0.2; if (d > 0.35 && !hard) { if (d > r.step) r.worst = [t, x, y, yaw, d]; r.step = max(r.step, d); } if (d > 0.35 && hard) r.forced++; last = [e.x, e.y, e.z, e.dist];
    if (T.world.clear(x, y, e.x, e.y) < 1) r.inWall++; for (const b of [...T.boxes, T.bus, T.cab]) if (e.z < b.top + 0.05 && inBox(b, e.x, e.y)) r.inCar++; let near = 9; for (let k = 0; k < T.posts.length; k += 4) near = min(near, hypot(T.posts[k] - e.x, T.posts[k + 1] - e.y) - T.posts[k + 2]); r.post = min(r.post, near); if (near < 0.05) r.touch++; look(e, t, x, y);
  } return r;
}
test('walking along parked cars, posts and trees: no jumps, never inside anything', () => {
  for (const [name, y, off] of [['looking ahead', 1.6, 0], ['looking at the houses', 1.4, PI / 2], ['aslant', 1.8, 0.9], ['aslant the other way', 1.8, -0.7], ['at the road', 1.2, -PI / 2]]) for (const v of [1.75, 5.4]) {
    const T = town(), r = film((t) => [-25 + ((v * t) % 80), y, off, -0.1], T, 78 / v); if (process.env.SHOW) console.log(name, v, 'step', r.step.toFixed(3), 'forced', r.forced, 'wall', r.inWall, 'car', r.inCar, 'post', r.post.toFixed(2), 'touch', r.touch, 'dist', min(...r.dist).toFixed(2), (r.dist.reduce((a, b) => a + b) / r.frames).toFixed(2), r.worst?.map((q) => +q.toFixed(2)));
    assert.equal(r.inWall, 0, `${name} ${v}: lens behind a wall`); assert.equal(r.inCar, 0, `${name} ${v}: lens in a car`); assert.ok(r.step === 0, `${name} ${v}: a jump of ${r.step.toFixed(2)} m`); assert.ok(r.forced <= 2, `${name} ${v}: ${r.forced} jumps at walls`); assert.ok(v < 2 ? r.post > 0.1 : r.touch < 4, `${name} ${v}: ${r.post.toFixed(2)} m from a post`); // running past one: a picture or two at most
  }
});
test('turning round on the spot between a car and a house', () => {
  for (const [x, y] of [[-8, 1.2], [3, 2.4], [20.8, 6.5], [45, 1.5], [19.2, 1.1]]) for (const w of [1.2, 4]) { const T = town(), r = film((t) => [x, y, t * w, -0.1 - 0.15 * sin(t)], T, 14); if (process.env.SHOW) console.log('turn', x, y, w, 'step', r.step.toFixed(3), 'forced', r.forced, 'wall', r.inWall, 'car', r.inCar, 'post', r.post.toFixed(2), 'touch', r.touch, 'dist', min(...r.dist).toFixed(2), r.worst?.map((q) => +q.toFixed(2)));
    assert.equal(r.inWall, 0, `${x} ${y}: lens behind a wall`); assert.equal(r.inCar, 0, `${x} ${y}: lens in a car`); assert.ok(r.step === 0, `${x} ${y} ${w}: a jump of ${r.step.toFixed(2)} m`); assert.ok(w < 2 ? r.post > 0.05 : r.touch < r.frames * 0.04, `${x} ${y} ${w}: ${r.post.toFixed(2)} m from a post, ${r.touch} pictures`); }
});
test('with the back to a parked car the lens stays close and looks just over its roof', () => {
  const T = town(); let e; film(() => [-20 + 5.6, 1.1, PI / 2, -0.1], T, 3, (q) => (e = { ...q })); assert.ok(e.z > 1.76 + 0.2 && e.z < 1.76 + 0.75, `lens ${e.z.toFixed(2)} m high`); assert.ok(e.dist > 1.7 && e.dist < 2.4, `not into the back and not behind the whole roof: ${e.dist.toFixed(2)}`);
  const near = -0.9 + 0.925, f = (near - 1.1) / (e.y - 1.1), z = 1.5 + (e.z - 1.5) * f; assert.ok(z > 1.76, `head and shoulders in sight over the roof (${z.toFixed(2)})`);
  film(() => [-20 + 5.6, 2.6, PI / 2, -0.1], T, 3, (q) => (e = { ...q })); assert.ok(e.y > 0.1 && e.dist > 1.7, `with room it stands on the sidewalk, in front of the car: y ${e.y.toFixed(2)}`); assert.ok(e.z < 2.3, 'and at the height of the eyes');
});
test('it looks over the shoulder on the free side and does not change over all the time', () => {
  const T = town(); T.walls.length = T.posts.length = T.hang.length = 0; let e, turns = 0, was = 0; const side = (q, x, y, yaw) => (q.x - x) * sin(yaw) - (q.y - y) * cos(yaw);
  film(() => [-20, 0.9, 0, -0.1], T, 4, (q) => (e = { ...q })); assert.ok(side(e, -20, 0.9, 0) < -0.3, 'cars on the right: over the left shoulder'); film(() => [-20, 0.9, PI, -0.1], T, 4, (q) => (e = { ...q })); assert.ok(side(e, -20, 0.9, PI) > 0.3, 'cars on the left: over the right one');
  film((t) => [-25 + 1.6 * t, 1.2 + 0.5 * sin(t), 0.25 * sin(t * 0.7), -0.1], T, 40, (q, t, x, y) => { const h = Math.sign(side(q, x, y, 0.25 * sin(t * 0.7))); if (was && h !== was) turns++; was = h; }); assert.ok(turns < 5, `${turns} changes in 40 s`);
});
test('a bin does not stand in front of the legs', () => {
  const T = town(); T.walls.length = T.boxes.length = T.hang.length = 0; T.posts.splice(0, 999, -1.1, 0.0, 0.3, 1.1); let e; film(() => [0, 0, 0, -0.1], T, 3, (q) => (e = { ...q })); const f = 1.1 / (0 - e.x), y = e.y * f; assert.ok(abs(y - 0) > 0.42, `the line of sight passes ${abs(y).toFixed(2)} m beside it`);
});
test('a thin post does not shorten the distance, a wall does', () => {
  const T = town(); T.walls.length = 0; T.boxes.length = 0; T.hang.length = 0; T.posts.splice(0, 99, -3.2, 0.05, 0.1, 4); let e; const r = film(() => [0, 0, 0, -0.1], T, 3, (q) => (e = { ...q })); assert.ok(min(...r.dist.slice(150)) > 3.6); const side = abs((-3.2 - e.x) * sin(0) - (0.05 - e.y)); assert.ok(hypot(e.x + 3.2, e.y - 0.05) > 0.4, `slides aside (${side.toFixed(2)})`);
  T.walls.push([-2, -5, -2, 5]); film(() => [0, 0, 0, -0.1], T, 3, (q) => (e = { ...q })); assert.ok(e.x > -1.85 && e.x < -1, `in front of the wall: ${e.x.toFixed(2)}`);
});
test('on the stairs down to the subway the lens stays in the well and sees the player: down and up, looking along, aslant, to the side and back', async () => {
  const P = await import('../src/walk/ground/pits.js'), S = P.TOP, LID = S - P.SLAB, l = [0, 0], w = [0, 0];
  for (const [L, W] of [[3.9, 1.62], [5, 1.93], [5, 3], [7.5, 1.93]]) {
    const f = P.flight([100, 50, 0.7, 0, 'x', L, W]), into = (u, v) => u > f.a && u < f.end && abs(v) < f.half, world = { height: (x, y) => { P.local(f, x, y, l); return into(l[0], l[1]) ? S - P.depth(f, l[0]) : S; }, clear: () => 1, well: (x, y) => { P.local(f, x, y, l); return into(l[0], l[1]) ? f : null; }, soon: (x, y) => { P.local(f, x, y, l); return l[0] > f.a - 1.6 && l[0] <= f.a && abs(l[1]) < f.half + 0.3 ? f : null; } }, hides = (a, b, u, z0, z1) => { const e = f.L / 2; if (a < e || u > e) return false; const t = (e - u) / (a - u); return abs(b * t) < f.half && z1 + (z0 - z1) * t < S + 1.09 && z1 + (z0 - z1) * t > S; }; // the solid board at the far end, which hides whoever stands before it
    const stone = (u, v, z, rail) => { const h = rail ? S + 1.2 : S; if (z > h) return false; if (u < f.a) return z < S; if (abs(v) > f.half) return true; return z < S - P.depth(f, u) || (u >= f.end && z > LID); }; // what one cannot see through; rail: nor be behind
    for (const [name, from, to] of [['down', -f.L / 2 - 2, min(P.foot(f) - 0.1, f.end - 0.02)], ['up', min(P.foot(f) - 0.1, f.end - 0.02), -f.L / 2 - 2]]) for (const [off, pitch] of [[0, -0.1], [0, -0.5], [0, 0.3], [0.6, -0.1], [0.6, -0.5], [PI / 2, -0.1], [PI / 2, -0.5], [PI, -0.1], [PI, -0.5], [PI, 0.3]]) {
      const E = createEye(), dir = sign(to - from), T = abs(to - from) / 1.2; let n = 0, blind = 0, board = 0, out = 0, step = 0, last = null;
      for (let t = -1; t < T; t += DT) { const u = from + dir * 1.2 * max(0, t); P.world(f, u, 0, w); const z = world.height(w[0], w[1]), e = E.update(DT, world, { x: w[0], y: w[1], z, h: 1.55, lagX: 0, lagY: 0, yaw: f.h + (dir > 0 ? 0 : PI) + off, pitch, D: 4.15 }); P.local(f, e.x, e.y, l); const [a, b] = l; if (last && t > 0.2) step = max(step, hypot(a - last[0], b - last[1], e.z - last[2])); last = [a, b, e.z]; n++; if (off === PI && hides(a, b, u, e.z, z + 1.3)) board++; if (into(u, 0) && z < S - 0.6 && stone(a, b, e.z, true)) out++; else if (stone(a, b, e.z)) out++; for (let k = 1; k < 30; k++) { const q = k / 30; if (stone(a + (u - a) * q, b - b * q, e.z + (z + 1.3 - e.z) * q)) { blind++; break; } } }
      const at = `${L} x ${W} m, ${name}, view ${off.toFixed(1)}, ${pitch}`; assert.ok(out <= n * 0.03, `${at}: in the stone or behind the railing in ${out} of ${n} pictures`); assert.ok(blind <= n * 0.05, `${at}: does not see him in ${blind} of ${n}`); assert.ok(board <= n * 0.05, `${at}: the sign hides him in ${board} of ${n}`); assert.ok(step < 0.23, `${at}: a jump of ${step.toFixed(2)} m`);
    }
  }
});
test('a long wall ends where it ends: one sees past its corner', () => {
  assert.equal(cross(-1, 0.3, 4, 0, 0, -60, 0, 0), 1, 'a wall of 60 m reaches 0.3 m beyond its end'); assert.ok(cross(-1, 0.05, 4, 0, 0, -60, 0, 0) < 1, 'a gap at the corner'); assert.ok(cross(-1, 0.02, 4, 0, 0, -3, 0, 0) < 1);
});
test('turning the view against a house, the lens gives way before the wall and not all at once', () => {
  let most = 0, where = ''; for (const w of [1.2, 2.2, 3]) for (const m of [1.6, 2.4, 3.2]) for (const g of [1, -1]) { const E = createEye(), world = { height: () => 0.15, clear: (ax, ay, bx, by) => cross(ax, ay, bx - ax, by - ay, -40, m, 40, m), things: () => ({ posts: [], boxes: [], hang: [] }) }; let last = null, turn = 0;
    for (let t = 0; t < 14; t += DT) { const v = w * min(1, t / 0.3); turn += v * DT * g; const e = E.update(DT, world, { x: 0, y: 0, z: 0.15, h: 1.55, lagX: 0, lagY: 0, yaw: turn, pitch: -0.1, D: 4.15 }); if (last && t > 0.5) { const d = max(0, last - e.dist); if (d > most) { most = d; where = `${w} rad/s, wall ${m} m away`; } } last = e.dist; } }
  assert.ok(most < 0.2, `pulled in by ${most.toFixed(2)} m in one frame: ${where}`);
});
test('sliding along a house and round its corner, the lens does not jump', () => { // a real corner in St George: he runs at 5.4 m/s, the view straight on, meets the wall aslant and slides along it
  const bad = []; for (const dx of [-0.15, -0.1, 0, 0.05, 0.1]) for (const n of [4, 12, 16]) { const E = createEye(), walls = [[44.15, 24.33, 0.49, -1.32], [0.49, -1.32, 0.54, -1.11], [0.54, -1.11, 17.14, -29.59]], turn = [[0.17, -1.41], [0.1, -1.25], [0.07, -1.08], [0.05, -0.91], [0.04, -0.74], [0.02, -0.56], [0.01, -0.37], [0.01, -0.19], [0, 0], [0, 0.19], [0, 0.38], [0.01, 0.57], [0.01, 0.76], [0.01, 0.96], [0.02, 1.15], [0.02, 1.35]];
  const world = { height: () => 0.15, clear: (ax, ay, bx, by) => min(...walls.map((w) => cross(ax, ay, bx - ax, by - ay, ...w))), things: () => ({ posts: [], boxes: [], hang: [] }) }; let last = null, most = 0;
  for (let i = -60; i < turn.length; i++) { const k = min(0, max(i, -n)), [x, y] = i < 0 ? [dx + 0.17 - k * 0.0835, -1.41 + k * 0.1435 + min(0, i + n) * 0.18] : [turn[i][0] + dx, turn[i][1]], e = E.update(1 / 30, world, { x, y, z: 0.15, h: 1.55, lagX: 0, lagY: 0, yaw: 1.534, pitch: -0.1, D: 4.95 }), R = [e.x - x, e.y - y, e.z]; if (last && i > -40) most = max(most, hypot(R[0] - last[0], R[1] - last[1], R[2] - last[2])); last = R; }
  if (most > 0.6) bad.push(`${dx} ${n}: ${most.toFixed(2)} m in one picture`); }
  assert.deepEqual(bad, []);
});
test('coming past the end of a wall, the lens has begun to move before the wall is between it and the player', () => {
  const bad = []; for (const v of [1.4, 3.5, 5.4]) for (const [name, w, at] of [['a wall comes in between', [-2.2, 2, -2.2, 40], (d) => [0, d - 8, 0]], ['a corner, the view aslant', [0, 1.2, 40, 1.2], (d) => [d - 14, 0.4, -0.5]], ['a wall begins beside the shoulder', [0, -0.42, 40, -0.42], (d) => [d - 9, 0, 0]]]) { const E = createEye(), world = { height: () => 0.15, clear: (ax, ay, bx, by) => cross(ax, ay, bx - ax, by - ay, ...w), things: () => ({ posts: [], boxes: [], hang: [] }) }; let last = null, most = 0;
    for (let t = 0; t * v < 30; t += DT) { const [x, y, yaw] = at(v * t), e = E.update(DT, world, { x, y, z: 0.15, h: 1.55, lagX: 0, lagY: 0, yaw, pitch: -0.1, D: 4.15 }), R = [e.x - x, e.y - y, e.z]; if (last && t > 0.5) most = max(most, hypot(R[0] - last[0], R[1] - last[1], R[2] - last[2])); last = R; }
    if (process.env.SHOW) console.log(name, v, most.toFixed(2)); if (most > 0.42) bad.push(`${name}, ${v} m/s: ${most.toFixed(2)} m in one picture`); }
  assert.deepEqual(bad, []);
});
test('in a train that speeds up the camera stays where it is: only his own steps count, not the way of the car he stands in', () => {
  const E = createEye(); let X = 0, v = 0, least = 9, was = null; const lim = (a, b, lo, hi) => (b > hi ? max(0, min(1, (hi - a) / (b - a))) : b < lo ? max(0, min(1, (lo - a) / (b - a))) : 1), world = { room: 1.9, top: 2.15, height: () => 0, clear: (ax, ay, bx, by) => min(lim(ax - X, bx - X, -9, 9), lim(ay, by, -1.3, 1.3)), things: () => null };
  for (let i = 0; i < 40 * 60; i++) { const t = i * DT; v = t < 4 ? 0 : min(15, v + 1.1 * DT); X += v * DT; const R = E.update(DT, world, { x: X + 4.5, y: 0, z: 0, h: 1.55, lagX: 0, lagY: 0, vx: 0, vy: 0, yaw: PI, pitch: -0.1, D: 1.9 }), d = hypot(R.x - X - 4.5, R.y); if (t > 3) { was ??= d; least = min(least, d); } } assert.ok(was > 1.2 && least > was - 0.15, `from ${was.toFixed(2)} to ${least.toFixed(2)} m behind him`);
});
test('round the corner of a house with the keys alone, at a walk and at a run: the lens glides after him along the wall, never through it, and does not leap', async () => {
  const THREE = await import('three'), { createPlayer } = await import('../src/walk/player.js'), bad = [], pull = (w, q, r) => { const dx = w[2] - w[0], dy = w[3] - w[1], t = max(0, min(1, ((q[0] - w[0]) * dx + (q[1] - w[1]) * dy) / (dx * dx + dy * dy))), a = q[0] - w[0] - dx * t, b = q[1] - w[1] - dy * t, d = hypot(a, b); if (d < r && d > 1e-6) { q[0] += (a / d) * (r - d); q[1] += (b / d) * (r - d); } return d; };
  for (const fps of [30, 60, 144]) for (const run of [false, true]) for (const off of [0.6, 0.626, 0.665, 1.3]) for (const side of [1, -1]) for (const D of [2.6, 4.15, 6]) { const walls = [[-30, 0, 0, 0], [0, 0, 0, side * 30]], blind = [[-30, 0, 0, 0], [0, 0, 0, side * 30]], see = (ax, ay, bx, by) => min(...walls.map((w) => cross(ax, ay, bx - ax, by - ay, ...w))), world = { height: () => 0, clear: see, things: () => ({ posts: [], boxes: [], hang: [] }), collide: (q, r) => { for (const w of walls) pull(w, q, r); } }, cam = new THREE.PerspectiveCamera(), me = createPlayer({ cam }), dt = 1 / fps; me.dist = D; me.place(-9, -side * off, 0, 0); let last = null, most = 0, through = 0, near = 9;
    for (let t = 0; t < 14; t += dt) { const past = me.x > off; if (side * me.y > 5) break; me.walk(past ? { x: -side, y: 0, run, lock: true } : { x: 0, y: 1, run, lock: true }, dt, world, false); me.camera(dt, world, 16 / 9, t); const { x, y, z } = cam.position, R = [x - me.x, y - me.y, z, x, y]; if (last && t > 0.5) { most = max(most, hypot(R[0] - last[0], R[1] - last[1], R[2] - last[2]) / dt); if (see(last[3], last[4], x, y) < 1) through++; for (const w of blind) near = min(near, pull(w, [x, y], 0)); } last = R; }
    if (process.env.SHOW) console.log(fps, run, off, side, D, most.toFixed(1), through, near.toFixed(2)); if (most > (run ? 22 : 16) || through || near < 0.12) bad.push(`${fps} a second, ${run ? 'run' : 'walk'}, ${off} m from the wall, view ${D} m: ${most.toFixed(1)} m a second, ${through} times through the wall, ${near.toFixed(2)} m from it`); }
  assert.deepEqual(bad, []);
});
test('at the foot of the stairs up to the elevated (125 St) the lens does not stand between their sides', async () => {
  const { createSight } = await import('../src/walk/eye.js'), none = { around: () => [] }, up = [1811.1, 8436, 4.3, 3], sight = createSight({ streets: none, traffic: () => [], ups: [up] }), E = createEye(), a = Math.atan2(156, 76), p = { x: 1811.2, y: 8438.1, z: 0.15, h: 1.4, lagX: 0, lagY: 0, yaw: a, pitch: 0, D: 4.15 }; let R; for (let i = 0; i < 90; i++) R = E.update(DT, { height: () => 0.15, clear: sight.clear, things: sight.things }, p);
  const b = { x: up[0] + cos(up[2]) * 5.6, y: up[1] + sin(up[2]) * 5.6, h: up[2], l: 11.2, w: 1.95 }; assert.ok(!inBox(b, R.x, R.y, 0.1), `${R.x.toFixed(1)}, ${R.y.toFixed(1)}`); assert.ok(R.gap > 0.6, `${R.gap}`);
});

test('on a raised road the lens keeps out of the car that has stopped behind him', async () => {
  const { createEye, carsAt } = await import('../src/walk/eye.js'), e = createEye(), suv = { x: -3.9, y: 0, z: 6.5, h: 0, l: 4.95, w: 1.95, v: 0 }, T = { posts: [], boxes: [], hang: [] };
  const world = { clear: () => 1, height: () => 6.5, things: () => { carsAt([suv, { x: 0, y: 0, w: 0.5, l: 1 }], T.boxes); return T; } }, o = { x: 0, y: 0, z: 6.5, h: 1.55, lagX: 0, lagY: 0, yaw: 0, pitch: 0, D: 3.2 }; for (let i = 0; i < 240; i++) e.update(1 / 60, world, o);
  assert.equal(T.boxes.length, 1); assert.ok(T.boxes[0].top > 8 && T.boxes[0].top < 9, 'its roof counts from the height of the road'); const inside = Math.abs(e.R.x - suv.x) < suv.l / 2 && Math.abs(e.R.y - suv.y) < suv.w / 2 && e.R.z < 6.5 + 1.8; assert.ok(!inside, `the lens stands in the car: ${e.R.x.toFixed(2)},${e.R.y.toFixed(2)},${e.R.z.toFixed(2)}`);
});
