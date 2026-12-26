// What weather and season sound like where you stand: which beds lie under everything, what the shoe meets, what drips, scrapes and sings now and then. Numbers only; sounds.js plays them, audio/hits.js and audio/foley.js make them.
//   w: view.weather;  S: year.state;  O: what surroundings() found
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** The beds, 0..1 loud: wind in the street and round corners, leaves that rustle, rain in the crowns, water in the gutter. cut: Hz, where the top ends. */
export function bedOf(w, S, O, B = {}) {
  const v = w.wind ?? 1.5, rain = w.rain || 0, leaf = (S?.leaf ?? 0) * (1 - 0.35 * (S?.bare ?? 0)), dry = S?.dry ?? 0, wood = cl((O.trees - 1) / 22);
  B.wind = cl(0.017 * Math.max(0, v - 0.8) ** 1.45, 0, 0.6); B.windCut = 420 + 130 * v; B.leaves = cl(wood * leaf * (0.05 + 0.085 * v) * (1 + 0.5 * dry) * (1 - 0.6 * (w.white || 0)), 0, 0.55); B.leavesCut = 5200 + 9000 * dry + 350 * v; // green leaves hiss, dry ones rattle
  B.patter = cl(wood * 1.3) * leaf * cl(rain * 1.2) * 0.4; B.gutter = cl((w.wet || 0) - 0.55, 0, 0.45) * 2.2 * cl(rain * 1.6 + ((w.pack?.water || 0) > 0.8 ? 0.25 : 0)) * 0.34; return B;
}
/** What the shoe meets on `base` (stone, road, grass ...): snow until it is shovelled or ploughed, wet stone, dry leaves near trees in autumn. u: 0..1, from step to step. */
export function underfoot(base, w, S, trees = 0, u = 0.5) {
  if (base !== 'stone' && base !== 'road' && base !== 'grass') return base; const P = w?.pack, d = P ? P.shade : 0;
  if (d > 0.012 && (base === 'grass' || (base === 'stone' ? P.since < 7 : P.since < 3))) return (w.temp ?? 0) > 0.8 ? 'slush' : 'snow'; if ((w?.wet || 0) > 0.55 && base !== 'grass') return P && d > 0.01 && u < 0.4 ? 'slush' : 'wet';
  return trees > 1 && u < (S?.litter ?? 0) * (base === 'grass' ? 1.1 : base === 'stone' ? 0.6 : 0.15) && (w?.wet || 0) < 0.3 && !((w?.white || 0) > 0.3) ? 'leaves' : base;
}
/** Something now and then: → [name, metres away at least, up to that much more, loudness, seconds until the next] or null. hour: of the day that is shown. */
export function oddment(w, hour, u, r = 0.5) {
  const P = w.pack || {}, d = P.shade || 0, L = []; if (d > 0.035 && P.since < 6) L.push(['plough', 45, 80, 1, 55, 1]); if (d > 0.02 && P.since > 0.4 && P.since < 14 && hour > 5.5 && hour < 23) L.push(['shovel', 9, 30, 0.9, 9, 3]);
  if ((w.rain || 0) < 0.12 && ((w.wet || 0) > 0.5 || (d > 0.005 && (w.temp ?? 0) > 0.5))) L.push(['drip', 1.5, 6, 0.8, 1.6, 9]); if (d > 0.05 && (w.temp ?? 0) > 1) L.push(['slide', 8, 25, 0.8, 40, 0.5]);
  if (!L.length) return null; let s = 0; for (const e of L) s += e[5]; let x = u * s; for (const e of L) if ((x -= e[5]) <= 0) return [e[0], e[1], e[2], e[3], e[4] * (0.5 + r)]; return null;
}
/** Thunder for a flash: which sound, how loud, where its top ends (Hz), and how many metres away the mixer has to put it. */
export const thunderOf = (far) => (far > 16000 ? null : { name: far < 1500 ? 'thunder-near' : 'thunder', gain: cl(1.25 / (1 + (far / 4200) ** 1.3), 0.12, 1.2), cut: Math.max(170, 7500 / (1 + (far / 750) ** 1.25)), d: 60 + far * 0.03 });
/** How fast crickets go: warmer is faster (Dolbear's law), as a rate of the sound that was made for 22 C. */
export const chirp = (T) => cl((T - 4) / 18, 0.55, 1.25);
