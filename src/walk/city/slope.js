// Houses on a slope. The house itself stands level at the height of its door; what touches the sidewalk does not: every shop has its own threshold on the ground before it, a stoop has as many steps as the sidewalk below it asks for, a fence goes down the street in level pieces.
// w.g(x, z) = the ground in the coordinates of one wall (x along, z out), in metres over the ground at the door of the house. Without the hills there is no w.g and nothing here is called.
const { max, min, abs, round, ceil } = Math;
const DOWN = 30; // the Bronx has houses with a street 13 m under their door
export const FOOT = 0.45; // so far a kerb, a cheek or a plinth goes on below the ground at its middle

/** ground(x, y): height over the sea at a place of the chunk. */
export function stand(h, ground) { const base = h.b.foot?.base; if (base === undefined || !ground) return; for (const w of h.walls) w.g = (x, z = 0.4) => { const v = ground(w.ax + w.tx * x + w.ty * z, w.ay + w.ty * x - w.tx * z) - base; return v === v ? max(-DOWN, min(DOWN, v)) : 0; }; h.under = (x, y) => { const v = ground(x, y) - base; return v === v ? max(-DOWN, min(DOWN, v)) : 0; }; /* the same for any place of the chunk */ }

const GOODS = /^(crate|bucket|fir|aframe|hatch|bollard)$/, STAYS = /^(canopy|string|wreath|goose|blade|bracket|awning|awningBox)$/;
const STAND = 2.05, STEP = 0.25, HIGH = 1; // so much a door is high at least; so far one steps down over a threshold; from here on a front goes down with its sidewalk instead of having a flight before it
const BY = /^(intercom|bells|lantern|meter|tap|eye)$/, SHOP = /^(blade|goose|alarm|vent|eye|awning|awningBox)$/, WIDE = /^(cables|balcony|fe|feLast)$/, LONG = /^(column|post|pillar|pipe|drain|bar|conduit|gooseneck)/;
/** In which of its m bays a shop has its door: where the grammar puts it, but on a hill at the end of the front where the sidewalk is level with the floor, if that is much nearer. The sills of the other windows run out into the slope. */
export function along(g, x, q, m, k) { if (!g || m < 2) return k; const at = (i) => abs(g(x + (i + 0.5) * q)), c = g(x + (k + 0.5) * q); if (c > -0.35 && c < 0.6) return k; let b = k, v = at(k) - STEP; for (const i of [0, m - 1]) if (at(i) < v) { v = at(i); b = i; } return b; }
/** The layout of a wall (grammar.js) with the foot of each opening put on the ground before it. Where the ground hardly rises or falls the head of the opening stays, for the floor above is level, and the opening itself gives way by a seventh at most; what is left over becomes a step. A garage door may get lower than a door for people.
 * Where the ground climbs past that, the whole front goes up with it, floor, head, sign and all, as the shops of a steep street stand one step higher than the other: the windows of the storey above get shorter or make room. Where the wall is too low for it the wall is built up over that one front. Where the ground falls away the front goes down in the same way. No shop and no way into a house is ever closed; only a gate or a back door that would open on the edge of a retaining wall is left out.
 * slopes: [x0, x1, foot, head, 0, head on level ground, top of the sign] of what does not begin at 0; deep: so far down the wall has to go; raise: [x0, x1, top] of the pieces of wall that are built up. */
