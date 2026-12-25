// Trip planner for the subway: earliest arrival over the trains that are really running, in rounds of one train each.
const CHANGE = 150, DOOR = 95, MORE = 240; // seconds between platforms, from the street to the platform, and what an extra change has to save
const dist = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) * 0.35 + Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.78; // between a straight line and a street grid

/** Made-up trips along the usual stopping patterns, for when the live list has nothing useful. */
export function patternTrips(net, now, every = 480, hours = 1.5) {
  const out = []; net.patterns.forEach(([route, dir, , stops, n], i) => {
    if (n < 40) return; const at = [0]; for (let k = 1; k < stops.length; k++) { const h = net.hop(stops[k - 1], stops[k], dir); at.push(at[k - 1] + (h ? h.reduce((s, e) => s + e.rt, 0) : 120)); }
    for (let t = now - at[at.length - 1]; t < now + hours * 3600; t += every) { const o = t + ((i * 97) % every); if (o + at[at.length - 1] > now) out.push({ id: `p${i}-${Math.round(o)}`, route, dir, guess: true, stops: stops.map((id, k) => ({ id, arr: o + at[k], dep: o + at[k] + 15 })) }); }
  }); return out;
}
/** doors: [{ x, y, id }] street entrances; trips: [{ id, route, dir, stops: [{ id, arr, dep }] }]. Returns a few itineraries, best first. */
/** pace: metres a second on foot, the lights on the way included. */
export function plan({ net, trips, doors, from, to, now, rounds = 4, pace: PACE = 1.35 }) {
  const walk = dist(from, to) / PACE, best = [{ legs: [{ kind: 'walk', from, to, dur: walk, len: dist(from, to) }], start: now, end: now + walk, changes: 0, cost: walk }];
  const near = (p) => { const m = new Map(); for (const d of doors) { const w = dist(p, [d.x, d.y]); if (w > 2600) continue; const o = m.get(d.id); if (!o || w < o.w) m.set(d.id, { w, d }); } const l = [...m].sort((a, b) => a[1].w - b[1].w), lim = Math.max(1100, (l[0]?.[1].w || 0) + 700); return new Map(l.filter((q) => q[1].w < lim).slice(0, 24)); };
  const A = near(from), B = near(to); if (!A.size || !B.size) return best;
  const sib = (id) => net.complexes[net.stops[id].c] || [id], S = [new Map()]; // per round: stop -> { t, by }
  for (const [id, o] of A) { const t = now + o.w / PACE + DOOR; for (const q of sib(id)) { const e = t + (q === id ? 0 : CHANGE * 0.6), c = S[0].get(q); if (net.stops[q] && (!c || e < c.t)) S[0].set(q, { t: e, by: { kind: 'in', door: o.d, w: o.w } }); } }
  const top = new Map([...S[0]].map(([k, v]) => [k, v.t])); let end = Infinity;
  for (let k = 1; k <= rounds; k++) {
    const P = S[k - 1], Q = new Map(), fresh = [];
    for (const u of trips) {
      let on = null; const s = u.stops;
      for (let i = 0; i < s.length; i++) {
        const id = s[i].id, arr = s[i].arr || s[i].dep, dep = s[i].dep || s[i].arr; if (!arr) continue;
        if (on && arr < (top.get(id) ?? Infinity) && arr < end) { top.set(id, arr); Q.set(id, { t: arr, by: { kind: 'ride', u, a: on.i, b: i, prev: on.id } }); fresh.push(id); }
        const p = P.get(id); if (p && p.t <= dep - 5 && i < s.length - 1 && (!on || p.t < on.t - 1)) on = on && P.get(on.id).t <= p.t ? on : { i, id, t: p.t };
      }
    }
    for (const id of new Set(fresh)) { const q = Q.get(id); if (q.by.kind !== 'ride') continue; for (const o of sib(id)) if (o !== id && net.stops[o]) { const t = q.t + CHANGE; if (t < (top.get(o) ?? Infinity)) { top.set(o, t); Q.set(o, { t, by: { kind: 'change', prev: id } }); } } }
    // another train from the same platform needs no walk, but a moment to change
    let g = null; for (const [id, o] of B) { const q = Q.get(id); if (q) { const t = q.t + DOOR * 0.8 + o.w / PACE; if (!g || t < g.t) g = { t, id, o }; } }
    S.push(Q); if (g && g.t < end) { end = g.t; const legs = trace(net, S, k, g, to, from, PACE); if (legs) best.push({ legs, start: now, end: g.t, changes: legs.filter((l) => l.kind === 'ride').length - 1, cost: g.t - now + (k - 1) * MORE }); }
    if (!Q.size) break;
  }
  return best.filter((x, i) => i === 0 ? x.cost < 5400 || best.length === 1 : true).sort((a, b) => a.cost - b.cost);
}
function trace(net, S, k, g, to, from, PACE) {
  const legs = [{ kind: 'walk', from: [g.o.d.x, g.o.d.y], to, len: g.o.w, dur: g.o.w / PACE + DOOR * 0.8, exit: g.o.d, station: g.id }]; let id = g.id;
  for (let r = k; r > 0; ) {
    const q = S[r].get(id); if (!q) return null;
    if (q.by.kind === 'change') { legs.unshift({ kind: 'change', from: q.by.prev, to: id, dur: CHANGE }); id = q.by.prev; continue; }
    const { u, a, b, prev } = q.by, s = u.stops; legs.unshift({ kind: 'ride', trip: u.id, guess: !!u.guess, route: u.route, dir: u.dir, from: prev, to: id, dep: s[a].dep || s[a].arr, arr: s[b].arr || s[b].dep, stops: s.slice(a, b + 1).map((x) => x.id), head: s[s.length - 1].id }); id = prev; r--;
  }
  const p = S[0].get(id); if (!p) return null; legs.unshift({ kind: 'walk', from, to: [p.by.door.x, p.by.door.y], len: p.by.w, dur: p.by.w / PACE + DOOR, enter: p.by.door, station: id }); return legs;
}
