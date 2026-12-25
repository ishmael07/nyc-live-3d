// Courts of the parks: where the lines run and what stands on them, by the rules of each game (metres). Plain numbers, no three.js; the shapes themselves are in facts-set.js.
const { min, max, cos, sin, PI } = Math;
/** An arc as short straight lines. */
const arc = (line, x, y, r, a0, a1, wide, n) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n; line(x + cos(a) * r, y + sin(a) * r, x + cos(b) * r, y + sin(b) * r, wide); } };
const box = (line, a, b, wide) => { line(-a, -b, a, -b, wide); line(-a, b, a, b, wide); line(-a, -b, -a, b, wide); line(a, -b, a, b, wide); };
/** One half of a basketball court: its basket stands at the end +l/2 (d = 1) or -l/2 (d = -1). A court shorter than 17 m is half a court with one basket. */
function half(l, w, d, { line, put, low }) {
  const e = l / 2 - 0.35, b = min(w / 2 - 0.3, 7.6), rim = e - 1.575; for (const v of [-1.83, 1.83]) line(d * e, v, d * (e - 5.8), v); line(d * (e - 5.8), -1.83, d * (e - 5.8), 1.83); const a = d > 0 ? PI / 2 : -PI / 2; arc(line, d * (e - 5.8), 0, 1.83, a, a + PI, 0.05, low ? 6 : 10);
  const r = min(6.02, b - 0.6); if (r > 4.4 && l / (l < 17 ? 1 : 2) > r + 2) { arc(line, d * rim, 0, r, a, a + PI, 0.05, low ? 8 : 16); for (const v of [-r, r]) line(d * e, v, d * rim, v); } put('basket', d * (l / 2 + 0.1), 0, d > 0 ? PI : 0, 0.16, 3.9);
}
/** By the numbers of scripts/facts/courts.py: 0 basketball, 1 tennis, 2 handball, 3 pickleball, 4 volleyball. l, w: length and width as the city has measured them. */
export const KIT = [
  (l, w, o) => { const a = l / 2 - 0.35, b = min(w / 2 - 0.3, 7.6); box(o.line, a, b); half(l, w, 1, o); if (l < 17) return; half(l, w, -1, o); o.line(0, -b, 0, b); arc(o.line, 0, 0, 1.83, 0, 2 * PI, 0.05, o.low ? 10 : 18); },
  (l, w, o) => { const a = 11.885, b = 5.485, c = 4.115; if (l < 21) return; box(o.line, a, b); for (const v of [-c, c]) o.line(-a, v, a, v); for (const u of [-6.4, 6.4]) o.line(u, -c, u, c); o.line(-6.4, 0, 6.4, 0); for (const d of [-1, 1]) o.line(d * a, 0, d * (a - 0.2), 0); o.put('tennis', 0, 0, 0); for (const v of [-6.4, 6.4]) o.put('netpost', 0, v, 0, 0.08, 1.1); o.wall(0, -6.4, 0, 6.4); },
  (l, w, o) => { // one wall of concrete, 20 feet wide and 16 high, at the end of the court; which end, the list does not say: the same for all in a row
    const a = min(l / 2, 7.3), b = min(w / 2, 3.05), e = l / 2 - 0.25; for (const v of [-b, b]) o.line(e, v, max(-l / 2 + 0.2, e - 10.36), v, 0.04); for (const [d, f] of [[4.88, 1], [9.14, 0.12]]) if (d < l - 0.4) { if (f === 1) o.line(e - d, -b, e - d, b, 0.04); else for (const v of [-b + 0.15, b - 0.15]) o.line(e - d, v - 0.15, e - d, v + 0.15, 0.04); } if (l > 10.8) o.line(e - 10.36, -b, e - 10.36, b, 0.04); void a; o.put('handball', e + 0.12, 0, 0); o.wall(e, -3.05, e, 3.05); o.wall(e + 0.25, 3.05, e + 0.25, -3.05); },
  (l, w, o) => { const a = 6.705, b = 3.05; if (l < 13) return; box(o.line, a, b); for (const d of [-1, 1]) { o.line(d * 2.13, -b, d * 2.13, b); o.line(d * 2.13, 0, d * a, 0); } o.put('pickle', 0, 0, 0); o.wall(0, -3.35, 0, 3.35); },
  (l, w, o) => { const a = min(9, l / 2 - 0.2), b = min(4.5, w / 2 - 0.2); box(o.line, a, b); for (const u of [-3, 3]) o.line(u, -b, u, b); o.put('volley', 0, 0, 0); for (const v of [-5, 5]) o.put('netpole', 0, v, 0, 0.08, 2.4); },
];
