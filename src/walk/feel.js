// How it feels to have a body: numbers and small springs that player.js, controls.js and play/buzz.js share. Nothing here knows three.js or the page, so tests ask the same functions.
import { settings } from '../settings.js';
const { abs, cos, exp, hypot, max, min, sin, PI } = Math, clamp = (x, a, b) => max(a, min(b, x));
const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

settings.register({ key: 'cam', label: 'Camera moves', kind: 'choice', default: () => (calm ? 'none' : 'some'), options: [['none', 'None'], ['some', 'Some'], ['full', 'Full']], group: 'Feel', note: 'How much the picture goes with your steps, your landings and with what hits you.' });
settings.register({ key: 'buzz', label: 'Vibration', kind: 'switch', default: !calm, group: 'Feel', note: 'Phones and gamepads that can do it.' });
let much = 1; const read = () => { much = { none: 0, some: 1, full: 1.6 }[settings.get('cam')] ?? 1; }; read(); settings.on('cam', read);
/** How much the camera may move by itself: 0 not at all, 1 as built, 1.6 full. */
export const moves = () => much;

/** A stick: what the thumb does (x, y in -1 .. 1) without the slack in the middle and without a jump where that ends. Writes [x, y] with a length of 0 .. 1. */
export function stick(x, y, out = [0, 0]) { const l = hypot(x, y), r = clamp((l - 0.12) / 0.83, 0, 1); out[0] = l > 1e-6 ? (x / l) * r : 0; out[1] = l > 1e-6 ? (y / l) * r : 0; return out; }
/** Metres a second on foot for a stick pushed r of the way: a stroll, a walk, and near the rim a jog. on: whether he jogs already (some slack, so that a thumb at the border does not flicker). */
export const JOG = 0.9, stroll = (r, on = false) => (r > (on ? 0.8 : JOG) ? 2.6 + 0.6 * clamp((r - 0.8) / 0.2, 0, 1) : 0.7 + 1.05 * min(1, r / 0.85));
/** The right stick turns slowly near the middle and fast at the rim; held there, faster still. t: seconds at the rim so far. Radians a second. */
export const sweep = (r, t = 0) => (r > 0 ? r ** 1.7 * (3.2 + clamp((t - 0.25) / 0.4, 0, 1)) : 0);

// How fast people walk on a slope they do not mind (rise over run, up is positive), as shares of their pace on the flat: after Tobler's rule, milder, as nobody wants to wait for his own legs in a game
const S = [-0.6, -0.4, -0.25, -0.15, -0.05, 0, 0.05, 0.1, 0.15, 0.25, 0.4, 0.6], F = [0.5, 0.64, 0.8, 0.93, 1.05, 1, 0.94, 0.87, 0.8, 0.68, 0.55, 0.45];
export function pace(s) { if (!(s > S[0])) return F[0]; for (let i = 1; i < S.length; i++) if (s <= S[i]) return F[i - 1] + ((F[i] - F[i - 1]) * (s - S[i - 1])) / (S[i] - S[i - 1]); return F[F.length - 1]; }

/** The head while walking: it is lowest just after a foot has come down (in a run while the foot carries) and over that foot in the middle of the step. ph: share of the way from one left step to the next, v: metres a second. Writes [up, left (metres), roll (radians, positive leans right)]. */
export function bob(ph, v, out = [0, 0, 0]) {
  const run = clamp((v - 2.2) / 0.9, 0, 1), up = v < 1.75 ? 0.0073 * v + min(v, 1) * 0.0012 : v < 3 ? 0.014 + (v - 1.75) * 0.008 : 0.024 + (v - 3) * 0.0033, low = 0.045 + 0.115 * run, side = up * 0.6;
  out[0] = -min(0.034, up) * cos(4 * PI * (ph - low)); out[1] = side * cos(2 * PI * (ph - 0.29 + 0.1 * run)); out[2] = -(0.0026 + 0.0035 * run) * min(1, v / 1.1) * cos(2 * PI * (ph - 0.29 + 0.1 * run)); return out;
}

/** What knocks the camera about: a spring for each of three directions, worked out in steps of 1/240 s, so that a slow frame shows the same movement as a fast one. */
export class Knock {
  constructor() { this.x = this.y = this.z = this.vx = this.vy = this.vz = 0; this.left = 0; }
  /** metres a second */
  hit(x, y, z) { this.vx = clamp(this.vx + x, -1, 1); this.vy = clamp(this.vy + y, -1, 1); this.vz = clamp(this.vz + z, -4.6, 2); }
  /** Coming down at v metres a second: the picture goes down by up to 12 cm and comes back once. */
  land(v) { this.hit(0, 0, -min(4.4, 0.64 * max(0, v - 0.6))); }
  update(dt) {
    this.left = min(0.1, this.left + dt); const h = 1 / 240; for (; this.left >= h; this.left -= h) { this.vx += (-256 * this.x - 19.2 * this.vx) * h; this.vy += (-256 * this.y - 19.2 * this.vy) * h; this.vz += (-484 * this.z - 19.8 * this.vz) * h; this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h; }
    if (abs(this.x) + abs(this.y) + abs(this.z) < 1e-5 && abs(this.vx) + abs(this.vy) + abs(this.vz) < 1e-4) this.x = this.y = this.z = this.vx = this.vy = this.vz = 0; return this;
  }
}
/** A hand that is pushed: seeded trembling for blows and engines that fades by itself; x and z of the camera in metres. */
export const tremble = (t, k) => [(sin(t * 61) + 0.6 * sin(t * 97 + 1)) * 0.018 * k * k, (sin(t * 47 + 2) + 0.6 * sin(t * 83)) * 0.018 * k * k];
/** One step nearer, the same for slow and fast frames. */
export const damp = (r, dt) => 1 - exp(-r * dt);
