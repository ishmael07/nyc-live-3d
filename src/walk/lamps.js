// Street lamps, lit shop windows and the big screens of Times Square as one small picture seen from above. Every material reads it, so hundreds of lights cost three texture reads.
// Three tiles lie on top of each other: what lamps and screens give to level ground, in colour | from which side that light comes and how much of it runs level: walls, faces and cars live on it | shop windows, doorways and other low lights, with their side.
// The strongest few near the player are handed to the shaders one by one as well: lamps and screens (slots, with real shadows, see gfx/atlas.js) and the nearest shop fronts (long low areas of light, see gfx/lamplight.js).
// Numbers: 1 = 4 lux. Under a lamp of an avenue lie 26 lux, between two of them 3 to 6, on the sidewalk before a bright shop 40 to 80.
import * as THREE from 'three';
import { W } from './shade.js';
import { NIGHT } from './gfx/lamplight.js';
import { AD, KERBW } from './ground/pits.js';

/** The pool of a lamp nobody knows more about, by distance as a share of its radius R: full to a quarter, half at 0.4, nothing at 1.1. poolAt() in gfx/lamplight.js is the same curve. */
export const pool = (q) => { const a = (q * 2.5) ** 4, t = Math.max(0, Math.min(1, (q - 0.6) / 0.5)); return (1 / (1 + a)) * (1 - t * t * (3 - 2 * t)); };
export const POOL = 1, STRETCH = [0.8, 1.12]; // how bright the middle is; along the road the pool is longer than across it
export const TOWN = [1.17, 1, 0.74]; // the colour of all the lights around the player together: the white of the picture follows it (view.js)
/** How bright a cobra head shines towards a place on the ground, 1 straight down. x along its road, y towards the middle of the road (negative: behind the pole), both in lamp heights. The LED heads of the city throw a wide wing along the road,
 *  brightest 60 degrees out, some light across it, little into the houses behind, and next to nothing above 75 degrees (types II and III of the IES). cobra() in gfx/lamplight.js is the same. */
export const cobra = (x, y) => { const a = x * x, b = y * y, r = y > 0, c = b / 0.36; return ((1 + (0.9 * a) / (1 + 0.3 * a * a) + (r ? (0.35 * b) / (1 + 0.5 * b * b) : 0)) / (1 + (a / 7.3) ** 3)) * ((r ? 1 : 0.3 + 0.7 / (1 + c * c)) / (1 + (b / (r ? 3.4 : 2.6)) ** 3)); };
/** The same for lanterns and bishop's crooks: round and soft. r2: square of the distance in lamp heights. */
export const round = (r2) => (1 + (1.15 * r2) / (1 + 0.3 * r2)) / (1 + (r2 / 14) ** 2);
const HEAD = 11; // lights without a direction that reach farther than this hang on a post; the others are small things: kiosks, entrances, tubes under a scaffold
export const PANE = [0.45, 2.9]; // lower and upper edge of a shop window that says nothing else
/** Light of a screen wall at a place `f` metres before it and `s` metres past its end. wallAt() in gfx/lamplight.js is the same. */
export const wallShare = (f, s, R) => { const d = Math.sqrt(f * f + s * s); if (f < -1.5 || d >= R) return 0; const w = 1 - (d * d) / (R * R); return ((w * w) / (1 + (d * d) / 200)) * (0.62 + 0.38 * Math.min(1, d / 9)) * (0.25 + (0.75 * Math.max(0, f + 1.5)) / (d + 1.5)); };
/** What a shop window gives to level ground f metres before the glass and s metres from its middle, as a share of its own brightness. w: half its width. An upright glowing strip worked out in full (the exact integral is met within 6 %), its ends
 *  as those of a line. 0.85 at one metre, 0.5 at two, 0.17 at four, 0.03 at eight. frontAt() in gfx/lamplight.js is the same. */
export const front = (f, s, w, z0 = PANE[0], z1 = PANE[1]) => (f > 0 && f < 12 ? ends(f, s, w) * f * (1 / Math.sqrt(f * f + z0 * z0) - 1 / Math.sqrt(f * f + z1 * z1)) : 0);
/** And to somebody who faces it, at the height of his chest: nearly three times as much. */
export const facing = (f, s, w) => (f > 0 && f < 12 ? ends(f, s, w) * (1.6 / Math.sqrt(f * f + 2.56) + 0.8 / Math.sqrt(f * f + 0.64)) : 0);
const ends = (f, s, w) => { const q = f * f, k = 0.8 * (q + 1), u = w + s, v = w - s; return Math.max(0, 0.7854 * (u / Math.sqrt(u * u + k) + v / Math.sqrt(v * v + k)) * Math.min(1, 2.5 - q / 57.6)); };
const lum = (l) => l[3] * 0.34 + l[4] * 0.52 + l[5] * 0.14, G = [0, 0, 0], post = (l) => !l[6] && !l[7] && l[2] > HEAD, roadLamp = (l) => post(l) && l[9] > 0 && !!(l[10] || l[11]);

