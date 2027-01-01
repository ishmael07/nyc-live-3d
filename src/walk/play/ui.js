// Everything the game writes on the screen: money, health, stars, messages, talk, shops, the goal of a job, the speed of a car, the buttons for thumbs. One look, one place, so that nothing lies on top of anything else.
import { esc } from '../hud.js';
import { dollars } from './store.js';
import { say as lips } from '../people/face.js';
const el = (cls, html = '', tag = 'div') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; d.hidden = true; return d; }, STAR = '<svg viewBox="0 0 24 24"><path d="m12 2.5 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.7l-6.1 3.4 1.4-6.8L2.2 9.6l6.9-.8z"/></svg>';
export const icon = (d, fill = 0) => `<svg viewBox="0 0 24 24" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true"><path d="${d}"/></svg>`;

export function createUi({ root, ctl, me, play, app }) {
  const hud = root.querySelector('.wk-hud') || root, top = el('pl-top', `<div class="pl-stars">${STAR.repeat(5)}</div><div class="pl-cash"><b></b><i></i></div>`), bar = el('pl-health', '<i></i>'), feed = el('pl-feed'), sub = el('pl-say'), goal = el('pl-goal', '<b></b><span></span>'), card = el('pl-card', '<b></b><span></span>'), gauge = el('pl-gauge', '<b></b><span>mph</span><em></em>'), pads = el('pl-pads'), ask = el('pl-ask'), shop = el('pl-shop'), sheet = el('pl-sheet');
  hud.append(top, bar, feed, sub, goal, card, gauge, pads); root.append(ask, shop, sheet); feed.hidden = false; sub.setAttribute('role', 'status'); feed.setAttribute('role', 'status'); ask.setAttribute('role', 'dialog'); shop.setAttribute('role', 'dialog');
  const stars = [...top.querySelectorAll('svg')], cash = top.querySelector('.pl-cash b'), plus = top.querySelector('.pl-cash i'); let seen = 0, cashT = 0, plusT = 0, sum = 0, sayT = 0, cardT = 0, healthT = 0, G = null, gone = null, wasLocked = false, padKey = '', shown = -1, goalKey = '', mouth = null;
  /** Whose mouth goes along with the words on the screen: one at a time. p: a person with x and y, me, or nobody. */
  const speak = (p, text = '', ms = 0) => { if (mouth && mouth !== p) lips(mouth, ''); mouth = p && p.x != null ? p : null; if (mouth) lips(mouth, text, ms); };
  const money = () => { const c = play.store.cash; if (c !== shown) { shown = c; cash.textContent = dollars(c); } }, open = () => { wasLocked = !!document.pointerLockElement; ctl.free(); };
  play.on('cash', ({ sum: s }) => { sum = plusT > 0 ? sum + s : s; plusT = 2.6; cashT = 7; plus.textContent = dollars(sum, true); plus.className = sum < 0 ? 'less' : ''; }); play.on('health', ({ by }) => { healthT = 8; if (by < -4) { root.classList.remove('pl-hit'); void root.offsetWidth; root.classList.add('pl-hit'); } });
  const shut = (box, back) => { box.hidden = true; gone = null; ctl.st.grab = null; root.classList.remove('pl-busy'); if (back !== false && wasLocked) ctl.lock?.(); root.focus?.({ preventScroll: true }); };
  /** Moves the choice with the arrows, W and S, picks with E, Enter, Space or a number, leaves with Escape. */
  function keys(box, pick, leave) {
    const all = () => [...box.querySelectorAll('button[data-i]:not([disabled])')], at = () => all().findIndex((b) => b.classList.contains('on')), to = (i) => { const L = all(); if (!L.length) return; i = (i + L.length) % L.length; L.forEach((b, j) => b.classList.toggle('on', j === i)); L[i].scrollIntoView({ block: 'nearest' }); }; to(0);
    ctl.st.grab = (e) => { const c = e.code; if (c === 'Escape') leave(); else if (/^(ArrowDown|KeyS|ArrowRight|KeyD)$/.test(c)) to(at() + 1); else if (/^(ArrowUp|KeyW|ArrowLeft|KeyA)$/.test(c)) to(at() - 1); else if (/^(KeyE|KeyF|Enter|Space)$/.test(c)) { const b = all()[at()]; if (b && !e.repeat) pick(+b.dataset.i); } else if (/^Digit[1-9]$/.test(c)) { const b = box.querySelector(`button[data-i="${+c[5] - 1}"]:not([disabled])`); if (b) pick(+b.dataset.i); } else return false; return true; };
    box.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i != null) pick(+b.dataset.i); else if (b.dataset.x != null) leave(); };
  }
  const ui = { hud,
    get busy() { return !ask.hidden || !shop.hidden || !sheet.hidden; }, dollars, icon,
    /** A short message on the left: what you got, what somebody wrote. icon: svg string. */
    note(text, { title = '', icon: ic = '', ms = 5200 } = {}) { const d = el('pl-note', `${ic ? `<i>${ic}</i>` : ''}<div>${title ? `<b>${esc(title)}</b>` : ''}<span>${esc(text)}</span></div>`); d.hidden = false; feed.append(d); while (feed.children.length > 3) feed.firstChild.remove(); setTimeout(() => { d.classList.add('off'); setTimeout(() => d.remove(), 400); }, ms); },
    /** Somebody speaks: one line at the bottom. at: the person, so that a voice can come from there. */
    say(who, text, ms = 0, at = null) { sub.innerHTML = `${who ? `<b>${esc(who)}</b> ` : ''}${esc(text)}`; sub.hidden = false; sayT = ms ? ms / 1000 : 1.6 + text.length * 0.055; speak(who === 'You' ? me : at === me ? null : at, text, sayT * 1000); play.emit('say', { who, text, at }); }, hush() { sayT = 0; sub.hidden = true; speak(null); },
    /** What there is to do now. null takes it away. o: { left: seconds still to go, of: 0..1 how far } */
    goal(text, o = {}) { G = text ? { text, ...o } : null; }, get goalNow() { return G; },
    /** Big words over the whole screen: a job done, a place reached. kind: 'won' | 'lost' | '' */
    card(title, text = '', kind = '', ms = 4200) { card.className = `pl-card ${kind}`; card.children[0].textContent = title; card.children[1].textContent = text; card.hidden = false; void card.offsetWidth; card.classList.add('on'); cardT = ms / 1000; },
    /** Speed in metres per second; note: one short word under it (gear, station of the radio). null hides it. */
    gauge(v, note = '') { if (v == null) { gauge.hidden = true; return; } gauge.hidden = false; const n = Math.round(Math.abs(v) * 2.23694); if (n !== gauge.n) gauge.children[0].textContent = gauge.n = n; if (note !== gauge.note) gauge.children[2].textContent = gauge.note = note; },
    /** Buttons for thumbs instead of the usual three: [{ k: name for ctl.held or ctl.take, icon: svg, label, hold: pressed as long as the finger is on it, big }]. null brings the usual ones back. They lie at the right thumb; what has `left` lies at the left one instead of the stick. */
    pads(list) {
      const key = list ? list.map((p) => p.k + !!p.on).join() : ''; if (key === padKey) return; padKey = key; for (const b of pads.querySelectorAll('button')) ctl.hold(b.dataset.p, false); root.classList.toggle('pl-pad', !!list); pads.hidden = !list; pads.innerHTML = (list || []).map((p) => `<button data-p="${p.k}" ${p.hold ? 'data-h' : ''} class="${p.big ? 'big' : ''}${p.left ? ' left' : ''}${p.on ? ' on' : ''}" aria-label="${esc(p.label || p.k)}">${p.icon || `<b>${esc(p.label || p.k)}</b>`}</button>`).join('');
    },
    /** A talk with choices. o: { who, text, at: the person who says it, options: [text or { text, value, dim: cannot be chosen, note }] } -> Promise of the value (its place in the list when none is given), null when left. */
    ask({ who = '', text = '', options = ['OK'], at = null }) {
      ui.close(); open(); const O = options.map((q, i) => (typeof q === 'string' ? { text: q, value: i } : { value: i, ...q })); ask.innerHTML = `${who ? `<h3>${esc(who)}</h3>` : ''}<p>${esc(text)}</p><div>${O.map((q, i) => `<button data-i="${i}" ${q.dim ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(q.text)}</span>${q.note ? `<em>${esc(q.note)}</em>` : ''}</button>`).join('')}</div>`; ask.hidden = false; root.classList.add('pl-busy');
      if (text) { speak(at, text); play.emit('say', { who, text, at }); } return new Promise((ok) => { const end = (v) => { if (gone !== end) return; if (mouth === at) speak(null); shut(ask); ok(v); }; gone = end; keys(ask, (i) => end(O[i].value), () => end(null)); });
    },
    /** A counter with things to buy. o: { title, sub, items: [{ id, name, price: cents, note, icon, dim }], buy(item) -> text to show, or false } -> Promise when it is closed. `items` may be a function: it is asked again after each purchase. */
    shop({ title, sub: s = '', items, buy, verb = '' }) {
      ui.close(); open(); const L = () => (typeof items === 'function' ? items() : items); let I = L();
      const paint = (keep) => { I = L(); const on = keep ? [...shop.querySelectorAll('button[data-i]')].findIndex((b) => b.classList.contains('on')) : 0, y = shop.querySelector('ul')?.scrollTop || 0; shop.innerHTML = `<header><div><h3>${esc(title)}</h3><p>${esc(s)}</p></div><button data-x aria-label="Leave">${icon('M6 6l12 12M18 6 6 18')}</button></header><ul>${I.map((q, i) => `<li><button data-i="${i}" ${q.dim ? 'disabled' : ''}>${q.icon ? `<i>${q.icon}</i>` : ''}<span><b>${esc(q.name)}</b>${q.note ? `<em>${esc(q.note)}</em>` : ''}${q.good ? `<small>${esc(q.good)}</small>` : ''}</span>${q.have ? `<u>${q.have}</u>` : ''}<strong class="${q.price > play.store.cash ? 'dear' : ''}">${q.tag || (q.price ? dollars(q.price) : verb || 'Free')}</strong></button></li>`).join('')}</ul><footer><span></span><b>${dollars(play.store.cash)}</b></footer>`; const B = shop.querySelectorAll('button[data-i]'); (B[on] || B[0])?.classList.add('on'); shop.querySelector('ul').scrollTop = y; };
      paint(); shop.hidden = false; root.classList.add('pl-busy'); return new Promise((ok) => { const end = () => { if (gone !== end) return; shut(shop); ok(); }; gone = end; keys(shop, async (i) => { const q = I[i]; if (!q || q.dim) return; let r; if (q.price > play.store.cash) r = 'Not enough money'; else r = await buy(q); if (gone !== end) return; paint(true); if (r) { const f = shop.querySelector('footer span'); f.textContent = r; f.className = 'new'; } }, end); });
    },
    /** An empty screen for something bigger (the bag): the caller fills `el` and takes the keys with grab(fn). end() is called when it is closed, by whomever. */
    sheet(cls = '', end = null) { ui.close(); open(); sheet.className = `pl-sheet ${cls}`; sheet.innerHTML = ''; sheet.hidden = false; root.classList.add('pl-busy'); const off = () => { if (gone !== off) return; shut(sheet); sheet.innerHTML = ''; end?.(); }; gone = off; return { el: sheet, close: off, grab(f) { ctl.st.grab = f; } }; },
    back() { if (!gone) return false; gone(null); return true; }, close() { gone?.(null); }, stars(n, flash = false) { top.classList.toggle('flash', flash); stars.forEach((s, i) => s.classList.toggle('on', i < n)); seen = n; },
    update(dt) {
      money(); cashT -= dt; if (plusT > 0 && (plusT -= dt) <= 0) plus.textContent = ''; const show = cashT > 0 || !shop.hidden || !!play.jobs?.now || seen > 0; top.hidden = !show; top.classList.toggle('law', seen > 0); const h = play.store.health; healthT -= dt; bar.hidden = h >= 100 && healthT <= 0; bar.firstChild.style.width = `${h}%`; bar.classList.toggle('low', h < 30);
      if (sayT > 0 && (sayT -= dt) <= 0) sub.hidden = true; if (cardT > 0 && (cardT -= dt) <= 0) { card.classList.remove('on'); setTimeout(() => { if (cardT <= 0) card.hidden = true; }, 500); }
      if (G) { if (G.left != null) G.left = Math.max(0, G.left - dt); const s = G.left == null ? (G.of == null ? '' : `${Math.round(G.of * 100)} %`) : `${Math.floor(G.left / 60)}:${String(Math.floor(G.left % 60)).padStart(2, '0')}`, k = G.text + s; if (k !== goalKey) { goalKey = k; goal.children[0].textContent = G.text; goal.children[1].textContent = s; goal.classList.toggle('late', G.left != null && G.left < 15); } } goal.hidden = !G;
    },
  };
  const press = (e, on) => { const b = e.target.closest?.('button[data-p]'); if (!b) return; e.preventDefault(); e.stopPropagation(); if ('h' in b.dataset) { b.classList.toggle('down', on); ctl.hold(b.dataset.p, on); if (on) try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } } else if (on) ctl.tap(b.dataset.p); };
  pads.addEventListener('pointerdown', (e) => press(e, true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pads.addEventListener(n, (e) => press(e, false));
  return ui;
}
