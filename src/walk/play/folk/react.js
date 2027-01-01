// What people do when something happens: jump aside, look after a loud car, flinch at the horn, film a crash, gather, run and hide; and what becomes of somebody who has been knocked down.
import { part } from './who.js';
import { wrap } from './body.js';

const { hypot, cos, sin, atan2, min, max, abs, PI } = Math;
/** Is this place in the way of something that moves? m: { x, y, h, v, len, w }. -> null or { t: seconds until it is there, side: which way to jump (1 left of its course), off: metres off its middle } */
export function inWay(m, x, y, reach = 1.15, wide = 0.55) {
  const v = m.v || 0, s = v < 0 ? -1 : 1, c = cos(m.h) * s, n = sin(m.h) * s, dx = x - m.x, dy = y - m.y, a = dx * c + dy * n - (m.len || 1.8) / 2, b = -dx * n + dy * c; if (a < -(m.len || 1.8) || a > abs(v) * reach || abs(b) > (m.w || 0.6) / 2 + wide) return null; return { t: max(0, a) / max(0.1, abs(v)), side: b >= 0 ? 1 : -1, off: abs(b) };
}
/** How bad a blow is: 0 a stumble, 1 off his feet, 2 has to sit for a while, 3 stays down until somebody comes. */
export const harm = (v) => (v < 2 ? 0 : v < 4.6 ? 1 : v < 8.5 ? 2 : 3);
export function createReact(F) {
  const { play, bodies, voice } = F, { me, walk } = play, CAP = play.low ? 7 : 18, seen = new WeakMap(); let loudT = 0, hornT = 0, crashT = -99;
  const kerb = (x, y) => { if (walk.inside) return 9; const g = walk.people.walkers.ground, k = g.kerb(x, y); return k < 1 && g.lane(x, y) ? 1 : k; }, spare = () => CAP - bodies.all.size, movers = [];
  function near(x, y, r, ok = null) { const L = []; for (const p of F.everyone()) { if (p.dead || p.leave || p.place) continue; const d = hypot(p.x - x, p.y - y); if (d < r && (!ok || ok(p))) L.push([d, p]); } return L.sort((a, b) => a[0] - b[0]).map((q) => q[1]); }
  const loose = (p) => !p.folk && !p.held && !p.fixed; // nobody has him by the hand
  /** Somebody who can be seen well, for the first line. */ const front = (L) => L.find((p) => cos(atan2(p.y - me.y, p.x - me.x) - me.yaw) > 0.2) || L[0];

  /** Sideways out of the way, as fast as legs are: he has to see it, to understand, and then to run. Whoever looks the other way is late, and some just stand there. */
  function dodge(p, m, w) {
    const t = play.t; let h = seen.get(p); if (!h || h.m !== m || t - h.last > 1.5) seen.set(p, (h = { m, t, last: t, done: false, late: heeds(p, m) })); h.last = t; if (h.done || t - h.t < h.late) return; h.done = true; if (spare() < -6 || w.t < 0.12) return; const H = bodies.hold(p, 'dodge'); if (H.T) return; H.why = 'dodge'; H.stop(); const s = abs(m.v) < 0 ? -1 : 1, a = m.h + (m.v < 0 ? PI : 0) + w.side * (PI / 2) * s, bike = (m.w || 1) < 1.1, over = () => H.why === 'dodge' && !H.T && rise(H, p, m, 0);
    if (w.t < 0.5 && !bike && part(p.r, 11) < 0.6) { H.fall({ vx: cos(a) * 2.9, vy: sin(a) * 2.9, up: 1.5, high: 0.8 }, { stay: 0.7, then: () => rise(H, p, m, 1) }); play.sound('fall', p, 0.5); } else if (bike) { H.nudge = [cos(a) * 3, sin(a) * 3]; H.face(m).look(m).pose('duckaside', 0.7, { s: w.side * (cos(a - p.heading - PI / 2) > 0 ? 1 : -1), again: true }); F.after(0.75, over); }
    else { const d = (m.w || 1.9) / 2 + 1.1 - w.off; H.look(m); H.go(p.x + cos(a) * d, p.y + sin(a) * d, { run: true, v: 4.4, near: 0.35, late: 1.6 }).then(over); }
    if (voice.free || w.t < 0.5) voice.say(p, bike ? 'dodgebike' : 'dodge', { force: true, loose: true }); else play.sound('gasp', p, 0.5);
  }
  /** Seconds until he moves: 0.3 for somebody who looks that way, over a second for somebody with his back to it; on a quick car every third freezes. */
  const heeds = (p, m) => { const u = part(p.r, 17 + (Math.floor(play.t / 9) % 5)), e = cos(atan2(m.y - p.y, m.x - p.x) - (p.heading || 0)), v = abs(m.v || 0); return v > 9 && part(p.r, 18) < 0.34 ? 9 : 0.28 + 0.35 * u + (e > 0.1 ? 0 : e > -0.5 ? 0.2 : 0.45) + (/^(text|read|phone|call)/.test(p.style || p.move || '') ? 0.3 : 0); };
  /** On his feet again: what he thinks of it. hard: 0 only jumped, 1 fell, 2 is shaken */
  function rise(H, p, m, hard) {
    if (p.dead) return; const q = voice.who(p); H.why = 'after'; H.face(m && m.x != null ? m : me).look(m || me); q.sore = true; if (!hard) { H.pose(part(p.r, 12) < 0.5 ? 'scold' : 'shout', 1.5, { again: true }); F.after(1.7, () => H.why === 'after' && H.free()); return; }
    H.pose('brush', 1.6, { again: true }); F.after(1.4, () => { if (H.why !== 'after' || H.T) return; const angry = part(p.r, 13) < (q.temper === 'sweet' ? 0.25 : 0.65); H.pose(angry ? 'scold' : 'rub', 3.4, { again: true }); voice.say(p, angry ? 'angry' : 'shaken', { force: true, loose: true, far: 20 }); F.after(3.2, () => { if (H.why === 'after' && !H.T) away(H, hard > 1 ? 'sore' : ''); }); });
  }
  /** Walks off, still holding what hurts. */
  function away(H, pose = '', far = 14) { const p = H.p; H.why = 'away'; H.look(null); H.face(null); if (pose) H.pose(pose, 40); const a = p.heading, side = part(p.r, 14) < 0.5 ? 1 : -1; const spot = (b, r) => [p.x + cos(b) * r, p.y + sin(b) * r]; let best = null, bk = -1; for (let i = 0; i < 9; i++) { const [x, y] = spot(a + PI * 0.75 * side + (i - 4) * 0.5, far), k = min(2, kerb(x, y)) + (walk.inside ? 0 : walk.people.walkers.ground.blocked(x, y) ? -9 : 0); if (k > bk) { bk = k; best = [x, y]; } } best ||= spot(a + PI, far); H.go(best[0], best[1], { v: pose ? 0.85 : 1.3, near: 0.8, late: 20 }).then(() => H.why === 'away' && H.free()); }

  /** folk.struck: somebody is hit by something that moves. v: the speed it gives him, m/s; by: the car, the bike, a person. */
  function struck(p, { vx = 0, vy = 0, by = null, shoved = false, car: with_ = null } = {}) {
    if (!p || p.dead || p.place) return false; const H = bodies.hold(p, 'struck'); if (H.T && H.T.state === 'fall') return false; const v = hypot(vx, vy), n = shoved ? 1 : harm(v), car = with_ || (by && by.len > 1.4 ? by : null), q = voice.who(p); H.why = 'struck'; H.stop(); H.eyes = null; q.sore = true; q.known = q.known || 0;
    if (!n) { H.nudge = [vx * 1.6, vy * 1.6]; H.pose('reel', 0.7, { again: true, k: 0.5, s: 1 }); F.after(0.7, () => H.why === 'struck' && rise(H, p, by, 0)); return true; }
    play.emit('fall', { who: p, by, hard: n }); play.sound('fall', p, 0.6 + 0.2 * n); const e = max(0, v - 11) * 0.35, k = (v - e) / (v || 1), low = car ? 0.25 : 0.85; H.fall({ vx: vx * k * 0.45, vy: vy * k * 0.45, kx: vx * k * 0.6, ky: vy * k * 0.6, high: low, up: car ? min(2.6, v * 0.24) : 0.2, spin: (part(p.r, 15) - 0.5) * min(3, v * 0.4) }, { box: car, stay: n === 1 ? 0.5 : n === 2 ? 2 : 5, next: n === 1 ? null : n === 2 ? sitUp : lieUp, then: () => rise(H, p, by, min(2, n)) }); H.seated = false;
    if (n === 1) { play.emit('hurt', { who: p, hard: n }); if (!shoved) F.after(0.6, () => gather(p.x, p.y, 9, 3)); return true; }
    F.after(1.3, () => gather(p.x, p.y, 20, n * 3)); play.emit('hurt', { who: p, hard: n }); if (n === 2) { F.after(5.2, () => !p.dead && H.T && voice.say(p, 'shaken', { force: true, loose: true, far: 20 })); F.after(8.5, () => H.up()); return true; }
    F.after(2.4, () => help(p, H)); return true;
  }
  const sitUp = [['back', 0.9, 0.4], ['sit', 1.1, 0]], lieUp = [['back', 1.1, 9], ['sit', 1.6, 0]];
  /** After a hard blow: somebody kneels by him, somebody telephones; the ambulance is the law's to send. Without one he gets up after a while, or is gone when nobody looks. */
  function help(p, H) {
    if (p.dead) return; const L = near(p.x, p.y, 24, (o) => o !== p && loose(o)), a = L[0], b = L[1]; play.emit('ambulance', { who: p, x: p.x, y: p.y }); play.law?.ambulance?.(p, { x: p.x, y: p.y });
    if (a) { const A = bodies.hold(a, 'help'), w = atan2(a.y - p.y, a.x - p.x); A.why = 'help'; A.look(p); A.go(p.x + cos(w) * 1.05, p.y + sin(w) * 1.05, { run: true, near: 0.35, late: 8, face: p }).then(() => { if (A.why === 'help') { A.face(p).pose('talk', 30); } }); F.after(34, () => A.why === 'help' && A.free()); }
    if (b) { const B = bodies.hold(b, 'help'), w = atan2(b.y - p.y, b.x - p.x); B.why = 'help'; B.look(p).face(p).pose('call', 22, { k: 1 }); B.go(p.x + cos(w) * 2.4, p.y + sin(w) * 2.4, { near: 0.5, late: 9, face: p }); voice.say(b, 'call911', { force: true, loose: true, far: 30 }); F.after(23, () => B.why === 'help' && B.free()); } else if (a) voice.say(a, 'call911', { force: true, loose: true, far: 30 });
    F.after(14, () => !p.dead && H.T && voice.say(p, 'shaken', { loose: true, far: 20 })); const over = () => { if (p.dead || p.taken) return; const unseen = hypot(p.x - me.x, p.y - me.y) > 28 || cos(atan2(p.y - me.y, p.x - me.x) - me.yaw) < 0; if (unseen) return F.vanish(p); if (H.T) H.up(); }; F.after(38, over);
  }
  /** Nobody stands between the camera and what there is to see. */
  const offLens = (w, x, y) => { if (hypot(x - me.x, y - me.y) > 9) return w; const b = atan2(me.y - y - sin(me.yaw) * 3, me.x - x - cos(me.yaw) * 3), e = wrap(w - b); return abs(e) < 0.8 ? b + (e < 0 ? -1 : 1) * (0.8 + abs(e) * 0.3) : w; };
  /** They stop, look, put a hand to the mouth, film, come closer. most: how many at most. */
  function gather(x, y, r = 20, most = 8, topic = 'crash') {
    let n = min(most, max(0, spare())); if (n <= 0) return 0; const L = near(x, y, r, loose), at = { x, y, z: me.z, tall: 0.7 }, a0 = L.length; let said = false; for (const p of L) {
      if (n <= 0) break; const u = part(p.r, 21), d = hypot(p.x - x, p.y - y); if (u > 0.86 && d > 4) continue; n--; const H = bodies.hold(p, 'look'); H.why = 'look'; H.face(at).look(at); H.pose(d < 9 && u < 0.7 ? 'gasp' : '', 1.1 + u, { again: true }); const w = offLens(atan2(p.y - y, p.x - x) + (part(p.r, 22) - 0.5) * 0.9, x, y), R = 3.6 + 2.6 * part(p.r, 23), film = u < 0.34, tx = x + cos(w) * R, ty = y + sin(w) * R, stay = 9 + 14 * part(p.r, 24), on = () => H.why === 'look' && !H.T;
      F.after(0.9 + u, () => { if (!on()) return; const near1 = d > R + 0.6 && (walk.inside || (kerb(tx, ty) > 0.25 && !walk.people.walkers.ground.blocked(tx, ty))) ? H.go(tx, ty, { run: d > 9 && u < 0.5, near: 0.4, late: 9, face: at }) : Promise.resolve(true); near1.then(() => { if (!on()) return; H.face(at); H.pose(film ? 'film' : u < 0.5 ? 'folded' : u < 0.62 ? 'akimbo' : u < 0.75 ? 'talk' : '', stay); }); });
      F.after(stay + 5, () => { if (on()) H.free(); }); if (!said && d > 1.2 && voice.free) said = !!voice.say(p, topic, { loose: true, far: 26 });
    }
    F.after(4.5 + Math.random() * 3, () => { const M = near(x, y, 9, (p) => p.folk?.why === 'look'); if (M.length) voice.say(front(M), M[0].folk.arm === 'film' ? topic : 'gather', { loose: true, far: 24 }); }); return a0;
  }
  /** Away from here; if there is a parked car, down behind it. */
  function flee(p, from, { loud = true } = {}) {
    const H = bodies.hold(p, 'flee'); if (H.T) return; H.why = 'flee'; H.look(null); H.face(null); H.seated = false; const a = atan2(p.y - from.y, p.x - from.x) + (part(p.r, 31) - 0.5) * 0.7, on = () => H.why === 'flee' && !H.T; let car = null, cd = 15; if (!walk.inside && part(p.r, 32) < 0.55) for (const c of walk.traffic?.near || []) { if (c.v || !c.len) continue; const d = hypot(c.x - p.x, c.y - p.y); if (d < cd && cos(atan2(c.y - p.y, c.x - p.x) - a) > 0.1) { cd = d; car = c; } }
    if (loud) voice.say(p, 'run', { force: true, loose: true, far: 20 }); H.pose(part(p.r, 33) < 0.4 ? 'cover' : '', 6);
    if (car) { const s = -(cos(car.h) * (from.y - car.y) - sin(car.h) * (from.x - car.x)) > 0 ? 1 : -1, w = (car.w || 1.9) / 2 + 0.55, u = (part(p.r, 34) - 0.5) * 2.4, x = car.x - sin(car.h) * w * s + cos(car.h) * u, y = car.y + cos(car.h) * w * s + sin(car.h) * u; H.go(x, y, { run: true, near: 0.5, late: 7 }).then((ok) => { if (!on()) return; if (!ok) return run(); H.face(from); H.down_('duck'); F.after(5 + 5 * part(p.r, 35), () => { if (H.why !== 'flee') return; voice.say(p, 'hide', { loose: true }); H.then = null; H.up(); F.after(1.6, () => H.why === 'flee' && H.free()); }); }); } else run();
    function run() { let best = a, bk = -9; for (let i = -3; i <= 3; i++) { const b = a + i * 0.32, k = walk.inside ? 0 : min(1.5, kerb(p.x + cos(b) * 12, p.y + sin(b) * 12)) - (walk.people.walkers.ground.blocked(p.x + cos(b) * 9, p.y + sin(b) * 9) ? 5 : 0) - abs(i) * 0.12; if (k > bk) { bk = k; best = b; } } H.go(p.x + cos(best) * 24, p.y + sin(best) * 24, { run: true, near: 1, late: 8, v: 4.3 }).then(() => on() && H.free()); }
  }
  /** folk.scare(x, y, r, how) */
  function scare(x, y, r = 14, how = 'horn') {
    const t = play.t, at = { x, y, z: me.z }; if (how === 'horn') {
      if (t - hornT < 0.9) return; hornT = t; let n = play.low ? 2 : 5; for (const p of near(x, y, r, loose)) { const u = part(p.r, 41 + (Math.floor(t) % 7)), d = hypot(p.x - x, p.y - y); if (n <= 0 || spare() <= 0) break; if (u > 0.75 && d > 5) continue; n--; const H = bodies.hold(p, 'flinch'); H.why = 'flinch'; H.look(at); H.pose('gasp', 0.45, { again: true }); const road = !walk.inside && kerb(p.x, p.y) < 0; if (road) H.go(p.x + cos(p.heading) * 7, p.y + sin(p.heading) * 7, { run: true, near: 0.6, late: 3 }); F.after(0.55, () => { if (H.why !== 'flinch' || H.T) return; H.face(at); H.pose(u < 0.3 ? 'scold' : u < 0.5 ? 'shrug' : '', 1.3); }); F.after(1.7 + u, () => H.why === 'flinch' && !H.T && H.free()); if (d < 11) voice.say(p, 'horn', { loose: true }); }
    } else if (how === 'crash') { if (t - crashT < 2.5) return; crashT = t; gather(x, y, r, play.low ? 5 : 11); }
    else if (how === 'fight') { let n = 0; for (const p of near(x, y, r, loose)) { if (part(p.r, 42) > 0.72 && n < 4) { n++; flee(p, at, { loud: n === 1 }); } } gather(x, y, r, play.low ? 4 : 8, 'watchfight'); }
    else if (how === 'car' || how === 'danger') { let n = play.low ? 5 : 10; for (const p of near(x, y, r, loose)) { if (n-- <= 0 || spare() <= 0) break; const u = part(p.r, 45 + (Math.floor(t / 7) % 5)), loud = n > 7; if (how === 'danger') flee(p, at, { loud }); else if (u < 0.65) F.after(0.25 + u, () => !p.dead && loose(p) && flee(p, at, { loud })); } }
    else if (how === 'siren') { let n = 4; for (const p of near(x, y, r, loose)) { if (n <= 0 || spare() <= 0) break; if (part(p.r, 43) > 0.3) continue; n--; const H = bodies.hold(p, 'look'); H.why = 'look'; H.face(at).look(at); F.after(2.5 + part(p.r, 44) * 2, () => H.why === 'look' && H.free()); } }
  }
  /** Whoever runs into somebody hears about it. */
  function bumped() { for (const p of walk.people.walkers.list) { if (!(p.mad > 0) || p.heard === p.mad || p.folk) continue; if (p.scolded && play.t - p.scolded < 20) continue; if (hypot(p.x - me.x, p.y - me.y) > 3) continue; p.scolded = p.bumped = play.t; const q = voice.who(p); q.sore = true; q.bumps = (q.bumps || 0) + 1; voice.say(p, 'bump', { force: voice.left < 1, loose: true }); if (me.speed > 4.4 && part(p.r, 51) < 0.45) { struck(p, { vx: me.vx * 0.55, vy: me.vy * 0.55, by: me, shoved: true }); return; } const H = bodies.hold(p, 'after'); H.why = 'after'; H.face(me).look(me).pose(q.temper === 'sweet' ? 'shrug' : 'scold', 2, { again: true }); F.after(2.2, () => H.why === 'after' && !H.T && H.free()); return; } }

  play.on('horn', (e) => { if (e.on !== false && e.car) scare(e.car.x, e.car.y, 13, 'horn'); });
  play.on('crash', (e) => { if (e.with === 'person') return; const x = e.x ?? e.car?.x, y = e.y ?? e.car?.y; if (x != null && (e.speed || 0) > 3.5) scare(x, y, 16 + e.speed, 'crash'); });
  return {
    struck, scare, gather, flee, near, loose, away, rise, dodge,
    update(dt) {
      movers.length = 0; const V = play.vehicle; if (V && abs(V.v) > 2.4 && V.kind !== 'cab') movers.push(V); for (const c of walk.traffic?.extra || []) if (!c.off && c !== walk.traffic.mine && abs(c.v) > 5 && abs(c.x - me.x) < 70 && abs(c.y - me.y) < 70) movers.push(c); if (walk.inside) return;
      loudT -= dt; for (const m of movers) { const R = 5 + abs(m.v) * 1.3, fast = abs(m.v) > 13; for (const p of F.everyone()) { const dx = p.x - m.x, dy = p.y - m.y; if (dx > R || dx < -R || dy > R || dy < -R || p.dead || p.place || p.fixed || abs((p.z || 0) - (m.z || 0)) > 2) continue; if (p.folk && (p.folk.T || p.folk.why === 'dodge')) continue; const w = inWay(m, p.x, p.y, 1.5); if (w) { dodge(p, m, w); continue; } if (fast && loudT <= 0 && !p.folk && spare() > 0 && part(p.r, 61) < 0.3 && hypot(dx, dy) < 13) { loudT = 5 + Math.random() * 6; const H = bodies.hold(p, 'look'); H.why = 'look'; H.face(m).look(m); H.pose('shrug', 2.4, { again: true }); voice.say(p, 'loud', { loose: true, far: 30 }); F.after(2.8, () => H.why === 'look' && !H.T && H.free()); } } }
      if (me.speed > 1.5 && !V) bumped();
    },
  };
}
