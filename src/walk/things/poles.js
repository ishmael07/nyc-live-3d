// What the city's list of signs says, and where a sign hangs: on which pole, or over the road. No page and no drawing, so that it can be tested (test/things.test.js).
const { abs } = Math;
const isPark = (c, d) => c.startsWith('PS') || /^(R7|SP|SR)-/.test(c) && /NO (PARKING|STANDING|STOPPING)|HMP|METERED/.test(d) && !d.startsWith('BUS STOP');
/** Reads one line of the list: code|width|height|arrow|words, sizes in inches. */
export function parse(t) { let [code, w, h, arrow, ...d] = t.split('|'); w = +w; h = +h; d = d.join('|'); const park = isPark(code, d); if (!h) h = w; if (park && w > h && h >= 12) [w, h] = [h, w]; return { t, code, w, h, arrow, d, park, kind: kindOf(code, d, park, w, h) }; }
function kindOf(c, d, park, w, h) {
  if (c.startsWith('SN-')) return 'name'; if (c === 'R1-1') return 'stop'; if (c.startsWith('R6-1')) return 'oneway'; if (c.startsWith('R5-1')) return 'enter'; if (d.startsWith('BUS STOP SIGN')) return 'bus'; if (/MTA BUS (ROUTE|DESTINATION)|BOTTOM LOC/.test(d) || c === 'SI-584G' || /^SI-.*G$/.test(c) && d.startsWith('=')) return 'busbar'; if (c === 'PS-9A') return 'cell'; if (park) return 'park'; if (/^W14-2/.test(c)) return 'blank'; if (/^(W|SW)/.test(c) && w === h && w >= 24) return 'warn'; if (/^NO (LEFT|RIGHT|U)[ -]?(TURN)?/.test(d) && /SYMBOL|TURN/.test(d) && abs(w - h) < 8) return 'noturn'; if (/SPEED LIMIT/.test(d)) return 'speed'; if (/BIKE \(SYMBOL\)/.test(d)) return 'bike'; return 'text';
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
const SAY = { STREET: 'ST', AVENUE: 'AV', AVE: 'AV', PLACE: 'PL', ROAD: 'RD', BOULEVARD: 'BLVD', DRIVE: 'DR', LANE: 'LA', LN: 'LA', SQUARE: 'SQ', PARKWAY: 'PKWY', COURT: 'CT', TERRACE: 'TER', EAST: 'E', WEST: 'W', NORTH: 'N', SOUTH: 'S', SAINT: 'ST', AMERICAS: '6 AV', FIRST: '1', SECOND: '2', THIRD: '3', FOURTH: '4', FIFTH: '5', SIXTH: '6', SEVENTH: '7', EIGHTH: '8', NINTH: '9', TENTH: '10', ELEVENTH: '11', TWELFTH: '12' };
/** One spelling for the names of streets, on maps and on signs. */
export const spell = (t) => { const u = t.toUpperCase().replace(/\(.*$/, '').replace(/[.'\u2019]/g, '').replace(/(\d+)(ST|ND|RD|TH)\b/g, '$1'); return /OF THE AMERICAS/.test(u) ? '6 AV' : u.split(/[^A-Z0-9]+/).filter(Boolean).map((w) => SAY[w] || w).join(' '); };
/** Which way the blade with a street's name looks: it runs along the street it names (the list only says how its pole stands). E: edges { name, pts }. Null: no such street within 60 m. */
export function blade(E, text, x, y) {
  const want = spell(text); let best = null, bd = 60; if (want) for (const e of E) { if (!e.name || (e.said ??= spell(e.name)) !== want) continue; const P = e.pts; for (let i = 0; i + 3 < P.length; i += 2) {
    const dx = P[i + 2] - P[i], dy = P[i + 3] - P[i + 1], l = dx * dx + dy * dy; if (l < 0.04) continue; const u = Math.max(0, Math.min(1, ((x - P[i]) * dx + (y - P[i + 1]) * dy) / l)), d = Math.hypot(P[i] + dx * u - x, P[i + 1] + dy * u - y); if (d < bd) { bd = d; best = Math.atan2(dy, dx) + Math.PI / 2; }
  } } return best;
}
/** The panels under a bus stop sign. The city's list only knows their kind, and its catalogue shows one example for all of them ("14 Street & Union Sq"): what stands on them comes from the stops and lines of the bus company.
 *  stops: [id, name, , , numbers of the lines, x, y], lines: id -> { n, l }, order: number -> id. Gives back panels(x, y, plates): the plates with their own words. */
export function createPanels({ stops, routes, order }) {
  const G = new Map(), C = 64, key = (i, j) => `${i},${j}`, KIND = { 1878: 'local', 1880: 'express', 1882: 'limited', 1910: 'select', 2776: 'rush', 1879: 'local', 1881: 'express', 1883: 'limited', 1911: 'select' }; for (const s of stops) { const k = key(Math.floor(s[5] / C), Math.floor(s[6] / C)); let L = G.get(k); if (!L) G.set(k, (L = [])); L.push(s); }
  const sort = (id) => { const r = routes[id]; return id.endsWith('+') ? 'select' : /^(BM|BXM|QM|SIM|X\d)/i.test(id) ? 'express' : /\b(ltd|limited|rush)\b/i.test(`${r?.l || ''} ${r?.d || ''}`) ? 'limited' : 'local'; }, name = (id) => (routes[id]?.n || id).replace(/\+$|-SBS$/, ' SBS');
  return (x, y, plates) => {
    if (!plates.some((p) => PANEL.test(p.t))) return plates; let best = null, bd = 60; const ids = new Set(), i = Math.floor(x / C), j = Math.floor(y / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of G.get(key(i + a, j + b)) || []) { const d = Math.hypot(s[5] - x, s[6] - y); if (d < bd) { bd = d; best = s; } } if (best) for (const n of best[4]) ids.add(order[n]);
    const all = [...ids], pick = (k) => { const L = all.filter((id) => sort(id) === (k === 'rush' ? 'limited' : k)); return L.length ? L : k === 'local' || !all.length ? all.filter((id) => sort(id) !== 'select') : []; }, out = [];
    for (const p of plates) { if (!PANEL.test(p.t)) { out.push(p); continue; } const [code, w, h, arrow] = p.t.split('|'), k = KIND[/\d+/.exec(code)[0]]; let t = ''; if (code === 'SI-584G') t = best ? best[1] : ''; else if (!k) t = /ROUTE/.test(p.t) ? 'Bus' : ''; else { const L = pick(k); t = /ROUTE/.test(p.t) ? L.slice(0, 4).map(name).join('  ') : L.length ? (routes[L[0]]?.l || '').replace(/\s*\(.*$|\s+(Ltd|Limited|Rush)$/i, '') : ''; } if (t) out.push({ ...p, t: `${code}|${w}|${h}|${arrow}|=${t}` }); } return out;
  };
}
const PANEL = /^SI-584G\||\bBUS (SERVICE )?(ROUTE|DESTINATION) PANEL/;