/** What one light gives at (x, y): to level ground, and the flow of its light along the ground, x and y. The three numbers are always the same array. */
export function fall(l, x, y) {
  const dx = x - l[0], dy = y - l[1], R = l[2], nx = l[6], ny = l[7]; G[0] = G[1] = G[2] = 0;
  if (l[8]) { const f = dx * nx + dy * ny, t = dy * nx - dx * ny, s = Math.max(0, Math.abs(t) - l[8]) * Math.sign(t), e = wallShare(f, s, R); if (!e) return G; const d = Math.sqrt(f * f + s * s) + 1e-3, v = (e * Math.min(1.5, 0.35 + d / 11)) / d; G[0] = e; G[1] = -(f * nx - s * ny) * v; G[2] = -(f * ny + s * nx) * v; return G; }
  if (l[12]) { const f = dx * nx + dy * ny, s = dy * nx - dx * ny, w = l[12], e = front(f, s, w, l[13], l[14]); if (!e) return G; const o = s - Math.max(-w * 0.7, Math.min(w * 0.7, s)), v = facing(f, s, w) / Math.sqrt(f * f + o * o); G[0] = e; G[1] = -(f * nx - o * ny) * v; G[2] = -(f * ny + o * nx) * v; return G; }
  if (post(l)) {
    const h = l[9], m = 1.96 * R * R, q = dx * dx + dy * dy; if (!h) { const p = POOL * pool(Math.sqrt(q) / R); G[0] = p; G[1] = (-p * dx) / 6; G[2] = (-p * dy) / 6; return G; } if (q >= m) return G;
    const ux = l[10] || 0, uy = l[11] || 0, r2 = q / (h * h), e = ((ux || uy ? cobra((dx * ux + dy * uy) / h, (dx * uy - dy * ux) / h) : round(r2)) / ((1 + r2) * Math.sqrt(1 + r2))) * Math.min(1, 3 * (1 - q / m)); G[0] = e; G[1] = (-e * dx) / h; G[2] = (-e * dy) / h; return G;
  }
  const d = Math.sqrt(dx * dx + dy * dy); if (d >= R) return G; let w = 1 - d / R; w = ((w * w) / (1 + (d * d) / 30)) * 1.6; if (nx || ny) { const c = (dx * nx + dy * ny) / (d + 0.6); if (c < -0.5) return G; const s = Math.min(1, (c + 0.5) / 0.65); w *= s * s * (0.25 + 0.75 * Math.max(0, c)); } // no hard line where the front ends
  G[0] = w; G[1] = (-w * dx) / 2; G[2] = (-w * dy) / 2; return G;
}
/** Only what level ground gets. */
export const share = (l, x, y) => fall(l, x, y)[0];
const reach = (l) => (l[8] ? l[2] + l[8] : l[12] ? 12 + l[12] : post(l) ? l[2] * 1.4 : l[2]);

