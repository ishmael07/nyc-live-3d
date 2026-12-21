// Local, instant search over stations, lines, bus routes, neighbourhoods, places and bus stops; addresses via NYC's public GeoSearch.
import { label } from './bullets.js';
const REP = [[/\bstreet\b/g, 'st'], [/\bavenue\b|\bave\b/g, 'av'], [/\bboulevard\b/g, 'blvd'], [/\bparkway\b/g, 'pkwy'], [/\broad\b/g, 'rd'], [/\bsquare\b/g, 'sq'], [/\bplace\b/g, 'pl'], [/\bfirst\b/g, '1'], [/\bsecond\b/g, '2'], [/\bthird\b/g, '3'], [/\bfifth\b/g, '5'], [/\bsixth\b/g, '6'], [/\bseventh\b/g, '7'], [/\beighth\b/g, '8'], [/\bninth\b/g, '9'], [/(\d+)(st|nd|rd|th)\b/g, '$1'], [/\bsaint\b/g, 'st'], [/\bcenter\b/g, 'ctr'], [/\bmount\b/g, 'mt'], [/\bheights\b/g, 'hts']];
export function norm(s) { s = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9+]+/g, ' ').trim(); for (const [a, b] of REP) s = s.replace(a, b); return s; }
export function buildSearch({ net, bus, places, busStops }) {
  const items = [];
  const add = (type, id, name, sub, weight, extra) => { const n = norm(`${name} ${extra || ''}`); items.push({ type, id, name, sub, weight, n, w: n.split(' ') }); };
  const lines = new Set();
  for (const id in net.routes) { const l = label(id); add('line', id, `${l} train`, net.routes[id].l, 40, `${id} line subway ${id.length > 1 ? net.routes[id].l : ''}`); lines.add(id.toLowerCase()); }
  for (const c in net.complexes) {
    const ids = net.complexes[c].filter((i) => net.stops[i].r.length); if (!ids.length) continue;
    const names = new Map(); for (const i of ids) names.set(net.stops[i].n, [...(names.get(net.stops[i].n) || []), i]);
    for (const [n, l] of names) add('station', l[0], n, '', 20 + Math.min(8, Math.log2(ids.reduce((s, i) => s + net.stops[i].w, 1)) - 6), 'station');
  }
  for (const id of bus.order) { const r = bus.routes[id]; add('busroute', id, r.n, r.l, 14, `${id} bus`); }
  places.forEach((p, i) => add('area', i, p[0], p[1] === 'neighborhood' ? 'Neighborhood' : p[1] === 'borough' ? 'Borough' : p[4] || p[1][0].toUpperCase() + p[1].slice(1), { borough: 16, landmark: 19, neighborhood: 15 }[p[1]] ?? 5));
  busStops.forEach((s, i) => add('busstop', i, s[1], 'Bus stop', 0, `bus stop ${s[0]}`));
  return function search(q, max = 14) {
    const t = norm(q).split(' ').filter(Boolean); if (!t.length) return [];
    const out = [];
    for (const it of items) {
      let s = 0, ok = true;
      for (const k of t) {
        let b = 0;
        for (let i = 0; i < it.w.length; i++) { const w = it.w[i]; if (w === k) { b = Math.max(b, 12 - Math.min(i, 5)); } else if (k.length > 1 && w.startsWith(k)) b = Math.max(b, 7 - Math.min(i, 4)); else if (/^\D/.test(k) && k.length === 1 && w.startsWith(k) && i === 0) b = Math.max(b, 2); }
        if (!b) { ok = false; break; } s += b;
      }
      if (!ok) continue;
      if (it.type === 'line' && (t[0] === it.id.toLowerCase() || t[0] === label(it.id).toLowerCase())) s += 60;
      if (it.type === 'busroute' && norm(it.name).split(' ')[0] === t[0]) s += 45;
      if (it.w.slice(0, t.length).join(' ') === t.join(' ')) s += 9;
      out.push([s + it.weight, it]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, max).map((x) => x[1]);
  };
}
let ctl;
export async function searchAddress(q) {
  ctl?.abort(); ctl = new AbortController();
  try {
    const r = await fetch(`https://geosearch.planninglabs.nyc/v2/autocomplete?size=5&text=${encodeURIComponent(q)}`, { signal: ctl.signal });
    if (!r.ok) return [];
    return (await r.json()).features.map((f) => ({ type: 'point', name: f.properties.name, sub: f.properties.borough || 'Address', lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
  } catch { return []; }
}
