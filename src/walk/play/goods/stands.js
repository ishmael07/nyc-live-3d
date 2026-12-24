// Where something can be bought without a door: food carts, newsstands, paper boxes, crates before the grocer's, buckets of flowers, firs in December, litter baskets, mailboxes. Everything here already stands in the street.
const { hypot, cos, sin } = Math, h2 = (a, b) => { const v = sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
export const PAPER = ['weekly', 'post', 'homes', '', 'afterdark', 'esquina']; // the boxes in the order of src/walk/newsbox.js; nobody has filled the one for jobs in years
const best = { kind: '', x: 0, y: 0, d: 0, trade: '', title: '', sub: '', seed: 0, id: '' };
/** The nearest of all of them within reach, or null. The same object is filled again and again. w: { streets, props, solids } */
export function near(w, x, y) {
  best.d = 9; const K = w.streets?.around?.(x, y, 8, scratch) || []; const take = (kind, px, py, d) => { best.kind = kind; best.x = px; best.y = py; best.d = d; best.seed = h2(px, py); best.id = ''; };
  for (const c of K) { if (!c) continue; const P = c.props || {}, k = `${c.i},${c.j}`;
    for (const t of c.carts || []) { const dx = x - t[0], dy = y - t[1], a = cos(t[3]), b = sin(t[3]), f = -(dx * a + dy * b), s = Math.abs(-dx * b + dy * a); if (f > 0.4 && f < 2.6 && s < 1.9) { const d = max0(f - 0.75) + max0(s - 1.1); if (d < best.d) take('cart', t[0], t[1], d); } } // from the side with the counter
    const S = P.stands; if (S) for (let i = 0; i < S.length; i += 4) { const d = max0(hypot(x - S[i], y - S[i + 1]) - 1.6); if (d < 1.1 && d < best.d) take('newsstand', S[i], S[i + 1], d); }
    for (const r of w.props?.herds?.newsface?.rows?.get(k) || []) { const d = hypot(x - r[0] - cos(r[3]) * 0.55, y - r[1] - sin(r[3]) * 0.55); if (d < 0.95 && d + 0.3 < best.d) { take('box', r[0], r[1], d + 0.3); best.id = PAPER[r[5]] || ''; } }
    for (const r of w.props?.herds?.firs?.rows?.get(k) || []) { const d = max0(hypot(x - r[0], y - r[1]) - 1.5); if (d < 1.4 && d < best.d) take('firs', r[0], r[1], d); }
    for (const [n, q] of BINS) { const A = P[n]; if (A) for (let i = 0; i < A.length; i += 4) { const d = hypot(x - A[i], y - A[i + 1]); if (d < 1.7 && d + q < best.d) take(n === 'mail' ? 'mail' : 'bin', A[i], A[i + 1], d + q); } } }
  for (const c of w.solids?.chunks?.values?.() || []) for (const s of c.near?.shops || NONE) { if (!s.stand) continue; const dx = x - c.x - s.x, dy = y - c.y - s.y, f = dx * s.ty - dy * s.tx, u = Math.abs(dx * s.tx + dy * s.ty); if (f < 0.2 || f > 2.4 || u > s.w / 2 + 0.3) continue; const d = max0(f - 0.9) + 0.35; if (d < best.d) { take(s.stand === 'fruit' ? 'fruit' : s.stand === 'trees' ? 'firs' : 'flowers', c.x + s.x, c.y + s.y, d); best.seed = s.seed; best.id = s.text || ''; } }
  return best.d < 9 ? best : null;
}
const scratch = [], NONE = [], BINS = [['bins', 0.4], ['mail', 0.5]], max0 = (v) => (v > 0 ? v : 0);
/** The nearest litter basket itself. */
export function basket(w, x, y, r = 2) { let b = null, bd = r; for (const c of w.streets?.around?.(x, y, 6, scratch) || []) { const A = c?.props?.bins; if (A) for (let i = 0; i < A.length; i += 4) { const d = hypot(x - A[i], y - A[i + 1]); if (d < bd) { bd = d; b = { x: A[i], y: A[i + 1], d }; } } } return b; }
/** What stands on the sign, what is said and what kind of goods lie there. */
export const STAND = { cart: ['Food cart', 'Halal food, hot dogs, cold drinks', 'cart', 'Order at the cart'], newsstand: ['Newsstand', 'Papers, candy, umbrellas when it rains', 'newsstand', 'Look at the newsstand'], fruit: ['Fruit stand', 'Pick it yourself, pay inside', 'fruit', 'Look at the fruit'], flowers: ['Flowers', 'Wrapped in paper while you wait', 'flowers', 'Look at the flowers'], firs: ['Christmas trees', 'Cut last week, from up north', 'firs', 'Look at the trees'] };
