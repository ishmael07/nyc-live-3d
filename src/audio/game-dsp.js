// More things that sound all the time, on the audio thread like those of dsp.js, whose tools it borrows: the motor and the tyres of what you drive, sirens, a helicopter, a bicycle. All of it is calculated.
const { Base, Svf, Ring, sat, cl, TAU, rate, times, soft, per, pole } = globalThis.nycDsp; let SR = 44100, STEP = 1, WHITE = 4.656612873e-10, POP = 0.9955, GRIT = 0.988, JOLT = 0.9975, TICK = 0.985, LINK = 0.98, DULL = 0.42, DULLER = 0.6;
/** What depends on the rate; dsp.js says which one it is. */ const tune = () => { SR = rate(); STEP = times(); WHITE = 4.656612873e-10 * soft(); POP = per(0.9955); GRIT = per(0.988); JOLT = per(0.9975); TICK = per(0.985); LINK = per(0.98); DULL = 1 - per(0.58); DULLER = 1 - per(0.4); };
let Z = (Math.random() * 1e9) | 0; const white = () => (Z = (Math.imul(Z, 1664525) + 1013904223) | 0) * WHITE; // -1..1, much cheaper than Math.random
const pink = () => { const [a, d] = pole(0.997, 0.029), [b, e] = pole(0.963, 0.092), [c, f] = pole(0.57, 0.33); let x = 0, y = 0, z = 0; return (w) => { x = a * x + w * d; y = b * y + w * e; z = c * z + w * f; return (x + y + z + w * 0.1) * 0.9; }; };
const drag = (o, q, dt, T) => { const k = 1 - Math.exp(-dt / T); for (const n in o) o[n] += (q[n] - o[n]) * k; };
class Pipe { // sound runs along a tube and comes back from its end, turned over and duller
  constructor(n) { this.b = new Float32Array(Math.max(8, Math.ceil(n) + 2)); this.i = 0; this.n = n; this.l = 0; }
  run(x, back, dull) { const N = this.b.length; let j = this.i - this.n; if (j < 0) j += N; const a = j | 0, f = j - a, y0 = this.b[a], y1 = this.b[a + 1 < N ? a + 1 : 0], y = y0 + (y1 - y0) * f; this.l += (y - this.l) * dull; const o = x - this.l * back; this.b[this.i] = o; if (++this.i >= N) this.i = 0; return o; }
}

