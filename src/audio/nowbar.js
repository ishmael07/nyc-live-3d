// What plays of your own music, small on the glass while you walk and drive: cover, song, back, pause, next. In a car with thumbs also the dial of the radio.
import { SIGN, markOf } from './music-app.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** Where a sign of the size of r fits among the others (L: rectangles): in its own column, else at the right or the left edge, whichever is highest up. -> [y, x] */
export function free(r, L, ...edges) {
  const S = L.slice().sort((a, b) => a.top - b.top); let best = null; for (const x of [r.left, ...edges]) { if (x < 6) continue; let y = r.top; for (const b of S) if (b.left < x + r.width + 6 && b.right > x - 6 && b.top < y + r.height + 6 && b.bottom > y - 6) y = b.bottom + 8; if (!best || y < best[0] - 1) best = [y, x]; } return best || [r.top, r.left];
}
/** Finds room for a sign: where the stylesheet puts it, else under or beside whatever else is written there just now (directions, the goal of a job, a message). right, left: how far from the edges it may stand instead. */
export function settle(el, right, left) {
  const s = el.style, H = el.parentNode?.getBoundingClientRect?.(); if (!H?.width) return; s.left = s.right = s.top = s.bottom = s.transform = ''; const r = el.getBoundingClientRect(), L = []; if (!r.width) return;
  for (const e of el.parentNode.children) { if (e === el) continue; const b = e.getBoundingClientRect(); if (!b.width || !b.height || b.width * b.height > 0.35 * H.width * H.height) continue; const c = getComputedStyle(e); if (c.visibility !== 'hidden' && +c.opacity > 0.05) L.push(b); } const [y, x] = free(r, L, H.left + H.width - right - r.width, H.left + left); if (x === r.left && y === r.top) return; s.left = `${x - H.left}px`; s.right = s.bottom = 'auto'; s.top = `${y - H.top}px`; s.transform = 'none';
}
/** dial(): the next place on the radio. */
export function createBar({ walk, mu, dial, doc = globalThis.document }) {
  let el = null, html = '', on = false, T = 0, car = false;
  const make = () => { const hud = walk.el?.querySelector?.('.wk-hud'); if (!hud) return null; el = doc.createElement('div'); el.className = 'pl-now'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Your music'); el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('dial' in b.dataset) dial(); else if (b.dataset.step) mu.step(+b.dataset.step); else mu.toggle(); draw(); }); hud.append(el); return el; };
  function draw() {
    if (!on || !(el || make())) return; const n = mu.now, e = mu.entry(mu.on); if (!e) return; const h = `${n?.art ? `<img src="${esc(n.art)}" alt="" referrerpolicy="no-referrer">` : ''}<p><b>${esc(n?.title || e.what)}</b><span>${esc(n?.band || e.name)}</span></p>${mu.on === 'spotify' ? markOf(mu.link, n?.title) : ''}<button data-step="-1" aria-label="Previous song">${SIGN.back}</button><button data-toggle aria-label="${mu.playing ? 'Pause' : 'Play'}" title="K">${mu.playing ? SIGN.pause : SIGN.play}</button><button data-step="1" aria-label="Next song">${SIGN.next}</button>${car ? `<button data-dial aria-label="Turn the radio">${SIGN.dial}</button>` : ''}`; if (h !== html) { el.innerHTML = html = h; T = 0; }
  }
  return { draw, get el() { return el; }, get on() { return on; },
    /** show: is there something of one's own on the dial; thumbs: a car is driven by touch */
    update(dt, show, thumbs) { if (car !== thumbs) { car = thumbs; draw(); } if (show !== on) { on = show; draw(); el?.classList.toggle('on', on); T = 0; } if (on && (T -= dt) <= 0) { T = 1; draw(); if (el) settle(el, 74, 14); } },
  };
}
