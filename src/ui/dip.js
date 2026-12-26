// A short dip to black over a jump: someone goes through a door, into another station, onto a train.
const LONGEST = 5000; // ms: then the picture comes back, whatever is still missing

/** el: what covers the picture. -> dip(fn): does fn while it is dark. If fn gives a function back, it stays dark for as long as that one says that something is still missing. */
export const createDip = (el, { later = setTimeout, now = () => performance.now() } = {}) => (fn) => {
  el.classList.add('on'); later(() => {
    let more = null; const t = now(), up = () => { let on = false; try { on = typeof more === 'function' && now() - t < LONGEST && more(); } finally { if (on) later(up, 50); else el.classList.remove('on'); } };
    try { more = fn(); } finally { later(up, 160); }
  }, 190);
};
