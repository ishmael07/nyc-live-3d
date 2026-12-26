// The numbers of the hunter for frames that jump: plain functions on pictures, no three.js, no page. page.js hands them what it read from the graphics card, test/hunt.test.js pictures made by hand.
// A picture: RGBA bytes, w x h, any row first. A depth picture: metres from the eye, one number per point, sky beyond 1e4.
export const TILE = 16;
const { abs, max, min, floor, sqrt } = Math, far = (z) => !(z < 1e4);
export const luma = (p, i) => p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
const gap = (a, i, b, j) => (abs(a[i] - b[j]) + abs(a[i + 1] - b[j + 1]) + abs(a[i + 2] - b[j + 2])) / 3;

/** How many points of two pictures differ by more than tol. */
export function unequal(a, b, tol = 1) { let n = 0; for (let i = 0; i < a.length; i += 4) if (abs(a[i] - b[i]) > tol || abs(a[i + 1] - b[i + 1]) > tol || abs(a[i + 2] - b[i + 2]) > tol) n++; return n; }

/** Two pictures tile by tile: how much they differ on the mean, which share of the points by more than 20. */
export function tiles(a, b, w, h, size = TILE) {
  const out = []; for (let y0 = 0; y0 + size <= h; y0 += size) for (let x0 = 0; x0 + size <= w; x0 += size) { let s = 0, n = 0; for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) { const i = (y * w + x) * 4, d = gap(a, i, b, i); s += d; if (d > 20) n++; } out.push({ x: x0 / size, y: y0 / size, mean: s / (size * size), share: n / (size * size) }); }
  return out;
}
/** Something came, went or changed its shape between two pictures from the same camera. score: the difference summed over what jumps, in ten-thousandths of a picture that turns from black to white. */
/** far(x, y): metres to what the first picture shows there. What the player has already gone past he no longer sees, and the finest shadows have gone on with him: nearer than past is left out. */
export function pop(a, b, w, h, { mean = 6, share = 0.08, far = null, past = 0 } = {}) { const L = tiles(a, b, w, h).filter((t) => t.mean > mean && t.share > share && !(far && far(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2) < past)).sort((p, q) => q.mean - p.mean), k = (TILE * TILE) / (w * h); return { score: L.reduce((s, t) => s + t.mean / 255, 0) * k * 1e4, tiles: L }; }

