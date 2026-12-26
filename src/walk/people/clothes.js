// What somebody wears follows from the air outside, not from the page of the calendar: how warm it is, whether it rains or snows, whether the sun shines. A mild day in January brings open jackets, a cold one in May brings the coats back.
// air: { T (C), wet (0..1: rain and snow), sun (0..1: how much of it reaches the street) }
const { max, min, exp, abs } = Math;
/** From how many degrees to how many people in New York go about in such a top (Celsius, with a shirt or a sweater under it). */
const TOPS = { tee: [19, 60], shirt: [17, 60], blouse: [17, 60], dress: [18, 60], vest: [11, 22], sweater: [8, 19], blazer: [8, 24], hoodie: [6, 19], jacket: [3, 15], bomber: [3, 15], coat: [-14, 9], puffer: [-30, 8], parka: [-30, 6] };
/** The degrees somebody with this look is dressed for: [from, to]. */
export function comfort(l) {
  let [a, b] = TOPS[l.top] || [-10, 12]; if (l.bottom === 'shorts' || (l.top === 'tee' && l.bottom === 'skirt')) a = max(a, b < 40 ? 14 : 21); if (b < 40 && l.bottom === 'shorts') b = max(b, 23); /* a sweater over shorts: a cool evening in June */ if (b < 40) { if (l.scarf) { b = min(b, 8); a -= 3; } if (l.gloves && l.kind !== 'work') { b = min(b, 6); a -= 6; } if (l.hat === 'beanie') b = min(b, 10); if (l.fur) b = min(b, 4); if (l.leather && l.top !== 'coat') a = max(a, 1); } return [a, b];
}
/** By how many degrees somebody is dressed too thinly (minus) or too warmly (plus); 0: just right. */
export const off = (l, T) => { const [a, b] = (l.comfort ||= comfort(l)); return T < a ? T - a : T > b ? T - b : 0; };
const cover = (l, air) => (l.hood !== 2 ? 1 : air.wet > 0.2 ? 2.6 : air.T < -4 ? 0.7 : 0.02), shade = (l, air) => (!l.shades ? 1 : air.wet > 0.2 ? 0.02 : 0.02 + 1.4 * (air.sun ?? 1));
/** How readily somebody dressed like this comes along in such air: 1 just right, hardly anybody a few degrees off, nobody far off. */
export function suits(l, air) { const d = off(l, air.T); if (abs(d) > 9) return 0; return exp(-((d / 2.6) ** 2)) * cover(l, air) * shade(l, air); }
/** Is he still rightly dressed? With some patience, so that nobody runs home for a jacket because of one degree. A hood that is up in dry weather and dark glasses at night are wrong too. */
export const fits = (l, air, slack = 2.5) => abs(off(l, air.T)) <= slack && !(l.hood === 2 && air.wet < 0.05 && air.T > -4) && !(l.shades && ((air.sun ?? 1) < 0.02 || air.wet > 0.5));
/** Of these looks (numbers in L) those that come nearest to the air: for a part in the story or on duty there are only two or three, and one of them has to do. */
export function nearest(L, some, air, slack = 1.5) { let best = 1e9; const d = some.map((i) => abs(off(L[i], air.T)) + (L[i].hood === 2 && !(air.wet > 0.2) ? 3 : 0)); for (const v of d) best = min(best, v); return some.filter((_, k) => d[k] <= best + slack); }
/** How you dress yourself: 'cold', 'mild' or 'hot'. was: how you are dressed now; it takes a degree more to change than to choose. */
export function level(was, T) { const k = 1.2, a = was === 'cold' ? 11 + k : was ? 11 - k : 11, b = was === 'hot' ? 19 - k : was ? 19 + k : 19; return T < a ? 'cold' : T > b ? 'hot' : 'mild'; }
/** Hat, gloves and a scarf come out for you when it freezes; was: whether you have them on. */
export const frosty = (was, T) => T < (was ? 4 : 2);
/** The air as the weather has it now (view.weather, how dark it is). */
export function airOf(w, night = 0, out = {}) { out.T = w?.temp ?? 12; out.wet = max(min(1, (w?.rain || 0) * 1.6), min(1, (w?.snow || 0) * 1.2)); out.sun = max(0, 1 - 1.25 * (w?.cloud || 0)) * max(0, 1 - 3 * night) * (1 - min(1, 2 * (w?.fog || 0))); return out; }