class Engine extends Base {
  constructor() {
    super(); tune(); this.q = { rpm: 700, load: 0, v: 0, slip: 0, side: 0, wet: 0, rough: 0, grate: 0, inside: 0, open: 0, dop: 1, brake: 0, broken: 0, lock: 0 }; this.s = { ...this.q }; this.run = 0; this.st = 0; this.p = 0; this.pw = [0, 0, 0, 0, 0]; this.sp = 0; this.pop = 0; this.k = 0; this.hit = 0; this.t = 0; this.w = [0, 0]; this.sq = [0, 0]; this.sf = [1, 1]; this.sj = [0, 0]; this.crunch = 0; this.fall = 1; this.gain = 0; this.sigh = 0; this.jolt = 0; this.blow = 0; this.cough = 1; this.buff = 0; this.ax = [];
    this.nA = pink(); this.nB = pink(); this.f = Array.from({ length: 20 }, () => new Svf()); this.thud = new Ring([46, 88, 151, 296, 640], [0.07, 0.045, 0.03, 0.016, 0.008], [1, 0.8, 0.5, 0.3, 0.18]); this.rattle = new Ring([1130, 1870, 2930, 4310], [0.012, 0.009, 0.007, 0.004], [0.6, 0.5, 0.4, 0.3]); this.shape({ cyl: 4, fire: [[0, 0], [0.25, 0], [0.5, 0], [0.75, 0]], fuel: 'gas', idle: 720, red: 6300, pipe: 2.6, mute: 0.7, rasp: 0.3, boost: 0, sport: 0, tick: 0.3, loud: 1, tyre: 1 });
    this.port.onmessage = ({ data: m }) => {
      if (m.set) Object.assign(this.q, m.set); if (m.motor) this.shape(m.motor); if (m.on != null) { this.st = m.on ? 2 : 0; this.fall = m.on ? 1 : 0; this.rpm = m.on ? this.q.rpm : 0; }
      if (m.ev === 'start') { this.st = 1; this.run = 0; this.rpm = 0; this.need = m.sec || 0.62; this.fail = !!m.fail; } if (m.ev === 'stop') { this.st = 3; this.run = 0; } if (m.ev === 'stall') { this.st = 3; this.run = -0.35; this.cough = 0.3; }
      if (m.ev === 'shift') { this.hit += 0.10; this.sigh = Math.max(this.sigh, this.sp * 0.8); if (m.down && this.m.sport > 0.3) this.jolt = 0.5; } if (m.ev === 'bump') { this.ax.push([this.t, m.g || 0.5], [this.t + (m.gap || 0.18), (m.g || 0.5) * 0.8]); if (this.ax.length > 12) this.ax.length = 12; } if (m.ev === 'end') this.dead = true;
    };
  }
  /** One round of the motor (two turns of the crank) as pressure at the valves, for each of the two exhausts, once with a light foot and once with a heavy one. */
  shape(m) {
    this.m = m; const N = 2048, E = (this.E = [0, 1].map(() => [0, 1].map(() => new Float32Array(N + 1)))); let two = 0;
    m.fire.forEach(([at, b], i) => { two |= b; const a = 1 + (((i * 7 + 3) % 5) - 2) * (0.035 + (m.lumpy || 0) * 0.12), late = (((i * 5 + 1) % 3) - 1) * (0.002 + (m.lumpy || 0) * 0.012); for (let k = 0; k < 2; k++) { const rise = k ? 9 : 30, off = k ? 34 : 52; for (let n = 0; n < N; n++) { let d = n / N - at - late; d -= Math.floor(d); d *= 720; const e = d < rise ? Math.sin((d / rise) * 1.5708) : Math.exp(-(d - rise) / off); E[b][k][n] += a * (e - 0.30 * Math.exp(-(((d - 150) / 48) ** 2)) - 0.14 * Math.exp(-(((d - 265) / 60) ** 2))); } } });
    for (const B of E) for (const T of B) { let s = 0; for (let n = 0; n < N; n++) s += T[n]; s /= N; for (let n = 0; n < N; n++) T[n] -= s; T[N] = T[0]; } this.two = two; const c = 2 / 470; this.pipes = [new Pipe(m.pipe * c * SR), new Pipe(m.pipe * 1.13 * c * SR), new Pipe(0.42 * c * SR)];
  }
  process(_, [out]) {
    if (this.dead) return false; const L = out[0], R = out[1] || out[0], two = out.length > 1, N = L.length, dt = N / SR, s = this.s, q = this.q, m = this.m, F = this.f; const rpmT = q.rpm, was = s.load; drag(s, q, dt, 0.045); const v = Math.abs(s.v), dop = s.dop, el = m.fuel === 'electric' || m.fuel === 'hub', di = m.fuel === 'diesel';
    // starting, running, dying
    let crank = 0, fire = 1, alive = 1; if (this.st === 0) { alive = 0; this.rpm = 0; } else if (this.st === 1) { this.run += dt; if (el) { this.st = 2; } else { crank = 1; this.rpm = 215 + 25 * Math.sin(this.run * 19); fire = 0.1; if (this.run > this.need) { crank = 0; if (this.fail) this.st = 0; else { this.st = 2; this.flare = 1; } } } }
    else if (this.st === 3) { this.run += dt; if (this.run > 0) { this.rpm *= Math.exp(-dt / 0.24); fire = 0.25; if (this.rpm < 130 || el) { this.st = 0; this.hit += el ? 0 : 0.35; this.cough = 1; } } } // the motor shakes once when it stops
    if (this.st === 2) { this.flare = (this.flare || 0) * Math.exp(-dt / 0.38); const to = Math.max(rpmT, rpmT ? m.idle * (1 + 1.5 * this.flare) : 0) + (rpmT && rpmT < m.idle * 1.3 ? Math.sin(this.t * 2.1) * 9 : 0); this.rpm += (to - this.rpm) * (1 - Math.exp(-dt / (to > this.rpm ? 0.05 : 0.09))); }
    const rpm = this.rpm || 0, load = Math.max(0, s.load), lift = cl(-s.load * 1 + (load < 0.12 ? (rpm / m.red) * 1.2 - 0.25 : 0), 0, 1), x0 = rpm / m.red, inside = s.inside, open = s.open; const g = (this.gain += ((alive && rpm > 60 && !el ? 1 : 0) - this.gain) * (1 - Math.exp(-dt / 0.03)));
    if (m.boost) { const w = cl(load * x0 * 2.1, 0, 1); this.sp += (w - this.sp) * (1 - Math.exp(-dt / (w > this.sp ? 0.42 : 0.5))); if (was - s.load > 0.03 && this.sp > 0.45 && this.sigh < 0.1) this.sigh = this.sp; } this.sigh *= Math.exp(-dt / 0.13);
    // tones of the exhaust, the inlet, the tyres, the air; set once per block
    const cut = (1 - m.mute) * 2600 + 190 + load * (1 - m.mute) * 5200 + x0 * 700; F[0].set(cut, 0.75); F[1].set(m.cyl < 2 ? 640 : 205 + x0 * 90, 1.5); F[2].set(820 + 500 * m.rasp + x0 * 600, 1.2); F[3].set(260 + rpm * 0.055, 1.1); F[4].set(di ? 1750 : 3100, 1.1); F[5].set(di ? 3200 : 5200, 0.9); F[6].set(inside > 0.5 ? 82 : 60, 1.8); const oc = 420 + (1 - inside) * 15000 + open * 2600; F[7].set(oc, 0.6); F[8].set(oc, 0.6);
    F[9].set((640 + v * 24) * dop, 0.75); F[10].set((590 + v * 27) * dop, 0.75); F[11].set(190 + v * 8, 0.8); F[12].set(4300, 0.55); F[13].set(4700, 0.55); F[14].set(260 + v * 22, 0.6); F[15].set(230 + v * 25, 0.6); F[16].set(2300 + v * 40, 0.9); F[17].set(620 + v * 9, 14); F[18].set(1500, 3); F[19].set(9200, 0.6);
    const roll = Math.pow(v / 14, 1.55) * m.tyre * 0.42, air = Math.pow(v / 26, 2.3) * (1 + open * 1.6) * 0.5, f0 = (rpm / 120 / SR) * dop, spray = s.wet * roll, rough = s.rough * Math.min(1, v / 4), slip = s.slip * (1 - s.wet * 0.55) * (1 - s.rough * 0.85) * Math.min(1, v / 2.5), sing = cl((s.side - 0.55) * 2.2, 0, 1) * (1 - s.wet * 0.7) * (1 - s.rough) * Math.min(1, v / 7) * (1 - slip), hiss = s.slip * (s.wet + s.rough * 0.6);
    // two tyres that slide: each a note that wanders, because rubber grips and lets go
    for (let i = 0; i < 2; i++) { this.sj[i] += (Math.random() - 0.5) * 0.5 - this.sj[i] * 0.09; this.sf[i] = (i ? 690 : 830) * (0.82 + 0.018 * v + 0.10 * this.sj[i]) * (1 - 0.1 * s.lock) * dop; }
    const ce = Math.max(1, m.cyl), vh = s.grate > 0.05 ? (v / 0.105) * dop : 0, P = this.pw, mr = el ? v * (m.fuel === 'hub' ? 60 : 96) * dop : 0, ml = el ? Math.max(load, lift, s.load < 0 ? -s.load : 0) : 0, hum = el && m.fuel !== 'hub' ? alive * cl(1 - v / 9, 0, 1) * (0.35 + 0.65 * Math.min(1, v / 1.2)) : 0, tw = this.sp > 0.08 ? (3300 + this.sp * 4700) * dop : 0;
    const low = cl(1 - (rpm / m.idle - 1) / 1.6, 0, 1); const mis = s.broken > 0.3 ? s.broken * 0.5 : 0, E = this.E;
    for (let i = 0; i < N; i++) {
      const w = white(), w2 = white(), pa = this.nA(w), pb = this.nB(w2); let y = 0, a = 0, b = 0; this.t += 1 / SR;
      if (g > 0.001) {
        this.p += f0; if (this.p >= 1) this.p -= 1; const u = this.p * ce, k = u | 0; if (k !== this.k) { this.k = k; this.amp = (0.9 + Math.random() * 0.2) * (mis && Math.random() < mis ? 0.05 : 1) * (this.run < 0 && this.st === 3 ? (Math.random() < 0.5 ? 0.1 : 1.2) : 1); if (m.sport && lift > 0.25 && x0 > 0.3 && Math.random() < 0.16 * m.sport) this.pop = 1.4 + Math.random() * 1.6; }
        const n = this.p * 2048, j = n | 0, z = n - j, H = load * 0.85 + x0 * 0.15 + (1 - m.mute) * 0.2, T0 = E[0][0], T1 = E[0][1], e0 = (T0[j] + (T0[j + 1] - T0[j]) * z) * (1 - H) + (T1[j] + (T1[j + 1] - T1[j]) * z) * H, amp = (this.amp || 1) * fire * (0.62 + 0.6 * load + 0.16 * lift); this.pop *= POP;
        const fr = u - k, bang = Math.exp(-fr * 7), po = this.pop > 0.02 ? this.pop * w : 0; let e = this.pipes[0].run((e0 + pa * bang * (0.10 + 0.3 * load)) * amp + po, 0.62, DULL);
        if (this.two) { const U0 = E[1][0], U1 = E[1][1], e1 = (U0[j] + (U0[j + 1] - U0[j]) * z) * (1 - H) + (U1[j] + (U1[j + 1] - U1[j]) * z) * H; e = (e + this.pipes[1].run((e1 + pb * bang * (0.10 + 0.3 * load)) * amp + po * 0.6, 0.62, DULL)) * 0.8; }
        e = sat(e * (0.7 + load * 0.9)) * 1.25; F[0].run(e); F[1].run(e); F[2].run(e); let x = F[0].lp * 0.62 + F[1].bp * (0.34 + 0.7 * low) + F[2].bp * m.rasp * (0.3 + 1.3 * load); x = this.pipes[2].run(x, 0.25, DULLER);
        x += F[3].run(pb * (0.35 + bang) + e0 * 0.25) * load * (0.32 + 0.3 * x0); // breath at the inlet
        const tk = Math.exp(-fr * (di ? 5 : 9)) * (di ? 1 : 0.7 + 0.3 * (k & 1)); x += (F[4].run(w * tk) * 0.22 + F[5].run(w2 * tk) * 0.12) * m.tick * (di ? 0.55 + 0.45 * load : 0.16 + 0.10 * x0); y += x * g * (0.62 + 0.42 * x0 + 0.14 * load) * m.loud * 0.8;
      }
      if (crank) { P[0] += (TAU * (228 + 34 * Math.sin(this.run * 27))) / SR; const cr = Math.sin(P[0]); y += (sat(cr * 2.2 + 0.6 * Math.sin(P[0] * 2.01) + 0.5 * Math.sin(P[0] * 5.02)) * 0.09 + F[4].run(w * (0.5 + 0.5 * cr)) * 0.05) * (0.72 + 0.28 * Math.sin(this.run * 27)); }
      if (tw) { P[1] += (TAU * tw) / SR; if (P[1] > 1e4) P[1] -= TAU * 1500; y += (Math.sin(P[1]) + w * 0.25) * this.sp * this.sp * m.boost * 0.016; } if (this.sigh > 0.01) y += F[16].run(w) * this.sigh * m.boost * 0.09;
      if (mr) { P[2] += (TAU * mr) / SR; if (P[2] > 1e4) P[2] -= TAU * 1500; const e = Math.min(1, v / 1.5) * (0.12 + 0.88 * ml); y += (Math.sin(P[2]) * 0.5 + Math.sin(P[2] * 2 + 0.7) * 0.22 + Math.sin(P[2] * 0.375) * 0.45 + Math.sin(P[2] * 6.02) * 0.10 * (1 - Math.min(1, v / 22))) * e * 0.10; }
      if (hum > 0.01) { P[3] += (TAU * 293 * (1 + v * 0.028) * dop) / SR; if (P[3] > 1e4) P[3] -= TAU * 1500; y += (Math.sin(P[3]) + 0.8 * Math.sin(P[3] * 1.5 + 0.8 * Math.sin(this.t * 3.1)) + 0.25 * Math.sin(P[3] * 2.25)) * hum * 0.022; } // small electric cars must be heard when they creep
      // tyres: they roll, sing in a bend, scream when they slide
      if (v > 0.05) {
        const lo = F[11].run(pa) * roll * 0.5; a += F[9].run(pa * 0.8 + w * 0.25) * roll * 0.6 + lo; b += F[10].run(pb * 0.8 + w2 * 0.25) * roll * 0.6 + lo; if (spray > 0.01) { a += F[12].run(w) * spray * 0.34; b += F[13].run(w2) * spray * 0.34; }
        if (sing > 0.01) y += F[17].run(w * 0.7 + pa) * sing * 0.24;
        if (slip > 0.01) { let z = 0; for (let k = 0; k < 2; k++) { this.sq[k] += this.sf[k] / SR; if (this.sq[k] >= 1) this.sq[k] -= 1; const u = this.sq[k] * TAU; z += Math.sin(u + 1.6 * Math.sin(u) * slip) * 0.55 + Math.sin(u * 2 + this.sj[k] * 2) * 0.24 + Math.sin(u * 3.01) * 0.12 * slip; } y += sat(z * 1.3 * (0.75 + 0.6 * pa)) * slip * 0.34 + F[18].run(w) * slip * 0.12; } if (hiss > 0.01) { const h = F[16].run(w) * hiss * 0.3; a += h; b += h * 0.8; }
        if (rough > 0.02) { if (Math.random() < (v * 75 * rough) / SR) this.crunch = 0.35 + Math.random() * 0.65; this.crunch *= GRIT; const c = F[18].run(w * this.crunch) * 0.36 * rough + F[11].bp * rough * 0.4; a += c; b += F[16].run(w2 * this.crunch) * 0.2 * rough + c * 0.6; }
        if (vh) { P[4] += vh / SR; if (P[4] >= 1) P[4] -= 1; y += (Math.exp(-P[4] * 7) - 0.14) * s.grate * Math.min(1, v / 9) * 0.22; }
        a += F[14].run(pa) * air * 0.8; b += F[15].run(pb) * air * 0.8; if (open > 0.05 && v > 8) { this.buff += 13.5 / SR; if (this.buff >= 1) this.buff -= 1; const h = Math.sin(this.buff * TAU) * open * cl((v - 8) / 14, 0, 1) * 0.10 * (1 + pa); a += h; b += h; }
      }
      // holes in the road, seams, the change of gear: a thud through the body, and something loose that answers
      let h = this.hit; this.hit = 0; for (const x of this.ax) if (x[0] <= this.t && x[1]) { h += x[1]; x[1] = 0; } if (h) this.jolt = Math.max(this.jolt, h); this.jolt *= JOLT; const j = this.thud.run(h) * 0.42; y += j; if (this.jolt > 0.02) y += this.rattle.run(w * this.jolt * 0.12 * STEP) * (0.1 + 0.5 * s.broken); if (s.broken > 0.2) y += F[19].run(w) * (s.broken - 0.2) * 0.05;
      // inside, the body keeps the top out and booms along with the motor
      if (inside > 0.01 || open > 0.01) { const Y = y; F[6].run(Y); F[7].run(Y + a); F[8].run(Y + b); a = (Y + a) * (1 - inside) + (F[7].lp * 0.62 + F[6].bp * 0.5) * inside; b = (Y + b) * (1 - inside) + (F[8].lp * 0.62 + F[6].bp * 0.5) * inside; } else { a += y; b += y; }
      a = Math.tanh(a); b = Math.tanh(b); if (two) { L[i] = a; R[i] = b; } else L[i] = (a + b) * 0.5;
    }
    if (this.ax.length && this.ax.every((x) => !x[1])) this.ax.length = 0; return true;
  }
}

