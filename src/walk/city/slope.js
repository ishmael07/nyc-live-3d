// Houses on a slope. The house itself stands level at the height of its door; what touches the sidewalk does not: every shop has its own threshold on the ground before it, a stoop has as many steps as the sidewalk below it asks for, a fence goes down the street in level pieces.
// w.g(x, z) = the ground in the coordinates of one wall (x along, z out), in metres over the ground at the door of the house. Without the hills there is no w.g and nothing here is called.
const { max, min, abs, round, ceil } = Math;
export const FOOT = 0.45; // so far a kerb, a cheek or a plinth goes on below the ground at its middle

/** ground(x, y): height over the sea at a place of the chunk. */
export function stand(h, ground) { const base = h.b.foot?.base; if (base === undefined || !ground) return; for (const w of h.walls) w.g = (x, z = 0.4) => { const v = ground(w.ax + w.tx * x + w.ty * z, w.ay + w.ty * x - w.tx * z) - base; return v === v ? max(-9, min(9, v)) : 0; }; h.under = (x, y) => { const v = ground(x, y) - base; return v === v ? max(-9, min(9, v)) : 0; }; /* the same for any place of the chunk */ }

const GOODS = /^(crate|bucket|fir|aframe|hatch|bollard)$/, STAYS = /^(canopy|string|wreath|goose|blade|bracket|awning|awningBox)$/;
/** The layout of a wall (grammar.js) with the foot of each opening put on the ground before it. The head of the opening stays, for the floor above is level; the opening itself gives way by a seventh at most, what is left over becomes a step. A garage door may get lower than a door for people.
 * Up the hill the ground climbs past the ground storey: a shop there keeps as much of its front as stands clear, down to a door of 1.95 m; where less is left the wall is closed, as such houses are built. The way into the house itself is never closed. */
export function slope(o, w) {
  if (!w.g || w.from) return o; const S = (o.slopes = []), shut = [];
  o.holes = o.holes.map((q) => {
    const [x0, y0, x1, H] = q; if (y0 > 0.011 || H < 1.8) return q; const shop = o.shops.find((s) => abs(s.x - x0) < 0.05), at = shop ? shop.door : (x0 + x1) / 2, g = w.g(at); if (abs(g) < 0.05) return q;
    let z = max(-0.14 * H, min(max(0, min(0.16 * H, H - (x1 - x0 > 2.2 ? 1.85 : 2.3)), H - 2.21), g)); if (g - z > 0.25) { if (H - g >= 1.95) z = g; else if (!(w.main && o.doorAt && o.doorAt.x > x0 && o.doorAt.x < x1)) { shut.push([x0, x1, H]); S.push([x0, x1, H - 0.02, H, 1]); return null; } } if (z > -0.3 && z < -0.1) z = z < -0.2 ? -0.3 : -0.1; // -.2 is the mark of a foot that the shader lets down to the ground
    S.push([x0, x1, z, H]); if (z - g > 0.05) o.stoops.push({ x: at, w: min(x1 - x0, shop ? 1.5 : x1 - x0 + 0.3), rise: z, platform: 0.5, porch: false, steps: 1, side: 'open', rail: z - g > 0.75 ? 'tube' : '', no: 0.5, most: 1.6 }); return [x0, z, x1, H];
  }).filter(Boolean);
  if (shut.length) { const gone = (x, y) => shut.some((s) => x > s[0] - 0.06 && x < s[1] + 0.06 && y < s[2] + 1.2); o.shops = o.shops.filter((s) => !gone(s.x + s.w / 2, 0)); o.lights = o.lights.filter((l) => !gone(l[0], l[1])); o.marks = o.marks.filter((m) => !gone(m.x, m.y)); o.runs = o.runs.filter((r) => r.kind !== 'fascia' || !gone(r.x + r.w / 2, 0)); o.stoops = o.stoops.filter((s) => !gone(s.x, 0)); if (o.doorAt && gone(o.doorAt.x, o.doorAt.y || 0)) o.doorAt = undefined; for (const p of o.parts) if (!/^(column|post|pillar|pipe|drain)/.test(p.p) && gone(p.x, p.y)) p.y = 1e6; /* it stays in the list, for the shops count their parts by number */ }
  const of = (x) => S.find((s) => x > s[0] && x < s[1]) || S.find((s) => x > s[0] - 0.12 && x < s[1] + 0.12);
  for (const p of o.parts) {
    if (p.y > 1e5) continue; if (GOODS.test(p.p)) { p.y += w.g(p.x, (p.z || 0) + 0.3); continue; } if (p.p === 'canopy') { const d = w.g(p.x, max(1, p.d || 1) - 0.2); p.h -= d; continue; } if (STAYS.test(p.p)) continue;
    const s = of(p.x); if (s && p.y < s[3] * 0.6) { const k = (s[3] - s[2]) / s[3], y = s[2] + p.y * k, t = p.y + p.h; p.h = (t <= s[3] + 0.03 ? s[2] + t * k : t) - y; p.y = y; } else if (!s && /^(column|post|pillar|pipe|drain)/.test(p.p) && p.y > -0.05 && p.y <= 0.011 && p.h > 0.5) { const d = min(0, w.g(p.x, p.z || 0.1)) - 0.06; p.y += d; p.h -= d; }
  }
  if (o.doorAt && !o.doorAt.y) { const s = of(o.doorAt.x); if (s) { o.doorAt.h = s[3] - s[2]; o.doorAt.y = s[2]; } }
  return o;
}
/** A face whose zero is the ground at one place. What reaches just below it (-.02) goes on down as a foundation. */
export const lifted = (F, dy, foot = FOOT) => { const L = Object.create(F); L.at = (x, y, z, n, slot, u = x, v = y) => F.at(x, (y === -0.02 ? -foot : y) + dy, z, n, slot, u, v); L.quad = (a, b, c, d, slot, uv) => { const f = (p) => [p[0], (p[1] === -0.02 ? -foot : p[1]) + dy, p[2]]; F.quad(f(a), f(b), f(c), f(d), slot, uv); }; L.box = F.box; L.run = F.run; return L; };
/** The stoop as the sidewalk under its last step wants it: null where the ground lies as high as the door. */
export function onto(s, w) {
  const reach = s.porch ? s.platform + 0.3 : min(s.most || 3, s.platform + max(0, s.steps - 1) * 0.26), g = min(w.g(s.x, reach), w.g(s.x, 0.6) + 0.4), dy = max(g, min(0, s.rise) - 2) /* a house high over its street: the flight ends on a wall */, rise = s.rise - dy; if (rise < 0.05) return null;
  return { dy, foot: FOOT + dy - g, s: { ...s, rise, steps: max(1, ceil(rise / 0.205), round(rise / 0.185)) } };
}
/** A fence in level pieces: a new one wherever the sidewalk has gone up or down by a hand's width and a half. */
export function pieces(f, w) {
  const z = f.yard - 0.1, L = f.x1 - f.x0, d = abs(w.g(f.x1, z) - w.g(f.x0, z)), n = max(1, min(Math.floor(L / 1.4), ceil(d / 0.24))), o = []; for (let i = 0; i < n; i++) { const x0 = f.x0 + (L * i) / n, x1 = f.x0 + (L * (i + 1)) / n; o.push({ dy: w.g((x0 + x1) / 2, z), f: { ...f, x0, x1, gate: f.gate === 1 && i || f.gate === 2 && i < n - 1 ? 0 : f.gate, part: i } }); } return o;
}
