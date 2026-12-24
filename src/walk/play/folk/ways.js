// The way there, in the words a New Yorker would use: blocks and avenues where there is a grid, minutes and the compass where there is none.
const { hypot, atan2, round, abs, max, min, cos, sin, PI } = Math, UP = (61 * PI) / 180; // uptown, as an angle from east
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], num = (n) => NUM[n] || String(n);
export const list = (L) => (L.length < 2 ? L[0] || '' : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`);
/** dx, dy: metres to go. grid: Manhattan above 14th Street. -> { text, min, blocks } */
export function wayTo(dx, dy, { grid = false, water = '' } = {}) {
  const d = hypot(dx, dy), m = max(1, round((d * 1.27) / 80)), mins = m === 1 ? 'a minute' : m < 13 ? `${num(m)} minutes` : `${round(m / 5) * 5} minutes`; if (d < 45) return { text: "It's right there. You're practically leaning on it.", min: 1, blocks: 0 };
  if (grid) {
    const u = dx * cos(UP) + dy * sin(UP), v = dx * sin(UP) - dy * cos(UP), a = round(abs(u) / 80), b = abs(v) < 150 ? 0 : round(abs(v) / 245) || 1, long = abs(v) > 60 && !b, A = a ? `${num(a)} block${a > 1 ? 's' : ''} ${u > 0 ? 'up' : 'down'}town` : '', B = b ? `${num(b)} avenue${b > 1 ? 's' : ''} ${v > 0 ? 'east' : 'west'}` : long ? `half a block ${v > 0 ? 'east' : 'west'}` : '';
    if (A || B) { const t = A && B ? (abs(u) > abs(v) ? `${A}, then ${B}` : `${B}, then ${A}`) : A || B; return { text: `${t[0].toUpperCase() + t.slice(1)}. ${m === 1 ? 'A minute' : mins[0].toUpperCase() + mins.slice(1)}, if you catch the lights.`, min: m, blocks: a + b * 3 }; }
  }
  const h = (((atan2(dy, dx) / PI) * 4 + 8.5) | 0) % 8, C = ['east', 'northeast', 'north', 'northwest', 'west', 'southwest', 'south', 'southeast'][h]; return { text: `${m === 1 ? 'A minute' : mins[0].toUpperCase() + mins.slice(1)} that way. That's ${C}${water ? `, toward the ${water}` : ''}.`, min: m, blocks: round(d / 90) };
}
export const isGrid = (lng, lat, boro) => boro === 'manhattan' && lat > 40.737 && lat < 40.868 && lng > -74.01;

const FOOD = { deli: 'a deli', grocery: 'a grocery', bakery: 'a bakery', cafe: 'a coffee place', restaurant: 'a restaurant', fast: 'a counter place, quick and hot', bar: 'a bar that does burgers' };
/** The nearest open place to eat out of the shops around: { x, y, what, street } */
export function food(chunks, x, y, rnd = Math.random) {
  const L = []; for (const c of chunks || []) for (const s of c.near?.shops || []) { if (!FOOD[s.kind] || s.shut === 2) continue; const u = c.x + s.x + (s.ty || 0) * 1.2, v = c.y + s.y - (s.tx || 0) * 1.2, d = hypot(u - x, v - y); if (d < 260) L.push([d * (s.kind === 'bar' ? 1.8 : 1) * (0.7 + rnd() * 0.6), { x: u, y: v, what: FOOD[s.kind], kind: s.kind, d }]); } L.sort((a, b) => a[0] - b[0]); return L[0]?.[1] || null;
}
/** The nearest subway entrance and what runs there. doors: { x, y, id }; net: the network. */
export function subway(doors, net, x, y, reach = 1600) { let b = null, bd = reach; for (const d of doors || []) { const l = hypot(d.x - x, d.y - y); if (l < bd && net.stops[d.id]?.r?.length) { bd = l; b = d; } } if (!b) return null; const s = net.stops[b.id], R = [...new Set(s.r.map((r) => net.route?.(r)?.l || r).map((r) => (/^(FS|H|GS)$/.test(r) ? 'S' : r)))]; return { x: b.x, y: b.y, d: bd, id: b.id, station: s.n, routes: list(R), n: R.length }; }
/** The nearest of the city's public restrooms. raw: restrooms.js; night: libraries and parks are shut. */
export function restroom(raw, toLocal, lng, lat, hour = 12) { const L = (restroom.L ||= raw.split('\n').map((s) => { const [a, b, t, n] = s.split('|'); return [40 + a / 1e5, b / 1e5 - 75, t, n]; })); let best = null, bd = 0.02; for (const q of L) { const d = hypot((q[1] - lng) * 0.757, q[0] - lat) * (q[2] === 'l' && (hour < 10 || hour > 18) ? 4 : 1); if (d < bd) { bd = d; best = q; } } if (!best) return null; const [x, y] = toLocal(best[1], best[0]); return { x, y, name: best[3].replace(/, (NYPL|QPL|BPL)$/, ''), kind: best[2], shut: hour < 7 || hour > 21 || (best[2] === 'l' && (hour < 10 || hour > 18)) }; }
/** Something worth the walk, not the thing one is standing at: one of the three nearest. */
export function sight(S, x, y, rnd = Math.random, reach = 2600) { const L = S.map((s) => [hypot(s.x - x, s.y - y), s]).filter((q) => q[0] > 190 && q[0] < reach).sort((a, b) => a[0] - b[0]).slice(0, 3); return L.length ? L[Math.floor(rnd() * L.length)][1] : null; }
