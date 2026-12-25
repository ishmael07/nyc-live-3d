// Two small things on the screen that only jobs need: a bar for something that must not run out (or must not fill up), and the beat of the music.
import './jobs.css';
export function createScreen(root) {
  const el = (c, h) => { const d = document.createElement('div'); d.className = c; d.innerHTML = h; d.hidden = true; root.append(d); return d; }, bar = el('pj-meter', '<span></span><i><b></b></i>'), beat = el('pj-beat', '<div><u></u><i></i><i></i><i></i></div><p></p>'), dots = [...beat.querySelectorAll('i')], ring = beat.querySelector('u'), hint = beat.querySelector('p'); let name = '', w = -1, tone = '', on = null;
  beat.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); on?.(); });
  return {
    set tap(f) { on = f; },
    meter(v, n, bad) { if (v == null) { bar.hidden = true; return; } bar.hidden = false; if (n !== name) bar.firstChild.textContent = name = n; const p = Math.round(v * 100); if (p !== w) { w = p; bar.querySelector('b').style.width = `${p}%`; } const t = bad ? (v > 0.66 ? 'bad' : v > 0.33 ? 'mid' : '') : v < 0.3 ? 'bad' : v < 0.6 ? 'mid' : ''; if (t !== tone) bar.className = `pj-meter ${(tone = t)}`; },
    /** n: { k: beats so far, next: seconds to the next one, gap, flash }, s: the step */
    pulse(n, s) { if (!n) { beat.hidden = true; return; } if (beat.hidden) { beat.hidden = false; hint.textContent = root.querySelector('.wk-hud.touch') || root.classList.contains('touch') ? 'Tap on the beat' : 'Space on the beat'; } dots.forEach((d, i) => { const x = (n.next + i * n.gap) / (3 * n.gap); d.style.transform = `translateX(${(x * 210).toFixed(1)}px)`; d.style.opacity = n.k + 1 + i < 0 || n.k + 1 + i >= s.n ? 0.25 : 1; }); const c = n.ft > 0 ? (n.flash > 0 ? 'hit' : 'miss') : ''; if (ring.className !== c) ring.className = c; },
    clear() { bar.hidden = beat.hidden = true; },
  };
}