// ---- what others hand in, made fit
/** The light of a shop by its number 0..1 and, if known, the room behind its glass (ROOMS in city/front/rooms.js): the lamps are those in the pictures of the rooms (scripts/shops/rooms.py). */
export function shopTone(r, room = -1) {
  const u = r * 91.7 + 0.17, v = r * 47.3 + 0.61, q = ROOM[room]; let k = u - Math.floor(u), m = v - Math.floor(v); if (q) { k = Math.max(0, q[0] + 0.2 * (k - 0.5)); m = q[1] * (0.85 + 0.3 * m); } else m = 0.55 + 0.9 * m;
  return [(1.36 - 0.46 * k) * m, m, (0.5 + 0.62 * k) * m]; // from 2,700 K (k = 0) to 5,000 K (1), seen by a camera set to 4,000 K
}
// clothes, luxury, food, fast, cafe, bakery, bar, wine, deli, grocery, pharmacy, hair, nails, laundry, phone, hardware, books, flowers, home, gallery, office, gym, lobby, empty, and the hall behind the glass of a front door: how cool, how bright
const ROOM = [[0.25, 1], [0.25, 1.3], [0.15, 0.7], [0.5, 1.05], [0.2, 0.85], [0.25, 1], [0, 0.4], [0.2, 0.8], [0.85, 1.2], [0.85, 1.2], [0.9, 1.35], [0.5, 1.05], [0.5, 1.15], [0.85, 1.2], [0.85, 1.3], [0.5, 1.05], [0.25, 0.95], [0.5, 1], [0.25, 0.95], [0.5, 1.25], [0.5, 1], [0.8, 1], [0.2, 0.8], [0.8, 0.35], [0.1, 0.35]];
export const SHOP = 11; // how bright the windows are for the street before them
/** A shop front as a light: middle of the pane on the wall, direction along it and width as in the list of the houses. A sign that is a box of light throws its own colour down with it. */
export function frontOf(s, ox = 0, oy = 0) {
  const c = shopTone(s.seed, s.room ?? -1), top = Math.max(1.8, Math.min(s.awning ? 2.5 : 3.1, (s.h || 3.4) - 0.5)); if (s.kind === 'theatre') for (let i = 0; i < 3; i++) c[i] *= 3.2 - 0.5 * i; /* rows of warm bulbs under the marquee: 200 lux on the sidewalk */ if (s.board === 'l' && s.back >= 0 && !s.awning) for (let i = 0; i < 3; i++) c[i] = c[i] * 0.9 + 0.8 * (((s.back >> (16 - 8 * i)) & 255) / 255) ** 2;
  return [ox + s.x, oy + s.y, 9, c[0] * SHOP, c[1] * SHOP, c[2] * SHOP, s.ty, -s.tx, 0, 0, 0, 0, Math.max(0.7, s.w / 2 - 0.25), PANE[0], top];
}
/** A case with a lit picture on both sides, as kiosks and bus shelters have them: two small fronts back to back. a: where one of them looks, half: half its width, z0 and z1: its edges above the road, k: 1 = 200 cd/m2, c: its colour. */
export const lightBox = (x, y, a, { half = 0.35, z0 = 1.38, z1 = 2.88, off = 0.16, k = 1, c = [0.88, 1, 1.16] } = {}) => [a, a + Math.PI].map((t) => { const nx = Math.cos(t), ny = Math.sin(t); return [x + nx * off, y + ny * off, 9, c[0] * 33 * k, c[1] * 33 * k, c[2] * 33 * k, nx, ny, 0, 0, 0, 0, half, z0, z1]; });
/** What shines at the street entrances of the subway: the milk-glass globes on their posts and the lit advertising columns. The tubes in the passage light only the stairs themselves (stairs.js): the edge of the sidewalk hides them from the street. list: { x, y, h, k, f } as in doors.js, h points down the stairs, f its measure (ground/pits.js); kinds and sizes of the others as in live/entrances.js. */
export function entranceLights(list) {
  const o = [], BALL = [1.1, 1.35, 1.05]; for (const { x, y, h, k, f, w } of list) { const c = Math.cos(h), s = Math.sin(h), at = (a, b) => [x + c * a - s * b, y + s * a + c * b];
    if (f) { const b = f.half + KERBW / 2; if (!f.gate) for (const v of [b, -b]) o.push([...at(0.1 - f.L / 2, v), 6, ...BALL, 0, 0]); if (f.ad) o.push(...lightBox(...at((AD[0] + AD[1] - f.L) / 2, f.ad * (f.W / 2 + AD[2])), h + Math.PI / 2, { half: 0.41, z0: 1.12, z1: 2.4, off: AD[3] + 0.02, k: 0.8 })); }
    else if (k === 0) { for (const b of [0.96, -0.96]) o.push([...at(-2.35, b), 6, ...BALL, 0, 0]); o.push([...at(-2.1, 0), 9, 5.2, 5.6, 5.4, -c, -s, 0, 0, 0, 0, 0.8, 0.15, 1.1]); } // the mouth of the stairs as a low bright opening
    else if (k === 1) o.push([...at(0, 0), 6, 2.2, 2.4, 2.4, 0, 0]); else if (k === 2 && w > 0) o.push([...at(-0.12, 0), 9, 6.4, 6.2, 5.5, -c, -s, 0, 0, 0, 0, w / 2, 0.15, 2.57]); /* the lit passage in the front of a house */ else if (k === 2 && h) for (const a of [1.15, -1.15]) o.push([...at(a, 0), 6, ...BALL, 0, 0]); else if (k === 3) o.push([...at(1.2, 0), 7, 2, 1.95, 1.7, 0, 0]); } return o;
}
/** Shop windows used to come as one point for every five metres, 0.3 m before the wall: points in a row with the same number are one long pane. And the lanterns of the parks stand lower and closer to their post than their record says. */
export function fit(L) {
  const out = []; let run = null; const flush = () => {
    if (!run) return; const gap = run.length > 1 ? Math.hypot(run[1][0] - run[0][0], run[1][1] - run[0][1]) : 0; for (let i = 0; i < run.length; ) {
      let j = i; while (j + 1 < run.length && run[j + 1][3] === run[i][3]) j++; const a = run[i], b = run[j], n = j - i + 1, step = n > 1 ? Math.hypot(b[0] - a[0], b[1] - a[1]) / (n - 1) : gap ? Math.min(gap, 7) : 4.4, w = Math.max(0.7, (n * step) / 2 - 0.25), c = shopTone(Math.max(0, Math.min(1, a[3] - 2.7))); out.push([(a[0] + b[0]) / 2 - a[6] * 0.3, (a[1] + b[1]) / 2 - a[7] * 0.3, 9, c[0] * SHOP, c[1] * SHOP, c[2] * SHOP, a[6], a[7], 0, 0, 0, 0, w, ...PANE]); i = j + 1;
    } run = null;
  };
  for (const l of L) {
    if (!l[8] && !l[12] && (l[6] || l[7])) { const p = run?.at(-1); if (p && (Math.abs(p[6] - l[6]) + Math.abs(p[7] - l[7]) > 0.02 || Math.abs((l[0] - p[0]) * l[6] + (l[1] - p[1]) * l[7]) > 0.4 || Math.hypot(l[0] - p[0], l[1] - p[1]) > 9)) flush(); (run ||= []).push(l); continue; } flush();
    if (post(l) && l[9] === 6.6 && l[2] === 13) { const q = [...l]; q[0] -= l[11] * 0.5; q[1] += l[10] * 0.5; q[9] = 3.35; q[10] = q[11] = 0; out.push(lantern(q)); } else if (post(l) && l[9] > 0 && l[9] < 6) out.push(lantern([...l])); else out.push(roadLamp(l) ? [...l] : l); // a copy: its colour is worked out here
  } flush(); return out;
}

