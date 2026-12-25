// MTA buses. Same frame as the trains (x forward, y left, z up), z = 0 is the road, origin = middle of the bus.
// The paint (2016 blue / light blue / yellow, older white with blue stripe, Select Bus Service wrap) is done in the shader.
import { Builder, Face, halfSection, halfWidthAt, roof, rgb, sideDigits } from './geom.js';
import { M } from './ids.js';
import { busModel } from './fleet.js';
import { layerOf } from './ids.js';
import { waveOf } from './livery.js';
import { noseSkin, noseParts, novaSides, wallEnd, ROOF_AT } from './nova.js';

const K = { black: rgb('#0c0d0f'), dark: rgb('#1c1e21'), tyre: rgb('#17181a'), hub: rgb('#cbc5b9'), roof: rgb('#d9dcdd'), bumper: rgb('#202225'), grey: rgb('#8d9296'), white: rgb('#e8ebec') };
const FRONT = [1, 0, 0], REAR = [0, 1, 0], SIDE = [0, 0, 0]; // paint zones for the shader
const glass = (r = 0.12, outside = 0) => [0.5, r, outside];
const decal = (key, mono) => [layerOf(key) / 255, mono === undefined ? 0 : 1, mono ?? 0], badge = [layerOf('mta') / 255, 0, 0.25]; // the badge is white where the paint is dark

// Read through web search summaries only (December 2026), [m] = from general knowledge, worth checking against photos:
//   livery since 2016: navy front and sides, light blue and yellow wave, yellow back; before: white with a blue stripe; SBS: light blue and white
//   wrap below the windows (en.wikipedia.org, MTA Regional Bus Operations)
//   Nova LFS: sloping front, windshield in one piece, lamps moved to the outer edges in 2008 (cptdb.ca wiki "Nova Bus LFS" and pages found with it)
//   bike racks: see RACKS in fleet.js. Two-piece windshield of the Xcelsior, NG Orion and coaches, lamp shapes, roof units, exact curves of the wave: [m]
// measurements per body; positions along x are given from the front bumper. seat: colours of a seat's shell and of its cushion
/** The word on the flank that says what drives it, if it is painted navy. */
export const wordOf = (m) => (m.shape === 'orion' ? null : m.roof === 'battery' ? 'hybrid' : m.roof === 'electric' ? 'electric' : null);
export const SHAPES = {
  xcelsior: { w: 2.59, h: 3.02, skirt: 0.32, sill: 1.28, sill2: 1.58, top: 2.24, axles: [2.25, 9.45], doors: [[0.62, 1.68], [6.50, 7.38]], lean: 0.30, plan: 0.20, e: 0.42, ws: [0.98, 2.42], sign: [2.47, 2.80], pane: 1.42, r: 0.485, front: 'xc', seat: ['#8d9193', '#2f5190'] },
  c40lf: { w: 2.59, h: 2.98, skirt: 0.34, sill: 1.24, top: 2.28, axles: [2.25, 9.45], doors: [[0.62, 1.68], [5.9, 7.15]], lean: 0.12, plan: 0.22, e: 0.50, ws: [1.06, 2.30], sign: [2.40, 2.74], pane: 1.42, r: 0.485, front: 'lf', seat: ['#3f69a8', '#2a4f93'] },
  lfs: { w: 2.59, h: 3.05, skirt: 0.33, sill: 1.24, sill2: 1.37, low: 0.9, top: 2.24, axles: [2.85, 9.05], doors: [[0.75, 1.88], [5.55, 6.85]], lean: 0.42, plan: 0.34, e: 0.55, ws: [1.09, 2.10], sign: [2.13, 2.47], pane: 1.42, r: 0.485, front: 'lfs', seat: ['#8f9499', '#2c4f92'], band: [1.16, 2.33], far: 0.9,
    sec: [[1.295, 0.33], [1.295, 2.62], [1.272, 2.70], [1.247, 2.825], [1.225, 2.85], [1.0, 2.98], [0.85, 3.01], [0.5, 3.04], [0, 3.05]], panes: [[2.13, 3.45], [3.55, 4.87], [4.97, 6.30], [6.50, 7.90]], tail: [[4.14, 2.72], [2.56, 1.18]] },
  orion: { w: 2.59, h: 3.10, skirt: 0.33, sill: 1.26, top: 2.38, axles: [2.3, 9.45], doors: [[0.66, 1.72], [5.8, 7.05]], lean: 0.46, plan: 0.24, e: 0.45, ws: [0.92, 2.48], sign: [2.54, 2.86], pane: 1.42, r: 0.485, front: 'orion', seat: ['#3f69a8', '#2a4f93'] },
  coach: { w: 2.59, h: 3.55, skirt: 0.32, sill: 2.02, top: 3.02, axles: [2.05, 9.75, 11.05], doors: [[0.72, 1.52]], lean: 0.42, plan: 0.26, e: 0.45, ws: [1.42, 2.98], sign: [3.03, 3.30], pane: 1.72, r: 0.51, front: 'coach', floor: 1.55, seat: ['#2a3552', '#33477a'] },
  mci: { w: 2.59, h: 3.45, skirt: 0.32, sill: 1.98, top: 2.92, axles: [1.95, 9.75, 11.05], doors: [[0.60, 1.40]], lean: 0.20, plan: 0.24, e: 0.40, ws: [1.40, 2.80], sign: [2.92, 3.20], pane: 1.40, r: 0.51, front: 'mci', floor: 1.55, seat: ['#2a3552', '#33477a'] },
};
export const ARTIC = { joint: 10.0, half: 0.60, axles: [2.2, 8.05, 15.45], doors: [[0.62, 1.68], [5.45, 6.70], [12.97, 13.70]] };