/** Sirens as they sound in this city: the slow wail, the quick yelp, the piercer, two notes in turn, the deep rumble that is felt at the lights, the old turbine of a fire engine and its air horn. */
class Siren extends Base {
  constructor() { super(); tune(); this.q = { dop: 1 }; this.dop = 1; this.mode = 'off'; this.cv = 0; this.p = 0; this.p2 = 0; this.t = 0; this.g = 0; this.spin = 0; this.h = 0; this.on = 0; this.n = pink(); this.f = Array.from({ length: 6 }, () => new Svf()); this.hp = [0, 0]; this.blast = 0; this.port.onmessage = ({ data: m }) => { if (m.set) Object.assign(this.q, m.set); if (m.mode) { if (m.mode !== this.mode) this.t = 0; this.mode = m.mode; } if (m.horn != null) this.blast = m.horn; if (m.ev === 'end') this.dead = true; }; }
  process(_, [[out]]) {
    if (this.dead) return false; const N = out.length, dt = N / SR, F = this.f, M = this.mode; this.dop += (this.q.dop - this.dop) * 0.3; F[0].set(1150, 0.8); F[1].set(2500, 1.6); F[2].set(5200, 0.7); F[3].set(360, 1.2); F[4].set(980, 1.4); F[5].set(3000, 0.7);
    const T = { wail: [4.6, 0.36, 1.05], yelp: [0.31, 0.42, 0.075], piercer: [0.075, 0.5, 0.02], hilo: [1.05, 0.5, 0.004], rumble: [0.42, 0.45, 0.11] }[M]; this.on += ((T ? 1 : 0) - this.on) * (1 - Math.exp(-dt / 0.02)); this.spin += ((M === 'turbine' ? (this.t % 9 < 5.4 ? 1 : 0.35) : 0) - this.spin) * (1 - Math.exp(-dt / (M === 'turbine' && this.t % 9 < 5.4 ? 1.5 : 3.2))); this.h += ((this.blast ? 1 : 0) - this.h) * (1 - Math.exp(-dt / 0.022));
    for (let i = 0; i < N; i++) {
      this.t += 1 / SR; const w = white(); let y = 0;
      if (T) { const up = this.t % T[0] < T[0] * T[1] ? 1 : 0; this.cv += (up - this.cv) * (1 - Math.exp(-1 / (SR * T[2]))); }
      if (this.on > 0.002) { const lo = M === 'hilo' ? 660 : M === 'rumble' ? 182 : M === 'piercer' ? 900 : 560, hi = M === 'hilo' ? 880 : M === 'rumble' ? 400 : M === 'piercer' ? 1650 : 1480, f = lo * Math.pow(hi / lo, this.cv) * this.dop; this.p += f / SR; if (this.p >= 1) this.p -= 1; const u = this.p * TAU, x = Math.tanh(3.2 * (Math.sin(u) + 0.32 * Math.sin(2 * u + 0.6))); F[0].run(x); F[1].run(x); F[2].run(x); y += (M === 'rumble' ? F[3].run(x) * 1.2 + F[0].bp * 0.3 : F[0].bp * 0.62 + F[1].bp * 0.42 + F[2].bp * 0.10) * this.on * 0.62; }
      if (this.spin > 0.01) { const f = 1180 * this.spin * this.dop; this.p2 += f / SR; if (this.p2 >= 1) this.p2 -= 1; const z = this.p2, x = (z < 0.55 ? z / 0.55 : (1 - z) / 0.45) * 2 - 1 + 0.35 * Math.sin(z * TAU * 3); F[4].run(x + this.n(w) * 0.6); y += (F[4].bp * 0.5 + F[4].lp * 0.4) * Math.pow(this.spin, 1.4) * 0.62; }
      if (this.h > 0.01) { let z = 0; for (let k = 0; k < 2; k++) { this.hp[k] += ((k ? 377 : 299) * (0.94 + 0.06 * this.h) * this.dop) / SR; if (this.hp[k] >= 1) this.hp[k] -= 1; const u = this.hp[k]; z += Math.exp(-u * 5) - 0.2 + 0.4 * Math.sin(u * TAU * 2 + 1); } F[5].run(z + w * 0.18); F[3].run(z); y += (F[5].lp * 0.42 + F[5].bp * 0.4 + (M === 'rumble' ? 0 : F[3].bp * 0.3)) * this.h * 0.55; }
      out[i] = Math.tanh(y);
    }
    return true;
  }
}

