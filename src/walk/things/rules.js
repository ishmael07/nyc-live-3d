// Where the things stand that no list of the city knows: rubbish on the kerb, bins before small houses, litter in the gutter, guards round the trees, cabinets at the signals, cones, tables, boards before shops.
// Every place follows from the street itself, so the same corner looks the same each time one comes by. No three.js, no page: plain numbers in, rows out (test/things.test.js).
// A row: [x, y, z, heading, size, r, g, b, size upwards, { kind, lean, way, ... }]; +x of every thing looks at the roadway.
import { hills } from '../../height.js';
const { sin, cos, hypot, atan2, floor, min, max, abs, round, PI } = Math, Z = 0.15, TAU = PI * 2;
export const hash = (x, y, k = 0) => { const v = sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return v - floor(v); };
/** How much room things of the city's lists take, metres round them. */
const ROOM = { lamps: 0.45, hydrants: 1.2, bins: 0.6, mail: 0.7, boxes: 1.1, kiosks: 0.9, meters: 0.4, racks: 1.1, stops: 0.4, stands: 2.2, shelters: 2.9, benches: 1.4, alarms: 0.5, drains: 0.8 }, WIDE = { hydrants: 2.4 };
const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; }; // the long rules come as generators that stop often: props.js gives them a millisecond per frame
const at = (x, y, h, z = Z, k = 1, more = null) => { const o = [x, y, z, h, k, 1, 1, 1, k, more || {}]; if (more?.kind?.[2] === 'a' && /^leaves/.test(more.kind)) { const q = 0.42 + 0.26 * hash(x, y, 9); o[5] = q; o[6] = q * 1.12; o[7] = q * 2.5; } return o; }; // leaves on the street are weeks old: brown and grey, not gold

