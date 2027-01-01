// Builds the ground around the player piece by piece, away from the frame loop.
import { openTiles } from '../city/source.js';
import { tileToLocal, MERC_PER_M, OX, OY } from '../geo.js';
import { Z, SIZE, CH, CS, decodeTile, chunkTile, chunkOrigin, tileAt } from './tile.js';
import { onCells, overCells, groundAt, overAt, wideAt, squaresFor, overgrow } from './hillcut.js'; import { hills, CELLS } from '../height.js'; import { square } from './climb/earth.js';
import { waterCells } from './hillcut.js';
import { tileField, dress, chunkMesh, chunkTexture, sampler, solidMask, lanesOf, paveFronts, half, GN, TN, H } from './build.js';
import { readSurvey } from './survey.js';
import { surfaces } from './surface.js';
import { LEVELS, readBuildings } from './homes.js';
import { inner } from '../city/mesh.js';
import { plant } from './woods.js';
import { railing } from './rail.js';
import { works, porches } from './ground/pieces.js';
import { layOut, layOver } from './ground/lay.js';
import { litter } from './ground/litter.js';
import { clearTracks } from './ground/tracks.js';
import { readFacts, lay, between, pads } from './facts.js';
import { basins, edges, terraces } from './ground/terraces.js';
import { KERBS } from './ground/where.js';
import { GREAT, onGreat } from './city/great.js';
import { flight, pierce, holesOf, trenches, inTrench, sides, onFlight } from './ground/pits.js';
import { year } from '../year.js';

let base = '', low = false, hilly = false, pits = []; /* the stairs of the subway in the whole city */ const files = new Map(), tiles = new Map(), homes = new Map();
const file = (f) => { let t = files.get(f); if (!t) files.set(f, (t = openTiles(base + f))); return t; };
const keep = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };
const once = (m, k, n, fn) => { let v = m.get(k); if (v) { m.delete(k); m.set(k, v); return v; } v = fn(); m.set(k, v); v.catch(() => m.delete(k)); keep(m, n); return v; };

