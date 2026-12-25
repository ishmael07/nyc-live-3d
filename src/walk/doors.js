// The subway's street entrances as places to go to.
import { flight } from './ground/pits.js';
export function createDoors(looks, net) {
  const list = looks.entrances.filter((e) => e[3] < 10).map(([x, y, h, k, i, l, w]) => { const id = looks.ids[i]; return { x, y, h, k, id, f: flight([x, y, h, k, id, l, w]), w: k === 2 ? w : 0 /* > 0: an opening in the front of a house, h leads into it */ }; }).filter((d) => net.stops[d.id]), have = new Set(list.map((d) => net.stops[d.id].c));
  for (const id in net.stops) { const s = net.stops[id]; if (!have.has(s.c) && s.r.length) list.push({ x: s.x, y: s.y, h: 0, k: 2, id }); } // no entrance on record: the middle of the station
  const grid = new Map(), S = 80; for (const d of list) { const k = `${Math.floor(d.x / S)},${Math.floor(d.y / S)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(d); }
  return { list, near(x, y, r = 60) { const o = [], R = Math.ceil(r / S), i = Math.floor(x / S), j = Math.floor(y / S); for (let a = i - R; a <= i + R; a++) for (let b = j - R; b <= j + R; b++) for (const d of grid.get(`${a},${b}`) || []) { const q = Math.hypot(d.x - x, d.y - y); if (q < r) o.push([q, d]); } return o.sort((a, b) => a[0] - b[0]).map((q) => q[1]); }, of: (c) => list.filter((d) => net.stops[d.id].c === c) };
}