/** Where the letters of the Select Bus Service stand. */
export const sbsAt = (side, k, at) => at((side < 0 ? 3.32 : 4.6) * k);
/** Where the poster hangs on the flank of a city bus: in the middle of the longest free stretch between wheels, doors and lettering. null: there is no room, or it is a coach. */
export function posterPlace(side, s, k, ax, drs, xr, xf, at, hasFront) {
  if (s.floor) return null; const r = s.r + 0.16, L = [...ax.map((x) => [x - r, x + r]), ...(side < 0 ? drs.map((d) => [d.x0 - 0.12, d.x1 + 0.12]) : []), ...(hasFront ? [[sbsAt(side, k, at) - 0.24, sbsAt(side, k, at) + 0.24]] : []), [xf - 0.1, 1e3]].sort((a, b) => a[0] - b[0]);
  let p = xr + 1.15, best = null; for (const [a, c] of L) { if (a - p > 2.05 && (!best || a - p > best[1] - best[0])) best = [p, a]; p = Math.max(p, c); } if (!best) return null;
  const x = (best[0] + best[1]) / 2; return [x - 0.96, x + 0.96, s.skirt + 0.06, s.sill - 0.10];
}
/** Cross-section of a body; n: into how many pieces its round corner is cut. */
export const sectionOf = (s, n) => s.sec ?? halfSection(s.w, s.h, s.skirt, s.h - 0.42, s.e, n);
/** What both models need to know of the flanks of one part of a bus. end: where the wall ends in front on each side (1 left, -1 right). band: the black strip in which the windows lie, down from bandFront to bandEnd; panes: the windows (rise: how much higher the
 *  lower edge is at the back; first: the driver's); doorTop; cuts: what is missing in the wall besides; wedge: where the paint reaches higher into the black strip, [x, from, to] and so on. xs: over the platform behind this place the panes are lower. */