function buildingsOf(li, tx, ty) {
  return once(homes, `${li}/${tx}/${ty}`, 14, async () => {
    const L = LEVELS[li], d = await file(L.file).getZxy(L.z, tx, ty); if (!d) return { list: [], trees: new Float32Array(0) };
    return readBuildings(new Uint8Array(d.data), { ...tileToLocal(L.z, tx, ty), extent: L.extent });
  });
}
// every building that touches the square, from all three levels of detail
async function near(x0, y0, size) {
  const jobs = [], out = [], trees = []; const m = 30;
  LEVELS.forEach((L, li) => {
    const n = 2 ** L.z, X = (x) => Math.floor((OX + x * MERC_PER_M) * n), Y = (y) => Math.floor((OY - y * MERC_PER_M) * n);
    for (let a = X(x0 - m); a <= X(x0 + size + m); a++) for (let b = Y(y0 + size + m); b <= Y(y0 - m); b++) jobs.push(buildingsOf(li, a, b));
  });
  for (const j of await Promise.all(jobs)) { for (const h of j.list) if (h.x1 > x0 - 2 && h.x0 < x0 + size + 2 && h.y1 > y0 - 2 && h.y0 < y0 + size + 2) out.push(h); if (j.trees.length) trees.push(j.trees); }
  return { list: out, trees };
}
// trees: x, y, species, trunk in inches. listed = the city's list; grown = in parks it does not cover: the mapped ones and those planted by rule
function forest(t, F, mapped, solid) {
  const listed = [], grown = [], seen = new Set(), sv = F.sv; if (sv) for (const q of sv.trees) { listed.push(q.x + t.x0, q.y + t.y0, q.kind, q.dbh); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) seen.add(`${Math.round(q.x / 6) + a},${Math.round(q.y / 6) + b}`); }
  const at = sampler(F.road), grass = sampler(F.green), path = sampler(F.path), tar = sampler(F.tar), wet = sampler(F.wet), hard = sampler(F.plaza);
  for (const a of mapped) for (let k = 0; k < a.length; k += 3) { const x = a[k] - t.x0, y = a[k + 1] - t.y0; if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || seen.has(`${Math.round(x / 6)},${Math.round(y / 6)}`) || at(x, y) < 0.6 || (sv && grass(x, y) < 0.5)) continue; const h = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1; grown.push(a[k], a[k + 1], [1, 4, 15, 12, 14, 5, 24][Math.floor(h * 7)], 7 + ((h * 97) % 1) * 17); }
  const here = []; for (const l of [listed, grown]) for (let k = 0; k < l.length; k += 4) here.push(l[k] - t.x0, l[k + 1] - t.y0, 0, 0); const near = (x, y) => solid(x, y) || solid(x - 2.4, y) || solid(x + 2.4, y) || solid(x, y - 2.4) || solid(x, y + 2.4);
  const more = plant(t.land, here, (x, y) => grass(x, y) > 0.9 && at(x, y) > 2.2 && path(x, y) > 1 && tar(x, y) > 1.2 && wet(x, y) < 0.02 && hard(x, y) < 0.05 && !near(x, y), SIZE, t.x0, t.y0); for (let k = 0; k < more.length; k += 4) grown.push(more[k] + t.x0, more[k + 1] + t.y0, more[k + 2], more[k + 3]);
  return { listed, grown };
}
// The survey of the kerbs makes the street the real one. If it cannot be read, the block is asked for again; only after some tries it is drawn from the plain map, and not kept for long.
const tries = new Map(); async function survey(tx, ty) { const k = `${tx}/${ty}`; try { const d = await file('streets.pmtiles').getZxy(Z, tx, ty); tries.delete(k); return d; } catch (e) { const n = (tries.get(k) || 0) + 1; tries.set(k, n); if (n < 4) throw e; setTimeout(() => tiles.delete(k), 60000); return null; } }
// What the ground of a tile is made from, asked for the moment somebody wants a block of it: all of it travels at once, while other blocks are being made.
const goods = new Map(); function stock(tx, ty) {
  const k = `${tx}/${ty}`; let g = goods.get(k); if (g) return g; const o = tileToLocal(Z, tx, ty); g = { done: false, p: Promise.all([file('basemap.pmtiles').getZxy(Z, tx, ty), survey(tx, ty), file('facts.pmtiles').getZxy(Z, tx, ty).catch(() => null), near(o.x0, o.y0 - o.size, SIZE)]) };
  goods.set(k, g); const end = () => { g.done = true; work(); }; g.p.then(end, end); return g;
}
const field = (tx, ty) => once(tiles, `${tx}/${ty}`, 6, async () => {
  const [d, sd, fd, near2] = await stock(tx, ty).p.finally(() => goods.delete(`${tx}/${ty}`)), sv = sd ? readSurvey(new Uint8Array(sd.data)) : null, t0 = tileToLocal(Z, tx, ty), t = d ? decodeTile(d.data, tx, ty) : { tx, ty, x0: t0.x0, y0: t0.y0 - t0.size, roads: [], paths: [], land: [], water: [], labels: [] };
  if (fd) t.facts = readFacts(new Uint8Array(fd.data)); const F = tileField(t, sv); pads(t, F); terraces(t, F); basins(t, F); edges(F); const rails = clearTracks(t, F), houses = near2.list.filter((h) => h.base < 2.4 && h.top > 1.2);
  spanned(houses, F, t); const mask = solidMask(houses, t.x0, t.y0); for (const h of houses) if (h.spans) openWay(h, mask, F, t); const solid = (x, y) => { const i = Math.round(x / H), j = Math.round(y / H); return i >= 0 && j >= 0 && i < TN && j < TN && mask[j * TN + i] > 0; }; paveFronts(F, houses, t.x0, t.y0, solid);
  const stairs = pits.filter((f) => f.x > t.x0 - 9 && f.y > t.y0 - 9 && f.x < t.x0 + SIZE + 9 && f.y < t.y0 + SIZE + 9), great = GREAT.filter((f) => f[0] > t.x0 - 60 && f[1] > t.y0 - 60 && f[0] < t.x0 + SIZE + 60 && f[1] < t.y0 + SIZE + 60), dug = (x, y) => stairs.some((f) => onFlight(f, x + t.x0, y + t.y0, 0.55, 1.6)) || great.some((f) => onGreat(f, x + t.x0, y + t.y0, 0.8)), held = stairs.length || great.length ? (x, y) => solid(x, y) || dug(x, y) : solid, taken = rails ? (x, y) => held(x, y) || rails[Math.max(0, Math.min(TN - 1, Math.round(y / H))) * TN + Math.max(0, Math.min(TN - 1, Math.round(x / H)))] > 0 : held;
  const bins = dress(t, F, taken), wood = forest(t, F, near2.trees, taken), W = works(t, F, bins, { low, solid }), facts = lay(t, F, bins, W, taken, { low }); return { t, F, low: houses, stairs, ...wood, mask, solid, at: sampler(F.road), bins, works: W, facts };
});

