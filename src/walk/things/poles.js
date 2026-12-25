// What the city's list of signs says, and where a sign hangs: on which pole, or over the road. No page and no drawing, so that it can be tested (test/things.test.js).
const { abs } = Math;
const isPark = (c, d) => c.startsWith('PS') || /^(R7|SP|SR)-/.test(c) && /NO (PARKING|STANDING|STOPPING)|HMP|METERED/.test(d) && !d.startsWith('BUS STOP');
/** Reads one line of the list: code|width|height|arrow|words, sizes in inches. */
export function parse(t) { let [code, w, h, arrow, ...d] = t.split('|'); w = +w; h = +h; d = d.join('|'); const park = isPark(code, d); if (!h) h = w; if (park && w > h && h >= 12) [w, h] = [h, w]; return { t, code, w, h, arrow, d, park, kind: kindOf(code, d, park, w, h) }; }
function kindOf(c, d, park, w, h) {
  if (c.startsWith('SN-')) return 'name'; if (c === 'R1-1') return 'stop'; if (c.startsWith('R6-1')) return 'oneway'; if (c.startsWith('R5-1')) return 'enter'; if (d.startsWith('BUS STOP SIGN')) return 'bus'; if (/MTA BUS (ROUTE|DESTINATION)|BOTTOM LOC/.test(d) || c === 'SI-584G') return 'busbar'; if (c === 'PS-9A') return 'cell'; if (park) return 'park'; if (/^W14-2/.test(c)) return 'blank'; if (/^(W|SW)/.test(c) && w === h && w >= 24) return 'warn'; if (/^NO (LEFT|RIGHT|U)[ -]?(TURN)?/.test(d) && /SYMBOL|TURN/.test(d) && abs(w - h) < 8) return 'noturn'; if (/SPEED LIMIT/.test(d)) return 'speed'; if (/BIKE \(SYMBOL\)/.test(d)) return 'bike'; return 'text';
}
export const HEAD = [2.76, 3.94]; // from here to here a signal's lamps hang before its pole
/** Signs that hang over the road: the long street names, and the boards that say which lane is for whom. */
export const aloft = (s) => s.kind === 'name' ? s.w > 50 : s.w >= 60 || (s.w >= 48 && /O'CLOCK ARROW|TURN ARROW|LANE/.test(s.d) && !/BRIDGE|TUNNEL/.test(s.d));
/** How high the arm of a signal is, u metres from its pole (things/street.py). */
export const armZ = (u) => (u < 1.2 ? 5.6 + (u - 0.06) * 0.123 : u < 3.2 ? 5.74 + (u - 1.2) * 0.05 : 5.84 + (u - 3.2) * 0.017);
/** The list says which signs hang on a signal, but its poles stand some metres from ours: all plates of a corner go to the signal there, those that find none get a post. P: poles, S: signals { x, y, h, arm }, kerb(x, y) → poles, with `sig` where they hang on a signal */
export function hosted(P, S, kerb = () => 0) {
  const by = new Map(), out = []; for (const p of P) {
    if (p.on !== 3) { out.push(p); continue; } let s = null, d = 9.5; for (const q of S) { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < d && (e < 2.5 || kerb((q.x + p.x) / 2, (q.y + p.y) / 2) > -0.6)) { d = e; s = q; } } // a road between them: another corner
    if (!s) { out.push({ ...p, on: p.plates.every((q) => /^SN-/.test(q.t)) ? 5 : 1 }); continue; } const had = by.get(s); if (had) { had.plates.push(...p.plates); continue; } const n = { ...p, x: s.x, y: s.y, sig: s, plates: [...p.plates] }; by.set(s, n); out.push(n);
  } return out;
}
