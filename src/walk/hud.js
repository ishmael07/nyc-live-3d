// What lies over the picture while walking: minimap, directions, street name, what the E key does, touch buttons.
import { parkAt } from './parks.js';
import { view, drawTiles, drawPath, shorten } from './nav/map.js';
import { nyParts } from '../live/timetable.js';
import { dataUrl } from '../city/source.js';
const FONT = '"Helvetica Neue",Helvetica,Arial,sans-serif';
const P = { left: 'M9 20v-7a3 3 0 0 1 3-3h7M9 5 4 10l5 5', right: '', ahead: 'M12 20V5m-6 6 6-6 6 6', back: 'M7 20V9a5 5 0 0 1 10 0v5m-4-4 4 4 4-4', 'slight-left': 'M15 20v-7L6 5m0 6V5h6', 'slight-right': '', flag: 'M6 21V4h12l-3 4 3 4H6', down: 'M4 5h4v4h4v4h4v4h4M4 13v6h6', up: 'M4 19h4v-4h4v-4h4V7h4M14 5h6v6', station: 'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM5 11h14M8 21l2-4m6 4-2-4', change: 'M5 9h13l-4-4M19 15H6l4 4', out: 'M10 4H5v16h5M14 8l4 4-4 4m4-4H9' };
P.right = 'M15 20v-7a3 3 0 0 0-3-3H5m10-5 5 5-5 5'; P['slight-right'] = 'M9 20v-7l9-8m-6 0h6v6';
export const icon = (k, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k] || P.ahead}"/></svg>`;
export const UI = { phone: 'M8 2.5h8A1.5 1.5 0 0 1 17.500 4v16a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500ZM10.500 18.700h3', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Zm9.500 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', jump: 'M12 19V6m-5 5 5-5 5 5M7 21h10', x: 'M6 6l12 12M18 6 6 18', loud: 'M4 9.5v5h3.500L12 18.500v-13L7.500 9.500H4ZM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11', mute: 'M4 9.5v5h3.500L12 18.500v-13L7.500 9.500H4ZM16 9.500l5 5M21 9.500l-5 5' };
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
export const clock = (t = Date.now()) => { const p = nyParts(t), h = +p.hour % 24; return `${h % 12 || 12}:${p.minute} ${h < 12 ? 'AM' : 'PM'}`; };

/** public/data/areas.json (scripts/build_areas.py): the quarters of the city. Returns what the place is called where x, y lies: the nearest of the names inside its area. */
export function openAreas(list) {
  const A = list.map(([names, rings]) => { const R = rings.map((r) => { const o = [r[0], r[1]]; for (let i = 2; i < r.length; i += 2) o.push(o[i - 2] + r[i], o[i - 1] + r[i + 1]); return o; }), b = [1e9, 1e9, -1e9, -1e9]; for (const o of R) for (let i = 0; i < o.length; i += 2) { b[0] = Math.min(b[0], o[i]); b[1] = Math.min(b[1], o[i + 1]); b[2] = Math.max(b[2], o[i]); b[3] = Math.max(b[3], o[i + 1]); } return { names, R, b }; });
  const within = (o, x, y) => { let on = false; for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) if (o[i + 1] > y !== o[j + 1] > y && x < ((o[j] - o[i]) * (y - o[i + 1])) / (o[j + 1] - o[i + 1]) + o[i]) on = !on; return on; }; let last = null;
  const has = (a, x, y) => x >= a.b[0] && x <= a.b[2] && y >= a.b[1] && y <= a.b[3] && a.R.some((o) => within(o, x, y));
  return (x, y) => { if (!last || !has(last, x, y)) last = A.find((a) => has(a, x, y)) || null; if (!last) return ''; let n = '', d = Infinity; for (const [name, u, v] of last.names) { const e = Math.hypot(u - x, v - y); if (e < d) { d = e; n = name; } } return n; };
}

