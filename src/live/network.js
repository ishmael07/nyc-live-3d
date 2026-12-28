// Static subway network: stations, track geometry between stops, stopping patterns.
import { hills } from '../height.js';
import { LIFT } from '../city/spans.js'; // on foot trains cross the great bridges as high as the real ones
/* Stations in the open that platforms.json does not have and that differ from two tracks with a platform on either side: tracks, platforms between them, platforms beside them (from the lie of the tracks in OpenStreetMap). */
const OPEN = {}; for (const [p, l] of [[[3, 2, 0], '208 213 409 608 F35'], [[2, 1, 0], '257 401 718 R09 L28 M04 M06 S09 S20 S29 S30 F39'], [[2, 0, 2], '201 251 252 254 255 J20 J22 M09'], [[3, 0, 2], 'M16'], [[4, 0, 2], 'D29 D30 D38 N08'], [[4, 2, 0], 'D31 D35 D40']]) for (const id of l.split(' ')) OPEN[id] = p;
/* The source lays every underground station thirteen metres down. Where two lines really lie one above the other, and trains drove through each other here, they get their second level. At a stop: West 4 St, the Sixth Avenue line (B D F M) runs under the Eighth Avenue one (A C E); the 7 under Midtown runs far below the shuttle and the lines of the avenues.
   Between stops: under Lexington Avenue the express tracks (4 5) lie below the local ones (6) from above Grand Central to 125 St, under Eastern Parkway below those of the 2 and 3 from Atlantic Avenue to Franklin Avenue. */