/** Groups of marked points that touch each other, also over a corner. */
export function clusters(mask, w, h) {
  const seen = new Uint8Array(mask.length), out = [], Q = []; for (let s = 0; s < mask.length; s++) { if (!mask[s] || seen[s]) continue; seen[s] = 1; Q.length = 0; Q.push(s); let n = 0, sx = 0, sy = 0; for (let k = 0; k < Q.length; k++) { const i = Q[k], x = i % w, y = floor(i / w); n++; sx += x; sy += y; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const X = x + u, Y = y + v, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && mask[j] && !seen[j]) { seen[j] = 1; Q.push(j); } } } out.push({ n, x: sx / n, y: sy / n }); }
  return out.sort((a, b) => b.n - a.n);
}
/** Points through which one sees far behind what stands around them: cracks and holes. d: depth. Thin things before the sky make no hole and the edge of a roof none: three quarters of what lies around it have to be near (a long crack crosses the ring itself). */
export function holes(d, w, h, { most = 60, least = 2, R = 4, behind = 60 } = {}) {
  const m = new Uint8Array(w * h), ring = []; for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) { const z = d[y * w + x]; if (!(z > behind) && !far(z)) continue; ring.length = 0; for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.2832, q = d[Math.round(y + Math.sin(a) * R) * w + Math.round(x + Math.cos(a) * R)]; ring.push(far(q) ? 1e9 : q); } ring.sort((p, q) => p - q); if (ring[12] * 3 < (far(z) ? 1e9 : z)) m[y * w + x] = 1; }
  return clusters(m, w, h).filter((c) => c.n >= least && c.n <= most);
}
/** Single points far from all that is around them, which agrees: the black and white dots of a broken number, sparkle, dithering that shows. */
export function dots(p, w, h, { over = 60, even = 26 } = {}) {
  const out = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4, l = luma(p, i); let lo = 999, hi = -1; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) if (u || v) { const q = luma(p, i + (v * w + u) * 4); if (q < lo) lo = q; if (q > hi) hi = q; } if (hi - lo < even && (l > hi + over || l < lo - over)) out.push({ x, y, by: l > hi ? l - hi : l - lo }); }
  return out;
}
/** Does a film cut? pics: from before something was changed to its end. One picture that changes more than a tenth of the tiles AND brings more than a third of the whole difference is a cut; one that melts into quite another place changes every tile a little all the time. → { step: share of the tiles, part: of the whole, at } of the worst picture */
export function cut(pics, w, h) {
  const all = (a, b) => tiles(a, b, w, h).reduce((s, t) => s + t.mean, 0), whole = Math.max(...pics.slice(1).map((p) => all(pics[0], p)), 1e-6); let worst = { step: 0, part: 0, at: 0, cut: false };
  for (let i = 1; i < pics.length; i++) { const L = tiles(pics[i - 1], pics[i], w, h), step = L.filter((t) => t.mean > 12).length / L.length, part = L.reduce((s, t) => s + t.mean, 0) / whole, c = step > 0.1 && part > 1 / 3; if (c > worst.cut || (c === worst.cut && step > worst.step)) worst = { step, part, at: i, cut: c }; } return worst;
}
/** Share of the picture whose past is not believed (the fourth number in the picture of movement). With everybody who moves out of the way it has to be next to nothing: otherwise something that stands still has been taken for something that moves, and turns into dots. */
export function doubt(m) { let n = 0; for (let i = 3; i < m.length; i += 4) if (m[i] > 0) n++; return n / (m.length / 4); }
/** Grain that stays: points that stand against both neighbours in a row and in a column, turn by turn, by more than over, in tiles that hold no other drawing. What dithering leaves on cloth. Per tile: the share of such points. */
export function grain(p, w, h, { over = 5, share = 0.3 } = {}) {
  const out = []; for (let y0 = 0; y0 + TILE <= h; y0 += TILE) for (let x0 = 0; x0 + TILE <= w; x0 += TILE) { let n = 0, all = 0, s = 0, v = 0; for (let y = max(1, y0); y < min(h - 1, y0 + TILE); y++) for (let x = max(1, x0); x < min(w - 1, x0 + TILE); x++) { const i = (y * w + x) * 4, l = luma(p, i), a = luma(p, i - 4) - l, b = luma(p, i + 4) - l, c = luma(p, i - w * 4) - l, d = luma(p, i + w * 4) - l; all++; s += l; v += l * l; if (min(abs(a), abs(b), abs(c), abs(d)) > over && a * b > 0 && c * d > 0 && a * c > 0) n++; } const m = s / all; if (n / all > share * 0.5 && sqrt(max(0, v / all - m * m)) < 26) out.push({ x: x0 / TILE, y: y0 / TILE, share: n / all }); }
  return out.filter((t) => t.share > share * 0.5);
}
/** Numbers of half precision that are none (exponent all ones), and those below nothing. each: how many of four parts count (an alpha may be negative on purpose). */
export function broken(u16, parts = 3) { let bad = 0, less = 0; for (let i = 0; i < u16.length; i += 4) for (let k = 0; k < parts; k++) { const v = u16[i + k]; if ((v & 0x7c00) === 0x7c00) bad++; else if (v > 0x8000 && v !== 0x8000) less++; } return { bad, less }; }
/** The same for whole numbers of 32 bits. */
export function unreal(f32, parts = 3) { let bad = 0; for (let i = 0; i < f32.length; i += 4) for (let k = 0; k < parts; k++) if (!Number.isFinite(f32[i + k])) bad++; return bad; }
/** Tiles that are quite black, or of one single colour though something stands close there. */
export function dead(p, d, w, h, { dark = 2, near = 200 } = {}) {
  const out = []; for (let y0 = 0; y0 + TILE <= h; y0 += TILE) for (let x0 = 0; x0 + TILE <= w; x0 += TILE) { let hi = 0, lo = 255, z = 0; for (let y = y0; y < y0 + TILE; y++) for (let x = x0; x < x0 + TILE; x++) { const i = (y * w + x) * 4; for (let k = 0; k < 3; k++) { hi = max(hi, p[i + k]); lo = min(lo, p[i + k]); } if (d) z = max(z, far(d[y * w + x]) ? 1e9 : d[y * w + x]); } if (hi < dark || (hi === lo && z < near && lo < 250)) out.push({ x: x0 / TILE, y: y0 / TILE, hi, z }); }
  return out;
}
/** Points that leave everything their neighbourhood shows in two other pictures, taken a third of a point aside: shimmer. Returns the share per tile. */
export function shimmer(a, b, c, w, h, { over = 24, share = 0.06 } = {}) {
  const n = new Map(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let lo = 999, hi = -1; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const j = ((y + v) * w + x + u) * 4, p = luma(b, j), q = luma(c, j); lo = min(lo, p, q); hi = max(hi, p, q); } const l = luma(a, (y * w + x) * 4); if (l > hi + over || l < lo - over) { const k = floor(y / TILE) * 1000 + floor(x / TILE); n.set(k, (n.get(k) || 0) + 1); } }
  return [...n].map(([k, v]) => ({ x: k % 1000, y: floor(k / 1000), share: v / (TILE * TILE) })).filter((t) => t.share > share).sort((p, q) => q.share - p.share);
}
/** Depth that ties: groups of points that change when only the rounding of the depth does. d: depth, so that edges are left out. */
export function ties(a, b, d, w, h, { over = 12, least = 12 } = {}) {
  const m = new Uint8Array(w * h); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, i = k * 4; if (gap(a, i, b, i) <= over) continue; const z = d[k]; let edge = far(z); for (const j of [k - 1, k + 1, k - w, k + w]) if (far(d[j]) || abs(d[j] - z) > z * 0.03) edge = true; if (!edge) m[k] = 1; }
  return clusters(m, w, h).filter((c) => c.n >= least);
}

