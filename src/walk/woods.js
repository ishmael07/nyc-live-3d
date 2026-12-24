// More trees for the parks. The city lists its street trees and those of the small parks; the woods and slopes of the big ones are only outlines on the map.
// Here they are planted by rule, always at the same spots: dense in woods, loose in the rest of a park, none on lawns, fields, paths and water.
const OPEN = new Set(['grass', 'pitch', 'garden', 'playground', 'parking', 'plaza', 'sand', 'track', 'golf', 'cemetery', 'pier', 'rock']), rnd = (a, b, s) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const WOOD = [15, 15, 1, 12, 4, 24, 15, 5], PARK = [4, 1, 15, 14, 12, 5, 4, 24];
const box = (g) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const r = g.rings[0]; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return { g, a, b, c, d }; };
const inside = (B, x, y) => { if (x < B.a || x > B.c || y < B.b || y > B.d) return false; let o = false; for (const r of B.g.rings) for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) if (r[i * 2 + 1] > y !== r[j * 2 + 1] > y && x < ((r[j * 2] - r[i * 2]) * (y - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) o = !o; return o; };

/** land: polygons of the tile; have: trees that stand already (x, y, kind, inches); free(x, y): may something grow here; x0, y0: the tile's corner, so that neighbours fit. Returns more trees in the same form. */
export function plant(land, have, free, size, x0 = 0, y0 = 0) {
  const woods = land.filter((g) => g.k === 'wood' && g.rings?.length).map(box), parks = land.filter((g) => g.k === 'park' && g.rings?.length).map(box), open = land.filter((g) => OPEN.has(g.k) && g.rings?.length).map(box), out = [];
  if (!woods.length && !parks.length) return out; const C = 20, cells = new Map(), key = (x, y) => Math.floor(x / C) * 4096 + Math.floor(y / C), put = (x, y) => { const k = key(x, y), l = cells.get(k); if (l) l.push(x, y); else cells.set(k, [x, y]); };
  for (let i = 0; i < have.length; i += 4) put(have[i], have[i + 1]);
  const crowd = (x, y, gap, most) => { let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get(key(x + a * C, y + b * C)); if (l) for (let i = 0; i < l.length; i += 2) { const d = Math.hypot(l[i] - x, l[i + 1] - y); if (d < gap || (d < C && ++n >= most)) return true; } } return false; };
  for (const [step, wild] of [[7, true], [11.5, false]]) {
    const L = wild ? woods : parks; if (!L.length) continue; const I0 = Math.floor(x0 / step), J0 = Math.floor(y0 / step), n = Math.ceil(size / step) + 1;
    for (let j = J0; j <= J0 + n; j++) for (let i = I0; i <= I0 + n; i++) {
      const X = (i + 0.08 + 0.84 * rnd(i, j, 1)) * step, Y = (j + 0.08 + 0.84 * rnd(i, j, 2)) * step, x = X - x0, y = Y - y0; if (x < 0 || y < 0 || x >= size || y >= size) continue;
      if (!wild && Math.sin(X / 61 + 3 * Math.sin(Y / 97)) + Math.sin(Y / 47) < -0.75) continue; // clearings
      if (!L.some((B) => inside(B, x, y)) || (!wild && open.some((B) => inside(B, x, y))) || !free(x, y) || crowd(x, y, wild ? 4.2 : 6.5, wild ? 18 : 7)) continue;
      const r = rnd(i, j, 3), K = wild ? WOOD : PARK; out.push(x, y, K[Math.floor(rnd(i, j, 4) * K.length)], wild ? 5 + r * r * 21 : 9 + r * 21); put(x, y);
    }
  }
  // undergrowth in clumps, thick in the woods, a few beds in the rest of a park; 40: bare stems, 41: evergreen. The last number is its size in tenths
  const wave = (x, y) => Math.sin(x / 9.1 + 2.1 * Math.sin(y / 13.7)) + Math.sin(y / 7.3 + 1.7 * Math.sin(x / 17.9)) + 0.6 * Math.sin((x + y) / 3.7), step = 2.6, n = Math.ceil(size / step) + 1, I0 = Math.floor(x0 / step), J0 = Math.floor(y0 / step);
  for (let j = J0; j <= J0 + n; j++) for (let i = I0; i <= I0 + n; i++) {
    const X = (i + 0.1 + 0.8 * rnd(i, j, 11)) * step, Y = (j + 0.1 + 0.8 * rnd(i, j, 12)) * step, x = X - x0, y = Y - y0, w = wave(X, Y); if (w < 0.75 || x < 0 || y < 0 || x >= size || y >= size || rnd(i, j, 13) < 0.3) continue;
    const wild = woods.some((B) => inside(B, x, y)); if (!wild && (w < 2.05 || !parks.some((B) => inside(B, x, y)) || open.some((B) => inside(B, x, y))) || !free(x, y)) continue; let hit = false; const l = cells.get(key(x, y)); if (l) for (let q = 0; q < l.length && !hit; q += 2) hit = Math.hypot(l[q] - x, l[q + 1] - y) < 0.9; if (hit) continue;
    out.push(x, y, Math.sin(X / 31 + 2 * Math.sin(Y / 23)) > 0.45 ? 41 : 40, 6 + rnd(i, j, 14) * 7);
  }
  return out;
}
