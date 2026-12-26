// Following a way, on foot, on a bike or in a car: where on it one is, which turn comes next, how long it still takes, what the voice says and when.
import { tell, sign, miles, voiceOf, shorten } from './format.js';
import { Countdown, Truth, LIGHT } from './eta.js';
import { legsLeft } from './climb.js';
/** What the directions know of the game around them: set once by the screen (hud.js). voice: spoken directions are on. */
export const here = { app: null, streets: null, voice: false, chosen: null, mem: null, guide: null, bye: null };
/** A way picked on the phone, for whoever starts the drive: it is used when the goal and the start still fit. */
export const choose = (to, way) => { here.chosen = way ? { x: to.x, y: to.y, way, t: Date.now() } : null; };
export function chosen(to, from) { const c = here.chosen; if (!c) return null; const p = c.way.pts, near = Math.hypot(p[0] - from[0], p[1] - from[1]) < 90; if (Math.hypot(c.x - to.x, c.y - to.y) > 3 || Date.now() - c.t > 1.5e6) return null; here.chosen = null; return near ? c.way : null; }

let lastSaid = 0;
/** Spoken when directions are spoken and the sound is on. */
export function say(text, urgent = true) {
  if (!text || !here.voice || !globalThis.speechSynthesis) return false; const s = here.app?.sound?.(); if (here.app && !s?.on) return false; if (!urgent && speechSynthesis.speaking) return false;
  const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = 1.02; u.lang = 'en-US'; u.volume = 1; speechSynthesis.cancel(); speechSynthesis.speak(u); lastSaid = Date.now(); return true;
}
export const saidAgo = () => (Date.now() - lastSaid) / 1000;

const low1 = (t) => t[0].toLowerCase() + t.slice(1), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Metres before a turn at which it is called early, near, and now, at a speed. Highways call an exit half a mile ahead. */
export function calls(by, v = 0) { return by === 'car' ? [v > 17 ? 800 : clamp(v * 22, 160, 420), clamp(v * 7, 50, 240), clamp(v * 1.9, 14, 48)] : by === 'bike' ? [140, 48, 13] : [0, 32, 9]; }
/** One turn, known again by its corner when a new way leads there too. */
const turnKey = (s) => `${s.x == null ? Math.round(s.at) : `${Math.round(s.x)},${Math.round(s.y)}`}|${s.kind}|${s.name}`;
/** Says each turn at most three times and never two things at once. next(step, d, v) -> the words, or ''. */
export class Caller {
  constructor(by, target = '') { this.by = by; this.target = target; this.key = null; this.done = 0; }
  next(s, d, v, then = null) {
    const c = calls(this.by, v), key = turnKey(s), late = this.key !== key || !this.done, stage = d <= c[2] * (late ? 1.8 : 1) ? 3 : d <= c[1] ? 2 : d <= c[0] ? 1 : 0; if (key !== this.key) { this.key = key; this.done = 0; } if (stage <= this.done) return ''; if (s.kind === 'arrive' && stage === 3) return ''; /* the arrival speaks for itself */
    if (stage === 1 && d < c[1] * 2.1) return ''; /* the near call follows at once */ if (stage === 3 && this.done === 2 && this.by === 'walk') { this.done = 3; return ''; } this.done = stage; let t = voiceOf(s, this.by, ['', 'early', 'near', 'now'][stage], d, this.target);
    const goes = s.name || s.toward; if (stage > 1 && then && then.kind !== 'arrive' && !(goes && (then.name || then.toward) === goes) && then.at - s.at < (this.by === 'car' ? 90 : 35)) { const w = tell(then, this.by, true); t = `${t.replace(/\.$/, '')}, then ${w[0].toLowerCase()}${w.slice(1)}.`; } return t;
  }
}

