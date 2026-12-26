// The city's bike share: where the stations stand (public/data/walk/docks.json, made by scripts/12_docks.py), how they lie along the kerb, how many bikes wait there. When the operator's open feed
// answers, today's stations and their real number of bikes take the place of the list. No three.js, no page in here.
import { toLocal } from '../../../geo.js';
import { clamp, wrap } from './pose.js';
import { dataUrl as kept } from '../../../city/source.js';
export const PITCH = 0.78, FACE = 0.93; // metres from dock to dock; from the middle of a bike to the post that holds its front wheel
const D = Math.PI / 180, dir = (deg) => deg * D, hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
/** How full a station is at an hour, when nobody tells: offices fill in the morning and empty after five, homes the other way round. */
export function guess(st, hour) { const office = st.y < 2900 && st.y > -4600 && st.x > -3400 && st.x < 1300 && st.x > -(st.y + 3400) * 0.2 - 3200 ? 1 : -0.7, day = Math.exp(-(((hour - 13) / 4.6) ** 2)), r = hash(st.x, st.y); return clamp(0.42 + office * (day - 0.45) * 0.5 + (r - 0.5) * 0.5, 0.06, 0.96); }

/** Looks for a straight piece of kerb with room for a station. W: { kerb(x, y, g), clear(x, y, r): nothing stands within r metres, parks(x, y): do cars park here (1), or not (0) } g: [gx, gy] points at the sidewalk.
 *  st: { x, y } and, for a crossing, `a`: the ways along the street (radians) and `w`: its width; without them the kerb closest to the place. Returns { x, y, h, n, road }: the middle of the row of docks, h towards the sidewalk, how many docks, on the roadway or on the sidewalk; or null. */
export function site(st, W, o) { const it = search(st, W, o); for (;;) { const r = it.next(); if (r.done) return r.value; } }
/** The same in small steps, so that no picture has to wait for it. */
export function* search(st, W, { most = 19, least = 7 } = {}) {
  const g = [0, 0], edge = (x, y, nx, ny, from, to) => { let was = W.kerb(x + nx * from, y + ny * from); if (was > -0.2) return null; for (let e = from + 0.25; e <= to; e += 0.25) { const k = W.kerb(x + nx * e, y + ny * e); if (was < 0 && k >= 0) return e - 0.25 * (k / (k - was || 1)); was = k; } return null; }; let best = null;
  const test = (ux, uy, nx, ny, x, y, from, to, cost) => { // (x, y) lies on the middle of the street, u along it, n across
    for (const n of [most, Math.round((most + least) / 2), least]) {
      const half = (n * PITCH) / 2 + 0.9, E = []; for (const t of [-half, -half / 2, 0, half / 2, half]) { const e = edge(x + ux * t, y + uy * t, nx, ny, from, to); if (e == null) break; E.push(e); } if (E.length < 5) continue; const bend = Math.max(...E.map((e, i) => Math.abs(e - (E[0] + ((E[4] - E[0]) * i) / 4)))); if (bend > 0.3 || Math.abs(E[4] - E[0]) > half * 0.7) continue;
      const tx = ux * half * 2 + nx * (E[4] - E[0]), ty = uy * half * 2 + ny * (E[4] - E[0]), tl = Math.hypot(tx, ty), side = -ty * nx + tx * ny > 0 ? 1 : -1, c = (-ty / tl) * side, s = (tx / tl) * side, h = Math.atan2(s, c), ax = -s, ay = c, e = E[2], mx = x + nx * e, my = y + ny * e;
      for (const road of [true, false]) { // the posts stand at the kerb, the bikes stick out: into the parking lane, or over a wide sidewalk
        const o = road ? -0.34 : 2.75, px = mx + c * o, py = my + s * o; let ok = true, park = 0; for (let t = -half; t <= half + 0.01 && ok; t += 1.3) { const qx = px + ax * t, qy = py + ay * t, bx = qx - c * 1.1, by = qy - s * 1.1; if (!W.clear(qx, qy, road ? 0.5 : 0.75) || !W.clear(bx, by, road ? 0.6 : 0.9)) ok = false; if (W.kerb(bx, by) * (road ? 1 : -1) > -0.35 && road) ok = false; if (!road && (W.kerb(bx, by) < 0.35 || W.kerb(qx + c * 1.6, qy + s * 1.6) < 1.5)) ok = false; park += W.parks(bx, by); } if (!ok) continue;
        const lane = road ? (park > 0 ? 0 : W.wide?.(mx, my, c, s) ? 5 : 30) : 14, score = cost + lane + (most - n) * 0.9; if (!best || score < best.score) best = { x: px, y: py, h: wrap(h), n, road, score };
      } if (best && best.n === n && best.score < cost + 6) break;
    }
  };
  if (st.a) { const w = st.w || 12; for (let i = 0; i < st.a.length; i++) { const a = st.a[i]; const ux = Math.cos(a), uy = Math.sin(a); for (const d of [26, 32, 40, 50, 60]) for (const sd of [1, -1]) { if (best && best.score < i * 2 + d * 0.12) break; test(ux, uy, -uy * sd, ux * sd, st.x + ux * d, st.y + uy * d, Math.max(1, w / 2 - 4), w / 2 + 6, i * 2 + d * 0.12 + (sd > 0 ? 0 : 0.5)); yield; } } }
  else { const k = W.kerb(st.x, st.y, g), l = Math.hypot(...g); if (l < 0.05 || Math.abs(k) > 16) return null; const nx = g[0] / l, ny = g[1] / l, x = st.x - nx * (k + 3), y = st.y - ny * (k + 3); for (const t of [0, 3, -3, 6, -6, 10, -10, 15, -15]) { if (best && best.score < Math.abs(t)) break; test(-ny, nx, nx, ny, x - ny * t, y + nx * t, 0.5, 7, Math.abs(t)); yield; } }
  return best;
}
/** The places of a station: dock i of n. o: post x, y; bike x, y, h. */
export function dock(s, i, o = {}) { const t = (i - (s.n - 1) / 2) * PITCH, c = Math.cos(s.h), n = Math.sin(s.h); o.x = s.x - n * t; o.y = s.y + c * t; o.bx = o.x - c * FACE; o.by = o.y - n * FACE; o.h = s.h; return o; }

