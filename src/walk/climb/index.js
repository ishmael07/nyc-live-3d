// Step streets and retaining walls near the player, only on the hills: takes their lines out of the squares of heights (src/height.js), builds them piece by piece, and lets everybody walk up.
import * as THREE from 'three';
import { hills, OFFSET, CELL, CELLS } from '../../height.js';
import { Bag } from '../levels/shape.js';
import { climbs, onto, heightAt } from './flights.js';
import { stairs as drawStairs, wall as drawWall, planWall, rocks, ledge, LEDGE, T as THICK } from './shape.js';
const { max, min, abs, hypot, floor } = Math, SIZE = CELL * CELLS, N = 32768, PIECE = SIZE / 6, SHEER = 1.1;
const STREET = /\b(St|Pl|Ave?|Avenue|Ter|Rd|Ln|Stwy|Way|Ct|Street|Place)$/i, OLD = /Park|Highbridge|Garvey|Path/i;

/** material(): the look of raised roads (levels/look.js), once it is there. */
export function createClimb({ low, material, lamps = null, open = () => 1 /* how much rock may show at a place, 0 on pavement; null as long as nobody knows */ }) {
  const group = new THREE.Group(), tiles = new Map(), cells = new Map(), NEAR = low ? 45 : 110, FAR = low ? 260 : 620; group.name = 'step streets and walls'; let more = false, last = [1e9, 0], list = [], beat = 0, job = null, near = [], nx = 1e9, ny = 0;
  const ground = (x, y) => hills.true(x, y), xy = (X, Y) => [X * SIZE - OFFSET[0], Y * SIZE - OFFSET[1]];
  /** What lies in one square, once the heights in it and round it are there; null before. */
  function tile(X, Y) {
    const k = `${X},${Y}`; let t = tiles.get(k); if (t) return t; const q = hills.tile(X, N - 1 - Y), [x0, y0] = xy(X, Y); if (!q || !hills.settled(x0 + SIZE / 2, y0 + SIZE / 2, SIZE / 2 + 60)) return null; const l = q.lines(), S = [], W = [];
    for (const s of l.stairs) { const p = Array.from(s.p); for (let i = 0; i < p.length; i += 3) { p[i] += x0; p[i + 1] += y0; } const w = STREET.test(s.name) ? max(5.2, s.w) : s.w; for (const D of climbs(p, w, ground)) { D.name = s.name; D.stone = OLD.test(s.name) || D.n > 60; S.push(D); } }
    for (const w of l.walls) { const p = Array.from(w.p); for (let i = 0; i < p.length; i += 4) { p[i] += x0; p[i + 1] += y0; } const L = planWall(p, ground).filter((q) => !S.some((D) => [0, 0.5, 1].some((f) => onto(D, q.ax + (q.bx - q.ax) * f, q.ay + (q.by - q.ay) * f, 0.6)))); if (L.length) W.push(L); }
    tiles.set(k, (t = { x: x0 + SIZE / 2, y: y0 + SIZE / 2, S, W })); const cell = (x, y) => { const i = floor(x / PIECE), j = floor(y / PIECE), c = `${i},${j}`; let o = cells.get(c); if (!o) cells.set(c, (o = { x: (i + 0.5) * PIECE, y: (j + 0.5) * PIECE, S: [], W: [], near: null, far: null, of: new Set() })); o.of.add(k); return o; };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) cell(x0 + (i + 0.5) * PIECE, y0 + (j + 0.5) * PIECE); // rock may come out anywhere
    for (const D of S) { const n = D.x.length >> 1; cell(D.x[n], D.y[n]).S.push(D); } for (const L of W) { let c = null, run = null; for (const q of L) { const o = cell((q.ax + q.bx) / 2, (q.ay + q.by) / 2); if (o !== c) { o.W.push((run = [])); c = o; } run.push(q); } } return t;
  }
  const steep = (x, y) => { const h = 3.4; return hypot(ground(x + h, y) - ground(x - h, y), ground(x, y + h) - ground(x, y - h)) / (2 * h); };
  /** Where rock may show: not under stairs, not at a wall that holds the slope already. */
  const free = (c) => (x, y) => { let w = 1; for (const t of c.of) { const T = tiles.get(t); if (!T) continue; for (const D of T.S) if (onto(D, x, y, 1.6)) return 0; for (const L of T.W) for (const q of L) { if (min(q.ax, q.bx) > x + 5 || max(q.ax, q.bx) < x - 5 || min(q.ay, q.by) > y + 5 || max(q.ay, q.by) < y - 5) continue; const ux = (q.bx - q.ax) / q.l, uy = (q.by - q.ay) / q.l, a = max(0, min(q.l, (x - q.ax) * ux + (y - q.ay) * uy)); w = min(w, max(0, min(1, (hypot(x - q.ax - ux * a, y - q.ay - uy * a) - 2) / 2.5))); } } return w && w * (open(x, y) ?? 1); }, lone = { of: [''] }, loose = free(lone);
  /** The street round a piece is known, so that no rock lies on a sidewalk; after a while it is built all the same. */
  const known = (c) => { const r = PIECE / 2; for (const [a, b] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) if (open(c.x + a, c.y + b) == null) return (c.wait = (c.wait || 0) + 1) > 12; return true; }, rise = [0, 0], loose1 = (x, y) => { lone.of[0] = `${floor((x + OFFSET[0]) / SIZE)},${floor((y + OFFSET[1]) / SIZE)}`; return loose(x, y); };
  /** The cells of the ground in a piece that are steeper than earth can lie, and their neighbours. */
  function ledges(c) { if (c.rock) return c.rock; const n = Math.round(PIECE / CELL), i0 = Math.round((c.x - PIECE / 2) / CELL), j0 = Math.round((c.y - PIECE / 2) / CELL), on = new Set(); for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) if (steep((i0 + i + 0.5) * CELL, (j0 + j + 0.5) * CELL) > LEDGE) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < n && y < n) on.add(x * 4096 + y); } const o = []; for (const k of on) o.push(i0 + ((k / 4096) | 0), j0 + (k % 4096)); return (c.rock = o); }
  const over = (x, y, r, fn) => { for (let i = floor((x - r + OFFSET[0]) / SIZE); i <= floor((x + r + OFFSET[0]) / SIZE); i++) for (let j = floor((y - r + OFFSET[1]) / SIZE); j <= floor((y + r + OFFSET[1]) / SIZE); j++) { const t = tile(i, j); if (t) fn(t); } };
  /** Stairs and pieces of wall close to a place, looked up anew every few metres. */
  function close(x, y) { if (abs(x - nx) + abs(y - ny) > 12) { nx = x; ny = y; near = []; near.W = []; over(x, y, 170, (t) => { for (const D of t.S) if (x > D.x0 - 25 && x < D.x1 + 25 && y > D.y0 - 25 && y < D.y1 + 25) near.push(D); for (const L of t.W) for (const q of L) if (min(q.ax, q.bx) < x + 25 && max(q.ax, q.bx) > x - 25 && min(q.ay, q.by) < y + 25 && max(q.ay, q.by) > y - 25) near.W.push(q); }); } return near; }
  /** One piece, bit by bit, so that no picture waits for it. */
  function* mesh(c, fine) {
    const M = new Bag(), light = (M.lights = []); for (const D of c.S) { drawStairs(M, D, ground, fine, low); yield 0; } for (const L of c.W) { drawWall(M, L, fine); yield 0; } if (!low || fine) { const L = ledges(c); yield 0; yield* rocks(M, L, CELL, ground, steep, free(c), fine); } if (!M.c) return null; const d = M.done(), g = new THREE.BufferGeometry(), P = d.pos; yield 0; for (let i = 0; i < P.length; i += 3) { if (i % 6000 === 5997) yield 0; P[i + 2] -= ground(P[i], P[i + 1]); P[i] -= c.x; P[i + 1] -= c.y; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(d.kind, 4)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); g.setAttribute('ext', new THREE.BufferAttribute(d.ext, 4)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material()); m.position.set(c.x, c.y, 0); m.updateMatrixWorld(true); m.matrixAutoUpdate = false; m.userData.still = true; m.castShadow = m.receiveShadow = true; m.userData.cast = fine ? 0b1111 : 0b1100; m.name = `slope ${c.x | 0} ${c.y | 0}`; m.visible = false; group.add(m); if (fine && light.length) lamps?.add(name(c), light); return m;
  }
  const name = (c) => `stairs ${c.x | 0} ${c.y | 0}`, wipe = (c, k) => { if (!c[k]) return; if (k === 'near') lamps?.drop?.(name(c)); c[k].removeFromParent(); c[k].geometry?.dispose(); c[k] = null; };
  const api = {
    group, close,
    /** Goes with the player: a millisecond of building in a frame at the most. */
    update(x, y) {
      if (!hills.on || !material()) return; beat++; if (more || hypot(x - last[0], y - last[1]) > 10 || beat % 60 === 0) { last = [x, y]; more = false; for (let i = floor((x - FAR + OFFSET[0]) / SIZE); i <= floor((x + FAR + OFFSET[0]) / SIZE) && !more; i++) for (let j = floor((y - FAR + OFFSET[1]) / SIZE); j <= floor((y + FAR + OFFSET[1]) / SIZE); j++) if (!tiles.has(`${i},${j}`) && tile(i, j)) { more = true; break; } /* one square in a frame */ list = []; for (const c of cells.values()) { c.d = hypot(max(0, abs(c.x - x) - PIECE / 2), max(0, abs(c.y - y) - PIECE / 2)); if (c.d > NEAR * 1.4) wipe(c, 'near'); if (c.d > FAR * 1.15) wipe(c, 'far'); if (c.d < NEAR * 1.15 && !c.near) list.push([c.d - 1e3, c, 'near']); if (c.d < FAR && !c.far) list.push([c.d, c, 'far']); } list.sort((a, b) => b[0] - a[0]);
        for (const [k, t] of tiles) if (hypot(t.x - x, t.y - y) > 2600) { tiles.delete(k); for (const [q, c] of cells) if (c.of.has(k)) { wipe(c, 'near'); wipe(c, 'far'); c.gone = true; cells.delete(q); for (const o of c.of) if (o !== k) tiles.delete(o); } } }
      const t0 = performance.now(); do { if (!job) { const n = list.pop(); if (!n) break; const [, c, k] = n; if (k === 'near' && !known(c)) continue; if (!c[k] && c.of.size) job = { c, k, run: mesh(c, k === 'near') }; } if (job) { const r = job.run.next(); if (r.done) { const { c, k } = job; job = null; if (c.gone) r.value?.geometry?.dispose(), r.value?.removeFromParent(); else c[k] = r.value || new THREE.Object3D(); } } } while (performance.now() - t0 < (low ? 0.6 : 1)); for (const c of cells.values()) { const n = !!c.near && c.d < NEAR; if (c.near) c.near.visible = n; if (c.far) c.far.visible = !n && c.d < FAR; }
    },
    /** Height over the ground on the stairs, or null. foot: the tread itself. */
    height(x, y, z = 1e9, foot = false) { for (const D of close(x, y)) { const q = onto(D, x, y, 0.04); if (!q) continue; const h = heightAt(D, q.s, foot) - ground(x, y) + 0.005; if (h < z + 1.3) return h; } const s = steep(x, y); if (s <= LEDGE * 0.8) return null; ledge(x, y, s, loose1(x, y), rise); return rise[0] > 0.02 && rise[0] < z + 1.3 ? rise[0] : null; },
    /** Walls and the cheeks of stairs hold whoever walks: p = [x, y] is moved. z: how high he stands over the ground. x0, y0: where he comes from; up a rock face steeper than 48 degrees nobody walks, he goes along it or back down. */
    collide(p, r, z, x0 = NaN, y0 = NaN) {
      let hit = false; const x = p[0], y = p[1], N2 = close(x, y), H = ground(x, y) + z; for (const D of N2) { const q = onto(D, p[0], p[1], 0.3 + r); if (!q) continue; const w = D.w / 2, h = heightAt(D, q.s), inn = abs(q.o) < w + 0.05 && H > h - 0.75, s = Math.sign(q.o) || 1; let o = q.o; if (inn) { if (abs(o) > w - r) o = s * (w - r); } else if (h + 0.9 > H + 0.45 && h > ground(p[0], p[1]) + 0.12) o = s * (w + 0.28 + r); if (o !== q.o) { p[0] -= q.uy * (o - q.o); p[1] += q.ux * (o - q.o); hit = true; } }
      for (const q of N2.W) { const ux = (q.bx - q.ax) / q.l, uy = (q.by - q.ay) / q.l, dx = p[0] - q.ax, dy = p[1] - q.ay, t = max(0, min(q.l, dx * ux + dy * uy)), top = q.za + ((q.zb - q.za) * t) / q.l; if (top < H + 0.35) continue; const ex = dx - ux * t, ey = dy - uy * t, d = hypot(ex, ey), R = r + THICK; if (d >= R || d < 1e-6) continue; p[0] += (ex / d) * (R - d); p[1] += (ey / d) * (R - d); hit = true; }
      const dx = p[0] - x0, dy = p[1] - y0; if (dx * dx + dy * dy < 0.64 && (dx || dy)) { const h = 1.2, gx = (ground(p[0] + h, p[1]) - ground(p[0] - h, p[1])) / (2 * h), gy = (ground(p[0], p[1] + h) - ground(p[0], p[1] - h)) / (2 * h), g = hypot(gx, gy), up = g > SHEER ? (dx * gx + dy * gy) / (g * g) : 0; if (up > 0 && !N2.some((D) => onto(D, p[0], p[1], 0.6)) && z < 2.2 && loose1(p[0], p[1]) > 0.5) { p[0] -= gx * up; p[1] -= gy * up; hit = true; } }
      return hit;
    },
    /** For the worker that makes the ground: no pavement and no things where stairs stand. [x, y, c, s, from, to, half width, ...] */
    around(x0, y0, size) { const o = []; if (!hills.on) return o; over(x0 + size / 2, y0 + size / 2, size / 2 + 60, (t) => { for (const D of t.S) { if (D.x1 < x0 - 4 || D.x0 > x0 + size + 4 || D.y1 < y0 - 4 || D.y0 > y0 + size + 4) continue; for (let k = 0; k + 1 < D.s.length; k++) { const l = D.s[k + 1] - D.s[k], ux = (D.x[k + 1] - D.x[k]) / (l || 1), uy = (D.y[k + 1] - D.y[k]) / (l || 1); if (l < 0.05) continue; o.push(D.x[k], D.y[k], ux, uy, k ? -0.15 : 0.35, k + 2 < D.s.length ? l + 0.15 : l - 0.35, D.w / 2 + 0.12); } } }); return o; },
    stats() { let t = 0, n = 0; for (const c of cells.values()) for (const k of ['near', 'far']) if (c[k]?.visible && c[k].geometry) { n++; t += c[k].geometry.index.count / 3; } return { triangles: t, draws: n, stairs: [...tiles.values()].reduce((a, q) => a + q.S.length, 0), walls: [...tiles.values()].reduce((a, q) => a + q.W.length, 0) }; },
    dispose() { for (const c of cells.values()) { wipe(c, 'near'); wipe(c, 'far'); } cells.clear(); tiles.clear(); group.removeFromParent(); },
  };
  return api;
}
