// Scenes: a few shots cut like in a film, black bars, one line after the other. E or a tap: next line. Escape: the rest of it.
import { TAU, wrap, clamp, dist } from './ground.js';
const lerp = (a, b, k) => a + (b - a) * k, soft = (x) => x * x * (3 - 2 * x), HEAD = 1.58;
/** How long a line stays when nobody presses anything, seconds. */
export const reading = (text) => 1.5 + text.length * 0.056;
/** Which shot suits a line when the scene does not say: first both people, then whoever speaks, now and then from farther away. */
export function shotFor(i, n, who, was) { if (!i) return 'two'; if (i === n - 1 && n > 5) return 'wide'; if (who === 'you') return 'me'; if (!who) return 'wide'; return was === 'them' ? 'close' : 'them'; }

export function createScene({ play, root }) {
  const W = play.walk, me = play.me, bars = root && document.createElement('div'); if (bars) { bars.className = 'pj-bars'; bars.innerHTML = '<i></i><button>Skip</button><i></i>'; bars.hidden = true; root.append(bars); }
  let S = null, side = 1, seed = 0; const eye = { x: 0, y: 0, z: 0 }, at = { x: 0, y: 0, z: 0 };
  const clear = (ax, ay, bx, by) => { const w = play.world || W.ins?.world; return w?.clear ? w.clear(ax, ay, bx, by, (me.z || 0) + 1.5) : 1; };
  const groundOf = (p) => p.z ?? me.z ?? 0.15;
  /** Where the lens is and what it looks at: k 0..1 through the shot. A shot of its own: { from, to, look, lookTo: [x, y, z] from the place of the scene, fov }. All shots stay on one side of the two people, so that left stays left. */
  function lens(shot, k, t) {
    if (typeof shot === 'object') { const o = shot.around || S.at || me, z = groundOf(o), cs = Math.cos(o.turn || 0), sn = Math.sin(o.turn || 0), a = shot.from, b = shot.to || a, l0 = shot.look || [0, 0, 1.5], l1 = shot.lookTo || l0, e = soft(k); let u = lerp(a[0], b[0], e), v = lerp(a[1], b[1], e); eye.x = o.x + u * cs - v * sn; eye.y = o.y + u * sn + v * cs; eye.z = z + lerp(a[2], b[2], e); u = lerp(l0[0], l1[0], e); v = lerp(l0[1], l1[1], e); at.x = o.x + u * cs - v * sn; at.y = o.y + u * sn + v * cs; at.z = z + lerp(l0[2], l1[2], e); return shot.fov || 42; }
    const A = me, B = S.with || { x: me.x + Math.cos(me.heading) * 1.6, y: me.y + Math.sin(me.heading) * 1.6, z: me.z }, za = groundOf(A) + HEAD - (A.seat ? 0.4 : 0), zb = groundOf(B) + HEAD - (B.move === 'sit' ? 0.45 : 0), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, px = -uy * side, py = ux * side, mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, sway = Math.sin(t * 0.7 + seed) * 0.02; let fov = 36;
    const set = (x, y, z, u, v, w) => { eye.x = x; eye.y = y; eye.z = z; at.x = u; at.y = v; at.z = w; };
    if (shot === 'them') { set(A.x - ux * 0.95 + px * 0.55, A.y - uy * 0.95 + py * 0.55, za + 0.13, B.x + px * 0.08, B.y + py * 0.08, zb - 0.12); fov = 33 - k * 2; }
    else if (shot === 'me') { set(B.x + ux * 0.95 + px * 0.55, B.y + uy * 0.95 + py * 0.55, zb + 0.13, A.x + px * 0.08, A.y + py * 0.08, za - 0.12); fov = 33 - k * 2; }
    else if (shot === 'close') { set(B.x - ux * 1.5 + px * 0.75, B.y - uy * 1.5 + py * 0.75, zb + 0.02, B.x, B.y, zb - 0.05); fov = 25 - k * 1.5; }
    else if (shot === 'mine') { set(A.x + ux * 1.5 + px * 0.75, A.y + uy * 1.5 + py * 0.75, za + 0.02, A.x, A.y, za - 0.05); fov = 25 - k * 1.5; }
    else if (shot === 'wide') { const r = 5.2 - k * 0.5; set(mx + px * r - ux * 1.4, my + py * r - uy * 1.4, Math.max(za, zb) + 0.75, mx, my, (za + zb) / 2 - 0.35); fov = 42; }
    else if (shot === 'high') { set(mx + px * 7 - ux * 5, my + py * 7 - uy * 5, za + 6.5 + k, mx, my, za - 0.6); fov = 46; }
    else { const r = 2.5 + L * 0.35 - k * 0.2; set(mx + px * r - ux * 0.5, my + py * r - uy * 0.5, (za + zb) / 2 + 0.02, mx, my, (za + zb) / 2 - 0.22); fov = 37; }
    eye.z += sway; at.x += sway * 0.6; return fov;
  }
  /** Passers-by between the lens and the people it shows step out of the picture (people/index.js asks for everybody close). */
  const inShot = (p) => { if (!S || p === S.with || S.talkers?.includes(p) || p.cast) return false; const dx = at.x - eye.x, dy = at.y - eye.y, L = Math.hypot(dx, dy) || 1, ax = p.x - eye.x, ay = p.y - eye.y, t = (ax * dx + ay * dy) / L; if (Math.hypot(ax, ay) < 1.1) return true; if (dist(p, me) < 0.85 || (S.with && dist(p, S.with) < 0.85)) return true; return L < 14 && t > 0 && t < L + 0.2 && Math.abs(ax * dy - ay * dx) / L < 0.3 + 0.24 * Math.min(t, 4); };
  /** The side of the two people on which there is more room for the camera. */
  function sideOf() { const B = S.with; if (!B) return 1; const mx = (me.x + B.x) / 2, my = (me.y + B.y) / 2, dx = B.x - me.x, dy = B.y - me.y, L = Math.hypot(dx, dy) || 1, f = (s) => clear(mx, my, mx - (dy / L) * s * 6, my + (dx / L) * s * 6); return f(1) + 0.05 >= f(-1) ? 1 : -1; }
  function next() {
    S.i++; const l = S.lines[S.i]; if (!l) return end(); const [who, text, shot] = l; S.t = 0; S.len = l[3] || reading(text || '') ; S.was = S.shot; S.shot = shot || S.shots?.[S.i] || shotFor(S.i, S.lines.length, who, S.was); seed = S.i * 1.7; if (S.shot !== S.was) W.view?.snap?.();
    const p = who && who !== 'you' ? S.people?.(who) : null; for (const q of S.talkers || []) { if (q.move === 'talk') q.move = 'listen'; } if (p && !p.pose) { p.move = 'talk'; } S.hands?.(who === 'you' ? 'talk' : ''); if (text) play.ui.say(S.name ? S.name(who) : who, text, (S.len + 0.4) * 1000, p || me); else play.ui.hush(); l[4]?.();
  }
  function end() { const s = S; if (!s) return; S = null; me.lens = null; if (bars) { bars.classList.remove('on'); setTimeout(() => { if (!S) bars.hidden = true; }, 420); root.classList.remove('pj-scene'); } if (play.ctl?.st.grab === grab) play.ctl.st.grab = null; play.ui.hush(); s.hands?.(''); for (const q of s.talkers || []) if (!q.pose && (q.move === 'talk' || q.move === 'listen')) q.move = q.rest || 'stand'; W.view?.snap?.(); s.ok(true); }
  const grab = (e) => { if (!S) return false; if (e.repeat) return true; if (e.code === 'Escape') end(); else if (/^(KeyE|KeyF|Space|Enter)$/.test(e.code) && S.t > 0.25) next(); return true; };
  bars?.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (e.target.closest('button')) end(); else if (S && S.t > 0.25) next(); });
  return {
    get on() { return !!S; }, get shot() { return S?.shot; }, skip: () => end(), next: () => S && next(),
    /** lines: [[who, text, shot, seconds, fn], ...]; with: whoever one talks to; talkers: everybody whose arms move; at: what fixed shots are measured from. -> Promise when it is over. */
    play(o) {
      if (S) end(); return new Promise((ok) => { S = { i: -1, t: 0, shot: '', ...o, lines: o.lines.slice(), ok }; side = sideOf(); if (S.with) { const a = Math.atan2(S.with.y - me.y, S.with.x - me.x); if (!play.vehicle) { me.heading = a; } if (S.with.turn && !S.with.fixed) S.with.turn(me); for (const q of S.talkers || []) if (q !== S.with && q.turn && !q.fixed) q.turn(me); } me.vx = me.vy = 0; if (bars) { bars.hidden = false; void bars.offsetWidth; bars.classList.add('on'); root.classList.add('pj-scene'); } if (play.ctl) play.ctl.st.grab = grab; me.lens = inShot; next(); });
    },
    update(dt) { if (!S) return; S.t += dt; if (S.t > S.len) next(); },
    move() { if (!S) return false; if (!play.vehicle) { me.vx = me.vy = 0; me.speed = 0; if (me.mode !== 'sit' && me.mode !== 'down') me.mode = 'idle'; } return true; },
    camera(dt, world, aspect, t) {
      if (!S) return false; const cam = W.view.cam, fov = lens(S.shot, clamp(S.t / S.len, 0, 1), t); if (typeof S.shot !== 'object' || S.shot.near) { const dx = eye.x - at.x, dy = eye.y - at.y, f = clear(at.x, at.y, eye.x, eye.y); if (f < 1) { const L = Math.hypot(dx, dy), k = Math.max(0.35, (L * f - 0.25) / L); eye.x = at.x + dx * k; eye.y = at.y + dy * k; } const h = (play.world || W.ins?.world)?.height?.(eye.x, eye.y, eye.z); if (h != null && eye.z < h + 0.25) eye.z = h + 0.25; }
      cam.position.set(eye.x, eye.y, eye.z); cam.lookAt(at.x, at.y, at.z); cam.fov = aspect < 0.8 ? fov * 1.45 : fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); me.camNear = Math.hypot(eye.x - me.x, eye.y - me.y) < 0.45; return true;
    },
  };
}
export { TAU, wrap };