/** What already stands on a block. W: { kerb(x, y, g), blocked(x, y) } */
export function floorOf(c) {
  const F = [], P = c.props, add = (x, y, r) => F.push(x, y, r); for (const [n, r] of Object.entries(ROOM)) { const A = P[n]; if (A) for (let i = 0; i < A.length; i += 4) add(A[i], A[i + 1], r); }
  for (let i = 0; i < P.signals.length; i += 6) add(P.signals[i], P.signals[i + 1], 0.6); for (let i = 0; i < c.trees.length; i += 3) add(c.trees[i], c.trees[i + 1], 1); for (let i = 0; i < c.wood.length; i += 4) add(c.wood[i], c.wood[i + 1], 1.15);
  for (const p of c.poles) add(p.x, p.y, 0.3); for (let i = 0; i < c.ramps.length; i += 6) add(c.ramps[i], c.ramps[i + 1], 1.7); for (let i = 0; i < c.cross.length; i += 6) { add(c.cross[i], c.cross[i + 1], 2.1); add(c.cross[i + 2], c.cross[i + 3], 2.1); }
  for (const w of c.walkSigns || []) add(w.x, w.y, 0.4); for (const s of c.signs) add(s[0], s[1], 0.4); for (const t of c.carts || []) add(t[0], t[1], 2.3); for (const t of c.stalls || []) add(t[0], t[1], 1.7); for (const t of c.firs || []) for (const o of [-2.8, -1.4, 0, 1.4, 2.8]) add(t[0] - sin(t[3]) * o, t[1] + cos(t[3]) * o, 1.2);
  for (let i = 0; i < c.sheds.length; i += 4) { const [ax, ay, bx, by] = c.sheds.subarray(i, i + 4), n = max(1, round(hypot(bx - ax, by - ay) / 1.6)); for (let q = 0; q <= n; q++) add(ax + ((bx - ax) * q) / n, ay + ((by - ay) * q) / n, 1.3); }
  return room(F);
}
/** The floor from a list of circles: x, y, radius. */
export function room(F) {
  return { list: F, add: (x, y, r) => F.push(x, y, r), free(x, y, r = 0.4) { for (let i = 0; i < F.length; i += 3) { const d = F[i + 2] + r, a = F[i] - x, b = F[i + 1] - y; if (a * a + b * b < d * d) return false; } return true; } };
}
const COATS = [[0.012, 0.013, 0.015], [0.27, 0.012, 0.016], [0.024, 0.075, 0.042], [0.58, 0.60, 0.62], [0.018, 0.05, 0.14], [0.15, 0.16, 0.17], [0.47, 0.24, 0.025], [0.02, 0.17, 0.2]], paintOf = (r) => { const [a, b, c] = COATS[floor(r * COATS.length)]; return { r: a, g: b, b: c }; };
export { paintOf };
const g = [0, 0];
/** A place near the kerb, moved to `want` metres from it (less than 0: in the gutter): [x, y, heading to the road, nx, ny inward] or null where there is no straight kerb or no room to walk behind it. */
export function kerbside(W, x, y, want, room = 1.7) {
  const d = W.kerb(x, y, g), l = hypot(g[0], g[1]); if (abs(d) > 8 || l < 0.3) return null; const nx = g[0] / l, ny = g[1] / l, px = x + nx * (want - d), py = y + ny * (want - d); if (abs(W.kerb(px, py, g) - want) > 0.22) return null;
  const m = hypot(g[0], g[1]) || 1; if ((g[0] * nx + g[1] * ny) / m < 0.86) return null; // round a corner the kerb looks elsewhere
  if (room) { const u = px + nx * room, v = py + ny * room; if (W.blocked(u, v) || W.kerb(u, v) < want + room * 0.6) return null; } return [px, py, atan2(-ny, -nx), nx, ny];
}
/** Places along all kerbs of a block, about every `step` metres, in no order that shows. */
export function* kerbing(c, W, step = 4, size = 116) {
  const o = [], seen = []; for (let i = 0; i * step < size; i++) { if (i & 1) yield; for (let j = 0; j * step < size; j++) {
    const x = c.ox + (i + 0.2 + 0.6 * hash(i, j, c.i)) * step, y = c.oy + (j + 0.2 + 0.6 * hash(j, i, c.j)) * step, d = W.kerb(x, y, g); if (abs(d) > step * 0.75 || hypot(g[0], g[1]) < 0.3) continue; const s = kerbside(W, x, y, 0.4, 1.2); if (!s) continue;
    let near = false; for (let q = 0; q < seen.length; q += 2) if (hypot(seen[q] - s[0], seen[q + 1] - s[1]) < step * 0.7) { near = true; break; } if (near) continue; seen.push(s[0], s[1]); o.push(s);
  } } return o;
}
export const kerbs = (...a) => run(kerbing(...a));
/** The fronts of a block as something one can ask: { ax, ay, tx, ty, nx, ny, l, top, shop, deep } deep: metres from the wall to the kerb */
export function frontsOf(c) { const F = c.fronts, K = c.shopAt, o = []; for (let i = 0; i < F.length; i += 11) { const ax = F[i], ay = F[i + 1], dx = F[i + 2] - ax, dy = F[i + 3] - ay, l = hypot(dx, dy); if (l < 4) continue; o.push({ ax, ay, tx: dx / l, ty: dy / l, nx: dy / l, ny: -dx / l, l, top: F[i + 4], shop: F[i + 6] > 0 || !!K?.[i / 11], deep: F[i + 7] + 1 }); } return o; }
/** The list calls a front a shop only along the large streets; the houses, which come later, know each of them. S: { x, y on the front, nx, ny out to the street } → how many fronts of the block became shops */
export function learn(c, S) {
  const F = c.fronts, K = (c.shopAt ||= new Uint8Array(F.length / 11)); let n = 0; for (const s of S) { let b = -1, bd = 3; for (let i = 0; i < F.length; i += 11) { const dx = F[i + 2] - F[i], dy = F[i + 3] - F[i + 1], l = hypot(dx, dy); if (l < 1 || (dy * s.nx - dx * s.ny) / l < 0.7) continue; const u = max(0, min(1, ((s.x - F[i]) * dx + (s.y - F[i + 1]) * dy) / (l * l))), d = hypot(F[i] + dx * u - s.x, F[i + 1] + dy * u - s.y); if (d < bd) { bd = d; b = i; } }
    if (b >= 0 && !K[b / 11]) { K[b / 11] = 1; if (!(F[b + 6] > 0)) n++; } } return n;
}

