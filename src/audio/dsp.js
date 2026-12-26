// Sound synthesis, run on the browser's audio thread. Nothing here is a recording: each part of a train or bus that makes noise
// (motors, wheels on rail joints, flanges on curves, brakes, air, doors) is modelled and driven by the vehicle's live speed.
// It also runs on the page's own thread (see sound.js) where a browser offers no audio thread.
const Base = globalThis.AudioWorkletProcessor || class { constructor() { this.port = {}; } };
let SR = globalThis.sampleRate || 44100, W = 1, R = 1; // R: 2 at half the rate, where whatever fades by the sample must fade twice as fast; W: the same noise lies in half the width there
export const setRate = (r) => { SR = r; R = r < 30000 ? 2 : 1; W = R > 1 ? Math.SQRT1_2 : 1; };
/** A coefficient and its gain for a filter that was written for the full rate. */
const per = (a) => Math.pow(a, R), pole = (a, g) => [per(a), (g * (1 - per(a))) / (1 - a)];
const TAU = Math.PI * 2, sat = (x) => x / (1 + Math.abs(x)), cl = (x, a, b) => (x < a ? a : x > b ? b : x);
class Svf { // state-variable filter: tune once per block, run per sample
  constructor() { this.a = this.b = 0; }
  set(f, q) { this.g = Math.tan(Math.PI * cl(f, 20, SR * 0.45) / SR); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); }
  run(x) { const v = (this.a + this.g * (x - this.b)) * this.d, l = this.b + this.g * v; this.a = 2 * v - this.a; this.b = 2 * l - this.b; this.lp = l; this.bp = v * this.k; this.hp = x - this.k * v - l; return this.bp; }
}
class Ring { // a struck piece of metal: a few decaying tones
  constructor(fs, ds, gs) { this.m = fs.map((f, i) => { const r = Math.exp(-1 / (ds[i] * SR)); return { a: 2 * r * Math.cos((TAU * f) / SR), b: -r * r, g: gs[i] * Math.sin((TAU * f) / SR), y: 0, z: 0 }; }); }
  run(x) { let o = 0; for (const m of this.m) { const y = m.a * m.y + m.b * m.z + x * m.g; m.z = m.y; m.y = y; o += y; } return o; }
}
const env = (a, d) => ({ t: -1, on() { this.t = 0; }, run() { if (this.t < 0) return 0; const t = (this.t += 1 / SR); if (t > d * 7) this.t = -1; return t < a ? t / a : Math.exp(-(t - a) / d); } });
globalThis.nycDsp = { Base, Svf, Ring, env: (a, d) => env(a, d), sat, cl, TAU, rate: () => SR, times: () => R, soft: () => W, per, pole }; // game-dsp.js takes its tools from here: files on the audio thread cannot import each other
const DOORS = { roll: 1.15 }; // seconds a door leaf slides

// kind of electric drive: tones the motor makes while pulling away and braking, [seconds from start, Hz] then a whine that follows speed
export const DRIVE = {
  onix: { inv: [[0, 233], [0.62, 415], [1.18, 392]], hold: 2.1, g: 1.0, k: 45, whine: 0.5, growl: 0.12 }, // R142: rising minor seventh, then a half step down
  mitrac: { inv: [[0, 262], [0.9, 392], [1.5, 523]], hold: 2.4, g: 0.55, k: 47, whine: 0.55, growl: 0.12 }, // R142A, R143, R179, R188
  r160: { inv: [[0, 350], [0.8, 466], [1.7, 622]], hold: 2.6, g: 0.6, k: 43, whine: 0.6, growl: 0.12 },
  r211: { inv: [[0, 520], [1.0, 700]], hold: 2.0, g: 0.35, k: 50, whine: 0.5, growl: 0.08 },
  dc: { inv: null, hold: 0, g: 0, k: 33, whine: 0.5, growl: 0.8 }, // R46, R62, R62A, R68, R68A: camshaft-controlled direct-current motors
};