/** Lanterns of the parks and bishop's crooks are never two alike: another lamp in each, glass that has yellowed or was wiped last week. From two thirds to a quarter more than their record says; most have warm diodes now, a few still sodium. */
function lantern(l) { const h = mix32(Math.floor(l[0] * 2), Math.floor(l[1] * 2), 0x1b873593), a = (h & 1023) / 1023, b = ((h >>> 10) & 1023) / 1023, m = lum(l) * (0.68 + 0.58 * a), c = sodium(l[0], l[1]) ? SODIUM : [1.33 - 0.2 * b, 0.93 + 0.04 * b, 0.46 + 0.32 * b]; for (let i = 0; i < 3; i++) l[3 + i] = m * c[i]; return l; }

/** Every street lamp has an eye of its own for the light of the sky. At a tenth of what a sunny street has left after sunset the first one burns, a quarter of an hour later the last, and in the morning they go out a little brighter than they came: the height of the sun, in degrees, below which the lamp at (x, y) burns. */
export const sensor = (x, y) => { let h = Math.imul(Math.floor(x / 12), 0x9e3779b1) ^ Math.imul(Math.floor(y / 12), 0x85ebca77); h ^= h >>> 15; h = Math.imul(h, 0xc2b2ae3d); h ^= h >>> 13; return -1.5 - (2.6 * (h >>> 8)) / 16777216; }; // x, y: the foot of its post. By squares of 12 m and in whole numbers, so that the card comes to the very same lamp.
/** What those eyes see now, for the glass of the lamps in things/material.js: height of the sun as it seems to them, and how many degrees pass while a lamp comes up. */
export const EYES = { value: new THREE.Vector2(-90, 0.006) };
const mix32 = (x, y, s) => { let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ s; h ^= h >>> 15; h = Math.imul(h, 0xc2b2ae3d); return (h ^ (h >>> 13)) >>> 0; };
/** The city changed its quarter of a million street lamps to diodes between 2013 and 2017. Here and there an orange one with sodium still burns: a lamp that was overlooked (one in seventy), or all of a block whose posts belong to somebody else (one in fifty). x, y: the foot of the post. The same sum stands in GLSL_SENSOR for its glass. */
export const sodium = (x, y) => (mix32(Math.floor(x / 12), Math.floor(y / 12), 0x5bd1e995) & 1023) < 14 || (mix32(Math.floor(x / 170), Math.floor(y / 170), 0x27d4eb2f) & 1023) < 20;
export const SODIUM = [1.52, 0.86, 0.19]; // its colour for a camera set to 4,000 K, as bright to the eye as 1, 1, 1
export const GLSL_SENSOR = /* glsl */ `float sensor(vec2 p){ ivec2 c=ivec2(floor(p/12.)); uint h=(uint(c.x)*0x9e3779b1u)^(uint(c.y)*0x85ebca77u); h^=h>>15; h*=0xc2b2ae3du; h^=h>>13; return -1.5-2.6*float(h>>8)/16777216.; }
bool sodium(vec2 p){ ivec2 c=ivec2(floor(p/12.)), b=ivec2(floor(p/170.)); uint h=(uint(c.x)*0x9e3779b1u)^(uint(c.y)*0x85ebca77u)^0x5bd1e995u, g=(uint(b.x)*0x9e3779b1u)^(uint(b.y)*0x85ebca77u)^0x27d4eb2fu; h^=h>>15; h*=0xc2b2ae3du; h^=h>>13; g^=g>>15; g*=0xc2b2ae3du; g^=g>>13; return (h&1023u)<14u||(g&1023u)<20u; }`;
const seemsTo = (env) => env.altDeg - 1.7 * (env.cloud || 0) ** 2 - (env.az > -Math.PI / 2 && env.az < Math.PI / 2 ? 0.4 : 0), warmUp = (env) => 0.006 * (env.pace || 1); // in the east the sun is on its way up
/** 0 off, 1 on, between them the second in which its diodes come up. env: as in env.js, cloud: a closed sky is five times darker, which is as if the sun stood 1.7 degrees lower. */
export const burning = (env, x, y) => Math.max(0, Math.min(1, (sensor(x, y) - seemsTo(env)) / warmUp(env)));
/** Once a frame, from light.js: the pools under the lamps follow the same eyes as their glass. */
export const lookUp = (env) => { EYES.value.set(seemsTo(env), warmUp(env)); }, lit = (l) => (post(l) && !l[8] && l[9] ? Math.max(0, Math.min(1, (sensor(l[0] - 2.2 * (l[11] || 0), l[1] + 2.2 * (l[10] || 0)) - EYES.value.x) / EYES.value.y)) : 1);
/** Drivers switch on one after another too, some long before sunset, most with it; many cars do it by themselves. id: any number that stays with the car. */
export const driving = (env, id = 1) => { const h = (id * 0.618) % 1; return Math.max(0, Math.min(1, (4 - 6 * h * h - (env.altDeg - 4 * (env.cloud || 0) ** 2)) * 4)); };

