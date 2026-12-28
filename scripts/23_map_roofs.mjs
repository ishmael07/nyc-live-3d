// NYC map pipeline, step 23: what stands on the roofs and is missing in houses.pmtiles -> public/data/map/roofs.pmtiles (z15). Run it after 20_map_houses.mjs.
// The houses above 20 m are drawn for miles, and their file leaves out nearly everything on their roofs (lighter() in src/city/record.js); of a roof full of machines it keeps the fourteen largest things. From near one sees them all, and the walk mode has them: here they are, each at its measured place, and where nobody has measured a roof, those that the walk mode makes up, by its own dice (usual() in src/walk/city/roofs.js).
// Usage: node scripts/23_map_roofs.mjs [x0 y0 x1 y1]   env OUT = other folder for the file
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'; import { gzipSync } from 'node:zlib';
import { file, cornerOf, sizeOf, pieces, pmtiles, MAP } from './20_map_houses.mjs'; import { LEVELS, THING, FLAG, encode, decode, placer } from '../src/city/record.js'; import { readSolids, turner, inside } from '../src/walk/city/solids.js'; import { plan } from '../src/walk/city/walls.js'; import { usual, inward } from '../src/walk/city/roofs.js'; import { OWN } from '../src/walk/city/chunk.js'; import { lowered } from '../src/city/spans.js'; import { inner } from '../src/city/mesh.js';
const { max, min, abs, hypot, round } = Math, KIND = { hut: THING.hut, box: THING.box, tank: THING.tank, stack: THING.stack };
/** The least that is worth a place: the ground it covers and its height, metres. */
export const LEAST = { area: 2.4, tall: 0.7 };
/** What stands on the roof of a house on foot, in the frame of its record: [{ kind, x, y (metres of the tile), ang, w, d, z0, top }]. */
export function standing(b) {
  const S = b.solid, h = plan(b, 0, 0, 46), out = []; if (h.build) return out; if (!S) { for (const q of usual(h)) { const o = q.P(0, 0), e = q.P(1, 0); out.push({ kind: KIND[q.kind], x: o[0], y: o[1], ang: Math.atan2(e[1] - o[1], e[0] - o[0]), w: q.w * 2, d: q.d * 2, z0: q.z0, top: q.top, dice: true }); } return out; }
  const T = turner(b), under = (x, y, z) => { let l = h.H; S.tiers.forEach((t, k) => { const v = h.lev[k + 1]; if (v > l && v < z && t.polys.some((p) => inside(p[0].pts, x, y) && !p.slice(1).some((q) => inside(q.pts, x, y)))) l = v; }); return l; };
  for (const o of S.objects) { const tall = o.top - o.z0, a = o.w * o.d; if (!(tall > 0.3) || o.w < 0.3 || o.d < 0.3 || o.top > h.top + 16) continue; const p = T(o.x, o.y), s = o.kind === 2 ? inward(h, p, [0, 0], hypot(o.w, o.d) / 2) : [0, 0], kind = o.kind === 0 ? THING.tank : o.kind === 1 ? THING.hut : o.kind === 2 && a < 6.4 && h.H < 32 ? THING.stack : THING.box; out.push({ kind, x: p[0] + s[0], y: p[1] + s[1], ang: S.ang, w: o.w, d: o.d, z0: kind === THING.tank ? under(o.x, o.y, o.top - 2.4) : o.z0 - 0.2, top: o.top }); } return out; // as object() in src/walk/city/roofs.js
}
/** worth(o): is it large enough to be seen from the map? */
export const worth = (o) => o.top - o.z0 >= LEAST.tall && (o.kind === THING.stack ? o.w * o.d >= 0.25 : o.kind === THING.tank || o.w * o.d >= LEAST.area);
/** The houses of a tile with those of their things that the file of the houses does not have. d: the records, had: [[x, y], ...] of the things it has, metres from the corner of the tile. */
export function lacking(d, x, y, had) {
  const [X, Y] = cornerOf(15, x, y), G = new Map(), key = (a, b) => Math.floor(a / 4) * 4096 + Math.floor(b / 4), out = []; for (const p of had) { const k = key(...p); if (!G.has(k)) G.set(k, []); G.get(k).push(p); }
  const got = (p) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if ((G.get(key(p.x + i * 4, p.y + j * 4)) || []).some((q) => hypot(q[0] - p.x, q[1] - p.y) < 0.9)) return true; return false; };
  for (const b of readSolids(d, sizeOf(15)).list) {
    if (!b.rings.length || b.rings[0].length < 6 || b.flags & 0xc000 || OWN.has(b.bin) || !(b.H > 1.5)) continue; b.ox = b.oy = 0; lowered(b, X, Y); const all = standing(b).filter(worth); if (!all.length) continue; const L = all.filter((o) => !got(o)); if (!L.length) continue;
    const body = pieces(b, 0, 0)[0]; if (!body) continue; const own = inner(body.rings), c = Math.cos(L[0].ang), s = Math.sin(L[0].ang), top = L[0].dice ? L[0].z0 : min(...L.map((o) => o.z0)); out.push({ ...body, flags: FLAG.plain, shape: 0, base: 0, bays: 0, par: 0, top, ang: L[0].ang, rings: [[own[0], own[1]]], edges: [], crown: null, bend: null, wings: null, things: L.map((o) => ({ kind: o.kind, x: (o.x - own[0]) * c + (o.y - own[1]) * s, y: (o.y - own[1]) * c - (o.x - own[0]) * s, w: o.w, d: o.d, z0: o.z0, top: o.top })) });
  } return out;
}
/** Where the things stand that houses.pmtiles has in a z15 tile, whichever of its levels they are in. */
export async function there(H, x, y) {
  const [X, Y] = cornerOf(15, x, y), out = []; for (const l of [0, 1, 2]) { const z = LEVELS[l].z, tx = x >> (15 - z), ty = y >> (15 - z), d = await H.getZxy(z, tx, ty); if (!d) continue; const [cx, cy] = cornerOf(z, tx, ty); decode(new Uint8Array(d.data), sizeOf(z), LEVELS[l].extent, (h) => { if (!h.things.length) return; const P = placer(h); for (const o of h.things) if (o.kind < THING.porch) { const p = P(o.x, o.y); out.push([p[0] + cx - X, p[1] + cy - Y]); } }); } return out;
}
async function main(a) {
  const H = await file('houses.pmtiles'), list = JSON.parse(await readFile(`${MAP}solids.json`)).files, F = {}, out = process.env.OUT || MAP, P = [], big = []; for (const f of list) F[f.url] = await file(f.url); const box = a.length > 3 ? a.map(Number) : [1e9, 1e9, -1e9, -1e9].map((_, i) => (i < 2 ? min : max)(...list.map((f) => f.z15[i]))), t0 = Date.now(); let n = 0, m = 0;
  for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) { let d = null; for (const q of list) if (x >= q.z15[0] && x <= q.z15[2] && y >= q.z15[1] && y <= q.z15[3]) d ||= await F[q.url].getZxy(15, x, y); if (!d) continue; const L = lacking(new Uint8Array(d.data), x, y, await there(H, x, y)); if (!L.length) continue; const g = gzipSync(encode({ houses: L }, sizeOf(15), LEVELS[2].extent), { level: 9 }); n += L.length; for (const h of L) m += h.things.length; big.push(g.length); P.push([15, x, y, g]); if (P.length % 100 === 0) console.log(P.length, `${x}/${y}`, round((Date.now() - t0) / 1000), 's'); }
  const bin = pmtiles(P, [-74.3, 40.47, -73.68, 40.93], 15); await mkdir(out, { recursive: true }); await writeFile(`${out}/roofs.pmtiles.t`, bin); await rename(`${out}/roofs.pmtiles.t`, `${out}/roofs.pmtiles`); console.log('tiles', P.length, 'houses', n, 'things', m, 'MB', (bin.length / 1e6).toFixed(2), 'largest KB', round(max(...big) / 1000));
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main(process.argv.slice(2));