/** The picture for a step. */
export const iconOf = (s) => (s.kind === 'arrive' ? 'flag' : s.what === 'ramp' || s.what === 'fork' ? `fork-${/right/.test(s.kind) ? 'right' : 'left'}` : s.what === 'merge' ? 'merge' : s.kind);
/** A way with a place on it. way: { pts, at, len, steps, tt?: seconds to each point, lights? }; by: 'walk' | 'bike' | 'car'. */
export class Follow {
  constructor(way, by, target = '') { this.way = way; this.by = by; this.s = 0; this.i = 0; this.d = 0; this.off = 0; this.turned = 0; this.caller = new Caller(by, target); this.first = true; }
  /** Finds the nearest place on the way, looking around the last one first; a way that crosses itself does not pull one forward. */
  see(x, y) {
    const p = this.way.pts, at = this.way.at, n = p.length / 2 - 1; let b = null; for (let i = 0; i < n; i++) { const ax = p[i * 2], ay = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dy = p[i * 2 + 3] - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t), s = at[i] + t * Math.sqrt(L), c = d + (s < this.s - 60 ? 25 : 0) + (this.first ? s * 0.02 : Math.max(0, s - this.s - 150) * 0.05); if (!b || c < b.c) b = { c, d, s, i }; }
    this.first = false; this.back = b.s < this.s - 0.5; this.s = b.s; this.i = b.i; this.d = b.d; return b;
  }
  set(s, i, d) { this.back = s < this.s - 0.5; this.s = s; this.i = i; this.d = d; this.first = false; }
  /** Direction of the way where one is. */
  heading() { const p = this.way.pts, i = this.i; return Math.atan2(p[i * 2 + 3] - p[i * 2 + 1], p[i * 2 + 2] - p[i * 2]); }
  /** Seconds the plan gives from the start to a place. */
  planned(s = this.s) { const w = this.way, T = w.tt; if (!T) return (w.time || 0) * (s / (w.len || 1)); let a = 0, b = T.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (w.at[m] <= s) a = m; else b = m - 1; } const l = w.at[a + 1] - w.at[a]; return T[a] + (T[a + 1] - T[a]) * (l > 0 ? Math.min(1, Math.max(0, (s - w.at[a]) / l)) : 0); }
  /** Seconds left. pace: metres per second on foot; k: how much longer than planned it has taken lately. */
  rest(pace, k = 1) { const w = this.way; if (this.by === 'walk') { let n = 0; for (const a of w.lights || []) if (a > this.s + 3) n++; return legsLeft(w, this.s) / pace + (pace > 3 ? 3 : LIGHT) * n; } return Math.max(0, this.planned(w.len) - this.planned()) * k; }
  /** The step that comes, and the one after it. */
  next() {
    const S = this.way.steps, car = this.by === 'car', pass = car ? 5 : 6; let i = S.findIndex((q) => q.kind !== 'start' && q.at > this.s + pass && !(q.kind === 'ahead' && !q.what && (q.stay || q.at - this.s < (car ? 400 : 60)))); if (i < 0) i = S.length - 1; const n = S[i]; let j = i + 1; while (j < S.length - 1 && S[j].kind === 'ahead' && !S[j].what) j++; const m = S[j] || null; return [n, m && m.at - n.at < (car ? 420 : this.by === 'bike' ? 220 : 110) ? m : null];
  }
  /** Everything the screen needs: { icon, big: distance, small: the words, deed, name, then: { icon, text }, d, left, stage, turn: [x, y] }. target: what the goal is called; v: speed. */
  tells(target, v = 0) {
    const [n, m] = this.next(), left = Math.max(0, this.way.len - this.s), d = Math.max(0, n.at - this.s), c = calls(this.by, v), rank = d <= c[2] ? 3 : d <= c[1] ? 2 : d <= (c[0] || 90) ? 1 : 0; if (this.step !== n) this.rank = 0; this.rank = Math.max(rank, this.rank || 0); const stage = ['', 'early', 'near', 'now'][this.rank]; /* never back to an earlier call because one slows down */ this.step = n; this.after = m;
    if (n.kind === 'arrive') return { icon: 'flag', big: miles(left), small: `to ${target}`, deed: n.side && left < 60 ? `On your ${n.side}` : '', name: target, plain: true, d: left, left, stage, turn: null, side: n.side || '' };
    const w = sign(n, this.by), to = m && shorten(m.name || m.toward || ''), same = m && m.kind !== 'arrive' && to && to === w.big; /* the ramp to the tunnel, then the tunnel: said once */ return { icon: iconOf(n), big: miles(d), small: tell(n, this.by), deed: w.small || (w.big ? '' : ''), name: w.small ? w.big : '', words: w.small ? '' : w.big, high: !!n.high || /Expwy|Pkwy|Tunnel|Bridge|Hwy|FDR/.test(w.big), then: m && !same ? { icon: iconOf(m), text: m.kind === 'arrive' ? target : shorten(m.name || m.toward || ''), words: m.kind === 'arrive' ? '' : low1(tell(m, this.by)) } : null, d, left, stage, turn: [n.x, n.y] };
  }
  /** What to say now, if anything. */
  words(v) { const n = this.step; return n ? this.caller.next(n, Math.max(0, n.at - this.s), v, this.after) : ''; }
}