/** A heap of n bags along the kerb: the lower ones side by side in one or two rows, the others on top in the hollows; what else was put out leans on its ends. s: place from kerbside(), u along the kerb. → { rows, posts, half } */
export function heap(s, n, seed, { clear = 0.15, extras = true } = {}) {
  const [x0, y0, h, nx, ny] = s, tx = -ny, ty = nx, R = (k) => hash(x0 * 0.37 + seed, y0 * 0.61, k), rows = [], posts = [], two = n > 4, low = two ? Math.ceil(n * 0.6) : n, side = two ? Math.ceil(low / 2) : low, put = (u, w, z, more, k = 1) => rows.push(at(x0 + tx * u + nx * w, y0 + ty * u + ny * w, more.h ?? 0, Z + z, k, more));
  const pitch = 0.5, half = (side * pitch) / 2, base = []; for (let i = 0; i < low; i++) { const row = two ? i % 2 : 0, q = two ? i >> 1 : i, u = (q + 0.5) * pitch - half + (R(i) - 0.5) * 0.16 + row * 0.16, w = row * 0.47 + (R(i + 40) - 0.5) * 0.14; base.push([u, w]); }
  const kind = (i, u) => { const r = R(i + 80); return u > half * (1 - clear * 2) && r < 0.8 ? 'bag2' : r < 0.46 ? 'bag0' : r < 0.84 ? 'bag1' : r < 0.93 ? 'bag3' : 'bag2'; }, one = (i, u, w, z, lean) => put(u, w, z, { kind: kind(i, u), h: R(i + 120) * TAU, lean, way: R(i + 160) * TAU }, 0.86 + R(i + 200) * 0.34);
  base.forEach(([u, w], i) => one(i, u, w, 0, R(i + 240) * 0.16)); for (let i = low, q = 0; i < n; i++, q++) { const third = q >= low * 0.52, a = base[floor(R(i) * base.length)], b = base[min(base.length - 1, base.indexOf(a) + 1)], u = ((a[0] + b[0]) / 2) * (third ? 0.6 : 0.92), w = 0.2 + (R(i + 40) - 0.35) * 0.3; one(i, u, w, third ? 0.6 + R(i + 300) * 0.06 : 0.33 + R(i + 300) * 0.07, 0.1 + R(i + 240) * 0.3); }
  if (extras) { let e = half + 0.34; const q = R(500); if (q < 0.55) { put(-e, 0.16, 0, { kind: 'bundle', h: h + PI / 2 + (R(501) - 0.5) * 0.3, lean: 0.05, way: h }); if (R(502) < 0.45) put(-e - 0.34, 0.2, 0, { kind: 'bundle', h: h + PI / 2 + (R(503) - 0.5) * 0.4 }, 0.9); } if (q > 0.35 && q < 0.8) { const m = 1 + floor(R(504) * 3); for (let i = 0; i < m; i++) put(e + 0.05 + (i > 1 ? -0.05 : i * 0.42), 0.1 + R(505 + i) * 0.25, i > 1 ? 0.3 : 0, { kind: `box${floor(R(508 + i) * 3)}`, h: h + (R(511 + i) - 0.5) * 0.8 }); } if (R(515) < 0.07) put(e + 0.9, 0.35, 0, { kind: 'mattress', h: h + PI / 2 + 0.1, lean: 0.03 }); else if (R(515) < 0.13) put(e + 0.75, 0.3, 0, { kind: 'chair', h: h + PI + R(516) * 2 }); else if (R(515) < 0.2) put(e + 0.5, 0.2, 0, { kind: 'crate', h: h + R(516) }); else if (R(515) < 0.25) put(e + 0.5, 0.1, 0.0, { kind: 'umbrella', h: R(516) * TAU }); }
  for (let u = -half + 0.3; u <= half - 0.2 || u === -half + 0.3; u += 0.8) posts.push([x0 + tx * u + nx * 0.2, y0 + ty * u + ny * 0.2, two ? 0.55 : 0.36, two ? 0.9 : 0.55]); return { rows, posts, half };
}
/** Is it the evening before a collection, or its morning? Half of the blocks have Monday, Wednesday and Friday, the others Tuesday, Thursday and Saturday. day: 0 Sunday */
export const due = (block, day, hour) => { const d = hour >= 18 ? (day + 1) % 7 : day; return block ? d === 1 || d === 3 || d === 5 : d === 2 || d === 4 || d === 6; };
/** What the houses have put out: bags from eight in the evening until the lorry has come in the morning, shops every night, and in the day the little that somebody forgot. F: floorOf(c) */
export function* rubbing(c, W, F, { hour = 12, day = 1 } = {}) {
  const rows = [], posts = [], block = hash(floor(c.i / 2), floor(c.j / 2), 3) < 0.5, tonight = due(block, day, hour), late = hour >= 20 || hour < 5, morning = hour >= 5 && hour < 11;
  const G = frontsOf(c); for (let i = 0; i < G.length; i++) { const f = G[i]; if (i % 6 === 5) yield;
    const r = hash(f.ax, f.ay, 21), q = hash(f.ay, f.ax, 22), small = f.top < 13 && !f.shop, big = f.l * max(1, f.top / 3.2); if (small && hour !== 12 && f.l < 9) continue; // small houses have bins, see dress()
    let n = 0; if (late || (morning && r > (hour - 5) / 6)) { if (f.shop) n = r < 0.55 ? 2 + floor(q * q * 9) : 0; if (tonight ? q < 0.85 : q < 0.12) n += round(min(26, big / (f.shop ? 22 : 13)) * (0.5 + r * 0.8)); } else if (r < 0.035) n = 1 + floor(q * 3); if (n < 1) continue; n = min(30, n);
    const u = f.l * (0.3 + 0.4 * hash(f.ax, f.ay, 24)); let s = null; for (const o of [0, 2.2, -2.2, 4.4, -4.4]) { const k = u + o; if (k < 0.8 || k > f.l - 0.8) continue; const x = f.ax + f.tx * k + f.nx * (f.deep - 0.6), y = f.ay + f.ty * k + f.ny * (f.deep - 0.6), e = kerbside(W, x, y, 0.5, 2); if (e && F.free(e[0] + e[3] * 0.25, e[1] + e[4] * 0.25, min(1.7, 0.55 + n * 0.07))) { s = e; break; } } if (!s) continue;
    const H = heap(s, n, i, { clear: tonight ? 0.2 : 0.05 }); rows.push(...H.rows); posts.push(...H.posts); F.add(s[0], s[1], H.half + 0.8);
  }
  const B = c.props.bins; for (let i = 0; i < B.length; i += 4) { const r = hash(B[i], B[i + 1], 31); if (r > (late || morning ? 0.5 : 0.2)) continue; const h = B[i + 2] + PI / 2 + (r < 0.1 ? PI : 0), m = 1 + floor(r * 9) % 3; for (let k = 0; k < m; k++) rows.push(at(B[i] + cos(h) * (0.62 + k * 0.42) + (hash(B[i], k) - 0.5) * 0.14, B[i + 1] + sin(h) * (0.62 + k * 0.42) + (hash(k, B[i]) - 0.5) * 0.14, hash(B[i], B[i + 1], k) * TAU, Z, 0.8 + 0.25 * hash(k, B[i + 1]), { kind: ['bag3', 'bag0', 'bag1'][(k + floor(r * 50)) % 3] })); } // the sweeper's bags beside the basket
  return { rows, posts };
}
export const rubbish = (...a) => run(rubbing(...a));