/** A helicopter over the roofs: blades that slap the air, the small rotor's drone, the turbine far up. */
class Heli extends Base {
  constructor() { super(); tune(); this.q = { dop: 1, near: 0.3 }; this.p = this.r = this.w = 0; this.n = pink(); this.f = Array.from({ length: 4 }, () => new Svf()); this.port.onmessage = ({ data: m }) => { if (m.set) Object.assign(this.q, m.set); if (m.ev === 'end') this.dead = true; }; }
  process(_, [[out]]) { if (this.dead) return false; const F = this.f, q = this.q; F[0].set(95, 1.1); F[1].set(420, 0.8); F[2].set(210, 2); F[3].set(3600, 5); for (let i = 0; i < out.length; i++) { const w = white(), n = this.n(w); this.p += (25.6 * q.dop) / SR; if (this.p >= 1) { this.p -= 1; this.k = 0.85 + Math.random() * 0.3; } this.r += (113 * q.dop) / SR; if (this.r >= 1) this.r -= 1; const e = Math.exp(-this.p * 6.5) * (this.k || 1), x = (Math.sin(this.p * TAU * 1.5) * e) * 1.5; F[0].run(x + n * 0.1); F[1].run(n * (0.25 + e)); F[2].run(Math.exp(-this.r * 4) - 0.24); F[3].run(w); out[i] = Math.tanh(F[0].bp * 0.5 + F[0].lp * 0.4 + F[1].bp * 0.42 * (0.4 + q.near) + F[2].bp * 0.09 + F[3].bp * 0.02 * q.near); } return true; }
}

