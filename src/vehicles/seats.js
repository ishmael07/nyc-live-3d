// Where people can sit in a subway car: one plan for the model, for the passengers and for the player. Nothing here needs three.js: the model builder runs in a worker.
/** The places of a car. benches: { s side, p, q from and to, n seats }; pairs: { s, x where the back stands, t where they look to, n }; seats: { x, y, a heading, rider number of the passenger or 0 }; poles: posts in the middle. */
export function seatPlan(L, y, cab) {
  const { doorX, dw, hw, xf, xr, gaps } = y, hi = hw - 0.085, last = doorX[doorX.length - 1] + dw / 2, xc = cab ? Math.max(last + 0.22, xf - 1.45) : xf - 0.02, xb = xr + 0.02, old = !!L.mid, m = old ? 0.075 : 0.13;
  const rows = gaps.map(([p, q]) => [p + m, q - m]); rows.unshift([xb + 0.05, doorX[0] - dw / 2 - m]); if (!cab && xc - last > 0.8) rows.push([last + m, xc - 0.05]);
  const out = { benches: [], pairs: [], seats: [], poles: [], rows }, w = 0.448;
  for (const s of [1, -1]) rows.forEach(([p, q], k) => {
    if (q - p < 0.85) return; const face = s > 0 ? -Math.PI / 2 : Math.PI / 2, who = (i, o) => ((i * 7 + k * 3 + (s > 0 ? 1 : 0)) % 2 === 0 ? 1 + ((k * 31 + i * 7 + (s > 0 ? 50 : 0) + o) % 97) : 0);
    const bench = (a, e, i0) => { const n = Math.max(1, Math.floor((e - a + 0.02) / (old ? w : 0.46))), b = old ? Math.min(e - a, n * w + 0.0) : e - a; out.benches.push({ s, p: a, q: a + b, n }); for (let i = 0; i < n; i++) out.seats.push({ x: a + (i + 0.5) * (b / n), y: s * (hi - 0.24), a: face, rider: who(i + i0, 0) }); return b; };
    if (!(L.ell && q - p > 2.4)) { bench(p, q, 0); return; }
    // three along the wall at each door, two pairs back to back between them
    const b3 = 3 * w, mid = (p + q) / 2, inner = q - p - 2 * b3; bench(p, p + b3, 0); bench(q - b3, q, 8); if (inner < 0.98) return;
    for (const t of [1, -1]) { const x = mid + t * 0.022; out.pairs.push({ s, x, t: t, n: 2 }); for (const i of [0, 1]) out.seats.push({ x: x + t * 0.24, y: s * (hi - 0.03 - (i + 0.5) * w), a: t > 0 ? 0 : Math.PI, rider: who(4 + i + (t > 0 ? 2 : 1), 11) }); }
  });
  for (const x of doorX) if (!cab || x < xc) out.poles.push(x);
  if (old) for (const [p, q] of gaps) for (const x of q - p > 4.2 ? [p + (q - p) * 0.33, p + (q - p) * 0.67] : [(p + q) / 2]) out.poles.push(x);
  return out;
}
