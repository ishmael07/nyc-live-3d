// The line between the street and the trains: turnstiles of brushed steel whose arms really turn, the gate for emergencies, the fence, and what hangs under the ceiling of the hall.
// Parts stand at their own origin: l to the right, a along the way in (people come from -a), h up from the floor. The cabinet on the right of a way through carries its arms and its reader.
import { THING } from './under.js';
import { part } from './parts.js';

/** From one way through to the next, half a cabinet, and where the arms are fixed, seen from the middle of the cabinet. */
export const LANE = 0.9, HALF = 0.135, HUB = [-0.212, 0.02, 0.884];
const STEEL = '#d3d7d8', C45 = Math.SQRT1_2, ARM = 0.468, sides = [-1, 1];
/** Where an arm that lies across the way points after the wheel has turned by t radians in the way in: its axis points out and down at 45 degrees, so the arm behind it takes its place after a third of a turn. */
export const armAt = (t) => { const c = Math.cos(t), k = (1 - c) / 2; return [-c - k, C45 * Math.sin(t), -k]; };
/** The same turn for any point or direction around the hub. */
export function spin([x, y, z], t, o = [0, 0, 0]) { const c = Math.cos(t), s = Math.sin(t), A = [-C45, 0, -C45], d = (A[0] * x + A[2] * z) * (1 - c); o[0] = x * c + (A[1] * z - A[2] * y) * s + A[0] * d; o[1] = y * c + (A[2] * x - A[0] * z) * s; o[2] = z * c + (A[0] * y - A[1] * x) * s + A[2] * d; return o; }

