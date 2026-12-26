// X: a shove, and what may come of it. A fist fight is short and fair: hit, block, step aside; whoever has had enough sits down on the kerb. Nobody is hurt for good.
import { nerve, part } from './who.js';
import { wrap } from './body.js';
import { createRing } from './lens.js';

const { hypot, cos, sin, atan2, min, max, abs, PI } = Math;
export const HIT = 0.27, LEAD = 0.28, BLOW = 0.36, REACH = 1.42, GIVE = 9; // GIVE: so many seconds he tries to get near, then he lets it be
/** The rules alone, without any picture. update(dt, { hit, block, dodge, d: metres apart }) -> list of [who 'you' | 'foe', what]: step, swing, hit, blocked, missed, dodge, perfect; B.over: '' | 'won' | 'lost' | 'left' */
export function createBout({ rnd = Math.random, brave = 0.5, left = 3 + Math.round(brave * 3), stand = 5 } = {}) {
  const you = { st: '', t: 9, held: 0, taken: 0, side: -1, spam: 0, landed: 0, row: 0, last: -9 }, foe = { st: 'guard', t: 0, wait: 1.1, left, side: -1, done: false }, out = []; let far = 0, apart = 0;
  const go = (o, st, wait = 0) => { o.st = st; o.t = 0; o.wait = wait; o.done = false; }, say = (a, b) => out.push([a, b]);
  const B = { you, foe, over: '', t: 0, apart: 0,
    update(dt, { hit = false, block = false, dodge = false, d = 1 } = {}) {
      out.length = 0; if (B.over) return out; B.t += dt; you.t += dt; foe.t += dt; you.spam = max(0, you.spam - dt * 0.55); you.held = block && (you.st === '' || you.st === 'block') ? you.held + dt : 0; if (you.held) you.st = 'block'; else if (you.st === 'block') you.st = '';
      if (you.st === 'swing') { if (!you.done && you.t >= HIT) { you.done = true; if (d > REACH) say('you', 'missed'); else { const open = foe.st === 'open', busy = foe.st === 'swing' && (foe.t > LEAD || you.row > 1); if (B.t - you.last > 1) you.row = 0; if (!open && !busy && rnd() < (foe.st === 'reel' ? (you.row > 1 ? 0.85 : 0.12) : min(0.8, 0.16 + you.spam * 0.22 + brave * 0.12))) { say('foe', 'blocked'); go(foe, 'guard', 0.12 + rnd() * 0.15); } else { foe.left -= open ? 2 : busy ? 0.5 : 1; you.landed++; you.row++; you.last = B.t; say('you', 'hit'); if (!busy) go(foe, 'reel'); /* a blow on its way is not stopped: both get one */ if (foe.left <= 0) { B.over = 'won'; return out; } } } } if (you.t > 0.47) go(you, ''); }
      else if (you.st === 'dodge' && you.t > 0.5) go(you, ''); else if (you.st === 'reel' && you.t > 0.4) go(you, '');
      if (you.st === '' || you.st === 'block') { if (dodge) { go(you, 'dodge'); you.held = 0; say('you', 'dodge'); } else if (hit) { you.side = -you.side; you.spam += 1; you.held = 0; go(you, 'swing'); say('you', 'swing'); } }
      far = d > 6 ? far + dt : 0; apart = d > REACH - 0.06 ? apart + dt : 0; /* at arm's length his blows only miss */ B.apart = apart; if (far > 1.6 || apart > GIVE) { B.over = 'left'; return out; }
      if (foe.st === 'guard') { if (foe.t > foe.wait && d < REACH + 0.05) { foe.side = -foe.side; go(foe, 'swing'); foe.shown = false; say('foe', 'step'); } }
      else if (foe.st === 'swing') {
        if (!foe.shown && foe.t >= LEAD) { foe.shown = true; say('foe', 'swing'); }
        if (!foe.done && foe.t >= LEAD + BLOW) { foe.done = true; if (d > REACH || you.st === 'dodge') { say('foe', 'missed'); go(foe, 'open', 0.95); } else if (you.held > 0) { const good = you.held < 0.3; say('you', good ? 'perfect' : 'blocked'); go(foe, good ? 'open' : 'guard', good ? 1.15 : 0.7 + rnd() * 0.7); } else { you.taken++; say('foe', 'hit'); go(you, 'reel'); if (you.taken >= stand) { B.over = 'lost'; return out; } go(foe, 'guard', rnd() < brave * 0.4 ? 0.3 : 0.9 + rnd() * 1.1); } }
      } else if (foe.st === 'open' && foe.t > foe.wait) go(foe, 'guard', 0.4 + rnd() * 0.7); else if (foe.st === 'reel' && foe.t > 0.55) go(foe, 'guard', you.row > 1 ? 0.05 : 0.35 + rnd() * (1.2 - brave * 0.6)); // two in a row, then he has seen how you do it
      return out;
    } };
  return B;
}
const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const FIST = 'M5 9.4a2.2 2.2 0 0 1 2.2-2.2h9.6a2.2 2.2 0 0 1 2.2 2.2V14a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5zM8.5 7.2v4M12 7.2v4M15.5 7.2v4M5 13h7.3a1.7 1.7 0 0 1 0 3.4H9.5', SHIELD = 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', STEP = 'M5 12h12M12 6l6 6-6 6';
/** The step at the edge of the road nearest to somebody, to sit down on: { x, y, face } or null. kerb(x, y): metres from the kerb, positive on the sidewalk. */
export function kerbside(kerb, x, y, r = 6) { let b = null, bd = r; for (let a = 0; a < 16; a++) { const c = cos((a * PI) / 8), s = sin((a * PI) / 8); let was = kerb(x, y); for (let d = 0.25; d < bd; d += 0.25) { const k = kerb(x + c * d, y + s * d); if (was >= 0.22 && k < 0.22) { const e = d - 0.25, px = x + c * e, py = y + s * e, h = 0.3, gx = kerb(px + h, py) - kerb(px - h, py), gy = kerb(px, py + h) - kerb(px, py - h); if (hypot(gx, gy) < 0.3) break; const face = atan2(-gy, -gx), m = kerb(px, py) - 0.24; bd = d; b = { x: px + cos(face) * m, y: py + sin(face) * m, face }; break; } was = k; } } return b; }

