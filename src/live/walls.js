// The tiled walls of the underground stations. Three real styles: the IND's plain white tile with a colour band and a sans-serif tablet,
// the older IRT/BMT mosaics with serif letters, and the pale panels of the newest stations.
const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif', DECO = '"Futura", "Century Gothic", "Avenir Next", "Helvetica Neue", Arial, sans-serif', SERIF = '"Palatino", "Book Antiqua", Georgia, "Times New Roman", serif';
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const ord = (n) => { const v = +n % 100, t = v % 10; return n + (v > 10 && v < 14 ? 'TH' : t === 1 ? 'ST' : t === 2 ? 'ND' : t === 3 ? 'RD' : 'TH'); };
// what stands on the walls where it is not simply the name of today written out
const MOSAIC = { 'Times Sq-42 St': 'Times Square', 'Grand Central-42 St': 'Grand Central', '138 St-Grand Concourse': 'Mott Haven', '3 Av-149 St': '3rd Avenue-149th Street', '3 Av-138 St': '3rd Avenue-138th Street', 'Vernon Blvd-Jackson Av': 'Vernon-Jackson Aves', 'Flushing-Main St': 'Main Street', 'E 143 St-St Mary\'s St': "E 143rd Street-St. Mary's St", 'Hoyt-Schermerhorn Sts': 'Hoyt-Schermerhorn', '47-50 Sts-Rockefeller Ctr': '47th-50th Sts Rockefeller Center', 'Broadway-Lafayette St': 'Broadway-Lafayette St', 'Jay St-MetroTech': 'Jay Street-Borough Hall', 'Kew Gardens-Union Tpke': 'Union Turnpike-Kew Gardens', 'Grand Av-Newtown': 'Grand Ave-Newtown', 'Eastern Pkwy-Brooklyn Museum': 'Eastern Parkway', 'W 4 St-Wash Sq': 'West 4th Street', 'Jamaica-Van Wyck': 'Jamaica-Van Wyck' };
/** The name on the tablet: "14 St" is written "14TH STREET", "Astor Pl" ASTOR PLACE. full: the oldest walls spell AVENUE out, the later ones write AVE. */
export function tabletName(n, full = false) {
  let p = MOSAIC[n]; if (!p) {
    const parts = n.replace(/\(.*?\)/, '').split(/[-–/]/).map((s) => s.trim()).filter(Boolean), street = /\b(St|Sts|Av|Avs|Blvd|Pkwy|Sq|Rd|Dr|Pl)\b/, two = parts.findIndex((q) => /\b(Sts|Avs)$/.test(q)); p = parts[0]; if (two > 0) p = parts.slice(0, two + 1).join('-'); // two streets that share a station: CLINTON-WASHINGTON AVES
    else { if (!street.test(p) && !/^\d+$/.test(p)) p = parts.find((q) => street.test(q)) || p; if (/^\d+$/.test(p) && parts[1]) p = `${p}-${parts[1]}`; }
  }
  return p.replace(/\b(\d+)(?!\d|st|nd|rd|th)\b/g, (_, d) => ord(d)).replace(/^E (?=\d)/, 'East ').replace(/(?<=[a-zA-Z] )St$/, 'Street').replace(/\bSts\b/, 'Sts').replace(/\bAvs\b/, 'Aves').replace(/\bAv\b/, 'Ave').replace(/\bAve(?=s?\b)/, full ? 'Avenue' : 'Ave').replace(/\bPkwy\b/, 'Parkway').replace(/\bHts\b/, 'Heights').replace(/\bCtr\b/, 'Center').replace(/\bPl\b/, 'Place').replace(/\bSq\b/, 'Square').replace(/\bRd\b/, 'Road').replace(/\bDr\b/, 'Drive').replace(/\bTer\b/, 'Terrace').replace(/\bJct\b/, 'Junction').toUpperCase();
}
const speck = (g, x, y, w, h, s, a) => { for (let i = 0; i < w; i += s) for (let j = 0; j < h; j += s) { const r = Math.random(); g.fillStyle = r < 0.5 ? `rgba(0,0,0,${r * a})` : `rgba(255,250,235,${(r - 0.5) * a})`; g.fillRect(x + i, y + j, s - 1, s - 1); } };
// the size of the wall tiles in metres; they come out even over the 12 x 3.64 m that the canvas shows, rows counted from below
export const TILES = { ind: [12 / 112, 3.64 / 34, 0], irt: [12 / 79, 3.64 / 48, 0.5], late: [0.1, 0.2, 0], new: [1.2, 0.42, 0] }; TILES.bmt = TILES.irt;
export function drawWall(g, w, h, look, name, color) {
  const m = w / 12, n = h / 3.64, L = look || { k: 'late', b: '#e9e8e4' }, T = tabletName(name, L.k === 'irt'), rect = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(x * m, y * n, a * m, b * n); };
  const grid = (y0, y1, tw, th, stagger, col) => { g.fillStyle = col; let r = 0; for (let y = y0; y < y1 - 1e-6; y += th, r++) { g.fillRect(0, y * n, w, 1); for (let x = stagger && !(r & 1) ? tw / 2 : 0; x < 12; x += tw) g.fillRect(x * m, y * n, 1, Math.min(th, y1 - y) * n); } };
  const tone = (y0, y1, tw, th, a) => { for (let y = y0; y < y1 - 1e-6; y += th) for (let x = 0; x < 12; x += tw) if (Math.random() < 0.3) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '90,80,60' : '255,255,255'},${Math.random() * a})`; g.fillRect(x * m, y * n, tw * m, th * n); } };
  const text = (s, x, y, px, font, c, max) => { g.save(); g.translate(x * m, y * n); g.scale(m / n, 1); g.font = `${font}`.replace('PX', `${px * n}px`); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; const q = Math.min(1, (max * n) / g.measureText(s).width); g.scale(q, 1); g.fillText(s, 0, 0); g.restore(); };
  const wide = (s, px, font) => { g.font = font.replace('PX', `${px * n}px`); return g.measureText(s).width / n; };
  if (L.k === 'ind') {
    const [t, th] = TILES.ind; rect(0, 0, 12, 3.64, '#e6e3d8'); tone(0, 3.64, t, th, 0.1); const y = 0.40, bh = L.h * t, dark = L.e === '#16171a';
    if (L.h) { rect(0, y - t * 0.5, 12, bh + t, L.e); for (let x = 0; x < 12; x += t) { const k = 0.92 + Math.random() * 0.16; for (let j = 0; j < L.h; j++) rect(x, y + j * t, t, t, shade(L.b, k)); } }
    grid(0, 3.64, t, th, false, 'rgba(70,66,58,.30)'); if (L.h) rect(0, 3.64 - 0.33, 12, t, L.b);
    const font = `600 PX ${DECO}`, tw = Math.max(1.9, Math.min(4.2, wide(T, 0.40, font) + 0.5));
    for (const x of [3, 9]) {
      const y0 = y + (L.h ? bh + 0.20 : 0.12); rect(x - tw / 2 - 0.10, y0 - 0.10, tw + 0.2, 0.84, L.b); rect(x - tw / 2, y0, tw, 0.64, L.h && L.e !== L.b ? L.e : shade(L.b, 0.8)); speck(g, (x - tw / 2) * m, y0 * n, tw * m, 0.64 * n, 5, dark ? 0.22 : 0.3); text(T, x, y0 + 0.335, 0.40, font, '#efece0', tw - 0.3);
      const cw = Math.min(2.2, wide(T, 0.11, font) + 0.5); for (const o of [-1.5, 1.5]) { rect(x + o - cw / 2, y0 + 1.02, cw, 0.17, '#17181a'); text(T, x + o, y0 + 1.11, 0.115, font, '#f1efe6', cw - 0.1); }
    }
  } else if (L.k === 'irt' || L.k === 'bmt') {
    rect(0, 0, 12, 3.64, '#e4dfd0'); { const [t, th] = TILES.irt; tone(0, 3.64, t, th, 0.12); grid(0, 3.64, t, th, true, 'rgba(80,72,58,.26)'); }
    const y = 0.30, bh = 0.42; rect(0, y, 12, bh, L.e); rect(0, y + 0.05, 12, bh - 0.10, L.l); rect(0, y + 0.10, 12, bh - 0.20, L.b);
    for (let x = 0; x < 12; x += 0.30) { g.fillStyle = L.e; g.beginPath(); g.moveTo((x + 0.15) * m, (y + 0.12) * n); g.lineTo((x + 0.23) * m, (y + bh / 2) * n); g.lineTo((x + 0.15) * m, (y + bh - 0.12) * n); g.lineTo((x + 0.07) * m, (y + bh / 2) * n); g.fill(); }
    speck(g, 0, y * n, w, bh * n, 5, 0.34);
    for (const x of [0, 6, 12]) { rect(x - 0.36, y - 0.08, 0.72, 0.72, L.e); rect(x - 0.30, y - 0.02, 0.60, 0.60, L.b); rect(x - 0.25, y + 0.03, 0.50, 0.50, L.l); speck(g, (x - 0.36) * m, (y - 0.08) * n, 0.72 * m, 0.72 * n, 5, 0.3); text(T.replace(/\D/g, '') || T[0], x, y + 0.29, 0.34, `700 PX ${SERIF}`, L.b, 0.42); }
    const font = `700 PX ${SERIF}`, tw = Math.max(2.2, Math.min(4.6, wide(T, 0.38, font) + 0.7)), y0 = 1.16, H = 0.68;
    for (const x of [3, 9]) { rect(x - tw / 2 - 0.16, y0 - 0.16, tw + 0.32, H + 0.32, L.e); rect(x - tw / 2 - 0.09, y0 - 0.09, tw + 0.18, H + 0.18, L.l); rect(x - tw / 2 - 0.04, y0 - 0.04, tw + 0.08, H + 0.08, L.e); rect(x - tw / 2, y0, tw, H, L.t || L.b); speck(g, (x - tw / 2 - 0.16) * m, (y0 - 0.16) * n, (tw + 0.32) * m, (H + 0.32) * n, 5, 0.34); text(T, x, y0 + H / 2 + 0.015, 0.38, font, L.l, tw - 0.3); }
    rect(0, 3.64 - 0.52, 12, 0.05, L.e); if (L.k === 'irt') { rect(0, 3.64 - 0.47, 12, 0.47, '#9a7f5c'); for (let v = 3.17; v < 3.64; v += 0.05) rect(0, v, 12, 0.008, 'rgba(50,36,20,.5)'); }
  } else if (L.k === 'new') {
    rect(0, 0, 12, 3.64, '#17181b'); for (let y = 0.16; y < 3.3; y += 0.42) for (let x = 0; x < 12; x += 1.2) { const v = 232 + Math.random() * 10; g.fillStyle = `rgb(${v},${v - 1},${v - 5})`; g.fillRect(x * m + 1, y * n, 1.2 * m - 2, 0.385 * n); }
    const s = /^\d+/.exec(name)?.[0] || name.split(/[-–]/)[0]; for (let x = 1.8; x < 12; x += 3.6) text(s, x, 1.61, 0.27, `700 PX ${SANS}`, '#17181b', 1.1);
  } else {
    rect(0, 0, 12, 3.64, L.b); tone(0, 3.64, 0.10, 0.20, 0.14); grid(0, 3.64, 0.10, 0.20, false, 'rgba(40,30,24,.22)');
    rect(0, 0.62, 12, 0.50, '#101113'); rect(0, 0.665, 12, 0.02, '#fff'); for (const x of [2, 6, 10]) text(name.replace(/-/g, '–'), x, 0.90, 0.26, `700 PX ${SANS}`, '#fff', 3.4);
  }
  // grime: darker at the ceiling and the floor, a few drips
  let q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(45,38,28,.38)'); q.addColorStop(0.12, 'rgba(45,38,28,.04)'); q.addColorStop(0.85, 'rgba(45,38,28,0)'); q.addColorStop(1, 'rgba(35,30,24,.45)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  if (L.k !== 'new') for (let i = 0; i < 26; i++) { const x = Math.random() * w, l = (0.2 + Math.random() * 1.2) * n; q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(60,46,26,.22)'); q.addColorStop(1, 'rgba(60,46,26,0)'); g.fillStyle = q; g.fillRect(x, 0, 2 + Math.random() * 9, l); }
}
export const columnColor = (look) => (!look ? '#5c7a68' : look.k === 'new' ? '#b9bdc0' : look.k === 'ind' ? (look.b === '#16171a' ? '#4a5a6a' : shade(look.b, 0.82)) : look.k === 'late' ? '#6d6f72' : shade(look.b, 1.05));