/** Painted lanes before a turn: [{ go: ['left', 'ahead', 'right'], on: is it one to take }], left to right, or null. Streets know their paint (streets.js), highways the number from the map. */
export function lanesFor(step, x, y, h, streets = here.streets) {
  const side = /left/.test(step.kind) ? 'left' : /right/.test(step.kind) ? 'right' : ''; if (step.kind === 'arrive' || step.kind === 'back') return null;
  if (step.high && (step.what === 'ramp' || step.what === 'fork')) { const n = Math.min(5, step.lanes || 0); if (n < 2 || !side) return null; const take = step.what === 'fork' && n > 3 ? 2 : 1; return Array.from({ length: n }, (_, i) => { const on = side === 'left' ? i < take : i >= n - take; return { go: on ? [side === 'left' ? 'slight-left' : 'slight-right'] : ['ahead'], on }; }); }
  if (step.what || !side || !streets?.tiles) return null; let best = null, bd = 12; for (const t of streets.tiles.values()) if (t) for (const e of t.edges) { if (!e.lanes || e.lanes.length < 2 || e.len < 25) continue; const p = e.pts; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], L = dx * dx + dy * dy || 1, u = clamp(((x - p[i]) * dx + (y - p[i + 1]) * dy) / L, 0, 1), d = Math.hypot(x - p[i] - dx * u, y - p[i + 1] - dy * u); if (d >= bd) continue; const c = Math.cos(Math.atan2(dy, dx) - h); if (Math.abs(c) < 0.85) continue; bd = d; best = [e, c > 0 ? 1 : -1]; } }
  if (!best) return null; const [e, dir] = best, L = e.lanes.filter((l) => l.dir === dir && !l.bus).sort((a, b) => (b.o - a.o) * dir); if (L.length < 2 || L.length > 6) return null; return L.map((_, i) => { const end = side === 'left' ? i === 0 : i === L.length - 1; return { go: end ? [step.kind.replace('slight-', ''), ...(L.length < 3 ? ['ahead'] : [])] : ['ahead'], on: end }; });
}

/** Time left as a calm number, and what the last kilometres teach. by: whose habit is learned. */
export class Clock {
  constructor(by, k) { this.by = by; this.truth = new Truth(k); this.count = new Countdown(); this.was = null; this.still = 0; }
  /** After each look at the way. planned: seconds of the plan up to here; dt: since the last look. */
  learn(planned, dt, v) { if (this.was != null) { const p = planned - this.was; this.still = v > 0.4 ? 0 : this.still + dt; if (p >= 0 && p < 90 && this.still < 75) this.truth.add(p, dt); } this.was = planned; }
  get k() { return this.truth.k; }
  out(rest, dt, now) { return this.count.step(rest, dt, now); }
  /** Another way: the number may jump once. Returns by how many seconds it got longer. */
  fresh(rest) { const d = this.count.left == null ? 0 : rest - this.count.left; this.count.set(rest); this.was = null; return d; }
}
/** "New route, 2 min longer". */
export const changed = (d) => { const m = Math.round(Math.abs(d) / 60); return m < 1 ? 'New route' : `New route, ${m} min ${d > 0 ? 'longer' : 'shorter'}`; };