class Train extends Base {
  constructor() {
    super(); this.co = [...pole(0.997, 0.06), ...pole(0.96, 0.2), per(0.9955)]; this.q = { v: 0, a: 0, curve: 0, open: 0, inside: 0, dop: 1, el: 0 }; this.s = { ...this.q }; this.d = DRIVE.dc; this.len = 18.4; this.dist = Math.random() * 12; this.t = 0; this.run = 0; this.n = [0, 0, 0];
    this.ph = new Float64Array(8); this.f = Array.from({ length: 10 }, () => new Svf()); this.sq = Array.from({ length: 3 }, (_, i) => ({ f: 2300 + i * 720 + Math.random() * 300, w: 0, s: new Svf() }));
    this.clack = [0.92, 1.07].map((k) => new Ring([150 * k, 330 * k, 760 * k, 1500 * k, 2700 * k], [0.012, 0.009, 0.006, 0.004, 0.002], [1, 0.9, 0.7, 0.5, 0.35])); this.ck = 0; this.ce = 0; this.thud = new Ring([92, 210, 480, 1240], [0.05, 0.035, 0.02, 0.01], [1, 0.7, 0.4, 0.2]);
    this.rel = env(0.012, 0.16); this.stop = env(0.02, 0.24); this.chug = 0; this.comp = 0; this.doorT = -1; this.doorDir = 0; this.bell = []; this.cam = -1; this.camN = 0; this.amp = 0;
    this.port.onmessage = ({ data: m }) => {
      if (m.set) Object.assign(this.q, m.set);
      if (m.drive) { this.d = DRIVE[m.drive]; this.len = m.len || 18.4; this.dc = m.drive === 'dc'; }
      if (m.ev === 'release') { this.rel.on(); } if (m.ev === 'stopped') { this.stop.on(); this.comp = Math.random() < 0.5 ? 2 : 0; }
      if (m.ev === 'doors') { this.doorT = 0; this.doorDir = m.dir; }
      if (m.ev === 'chime') this.chime(m.at || 0);
      if (m.ev === 'end') this.dead = true;
    };
  }
  chime(at) { const t = this.t + at, old = this.dc, k = old ? 0.985 + Math.random() * 0.03 : 1; for (const [i, f] of [554.4, 440].entries()) this.bell.push({ t: t + i * 0.42, f: f * k, old, p: 0 }); } // C sharp, then A
  process(_, [[out]]) {
    if (this.dead) return false; const N = out.length, s = this.s, q = this.q, dt = N / SR, sm = 1 - Math.exp(-dt / 0.05); for (const k in s) s[k] += (q[k] - s[k]) * (k === 'v' || k === 'a' ? sm * 0.6 : sm);
    const v = Math.max(0, s.v), D = this.d, pull = cl(s.a / 0.9, 0, 1), brake = cl(-s.a / 0.9, 0, 1), load = Math.max(pull, brake * 0.75), F = this.f, dop = s.dop;
    if (v < 0.15) this.run = 0; else this.run += dt;
    // filters for this block
    F[0].set(75 + v * 2, 0.7); F[1].set(230 + v * 16, 0.8); F[2].set(780 + v * 48, 0.7); F[3].set(2600 + v * 60, 0.6); F[4].set(310, 0.8); F[5].set(3800, 0.6); F[6].set(1500, 0.7); F[7].set(420, 0.9); F[8].set(s.inside > 0.5 ? 2600 : 14000, 0.6);
    const curve = cl(s.curve * v / 9, 0, 1), endSqueal = v < 4.2 && v > 0.25 ? brake * cl((4.2 - v) / 2.5, 0, 1) * (this.dc ? 1 : 0.45) : 0;
    for (const [i, z] of this.sq.entries()) { z.w += (Math.random() - 0.5) * 0.06 - z.w * 0.01; z.s.set((z.f + (endSqueal > curve ? -500 : 0)) * (1 + z.w * 0.12) * dop, 90 + i * 40); z.g = Math.max(curve * curve, endSqueal * 0.5) * (0.45 + 0.55 * Math.sin(this.t * (0.9 + i * 0.7) + i * 2) ** 2); }
    // inverter: a stepped tune at the start, afterwards a carrier that fades into the gear whine
    let fi = 0, gi = 0; if (D.inv && v > 0.05) { const T = this.run; let k = 0; while (k < D.inv.length - 1 && T >= D.inv[k + 1][0]) k++; const to = D.inv[k][1], from = k ? D.inv[k - 1][1] : to * 0.94, u = cl((T - D.inv[k][0]) / 0.09, 0, 1); fi = from * Math.pow(to / from, u); if (T > D.hold) fi *= 1 + (T - D.hold) * 0.12; gi = D.g * load * cl(1 - (T - D.hold) / 2.2, 0, 1) * cl(T / 0.08, 0, 1); if (brake > 0.1 && v < 5 && this.run > D.hold + 2) { fi = D.inv[D.inv.length - 1][1] * (0.55 + v * 0.09); gi = D.g * 0.55 * brake * cl(v / 1.2, 0, 1); } }
    this.fi = this.fi ? this.fi + (fi - this.fi) * 0.5 : fi; this.gi = (this.gi || 0) + (gi - (this.gi || 0)) * 0.2;
    const fg = Math.max(8, v * D.k) * dop, roll = Math.pow(v / 20, 1.35), gw = D.whine * (0.25 + 0.75 * load) * cl(v / 5, 0, 1) * 0.16, gr = D.growl * (0.12 + 0.88 * load) * cl(v / 1.5, 0, 1) * 0.3;
    // camshaft controller of the older cars: a row of clunks while pulling away
    if (this.dc && pull > 0.3 && v < 8) { this.cam += dt; if (this.cam > 0.33 && this.camN < 14) { this.cam = 0; this.camN++; this.hitT = 0.25; } } else if (v < 0.2) { this.cam = 0; this.camN = 0; }
    if (this.comp > 0) this.comp += dt; if (this.comp > 14) this.comp = 0;
    const co = this.co, nA = co[0], nB = co[1], nC = co[2], nD = co[3], nE = co[4];
    for (let i = 0; i < N; i++) {
      const w = (Math.random() * 2 - 1) * W, n = this.n; n[0] = nA * n[0] + w * nB; n[1] = nC * n[1] + w * nD; const brown = n[0] * 2.2, pink = n[1] * 0.5 + w * 0.12; let y = 0;
      // wheels rolling: rumble through the structure, roar, hiss
      F[0].run(brown); y += F[0].lp * roll * (0.18 + s.el * 0.08 + s.inside * 0.12); y += F[1].run(pink) * roll * 0.5; y += F[2].run(pink) * roll * 0.42; F[3].run(w); y += F[3].bp * roll * 0.05;
      // rail joints under each axle of the nearest cars
      this.dist += v / SR; let hit = 0; for (let c = -1; c <= 1; c++) for (const o of [2.2, 4.3, this.len - 4.3, this.len - 2.2]) { const x = (this.dist + o + c * this.len) / 11.9, j = Math.floor(x), id = (c + 1) * 4 + (o < 3 ? 0 : o < 5 ? 1 : o < this.len - 3 ? 2 : 3); this.j ||= []; if (this.j[id] != null && j !== this.j[id]) hit += (c ? 0.35 : 1) * (0.75 + Math.random() * 0.4); this.j[id] = j; }
      if (this.hitT) { hit += this.hitT * 1.2; this.hitT = 0; }
      if (hit) { this.ck ^= 1; this.ce = Math.max(this.ce, hit * cl(v / 9, 0.12, 1.3) * (0.3 + 0.7 * s.el)); } this.ce *= nE; const ex = this.ce > 0.002 ? this.ce * w * R : 0; y += (this.clack[this.ck].run(ex) + this.clack[1 - this.ck].run(0)) * 0.1;
      // motors
      const P = this.ph; P[0] += (TAU * fg) / SR; P[1] += (TAU * fg * 0.317) / SR; P[2] += (TAU * this.fi * dop) / SR; P[3] += (TAU * 120) / SR; for (let k = 0; k < 4; k++) if (P[k] > TAU * 64) P[k] -= TAU * 64;
      y += (Math.sin(P[0]) + 0.45 * Math.sin(P[0] * 2 + 0.6) + 0.2 * Math.sin(P[0] * 3)) * gw * (1 + 0.25 * brown);
      const g1 = Math.sin(P[1]); y += sat((g1 + 0.7 * Math.sin(P[1] * 2 + 1) + 0.5 * Math.sin(P[1] * 3) + 0.35 * Math.sin(P[1] * 5)) * 1.6) * gr * (0.85 + brown * 0.6);
      if (this.gi > 0.002) y += sat((Math.sin(P[2]) + 0.55 * Math.sin(P[2] * 2 + 0.4) + 0.5 * Math.sin(P[2] * 3 + 1.1) + 0.28 * Math.sin(P[2] * 5) + 0.2 * Math.sin(P[2] * 7)) * 1.1) * this.gi * 0.2;
      // flanges and brake pads
      for (const z of this.sq) if (z.g > 0.004) y += Math.tanh(z.s.run(w) * 3.2) * z.g * 0.2;
      // standing: ventilation, transformer hum, compressor
      const idle = 0.055; F[4].run(pink); y += F[4].bp * idle * 1.6 + Math.sin(P[3]) * 0.006 + Math.sin(P[3] * 2) * 0.003; if (this.comp > 0) { this.chug += 21.5 / SR; if (this.chug > 1) this.chug -= 1; const e = Math.exp(-this.chug * 5) * cl(this.comp, 0, 1) * cl(14 - this.comp, 0, 1); y += F[7].run(w * e) * 0.07 + Math.sin(this.chug * TAU) * e * 0.03; }
      // compressed air
      const ra = this.rel.run(), sa = this.stop.run(); if (ra + sa > 0.001) { F[5].run(w); F[6].run(w); y += (F[5].bp * 0.5 + F[5].hp * 0.25) * ra * 0.28 + (F[6].bp * 0.4 + F[5].bp * 0.4) * sa * 0.13; }
      // doors
      if (this.doorT >= 0) { const t = (this.doorT += 1 / SR), u = t / DOORS.roll; if (u < 1) y += F[7].run(pink) * 0.17 * Math.sin(Math.PI * u) * (1 + 0.5 * Math.sin(t * 160)); let h = 0; if (!this.th && u >= 0.97) { this.th = 1; h = 1; } y += this.thud.run(h * 0.8) * 0.75; if (u > 1.8) { this.doorT = -1; this.th = 0; } }
      // door chime: a struck bell on the newer cars, a plainer electric piano tone on the old ones
      this.t += 1 / SR; for (const b of this.bell) { const t = this.t - b.t; if (t < 0) continue; b.p += (TAU * b.f) / SR; const e = Math.min(1, t / 0.004); y += b.old ? e * (Math.sin(b.p) * Math.exp(-t / 0.5) + 0.35 * Math.sin(b.p * 2) * Math.exp(-t / 0.22) + 0.14 * Math.sin(b.p * 4) * Math.exp(-t / 0.08)) * 0.17 : e * (Math.sin(b.p) * Math.exp(-t / 0.62) + 0.3 * Math.sin(b.p * 2.0) * Math.exp(-t / 0.35) + 0.2 * Math.sin(b.p * 3.01 + 0.3) * Math.exp(-t / 0.2) + 0.12 * Math.sin(b.p * 5.4) * Math.exp(-t / 0.06)) * 0.17; }
      F[8].run(y); out[i] = Math.tanh((s.inside > 0.5 ? F[8].lp : y) * 1.15);
    }
    if (this.bell.length) this.bell = this.bell.filter((b) => this.t - b.t < 3); return true;
  }
}

