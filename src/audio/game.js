// The sounds of the game, on top of those of the city (sound.js): one mixer with groups, a pool of single sounds that knows what matters, rooms that answer, things that move and whatever you sit in.
// Nothing here knows the game; src/walk/play/sounds.js tells it what happens where.
import { HITS } from './hits.js'; import { VOICES } from './throat.js'; import { MOTORS, motorOf, gearbox, hornOf } from './motors.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), CALLS = new Set(VOICES);
/** How much of a sound is left d metres away when it is half as loud at `far`; pan and dullness come from the same place. */
export const fade = (d, far) => 1 / (1 + Math.pow(Math.max(0, d) / Math.max(0.1, far), 1.6));
/** Who has to go when too many sound at once: the least important, and among these the softest. Returns its place in the list, or -1 when the new one is not worth it. */
export function weakest(list, prio, loud) { let k = -1, w = prio * 10 + loud; list.forEach((v, i) => { const s = v.prio * 10 + v.loud; if (s < w) { w = s; k = i; } }); return k; }

/** bus: what sound.js gives (ctx, out: into the city's own chain, world: everything outside, final: past the city's compressor, wet, synth, few). */
export function createGame(bus) {
  const { ctx, few } = bus, SR = ctx.sampleRate, MAX = few ? 9 : 20, live = [], bank = new Map(), jobs = new Map(), ends = new Set(), crew = [null, null], KEEP = few ? 14e6 : 48e6, L = { x: 0, y: 0, z: 1.6, rx: 1, ry: 0, vx: 0, vy: 0 }; let ids = 0, held = 0, dead = false, roomNow = '', slot = null, dipT = 0;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filter = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, ease = (p, v, T = 0.08) => p.setTargetAtTime(v, ctx.currentTime, T);
  // groups -> one bus with its own gentle hand on the loudest moments -> the last limiter of sound.js
  const sum = gain(1), glue = ctx.createDynamicsCompressor(); glue.threshold.value = -12; glue.ratio.value = 4; glue.attack.value = 0.003; glue.release.value = 0.16; glue.knee.value = 8; sum.connect(glue).connect(gain(0.415, bus.final)); // the last gain takes back what the two compressors add by themselves
  const LEVEL = { engine: 0.6, fx: 1.15, voice: 1.1, radio: 0.8, music: 0.45, ui: 0.7 }, G = {}, vol = { ...LEVEL }; for (const k in LEVEL) G[k] = gain(LEVEL[k], sum); const send = gain(0);

  // two hands: what takes long (the hum of a place, thunder, the answer of a room) must not hold up a crash that is wanted now
  const long = (m) => (m.kind === 'loop' || m.kind === 'room' || HITS[m.name]?.sec > 3 ? 1 : 0);
  function hand(i) {
    if (crew[i] !== null) return crew[i];
    try { const w = (crew[i] = new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module' })); w.onmessage = ({ data: m }) => { const f = jobs.get(m.id); jobs.delete(m.id); if (f && !dead) f.ok(m.a && buffer(m.a, m.rate)); }; w.onerror = () => { crew[i] = false; for (const [id, f] of jobs) if (f.i === i) { jobs.delete(id); f.ok(null); } }; } catch { crew[i] = false; /* the game goes on without these */ }
    return crew[i];
  }
  function buffer(chs, rate) { const b = ctx.createBuffer(chs.length, chs[0].length, rate); chs.forEach((c, i) => b.copyToChannel(c, i)); return b; }
  const ask = (m) => new Promise((ok) => { const i = long(m), w = !dead && hand(i); if (!w) return ok(null); const id = ++ids; jobs.set(id, { ok, i }); w.postMessage({ rate: SR, id, ...m }); }), bytes = (b) => (b ? b.length * b.numberOfChannels * 4 : 0);
  /** A sound that has been worked out stays; those not heard for the longest go when all of them take too much memory. */
  function get(key, m) {
    let b = bank.get(key); if (b === undefined) { b = ask(m).then((x) => { bank.set(key, x); held += bytes(x); if (held > KEEP) for (const [k, v] of bank) { if (!v || k === key || v instanceof Promise) continue; bank.delete(k); held -= bytes(v); if (held <= KEEP) break; } return x; }); bank.set(key, b); return b; }
    if (b && !(b instanceof Promise)) { bank.delete(key); bank.set(key, b); } return b;
  }

  const spot = { d: 0, pan: 0 }; // asked every frame, so there is only one
  function place(o) { const dx = o.x - L.x, dy = o.y - L.y, dz = (o.z ?? L.z) - L.z, h = Math.hypot(dx, dy), d = Math.hypot(h, dz * 0.7), known = d >= 0 && d < 1e9; spot.d = known ? d : 1e9; spot.pan = !known || h < 0.6 ? 0 : cl(((dx * L.rx + dy * L.ry) / h) * Math.min(1, h / 3.5) * 0.82, -1, 1); return spot; }
  const pan = () => { const p = ctx.createStereoPanner?.(); return p || null; };
  /** Plays a buffer. o: { x, y, z (none: it belongs to the listener), gain, far, rate, group, prio, at: seconds from now, cut, loop, dry } -> { stop(T), set(o), done } or null when nobody would hear it. */
  function start(buf, o = {}) {
    if (!buf || dead) return null; const P = o.x == null ? { d: 0, pan: o.pan || 0 } : place(o), loud = (o.gain ?? 1) * (o.x == null ? 1 : fade(P.d, o.far || 8)), prio = o.prio ?? 1; if (loud < 0.006 && !o.loop) return null; if (live.length >= MAX) { const k = weakest(live, prio, loud); if (k < 0) return null; live[k].stop(0.03); live.splice(k, 1); }
    const s = ctx.createBufferSource(), g = gain(0), lp = o.x == null && !o.cut ? null : filter('lowpass', o.cut || cl(17000 / (1 + P.d / 38), 500, 17000), 0.5), p = P.pan || o.loop || o.x != null ? pan() : null, t = ctx.currentTime + (o.at || 0); s.buffer = buf; s.playbackRate.value = o.rate || 1; s.loop = !!o.loop; if (o.loopStart) { s.loopStart = o.loopStart; s.loopEnd = o.loopEnd; }
    let n = s; if (lp) n = n.connect(lp); n = n.connect(g); if (p) { p.pan.value = P.pan; n = n.connect(p); } n.connect(G[o.group || 'fx']); let e = null; if (!o.dry) { e = gain((o.x == null ? 0.5 : 0.55) + Math.min(0.9, P.d / 22)); g.connect(e).connect(send); } if (o.x != null && o.street !== false && !o.dry) { const w = gain(Math.min(0.5, 0.06 + P.d / 90)); g.connect(w).connect(bus.wet); ends.add(w); e ? (e.w = w) : 0; }
    g.gain.setValueAtTime(o.loop ? 0 : loud, t); if (o.loop) g.gain.setTargetAtTime(loud, t, o.rise ?? 0.03); const v = { prio, loud, done: false, group: o.group || 'fx', name: o.name, stop(T = 0.05) { if (v.done) return; v.done = true; const c = ctx.currentTime; g.gain.cancelScheduledValues(c); g.gain.setTargetAtTime(0, c, T); try { s.stop(c + T * 6 + 0.02); } catch { /* over already */ } }, set(q) { Object.assign(o, q); const P2 = o.x == null ? { d: 0, pan: 0 } : place(o); v.loud = (o.gain ?? 1) * (o.x == null ? 1 : fade(P2.d, o.far || 8)); if (!v.done) ease(g.gain, v.loud, 0.06); if (p) ease(p.pan, P2.pan, 0.06); if (lp) ease(lp.frequency, o.cut || cl(17000 / (1 + P2.d / 38), 500, 17000)); if (q.rate) ease(s.playbackRate, q.rate, 0.05); } };
    s.onended = () => { v.done = true; const i = live.indexOf(v); if (i >= 0) live.splice(i, 1); g.disconnect(); lp?.disconnect(); p?.disconnect(); if (e) { e.disconnect(); if (e.w) { e.w.disconnect(); ends.delete(e.w); } } }; live.push(v); s.start(t); return v;
  }
  const turn = new Map();
  /** One of the sounds of hits.js or throat.js by its name. Unknown names are silent. o as for start(), and who: { female, r } for a call. */
  function hit(name, o = {}) {
    const H = HITS[name], C = !H && CALLS.has(name); if (!H && !C) return null; const n = H ? H.n : 3, k = (turn.get(name) || 0) % n; turn.set(name, k + 1 + (n > 2 && Math.random() < 0.4 ? 1 : 0)); const base = H ? { gain: H.gain, far: H.far, prio: H.prio, group: H.group } : { gain: 0.42, far: name === 'whistle' ? 26 : /scream|hey|ow|whoa/.test(name) ? 13 : 5, prio: 2, group: 'voice' }, who = o.who || { female: Math.random() < 0.5, r: Math.random() }, w = Math.round((who.r || 0) * 5) / 5;
    const q = { ...base, rate: 0.96 + Math.random() * 0.08, name, ...o, gain: base.gain * (o.gain ?? 1) }; if (o.x != null && q.gain * fade(place(o).d, q.far) < 0.006) return null; const key = C ? `${name}/${who.female ? 'f' : 'm'}${w}/${k % 2}` : `${name}/${k}`, b = get(key, C ? { kind: 'call', name, who: { female: !!who.female, r: w }, seed: (k % 2) + 1 } : { kind: 'hit', name, seed: k, ...(H.rate ? { rate: Math.round(SR * H.rate) } : null) }); if (!(b instanceof Promise)) return start(b, q);
    const t = ctx.currentTime; b.then((x) => { const late = ctx.currentTime - t; if (x && late < 0.6 + (o.at || 0)) start(x, { ...q, at: Math.max(0, (o.at || 0) - late) }); }); return null; // the first time it comes a moment late
  }
  /** Works some of them out beforehand, a few at a time. */
  async function ready(names) { for (const n of names) { if (dead) return; if (HITS[n]) for (let k = 0; k < Math.min(2, HITS[n].n); k++) await get(`${n}/${k}`, { kind: 'hit', name: n, seed: k }); } }

  // loops: a place, the rain on the roof. Each exists once and is only louder or softer
  const loops = new Map();
  function loop(name, g, cut = 0) { let l = loops.get(name); if (!l) { if (g < 0.004) return; l = { v: null, g: 0 }; loops.set(name, l); Promise.resolve(get('loop/' + name, { kind: 'loop', name })).then((b) => { if (b && !dead && !l.off) l.v = start(b, { loop: true, gain: l.g, group: 'fx', prio: 3, dry: true, rise: 0.5, name: 'loop ' + name }); }); } if (Math.abs(l.g - g) > 0.002 || l.cut !== cut) { l.g = g; l.cut = cut; l.v?.set({ gain: g, cut: cut || 16000 }); } if (g < 0.004 && l.v) { l.v.stop(0.4); l.off = true; loops.delete(name); } }

  /** The room you are in answers: '' is the open street. */
  function room(kind) {
    if (kind === roomNow) return; roomNow = kind; const old = slot; slot = null; if (old) { ease(old.g.gain, 0, 0.15); setTimeout(() => { old.c.disconnect(); old.g.disconnect(); try { send.disconnect(old.c); } catch { /* gone with the context */ } }, 1500); } if (!kind) return ease(send.gain, 0, 0.1);
    Promise.resolve(get('room/' + kind, { kind: 'room', name: kind })).then((b) => { if (!b || dead || roomNow !== kind) return; const c = ctx.createConvolver(), g = gain(0); c.normalize = false; c.buffer = b; send.connect(c); c.connect(g).connect(sum); ease(g.gain, 0.5, 0.1); ease(send.gain, { lobby: 0.8, hall: 0.9, shop: 0.45, home: 0.4 }[kind] ?? 0.5, 0.1); slot = { c, g }; });
  }

  /** Something that sounds all the time and moves: type of synthesizer, first message. far as above. */
  function source(type, init, { group = 'fx', chs = 1, far = 12, wet = 0.1 } = {}) {
    const { n, post } = bus.synth(type, chs), g = gain(0), lp = filter('lowpass', 16000, 0.5), p = chs === 1 ? pan() : null, w = gain(wet, bus.wet); n.connect(lp).connect(g); (p ? g.connect(p) : g).connect(G[group]); g.connect(w); for (const m of [init].flat()) if (m) post(m); let last = null, gone = false;
    const S = { post, d: 0, get gone() { return gone; }, set(gn, T = 0.07) { ease(g.gain, gn, T); }, cut(f) { ease(lp.frequency, f, 0.1); }, /** at: { x, y, z }; returns the shift of pitch, from how fast the distance changes. */ at(o, gn = 1, dt = 0.016) { const P = place(o), dop = last == null || dt <= 0 ? 1 : cl(1 - (P.d - last) / dt / 343, 0.88, 1.14); last = P.d; S.d = P.d; ease(g.gain, gn * fade(P.d, far), 0.07); if (p) ease(p.pan, P.pan, 0.07); ease(lp.frequency, cl(16000 / (1 + P.d / 70), 500, 16000), 0.1); ease(w.gain, Math.min(0.7, wet + P.d / 120), 0.2); return dop; }, end(T = 0.12) { if (gone) return; gone = true; ends.delete(S); ease(g.gain, 0, T); setTimeout(() => { try { post({ ev: 'end' }); } catch { /* closed */ } n.disconnect(); lp.disconnect(); g.disconnect(); p?.disconnect(); w.disconnect(); }, T * 6000 + 150); } }; ends.add(S); return S;
  }

  /** Horns that are held: on() ... off(). */
  function horn(t, no, o) { const H = hornOf(t, no), key = `horn/${t}/${no % 23}`; let v = null, off = 0; const go = (b) => { if (b && !dead && (!off || off > ctx.currentTime)) v = start(b, { gain: 0.5, far: t === 5 ? 34 : 24, prio: 4, name: 'horn', ...o, loop: true, rise: 0.006, loopStart: 0.25, loopEnd: 0.25 + Math.round(0.6 * SR) / SR }); if (v && off) setTimeout(() => v.stop(0.02), Math.max(20, (off - ctx.currentTime) * 1000)); }, b = get(key, { kind: 'horn', horn: H, sec: 1.1, seed: 1 + (no % 23) }); if (b instanceof Promise) b.then(go); else go(b); return { set: (q) => v?.set(q), off(T = 0) { off = ctx.currentTime + Math.max(0.05, T); if (v) { if (T) setTimeout(() => v.stop(0.02), T * 1000); else v.stop(0.02); } } }; }

  const game = {
    ctx, G, L, hit, start, get, ask, ready, loop, room, source, horn, ease, gain, filter, place, fade, get voices() { return live; }, get bank() { return bank; }, get held() { return held; }, get dead() { return dead; }, motorOf, MOTORS, gearbox,
    /** Loudness of a group, 1 = as built. */ level(k, v, T = 0.15) { if (vol[k] !== LEVEL[k] * v) { vol[k] = LEVEL[k] * v; ease(G[k].gain, vol[k], T); } },
    /** The blow of a crash: for a moment everything else steps back. */ dip(deep = 0.4, T = 0.5) { const c = ctx.currentTime; if (c < dipT) return; dipT = c + 0.6; for (const k of ['engine', 'radio', 'music']) { G[k].gain.cancelScheduledValues(c); G[k].gain.setTargetAtTime(vol[k] * (1 - deep), c, 0.02); G[k].gain.setTargetAtTime(vol[k], c + T * 0.5, T); } },
    dispose() { dead = true; for (const w of crew) w?.terminate?.(); for (const v of live.slice()) v.stop(0.02); for (const e of [...ends]) e.end?.(); jobs.clear(); bank.clear(); loops.clear(); try { sum.disconnect(); glue.disconnect(); } catch { /* the context is gone */ } },
  };
  return game;
}
