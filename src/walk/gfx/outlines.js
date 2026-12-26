// What stands around the player as the light sees it (volume.js): outlines with the height of their roof and the mean colour of their walls. From the records of the real houses, with every step of a tower;
// where there are none, from the outlines of the old city. Pure: lists in, lists out.
import { turner } from '../city/solids.js';
import { TERRACE } from '../climb/built.js';

const GLASS = [0.062, 0.07, 0.078], PANES = { INT: 0.6, PMO: 0.5, GLS: 0.8, LFT: 0.36, LFB: 0.36, GAR: 0.3 }; // window panes give little back in all directions, whatever they mirror; share of them in a front
const lin = (v) => { const x = v / 255; return x * x; };
/** Mean colour of a front (0..1, linear): the wall with its soot, less the windows in it. */
export function front(b, tones) {
  const t = tones.tones[b.wall] || tones.tones[1], g = panes(b, tones), k = 1 - 0.22 * (t.soot ?? 0.4), c = t.c?.length ? t.c[0] : [0.3, 0.26, 0.22]; return [0, 1, 2].map((i) => c[i] * k * (1 - g) + GLASS[i] * g);
}
/** Share of glass in it. */
export const panes = (b, tones) => PANES[tones.types[b.type]] ?? 0.24;
function piece(rings, top, col, shop, pane) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const a = rings[0]; for (let i = 0; i < a.length; i += 2) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); } return { rings, top, col, shop, pane, x0, y0, x1, y1 }; }
/** list: records as readSolids() gives them; X, Y: corner of their tile. */
export function fromRecords(list, X, Y, tones) {
  const out = [], put = (r, f) => { const a = new Float32Array(r.length); for (let i = 0; i < r.length; i += 2) { const [u, v] = f ? f(r[i], r[i + 1]) : [r[i], r[i + 1]]; a[i] = u + X; a[i + 1] = v + Y; } return a; };
  for (const b of list) { if (b.H < 2 || TERRACE.bins.includes(b.bin) /* two outlines in the park that are no houses: where they lay it was pitch dark */) continue; const col = front(b, tones), pane = panes(b, tones); out.push(piece(b.rings.map((r) => put(r)), b.H, col, b.shops > 0 || (b.flags & 1) > 0, pane)); if (!b.solid) continue; const f = turner(b); let z = b.H; for (const t of b.solid.tiers) { z += t.dz; for (const P of t.polys) if (P.length && P[0].pts.length > 5) out.push(piece(P.map((q) => put(q.pts, f)), z, col, false, pane)); } }
  return out;
}
/** list: as readBuildings() gives them. Their colours are those of a map, a little too strong. */
export function fromOutlines(list) {
  const out = []; for (const b of list) { if (b.base > 6 || b.top < 2.5) continue; const g = b.style === 3 || b.style === 5, q = b.col.map((c) => (g ? 0.05 + lin(c) * 0.35 : lin(c))), l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; out.push({ rings: b.rings, top: b.top, col: q.map((c, i) => 0.74 * (c * 0.7 + l * 0.3 * [1.1, 0.97, 0.88][i])), shop: !!b.shop, pane: g ? 0.7 : 0.24, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }); } return out;
}
