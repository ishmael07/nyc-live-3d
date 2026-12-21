// Static subway network: stations, track geometry between stops, stopping patterns.
export class Network {
  constructor(json) {
    this.routes = json.routes; this.stops = json.stops; this.patterns = json.patterns;
    for (const id in this.stops) this.stops[id].id = id;
    this.edges = new Map(); this.next = { N: new Map(), S: new Map() };
    for (const k in json.edges) {
      const [rt, x, f] = json.edges[k];
      const n = f.length / 3, d = new Float32Array(n);
      for (let i = 1; i < n; i++) d[i] = d[i - 1] + Math.hypot(f[i * 3] - f[i * 3 - 3], f[i * 3 + 1] - f[i * 3 - 2]);
      this.edges.set(k, { rt, x, f, d, len: d[n - 1] });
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
  oppositeGap(a, b, dir, x, y, rx, ry) {
    const o = dir === 'N' ? 'S' : 'N'; let best = null;
    for (const e of [this.edges.get(`${b}>${a}>${o}`) || (this.hop(b, a, o) || [])[0]]) {
      if (!e) continue; const f = e.f;
      for (let i = 0; i < f.length - 3; i += 3) {
        const px = f[i] - x, py = f[i + 1] - y, qx = f[i + 3] - x, qy = f[i + 4] - y, u = px * ry - py * rx, v = qx * ry - qy * rx; // signed distance along the track
        if (u * v > 0) continue; const w = u / (u - v || 1), l = (px + (qx - px) * w) * rx + (py + (qy - py) * w) * ry;
        if (l < 0 && l > -30 && (best === null || l > best)) best = l;
      }
    }
    return best === null ? null : -best;
  }
  // 'L' for an island platform between the two directions, 'R' otherwise
  platformSide(id, dir) {
    this._ps ||= new Map(); const k = id + dir; if (this._ps.has(k)) return this._ps.get(k); let side = 'R';
    const nb = this.next[dir].get(id)?.[0], pv = nb ? null : [...this.next[dir]].find(([, l]) => l.includes(id))?.[0], e = nb ? this.edges.get(`${id}>${nb}>${dir}`) : pv && this.edges.get(`${pv}>${id}>${dir}`);
    if (e) {
      const A = nb ? id : pv, B = nb || id, g = (d) => { let i = 1; while (i < e.d.length - 1 && e.d[i] < d) i++; const u = (d - e.d[i - 1]) / (e.d[i] - e.d[i - 1] || 1), f = e.f, j = i * 3, dx = f[j] - f[j - 3], dy = f[j + 1] - f[j - 2], L = Math.hypot(dx, dy) || 1; return this.oppositeGap(A, B, dir, f[j - 3] + dx * u, f[j - 2] + dy * u, dy / L, -dx / L); };
      const at = g(nb ? 6 : e.len - 6), mid = [0.4, 0.5, 0.6].map((q) => g(e.len * q)).filter((v) => v != null).sort((a, b) => a - b)[1];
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
export class Path {
  constructor(net, stops, dir) {
    this.ids = [stops[0]]; this.at = [0]; const f = []; const d = []; let base = 0; this.hopRt = [];
    for (let i = 1; i < stops.length; i++) {
      const hops = net.hop(stops[i - 1], stops[i], dir);
      if (!hops || !hops.length) { this.broken = i; break; }
      let rt = 0;
      for (const e of hops) {
        const n = e.f.length / 3;
        for (let j = d.length ? 1 : 0; j < n; j++) { f.push(e.f[j * 3], e.f[j * 3 + 1], e.f[j * 3 + 2]); d.push(base + e.d[j]); }
        base += e.len; rt += e.rt;
      }
      this.ids.push(stops[i]); this.at.push(base); this.hopRt.push(rt);
    }
    if (!d.length) { const s = net.stops[stops[0]]; f.push(s.x, s.y, s.z, s.x, s.y + 1, s.z); d.push(0, 1); base = 1; }
    this.f = f; this.d = d; this.len = base; this._i = 0;
  }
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
    out[2] = f[a + 2] + (f[a + 5] - f[a + 2]) * uz;
    return out;
  }
}
