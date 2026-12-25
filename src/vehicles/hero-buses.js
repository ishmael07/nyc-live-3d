// Close-up buses: open windows and doors, furnished interior, wheels in real arches, lamps, mirrors, bellows. Measurements from buses.js.
import { Face, halfWidthAt, roof, rgb, sideDigits } from './geom.js';
import { HB, skinCut, faceWindow, lampOn } from './hero-geom.js';
import { M } from './ids.js';
import { H, KIND } from './ids.js';
import { busModel } from './fleet.js';
import { layerOf } from './ids.js';
import { SHAPES, ARTIC, articJoint, posterPlace, sbsAt, flanks, sectionOf, roofUnit, wordOf } from './buses.js';
import { noseSkin, noseParts, novaSides, overDriver, ROOF_AT } from './nova.js';
import { busPlan, furnish, lampRow, wallOf } from './coachwork.js';

export { busRoom } from './coachwork.js';

const C = { black: rgb('#0b0c0e'), dark: rgb('#1c1e21'), under: rgb('#232528'), roof: rgb('#d9dcdd'), bumper: rgb('#1d1f22'), grey: rgb('#8d9296'), wall: rgb('#c9ccce'), wall2: rgb('#7f868c'), white: rgb('#e8ebec'), rim: rgb('#c2c6c9'), disc: rgb('#d6d0c4'), hub: rgb('#8c8a85'), nut: rgb('#6a5148'), yellow: rgb('#f2c21d'), floor: rgb('#3a3d42'), fold: rgb('#2c2e31'), pad: rgb('#23262a'), stop: rgb('#c8202a'), cab: rgb('#373c42'), cab2: rgb('#4c5259'), steel: rgb('#b4b8bb') };
const FRONT = [1, 0, 0], REAR = [0, 1, 0], SIDE = [0, 0, 0];
const decal = (key) => [layerOf(key) / 255, 0, 0], badge = [layerOf('mta') / 255, 0, 0.25];
const lean = (z, z0, z1, p) => Math.pow(Math.max(0, Math.min(1, (z - z0) / (z1 - z0))), p);

/** What is left between p and q beside the holes: pairs of ends. */
const between = (p, q, holes) => { const o = []; for (const [a, c] of holes.map((h) => [h.x0, h.x1]).sort((a, c) => a[0] - c[0])) { if (a > p + 0.005 && p < q) o.push([p, Math.min(a, q)]); p = Math.max(p, c); } if (q > p + 0.005) o.push([p, q]); return o; };

