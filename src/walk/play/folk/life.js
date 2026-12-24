// The street plays by itself: somebody argues on the phone, two friends meet, a tourist asks you the way, a wallet lies on the sidewalk, a preacher finds his corner. Each scene starts when you come near, and only now and then.
import * as THREE from 'three';
import { Kit, kitMaterial } from '../../kit.js';
import { part } from './who.js';
import { wrap } from './body.js';
import { length } from './voice.js';
import { wayTo } from './ways.js';

const { hypot, cos, sin, atan2, min, max, abs, PI } = Math, GONE = Symbol('gone'), pickOf = (L) => L[Math.floor(Math.random() * L.length)];
export function createLife(F) {
  const { play, bodies, voice, react, here, book } = F, { me, walk, ui, store } = play, on = new Set(), due = new Map(), rnd = Math.random, MAXS = play.low ? 2 : 4; let next = 6, purse = null, found = null, offers = [];
  const W = walk.people.walkers, S0 = walk.people.scenes, kerb = W.ground.kerb, blocked = W.ground.blocked, ok = (x, y, k = 0.5) => !blocked(x, y) && (kerb(x, y) > k || W.ground.lane(x, y)), inView = (p, k = 0.35) => cos(atan2(p.y - me.y, p.x - me.x) - me.yaw) > k, dist = (p) => hypot(p.x - me.x, p.y - me.y);
  /** Somebody from the stream who may be taken: alone, on the sidewalk, not carrying the scene of somebody else. */
  const free = (p) => react.loose(p) && !p.leave && !(p.gone > 0.1) && !p.with && !p.lead && !p.pal && !(p.mad > 0) && !(p.hit > 0) && !p.keep;
  function some(r0, r1, test = null, see = true) { let b = null, bk = -1; for (const p of W.list) { const d = p.d; if (d < r0 || d > r1 || !free(p) || (kerb(p.x, p.y) < 0.4 && !W.ground.lane(p.x, p.y)) || (see && !inView(p)) || (test && !test(p))) continue; const k = rnd() * (1.3 - (d - r0) / (r1 - r0 + 1)); if (k > bk) { bk = k; b = p; } } return b; }

  /** At home here, and not on the run. */ const local = (p) => !/^(tourist|jogger)$/.test(voice.who(p).kind);

  /** Runs one scene; whatever happens to it, everybody goes back to his own business. */
  async function run(name, f) {
    const held = [], s = { name, take(p) { const H = bodies.hold(p, 'scene'); H.why = 'scene'; held.push(H); return H; }, mine: () => held.every((H) => H.why === 'scene' && !H.T && !H.p.dead), async wait(sec) { const e = await F.wait(sec); if (!e || !s.mine()) throw GONE; }, let(H) { const i = held.indexOf(H); if (i >= 0) held.splice(i, 1); if (H.why === 'scene') H.free(); } }; on.add(s); due.set(name, play.t + (GAP[name] || 60) * (0.7 + rnd() * 0.7));
    try { await f(s); } catch (e) { if (e !== GONE) console.error('scene', name, e); } finally { on.delete(s); for (const H of held) if (H.why === 'scene' && bodies.all.has(H)) H.free(); offers = offers.filter((o) => o.s !== s); }
  }
  const spoken = (t) => length(t || '') + 0.35, first = (t) => book.parts(t)[0] || '';
  /** Waits by you until you answer him or the time is up. */
  const asked = (s, H, text, secs) => new Promise((done) => { const o = { s, p: H.p, text, until: play.t + secs, done }; offers.push(o); F.after(secs, () => { offers = offers.filter((q) => q !== o); done(false); }); });

  const LATER = { way: 45, photo: 80, wallet: 60, preach: 15 }, GAP = { pass: 24, phone: 70, greet: 95, way: 210, photo: 330, wallet: 420, hail: 80, shop: 26, home: 60, car: 75, preach: 260, dance: 200, crowd: 45, chat: 60, tie: 150 };
  const SCENES = {
    /** Somebody has something to say about the weather, the hour or your face. */
    pass: [4, () => { const p = some(1.4, 4.6, (q) => q.speed < 2.4 && cos(atan2(me.y - q.y, me.x - q.x) - q.heading) > 0.1); return p && (async (s) => { const t = voice.say(p, 'pass'); if (!t || p.speed > 1.2 || rnd() < 0.5) return; const H = s.take(p); H.look(me).face(me).pose(rnd() < 0.5 ? 'shrug' : 'wave', 1.6); await s.wait(1.7); }); }],
    /** On the phone, loud enough for the block. */
    phone: [2.4, () => { const p = some(4, 13, (q) => q.style !== 'umbrella' && voice.who(q).kind !== 'jogger'); return p && (async (s) => { const H = s.take(p); H.pose('call', 0, { k: 0.8 + rnd() * 0.6 }); const a = p.heading, stop = rnd() < 0.45; if (!stop) H.go(p.x + cos(a) * 18, p.y + sin(a) * 18, { v: 1.05, late: 24, near: 1 }); else H.face(kerb(p.x, p.y) > 1 ? a + (rnd() < 0.5 ? 1 : -1) * 1.4 : a); for (let i = 0; i < 3; i++) { await s.wait(1.2 + rnd() * 1.5); const t = voice.say(p, 'phone', { far: 13 }); await s.wait(t ? spoken(t) + 1.5 + rnd() * 2 : 3); if (stop) H.face(p.heading + (rnd() - 0.5) * 1.8); if (dist(p) > 24) break; } }); }],
    /** Two who know each other. */
    greet: [1.6, () => { const a = some(3.5, 15, local); if (!a) return null; const b = some(3, 18, (q) => q !== a && local(q) && hypot(q.x - a.x, q.y - a.y) < 11 && cos(q.heading - a.heading) < 0.3); return b && (async (s) => {
      const A = s.take(a), B = s.take(b), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, w = atan2(b.y - a.y, b.x - a.x); if (!ok(mx, my, 0.8)) return; A.look(b).face(b).pose('wave', 1.2); await s.wait(0.6); B.look(a).face(a).pose('wave', 1); await s.wait(0.7); await Promise.all([A.go(mx - cos(w) * 0.48, my - sin(w) * 0.48, { near: 0.15, late: 7, face: b, v: 1.7 }), B.go(mx + cos(w) * 0.48, my + sin(w) * 0.48, { near: 0.15, late: 7, face: a, v: 1.7 })]); await s.wait(0.1); A.face(b); B.face(a);
      A.pose('talk'); B.pose('listen'); const t = voice.say(a, 'greet', { other: b, far: 14 }), L = book.parts(t || ''); await s.wait(L[0] ? length(L[0]) : 2.5); for (let i = 0; i < 3; i++) { const u = i & 1; (u ? A : B).pose('talk'); (u ? B : A).pose('listen'); await s.wait(2.4 + rnd() * 2); } A.pose('wave', 1); B.pose('wave', 1); await s.wait(1); }); }],
    /** Two who stand and talk already: you catch a piece of it. */
    chat: [1.4, () => { const p = S0.list.find((q) => q.talk && q.turn === 0 && q.d < 6 && !q.folk && !q.leave); const o = p && S0.list.find((q) => q.talk === p.talk && q !== p && !q.folk); return o && (async () => { voice.say(p, 'greet', { other: o, far: 7 }); }); }],
    hail: [1.5, () => { const p = S0.list.find((q) => q.busy === 'hail' && q.d > 2 && q.d < 16 && !q.folk && !q.leave); return p && (async () => { voice.say(p, 'hail', { far: 17 }); }); }],
    /** Into the shop and out of it again. */
    shop: [3.2, () => door(true)], home: [1.4, () => door(false)],
    /** Gets into a parked car, or out of one. */
    car: [1.2, () => {
      const L = (walk.traffic?.near || []).filter((c) => !c.v && c.len && !c.mine && c !== walk.traffic.mine && hypot(c.x - me.x, c.y - me.y) > 5 && inView(c, 0.2)), all = L.length ? L : parked(); const c = pickOf(all); if (!c || walk.traffic.extra.includes(c)) return null; const s0 = kerb(c.x - sin(c.h) * 1.6, c.y + cos(c.h) * 1.6) > kerb(c.x + sin(c.h) * 1.6, c.y - cos(c.h) * 1.6) ? 1 : -1, w = (c.w || 1.9) / 2, x = c.x - sin(c.h) * (w + 0.28) * s0 + cos(c.h) * 0.25, y = c.y + cos(c.h) * (w + 0.28) * s0 + sin(c.h) * 0.25, a = c.h + (PI / 2) * s0; if (kerb(x, y) < -0.6) return null;
      if (rnd() < 0.5) { const p = some(3, 22, (q) => hypot(q.x - x, q.y - y) < 9); return p && (async (s) => { const H = s.take(p); if (!(await H.go(x, y, { near: 0.35, late: 9, face: a + PI }))) return; await s.wait(0.5); play.sound('door-car', p, 0.8); H.ghost = true; H.why = 'gone'; p.leave = true; H.going = true; await F.wait(0.5); p.dead = true; await F.wait(0.8); play.sound('door-car', { x, y }, 0.7); }); }
      const p = far(); return p && (async (s) => { play.sound('door-car', { x, y }, 0.8); const H = s.take(p); place(H, x, y, a); await s.wait(0.9); play.sound('door-car', p, 0.7); voice.say(p, 'carout', { far: 12 }); await H.go(x + cos(a) * 1.7, y + sin(a) * 1.7, { near: 0.3, late: 5 }); }); }],
    /** Something has fallen out of somebody's coat. */
    wallet: [1.3, () => { if (found || purse?.visible || play.jobs?.now) return null; const p = some(3, 9, (q) => q.speed > 0.7 && cos(q.heading - atan2(q.y - me.y, q.x - me.x)) > 0.2 && kerb(q.x, q.y) > 0.8); return p && (async () => { drop(p); }); }],
    tie: [0.9, () => { const p = some(3, 12); return p && (async (s) => { const H = s.take(p); H.down_('duck'); await F.wait(3 + rnd() * 2); H.up(); await F.wait(1.1); }); }],
    /** In front of a good player a half ring of people grows. */
    crowd: [2.2, () => { const g = player(); if (!g || g.d > 26 || on.has(g)) return null; const L = [...W.list].filter((q) => free(q) && hypot(q.x - g.x, q.y - g.y) < 14).slice(0, play.low ? 3 : 6); if (L.length < 2) return null; return (async (s) => {
      const HS = []; let i = 0; for (const p of L) { const a = g.heading + (i - (L.length - 1) / 2) * 0.46 + (part(p.r, 7) - 0.5) * 0.2, R = 2.3 + 0.9 * part(p.r, 8); i++; const x = g.x + cos(a) * R, y = g.y + sin(a) * R; if (!ok(x, y, 0.3)) continue; const H = s.take(p); HS.push(H); H.look(g); H.go(x, y, { near: 0.25, late: 12, face: g }); } if (!HS.length) return; await s.wait(7); for (let k = 0; k < 3; k++) { for (const H of HS) H.pose(part(H.p.r, 9 + k) < 0.3 ? 'film' : part(H.p.r, 10 + k) < 0.55 ? 'folded' : '', 12); await s.wait(5); voice.say(k & 1 ? pickOf(HS).p : g, k & 1 ? 'crowdlike' : g.show === 'dance' ? 'dancer' : g.show ? 'preacher' : 'busker', { far: 12 }); await s.wait(6); } for (const H of HS) H.pose('clap', 3.5, { again: true }); play.sound('clap', g, 0.7); await s.wait(3.6); }); }],
    /** Somebody with a message. */
    preach: [1.4, () => { const c = here.now(); if (c.hot < 0.42 || c.hour < 9 || c.hour > 21 || walk.inside) return null; const a = me.yaw + (rnd() - 0.5) * 1.2, r = 17 + rnd() * 6, x = me.x + cos(a) * r, y = me.y + sin(a) * r; if (!ok(x, y, 2.2) || !seenFrom(x, y)) return null; let w = a + PI, bk = -1; for (let i = 0; i < 8; i++) { const b = (i * PI) / 4, k = kerb(x + cos(b) * 1.4, y + sin(b) * 1.4) * -1 + (ok(x + cos(b) * 2.6, y + sin(b) * 2.6, 0) ? 3 : 0); if (k > bk) { bk = k; w = b; } } return stage(x, y, w, 'preach', 'preacher', { look: (l) => !l.female && l.top !== 'tee' }); }],
  };
  /** The one who asks the way or for a picture; the answer is yours. */
  SCENES.way = [2, () => {
    if (me.speed > 2.2 || walk.inside || play.jobs?.now || F.fight.on || F.favours.now) return null; const p = some(4, 14); return p && (async (s) => {
      const H = s.take(p), q = voice.who(p), S = here.for(q), to = S.V.sightAt; if (!to) return; H.look(me); H.go(0, 0, { of: me, near: 1.4, v: 1.75, late: 9 }); await reach(s, H, 1.5); const t = voice.say(p, 'askway', { force: voice.left < 1, V: { sight: to.name } }); if (!t) return; H.face(me).pose('shrug', 3); const dx = to.x - me.x, dy = to.y - me.y;
      if (!(await asked(s, H, 'Show the way', 9))) { if (s.mine()) { voice.text(p, pickOf(['No? Okay. Thanks anyway.', 'I\'ll ask somebody else.', 'That\'s fine. Everybody\'s busy. I get it.', 'Okay. Never mind. I\'ll follow that lady, she looks like she knows.'])); await s.wait(1.2); } return; } const c = here.now(), right = wayTo(dx, dy, c).text, wrong = [wayTo(-dx * 0.8, -dy * 0.8, c).text, wayTo(-dy, dx, c).text].filter((x) => x !== right), O = [{ text: right, value: 'right' }, ...wrong.slice(0, 1).map((x) => ({ text: x, value: 'wrong' })), { text: 'No idea. Sorry.', value: 'no' }]; if (rnd() < 0.5) O.splice(0, 2, O[1], O[0]);
      const v = await ui.ask({ who: 'You', text: `${to.name[0].toUpperCase()}${to.name.slice(1)}...`, options: O }); if (!s.mine()) return; if (v === 'right') { store.add('ways'); F.self.pose('point', 2, { a: wrap(atan2(dy, dx) - me.heading) }); } voice.say(p, v === 'right' || v === 'wrong' ? 'thanks' : 'bye', { force: true, loose: true }); H.pose('wave', 1.2); await s.wait(1.2); const k = v === 'wrong' ? -1 : 1, a = atan2(dy * k, dx * k); if (v !== 'no') await H.go(p.x + cos(a) * 14, p.y + sin(a) * 14, { late: 12, near: 1 }); });
  }];
  SCENES.photo = [1.2, () => {
    if (me.speed > 1.8 || walk.inside || play.jobs?.now || F.fight.on || F.favours.now || here.now().hot < 0.3) return null; const p = some(4, 13, (q) => !q.old); return p && (async (s) => {
      const H = s.take(p); H.look(me); H.go(0, 0, { of: me, near: 1.4, v: 1.7, late: 8 }); await reach(s, H, 1.5); if (!voice.say(p, 'askphoto', { force: voice.left < 1 })) return; H.face(me).pose('give', 8); if (!(await asked(s, H, 'Take the picture', 9))) return; const a = me.yaw; let x = me.x + cos(a) * 3, y = me.y + sin(a) * 3; if (!ok(x, y, 0.3)) { x = p.x; y = p.y; } await H.go(x, y, { near: 0.3, late: 5, face: me }); H.face(me).pose(pickOf(['akimbo', 'wave', 'folded']), 6); F.self.pose('film', 2.6); await s.wait(1.6); play.sound('camera', me, 1); flash(); await s.wait(0.7); store.add('photos'); voice.say(p, 'photo', { force: true, loose: true }); H.go(0, 0, { of: me, near: 1.3, v: 1.6, late: 4 }); await s.wait(2.2); H.pose('wave', 1.2); await s.wait(1.2); });
  }];
  /** Walks up to you; gives up when you walk away. */
  async function reach(s, H, near) { for (let i = 0; i < 40; i++) { if (dist(H.p) < near + 0.35) return H.stop(); await s.wait(0.2); if (me.speed > 3 || dist(H.p) > 19 || play.vehicle) throw GONE; } if (dist(H.p) > near + 0.8) throw GONE; H.stop(); }
  function flash() { const d = document.createElement('div'); d.className = 'pl-flash'; d.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:.55;pointer-events:none;transition:opacity .35s'; walk.view && document.getElementById('walk')?.append(d); requestAnimationFrame(() => { d.style.opacity = 0; }); setTimeout(() => d.remove(), 420); }
  const parked = () => { const L = []; for (const A of walk.traffic?.parked?.values() || []) for (const c of A) if (!c.off && abs(c.x - me.x) < 24 && abs(c.y - me.y) < 24 && hypot(c.x - me.x, c.y - me.y) > 6 && inView(c, 0.2)) L.push({ ...c, len: c.l }); return L; };
  const seenFrom = (x, y) => (walk.view && F.talk ? F.talk.clear(me.x, me.y, x, y, me.z + 1.6) > 0.98 : true);
  /** Somebody from behind your back, who now steps out of a door. */
  const far = () => { let b = null, bd = 14; for (const p of W.list) if (free(p) && !inView(p, -0.1) && p.d > bd) { bd = p.d; b = p; } return b; };
  const place = (H, x, y, a) => { const p = H.p; p.x = x; p.y = y; p.z = walk.streets.height(x, y); p.heading = a; p.speed = 0; p.gone = 1; p.leave = false; H.at = a; H.m.reset?.(); };
  function door(shop) {
    const L = []; for (const c of walk.solids?.chunks?.values?.() || []) for (const d of (shop ? c.near?.shops : c.near?.doors) || []) { if (shop && d.shut === 2) continue; const u = d.w ? min(0.9, d.w / 4) * (d.seed > 0.5 ? 1 : -1) : 0, x = c.x + d.x + d.tx * u, y = c.y + d.y + d.ty * u, r = hypot(x - me.x, y - me.y); if (r > 4 && r < 26 && cos(atan2(y - me.y, x - me.x) - me.yaw) > 0.3) L.push([x, y, atan2(-d.tx, d.ty), d]); }
    const q = pickOf(L); if (!q) return null; const [x, y, a] = q, h = shop ? hourOk(q[3]) : true; if (!h || kerb(x + cos(a) * 0.9, y + sin(a) * 0.9) < 0.3) return null; const inn = rnd() < (shop ? 0.5 : 0.6), out = [x + cos(a) * 1.7, y + sin(a) * 1.7];
    if (inn) { const p = some(3, 28, (o) => hypot(o.x - x, o.y - y) < 8, false); return p && (async (s) => { const H = s.take(p); if (!(await H.go(out[0], out[1], { near: 0.5, late: 9 }))) return; if (!shop) { H.pose('pick', 1.6); if (voice.free) voice.say(p, 'homein', { far: 9 }); await s.wait(1.5); } H.ghost = true; play.sound(shop ? 'door-shop' : 'lock', p, 0.5); H.go(x - cos(a) * 0.3, y - sin(a) * 0.3, { near: 0.12, late: 3, v: 1.1 }); await s.wait(0.9); H.why = 'gone'; H.going = true; p.leave = true; await F.wait(0.35); p.dead = true; }); }
    const p = far(); return p && (async (s) => { const H = s.take(p); play.sound(shop ? 'door-shop' : 'lock', { x, y }, 0.5); place(H, x + cos(a) * 0.05, y + sin(a) * 0.05, a); H.ghost = true; await H.go(out[0], out[1], { near: 0.3, late: 5, v: 1.2 }); H.ghost = false; if (shop) voice.say(p, 'shopout', { far: 9 }); });
  }
  const hourOk = (d) => d.lit !== false || (here.now().hour > 8 && here.now().hour < 21);
  /** Whoever plays or dances near by. */
  function player() { let b = null, bd = 28; for (const p of S0.list) if (p.busy === 'guitar' && !p.leave && p.d < bd) { bd = p.d; b = p; } for (const p of bodies.own) if (p.show && p.show !== 'preach' && !p.leave && p.d < bd) { bd = p.d; b = p; } return b; }
  /** Somebody who was not there before: comes with what he does, stays as long as you are about. */
  function stage(x, y, a, act, topic, o = {}) { return async (s) => { const p = F.add({ x, y, z: o.z ?? walk.streets.height(x, y), heading: a, look: o.look, gone: 1, show: act }), H = s.take(p); H.pose(act); const t0 = play.t; await F.wait(1); while (dist(p) < 44 && play.t - t0 < 240 && s.mine()) { if (dist(p) < 15 && voice.free) voice.say(p, topic, { far: 15 }); if (act === 'dance' && dist(p) < 30) play.sound('beat', p, 0.6); await s.wait(act === 'dance' ? 4 : 6 + rnd() * 5); } p.leave = true; H.going = true; await F.wait(1); p.dead = true; }; }
  /** In the hall of a station, or on the platform: somebody dances, now and then. */
  function below() { const S = walk.ins?.state, T = S?.kind; if (T !== 'hall' && T !== 'plat') return null; if ((due.get('dance') || 0) > play.t || part((S.id || '').length + (S.id || 'a').charCodeAt(0) * 1.7 + Math.floor((play.now || 0) / 9e5), 3) > 0.45) return null; const w = walk.ins.world, q = [0, 0]; for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, r = 5 + rnd() * 5; q[0] = me.x + cos(a) * r; q[1] = me.y + sin(a) * r; const x = q[0], y = q[1], c = w.clear?.(me.x, me.y, x, y) ?? 1; w.collide(q, 1.1); if (c > 0.98 && hypot(q[0] - x, q[1] - y) < 0.02 && abs(w.height(x, y, me.z) - me.z) < 0.1) return stage(x, y, a + PI, 'dance', 'dancer', { z: me.z, look: (l) => !l.old && (l.top === 'hoodie' || l.top === 'tee' || l.top === 'jacket') }); } due.set('dance', play.t + 9); return null; }

  // ---------------------------------------------------------------- the wallet
  function drop(p) {
    if (!purse) { const k = new Kit(); k.set(0x4a2f1c, 0.55); k.box(-0.055, -0.043, 0, 0.055, 0.043, 0.02); k.set(0x2e1c10, 0.6); k.box(-0.056, -0.004, 0.004, 0.056, 0.044, 0.024); k.set(0x7d8f70, 0.8); k.box(-0.045, -0.047, 0.006, 0.05, -0.035, 0.013); purse = new THREE.Mesh(k.done(), kitMaterial()); purse.castShadow = false; play.group.add(purse); }
    const a = p.heading + PI, x = p.x + cos(a) * 0.35, y = p.y + sin(a) * 0.35; purse.position.set(x, y, walk.streets.height(x, y) + 0.004); purse.rotation.z = p.r * 6; purse.visible = true; found = { p, st: 'lies', x, y, until: play.t + 55 }; p.keep = true; play.sound('paper', { x, y }, 0.6); const o = some(1, 9, (q) => q !== p); if (o && dist(o) < 7 && rnd() < 0.5) { const H = bodies.hold(o, 'look'); H.why = 'look'; H.face({ x, y }); F.after(1.6, () => H.why === 'look' && H.free()); }
  }
  function wallet() { // what may be done about it
    const f = found; if (!f) return null; if (f.st === 'lies') { const d = hypot(f.x - me.x, f.y - me.y); return d < 1.7 ? { text: 'Pick up the wallet', d, run() { f.st = 'has'; f.until = play.t + 80; purse.visible = false; F.self.pose('pick', 0.9); play.sound('pickup', me, 0.8); store.add('wallets'); ui.note('It belongs to somebody in a hurry. The mark on the map, still close.', { title: 'A wallet' }); } } : null; }
    const p = f.p, d = dist(p); return d < 2.3 && !p.dead ? { text: 'Give the wallet back', d: d * 0.4, run() { found = null; p.keep = false; play.mark('wallet', null); run('wallet', async (s) => { const H = s.take(p); H.face(me).look(me); F.self.pose('give', 1.4); await s.wait(0.7); H.pose('give', 1); voice.say(p, 'dropped', { force: true, loose: true }); store.add('honest'); await s.wait(2.4); if (part(p.r, 91) < 0.6) { store.earn(500, 'A thank-you'); play.sound('cash', me, 0.6); } H.pose('wave', 1.4); await s.wait(1.4); }); } } : null;
  }
  function wallets() { const f = found; if (!f) return; const p = f.p; if (f.st === 'has') { if (!p.dead) { f.x = p.x; f.y = p.y; } play.mark('wallet', { x: f.x, y: f.y, color: '#e0a43a', name: 'The owner', small: true }); if (p.dead || play.t > f.until || dist(p) > 130) { found = null; p.keep = false; play.mark('wallet', null); store.earn(400, 'A found wallet'); store.add('kept'); ui.note('Nobody left to give it to. There were four dollars in it.', { title: 'The wallet' }); } } else if (play.t > f.until || hypot(f.x - me.x, f.y - me.y) > 60) { found = null; p.keep = false; purse.visible = false; } }

  return {
    on, get found() { return found; }, SCENES, GAP, run, drop,
    /** Lets one of them begin at once, for a look at it. */ now(name) { const f = name === 'dance' ? below() : SCENES[name]?.[1](); if (f) run(name, f); return !!f; },
    offer() { const o = offers.find((q) => q.until > play.t && dist(q.p) < 2.6); if (o) return { text: o.text, d: 0.3, run() { offers = offers.filter((q) => q !== o); o.done(true); } }; const w = wallet(); if (w) return w; const g = player(); if (g && g.d < 2.6 && !(g.tipped > play.t - 60)) return { text: 'Give a dollar', d: g.d + 0.6, run() { if (!store.pay(100, 'Street music')) { ui.note('Not even a dollar left.'); return; } g.tipped = play.t; store.add('tips'); F.self.pose('give', 1.1); play.sound('cash', g, 0.5); F.after(0.6, () => voice.say(g, 'tip', { force: true, loose: true })); } }; return null; },
    update(dt) {
      wallets(); if ((next -= dt) > 0) return; next = 1.1 + rnd() * 1.6; if (play.vehicle || play.busy || me.mode === 'down' || F.fight.on || F.talk.open || on.size >= MAXS || (W.list.length < 4 && !walk.inside)) return;
      if (walk.inside || play.world) { const f = below(); if (f) run('dance', f); return; } if (walk.ins?.state) return; const L = []; let sum = 0; for (const k in SCENES) { if (!due.has(k)) due.set(k, play.t + (LATER[k] ?? rnd() * 14)); if (due.get(k) > play.t) continue; L.push(k); sum += SCENES[k][0]; } let v = rnd() * sum; for (const k of L) if ((v -= SCENES[k][0]) <= 0) { const f = SCENES[k][1](); if (f) { run(k, f); next += 1.2; } else due.set(k, play.t + 2.5); break; }
    },
    reset() { found = null; if (purse) purse.visible = false; play.mark('wallet', null); offers.length = 0; on.clear(); due.clear(); next = 5; },
  };
}