/** What a film owes to nobody: of every point the part of its colour that the picture before did not have where the point was then. mv: how far it moved (parts of the picture, x and y, mw x mh of them, four numbers each, the third 1 on edges, the fourth: distrust). Per tile of the small picture: the mean; -1 where too little can be compared. */
export function owed(now, was, w, h, mv, mw, mh, size = 12) {
  const tw = floor(mw / size), th = floor(mh / size), s = new Float32Array(tw * th), n = new Uint16Array(tw * th);
  for (let y = 0; y < th * size; y++) for (let x = 0; x < tw * size; x++) {
    const m = (y * mw + x) * 4; if (mv[m + 2] > 0.5 || mv[m + 3] > 0.3) continue; const u = (x + 0.5) / mw, v = (y + 0.5) / mh, pu = u - mv[m] * 0.5, pv = v - mv[m + 1] * 0.5; if (!(pu > 0.004 && pv > 0.004 && pu < 0.996 && pv < 0.996)) continue;
    const i = (floor(v * h) * w + floor(u * w)) * 4, X = min(w - 2, max(1, floor(pu * w))), Y = min(h - 2, max(1, floor(pv * h))); let r = 0; for (let k = 0; k < 3; k++) { let lo = 255, hi = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = was[((Y + b) * w + X + a) * 4 + k]; if (q < lo) lo = q; if (q > hi) hi = q; } r += max(0, now[i + k] - hi, lo - now[i + k]); }
    const t = floor(y / size) * tw + floor(x / size); s[t] += r / 3; n[t]++;
  }
  for (let t = 0; t < s.length; t++) s[t] = n[t] > size * size * 0.35 ? s[t] / n[t] : -1; return { tw, th, s };
}
const middle = (L) => { const a = L.filter((v) => v >= 0).sort((p, q) => p - q); return a.length ? a[a.length >> 1] : 0; };
/** The frames of a film in which a place jumps: it owes much more than in the frames around. L: owed() of each frame. → [{ f, x, y, by }], strongest first, one per place and moment. */
export function jumps(L, { over = 7, times = 3.5 } = {}) {
  const out = []; if (!L.length) return out; const { tw, th } = L[0]; for (let t = 0; t < tw * th; t++) for (let f = 0; f < L.length; f++) { const v = L[f].s[t]; if (v < over) continue; const round = []; for (let k = max(0, f - 6); k <= min(L.length - 1, f + 6); k++) if (k !== f) round.push(L[k].s[t]); if (v > times * max(1, middle(round))) out.push({ f, x: t % tw, y: floor(t / tw), by: v }); }
  out.sort((a, b) => b.by - a.by); return out.filter((a, i) => !out.slice(0, i).some((b) => b.f === a.f && abs(b.x - a.x) < 3 && abs(b.y - a.y) < 3));
}
/** Brightness of a film as a whole: where it steps by more than share between two frames while it runs on evenly before and after, and where one frame flashes. L: mean brightness (0..255) of each frame. */
export function steps(L, { share = 0.03 } = {}) {
  const out = []; for (let f = 1; f < L.length; f++) { const d = L[f] - L[f - 1], k = max(8, (L[f] + L[f - 1]) / 2), a = f > 1 ? L[f - 1] - L[f - 2] : 0, b = f + 1 < L.length ? L[f + 1] - L[f] : 0; if (abs(d) / k <= share) continue; if (b * d < 0 && abs(b) > abs(d) * 0.6) out.push({ f, kind: 'FLASH', by: d / k }); else if (abs(d) > 2.5 * max(abs(a), abs(b))) out.push({ f, kind: 'STEP', by: d / k }); }
  return out.filter((q, i) => !(i && out[i - 1].f === q.f - 1 && out[i - 1].kind === 'FLASH'));
}
export const mean = (p) => { let s = 0; for (let i = 0; i < p.length; i += 16) s += luma(p, i); return (s * 4) / (p.length / 4); };

/** One finding as one line. */
export const line = (q) => `${q.kind.padEnd(8)}${String(q.score).padStart(7)} ${q.place} ${q.hour}h ${q.q} ${q.what}${q.at ? ` tile ${q.at}` : ''}${q.z ? ` at ${q.z} m` : ''}`;
/** Lines of known.txt: kind, place (* = any), the words that must stand in the finding, # why it is accepted. */
export function accepted(text) { const L = text.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean).map((l) => l.split(/\s+/)); return (q) => L.some(([kind, place, ...words]) => (kind === '*' || kind === q.kind) && (place === '*' || place === q.place) && words.every((v) => line(q).includes(v))); }
/** Even numbers from a seed, for whoever needs a Math.random that is the same every time. */
export const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