export function flanks({ s, m, L, at, xr, xf, drs, hasFront, hasRear, xs = -99 }) {
  const coach = !!s.floor, nova = !!s.sec, nose = nova && hasFront, band = s.band ?? [s.sill - 0.05, s.top + 0.05], doorTop = coach ? 2.75 : s.top + (nova ? 0.02 : 0.02), door = drs.length ? drs[drs.length - 1].x1 : 0, back = (d) => at(L - d);
  const bandEnd = !hasRear ? xr : nova ? back(1.10) : xr + (coach ? 0.9 : 0.75), end = { 1: nose ? at(1.36) : xf, [-1]: nose ? max(...drs.map((d) => d.x1)) : xf }, front = nova ? 0 : 0.02, panes = {}, free = (list, by, least) => { for (const d of drs) list = list.flatMap((q) => (d.x1 + by <= q.x0 || d.x0 - by >= q.x1 ? [q] : [{ ...q, x1: d.x0 - by }, { ...q, x0: d.x1 + by }])).filter((q) => q.x1 - q.x0 > least); return list; };
  for (const side of [1, -1]) {
    const row = (p, q, first) => { const n = Math.max(1, Math.round((q - p) / s.pane)), w = (q - p) / n; return Array.from({ length: n }, (_, i) => ({ x0: p + i * w + 0.03, x1: p + (i + 1) * w - 0.03, z0: s.sill, z1: s.top, first: !!first && i === n - 1 })); };
    if (!nova) { let segs = [{ x0: bandEnd + 0.06, x1: xf - front - 0.04 }]; if (side < 0) segs = free(segs, 0.05, 0.35); panes[side] = segs.flatMap((q) => row(q.x0, q.x1, hasFront && q.x1 > xf - 0.22)); for (const h of panes[side]) if (h.x1 < xs + 0.35) h.z0 = s.sill2 ?? s.sill; continue; }
    let list = m.artic ? row(hasRear ? back(s.tail[0][0]) + 0.07 : xr + 0.06, hasFront ? at(s.panes[0][0]) + 0.03 : xf - 0.06) : s.panes.map(([a, c]) => ({ x0: at(c), x1: at(a), z0: s.sill, z1: s.top })); if (side < 0) list = free(list, 0.10, 0.35);
    if (hasRear) list.push(...s.tail.map(([a, c], i) => ({ x0: back(c), x1: back(a), z0: i ? s.sill2 - 0.01 : s.sill2, z1: s.top, rise: i ? 0.14 : 0 }))); panes[side] = list.sort((a, c) => a.x0 - c.x0);
  }
  return { band, bandEnd, bandFront: nova ? 99 : xf - 0.02, end, panes, doorTop, door, nose, nova, sec: s.sec, doorD: nose ? at(0) - max(...drs.map((d) => d.x1)) : 0, cuts: nose ? [{ x0: at(ROOF_AT), x1: 99, z0: doorTop, z1: 9 }] : [], wedge: nova && hasRear ? [[back(4.20), band[0], 1.30], [back(2.60), band[0], 1.30], [back(1.10) - 0.002, band[0], 1.47]] : [] };
}
const { max } = Math;
/** A box on the roof with slanting ends. */
export function roofUnit(b, x0, x1, wide, z0, z1, col, mat) {
  const t = Math.min(0.35, (x1 - x0) * 0.2), i = 0.12; b.quad([x0 + t, -wide + i, z1], [x1 - t, -wide + i, z1], [x1 - t, wide - i, z1], [x0 + t, wide - i, z1], [0, 0, 1], col, mat);
  for (const q of [1, -1]) b.quad([x0, q * wide, z0], [x1, q * wide, z0], [x1 - t, q * (wide - i), z1], [x0 + t, q * (wide - i), z1], [0, q, 0.3], col, mat);
  b.quad([x1, -wide, z0], [x1, wide, z0], [x1 - t, wide - i, z1], [x1 - t, -wide + i, z1], [1, 0, 0.4], col, mat); b.quad([x0, -wide, z0], [x0, wide, z0], [x0 + t, wide - i, z1], [x0 + t, -wide + i, z1], [-1, 0, 0.4], col, mat);
}
export function busLook(id) {
  const m = busModel(id), s = SHAPES[m.shape];
  const coach = !!s.floor;
  return { box: [s.w / 2 - 0.1, coach ? 1.5 : 0.42, coach ? 3.35 : 2.62, m.len / 2 - 0.3], seatA: s.seat[0], seatB: s.seat[1], led: 1, bus: 1, wave: waveOf(m, s), len: m.len, xoff: 0 };
}
// joint position of an articulated bus relative to its middle (negative = behind)
export const articJoint = (id) => { const m = busModel(id); return m.artic ? m.len / 2 - ARTIC.joint * (m.len / 18.6) : null; };