export const cabinet = (head) => part((P) => {
  const W = HALF, steel = THING.metal(0.5), across = (Q, l0, l1) => P.at(0, 0, 0, Math.PI / 2, () => P.bar(Q, -l1, -l0)); // an outline seen from the side, running across
  P.as(THING.paint(0.3), '#1b1d1e').box(-W + 0.018, W - 0.018, -0.635, 0.635, 0, 0.07, 0, 'd');
  P.as(steel, STEEL); across([[-0.665, 0.07], [-0.665, 0.79], [-0.60, 0.905], [-0.32, 1.0], [0.36, 1.0], [0.62, 0.905], [0.665, 0.80], [0.665, 0.07]], -W, W);
  // the lid lies on the body with a dark joint, the door in the flank has one all around, a lock and a row of slots
  P.as(THING.plain(0.3), '#2b2e2f'); for (const s of sides) { const x = s * (W + 0.0012), n = [s, 0, 0], line = (a0, a1, h0, h1) => P.quad([x, a0, h0], [x, a1, h0], [x, a1, h1], [x, a0, h1], n); line(-0.655, 0.655, 0.776, 0.780); line(-0.30, -0.297, 0.11, 0.776); line(0.40, 0.403, 0.11, 0.776); line(-0.30, 0.403, 0.107, 0.111); for (let i = 0; i < 6; i++) line(0.17, 0.33, 0.15 + i * 0.022, 0.157 + i * 0.022); }
  P.as(THING.metal(0.75), '#8f9496'); for (const s of sides) P.rivets([[s * W, -0.25, 0.70], [s * W, 0.355, 0.70]], [s, 0, 0], 0.013, 8);
  P.as(steel, '#b2b7b8'); for (const e of sides) P.quad([-W + 0.012, e * 0.6662, 0.085], [W - 0.012, e * 0.6662, 0.085], [W - 0.012, e * 0.6662, 0.30], [-W + 0.012, e * 0.6662, 0.30], [0, e, 0]); // where shoes and carts hit it
  P.as(THING.plain(0.75), '#08090a'); for (const e of sides) P.box(-0.082, 0.082, e > 0 ? 0.66 : -0.673, e > 0 ? 0.673 : -0.66, 0.585, 0.745, 0.003);
  // the half moon that keeps hands off the lid
  { const Q = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI; Q.push([0.17 + 0.285 * Math.cos(t), 0.998 + 0.285 * Math.sin(t)]); } P.as(THING.metal(0.5), '#d3d7d8'); across(Q, 0.058, 0.068); P.as(THING.metal(0.6), '#dfe2e3').tube(Q.map(([a, h]) => [0.063, a, h]), 0.009, 6); for (const a of [-0.02, 0.36]) P.as(THING.metal(0.6), STEEL).box(0.03, 0.096, a - 0.028, a + 0.028, 0.999, 1.012, 0.002, 'd'); }
  if (!head) return;
  // the rail through which cards used to be pulled, the display, the reader for cards and phones
  P.as(THING.plain(0.45), '#111314').box(-W, -W + 0.052, -0.31, 0.12, 0.999, 1.022, 0.004, 'd').box(-W + 0.052, -W + 0.068, -0.31, 0.12, 0.999, 1.052, 0.004, 'd'); P.as(THING.plain(0.8), '#050607').box(-0.045, 0.045, -0.225, -0.09, 0.999, 1.008, 0.002, 'd');
  P.as(steel, '#b9bebf'); across([[-0.565, 0.914], [-0.59, 0.985], [-0.375, 1.135], [-0.33, 1.10], [-0.335, 0.99]], -0.118, 0.032); P.as(THING.plain(0.9), '#060708'); across([[-0.594, 0.986], [-0.602, 0.997], [-0.384, 1.149], [-0.376, 1.138]], -0.124, 0.038);
  // the head of the arms: a shoulder on the flank, cut off at 45 degrees
  P.as(THING.metal(0.5), '#c4c9ca'); P.bar([[-W + 0.002, 1.0], [-W - 0.09, 0.985], [-W - 0.118, 0.955], [-W + 0.002, 0.835]], -0.115, 0.135); const [l, a, h] = HUB, at = (u) => [l - C45 * u, a, h - C45 * u]; P.as(THING.metal(0.6), '#a5aaab').tube([at(-0.055), at(-0.012)], 0.082, 16, true);
});
/** Three arms around their hub; the hub is the origin. */
export const tripod = part((P) => {
  const p = (u) => [-C45 * u, 0, -C45 * u]; P.as(THING.metal(0.8), '#d3d7d8').tube([p(-0.012), p(0.026)], [0.064, 0.05], 16, true);
  for (let i = 0; i < 3; i++) { const d = armAt((i * Math.PI * 2) / 3), q = (r) => d.map((v) => v * r); P.as(THING.metal(0.85), '#e2e5e6').tube([q(0.02), q(ARM - 0.012), q(ARM)], [0.0185, 0.0185, 0.010], 10, true); }
});
/** The gate one leaves by when it burns: a steel frame, a leaf of bars, on the side of the trains (+a) the bar one pushes. w: how wide it is with its frame. */
export const exitGate = (w = 1.2, h = 2.12) => part((P) => {
  const X = w / 2, steel = THING.metal(0.62), n = Math.round((w - 0.22) / 0.105); P.as(steel, STEEL); for (const s of sides) P.box(s > 0 ? X - 0.055 : -X, s > 0 ? X : -X + 0.055, -0.03, 0.03, 0, h + 0.06, 0.004, 'd'); P.box(-X + 0.055, X - 0.055, -0.03, 0.03, h, h + 0.06, 0.004, 'lr');
  const a = X - 0.068; for (const s of sides) P.box(s > 0 ? a - 0.04 : -a, s > 0 ? a : -a + 0.04, -0.02, 0.02, 0.06, h - 0.012, 0.003); for (const y of [0.06, 0.90, 1.12, h - 0.052]) P.box(-a + 0.04, a - 0.04, -0.02, 0.02, y, y + 0.04, 0.003, 'lr'); for (let i = 1; i < n; i++) { const x = -a + 0.02 + ((2 * a - 0.04) * i) / n; P.box(x - 0.008, x + 0.008, -0.008, 0.008, 0.10, h - 0.052, 0, 'ud'); }
  P.as(THING.metal(0.7), '#8a8f91'); for (const y of [0.32, 1.02, 1.78]) P.lathe(X - 0.062, -0.036, [[y, 0.016, 1], [y + 0.11, 0.016, 1]], 8); // hinges
  P.as(THING.metal(0.6), '#c4c9ca').box(-a + 0.01, a - 0.01, 0.02, 0.075, 0.955, 1.075, 0.006); P.as(THING.paint(0.6), '#a5161c').box(-a + 0.09, a - 0.09, 0.075, 0.098, 0.972, 1.058, 0.008); P.as(THING.paint(0.4), '#8f9496').box(-0.16, 0.16, 0.022, 0.07, h - 0.11, h - 0.045, 0.006); P.tube([[0.1, 0.05, h - 0.03], [0.34, 0.16, h + 0.0], [0.42, 0.034, h + 0.02]], 0.009, 6);
});
/** Pipes under the ceiling: rows of [l, h, radius, colour], from s0 to s1. */
export const pipes = (rows, s0, s1) => part((P) => { for (const [l, h, r, c] of rows) P.as(THING.paint(0.4), c).tube([[l, s0, h], [l, s1, h]], r, r > 0.03 ? 12 : 7); });

