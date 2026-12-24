// The city around someone on foot: your own steps and those of the people next to you, cars going by, talk, horns, wings, rain and, now and then, a siren some blocks off.
import { footfall, wings, FLOORS } from './foley.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), STEP = 0.74;

/** voice(key, type, init) makes a moving source as for buses; V holds them. */
export function createStreet({ ctx, out, wet, voice, V, few }) {
  const SR = ctx.sampleRate, buf = (chs, rate = SR) => { const b = ctx.createBuffer(chs.length, chs[0].length, rate); chs.forEach((c, i) => b.copyToChannel(c, i)); return b; };
  const steps = Object.fromEntries(Object.keys(FLOORS).map((k) => [k, Array.from({ length: 5 }, (_, i) => buf([footfall(k, SR, i + 1)]))])), flap = buf([wings(SR)]);
  const loop = (b, lp) => { const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(f).connect(g).connect(out); g.connect(wet); s.start(0, Math.random() * 4); return { g: g.gain, f: f.frequency, s }; };
  let talk = null, wetFall = null, asked = false, worker = null; try { worker = new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data: m }) => { if (m.kind === 'talk') talk = loop(buf(m.a, m.rate), 2600); else wetFall = loop(buf(m.a, m.rate), 11000); }; worker.onerror = () => { worker = null; }; worker.postMessage({ kind: 'talk', rate: 22050 }); } catch { worker = null; /* a city without talk */ }
  const once = (b, { gain, rate = 1, pan = 0, cut = 0, send = 0, at = 0 }) => { const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; let n = s; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n = n.connect(f); } n = n.connect(g); if (p) { p.pan.value = pan; n = n.connect(p); } n.connect(out); let e; if (send) { e = ctx.createGain(); e.gain.value = send; g.connect(e).connect(wet); } s.onended = () => { g.disconnect(); p?.disconnect(); e?.disconnect(); }; s.start(ctx.currentTime + at); };
  const pick = (k) => steps[k][Math.floor(Math.random() * 5)], down = [false, false]; let ground = true, siren = 25 + Math.random() * 60, up = 0, trod = 0;

  function footsteps(F, dt) {
    const tun = F.below ? 0.5 : 0.05, k = F.floor;
    if (F.grounded && !ground) { once(pick(k), { gain: 0.5, rate: 0.82, send: tun }); once(pick(k), { gain: 0.42, rate: 0.9, at: 0.03, send: tun }); } ground = F.grounded; trod = Math.max(0, trod - dt);
    F.feet.forEach((on, i) => { if (on && !down[i] && F.speed > 0.35 && F.grounded && !trod) { trod = 0.12; const run = clamp((F.speed - 1.6) / 3.4, 0, 1); once(pick(k), { gain: (0.13 + run * 0.24) * (0.85 + Math.random() * 0.3), rate: 0.93 + Math.random() * 0.14 + run * 0.05, pan: i ? 0.10 : -0.10, send: tun }); } down[i] = on; });
    let n = 0; for (const w of F.walkers) { const v = w.speed || 0; if (v < 0.3) continue; w.trod = (w.trod ?? w.ph * STEP) + v * dt; if (w.trod < STEP) continue; w.trod %= STEP; const dx = w.x - F.eye.x, dy = w.y - F.eye.y, d = Math.hypot(dx, dy); if (d > 13 || n > 3) continue; n++; once(pick(w.female && w.r < 0.4 ? 'tile' : k), { gain: (0.11 * (w.female && w.r < 0.4 ? 1.1 : 0.8)) / (1 + (d / 2.6) ** 1.5), rate: 0.9 + w.r * 0.24, pan: clamp(((dx * F.rx + dy * F.ry) / (d || 1)) * Math.min(1, d / 2) * 0.8, -1, 1), cut: 9000 / (1 + d / 5), send: tun }); }
  }
  function horn(d, pan, f, longer) { const t = ctx.currentTime + 0.03, g = ctx.createGain(), lp = ctx.createBiquadFilter(), p = ctx.createStereoPanner?.(), e = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 5200 / (1 + d / 30); g.gain.value = 0; e.gain.value = 0.4; const a = 0.26 / (1 + (d / 14) ** 1.3); let q = t; for (const l of longer ? [0.16, 0.75] : [0.22]) { g.gain.setTargetAtTime(a, q, 0.008); g.gain.setTargetAtTime(0, q + l, 0.03); q += l + 0.12; } for (const m of [1, 1.26]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * m; o.connect(lp); o.start(t); o.stop(q + 0.3); } lp.connect(g); let n = g; if (p) { p.pan.value = pan; n = g.connect(p); } n.connect(out); g.connect(e).connect(wet); setTimeout(() => { g.disconnect(); p?.disconnect(); e.disconnect(); }, 3000); }
  /** Wail, then yelp, coming closer and going away again behind the houses. */
  function wail() {
    const t = ctx.currentTime + 0.1, T = 15 + Math.random() * 9, o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), e = ctx.createGain(), p = ctx.createStereoPanner?.(), top = 0.035 + Math.random() * 0.045; o.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1500, t + T * 0.5); lp.frequency.linearRampToValueAtTime(600, t + T);
    let q = t; for (const k of [o, o2]) k.frequency.setValueAtTime(620, t); while (q < t + T) { const fast = q > t + T * 0.35 && q < t + T * 0.62, a = fast ? 0.09 : 1.5, b = fast ? 0.16 : 2.4; for (const k of [o, o2]) { k.frequency.exponentialRampToValueAtTime(1480, q + a); k.frequency.exponentialRampToValueAtTime(fast ? 720 : 610, q + a + b); } q += a + b; }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(top, t + T * 0.45); g.gain.exponentialRampToValueAtTime(top * 0.8, t + T * 0.55); g.gain.exponentialRampToValueAtTime(0.0002, t + T); e.gain.value = 1.4; const v = ctx.createGain(); v.gain.value = 0.25; o.connect(lp); o2.connect(v).connect(lp); lp.connect(g); let n = g; if (p) { const s = Math.random() < 0.5 ? 1 : -1; p.pan.setValueAtTime(-0.7 * s, t); p.pan.linearRampToValueAtTime(0.7 * s, t + T); n = g.connect(p); } n.connect(out); g.connect(e).connect(wet); for (const k of [o, o2]) { k.start(t); k.stop(q + 0.1); } setTimeout(() => { g.disconnect(); p?.disconnect(); e.disconnect(); }, (T + 4) * 1000);
  }

  return {
    /** Your phone at the turnstile. */
    tap() { const t = ctx.currentTime + 0.02; for (const [f, d] of [[1318, 0], [1760, 0.09]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.22); o.connect(g).connect(out); g.connect(wet); o.start(t + d); o.stop(t + d + 0.25); } },
    /** F: { eye, rx, ry (to the right of the view), below, aboard, floor, feet, speed, grounded, walkers, cars, player, rain, wet, night, wings } */
    frame(F, dt) {
      const c = ctx.currentTime, open = !F.below && !F.aboard; footsteps(F, dt);
      // cars: the nearest that move, each with its own tyres and engine
      const near = []; if (open || (F.aboard && !F.below)) for (const o of F.cars) { const dx = o.x - F.eye.x, dy = o.y - F.eye.y, d = Math.hypot(dx, dy, 1.2); if (d < 75) near.push([d / (0.35 + Math.min(1, o.v / 6)), d, dx, dy, o]); } near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, few ? 2 : 5); const keep = new Set();
      for (const [, d, dx, dy, o] of near) { const k = 'c' + o.id; keep.add(k); let v = V.get(k); if (!v) { v = voice(k, 'nyc-car', { big: o.t === 5 ? 1 : 0, cyl: o.t === 0 || o.t === 3 ? 4 : 6 }); v.v = o.v; v.a = 0; } v.a += ((o.v - v.v) / Math.max(dt, 0.02) - v.a) * (1 - Math.exp(-dt / 0.35)); v.v = o.v; const dop = v.d != null ? clamp(1 - (d - v.d) / Math.max(dt, 0.02) / 343, 0.93, 1.07) : 1; v.d = d; v.post({ set: { v: o.v, a: clamp(v.a, -3, 3), dop, wet: F.wet } }); const h = Math.hypot(dx, dy) || 1; v.set((F.aboard ? 0.25 : 0.95) / (1 + (d / 9) ** 1.55), clamp(((dx * F.rx + dy * F.ry) / h) * Math.min(1, h / 5) * 0.9, -1, 1), clamp(15000 / (1 + d / 28), 900, 15000) * (F.aboard ? 0.2 : 1), 0.04);
        const P = F.player, fx = Math.cos(o.h), fy = Math.sin(o.h), a = (P.x - o.x) * fx + (P.y - o.y) * fy, s = Math.abs((P.y - o.y) * fx - (P.x - o.x) * fy); if (open && o.wait > (o.hooted || 0) + 1.8 && a > 0 && a < 9 && s < 1.7) { horn(d, clamp((dx * F.rx + dy * F.ry) / h, -0.8, 0.8), 330 + ((o.id * 37) % 90), (o.hooted || 0) > 0); o.hooted = o.wait + 1 + Math.random() * 2; } if (!o.wait) o.hooted = 0; }
      for (const [k, v] of V) if (k[0] === 'c' && !keep.has(k)) { V.delete(k); v.end(); }
      // talk: as much as there are people, and never quite silent in a station
      if (talk) { let n = 0; for (const w of F.walkers) n += 1 / (1 + ((w.x - F.eye.x) ** 2 + (w.y - F.eye.y) ** 2) / 90); talk.g.setTargetAtTime(Math.min(0.13, n * (F.below ? 0.017 : 0.011)) * (F.aboard ? 0.8 : 1), c, 0.8); talk.f.setTargetAtTime(F.below ? 3200 : 2100, c, 0.5); }
      if (F.rain > 0.02 && !asked) { asked = true; worker?.postMessage({ kind: 'rain', rate: SR }); } if (wetFall) { wetFall.g.setTargetAtTime(F.below ? 0 : F.rain * (F.aboard ? 0.2 : 0.42), c, 0.6); wetFall.f.setTargetAtTime(F.aboard ? 1400 : 11000, c, 0.3); }
      if (F.wings > up + 1 && open) once(flap, { gain: 0.24, rate: 0.95 + Math.random() * 0.15 }); up = F.wings;
      if (open && (siren -= dt) < 0) { siren = 80 + Math.random() * 170; wail(); }
    },
    quiet() { talk?.g.setTargetAtTime(0, ctx.currentTime, 0.2); wetFall?.g.setTargetAtTime(0, ctx.currentTime, 0.2); for (const [k, v] of V) if (k[0] === 'c') { V.delete(k); v.end(); } },
    dispose() { worker?.terminate(); talk?.s.stop(); wetFall?.s.stop(); },
  };
}