/** How many rooms burn at an hour of the night (New York, 0 to 24), as a share of the fullest evening: [homes, offices]. People come home at six, most are up at nine and few at three; offices empty from six on and keep what cleaners and late workers need. */
export const awake = (hour) => [HOMES, OFFICES].map((C) => { const h = ((hour % 24) + 24) % 24; let i = 1; while (C[i][0] < h) i++; const [a, p] = C[i - 1], [b, q] = C[i]; return p + ((q - p) * (h - a)) / (b - a); });
const HOMES = [[0, 0.55], [1, 0.34], [2.5, 0.16], [4.5, 0.12], [6, 0.36], [7.5, 0.7], [9, 0.5], [16, 0.5], [18, 0.88], [20, 1], [22, 0.93], [23, 0.78], [24, 0.55]], OFFICES = [[0, 0.34], [2, 0.22], [5, 0.2], [7, 0.6], [9, 1], [18, 1], [19.5, 0.78], [21, 0.55], [23, 0.4], [24, 0.34]];
const MOOD3 = [1, 1, 1];
/** What a column of screens shows at this moment, against its mean: a factor for each colour. l.pics: for each screen its area, its number and the mean colours of its two pictures (billboards.js); they take turns exactly as turn() draws them there. */
export function mood(l, time, o = [1, 1, 1]) {
  const hs = (a) => { const v = Math.sin(a * 91.7) * 4375.5; return v - Math.floor(v); }; let r = 0, g = 0, b = 0, R = 1e-4, G = 1e-4, B = 1e-4;
  for (const [area, n, p, q] of l.pics) { const T = time / (9 + 7 * hs(n)) + hs(n * 3.1) * 2, i = Math.floor(T), t = Math.min(1, (T - i) / 0.075), k = t * t * (3 - 2 * t), a0 = i % 2 === 0 ? k : 1 - k, a = a0 + (1 - a0) * W.uHi.value.x; /* from above all show their first picture */ r += area * (q.r + (p.r - q.r) * a); g += area * (q.g + (p.g - q.g) * a); b += area * (q.b + (p.b - q.b) * a); R += (area * (p.r + q.r)) / 2; G += (area * (p.g + q.g)) / 2; B += (area * (p.b + q.b)) / 2; }
  o[0] = r / R; o[1] = g / G; o[2] = b / B; return o;
}