/** A house on the map that a road runs through is a footbridge or a house over the street: there is no wall and nothing solid in the roadway, or cars crash into the air at full speed (the FDR below 79th Street). */
function spanned(houses, F, t) {
  for (const h of houses) { const x0 = h.x0 - t.x0, y0 = h.y0 - t.y0, x1 = h.x1 - t.x0, y1 = h.y1 - t.y0; h.spans = false; for (const e of F.net.edges) { const p = e.pts; for (let k = 0; k + 3 < p.length && !h.spans; k += 2) { const ax = p[k], ay = p[k + 1], bx = p[k + 2], by = p[k + 3]; if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue; for (const r of h.rings) for (let a = 0, n = r.length, b = n - 2; a < n; b = a, a += 2) { const ux = r[b] - t.x0, uy = r[b + 1] - t.y0, vx = r[a] - t.x0, vy = r[a + 1] - t.y0, D = (bx - ax) * (vy - uy) - (by - ay) * (vx - ux); if (!D) continue; const f = ((ux - ax) * (vy - uy) - (uy - ay) * (vx - ux)) / D, g = ((ux - ax) * (by - ay) - (uy - ay) * (bx - ax)) / D; if (f >= 0 && f <= 1 && g >= 0 && g <= 1) { h.spans = true; break; } } } if (h.spans) break; } }
}
const openWay = (h, mask, F, t) => { const i0 = Math.max(0, Math.floor((h.x0 - t.x0) / H)), i1 = Math.min(TN - 1, Math.ceil((h.x1 - t.x0) / H)), j0 = Math.max(0, Math.floor((h.y0 - t.y0) / H)), j1 = Math.min(TN - 1, Math.ceil((h.y1 - t.y0) / H)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (F.road[j * TN + i] < 0.2) mask[j * TN + i] = 0; };
/** In the lanes of a highway or of its ramps? Also where the ground shows none, because the survey has no roadway there. */
const onRamp = (E, x, y) => { for (const e of E) { if (e.bridge || (e.rank !== 6 && !(e.rank === 5 && e.link))) continue; const p = e.pts, w = e.w / 2 - 0.4; for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], t = ((x - p[k]) * dx + (y - p[k + 1]) * dy) / (dx * dx + dy * dy || 1); if (t < 0 || t > 1) continue; const a = x - p[k] - dx * t, b = y - p[k + 1] - dy * t; if (a * a + b * b < w * w) return true; } } return false; };
/** The pieces of a wall that do not stand in the roadway. */
function besideRoad(at, ax, ay, bx, by) { const l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(l / 0.8)), o = []; let from = -1; for (let i = 0; i <= n; i++) { const m = (i + 0.5) / n, out = i < n && at(ax + (bx - ax) * m, ay + (by - ay) * m) > 0.3; if (out && from < 0) from = i; else if (!out && from >= 0) { o.push(ax + ((bx - ax) * from) / n, ay + ((by - ay) * from) / n, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n); from = -1; } } return o; }

