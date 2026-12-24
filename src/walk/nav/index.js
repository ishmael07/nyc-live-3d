// Trips: choosing between walking and the subway, following along, and saying what to do next.
import { plan, patternTrips } from './transit.js';
import { shorten } from './map.js';
export const WALKC = '#b07cff';
const miles = (m) => { const ft = m * 3.28084; return ft < 1000 ? `${Math.max(10, Math.round(ft / (ft < 200 ? 10 : 50)) * (ft < 200 ? 10 : 50))} ft` : `${(m / 1609.34).toFixed(1)} mi`; };
export const mins = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.max(1, Math.round(s / 60))} min`);
export { miles };
const SAY = { left: 'Turn left', right: 'Turn right', 'slight-left': 'Bear left', 'slight-right': 'Bear right', ahead: 'Continue', back: 'Turn around', start: 'Head', arrive: 'Arrive' };

/** doors: street entrances { x, y, h, k, id }. place(): where the player is: { kind: 'street' | 'station' | 'train' | 'bus', id, train } */
export function createNav({ net, live, store, doors, me, place }) {
  let trip = null, tick = 0, off = 0, said = '', busy = 0, guess = null; const routeOf = (l) => net.route(l.live || l.route), same = (a, b) => net.stops[a]?.c === net.stops[b]?.c;
  const trips = () => { const l = live.upcoming?.length > 60 ? live.upcoming : null; if (l) return l; const now = live.now(); if (!guess || now - guess.at > 1200) guess = { at: now, l: patternTrips(net, now) }; return guess.l; };
  const line = (l) => { const o = []; for (let i = 1; i < l.stops.length; i++) { const h = net.hop(l.stops[i - 1], l.stops[i], l.dir); if (!h) { const s = net.stops[l.stops[i]]; if (s) o.push(s.x, s.y); continue; } for (const e of h) for (let k = 0; k < e.f.length; k += 3) o.push(e.f[k], e.f[k + 1]); } return o; };
  const walkLeg = async (l) => { // a station has several entrances: the shortest way really is measured along the streets, not guessed
    const d = l.enter || l.exit, end = l.enter ? l.from : l.to; let r = null; if (d) { const near = doors.filter((q) => q.id === d.id).map((q) => [q === d ? -1 : Math.hypot(q.x - end[0], q.y - end[1]), q]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((q) => q[1]);
      for (const [i, w] of (await Promise.all(near.map((q) => store.route(l.enter ? end : [q.x, q.y], l.enter ? [q.x, q.y] : end).catch(() => null)))).entries()) if (w && (!r || w.len < r.len - 5)) { r = w; const q = near[i]; if (l.enter) { l.enter = q; l.to = [q.x, q.y]; } else { l.exit = q; l.from = [q.x, q.y]; } } } else r = await store.route(l.from, l.to).catch(() => null);
    if (r) { l.route = r; l.dur += (r.len - l.len) / 1.35; l.len = r.len; } else l.route = { pts: [...l.from, ...l.to], at: [0, l.len], len: l.len, steps: [{ kind: 'start', name: '', at: 0, x: l.from[0], y: l.from[1] }, { kind: 'arrive', name: '', at: l.len, x: l.to[0], y: l.to[1] }] }; return l; };
  const sum = (o) => { o.end = o.start; for (const l of o.legs) { if (l.kind === 'ride') o.end = Math.max(o.end, l.arr); else o.end += l.dur; } o.dur = o.end - o.start; o.walk = o.legs.reduce((s, l) => s + (l.kind === 'walk' ? l.len : 0), 0); o.mode = o.legs.some((l) => l.kind === 'ride') ? 'subway' : 'walk'; return o; };
  /** What a trip to { x, y, name } could look like. */
  async function options(to, from = [me.x, me.y]) {
    const at = place(); if (at.kind === 'station' || at.kind === 'train') { const s = net.stops[at.id]; if (s) from = [s.x, s.y]; }
    const all = plan({ net, trips: trips(), doors, from, to: [to.x, to.y], now: live.now() }), walk = all.find((o) => o.legs.length === 1), rail = all.filter((o) => o !== walk), out = [];
    if (walk && walk.legs[0].len < 9000) out.push(walk); for (const o of rail) if (out.filter((q) => q !== walk).length < 2) out.push(o); if (!out.length && walk) out.push(walk);
    await Promise.all(out.flatMap((o) => o.legs.filter((l) => l.kind === 'walk').map(walkLeg))); for (const o of out) { sum(o); o.to = to; } return out.sort((a, b) => a.dur - b.dur);
  }
  const leg = () => trip?.legs[trip.i];
  function start(o) { trip = { ...o, i: 0, prog: 0, seg: 0 }; off = 0; said = ''; api.version++; skip(); tick = 0; }
  function stop() { trip = null; api.version++; }
  // when already in the station or on the train, the way there is behind us
  function skip() { const p = place(); if (!trip) return; if ((p.kind === 'station' || p.kind === 'train') && leg()?.kind === 'walk' && trip.legs[trip.i + 1]) trip.i++; }
  function project(r, x, y) { // nearest point on the route, looking around the last known piece first
    let b = null; const n = r.pts.length / 2 - 1; for (let i = 0; i < n; i++) { const ax = r.pts[i * 2], ay = r.pts[i * 2 + 1], dx = r.pts[i * 2 + 2] - ax, dy = r.pts[i * 2 + 3] - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t), s = r.at[i] + t * Math.sqrt(L), c = d + (s < trip.prog - 60 ? 25 : 0) + Math.max(0, s - trip.prog - 150) * 0.05; if (!b || c < b.c) b = { c, d, s, i }; }
    return b;
  }
  async function again() { if (busy || !trip) return; busy = 1; const T = trip, l = leg(); try { const r = await store.route([me.x, me.y], l.to); if (r && trip === T && leg() === l) { l.route = r; l.len = r.len; trip.prog = 0; off = 0; api.version++; } } catch { /* try again later */ } busy = 0; }
  function guide() {
    const l = leg(), p = place(), now = live.now(); if (!l) return null;
    if (l.kind === 'walk') {
      const last = trip.i === trip.legs.length - 1;
      if (p.kind !== 'street') { const s = net.stops[l.station]; return { icon: 'up', big: 'Take an exit to the street', small: s ? s.n : '' }; }
      const r = l.route; if (!r) return null; const q = project(r, me.x, me.y); trip.prog = q.s; trip.seg = q.i; trip.off = q.d; const left = r.len - q.s, n = r.steps.find((s) => s.kind !== 'start' && s.at > q.s + 6 && !(s.kind === 'ahead' && s.stay)) || r.steps[r.steps.length - 1], d = n.at - q.s, target = l.enter ? net.stops[l.station].n : trip.to.name;
      const eta = left / 1.75 + trip.legs.slice(trip.i + 1).reduce((s, x) => s + (x.kind === 'ride' ? 0 : x.dur), 0);
      if (left < 14 && last && Math.hypot(me.x - l.to[0], me.y - l.to[1]) < 45) return { icon: 'flag', big: 'You have arrived', small: trip.to.name, done: true };
      if (left < 14 && l.enter) return { icon: 'down', big: `Enter ${target}`, small: 'Go down to the platform', near: true };
      if (n.kind === 'arrive') return { icon: l.enter ? 'station' : 'flag', big: miles(left), small: l.enter ? `to the ${target} entrance` : `to ${target}`, left, eta };
      return { icon: n.kind, big: miles(d), small: `${SAY[n.kind]}${n.name ? ` on ${shorten(n.name)}` : ''}`, left, eta, d };
    }
    if (l.kind === 'change') return { icon: 'change', big: 'Change trains', small: `at ${net.stops[l.to].n}` };
    const s0 = net.stops[l.from], s1 = net.stops[l.to], head = net.stops[l.head]?.n || '';
    if (p.kind === 'train') {
      l.live = p.train.route;
      const t = p.train, ids = t.path.ids, w = t.where(now), i = ids.findIndex((id, k) => k >= w.i && same(id, l.to)); if (i < 0) return { icon: 'change', big: 'Wrong train', small: `Get off and take the ${routeOf(l).n} to ${s1.n}`, warn: true };
      const left = i - w.i + (w.at ? 0 : 1); if (!left) return t.speed < 0.3 ? { icon: 'out', big: 'Get off here', small: s1.n, near: true } : { icon: 'out', big: `Arriving at ${s1.n}`, small: 'Get off here' }; return { route: t.route ?? l.route, big: left <= 1 ? 'Get off at the next stop' : `${left} stops to go`, small: `Get off at ${s1.n}`, eta: Math.max(0, t.times[i][0] - now) };
    }
    const u = next(l), wait = u ? Math.max(0, u.t - now) : 0; l.live = u?.route; // the train that comes now can be another one than planned
    if (p.kind === 'station') return { route: u?.route || l.route, big: `${routeOf(l).n} to ${u?.head || head}`, small: u ? (u.here ? 'Get on, it is here' : wait < 40 ? 'Arriving now' : `In ${mins(wait)}`) : 'Next train not listed yet', platform: l.dir };
    return { icon: 'down', big: `Enter ${s0.n}`, small: `Take the ${routeOf(l).n} to ${u?.head || head}` };
  }
  // the next train that does what this leg needs, even if the planned one is gone
  function next(l) { const now = live.now(); let b = null; for (const u of live.upcoming || []) { if (u.dir !== l.dir) continue; const s = u.stops, a = s.findIndex((q) => q.id === l.from); if (a < 0 || !s.some((q, i) => i > a && q.id === l.to)) continue; const t = s[a].dep || s[a].arr; const here = Math.abs(t - now) < 90 && stands(u.id, l.from, now); if (t < now - 5 && !here) continue; if (!b || t < b.t) b = { t, u, here, route: u.route, head: net.stops[s[s.length - 1].id]?.n }; } return b; }
  // a train whose time has passed can still stand there with its doors open
  const stands = (id, stop, now) => { const T = live.trains?.get?.(id), w = T?.where?.(now); return !!w?.at && same(T.path?.ids[w.i], stop); };
  function advance() { // has this part of the trip been done?
    const l = leg(), p = place(); if (!l) return; const go = () => { trip.i++; trip.prog = 0; off = 0; api.version++; };
    if (l.kind === 'walk' && trip.legs[trip.i + 1] && p.kind === 'station' && same(p.id, l.station)) go();
    else if (l.kind === 'change') { if (p.kind === 'station') go(); }
    else if (l.kind === 'ride') { if (p.kind === 'train') l.on = true; else if (p.kind === 'station' && l.on) { if (same(p.id, l.to)) go(); else { l.on = false; if (!same(p.id, l.from)) replan(); } } else if (p.kind === 'street' && l.on) replan(); }
  }
  async function replan() { if (busy || !trip) return; busy = 1; const T = trip; try { const o = await options(T.to); if (trip === T && o[0]) start(o.find((q) => q.mode === T.mode) || o[0]); } catch { /* keep the old plan */ } busy = 0; }
  const api = {
    version: 0, options, start, stop, replan, line, get trip() { return trip; }, get leg() { return leg(); }, now: null, voice: false,
    update(dt) {
      if ((tick -= dt) > 0) return; tick = 0.2; if (!trip) { api.now = null; return; } advance(); const g = (api.now = guide()); if (!g) return;
      const l = leg(); if (l.kind === 'walk' && place().kind === 'street') { off = trip.off > 38 ? off + 0.2 : 0; if (off > 3) { off = -6; again(); } }
      if (g.done && !trip.doneAt) { trip.doneAt = live.now(); setTimeout(() => { if (trip?.doneAt) stop(); }, 6000); }
      const key = g.d > 45 ? '' : g.done || g.near ? g.big : g.d != null ? `${trip.i}|${g.small}` : `${trip.i}|${g.big}`; if (key && key !== said) { said = key; if (api.voice && globalThis.speechSynthesis) { const u = new SpeechSynthesisUtterance(g.d != null ? g.small : `${g.big}. ${g.small}`); u.rate = 1.05; u.lang = 'en-US'; speechSynthesis.cancel(); speechSynthesis.speak(u); } }
    },
    /** What to draw on a map. */
    paths() { if (!trip) return []; const o = []; trip.legs.forEach((l, i) => { if (i < trip.i) return; if (l.kind === 'walk' && l.route) o.push({ pts: i === trip.i && trip.seg != null ? l.route.pts.slice(trip.seg * 2 + 2) : l.route.pts, color: WALKC, lead: i === trip.i }); else if (l.kind === 'ride') o.push({ pts: (l.pts ||= line(l)), color: routeOf(l).c, ride: true }); }); return o; },
  };
  return api;
}