/** Things that always stand there. → { rows, day: rows that are there from eight to eight (or `open`), with the room they take, posts: [x, y, radius, height] of the others } */
/** Nobody puts a bin or a flower pot on a bank beside steps or on the edge of a wall: more than 25 cm over 80. */
export const steep = (x, y, d = 0.4) => hills.on && (abs(hills.land(x + d, y) - hills.land(x - d, y)) > 0.25 || abs(hills.land(x, y + d) - hills.land(x, y - d)) > 0.25);
export function* dressing(c, W, F, { low = false, banners = false, taken = null } = {}) { // taken(x, y, room, yard): a stoop or a stand of the shop is in the way; yard: a front yard is not
  const rows = [], day = [], posts = [], P = c.props, put = (list, x, y, h, kind, more, r = 0, top = 1) => { list.push(at(x, y, h, more?.z ?? Z, more?.k ?? 1, { kind, ...more, ...(r && list === day ? { room: r, top } : {}) })); if (r && list !== day) posts.push([x, y, r, top]); }, beside = (x, y, h, u, w = 0) => [x - sin(h) * u + cos(h) * w, y + cos(h) * u + sin(h) * w];
  // a cabinet for the signals of a crossing, bolted to the sidewalk a step from one of its poles; on others it hangs on the pole
  const done = new Set(); for (let i = 0; i < P.signals.length; i += 6) { const [x, y, th, , id] = P.signals.subarray(i, i + 6), r = hash(x, y, 41); if (done.has(id) || r > 0.6) continue; const s = kerbside(W, x, y, 0.75, 1.6); if (!s) continue; for (const o of [1.5, -1.5, 2.1, -2.1]) { const [a, b] = beside(s[0], s[1], s[2], o), e = kerbside(W, a, b, 0.7, 1.6); if (!e || !F.free(e[0], e[1], 0.35)) continue; put(rows, e[0], e[1], e[2] + PI, 'cabinet', null, 0.34, 1.5); F.add(e[0], e[1], 0.5); done.add(id); break; } if (!done.has(id) && r < 0.4) { put(rows, x, y, th + PI, 'cabinetp', { lean: 0 }); done.add(id); } }
  // steel posts guard some hydrants from the bumpers
  for (let i = 0; i < P.hydrants.length; i += 4) { const [x, y, h] = P.hydrants.subarray(i, i + 4), r = hash(x, y, 42); if (r > 0.3) continue; for (const o of [0.72, -0.72]) { const [a, b] = beside(x, y, h, o, 0.12); put(rows, a, b, h, 'hydpost', { lean: 1 + 3 * hash(a, b, 1) }, 0.09, 0.9); } }
  yield;
  // the olive box where the carrier keeps his second bag
  for (let i = 0; i < P.mail.length; i += 4) { const [x, y, h] = P.mail.subarray(i, i + 4); if (hash(x, y, 43) > 0.55) continue; const [a, b] = beside(x, y, h, hash(y, x, 43) < 0.5 ? 0.82 : -0.82); if (!F.free(a, b, -0.35) || W.kerb(a, b) < 0.4 || W.blocked(a, b)) continue; put(rows, a, b, h, 'relay', null, 0.36, 1.4); F.add(a, b, 0.5); }
  // trees: low fences round the beds of a row of houses that looks after them
  for (let i = 0; i < c.wood.length; i += 4) { const x = c.wood[i], y = c.wood[i + 1], k = W.kerb(x, y, g), l = hypot(g[0], g[1]); if (k < 0.45 || k > 2.6 || l < 0.3) continue; const r = hash(floor(x / 45), floor(y / 45), 44) * 0.6 + hash(x, y, 44) * 0.4, a = atan2(-g[1], -g[0]), d = max(0, 0.92 - k), px = x - cos(a) * d, py = y - sin(a) * d; if (r < 0.42 && !W.blocked(px - cos(a) * 1.5, py - sin(a) * 1.5)) { put(rows, px, py, a, 'guard', { lean: 0.4 }); for (const u of [-0.68, 0, 0.68]) posts.push([...beside(px, py, a, u), 0.68, 0.5]); } /* nobody walks through the iron, or over the bed: three rounds fill its 1.4 by 2.7 metres */ put(rows, px, py, a, hash(x, y, 45) < 0.6 ? 'leaves0' : 'leaves1', { lean: 0, k: 0.9 + 0.2 * r }); }
  yield; const L = yield* kerbing(c, W, 4), G = frontsOf(c), near = (x, y) => { let b = null, bd = 12; for (const f of G) { const u = max(0, min(f.l, (x - f.ax) * f.tx + (y - f.ay) * f.ty)), d = hypot(f.ax + f.tx * u - x, f.ay + f.ty * u - y); if (d < bd) { bd = d; b = f; } } return b; }, shops = G.filter((f) => f.shop).length / max(1, G.length), busy = min(1, shops * 1.2) * (G.length > 5 ? 1 : 0.5);
  // litter gathers in the gutter and against the kerb, more where people eat and shop
  let bite = 0; for (const s of L) { if (++bite % 16 === 0) yield; const r = hash(s[0], s[1], 51), q = hash(s[1], s[0], 52); if (r < 0.26 + busy * 0.4) { const e = kerbside(W, s[0], s[1], q < 0.62 ? -0.26 : 0.34, 0); if (e) put(rows, e[0], e[1], e[2] + (q < 0.3 ? PI : 0) + (q < 0.62 ? 0 : (r - 0.3) * 2), `litter${floor(q * 97) % 6}`, { z: q < 0.62 ? 0 : Z, lean: 0, k: 0.8 + r * 0.8 }); } if (r > 0.8) { const e = kerbside(W, s[0], s[1], -0.24, 0); if (e) put(rows, e[0], e[1], e[2] + (q < 0.5 ? PI : 0), q < 0.7 ? 'leaves0' : 'leaves1', { z: 0, lean: 0, k: 0.7 + q * 0.4 }); } }
  yield;
  // forgotten cones, a barrier that holds a place, and now and then a hole in the sidewalk with everything round it
  let sites = 0; L.forEach((s, i) => {
    const r = hash(s[0], s[1], 53), q = hash(s[1], s[0], 54); if (r < 0.03) { const e = kerbside(W, s[0], s[1], q < 0.5 ? 0.45 : -0.5, 0); if (e && F.free(e[0], e[1], 0.1)) put(rows, e[0], e[1], q * TAU, 'cone', { z: q < 0.5 ? Z : 0, lean: q > 0.93 ? 0 : 1 }, 0.17, 0.7); }
    else if (r < 0.042 && F.free(s[0], s[1], 0.9)) { const e = kerbside(W, s[0], s[1], 0.55); if (e) { put(rows, e[0], e[1], e[2] + (q - 0.5) * 0.5, ['horse', 'barricade', 'drum'][floor(q * 3)], null, 0.4, 1.1); F.add(e[0], e[1], 1); } }
    else if (r > 0.988 && sites < 1 && busy > 0.2) { const e = kerbside(W, s[0], s[1], 1.15, 2.2); if (!e || !F.free(e[0], e[1], 1.9)) return; sites++; F.add(e[0], e[1], 2.2); put(rows, e[0], e[1], e[2], 'plate', { lean: 0, z: Z + 0.004 }); for (const [u, w, k] of [[1.75, 0.5, 'barricade'], [-1.75, 0.5, 'barricade'], [1.6, -0.62, 'cone'], [-1.6, -0.62, 'cone'], [0.2, -0.75, 'drum'], [0.5, 0.75, 'cone']]) { const [a, b] = beside(e[0], e[1], e[2], u, w); put(rows, a, b, e[2] + (k === 'barricade' ? PI / 2 : 0) + (hash(a, b) - 0.5) * 0.4, k, null, 0.3, 1.1); } if (q > 0.5) { const [a, b] = beside(e[0], e[1], e[2], 0, -0.95); put(rows, a, b, e[2] + PI, 'net', { lean: 0.5 }, 0.12, 1); } }
  });
  // before the houses
  let tables = 0, nth = 0; for (const f of G) {
    if (nth++ % 6 === 0) yield;
    const r = hash(f.ax, f.ay, 61), q = hash(f.ay, f.ax, 62), wall = (u, w) => [f.ax + f.tx * u + f.nx * w, f.ay + f.ty * u + f.ny * w], face = atan2(f.ny, f.nx), ok = (x, y, m = 0.4, yard = false) => W.kerb(x, y) > 1.2 && F.free(x, y, m) && !taken?.(x, y, m, yard) && !steep(x, y);
    if (!f.shop && f.top < 13 && f.l < 13) { const n = 2 + floor(q * 2.4), u0 = r < 0.5 ? 0.6 : f.l - 0.6 - (n - 1) * 0.62; for (let k = 0; k < n; k++) { const [x, y] = wall(u0 + k * 0.62, 0.5); if (!ok(x, y, 0.1, true)) continue; put(rows, x, y, face + (hash(x, y) - 0.5) * 0.3, ['bin0', 'bin1', 'bin2', 'bin0'][(k + floor(r * 7)) % 4], { lean: 0.5 }, 0.3, 1.05); } }
    if (f.shop) {
      if (r < 0.2 && f.deep > 3) { const [x, y] = wall(f.l * (0.25 + q * 0.5), q < 0.5 ? 0.85 : max(1, f.deep - 0.8)); if (ok(x, y, 0.45)) { put(day, x, y, face + PI / 2 + (q - 0.5) * 0.4, `board${floor(q * 31) % 3}`, null, 0.32, 1.05); F.add(x, y, 0.6); } }
      if (busy > 0.55 && r > 0.2 && r < (f.deep > 4.2 ? 0.4 : 0.55) && f.deep > 2.6) { const [x, y] = wall(f.l * (0.2 + q * 0.6), max(0.8, f.deep - 0.6)), e = kerbside(W, x, y, 0.5, 1.5); if (e && F.free(e[0], e[1], 0.55)) { // shop beside shop: boxes and crates wait at the kerb
        const n = 2 + floor(hash(x, y, 63) * 3.6); for (let k = 0; k < n; k++) { const v = hash(x + k, y, 64), [a, b] = beside(e[0], e[1], e[2], k > 1 ? (k - 2.5) * 0.44 : (k - 0.5) * 0.52, (v - 0.5) * 0.12); put(day, a, b, e[2] + (v - 0.5) * 0.5, r > 0.33 && k < 2 ? 'crate' : `box${floor(v * 3)}`, { z: Z + (k > 1 ? 0.29 : 0), lean: k > 1 ? 0 : 0.2 }, k ? 0 : 0.5, 0.7); } F.add(e[0], e[1], 0.9); } }
      if (r > 0.76 && r < 0.81) { const [x, y] = wall(f.l * (0.1 + 0.8 * q), 0.32); if (ok(x, y, 0.2)) put(day, x, y, face + q * 3, 'crate', null, 0.2, 0.3); }
      if (r > 0.82 && f.deep > 3.4 + busy * 0.8) for (const u of [f.l * 0.32, f.l * 0.68]) { const [x, y] = wall(u, 0.42); if (ok(x, y, 0.3)) put(rows, x, y, face, q < 0.6 ? 'planter0' : 'planter1', null, 0.3, 1.2); }
      if (r > 0.55 && r < 0.72) { const [x, y] = wall(f.l * q, max(0.8, f.deep - 0.75)), e = kerbside(W, x, y, 0.75, 1.8); if (e && F.free(e[0], e[1], 0.9)) { put(day, e[0], e[1], e[2] + (q - 0.5) * 0.4, q < 0.45 ? 'pallet' : 'goods', null, 0.55, 1.1); if (r > 0.64) { const [a, b] = beside(e[0], e[1], e[2], 1); put(day, a, b, e[2] + 1.4 + q, 'truck', null, 0.3, 1.2); } F.add(e[0], e[1], 1.3); } }
      if (busy > 0.45 && r > 0.4 && r < 0.4 + 0.24 * busy && tables < 3 && f.deep > 4.2) { const [x, y] = wall(f.l * 0.5, f.deep - 1.1), e = kerbside(W, x, y, 1.05, 2.1); if (e && F.free(e[0], e[1], 1.3)) { tables++; put(day, e[0], e[1], e[2], `table${floor(q * 3)}`, { lean: 0.3 }, 0.8, 1.1); F.add(e[0], e[1], 1.7); } }
    } else if (f.top > 24 && r < 0.14 && f.deep > 3) for (const u of [f.l * 0.5 - 1.5, f.l * 0.5 + 1.5]) { const [x, y] = wall(u, 0.5); if (ok(x, y, 0.3)) put(rows, x, y, face, 'planter1', null, 0.34, 1.3); }
    if (f.top >= 19 && f.l >= 9 && r > 0.35 && r < 0.6) { const [x, y] = wall(f.l * (q < 0.5 ? 0.12 : 0.88), 0.02); put(rows, x, y, face, 'sprinkler', { z: Z + 0.75, lean: 0 }); }
  }
  yield;
  // a bicycle chained to a sign post, whole or what was left of it
  for (const p of c.poles) { if (p.on > 1) continue; const r = hash(p.x, p.y, 71); if (r > 0.07 + busy * 0.09) continue; const s = kerbside(W, p.x, p.y, max(0.35, W.kerb(p.x, p.y)), 1.2); if (!s) continue; const h = s[2] + PI / 2 + (r < 0.06 ? PI : 0) + (hash(p.y, p.x) - 0.5) * 0.3, side = 0.17; put(rows, p.x + s[3] * side, p.y + s[4] * side, h, ['bike0', 'bike1', 'bike2', 'ebike', 'bike3'][floor(hash(p.x, p.y, 72) * 5)], { lean: 0.05 + 0.05 * r, way: s[2], ...paintOf(hash(p.y, p.x, 73)) }); }
  // steel posts before towers where cars must not get in, now and then a row of crowd fences that waits for its day
  for (const f of G) { const r = hash(f.ax, f.ay, 81); if (f.top < 60 || f.l < 9 || r > 0.4 || f.deep < 3.5) continue; for (let u = 1.2; u < f.l - 0.8; u += 1.5) { const e = kerbside(W, f.ax + f.tx * u + f.nx * (f.deep - 0.6), f.ay + f.ty * u + f.ny * (f.deep - 0.6), 0.5, 2); if (e && F.free(e[0], e[1], 0.15)) put(rows, e[0], e[1], e[2], 'bollard', { lean: 0.3 }, 0.14, 1); } }
  if (busy > 0.5) { let n = 0; for (const s of L) { if (n > 1 || hash(s[0], s[1], 82) > 0.035) continue; const e = kerbside(W, s[0], s[1], 0.42, 2.4); if (!e || !F.free(e[0], e[1], 1.5)) continue; n++; const m = 2 + floor(hash(s[1], s[0], 82) * 3); for (let k = 0; k < m; k++) { const o = k * 0.09; put(rows, e[0] + e[3] * o, e[1] + e[4] * o, e[2] + (hash(k, e[0]) - 0.5) * 0.08, 'fence', { lean: 0.09 + k * 0.02, way: e[2] }, k ? 0 : 0.2, 1.1); } for (const u of [0.75, -0.75]) { const [a, b] = beside(e[0], e[1], e[2], u); posts.push([a, b, 0.16, 1.1]); } F.add(e[0], e[1], 1.6); } }
  // cloth on the lamp posts of a shopping street
  if (banners && busy > 0.4 && hash(floor(c.i / 3), floor(c.j / 3), 83) < 0.6) { const t = hash(floor(c.i / 3), floor(c.j / 3), 84), col = [[0.62, 0.05, 0.05], [0.03, 0.12, 0.42], [0.04, 0.24, 0.11], [0.7, 0.36, 0.02]][floor(t * 4)]; for (let i = 0; i < P.lamps.length; i += 4) if (P.lamps[i + 3] !== 2) rows.push([P.lamps[i], P.lamps[i + 1], Z, P.lamps[i + 2], 1, ...col, 1, { kind: 'banner', lean: 0 }]); }
  return { rows: low ? rows.filter((r) => !/^leaves/.test(r[9].kind)) : rows, day, posts };
}
export const dress = (...a) => run(dressing(...a));
