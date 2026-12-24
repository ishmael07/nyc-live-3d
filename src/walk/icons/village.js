// Washington Square Arch and the Flatiron Building. Sizes: Landmarks Preservation Commission reports and the Wikipedia articles; outlines: city building footprints.
// Every model works in its own frame: x along the main front, y into the building, z up from the sidewalk; at = where that frame sits [x, y, angle].
import { Mason, surface, sculpt, decal, letters, grow, rect, arcPts, lerp, TAU } from './kit.js';

const TAUH = Math.PI;
const MARBLE = { tone: 31, c: '#cdc7bb', layer: 3, block: [1.5, 0.62], jw: 0.005, vary: 0.05, relief: 0.8, rough: 0.9, soot: 0.5 };

// ---------------------------------------------------------------- Washington Square Arch, 1892: 23 m high, opening 9.1 m wide and 14.3 m high
const washington = (hat) => [ // a cloaked man of stone, 3.6 m: boots, coat, cape, head
  ['rod', -0.28, 0, 0.1, -0.24, 0, 1.6, 0.17, 0.24], ['rod', 0.3, -0.12, 0.1, 0.24, 0, 1.6, 0.17, 0.24], ['rod', -0.28, -0.2, 0.09, -0.28, 0.05, 0.1, 0.13, 0.15], ['rod', 0.32, -0.36, 0.09, 0.3, -0.08, 0.1, 0.13, 0.15],
  ['rod', 0, 0.02, 1.35, 0, 0, 2.5, 0.42, 0.44], ['egg', 0, 0, 2.62, 0.62, 0.34, 0.36], ['rod', -0.44, 0.12, 0.9, -0.5, 0.1, 2.6, 0.26, 0.2], ['rod', 0.46, 0.14, 0.7, 0.5, 0.1, 2.6, 0.3, 0.2], ['rod', 0, 0.26, 0.5, 0, 0.2, 2.6, 0.42, 0.3],
  ['rod', -0.56, -0.02, 2.62, -0.62, -0.18, 1.95, 0.17, 0.14], ['rod', -0.62, -0.18, 1.95, -0.2, -0.46, 1.9, 0.13, 0.11], ['rod', 0.58, -0.02, 2.62, 0.66, -0.16, 1.95, 0.17, 0.14], ['rod', 0.66, -0.16, 1.95, 0.28, -0.46, 1.78, 0.13, 0.11],
  ['rod', 0, 0, 2.86, 0, -0.02, 3.05, 0.14, 0.13], ['egg', 0, -0.04, 3.2, 0.17, 0.2, 0.23], ['rod', 0.02, -0.5, 0.1, 0.02, -0.5, 1.85, 0.05, 0.05], ...(hat ? [['egg', 0, -0.02, 3.36, 0.36, 0.2, 0.09], ['egg', 0, 0, 3.42, 0.17, 0.18, 0.12]] : [['egg', 0, 0.08, 3.2, 0.2, 0.17, 0.22]]),
];
const victory = [ // a winged figure leaning along the arch, in relief
  ['rod', -0.1, 0, 0, 0.25, 0, 1.0, 0.3, 0.26], ['rod', -0.8, 0, -1.3, -0.1, 0, 0, 0.16, 0.32], ['rod', -1.15, 0, -1.2, -0.25, 0, -0.1, 0.12, 0.28], ['egg', 0.42, 0, 1.45, 0.17, 0.16, 0.21], ['rod', 0.3, 0, 1.0, 0.95, 0, 1.55, 0.12, 0.09], ['rod', 0.95, 0, 1.55, 1.25, 0, 1.95, 0.09, 0.08], ['rod', 0.2, 0, 0.95, 0.85, 0, 0.35, 0.11, 0.09],
  ['egg', -0.55, 0.05, 1.25, 0.95, 0.1, 0.3, 0, -0.9], ['egg', -0.85, 0.06, 0.7, 1.0, 0.09, 0.24, 0, -0.55], ['egg', -0.35, 0.06, 1.75, 0.8, 0.08, 0.22, 0, -1.25], ['egg', 0.75, 0.06, 1.2, 0.5, 0.08, 0.2, 0, 0.9],
];
const eagle = [['egg', 0, -0.1, 0.55, 0.34, 0.3, 0.55], ['egg', 0, -0.22, 1.2, 0.17, 0.2, 0.2], ['rod', 0, -0.36, 1.18, 0, -0.5, 1.1, 0.07, 0.03], ['egg', -0.62, 0, 0.75, 0.32, 0.12, 0.72, 0, -0.5], ['egg', 0.62, 0, 0.75, 0.32, 0.12, 0.72, 0, 0.5], ['rod', -0.16, -0.1, 0.1, -0.2, -0.16, -0.15, 0.12, 0.09], ['rod', 0.16, -0.1, 0.1, 0.2, -0.16, -0.15, 0.12, 0.09], ['egg', 0, 0.02, -0.05, 0.2, 0.1, 0.35]];