/** All stations. list: docks.json, or null until it is there. */
export function createDocks({ hour = () => 12, load = () => fetch(kept('data/walk/docks.json')).then((r) => r.json()), feed = null, now = () => Date.now(), most = 19 } = {}) {
  let all = [], live = 0, asked = 0, started = false; const byId = new Map();
  const make = (name, x, y, o) => ({ name, x, y, site: undefined, tried: 0, slots: null, cap: 0, ...o });
  const api = {
    get all() { return all; }, get live() { return live > 0; },
    async start() { if (started) return; started = true; try { const d = await load(); if (!all.length) all = d.stations.map(([n, lng, lat, a, w, b]) => { const [x, y] = toLocal(lng, lat); return make(n, x, y, a == null ? { cap: w || 0 } /* the place itself and how many docks */ : { a: b == null ? [dir(a)] : [dir(a), dir(b)], w }); }); } catch { /* no list: no stations */ } },
    /** The operator's feed, at most every four minutes. Fails without a word: then the guess has to do. x, y: where the player is; stations he can see stay where they are. */
    async refresh(x, y) {
      if (!feed || now() - asked < 240000) return false; asked = now(); try {
        if (!byId.size) { const info = await feed('station_information'), old = all.filter((s) => s.site && Math.hypot(s.x - x, s.y - y) < 260), L = []; for (const q of info.data.stations) { if (!(q.lat > 40.4 && q.lat < 41 && q.lon > -74.03 && q.lon < -73.6)) continue; const [px, py] = toLocal(q.lon, q.lat), keep = old.find((s) => Math.hypot(s.site.x - px, s.site.y - py) < 70), s = keep || make(q.name, px, py, {}); s.name = q.name; s.cap = q.capacity || 0; byId.set(q.station_id, s); L.push(s); } if (L.length > 300) { for (const s of old) if (!L.includes(s)) L.push(s); all = L; } }
        const st = await feed('station_status'); for (const q of st.data.stations) { const s = byId.get(q.station_id); if (!s) continue; s.real = { bikes: q.num_bikes_available || 0, electric: q.num_ebikes_available || 0, docks: q.num_docks_available || 0, off: q.is_renting === 0 }; } live = now(); return true;
      } catch { return false; }
    },
    /** What stands in the docks: 0 nothing, 1 a classic bike, 2 an electric one. Filled when a station is first seen, afterwards only the player changes it. */
    fill(s) { if (s.slots || !s.site) return s.slots; const n = s.site.n, r = s.real, full = r ? (r.bikes + 0.01) / Math.max(1, r.bikes + r.docks) : guess(s, hour()), el = r ? r.electric / Math.max(1, r.bikes) : 0.3 + 0.25 * hash(s.y, s.x); s.slots = Array.from({ length: n }, (_, i) => (hash(s.x + i * 3.7, s.y) < full ? (hash(s.y, s.x + i * 1.9) < el ? 2 : 1) : 0)); if (!r || r.bikes) { if (!s.slots.includes(1)) s.slots[Math.floor(n / 2)] = 1; } if (!s.slots.includes(0)) s.slots[Math.floor(hash(s.x, 5) * n)] = 0; return s.slots; },
    count(s, k) { let n = 0; for (const q of s.slots || []) if (q === k) n++; return n; },
    /** The stations within r metres that have found their place, the nearest first. */
    near(x, y, r = 60) { const o = []; for (const s of all) { if (!s.site) continue; const d = Math.hypot(s.site.x - x, s.site.y - y); if (d < r) o.push([d, s]); } return o.sort((a, b) => a[0] - b[0]).map((q) => q[1]); },
    /** The dock closest to a place that holds what is wanted (0: a free one). */
    pick(s, kind, x, y) { let b = -1, bd = 1e9; const o = {}; (s.slots || []).forEach((k, i) => { if (k !== kind) return; dock(s.site, i, o); const d = Math.hypot(o.bx - x, o.by - y); if (d < bd) { bd = d; b = i; } }); return b; }, most,
  };
  return api;
}
