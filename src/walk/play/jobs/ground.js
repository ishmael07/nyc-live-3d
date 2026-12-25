// Where people, boxes and vehicles can stand in the real street, and what the places are called.
import { toLocal } from '../../../geo.js';
export const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), pick = (a, r = Math.random) => a[Math.floor(r() * a.length) % a.length];
/** A place as jobs write it: [lng, lat], { x, y } or anything that has x and y. */
export const local = (p) => { if (!p) return null; if (Array.isArray(p)) { const [x, y] = toLocal(p[0], p[1]); return { x, y }; } return p; };

export function createGround(play) {
  const W = play.walk, S = W.streets, q = [0, 0], g = [0, 0];
  const known = (x, y, r = 12) => (S.known ? S.known(x, y, r) : true) && (W.solids?.known?.(x, y, r) ?? true), collide = (p, r) => { S.collide?.(p, r); W.solids?.collide?.(p, r); W.icons?.collide?.(p, r); };
  /** Can somebody stand here? lo, hi: metres from the kerb, positive on the sidewalk. */
  function free(x, y, lo, hi, r = 0.4) { const k = S.kerb(x, y); if (k < lo || k > hi || (S.dry && S.dry(x, y) < 0.5) || S.blocked?.(x, y) || W.solids?.has?.(x, y)) return false; q[0] = x; q[1] = y; collide(q, r); return Math.hypot(q[0] - x, q[1] - y) < 0.05; }
  const search = (x, y, far, ok) => { if (ok(x, y)) return [x, y]; for (let r = 0.9; r < far; r += 0.9) for (let k = 0, n = Math.ceil(r * 5), o = r * 2.4; k < n; k++) { const a = o + (k / n) * TAU, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; if (ok(u, v)) return [u, v]; } return null; };
  const api = {
    known, free, collide, height: (x, y, z = 0.15) => S.height?.(x, y, z) ?? 0.15,
    /** The nearest place on foot; edge: right at the kerb. null as long as the street is not loaded or where there is none. */
    stand(x, y, { edge = false, far = 34, r = 0.4 } = {}) { if (!known(x, y)) return null; const p = edge ? search(x, y, far, (u, v) => free(u, v, 0.35, 1.1, r)) : search(x, y, Math.min(far, 22), (u, v) => free(u, v, 0.9, 6, r)) || search(x, y, far, (u, v) => free(u, v, 0.6, 1e9, r)); return p && { x: p[0], y: p[1], z: api.height(p[0], p[1]) }; },
    /** The nearest place on a lane, looking the way the traffic goes: the sidewalk is on the right. */
    road(x, y, r = 40) { const R = play.drive?.road?.(x, y); if (R) return R; if (!known(x, y)) return null; const p = search(x, y, r, (u, v) => { const k = S.kerb(u, v); return k < -1.5 && k > -3.4; }); if (!p) return null; S.kerb(p[0], p[1], g); return { x: p[0], y: p[1], h: wrap(Math.atan2(g[1], g[0]) + Math.PI / 2) }; },
    /** Which way is the roadway from here? */
    toRoad(x, y) { S.kerb(x, y, g); return Math.hypot(g[0], g[1]) > 1e-3 ? Math.atan2(-g[1], -g[0]) : null; },
    /** The sidewalk of the nearest street, from the map alone: works for places far away. */
    async spot(x, y) { const s = await W.store?.spot?.([x, y]); return s ? { x: s.x + s.nx * 7.5, y: s.y + s.ny * 7.5, street: s.street || '', rough: true } : null; },
    route: (a, b) => W.store?.route?.([a.x, a.y], [b.x, b.y]) ?? Promise.resolve(null),
  };
  return api;
}
/** A line to move along: pts = x, y, x, y ... */
export function track(pts) {
  const at = [0], n = pts.length / 2; for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1])); let last = 1;
  return { pts, len: at[n - 1], at(s, o = {}) { s = clamp(s, 0, at[n - 1]); if (at[last - 1] > s) last = 1; while (last < n - 1 && at[last] < s) last++; const i = last, f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1), ax = pts[i * 2 - 2], ay = pts[i * 2 - 1], bx = pts[i * 2] ?? ax, by = pts[i * 2 + 1] ?? ay; o.x = ax + (bx - ax) * f; o.y = ay + (by - ay) * f; o.h = Math.atan2(by - ay, bx - ax); return o; } };
}
/** Gates for a race along a way: one about every `gap` metres, always one after a sharp turn, the last at the end. */
export function gates(pts, gap = 120, first = 40) {
  const T = track(pts), out = [], o = {}, a = {}, b = {}; let s = first; while (s < T.len - gap * 0.6) { let at = s; for (let k = s - gap * 0.35; k < s + gap * 0.35; k += 6) { T.at(k - 12, a); T.at(k + 12, b); if (Math.abs(wrap(b.h - a.h)) > 0.9) { at = k + 16; break; } } T.at(at, o); out.push({ x: o.x, y: o.y, h: o.h, s: at }); s = at + gap; } T.at(T.len, o); out.push({ x: o.x, y: o.y, h: o.h, s: T.len }); return out;
}
