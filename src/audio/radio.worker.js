// Plays the radio and the music of the game off the page's thread: works out songs, plays them in blocks of a second and hands the blocks over. A station keeps running by the clock, whether somebody listens or not.
import { createShelf, createPlayer, createMaster } from './band.js'; import { compose } from './songs.js'; import { plan, stationOf, SLOT } from './stations.js';
let shelf = null, SR = 0, half = false; const chans = new Map();
/** Twice as many samples from half as many: the page's rate, without the mirror of the treble. */
function doubler() { const K = [0.6323, -0.1981, 0.1049, -0.0588, 0.0310, -0.0143, 0.0052, -0.0022], n = K.length, z = new Float32Array(2 * n); return (x, out) => { for (let i = 0; i < x.length; i++) { z.copyWithin(0, 1); z[2 * n - 1] = x[i]; let s = 0; for (let k = 0; k < n; k++) s += K[k] * (z[n + k] + z[n - 1 - k]); out[2 * i] = z[n - 1]; out[2 * i + 1] = s; } }; }
/** One channel: a station that knows what is on, or a piece that goes round. Several songs may sound at once while one rings out. */
export function channel(o, rate) {
  const st = stationOf(o.station), master = createMaster(rate, st ? { target: -17, ...st.master } : { target: -19, glue: 1.8 }), on = [], tell = []; let at = o.at || 0, slot = -1, L = [], i = 0, lift = o.lift || 1, seed = o.seed || 1, first = true, gate = 0; const fade = (p) => { p.out = 1; };
  const start = (song, from, item) => { const p = createPlayer(song, rate, shelf, from); p.lift = lift; on.push(p); if (item) tell.push(item); return p; };
  return { set lift(v) { lift = v; for (const p of on) p.lift = v; }, block(sec) {
    const n = Math.floor(sec * rate), l = new Float32Array(n), r = new Float32Array(n), q = 1024; for (let a = 0; a < n; a += q) {
      const m = Math.min(q, n - a);
      if (st) { const s = Math.floor(at / SLOT), x = at - s * SLOT; if (s !== slot) { slot = s; L = plan(o.station, s, x + 400); i = 0; if (first) while (i < L.length - 1 && L[i + 1].t <= x) i++; for (const p of on) fade(p); } if (i >= L.length || (i === L.length - 1 && L[i].t + L[i].song.sec < SLOT - 25 && x > L[i].t)) { L = plan(o.station, s); i = Math.min(i, L.length); } const e = L[i]; if (e && (e.t <= x || !on.length)) { start(e.song, Math.max(0, x - e.t), { kind: e.kind, ad: e.ad, line: first && x - e.t > 6 && !(e.line === 'news' && e.song.sec - (x - e.t) > 35) ? '' : e.line, title: e.song.title, band: e.song.band, sec: e.song.sec, from: x - e.t, key: s * 100 + i }); i++; } }
      else if (!on.length || (on.at(-1).t >= on.at(-1).song.sec && !on.at(-1).followed)) { if (on.length) on.at(-1).followed = true; start(compose(o.piece, seed++), 0); }
      first = false; const A = l.subarray(a, a + m), B = r.subarray(a, a + m); for (let k = on.length - 1; k >= 0; k--) { const p = on[k]; if (p.out != null) { const tl = new Float32Array(m), tr = new Float32Array(m); p.render(tl, tr, m); const g = p.out, h = Math.max(0, g - m / rate / 3); p.out = h; for (let z = 0; z < m; z++) { const y = g + ((h - g) * z) / m; A[z] += tl[z] * y; B[z] += tr[z] * y; } if (h <= 0) on.splice(k, 1); } else { p.render(A, B, m); if (p.over) on.splice(k, 1); } } master.run(A, B, m); at += m / rate;
    } if (gate < 1) { const g = rate * 0.25; for (let z = 0; z < n && gate < 1; z++) { l[z] *= gate; r[z] *= gate; gate = Math.min(1, gate + 1 / g); } } return { l, r, items: tell.splice(0) };
  } };
}
export const init = (rate, low) => { half = low; SR = rate; shelf = createShelf(half ? rate / 2 : rate, low ? 1.6e7 : 4.2e7); };
if (typeof self !== 'undefined' && typeof document === 'undefined' && typeof self.postMessage === 'function') self.onmessage = ({ data: d }) => {
  try {
    if (d.cmd === 'init') return init(d.rate, d.low); const rate = half ? SR / 2 : SR;
    if (d.cmd === 'open') { const c = channel(d, rate); chans.set(d.id, { c, up: half ? [doubler(), doubler()] : null }); } if (d.cmd === 'close') return void chans.delete(d.id); const C = chans.get(d.id); if (!C) return; if (d.lift != null) C.c.lift = d.lift;
    if (d.sec) { const t0 = performance.now(), b = C.c.block(d.sec); let { l, r } = b; if (C.up) { const x = new Float32Array(l.length * 2), y = new Float32Array(l.length * 2); C.up[0](l, x); C.up[1](r, y); l = x; r = y; } self.postMessage({ id: d.id, l, r, items: b.items, ms: performance.now() - t0, sec: d.sec, size: shelf.size }, [l.buffer, r.buffer]); }
  } catch (e) { self.postMessage({ id: d.id, error: String(e?.stack || e) }); }
};