function arch(M) {
  const st = surface('arch marble', MARBLE), sm = surface('arch smooth', { ...MARBLE, block: [0, 0], jw: 0, vary: 0, soot: 0.55 }), cof = surface('arch coffers', { ...MARBLE, block: [0, 0], jw: 0, carve: ['rosette', 0.798, 0.8, 0.09] }), wr = surface('arch wreath', { ...MARBLE, block: [0, 0], jw: 0, carve: ['wreath', 3.05, 2.2, 0.07] }), lf = surface('arch leaves', { ...MARBLE, block: [0, 0], jw: 0, carve: ['leaves', 0.5, 0.42, 0.05] }), eg = surface('arch egg', { ...MARBLE, block: [0, 0], jw: 0, carve: ['egg', 0.24, 0.22, 0.05] }), tro = surface('arch trophies', { ...MARBLE, block: [0, 0], jw: 0, carve: ['leaves', 1.3, 1.25, 0.12] }), doorS = surface('arch door', { tone: 25, c: '#2c2f2c' }), txt = surface('arch letters', { ...MARBLE, kind: 'decal', joint: '#57524a', win: null });
  const HW = 8.85, D = 2.8, R = 4.57, SP = 9.73, n = M.near;
  // piers up to the springing: a low stepped plinth, plain ashlar, the impost moulding
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -HW : R, x1 = s < 0 ? -R : HW, P = rect(x0, -D, x1, D); M.use(st).sweep(P, [[0.6, 0], [0.6, 0.42], [0.48, 0.45], [0.48, 0.92], [0.4, 1.0], [0.3, 1.04], [0.26, 1.12], [0.12, 1.2], [0, 1.24]], { closed: true, vz: true }); M.wall(x0, -D, x0, D, 1.24, 9.0).wall(x1, D, x1, -D, 1.24, 9.0);
    M.use(sm).sweep(P, [[0, 8.96], [0.06, 9.0], [0.06, 9.22], [0.12, 9.26], [0.12, 9.42], [0.2, 9.46], [0.34, 9.6], [0.38, 9.62], [0.38, 9.78], [0.06, 9.86]], { closed: true }); M.use(st).wall(...(s < 0 ? [x0, D, x0, -D] : [x1, -D, x1, D]), 9.86, 15.6); M.use(st).wall(...(s < 0 ? [x0, D, x0, -D] : [x1, -D, x1, D]), 1.24, 9.0);
  }
  // the two broad faces with the arch between them
  const op = { x: HW, w: R * 2, z0: 1.24, z1: SP, arch: 'round' }, mirror = (L) => L.map((b) => (b[0] === 'rod' ? ['rod', -b[1], b[2], b[3], -b[4], b[5], b[6], b[7], b[8]] : ['egg', -b[1], b[2], b[3], b[4], b[5], b[6], 0, -(b[8] || 0)]));
  const V = n ? [sculpt(victory, { k: 0.14, n: 36 }), sculpt(mirror(victory), { k: 0.14, n: 36 })] : null, EG = n && sculpt(eagle, { k: 0.12, n: 28 });
  for (const back of [0, 1]) M.in(0, 0, 0, back * TAUH, () => {
    const y = -D; M.use(st).pierced(-HW, y, HW, y, 1.24, 15.6, [{ ...op, d: 2 * D, rv: cof, rs: st, skip: back }], { seg: n ? 24 : 10 });
    M.use(sm).surround(-HW, y, HW, y, { ...op, z0: SP + 0.1 }, 0.95, 0.12, { seg: n ? 24 : 10 }); if (n) { M.surround(-HW, y, HW, y, { ...op, z0: SP + 0.1, w: op.w + 1.36 }, 0.27, 0.2, { seg: 24 }); M.use(eg).surround(-HW, y, HW, y, { ...op, z0: SP + 0.1, w: op.w + 0.9 }, 0.2, 0.15, { seg: 24 }); }
    // keystone: a scroll with an eagle on it, wings against the frieze
    const kz = SP + R - 0.1; M.use(lf); const K = (z, w, o) => [[-w, y - o, z], [w, y - o, z], [w, y, z], [-w, y, z]], Q = [[kz - 0.35, 0.42, 0.3], [kz + 0.1, 0.44, 0.52], [kz + 0.6, 0.5, 0.42], [kz + 1.25, 0.58, 0.62], [kz + 1.45, 0.6, 0.74]].map((q) => K(...q)); for (let i = 0; i + 1 < Q.length; i++) for (let k = 0; k < 4; k++) if (k !== 2) M.quad(Q[i][k], Q[i][(k + 1) % 4], Q[i + 1][(k + 1) % 4], Q[i + 1][k]); M.use(sm).quad(...Q[4]).quad(Q[0][3], Q[0][2], Q[0][1], Q[0][0]);
    if (n) { M.in(0, y - 0.42, kz + 1.62, 0, () => M.figure(EG)); for (const s of [-1, 1]) M.in(s * 3.72, y + 0.05, 13.55, 0, () => M.figure(V[s < 0 ? 0 : 1])); }
    // spandrels full of low relief, framed; the piers carry a shield in a wreath
    for (const s of [-1, 1]) { const cx = s * 6.95, F = (x0, x1, z0, z1, id, o = 0.09, t = 0.14) => { M.use(id).quad([x0, y - 0.02, z0], [x1, y - 0.02, z0], [x1, y - 0.02, z1], [x0, y - 0.02, z1], { uv: [[(x0 - x1) / 2, 0], [(x1 - x0) / 2, 0], [(x1 - x0) / 2, z1 - z0], [(x0 - x1) / 2, z1 - z0]] }); M.use(sm).sweep([[x0 - t, y], [x1 + t, y]], [[0, z0 - t], [o, z0 - t], [o, z0], [0, z0]]).sweep([[x0 - t, y], [x1 + t, y]], [[0, z1], [o, z1], [o, z1 + t], [0, z1 + t]]); for (const e of [x0 - t, x1]) M.box(e, y - o, z0, e + t, y, z1, 'btn'); };
      F(cx - 1.25, cx + 1.25, 10.35, 15.05, tro); if (n) { M.use(sm).in(cx, y - 0.02, 12.7, 0, () => { M.push(0, 0, 0, 0, 0, Math.PI / 2); M.turn([[0, 0.3], [0.45, 0.27], [0.62, 0.16], [0.62, 0.1]].reverse(), 20); M.use(lf).turn([[1.12, 0.02], [1.08, 0.14], [0.94, 0.2], [0.8, 0.14], [0.74, 0.04]], 24, { smooth: true }); M.pop(); }); }
      if (back) { const zp = 2.95; M.use(st).box(cx - 1.25, y - 1.55, 0, cx + 1.25, y, zp - 0.3, 'bn'); const pth = [[cx - 1.25, y], [cx - 1.25, y - 1.55], [cx + 1.25, y - 1.55], [cx + 1.25, y]]; M.use(sm).sweep(pth, [[0, zp - 0.36], [0.05, zp - 0.32], [0.16, zp - 0.2], [0.16, zp - 0.06], [0, zp]], { caps: false }).use(st).sweep(pth, [[0.2, 0], [0.2, 0.5], [0.08, 0.6], [0, 0.66]], { caps: false }); M.use(sm).quad([cx - 1.25, y - 1.55, zp], [cx + 1.25, y - 1.55, zp], [cx + 1.25, y, zp], [cx - 1.25, y, zp]);
        F(cx - 1.35, cx + 1.35, zp + 0.15, zp + 4.7, tro, 0.12); if (n) M.use(sm).in(cx, y - 0.82, zp, 0, () => { M.figure(sculpt(washington(s < 0).map((b) => [b[0], ...b.slice(1).map((v, i) => (b[0] === 'egg' && i > 5 ? v : v * 1.12))]), { k: 0.13, n: 46 })); }); else M.use(sm).box(cx - 0.55, y - 1.2, zp, cx + 0.55, y - 0.4, zp + 3.8); }
    }
  });
  if (n) M.use(doorS).quad([-HW - 0.02, 0.45, 0.4], [-HW - 0.02, -0.45, 0.4], [-HW - 0.02, -0.45, 2.4], [-HW - 0.02, 0.45, 2.4]);
  // entablature: architrave, frieze of stars, cornice on dentils and brackets
  const E = rect(-HW, -D, HW, D); M.use(sm).sweep(E, [[0, 15.6], [0.06, 15.62], [0.06, 15.95], [0.12, 15.97], [0.12, 16.35], [0.2, 16.42], [0.2, 16.52], [0.05, 16.54]], { closed: true }); M.use(sm).walls(grow(E, 0.05), 16.54, 17.5);
  const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i & 1 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }, uv = decal('arch stars', 1024, 52, (g, w, h) => { g.fillStyle = '#fff'; g.font = `700 ${h * 0.8}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const k = 27; for (let i = 0; i < k; i++) { const x = ((i + 0.5) * w) / k; if (i % 2 === 0) g.fillText('W', x, h * 0.55); else star(g, x, h / 2, h * 0.4); } });
  for (const a of [0, TAUH]) M.in(0, 0, 0, a, () => M.use(txt).picture(-HW + 0.1, -D - 0.062, 16.62, 2 * HW - 0.2, 0.8, uv));
  M.use(sm).sweep(E, [[0.05, 17.5], [0.12, 17.54], [0.12, 17.64], [0.2, 17.68], [0.2, 17.98], [0.34, 18.02]], { closed: true }); if (n) { for (const [ax, ay, bx, by] of [[-HW, -D, HW, -D], [HW, -D, HW, D], [HW, D, -HW, D], [-HW, D, -HW, -D]]) { M.blocks(ax, ay, bx, by, 17.7, 17.94, 0.16, 0.2, 0.36, 0.2); M.blocks(ax, ay, bx, by, 18.02, 18.24, 0.62, 0.3, 0.74, 0.2); } }
  M.use(sm).sweep(E, [[0.34, 18.02], [0.34, 18.24], [0.92, 18.26], [0.92, 18.44], [1.0, 18.48], [1.12, 18.7], [1.12, 18.78], [0.1, 18.95]], { closed: true });
  // attic: end blocks over the piers, a long inscription between, its own cornice
  const A = rect(-HW + 0.1, -D + 0.1, HW - 0.1, D - 0.1); M.use(sm).sweep(A, [[0.12, 18.9], [0.12, 19.25], [0.04, 19.35], [0, 19.4]], { closed: true }); M.use(st).walls(A, 19.4, 22.0); M.use(sm).sweep(A, [[0, 22.0], [0.08, 22.04], [0.08, 22.16], [0.3, 22.34], [0.42, 22.38], [0.42, 22.56], [0.05, 22.62], [0.05, 23.0]], { closed: true }).cap(grow(A, 0.05), 23);
  const L = [['LET US RAISE A STANDARD TO WHICH THE WISE AND THE HONEST', 'CAN REPAIR · THE EVENT IS IN THE HAND OF GOD', 'WASHINGTON'], ['TO COMMEMORATE THE ONE HUNDREDTH ANNIVERSARY', 'OF THE INAUGURATION OF GEORGE WASHINGTON', 'AS FIRST PRESIDENT OF THE UNITED STATES']];
  for (const a of [0, 1]) M.in(0, 0, 0, a * TAUH, () => { const y = -D + 0.1; for (const s of [-1, 1]) { M.use(st).box(s * 6.75 - 1.9, y - 0.16, 19.4, s * 6.75 + 1.9, y, 22.0, 'btn'); M.use(wr).quad([s * 6.75 - 1.55, y - 0.17, 19.6], [s * 6.75 + 1.55, y - 0.17, 19.6], [s * 6.75 + 1.55, y - 0.17, 21.8], [s * 6.75 - 1.55, y - 0.17, 21.8]); }
    M.use(sm).sweep([[-4.6, y], [4.6, y]], [[0, 19.55], [0.07, 19.57], [0.07, 19.66], [0, 19.68]]).sweep([[-4.6, y], [4.6, y]], [[0, 21.72], [0.07, 21.74], [0.07, 21.83], [0, 21.85]]); L[a].forEach((t, i) => { const w = [9.0, 7.4, i === 2 && !a ? 3.2 : 7.2][i], u = decal(`arch text ${a}${i}`, 1024, 60, letters(t, '600 50px Georgia, "Times New Roman", serif', '#fff', 3)); M.use(txt).picture(-w / 2, y - 0.012, 21.2 - i * 0.62, w, 0.46, u); }); });
  void lf; void lerp; void arcPts; void TAU;
}

export const MODELS = [
  { key: 'arch', bin: 1088400, name: 'Washington Square Arch', at: [-1442.05, -976.2, Math.atan2(-10.5, 16.1)], top: 23, rings: [[[-1448.3, -967.9, -1452.1, -973.9, -1436.05, -984.35, -1432, -978.4]]], build: arch },
];