// part 'front' (or the whole bus) in bus coordinates; part 'rear' has its origin in the joint
export function buildBus(id, part = 'front') {
  const m = busModel(id), s = SHAPES[m.shape], b = new Builder(), L = m.len, k = m.artic ? L / 18.6 : 1, X = (d) => L / 2 - d;
  const hw = s.w / 2, sec = sectionOf(s, 6), coach = !!s.floor;
  const dx = part === 'rear' ? -articJoint(id) : 0, at = (d) => X(d) + dx;
  const axles = (m.artic ? ARTIC.axles.map((a) => a * k) : s.axles).slice(), doors = m.artic ? ARTIC.doors.map((d) => d.map((v) => v * k)) : s.doors;
  const jf = m.artic ? (ARTIC.joint - ARTIC.half) * k : L, jr = m.artic ? (ARTIC.joint + ARTIC.half) * k : L;
  const d0 = part === 'rear' ? jr : 0, d1 = part === 'rear' ? L : jf, hasFront = part !== 'rear', hasRear = part === 'rear' || !m.artic;
  const cornerF = s.lean + s.plan + 0.16, xf = at(hasFront ? cornerF : d0), xr = at(hasRear ? L - 0.30 : d1);
  const inside = (a) => a > d0 && a < d1, ax = axles.filter(inside).map(at), drs = doors.filter((d) => inside(d[0])).map(([a, c]) => ({ x0: at(c), x1: at(a) }));

  // ---- side walls
  const F = flanks({ s, m, L, at, xr, xf, drs, hasFront, hasRear }), { nose, nova, bandEnd } = F, [band0, band1] = F.band, archR = s.r + 0.10, zc = s.r, archTop = zc + archR + 0.02;
  for (const side of [1, -1]) {
    const xe = F.end[side], bandFront = Math.min(F.bandFront, xe);
    const right = side < 0, holes = ax.map((x) => ({ x0: x - archR - 0.02, x1: x + archR + 0.02, z0: s.skirt, z1: archTop, arch: 1 }));
    const dz1 = coach ? 2.75 : s.top + (nova ? 0.02 : 0.10); holes.push(...F.cuts);
    if (right) for (const d of drs) holes.push({ ...d, z0: s.skirt + 0.02, z1: dz1, door: 1 });
    b.wall(side, hw, xr, xe, [{ z0: s.skirt, z1: band0, mat: M.BUS, col: SIDE }, { z0: band0, z1: band1, mat: M.BUS, col: SIDE }, { z0: band1, z1: s.h - 0.42, mat: M.BUS, col: SIDE }], [...holes, { x0: bandEnd, x1: bandFront, z0: band0, z1: band1 }]);
    b.wall(side, hw, bandEnd, bandFront, [{ z0: band0, z1: band1, mat: M.PAINT, col: K.black }], holes); // black window band
    // panes
    for (const { x0: xa, x1: xb, z0: zl, z1, first, rise = 0 } of F.panes[side]) {
      const z0 = first && !coach && !right ? s.sill - 0.10 : zl, zm = (z0 + z1) / 2, hx = (xb - xa) / 2, hz = (z1 - z0) / 2; // the driver's window is deeper
      if (z0 < s.sill) b.panel(side, hw + 0.004, xa - 0.03, xb + 0.03, z0 - 0.04, s.sill + 0.02, K.black, M.PAINT);
      if (rise) b.quad([xa, side * (hw + 0.008), z0 + rise], [xb, side * (hw + 0.008), z0], [xb, side * (hw + 0.008), z1], [xa, side * (hw + 0.008), z1], [0, side, 0], glass(0.14), M.GLASS, [[side * hx, z0 - zm, hx, hz], [-side * hx, z0 - zm, hx, hz], [-side * hx, z1 - zm, hx, hz], [side * hx, z1 - zm, hx, hz]]); else b.panel(side, hw + 0.008, xa, xb, z0, z1, glass(0.14), M.GLASS);
      if (!coach && !first) b.panel(side, hw + 0.011, xa + 0.03, xb - 0.03, s.top - 0.33, s.top - (nova ? 0.295 : 0.315), K.black, M.PAINT); // opening upper sash
    }
    for (let i = 0; i + 1 < F.wedge.length; i++) { const [p, a, c] = F.wedge[i], [q, e, f] = F.wedge[i + 1], y = side * (hw + 0.004); b.quad([p, y, a], [q, y, e], [q, y, f], [p, y, c], [0, side, 0], SIDE, M.BUS); }
    // doors, right side only
    if (right) for (const d of drs) {
      const zA = s.skirt + 0.02, mid = (d.x0 + d.x1) / 2, yi = hw - 0.03;
      b.reveal(side, hw, yi, d.x0, d.x1, zA, dz1, K.black); b.panel(side, yi, d.x0, d.x1, zA, dz1, K.black, M.PAINT);
      for (const [xa, xb] of coach ? [[d.x0, d.x1]] : [[d.x0, mid], [mid, d.x1]]) b.panel(side, yi + 0.006, xa + 0.05, xb - 0.05, zA + 0.12, dz1 - 0.08, glass(0.10), M.GLASS);
    }
    // wheels with round arches
    for (const [i, x] of ax.entries()) {
      const hwA = archR + 0.02, zA = s.skirt, u = (px, pz) => [px - x, pz - zc, archR, 0], y = side * hw;
      const seg = [[x - hwA, x], [x, x + hwA]]; for (const [xa, xb] of seg) b.quad([xa, y, zA], [xb, y, zA], [xb, y, archTop], [xa, y, archTop], [0, side, 0], SIDE, M.ARCH, [u(xa, zA), u(xb, zA), u(xb, archTop), u(xa, archTop)]);
      b.panel(side, hw - 0.42, x - hwA, x + hwA, zA, archTop, K.black, M.PAINT);
      b.quad([x - hwA, y, archTop], [x + hwA, y, archTop], [x + hwA, side * (hw - 0.42), archTop], [x - hwA, side * (hw - 0.42), archTop], [0, 0, -1], K.black, M.PAINT);
      for (const e of [-1, 1]) b.quad([x + e * hwA, y, zA], [x + e * hwA, side * (hw - 0.42), zA], [x + e * hwA, side * (hw - 0.42), archTop], [x + e * hwA, y, archTop], [-e, 0, 0], K.black, M.PAINT);
      b.wheel(x, side * (hw - 0.19), s.r, s.r, 0.30, side, 18, K.tyre, K.hub, s.r * 0.65, M.PAINT); { const q = s.r * 0.29, y = side * (hw - 0.03), P = (i) => [x + q * Math.cos(i * Math.PI / 3), y, s.r + q * Math.sin(i * Math.PI / 3)]; for (const i of [0, 3]) b.quad(P(i), P(i + 1), P(i + 2), P(i + 3), [0, side, 0], hasFront && x === ax[0] ? K.dark : K.grey, M.PAINT); } // the hub
    }
    if (!nova) b.panel(side, hw + 0.004, xr + 0.05, xr + (hasRear ? 1.1 : 0.2), s.skirt + 0.32, s.skirt + 0.62, [0, 0, 0], hasRear && side > 0 ? M.GRILLE : M.BUS);
    if (!nova) for (const q of [0.25, 0.55, 0.85]) { const x = xr + (xf - xr) * q; if (!ax.some((a) => Math.abs(a - x) < archR + 0.1) && !(right && drs.some((d) => x > d.x0 - 0.1 && x < d.x1 + 0.1))) b.panel(side, hw + 0.006, x - 0.05, x + 0.05, s.skirt + 0.30, s.skirt + 0.35, [0.5, 0, 0], M.AMBER); }
    const ad = posterPlace(side, s, k, ax, drs, xr, xf, at, hasFront); if (ad) b.panel(side, hw + 0.012, ...ad, K.white, M.POSTER);
    // logo, fleet number, SBS lettering, side destination sign next to the front door
    if (nova) novaSides(b, { s, m, L, at, side, drs, ax, hasFront, hasRear, xr, F }); if (hasFront && !nova) {
      const xl = right ? (drs[0]?.x0 ?? xf) - 0.45 : xf - 0.55, zl = coach ? 1.55 : band0 - 0.36, free = !ax.some((a) => Math.abs(a - xl) < archR + 0.16);
      b.panel(side, hw + 0.006, xl - 0.15, xl + 0.15, free ? zl - 0.02 : band1 + 0.03, free ? zl + 0.28 : band1 + 0.27, badge, M.DECAL);
      if (right && drs[0]) { const x1 = drs[0].x0 - 0.10; b.panel(side, hw + 0.012, x1 - 1.25, x1, s.top - 0.26, s.top - 0.04, K.black, M.DEST); }
      sideDigits(b, side, hw + 0.005, xf - (right ? 2.9 : 0.9) , band1 + 0.05, 0.13, 4, K.black, 1);
      const xs = sbsAt(side, k, at); b.panel(side, hw + 0.007, xs - 0.18, xs + 0.18, band0 - 0.42, band0 - 0.06, decal('sbs'), M.SBSTEXT);
    }
  }
  // ---- roof and floor
  roof(b, sec, xr, nose ? at(ROOF_AT) : xf, (i) => (i > (nova ? 4 : 3) ? { col: K.roof, mat: M.PAINT } : { col: SIDE, mat: M.BUS }));
  b.quad([xr, -hw, s.skirt], [nose ? at(0.62) : xf, -hw, s.skirt], [nose ? at(0.62) : xf, hw, s.skirt], [xr, hw, s.skirt], [0, 0, -1], K.black, M.PAINT);
  const unit = (dA, dB, wide, hgt, col = K.roof, mat = M.PAINT) => roofUnit(b, at(dB), at(dA), wide, s.h - 0.16, s.h + hgt, col, mat), paint = SIDE, eq = m.roof;
  if (coach) { if (hasFront) unit(8.6, 10.4, 0.7, 0.03); } else if (nova) { if (eq === 'electric') unit(2.6, L - 1.3, 0.98, 0.24, paint, M.BUS); else if (hasRear) unit(L - 5.15, L - 3.55, 0.92, 0.02); } else if (!m.artic || hasRear) {
    const e = L - 0.5;
    if (eq === 'cng') unit(1.6, e - 2.6, 1.12, 0.34, paint, M.BUS); else if (eq === 'electric') unit(m.artic ? jr + 0.4 : 2.2, e - 2.5, 1.10, 0.27, paint, M.BUS); else if (eq === 'battery') unit(m.artic ? jr + 0.4 : 3.4, m.artic ? jr + 2.8 : 6.6, 1.08, 0.26, paint, M.BUS);
    unit(e - 2.2, e - 0.1, 1.05, 0.20); b.quad([at(e - 0.4), -0.6, s.h + 0.206], [at(e - 1.8), -0.6, s.h + 0.206], [at(e - 1.8), 0.6, s.h + 0.206], [at(e - 0.4), 0.6, s.h + 0.206], [0, 0, 1], [0, 0, 1], M.GRILLE);
  }
  if (m.artic && hasFront && !nova) { if (eq === 'electric') unit(2.2, jf - 1.0, 1.10, 0.27, paint, M.BUS); else unit(5.2, 7.2, 1.0, 0.16); }
  if (!coach && hasFront && !nova) b.box(at(3.0), at(2.3), -0.35, 0.35, s.h - 0.05, s.h + 0.05, K.roof, M.PAINT, 'z');

  if (nose) noseParts(b, noseSkin(b, null, { s, at, sec, door: F.doorD, doorTop: F.doorTop, band: F.band }), { s, word: wordOf(m) }); else if (hasFront) busFront(b, s, m, at, sec, xf);
  if (hasRear) busRear(b, s, m, at, sec, xr, L);
  if (m.artic) {
    const xj = articJoint(id) + dx;
    if (hasFront) { b.quad([xr, -hw, s.skirt], [xr, hw, s.skirt], [xr, hw, s.h - 0.42], [xr, -hw, s.h - 0.42], [-1, 0, 0], K.black, M.PAINT); b.quad([xr, -hw, s.h - 0.42], [xr, hw, s.h - 0.42], [xr, hw * 0.7, s.h - 0.03], [xr, -hw * 0.7, s.h - 0.03], [-1, 0, 0], K.black, M.PAINT); }
    else { // round bellows turning with the rear part: always closes the gap
      b.quad([xf, -hw, s.skirt], [xf, hw, s.skirt], [xf, hw, s.h - 0.42], [xf, -hw, s.h - 0.42], [1, 0, 0], K.black, M.PAINT); b.quad([xf, -hw, s.h - 0.42], [xf, hw, s.h - 0.42], [xf, hw * 0.7, s.h - 0.03], [xf, -hw * 0.7, s.h - 0.03], [1, 0, 0], K.black, M.PAINT);
      const R = Math.hypot(hw - 0.05, ARTIC.half * 0.95), a0 = Math.atan2(ARTIC.half * 0.95, hw - 0.05), z0 = s.skirt + 0.06, z1 = s.h - 0.10, col = rgb('#55595d'), N = 6;
      for (const q of [1, -1]) for (let i = 0; i < N; i++) {
        const t = (j) => Math.PI / 2 * q + (-(a0 + 0.32) + ((2 * a0 + 0.64) * j) / N), a = t(i), c = t(i + 1), p = (g) => [xj + R * Math.cos(g), R * Math.sin(g)], [ax0, ay0] = p(a), [cx0, cy0] = p(c);
        b.quad([ax0, ay0, z0], [cx0, cy0, z0], [cx0, cy0, z1 - 0.25], [ax0, ay0, z1 - 0.25], [0, q, 0], col, M.BELLOWS, null, [[Math.cos(a), Math.sin(a), 0], [Math.cos(c), Math.sin(c), 0], [Math.cos(c), Math.sin(c), 0], [Math.cos(a), Math.sin(a), 0]]);
        for (const v of [0, 1, 2, 3]) { b.v -= 0; const o = (b.v - 4 + v) * 4; b.u[o] = xj; b.u[o + 1] = R; }
      }
      const top = s.h - 0.07, ring = (g) => [xj + R * Math.cos(g), R * Math.sin(g), z1 - 0.25], cap = (g) => [xj + 0.8 * R * Math.cos(g), 0.8 * R * Math.sin(g), top];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI, c = ((i + 1) / 16) * 2 * Math.PI, m = Math.abs(Math.sin((a + c) / 2)); if (m > 0.75) b.quad(ring(a), ring(c), cap(c), cap(a), [0, Math.sin(a) * 0.4, 1], col, M.PAINT); if (i % 2 === 0) b.quad([xj, 0, top], cap(a), cap(c), cap(c + Math.PI / 8), [0, 0, 1], col, M.PAINT); }
    }
  }
  return b;
}