/** lite: for phones, less than half of the triangles. */
export function buildHeroBus(id, part = 'front', lite = false) {
  const P = busPlan(id, part), m = busModel(id), s = SHAPES[m.shape], b = new HB(), g = new HB(), L = m.len, k = m.artic ? L / 18.6 : 1, hw = s.w / 2, coach = !!s.floor, sec = sectionOf(s, 9); b.lite = lite;
  const dx = part === 'rear' ? -articJoint(id) : 0, at = (d) => L / 2 - d + dx, axles = m.artic ? ARTIC.axles.map((a) => a * k) : s.axles, doors = m.artic ? ARTIC.doors.map((d) => d.map((v) => v * k)) : s.doors;
  const jf = m.artic ? (ARTIC.joint - ARTIC.half) * k : L, jr = m.artic ? (ARTIC.joint + ARTIC.half) * k : L, d0 = part === 'rear' ? jr : 0, d1 = part === 'rear' ? L : jf, hasFront = part !== 'rear', hasRear = part === 'rear' || !m.artic;
  const xf = at(hasFront ? s.lean + s.plan + 0.16 : d0), xr = at(hasRear ? L - 0.30 : d1), inside = (a) => a > d0 && a < d1, ax = axles.filter(inside).map(at), drs = doors.filter((d) => inside(d[0])).map(([a, c]) => ({ x0: at(c), x1: at(a) }));
  const hi = hw - 0.075, { fl, zc, xEnd, xi } = P, rooms = { 1: [], [-1]: [] };
  const F = flanks({ s, m, L, at, xr, xf, drs, hasFront, hasRear, xs: P.step ? P.xs : -99 }), { nose, nova, bandEnd, doorTop } = F, [band0, band1] = F.band, archR = s.r + 0.10, za = s.r, archTop = za + archR + 0.03, sun = [];
  // ---------------------------------------------------------------- sides
  for (const side of [1, -1]) {
    const right = side < 0, arches = ax.map((x) => ({ x0: x - archR - 0.02, x1: x + archR + 0.02, z0: s.skirt, z1: archTop, arch: x })), dh = right ? drs.map((d) => ({ ...d, z0: s.skirt + 0.02, z1: doorTop, door: 1 })) : [], wins = F.panes[side], xe = F.end[side], bandFront = Math.min(F.bandFront, xe); rooms[side].push(...wins); if (nose && !right) rooms[side].push({ x0: at(1.28), x1: P.xi - 0.05, z0: 1.27, z1: 2.06, first: true });
    const holes = [...arches, ...dh, ...wins, ...F.cuts];
    b.set(1); b.wall(side, hw, xr, xe, [{ z0: s.skirt, z1: band0, mat: M.BUS, col: SIDE }, { z0: band0, z1: band1, mat: M.BUS, col: SIDE }, { z0: band1, z1: s.h - 0.42, mat: M.BUS, col: SIDE }], [...holes, { x0: bandEnd, x1: bandFront, z0: band0, z1: band1 }]);
    b.wall(side, hw, bandEnd, bandFront, [{ z0: band0, z1: band1, mat: H.GLOSS, col: C.black }], holes);
    for (let i = 0; i + 1 < F.wedge.length; i++) { const [p, a, c] = F.wedge[i], [q, e, f] = F.wedge[i + 1], y = side * (hw + 0.003); b.quad([p, y, a], [q, y, e], [q, y, f], [p, y, c], [0, side, 0], SIDE, M.BUS); }
    for (const [p, q] of between(xr, xe, [...arches, ...dh])) b.quad([p, side * hw, s.skirt], [q, side * hw, s.skirt], [q, side * (hw - 0.05), s.skirt], [p, side * (hw - 0.05), s.skirt], [0, 0, -1], C.black, H.RUBBER);
    for (const h of wins) {
      const drv = h.first; b.set(1).window(side, hw, h, nova ? 0.10 : 0.07, C.black, H.GLOSS, nova ? 0.024 : 0.014, hw - 0.007);
      g.set(1).panel(side, hw - 0.009, h.x0 + 0.01, h.x1 - 0.01, h.z0 + 0.01, h.z1 - 0.01, [coach ? 0.38 : drv ? 0.78 : 0.62, 0, 0], 0); if (!right) sun.push([h.x0, h.x1, h.z0, h.z1]);
      if (!coach && !drv) { b.set(1).box(h.x0 + 0.01, h.x1 - 0.01, Math.min(side * (hw - 0.03), side * (hw - 0.002)), Math.max(side * (hw - 0.03), side * (hw - 0.002)), h.z1 - 0.320, h.z1 - (nova ? 0.268 : 0.282), C.black, H.RUBBER); }
      if (drv && !right && !coach) b.set(1).box((h.x0 + h.x1) / 2 - 0.012, (h.x0 + h.x1) / 2 + 0.012, hw - 0.03, hw - 0.004, h.z0, h.z1, C.black, H.GLOSS); // sliding driver's window
    }
    // wheel arches, wheels
    for (const h of arches) {
      const x = h.arch, y = side * hw, n = 18, arc = [], out = [], turn = Math.atan2(archR + 0.03, archR + 0.02), ts = [...Array.from({ length: n + 1 }, (_, i) => (i / n) * Math.PI), turn, Math.PI - turn].sort((a, c) => a - c) /* with the corners of the hole, or they stay open */, fix = (px, pz) => { const u = Math.max(Math.abs(px) / (archR + 0.02), pz / (archR + 0.03), 1e-3); return [px / u, pz / u]; }; for (const t of ts) { const c = Math.cos(t), e = Math.sin(t); arc.push([x + archR * c, za + archR * e]); const [ox, oz] = fix(c, e); out.push([x + ox, za + oz]); }
      arc.unshift([x + archR, s.skirt]); out.unshift([h.x1, s.skirt]); arc.push([x - archR, s.skirt]); out.push([h.x0, s.skirt]);
      const P = (o, yy, r = 1) => o.map(([px, pz]) => [x + (px - x) * r, yy, pz > s.skirt ? za + (pz - za) * r : pz]); const flat = out.map(() => [0, side, 0]), rub = (o0, r0, o1, r1, e) => b.strip(P(arc, y + side * o0, r0), P(arc, y + side * o1, r1), C.black, H.RUBBER, false, arc.map(([px, pz], i) => { const q = i === 0 || i === arc.length - 1 ? [Math.sign(px - x), 0] : [(px - x) / archR, (pz - za) / archR], l = Math.hypot(1, e); return [(q[0] * e) / l, side / l, (q[1] * e) / l]; }));
      b.set(1).strip(P(out, y), P(arc, y), SIDE, M.BUS, false, flat); if (nova) { rub(0.001, 1.095, 0.024, 1.075, 1.4); rub(0.024, 1.075, 0.030, 1.03, 0.2); rub(0.030, 1.03, 0.020, 0.985, -0.4); rub(0.020, 0.985, 0, 0.965, -1.5); } /* a thick lip of rubber */ else rub(0.004, 1, 0.004, 0.965, 0); b.set(0.5).strip(P(arc, y, 0.965), P(arc, side * (hw - 0.44), 0.965), C.under, H.CAST, false); b.set(0.3).panel(side, hw - 0.44, x - archR, x + archR, s.skirt - 0.05, archTop, C.under, H.CAST);
      b.set(0.7).box(x - s.r - 0.135, x - s.r - 0.122, Math.min(side * (hw - 0.40), side * (hw - 0.05)), Math.max(side * (hw - 0.40), side * (hw - 0.05)), 0.11, s.skirt + 0.16, C.black, H.RUBBER); /* flap against the mud */
      const R = s.r, rear = !hasFront || x !== ax[0], Y = (a) => side * (hw - 0.050 - a), rr = R * 0.66, turns = rear ? KIND.WHEEL : KIND.STEER, col = coach ? C.rim : C.disc, mat = coach ? H.RIM : H.PLASTIC; b.set(0.9, turns, x, R);
      b.lathe(x, R, [[R * 0.96, Y(0.30)], [R, Y(0.26)], [R, Y(0.03)], [R * 0.965, Y(0.006)], [R * 0.80, Y(0.0)], [rr + 0.006, Y(0.022)]], 28, C.black, H.TYRE, R);
      // a disc of steel, painted: in front it stands out, with ten round holes in the hollow round it; behind, where there are two tyres side by side, it lies deep inside
      const hole = (r, d, e) => { for (let q = 0, n = rear ? 8 : 10; q < n; q++) { const t = ((q + 0.5) / n) * 2 * Math.PI, px = x + r * Math.cos(t), pz = R + r * Math.sin(t), o = [], c = lite ? 4 : 8; for (let i = 0; i <= c; i++) { const a = (i / c) * 2 * Math.PI; o.push([px + e * Math.cos(a), Y(d), pz + e * Math.sin(a)]); } for (let i = 0; i < c; i += 2) b.quad([px, Y(d), pz], o[i], o[i + 1], o[i + 2], [0, side, 0], C.black, H.CAST); } };
      const nuts = (r, d0, d1) => { if (!lite) for (let q = 0; q < 10; q++) { const t = (q / 10) * 2 * Math.PI, px = x + r * Math.cos(t), pz = R + r * Math.sin(t); b.box(px - 0.014, px + 0.014, Math.min(Y(d0), Y(d1)), Math.max(Y(d0), Y(d1)), pz - 0.014, pz + 0.014, C.nut, H.PLASTIC, side > 0 ? 'y' : 'Y'); } };
      if (rear) {
        b.lathe(x, R, [[rr + 0.010, Y(0.016)], [rr - 0.004, Y(0.012)], [rr - 0.018, Y(0.028)], [R * 0.60, Y(0.085)], [R * 0.575, Y(0.130)]], 28, col, mat, R); b.set(0.62, turns, x, R).lathe(x, R, [[R * 0.575, Y(0.130)], [R * 0.54, Y(0.152)], [R * 0.33, Y(0.146)]], 28, col, mat, R);
        b.lathe(x, R, [[R * 0.335, Y(0.146)], [R * 0.310, Y(0.112)], [R * 0.24, Y(0.098)], [0, Y(0.095)]], 18, C.hub, mat, R); b.set(0.3, turns, x, R); hole(R * 0.445, 0.146, 0.029); b.set(0.6, turns, x, R); nuts(R * 0.365, 0.148, 0.118);
      } else {
        b.lathe(x, R, [[rr + 0.010, Y(0.016)], [rr - 0.004, Y(0.012)], [rr - 0.018, Y(0.026)], [R * 0.605, Y(0.034)], [R * 0.545, Y(0.020)], [R * 0.47, Y(-0.012)], [R * 0.43, Y(-0.034)], [R * 0.28, Y(-0.038)]], 28, col, mat, R);
        b.set(0.8, turns, x, R).lathe(x, R, [[R * 0.285, Y(-0.036)], [R * 0.275, Y(-0.062)], [R * 0.22, Y(-0.076)], [0, Y(-0.080)]], 18, C.dark, H.PLASTIC, R); b.set(0.3, turns, x, R); hole(R * 0.580, 0.0235, 0.025); b.set(0.8, turns, x, R); nuts(R * 0.355, -0.034, -0.058);
      }
    }
    // doors
    for (const d of dh) {
      const mid = (d.x0 + d.x1) / 2, zA = d.z0, yi = hw - 0.045; b.set(0.8).reveal(side, hw, hi, d.x0, d.x1, zA, doorTop, C.black, H.PLASTIC); b.set(1).box(d.x0 - 0.02, d.x1 + 0.02, -hw - 0.004, -hi, zA - 0.03, zA + 0.012, C.yellow, H.STEP);
      for (const [xa, xb, hinge, sg] of coach ? [[d.x0, d.x1, d.x1, -1]] : [[d.x0, mid, d.x0, 1], [mid, d.x1, d.x1, -1]]) {
        const q = { x0: xa + 0.055, x1: xb - 0.055, z0: zA + 0.10, z1: doorTop - 0.08 }; b.set(1, KIND.SWING, hinge, sg); g.set(1, KIND.SWING, hinge, sg);
        b.wall(side, yi, xa + 0.004, xb - 0.004, [{ z0: zA + 0.015, z1: doorTop, mat: H.GLOSS, col: C.black }], [q]); b.window(side, yi, q, 0.05, C.black, H.GLOSS, 0.012, yi - 0.012); b.reveal(side, yi, yi - 0.03, q.x0, q.x1, q.z0, q.z1, C.black, H.GLOSS); g.panel(side, yi - 0.014, q.x0, q.x1, q.z0, q.z1, [0.70, 0, 0], 0);
        const gx = hinge === xa ? xb - 0.10 : xa + 0.10; b.tube([[gx, -(yi - 0.03), zA + 0.8], [gx, -(yi - 0.09), zA + 0.84], [gx, -(yi - 0.09), zA + 1.45], [gx, -(yi - 0.03), zA + 1.49]], 0.014, 6, C.yellow, H.GLOSS);
        b.box(Math.min(hinge === xa ? xb : xa, (hinge === xa ? xb : xa) + (hinge === xa ? -0.012 : 0.012)), Math.max(hinge === xa ? xb : xa, (hinge === xa ? xb : xa) + (hinge === xa ? -0.012 : 0.012)), -yi - 0.008, -yi + 0.012, zA + 0.02, doorTop, C.black, H.RUBBER);
      }
      b.set(1).box(mid - 0.10, mid + 0.10, -hw - 0.02, -hw, doorTop + 0.03, doorTop + 0.06, C.white, M.DOORLED);
    }
    // reflectors, side turn lamps, access flaps, texts
    if (nova) novaSides(b, { s, m, L, at, side, drs, ax, hasFront, hasRear, xr, F, hero: true, lite }); b.set(1); if (!nova) for (const q of [0.25, 0.55, 0.85]) { const x = xr + (xf - xr) * q; if (!ax.some((a) => Math.abs(a - x) < archR + 0.12) && !dh.some((d) => x > d.x0 - 0.1 && x < d.x1 + 0.1)) b.box(x - 0.055, x + 0.055, side > 0 ? hw : -hw - 0.012, side > 0 ? hw + 0.012 : -hw, s.skirt + 0.30, s.skirt + 0.345, C.yellow, M.AMBER); }
    const ad = posterPlace(side, s, k, ax, drs, xr, xf, at, hasFront); if (ad) { const [p, q, za, zb] = ad, on = !!wordOf(m); /* most of the navy ones carry none, see bare() in livery.js: so no frame either */ if (!on) b.set(1).box(p, q, side > 0 ? hw : -hw - 0.016, side > 0 ? hw + 0.016 : -hw, za, zb, C.grey, H.GLOSS); b.panel(side, hw + (on ? 0.008 : 0.0175), p, q, za, zb, C.white, M.POSTER); }
    if (hasRear && !nova) { b.panel(side, hw + 0.004, xr + 0.05, xr + 1.0, s.skirt + 0.30, s.skirt + 0.66, [0, 0, 0], M.GRILLE); }
    if (nose && right) { const x1 = at(2.18), q = hw - 0.022; b.panel(side, q, x1 - 1.22, x1, s.top - 0.27, s.top - 0.05, C.black, M.DEST); b.box(x1 - 1.25, x1 + 0.03, -(hw - 0.026), -(hw - 0.12), s.top - 0.30, s.top - 0.02, C.black, H.PLASTIC); }
    if (hasFront && !nova) {
      const xl = right ? (drs[0]?.x0 ?? xf) - 0.45 : xf - 0.55, zl = coach ? 1.55 : band0 - 0.36, free = !ax.some((a) => Math.abs(a - xl) < archR + 0.16); b.panel(side, hw + 0.004, xl - 0.15, xl + 0.15, free ? zl - 0.02 : band1 + 0.03, free ? zl + 0.28 : band1 + 0.33 > s.h - 0.42 ? s.h - 0.43 : band1 + 0.33, badge, M.DECAL);
      if (right && drs[0]) { const x1 = drs[0].x0 - 0.12; b.panel(side, hw - 0.022, x1 - 1.22, x1, s.top - 0.27, s.top - 0.05, C.black, M.DEST); b.box(x1 - 1.25, x1 + 0.03, -(hw - 0.026), -(hw - 0.12), s.top - 0.30, s.top - 0.02, C.black, H.PLASTIC); }
      sideDigits(b, side, hw + 0.004, xf - (right ? 2.9 : 0.9), band1 + 0.05, 0.13, 4, C.black, 1); const xs = sbsAt(side, k, at); b.panel(side, hw + 0.004, xs - 0.18, xs + 0.18, band0 - 0.42, band0 - 0.06, decal('sbs'), M.SBSTEXT);
    }
  }
  // ---------------------------------------------------------------- roof, bottom, joint
  b.set(1); roof(b, sec, xr, nose ? at(ROOF_AT) : xf, (i) => (i > (nova ? 4 : 5) ? { col: C.roof, mat: H.PLASTIC } : { col: SIDE, mat: M.BUS })); { const xb = nose ? at(0.66) : xf; b.set(0.25); const y0 = hw - 0.46, y1 = hw - 0.02, z = s.skirt + 0.02, plate = (p, q, a, c) => b.quad([p, a, z], [q, a, z], [q, c, z], [p, c, z], [0, 0, -1], C.under, H.CAST); plate(xr, xb, -y0, y0); for (const [p, q] of between(xr, xb, ax.map((a) => ({ x0: a - archR, x1: a + archR })))) { plate(p, q, y0, y1); plate(p, q, -y1, -y0); } /* open under the wheels */ if (nose) b.quad([xb, -hw + 0.02, s.skirt + 0.02], [at(0.2), -1.04, s.skirt + 0.02], [at(0.2), 1.04, s.skirt + 0.02], [xb, hw - 0.02, s.skirt + 0.02], [0, 0, -1], C.under, H.CAST); }
  const unit = (dA, dB, wide, hgt, bus) => { roofUnit(b.set(1), at(dB), at(dA), wide, s.h - 0.16, s.h + hgt, bus ? SIDE : C.roof, bus ? M.BUS : H.PLASTIC); if (!bus) { const x0 = at(dB) + 0.25, x1 = at(dA) - 0.25; b.quad([x0, -wide * 0.7, s.h + hgt + 0.006], [x1, -wide * 0.7, s.h + hgt + 0.006], [x1, wide * 0.7, s.h + hgt + 0.006], [x0, wide * 0.7, s.h + hgt + 0.006], [0, 0, 1], [0, 0, 1], M.GRILLE); } }, eq = m.roof;
  if (coach) { if (hasFront) unit(8.6, 10.4, 0.7, 0.03); } else if (nova) { if (eq === 'electric') unit(2.6, L - 1.3, 0.98, 0.24, 1); else if (hasRear) unit(L - 5.15, L - 3.55, 0.92, 0.02); } else if (!m.artic || hasRear) { const e = L - 0.5; if (eq === 'cng') unit(1.6, e - 2.6, 1.12, 0.34, 1); else if (eq === 'electric') unit(m.artic ? jr + 0.4 : 2.2, e - 2.5, 1.10, 0.27, 1); else if (eq === 'battery') unit(m.artic ? jr + 0.4 : 3.4, m.artic ? jr + 2.8 : 6.6, 1.08, 0.26, 1); unit(e - 2.2, e - 0.1, 1.05, 0.20); }
  if (m.artic && hasFront && !nova) { if (eq === 'electric') unit(2.2, jf - 1.0, 1.10, 0.27, 1); else unit(5.2, 7.2, 1.0, 0.16); }
  if (!coach && hasFront && !nova) b.bbox(at(3.0), at(2.3), -0.35, 0.35, s.h - 0.05, s.h + 0.06, C.roof, H.PLASTIC, 0.03);
  if (m.artic) {
    const O = (y, z0, z1, r) => { const o = []; for (const [cy, cz, a] of [[y - r, z1 - r, 0], [-y + r, z1 - r, 1], [-y + 0.05, z0 + 0.05, 2], [y - 0.05, z0 + 0.05, 3]]) for (let i = 0; i <= 3; i++) { const t = ((a + i / 3) * Math.PI) / 2, q = a < 2 ? r : 0.05; o.push([cy + q * Math.cos(t), cz + q * Math.sin(t)]); } return o; };
    const xe = hasFront ? xr : xf, d = hasFront ? -1 : 1, big = O(hw - 0.004, s.skirt + 0.01, s.h - 0.02, 0.36), hole = O(1.0, fl, zc - 0.06, 0.14), low = s.top + 0.17, edge = [[1.0, low], [0.95, low + (zc - 0.06 - low) * 0.42], [0.82, low + (zc - 0.06 - low) * 0.78], [0.60, zc - 0.06]], P = (o, x) => o.map(([y, z]) => [x, y, z]); for (let i = 0; i < 4; i++) { hole[i] = edge[i]; hole[7 - i] = [-edge[i][0], edge[i][1]]; } /* its upper corners follow the coving */ b.set(0.34).strip(P(big, xe), P(hole, xe), C.dark, H.PLASTIC);
    if (!hasFront) { // folds between both halves; the vertex shader spreads the bend over them
      const N = 26, half = ARTIC.half * k; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, r0 = i & 1 ? 0.075 : 0.012, r1 = i & 1 ? 0.012 : 0.075, ring = (t, r) => P(O(hw - r, s.skirt - 0.05 + r, s.h - 0.03 - r, 0.34), -half + 2 * half * t), A = ring(t0, r0), B = ring(t1, r1);
        for (let j = 0; j < A.length; j++) { const n = (j + 1) % A.length, u = b.x.length; b.set(1, KIND.FOLD, 0, 0); b.quad(A[j], A[n], B[n], B[j], [0, 0, 1], C.fold, H.FOLD); for (let q = u; q < b.x.length; q += 4) { const px = b.p[(q / 4) * 3]; b.x[q + 2] = (px + half) / (2 * half); b.x[q] = Math.abs(px - A[0][0]) < 1e-5 ? (i & 1 ? 0.45 : 1) : i & 1 ? 1 : 0.45; } } }
    }
  }
  const inn = furnish(b, g, { P, wins: rooms, lite, doorTop }); if (hasFront) { cabOf(b, g, { s, hw, hi, fl, zc, coach, at }); if (nose) { const N = noseSkin(b, g, { s, at, sec, door: F.doorD, doorTop, band: F.band, lite }); noseParts(b, N, { s, word: wordOf(m), hero: true, lite }); overDriver(b, N, { ...inn, shelf: [at(0.64), fl + 0.575], col: C.cab, dark: C.cab }); b.set(1); rack(b, s, at(0) - 0.05); } else front(b, g, s, m, at, sec, xf); } if (hasRear) rear(b, g, s, m, at, sec, xr, L);
  const shell = b.seal();
  return { solid: b, glass: g, tris: b.tris + g.tris, info: { shell, folk: b.folk || [], dim: [hw, fl, s.h, L / 2], inn: [hi, fl, zc, hasFront ? xf + 0.06 : 40], xin: [hasRear ? xEnd - 0.01 : -40, hasFront ? at(1.9) : 40] /* 40: open to the other half */, holes: sun, room: lampRow(P), wall: wallOf(P), belly: s.skirt + 0.015, doorTop, face: 0, sideLed: 1 } };
}