/** Up to 36 points spread over the inside of an outline. */
function spread(R) {
  const o = [], r = R[0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = x0 + ((i + 0.5) / 6) * (x1 - x0), y = y0 + ((j + 0.5) / 6) * (y1 - y0); let on = false; for (const q of R) for (let a = 0, n = q.length / 2, b = n - 1; a < n; b = a++) if (q[a * 2 + 1] > y !== q[b * 2 + 1] > y && x < ((q[b * 2] - q[a * 2]) * (y - q[a * 2 + 1])) / (q[b * 2 + 1] - q[a * 2 + 1]) + q[a * 2]) on = !on; if (on) o.push(x, y); }
  return o;
}
async function chunk(i, j, open = null) {
  const [tx, ty] = chunkTile(i, j), T = await field(tx, ty), cx = ((i % CH) + CH) % CH, cy = ((j % CH) + CH) % CH, [ox, oy] = chunkOrigin(i, j), b = T.bins.get(cy * CH + cx);
  let mesh = chunkMesh(T.F, cx, cy); const { tex, sdf, side, own } = chunkTexture(T.F, cx, cy), X = cx * CS, Y = cy * CS, shift = (a, st) => { const o = new Float32Array(a); for (let k = 0; k < o.length; k += st) { o[k] += T.t.x0; o[k + 1] += T.t.y0; } return o; };
  // walls to bump into, and the fronts that face a street
  const walls = [], fronts = [], loose = [], big = [], x1 = ox + CS, y1 = oy + CS; let tall = -1; // up to here house walls, after that edges of the water and railings, which one can look over
  for (const h of T.low) {
    if (h.x1 < ox - 1 || h.x0 > x1 + 1 || h.y1 < oy - 1 || h.y0 > y1 + 1) continue; let e = 0; const from = walls.length;
    for (const r of h.rings) for (let k = 0, n = r.length / 2; k < n; k++, e++) {
      if (h.hide[e] === 1) continue; const q = ((k + 1) % n) * 2, ax = r[k * 2], ay = r[k * 2 + 1], bx = r[q], by = r[q + 1]; if (Math.max(ax, bx) < ox - 1 || Math.min(ax, bx) > x1 + 1 || Math.max(ay, by) < oy - 1 || Math.min(ay, by) > y1 + 1) continue;
      if (h.spans) walls.push(...besideRoad((x, y) => T.at(x - T.t.x0, y - T.t.y0), ax, ay, bx, by)); else walls.push(ax, ay, bx, by); const l = Math.hypot(bx - ax, by - ay), mx = (ax + bx) / 2, my = (ay + by) / 2; if (l < 4.5 || mx < ox || my < oy || mx >= x1 || my >= y1 || h.hide[e] === 2 || h.top < 5) continue;
      const nx = (by - ay) / l, ny = -(bx - ax) / l, d = T.at(mx + nx - T.t.x0, my + ny - T.t.y0); if (d > 9 || T.solid(mx + nx * 2.2 - T.t.x0, my + ny * 2.2 - T.t.y0)) continue;
      fronts.push(ax, ay, bx, by, h.top, h.style, h.shop, d, h.col[0], h.col[1], h.col[2]);
    }
    if (walls.length > from) { const p = inner(h.rings); loose.push(from, walls.length, p[0], p[1], h.top < 9 ? 1 : 0); if (h.x1 - h.x0 > 18 && h.y1 - h.y0 > 18 && p[0] >= ox && p[0] < x1 && p[1] >= oy && p[1] < y1) big.push([p[0], p[1], spread(h.rings)]); } // the walls of a thing go when the thing itself is folded away
  }
  // the edge of the quay stops you too, and where people stroll it has a railing
  const lows = []; /* how high they are, one for each of the low walls */ let wet = null, brim = null, rails = null; if (mesh.water) {
    const S = mesh.shore, F = T.F, path = sampler(F.path), plaza = sampler(F.plaza), green = sampler(F.green), fine = (x, y) => path(x, y) < 2.6 || plaza(x, y) > 0.2 || green(x, y) > 0.4, R = railing(S, (x, y, nx, ny) => { for (const k of [1, 3, 6, 10]) if (fine(x + X + nx * k, y + Y + ny * k)) return true; return false; });
    tall = walls.length; for (let k = 0; k < S.length; k += 5) walls.push(S[k] + ox, S[k + 1] + oy, S[k + 2] + ox, S[k + 3] + oy); rails = new Float32Array(R); for (let k = 0; k < rails.length; k += 4) { rails[k] += ox; rails[k + 1] += oy; const c = Math.cos(rails[k + 2]) * rails[k + 3] / 2, d = Math.sin(rails[k + 2]) * rails[k + 3] / 2; walls.push(rails[k] - c, rails[k + 1] - d, rails[k] + c, rails[k + 1] + d); } for (let k = 0; k < S.length; k += 5) lows.push(0.1); for (let k = 0; k < R.length; k += 4) lows.push(1.2);
    brim = new Uint8Array((GN + 1) * (GN + 1)); for (let q = 0; q <= GN; q++) for (let p = 0; p <= GN; p++) brim[q * (GN + 1) + p] = Math.round(Math.min(1, F.wet[(cy * GN + q) * TN + cx * GN + p]) * 255); // how much of the water covers each point: tells how far the bank is
    wet = new Uint8Array(GN * GN); for (let q = 0; q < GN; q++) for (let p = 0; p < GN; p++) wet[q * GN + p] = F.wet[(cy * GN + q) * TN + cx * GN + p] > 0.5 ? 1 : 0;
  }
  const pond = hilly && mesh.pond ? waterCells(mesh.pond) : mesh.pond || null; delete mesh.pond; delete mesh.shore;
  // the railings round the stairs of the subway stop you as well, and nothing else stands there
  const stairs = T.stairs.filter((f) => f.x > ox - 7 && f.y > oy - 7 && f.x < x1 + 7 && f.y < y1 + 7), dig = open?.keep || [], taken = (x, y, room, tall) => dig.length > 0 && inTrench(dig, x, y, room, tall) /* where a highway runs, or so low above that the thing would stick into it */, clear = (L, n, room = 0.35, tall = 2.5) => { if (!stairs.length && !dig.length) return L; const o = []; for (let k = 0; k < L.length; k += n) if (!taken(L[k], L[k + 1], room, tall) && !stairs.some((f) => onFlight(f, L[k], L[k + 1], room, 1.3))) for (let q = 0; q < n; q++) o.push(L[k + q]); return o.length === L.length ? L : new L.constructor(o); };
  if (stairs.length) { if (tall < 0) tall = walls.length; for (const f of stairs) { const s = sides(f); walls.push(...s); for (let k = 0; k < s.length; k += 4) lows.push(k < 12 ? 1.4 : 2.3); } }
  let ang = 0, best = 0; for (const e of T.F.net.edges) for (let k = 0; k + 3 < e.pts.length; k += 2) { const ax = e.pts[k], ay = e.pts[k + 1], dx = e.pts[k + 2] - ax, dy = e.pts[k + 3] - ay, l = Math.hypot(dx, dy), d = Math.max(0, Math.hypot(ax + dx / 2 - X - CS / 2, ay + dy / 2 - Y - CS / 2) - l / 2), w = l / (30 + d); if (w > best) { best = w; ang = Math.atan2(dy, dx); } }
  const trees = [], G = T.grown; for (let k = 0; k < G.length; k += 4) if (G[k] >= ox && G[k] < x1 && G[k + 1] >= oy && G[k + 1] < y1) { if (!taken(G[k], G[k + 1], 1.2, 11) && !stairs.some((f) => onFlight(f, G[k], G[k + 1], 0.5, 1.3))) trees.push(G[k], G[k + 1], G[k + 3]); }
  const solid = new Uint8Array(GN * GN); for (let q = 0; q < GN; q++) for (let p = 0; p < GN; p++) solid[q * GN + p] = T.mask[(cy * GN + q) * TN + cx * GN + p] || (stairs.length && stairs.some((f) => onFlight(f, ox + (p + 0.5) * H, oy + (q + 0.5) * H, 0.45))) || taken(ox + (p + 0.5) * H, oy + (q + 0.5) * H, 0, 2) ? 1 : 0;
  const kinds = { cars: 4, lamps: 4, hydrants: 4, bins: 4, mail: 4, boxes: 4, kiosks: 4, meters: 4, racks: 4, bags: 4, signals: 6, stops: 4, manholes: 4, steam: 4, drains: 4, stands: 4, shelters: 4, benches: 4, alarms: 4 }, props = {}; for (const k in kinds) props[k] = clear(shift(b ? b[k] : [], kinds[k]), kinds[k], 0.35, k === 'lamps' || k === 'signals' ? 9.6 : 3);
  if (rails?.length) { // benches that look out over the water, every fifth panel
    const B = []; for (let k = 8; k < rails.length; k += 20) { const a = rails[k + 2], x = rails[k] - Math.sin(a) * 3.4, y = rails[k + 1] + Math.cos(a) * 3.4, u = x - T.t.x0, v = y - T.t.y0; if (T.at(u, v) < 2.5 || T.solid(u, v) || x < ox || y < oy || x >= x1 || y >= y1) continue; let ok = true; for (let q = 0; q < trees.length; q += 3) if (Math.hypot(trees[q] - x, trees[q + 1] - y) < 1.7) ok = false; if (ok) B.push(x, y, a - Math.PI / 2, 0); } props.benches = Float32Array.from([...props.benches, ...B]);
  }
  let sheds = new Float32Array(b ? b.sheds : []); for (let k = 0; k < sheds.length; k += 2) { sheds[k] += T.t.x0; sheds[k + 1] += T.t.y0; } sheds = sheds.filter((_, k) => { const i = k & ~3; return !GREAT.some((f) => onGreat(f, (sheds[i] + sheds[i + 2]) / 2, (sheds[i + 1] + sheds[i + 3]) / 2, 1)); }); const dryland = (L, n) => { const o = []; for (let k = 0; k < L.length; k += n) if (T.at(L[k] - T.t.x0, L[k + 1] - T.t.y0) > -0.35 && !onRamp(T.F.net.edges, L[k] - T.t.x0, L[k + 1] - T.t.y0)) for (let q = 0; q < n; q++) o.push(L[k + q]); return o.length === L.length ? L : new L.constructor(o); }; for (const k of ['lamps', 'hydrants', 'bins', 'mail', 'boxes', 'meters', 'racks', 'benches', 'alarms']) props[k] = dryland(props[k], 4); /* the city's lists have trees and hydrants that stand in the lanes of the roadway it has measured itself */ const wood = dryland(clear(shift(b ? b.trees : [], 4), 4, 1.2, 11), 4), poles = (b ? b.poles.map((q) => ({ ...q, x: q.x + T.t.x0, y: q.y + T.t.y0 })) : []).filter((q) => T.at(q.x - T.t.x0, q.y - T.t.y0) > -0.5 && !onRamp(T.F.net.edges, q.x - T.t.x0, q.y - T.t.y0) && !taken(q.x, q.y, 0.3, 4) && !stairs.some((f) => onFlight(f, q.x, q.y, 0.2, 1))), ramps = shift(mesh.ramps, 6); delete mesh.ramps;
  const cross = new Float32Array(b ? b.cross : []); for (let k = 0; k < cross.length; k += 6) { cross[k] += T.t.x0; cross[k + 1] += T.t.y0; cross[k + 2] += T.t.x0; cross[k + 3] += T.t.y0; }
  const signs = []; if (b) for (let k = 0; k < b.signs.length; k += 6) signs.push([b.signs[k] + T.t.x0, b.signs[k + 1] + T.t.y0, ...b.signs.slice(k + 2, k + 6)]);
  // the ground and all that lies on it, joined
  const E = T.F.net.edges, kerbOf = (x, y) => { const q = Math.min(GN, Math.max(0, Math.round(y / H))) * (GN + 1) + Math.min(GN, Math.max(0, Math.round(x / H))), k = E[own.e[q] - 1]?.look?.kerbs; return k ? k[own.o[q] > 0 ? 0 : 1] : KERBS.steel; }, L = porches(T.works.get(cy * CH + cx), T, fronts, { X, Y, low }); L.bits = litter(stairs.length ? { ...T, solid: (x, y) => T.solid(x, y) || stairs.some((f) => onFlight(f, x + T.t.x0, y + T.t.y0, 0.1)) } : T, fronts, b, { X, Y, low });
  mesh = layOut(mesh, L, X, Y, kerbOf, low ? 10 : 14); let over = layOver(L, X, Y); if (stairs.length || open?.cuts.length) { // the openings of the stairs, and of the roads that go down
    const holes = [...holesOf(stairs, ox, oy), ...trenches(open?.cuts || [], ox, oy)], [g, m, n, f] = mesh.cuts, o = pierce(mesh, [['pos', 3, 'mix'], ['nor', 4, 'mix'], ['kind', 1, 'keep'], ['loc', 2, 'mix'], ['tag', 4, 'keep'], ['ext', 4, 'keep']], holes, [f, g, m, n], (k) => mesh.kind[k] >= 128), e = o.ends; delete o.ends; mesh = { ...o, cuts: [e[1], e[2], e[3], e[0], e[1] - e[0]] };
    if (over) { over = pierce(over, [['pos', 3, 'mix'], ['loc', 2, 'mix'], ['tag', 4, 'keep']], holes); delete over.ends; if (!over.idx.length) over = null; }
  }
  if (hilly) { const [X0, Y0] = [Math.floor(i / CH), Math.floor(j / CH)]; await Promise.all(squaresFor(X0, Y0, cx, cy, CH).map(([a, c]) => hills.load(a, c))); const E = square(X0, Y0), q = CELLS / CH, W = wideAt(hills.square(X0, Y0), E, cx * q, cy * q); mesh = groundAt(onCells(mesh, W), E, cx * q, cy * q); if (over) over = overAt(overCells(over, W), E, cx * q, cy * q); overgrow(tex, GN + 1, H, ox, oy, hills.true, (k) => { const q = (cy * GN + Math.floor(k / (GN + 1))) * TN + cx * GN + (k % (GN + 1)); return T.F.path[q] < 1.4 || T.F.plaza[q] > 0.5 ? 0 : T.F.road[q]; }, half, (k) => { const x = (cx * GN + (k % (GN + 1))) * H, y = (cy * GN + Math.floor(k / (GN + 1))) * H; for (const r of [2, 4.4]) for (let a = 0; a < 6.2; a += 0.785) if (T.solid(x + Math.cos(a) * r, y + Math.sin(a) * r)) return true; return false; }); } // on the hills the ground is cut along the triangles of the heights
  const f = T.facts.get(cy * CH + cx), bumps = shift(f?.bumps || [], 6), facts = f?.rows || [], extra = shift(f?.posts || [], 4), decks = shift(f?.decks || [], 4); if (f) for (let k = 0; k < facts.length; k += 6) if (!f.done) { facts[k + 1] += T.t.x0; facts[k + 2] += T.t.y0; } if (f) f.done = true; if (f?.walls.length) { const [u, v] = [T.t.x0, T.t.y0]; if (tall < 0) tall = walls.length; for (let k = 0; k < f.walls.length; k += 4) walls.push(f.walls[k] + u, f.walls[k + 1] + v, f.walls[k + 2] + u, f.walls[k + 3] + v); } while (tall >= 0 && lows.length < (walls.length - tall) / 4) lows.push(9);
  const out = { bumps, facts, extra, decks, i, j, tile: `${tx}/${ty}`, ox, oy, mesh, over, tex, sdf, side, ramps, wood, poles, sheds, survey: !!T.F.sv, walls: new Float32Array(walls), tall: tall < 0 ? walls.length : tall, lows, loose, big, fronts: new Float32Array(fronts), trees: new Float32Array(trees), solid, wet, brim, rails, pond, props, cross, signs, ang };
  const tr = [...['pos', 'nor', 'kind', 'loc', 'tag', 'ext', 'idx'].map((k) => mesh[k].buffer), tex.buffer, sdf.buffer, side.buffer, ramps.buffer, wood.buffer, sheds.buffer, out.walls.buffer, out.fronts.buffer, out.trees.buffer, solid.buffer, cross.buffer, ...Object.values(props).map((p) => p.buffer)]; if (mesh.rise) tr.push(mesh.rise.buffer); if (over?.rise) tr.push(over.rise.buffer); if (over) tr.push(over.pos.buffer, over.loc.buffer, over.tag.buffer, over.idx.buffer);
  return [out, tr];
}
// junctions and lanes of a whole tile, for the traffic
async function graph(tx, ty) {
  const { t, F, listed, grown } = await field(tx, ty), nodes = F.net.nodes.map((n) => ({ x: n.x + t.x0, y: n.y + t.y0, signal: n.signal, cross: n.cross, axis: n.axis, plan: n.plan, button: n.button, own: n.x >= 0 && n.y >= 0 && n.x < SIZE && n.y < SIZE }));
  const edges = F.net.edges.map((e) => { const p = new Float32Array(e.pts.length); for (let k = 0; k < p.length; k += 2) { p[k] = e.pts[k] + t.x0; p[k + 1] = e.pts[k + 1] + t.y0; } const o = (n, end) => n.out.find((q) => q.e === e && q.end === end), L = lanesOf(e); return { a: e.a.id, b: e.b.id, inner: between(e), pts: p, len: e.len, w: e.w, rank: e.rank, one: e.one, name: e.name, bridge: e.bridge, lanes: L.lanes, bikes: L.bikes, stop: e.stop || [0, e.len], ga: o(e.a, 0).halt ?? o(e.a, 0).group, gb: o(e.b, 1).halt ?? o(e.b, 1).group }; });
  const trees = Float32Array.from([...listed, ...grown]), at = sampler(F.road); for (let k = 0; k < trees.length; k += 4) if (trees[k + 2] < 40 && at(trees[k] - t.x0, trees[k + 1] - t.y0) < 3.6) trees[k + 2] += 64; // 64: stands at the kerb, where the city prunes the crown (trees.js)
  return { trees, tile: `${tx}/${ty}`, nodes, edges, labels: t.labels.filter((l) => l.k === 'poi' && l.pts).map((l) => ({ n: l.name, r: l.r, x: l.pts[0] + t.x0, y: l.pts[1] + t.y0 })) };
}
self.onmessage = async ({ data: m }) => {
  if (m.base) { base = m.base; low = !!m.low; hilly = !!m.hills; if (hilly) hills.start(m.hills); pits = (m.pits || []).map(flight).filter(Boolean); if (m.surfaces) { const s = surfaces(low ? 256 : 512); self.postMessage({ surfaces: s }, [s.buffer]); } return; }
  if (m.at) { eye = m.at; reach = m.reach || 1e9; mine = m.mine || mine; work(); return; }
  const [tx, ty] = m.graph || chunkTile(m.i, m.j); line.push(Object.assign(m, { tx, ty })); if (!tiles.has(`${tx}/${ty}`)) stock(tx, ty); work();
};
// One block after the other, the nearest to the visitor first, and each is sent off before the next is begun: forty of them made in one breath arrive all at once, after everybody has waited for the last one.
const line = []; let busy = false, eye = null, reach = 1e9, mine = [0, 1], tried = '';
const away = (q, x, y) => { const S = q.graph ? SIZE : CS, o = q.graph ? tileToLocal(Z, q.tx, q.ty) : null, [ox, oy] = o ? [o.x0, o.y0 - o.size] : chunkOrigin(q.i, q.j); return Math.hypot(Math.max(0, Math.abs(ox + S / 2 - x) - S / 2), Math.max(0, Math.abs(oy + S / 2 - y) - S / 2)); };
/** Metres from the visitor or from the way he is about to go (eye: where he is, where he will be in a moment). The streets for the traffic come after the ground under his feet. */
const rank = (q) => { if (!eye) return 0; const [x, y, u, v] = eye; let b = 1e9; for (const k of [0, 0.34, 0.67, 1]) b = Math.min(b, away(q, x + (u - x) * k, y + (v - y) * k) + k * 40); b += q.graph ? (tiles.has(`${q.tx}/${q.ty}`) ? 30 : 120) : 0; const dx = u - x, dy = v - y, l = Math.hypot(dx, dy); if (l < 40 || q.i === undefined) return b;
  const [ox, oy] = chunkOrigin(q.i, q.j), f = ((ox + CS / 2 - x) * dx + (oy + CS / 2 - y) * dy) / l; return b + (f < -CS / 2 ? 90 : f > 0 && !tiles.has(`${q.tx}/${q.ty}`) ? -70 : 0); }; // who drives: what lies behind him can wait, and a tile he comes to is begun early, as it takes a second or two
