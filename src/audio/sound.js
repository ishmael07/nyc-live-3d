// Live sound: the nearest trains and buses, the space around you, and the announcements. Off until the listener asks for it.
import dspSource from './dsp.js?raw';
import gameSource from './game-dsp.js?raw';
import { slug } from './slug.js';
import { tell } from '../calm.js';
import { createStreet } from './street.js';
import { busCarries, trainCarries } from './place.js';
import { dataUrl as kept } from '../city/source.js';
import { comeBack } from './spotify-back.js';
comeBack({ finish: (got) => import('./spotify.js').then(async (m) => { const a = m.createAccount(), r = await a.finish(got); a.dispose(); return r; }) }); // somebody returns from the login at Spotify: before anything else reads the address
const NEW = new Set(['R142', 'R142A', 'R143', 'R160', 'R179', 'R188', 'R211A', 'R211S', 'R211T']); // cars with recorded announcements
const driveOf = (c) => (c === 'R142' ? 'onix' : /^R160/.test(c) ? 'r160' : /^R211/.test(c) ? 'r211' : isNew(c) ? 'mitrac' : 'dc');
const isNew = (c) => NEW.has(c) || /^(R142|R143|R160|R179|R188|R211)/.test(c);
const KIND = { 1: 'local', 2: 'express', 3: 'express', 4: 'express', 5: 'express', 6: 'local', '6X': 'express', '7X': 'express', A: 'express', C: 'local', B: 'express', D: 'express' };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createSound({ net, live, bus, app, ride, fleetOf, lenOf, busModel, stopById, base, few = false }) {
  let ctx = null, own = null, on = false, ready = false, starting = null, out, world, shut, final, bus2 = null, veh, wet, amb, ambTop, room, chain, streets = null, afoot = null, cardT = ''; const V = new Map(), clips = new Map();
  const noise = (sec, f) => { const b = ctx.createBuffer(2, sec * ctx.sampleRate, ctx.sampleRate); for (let c = 0; c < 2; c++) f(b.getChannelData(c), c); return b; };
  const loop = (buf, dest) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.loop = true; g.gain.value = 0; s.connect(g).connect(dest); s.start(0, Math.random() * 5); return g.gain; };
  const bq = (type, f, q = 0.7, gain = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };

  // Browsers may refuse to start the speakers, or stop them later (a phone call, other headphones): ask again, and again at the next tap.
  function wake() { if (ctx && ctx.state !== 'running') try { ctx.resume()?.catch?.(() => {}); } catch { /* the next tap tries again */ } }
  for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (on) wake(); }, { capture: true, passive: true });
  const heard = async (ms) => { for (let i = 0; i < ms / 50 && ctx.state !== 'running'; i++) await new Promise((y) => setTimeout(y, 50)); return ctx.state === 'running'; };
  // one vehicle's synthesizer: on the audio thread, or on the page where there is none
  function synth(type, chs = 1) {
    if (!own) { const n = new AudioWorkletNode(ctx, type, { numberOfInputs: 0, outputChannelCount: [chs], processorOptions: { half: few } }); return { n, post: (m) => n.port.postMessage(m) }; }
    const p = new own.TYPES[type](), n = ctx.createScriptProcessor(2048, 1, chs), part = Array.from({ length: chs }, () => new Float32Array(128)); n.onaudioprocess = (e) => { for (let i = 0; i < 2048; i += 128) { p.process(null, [part]); for (let c = 0; c < chs; c++) e.outputBuffer.getChannelData(c).set(part[c], i); } };
    return { n, post: (m) => p.port.onmessage({ data: m }) };
  }

  async function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw new Error('it has no Web Audio');
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older Safari */ }
    if (!ctx || ctx.state === 'closed') { try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); } } wake();
    // The synthesizer travels inside this file, so nothing separate can be blocked or go missing. No audio thread: it runs on the page.
    own = null;
    try {
      if (!window.AudioWorkletNode || !ctx.audioWorklet) throw new Error('no audio thread');
      for (const src of [dspSource, gameSource]) { // the second borrows its tools from the first
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        try { await Promise.race([ctx.audioWorklet.addModule(url), new Promise((_, no) => setTimeout(() => no(new Error('audio thread did not answer')), 5000))]); } finally { URL.revokeObjectURL(url); }
      }
    } catch (e) { console.warn('Sound runs on the page:', e?.message); const a = await import('./dsp.js'), b = await import('./game-dsp.js'); a.setRate(ctx.sampleRate); own = { TYPES: { ...a.TYPES, ...b.GAME } }; }
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = 0.004; lim.release.value = 0.18;
    out = ctx.createGain(); out.gain.value = 0; const soft = ctx.createWaveShaper(), n = 1025, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, y = Math.abs(x); cv[i] = Math.sign(x) * (y < 0.6 ? y : 0.6 + 0.35 * Math.tanh((y - 0.6) / 0.35)); } soft.curve = cv; // rounds off peaks, never clips
    // The city goes through one hand, the game (game.js) through another; the last limiter holds both together.
    final = ctx.createDynamicsCompressor(); final.threshold.value = -4; final.knee.value = 3; final.ratio.value = 20; final.attack.value = 0.002; final.release.value = 0.12; const calm = ctx.createGain(); calm.gain.value = 0.54; /* a compressor of the browser makes louder what it has pressed; the city is brought back under the game */ out.connect(lim).connect(calm).connect(final).connect(soft).connect(ctx.destination);
    world = ctx.createGain(); shut = bq('lowpass', 20000, 0.5); world.connect(shut).connect(out); // everything outside: closed windows take its top away
    // the ring of a tiled station or tunnel
    const rev = ctx.createConvolver(), R = ctx.sampleRate; rev.buffer = noise(2.4, (d) => { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / R, k = 0.5 * Math.exp(-t * 1.6); l += ((Math.random() * 2 - 1) - l) * (0.12 + k); d[i] = l * Math.exp(-t * 2.7) * (t < 0.012 ? t / 0.012 : 1); } for (const [t, a] of [[0.019, 0.5], [0.031, -0.4], [0.047, 0.35], [0.071, -0.28]]) d[Math.floor((t + Math.random() * 0.004) * R)] += a; });
    veh = ctx.createGain(); veh.connect(world); wet = ctx.createGain(); wet.gain.value = 0; wet.connect(rev).connect(world);
    // city: distant traffic, soft and uneven. Underground: fans and the building's hum
    const pinkish = (lp, wob) => (d) => { let a = 0, b = 0; const n = d.length, p = Math.random() * 6; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a += (w - a) * lp; b += (a - b) * lp * 2; const u = i / n; d[i] = b * (1 + wob * Math.sin(u * 6.2832 * 2 + p) + wob * 0.6 * Math.sin(u * 6.2832 * 5 + p * 2)) * 2.4; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[n - 4000 + i] = d[n - 4000 + i] * (1 - k) + d[i] * k; } };
    const hp = bq('highpass', 125) /* lower than that it is no traffic but a train under the pavement */, top = bq('lowpass', 4000, 0.5); ambTop = top.frequency; hp.connect(top).connect(world); amb = loop(noise(9, pinkish(0.05, 0.4)), hp); room = loop(noise(7, pinkish(0.03, 0.12)), out);
    // speakers: inside a new car, a conductor's microphone, on the platform, on a bus
    const pa = (lo, hi, drive, dry, send) => { const i = bq('highpass', lo), l = bq('lowpass', hi), e = bq('peaking', 1900, 0.9, 5), g = ctx.createGain(), s = ctx.createGain(); let n = i; if (drive) { const w = ctx.createWaveShaper(); w.curve = Float32Array.from({ length: 1025 }, (_, k) => Math.tanh((k / 512 - 1) * drive) / Math.tanh(drive)); i.connect(w); n = w; } n.connect(e).connect(l).connect(g); g.gain.value = dry; s.gain.value = send; g.connect(out); l.connect(s).connect(wet); return i; };
    chain = { car: pa(240, 6500, 0, 1.0, 0.05), mic: pa(420, 3000, 3.2, 0.66, 0.06), platform: pa(330, 4200, 1.4, 0.62, 0.45), bus: pa(260, 5600, 0, 0.85, 0.02) }; bus2 = { ctx, out, world, final, wet, synth, few: !!own || few }; ready = true;
  }

  // ------------------------------------------------------------------ announcements
  let q = [], playing = 0, node = null;
  const clip = (n) => { let c = clips.get(n); if (!c) { c = fetch(kept(`${base}audio/voice/${n}.mp3`)).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((b) => new Promise((y, z) => ctx.decodeAudioData(b, y, z))).catch(() => null); clips.set(n, c); if (clips.size > 160) clips.delete(clips.keys().next().value); } return c; };
  function say(ch, list, prio = 0) { list = list.filter(Boolean); if (!on || !list.length) return; if (prio) { q = q.filter((x) => x.prio); } if (q.length > 2) return; q.push({ ch, list, prio, t: performance.now() }); list.forEach((x) => typeof x === 'string' && clip(x)); next(); }
  async function next() {
    if (playing || !q.length) return; const j = q.shift(); if (performance.now() - j.t > 9000) return next(); playing = 1;
    const bufs = await Promise.all(j.list.map((x) => (typeof x === 'number' ? x : clip(x)))); let t = ctx.currentTime + 0.05;
    for (const b of bufs) { if (typeof b === 'number') { t += b; continue; } if (!b) continue; const s = ctx.createBufferSource(); s.buffer = b; s.connect(chain[j.ch]); s.start(t); node = s; t += b.duration + 0.02; }
    veh.gain.setTargetAtTime(0.5, ctx.currentTime, 0.12); veh.gain.setTargetAtTime(1, t, 0.4); // the loudspeaker wins over the noise
    setTimeout(() => { playing = 0; next(); }, Math.max(0, (t - ctx.currentTime) * 1000 + 250));
  }
  const hush = () => { q = []; veh?.gain.cancelScheduledValues(0); veh?.gain.setTargetAtTime(1, ctx.currentTime, 0.3); try { node?.stop(); } catch { /* already over */ } };
  const others = (id, route) => { const s = net.stops[id], r = new Set((net.complexes[s.c] || [id]).flatMap((i) => net.stops[i].r)); return [...r].filter((x) => !/X$/.test(x) && x !== route.replace(/X$/, '') && x !== 'SI').sort((a, b) => net.route(a).o - net.route(b).o).slice(0, 7); };
  const lineClip = (g, r) => `${g}/r-${r}${KIND[r] ? '-' + KIND[r] : ''}`;
  const toward = (g, id, dir) => { const d = net.stops[id]?.dl?.[dir]; return d && `${g}/to-${slug(d)}`; };
  // what is said on board, from where the train is
  let brd = null;
  function onboard(t, now) {
    const w = t.where(now), P = t.path, nw = isNew(fleetOf(t).cls), id = P.ids[w.i], st = slug(net.stops[id].n), left = t.times[w.i][1] - now, last = w.i === P.ids.length - 1; if (brd?.id !== t.id) { brd = { id: t.id, i: w.at ? w.i : -1, arr: w.i, dep: w.at ? -1 : w.i, clr: -1 }; hush(); }
    if (!w.at && t.speed > 2 && brd.dep !== w.i) { brd.dep = w.i; const from = P.ids[Math.max(0, w.i - 1)]; if (nw) say('car', ['t/this', toward('t', from, t.dir), lineClip('t', t.route), 0.35, 't/next', `t/${st}`]); else say('mic', [`c/${st}`, 'c/next']); }
    if (!w.at && brd.arr !== w.i && P.at[w.i] - t.dist < 170 && t.speed > 1) { brd.arr = w.i; const o = others(id, t.route); if (nw) say('car', ['t/this', `t/${st}`, ...(last ? [0.3, 't/last'] : o.length ? [0.3, 't/transfer', ...o.flatMap((r, k) => (k && k === o.length - 1 ? ['t/and'] : []).concat(`t/x-${r}`)), o.length > 1 ? 't/trains' : 't/train'] : [])], 1); else say('mic', ['c/this', `c/${st}`], 1); }
    if (w.at && !last && left < 9.5 && left > 4 && brd.clr !== w.i) { brd.clr = w.i; say(nw ? 'car' : 'mic', [nw ? 'd/clear' : 'c/clear'], 1); }
  }
  let plt = null;
  function platform(stop, now) {
    const k = stop.id + stop.dir; if (plt?.k !== k) { plt = { k, said: new Set(), last: now - 60 }; hush(); }
    const n = live.arrivals([stop.id], 60).find((x) => x.trip.dir === stop.dir && x.t > now + 2); if (!n) return; const t = n.t - now, who = [toward('p', stop.id, stop.dir)?.replace('/to-', '/to-'), lineClip('p', n.trip.route)];
    if (t < 34 && t > 6 && !plt.said.has(n.trip.id)) { plt.said.add(n.trip.id); plt.last = now; say('platform', ['p/there', ...who, 'p/coming'], 1); }
    else if (t > 45 && now - plt.last > 75) { plt.last = now; const tr = live.trains.get(n.trip.id), i = tr?.path?.ids.indexOf(stop.id), away = tr && i >= 0 ? i - tr.where(now).i : 0; if (away >= 1 && away <= 3) say('platform', ['p/there', ...who, `p/away-${away}`]); else if (Math.random() < 0.3) say('platform', ['p/say']); }
  }
  let bz = null;
  async function busSay(b) {
    if (bz?.id === b.id && bz.s === b.nextStop) return; const first = bz?.id !== b.id; bz = { id: b.id, s: b.nextStop }; if (first) hush(); if (!b.nextStop) return; streets ||= fetch(kept(`${base}audio/voice/bus.json`)).then((r) => r.json()).then((l) => new Set(l)).catch(() => new Set());
    const S = await streets, s = stopById(b.nextStop); if (!s || bz?.id !== b.id) return; const p = s[1].split('/').map((x) => slug(x.trim())).filter((x) => S.has(x)); if (!p.length) return; say('bus', ['b/next', `b/${p[0]}`, ...(p[1] ? ['b/at', `b/${p[1]}`] : [])]);
    if (!first && Math.random() < 0.6) setTimeout(() => { if (V.has('b' + b.id) && bz?.id === b.id) { V.get('b' + b.id).post({ ev: 'request' }); say('bus', [0.45, 'b/request']); } }, 5200);
  }

  // ------------------------------------------------------------------ vehicles
  function voice(key, type, init) {
    const { n, post } = synth(type), lp = bq('lowpass', 16000, 0.5), g = ctx.createGain(), p = ctx.createStereoPanner?.(), s = ctx.createGain(); g.gain.value = 0; s.gain.value = 0;
    n.connect(lp).connect(g); (p ? g.connect(p) : g).connect(veh); g.connect(s).connect(wet); post(init);
    const v = { key, post, set(gain, pan, cut, send, t) { if (!isFinite(gain + pan + cut + send)) return; const c = ctx.currentTime; g.gain.setTargetAtTime(gain, c, 0.07); p?.pan.setTargetAtTime(pan, c, 0.07); lp.frequency.setTargetAtTime(cut, c, 0.09); s.gain.setTargetAtTime(send, c, 0.2); }, end() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => { post({ ev: 'end' }); n.disconnect(); lp.disconnect(); g.disconnect(); p?.disconnect(); s.disconnect(); }, 700); } };
    V.set(key, v); return v;
  }
  let lastT = 0; const L = { x: 0, y: 0, z: 0 };
  // called with every drawn frame: eye = camera position in metres, bearing in degrees
  // foot: for someone who walks through the city (walk/index.js, ear): what is around them, and the station, train or bus they are in
  /** Whatever goes wrong with the sound, the picture goes on. */
  function frame(...a) { if (on && ready) try { hear(...a); } catch (e) { tell('Sound of the city', e); } }
  function hear(now, eye, bearing, zoom, look, foot = null) {
    const c = ctx.currentTime, dt = c - lastT; if (dt < 0.03 && dt >= 0) return; lastT = c; const tunnel = foot ? foot.below : ride.inTunnel, aboard = foot && (foot.train || foot.bus), R = foot ? (aboard || foot.stop || foot.below ? { mode: 'cab', id: foot.train?.id, stop: foot.stop } : null) : ride.active; const br = (bearing * Math.PI) / 180, rx = Math.cos(br), ry = -Math.sin(br);
    // Up close you listen from the camera. From higher up you listen from just above the middle of the screen, so the map is never silent.
    if (R || !look) { L.x = eye.x; L.y = eye.y; L.z = eye.z; } else { const D = Math.hypot(eye.x - look[0], eye.y - look[1], eye.z), k = Math.min(1, 48 / D); L.x = look[0] + (eye.x - look[0]) * k; L.y = look[1] + (eye.y - look[1]) * k; L.z = eye.z * k; }
    const quiet = R ? 1 : clamp(1.25 - (15.5 - zoom) * 0.2, 0.35, 1), walks = foot && !tunnel && !aboard, sits = !!api.riding || !!aboard, M = foot ? api.mix : null, reach = walks ? 400 : 900; /* in the street one hears what the street lets through: place.js */
    const f = app.following, fid = R?.id || (!foot && f?.type === 'train' && zoom > 15.5 ? f.id : null), bid = foot ? foot.bus?.id : f?.type === 'bus' && zoom > 15.5 ? f.id : null, cand = [];
    if (zoom > 12 || R) {
      for (const t of live.trains.values()) {
        if (t.dist == null) continue; let dx = t.pos[0] - L.x, dy = t.pos[1] - L.y; if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue; const len = lenOf(t), ux = Math.cos(t.heading), uy = Math.sin(t.heading), al = clamp(-(dx * ux + dy * uy), -len / 2, len / 2); dx += ux * al; dy += uy * al; const z = t.pos[2] + 1 - L.z, d = Math.hypot(dx, dy, z), me = t.id === fid, under = t.pos[2] < -2, far = me && !R ? Math.min(d, 45) : d;
        let g = foot && !tunnel ? trainCarries(far, { flat: Math.hypot(dx, dy), under, vent: api.vent, riding: sits, calm: api.calm }) : 1 / (1 + Math.pow(far / 26, 1.55)); if (under && !tunnel && !foot) g *= 0.55; g *= quiet; if (!under && tunnel) g *= 0.05; if (tunnel && !me) g /= 1 + (far / 70) ** 3; cand.push({ k: 't' + t.id, t, g: me ? Math.max(g, 0.5) : g, d: far, dx, dy, under, me });
      }
      for (const b of bus.map.values()) { const dx = b.x - L.x, dy = b.y - L.y; if (Math.abs(dx) > 500 || Math.abs(dy) > 500) continue; const me = b.id === bid, d = Math.hypot(dx, dy, 1.5 - L.z), far = me ? Math.min(d, 28) : d, g = (tunnel ? 0.03 : 0.85 * quiet) * (foot && !me ? busCarries(far) : 1 / (1 + Math.pow(far / 17, 1.6))); cand.push({ k: 'b' + b.id, b, g, d: far, dx, dy, me }); }
    }
    cand.sort((a, b) => b.g + (V.has(b.k) ? 0.01 : 0) - a.g - (V.has(a.k) ? 0.01 : 0)); if (cand.length && cand[0].g < 0.2 && !tunnel && !foot) cand[0].g = Math.max(cand[0].g, Math.min(0.2, cand[0].g * 5)); let nt = 0, nb = 0; const keep = new Set();
    for (const o of cand) {
      if (o.g < 0.012 || (o.t ? nt >= (own ? 1 : 4) : nb >= (own ? 1 : 4))) continue; o.t ? nt++ : nb++; keep.add(o.k); let v = V.get(o.k); const hd = Math.hypot(o.dx, o.dy) || 1, pan = clamp(((o.dx * rx + o.dy * ry) / hd) * Math.min(1, hd / 14) * 0.85, -1, 1), dop = v?.d != null && !o.me ? clamp(1 - (o.d - v.d) / Math.max(dt, 0.02) / 343, 0.92, 1.08) : 1;
      if (o.t) {
        const t = o.t; if (!v) { const cl = fleetOf(t).cls; v = voice(o.k, 'nyc-train', { drive: driveOf(cl), len: lenOf(t) / fleetOf(t).cars }); v.v = t.speed; v.a = 0; v.h = t.heading; v.nw = isNew(cl); v.cv = 0; v.dr = t.door || 0; v.mv = t.speed > 0.3; }
        const sp = Math.max(0, t.speed || 0), k = 1 - Math.exp(-dt / 0.35); v.a += ((sp - v.v) / Math.max(dt, 0.02) - v.a) * k; v.v = sp; const dh = Math.abs(Math.atan2(Math.sin(t.heading - v.h), Math.cos(t.heading - v.h))) / Math.max(dt, 0.02) / Math.max(sp, 1); v.h = t.heading; v.cv += (clamp((dh - 0.0035) / 0.007, 0, 1) - v.cv) * k;
        if (v.mv && sp < 0.12) { v.mv = false; v.post({ ev: 'stopped' }); } else if (!v.mv && sp > 0.3) { v.mv = true; v.post({ ev: 'release' }); }
        const w = t.where(now), left = t.times[w.i][1] - now; if (w.at && w.i < t.path.ids.length - 1 && left < 6.2 && left > 3 && v.ch !== w.i) { v.ch = w.i; v.post({ ev: 'chime' }); }
        const dr = t.door || 0; if (dr > v.dr + 0.001 && !v.op) { v.op = 1; v.post({ ev: 'doors', dir: 1 }); } else if (dr < v.dr - 0.001 && v.op !== 0) { v.op = 0; v.post({ ev: 'doors', dir: -1 }); } v.dr = dr;
        const inside = o.me && R && R.mode === 'cab' ? 1 : 0; v.post({ set: { v: sp, a: clamp(v.a, -1.6, 1.6), curve: v.cv, el: t.pos[2] > 3 ? 1 : 0.15, inside, dop } });
        v.set(Math.min(0.9, o.g * 1.25), inside ? 0 : pan, o.under && !tunnel ? (foot ? 260 : 700) : clamp(17000 / (1 + o.d / 90), 900, 16000), tunnel ? 0.34 : 0);
      } else {
        const b = o.b; if (!v) { v = voice(o.k, 'nyc-bus', { power: busModel(b)?.power || 'Diesel' }); v.v = b.vis || 0; v.a = 0; v.mv = (b.vis || 0) > 0.4; } const sp = b.vis ?? b.speed ?? 0, k = 1 - Math.exp(-dt / 0.4); v.a += ((sp - v.v) / Math.max(dt, 0.02) - v.a) * k; v.v = sp;
        if (v.mv && sp < 0.15) { v.mv = false; v.post({ ev: 'stopped' }); setTimeout(() => v.post({ ev: 'doors' }), 1100); } else if (!v.mv && sp > 0.4) { v.mv = true; v.post({ ev: 'doors' }); }
        v.post({ set: { v: sp, a: clamp(v.a, -2, 2), dop } }); v.set(o.g * 0.8, foot && o.me ? pan * 0.3 : pan, foot && o.me ? 2400 : clamp(15000 / (1 + o.d / 60), 800, 15000), 0);
      }
      v.d = o.d;
    }
    for (const [k, v] of V) if (k[0] !== 'c' && k !== 'y' && !keep.has(k)) { V.delete(k); v.end(); }
    // the space itself
    if (foot) { afoot ||= createStreet({ ctx, out: world, wet, voice, V, few: !!own || few, synth }); if (foot.tapped && foot.tapped !== cardT) afoot.tap(); cardT = foot.tapped; if (api.floor) { foot.floor = api.floor; foot.underfoot = null; } Object.assign(foot, { eye, rx, ry, aboard: !!aboard, more: api.more, cycles: api.cycles, riding: api.riding, mix: M }); afoot.frame(foot, clamp(dt, 0, 0.1)); } else afoot?.quiet();
    street(clamp(dt, 0, 0.1) * (M ? M.horns : 1), tunnel ? 0 : R ? 0.5 : 1);
    const city = tunnel ? 0 : aboard ? 0.1 : foot ? (M ? M.hum : 0.16) * (sits ? 0.7 : 1) : R ? 0.34 : 0.34 + clamp((zoom - 11.5) / 6, 0, 1) * 0.3; amb.setTargetAtTime(city, c, 0.5); ambTop.setTargetAtTime(M ? M.humCut : foot ? 2000 : 9000, c, 0.5); room.setTargetAtTime(tunnel ? 0.5 : 0, c, 0.4); wet.gain.setTargetAtTime(tunnel ? 0.8 : M ? 0.03 + 0.07 * (1 - M.quiet) * (1 - M.green) : 0.1, c, 0.3); /* the long ring belongs to tiles; houses give back little of it, a park nothing */
    const talk = fid && live.trains.get(fid); if (talk?.path) onboard(talk, now); else { if (brd) hush(); brd = null; } if (R?.stop) platform(R.stop, now); else { if (plt) hush(); plt = null; } if (bid && bus.map.get(bid)) busSay(bus.map.get(bid)); else { if (bz) hush(); bz = null; }
  }
  // car horns some blocks away, now and then: often around an avenue at noon, hardly ever in a park or a side street at night. dt: seconds, counted faster or slower by the place
  let hornT = 7; function street(dt, k) {
    if (!k || (hornT -= dt) > 0) return; hornT = 5 + Math.random() * 14; const f = 330 + Math.random() * 130, n = Math.random() < 0.6 ? 1 : 2, far = Math.random(), t0 = ctx.currentTime + 0.05, lp = bq('lowpass', 2600 - far * 1700), g = ctx.createGain(), s = ctx.createGain(), p = ctx.createStereoPanner?.(); if (p) p.pan.value = Math.random() * 1.6 - 0.8;
    s.gain.value = 0.5; g.gain.value = 0; let t = t0; for (let i = 0; i < n; i++) { const l = 0.12 + Math.random() * (n > 1 ? 0.16 : 0.5); g.gain.setTargetAtTime((0.05 - far * 0.032) * k, t, 0.012); g.gain.setTargetAtTime(0, t + l, 0.05); t += l + 0.13; }
    for (const [m, a] of [[1, 0.6], [1.26, 0.5]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f * m; v.gain.value = a; o.connect(v).connect(lp); o.start(t0); o.stop(t + 0.6); } lp.connect(g); (p ? g.connect(p) : g).connect(world); g.connect(s).connect(wet); setTimeout(() => { g.disconnect(); s.disconnect(); p?.disconnect(); }, 4000);
  }
  // a device can claim to play while its clock stands still (headphones gone, computer slept): start over
  let seenT = -1, seenAt = 0;
  setInterval(() => { if (!on || !ready || document.hidden || ctx.state !== 'running') { seenAt = 0; return; } const n = performance.now() / 1000; if (!seenAt || ctx.currentTime !== seenT) { seenT = ctx.currentTime; seenAt = n; } else if (n - seenAt > 2.5) { seenAt = 0; restart(); } }, 1000);
  function restart() { const c = ctx; bus2 = null; V.clear(); clips.clear(); afoot?.dispose(); afoot = null; q = []; playing = 0; ready = false; starting = null; ctx = null; lastT = 0; try { c.close(); } catch { /* already gone */ } if (on) set(true).catch(() => {}); }
  // the two notes of closing doors: tells the listener at once that sound works
  function hello() { const c = ctx.currentTime + 0.05; [[554.4, 0.15], [440, 0.57]].forEach(([f, d]) => { for (const [k, a, l] of [[1, 0.26, 0.62], [2, 0.08, 0.35], [3.01, 0.04, 0.2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0.0001, c + d); g.gain.linearRampToValueAtTime(a, c + d + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, c + d + l * 4); o.connect(g).connect(out); o.start(c + d); o.stop(c + d + l * 4); } }); }
  /** Returns true once it can be heard, false while the device still holds the sound back (the next tap starts it). */
  async function set(v) {
    on = v; if (v) { if (ctx) wake(); try { await (starting ||= build()); } catch (e) { on = false; starting = null; throw e; } if (!on) return false; wake(); const ok = await heard(3000); if (!on) return false; out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(1.7, ctx.currentTime, 0.1); if (ok) hello(); return ok; }
    try { globalThis.speechSynthesis?.cancel(); } catch { /* no voices here */ } /* whoever is speaking falls silent in the middle of the word, the directions too */
    if (ctx && ready) { hush(); out.gain.setTargetAtTime(0, ctx.currentTime, 0.06); setTimeout(() => { if (!on) { for (const x of V.values()) x.end(); V.clear(); ctx.suspend(); } }, 300); }
    return false;
  }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) wake(); });
  /** For the game: the open bus once it can be heard, else null (a new one after the device has started over). close(): how much of the street comes through, 0..1, and how bright: a car with its windows up, a shop with its door shut. more, cycles: cars besides those of the traffic, and bicycles; riding: the listener sits in a car. mix: how loud each part of the city lies here (place.js); vent: metres to the nearest grate or stairs of the subway; calm: 0..1, a quiet night. */
  const api = { more: null, cycles: null, riding: false, mix: null, vent: 1e9, calm: 0, get game() { return on && ready && ctx?.state === 'running' ? bus2 : null; }, close(k, cut) { if (!ready || (api.k === k && api.c === cut && api.w === world)) return; api.k = k; api.c = cut; api.w = world; const c = ctx.currentTime; world.gain.setTargetAtTime(k, c, 0.12); shut.frequency.setTargetAtTime(cut, c, 0.12); } };
  return { frame, set, api, get on() { return on; }, get debug() { return { state: ctx?.state, thread: own ? 'page' : 'audio', voices: [...V.keys()], queue: q.length, playing }; } };
}
