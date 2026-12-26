// What a job can ask for. Every kind: begin(s, J, n), run(s, J, n, dt) -> true when done, a sentence when it is lost; aim -> marks for the map and the street; offer -> what E does; end. s: the step as written, n: its own notes, J: everything jobs may touch (../jobs.js).
import { dist, wrap, clamp } from './ground.js';
import { GOLD, BLUE, RED } from './marks.js';
import { TAIL } from './tail.js';
import { within, LATE } from '../within.js';
const told = (J, p) => within(p, 90, 'talk', () => J.scene.on), chosen = async (J, A) => { const v = await within(J.play.ui.ask(A), 60, 'ask', () => J.play.busy); return v === LATE ? null : v; }; // what is said counts as said after a minute and a half, a question nobody could see may be asked again
const val = (v, J, n) => (typeof v === 'function' ? v(J, n) : v), near = (J, p) => (J.street ? dist(J.me, p) : 1e9);
const theName = (J, who) => J.nameOf(who);

/** Is the player on what the step wants him to ride? Otherwise says how to get there, and puts the thing back where it can be reached. */
function riding(s, J, n) { const by = val(s.by, J); if (!by || !J.can(by)) return true; if (J.rides.on(by)) { n.hint = ''; return true; } n.hint = J.rides.miss(by); J.rides.ensure(by, val(s.ride, J)); return false; }
const pointer = (p, h, color) => ({ ref: p, x: p.x, y: p.y, z: p.z, over: h, color, stay: true });

