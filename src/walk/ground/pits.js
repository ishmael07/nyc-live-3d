// The stairs of the subway go down through an opening in the sidewalk. Here is their measure, in one place for all who need it: the ground that is cut open, the model, the walls one cannot walk through and the steps one walks down.
// The frame of a flight: u runs down the stairs, v to the left of it, 0 in the middle of the outline the city measured. The way in is at u = -L / 2, the closed end with the big sign at u = +L / 2.
export const TREAD = 0.27, RISER = 0.183, KERBW = 0.2, SLAB = 0.38, TOP = 0.15, FALL = RISER / TREAD; // metres: a step, the dark stone round the opening, the thickness of the sidewalk over the stairs, the height of the sidewalk
const SEEN = { '-1104.5,347.1': { gate: true, ad: 1, way: 'Downtown & Brooklyn' } }; // stairs whose look is known from photos: 23 St (F, M), north side of 23rd Street west of Sixth Avenue, October 2025
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** e: a row of `entrances` in stations.json ([x, y, heading down, kind, station, length, width]). null for what is no flight of stairs down from the street. */
export function flight(e) {
  const [x, y, h, k, id, l = 0, w = 0] = e; if (k % 10 !== 0) return null; const L = l ? clamp(l, 3.9, 8.2) : 4.3, W = w ? clamp(w, 1.62, 3.4) : 1.93, half = W / 2 - KERBW, a = -L / 2 + 0.06, first = -L / 2 + 0.36, end = L / 2 - KERBW;
  // so many steps that one passes under the sidewalk with 2.1 m over the head, and a few more; a long flight has a landing halfway
  const free = Math.ceil((2.1 + SLAB + 0.05) / RISER), under = Math.ceil((end - first) / TREAD), n = clamp(Math.max(free + 2, under + 2), 17, 24), turn = L > 6.2 && under > 15 ? Math.floor(under / 2) : 0;
  const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1, two = (seed * 7.31) % 1;
  // gate: posts with a sign across the way in, else two lamps with globes. ad: on which side a lit advertising column stands (1 left, -1 right, 0 none)
  return { x, y, h, c: Math.cos(h), s: Math.sin(h), L, W, half, a, first, end, n, turn, rest: turn ? 1.15 : 0, id, exit: k > 9, seed, gate: seed < 0.45, ad: two < 0.16 ? 1 : two > 0.84 ? -1 : 0, known: !!l, ...SEEN[`${x},${y}`] };
}
/** Metres below the sidewalk at u (0 at the top): the slope through the edges of the steps, so that nobody hops down a stair. */
export function depth(f, u) { let d = u - f.first; if (d <= 0) return 0; if (f.turn) { const t = f.turn * TREAD; if (d > t) d = Math.max(t, d - f.rest); } return Math.min(f.n * RISER, d * FALL); }
/** Metres below the sidewalk of the step that lies at u, as it is drawn: for feet. */
export function stepAt(f, u) { const d = u - f.first; if (d < 0) return 0; const k = f.turn && d < f.turn * TREAD + f.rest ? Math.min(f.turn, Math.floor(d / TREAD) + 1) : Math.floor((d - f.rest) / TREAD) + 1; return Math.min(f.n, k) * RISER; }
/** Where the steps begin and end: [u, metres down] of each edge, the landing left out. */
export function edges(f) { const o = []; let u = f.first, z = 0; for (let i = 0; i < f.n; i++) { if (f.turn && i === f.turn) u += f.rest; o.push([u, z]); z += RISER; u += TREAD; } return o; }
/** Where the last step ends, metres along. */
export const foot = (f) => f.first + f.n * TREAD + f.rest;
export const local = (f, x, y, o = [0, 0]) => { const a = x - f.x, b = y - f.y; o[0] = a * f.c + b * f.s; o[1] = b * f.c - a * f.s; return o; };
export const world = (f, u, v, o = [0, 0]) => { o[0] = f.x + u * f.c - v * f.s; o[1] = f.y + u * f.s + v * f.c; return o; };
export const AD = [0.35, 1.3, 0.25, 0.17]; // the advertising column: from and to along the stairs, its middle outside the stone, half its depth
/** The sides one cannot walk through, as [ax, ay, bx, by] each: the railings, the closed end, and the advertising column if there is one. */
export function sides(f) { const a = -f.L / 2 + 0.08, b = f.L / 2 - KERBW / 2, w = f.W / 2 - KERBW / 2, p = [[a, w], [b, w], [b, -w], [a, -w]].map(([u, v]) => world(f, u, v)); const o = [0, 1, 2].flatMap((i) => [...p[i], ...p[i + 1]]); if (f.ad) { const v = f.ad * (f.W / 2 + AD[2]); o.push(...world(f, AD[0] - f.L / 2, v), ...world(f, AD[1] - f.L / 2, v)); } return o; }
/** Is a place on the outline of the stairs, or in front of their way in? `room`: metres kept clear all round, `way`: metres kept clear before the first step. */
export function onFlight(f, x, y, room = 0.3, way = 0) { const a = x - f.x, b = y - f.y, u = a * f.c + b * f.s, v = Math.abs(b * f.c - a * f.s); return u > -f.L / 2 - Math.max(room, way) && u < f.L / 2 + room && v < f.W / 2 + room; }