const DEEP = { D20: -7, 723: -9, 724: -9, 725: -9 }, UNDERPASS = { DOWN: -6.5, RUN: new Set(['631>629', '629>626', '626>621', '235>239']) };
/** An edge with its second level put in: level along the platforms, a slope of not more than one in twenty-five between them. */
function sink(k, f) {
  const [a, b] = k.split('>'), za = DEEP[a] || 0, zb = DEEP[b] || 0, run = UNDERPASS.RUN.has(`${a}>${b}`) || UNDERPASS.RUN.has(`${b}>${a}`) ? UNDERPASS.DOWN : 0; if (!za && !zb && !run) return f;
  const n = f.length / 3, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(f[i * 3] - f[i * 3 - 3], f[i * 3 + 1] - f[i * 3 - 2])); const L = S[n - 1], flat = Math.min(100, L / 4), ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, slope = (z) => Math.min(L / 2 - flat, Math.max(60, Math.abs(z) * 37)), mid = run || (za && zb ? (za + zb) / 2 : 0);
  const at = (s) => (s < L / 2 ? za + (mid - za) * ease((s - flat) / slope(mid - za)) : zb + (mid - zb) * ease((L - s - flat) / slope(mid - zb))), o = []; for (let i = 0; i < n; i++) { const m = i ? Math.max(1, Math.ceil((S[i] - S[i - 1]) / 20)) : 1; for (let j = i ? 1 : m; j <= m; j++) { const u = j / m, q = (h) => (i ? f[i * 3 - 3 + h] + (f[i * 3 + h] - f[i * 3 - 3 + h]) * u : f[h]), z = q(2), s = i ? S[i - 1] + (S[i] - S[i - 1]) * u : 0; o.push(q(0), q(1), z + at(s) * Math.max(0, Math.min(1, (-z - 3) / 6))); } } return o;
}
export class Network {
  constructor(json) {
    this.routes = json.routes; this.stops = json.stops; this.patterns = json.patterns;
    for (const id in this.stops) { const s = this.stops[id]; s.id = id; if (DEEP[id] && !s.sunk) { s.z += DEEP[id]; s.sunk = true; } }
    this.edges = new Map(); this.next = { N: new Map(), S: new Map() };
    for (const k in json.edges) {
      const [rt, x, f0, one = 0] = json.edges[k], f = sink(k, f0); /* one: both directions lie here on one place, 1 on one track (middle express track, single track), 2 one above the other */
      const n = f.length / 3, d = new Float32Array(n);
      for (let i = 1; i < n; i++) d[i] = d[i - 1] + Math.hypot(f[i * 3] - f[i * 3 - 3], f[i * 3 + 1] - f[i * 3 - 2]);
      this.edges.set(k, { rt, x, f, d, one, len: d[n - 1] });
      const [a, b, dir] = k.split('>');
      if (!this.next[dir].has(a)) this.next[dir].set(a, []);
      this.next[dir].get(a).push(b);
    }
    this.byRoute = {};
    this.patterns.forEach(([r, d, h, s, n], i) => ((this.byRoute[r] ||= { N: [], S: [] })[d].push({ i, h, s, n })));
    for (const r in this.byRoute) for (const d of 'NS') this.byRoute[r][d].sort((a, b) => b.n - a.n);
    this.complexes = {};
    for (const id in this.stops) (this.complexes[this.stops[id].c] ||= []).push(id);
    this._hops = new Map();
  }
  route(id) { return this.routes[id] || this.routes[(id || '').replace(/X$/, '')] || { n: id || '?', l: '', c: '#6b7280', t: '#ffffff', o: 99 }; }
  // geometry from a to b in a direction; falls back to the shortest chain of known hops (reroutes), then a straight line
  hop(a, b, dir) {
    const k = `${a}>${b}>${dir}`;
    if (this.edges.has(k)) return [this.edges.get(k)];
    if (this._hops.has(k)) return this._hops.get(k);
    const dist = new Map([[a, 0]]), prev = new Map(), open = [a]; let res = null;
    while (open.length) {
      open.sort((x, y) => dist.get(x) - dist.get(y));
      const u = open.shift();
      if (u === b) { res = []; for (let v = b; v !== a; v = prev.get(v)) res.unshift(this.edges.get(`${prev.get(v)}>${v}>${dir}`)); break; }
      if (dist.get(u) > 30000) break;
      for (const v of this.next[dir].get(u) || []) {
        const w = dist.get(u) + this.edges.get(`${u}>${v}>${dir}`).len + 1;
        if (w < (dist.get(v) ?? Infinity)) { dist.set(v, w); prev.set(v, u); if (!open.includes(v)) open.push(v); }
      }
    }
    const A = this.stops[a], B = this.stops[b];
    if (A && B) {
      const len = Math.hypot(A.x - B.x, A.y - B.y);
      if (!res || res.reduce((s, e) => s + e.len, 0) > 3 * len + 2500)
        res = len < 6000 && !res ? [{ rt: Math.max(60, len / 9), x: 0, f: [A.x, A.y, A.z, B.x, B.y, B.z], d: new Float32Array([0, len]), len }] : res;
    }
    this._hops.set(k, res);
    return res;
  }
  // lateral distance from a point on the a>b track to the track of the other direction (null: none beside it, e.g. stacked)
  oppositeGap(a, b, dir, x, y, rx, ry, over = 0) {
    const o = dir === 'N' ? 'S' : 'N'; let best = null;
    for (const e of [this.edges.get(`${b}>${a}>${o}`) || (this.hop(b, a, o) || [])[0]]) {
      if (!e) continue; const f = e.f;
      for (let i = 0; i < f.length - 3; i += 3) {
        const px = f[i] - x, py = f[i + 1] - y, qx = f[i + 3] - x, qy = f[i + 4] - y, u = px * ry - py * rx, v = qx * ry - qy * rx; // signed distance along the track
        if (u * v > 0) continue; const w = u / (u - v || 1), l = (px + (qx - px) * w) * rx + (py + (qy - py) * w) * ry;
        if (l < over && l > -30 && (best === null || l > best)) best = l;
      }
    }
    return best === null ? null : -best;
  }
  // Cross-section of an underground station whose layout is known (platforms.json): track centres and platform edges in metres,
  // measured to the right from the middle, and where a local or an express train stands. null: not known.
  cross(id) {
    this._cs ||= new Map(); if (this._cs.has(id)) return this._cs.get(id); const p = this.layouts?.[id], s = this.stops[id], E = 1.62, W = 6, S = 4.6, G = 4.1; let c = null;
    if (p && s && s.z < -1.2 && p.t) {
      const lv = p.v ? 2 : 1, t = Math.max(1, Math.round(p.t / lv)), i = Math.min(2, p.i ? Math.max(1, Math.round(p.i / lv)) : 0), side = p.s && !(i === 2 && t >= 3), isl = (a, b) => ({ a, b, w: 0 }), even = (n) => Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * G);
      if (i === 1 && !side) { const q = W / 2 + E; c = t > 1 ? { tr: [-q, q], pl: [isl(-W / 2, W / 2)], loc: 1, exp: 1 } : null; }
      else if (i === 2) { const m = t >= 4 ? [-G / 2, G / 2] : t === 3 ? [0] : null, q = t >= 4 ? G / 2 + E : E; if (m) { const o = q + W + E, tr = [-o, ...m, o]; c = { tr, pl: [isl(-q - W, -q), isl(q, q + W)], loc: tr.length - 1, exp: tr.length - 2 }; } }
      else if (i === 1) { const q = W / 2 + E, tr = t >= 4 ? [-q - G, -q, q, q + G] : [-q, q], o = tr[tr.length - 1]; c = { tr, pl: [isl(-W / 2, W / 2), { a: o + E, b: o + E + S, w: 1 }, { a: -o - E - S, b: -o - E, w: -1 }], loc: tr.length - 1, exp: t >= 4 ? 2 : 1 }; }
      else if (side) { const tr = even(Math.min(5, t)), o = tr[tr.length - 1]; c = { tr, pl: [{ a: o + E, b: o + E + S, w: 1 }], loc: tr.length - 1, exp: tr.length - 1 }; if (!p.v && p.s > 1) c.pl.push({ a: -o - E - S, b: -o - E, w: -1 }); }
      if (c) { c.one = !!p.v; for (const k of ['loc', 'exp']) { const x = c.tr[c[k]]; c[k + 'Side'] = c.pl.some((q) => Math.abs(q.a - x - E) < 0.1) && !(k === 'loc' && c.pl.some((q) => q.w === 0 && Math.abs(q.b - x + E) < 0.1) && !side) ? 'R' : 'L'; } }
    }
    this._cs.set(id, c); return c;
  }
  // does this hop run past stations that other trains stop at?
  skips(a, b, dir) {
    this._sk ||= new Map(); const k = `${a}>${b}>${dir}`; if (this._sk.has(k)) return this._sk.get(k); const e = this.edges.get(k); let r = false;
    if (e) { const L = e.len * 1.12 + 60, go = (u, len, n) => { if (r || n > 9) return; for (const v of this.next[dir].get(u) || []) { const q = this.edges.get(`${u}>${v}>${dir}`); if (len + q.len > L) continue; if (v === b) { if (n > 0) r = true; } else go(v, len + q.len, n + 1); } }; go(a, 0, 0); }
    this._sk.set(k, r); return r;
  }
  // spacing of the two directions' lines at a stop, as drawn in the source data (they may lie on top of each other)
  gapAt(a, b, dir, end) {
    this._gp ||= new Map(); const k = `${a}>${b}>${dir}>${end}`; if (this._gp.has(k)) return this._gp.get(k); const e = this.edges.get(`${a}>${b}>${dir}`); let g = null;
    if (e) { const f = e.f; let i = end ? e.d.length - 1 : 1; if (end) while (i > 1 && e.d[i - 1] > e.len - 6) i--; else while (i < e.d.length - 1 && e.d[i] < 6) i++; const j = i * 3, dx = f[j] - f[j - 3], dy = f[j + 1] - f[j - 2], L = Math.hypot(dx, dy) || 1; g = this.oppositeGap(a, b, dir, (f[j] + f[j - 3]) / 2, (f[j + 1] + f[j - 2]) / 2, dy / L, -dx / L, 7); }
    this._gp.set(k, g); return g;
  }
  /** Tracks, platforms between them and platforms beside them of a station in the open: from platforms.json or from the list above. null: not known. */
  plan(id) { const p = this.layouts?.[id]; return p?.t ? [p.t, p.i || 0, p.s || 0] : OPEN[id] || null; }
  /** The stops before and after a station on the way of its local trains: [before, id, after]. On the Jamaica line the M goes north where the J goes south; there N and S are the two sides of the street, not two trains on one track. */
  way(id, dir) {
    this._wy ||= new Map(); const k = id + dir; if (this._wy.has(k)) return this._wy.get(k); const N = dir === 'S' ? this.way(id, 'N').head : null, L = [];
    const add = (a, b, on) => { const e = this.edges.get(`${a}>${b}>${dir}`), f = e.f, n = e.d.length; let i = 1; if (on) while (i < n - 1 && e.d[i] < 20) i++; else { i = n - 2; while (i > 0 && e.len - e.d[i] < 20) i--; } const p = on ? 0 : i * 3, q = on ? i * 3 : n * 3 - 3, x = f[q] - f[p], y = f[q + 1] - f[p + 1], l = Math.hypot(x, y) || 1; L.push({ on, id: on ? b : a, len: e.len, x: x / l, y: y / l }); };
    for (const b of this.next[dir].get(id) || []) add(id, b, true); for (const [a, l] of this.next[dir]) if (l.includes(id)) add(a, id, false); L.sort((a, b) => a.len - b.len);
    const dot = (a, b) => a.x * b.x + a.y * b.y, on = L.filter((q) => q.on), off = L.filter((q) => !q.on), pick = (l) => (N && l.find((q) => dot(q, N) < 0)) || l[0], nx = pick(on), pv = nx ? off.find((q) => dot(q, nx) > 0) || off.find((q) => q.id !== nx.id) : pick(off), r = [pv?.id, id, nx?.id].filter(Boolean);
    r.next = nx?.id; r.prev = pv?.id; r.head = nx || pv || null; this._wy.set(k, r); return r;
  }
  /** On which side of a station a train stops, 'N' or 'S': its own direction, but for the M between Marcy and Myrtle Avenues, which goes north where the J goes south, for the E at 7 Av and the G at Hoyt-Schermerhorn. next, prev: the stops after and before this one on its way. */
  platformOf(id, dir, next, prev) {
    const h = this.way(id, dir).head, e = next && this.edges.get(`${id}>${next}>${dir}`), b = !e && prev && this.edges.get(`${prev}>${id}>${dir}`), q = e || b; if (!h || !q || !this.next[dir].get(id)?.length || !this.next[dir === 'N' ? 'S' : 'N'].get(id)?.length) return dir; // at the end of a line all tracks leave the same way
    const f = q.f, n = q.d.length; let i = e ? 1 : n - 2; if (e) while (i < n - 1 && q.d[i] < 20) i++; else while (i > 0 && q.len - q.d[i] < 20) i--; const p = e ? 0 : i * 3, r = e ? i * 3 : n * 3 - 3, x = f[r] - f[p], y = f[r + 1] - f[p + 1];
    return (x * h.x + y * h.y) / (Math.hypot(x, y) || 1) < -0.7 ? (dir === 'N' ? 'S' : 'N') : dir;
  }
  // 'L' for an island platform between the two directions, 'R' otherwise
  platformSide(id, dir) {
    this._ps ||= new Map(); const k = id + dir; if (this._ps.has(k)) return this._ps.get(k); let side = 'R'; const plan = this.stops[id].st === 'u' ? null : this.plan(id), w = this.way(id, dir), nb = w.next, pv = nb ? null : w.prev, e = nb ? this.edges.get(`${id}>${nb}>${dir}`) : pv && this.edges.get(`${pv}>${id}>${dir}`);
    if (e) {
      const A = nb ? id : pv, B = nb || id, g = (d) => { let i = 1; while (i < e.d.length - 1 && e.d[i] < d) i++; const u = (d - e.d[i - 1]) / (e.d[i] - e.d[i - 1] || 1), f = e.f, j = i * 3, dx = f[j] - f[j - 3], dy = f[j + 1] - f[j - 2], L = Math.hypot(dx, dy) || 1; return this.oppositeGap(A, B, dir, f[j - 3] + dx * u, f[j - 2] + dy * u, dy / L, -dx / L); };
      const at = g(nb ? 6 : e.len - 6); if (plan?.[0] > 1 && !plan[1] !== !plan[2]) { side = plan[1] && (plan[0] < 4 || !at || at > 6.2) ? 'L' : 'R'; this._ps.set(k, side); return side; } /* the plan of the station, where it is known; between four tracks a train on an inner one has its platform on the right */
      const mid = [0.4, 0.5, 0.6].map((q) => g(e.len * q)).filter((v) => v != null).sort((a, b) => a - b)[1];
      if (at && at > 6.2 && at < 16 && (mid == null || mid < at - 1.8) && !(mid > 9)) side = 'L';
    }
    this._ps.set(k, side); return side;
  }
  // the stops a train most likely served before `up` (its remaining stops), nearest last
  before(route, dir, up, want = 3) {
    const list = (this.byRoute[route] || this.byRoute[route.replace(/X$/, '')])?.[dir] || [];
    let best = null, bs = -1;
    for (const p of list) {
      const i = p.s.indexOf(up[0]);
      if (i < 0) continue;
      let m = 0; while (m < up.length && p.s[i + m] === up[m]) m++;
      const score = m * 1000 + (i > 0 ? 500 : 0) + Math.min(400, p.n);
      if (score > bs) { bs = score; best = p.s.slice(Math.max(0, i - want), i); }
    }
    return best || [];
  }
  headsign(route, dir, last) { return this.stops[last]?.n || this.byRoute[route]?.[dir]?.[0]?.h || ''; }
}