// rpm at the wheels' speed for a six-speed automatic
const GEARS = [230, 128, 86, 62, 47, 38], gearOf = (v, g) => { while (g < 5 && v * GEARS[g] > 1780) g++; while (g > 0 && v * GEARS[g] < 1020) g--; return g; };
class Bus extends Base {
  constructor() {
    super(); this.co = pole(0.97, 0.17); this.q = { v: 0, a: 0, dop: 1 }; this.s = { ...this.q }; this.kind = 'Diesel'; this.rpm = 650; this.g = 0; this.t = 0; this.p = 0; this.pw = 0; this.n = 0; this.f = Array.from({ length: 7 }, () => new Svf()); this.sq = new Svf(); this.air = env(0.015, 0.2); this.air2 = env(0.01, 0.09); this.kneel = -1; this.beeps = []; this.cy = [1, 0.86, 1.08, 0.93, 1.12, 0.9]; this.thud = new Ring([110, 260, 610], [0.04, 0.03, 0.015], [1, 0.6, 0.3]);
    this.port.onmessage = ({ data: m }) => { if (m.set) Object.assign(this.q, m.set); if (m.power) this.kind = m.power; if (m.ev === 'stopped') { this.air.on(); this.later = this.t + 0.7; } if (m.ev === 'doors') { this.air2.on(); this.th = this.t + 0.8; } if (m.ev === 'request') this.beeps.push({ t: this.t, f: 1046.5 }, { t: this.t + 0.17, f: 1318.5 }); if (m.ev === 'end') this.dead = true; };
  }
  process(_, [[out]]) {
    if (this.dead) return false; const N = out.length, dt = N / SR, s = this.s, sm = 1 - Math.exp(-dt / 0.08); for (const k in s) s[k] += (this.q[k] - s[k]) * sm;
    const v = Math.max(0, s.v), pull = cl(s.a / 0.9, 0, 1), brake = cl(-s.a / 0.9, 0, 1), ev = this.kind === 'Electric', hy = this.kind === 'Hybrid', gas = this.kind === 'Natural gas'; this.g = gearOf(v, this.g);
    const want = hy ? 700 + pull * 850 + v * 12 : Math.max(650, v * GEARS[this.g] * (1 + 0.12 * pull)) + (v < 3 ? pull * 420 : 0); this.rpm += (want - this.rpm) * (1 - Math.exp(-dt / 0.22));
    const f0 = (this.rpm / 60) * 3 * s.dop, load = 0.22 + 0.78 * pull, eng = ev ? 0 : hy ? 0.55 : gas ? 0.75 : 1, F = this.f; F[0].set(180 + this.rpm * 0.12, 0.8); F[1].set(1250, 0.8); F[2].set(2700, 0.9); F[3].set(320 + v * 40, 0.7); F[4].set(4200, 0.6); F[5].set(620, 0.8); F[6].set(1700, 0.7); this.sq.set(2350 + Math.sin(this.t * 7) * 30, 110); const sg = v < 3 && v > 0.2 ? brake * (3 - v) / 3 : 0; if (this.later && this.t > this.later) { this.later = 0; this.air2.on(); }
    const nA = this.co[0], nB = this.co[1];
    for (let i = 0; i < N; i++) {
      const w = (Math.random() * 2 - 1) * W; this.n = nA * this.n + w * nB; let y = 0; this.t += 1 / SR;
      if (eng) { this.p += f0 / SR; if (this.p >= 6) this.p -= 6; const c = this.p | 0, u = this.p - c, e = Math.exp(-u * 4.5) * this.cy[c], x = e - 0.22 + this.n * 0.1; F[0].run(x); y += (F[0].lp * 0.55 + F[0].bp * 0.3) * eng * (0.35 + 0.5 * load); y += (F[1].run(w * e * e) * 0.22 + F[2].run(w * e * e) * (gas ? 0.03 : 0.1)) * eng * (0.35 + 0.65 * load); F[5].run(this.n); y += F[5].bp * 0.05 * eng * (this.rpm / 900); }
      if (ev || hy) { this.pw += (TAU * (60 + v * 88) * s.dop) / SR; if (this.pw > TAU * 64) this.pw -= TAU * 64; y += (Math.sin(this.pw) + 0.4 * Math.sin(this.pw * 2) + 0.25 * Math.sin(this.pw * 6.1)) * 0.035 * cl(v / 2, 0, 1) * (0.3 + 0.7 * Math.max(pull, brake)); y += this.n * 0.012; }
      F[3].run(this.n * 0.6 + w * 0.1); y += F[3].bp * Math.pow(v / 13, 1.4) * 0.42; if (sg > 0.02) y += Math.tanh(this.sq.run(w) * 3) * sg * 0.05;
      const a = this.air.run(), b = this.air2.run(); if (a + b > 0.001) { F[4].run(w); F[6].run(w); y += (F[4].bp * 0.6 + F[4].hp * 0.3 + F[6].bp * 0.25) * (a * 0.26 + b * 0.2); }
      let h = 0; if (this.th && this.t > this.th) { this.th = 0; h = 0.5; } y += this.thud.run(h) * 0.5;
      for (const z of this.beeps) { const t = this.t - z.t; if (t > 0 && t < 0.9) y += Math.sin(TAU * z.f * t) * Math.exp(-t / 0.22) * 0.1; }
      out[i] = Math.tanh(y * 1.2);
    }
    if (this.beeps.length) this.beeps = this.beeps.filter((z) => this.t - z.t < 1); return true;
  }
}
// A car going by is mostly tyres: a broad roar around 900 Hz that grows with speed, a hiss when the street is wet. The engine shows when it pulls away.
const AUTO = [126, 74, 50, 37, 29, 24];
class Car extends Base {
  constructor() {
    super(); this.co = [...pole(0.965, 0.18), per(0.985)]; this.q = { v: 0, a: 0, dop: 1, wet: 0 }; this.s = { ...this.q }; this.big = 0; this.cyl = 4; this.ev = 0; this.hy = 0; this.loud = 1; this.sq = 0; this.pw = 0; this.eg = 1; this.sv = new Svf(); this.air = env(0.01, 0.16); this.ax = 0; this.axg = 0; this.je = 0; this.thud = new Ring([52, 96, 210, 470], [0.06, 0.04, 0.025, 0.012], [1, 0.8, 0.5, 0.35]); this.rpm = 720; this.g = 0; this.p = Math.random() * 4; this.n = 0; this.f = Array.from({ length: 6 }, () => new Svf()); this.t = 0; this.cy = [1, 0.93, 1.05, 0.96, 1.02, 0.94, 1.04, 0.97, 1.03, 0.95];
    this.port.onmessage = ({ data: m }) => { if (m.set) Object.assign(this.q, m.set); if (m.big != null) this.big = m.big; if (m.cyl) this.cyl = m.cyl; for (const k of ['ev', 'hy', 'loud', 'sq']) if (m[k] != null) this[k] = m[k]; if (m.ev === 'air') this.air.on(); if (m.ev === 'bump') { this.je = m.g || 0.5; this.axg = this.je * 0.8; this.ax = Math.max(0.04, 2.7 / Math.max(3, this.q.v)); } if (m.ev === 'end') this.dead = true; };
  }
  process(_, [[out]]) {
    if (this.dead) return false; const N = out.length, dt = N / SR, s = this.s, sm = 1 - Math.exp(-dt / 0.07); for (const k in s) s[k] += (this.q[k] - s[k]) * sm;
    const v = Math.max(0, s.v), pull = cl(s.a / 1.8, 0, 1), F = this.f, big = this.big; while (this.g < 5 && v * AUTO[this.g] > 2300 + pull * 900) this.g++; while (this.g > 0 && v * AUTO[this.g] < 1150) this.g--;
    const want = Math.max(big ? 640 : 720, v * AUTO[this.g] * (big ? 0.62 : 1)) + (v < 3 ? pull * 700 : 0); this.rpm += (want - this.rpm) * (1 - Math.exp(-dt / 0.18)); const f0 = (this.rpm / 60) * (this.cyl / 2) * s.dop, load = 0.16 + 0.84 * pull, roll = Math.pow(v / 13, 1.5);
    F[0].set(120 + this.rpm * 0.07, 0.8); F[1].set((620 + v * 26) * s.dop, 0.75); F[2].set(210 + v * 9, 0.8); F[3].set(3400, 0.6); F[4].set(1500, 0.8); F[5].set(5200, 0.6); const quiet = this.ev || (this.hy && v < 8 && pull < 0.45); this.eg += ((quiet ? 0 : 1) - this.eg) * (1 - Math.exp(-dt / 0.15)); const eg = this.eg * this.loud, wh = this.ev || this.hy ? cl(v / 3, 0, 1) * (this.ev ? 1 : 0.6) * (0.4 + 0.6 * pull) * 0.03 : 0, sq = this.sq && v < 5 && v > 0.25 ? this.sq * cl((-s.a - 0.5) / 1.5, 0, 1) * Math.min(1, v / 1.2, (5 - v) / 1.5) : 0; if (sq > 0.01) this.sv.set((2250 + 260 * this.sq + 25 * Math.sin(this.t * 31)) * s.dop, 70); this.t += dt; if (this.ax > 0 && (this.ax -= dt) <= 0) this.je = this.axg;
    const nA = this.co[0], nB = this.co[1], nC = this.co[2];
    for (let i = 0; i < N; i++) {
      const w = (Math.random() * 2 - 1) * W; this.n = nA * this.n + w * nB; this.p += f0 / SR; if (this.p >= this.cyl) this.p -= this.cyl; const c = this.p | 0, u = this.p - c, e = Math.exp(-u * 5) * this.cy[c]; F[0].run(e - 0.2 + this.n * 0.06);
      let y = eg > 0.01 ? (F[0].lp * 0.34 + F[0].bp * 0.16) * (big ? 1.7 : 1) * (0.14 + 0.5 * load) * eg : 0; if (wh > 0.002) { this.pw += (TAU * v * 92 * s.dop) / SR; if (this.pw > TAU * 64) this.pw -= TAU * 64; y += (Math.sin(this.pw) + 0.4 * Math.sin(this.pw * 2 + 0.5)) * wh; } if (sq > 0.01) y += Math.tanh(this.sv.run(w) * 4) * sq * 0.09; if (big && this.air.t >= 0) { F[5].run(w); y += (F[5].bp + F[5].hp * 0.4) * this.air.run() * 0.3; } if (this.je > 0.002 || this.thud.m[0].y * this.thud.m[0].y > 1e-9) { y += this.thud.run((this.je * w * 0.5 + (this.je > 0.05 ? this.je * 0.1 : 0)) * R) * 0.4; this.je *= nC; } if (big) y += F[4].run(w * e * e) * 0.18 * (0.35 + 0.65 * load);
      y += F[1].run(this.n * 0.7 + w * 0.3) * roll * 0.62 + F[2].run(this.n) * roll * 0.34; F[3].run(w); y += F[3].bp * roll * (0.05 + 0.28 * s.wet); if (s.wet > 0.05) { F[5].run(w); y += F[5].bp * roll * s.wet * 0.22; }
      out[i] = Math.tanh(y);
    }
    return true;
  }
}
export const TYPES = { 'nyc-train': Train, 'nyc-bus': Bus, 'nyc-car': Car };
/** Twice the rate out of half of it: the samples themselves, and between them what a short filter says. x: eight old samples, then the new ones. */
const twice = (x, out) => { const n = out.length >> 1; for (let i = 0, k = 4; i < n; i++, k++) { out[2 * i] = x[k]; out[2 * i + 1] = (x[k] + x[k + 1]) * 0.6106 - (x[k - 1] + x[k + 2]) * 0.1463 + (x[k - 2] + x[k + 3]) * 0.0392 - (x[k - 3] + x[k + 4]) * 0.0035; } x.copyWithin(0, n); };
/** What stands around each of them. One number that is none would silence every filter behind it for good: such a voice falls silent alone. And on a phone ({ half }) all of them work at half the rate: half the effort, and its speaker says nothing above 11 kHz. */
const safe = (C) => class extends C {
  constructor(o) { if (o?.processorOptions?.half && SR > 30000) setRate(SR / 2); super(); this.half = o?.processorOptions?.half && R > 1 ? [] : null; }
  process(i, o, p) {
    if (this.lost) return !this.dead; const out = o[0], h = this.half; if (h && !h.length) { h.push([]); this.hx = out.map((c) => { const x = new Float32Array(8 + (c.length >> 1)); h[0].push(x.subarray(8)); return x; }); }
    const go = super.process(i, h || o, p); if (h) for (let c = 0; c < out.length; c++) twice(this.hx[c], out[c]); const a = out[0]; if (a && !(Math.abs(a[a.length - 1]) < 8)) { this.lost = true; for (const c of out) c.fill(0); } return go;
  }
};
globalThis.nycDsp.safe = safe; if (globalThis.registerProcessor) for (const k in TYPES) registerProcessor(k, safe(TYPES[k]));
