// Whoever speaks up in the street: one voice at a time, never over a talk, and nothing twice within the hour.
import { persona, KINDS } from './who.js';
const { hypot } = Math, cap = (s) => s && s[0].toUpperCase() + s.slice(1);
export const label = (q) => (q.known ? q.name : q.role ? q.role : q.kind === 'tourist' ? `Visitor from ${q.from}` : cap(KINDS[q.kind] || 'Passer-by'));
export const length = (t) => 1.5 + t.length * 0.05;
export function createVoice(play, { book, here }) {
  const { me } = play; let quiet = 0, Q = [];
  const show = (p, t) => { play.ui.say(p.name || label(p.who), t, length(t) * 1000 + 250, p); quiet = length(t); };
  const api = {
    who: (p) => { const c = here.now(); return persona(p, { hot: c.hot, hour: c.hour, kind: p.job || (p.small && p.fixed ? 'vendor' : undefined) }); },
    get free() { return quiet <= 0 && !play.busy; }, get left() { return quiet; },
    /** A line of a topic (lines.js) from this person, if nobody else speaks. o: extra: more words that are true, V: names for the blanks, force: cuts others short, far: metres it carries, other: who gives the second half. -> the words, or '' */
    say(p, topic, { extra = null, V = null, force = false, far = 15, other = null, loose = false } = {}) {
      if (!p || p.dead || play.busy || (!force && quiet > 0) || hypot(p.x - me.x, p.y - me.y) > far) return ''; const q = api.who(p), S = here.for(q); if (extra) for (const k of extra) S.T.add(k); const t = book.pick(topic, S.T, V ? { ...S.V, ...V } : S.V, { loose }); return t ? api.text(p, t, other) : '';
    },
    text(p, t, other = null) { api.who(p); if (other) api.who(other); const L = book.parts(t); Q = L.slice(1).map((s, i) => [(i & 1 ? p : other) || p, s]); show(p, L[0]); return t; },
    update(dt) { if (play.busy) { Q.length = 0; quiet = 0; return; } if (quiet > 0 && (quiet -= dt) <= 0 && Q.length) { const [p, s] = Q.shift(); if (!p.dead) show(p, s); } },
    reset() { Q.length = 0; quiet = 0; },
  };
  return api;
}