/** Cuts a polygon (corners [u, v, a, b, c], the last three their shares of the triangle's corners) along u = k or v = k; returns [below, above]. */
function split(P, axis, k) {
  const lo = [], hi = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], d = p[axis] - k, e = q[axis] - k; if (d <= 0) lo.push(p); if (d >= 0) hi.push(p); if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const t = d / (d - e), m = p.map((v, j) => v + (q[j] - v) * t); m[axis] = k; lo.push(m); hi.push(m); } } return [lo, hi];
}
const area = (P) => { let a = 0; for (let i = 1; i + 1 < P.length; i++) a += (P[i][0] - P[0][0]) * (P[i + 1][1] - P[0][1]) - (P[i + 1][0] - P[0][0]) * (P[i][1] - P[0][1]); return Math.abs(a) / 2; };
/** Cuts openings into a surface. m: { pos, idx, ... }, A: [[name, numbers per corner, how]], how 'mix' for what runs on between the corners, 'keep' for what belongs to a piece. holes: [{ x, y, c, s, a, b, w }] in the frame of the mesh: middle, direction, from a to b along, w to each side.
 * `cuts`: ends of the parts of the list of corners; returned anew. `whole(k)`: things that are taken away whole when their middle lies in the opening. */
export function pierce(m, A, holes, ends = [m.idx.length], whole = () => false) {
  if (!holes.length) return { ...m, ends }; const P = m.pos, I = m.idx, n = P.length / 3, extra = Object.fromEntries(A.map(([k]) => [k, []])), out = [], stops = []; let more = 0, at = 0;
  const boxes = holes.map((h) => { const p = [[h.a, -h.w], [h.b, -h.w], [h.b, h.w], [h.a, h.w]].map(([u, v]) => [h.x + u * h.c - v * h.s, h.y + u * h.s + v * h.c]); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; });
  const tri = (i0, i1, i2, from) => {
    const x0 = P[i0 * 3], y0 = P[i0 * 3 + 1], x1 = P[i1 * 3], y1 = P[i1 * 3 + 1], x2 = P[i2 * 3], y2 = P[i2 * 3 + 1], ax = Math.min(x0, x1, x2), bx = Math.max(x0, x1, x2), ay = Math.min(y0, y1, y2), by = Math.max(y0, y1, y2); let parts = null;
    for (let q = from; q < holes.length; q++) {
      const b = boxes[q]; if (bx <= b[0] || ax >= b[2] || by <= b[1] || ay >= b[3]) continue; const h = holes[q], uv = (x, y, s) => [(x - h.x) * h.c + (y - h.y) * h.s, (y - h.y) * h.c - (x - h.x) * h.s, ...s];
      if (whole(i0)) { const [u, v] = uv((x0 + x1 + x2) / 3, (y0 + y1 + y2) / 3, []); const r = h.r || 0.03; if (u > h.a - r && u < h.b + r && Math.abs(v) < h.w + r) return; continue; }
      parts ||= [[[x0, y0, 1, 0, 0], [x1, y1, 0, 1, 0], [x2, y2, 0, 0, 1]]]; const next = [];
      for (const p of parts) {
        let r = p.map(([x, y, ...s]) => uv(x, y, s)), l; const keep = (g) => { if (g.length > 2 && area(g) > 2e-6) next.push(g.map(([u, v, ...s]) => [h.x + u * h.c - v * h.s, h.y + u * h.s + v * h.c, ...s])); };
        const lo = Math.min(...r.map((t) => t[0])), hi = Math.max(...r.map((t) => t[0])), le = Math.min(...r.map((t) => t[1])), ri = Math.max(...r.map((t) => t[1])); if (hi <= h.a || lo >= h.b || ri <= -h.w || le >= h.w) { next.push(p); continue; }
        [l, r] = split(r, 0, h.a); keep(l); [r, l] = split(r, 0, h.b); keep(l); [l, r] = split(r, 1, -h.w); keep(l); [r, l] = split(r, 1, h.w); keep(l);
      }
      parts = next;
    }
    if (!parts) { out.push(i0, i1, i2); return; }
    if (parts.length === 1 && parts[0].length === 3 && parts[0].every((c, j) => c[2 + j] > 0.99999)) { out.push(i0, i1, i2); return; } // only its box touched the opening
    const w = [i0, i1, i2]; for (const g of parts) {
      const f = n + more; for (const c of g) { const s = c.slice(2), best = s[0] >= s[1] ? (s[0] >= s[2] ? 0 : 2) : s[1] >= s[2] ? 1 : 2; for (const [k, z, how] of A) for (let e = 0; e < z; e++) extra[k].push(how === 'mix' ? s[0] * m[k][i0 * z + e] + s[1] * m[k][i1 * z + e] + s[2] * m[k][i2 * z + e] : m[k][w[best] * z + e]); more++; }
      for (let e = 1; e + 1 < g.length; e++) out.push(f, f + e, f + e + 1);
    }
  };
  for (const e of ends) { for (; at < e; at += 3) tri(I[at], I[at + 1], I[at + 2], 0); stops.push(out.length); }
  const o = { ...m, ends: stops, idx: new (n + more < 65536 ? Uint16Array : Uint32Array)(out) }; for (const [k] of A) { const t = new m[k].constructor(m[k].length + extra[k].length); t.set(m[k]); t.set(extra[k], m[k].length); o[k] = t; } return o;
}
/** The same for roads that dive under the street: list = [x, y, cos, sin, from, to, half the width, ...] on the map. */
export function trenches(list, ox, oy) { const o = []; for (let k = 0; k < list.length; k += 7) o.push({ x: list[k] - ox, y: list[k + 1] - oy, c: list[k + 2], s: list[k + 3], a: list[k + 4], b: list[k + 5], w: list[k + 6], r: 1.4 /* no litter right behind the parapet: drawn a little nearer than it lies, it would show through the wall */ }); return o; }
/** Does a place lie in one of these strips? With an eighth number, how much room there is under it: only things taller than that are in the way. */
export function inTrench(list, x, y, room = 0, tall = 0, n = 8) { for (let k = 0; k < list.length; k += n) { if (n > 7 && list[k + 7] > tall) continue; const a = x - list[k], b = y - list[k + 1], u = a * list[k + 2] + b * list[k + 3], v = b * list[k + 2] - a * list[k + 3]; if (u > list[k + 4] - room && u < list[k + 5] + room && Math.abs(v) < list[k + 6] + room) return true; } return false; }
/** The openings of flights in the frame of a piece of ground whose corner is at (ox, oy): the hole reaches under the stone kerb, which hides its edge. */
export const holesOf = (list, ox, oy) => list.map((f) => ({ x: f.x - ox, y: f.y - oy, c: f.c, s: f.s, a: f.a, b: f.end + 0.06, w: f.half + 0.06 }));