/** What is lit or written on them, on one picture. Each place: [u0, v0, u1, v1]. */
export const FACES = { reader: [0, 0, 192, 256], arrow: [200, 0, 328, 128], go: [200, 136, 392, 232], push: [0, 264, 512, 328], exit: [0, 336, 512, 464] };
export function drawFaces(g, FONT) {
  g.fillStyle = '#050607'; g.fillRect(0, 0, 512, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'round';
  { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#0d2f7c'); q.addColorStop(1, '#0a1c46'); g.fillStyle = q; g.fillRect(10, 10, 172, 236); g.strokeStyle = '#ffffff'; g.lineWidth = 9; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(52, 92, 22 + i * 20, -0.62, 0.62); g.stroke(); } g.fillStyle = '#ffffff'; g.font = `700 32px ${FONT}`; g.fillText('Tap here', 96, 186, 160); g.fillStyle = '#58d68a'; g.fillRect(30, 218, 132, 10); }
  g.fillStyle = '#18b83c'; g.beginPath(); for (const [x, y] of [[264, 18], [310, 66], [282, 66], [282, 110], [246, 110], [246, 66], [218, 66]]) g.lineTo(x, y); g.fill();
  g.fillStyle = '#0b130c'; g.fillRect(200, 136, 192, 96); g.fillStyle = '#7dff9c'; g.font = `700 62px ${FONT}`; g.fillText('GO', 296, 186);
  g.fillStyle = '#a8141b'; g.fillRect(0, 264, 512, 64); g.fillStyle = '#ffffff'; g.font = `700 36px ${FONT}`; g.fillText('EMERGENCY EXIT  ·  PUSH', 256, 298, 484);
  g.fillStyle = '#b3151c'; g.fillRect(0, 336, 512, 128); g.fillStyle = '#ffffff'; g.fillRect(8, 344, 496, 3); g.font = `700 46px ${FONT}`; g.fillText('Emergency Exit', 256, 386, 480); g.font = `600 27px ${FONT}`; g.fillText('Alarm will sound', 256, 432, 480);
}
/** The arms of all ways through, in a mesh of their own (n of them with v corners each, one after the other). turn(i, t): t from 0 to 1 is a third of a turn in the way in; what is not turned rests. */
export function createArms(meshes, hubs) {
  const G = meshes.map((m) => { const p = m.geometry.attributes.position, n = m.geometry.attributes.nt; return { p, n, p0: p.array.slice(), n0: n.array.slice(), v: p.count / hubs.length }; }), now = hubs.map(() => 0), a = [0, 0, 0], b = [0, 0, 0];
  const set = (i, t) => { if (Math.abs(now[i] - t) < 1e-4) return; now[i] = t; const [x, y, z] = hubs[i], w = (t * Math.PI * 2) / 3; for (const { p, n, p0, n0, v } of G) { for (let k = i * v; k < (i + 1) * v; k++) { spin([p0[k * 3] - x, p0[k * 3 + 1] - y, p0[k * 3 + 2] - z], w, a); p.array[k * 3] = a[0] + x; p.array[k * 3 + 1] = a[1] + y; p.array[k * 3 + 2] = a[2] + z; spin([n0[k * 4], n0[k * 4 + 1], n0[k * 4 + 2]], w, b); for (let e = 0; e < 3; e++) n.array[k * 4 + e] = Math.max(-127, Math.min(127, Math.round(b[e]))); } p.needsUpdate = n.needsUpdate = true; } };
  return { meshes, hubs, /** T: how far each of them is turned, by number */ turn(T) { for (let i = 0; i < hubs.length; i++) { const t = T[i] ?? 0; set(i, t > 0 && t < 1 ? t : 0); } }, now };
}
/** How far somebody at s (metres past the line of the arms) has pushed them. */
export const pushed = (s) => Math.max(0, Math.min(1, (s + 0.24) / 0.52));
