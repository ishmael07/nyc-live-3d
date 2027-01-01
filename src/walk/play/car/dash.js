// The instruments on the screen while one drives: speed as a big number in a thin arc, a fine arc for the revolutions (or for the power of an electric car), the gear, the lamps that are on, what is wrong with the car, and the limit of the street.
// reading() says what there is to show and knows no page; createDash() draws it and touches the page only where something has changed.
const { min, max, abs, ceil, round } = Math, clamp = (x, a, b) => max(a, min(b, x)), MPH = 2.23694;
/** The arc runs over 240 degrees. In town everything happens between 0 and 40, so the lower speeds have more room on it. top: the last number of the arc. */
export const along = (mph, top) => clamp(mph / top, 0, 1) ** 0.72;
export const topOf = (K) => clamp(ceil((K.top * MPH * 1.05) / 20) * 20, 100, 200);
/** c: the car, i: the pedals, e: { limit, blink, hand, off: nobody at the wheel yet }. o is filled again and again. */
export function reading(c, i = {}, e = {}, o = {}) {
  const b = c.b, K = b.K, ev = K.gears === 1, v = abs(c.v || 0), mph = round(v * MPH), dead = b.health <= 0 || !b.on; o.mph = mph; o.top = topOf(K); o.arc = round(along(v * MPH, o.top) * 400) / 400; o.ev = ev;
  const push = (b.back ? i.brake : i.gas) || 0, slow = (b.back ? i.gas : i.brake) || 0; o.rev = dead ? 0 : ev ? round(clamp(push ? b.load * min(1, 0.3 + v / 14) : v > 1 ? -max(0.25 * min(1, v / 6), slow * min(1, v / 10)) : 0, -1, 1) * 50) / 50 : round(clamp(b.rpm / (K.red * 1.08), 0, 1) * 100) / 100; o.hot = !ev && b.rpm > K.red * 0.94;
  o.hand = !!i.hand && !dead; o.gear = dead ? (v > 0.3 ? 'N' : 'P') : b.back ? 'R' : o.hand && v < 0.3 && !push ? 'P' : 'D'; o.step = o.gear === 'D' && !ev ? b.gear : 0;
  o.left = (c.sig === 1 || c.sig === 2) && !!e.blink; o.right = (c.sig === -1 || c.sig === 2) && !!e.blink; o.lamp = !(c.on > 0) ? 0 : c.high ? 2 : 1; o.sick = b.health <= 0 ? 2 : b.health < 38 ? 1 : 0;
  o.limit = e.limit || 0; o.over = o.limit ? (mph > o.limit + 10 ? 2 : mph > o.limit + 1 ? 1 : 0) : 0; o.mark = o.limit ? round(along(o.limit, o.top) * 400) / 400 : -1; return o;
}
const CX = 110, CY = 108, A0 = 150, SPAN = 240, at = (r, k) => { const a = ((A0 + SPAN * k) * Math.PI) / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)].map((x) => x.toFixed(2)); };
const arc = (r, a = 0, b = 1) => `M${at(r, a)}A${r} ${r} 0 ${SPAN * (b - a) > 180 ? 1 : 0} 1 ${at(r, b)}`, tick = (k, a, b) => `M${at(a, k)}L${at(b, k)}`;
const LAMP = ['', 'M12 5.500c-5 0-7.500 2.800-7.500 6.500s2.500 6.500 7.500 6.500c1.500-1.800 2-4 2-6.500s-.5-4.700-2-6.500ZM17 7l4.500 1.800M17.500 11l4.500 1.800M17 15l4.500 1.800', 'M12 5.500c-5 0-7.500 2.800-7.500 6.500s2.500 6.500 7.500 6.500c1.500-1.800 2-4 2-6.500s-.5-4.700-2-6.500ZM17 7.500h5M17.500 12h5M17 16.500h5'];
const HAND = 'M12 5.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM10.200 15V9h2.300a1.900 1.900 0 0 1 0 3.800h-2.300M3.600 6.200a10.500 10.500 0 0 0 0 11.600M20.400 6.200a10.500 10.500 0 0 1 0 11.600', SICK = 'M4 9.500v6M4 12.500h2.500M6.500 9h3l1.500-2h5v2h2v2h2.500v6H18l-1.500 2H10l-2-2H6.500ZM10 4.500h5M12.500 4.500V7', TURN = 'M10 3.500 2.500 11l7.500 7.500v-4.300h9V7.800h-9z';
const line = (c, d) => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
let uid = 0;
export function createDash(hud) {
  const el = document.createElement('div'), id = `dg${uid++}`, was = { top: 0 }, now = {}; el.className = 'pl-dash'; el.hidden = true; el.setAttribute('role', 'img');
  el.innerHTML = `<svg class="da-arc" viewBox="0 0 220 176" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="206" y2="0"><stop stop-color="#58c7ff"/><stop offset=".55" stop-color="#a9b6ff"/><stop offset="1" stop-color="#ff7a66"/></linearGradient></defs>
    <path class="bed" d="${arc(96)}"/><path class="tk" d=""/><path class="sp" stroke="url(#${id})" pathLength="100" stroke-dasharray="0 200" d="${arc(96)}"/><path class="lim" d="${tick(0, 89, 103)}"/>
    <path class="bed2" d="${arc(85)}"/><path class="red" d="${arc(85, 0.87, 1)}"/><path class="rv" pathLength="100" stroke-dasharray="0 200" d="${arc(85)}"/></svg>
    <b class="da-n">0</b><i class="da-u">mph</i><p class="da-g"><b>P</b><s></s></p><svg class="da-l" viewBox="0 0 22 22" aria-hidden="true"><path d="${TURN}"/></svg><svg class="da-r" viewBox="0 0 22 22" aria-hidden="true"><path d="${TURN}"/></svg>
    <div class="da-i">${line('hd', HAND)}${line('lo', LAMP[1])}${line('hi', LAMP[2])}${line('sk', SICK)}</div><div class="da-lim" hidden><small>SPEED<br>LIMIT</small><b></b></div>`;
  hud.append(el); const $ = (q) => el.querySelector(q), sp = $('.sp'), rv = $('.rv'), lim = $('.lim'), tk = $('.tk'), n = $('.da-n'), g = $('.da-g b'), s = $('.da-g s'), sign = $('.da-lim'), num = $('.da-lim b'), set = (k, f) => { if (was[k] !== now[k]) { was[k] = now[k]; f(now[k]); } }, flag = (k, c, v = (x) => !!x) => set(k, (x) => el.classList.toggle(c, v(x))); let on = false, off = 0;
  return {
    el, get on() { return on; },
    /** What the page shows from now on; costs nothing where it shows it already. */
    show(c, i, e) {
      if (!on) { on = true; clearTimeout(off); el.hidden = false; void el.offsetWidth; el.classList.add('on'); } reading(c, i, e, now); set('top', (t) => { let d = ''; for (let q = 0; q <= t; q += t > 140 ? 40 : 20) d += tick(along(q, t), 102, 107); tk.setAttribute('d', d); });
      set('mph', (x) => { n.textContent = x; el.setAttribute('aria-label', `${x} miles an hour`); }); set('arc', (x) => sp.setAttribute('stroke-dasharray', `${(x * 100).toFixed(2)} 200`)); flag('ev', 'ev'); flag('hot', 'hot');
      set('rev', (x) => { if (now.ev) { const a = x < 0 ? 25 + x * 25 : 25; rv.setAttribute('stroke-dasharray', `0 ${a.toFixed(1)} ${(x < 0 ? -x * 25 : x * 75).toFixed(1)} 200`); el.classList.toggle('back', x < 0); } else rv.setAttribute('stroke-dasharray', `${(x * 100).toFixed(1)} 200`); });
      set('gear', (x) => { g.textContent = x; }); set('step', (x) => { s.textContent = x || ''; }); flag('left', 'tl'); flag('right', 'tr'); flag('hand', 'hb'); set('lamp', (x) => { el.classList.toggle('low', x === 1); el.classList.toggle('high', x === 2); }); set('sick', (x) => { el.classList.toggle('ill', x > 0); el.classList.toggle('dead', x > 1); });
      set('limit', (x) => { sign.hidden = !x; num.textContent = x || ''; sign.setAttribute('aria-label', x ? `Speed limit ${x}` : ''); }); set('mark', (x) => { lim.style.display = x < 0 ? 'none' : ''; if (x >= 0) lim.setAttribute('d', tick(x, 90.500, 101.500)); }); set('over', (x) => { el.classList.toggle('over', x === 2); el.classList.toggle('near', x === 1); });
    },
    hide(now = false) { if (!on && !now) return; on = false; el.classList.remove('on'); clearTimeout(off); if (now) el.hidden = true; else off = setTimeout(() => { el.hidden = true; }, 380); },
  };
}