export function createLamps({ low }) {
  const N = low ? 128 : 256, SPAN0 = low ? 200 : 300, T = N * N * 4, data = new Float32Array(T * 3), half = new Uint16Array(T).fill(0), all = new Uint16Array(T * 3).fill(0), flat = { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true };
  const tex = Object.assign(new THREE.DataTexture(half, N, N, THREE.RGBAFormat, THREE.HalfFloatType), flat), map = Object.assign(new THREE.DataTexture(all, N, N * 3, THREE.RGBAFormat, THREE.HalfFloatType), flat), sets = new Map(); W.uLamp.value = tex; NIGHT.uLampM.value = map; NIGHT.uLampN.value = 0.5 / N; let cx = 1e9, cy = 0, dirty = false, job = null, SPAN = SPAN0; // tex: colour alone, all together, for whoever wants no more (the rain)
  // ---- the lights that throw shadows: the best few for where one stands. A new one comes in softly, so that no shadow jumps
  const SLOTS = low ? 1 : 4, slots = Array.from({ length: SLOTS }, () => ({ l: null, k: 0, out: false })), strong = [], panes = []; let strongAt = '', count = 0, pickAt = -1, lx = 1e9, ly = 0, lt = 0;
  const same = (a, b) => a === b || (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
  const worth = (l, x, y) => { const d = Math.max(0, Math.hypot(l[0] - x, l[1] - y) - (l[8] ? 12 : 0)); return (lum(l) * (l[8] ? 0.8 : 1)) / (1 + (d * d) / 90); };
  function pick(x, y, t) {
    const best = []; for (const l of strong) { if (Math.abs(l[0] - x) > 45 || Math.abs(l[1] - y) > 45) continue; let w = worth(l, x, y); if (slots.some((s) => s.l && !s.out && same(s.l, l))) w *= 1.35; best.push([w, l]); } best.sort((a, b) => b[0] - a[0]);
    let walls = 0; const want = []; for (const [w, l] of best) { if (want.length >= SLOTS || w < best[0][0] * 0.04) break; if (l[8] && ++walls > Math.max(1, SLOTS >> 1)) continue; want.push(l); } keep(slots, want);
  }
  function keep(S, want) {
    for (const s of S) if (s.l) { const k = want.findIndex((l) => same(l, s.l)); if (k < 0) s.out = true; else { s.l = want[k]; s.out = false; want.splice(k, 1); } }
    for (const s of S) if (!s.l && want.length) { s.l = want.shift(); s.k = 0; s.out = false; }
  }
  // ---- the shop fronts next to the player, each a long low area of light of its own. `moving`: fronts that drive past, the lit sides of buses
  const FRONTS = low ? 2 : 4, fronts = Array.from({ length: FRONTS }, () => ({ l: null, k: 0, out: false })), moving = [];
  const away = (l, x, y) => { const dx = x - l[0], dy = y - l[1], f = dx * l[6] + dy * l[7], s = Math.max(0, Math.abs(dy * l[6] - dx * l[7]) - l[12]); return Math.hypot(f < 0 ? f * 3 : f, s); };
  function pickFronts(x, y) {
    const best = [], see = (l) => { if (Math.abs(l[0] - x) > 40 || Math.abs(l[1] - y) > 40) return; const d = away(l, x, y); if (d > 26) return; let w = (lum(l) * Math.min(1, 0.4 + l[12] / 4)) / (1 + (d * d) / 40); if (fronts.some((s) => s.l && !s.out && same(s.l, l))) w *= 1.4; best.push([w, l]); }; for (const l of panes) see(l); for (const l of moving) see(l);
    best.sort((a, b) => b[0] - a[0]); keep(fronts, best.slice(0, FRONTS).map((q) => q[1]));
  }
  const ease = (S, dt) => { for (const s of S) if (s.l) { s.k = Math.max(0, Math.min(1, s.k + (s.out ? -dt : dt) * 2.5)); if (s.out && !s.k) s.l = null; } };
  function serve(x, y, on, dt, t) {
    if (on <= 0) { for (const s of slots) { s.l = null; s.k = 0; } for (const s of fronts) { s.l = null; s.k = 0; } api.square = 0; W.uLn.value = 0; NIGHT.uFrN.value.x = 0; return; }
    if (t - pickAt > 0.4 || t < pickAt || Math.hypot(x - lx, y - ly) > 6) { pickAt = t; lx = x; ly = y; if (strongAt !== `${count}`) { strongAt = `${count}`; strong.length = panes.length = 0; for (const L of sets.values()) for (const l of L) if (l[8] || post(l)) strong.push(l); else if (l[12]) panes.push(l); } pick(x, y, t); pickFronts(x, y); let e = 0; for (const l of strong) if (l[8]) e += lum(l) * share(l, x, y); api.square = Math.min(1, Math.max(0, (e - 2) / 10)) * Math.min(1, on); }
    let n = 0; ease(slots, dt); slots.forEach((s, i) => {
      const l = s.l, c = W.uLc.value[i]; if (!l || !s.k) { c.set(0, 0, 0, 0); return; } n = i + 1;
      const z = l[9] || (l[8] ? 13 : l[2] > 16 ? 8.9 : 3.7); W.uLs.value[i].set(l[0], l[1], z, l[2]); c.set(l[3], l[4], l[5], s.k * lit(l)); if (l.pics) { mood(l, W.uTime.value, MOOD3); NIGHT.uLm.value[i].set(MOOD3[0], MOOD3[1], MOOD3[2], 1); } else NIGHT.uLm.value[i].set(1, 1, 1, 1); if (l[8]) W.uLd.value[i].set(l[6], l[7], 0, l[8]); else W.uLd.value[i].set(l[10] || l[11] ? l[10] : 1, l[11] || 0, l[10] || l[11] ? 1 : l[9] ? 2 : 0, 0); // z: 1 a cobra head over its road, 2 a round lantern, 0 a lamp nobody knows more about
    }); W.uLn.value = n;
    n = 0; ease(fronts, dt); fronts.forEach((s, i) => { const l = s.l, c = NIGHT.uFc.value[i]; if (!l || !s.k) { c.set(0, 0, 0, 0); return; } n = i + 1; NIGHT.uFr.value[i].set(l[0], l[1], l[12], l[15] || 0); NIGHT.uFn.value[i].set(l[6], l[7], l[13], l[14]); c.set(l[3], l[4], l[5], s.k); }); NIGHT.uFrN.value.x = n; // uFr.w: 1 for a front that is not in the picture (it drives)
  }
  // ---- 4,000 K and 26 lux on an avenue, 3,000 K and 17 lux in a street of homes: a lamp with shop fronts around it stands on an avenue
  const burnt = []; let eyesAt = 0, eyesOf = -4.2; /* the street lamps of the picture and how they burned when it was painted: at dusk it is painted again whenever one of them has come on */ let dressAt = -1; function dress() {
    if (dressAt === count) return; dressAt = count; const P = [], Q = []; for (const L of sets.values()) for (const l of L) if (l[12]) P.push(l); else if (roadLamp(l)) Q.push(l);
    for (const l of Q) { let a = 0; for (const p of P) if ((p[0] - l[0]) ** 2 + (p[1] - l[1]) ** 2 < 900) a += 2 * p[12]; const k = Math.max(0, Math.min(1, (a - 6) / 16)), m = (l[15] ||= lum(l)) * (0.757 + 0.366 * k) * (0.92 + 0.16 * Math.abs(Math.sin(l[0] * 12.9 + l[1] * 7.7))); const c = sodium(l[0] - 2.2 * l[11], l[1] + 2.2 * l[10]) ? SODIUM : null; l[3] = m * (c ? c[0] : 1.257 - 0.172 * k); l[4] = m * (c ? c[1] : 0.952 + 0.034 * k); l[5] = m * (c ? c[2] : 0.552 + 0.296 * k); }
  }
  const api = {
    square: 0, // 0..1: how far one stands in the light of great screens; the eye closes for them (film.js)
    /** From high above one sees twice as far as on foot, and no lamp may stand there without its light: the same picture for twice the width. The old one stays until the new one is painted. */
    get wide() { return SPAN > SPAN0; }, set wide(v) { const s = v ? SPAN0 * 2 : SPAN0; if (s !== SPAN) { SPAN = s; job = null; dirty = true; } },
    slots, fronts, moving, panes, // panes: every shop front that shines, for the streaks on wet ground
    /** lights: [x, y, radius, r, g, b, nx, ny]; with a direction the light only falls in front (a window). A ninth number makes it a wall of light that reaches that far to both sides: it fades much more slowly than a point does.
     *  Then: height of the lamp, and the direction of its road (two numbers), along which the pool is drawn out. Then, for a shop front: half its width, its lower and its upper edge (see frontOf). */
    add(key, lights) { sets.set(key, fit(lights)); dirty = true; count++; }, drop(key) { if (sets.delete(key)) { dirty = true; count++; } },
    update(x, y, on) {
      const t = performance.now() / 1000, took = Math.min(1000, (t - lt) * 1000); serve(x, y, on, Math.max(0, Math.min(0.2, t - lt)), t); lt = t;
      W.uLampB.value.w = on; if (on <= 0) { if (job) { job = null; dirty = true; } return; } /* by day nobody reads the picture: it is painted when the first lamp comes on, and that one is still too weak to be missed */
      if (!job && !dirty && t - eyesAt > 0.5) { eyesAt = t; const a = Math.max(-4.2, Math.min(-1.4, EYES.value.x)); if (a !== eyesOf) { eyesOf = a; dirty = burnt.some((l) => Math.abs(lit(l) - l.on) > 0.3); } } if (!job && (dirty || Math.hypot(x - cx, y - cy) > SPAN * 0.14)) { dirty = false; eyesOf = Math.max(-4.2, Math.min(-1.4, EYES.value.x)); /* this picture is painted for these eyes, whoever asked for it */ dress(); const q = SPAN / N; job = { x: Math.round(x / q) * q, y: Math.round(y / q) * q, list: [], i: 0, j: 0, row: -1, sum: [0, 0, 0] }; data.fill(0); for (const L of sets.values()) for (const l of L) if (Math.abs(l[0] - x) < SPAN / 2 + reach(l) && Math.abs(l[1] - y) < SPAN / 2 + reach(l)) job.list.push(l); burnt.length = 0; for (const l of job.list) if (post(l) && !l[8] && l[9]) { l.on = lit(l); burnt.push(l); } }
      if (!job) return; const x0 = job.x - SPAN / 2, y0 = job.y - SPAN / 2, k = SPAN / N, bare = on > 0.1 && !(Math.hypot(x - cx, y - cy) < SPAN * 0.4), end = performance.now() + (bare ? Math.max(8, Math.min(60, took * 0.3)) : Math.max(1.6, Math.min(60, took * 0.1))); // a slice per frame: a tenth of what the last frame took, so that a slow computer has its light after as many seconds as a fast one. Where the picture does not reach yet the street is dark, and that must not last
      for (; job.i < job.list.length; job.i++) {
        if (performance.now() > end) return; const l = job.list[job.i], own = l.on ?? 1, lx2 = l[0], ly2 = l[1], r = l[3] * own, g = l[4] * own, b = l[5] * own; if (!own) continue; const Z = reach(l), i0 = Math.max(0, Math.floor((lx2 - Z - x0) / k)), i1 = Math.min(N - 1, Math.ceil((lx2 + Z - x0) / k)), j0 = Math.max(0, Math.floor((ly2 - Z - y0) / k)), j1 = Math.min(N - 1, Math.ceil((ly2 + Z - y0) / k)), m = lum(l) * own, scr = l[8] ? m : 0, tall = l[8] || post(l), rows = Math.max(8, Math.ceil(4000 / (i1 - i0 + 1)));
        for (let j = job.row < 0 ? j0 : job.row; j <= j1; j++) { if (j > j0 && j !== job.row && (j - j0) % rows === 0 && performance.now() > end) { job.row = j; return; } /* the light of a wall of screens reaches over half the picture */ for (let i = i0; i <= i1; i++) {
          const F = fall(l, x0 + (i + 0.5) * k, y0 + (j + 0.5) * k), w = F[0]; if (w <= 0) continue; const q = (j * N + i) * 4, o = tall ? q : q + 2 * T; data[o] += r * w; data[o + 1] += g * w; data[o + 2] += b * w; if (tall) { data[q + 3] += scr * w; data[q + T] += m * F[1]; data[q + T + 1] += m * F[2]; data[q + T + 2] += m * Math.sqrt(F[1] * F[1] + F[2] * F[2]); } else { data[q + T + 3] += m * F[1]; data[q + 2 * T + 3] += m * F[2]; }
        } }
        job.row = -1;
      }
      const half16 = THREE.DataUtils.toHalfFloat, S = job.sum, f16 = (v) => (v === 0 ? 0 : half16(Math.max(-900, Math.min(900, v))));
      for (; job.j < N; job.j++) { // into the numbers of the card, some rows at a time
        if ((job.j & 7) === 0 && performance.now() > end) return; for (let q = job.j * N * 4, e = q + N * 4; q < e; q += 4) {
          const r = data[q] + data[q + 2 * T], g = data[q + 1] + data[q + 2 * T + 1], b = data[q + 2] + data[q + 2 * T + 2]; S[0] += Math.min(r, 9); S[1] += Math.min(g, 9); S[2] += Math.min(b, 9); const own = data[q + 3] / (data[q] * 0.34 + data[q + 1] * 0.52 + data[q + 2] * 0.14 + 1e-4), a = data[q + 3] / (r * 0.34 + g * 0.52 + b * 0.14 + 1e-4);
          half[q] = f16(Math.min(r, 60)); half[q + 1] = f16(Math.min(g, 60)); half[q + 2] = f16(Math.min(b, 60)); half[q + 3] = f16(Math.min(1, a)); all[q] = f16(data[q]); all[q + 1] = f16(data[q + 1]); all[q + 2] = f16(data[q + 2]); all[q + 3] = f16(Math.min(1, own)); for (let c = 0; c < 4; c++) { all[q + T + c] = f16(data[q + T + c]); all[q + 2 * T + c] = f16(data[q + 2 * T + c]); }
        }
      }
      { const n = N * N, [r, g, b] = S, m = Math.min(1.6, (r + g + b) / 3 / n), t2 = (v) => (0.75 + 0.25 * Math.min(1.6, v / n / Math.max(m, 1e-4))) * (0.011 + 0.10 * m + 0.075 * m * m); if (g > 1) { TOWN[0] = r / g; TOWN[1] = 1; TOWN[2] = b / g; } W.uTown.value.set(t2(r), t2(g) * 0.94, t2(b) * 0.92); } // all the lights of the neighbourhood together make its glow: a side street is dark between its lamps, Times Square is not
      tex.needsUpdate = map.needsUpdate = true; W.uLampB.value.set(x0, y0, 1 / SPAN, on); cx = job.x; cy = job.y; job = null;
    },
    dispose() { tex.dispose(); map.dispose(); W.uLamp.value = null; NIGHT.uLampM.value = null; W.uLampB.value.w = 0; W.uLn.value = 0; NIGHT.uFrN.value.x = 0; },
  };
  return api;
}