/** A bicycle: tyres, a chain that runs while you pedal, the ratchet that ticks when you do not, the hum of a motor in the hub, brakes that squeak. */
class Cycle extends Base {
  constructor() { super(); tune(); this.q = { v: 0, pedal: 0, brake: 0, wet: 0, rough: 0, motor: 0, dop: 1 }; this.s = { ...this.q }; this.t = 0; this.c = 0; this.m = 0; this.e = 0; this.ce = 0; this.n = pink(); this.f = Array.from({ length: 5 }, () => new Svf()); this.tick = new Ring([2350, 3870, 5900], [0.0035, 0.0025, 0.0015], [1, 0.7, 0.5]); this.link = new Ring([1250, 2900, 4600], [0.004, 0.003, 0.002], [0.8, 0.6, 0.3]); this.port.onmessage = ({ data: m }) => { if (m.set) Object.assign(this.q, m.set); if (m.ev === 'end') this.dead = true; }; }
  process(_, [[out]]) {
    if (this.dead) return false; const N = out.length, s = this.s, F = this.f; drag(s, this.q, N / SR, 0.06); const v = Math.abs(s.v), roll = Math.pow(v / 8, 1.4), free = v > 0.4 && s.pedal < 0.15 ? 1 : 0; F[0].set(900 + v * 60, 0.6); F[1].set(300, 0.8); F[2].set(4200, 0.6); F[3].set(2150 + 60 * Math.sin(this.b || 0), 40); this.b = (this.b || 0) + 0.31; const sq = s.brake > 0.35 && v > 0.6 ? (s.brake - 0.3) * (0.3 + 0.7 * s.wet) * Math.min(1, v / 3) : 0;
    for (let i = 0; i < N; i++) { const w = white(), n = this.n(w); let h = 0, l = 0; this.t += ((v / 2.12) * 24) / SR; if (this.t >= 1) { this.t -= 1; if (free) h = 0.8 + Math.random() * 0.3; } this.c += (s.pedal * (1.35 + v * 0.02) * 22) / SR; if (this.c >= 1) { this.c -= 1; l = 0.3 + Math.random() * 0.5; } this.m += (TAU * v * 52 * s.dop) / SR; if (this.m > 1e4) this.m -= TAU * 1500;
      F[2].run(w); let y = F[0].run(n) * roll * 0.34 + F[1].run(n) * roll * 0.3 * (1 + s.rough * 2) + F[2].bp * roll * s.wet * 0.25; this.e = h ? h : this.e * TICK; this.ce = l ? l : this.ce * LINK; y += this.tick.run(this.e * w * 0.5 * STEP + h * 0.4) * 0.075 + this.link.run(this.ce * w * 0.5 * STEP + l * 0.2) * 0.028; if (s.motor > 0.02) y += (Math.sin(this.m) + 0.4 * Math.sin(this.m * 2) + 0.3 * Math.sin(this.m * 5.02)) * s.motor * 0.03 * Math.min(1, v / 2); if (sq > 0.01) y += Math.tanh(F[3].run(w) * 5) * sq * 0.08; out[i] = Math.tanh(y); }
    return true;
  }
}
export const GAME = { 'nyc-engine': Engine, 'nyc-siren': Siren, 'nyc-heli': Heli, 'nyc-cycle': Cycle };
if (globalThis.registerProcessor) for (const k in GAME) registerProcessor(k, globalThis.nycDsp.safe(GAME[k]));
