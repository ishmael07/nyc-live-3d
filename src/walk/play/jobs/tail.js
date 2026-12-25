// Following somebody who must not notice: through the crowd, down into the real subway, onto the real train and out again.
import { dist, track, wrap, clamp } from './ground.js';
import { GOLD, RED } from './marks.js';
const val = (v, J) => (typeof v === 'function' ? v(J) : v);

/** Walks somebody along a way of the map, on the sidewalk of its right side. true when there. */
export function stroll(J, r, w, dt, o = {}) {
  const p = J.actors.body(r.key); if (!p || !w.T) return false; if (w.hold > 0) { w.hold -= dt; return false; }
  if (!p.goal) { if (w.s >= w.T.len) return true; w.s = Math.min(w.T.len, w.s + (o.gap || 13)); const a = w.T.at(w.s, w.o || (w.o = {})), side = w.side || -1, x = a.x - Math.sin(a.h) * 6.5 * side, y = a.y + Math.cos(a.h) * 6.5 * side; if (!J.ground.known(x, y)) { w.s -= o.gap || 13; w.hold = 0.5; return false; } const q = J.ground.stand(x, y, { far: 9 }) || a; w.tries = 0; p.go(q.x, q.y, { near: 0.9, run: o.run }); }
  if (p.goal && p.goal.t > 24) p.stop(); return false;
}
/** How conspicuous one is to somebody at distance d. looking: he has turned round. */
export function notice(d, { speed = 0, looking = false, seen = true, busy = false } = {}) {
  if (!seen) return 0; let k = 0; if (d < 4.5) k += 0.34; if (speed > 3.2 && d < 14) k += 0.3; if (looking && d < 24) k += (speed > 0.6 ? 0.3 : busy ? 0.02 : 0.1) * (d < 10 ? 1.8 : 1); return k;
}

