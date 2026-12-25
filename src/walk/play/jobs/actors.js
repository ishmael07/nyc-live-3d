// People who have a part in a job: wanted at a place, there as soon as the player comes near, the same person every time.
import { dist, TAU, wrap } from './ground.js';
import { PEOPLE } from './people.js';
export function createActors(play, { ground }) {
  const all = new Map(), me = play.me; let slow = 0;
  const reach = () => (play.low ? 90 : 130);
  function place(r) {
    if (r.p && !r.p.dead) return; r.p = null; if (r.off || !play.jobs?.J?.street || dist(me, r) > reach() || !ground.known(r.x, r.y)) return; const o = r.o, s = o.exact ? { x: r.x, y: r.y, z: ground.height(r.x, r.y) } : ground.stand(r.x, r.y, { edge: o.edge }); if (!s) return;
    let h = o.heading; if (h == null) { const a = ground.toRoad(s.x, s.y); h = o.edge ? a ?? 0 : dist(me, s) < 30 ? Math.atan2(me.y - s.y, me.x - s.x) : a ?? 0; }
    const P = PEOPLE[r.key] || {}; r.x = s.x; r.y = s.y; r.z = s.z; r.p = play.cast.add({ x: s.x, y: s.y, z: s.z, heading: h, move: o.move || P.move || 'stand', seed: o.seed ?? P.seed, look: o.look || P.look, name: P.short || o.name || '', street: true, job: r.key }); if (o.pitch) r.p.pitch = o.pitch; r.made = true; o.placed?.(r.p, r);
  }
  const api = {
    all, body(k) { const r = all.get(k); return r?.p && !r.p.dead ? r.p : null; }, rec: (k) => all.get(k),
    /** Wants somebody to stand somewhere. at: { x, y } or already local; without a place: where this person was last, or next to the player. */
    want(key, o = {}) {
      let r = all.get(key); const at = o.at && api.where(o.at); if (r && (!at || (r.o.at === o.at || dist(r, at) < 12))) { if (o.move && r.p) { r.p.rest = r.p.move = o.move; r.o.move = o.move; } r.off = false; return r; } if (r?.p) r.p.remove(); const q = at || { x: me.x + Math.cos(me.heading + 0.5) * 7, y: me.y + Math.sin(me.heading + 0.5) * 7 };
      r = { key, x: q.x, y: q.y, z: q.z, o: { ...o }, p: null, off: false, rough: true }; all.set(key, r); place(r); return r;
    }, where: (p) => p,
    /** Walks off and is forgotten. */
    leave(key) { const r = all.get(key); if (!r) return; all.delete(key); const p = r.p; if (!p || p.dead) return; const a = p.heading + 2.2, q = ground.stand?.(p.x + Math.cos(a) * 26, p.y + Math.sin(a) * 26); p.pose = false; if (q && !p.held) p.go(q.x, q.y, {}).then(() => p.remove?.()); else p.remove(); setTimeout(() => p.remove?.(), 14000); },
    /** Out of the picture at once: into a car, through a door. */
    hide(key) { const r = all.get(key); if (r) { r.off = true; if (r.p) { r.p.leave = true; r.p.gone = 1; r.p.dead = true; const L = play.cast.list, i = L.indexOf(r.p); if (i >= 0) L.splice(i, 1); r.p = null; } } },
    /** Walks to the player's car and gets in. -> Promise */
    board(key, name) { const r = all.get(key), p = r?.p, V = play.vehicle; if (!p || !V) { api.hide(key); return Promise.resolve(); } const a = V.h - Math.PI / 2, x = V.x + Math.cos(a) * ((V.w || 1.9) / 2 + 0.35) - Math.cos(V.h) * 0.7, y = V.y + Math.sin(a) * ((V.w || 1.9) / 2 + 0.35) - Math.sin(V.h) * 0.7; void name; return Promise.race([p.go(x, y, { near: 0.5 }), new Promise((ok) => setTimeout(ok, 6000))]).then(() => { play.sound('door-car'); api.hide(key); }); },
    /** Gets out of the player's car, onto the sidewalk. */
    alight(key, o = {}) { const V = play.vehicle || me, a = (V.h ?? me.heading) - Math.PI / 2, s = ground.stand(V.x + Math.cos(a) * 3.2, V.y + Math.sin(a) * 3.2, { far: 14 }) || { x: V.x + Math.cos(a) * 2, y: V.y + Math.sin(a) * 2 }; play.sound('door-car'); api.hide(key); all.delete(key); return api.want(key, { at: s, exact: true, ...o }); },
    update(dt) { if ((slow -= dt) < 0) { slow = 0.25; for (const r of all.values()) place(r); } for (const r of all.values()) if (r.p) { r.x = r.p.x; r.y = r.p.y; r.z = r.p.z; } },
    clean(how) { for (const k of [...all.keys()]) if (how === 'won') api.leave(k); else { api.hide(k); } all.clear(); },
  };
  return api;
}
export { TAU, wrap };