/** The driver's place, and what one passes on getting on: a wall with shields of glass, the instrument panel, the fare box, the card reader and the sign that says STOP REQUESTED. */
function cabOf(b, g, { s, hw, hi, fl, zc, coach, at }) {
  const z = coach ? fl - 0.25 : fl + 0.12, x = at(coach ? 1.75 : 1.72), y = hw - 0.72, sx = x + 0.55, xw = x - 0.42, K = C.black, D = C.cab, PL = H.PLASTIC, w1 = s.ws[1];
  b.set(0.8).bbox(x - 0.32, x - 0.20, y - 0.25, y + 0.25, z + 0.42, z + 1.06, C.pad, PL, 0.045); b.bbox(x - 0.32, x - 0.23, y - 0.13, y + 0.13, z + 1.08, z + 1.28, C.pad, PL, 0.035); b.bbox(x - 0.22, x + 0.28, y - 0.25, y + 0.25, z + 0.34, z + 0.47, C.pad, PL, 0.035); b.set(0.5).bbox(x - 0.16, x + 0.16, y - 0.16, y + 0.16, fl, z + 0.34, K, PL, 0.02);
  const W = (a, r = 1) => [sx + 0.09 * Math.cos(a) * r, y + 0.23 * Math.sin(a) * r, z + 0.78 + 0.20 * Math.cos(a) * r], ring = []; for (let i = 0; i <= 18; i++) ring.push(W((i / 18) * 2 * Math.PI)); b.set(1).tube(ring, 0.015, 6, K, PL); for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) b.tube([W(a, 0.2), W(a, 0.97)], 0.013, 5, C.pad, PL); b.tube([[sx - 0.015, y, z + 0.79], [sx + 0.03, y, z + 0.76], [sx + 0.2, y, z + 0.5]], [0.055, 0.045, 0.035], 8, K, PL, true);
  // instrument panel: low towards the door, a hood with dials and lamps in front of the driver, a row of switches under the side window
  b.set(0.75).bbox(sx + 0.10, at(0.62), -hw + 0.35, hw - 0.12, fl + 0.05, z + 0.46, D, PL, 0.05); b.bbox(sx + 0.13, at(0.66), y - 0.40, y + 0.36, z + 0.44, z + 0.76, C.pad, PL, 0.06);
  const P = (a, c) => [sx + 0.124, y + a, z + c], face = (q, mat, col, uv) => b.set(1).quad(...q, [-1, 0, 0], col, mat, uv), U = [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [0, 1, 0, 0]]; face([P(0.29, 0.515), P(-0.31, 0.515), P(-0.31, 0.715), P(0.29, 0.715)], H.DIALS, [1 / 255, 0, 0], U);
  if (!coach) { b.set(0.9).bbox(x - 0.10, sx + 0.12, hi - 0.17, hi, z + 0.40, z + 0.55, D, PL, 0.03); b.quad([x - 0.04, hi - 0.15, z + 0.553], [sx + 0.06, hi - 0.15, z + 0.553], [sx + 0.06, hi - 0.03, z + 0.553], [x - 0.04, hi - 0.03, z + 0.553], [0, 0, 1], [4 / 255, 0, 0], H.DIALS, U); }
  if (s.sec) { /* the ceiling comes down behind the sign, see furnish(); the shelf under the windshield */ } else b.set(0.8).quad([xw, -hi, zc], [at(0.75), -hi, zc - 0.05], [at(0.75), hi, zc - 0.05], [xw, hi, zc], [0, 0, -1], C.wall, PL); if (!s.sec) b.quad([at(0.72), -hi, w1 - 0.02], [at(0.72), hi, w1 - 0.02], [at(0.75), hi, zc - 0.05], [at(0.75), -hi, zc - 0.05], [-1, 0, 0], D, PL); // the case of the destination sign above the windshield
  b.set(1).box(at(0.86), at(0.85), 0.12, hi - 0.06, w1 - 0.22, w1 + 0.03, K, PL); b.bbox(at(0.90), at(0.86), -0.86, -0.56, w1 - 0.10, w1 + 0.06, K, H.GLOSS, 0.015); b.quad([at(0.903), -0.57, w1 - 0.09], [at(0.903), -0.85, w1 - 0.09], [at(0.903), -0.85, w1 + 0.05], [at(0.903), -0.57, w1 + 0.05], [-1, 0, 0], C.white, H.MIRROR); // sun visor, the mirror for looking back
  const xs = at(coach ? 1.9 : s.sec ? 1.52 : 1.02), z1 = zc - 0.055, z0 = z1 - 0.15; b.box(xs, xs + 0.07, -0.47, 0.47, z0, z1, K, H.GLOSS); face([[xs - 0.004, 0.43, z0 + 0.028], [xs - 0.004, -0.43, z0 + 0.028], [xs - 0.004, -0.43, z1 - 0.028], [xs - 0.004, 0.43, z1 - 0.028]], M.DEST, [0, 1, 0], [[-0.43, -0.047, 0.43, 0.047], [0.43, -0.047, 0.43, 0.047], [0.43, 0.047, 0.43, 0.047], [-0.43, 0.047, 0.43, 0.047]]);
  // fare box with its steel case, reader for cards and phones on a stalk
  const xb = at(coach ? 1.30 : 1.36), yb = coach ? -0.05 : -0.08; b.set(0.9).bbox(xb - 0.12, xb + 0.12, yb - 0.13, yb + 0.12, fl, fl + 0.86, C.steel, M.RSTEEL, 0.02); b.set(1).bbox(xb - 0.145, xb + 0.145, yb - 0.16, yb + 0.14, fl + 0.86, fl + 1.05, C.rim, PL, 0.03); b.bbox(xb - 0.06, xb + 0.06, yb - 0.08, yb + 0.02, fl + 1.05, fl + 1.085, C.steel, H.RIM, 0.012);
  b.quad([xb - 0.08, yb - 0.163, fl + 0.915], [xb + 0.08, yb - 0.163, fl + 0.915], [xb + 0.08, yb - 0.163, fl + 0.985], [xb - 0.08, yb - 0.163, fl + 0.985], [0, -1, 0], [2 / 255, 0, 0], H.DIALS, U);
  const xo = xb + 0.27, yo = yb - 0.13; b.tube([[xo, yo + 0.05, z + 0.40], [xo, yo + 0.05, fl + 0.98], [xo, yo + 0.01, fl + 1.06]], 0.02, 7, K, PL); b.bbox(xo - 0.075, xo + 0.075, yo - 0.03, yo + 0.012, fl + 1.00, fl + 1.24, K, H.GLOSS, 0.018); b.quad([xo - 0.055, yo - 0.033, fl + 1.045], [xo + 0.055, yo - 0.033, fl + 1.045], [xo + 0.055, yo - 0.033, fl + 1.205], [xo - 0.055, yo - 0.033, fl + 1.205], [0, -1, 0], [3 / 255, 0, 0], H.DIALS, U);
  if (coach) return;
  // the wall behind the driver and the door beside it: panels below, clear shields above
  const ya = 0.14, xa = at(1.60), top = fl + 1.80, bar = (p, r = 0.016, c = K) => b.set(1).tube(p, r, 6, c, H.GLOSS), pane = (q, f) => g.set(1).quad(...q, f, [0.94, 1, 0], 0);
  b.set(0.9).box(xw - 0.03, xw, ya, hi, fl, fl + 1.02, D, PL); b.box(xw - 0.03, xw, ya, hi, zc - 0.30, zc - 0.01, D, PL); for (const q of [ya, hi - 0.035]) b.box(xw - 0.033, xw + 0.003, q, q + 0.035, fl + 1.02, zc - 0.30, K, H.GLOSS); bar([[xw - 0.015, ya, fl + 1.03], [xw - 0.015, hi, fl + 1.03]]); pane([[xw - 0.015, ya + 0.03, fl + 1.03], [xw - 0.015, hi - 0.03, fl + 1.03], [xw - 0.015, hi - 0.03, zc - 0.30], [xw - 0.015, ya + 0.03, zc - 0.30]], [-1, 0, 0]);
  b.set(1); for (const [n, za, h] of [[3, fl + 0.52, 0.30], [9, zc - 0.275, 0.235]]) b.quad([xw - 0.034, hi - 0.24, za], [xw - 0.034, hi - 0.24 - h * 2, za], [xw - 0.034, hi - 0.24 - h * 2, za + h], [xw - 0.034, hi - 0.24, za + h], [-1, 0, 0], C.white, H.ADS, U.map(([u, v]) => [n + 0.001 + u * 0.998, v, 0, 0])); // notices
  b.set(0.9).box(xw, xa, ya - 0.012, ya + 0.012, fl + 0.03, fl + 0.94, C.cab2, PL); b.bbox(xa - 0.16, xa - 0.05, ya - 0.035, ya + 0.02, fl + 0.80, fl + 0.86, C.steel, H.RIM, 0.01); bar([[xw, ya, fl + 0.95], [xa, ya, fl + 0.95]]); bar([[xa, ya, fl], [xa, ya, top - 0.06], [xa - 0.05, ya, top], [xw, ya, top]], 0.014); pane([[xw, ya, fl + 0.95], [xa, ya, fl + 0.95], [xa, ya, top], [xw, ya, top]], [0, -1, 0]);
  bar([[xw - 0.03, ya - 0.04, fl], [xw - 0.03, ya - 0.04, zc - 0.02]], 0.017, C.yellow); bar([[at(0.80), -0.30, z + 0.46], [at(0.82), -0.30, fl + 0.96], [xb + 0.10, -0.30, fl + 0.98], [xb - 0.06, -0.27, fl + 0.72], [xb - 0.06, yb - 0.10, fl + 0.70]], 0.015, C.yellow);
  b.set(0.9).quad([xw - 0.12, -hi, fl + 0.006], [xw - 0.03, -hi, fl + 0.006], [xw - 0.03, ya, fl + 0.006], [xw - 0.12, ya, fl + 0.006], [0, 0, 1], C.yellow, PL); // nobody stands in front of this line
}