export function slope(o, w) {
  if (!w.g || w.from) return o; const S = (o.slopes = []), M = [], shut = [], roof = (a, c) => { let t = 1e9; for (const s of w.strips || []) if (s[0] < c - 0.05 && s[1] > a + 0.05) t = min(t, s[2]); return t; }, D0 = o.doorAt; o.raise = [];
  o.holes = o.holes.map((q) => {
    const [x0, y0, x1, H] = q, main = D0 && D0.x > x0 && D0.x < x1 && abs(D0.y - y0) < 0.02, way = main || y0 > 0.011 && o.stoops.some((s) => s.x > x0 && s.x < x1 && abs(s.rise - y0) < 0.05); const shop = y0 < 0.011 && o.shops.find((s) => abs(s.x - x0) < 0.05); if (y0 > 0.011 && !way || H - y0 < 1.69 && !shop) return q; const at = shop ? shop.door : main ? D0.x : (x0 + x1) / 2, g = w.g(at), far = w.g(at, 1.2), G = way || far - g > HIGH ? max(g, far) : g; /* a retaining wall right before the house: one comes from beyond it */ if (!shop && !way && g - far > HIGH) { shut.push(q); return null; } if (y0 > 0.011 ? G - y0 < 0.3 : abs(G) < 0.05) return q;
    let z = max(-0.14 * H, min(max(0, min(0.16 * H, H - (x1 - x0 > 2.2 ? (shop ? STAND : 1.85) : 2.3)), H - 2.21), G)), top = H; const board = shop ? shop.fascia : 0.3; if (y0 > 0.011) z = y0;
    if (G - z > STEP && !(y0 <= 0.011 && H - G >= STAND) || G < -HIGH && y0 <= 0.011) { // the whole front goes with the ground
      z = G; const tall = shop ? max(2.2, H) : H - y0; top = G + tall; let b = board; if (G > 0) { const t = roof(x0, x1) - 0.2; if (top + b > t && shop) b = max(0.45, t - top); if (top + b > t) top = max(G + min(tall, 2.4), t - b); if (top + b > t) o.raise.push([max(0, x0 - 0.12), min(w.L, x1 + 0.12), top + b + 0.1]); } if (z > -0.3 && z < -0.1) z = -0.3; M.push({ x0, x1, z, top, H, y0, d: top - H, b: board, T: top + b, shop, way, main }); if (shop) shop.fascia = b; S.push([x0, x1, z, top, 0, H, top + b]); const e = [x0, z, x1, top]; e.up = true; if (shop) { shop.z = z; shop.h = shop.y = top - z; } return e;
    } else { if (G - z > STEP) z = G; if (z > -0.3 && z < -0.1) z = z < -0.2 ? -0.3 : -0.1; /* -.2 is the mark of a foot that the shader lets down to the ground */ S.push([x0, x1, z, H, 0, H, H]); if (z - g > 0.05 && far - g <= HIGH /* before a retaining wall no steps: they would lead down into the gap and through the wall, and one comes from beyond it */) o.stoops.push({ x: at, w: min(x1 - x0, shop ? 1.5 : x1 - x0 + 0.3), rise: z, platform: 0.5, porch: false, steps: 1, side: 'open', rail: z - g > 0.75 ? 'tube' : '', no: 0.5, most: 1.6 }); }
    if (shop) { shop.z = z; shop.h = shop.y = top - z; } return [x0, z, x1, top];
  }).filter(Boolean);
  if (shut.length) { const gone = (x, y) => shut.some((s) => x > s[0] - 0.06 && x < s[2] + 0.06 && y < s[3] + 0.5); o.lights = o.lights.filter((l) => !gone(l[0], l[1])); o.marks = o.marks.filter((m) => !gone(m.x, m.y)); o.stoops = o.stoops.filter((s) => !gone(s.x, 0)); for (const p of o.parts) if (!LONG.test(p.p) && !WIDE.test(p.p) && gone(p.x, p.y)) p.y = 1e6; }
  for (const m of M) moved(o, w, m); if (M.some((m) => m.z < 0)) { let d = 0; for (let x = 0; x <= w.L + 1; x += 2) d = min(d, w.g(min(x, w.L))); o.deep = min(d, ...M.map((m) => m.z)) - 0.5; }
  const of = (x) => S.find((s) => x > s[0] && x < s[1]) || S.find((s) => x > s[0] - 0.12 && x < s[1] + 0.12);
  for (const p of o.parts) {
    if (p.y > 1e5) continue; if (GOODS.test(p.p)) { p.y += w.g(p.x, (p.z || 0) + 0.3); continue; } if (p.p === 'canopy') { const d = w.g(p.x, max(1, p.d || 1) - 0.2); p.h -= d; continue; } if (STAYS.test(p.p) || p.with) continue;
    const s = of(p.x); if (s && s[3] === s[5] && p.y < s[3] * 0.6) { const k = (s[3] - s[2]) / s[3], y = s[2] + p.y * k, t = p.y + p.h; p.h = (t <= s[3] + 0.03 ? s[2] + t * k : t) - y; p.y = y; } else if ((!s || s[3] !== s[5]) && /^(column|post|pillar|pipe|drain)/.test(p.p) && p.y > -0.05 && p.y <= 0.011 && p.h > 0.5) { const d = min(0, w.g(p.x, p.z || 0.1)) - 0.06; p.y += d; p.h -= d; }
  }
  if (D0 && !D0.y && !M.some((m) => m.main)) { const s = of(D0.x); if (s) { D0.h = s[3] - s[2]; D0.y = s[2]; } }
  return o;
}
/** One front that goes up or down with its sidewalk: m = { x0, x1, z floor, top head, H and y0 the same on level ground, d how far the head goes, T top of its sign }. What belongs to it goes with it. Above, a window that the sign would cover begins over it, or goes when too little would be left; ledges are cut. */
function moved(o, w, m) {
  const { x0, x1, z, top, H, y0, d, T, b } = m, k = (top - z) / (H - y0), up = d > 0.02, has = (x, r = 0.08) => x > x0 - r && x < x1 + r, own = m.shop ? H + 0.96 : H + 0.35, away = (p) => { p.y = 1e6; }; let porch = NaN;
  for (const p of o.parts) {
    if (p.y > 1e5 || p.with || GOODS.test(p.p) || LONG.test(p.p) || WIDE.test(p.p)) continue; const mine = has(p.x) && (p.y < own - 0.001 || m.shop && SHOP.test(p.p) && p.y < H + 2) || m.way && BY.test(p.p) && has(p.x, 0.65) && p.y < H + 0.3; if (!mine || !m.shop && !m.way && !has(p.x, -0.05)) continue; p.with = true;
    if (p.p === 'canopy') { p.with = false; p.y += d; p.h += d; } else if (BY.test(p.p) && !m.shop) p.y += z - y0; else if (p.y >= y0 + (H - y0) * 0.6 || STAYS.test(p.p) && p.p !== 'string') p.y += d; else { const y = z + (p.y - y0) * k, t = p.y + p.h; p.h = (t <= H + 0.03 ? z + (t - y0) * k : t + d) - y; p.y = y; }
  }
  for (const r of o.runs) if (r.kind === 'fascia' && m.shop && has(r.x + r.w / 2, 0)) { r.y += d; r.with = true; } for (const q of o.marks) if (has(q.x, 0) && q.y < own + 0.3) q.y += d; for (const l of o.lights) if (has(l[0], 0) && l[1] < own) l[1] += d; for (const s of o.stoops) if (has(s.x, 0) && y0 > 0.011) s.rise = z; if (m.main) { o.doorAt.y = z; o.doorAt.h = top - z; } if (m.way && z > y0 && o.porch && has((o.porch.x0 + o.porch.x1) / 2, (o.porch.x1 - o.porch.x0) / 2)) { const P = o.porch, e = z - y0; o.porch = { ...P, up: P.up + e, yF: P.yF + e, yR: P.yR + e, yT: P.yT + e, ...(P.door ? { door: [P.door[0], P.door[1], P.door[2] + e] } : null) }; porch = P.D; for (const q of o.bands) if (q[4] === P.D && q[0] > P.x0 - 0.1 && q[0] + q[2] < P.x1 + 0.1) { if (q[1] < 0) q[3] += e; else q[1] += e; } }
  for (const p of o.parts) if (/^column/.test(p.p) && has(p.x, 0.2) && p.y < 0.011 && p.h < T - p.y) p.h = max(p.h, top + 0.02); if (!up) return; const E = T + 0.12;
  // the storeys above
  o.holes = o.holes.filter((q) => {
    if (q.up || q[1] < H + 0.05 || q[1] >= E || q[0] > x1 - 0.04 || q[2] < x0 + 0.04) return true; const stay = q[3] - E >= 0.8, c = (q[0] + q[2]) / 2, r = (q[2] - q[0]) / 2 + 0.32, e = E - q[1];
    for (const p of o.parts) { if (p.y > 1e5 || p.with || LONG.test(p.p) || WIDE.test(p.p) || abs(p.x - c) > r || p.y < q[1] - 0.7 || p.y > q[3] + 0.35) continue; if (!stay) { away(p); continue; } const t = p.y + p.h; if (p.y >= E || p.p === 'arch' || p.p === 'voussoir') continue; if (t > q[1] + 0.8 * (q[3] - q[1]) && !/^(ac|planter|wreath)$/.test(p.p)) { p.h -= e; if (p.h < 0.3) away(p); } p.y += e; }
    if (stay) q[1] = E; return stay;
  });
  for (const p of o.parts) { if (p.y > 1e5 || p.with) continue; const wide = WIDE.test(p.p) || LONG.test(p.p) && !/^(column|pipe|drain)/.test(p.p); if (!wide || p.y >= T || p.y < H - 0.5 && !/^(bar|post)/.test(p.p)) continue; const fe = /^fe/.test(p.p), a = fe ? p.x : p.x - p.w / 2, c = a + p.w; if (a > x1 - 0.03 || c < x0 + 0.03 || p.y + p.h < z) continue; if (LONG.test(p.p)) { const t = p.y + p.h; if (t - T < 0.4) away(p); else { p.y = T; p.h = t - T; } } else if (p.p === 'cables' && max(x0 - a, c - x1) > 0.6) { const l = x0 - a > c - x1, n0 = l ? a : x1 + 0.06, n1 = l ? x0 - 0.06 : c; p.x = (n0 + n1) / 2; p.w = n1 - n0; } else away(p); }
  const cut = (r) => { if (r.with || r.y + r.h < z || r.y >= T || r.x > x1 - 0.02 || r.x + r.w < x0 + 0.02) return [r]; const q = []; if (x0 - 0.08 - r.x > 0.2) q.push({ ...r, w: x0 - 0.08 - r.x }); if (r.x + r.w - x1 - 0.08 > 0.2) q.push({ ...r, x: x1 + 0.08, w: r.x + r.w - x1 - 0.08 }); return q; }; o.runs = o.runs.flatMap(cut);
  o.bands = o.bands.flatMap((q) => (q[4] === porch || q[1] >= T || q[1] + q[3] < z || q[0] > x1 - 0.02 || q[0] + q[2] < x0 + 0.02 ? [q] : q[1] + q[3] - T > 0.2 ? [[q[0], T, q[2], q[1] + q[3] - T, ...q.slice(4)]] : []));
}
/** The pieces of a wall with those that are built up over a front that stands too high for it: [from, to, roof line], as w.strips. p: height of the parapet over it. */
export function built(o, w, p) { let l = w.strips; for (const [a, c, t] of o?.raise || []) l = l.flatMap(([x, y, z]) => (z + p >= t || x > c - 0.01 || y < a + 0.01 ? [[x, y, z]] : [...(a - x > 0.02 ? [[x, a, z]] : []), [max(a, x), min(c, y), t - p], ...(y - c > 0.02 ? [[c, y, z]] : [])])); return l; }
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