const lean = (z, z0, z1, p) => Math.pow(Math.max(0, Math.min(1, (z - z0) / (z1 - z0))), p);
function busFront(b, s, m, at, sec, xf) {
  const hw = s.w / 2, X = at(0) - 0.03, kind = s.front, H = s.h, coach = !!s.floor;
  const f = new Face(b, { f: (y, z) => X - s.lean * lean(z, 0.75, H, 1.25) - s.plan * Math.pow(Math.min(1, Math.abs(y) / hw), 3.4) - 0.04 * lean(1.2 - z, 0, 0.9, 1), dir: 1, sec, zb: s.skirt, zt: H });
  const w = (z) => halfWidthAt(sec, z) * 0.985, P = { col: FRONT, mat: M.BUS };
  f.skin(9, 12, () => P).wrap(xf, () => ({ col: SIDE, mat: M.BUS }));
  const [w0, w1] = s.ws, [s0, s1] = s.sign;
  // black surround of windshield and sign
  const rows = []; const zA = w0 - 0.05, zB = Math.min(H - 0.08, s1 + 0.07); for (let i = 0; i <= 10; i++) { const z = zA + ((zB - zA) * i) / 10, q = w(z) - (z > s0 ? 0.10 : 0.035) - (i === 0 ? 0.06 : 0); rows.push([z, -q, q]); }
  f.shape(rows, 0.009, K.black, M.PAINT, 14);
  // windshield
  const g = (y0, y1, z0, z1, r) => f.patch(y0, y1, z0, z1, 0.016, glass(r), M.WINDSHIELD, 5, 5), q = hw - 0.09;
  if (kind === 'coach') { g(-q, -0.012, w0, w1, 0.16); g(0.012, q, w0, w1, 0.16); } else if (kind === 'orion') { g(-q, -0.02, w0, w1, 0.10); g(0.02, q, w0, w1, 0.10); } else { g(-q, -0.03, w0, w1, kind === 'lf' || kind === 'mci' ? 0.36 : 0.12); g(0.03, q, w0, w1, kind === 'lf' || kind === 'mci' ? 0.36 : 0.12); }
  for (const t of [-0.55, 0.35]) f.shape([[w0 + 0.02, t * hw - 0.012, t * hw + 0.012], [w0 + 0.62, t * hw + 0.33, t * hw + 0.345]], 0.03, K.black, M.PAINT, 1); // wipers
  // destination sign
  const sw = Math.min(1.02, w(s1) - 0.16); f.patch(-sw, sw, s0, s1, 0.018, K.black, M.DEST, 10, 2);
  // bumper, lamps, number, plate
  f.shape([[s.skirt - 0.02, -(hw - 0.05), hw - 0.05], [s.skirt + 0.12, -(hw - 0.03), hw - 0.03], [s.skirt + 0.26, -(hw - 0.03), hw - 0.03]], 0.05, K.bumper, M.PAINT, 8);
  f.shape([[s.skirt + 0.26, -(hw - 0.03), hw - 0.03], [s.skirt + 0.262, -(hw - 0.06), hw - 0.06]], 0.02, K.bumper, M.PAINT, 8);
  const lamp = (y, z, a, c, mat, r = 1) => f.patch(y - a, y + a, z - c, z + c, 0.026, [r, 0, 0], mat);
  for (const t of [1, -1]) {
    const y = t * (hw - 0.34);
    if (coach) { f.patch(y - 0.24, y + 0.24, 0.74, 1.02, 0.014, K.dark, M.RPAINT, 3, 1); lamp(y - 0.11, 0.88, 0.09, 0.09, M.HEAD); lamp(y + 0.11, 0.88, 0.09, 0.09, M.HEAD); lamp(y + t * 0.22, 1.08, 0.08, 0.03, M.AMBER, 0.5); }
    else if (kind === 'orion') { f.patch(y - 0.22, y + 0.20, 0.62, 0.86, 0.014, K.dark, M.RPAINT, 3, 1); lamp(y - 0.10, 0.74, 0.085, 0.085, M.HEAD); lamp(y + 0.09, 0.74, 0.085, 0.085, M.HEAD); }
    else { f.patch(y - 0.23, y + 0.21, 0.66, 0.90, 0.014, K.dark, M.RPAINT, 3, 1); lamp(y - 0.11, 0.78, 0.085, 0.085, M.HEAD); lamp(y + 0.09, 0.78, 0.085, 0.085, M.HEAD); f.patch(y - 0.2, y + 0.2, 0.61, 0.645, 0.02, [0.5, 0, 0], M.AMBER); }
    for (const e of [0.95]) lamp(t * e * (w(H - 0.12) - 0.05), H - 0.12, 0.05, 0.02, M.AMBER, 0.5);
    // mirrors on arms
    const zm = coach ? 2.25 : 1.95, p = f.P(t * (hw - 0.12), coach ? 2.95 : 2.45), xm = p[0] + 0.30, ym = t * (hw + 0.16);
    b.box(Math.min(p[0], xm), Math.max(p[0], xm) + 0.03, Math.min(p[1], ym) - 0.015, Math.max(p[1], ym) + 0.015, p[2] - 0.02, p[2] + 0.02, K.black, M.PAINT);
    b.box(xm - 0.02, xm + 0.03, ym - 0.015, ym + 0.015, zm, p[2], K.black, M.PAINT);
    b.box(xm - 0.05, xm + 0.07, ym - 0.12, ym + 0.12, zm - 0.22, zm + 0.22, K.black, M.PAINT);
    b.quad([xm - 0.055, ym - 0.10, zm - 0.20], [xm - 0.055, ym + 0.10, zm - 0.20], [xm - 0.055, ym + 0.10, zm + 0.20], [xm - 0.055, ym - 0.10, zm + 0.20], [-1, 0, 0], K.white, M.STEEL);
  }
  if (kind === 'coach') f.shape([[0.62, -0.62, 0.62], [0.80, -0.70, 0.70]], 0.012, K.dark, M.PAINT, 4);
  f.patch(-0.13, 0.13, 0.70, 0.96, 0.014, badge, M.DECAL); f.digits(-0.56, w0 - 0.22, 0.12, 4, 0.016, K.black, 1);
  f.patch(-0.18, 0.18, s.skirt + 0.06, s.skirt + 0.22, 0.056, K.white, M.PAINT);
}
function busRear(b, s, m, at, sec, xr, L) {
  const hw = s.w / 2, X = at(L), H = s.h, coach = !!s.floor;
  const f = new Face(b, { f: (y, z) => X + 0.10 * lean(z, 1.4, H, 1.6) + 0.12 * Math.pow(Math.min(1, Math.abs(y) / hw), 4), dir: -1, sec, zb: s.skirt, zt: H });
  f.skin(6, 10, () => ({ col: REAR, mat: M.BUS })).wrap(xr, () => ({ col: SIDE, mat: M.BUS }));
  f.patch(-0.82, 0.82, 0.66, 1.42, 0.010, [0, 0, 0], M.GRILLE, 6, 2); // engine door
  if (coach || m.shape === 'orion') f.patch(-0.85, 0.85, H - 1.45, H - 0.72, 0.012, coach ? K.black : glass(0.2), coach ? M.RPAINT : M.WINDSHIELD, 6, 3);
  f.patch(-0.42, 0.42, H - 0.56, H - 0.34, 0.018, [0.5, 0, 0], M.DEST, 4, 2); // route on the back
  f.shape([[s.skirt - 0.02, -(hw - 0.05), hw - 0.05], [s.skirt + 0.25, -(hw - 0.05), hw - 0.05]], 0.05, K.bumper, M.PAINT, 8);
  const lamp = (y, z, a, c, mat, r) => f.patch(y - a, y + a, z - c, z + c, 0.02, [r, 0, 0], mat);
  for (const t of [1, -1]) {
    const y = t * (hw - 0.16); lamp(y, 1.36, 0.075, 0.075, M.TAIL, 1); lamp(y, 1.18, 0.075, 0.075, M.TAIL, 1); lamp(y, 1.00, 0.075, 0.075, M.AMBER, 1);
    lamp(t * (hw - 0.40), H - 0.42, 0.09, 0.03, M.TAIL, 0.5);
  }
  f.digits(0.42, s.skirt + 0.13, 0.13, 4, 0.052, K.white); f.patch(-1.12, -0.90, H - 0.98, H - 0.76, 0.016, decal('mta'), M.DECAL); f.patch(-0.50, -0.18, s.skirt + 0.10, s.skirt + 0.23, 0.056, K.white, M.PAINT);
}
export const busShape = (id) => SHAPES[busModel(id).shape];
