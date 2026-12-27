// Finds the right sentence: what fits who speaks, where, when and what has just happened, and nothing that has been heard within the hour.
import { BOOK, open } from './lines.js';
export { borough } from '../../borough.js';

/** A visitor does not talk like somebody who has lived here for thirty years: in these topics he has only his own lines. */
const HOME = new Set(['how', 'doing', 'subway', 'pizza', 'eat', 'weather', 'opinion', 'hood', 'job', 'advice', 'waynone', 'phone', 'greet']), HOUR = 3600e3, clean = (s) => s.replace(/\*/g, '');
export function createBook({ now = Date.now, rnd = Math.random, kept = null } = {}) {
  const L = open(BOOK), used = new Map(kept || []); let extra = [];
  const fits = (l, T) => { let n = 0; if (HOME.has(l.topic) && T.has('tourist') && !l.need.some((a) => a.includes('tourist'))) return -1; for (const alt of l.need) { let ok = false; for (const t of alt) if (t[0] === '!' ? !T.has(t.slice(1)) : T.has(t)) { ok = true; break; } if (!ok) return -1; n += alt[0][0] === '!' ? 0.3 : 1; } return n; };
  const full = (l, V) => { for (const m of l.text.matchAll(/\{(\w+)\}/g)) if (V[m[1]] == null || V[m[1]] === '') return false; return true; };
  const api = {
    size: L.size, get extra() { return extra; }, set extra(v) { extra = v; },
    fill: (s, V = {}) => { const t = clean(s).replace(/\{(\w+)\}/g, (_, k) => V[k] ?? ''); return (t.charAt(0).toUpperCase() + t.slice(1)).replace(/([^.][.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase()); },
    /** One line of a topic, or null when everything that fits has been said lately. T: a Set of what is true, V: words for the blanks. loose: small talk may come back after some minutes. from: other lines than the book's. */
    pick(topic, T = new Set(), V = {}, { loose = false, from = null } = {}) {
      const t = now(); let sum = 0, all = [], old = null, oldT = Infinity; for (const l of from || L[topic] || []) { const n = fits(l, T); if (n < 0 || !full(l, V)) continue; const u = used.get(l.id); if (u != null && t - u < HOUR) { if (u < oldT) { oldT = u; old = l; } continue; } const w = (1 + 2.4 * n) * (l.w || 1); all.push([l, w]); sum += w; }
      let l = null; if (all.length) { let v = rnd() * sum; for (const [q, w] of all) if ((v -= w) <= 0) { l = q; break; } l ||= all[all.length - 1][0]; } else if (loose && old && t - oldT > 150e3) l = old; if (!l) return null; used.set(l.id, t); return api.fill(l.text, V);
    },
    /** Is there anything left to say about this? */
    has(topic, T, V = {}, from = null) { const t = now(); for (const l of from || L[topic] || []) if (fits(l, T) >= 0 && full(l, V) && !(t - (used.get(l.id) ?? -1e15) < HOUR)) return true; return false; },
    /** The stories of this place, nearest first within their reach. */
    here(x, y) { return extra.filter((s) => { const d = Math.hypot(s.x - x, s.y - y); s.w = 1 + 3 * Math.max(0, 1 - d / s.r); return d < s.r; }); },
    /** For the save: what was said within the hour. */
    keep() { const t = now(), o = []; for (const [k, u] of used) if (t - u < HOUR) o.push([k, u]); else used.delete(k); return o.slice(-260); },
    parts: (s) => (s ? s.split(' // ') : []),
  };
  return api;
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** Everything that is true now, as words. o: { q: persona, hour, day, month, date, W: weather { cloud, rain, snow, fog, wind, temp (C) }, boro, tags: [more] } */
export function words(o) {
  const T = new Set(o.tags || []), h = o.hour ?? 12, W = o.W || {}, add = (...a) => { for (const k of a) if (k) T.add(k); }; if (o.q) add(o.q.kind, o.q.temper); if (o.q && ['vendor', 'news', 'doorman'].includes(o.q.kind)) add('works');
  add(h >= 5 && h < 11.5 ? 'morning' : h >= 11.5 && h < 17 ? 'afternoon' : h >= 17 && h < 22 ? 'evening' : 'night'); if (h < 5 || h >= 22) add('late'); const day = DAYS[o.day ?? 3], end = day === 'saturday' || day === 'sunday'; add(day, end ? 'weekend' : 'weekday'); if (!end && ((h >= 7.3 && h < 9.6) || (h >= 16.5 && h < 18.8))) add('rush');
  const m = o.month ?? 5; add(m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'fall'); if (m === 11 && (o.date ?? 1) > 3) add('holiday');
  const t = W.temp; if (W.rain > 0.15) add('rain'); if (W.snow > 0.1) add('snow'); if (t != null) add(t < 3 ? 'cold' : t > 28 ? 'hot' : ''); if (W.wind > 9) add('wind'); if (W.fog > 0.5) add('fog'); if (!T.has('rain') && !T.has('snow') && !T.has('fog') && (W.cloud ?? 0.5) < 0.35) add('clear', h > 7 && h < 19 && t > 14 && t < 27 ? 'nice' : ''); add(o.boro); return T;
}