function front(b, g, s, m, at, sec, xf) {
  const hw = s.w / 2, X = at(0) - 0.03, kind = s.front, Ht = s.h, coach = !!s.floor, round = kind === 'lf' || kind === 'mci';
  const f = new Face(b, { f: (y, z) => X - s.lean * lean(z, 0.75, Ht, 1.25) - s.plan * Math.pow(Math.min(1, Math.abs(y) / hw), 3.4) - 0.04 * lean(1.2 - z, 0, 0.9, 1), dir: 1, sec, zb: s.skirt, zt: Ht }), w = (z) => halfWidthAt(sec, z) * 0.985;
  const [w0, w1] = s.ws, [s0, s1] = s.sign, q = hw - 0.13, gap = kind === 'coach' ? 0.012 : 0.03, H1 = [{ y0: gap, y1: q, z0: w0, z1: w1 }, { y0: -q, y1: -gap, z0: w0, z1: w1 }], zA = w0 - 0.05, zB = Math.min(Ht - 0.08, s1 + 0.07);
  const ys = [0, gap, 0.2, 0.42, 0.64, 0.84, 1.0, q, hw - 0.055, hw], zs = [s.skirt, 0.5, 0.7, 0.85, zA, w0, ...[0.2, 0.4, 0.6, 0.8].map((t) => w0 + (w1 - w0) * t), w1, s0, s1, zB]; for (const p of sec) if (p[1] > w1 - 0.3) zs.push(p[1]);
  let zz = [...new Set(zs.map((z) => +z.toFixed(3)))].sort((a, e) => a - e).filter((z) => z <= Ht); zz = zz.filter((z, i) => i === 0 || z - zz[i - 1] > 0.012 || z === w0 || z === w1); for (const h of H1) { h.y0 = +h.y0.toFixed(4); h.y1 = +h.y1.toFixed(4); }
  b.set(1); skinCut(f, ys, zz, H1, (y, z) => (z > zA && z < zB && Math.abs(y) < hw - 0.055 ? { col: C.black, mat: H.GLOSS } : { col: FRONT, mat: M.BUS }), () => ({ col: SIDE, mat: M.BUS }), xf);
  for (const h of H1) faceWindow(f, g, h, round ? 0.18 : 0.07, 0.72, C.black, H.GLOSS, 0.012, 0.012, 4);
  const PL = H.PLASTIC, tubeOn = (pts, off, r, col, mat) => b.tube(pts.map(([y, z]) => f.P(y, z, off)), r, 6, col, mat);
  for (const t of [-1, 1]) { const y0 = t < 0 ? -0.62 : 0.30, y1 = y0 + 0.38; tubeOn([[y0, w0 - 0.02], [(y0 + y1) / 2, w0 + 0.30], [y1 - 0.02, w0 + 0.50]], 0.025, 0.010, C.black, PL); tubeOn([[y1 - 0.30, w0 + 0.12], [y1 + 0.10, w0 + 0.74]], 0.010, 0.009, C.black, H.RUBBER); }
  const sw = Math.min(1.02, w(s1) - 0.16); f.patch(-sw, sw, s0, s1, 0.004, C.black, M.DEST, 10, 2);
  // bumper with fog lamps, plate
  const B = (z, o) => { const r = []; for (let i = 0; i <= 14; i++) { const y = -(hw - 0.02) + (2 * (hw - 0.02) * i) / 14; r.push(f.P(y, z, o)); } return r; }, z0 = s.skirt - 0.03, z1 = s.skirt + 0.27; for (const [a, oa, c, oc] of [[z0, 0, z0 + 0.03, 0.055], [z0 + 0.03, 0.055, z1 - 0.10, 0.07], [z1 - 0.10, 0.07, z1 - 0.02, 0.05], [z1 - 0.02, 0.05, z1, 0]]) b.strip(B(a, oa), B(c, oc), C.bumper, PL, false);
  b.strip(B(z1 - 0.13, 0.072), B(z1 - 0.115, 0.072), C.black, PL, false); f.patch(-0.16, 0.16, s.skirt + 0.04, s.skirt + 0.20, 0.074, [0.90, 0.91, 0.93], PL);
  const lens = (y, z, r, t = H.LENS) => lampOn(f, y, z, r, t), small = (y, z, a, e, t) => { f.patch(y - a - 0.012, y + a + 0.012, z - e - 0.012, z + e + 0.012, 0.004, C.black, H.GLOSS); f.patch(y - a, y + a, z - e, z + e, 0.009, [1, 0, 0], t); };
  for (const t of [1, -1]) {
    const y = t * (hw - 0.34);
    if (coach) { f.patch(y - 0.26, y + 0.26, 0.74, 1.02, 0.003, C.dark, M.RPAINT, 4, 2); lens(y - 0.12, 0.88, 0.088); lens(y + 0.12, 0.88, 0.088); small(y, 1.06, 0.18, 0.018, H.LENSA); }
    else { f.patch(y - 0.25, y + 0.25, 0.64, 0.92, 0.003, C.dark, M.RPAINT, 4, 2); lens(y - 0.115, 0.78, 0.085); lens(y + 0.105, 0.78, 0.085); small(y, 0.615, 0.20, 0.016, H.LENSA); }
    small(t * 0.95 * (w(Ht - 0.12) - 0.08), Ht - 0.12, 0.05, 0.014, H.LENSA);
    const zm = coach ? 2.25 : 1.92, p = f.P(t * (hw - 0.12), coach ? 2.95 : 2.42), xm = p[0] + 0.30, ym = t * (hw + 0.17), arm = [p, [p[0] + 0.18, t * (hw + 0.02), p[2] + 0.05], [xm, ym, p[2] - 0.02], [xm, ym, zm + 0.18]]; b.tube(arm, 0.018, 7, C.black, PL); b.bbox(xm - 0.055, xm + 0.075, ym - 0.125, ym + 0.125, zm - 0.24, zm + 0.22, C.black, H.GLOSS, 0.03);
    for (const [za, zb] of [[-0.05, 0.20], [-0.215, -0.07]]) b.quad([xm - 0.059, ym - 0.10, zm + za], [xm - 0.059, ym + 0.10, zm + za], [xm - 0.059, ym + 0.10, zm + zb], [xm - 0.059, ym - 0.10, zm + zb], [-1, 0, 0], C.white, H.MIRROR);
  }
  if (!coach) rack(b, s, X);
  for (const y of [-0.15, 0, 0.15]) small(y, Math.min(Ht - 0.07, s1 + 0.10), 0.03, 0.012, H.LENSA);
  f.patch(-0.13, 0.13, 0.70, 0.96, 0.004, badge, M.DECAL, 2, 2); f.digits(-0.62, w0 - 0.24, 0.12, 4, 0.004, C.black, 1);
}
/** Bike rack for two, folded up against the front; shown on routes that have it. */
function rack(b, s, X) {
    const x0 = X + 0.10, x1 = X + 0.24, z0 = s.skirt + 0.20, z1 = z0 + 0.74, R = 0.016, st = C.grey, t = (p) => b.tube(p, R, 6, st, H.POLE); b.set(1, KIND.RACK);
    for (const y of [-0.62, -0.21, 0.21, 0.62]) t([[x0, y, z0], [x1 - 0.03, y, z0 + 0.05], [x1, y, z1]]); for (const [z, x] of [[z0, x0], [z1, x1], [z0 + 0.36, x1 - 0.02]]) t([[x, -0.66, z], [x, 0.66, z]]);
    for (const y of [-0.42, 0.42]) { b.bbox(x1 - 0.015, x1 + 0.02, y - 0.055, y + 0.055, z0 + 0.10, z1 - 0.06, C.dark, H.PLASTIC, 0.01); b.tube([[x1 + 0.03, y - 0.10, z0 + 0.12], [x1 + 0.05, y - 0.10, z0 + 0.55], [x1 + 0.03, y - 0.02, z0 + 0.60]], 0.012, 6, C.yellow, H.GLOSS); }
    for (const y of [-0.35, 0.35]) b.bbox(X - 0.02, x0 + 0.03, y - 0.03, y + 0.03, z0 - 0.05, z0 + 0.03, C.dark, H.CAST, 0.01); b.set(1);
}
function rear(b, g, s, m, at, sec, xr, L) {
  const hw = s.w / 2, X = at(L), Ht = s.h, coach = !!s.floor, f = new Face(b, { f: (y, z) => X + 0.10 * lean(z, 1.4, Ht, 1.6) + 0.12 * Math.pow(Math.min(1, Math.abs(y) / hw), 4), dir: -1, sec, zb: s.skirt, zt: Ht });
  const zz = [s.skirt, 0.6, 0.9, 1.2, 1.45, 1.8, 2.1, 2.4]; for (const p of sec) if (p[1] > 2.45) zz.push(p[1]); b.set(1); skinCut(f, [0, 0.3, 0.6, 0.85, 1.05, hw - 0.05, hw], [...new Set(zz.map((z) => +z.toFixed(3)))].sort((a, e) => a - e), [], () => ({ col: REAR, mat: M.BUS }), () => ({ col: SIDE, mat: M.BUS }), xr);
  f.patch(-0.84, 0.84, 0.62, 1.44, 0.004, C.dark, H.PLASTIC, 6, 3); f.patch(-0.78, 0.78, 0.68, 1.02, 0.009, [0, 0, 0], M.GRILLE, 6, 2); f.patch(-0.78, 0.78, 1.08, 1.38, 0.009, [0, 0, 0], M.GRILLE, 6, 2); for (const y of [-0.7, 0.7]) b.box(X - 0.03, X, y - 0.05, y + 0.05, 1.03, 1.07, C.grey, H.POLE);
  if (coach || m.shape === 'orion') f.patch(-0.85, 0.85, Ht - 1.42, Ht - 0.72, 0.006, C.black, H.OPGLASS, 6, 3);
  f.patch(-0.46, 0.46, Ht - 0.59, Ht - 0.31, 0.006, C.black, H.GLOSS, 4, 2); f.patch(-0.42, 0.42, Ht - 0.56, Ht - 0.34, 0.011, [0.5, 0, 0], M.DEST, 4, 2);
  const B = (z, o) => { const r = []; for (let i = 0; i <= 12; i++) r.push(f.P(-(hw - 0.03) + (2 * (hw - 0.03) * i) / 12, z, o)); return r; }, z0 = s.skirt - 0.03, z1 = s.skirt + 0.26; for (const [a, oa, c, oc] of [[z0, 0, z0 + 0.03, 0.055], [z0 + 0.03, 0.055, z1 - 0.04, 0.065], [z1 - 0.04, 0.065, z1, 0]]) b.strip(B(a, oa), B(c, oc), C.bumper, H.PLASTIC, false);
  const small = (y, z, a, e, t) => { f.patch(y - a - 0.012, y + a + 0.012, z - e - 0.012, z + e + 0.012, 0.004, C.black, H.GLOSS); f.patch(y - a, y + a, z - e, z + e, 0.009, [1, 0, 0], t); };
  for (const t of [1, -1]) { const y = t * (hw - 0.17); lampOn(f, y, 1.36, 0.066, H.LENSR); lampOn(f, y, 1.18, 0.066, H.LENSR); lampOn(f, y, 1.00, 0.066, H.LENSA); lampOn(f, y, 0.82, 0.05, H.OPGLASS); small(t * (hw - 0.42), Ht - 0.42, 0.08, 0.02, H.LENSR); } small(0, Ht - 0.24, 0.16, 0.014, H.LENSR);
  f.digits(0.42, s.skirt + 0.10, 0.13, 4, 0.070, C.white); f.patch(-1.12, -0.90, Ht - 0.98, Ht - 0.76, 0.004, decal('mta'), M.DECAL); f.patch(-0.50, -0.18, s.skirt + 0.07, s.skirt + 0.21, 0.068, [0.90, 0.91, 0.93], H.PLASTIC);
}