// A polyline with stop marks, walked by distance.
// What the feed's track name means where a station has local and express tracks: 2 and 3 are the express tracks of the numbered lines, 3 and 4 of the lettered ones.
export function isFast(net, id, track) {
  if (!track || !/^[1-6A-Z]/.test(id)) return undefined; const c = net.cross(id), n = /^[A-Z]?\d?(\d)$/.exec(track)?.[1]; if (!c || !n || c.exp === c.loc || c.tr.length < 4) return undefined; return /^\d/.test(id) ? n === '2' || n === '3' : n === '3' || n === '4';
}
// half the length of a platform: ten 60 ft cars, ten 51 ft cars on the numbered lines, eight cars on the L
export const halfOf = (id) => (/^[1-79]/.test(id) ? 80 : id[0] === 'L' ? 76 : 93);
export class Path {
  // fast: for each stop true or false when the feed says that the train uses the express or the local track, otherwise undefined
  constructor(net, stops, dir, fast) {
    this.fast = fast || null;
    this.ids = [stops[0]]; this.at = [0]; const f = []; const d = []; const H = net.high ? [] : null; let base = 0; this.hopRt = []; // H: on the hills the heights over the sea (walk/levels/true.js)
    for (let i = 1; i < stops.length; i++) {
      const hops = net.hop(stops[i - 1], stops[i], dir);
      if (!hops || !hops.length) { this.broken = i; break; }
      let rt = 0;
      for (const e of hops) {
        const n = e.f.length / 3;
        for (let j = d.length ? 1 : 0; j < n; j++) { f.push(e.f[j * 3], e.f[j * 3 + 1], e.f[j * 3 + 2]); d.push(base + e.d[j]); H?.push(e.F ? e.F[j] : NaN); }
        base += e.len; rt += e.rt;
      }
      this.ids.push(stops[i]); this.at.push(base); this.hopRt.push(rt);
    }
    if (!d.length) { const s = net.stops[stops[0]]; f.push(s.x, s.y, s.z, s.x, s.y + 1, s.z); d.push(0, 1); H?.push(NaN, NaN); base = 1; }
    this.f = f; this.d = d; this.H = H; this.len = base; this._i = 0; this.net = net; this.dir = dir; const up = LIFT.on; LIFT.on = false; this.spread(); LIFT.on = up; // the way itself is kept as the map has it, point() lifts it
  }
  // In the source data the tracks of an underground station lie side by side whatever its platforms are like.
  // Move this train's track to where it really runs past the platform, easing in and out of each station.
  spread() {
    const { net, ids, at, dir } = this; this.cs = ids.map(() => null); if (!net.layouts) return; let any = false;
    ids.forEach((id, i) => { const c = net.cross(id); if (!c) return; const p = ids[i - 1], n = ids[i + 1], ex = this.fast?.[id] ?? ((n && net.skips(id, n, dir)) || (p && net.skips(p, id, dir))), own = ex ? c.exp : c.loc, g = (n && net.gapAt(id, n, dir, 0)) ?? (p && net.gapAt(p, id, dir, 1)) ?? 4; this.cs[i] = { c, own, side: c[ex ? 'expSide' : 'locSide'], g, sh: c.one ? 0 : c.tr[own] - g / 2, half: halfOf(id) }; any = true; });
    if (!any) return; const f = [], d = [], H = this.H && [], q = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], src = this.d.slice(); let k = 0;
    for (let s = 0; k < src.length; ) { d.push(s); while (k < src.length && src[k] <= s + 1e-6) k++; if (k >= src.length) break; const w = this.weight(s) !== 0 || this.weight(Math.min(s + 9, this.len)) !== 0; s = w ? Math.min(src[k], s + 9) : src[k]; }
    for (const s of d) { this.point(s, q); H?.push(this.sea(s)); const o = this.weight(s); if (o) { this.point(s - 6, a); this.point(s + 6, b); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; q[0] += ((b[1] - a[1]) / L) * o; q[1] -= ((b[0] - a[0]) / L) * o; } f.push(q[0], q[1], q[2]); }
    if (d.length > 1) { this.f = f; this.d = d; this.H = H; this._i = 0; }
  }
  // height over the sea at distance s, right after point(s); NaN where it is not known
  sea(s) { const { d, H, _i: i } = this; return H ? H[i] + (H[i + 1] - H[i]) * Math.max(0, Math.min(1, (s - d[i]) / (d[i + 1] - d[i] || 1))) : NaN; }
  near(s) { const { at } = this; let i = 0; while (i < at.length - 1 && s > (at[i] + at[i + 1]) / 2) i++; return i; }
  // how far into the station's own layout we are: 1 along the platform, 0 out in the tunnel
  blend(s, i = this.near(s)) { const c = this.cs[i]; if (!c) return 0; const { at } = this, o = s - at[i], j = o < 0 ? i - 1 : i + 1, T = Math.max(12, Math.min(130, j >= 0 && j < at.length ? Math.abs(at[j] - at[i]) / 2 - c.half - 4 : 130)), u = Math.max(0, Math.min(1, (Math.abs(o) - c.half) / T)); return 1 - u * u * (3 - 2 * u); }
  weight(s) { const i = this.near(s), c = this.cs[i]; return c && c.sh ? c.sh * this.blend(s, i) : 0; }
  side(i) { return this.cs[i]?.side || this.net.platformSide(this.ids[i], this.dir); }
  // position at distance s (extrapolates straight past either end)
  point(s, out) {
    const { d, f } = this; const n = d.length;
    let i = this._i;
    if (!(d[i] <= s && s <= d[i + 1])) {
      let lo = 0, hi = n - 2;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d[m] <= s) lo = m; else hi = m - 1; }
      i = this._i = lo;
    }
    const w = d[i + 1] - d[i] || 1, u = (s - d[i]) / w, a = i * 3;
    out[0] = f[a] + (f[a + 3] - f[a]) * u; out[1] = f[a + 1] + (f[a + 4] - f[a + 1]) * u;
    const uz = u < 0 ? 0 : u > 1 ? 1 : u;
    out[2] = f[a + 2] + (f[a + 5] - f[a + 2]) * uz; if (LIFT.on && !LIFT.at(out) && this.H) { const Z = this.sea(s); if (Z === Z) out[2] = Z - hills.land(out[0], out[1]); else if (out[2] > 1.2) out[2] = (f[a + 2] + hills.h(f[a], f[a + 1]) - hills.earth(f[a], f[a + 1])) * (1 - uz) + (f[a + 5] + hills.h(f[a + 3], f[a + 4]) - hills.earth(f[a + 3], f[a + 4])) * uz - hills.h(out[0], out[1]); } /* on the hills straight from point to point, whatever the ground does below */
    return out;
  }
}
