// The bridges of table.js in walk mode. Every bridge has two layers, its deck and what stands up from it, each as one light model from afar and in chunks of full detail that are built when one comes near and thrown away when one has left.
import * as THREE from 'three';
import { CROSSINGS, along, beside, place } from '../../../city/spans.js';
import { Bender, posts } from './parts.js';
import { pieces, stands, shine } from './model.js';
import { Strip, piece, rises, known } from '../steel.js';
import { bridgeUp, bridgeDown } from '../../levels/true.js';
import { hills } from '../../../height.js';
import { lamps } from '../lamps.js';
import { slice } from '../slice.js';
import { setCut } from '../../gfx/cut.js';
import { W } from '../../shade.js';

const { hypot, abs, max, min, round } = Math, q = [0, 0];
/** Far pieces gathered to stretches of about `len` metres: [t0, t1, first, end]. */
export function stretches(P, len) { const S = []; for (let i = 0; i < P.length; ) { let k = i, t1 = P[i][1]; while (k + 1 < P.length && P[k + 1][1] - P[i][0] <= len * 1.25) t1 = max(t1, P[++k][1]); S.push([P[i][0], t1, i, k + 1]); i = k + 1; } return S; }
/** Triangles people bump into: of solid pieces, and only those that stand upright. */
function walls(s, org) {
  const idx = s.solid[1], pos = bridgeDown(s.solid[0], (x, y, w) => { w[0] = x + org[0]; w[1] = y + org[1]; }), L = [], n = [0, 0, 0]; s.pieces.forEach((p, i) => { if (!p[3]) return; for (let k = s.cuts[i][2]; k < s.cuts[i][3]; k += 3) { const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3; if (min(pos[a + 2], pos[b + 2], pos[c + 2]) > 1.6) continue; const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; n[0] = uy * vz - uz * vy; n[1] = uz * vx - ux * vz; n[2] = ux * vy - uy * vx; if (abs(n[2]) > 0.5 * hypot(...n)) continue; L.push(idx[k], idx[k + 1], idx[k + 2]); } }); s.solid = null; return L.length ? slice(pos, L, [org[0], org[1], 0]) : null;
}
/** Ground on which the records of the city know a house that is really a part of the bridge, or that would stand through its road: rings in world metres. */
export function folds(b) {
  const at = (t, o) => { b.line.place(t, o, q); return [q[0], q[1]]; }, R = (b.clear || []).map(([t0, t1, o0, o1]) => [Float32Array.from([at(t0, o0), at(t1, o0), at(t1, o1), at(t0, o1)].flat())]);
  if (b.light) R.push([Float32Array.from(Array.from({ length: 12 }, (_, i) => at(b.light[0] + Math.cos((i * Math.PI) / 6) * 4.3, b.light[1] + Math.sin((i * Math.PI) / 6) * 4.3)).flat())]); return R;
}
/** One layer. far: pieces of the light model; near: [t0, t1, pieces] for every chunk; reach: how near one has to be. */
class Layer {
  constructor(b, name, far, near, reach, group, low) { Object.assign(this, { b, name, near, reach, group, low }); this.far = new Strip(far, { smith: new Bender({ near: false, low }, b), up: rises(b, place) }); this.view = null; this.made = near.map(() => null); this.on = [1, 0]; }
  put(geo, near) { const { b } = this, m = piece(geo, this.low, `bridge ${b.key} ${this.name} ${near ? 'near' : 'far'}`, !!b.high); m.position.set(b.org[0], b.org[1], 0); if (near) m.userData.cast = 0b1111; m.visible = false; this.group.add(m); return m; }
  distance(i, t, o) { const c = this.near[i]; return hypot(max(c[0] - t, 0, t - c[1]), o); }
  /** Builds for at most ms; true if it did something. */
  build(ms, t, o) {
    if (!this.view) { if (this.far.step(ms)) { this.far.solid = null; this.view = [this.put(this.far.geo), this.put(this.far.twin())]; } return true; }
    let best = -1, d = this.reach * 1.5; for (let i = 0; i < this.near.length; i++) if (!this.made[i]?.mesh) { const e = this.distance(i, t, o); if (e < d) { d = e; best = i; } } if (best < 0) return false; if (!known(this.b, place, this.near[best][0], this.near[best][1])) return false;
    const m = (this.made[best] ||= { strip: new Strip(this.near[best][2](), { smith: new Bender({ near: true, low: this.low }, this.b), up: rises(this.b, place) }) }); if (m.strip.step(ms)) { m.mesh = this.put(m.strip.geo, true); m.walls = walls(m.strip, this.b.org); m.strip = null; } return true;
  }
  /** Chooses what is seen. core: from far only this stretch of the bridge is drawn. */
  show(t, o, seen, core) {
    if (!this.view) return; const [a, b] = this.view, F = this.far, n = F.geo.index.count; if (!seen) { a.visible = b.visible = false; for (const m of this.made) if (m?.mesh) m.mesh.visible = false; this.on = [1, 0]; return; }
    let i0 = 1, i1 = 0; for (let i = 0; i < this.near.length; i++) { const was = i >= this.on[0] && i <= this.on[1], e = this.distance(i, t, o); if (e < this.reach * (was ? 1.08 : 1) && this.made[i]?.mesh) { if (i0 > i1) i0 = i; i1 = i; } } for (let i = i0; i <= i1; i++) if (!this.made[i]?.mesh) { i1 = i - 1; break; } this.on = [i0, i1];
    for (let i = 0; i < this.made.length; i++) if (this.made[i]?.mesh) this.made[i].mesh.visible = i >= i0 && i <= i1;
    const set = (m, s, e) => { m.geometry.setDrawRange(s, max(0, e - s)); m.visible = e > s; }; if (i0 > i1) { const [s, e] = core ? F.span(core[0], core[1]) : [0, n]; set(a, s, e); b.visible = false; } else { set(a, 0, F.cuts[this.near[i0][3]][2]); set(b, F.cuts[this.near[i1][4] - 1][3], n); }
  }
  /** Throws away what is far behind. */
  tidy(t, o) { for (let i = 0; i < this.made.length; i++) { const m = this.made[i]; if (m && this.distance(i, t, o) > this.reach * 1.5 + 420) { if (m.mesh) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); } this.made[i] = null; } } }
}
const HALO = { 3: 16000, 2: 5200, 1: 2400 };
export function createCrossings({ low = false } = {}) {
  const group = new THREE.Group(), WIN = low ? 80 : 150, TOWER = low ? 150 : 460, list = CROSSINGS.map((b) => ({ b, deck: null, up: null, lamp: null, d: 1e9 })); group.name = 'crossings'; let tick = 0, news = 0;
  function open(e) {
    const { b } = e, own = folds(b), far = pieces(b, false), S = stretches(far, 130), near = S.map(([a, z, i, k]) => [a, z, () => pieces(b, true).filter((p) => (p[0] + p[1]) / 2 > a && (p[0] + p[1]) / 2 <= z), i, k]); e.deck = new Layer(b, 'deck', far, near, WIN, group, low);
    const U = stands(b).sort((p, r) => p[0] - r[0]); if (U.length) e.up = new Layer(b, 'towers', U.map(([t, f]) => [t, t, f, true]), U.map(([t, f, more], i) => [t, t, () => (more || [f]).map((g) => [t, t, g, true]), i, i + 1]), TOWER, group, low);
    const L = shine(b); if (b.high) { const p = []; for (let i = 0; i < L.length; i += 8) p.push(L[i], L[i + 1], L[i + 2]); bridgeUp(p, b, place); for (let i = 0; i < L.length; i += 8) L[i + 2] = p[(i / 8) * 3 + 2]; } const l = lamps(L, `bridge ${b.key} lamps`, !!b.high); let r = 0; l.position.set(b.org[0], b.org[1], 0); const A = l.geometry.attributes.aL; for (let i = 0; i < A.count; i++) { b.line.place(A.getX(i), A.getY(i), q); A.setXY(i, q[0] - b.org[0], q[1] - b.org[1]); r = max(r, hypot(A.getX(i), A.getY(i))); } l.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r + 90); l.frustumCulled = true; group.add(l); e.lamp = l; if (own.length) setCut('bridge:' + b.key, own);
  }
  const api = {
    group, list, get news() { return news; },
    /** ms: how long it may build. Returns true if it built something. */
    update(x, y, ms) {
      const dark = W.uDark.value > 0.02; let busy = ms <= 0; tick++; const dist = (b) => hypot(max(b.box[0] - x, 0, x - b.box[2]), max(b.box[1] - y, 0, y - b.box[3])); if (tick % 20 === 1) { for (const e of list) e.d = dist(e.b); list.sort((a, c) => a.d - c.d); }
      for (const e of list) {
        const { b } = e, R = HALO[b.big] * (low ? 0.55 : 1), seen = e.d < R; if (!e.deck) { if (!seen || busy || (hills.on && !b.high)) continue; open(e); busy = true; }
        if (!seen) { e.deck.show(0, 0, false); e.up?.show(0, 0, false); e.lamp.visible = false; continue; } let t = 0, o = 1e6; if (e.d < 900) { along(b, x, y, q); t = q[0]; o = abs(q[1]); if (t < b.from) o = hypot(o, b.from - t); else if (t > b.to) o = hypot(o, t - b.to); }
        if (!busy) { const n = e.deck.view; if (e.deck.build(ms, t, o) || (e.up && e.up.build(ms, t, o))) busy = true; if (busy && n) news++; } if (tick % 60 === 0) { e.deck.tidy(t, o); e.up?.tidy(t, o); }
        const g = b.great, core = e.d > 1500 && g.length && !low ? [min(...g.map((s) => s[0]), ...b.wet.map((s) => s[0])), max(...g.map((s) => s[1]), ...b.wet.map((s) => s[1]))] : null; e.deck.show(t, o, true, core); e.up?.show(t, o, true); e.lamp.visible = dark; const cast = e.d < 1200; for (const m of [e.deck.view, e.up?.view]) if (m) for (const v of m) v.castShadow = cast;
      }
      return busy;
    },
    /** Walls near a place. */
    near(x, y, r, fn) { for (const { b, deck, up } of list) { if (!deck || !beside(b, x, y, r)) continue; for (const L of [deck, up]) if (L) for (const m of L.made) if (m?.walls) fn(m.walls); } },
    dispose() { for (const e of list) setCut('bridge:' + e.b.key, null); for (const m of [...group.children]) { m.removeFromParent(); m.geometry.dispose(); } },
  };
  return api;
}
/** For the tests and the workbench: layers of one bridge, built at once. */
export function model(key, near = true, low = false) { const b = CROSSINGS.find((c) => c.key === key), make = (P) => { const s = new Strip(P, { smith: new Bender({ near, low }, b) }); while (!s.step(1000)); return s; }, U = stands(b); return { b, deck: make(pieces(b, near)), up: U.length ? make(U.map(([t, f]) => [t, t, f, true])) : null, posts: posts(b) }; }
