// Live buses: GPS fixes every ~30 s, drawn as continuous motion along the route's real street geometry.
import { dataUrl } from '../city/source.js';
import { toLocal } from '../geo.js';
const D2R = Math.PI / 180;
export class Buses {
  constructor(json, base) { this.routes = json.routes; this.order = json.order; this.map = new Map(); this.list = []; /* the same buses in a row: to go through them in every picture without leaving garbage behind */ this.base = base; this.shapes = new Map(); }
  clear() { this.map.clear(); this.list.length = 0; }
  route(id) { return this.routes[id] || { n: id, l: '', d: '', c: '#1d59b3', t: '#ffffff' }; }
  file(id) { return `${this.base}data/bus/${id.replace('+', '_SBS')}.json`; }
  loadShape(id) {
    const had = this.shapes.get(id); if (had) { if (had.again && Date.now() > had.again) this.ask(id, had); return had; }
    const e = { list: null, bad: 0, again: 0 }; this.shapes.set(id, e); this.ask(id, e); return e;
  }
  /** Is this way of its route the same road on from where it is now? Not where it would have to turn round or be put somewhere else. */
  goesOn(b, s) { const h = this.along(s, b.x, b.y, 60, true); if (h == null) return false; const p = this.at(s, Math.max(0, h - 4), [0, 0]), q = this.at(s, h + 4, [0, 0]), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return ((q[0] - p[0]) * Math.cos(b.h) + (q[1] - p[1]) * Math.sin(b.h)) / l > 0.3; }
  /** The way of a route. One that did not come is asked for again after 20 s, then twice as long each time, to five minutes. */
  ask(id, e) {
    e.again = 0; e.ready = fetch(dataUrl(this.file(id))).then((r) => { if (r.ok) return r.json(); if (r.status === 404) return []; throw new Error(`HTTP ${r.status}`); }).then((v) => {
      e.list = v.map((q) => {
        const f = [], ll = []; let X = 0, Y = 0;
        for (let i = 0; i < q.p.length; i += 2) { X += q.p[i]; Y += q.p[i + 1]; const c = [X / 1e5, Y / 1e5]; ll.push(c); f.push(...toLocal(...c)); }
        const d = [0]; for (let i = 2; i < f.length; i += 2) d.push(d[d.length - 1] + Math.hypot(f[i] - f[i - 2], f[i + 1] - f[i - 1]));
        const lane = new Float32Array(q.r?.length || 1).fill(3.2); if (q.r) { let v = 0; for (let i = 0; i < q.r.length; i++) lane[i] = (v += q.r[i]) / 10; } // baked by scripts/build_bus_lanes.py
        return { lane, d: q.d, h: q.h, s: q.s, f, len: d, ll, near: this.stopsOf?.(id) };
      }); return e.list;
    }).catch(() => { e.again = Date.now() + 2e4 * 2 ** Math.min(4, e.bad++); return e.list; });
  }
  apply(vehicles, ts, now = ts, held = null) {
    const seen = new Set();
    for (const v of vehicles) {
      const id = v.vehicleId || v.id; if (!v.lat || !id || (v.ts && ts - v.ts > 600)) continue;
      seen.add(id); const [x, y] = toLocal(v.lng, v.lat);
      let b = this.map.get(id);
      if (!b) this.map.set(id, /* all fields from the start: objects of one shape are quick to go through */ (b = { id, x, y, fx: x, fy: y, vx: 0, vy: 0, h: 0, hr: 0, ft: v.ts || ts, speed: 0, route: '', tripId: undefined, dir: undefined, nextStop: undefined, occ: undefined, fresh: true, lost: 0, astray: false /* no street under it: not to be drawn for somebody on foot */, crowd: false, cap: 99 /* what the street lets it drive (traffic.js). Only its speed was cut before, after the step: it set off anew in every picture, and at a hand's breadth a second it crept two metres into the car before it */, asked: false /* somebody on board has rung for the next stop */, mine: false /* the player sits in it: it stops where he rings, however late it is, and never jumps with him */, fh: undefined, init: false, sh: null, ss: null, sd: null, nx: null, vis: undefined, dwell: 0, bell: false, at0: '', most: 240, s0: null, d0: 0, rest: 0 /* since when it waits at its last stop to start anew */, glide: 0, eyed: 240 /* how many seconds it would wait while somebody looks; 0: nobody sees it (main.js) */, gx: x, gy: y /* where it will start */, born: 0, on: false, shown: false, ox: 0, oy: 0, lx: undefined, ly: undefined, ln: undefined, px: 0, py: 0, seen: false /* was on its street in the step before */, tk: 0, _p: null, _q: null, _r: null, _d: undefined, _m: undefined, _pt: 0, _pv: undefined, _gt: 0, _room: undefined, _g: undefined }));
      const t = v.ts || ts; const moved = Math.hypot(x - b.fx, y - b.fy);
      if (t > b.ft && moved > 4) { const dt = t - b.ft; b.speed = Math.min(15, moved / dt); b.vx = ((x - b.fx) / moved) * b.speed; b.vy = ((y - b.fy) / moved) * b.speed; }
      else if (t > b.ft) { b.speed = 0; b.vx = b.vy = 0; }
      if (b.mine && b.ss && b.sd != null && b.route !== v.trip?.routeId) { b.lost = 0; continue; } /* with the player in it it drives on, whatever it is called now */ if (b.route !== v.trip?.routeId) b.sh = null;
      b.fx = x; b.fy = y; b.ft = t; b.route = v.trip?.routeId || ''; b.tripId = v.trip?.tripId; b.dir = v.trip?.dirId; b.nextStop = v.stop; b.occ = v.occupancy; b.fresh = true; b.lost = 0;
      // MTA bearings are counter-clockwise from east
      if (v.bearing != null) b.fh = v.bearing * D2R;
      if (!b.init) { b.h = b.hr = b.fh || 0; b.init = true; }
    }
    for (const b of this.map.values()) if (!seen.has(b.id)) { b.lost ||= now; const t = now - b.lost; if (b === held ? t > 90 && (b.dwell > 1 || (b.vis ?? b.speed) < 0.1) : !b.shown || t > 240) this.map.delete(b.id); } // one that is missing from an answer and stands in somebody's view drives on by itself, all others go; whoever sits in it gets to a stop first
    this.list.length = 0; for (const b of this.map.values()) this.list.push(b);
  }
  snap(b, list) {
    let best = null, bd = 32 * 32;
    for (const s of list) { const own = s === b.ss ? 0.5 : 1; // stay on the same variant of the route when several fit
      const f = s.f;
      for (let i = 0; i < f.length - 2; i += 2) {
        const ax = f[i], ay = f[i + 1], dx = f[i + 2] - ax, dy = f[i + 3] - ay, L = dx * dx + dy * dy || 1;
        let u = ((b.fx - ax) * dx + (b.fy - ay) * dy) / L; u = u < 0 ? 0 : u > 1 ? 1 : u;
        let q = (b.fx - ax - dx * u) ** 2 + (b.fy - ay - dy * u) ** 2; q *= own; if (q >= bd) continue;
        let dh = 0; if (b.fh != null) dh = Math.cos(Math.atan2(dy, dx) - b.fh); if (b.fh != null && dh < 0.3) continue;
        bd = q; best = { s, at: s.len[i / 2] + u * Math.sqrt(L) };
      }
    }
    return best;
  }
  at(s, d, o) {
    const L = s.len; let lo = 0, hi = L.length - 2; d = d < 0 ? 0 : d > L[L.length - 1] ? L[L.length - 1] : d;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m] <= d) lo = m; else hi = m - 1; }
    const u = (d - L[lo]) / (L[lo + 1] - L[lo] || 1), i = lo * 2; o[0] = s.f[i] + (s.f[i + 2] - s.f[i]) * u; o[1] = s.f[i + 1] + (s.f[i + 3] - s.f[i + 1]) * u; return o;
  }
  // a point of the bus's own wheel track: corners are rounded, the lane is the real one, and it swings to the kerb around a stop
  wheel(b, s, d, o) {
    const p = this.at(s, d - 6, (this._a ||= [0, 0])), q = this.at(s, d + 6, (this._b ||= [0, 0])), m = this.at(s, d, (this._c ||= [0, 0])); let dx = q[0] - p[0], dy = q[1] - p[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const u = Math.max(0, Math.min(s.lane.length - 1.001, d / 25)), i = Math.floor(u); let r = s.lane.length > 1 ? s.lane[i] + (s.lane[i + 1] - s.lane[i]) * (u - i) : s.lane[0], k = 0;
    const st = this.stopsOn(s); if (b.nx > 0) k = 1 - (d - st[b.nx - 1]) / 26; if (b.nx < st.length) k = Math.max(k, 1 - (st[b.nx] - d) / 34); k = Math.max(0, Math.min(1, k * 1.25)); r += 2 * k * k * (3 - 2 * k);
    o[0] = (p[0] + q[0]) / 4 + m[0] / 2 + dy * r; o[1] = (p[1] + q[1]) / 4 + m[1] / 2 - dx * r; return o;
  }
  // how sharply the road bends just ahead (radians)
  bend(s, d) { const A = this.at(s, d - 2, (this._a ||= [0, 0])), B = this.at(s, d + 4, (this._b ||= [0, 0])), C = this.at(s, d + 12, (this._c ||= [0, 0])), D = this.at(s, d + 18, (this._d ||= [0, 0])); const a = Math.atan2(B[1] - A[1], B[0] - A[0]), b = Math.atan2(D[1] - C[1], D[0] - C[0]); return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); }
  // free road up to the next bus in front, in metres
  room(b, now) {
    if (now - (this._gt || 0) > 0.4 || now < this._gt) { this._gt = now; const g = (this._grid = new Map()); for (const o of this.map.values()) { if (!o.on) continue; const k = Math.floor(o.x / 75) * 4099 + Math.floor(o.y / 75); const l = g.get(k); l ? l.push(o) : g.set(k, [o]); } }
    let best = 99; this._back = 0; const c = Math.cos(b.h), s = Math.sin(b.h), I = Math.floor(b.x / 75), J = Math.floor(b.y / 75);
    for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) for (const o of this._grid.get(i * 4099 + j) || []) {
      if (o === b) continue; const dx = o.x - b.x, dy = o.y - b.y; let f = dx * c + dy * s, l = Math.abs(dy * c - dx * s), same = Math.cos(o.h - b.h) > 0.7; if (o.ss === b.ss && b.ss && Math.abs(o.sd - b.sd) < 75) { const g = o.sd - b.sd; f = g > 0 ? Math.min(g, Math.hypot(dx, dy)) : g; if (!o.rest) { l = 0; same = 1; } } /* on one line the way along it counts, not the straight one: in a bend the one in front stands beside where this one looks, and it was not seen */ if (l > 2.75 || !same) continue; if (f < 0 && f > -14 && o.born < b.born) this._back = Math.max(this._back, 14 + f); /* somebody was there before, and this one has turned up on his bonnet */ if (f < -0.5 || f > (same === 1 ? 75 : 45) || (f < 0.5 && o.id > b.id)) continue; if (f < best) { best = f; this._ahead = o.vis || 0; }
    }
    return best;
  }
  // where the stops of a route lie along one of its shapes, in metres; stopNo = their numbers in the list of all stops
  stopsOn(s) {
    if (s.st) return s.st; const o = []; for (const q of s.near || []) { const h = this.along(s, q[0], q[1], 22); if (h != null) o.push([h, q[2]]); } o.sort((a, b) => a[0] - b[0]); const l = o.filter((v, i) => !i || v[0] - o[i - 1][0] > 25); s.stopNo = l.map((v) => v[1]); return (s.st = l.map((v) => v[0]));
  }
  along(s, x, y, r, any) { let bd = r * r, at = null; const f = s.f; for (let i = 0; i < f.length - 2; i += 2) { const ax = f[i], ay = f[i + 1], dx = f[i + 2] - ax, dy = f[i + 3] - ay, L = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), ex = x - ax - dx * u, ey = y - ay - dy * u, q = ex * ex + ey * ey; if (q < bd && (any || dx * ey - dy * ex < 0)) { bd = q; at = s.len[i / 2] + u * Math.sqrt(L); } } return at; }
  step(b, now, dt, detailed) {
    const age = b.lost ? Math.max(0, now - b.ft) : Math.min(35, Math.max(0, now - b.ft)), pace = b.lost ? Math.max(5, b.speed) : b.speed; let tx, ty, th = null, thr = null;
    if (b.rest && b.mine && b.s0) { b.rest = 0; b.dwell = 9; b.ss = b.s0; b.sd = b.d0; b.nx = null; b.sh = { s: b.ss, at: b.sd + 60 }; } /* somebody has got in while it waited: it stays on its old way, and the wait begins anew when he is out */
    if (b.rest) { // the way back begins behind it or on the other side of the street: it stands with open doors until nobody looks, and starts anew there
      const e = detailed && b.route === b.at0 && this.loadShape(b.route), t = now - b.rest; if (b.fresh && e?.list?.length) { b.sh = this.snap(b, e.list) || b.sh; b.fresh = false; if (b.sh) { const q = this.at(b.sh.s, b.sh.at, (this._e ||= [0, 0])); b.gx = q[0]; b.gy = q[1]; } }
      if (detailed && t >= 0 && t < Math.min(b.eyed, b.most)) { b.vis = 0; b.dwell = 2; b.bell = b.asked = false; return; } b.rest = 0; b.dwell = 0; if (detailed && b.eyed) b.glide = now; else { b.sd = b.nx = b.lx = null; b.on = b.seen = b.shown = false; b.ox = b.oy = 0; }
    }
    if (detailed && b.route) {
      const e = this.loadShape(b.route);
      if (e.list?.length && (b.fresh || !b.sh)) { const s = this.snap(b, e.list); b.sh = s || (b.shown && b.ss && b.sd != null && e.list.includes(b.ss) ? { s: b.ss, at: b.sd + 60 } : null); /* reported beside its street, and somebody is looking: it follows its street on */ b.fresh = false; }
      if (b.sh) {
        let s = b.sh.s; if (b.mine && b.sd != null && b.ss && b.ss !== s && !this.goesOn(b, s)) { b.sh = { s: b.ss, at: b.sd + 60 }; s = b.ss; } const s0 = b.ss, d0 = b.sd, max = s.len[s.len.length - 1], d = Math.min(max, b.sh.at + pace * age * 0.9); let v = b.vis || 0;
        if (b.sd != null && b.ss !== s) { const h = this.along(s, b.x, b.y, 60, true); b.sd = h; b.nx = null; } // a different variant of the route: carry on from the same spot
        if (b.sd == null || (Math.abs(d - b.sd) > 700 && !b.mine)) { b.sd = d; b.nx = null; v = b.speed; b.born = now; }
        else if (b.dwell > 0) { b.dwell -= dt; b.bell = b.asked = false; v = 0; if (d - b.sd > 160 && !b.mine) b.dwell = 0; }
        else {
          // drive: hold the reported average speed, catch up or ease off, and pull in at the stops on the way unless running late
          const e = d - b.sd; let to = Math.max(0, Math.min(16, b.speed * 1.25 + e / 7)); if (b.speed < 0.5 && e < 12) to = Math.min(to, Math.max(0, e / 3)); if (b.mine) { to = Math.min(to, 11); if (b.asked) to = Math.max(to, 5.5); } /* nobody on board waits for a report */
          const st = this.stopsOn(s); if (b.nx == null || st[b.nx] < b.sd - 2) { let i = 0; while (i < st.length && st[i] < b.sd + 6) i++; b.nx = i; }
          const gap = st[b.nx] - b.sd; const on = b.asked && b.mine, end = b.mine && b.sd > max - 1.5; if (end) { b.dwell = 9; to = v = 0; } /* the last stop */ b.bell = b.asked || (gap < 130 && e < 110); if (gap < 90 && (e < 110 || on)) { to = Math.min(to, Math.sqrt(Math.max(0, 2 * 1.05 * (gap - 0.3)))); if (gap < 1 && v < 0.9) { b.dwell = on ? 18 /* he who rang has to get to the door */ : 7 + ((b.sd * 7) % 9); b.nx++; to = v = 0; } else if (gap > 0.3) to = Math.max(to, 0.6); }
          const bd = v > 2.5 || to > 3 ? this.bend(s, b.sd) : 0; if (bd > 0.35) to = Math.min(to, Math.max(3.4, 9.5 - bd * 5)); // slow for the corner
          const rm = this.room(b, now) - (b.ln || 13.5); if (rm < 62) to = Math.min(to, rm < 0.4 ? 0 : Math.sqrt(1.9 * rm) + this._ahead * Math.max(0, Math.min(0.5, (rm - 5) / 40))); // and behind another bus: at 12 m/s that takes 40 m
          to = Math.min(to, b.cap); v += Math.max(-1.9 * dt, Math.min(1.15 * dt, to - v));
          if (rm < 0 && (now - b.born < 1.6 || b.crowd)) { b.crowd = b.sd + rm - 1 < 0; /* at the first stop of the line there is no room behind: it is not to be seen before the one in front has made room */ b.sd = Math.max(0, b.sd + rm - 1); v = 0; b.shown = false; } else { b.crowd = false; if (rm > 1 && now - b.born < 1.6 && this._back > 0 && this._back < rm) { b.sd = Math.min(max, b.sd + this._back); b.shown = false; } } // two buses that turn up on the same spot: the one behind takes its place in the queue
        }
        b.vis = v; b.cap = 99; const sd0 = b.sd, go = v * dt; b.sd = Math.min(max, b.sd + go);
        b.ss = s; b.nx ??= this.stopsOn(s).filter((h) => h < b.sd + 6).length;
        const p = this.wheel(b, s, Math.min(max, b.sd + 3.1), (b._p ||= [0, 0])), q = this.wheel(b, s, Math.max(0, b.sd - 3.1), (b._q ||= [0, 0])); if (b.on && b.lx != null) { const m = Math.hypot((p[0] + q[0]) / 2 - b.lx, (p[1] + q[1]) / 2 - b.ly); if (m > go * 1.08 + 0.01 && m < 3 + 24 * dt) { b.sd = sd0 + (b.sd - sd0) * ((go * 1.03) / m); this.wheel(b, s, Math.min(max, b.sd + 3.1), p); this.wheel(b, s, Math.max(0, b.sd - 3.1), q); } } /* on the outside of a bend the way is longer than the line of the route */ const r = this.wheel(b, s, Math.max(0, b.sd - 11), (b._r ||= [0, 0]));
        th = Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5 ? Math.atan2(p[1] - q[1], p[0] - q[0]) : b.h; thr = Math.hypot(q[0] - r[0], q[1] - r[1]) > 0.5 ? Math.atan2(q[1] - r[1], q[0] - r[0]) : th; tx = (p[0] + q[0]) / 2; ty = (p[1] + q[1]) / 2;
        // whatever is left of a correction glides away instead of showing as a jump
        const px = b.lx == null ? tx : b.lx, py = b.lx == null ? ty : b.ly; if (!b.on || Math.hypot(tx - px, ty - py) > go * 1.3 + 0.12) { b.ox = b.x - tx; b.oy = b.y - ty; const far = Math.hypot(b.ox, b.oy), c = Math.cos(b.h), n = Math.sin(b.h); if (b.on && b.shown && far > 1.5 && (b.ox * c + b.oy * n > 1.2 || Math.cos(th - b.h) < 0) && !(now - b.glide < 60)) { b.rest = now; b.s0 = s0; b.d0 = d0; b.most = b.sd < 150 || max - b.sd < 150 || (s0 && s0.len[s0.len.length - 1] - d0 < 150) ? 240 : 12; /* only at the end of a route: elsewhere it would be in everybody's way */ b.at0 = b.route; b.gx = tx; b.gy = ty; b.ox = b.oy = 0; b.vis = 0; b.dwell = 2; return; } if (Math.hypot(b.ox, b.oy) > 140 || !b.shown) b.ox = b.oy = 0; }
        const q9 = Math.max(Math.exp(-dt / 2.2), 1 - (Math.max(3, 15 - v) * dt) / (Math.hypot(b.ox || 0, b.oy || 0) || 1)) /* with its own speed no faster than a bus */; b.ox = (b.ox || 0) * q9; b.oy = (b.oy || 0) * q9; b.lx = tx; b.ly = ty; b.on = b.shown = true; b.x = tx + b.ox; b.y = ty + b.oy;
      }
    }
    b.astray = th == null || b.crowd; if (th == null) {
      b.shown = false; b.on = false; b.vis = b.speed; b.dwell = 0; b.sd = null; tx = b.fx + b.vx * age * 0.7; ty = b.fy + b.vy * age * 0.7; const gone = Math.hypot(tx - b.x, ty - b.y), k = gone > (detailed ? 150 : 900) ? 1 : Math.min(1, dt / 4, detailed ? (14 * dt) / (gone || 1) : 1); // seen from the street no bus is faster than a bus
      b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; th = b.fh ?? (b.speed ? Math.atan2(b.vy, b.vx) : b.h);
    }
    const turn = (a, t, k) => a + Math.atan2(Math.sin(t - a), Math.cos(t - a)) * k;
    // where its way changes under it (another variant of the route, the loop at the end) it comes round as it rolls: six metres of way for each radian, never on the spot
    const h0 = b.h, r0 = b.hr ?? b.h, most = b.on && b.seen ? Math.max(0.12 * dt, Math.hypot(b.x - b.px, b.y - b.py) / 6) : 9, held = (a, t, k) => { const w = turn(a, t, k), d = w - a; return a + (d > most ? most : d < -most ? -most : d); }; b.px = b.x; b.py = b.y; b.seen = b.on;
    b.h = held(h0, th, Math.min(1, dt * (b.on ? 9 : 4))); b.hr = held(r0, thr ?? th, Math.min(1, dt * (b.on ? 8 : 3)));
  }
}
