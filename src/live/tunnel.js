// The way of a train, built around the viewer in stretches of forty metres from the real geometry of the line: tunnel and stations below ground (stretch.js), the line in the open (openway.js) and its platforms (elevated.js).
// This file finds the cross-section every 2.5 m: how many tracks lie side by side, where the platforms are.
import * as THREE from 'three';
import { createStations } from './station.js'; import { uni } from './under.js';
const HALF = 82; // half platform length, metres
const EDGE = 1.62, ISLE = 6, LANE = 4.1, PAD = 6.2, WAY = 2 * EDGE + ISLE; // from the middle of a track to the edge of a platform, width of an island, between two tracks, from a track to the back of a platform, between two tracks with an island
/** Cross-section of a station in the open with t tracks, i platforms between them and s beside them, in metres to the right of our own track, which comes first.
    gap: how far to the left the track of the other direction lies (0: not known), which puts the platforms where they really are; now: the same at this very place, where the tracks may already draw together. */
export function planOf([t, i, s], gap = 0, now = gap) {
  if (t > 5) { t = Math.round(t / 2); i = Math.ceil(i / 2); s = Math.ceil(s / 2); } // two levels, one above the other
  if (i > 1 && t < 3) i = 1; if (i === 1 && s && gap && gap < 6.2) i = 0; const tr = [0], pl = [], isle = (a, b) => pl.push(b - a > 1.6 ? { a, b, w: 0 } : { a: (a + b) / 2 - 0.8, b: (a + b) / 2 + 0.8, w: 0 }), right = (x) => pl.push({ a: x + EDGE, b: x + PAD, w: 1 }), left = (x) => pl.push({ a: x - PAD, b: x - EDGE, w: -1 });
  if (t < 2) { right(0); return { tr, pl }; }
  if (!i) { const w = now || gap || (t - 1) * LANE, n = Math.max(1, Math.min(t - 1, Math.round((gap || w) / 3.4))); for (let k = 1; k <= n; k++) tr.push((-w * k) / n); right(0); if (s > 1) left(-w); return { tr, pl }; }
  if (i === 1) { const w = gap > 6.2 ? now : WAY; tr.push(-w); isle(-w + EDGE, -EDGE); if (s) right(0); if (s > 1) left(-w); return { tr, pl }; }
  if (gap && gap < 12) { const w = now; tr.push(-w, WAY); isle(EDGE, EDGE + ISLE); isle(-w - EDGE - ISLE, -w - EDGE); if (t > 3) tr.push(-w - WAY); return { tr, pl }; } // our own track is an inner one: the platforms lie on its outer side
  const m = t - 2, w = now || 2 * WAY + (m - 1) * LANE, a = -w / 2 + ((m - 1) * LANE) / 2; for (let k = 0; k < m; k++) tr.push(a - k * LANE); tr.push(-w); isle(a + EDGE, -EDGE); isle(-w + EDGE, a - (m - 1) * LANE - EDGE); return { tr, pl };
}