/** For whoever drives: the tile he comes to next. It takes longest to prepare, so that is done while nothing near is missing. */
const next = () => { if (!eye) return null; const dx = eye[2] - eye[0], dy = eye[3] - eye[1], l = Math.hypot(dx, dy); if (l < 40) return null; const f = (reach + 300) / l, t = tileAt(eye[0] + dx * f, eye[1] + dy * f), k = t.join('/'); return (t[0] + t[1]) % mine[1] !== mine[0] || tiles.has(k) || k === tried ? null : t; };
async function work() {
  if (busy) return; busy = true;
  for (;;) {
    for (let k = line.length - 1; k >= 0; k--) if (line[k].graph === undefined && eye && away(line[k], eye[0], eye[1]) > reach * 1.25 + 21) self.postMessage({ id: line.splice(k, 1)[0].id, past: true }); // he has left: nobody will see this one
    let at = -1, b = 1e9; for (let k = 0; k < line.length; k++) { const q = line[k], r = rank(q); if (r < b && (tiles.has(`${q.tx}/${q.ty}`) || stock(q.tx, q.ty).done)) { b = r; at = k; } } if (at < 0 || b > 50) { const t = next(), far = t && stock(...t).done; if (!far && at < 0) break; if (far) { tried = t.join('/'); await field(...t).catch(() => 0); await new Promise((r) => setTimeout(r)); continue; } }
    const m = line.splice(at, 1)[0]; year.take(m.year); let there = false;
    try { await field(m.tx, m.ty); there = true; if (m.graph) self.postMessage({ id: m.id, graph: await graph(m.tx, m.ty) }); else { const [out, tr] = await chunk(m.i, m.j, m.open); self.postMessage({ id: m.id, chunk: out }, tr); } }
    catch (e) { const error = String(e?.stack || e); self.postMessage({ id: m.id, error }); if (!there) for (let k = line.length - 1; k >= 0; k--) if (line[k].tx === m.tx && line[k].ty === m.ty) self.postMessage({ id: line.splice(k, 1)[0].id, error }); } // the map did not answer for the whole tile
    await new Promise((r) => setTimeout(r)); // news of where he is now gets its turn
  }
  busy = false; for (const k of goods.keys()) if (goods.size > 6 && goods.get(k).done && !line.some((q) => `${q.tx}/${q.ty}` === k)) goods.delete(k);
}