export function createHud({ root, app, ctl, me, nav, store, streets, place, low }) {
  const { net, bus, places, bulletSVG, drawBullet } = app, el = document.createElement('div'); el.className = 'wk-hud'; el.innerHTML = `<div class="wk-nav" role="status" hidden></div><canvas class="wk-map" role="img" aria-label="Minimap"></canvas>
    <div class="wk-top"><span class="wk-time"></span><button class="wk-snd" aria-label="Sound" aria-pressed="false">${svg(UI.mute)}</button><button class="wk-exit" aria-label="Back to the map">${svg(UI.x)}</button></div><div class="wk-where"><b></b><span></span></div><button class="wk-act" hidden><kbd>E</kbd><span></span></button>
    <div class="wk-keys"><button data-k="jump" aria-label="Jump">${svg(UI.jump)}</button><button data-k="view" aria-label="Change camera">${svg(UI.eye)}</button><button data-k="phone" aria-label="Phone">${svg(UI.phone)}</button></div><div class="wk-help"></div>`; root.append(el);
  const $ = (q) => el.querySelector(q), cv = $('.wk-map'), g = cv.getContext('2d'), banner = $('.wk-nav'), act = $('.wk-act'), where = $('.wk-where'), help = $('.wk-help'), time = $('.wk-time'), snd = $('.wk-snd'); let W = 0, H = 0, D = 1, slow = 0, last = '', street = '', shown = 0, zoom = 1, action = null, mapT = 0;
  let areas = null; fetch(dataUrl(`${import.meta.env?.BASE_URL || '/'}data/areas.json`)).then((r) => (r.ok ? r.json() : [])).then((l) => { areas = openAreas(l); }, () => {}); const stops = Object.values(net.stops).filter((s) => s.r.length), q = [0, 0];
  const size = new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (!r.width) return; D = Math.min(low ? 2 : 2.5, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * D); cv.height = Math.round(H * D); }); size.observe(cv);
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('wk-exit')) ctl.tap('back'); else if (b === snd) hear(); else if (b === act) ctl.tap('use'); else if (b.dataset.k) ctl.tap(b.dataset.k); b.blur(); }); cv.addEventListener('click', () => ctl.tap('map'));
  const hear = async () => { await app.setSound(!app.sound()?.on); shut(); }, shut = () => { const on = !!app.sound()?.on; if (snd.getAttribute('aria-pressed') !== String(on)) { snd.setAttribute('aria-pressed', on); snd.innerHTML = svg(on ? UI.loud : UI.mute); } };
  const HELP = [['W A S D', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['P', 'phone'], ['V', 'camera'], ['N', 'sound'], ['Esc', 'map']]; help.innerHTML = HELP.map(([k, t]) => `<span><kbd>${k}</kbd> ${t}</span>`).join('');
  function map() {
    if (!W) return; const p = place(), under = p.kind !== 'street', goal = (under ? 1.5 : 1) * (1 + Math.min(1, Math.max(0, me.speed - 2) / 8)) * (p.kind === 'train' || p.kind === 'bus' ? 2.6 : 1); zoom += (goal - zoom) * 0.05;
    const V = view({ x: me.x, y: me.y, mpp: 1.02 * zoom * (170 / Math.min(230, W)), rot: me.yaw, cx: W / 2, cy: H * 0.62 }); g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#262b32'; g.fillRect(0, 0, W, H); drawTiles(g, store, V, W, H); if (under) { g.fillStyle = 'rgba(12,14,18,.45)'; g.fillRect(0, 0, W, H); }
    for (const l of nav.paths()) { const pts = l.lead ? [me.x, me.y, ...l.pts] : l.pts; if (pts.length > 2) drawPath(g, V, pts, l.color, l.ride ? 5 : 5.5); }
    const R = Math.hypot(W, H) * V.mpp * 0.7; for (const b of bus.map.values()) { if (Math.abs(b.x - me.x) > R || Math.abs(b.y - me.y) > R) continue; V.to(b.x, b.y, q); g.save(); g.translate(q[0], q[1]); g.rotate(V.a - b.h); g.fillStyle = '#4aa3ff'; g.strokeStyle = 'rgba(10,12,16,.8)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-5.5, -2.8, 11, 5.6, 1.6); g.stroke(); g.fill(); g.restore(); }
    const seen = new Set(); for (const s of stops) { if (Math.abs(s.x - me.x) > R || Math.abs(s.y - me.y) > R || seen.has(s.id)) continue; seen.add(s.id); V.to(s.x, s.y, q); const r = s.r.filter((x) => !/X$/.test(x)).slice(0, 4), n = r.length; r.forEach((id, i) => { const x = q[0] + (i - (n - 1) / 2) * 11.5; g.fillStyle = 'rgba(10,12,16,.85)'; g.beginPath(); g.arc(x, q[1], 7.2, 0, 7); g.fill(); drawBullet(g, net, id, x, q[1], 5.8); }); }
    const T = nav.trip; if (T) { V.to(T.to.x, T.to.y, q); const m = 13, x = Math.max(m, Math.min(W - m, q[0])), y = Math.max(m, Math.min(H - m, q[1])); g.fillStyle = '#b07cff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke(); }
    // north and the player
    { const a = V.a, nx = Math.sin(a), ny = -Math.cos(a), t = Math.min((nx > 0 ? W - 12 - V.cx : V.cx - 12) / Math.max(1e-3, Math.abs(nx)), (ny > 0 ? H - 12 - V.cy : V.cy - 12) / Math.max(1e-3, Math.abs(ny))), x = V.cx + nx * t, y = V.cy + ny * t; g.fillStyle = 'rgba(14,16,20,.82)'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 11px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', x, y + 0.5); }
    g.save(); g.translate(V.cx, V.cy); g.rotate(me.yaw - me.heading); g.beginPath(); g.moveTo(0, -10); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,12,16,.9)'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function text() {
    const n = nav.now, key = n ? `${n.route || n.icon}|${n.big}|${n.small}|${n.eta ? Math.round(n.eta / 60) : ''}` : ''; if (key !== last) { last = key; banner.hidden = !n; if (n) banner.innerHTML = `<i>${n.route ? bulletSVG(net, n.route, 40) : icon(n.icon, 34)}</i><div><b>${esc(n.big)}</b><span>${esc(n.small || '')}</span></div>`; banner.classList.toggle('warn', !!n?.warn); }
    /* real New York time, also when another light is chosen: the trains are live */ time.textContent = clock(); const p = place(); let a = '', b = '';
    if (p.kind === 'street') { a = streetAt(me.x, me.y); b = areas?.(me.x, me.y) || ''; const park = parkAt(me.x, me.y); if (park && a) b = park; else if (park) a = park; else if (!a) [a, b] = [b, '']; } else if (p.title) { a = p.title; b = p.sub || ''; }
    const k = a + '|' + b; if (k !== street) { street = k; where.firstChild.textContent = a; where.lastChild.textContent = b; shown = a ? 6 : 0; } where.classList.toggle('on', shown > 0);
  }
  function streetAt(x, y) { let best = '', bd = 26; for (const t of streets.tiles.values()) if (t) for (const e of t.edges) { if (!e.name) continue; const p = e.pts; for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay, L = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - dx * u, y - ay - dy * u) - (e.w || 8) / 2; if (d < bd) { bd = d; best = e.name; } } } return best ? shorten(best) : ''; }
  return {
    el, streetAt, prompt(a) { const k = a ? a.text : ''; if (k === action) return; action = k; act.hidden = !a; if (a) act.lastChild.textContent = a.text; },
    update(dt) { el.classList.toggle('touch', ctl.st.touch); shown -= dt; if (me.speed > 0.4) help.classList.add('off'); if ((mapT -= dt) <= 0) { mapT = low ? 0.05 : 0.03; map(); } if ((slow -= dt) <= 0) { slow = 0.25; text(); shut(); } if (ctl.take('sound')) hear(); },
    dispose() { size.disconnect(); el.remove(); },
  };
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