export function createTunnel(net, env, looks = {}, routes = {}, plats = {}, arrivals = () => []) {
  const group = new THREE.Group(); group.visible = false; const stations = createStations(net, looks, plats, routes, arrivals); let shown = new Set();
  let key = '', O = [0, 0, 0]; const CH = 40, chunks = new Map(), memo = new Map();

  function build(path, dir, s0, s1) {
    const step = 2.5, F = [], a = [0, 0, 0], b = [0, 0, 0]; path.point((s0 + s1) / 2, a); O = [...a];
    const hopAt = (s) => { let i = 0; while (i < path.at.length - 2 && s > path.at[i + 1]) i++; return [path.ids[i], path.ids[i + 1] || path.ids[i]]; };
    const at = (s) => { path.point(s - 1.5, a); path.point(s + 1.5, b); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2; return { s, x: x - O[0], y: y - O[1], z: z - O[2], abs: z, o: O, rx: (b[1] - a[1]) / L, ry: -(b[0] - a[0]) / L }; };
    const stop = (s) => { for (let i = 0; i < path.at.length; i++) if (Math.abs(s - path.at[i]) < (path.cs[i]?.half || HALF)) return i; return -1; };
    // one stretch is built at a time; the frames around it are looked at too, so that neighbouring stretches agree
    const gapOf = (s) => { if (!memo.has(s)) { const f = at(s), h = hopAt(s); memo.set(s, h[0] === h[1] ? null : net.oppositeGap(h[0], h[1], dir, f.x + O[0], f.y + O[1], f.rx, f.ry)); } return memo.get(s); };
    // gapHere: how far apart the two directions are at a station in the open, 0 if they share a track there or cross; its plan tells what lies between and beside them
    const gapHere = (i) => { const k = `at${i}`; if (!memo.has(k)) { const v = []; for (let o = -80; o <= 80; o += 10) { const g = gapOf(path.at[i] + o); if (g >= 3 && g <= 24) v.push(g); } memo.set(k, v.length > 3 ? v.sort((x, y) => x - y)[v.length >> 1] : 0); } return memo.get(k); };
    const plan = (i) => { const k = `plan${i}`; if (!memo.has(k)) memo.set(k, net.plan(path.ids[i])); return memo.get(k); };
    for (let s = s0 - 110; s <= s1 + 110; s += step) { const f = at(s); f.g = gapOf(s); F.push(f); }
    // smooth the spacing to the other direction; 0 means no track beside us
    const raw = F.map((f) => (f.g == null ? (stop(f.s) >= 0 ? null : 0) : f.g < 3 || f.g > 24 ? 0 : f.g)); let last = raw.find((v) => v != null) ?? 0; for (let i = 0; i < raw.length; i++) raw[i] = last = raw[i] ?? last;
    F.forEach((f, i) => { let t = 0, n = 0, one = 0; for (let k = Math.max(0, i - 6); k <= Math.min(F.length - 1, i + 6); k++) { if (raw[k]) { t += raw[k]; n++; } else one++; } f.g = one > n ? 0 : t / n; f.n = f.g ? Math.max(1, Math.round(f.g / 4.4)) : 0; f.st = stop(f.s); f.isl = f.st >= 0 && f.g > 6 && net.platformSide(path.ids[f.st], dir) === 'L'; if (f.isl) f.n = 1; f.kind = f.abs < -1.2 ? 'u' : f.abs > 3 ? 'e' : 'g'; if (f.kind === 'u') return; const j = path.near(f.s); if (path.cs[j]) return; f.G = gapHere(j); if (plan(j)) f.plan = j; else if (!f.g && f.G) { f.g = f.G; f.n = Math.max(1, Math.round(f.G / 4.4)); f.isl = f.st >= 0 && f.G > 6 && path.side(j) === 'L'; } });
    F.splice(0, 44); F.length = Math.round((s1 - s0) / step) + 1;
    const group = new THREE.Group(), shown = new Set(), folk = []; group.position.set(...O); const crowd = (o) => { for (const p of o.meshes.folk) folk.push({ ...p, x: p.x + O[0], y: p.y + O[1], z: p.z + O[2] }); };
    // the stretches below ground
    const sec = (f) => {
      const i = path.near(f.s), q = path.cs[i], raw = f.g, st = f.st; let tr, pl = [], lo, hi; const w = q ? path.blend(f.s, i) : 0;
      if (q && w > 0) { const { c } = q, o = q.own, m = c.one ? -1 : c.tr.length - 1 - o, own = c.tr[o] - q.g / 2, H = c.one ? 0 : q.g / 2; const base = (j) => (c.one ? c.tr[j] : m === o ? (j - o) * 4.1 : j >= Math.min(o, m) && j <= Math.max(o, m) ? -H + ((j - m) * 2 * H) / (o - m) : j > o ? H + (j - o) * 4.1 : -H - (m - j) * 4.1);
        const at = c.tr.map((x, j) => base(j) + (x - base(j)) * w), me = at[o]; tr = [me]; if (m >= 0 && m !== o && me - at[m] > 2.6) tr.push(at[m]); at.forEach((x, j) => { if (j !== o && j !== m && tr.every((y) => Math.abs(x - y) > 2.95)) tr.push(x); }); tr = tr.map((x) => x - me); if (st === i) pl = c.pl.map((p) => ({ a: p.a - c.tr[o], b: p.b - c.tr[o], w: p.w })); }
      else if (f.plan != null) { const q = plan(f.plan), one = q[0] < 2, P = planOf(q, f.G, raw || f.G), o = f.s - path.at[f.plan], j = f.plan + (o < 0 ? -1 : 1), T = Math.max(12, Math.min(70, path.at[j] == null ? 70 : Math.abs(path.at[j] - path.at[f.plan]) / 2 - HALF - 4)), u = Math.max(0, Math.min(1, (Math.abs(o) - HALF) / T)), v = u * u * (3 - 2 * u), S = P.tr.slice().sort((a, b) => b - a), top = S[0], w = raw || (one ? 0 : (S.length - 1) * LANE), m = S.length - 1; /* away from the platforms the tracks lie evenly between the two directions */
        tr = P.tr.map((x) => { const k = S.indexOf(x), e = top > 0 ? x : m ? (-w * k) / m : 0; return x + (e - x) * v; }); if (st >= 0) pl = P.pl; }
      else { const n = raw ? Math.max(1, Math.round(raw / 4.4)) : 0; tr = [0]; for (let k = 1; k <= n; k++) tr.push((-raw * k) / n); if (st >= 0) { if (f.isl) { tr = [0, -raw]; pl = [{ a: -raw + 1.62, b: -1.62, w: 0 }]; } else { pl = [{ a: 1.62, b: 6.2, w: 1 }]; if (n) pl.push({ a: -raw - 6.2, b: -raw - 1.62, w: -1 }); } } }
      lo = Math.min(...tr) - 2.35; hi = Math.max(...tr) + 2.35; for (const p of pl) { if (p.w > 0) hi = p.b; if (p.w < 0) lo = p.a; } const d = Math.min(...path.at.map((x, k) => Math.abs(f.s - x) - (path.cs[k]?.half || HALF)));
      return Object.assign(f, { tr, pl, lo, hi, st, glow: Math.max(0, 1 - Math.max(0, d) / 22) });
    };
    if (F.some((f) => f.kind !== 'u')) { const o = stations.buildOpen(path, dir, F.map((f) => sec({ ...f, st: f.kind === 'u' ? -1 : f.st })), at); crowd(o); for (const m of o.meshes.meshes([0, 0, 0])) group.add(m); for (const id of o.used) shown.add(id); }
    for (let i = 0; i < F.length; ) { if (F[i].kind !== 'u') { i++; continue; } let j = i; while (j < F.length && F[j].kind === 'u') j++; const run = F.slice(i, Math.min(F.length, j + 1)).map(sec); if (run.length > 1) { const o = stations.build(path, dir, run, at); crowd(o); for (const m of o.meshes.meshes([0, 0, 0])) group.add(m); for (const id of o.used) shown.add(id); } i = j; }
    const secs = F.map((f) => { const q = f.kind === 'u' ? f : sec({ ...f }); return { at: f.kind === 'e' ? [f.x + O[0], f.y + O[1], f.rx, f.ry] : null, s: q.s, tr: q.tr, pl: q.pl, lo: q.lo, hi: q.hi, st: q.st, open: f.kind !== 'u' }; });
    return { group, shown, secs, folk };
  }
  /** What of an elevated line is built here, for the steel that carries it (walk/icons/elevated.js): has(x, y) tells whether a place lies on it. */
  let over = null; function cover() {
    const at = new Map(), G = 12; for (const c of chunks.values()) for (const f of c.secs) if (f.at) { const [x, y, rx, ry] = f.at; for (let l = f.lo - 1; ; l += 6) { const e = Math.min(l, f.hi + 1), k = `${Math.floor((x + rx * e) / G)},${Math.floor((y + ry * e) / G)}`, o = at.get(k) || at.set(k, []).get(k); if (!o.includes(f)) o.push(f); if (e >= f.hi + 1) break; } }
    const has = (x, y) => { const a = Math.floor(x / G), b = Math.floor(y / G); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const f of at.get(`${i},${j}`) || []) { const dx = x - f.at[0], dy = y - f.at[1], l = dx * f.at[2] + dy * f.at[3]; if (Math.abs(dy * f.at[2] - dx * f.at[3]) < 1.6 && l > f.lo - 0.9 && l < f.hi + 0.9) return true; } return false; };
    return { key: `${key}${[...chunks.keys()].sort((a, b) => a - b).join()}`, has };
  }
  let tick = 0; const drop = (c) => { const q = chunks.get(c); group.remove(q.group); for (const m of q.group.children) m.geometry.dispose(); chunks.delete(c); };
  return {
    group,
    // headlights and the live signs; eye and direction in scene metres
    light(eye, dir, head, now) { uni.uEyeW.value.copy(eye); uni.uDirW.value.copy(dir); uni.uHead.value = head; const t = performance.now(); if (t - tick > 1000) { tick = t; stations.tick(shown, now); } },
    // keep the tunnel around distance s of the path, longer in the viewing direction
    show(path, dir, s, back = 90, ahead = 330) {
      const day = 1 - env.night, g = env.golden; uni.uSun.value.copy(env.sunDir).normalize(); uni.uSunC.value.set(1.15, 1.08 - 0.22 * g, 0.98 - 0.45 * g).multiplyScalar(day); uni.uSky.value.set(0.66, 0.74 - 0.03 * g, 0.86 - 0.12 * g).multiplyScalar(0.06 + 0.94 * day); uni.uTubes.value = env.night;
      group.visible = true; const k = path.ids.join() + dir + path.cs.map((c) => c?.own ?? '').join(); if (k !== key) { key = k; over = null; for (const c of [...chunks.keys()]) drop(c); memo.clear(); }
      let from = s - back, to = s + ahead; path.at.forEach((q) => { if (Math.abs(from - q) >= HALF + 2 && Math.abs(to - q) >= HALF + 2) return; path.point(q, O); if (O[2] < 3) return; if (Math.abs(from - q) < HALF + 2) from = q - HALF - 2; if (Math.abs(to - q) < HALF + 2) to = q + HALF + 2; }); // no elevated station is cut in two
      const a = Math.floor(from / CH), b = Math.floor(to / CH), m = Math.floor(s / CH), want = []; for (const c of [...chunks.keys()]) if (c < a - 1 || c > b + 1) drop(c);
      for (let c = a; c <= b; c++) if (!chunks.has(c)) want.push(c); want.sort((x, y) => Math.abs(x - m) - Math.abs(y - m)); const first = !chunks.size; // a little per frame, so nothing stutters
      for (const c of want.slice(0, first ? 4 : 1)) { const q = build(path, dir, c * CH, (c + 1) * CH); chunks.set(c, q); group.add(q.group); } if (want.length) { shown = new Set(); for (const q of chunks.values()) for (const id of q.shown) shown.add(id); } if (want.length <= (first ? 4 : 1)) { if (want.length || !over) over = cover(); }
    },
    stations, get over() { return group.visible ? over : null; },
    /** Where people wait on the platforms that are built, stretch by stretch. */
    get folk() { return [...chunks.values()].map((c) => c.folk); },
    /** The cross-section at distance s of the path that is shown: tracks, platforms, walls, measured to the right of our own track. */
    section(s) { const c = chunks.get(Math.floor(s / CH)); if (!c) return null; const l = c.secs; return l[Math.max(0, Math.min(l.length - 1, Math.round((s - l[0].s) / 2.5)))]; },
    hide() { if (group.visible) { group.visible = false; } },
  };
}
