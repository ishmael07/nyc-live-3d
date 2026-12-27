// The ground around the player: loads chunks from the worker, draws them, and answers "how high is it here, what blocks me".
import { plan } from './signals.js';
import { rise } from './facts.js';
import * as THREE from 'three';
import { MAT } from './mat/index.js';
import { CS, chunkAt, chunkOrigin, tileAt } from './tile.js';
import { GN, H, KERB } from './build.js';
import { shade } from './shade.js';
import { LAYERS } from './surface.js';
import { VERTEX, HEAD, BODY, ROUGH, METAL, NORMAL, GLOSS } from './ground/glsl.js';
import { createFilm } from './ground/film.js';
import { cutVersion, lost, folded, setCut } from './gfx/cut.js';
import { lines } from '../live/structure.js';
import { createWork } from './work.js';
import { flight } from './ground/pits.js';
import { PACK } from './pack.js';
import { AREA } from './snowfield.js';
import { SEASON } from './ground/season.js';
import { HYD } from './ground/hydrant.js';
import { year } from '../year.js';
import { hills } from '../height.js';
import { basins } from './basins.js';

const n1 = GN + 1;
const LOOK = 6000; // ms: how far ahead of a driver the ground is asked for first
const VIEW = [52, 115]; // litter and hair cracks are drawn as far as this, metres
export function createStreets({ quality, base, pits = [], land = null }) {
  const low = quality === 'low', group = new THREE.Group(), chunks = new Map(), tiles = new Map(), pending = new Map(), on = { add: [], drop: [] }, told = []; let nextId = 1, painted = false, R = low ? 210 : 330, homeTiles = new Set();
  const workers = Array.from({ length: low ? 1 : 2 }, () => createWork(() => new Worker(new URL('./streets.worker.js', import.meta.url), { type: 'module' })));
  const painter = createWork(() => new Worker(new URL('./streets.worker.js', import.meta.url), { type: 'module' })); painter.postMessage({ base, low, surfaces: true }); painter.onmessage = ({ data: m }) => { surf.image.data.set(m.surfaces); surf.needsUpdate = true; painted = true; painter.terminate(); }; // the pictures of asphalt and stone take a second: made beside the first blocks, not before them
  workers.forEach((w) => { w.postMessage({ base, low, pits, hills: hills.on && hills.plain() }); w.onmessage = ({ data: m }) => { const p = pending.get(m.id); pending.delete(m.id); if (!p) return; if (m.past) { (p.fail || (() => {}))(); return; } if (m.error) { console.warn('walk', m.error); setTimeout(() => (p.fail || (() => {}))(), 1500); return; } if (m.chunk) ready.push(m.chunk); else p.done(m.graph); }; });
  const ready = [], TEX = low ? 256 : 512, surf = new THREE.DataArrayTexture(new Uint8Array(TEX * TEX * LAYERS * 4).fill(128), TEX, TEX, LAYERS); surf.wrapS = surf.wrapT = THREE.RepeatWrapping; surf.generateMipmaps = true; surf.minFilter = THREE.LinearMipmapLinearFilter; surf.magFilter = THREE.LinearFilter; surf.anisotropy = low ? 4 : 8; surf.needsUpdate = true;

  // ---------------------------------------------------------------- materials
  const dots = new Uint8Array(256 * 256 * 4); { let s = 7; for (let i = 0; i < dots.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; dots[i] = s >>> 24; } } const noi = new THREE.DataTexture(dots, 256, 256); noi.wrapS = noi.wrapT = THREE.RepeatWrapping; noi.magFilter = noi.minFilter = THREE.LinearFilter; noi.needsUpdate = true; // loose numbers; one look between four of them is the soft noise that used to cost four hashes
  const G = { uNoi: { value: noi }, uSurf: { value: surf }, uTurf: { value: new THREE.Vector4(0, 0, 0, 1) } /* where blades of grass stand: around x, y; on; how far */, uWinter: { value: 0 }, uFrost: { value: 0 }, ...PACK, ...HYD, ...AREA, ...SEASON, ...MAT };
  // Each block has materials of its own (the program is shared): three.js does not send new values between two things of the same material.
  const pool = [], own = () => ({ uMap: { value: null }, uSide: { value: null }, uOrg: { value: new THREE.Vector4() } }), makeGround = (mine) => { const ground = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }); ground.userData.hill = 'base hq.xy ((kind>2.5&&kind<3.5&&hq.z<-1.)?1.6:1e4) rise'; /* rise: what a retaining wall does to the ground at this corner (hillcut.js) */ /* the foot of a quay lies under the water, however high its wall stands on the hills */
  /*hill:base*/ ground.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, mine); const put = (k, a, b) => { s[k] = s[k].replace(a, b); }, V = 'vertexShader', P = 'fragmentShader';
    put(V, '#include <common>', `#include <common>\n${VERTEX.head}${hills.on ? '\nattribute float rise;' : ''}`); put(V, '#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX.body}`); put(V, '#include <project_vertex>', `#include <project_vertex>\n${VERTEX.tail}`);
    put(P, '#include <common>', `#include <common>\n${text.head}`); put(P, '#include <map_fragment>', text.body); put(P, '#include <roughnessmap_fragment>', ROUGH); put(P, '#include <metalnessmap_fragment>', METAL); put(P, '#include <normal_fragment_maps>', NORMAL); put(P, '#include <lights_physical_fragment>', GLOSS);
  };
  ground.customProgramCacheKey = () => (low ? 'ground low' : 'ground'); return shade(ground, { wet: 0 }); }, text = { head: HEAD(low), body: BODY(low) };
  const coat = () => { const c = pool.pop(); if (c) return c; const mine = own(); return { mine, ground: makeGround(mine) }; }, film = low ? null : createFilm(G);

  function build(c) {
    // one mesh for the ground with all that lies on it. Who only wants the bare ground (streaks.js, props.js) finds it in c.body: the same corners, drawn from another place in the list
    const m = c.mesh, g = new THREE.BufferGeometry(), bare = new THREE.BufferGeometry(), at = (k, a, n, unit = false) => { const v = new THREE.BufferAttribute(a, n, unit); g.setAttribute(k, v); if (k !== 'tag' && k !== 'ext') bare.setAttribute(k, v); };
    at('position', m.pos, 3); at('normal', m.nor, 4, true); at('kind', m.kind, 1); at('loc', m.loc, 2); at('tag', m.tag, 4); at('ext', m.ext, 4); if (m.rise) at('rise', m.rise, 1); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); bare.setIndex(g.index); c.cuts = m.cuts; bare.setDrawRange(m.cuts[3], m.cuts[4]); g.setDrawRange(0, m.cuts[0]); g.boundingSphere = bare.boundingSphere = new THREE.Sphere(new THREE.Vector3(CS / 2, CS / 2, 0), CS * 0.72);
    const tex = new THREE.DataTexture(c.tex, n1, n1, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; c.map = tex; const side = new THREE.DataTexture(c.side, n1, n1 * 3); side.magFilter = side.minFilter = THREE.LinearFilter; side.needsUpdate = true; c.sideMap = side;
    const look = (c.look = coat()); look.mine.uMap.value = tex; look.mine.uSide.value = side; look.mine.uOrg.value.set(((c.ox % 4096) + 4096) % 4096, ((c.oy % 4096) + 4096) % 4096, Math.cos(c.ang), Math.sin(c.ang));
    const o = (c.floor = new THREE.Mesh(g, look.ground)); o.position.set(c.ox, c.oy, 0); o.receiveShadow = true; o.renderOrder = 2; o.userData.still = true; group.add(o); c.body = { geometry: bare, position: o.position }; c.mesh = null;
    if (c.over && film) { c.film = film.mesh(c.over, o.position, g.boundingSphere); group.add(c.film); } c.over = null;
    c.posts = []; c.tops = []; // round things you walk around: [x, y, radius], and how high they are (4 m where nothing is said): the camera looks over the low ones
    for (const [k, st, r, top] of [['lamps', 4, 0.2, 9], ['hydrants', 4, 0.22, 0.95], ['bins', 4, 0.34, 1.2], ['mail', 4, 0.38, 1.5], ['signals', 6, 0.17, 4], ['kiosks', 4, 0.5, 3], ['boxes', 4, 0.4, 1.4], ['meters', 4, 0.16, 1.6], ['racks', 4, 0.3, 1.05], ['benches', 4, 0.5, 1.05], ['alarms', 4, 0.2, 2], ['stands', 4, 1.0, 2.8], ['shelters', 4, 0.35, 2.6]]) for (let i = 0; i < c.props[k].length; i += st) { c.posts.push(c.props[k][i], c.props[k][i + 1], r); c.tops.push(top); } for (const p of c.poles) if (p.on < 2 || p.on > 3) c.posts.push(p.x, p.y, 0.05); if (c.survey) for (let i = 0; i < c.wood.length; i += 4) c.posts.push(c.wood[i], c.wood[i + 1], 0.05 + c.wood[i + 3] * 0.0127); for (let i = 0; i < c.trees.length; i += 3) c.posts.push(c.trees[i], c.trees[i + 1], 0.05 + c.trees[i + 2] * 0.0127);
    for (let i = 0; i < (c.extra?.length || 0); i += 4) { c.tops[c.posts.length / 3] = c.extra[i + 3]; c.posts.push(c.extra[i], c.extra[i + 1], c.extra[i + 2]); } for (const q of basins(c.ox, c.oy, CS)) { c.tops[c.posts.length / 3] = q[3]; c.posts.push(q[0], q[1], q[2]); } // the walls of the fountains
    const F = api.levels?.posts(c.ox, c.oy, CS); c.piers = F; if (F) for (let i = 0; i < F.length; i += 3) c.posts.push(F[i], F[i + 1], F[i + 2]); // and the raised highways on these
    const P = lines.now?.columns; if (P) for (let i = 0; i < P.length; i += 2) if (P[i] >= c.ox && P[i] < c.ox + CS && P[i + 1] >= c.oy && P[i + 1] < c.oy + CS) c.posts.push(P[i], P[i + 1], 0.44); // the elevated lines stand on these
    chunks.set(`${c.i},${c.j}`, c); for (const f of on.add) told.push(f, c); // the others (props, signs, trees, parked cars) hear of it a few at a time: tell()
  }
  /** Hands new blocks to everybody who waits for them, for about `ms`; the rest waits for the next frame, so that no single frame carries a whole block. */
  function tell(ms) { const t0 = performance.now(); let n = 0; while (n < told.length && (!n || performance.now() - t0 < ms)) { told[n](told[n + 1]); n += 2; } if (n) told.splice(0, n); }
  function drop(k, c) { chunks.delete(k); if (!c.ox) return; for (let i = told.length - 2; i >= 0; i -= 2) if (told[i + 1] === c) told.splice(i, 2); for (const f of on.drop) f(c); for (const b of c.big || []) if (b[3]) setCut(b[3], null); group.remove(c.floor); c.floor.geometry.dispose(); c.body.geometry.dispose(); c.map.dispose(); c.sideMap.dispose(); pool.push(c.look); if (c.film) { group.remove(c.film); c.film.geometry.dispose(); } }
  const get = (x, y) => { const [i, j] = chunkAt(x, y), c = chunks.get(`${i},${j}`); return c?.ox ? c : null; };
  function kerb(x, y, g) { // metres from the kerb, positive on the sidewalk
    const c = get(x, y); if (!c) { if (g) g[0] = g[1] = 0; return 3; } const u = Math.max(0, Math.min(GN - 0.001, (x - c.ox) / H)), v = Math.max(0, Math.min(GN - 0.001, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, S = c.sdf, q = j * n1 + i, a = S[q] / 10, b = S[q + 1] / 10, d = S[q + n1] / 10, e = S[q + n1 + 1] / 10;
    if (g) { g[0] = ((b - a) * (1 - k) + (e - d) * k) / H; g[1] = ((d - a) * (1 - f) + (e - b) * f) / H; } return (a * (1 - f) + b * f) * (1 - k) + (d * (1 - f) + e * f) * k;
  }
  const blocked = (x, y) => { const c = get(x, y); if (!c) return false; const i = Math.min(GN - 1, Math.max(0, ((x - c.ox) / H) | 0)), j = Math.min(GN - 1, Math.max(0, ((y - c.oy) / H) | 0)); return c.solid[j * GN + i] > 0; };
  /** What is folded away of the old city takes its walls along: low things nobody knows, and houses whose new shape has walls of its own (`own(x, y)`: false where a famous building is not ready yet). */
  const gone = (x, y, small) => (small && lost(x, y)) || (folded(x, y) && api.own(x, y));
  let beat = 0, tidied = -1; function tidy() {
    if (tidied === cutVersion) return; tidied = cutVersion;
    for (const c of chunks.values()) for (const b of c.big || []) if (!b[3] && !folded(b[0], b[1])) { let n = 0; for (let k = 0; k < b[2].length; k += 2) if (folded(b[2][k], b[2][k + 1])) n++; if (n > b[2].length * 0.375) { const [x, y] = b; b[3] = `old:${x},${y}`; setCut(b[3], [[[x - 0.4, y - 0.4, x + 0.4, y - 0.4, x + 0.4, y + 0.4, x - 0.4, y + 0.4]]]); } } // one old block under several new houses, its middle in a yard between them: it goes too
    for (const c of chunks.values()) if (c.loose?.length) { const all = (c.allWalls ||= c.walls), L = c.loose, o = []; let at = 0; for (let k = 0; k < L.length; k += 5) if (gone(L[k + 2], L[k + 3], L[k + 4])) { o.push(...all.subarray(at, L[k])); at = L[k + 1]; } c.walls = at ? Float32Array.from([...o, ...all.subarray(at)]) : all; c.high = c.tall - (all.length - c.walls.length); }
  }
  /** Pushes a circle out of walls and posts. p = [x, y] is changed in place; returns true when something was touched. */
  function collide(p, r, extra) {
    let hit = false; const [ci, cj] = chunkAt(p[0], p[1]);
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const c = chunks.get(`${ci + di},${cj + dj}`); if (!c?.ox || p[0] < c.ox - 1 || p[1] < c.oy - 1 || p[0] > c.ox + CS + 1 || p[1] > c.oy + CS + 1) continue; const L = c.walls;
        for (let k = 0; k < L.length; k += 4) {
          const ax = L[k], ay = L[k + 1], bx = L[k + 2], by = L[k + 3]; if (Math.min(ax, bx) - r > p[0] || Math.max(ax, bx) + r < p[0] || Math.min(ay, by) - r > p[1] || Math.max(ay, by) + r < p[1]) continue;
          const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), ex = p[0] - ax - dx * t, ey = p[1] - ay - dy * t, d = Math.hypot(ex, ey); if (d >= r || d < 1e-6) continue; p[0] += (ex / d) * (r - d); p[1] += (ey / d) * (r - d); moved = hit = true;
        }
        const Q = c.posts; for (let k = 0; k < Q.length; k += 3) { const ex = p[0] - Q[k], ey = p[1] - Q[k + 1], R = Q[k + 2] + r, d2 = ex * ex + ey * ey; if (d2 < R * R && d2 > 1e-6) { if (r > 0.4 && c.free?.has(k)) continue; /* loose, and a car pushes it: phys/index.js */ const d = Math.sqrt(d2); p[0] += (ex / d) * (R - d); p[1] += (ey / d) * (R - d); moved = hit = true; } }
      }
      if (extra) for (const b of extra) { const c = Math.cos(b.h), s = Math.sin(b.h), dx = p[0] - b.x, dy = p[1] - b.y, u = dx * c + dy * s, v = -dx * s + dy * c, a = b.l / 2 + r, w = b.w / 2 + r; if (Math.abs(u) >= a || Math.abs(v) >= w) continue; let U = u, V = v; if (a - Math.abs(u) < w - Math.abs(v)) U = Math.sign(u) * a; else V = Math.sign(v || 1) * w; p[0] = b.x + U * c - V * s; p[1] = b.y + U * s + V * c; moved = hit = true; }
      if (!moved) break;
    }
    return hit;
  }
  /** Metres from the open water, positive on ground one can stand on: land, or the roadway of a bridge. */
  function dry(x, y, g) {
    const c = get(x, y); if (!c) return -9; if (!c.brim) return 9; const u = Math.max(0, Math.min(GN - 0.001, (x - c.ox) / H)), v = Math.max(0, Math.min(GN - 0.001, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, S = c.brim, q = j * n1 + i, a = S[q], b = S[q + 1], d = S[q + n1], e = S[q + n1 + 1]; if (!(a | b | d | e)) return 9;
    const land = (0.5 - ((a * (1 - f) + b * f) * (1 - k) + (d * (1 - f) + e * f) * k) / 255) * H, road = -kerb(x, y, g); if (road >= land) { if (g) { g[0] *= -1; g[1] *= -1; } return road; } if (g) { g[0] = ((a - b) * (1 - k) + (d - e) * k) / 255; g[1] = ((a - d) * (1 - f) + (b - e) * f) / 255; } return land;
  }
  const last = [1e9, 0], slope = [0, 0];
  /** Nobody walks onto open water, or onto ground that is not loaded yet: pushes a point back from the bank. Who stands out there already (just put down) can walk to the land. */
  function bank(p, r) {
    let d = dry(p[0], p[1], slope); if (d < r && d > -H / 2) for (let k = 0; k < 3 && d < r; k++) { const l = Math.hypot(slope[0], slope[1]); if (l < 1e-3) break; p[0] += (slope[0] / l) * (r - d); p[1] += (slope[1] / l) * (r - d); d = dry(p[0], p[1], slope); }
    if (d >= Math.min(r, 0.1)) { last[0] = p[0]; last[1] = p[1]; return false; } if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 1) return false; p[0] = last[0]; p[1] = last[1]; return true;
  }
  /** How far one can look along a straight line before the wall of a house stops it (0..1). Railings and shores do not. */
  function clear(ax, ay, bx, by) {
    let best = 1; const c0 = chunkAt(Math.min(ax, bx) - 1, Math.min(ay, by) - 1), c1 = chunkAt(Math.max(ax, bx) + 1, Math.max(ay, by) + 1), ux = bx - ax, uy = by - ay;
    for (let i = c0[0]; i <= c1[0]; i++) for (let j = c0[1]; j <= c1[1]; j++) { const c = chunks.get(`${i},${j}`); if (!c?.ox) continue; const L = c.walls, n = c.high ?? c.tall; for (let k = 0; k < n; k += 4) { const px = L[k] - ax, py = L[k + 1] - ay, vx = L[k + 2] - L[k], vy = L[k + 3] - L[k + 1], den = ux * vy - uy * vx; if (Math.abs(den) < 1e-9) continue; const f = (px * vy - py * vx) / den, h = (px * uy - py * ux) / den; if (f >= 0 && f < best && h >= -0.01 && h <= 1.01) best = f; } }
    return best;
  }
  /** The blocks that touch the square of r metres round a place; `null` for each that is not there yet. */
  function around(x, y, r, o = []) { o.length = 0; const [i0, j0] = chunkAt(x - r, y - r), [i1, j1] = chunkAt(x + r, y + r); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = chunks.get(`${i},${j}`); o.push(c?.ox ? c : null); } return o; }
  const ask = (msg, ok, i = 0) => new Promise((done, fail) => { const id = nextId++; pending.set(id, { done, fail, ...ok }); workers[i % workers.length].postMessage({ id, ...msg }); });
  const LATER = ['s', 'ways', 'box2', 'box', 'cyc', 'dead', 'leaves', 'hot', 'flank', 'seam', 'gone'], LATER2 = ['button', 'own', 'turns', 'cor']; // what others note on them later: all of one make, and the compiled code holds
  function wantTile(tx, ty) { const k = `${tx}/${ty}`; if (tiles.has(k)) return; tiles.set(k, null); ask({ graph: [tx, ty] }, {}, tx + ty).then((g) => { failed.delete(k); if (tiles.has(k)) { for (const n of g.nodes) if (n.plan) plan(n.x, n.y, ...n.plan); for (const e of g.edges) for (const q of LATER) if (!(q in e)) e[q] = undefined; for (const n of g.nodes) for (const q of LATER2) if (!(q in n)) n[q] = undefined; tiles.set(k, g); api.version++; api.levels?.fell?.(g.trees, tx, ty, () => api.version++); } }, () => { tiles.delete(k); const n = failed.get(k) || 0; failed.set(k, n + 1); setTimeout(() => { lx = 1e9; }, 1500 * 2 ** Math.min(n, 5)); }); } const failed = new Map(); // roads that did not come are asked for again, without anybody having to walk
  let lx = 1e9, ly = 0, vx = 0, vy = 0, ax = 1e9, ay = 0, at = 0; const detail = (c) => { if (!c.floor) return; const d = Math.hypot(Math.max(0, Math.abs(c.ox + CS / 2 - vx) - CS / 2), Math.max(0, Math.abs(c.oy + CS / 2 - vy) - CS / 2)); c.floor.geometry.drawRange.count = c.cuts[d < VIEW[0] ? 2 : d < VIEW[1] ? 1 : 0]; if (c.film) c.film.visible = d < 60; }; // how much of a block is drawn: sprayed marks, cracks and litter only near by
  const api = {
    group, chunks, tiles, rush: false /* the picture is still covered: whatever is there may be worked in at once */, flights: pits.map(flight).filter(Boolean) /* the stairs of the subway */, version: 0, on, levels: null /* highways above and below, once index.js has made them: levels/index.js */, own: () => true, coat: () => coat().ground /* the material of the ground, to be counted: test/uniforms.test.js */, retidy() { tidied = -1; }, kerb, blocked, collide, clear, dry, bank, around, H, get, G, get reach() { return R; },
    /** In the river? */
    wet(x, y) { const c = get(x, y); return !!c?.wet && c.wet[Math.min(GN - 1, Math.max(0, ((y - c.oy) / H) | 0)) * GN + Math.min(GN - 1, Math.max(0, ((x - c.ox) / H) | 0))] > 0; },
    /** The nearest place on dry land, as far as it is loaded. */
    shore(x, y) { for (let r = 3; r < 420; r += 3) for (let k = 0, n = Math.ceil(r * 1.2); k < n; k++) { const a = (k / n) * 6.2832, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; if (!get(u, v)?.ox || api.wet(u, v)) continue; const p = [u + Math.cos(a) * 2.5, v + Math.sin(a) * 2.5]; return api.wet(...p) || blocked(...p) ? [u, v] : p; } return null; },
    /** Grass underfoot? */
    lawn(x, y) { const c = get(x, y); if (!c) return false; const i = Math.min(GN, Math.max(0, Math.round((x - c.ox) / H))), j = Math.min(GN, Math.max(0, Math.round((y - c.oy) / H))), d = c.map.image.data, q = (j * n1 + i) * 4; return d[q + 2] > 0x3800 && d[q + 2] < 0x8000 && d[q + 1] < 0x8000 && d[q] < 0x8000; }, // half floats: over 0.5 green, off the path and the road
    /** The same with exact edges, for the blades: how far inside the lawn, metres (negative: outside). */
    turf(x, y) { const c = get(x, y); if (!c?.map || api.levels?.hole(x, y)) return -1; const d = c.map.image.data, u = Math.min(GN - 0.001, Math.max(0, (x - c.ox) / H)), v = Math.min(GN - 0.001, Math.max(0, (y - c.oy) / H)), i = u | 0, j = v | 0, f = u - i, k = v - j, q = (j * n1 + i) * 4, s = (o) => { const F = THREE.DataUtils.fromHalfFloat; return (F(d[q + o]) * (1 - f) + F(d[q + 4 + o]) * f) * (1 - k) + (F(d[q + n1 * 4 + o]) * (1 - f) + F(d[q + n1 * 4 + 4 + o]) * f) * k; }; const g = s(2); return g < 0.3 ? -1 : Math.min((g - 0.5) * H, s(1), s(0) - 0.35); },
    height: (x, y) => { const d = kerb(x, y); if (d > -0.4 && d < 1.7) { const R = get(x, y)?.ramps; if (R) for (let k = 0; k < R.length; k += 6) { const dx = x - R[k], dy = y - R[k + 1]; if (Math.abs(dx) > 2.6 || Math.abs(dy) > 2.6) continue; const c = Math.cos(R[k + 2]), s = Math.sin(R[k + 2]), u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c) - R[k + 3], dp = R[k + 4]; if (u < -0.35 || u > dp || v > R[k + 5]) continue; if (u < 0) return 0; return Math.max(0.012 + (KERB - 0.012) * u / dp, v > 0 ? KERB * v / R[k + 5] : 0); } } const up = d < 0.1 ? rise(get(x, y)?.bumps, x, y) : 0; return d > 0.1 ? KERB : Math.max(up, d < -0.1 ? 0 : KERB * (d + 0.1) * 5); }, // over the humps, down the ramps at the corners
    get painted() { return painted; }, get loading() { return pending.size + ready.length + told.length / 2; }, get near() { let n = 0; const [i, j] = chunkAt(lx, ly); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (chunks.get(`${i + a},${j + b}`)?.ox) n++; return n; },
    /** Is everything that stands within r metres there, with the old walls gone where new ones stand? */
    /** How many of the blocks within r metres are there, and how many there are: [n, all]. */
    ring(x, y, r) { let n = 0, all = 0; const [i0, j0] = chunkAt(x - r, y - r), [i1, j1] = chunkAt(x + r, y + r); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const [ox, oy] = chunkOrigin(i, j); if (Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)) > r) continue; all++; if (chunks.get(`${i},${j}`)?.ox) n++; } return [n, all]; },
    /** Blocks that stand but that not everybody has heard of yet. */
    get untold() { return told.length / 2; },
    known(x, y, r) { tidy(); return around(x, y, r).every(Boolean); },
    ask, setRadius(r) { R = r; lx = 1e9; },
    update(x, y) {
      if (told.length) tell(this.rush ? 60 : this.near < 9 ? 12 : 3); else if (ready.length) for (const t0 = performance.now(); ready.length;) { ready.sort((a, b) => (a.d ??= Math.hypot(a.ox + CS / 2 - x, a.oy + CS / 2 - y)) - (b.d ??= Math.hypot(b.ox + CS / 2 - x, b.oy + CS / 2 - y))); const c = ready.shift(), had = chunks.get(`${c.i},${c.j}`); if (had && !had.ox) { build(c); tidied = -1; } if ((this.near > 8 && !this.rush) || performance.now() - t0 > (this.rush ? 40 : 14)) break; } // one per frame, more while somebody waits for the ground; walking away and back asks twice, the second answer is not needed
      if (!(++beat % 20)) tidy();
      vx = x; vy = y; chunks.forEach(detail);
      if (land) { land.look(x, y); if (!land.ready(x, y)) return; } // the ground waits for its heights
      if (api.levels?.waiting) return; // what is cut out of the ground has to be known before the ground is made
      if (Math.hypot(x - lx, y - ly) < 18) return; const now = performance.now(), jump = Math.hypot(x - ax, y - ay), k0 = jump > 120 ? 0 : Math.min(LOOK / Math.max(1, now - at), 200 / Math.max(1, jump)); workers.forEach((w, i) => w.postMessage({ at: [x, y, x + (x - ax) * k0, y + (y - ay) * k0], reach: R, mine: [i, workers.length] })); lx = ax = x; ly = ay = y; at = now; // where he is, and where he will be in a few seconds: those blocks first
      const [ci, cj] = chunkAt(x, y), k = Math.ceil(R / CS), want = []; for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) { const [ox, oy] = chunkOrigin(i, j), d = Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)); if (d < R && !chunks.has(`${i},${j}`)) want.push([d, i, j]); }
      want.sort((a, b) => a[0] - b[0]); for (const [, i, j] of want) { const key = `${i},${j}`; chunks.set(key, { i, j }); const id = nextId++; pending.set(id, { fail: () => { if (!chunks.get(key)?.ox) chunks.delete(key); lx = 1e9; } }); const [tx, ty] = tileAt(...chunkOrigin(i, j).map((v) => v + 5)); workers[(tx + ty) % workers.length].postMessage({ id, i, j, year: year.plain(), open: api.levels?.around([...chunkOrigin(i, j), CS]) || null }); }
      for (const [key, c] of chunks) { const [ox, oy] = chunkOrigin(c.i, c.j); if (Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)) > R * 1.25 + 20) drop(key, c); }
      homeTiles = new Set(); for (const dx of [-260, 260]) for (const dy of [-260, 260]) { const [tx, ty] = tileAt(x + dx, y + dy); homeTiles.add(`${tx}/${ty}`); wantTile(tx, ty); } if (tiles.size > 9) for (const key of tiles.keys()) if (!homeTiles.has(key)) { tiles.delete(key); api.version++; }
    },
    /** Lets go of everything; the next update asks anew. */ forget() { for (const [k, c] of [...chunks]) drop(k, c); ready.length = told.length = 0; lx = 1e9; tidied = -1; },
    setSeason(bare) { G.uWinter.value = bare; },
    dispose() { for (const [k, c] of [...chunks]) drop(k, c); workers.forEach((w) => w.terminate()); painter.terminate(); surf.dispose(); noi.dispose(); film?.dispose(); for (const l of pool) l.ground.dispose(); },
  };
  return api;
}