export const TAIL = {
  /** who; way: [[lng, lat], ...] from where he stands to where he goes; near, far; lines: [[share of the way, line], ...] what one hears when close enough. */
  tail: { // the first 0.7 s of a look back are free: time enough to stand still. One slip is forgiven, two are not
    begin(s, J, n) {
      const way = val(s.way, J).map((q) => J.local(q)), key = s.who; n.r = J.actors.want(key, { at: way[0], ...s.as }); n.w = { s: 0, T: null }; n.sus = 0; n.gone = 0; n.look = 7; n.heard = 0;
      (async () => { const pts = [way[0].x, way[0].y]; for (let i = 1; i < way.length; i++) { const r = await J.ground.route(way[i - 1], way[i]).catch(() => null), L = r?.pts || [way[i].x, way[i].y]; for (let k = 0; k < L.length; k += 2) pts.push(L[k], L[k + 1]); } if (J.live(n)) n.w.T = track(pts); })(); J.tip('tail');
    },
    end(s, J, n) { J.meter(null); if (s.vanish) J.actors.hide(s.who); },
    run(s, J, n, dt) {
      const p = J.actors.body(s.who), me = J.me, d = dist(me, n.r), V = J.play.vehicle; n.d = d; if (!p) return n.t > 40 && J.street ? 'He was gone before you got here.' : false; const looking = n.back > 0, arrived = looking ? false : stroll(J, n.r, n.w, dt);
      if (looking) { n.back -= dt; if (n.back <= 0) { p.move = p.style; n.look = 8 + ((n.k = (n.k || 0) + 1) * 37 % 7); } } else if ((n.look -= dt) < 0 && n.w.T && n.w.s < n.w.T.len - 20 && J.walk.streets.kerb(p.x, p.y) > 0.2) { p.stop(); n.back = 2.6; p.move = p.rest = n.k % 2 ? 'text' : 'stand'; p.turn(wrap(p.heading + Math.PI + (n.k % 2 ? 0.4 : -0.3))); }
      const a = Math.atan2(me.y - p.y, me.x - p.x), front = Math.abs(wrap(a - p.heading)) < 1.1, seen = d < 26 && J.clear(p, me); n.sus = clamp(n.sus + (notice(d, { speed: me.speed, looking: looking && front && n.back < 1.9, seen, busy: J.play.walk.phone?.on }) - 0.045) * dt * (n.t < 5 ? 0 : 1), 0, 1); J.meter(n.sus, 'He notices you', true); if (V && d < 30) n.sus = clamp(n.sus + dt * 0.2, 0, 1);
      J.data.sus = Math.max(J.data.sus || 0, n.sus); if (n.sus >= 1) { p.turn(me); return s.caught || 'He saw you.'; } n.gone = d > (s.far || 60) ? n.gone + dt : 0; n.hint = d > (s.far || 60) * 0.8 ? 'You are losing him' : looking && front && d < 26 ? 'He looks back. Stand still' : ''; if (n.gone > 9) return s.lost || 'He is gone.';
      const L = s.lines?.[n.heard]; if (L && n.w.T && n.w.s / n.w.T.len > L[0] && d < 26) { n.heard++; J.chat([[s.who, L[1]]]); } return arrived;
    },
    goal: () => 'Follow him. Keep your distance', aim: (s, J, n) => (n.r ? [{ ref: n.r, x: n.r.x, y: n.r.y, z: n.r.z, over: 2.05, color: RED, stay: true }] : null),
  },
  /** On the subway behind him. from, to: stations; dir: 'N' | 'S'. Trains are the real ones; he takes the one the player takes. */
  shadow: {
    begin(s, J, n) { n.A = J.station(s.from); n.B = J.station(s.to); n.door = J.door(s.from, J.me); n.state = 'street'; const r = J.actors.rec(s.who); if (r && !r.off && J.street) { n.r = r; } else n.state = 'down'; if (J.walk.place.kind !== 'street') n.state = 'down'; },
    end(s, J, n) { TAIL.shadow.off(J, n); }, off(J, n) { if (n.u) { n.u.dead = true; const L = J.play.cast.list, i = L.indexOf(n.u); if (i >= 0) L.splice(i, 1); n.u = null; } }, goal: () => null,
    body(s, J, n) { if (n.u && !n.u.dead) return n.u; const q = J.person(s.who); n.u = J.play.cast.add({ x: J.me.x + 6, y: J.me.y, z: J.me.z, heading: 0, move: 'read', seed: q.seed, look: q.look, name: q.short, street: false, under: true, held: true }); return n.u; },
    run(s, J, n, dt) {
      const P = J.walk.place, S = J.walk.ins?.state, me = J.me; if (n.state === 'street') { const p = J.actors.body(s.who); n.hint = 'He goes down into the subway'; if (!p) { n.state = 'down'; return false; } if (!p.goal) p.go(n.door.x, n.door.y, { near: 1.4 }); if (dist(p, n.door) < 2 || P.kind !== 'street' || n.t > 40) { J.actors.hide(s.who); n.state = 'down'; } return false; }
      const there = (P.kind === 'station' && J.same(P.id, s.to)) || (P.kind === 'street' && dist(me, n.B) < 170); if (there && (n.rode || P.kind === 'street')) return true;
      if (P.kind === 'street') { TAIL.shadow.off(J, n); n.hint = n.rode ? 'He is still down there' : 'Follow him down'; n.up = (n.up || 0) + dt; return n.up > (s.patience || 240) ? 'His train left without you.' : false; } n.up = 0;
      if (S?.kind === 'hall') { TAIL.shadow.off(J, n); n.hint = `Find him: ${s.track}`; return false; }
      if (S?.kind === 'plat') { const right = J.same(S.id, s.from) && S.dir === s.dir; if (!right) { TAIL.shadow.off(J, n); n.hint = J.same(S.id, s.from) ? `Not here. He is on the other side: ${s.track}` : 'Not the right station'; return false; } const u = TAIL.shadow.body(s, J, n), T = J.walk.ins.track; if (n.spot !== S.at) { n.spot = S.at; const off = S.s > S.at ? -7 : 7; n.q = T.place(S.path, S.at + off, T.walk(S.at + off, 0)); } Object.assign(u, { x: n.q.x, y: n.q.y, z: n.q.z ?? me.z, heading: n.q.h + 1.57, move: 'text', speed: 0 }); u.z = me.z; n.hint = 'There he is. Take the train he takes'; return false; }
      if (S?.kind === 'car') {
        const tr = S.tr, ids = tr.path?.ids || [], w = tr.where?.(J.app.live.now()), ti = ids.findIndex((id) => J.same(id, s.to)); if (tr.dir !== s.dir || ti < 0 || (w && ti < w.i)) { TAIL.shadow.off(J, n); if (n.rode) return 'He got off. You did not.'; n.wrong = (n.wrong || 0) + dt; n.hint = 'Wrong train. Get off and go back'; return n.wrong > 200 ? 'Wrong train, and he is gone.' : false; }
        n.rode = true; const u = TAIL.shadow.body(s, J, n), Q = S.P, R = Q.room; if (n.tr !== tr) { n.tr = tr; const L = (R.seats || []).filter((q) => Math.abs(q.u - S.u) > 3.5 && Math.abs(q.u - S.u) < 9); n.seat = L.length ? L[Math.floor(L.length / 2)] : { u: S.u > 0 ? S.u - 5 : S.u + 5, v: 0.4, z: R.fl, h: 0, stand: true }; } const q = n.seat, c = Math.cos(Q.h), k = Math.sin(Q.h);
        Object.assign(u, { x: Q.x + c * q.u - k * q.v, y: Q.y + k * q.u + c * q.v, z: Q.z + (q.stand ? R.fl : q.z) + q.u * Math.sin(Q.p || 0), heading: Q.h + (q.h || 0), move: q.stand ? 'hold' : 'sitread', speed: 0 }); const at = w && ids[w.i], here = S.openSide && at && J.same(at, s.to); n.hint = here ? 'He gets off. After him' : `Stay on his train to ${n.B.name}`; if (here && !n.said) { n.said = true; J.chat([[s.who, s.out || 'Pardon. Pardon me. This is my stop.']]); } return false;
      }
      return false;
    },
    aim(s, J, n) { if (n.state === 'street' && n.r) return [{ ref: n.r, x: n.r.x, y: n.r.y, z: n.r.z, over: 2.05, color: RED, stay: true }]; const q = n.rode ? n.B : n.door; return [{ x: q.x, y: q.y, z: 0.15, r: 1.8, color: GOLD, stay: true, main: true }]; },
  },
};