export function createFight(F) {
  const { play, bodies, voice, self, react } = F, { me, ui, store, ctl, walk } = play; let bout = null, round = 0, H = null, foe = null, q = null, shoveT = -9, push = null; const w2 = [0, 0];
  const world = () => play.world || walk.ins?.world, kerb = (x, y) => walk.people.walkers.ground.kerb(x, y);
  const ring = createRing(play, (a, b, x, y, z) => { try { return world()?.clear?.(a, b, x, y, z) ?? 1; } catch { return 1; } });
  const knock = (vx, vy) => { push = [vx, vy]; };
  /** Who stands in front of the hands. */
  function target(reach = 1.45) { let b = null, bd = reach; const h = me.first ? me.yaw : me.heading; for (const p of F.everyone()) { if (p.dead || p.place || (p.folk?.T)) continue; const dx = p.x - me.x, dy = p.y - me.y; if (abs(dx) > reach || abs(dy) > reach || abs(p.z - me.z) > 1) continue; const d = hypot(dx, dy); if (abs(wrap(atan2(dy, dx) - h)) < 0.95 && d < bd && (world()?.clear?.(me.x, me.y, p.x, p.y, me.z + 1.4) ?? 1) > 0.97) { bd = d; b = p; } } return b; }
  function shove() {
    const t = play.t; if (t - shoveT < 0.75) return; const p = target(); shoveT = t; self.pose('shove', 0.62, { again: true }); if (!p) return; const a = atan2(p.y - me.y, p.x - me.x); if (!me.first) me.heading = a; F.after(0.2, () => land(p, a));
  }
  function land(p, a) {
    if (p.dead || hypot(p.x - me.x, p.y - me.y) > 1.9) return; const s = voice.who(p), hard = me.speed > 3.4, n = (s.shoves = (s.shoves || 0) + 1); play.sound('shove', p, 0.8); play.emit('shove', { who: p }); play.law?.crime?.(p.police ? 'police' : 'shove', { x: p.x, y: p.y, who: p }); store.add('shoves'); s.sore = true; p.bumped = play.t; F.last.shoved = play.t;
    if (p.held && p.police) return; const h = bodies.hold(p, 'shoved'), behind = cos(p.heading - a) > 0.3; h.why = 'shoved'; h.stop(); h.seated = false;
    if ((hard || (behind && part(p.r, 70 + n) < 0.4)) && !p.fixed) { react.struck(p, { vx: cos(a) * 2.6, vy: sin(a) * 2.6, by: me, shoved: true }); react.gather(p.x, p.y, 9, 3, 'watchfight'); return; }
    if (!p.fixed) h.nudge = [cos(a) * 5.5, sin(a) * 5.5]; h.pose('reel', 0.75, { again: true, k: 0.8, s: part(p.r, n) < 0.5 ? 1 : -1 }); const how = p.fixed || p.old ? 'moan' : n > 2 && s.brave > 0.3 ? 'fight' : nerve(s); react.scare(p.x, p.y, 6, 'siren');
    F.after(0.8, () => { if (h.why !== 'shoved' || h.T || p.dead) return; h.face(me).look(me);
      if (how === 'fight') return begin(p, h); if (how === 'run') { voice.say(p, 'shoved', { force: true, loose: true }); F.after(0.5, () => h.why === 'shoved' && react.flee(p, me, { loud: false })); return; }
      if (how === 'back') { voice.say(p, 'shoveback', { force: true, loose: true }); h.go(0, 0, { of: me, near: 0.95, v: 2.4, late: 2.5 }); F.after(0.7, () => { if (h.why !== 'shoved' || h.T) return; if (hypot(p.x - me.x, p.y - me.y) > 1.6) { h.pose('scold', 2); } else { const b = atan2(me.y - p.y, me.x - p.x); h.pose('shove', 0.62, { again: true }); F.after(0.2, () => { if (h.T || hypot(p.x - me.x, p.y - me.y) > 1.7) return; play.sound('shove', me, 0.8); knock(cos(b) * 5, sin(b) * 5); self.pose('reel', 0.7, { again: true, k: 0.8 }); me.shake?.(0.5); }); } F.after(1.6, () => { if (h.why === 'shoved' && !h.T) { h.pose('folded', 1.6); F.after(1.2, () => h.why === 'shoved' && h.free()); } }); }); return; }
      voice.say(p, 'shoved', { force: true, loose: true }); h.pose(part(p.r, 71) < 0.5 ? 'scold' : 'shrug', 2.6, { again: true }); F.after(2.8, () => h.why === 'shoved' && !h.T && h.free()); });
  }
  function begin(p, h) {
    if (bout) return h.free(); foe = p; H = h; q = voice.who(p); H.why = 'fight'; bout = createBout({ brave: q.brave }); H.pose('guard', 0).face(me).look(me); H.go(0, 0, { of: me, near: 1.12, v: 1.9, late: 1e9 }); voice.say(p, 'fight', { force: true, loose: true }); self.eyes = p; ctl.take('jump'); ctl.take('shove'); play.emit('fight', { who: p, on: true }); play.law?.crime?.('fight', { x: p.x, y: p.y, who: p }); store.add('fights'); play.sound('gasp', p, 0.6);
    if (ctl.st.touch) ui.pads([{ k: 'shove', label: 'Hit', icon: ui.icon(FIST), big: true }, { k: 'block', label: 'Block', icon: ui.icon(SHIELD), hold: true }, { k: 'jump', label: 'Step aside', icon: ui.icon(STEP) }]); if ((store.flag('fightkeys') || 0) < 3) { store.flag('fightkeys', (store.flag('fightkeys') || 0) + 1); ui.note(ctl.st.touch ? 'The fist hits, the shield blocks, the arrow steps aside. Or just walk away.' : 'X hits, Shift blocks, Space steps aside. Or just walk away.', { title: 'Fists', ms: 8000 }); }
    F.after(0.6, () => bout && react.scare(p.x, p.y, 15, 'fight')); F.after(5, () => { if (!bout) return; const o = react.near(p.x, p.y, 15, (c) => c !== p && c.folk?.why === 'look')[0]; if (o) { o.folk.pose('call', 14); voice.say(o, 'copcall', { force: true, loose: true, far: 20 }); play.emit('copcall', { x: p.x, y: p.y }); } });
  }
  /** Something stands between the two (a bin, a pole, a parked car): the short way round it, from corner to corner, on squares of a foot; longer than three steps aside he does not go. */
  const G = 0.3, HALF = 10, WIDE = HALF * 2 + 1, from = new Int16Array(WIDE * WIDE), line = [];
  function around(p) {
    const W = world() || walk.streets; if (!W?.collide) return; const x0 = me.x, y0 = me.y, free = (x, y) => { w2[0] = x; w2[1] = y; W.solid ? W.solid(w2, 0.24) : W.collide(w2, 0.24); return hypot(w2[0] - x, w2[1] - y) < 0.05; }, way = (ax, ay, bx, by) => { const n = max(1, Math.ceil(hypot(bx - ax, by - ay) / 0.2)); for (let k = 1; k <= n; k++) if (!free(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n)) return false; return true; };
    const at = (v) => Math.round(v / G) + HALF, X = (c) => x0 + ((c % WIDE) - HALF) * G, Y = (c) => y0 + (((c / WIDE) | 0) - HALF) * G, i0 = at(p.x - x0), j0 = at(p.y - y0); if (min(i0, j0) < 0 || max(i0, j0) >= WIDE) return; from.fill(-1); const first = j0 * WIDE + i0; from[first] = first; line.length = 0; line.push(first); let goal = -1;
    for (let n = 0; n < line.length && goal < 0; n++) { const c = line[n], i = c % WIDE, j = (c / WIDE) | 0; if (hypot(i - HALF, j - HALF) * G < 1.2 && way(X(c), Y(c), x0 + (X(c) - x0) * 0.5, y0 + (Y(c) - y0) * 0.5)) { goal = c; break; } for (const [a, b] of STEPS) { const q = i + a, r = j + b, e = r * WIDE + q; if (hypot(q - HALF, r - HALF) > HALF + 0.5 || from[e] >= 0 || !free(x0 + (q - HALF) * G, y0 + (r - HALF) * G)) continue; from[e] = c; line.push(e); } }
    if (goal < 0 || goal === first) return; const P = []; for (let c = goal; c !== first; c = from[c]) P.unshift([X(c), Y(c)]); let x = p.x, y = p.y; const C = []; for (let k = 0; k < P.length;) { let m = P.length - 1; while (m > k && !way(x, y, ...P[m])) m--; C.push(P[m]); [x, y] = P[m]; k = m + 1; } // only the corners of it
    const h = H, on = (k) => { if (!bout || H !== h || k >= C.length) return; h.go(C[k][0], C[k][1], { near: 0.12, v: 1.9, sure: true, late: 1.5 + hypot(C[k][0] - p.x, C[k][1] - p.y) / 1.2 }).then((ok) => ok && on(k + 1)); }; on(0);
  }
  function finish() { const b = bout; bout = null; if (!b) return; self.eyes = null; me.aim = false; self.pose(''); ui.pads(null); play.emit('fight', { who: foe, on: false, over: b.over }); }
  function end() {
    const p = foe, h = H, how = bout.over, a = atan2(p.y - me.y, p.x - me.x); finish(); const mine = () => !p.dead && h.why === 'beaten'; for (const o of react.near(p.x, p.y, 12, (c) => c.folk?.why === 'look')) o.folk.pose(part(o.r, 80) < 0.4 ? 'clap' : '', 3);
    if (p.dead) return; h.stop();
    if (how === 'won') { h.why = 'beaten'; q.beaten = true; h.look(null); h.face(null); h.fall({ vx: cos(a) * 1.3, vy: sin(a) * 1.3, kx: cos(a) * 1.1, ky: sin(a) * 1.1, high: 1 }, { stay: 1.2, then: () => { if (!mine()) return; voice.say(p, 'lost', { force: true, loose: true, far: 24 }); h.pose('sore', 60); const k = walk.inside ? null : kerbside(kerb, p.x, p.y); const sit = () => { if (!mine()) return; if (k) { h.ghost = true; } h.down_(k ? 'kerb' : 'sit'); F.after(26, () => { h.ghost = false; if (mine()) { h.then = null; h.up(); F.after(2.2, () => mine() && react.away(h, 'sore')); } }); }; if (k) h.go(k.x, k.y, { v: 0.95, near: 0.14, late: 9, face: k.face }).then(() => F.after(0.7, sit)); else F.after(1, sit); } }); store.add('wins'); play.sound('fall', p, 0.8); }
    else if (how === 'lost') { h.why = 'after'; h.pose('akimbo', 4); knockdown(cos(a) * -2.4, sin(a) * -2.4, 'fight', 0.8); F.after(1.3, () => voice.say(p, 'won', { force: true, loose: true })); F.after(4.2, () => h.why === 'after' && react.away(h, '', 20)); }
    else { h.why = 'after'; h.pose('folded', 2.4); voice.say(p, 'aftershove', { force: true, loose: true, far: 24 }); F.after(2.6, () => h.why === 'after' && h.free()); }
  }
  /** The player goes down himself: folk.fall */
  function knockdown(vx = 0, vy = 0, why = '', stay = 0.9) {
    if (me.mode === 'down' || me.seat || play.vehicle || play.drive?.seat?.busy) return false; if (bout && why !== 'fight') { bout.over = 'left'; } const v = hypot(vx, vy), ok = self.fall({ vx: vx * 0.5, vy: vy * 0.5, kx: vx * 0.6, ky: vy * 0.6, high: why === 'car' ? 0.25 : 0.85, up: min(2.2, v * 0.2) }, { stay: stay + min(1.6, v * 0.12), then: up }); if (!ok) return false; me.mode = 'down'; me.vx = me.vy = me.vz = 0; F.last.fell = play.t; play.sound('fall', me, 0.9); play.emit('fall', { who: 'me', by: why }); me.shake?.(min(1, v * 0.12)); play.goods?.hold?.(null);
    F.after(1.5, () => { const o = react.near(me.x, me.y, 7, react.loose)[0]; if (o && why !== 'fight') { const h = bodies.hold(o, 'look'); h.why = 'look'; h.face(me).look(me); h.pose('gasp', 1.2); voice.say(o, 'youfell', { loose: true }); F.after(4.5, () => h.why === 'look' && h.free()); } }); return true;
  }
  const up = () => { if (me.mode === 'down') me.mode = 'idle'; me.speed = 0; };
  return {
    get on() { return !!bout; }, get bout() { return bout; }, get foe() { return foe; }, shove, land, begin, knockdown, target, camera: (dt, world, aspect, t) => ring.camera(bout && me.mode !== 'down' ? foe : null, dt, world, aspect, t),
    /** The keys of a fight; true when the feet have nothing to do in this picture. */
    move(inp, dt, jump) {
      if (!bout) return false; inp.run = false; const m = hypot(inp.x, inp.y); if (m > 0.85) { inp.x *= 0.85 / m; inp.y *= 0.85 / m; } const d = foe ? hypot(foe.x - me.x, foe.y - me.y) : 9; let skip = false;
      for (const [who, what] of bout.update(dt, { hit: ctl.take('shove'), block: ctl.held('run') || ctl.held('block'), dodge: jump, d })) {
        const a = atan2(foe.y - me.y, foe.x - me.x), y = bout.you, f = bout.foe; if (who === 'you') {
          if (what === 'swing') self.pose('punch', 0.5, { again: true, s: y.side, k: 0.8, rate: BLOW / HIT }); else if (what === 'hit') { play.sound('punch', foe, 1); H.nudge = [cos(a) * 2.6, sin(a) * 2.6]; H.pose(y.landed % 3 === 0 ? 'fold' : 'reel', 0.55, { again: true, s: -y.side }); me.shake?.(0.25); if (y.landed === 1) play.law?.crime?.('hit', { x: foe.x, y: foe.y, who: foe }); }
          else if (what === 'missed') play.sound('swish', me, 0.5); else if (what === 'dodge') { const s = inp.x < -0.2 ? 1 : inp.x > 0.2 ? -1 : part(play.t, 3) < 0.5 ? 1 : -1, b = a + PI / 2 * s; knock(cos(b) * 5.6 - cos(a) * 1.6, sin(b) * 5.6 - sin(a) * 1.6); self.pose('duckaside', 0.5, { again: true, s }); skip = true; }
          else if (what === 'blocked' || what === 'perfect') { play.sound('punch', me, 0.4); if (what === 'perfect') { H.pose('reel', 0.6, { again: true, k: 0.6 }); } else { knock(-cos(a) * 1.4, -sin(a) * 1.4); if (store.health > 24) store.hurt(1, 'fight'); } }
        } else if (what === 'swing') H.pose('punch', 0.7, { again: true, s: f.side }); else if (what === 'step') { H.nudge = [-cos(a) * 1.5, -sin(a) * 1.5]; } else if (what === 'blocked') { H.pose('block', 0.5, { again: true }); play.sound('punch', foe, 0.4); }
        else if (what === 'missed') { voice.say(foe, 'missed', { loose: true }); play.sound('swish', foe, 0.5); } else if (what === 'hit') { play.sound('punch', me, 1); if (store.health > 20) store.hurt(min(store.health - 15, 5 + part(play.t, 4) * 4), 'fight'); knock(-cos(a) * 2.8, -sin(a) * 2.8); self.pose('reel', 0.5, { again: true, s: -f.side }); me.shake?.(0.8); if (part(play.t, 5) < 0.5) voice.say(foe, 'hitland', { loose: true }); }
      }
      if (store.health <= 16 && !bout.over) bout.over = 'lost'; if (bout.over) end(); else { if (!H.arm) H.pose('guard'); if (bout.you.st === 'block') { if (self.arm !== 'block') self.pose('block'); } else if (!self.arm || self.arm === 'block') self.pose('guard'); } return skip;
    },
    update(dt) {
      if (me.mode === 'down' && !self.T) up(); // whatever has ended his fall before its time: nobody stays on the ground for good
      if (push) { const k = Math.exp(-dt * 6); w2[0] = me.x + push[0] * dt; w2[1] = me.y + push[1] * dt; if (me.mode !== 'down') { world()?.collide?.(w2, 0.32); me.x = w2[0]; me.y = w2[1]; } push[0] *= k; push[1] *= k; if (hypot(push[0], push[1]) < 0.08) push = null; }
      if (bout) { if (!foe || foe.dead || H.T || play.vehicle || play.busy) { bout.over ||= 'left'; if (foe && !foe.dead && !H.T) end(); else finish(); return; } me.aim = !me.first; const e = wrap(atan2(foe.y - me.y, foe.x - me.x) - me.yaw); me.yaw = wrap(me.yaw + max(-3.4 * dt, min(3.4 * dt, e * min(1, dt * 6)))); if (bout.apart < 0.1) round = 0; else if (bout.apart > round + 1.2 && hypot(foe.x - me.x, foe.y - me.y) < 4) { round = bout.apart + 1; around(foe); } if (!H.goal) H.go(0, 0, { of: me, near: 1.12, v: 1.9, late: 1e9 }); }
      else if (ctl.take('shove') && !play.tied && !me.seat) shove();
    },
    reset() { ring.reset(); bout = null; H = foe = null; push = null; me.aim = false; if (me.mode === 'down') me.mode = 'idle'; ui.pads(null); self.stop(); },
  };
}
