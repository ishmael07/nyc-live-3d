// Movements recorded from real people (Microsoft Rocketbox, MIT License; scripts/people/moves.py makes the files) for the two bodies of rig.js: every clip is the turn of each bone against the one it follows, seen
// from the rest pose. A clip is unpacked when somebody needs it for the first time. Until the files are here, and if they never come, the computed movement of rig.js goes on: everybody has to ask `clip` and live with null.
import { decompressSync } from 'fflate';
import { address } from '../assets/index.js';
import * as R from './rig.js';

const { N, B, FEET } = R, HX = N * 3, { sin, cos, min, max, floor, sqrt, abs } = Math, limit = (x, a, b) => (x < a ? a : x > b ? b : x), ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const CLIPS = { m: new Map(), f: new Map() }, V = new Float32Array(165); let clock = 0;
/** have: how many files have arrived (it grows, so that others notice); keys: numbers held unpacked. */
export const recorded = { have: 0, keys: 0 };

/** The part of a recording somebody can stay in, as shares of it, where the file does not say so: hands on the hips, a hand at the chin. */
const PART = { gestic_thoughtful_01: { m: [0.17, 0.7], f: [0.27, 0.64] }, gestic_listen_angry_01: { m: [0.16, 0.62] }, idle_angry_01: { f: [0.34, 0.56] }, idle_waiting_01: { f: [0.33, 0.6] } };
class Clip {
  constructor(i, step, data) { this.name = i.n; this.b = i.b; this.T = i.T; this.K = i.K; this.loop = !!i.loop; this.v = i.v || 0; this.S = this.v * i.T; this.e = i.e || null; this.up = i.up || null; this.go = i.go || null; this.hold = i.hold || PART[i.n]?.[i.b] || null; this.slip = /^sit_(down|stand)|^waiting_walk/.test(i.n) ? 0 : 1; /* there the way of the hips has got into the spine */ this.at_ = i.at; this.c = i.c; this.od = i.od; this.half = i.half; this.step = step; this.data = data; this.k = null; this.used = 0; this.D = 0; this.sole = null; this.foot = null; this.phone = /^cell_|^take_pic/.test(i.n); }
  /** Unpacks the keys: K rows of n whole numbers, one for each channel that moves at all. */
  open() {
    const { data: d, K, c } = this, list = []; for (let i = 0; i < c.length; i += 2) for (let j = 0; j < c[i + 1]; j++) list.push(c[i] + j); const n = list.length, k = new Int16Array(K * n), q = new DataView(d.buffer, d.byteOffset + this.at_, 416); this.mid = new Float32Array(208); for (let i = 0; i < 208; i++) this.mid[i] = q.getInt16(i * 2, true) / 32767;
    let i = this.at_ + 416; for (let x = 0; x < n; x++) { let v = 0, w = 0; for (let y = 0, at = x; y < K; y++, at += n) { let e = d[i++]; if (e === 128) { e = ((d[i] | (d[i + 1] << 8)) << 16) >> 16; i += 2; } else if (e > 127) e -= 256; if (this.od === 1) v += e; else { w += e; v += w; } k[at] = v; } }
    const [body, finger, hip, root, head] = this.step; this.list = Uint8Array.from(list); this.unit = Float32Array.from(list, (x) => (x < 66 ? body * (this.half ? 0.5 : 1) : x < 156 ? finger : x < 159 ? hip : x < 161 ? root : x < 162 ? head : hip * 2)); this.n = n; this.k = k; recorded.keys += k.length; if (this.e) feel(this); return this;
  }
  /** The pose at u, the share of the clip (0 .. 1; a loop goes on). Q: turns of all bones, M: shift of the hips x, y, z, then where the body itself has got to: x, y, heading. much: how far each bone strays from its middle place (1 as recorded). */
  at(u, Q, M, much = null) {
    if (!this.k) this.open(); this.used = clock; const { K, n, k, list, unit, mid, loop } = this; let x = loop ? (u - floor(u)) * K : limit(u, 0, 1) * (K - 1), i = min(floor(x), loop ? K - 1 : K - 2); x -= i; const a = (loop ? (i || K) - 1 : max(i - 1, 0)) * n, b = i * n, c = (loop ? (i + 1) % K : i + 1) * n, d = (loop ? (i + 2) % K : min(i + 2, K - 1)) * n;
    const w0 = 0.5 * x * (-1 + x * (2 - x)), w1 = 1 + 0.5 * x * x * (-5 + 3 * x), w2 = 0.5 * x * (1 + x * (4 - 3 * x)), w3 = 0.5 * x * x * (x - 1); V.fill(0); for (let j = 0; j < n; j++) V[list[j]] = (k[a + j] * w0 + k[b + j] * w1 + k[c + j] * w2 + k[d + j] * w3) * unit[j];
    for (let q = 0; q < N; q++) {
      const m = much ? much[q] : 1, x1 = V[q * 3] * m, y1 = V[q * 3 + 1] * m, z1 = V[q * 3 + 2] * m, l = x1 * x1 + y1 * y1 + z1 * z1, o = q * 4, x0 = mid[o], y0 = mid[o + 1], z0 = mid[o + 2], w = mid[o + 3]; if (l < 1e-10) { Q[o] = x0; Q[o + 1] = y0; Q[o + 2] = z0; Q[o + 3] = w; continue; }
      const t = sqrt(l), s = sin(t / 2) / t, e = cos(t / 2), f = x1 * s, g = y1 * s, h = z1 * s; Q[o] = w * f + x0 * e + y0 * h - z0 * g; Q[o + 1] = w * g - x0 * h + y0 * e + z0 * f; Q[o + 2] = w * h + x0 * g - y0 * f + z0 * e; Q[o + 3] = w * e - x0 * f - y0 * g - z0 * h;
    }
    for (let j = 0; j < 6; j++) M[j] = V[156 + j]; for (let j = 0; j < 3; j++) Q[R.SLIP + j] = V[162 + j] * this.slip; return this;
  }
  /** How far the hips are from where they are at rest, up or down, over the whole clip: how high somebody sits. */
  height() { let z = 0; for (let i = 0; i < 16; i++) { this.at((i + 0.5) / 16, Q0, M0); z += M0[2]; } return z / 16; }
}
/** A clip by its name in the library, for this body; the other body's if there is no other; null while it is not here. */
export const clip = (name, build = 'm') => CLIPS[build].get(name) || CLIPS[build === 'm' ? 'f' : 'm'].get(name) || null;
export const names = (build = 'm') => [...CLIPS[build].keys()];
/** Takes in one unpacked file. */
export function take(buffer) {
  const d = new Uint8Array(buffer), n = new DataView(buffer).getUint32(4, true); if (d[0] !== 78 || d[1] !== 89) throw new Error('No movements in this file'); const { step, clips } = JSON.parse(new TextDecoder().decode(d.subarray(8, 8 + n))), data = d.subarray(8 + n + (-(8 + n) & 3)); for (const c of clips) CLIPS[c.b].set(c.n, new Clip(c, step, data)); recorded.have++; return clips.length;
}
/** Fetches both files, the one with the steps first. Never throws: without them people move as computed. */
let loading = null;
export const load = () => (loading ||= (async () => { for (const f of ['moves.bin', 'moves2.bin']) try { const r = await fetch(address(`walk/people/${f}`)); if (!r.ok) throw new Error(`${f}: ${r.status}`); const z = await r.arrayBuffer(); take(await unzip(z)); } catch (e) { console.warn('Recorded movements are missing:', e.message); } })());
async function unzip(z) { if (new Uint8Array(z, 0, 2)[0] !== 31) return z; /* the server has unpacked it already */ try { return await new Response(new Response(z).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch { const d = decompressSync(new Uint8Array(z)); return d.buffer.slice(d.byteOffset, d.byteOffset + d.length); } }
/** Once a frame, dt: seconds since the last time: clips nobody has used for a minute and a half are packed again as soon as more than 12 MB lie about. */
export function tidy(dt) { clock += dt; if (recorded.keys < 6e6) return; for (const m of [CLIPS.m, CLIPS.f]) for (const c of m.values()) if (c.k && clock - c.used > 90) { recorded.keys -= c.k.length; c.k = null; } }

// ---------------------------------------------------------------- steps
const Q0 = R.turns(), Q1 = R.turns(), M0 = new Float32Array(6), P1 = R.pose();
/** Nobody walks like a clock: the right foot comes down a little before or after half of the way from one step of the left foot to its next, with a limp a long time before. half: at which share of the way. In a phase the left foot comes down at 0 and the right one at
 *  0.5; way() says which share of the way the body has come by then, phase() the other way round. */
export const way = (p, half) => (p < 0.5 ? 2 * half * p : half + 2 * (1 - half) * (p - 0.5)), phase = (d, half) => (d < half ? d / (2 * half) : 0.5 + (d - half) / (2 * (1 - half)));
/** What the engine has to know about a recorded step: D, the share of the cycle a foot stands; half: see way(); and for each foot where it stands, seen from the body when it comes down (x, y, turn), how far it is from there when it leaves the
 *  ground and when it comes down (a shoe settles and slips a little), and how high its sole is then. */
function feel(c) {
  const e = c.e; c.run = c.name.startsWith('run'); if (!c.run && e[0] > 0.5) e[0] = 0.004; const [rl, rs, ll] = e; c.D = c.run ? min(0.47, (ll + rl - rs) / 2) : max(0.53, (ll + rl + 1 - rs) / 2); c.half = rs; c.foot = [];
  for (let i = 0; i < 2; i++) {
    const g = FEET + i * 6, down = i ? rs : 0, off = i ? (c.run ? rl : rl + 1) : ll, at = (u) => { c.at(u, Q0, M0); R.soles(Q0, M0[0], M0[1], M0[2], P1, c.b); return [P1[g] + c.S * (u - down), P1[g + 1], P1[g + 4], P1[g + 2]]; }, some = [0.3, 0.4, 0.5, 0.6, 0.7].map((k) => at(down + (off - down) * k)), mid = [0, 1, 2].map((q) => some.map((v) => v[q]).sort((a, b) => a - b)[2]), a = at(off), z = at(down);
    c.foot.push({ x: mid[0], y: mid[1], turn: mid[2], off: [mid[0] - a[0], mid[1] - a[1], mid[2] - a[2], a[3]], on: [mid[0] - z[0], mid[1] - z[1], mid[2] - z[2], z[3]] });
  }
}
/** From phase p, where the left foot comes down at 0, leaves at D and the right one follows half a cycle later, to the time in the clip where the same happens. */
function when(c, p, D) { const [rl, rs, ll] = c.e; let a, b, x, y; if (c.run) { if (p < D) [a, b, x, y] = [0, D, 0, ll]; else if (p < 0.5) [a, b, x, y] = [D, 0.5, ll, rs]; else if (p < 0.5 + D) [a, b, x, y] = [0.5, 0.5 + D, rs, rl]; else [a, b, x, y] = [0.5 + D, 1, rl, 1]; } else if (p < D - 0.5) [a, b, x, y] = [0, D - 0.5, 0, rl]; else if (p < 0.5) [a, b, x, y] = [D - 0.5, 0.5, rl, rs]; else if (p < D) [a, b, x, y] = [0.5, D, rs, ll]; else [a, b, x, y] = [D, 1, ll, 1]; return x + ((p - a) / (b - a)) * (y - x); }
/** One clip at phase p: turns into Q, hips and feet into P. A foot that stands does not move and lies on the ground, whatever the recording says; what it is off by goes in and out while it is in the air. The clip runs a little faster and
 *  slower than the phase, but the body goes on evenly. half: when the right foot comes down, if that is not up to this clip alone. */
export function stepAt(c, p, D, Q, P, much = null, half = c.half) {
  p -= floor(p); const u = when(c, p, D), d = way(p, half), lag = c.S * (u - d); c.at(u, Q, M0, much); R.soles(Q, M0[0] + lag, M0[1], M0[2], P, c.b);
  for (let i = 0; i < 2; i++) {
    const f = c.foot[i], q = (p + i * 0.5) % 1, g = FEET + i * 6, lie = R.roll(P[g + 3]); if (q < D) { P[g] = f.x - c.S * (i ? (p < 0.5 ? d + 1 : d) - c.half : d); P[g + 1] = f.y; P[g + 2] = 0; P[g + 4] = f.turn; P[g + 5] = P[g + 3] > 0 ? lie : P[g + 5]; continue; }
    const s = (q - D) / (1 - D), a = 1 - ease(s / 0.6), b = ease((s - 0.4) / 0.6), k = 1 - ease(s / 0.2); P[g] += f.off[0] * a + f.on[0] * b; P[g + 1] += f.off[1] * a + f.on[1] * b; P[g + 2] = max(0, P[g + 2] - f.off[3] * (1 - s) - f.on[3] * s); P[g + 4] += f.off[2] * a + f.on[2] * b; if (P[g + 3] > 0) P[g + 5] += (lie - P[g + 5]) * k;
  } return P;
}
/** The walks and runs of one person, slow to fast. */
export const WALKS = {
  m: { easy: 'walk_stroll_02 walk_slow_01 walk_neutral_01 walk_neutral_03 walk_fast_02', calm: 'walk_stroll_01 walk_slow_02 walk_neutral_01 walk_neutral_03 walk_fast_02', cool: 'walk_stroll_02 walk_cool_01 walk_cool_02 walk_fast_02', brisk: 'walk_stroll_01 walk_slow_01 walk_neutral_03 walk_fast_01 walk_fast_02', old: 'walk_stroll_01 walk_slow_01 walk_slow_02 walk_neutral_03', hurt: 'walk_bruised', lame: 'run_injured run_fast_02', run: 'run_slow_02 run_neutral_01 run_neutral run_fast_02', hard: 'run_slow_01 run_neutral run_fast_01' },
  f: { easy: 'walk_stroll_02 walk_stroll_01 walk_slow_02 walk_neutral_01 walk_neutral_02 walk_fast_01 walk_fast_02', calm: 'walk_stroll_02 walk_slow_01 walk_neutral_03 walk_neutral_04 walk_fast_03 walk_fast_02', cool: 'walk_cool_02 walk_cool_01 walk_self-assured walk_neutral_02 walk_fast_03', brisk: 'walk_stroll_01 walk_neutral_01 walk_neutral_02 walk_fast_01 walk_fast_02', old: 'walk_stroll_02 walk_slow_01 walk_slow_02 walk_neutral_01', hurt: 'walk_stroll_02 walk_injured walk_bruised', lame: 'run_injured run_fast_01', run: 'run_slow_02 run_slow_01 run_neutral_02 run_neutral run_fast_01', hard: 'run_slow_02 run_neutral_01 run_neutral run_fast_01' },
};
/** Which of them somebody has, by a number of his own (0 .. 1) and his age. */
const MANNERS = ['calm', 'easy', 'brisk', 'calm', 'easy', 'brisk', 'easy', 'cool'];
export const manner = (seed, age = 0) => { if (age > 0.6) return 'old'; const x = sin(seed * 91.17 + 804.1) * 9631.7; return MANNERS[floor((x - floor(x)) * 7.999)]; };
const LADDER = { m: {}, f: {} };
const ladder = (b, name) => { const L = LADDER[b]; if (L[name]) return L[name]; const l = (WALKS[b][name] || name).split(' ').map((n) => CLIPS[b].get(n)); if (l.some((c) => !c)) return null; return (L[name] = l.sort((a, c) => a.v - c.v)); };
/** Whether the recordings of a way of walking are here. */
export const walks = (build, name) => !!ladder(build, name);
/** One person's own way: pick(v) finds the two recordings on both sides of a speed (metres a second for somebody of 1.78 m), then S: metres per cycle, D: share a foot stands, half: when the right one comes down, X: where each comes down, seen from the body, and pose(). null while the clips are not here. */
export function createSteps(build, name) {
  const L = ladder(build, name); if (!L) return null; for (const c of L) if (!c.k) c.open();
  const me = {
    name, a: L[0], b: L[0], k: 0, S: 1, D: 0.6, half: 0.5, X: [0.3, 0.3],
    pick(v) { let i = 0; while (i < L.length - 2 && v > L[i + 1].v) i++; const a = (me.a = L[i]), b = (me.b = L[min(i + 1, L.length - 1)]), k = (me.k = a === b ? 0 : limit((v - a.v) / (b.v - a.v), 0, 1) * (name === 'lame' ? 0.6 : 1) /* who is hurt and runs at full speed still limps */), s = a.S + (b.S - a.S) * k; me.S0 = s; me.S = v < a.v ? s * (max(v, 0.12) / a.v) ** 0.55 : v > b.v ? s * (v / b.v) ** (L.length > 2 ? 0.5 : 0.2) /* whoever limps takes quicker steps, not longer ones */ : s; me.D = a.D + (b.D - a.D) * k; me.half = (a.S * a.half * (1 - k) + b.S * b.half * k) / s; for (let i = 0; i < 2; i++) me.X[i] = a.foot[i].x * (1 - k) + b.foot[i].x * k; return me; },
    /** Turns into Q, hips and feet into P, at phase p, for a step of S metres. half: when the right foot comes down, if somebody else says so. */
    pose(p, S, Q, P, much = null, half = me.half) {
      const { a, b, k, D } = me; stepAt(a, p, D, Q, P, much, half); if (k > 0.004) { stepAt(b, p, D, Q1, P1, much, half); R.toward(Q, Q1, k); for (let i = HX; i < FEET + 12; i++) P[i] += (P1[i] - P[i]) * k; }
      const q = S / me.S0; if (abs(q - 1) > 0.002) { for (const g of [FEET, FEET + 6]) P[g] *= q; const x = (me.X[0] + me.X[1]) / 2, h = limit((1 - q * q) * x * x * 0.6, -0.05, 0.03); P[HX + 2] += h * (0.5 + 0.5 * cos(4 * Math.PI * (p - 0.04))); } // a longer step lowers the hips while both feet are down
      return P;
    },
  }; return me;
}

// ---------------------------------------------------------------- everything that goes by the clock
const Q2 = R.turns(), M2 = new Float32Array(6), P2 = R.pose();
/** Plays clips one after the other for one person. next(): the following clip, or [clip, from, to, mirrored] in shares of it, or nothing. Where one ends and the next begins they fade into each other. */
export function createPlayer(next, fade = 0.45) {
  const me = {
    c: null, u: 0, from: 0, to: 1, o: null, v: 0, w: 1, soft: fade, rate: 1, flip: false, flop: false, down: [true, true],
    /** Starts something at once, faded in over `soft` seconds. flip: left and right change places. */
    start(c, from = 0, to = 1, soft = fade, u = from, flip = false) { if (!c) return false; if (me.c && soft > 0) { me.o = me.c; me.v = me.u; me.w = 0; me.soft = soft; me.flop = me.flip; } else { me.o = null; me.w = 1; } me.c = c; me.u = u; me.from = from; me.to = to; me.flip = flip; return true; },
    stop() { me.c = me.o = null; me.w = 1; },
    /** dt seconds on; turns into Q, hips and feet into P, me.down: which foot stands. false: there is nothing to play. */
    play(dt, Q, P, much = null) {
      dt *= me.rate; if (me.c) me.u += dt / me.c.T; if (!me.c || me.u > me.to - (fade * 0.9) / me.c.T) { const n = next(me); if (n) { if (Array.isArray(n)) me.start(n[0], n[1], n[2], me.c ? fade : 0, n[1], n[3] ?? me.flip); else me.start(n, 0, 1, me.c ? fade : 0, 0, me.flip); } else if (!me.c) return false; }
      const c = me.c; one(c, me.u, Q, P, much, me.flip); for (let f = 0; f < 2; f++) me.down[f] = down(c, me.u, me.flip ? 1 - f : f);
      if (me.o) { me.w += dt / me.soft; me.v += dt / me.o.T; if (me.w >= 1) me.o = null; else { const k = 1 - ease(me.w); one(me.o, me.v, Q2, P2, much, me.flop); R.toward(Q, Q2, k); for (let i = HX; i < FEET + 12; i++) if (i < HX + 3 || i >= FEET) P[i] += (P2[i] - P[i]) * k; } } return true;
    },
  }; return me;
}
/** The phones of the recordings were small and thick: the right hand holds one of today, its thumb goes on typing. */
let fingers = null; function hold(Q) { if (!fingers) { const P = R.pose(); R.shape(P, -1, 'phone'); fingers = R.turns(); R.toTurns(P, fingers); } R.toward(Q, fingers, 0.45, B.fingR, B.fingR + 3); R.toward(Q, fingers, 1, B.fingR + 3, B.fingR + 15); }
/** Hips and feet of a clip at u, seen from where the body stands. The soles of some recordings lie a few millimetres off the ground, which is measured where they stand. flip: left and right change places. */
export function one(c, u, Q, P, much = null, flip = false) { if (!c.k) c.open(); if (!c.sole) level(c); c.at(u, Q, M2, much); if (c.phone) hold(Q); if (flip) { R.mirror(Q); M2[1] *= -1; } R.soles(Q, M2[0], M2[1], M2[2], P, c.b); for (let f = 0; f < 2; f++) { const g = FEET + f * 6 + 2, i = flip ? 1 - f : f; P[g] = down(c, u, i) ? 0 : max(0, P[g] - c.sole[i]); } return P; }
function level(c) { const lo = [[], []]; for (let i = 0; i < 9; i++) { const x = (i + 0.5) / 9; c.at(x, Q0, M0); R.soles(Q0, M0[0], M0[1], M0[2], P1, c.b); for (let f = 0; f < 2; f++) if (down(c, x, f)) lo[f].push(P1[FEET + f * 6 + 2]); } c.sole = lo.map((l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : 0)); }
/** Whether a foot (0 left, 1 right) stands at u. */
export function down(c, u, f) { const l = c.up?.[f]; if (!l) return true; const t = (c.loop ? u - floor(u) : u) * c.T; for (let i = 0; i < l.length; i += 2) if (t >= l[i] && t < l[i + 1]) return false; return true; }

const list = (s) => s.split(' ');
/** What people do while they stand or sit: main: one of these after the other, now: small things in between, every so many seconds, cut: they do not wait for the end of a recording. The names of the roles are used by motion.js and moves.js. */
export const ROLES = {
  stand: { main: list('idle_neutral_01 idle_neutral_02 idle_neutral_03 idle_neutral_05 idle_neutral_07 idle_neutral_04 idle_neutral_08 idle_neutral_09 idle_breathe_02'), now: list('idle_look_around_01 idle_look_around_02 idle_look_around_03 idle_cough_01 idle_dust_01 idle_move_leg_01 idle_roll_head_01 idle_scratch_head_01 idle_shake_arms_01 idle_shake_leg_01 idle_stretch_arms_01 idle_touch_face_01 idle_touch_hair_01 idle_yawn_01'), every: 70 },
  wait: { main: list('idle_waiting_01 idle_waiting_02 idle_neutral_03 idle_neutral_04 idle_neutral_06 idle_neutral_08'), now: list('idle_look_around_01 idle_look_around_02 idle_look_around_03 idle_shake_leg_01 idle_yawn_01 idle_touch_hair_01'), every: 40 },
  text: { main: list('cell_phone_textmessage') }, call: { main: list('cell_phone_talk_01 cell_phone_talk_02 cell_phone_listen_01') },
  talk: { main: list('gestic_talk_neutral_01 gestic_talk_neutral_02 gestic_talk_relaxed_01 gestic_talk_neutral_03 gestic_talk_neutral_04 gestic_talk_neutral_05 gestic_talk_relaxed_02 gestic_talk_self-assured_01 gestic_talk_self_assured_01 gestic_talk_cool') },
  listen: { main: list('gestic_listen_neutral_01 gestic_listen_relaxed_01 gestic_listen_neutral_02 gestic_listen_neutral_03 gestic_listen_self-assured_01'), now: list('gestic_listen_accept_01 gestic_listen_accept_02 gestic_listen_accept_03 gestic_listen_accept_04 gestic_listen_accept_05'), every: 14 },
  photo: { main: list('take_picture') }, drink: { main: list('drink_idle'), now: list('drink_drinking'), every: 24 }, carry: { main: list('hold_bag_idle hold_bag_idle_01') }, shelter: { main: list('umbrella_idle_01') }, work: { main: list('work_table') }, fix: { main: list('work_mid') },
  present: { main: list('gestic_presentation_right_01 gestic_presentation_left_01 gestic_presentation_right_02 gestic_presentation_left_02 moderate_01') }, cheer: { main: list('cheer_01 claphands_01 cheer_04 claphands_02 cheer_05 cheer_03 wave_02') }, dance: { main: list('dancing_neutral dancing_cool') },
  heated: { main: list('gestic_talk_angry_01 gestic_talk_angry_02') }, preach: { main: list('gestic_talk_excited_01 gestic_presentation_right_02 gestic_talk_angry_02 gestic_presentation_left_02') }, wave: { main: list('wave_01') }, clap: { main: list('claphands_01 claphands_02') }, shrug: { main: list('gestic_shrug_01 gestic_shrug_02') }, brush: { main: list('idle_dust_01') }, rub: { main: list('idle_scratch_head_01') }, hurt: { main: list('run_injured'), on: 1 }, think: { main: list('gestic_thoughtful_01') }, akimbo: { main: list('gestic_listen_angry_01'), f: list('idle_angry_01 idle_waiting_01') }, laugh: { main: list('gestic_laugh_low gestic_laugh_loud') },
  sit: { main: list('sit_chair_idle_neutral_01 sit_chair_idle_neutral_02 sit_chair_idle_relaxed_01 sit_chair_idle_waiting_01 sit_chair_idle_waiting_02 sit_chair_breathe_01'), now: list('sit_chair_idle_look_around sit_chair_idle_roll_head sit_chair_idle_scratch_head sit_chair_idle_touch_face sit_chair_idle_touch_hair sit_chair_idle_yawn sit_chair_idle_cough sit_chair_idle_dust'), every: 75 },
  sittalk: { main: list('sit_chair_idle_neutral_01 sit_chair_idle_relaxed_01 sit_chair_idle_neutral_02'), now: list('sit_chair_gestic_shrug_02 sit_chair_gestic_shrug_01'), every: 5.5, cut: 1 },
  sitlisten: { main: list('sit_chair_idle_relaxed_01 sit_chair_idle_neutral_01 sit_chair_idle_neutral_02'), now: list('sit_chair_gestic_thoughtful sit_chair_idle_touch_face sit_chair_gestic_shrug_01'), every: 26, cut: 1 },
};
/** Which hand somebody holds a thing in: 1 the left one, -1 the right one. An umbrella was recorded in the left hand; most people have the recording mirrored. seed: his own number, as for createMotion; grips.both is
 *  false while there is only one kind of rows for everybody (moves.js). */
export const grips = { both: true }, holds = (kind, seed) => (kind !== 'umbrella' && kind !== 'shelter' ? -1 : grips.both && (seed * 7.31 + 0.17) % 1 < 0.35 && CLIPS.m.has('umbrella_idle_01') ? 1 : -1);
const HANDY = { text: 1, call: 1, photo: 1, drink: 1, carry: 1, work: 1, sit: 1 }; // whoever does this has something in his right hand, or something beside him: it is never mirrored
/** One person's time while he stands or sits: as(role) says what he does, play() as above. dice(): his own chance, 0 .. 1; seed: his own number. */
export function createRest(build, dice, seed = 0) {
  const other = (seed * 3.77 + 0.31) % 1 < 0.42, turned = (r) => (r === 'shelter' ? holds('shelter', seed) < 0 : other && !HANDY[r]); // some people are recorded the other way round: two who do the same do not look alike
  const main = (r) => ROLES[r][build] || ROLES[r].main; let t = 0, quiet = 50 * dice(), last = '', role = null; const some = (names) => { let n = 0, got = null; for (const k of names) { const c = k === last ? null : clip(k, build); if (c && dice() < 1 / ++n) got = c; } got ||= names.includes(last) ? clip(last, build) : null; if (got) last = got.name; return got; };
  const first = (c) => c && [c, 0, c.hold ? c.hold[1] : 1, turned(role)], me = createPlayer((p) => {
    const r = ROLES[role], c = p.c; if (!r || r.on && c) return null; // on: a short loop goes on and on
    if (c?.hold && main(role).includes(c.name) && dice() < 0.85) return [c, c.hold[0], c.hold[1], p.flip]; if (r.now && !me.calm && t > quiet) { const e = some(r.now); if (e) { quiet = t + r.every * (0.7 + 0.6 * dice()); return first(e); } } return first(some(main(role)));
  }), play = me.play; me.calm = false; me.rate = 0.94 + 0.12 * dice();
  me.play = (dt, Q, P, much) => {
    t += dt; const r = ROLES[role]; if (r?.cut && t > quiet && me.c && !me.o && !me.calm && main(role).includes(me.c.name)) { const e = some(r.now); quiet = t + r.every * (0.7 + 0.6 * dice()); if (e) me.start(e, 0, 1, 0.5, 0, turned(role)); } return play(dt, Q, P, much);
  };
  /** Another role from now on. fresh: he has been at it for a while, start somewhere in the middle. false: nothing is recorded for that. */
  me.as = (r, fresh = false) => { if (r === role && me.c) return true; const c = me.c, was = role; role = r; { const q = ROLES[r].every; if (q && quiet > t + q) quiet = t + q * dice(); } if (c && !fresh && !c.hold && main(r).includes(c.name)) return true; if (!c || fresh) { const n = some(main(r)); if (!n) { role = was; return false; } const [a, b] = n.hold || [0, 1]; return me.start(n, n.hold && !fresh ? 0 : a, b, 0, fresh ? a + dice() * (b - a) * 0.9 : n.hold ? 0 : a, turned(r)); }
    const n = some(main(r)); if (!n) { role = was; return false; } return c.hold && !n.hold ? me.start(c, c.hold[1], 1, 0.4, c.hold[1], me.flip) : me.start(n, 0, n.hold ? n.hold[1] : 1, 0.5, 0, turned(r)); };
  me.is = (r) => role === r && !!me.c && (main(r).includes(me.c.name) || !!ROLES[r].now?.includes(me.c.name));
  return me;
}

// ---------------------------------------------------------------- sitting down and getting up
/** The recording, the part of it that counts, and how much faster it is played. */
const SITS = { down: { m: ['sit_down_chair_01', 0.1, 0.74, 1.05], f: ['sit_down_chair_01', 0.24, 0.9, 1.6] }, up: { m: ['sit_stand_up_chair_01', 0.07, 0.62, 1.05], f: ['sit_stand_up_chair_01', 0.26, 0.78, 1.15] } }, SITTING = {}, XS = R.pose();
/** One of the two for a body, or null: T: seconds; pose(u, Q, P): writes it down, then x and z say how far the hips are on their way from standing (0) to sitting (1), over the ground and downwards, each for itself; foot: how far in front of the hips
 *  the feet of somebody who sits are. The feet stay where they are, the hips move. */
export function sitting(build, sit) {
  const k = (sit ? 'd' : 'u') + build; if (SITTING[k]) return SITTING[k]; const [n, a, b, q] = SITS[sit ? 'down' : 'up'][build], c = CLIPS[build].get(n); if (!c) return null; const far = (P) => (P[FEET] + P[FEET + 6]) / 2, end = (u) => { one(c, a + (b - a) * u, Q0, XS); return [far(XS), XS[HX + 2]]; }, [x0, z0] = end(sit ? 0 : 1), [x1, z1] = end(sit ? 1 : 0);
  const me = SITTING[k] = { T: ((b - a) * c.T) / q, sit, foot: x1 - x0, x: 0, z: 0, on: [true, true], pose(u, Q, P) { const v = a + (b - a) * limit(u, 0, 1); one(c, v, Q, P); me.on[0] = down(c, v, 0); me.on[1] = down(c, v, 1); me.x = limit((far(P) - x0) / (x1 - x0), 0, 1); me.z = limit((P[HX + 2] - z0) / (z1 - z0), 0, 1.06); return me; } }; return me;
}
/** What is laid over somebody who walks or sits: the role it is taken from and how much of it every bone takes over. */
const over = (arms, head, chest, back = chest * 0.6) => { const w = new Float32Array(N); w.fill(arms, 5, 11); w.fill(arms, B.clavL, N); w[B.neck] = w[B.head] = head; w[B.chest] = chest; w[B.back] = back; return w; };
/** One arm alone, 1 the left one, -1 the right one. */
const arm = (side, head = 0) => { const w = new Float32Array(N); w[B.neck] = w[B.head] = head; w[B.chest] = head * 0.3; w[B.back] = head * 0.2; const a = side > 0 ? B.armL : B.armR, f = side > 0 ? B.fingL : B.fingR; w.fill(1, a, a + 3); w[side > 0 ? B.clavL : B.clavR] = 1; w.fill(1, f, f + 15); return w; };
export const LAYERS = { phone: { role: 'text', w: over(1, 0.9, 0.35) }, call: { role: 'call', w: arm(-1, 0.6) }, talk: { role: 'talk', w: over(0.9, 0.7, 0.3) }, listen: { role: 'listen', w: over(0.25, 0.6, 0.2) }, photo: { role: 'photo', w: over(1, 0.8, 0.4) }, cup: { role: 'drink', w: arm(-1) }, shop: { role: 'carry', w: arm(-1) }, umbrella: { role: 'shelter', w: arm(1), m: arm(-1) }, film: { role: 'photo', w: over(1, 0.8, 0.4) }, hurt: { role: 'hurt', w: over(1, 0.35, 0.5) }, scold: { role: 'heated', w: over(0.9, 0.6, 0.35) }, wave: { role: 'wave', w: arm(-1, 0.4) }, shrug: { role: 'shrug', w: over(1, 0.8, 0.4) }, clap: { role: 'clap', w: over(1, 0.5, 0.3) }, preach: { role: 'preach', w: over(0.9, 0.6, 0.35) }, rub: { role: 'rub', w: over(1, 0.6, 0.2) }, brush: { role: 'brush', w: over(1, 0.6, 0.3) }, folded: { role: 'think', w: over(1, 0.5, 0.2) }, akimbo: { role: 'akimbo', w: over(1, 0.4, 0.2) }, sittalk: { role: 'talk', w: over(0, 0.7, 0.15) }, sitlisten: { role: 'listen', w: over(0, 0.8, 0.1) } }; // m: how much when it is mirrored
