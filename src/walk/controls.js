// Keyboard, mouse, gamepad and touch, reduced to: where to go, where to look, and a few named buttons.
import { stick as thumb, sweep } from './feel.js';
export function createControls(root) {
  const keys = new Set(), press = new Map() /* which button, and how long ago: [seconds, pictures] */, st = { mx: 0, my: 0, run: false, dx: 0, dy: 0, zoom: 0, touch: matchMedia('(pointer:coarse)').matches, locked: false }; let on = false, stick = null, look = null, autorun = 0, rim = 0, sprint = false; const A = [0, 0];
  const MAP = { KeyE: 'use', KeyF: 'use', Enter: 'use', Space: 'jump', KeyV: 'view', KeyN: 'sound', KeyC: 'view', KeyM: 'map', KeyP: 'phone', KeyT: 'phone', KeyH: 'hail', Escape: 'back', KeyR: 'radio', KeyB: 'bag', KeyG: 'drop', KeyL: 'lights', KeyX: 'shove', KeyQ: 'talk', KeyJ: 'jobs' }, HELD = { jump: ['Space'], hail: ['KeyH'], run: ['ShiftLeft', 'ShiftRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], back: ['KeyC'] }, thumbs = new Set();
  /** Does this key belong to what has the focus? Everything typed does; a switch or slider only needs the arrows, Space and Enter; a button Enter, and in the phone Space too. */
  const theirs = (e) => { const t = e.target, n = t?.tagName || ''; if (n === 'INPUT' && /^(checkbox|range)$/.test(t.type)) return !/^(Key[WASDMPT]|Escape|Shift)/.test(e.code); if (/^(INPUT|TEXTAREA|SELECT)$/.test(n)) return true; return (e.code === 'Enter' && !!t?.closest?.('button,a')) || (e.code === 'Space' && !!t?.closest?.('button,a') && !!t.closest('.wk-phone')); };
  const kd = (e) => { if (!on || theirs(e) || e.metaKey || e.ctrlKey || e.altKey) return; if (st.grab?.(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; } /* a talk or a shop has the keys */ if (/^(Key[WASDEFVCMPTHRNBGLXQJ]|Digit|Arrow|Space|Shift|Escape|Enter)/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } if (!e.repeat) { keys.add(e.code); if (MAP[e.code]) tap(MAP[e.code]); } };
  const ku = (e) => { keys.delete(e.code); }, blur = () => { keys.clear(); thumbs.clear(); stick = look = null; st.mx = st.my = 0; };
  addEventListener('keydown', kd, true); addEventListener('keyup', ku, true); addEventListener('blur', blur);
  const pad = document.createElement('div'); pad.className = 'wk-stick'; pad.innerHTML = '<i></i>'; pad.hidden = true; root.append(pad); const nub = pad.firstChild;
  root.addEventListener('pointerdown', (e) => {
    if (!on || e.target !== root) return; e.preventDefault(); root.focus?.({ preventScroll: true }); try { root.setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ }
    if (e.pointerType === 'mouse') { if (!document.pointerLockElement && root.requestPointerLock) { grab(); } look = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    st.touch = true; if (e.clientX < innerWidth * 0.45 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; pad.hidden = false; pad.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; nub.style.transform = ''; } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', (e) => {
    if (!on) return; if (document.pointerLockElement === root) { st.dx += e.movementX * 0.0023; st.dy += e.movementY * 0.0023; return; }
    if (stick?.id === e.pointerId) { const R = 54; let x = e.clientX - stick.x, y = e.clientY - stick.y; const l = Math.hypot(x, y); if (l > R * 1.5) { stick.x += x * (1 - (R * 1.5) / l); stick.y += y * (1 - (R * 1.5) / l); x = e.clientX - stick.x; y = e.clientY - stick.y; pad.style.transform = `translate(${stick.x}px,${stick.y}px)`; } const k = Math.min(1, l / R), q = l || 1; st.mx = (x / q) * k; st.my = (-y / q) * k; autorun = l > R * 1.25 ? 1 : l < R ? 0 : autorun; nub.style.transform = `translate(${(x / q) * Math.min(l, R)}px,${(y / q) * Math.min(l, R)}px)`; pad.classList.toggle('run', !!autorun); }
    else if (look?.id === e.pointerId) { const mouse = e.pointerType === 'mouse', px = Math.hypot(e.clientX - look.x, e.clientY - look.y), at = e.timeStamp || 0, v = (px * 1000) / Math.max(4, at - (look.t || at - 16)), s = mouse ? 0.0042 : 0.0062 * (1 + 0.6 * Math.max(0, Math.min(1, (v - 600) / 1400))); look.t = at; /* a quick thumb turns farther */ st.dx += (e.clientX - look.x) * s; st.dy += (e.clientY - look.y) * s; look.x = e.clientX; look.y = e.clientY; }
  });
  const up = (e) => { if (stick?.id === e.pointerId) { stick = null; st.mx = st.my = 0; autorun = 0; pad.hidden = true; } if (look?.id === e.pointerId) look = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  root.addEventListener('wheel', (e) => { if (on && e.target === root) { e.preventDefault(); st.zoom += Math.sign(e.deltaY); } }, { passive: false }); root.addEventListener('contextmenu', (e) => { if (on) e.preventDefault(); });
  /** A button that nobody asks for within a moment was not meant for what comes later. */
  const LATE = 0.4, tap = (n) => press.set(n, [0, 0]), fade = (dt) => { for (const [n, p] of press) { p[0] += dt || 0; if (++p[1] > 3 && p[0] > LATE) press.delete(n); } };
  const has = (...k) => k.some((q) => keys.has(q)); let gp = [];
  /** The mouse belongs to the view: as the hand moves it, without the speeding up of the desk, where the browser can do that. */
  function grab() { try { const p = root.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.((e) => { if (e?.name === 'NotSupportedError') try { root.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging works too */ } }); } catch { /* dragging works too */ } }
  return {
    st, press, set(v) { on = v; blur(); press.clear(); if (!v && document.pointerLockElement === root) document.exitPointerLock?.(); }, free() { if (document.pointerLockElement === root) document.exitPointerLock?.(); },
    /** What the player asks for in this frame: move x (right), y (ahead), run, look dx, dy. */
    read(out, dt) { fade(dt);
      let x = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0), y = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0), run = has('ShiftLeft', 'ShiftRight'), soft = 0; if (!x && !y && stick) { thumb(st.mx, st.my, A); x = A[0]; y = A[1]; soft = Math.hypot(x, y); run = !!autorun; }
      const g = navigator.getGamepads?.()?.[0]; if (g) { thumb(g.axes[0] || 0, g.axes[1] || 0, A); if (A[0] || A[1]) { x = A[0]; y = -A[1]; soft = Math.hypot(x, y); if (g.buttons[10]?.pressed) sprint = true; if (soft < 0.6) sprint = false; run ||= sprint || g.buttons[0]?.pressed; } else sprint = false; /* pressing the stick once runs on until it is let go */ thumb(g.axes[2] || 0, g.axes[3] || 0, A); const r = Math.hypot(A[0], A[1]); rim = r > 0.95 ? rim + dt : 0; if (r) { const w = (sweep(r, rim) * dt) / r; st.dx += A[0] * w; st.dy += A[1] * w * 0.69; } ['jump0', 'back', 'use', 'hail', '', '', '', '', 'map', 'phone'].forEach((n, i) => { const d = !!g.buttons[i]?.pressed; if (d && !gp[i] && n && n !== 'jump0') tap(n); gp[i] = d; }); }
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } out.x = x; out.y = y; out.run = run; out.soft = Math.min(1, soft); /* how far a stick is pushed; 0: keys */ out.dx = st.dx * (st.look || 1); out.dy = st.dy * (st.look || 1) * (st.invert ? -1 : 1); out.zoom = st.zoom; out.hold = !!look; /* a finger or the mouse is on the view */ out.lock = document.pointerLockElement === root; out.gas = Math.max(g?.buttons[7]?.value || 0, thumbs.has('gas') ? 1 : 0); out.brake = Math.max(g?.buttons[6]?.value || 0, thumbs.has('brake') ? 1 : 0); st.dx = st.dy = st.zoom = 0; return out;
    },
    take(n) { return press.delete(n); }, tap,
    /** Is it down right now? run, jump, hail, up, down, left, right, back, or the name of a button for the thumb (play/ui.js pads). */
    held(n) { return thumbs.has(n) || (HELD[n] ? has(...HELD[n]) : false); }, hold(n, v) { if (v) thumbs.add(n); else thumbs.delete(n); }, lock() { if (on && !st.touch && !document.pointerLockElement) grab(); },
  };
}