export const KINDS = {
  /** to: place or the key of a person; r: how near; by: 'car' | 'bike' ...; stop: has to stand still there; foot: not in a vehicle; edge: at the kerb. */
  go: {
    begin(s, J, n) { n.to = J.where(val(s.to, J), { edge: s.edge, road: !!s.by || s.road, exact: s.exact, name: s.name }); n.r = s.r || (s.by ? 9 : 5); if (s.guide !== false) J.guide(n.to, s); },
    run(s, J, n) { if (!riding(s, J, n)) return false; const V = J.play.vehicle; n.hint = ''; if (near(J, n.to) > n.r) return false; if (s.foot && V) { n.hint = 'Get out here'; return false; } if (s.stop && V && Math.abs(V.v || 0) > 1.3) { n.hint = 'Stop here'; return false; } return true; },
    goal: (s) => (s.name ? `Go to ${s.name}` : 'Go to the mark'), end(s, J) { J.guide(null); },
    aim(s, J, n) { const by = val(s.by, J); if (by && J.can(by) && !J.rides.on(by)) { const t = J.rides.thing; return t ? [pointer(t, 2.1, BLUE)] : []; } return [{ ...n.to, r: n.r * (s.by ? 0.6 : 0.5), color: GOLD, stay: true, main: true }]; },
  },
  /** who: a person; lines: what is said, as a scene; ask: { text, options, key }: a question at the end; gives, takes: things that change hands; text: the offer; auto: starts by itself. */
  talk: {
    begin(s, J, n) { n.p = J.actors.want(s.who, s.at ? { at: val(s.at, J), ...s.as } : s.as); if (s.guide !== false && near(J, n.p) > 45) J.guide(n.p, s); },
    async open(s, J, n) {
      if (n.busy) return; n.busy = true; const lines = val(s.lines, J) || [], p = J.actors.body(s.who); if (lines.length) await told(J, J.talk(lines, p, s)); if (!J.live(n)) return;
      if (s.ask) { const A = val(s.ask, J), v = await chosen(J, { who: A.who ?? theName(J, s.who), at: p, text: A.text, options: A.options }); if (!J.live(n)) return; const at = A.options.findIndex((o, i) => (typeof o === 'string' ? i : o.value ?? i) === v), o = A.options[at]; if (v == null && !A.may) { n.busy = false; return; } if (A.key) J.data[A.key] = v; const more = o?.say || A.after; if (more) await told(J, J.talk(more, p, { ...s, shots: null })); if (!J.live(n)) return; }
      if (s.gives) J.carry(s.gives); if (s.takes) J.carry(null); n.busy = false; n.done = true;
    },
    run(s, J, n) { if (J.actors.body(s.who)) n.hint = ''; if (!n.done && s.auto && near(J, n.p) < (s.auto === true ? 3 : s.auto) && J.actors.body(s.who)) KINDS.talk.open(s, J, n); return !!n.done && !n.busy; },
    goal: (s) => null, offer(s, J, n) { const p = J.actors.body(s.who); if (!p || n.done || n.busy) return null; const d = dist(J.me, p); return d < (s.r || 3) && !(J.play.vehicle && s.foot !== false && !s.window) ? { text: val(s.text, J) || `Talk to ${theName(J, s.who)}`, d: d * 0.4, run: () => KINDS.talk.open(s, J, n) } : null; },
    end(s, J, n) { J.guide(null); if (s.leaves) J.actors.leave(s.who); }, aim(s, J, n) { const p = J.actors.body(s.who); return [p ? pointer(p, (p.h || 1) * 1.95, GOLD) : { ...n.p, r: 1.2, color: GOLD, stay: true, main: true }]; },
  },
  /** what: a thing (props.js); at: where it lies; name: 'the box'. It is carried afterwards unless keep is false. */
  take: {
    begin(s, J, n) { n.at = J.where(val(s.at, J), { edge: s.edge, exact: s.exact }); n.lie = J.lay(s.what, n.at); if (s.guide !== false && near(J, n.at) > 45) J.guide(n.at, s); },
    run: (s, J, n) => !!n.done, goal: (s) => `Pick up ${s.name || 'it'}`, end(s, J, n) { J.guide(null); J.lift(n.lie); },
    offer(s, J, n) { const d = near(J, n.at); return d < 2.4 && !J.play.vehicle ? { text: s.text || `Take ${s.name || 'it'}`, d: d * 0.5, run() { n.done = true; J.play.sound('pickup'); if (s.keep !== false) J.carry(s.what); } } : null; },
    aim: (s, J, n) => [{ ...n.at, r: 0.9, color: GOLD, stay: true, main: true }],
  },
  /** Hands over what one carries: to a person (who) or at a door (at). */
  give: {
    begin(s, J, n) { n.p = s.who ? J.actors.want(s.who, s.at ? { at: val(s.at, J), ...s.as } : s.as) : J.where(val(s.at, J), { edge: s.edge }); if (s.guide !== false && near(J, n.p) > 45) J.guide(n.p, s); },
    run: (s, J, n) => !!n.done && !n.busy, goal: (s) => `Hand over ${s.name || 'it'}`, end(s, J) { J.guide(null); if (s.leaves) J.actors.leave(s.who); },
    offer(s, J, n) { const p = s.who ? J.actors.body(s.who) : n.p; if (!p || n.busy || n.done) return null; const d = near(J, p); return d < 2.8 && !J.play.vehicle ? { text: s.text || `Hand over ${s.name || 'it'}`, d: d * 0.4, async run() { n.busy = true; J.play.sound(s.sound || 'paper'); J.carry(null); if (s.lines) await told(J, J.talk(val(s.lines, J), s.who && p, s)); if (!J.live(n)) return; n.busy = false; n.done = true; } } : null; },
    aim: (s, J, n) => KINDS.talk.aim(s, J, n),
  },
  /** Get on or into something: by: 'car' | 'bike' ..., ride: { type, kind, col }; it waits at `at` or at the nearest kerb. */
  mount: {
    begin(s, J, n) { n.at = s.at ? J.where(val(s.at, J), { road: true }) : null; }, run(s, J, n) { const by = val(s.by, J); if (J.rides.on(by)) return true; J.rides.ensure(by, val(s.ride, J), n.at); const t = J.rides.thing; if (t && n.guided !== t && near(J, t) > 60) { n.guided = t; J.guide(t, s); } return false; },
    goal: (s) => (s.by === 'car' ? 'Get in the car' : s.by === 'boat' ? 'Get on the boat' : 'Get on the bike'), end(s, J) { J.guide(null); }, aim(s, J, n) { const t = J.rides.thing || n.at; return t ? [pointer(t, 2.1, BLUE)] : []; },
  },
  /** Only words: over the radio, on the phone, from the back seat. The job goes on meanwhile, unless hold is set. */
  say: { begin(s, J, n) { J.chat(val(s.lines, J), s.hold ? () => (n.done = true) : null); }, run: (s, J, n) => !s.hold || !!n.done },
  /** A question. key: where the answer is kept. */
  ask: { begin(s, J, n) { n.busy = true; const A = { who: theName(J, s.who) || '', at: J.actors.body(s.who), text: val(s.text, J), options: val(s.options, J) }; chosen(J, A).then(async (v) => { if (!J.live(n)) return; if (v == null) v = A.options[0].value ?? 0; if (s.key) J.data[s.key] = v; const o = A.options.find((q, i) => (q.value ?? i) === v); if (o?.say) J.chat(o.say); n.busy = false; n.done = true; }); }, run: (s, J, n) => !!n.done },
  /** A scene with a camera. lines, shots, with, light, card: [big words, small words] at its start. */
  scene: { begin(s, J, n) { n.busy = true; const w = s.with && J.actors.body(s.with); if (s.card?.[0]) J.play.ui.card(s.card[0], s.card[1] || '', '', 4600); told(J, J.talk(val(s.lines, J), w || null, { ...s, at: J.roofed?.at || (s.at ? J.where(val(s.at, J), { exact: true }) : null) })).then(() => { if (!J.live(n)) return; n.busy = false; n.done = true; }); }, run: (s, J, n) => !!n.done },
  wait: { run: (s, J, n) => (s.till ? !!s.till(J, n) : n.t >= (s.s || 1)), goal: (s) => s.text || '', begin(s, J, n) { if (s.at) n.at = J.where(val(s.at, J), {}); }, aim: (s, J, n) => (n.at ? [{ ...n.at, r: 2, color: GOLD, stay: true, main: true }] : null) },
  do: { begin(s, J, n) { s.run?.(J, n); }, run: () => true },
  /** Something that has to be worked out first: run(J) -> Promise of true, or of a sentence when it is not to be. */
  plan: { begin(s, J, n) { within(s.run(J, n), 30, 'step', () => J.scene.on).then((v) => { if (v === LATE) { J.hold = false; v = 'Called off. Nobody came.'; } if (J.live(n)) n.v = v || 'Nothing to do here right now.'; }, (e) => { console.error(e); if (J.live(n)) n.v = 'Something went wrong. Not your fault.'; }); }, run: (s, J, n) => (n.v === true ? true : typeof n.v === 'string' ? n.v : false) },
  /** Something to eat, drink or carry from a shop or from `who`. want: the kind; item: this very thing. */
  buy: {
    begin(s, J, n) { if (s.who) { n.p = J.actors.want(s.who, s.at ? { at: val(s.at, J), ...s.as } : s.as); if (near(J, n.p) > 45) J.guide(n.p, s); } n.off = J.play.on('bag', ({ id, n: k }) => { if (k > 0 && J.isA(id, s.want, s.item)) { n.got = (n.got || 0) + k; n.id = id; } }); }, end(s, J, n) { n.off?.(); J.guide(null); },
    run: (s, J, n) => (n.got || 0) >= (s.n || 1), goal: (s) => `Buy ${s.name || 'something'}`, aim: (s, J, n) => (n.p ? KINDS.talk.aim(s, J, n) : null),
    offer(s, J, n) { const p = n.p && J.actors.body(s.who); if (!p) return null; const d = near(J, p); return d < 3 ? { text: s.text || `Buy ${s.name || 'something'}`, d: d * 0.4, run: () => J.counter(s) } : null; },
  },
  /** Gates one after the other. gates: [{ x, y, h }], by, laps; the first starts the clock; board: seconds for gold, silver, bronze. rivals are looked after by the race itself (race.js). */
  race: {
    begin(s, J, n) { n.gates = val(s.gates, J); n.i = J.data.gate || 0; n.count = s.count === false ? 0 : 3.6; n.said = 0; if (n.count) J.hold = true; s.set?.(J, n); }, end(s, J, n) { J.hold = false; s.off?.(J, n); J.guide(null); },
    run(s, J, n, dt) {
      if (n.count > 0) { n.count -= dt; const k = Math.ceil(n.count - 0.6); if (k !== n.said) { n.said = k; J.play.ui.card(k > 0 ? String(k) : 'Go', '', '', 800); J.play.sound(k > 0 ? 'count' : 'go'); } if (n.count <= 0.6 && J.hold) { J.hold = false; J.data.time = 0; s.go?.(J, n); } if (n.count > 0.6) return false; }
      J.data.time = (J.data.time || 0) + dt; if (!riding(s, J, n)) { n.away = (n.away || 0) + dt; return n.away > (s.away || 25) ? 'You left the race.' : false; } n.away = 0; const g = n.gates[n.i]; if (!g) return true; const d = dist(J.me, g), r = s.r || 9; if (d > (s.far || 420)) return 'Too far from the course.'; const p = s.run?.(J, n, dt); if (typeof p === 'string') return p;
      if (d < r) { n.i++; J.data.gate = n.i; J.play.sound('gate'); if (n.i < n.gates.length) return false; J.data.gate = 0; return s.last ? s.last(J, n) || true : true; } return false;
    },
    goal: () => null, aim(s, J, n) { const by = val(s.by, J); if (by && J.can(by) && !J.rides.on(by)) { const t = J.rides.thing; return t ? [pointer(t, 2.1, BLUE)] : []; } const o = [], r = (s.r || 9) * 0.62, g = n.gates[n.i], m = n.gates[n.i + 1]; if (g) o.push({ ...g, r, color: n.gates[n.i + 1] ? GOLD : RED, stay: true, main: true, icon: n.gates[n.i + 1] ? '' : '⚑' }); if (m) o.push({ ...m, r: r * 0.8, color: BLUE, small: true, flat: true }); return o; },
  },
  /** Several things in any order: list: [{ who | at, text, lines, what ... }], each like a step of its own; n: how many are enough. */
  all: {
    begin(s, J, n) { n.list = val(s.list, J).map((q, i) => { const m = { t: 0 }, k = KINDS[q.do]; const o = { s: q, n: m, k, done: !!J.data[`all${s.id || ''}${i}`], key: `all${s.id || ''}${i}` }; if (!o.done) { const g = q.guide; q.guide = false; k.begin?.(q, J, m); q.guide = g; } return o; }); KINDS.all.lead(s, J, n); },
    lead(s, J, n) { if (s.guide === false) return; let b = null, bd = 1e9; for (const o of n.list) { if (o.done) continue; const a = o.k.aim?.(o.s, J, o.n)?.[0]; if (a) { const d = dist(a, J.me); if (d < bd) { bd = d; b = a; } } } n.to = b; if (b && bd > 45) J.guide(b, s); else J.guide(null); },
    run(s, J, n, dt) { let left = 0; n.hint = ''; for (const o of n.list) { if (o.done) continue; o.n.t += dt; const busy = o.n.busy, r = busy ? false : o.k.run(o.s, J, o.n, dt); n.busy = !!o.n.busy; if (typeof r === 'string') return r; if (r === true) { o.done = true; J.data[o.key] = 1; o.k.end?.(o.s, J, o.n); o.s.done?.(J, o.n); if (!J.live(n)) return false; n.again = 1; } else { left++; if (o.n.hint) n.hint = o.n.hint; } } const got = n.list.length - left; if (n.again) { n.again = 0; if (left) KINDS.all.lead(s, J, n); } n.got = got; return got >= (s.n || n.list.length); },
    still(s, J, n, dt) { for (const o of n.list) if (o.n.busy) { o.k.still?.(o.s, J, o.n, dt); return; } n.busy = false; },
    goal: () => null, end(s, J, n) { J.guide(null); for (const o of n.list) if (!o.done) o.k.end?.(o.s, J, o.n); n.list.forEach((o) => delete J.data[o.key]); }, offer(s, J, n) { let b = null; for (const o of n.list) { if (o.done) continue; const f = o.k.offer?.(o.s, J, o.n); if (f && (!b || f.d < b.d)) b = f; } return b; }, aim(s, J, n) { const o = []; for (const q of n.list) if (!q.done) for (const a of q.k.aim?.(q.s, J, q.n) || []) o.push(a); return o; },
  },
  /** A photo of something: of: a sight (photo.js) or { x, y, name, high }; from: where one sees it. */
  photo: {
    begin(s, J, n) { n.of = J.sight(val(s.of, J)); n.from = s.from ? J.where(val(s.from, J), {}) : null; if (n.from && s.guide !== false) J.guide(n.from, s); J.shutter = (P) => { const [ok, why] = J.seen(n.of, P); n.tries = (n.tries || 0) + 1; if (ok) { n.done = true; J.stat.photos = (J.stat.photos || 0) + 1; } else J.play.ui.note(why, { title: 'Not quite' }); }; if (s.tip !== false) J.tip('photo'); },
    run(s, J, n) { if (!J.camera) n.turned = false; else if (!n.turned) { n.turned = true; J.me.selfie = false; } /* the phone opens its camera on one's own face */ if (n.from && !n.there && near(J, n.from) < 14) { n.there = true; J.guide(null); } return !!n.done; }, goal: (s) => null, end(s, J) { J.guide(null); J.shutter = null; J.closeCamera(); },
    offer(s, J, n) { if (n.from && !n.there && near(J, n.from) > 60) return null; return J.camera ? { text: 'Take the photo', d: 0, run: () => J.snap() } : J.play.vehicle ? null : { text: 'Get the camera out', d: 2.5, run: () => J.openCamera(n.of) }; },
    aim: (s, J, n) => [...(n.from && !n.there ? [{ ...n.from, r: 2, color: GOLD, stay: true, main: true }] : []), { x: n.of.x, y: n.of.y, color: BLUE, small: true, map: true, quiet: true }],
  },
  /** The real train: get to a station by it. to: the station's id. free: any way will do. */
  ride: {
    begin(s, J, n) { n.to = val(s.to, J); const q = J.station(n.to); n.at = q; J.guide(q, { ...s, train: true }); }, goal: (s) => null, end(s, J) { J.guide(null); },
    run(s, J, n) { const P = J.walk.place; if (P.kind === 'train') { n.on = true; J.stat.train = 1; } const st = P.kind === 'station' && J.same(P.id, n.to), up = J.street && dist(J.me, n.at) < (s.r || 130); if (P.kind === 'station' && !st && n.on) n.hint = ''; if (!(st || up)) return false; if (!n.on && !s.free) { n.hint = 'By train, not by magic. Find a platform.'; if (up) return false; } return s.street ? up : true; },
    aim: (s, J, n) => [{ ...n.at, r: 3, color: GOLD, stay: true, main: true, quiet: true }],
  },
  /** Get rid of the police. */
  lose: { begin(s, J, n) { J.wanted(s.level || 2, val(s.why, J)); n.was = J.play.law?.level || 0; }, run: (s, J, n) => n.t > 3 && !(J.play.law?.level > 0), goal: () => 'Lose the police' },
  /** Stay with a car or a person that gets away. who: { x, y, v } from J.data or a function; far: metres; catch: seconds one has to be within r. */
  chase: {
    begin(s, J, n) { n.of = val(s.who, J); n.near = 0; n.lost = 0; }, goal: () => null, end(s, J) { J.guide(null); },
    run(s, J, n, dt) { riding(s, J, n); const T = val(s.who, J); if (!T) return false; n.of = T; const d = dist(J.me, T), r = s.r || 13; n.d = d; n.near = d < r && n.t > (s.free || 0) ? n.near + dt : Math.max(0, n.near - dt * 0.4); n.lost = d > (s.far || 190) ? n.lost + dt : 0; if (n.lost > (s.patience || 7)) return s.gone || 'Lost sight of it.'; if (d > (s.far || 190) * 0.75) n.hint = 'You are losing it'; else if (n.hint === 'You are losing it') n.hint = ''; if (n.t - (n.led || -9) > 6 && J.play.drive?.guide && d > 60) { n.led = n.t; J.guide(T, { quick: true }); } return s.over?.(J, n) || (s.catch && n.near >= s.catch) || false; },
    aim: (s, J, n) => (n.of ? [pointer(n.of, 2.6, RED)] : null),
  },
  /** In time with the band: E, Space or a tap on the beat. n: beats, bpm, ok: share that is enough. */
  beat: {
    begin(s, J, n) { n.k = -4; n.hits = 0; n.next = 60 / (s.bpm || 96) * 2; n.gap = 60 / (s.bpm || 96); n.last = -1; J.pulse(n, s); J.hold = true; }, end(s, J) { J.pulse(null); J.hold = false; },
    tap(s, J, n) { const off = Math.min(Math.abs(n.next), Math.abs(n.gap - n.next)), k = n.next < n.gap / 2 ? n.k + 1 : n.k; if (k < 0 || k === n.last) return; n.last = k; const good = off < Math.min(0.17, n.gap * 0.27); if (good) n.hits++; n.flash = good ? 1 : -1; n.ft = 0.25; },
    run(s, J, n, dt) { if (J.take('use') || J.take('jump')) KINDS.beat.tap(s, J, n); n.ft = Math.max(0, (n.ft || 0) - dt); n.next -= dt; if (n.next <= 0) { n.next += n.gap; n.k++; } J.pulse(n, s); if (n.k < s.n) return false; const share = n.hits / s.n; J.data.beat = share; if (share >= (s.ok || 0.55)) return true; n.k = -4; n.hits = 0; n.last = -1; J.chat([[s.judge || '', s.again || 'Almost. Once more, and listen this time.']]); return false; },
    goal: (s) => 'Play on the beat',
  },
  /** Into a real room, when somebody has built one: kind or trade of it. */
  room: { run: (s, J) => { const r = J.play.rooms?.room; return !!r && (!s.kind || r.kind === s.kind) && (!s.trade || r.trade === s.trade); }, goal: () => 'Go inside', begin(s, J, n) { n.at = s.at ? J.where(val(s.at, J), {}) : null; if (n.at) J.guide(n.at, s); }, end(s, J) { J.guide(null); }, aim: (s, J, n) => (n.at ? [{ ...n.at, r: 1.6, color: GOLD, stay: true, main: true }] : null) },
  ...TAIL,
};
/** Something that breaks when it is shaken. J.data.whole runs from 100 down to 0. */
export const fragile = (words = 'That was the cake.', o = {}) => {
  let v0 = null, h0 = 0, hurt = 0; return (J, dt) => {
    if (!(dt > 0)) return null; const D = J.data, V = J.play.vehicle, me = J.me, v = V ? V.v || 0 : me.speed, h = V ? V.h : me.heading; D.whole ??= 100; if (v0 != null) { const a = Math.abs(v - v0) / dt, side = Math.abs(wrap(h - h0) / dt * v), push = Math.hypot(clamp(a, 0, 30), clamp(side, 0, 30)), lim = V ? 5.2 : 9; if (V && push > lim) hurt += (push - lim) * dt * 0.8; if (!V && me.mode === 'jump') hurt += dt * 9; if (!V && me.speed > 3.4) hurt += dt * 1.1; } v0 = v; h0 = h;
    const c = J.stat.crash + J.stat.fall; if (c > (D.bumps ??= c)) { hurt += 16 * (c - D.bumps); D.bumps = c; J.chat([o.ouch || ['', pickOne(['Easy!', 'The box said a word it should not know.', 'That was a tier.'], c)]]); } if (hurt > 0) { D.whole = Math.max(0, D.whole - hurt); hurt = 0; } J.meter(D.whole / 100, o.name || 'Cake'); return D.whole <= 0 ? words : null;
  };
};
const pickOne = (a, i) => a[i % a.length];
export { near, riding, pointer };
