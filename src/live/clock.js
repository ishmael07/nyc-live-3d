// What time it is in the city. The visitor's clock may be wrong, and a feed may stand still; the two look the same at one glance (the feed's stamp is hours off) and need opposite cures.
// So the clock is only corrected on proof: a stamp that is wrong by the same amount again after a while of running on (a feed that stands still does not run), or a second witness, the clock of our own server.
// A correction never lets time run backwards: up to ten minutes are made up by running a tenth faster or slower; more than that is one leap.
const LEAP = 600, RATE = 0.1, WRONG = 120, abs = Math.abs;
export class Clock {
  constructor(wall = () => Date.now() / 1000) { this.wall = wall; this.goal = 0; this.from = 0; this.t0 = -Infinity; this.seen = null; this.leaps = 0; this.witness = null; }
  /** Seconds added to the visitor's clock at this moment. */
  get skew() { const d = this.goal - this.from, k = RATE * (this.wall() - this.t0); return abs(d) <= k || !(k >= 0) ? this.goal : this.from + Math.sign(d) * k; }
  now() { return this.wall() + this.skew; }
  aim(goal) { if (abs(goal - this.goal) < 5) return; const s = this.skew; if (abs(goal - s) > LEAP) { this.from = goal; this.leaps++; } else this.from = s; this.goal = goal; this.t0 = this.wall(); }
  /** The second witness: what our own server says the time is. */
  told(ts) { this.witness = { s: ts - this.wall(), at: this.wall() }; if (abs(this.witness.s) > WRONG) this.aim(this.witness.s); else if (this.goal) this.aim(0); }
  /** The stamp of an answer that has just come in. True while it is not clear yet whom to believe. */
  stamp(ts) {
    const w = this.wall(), s = ts - w, f = this.seen; if (abs(s) < WRONG) { this.seen = null; if (!this.witness || abs(this.witness.s) < WRONG) this.aim(0); return false; }
    if (this.witness) return false; if (!f || w < f.w) { this.seen = { w, ts, s }; return true; } if (w - f.w < 25) return true;
    const rate = (ts - f.ts) / (w - f.w), good = rate > 0.5 && rate < 1.5 && abs(s - f.s) < 20; this.seen = { w, ts, s }; if (good) this.aim(s + 5); return !good;
  }
}
/** Asks our own server for the time, once it matters. → seconds, or null. */
export async function serverTime(url = globalThis.location?.href) { try { const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }), d = Date.parse(r.headers.get('date') || ''); return d > 1.6e12 ? d / 1000 + 0.5 : null; } catch { return null; } }
