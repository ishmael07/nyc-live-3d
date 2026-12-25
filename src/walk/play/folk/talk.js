// Talking to anybody. You ask, they answer as who they are; the camera comes over your shoulder; the way to somewhere lands on the map; and some have a small job for you.
import { wayTo, food, restroom, sight } from './ways.js';
import { toLocal } from '../../../geo.js';
import { sights } from './here.js';
import { label } from './voice.js';
import { wrap } from './body.js';

const { hypot, cos, sin, atan2, min, max, abs, exp } = Math, cap = (s) => s && s[0].toUpperCase() + s.slice(1), who = label, ease = (k) => k * k * (3 - 2 * k), pickOf = (L, r) => L[Math.floor(r * L.length) % L.length];
/** What you could say, by topic: a few ways to put it, and how the other one holds himself while he answers. */
export const ASK = {
  how: [['How\'s it going?', 'How\'s your day?', 'You doing all right?'], ''], doing: [['What are you up to?', 'Waiting for somebody?'], 'shrug'], job: [['What do you do?', 'What keeps you busy?'], ''], vendorwork: [['How\'s business?', 'Been here long?', 'Busy today?', 'What\'s it like, this job?'], ''],
  place: [['Know anything about this corner?', 'Anything ever happen here?', 'What is this place?'], 'point'], subway: [['How are the trains today?', 'Trains running?'], 'shrug'], pizza: [['Where do you stand on pizza?', 'Best slice around here?'], 'scold'], eat: [['What\'s good to eat?'], ''], joke: [['Know any jokes?', 'Make me laugh.'], ''],
  opinion: [['What do you make of this city?', 'Anything on your mind?'], 'scold'], weather: [['Some weather, huh?', 'What about this weather?'], 'shrug'], advice: [['Any advice?', 'What should I know?'], ''], you: [['Why are you looking at me like that?'], 'folded'],
};
export function createTalk(F) {
  const { play, bodies, book, here, self, voice } = F, { walk, me, ui } = play, stats = play.store; let open = null, w = 0, side = 1, side0 = 0, L = null, quit = 0, aimed = 0; const cam = walk.view.cam, keep = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, fov: 60 };
  const rnd = Math.random, clear = (a, b, x, y, z) => { try { return (play.world || walk.ins?.world || walk.streets).clear?.(a, b, x, y, z) ?? 1; } catch { return 1; } };
  const free = (p) => !p.dead && !p.leave && !(p.gone > 0.4) && !p.lead?.dead && !(p.folk && (p.folk.T || p.folk.why === 'scene' || p.folk.why === 'fight')) && !p.place?.driver;
  /** The nearest one you look at. */
  function near(reach, wide) { let b = null, bd = reach; const h = me.first ? me.yaw : me.heading; for (const p of F.everyone()) { const dx = p.x - me.x, dy = p.y - me.y; if (dx > reach || dx < -reach || dy > reach || dy < -reach || abs(p.z - me.z) > 1.2 || !free(p)) continue; const d = hypot(dx, dy), a = abs(wrap(atan2(dy, dx) - h)); if (a > wide && d > 0.8) continue; const s = d * (1 + a * 0.45); if (s < bd && clear(me.x, me.y, p.x, p.y, me.z + 1.4) > 0.97) { bd = s; b = p; } } return b; }
  /** What is worth asking this one: a few things, never one that was asked before, never one he has nothing on. */
  function options(q, S, left) {
    const T = S.T, B = book, has = (k) => !q.asked.has(k) && (k === 'place' ? B.has('place', T, S.V, S.local) || B.has('hood', T, S.V) : B.has(k, T, S.V)), works = T.has('works'), W = [['how', 3], ['doing', works ? 0 : 1.1], ['job', works ? 0 : q.asked.has('how') ? 2 : 0.5], ['vendorwork', works ? 5 : 0], ['place', q.kind === 'tourist' ? 0.3 : S.local.length ? 3.4 : 1.4], ['subway', S.c.under ? 3 : 1.4], ['pizza', 1.1], ['eat', 0.9], ['joke', 1.2], ['opinion', 1.4], ['weather', T.has('rain') || T.has('snow') || T.has('hot') || T.has('cold') ? 1.6 : 0.7], ['advice', q.kind === 'tourist' ? 0 : 0.9], ['you', T.has('wreck') || T.has('hurt') || T.has('fought') || T.has('wear') || T.has('wanted') ? 1.6 : 0]].filter(([k, v]) => v > 0 && has(k)), out = [];
    for (let n = left; n > 0 && W.length; n--) { let s = 0; for (const o of W) s += o[1]; let v = rnd() * s, i = 0; while (i < W.length - 1 && (v -= W[i][1]) > 0) i++; const k = W.splice(i, 1)[0][0]; out.push({ text: pickOf(ASK[k][0], rnd()), value: k }); } return out;
  }
  const mood = (H, name, secs = 3.2, o) => H?.pose(name || (H.p.move === 'work' ? 'work' : 'talk'), secs, { again: true, ...o });
  function answer(k, q, S) {
    if (k === 'place') { const t = q.kind !== 'tourist' && S.local.length ? book.pick('place', S.T, S.V, { from: S.local }) : null; if (t) return t; return book.pick('hood', S.T, S.V); } return book.pick(k, S.T, S.V);
  }
  /** Where is ...: what, how to get there, a finger that points, a mark on the map. */
  async function way(kind, q, S, H) {
    const c = here.now(); let to = null, say = ''; if (rnd() > q.knows && kind !== 'sight') return { text: book.pick('waynone', S.T, S.V, { loose: true }) || 'No idea. Sorry.' };
    if (kind === 'subway') { to = c.sub; if (to) say = `${to.station}, that's the ${to.routes}.`; } else if (kind === 'food') { to = food(walk.solids?.chunks?.values(), me.x, me.y); if (to) { const s = walk.hud?.streetAt?.(to.x, to.y); say = `There's ${to.what}${s && s !== c.street ? ` on ${s}` : ' on this street'}.`; to.name = cap(to.what.replace(/^an? /, '')); } }
    else if (kind === 'rest') { try { to = restroom((await import('./restrooms.js')).default, toLocal, c.lng, c.lat, c.hour); } catch { to = null; } if (to) say = `${to.name}. ${to.kind === 'l' ? 'The library. It\'s clean and it\'s free.' : to.kind === 'p' ? 'The park has one. Bring your own optimism.' : 'It\'s a public one.'}${to.shut ? ' If it\'s still open, this time of day.' : ''}`; } else { to = sight(sights, me.x, me.y, rnd); if (to) say = `${cap(to.name)}. Everybody should, once.`; }
    if (!to) return { text: book.pick('waynone', S.T, S.V, { loose: true }) || 'Nothing close, honestly.' }; const dx = to.x - me.x, dy = to.y - me.y, W = wayTo(dx, dy, { grid: c.grid }), lead = book.pick('waylead', S.T, S.V, { loose: true }) || 'Sure.', end = book.pick('wayend', S.T, S.V, { loose: true }) || ''; if (H) mood(H, 'point', 5, { a: wrap(atan2(dy, dx) - H.p.heading) });
    guide({ x: to.x, y: to.y, name: to.station || to.name }); stats?.add('asked'); return { text: `${lead} ${say} ${W.text} ${end}`.replace(/\s+/g, ' ').trim(), pointed: true };
  }
  /** The way goes onto the map at once, walking if it is near. */
  async function guide(to) { try { const o = await walk.nav.options(to); const best = o.find((t) => t.mode === 'walk' && t.walk < 1700) || o[0]; if (best) walk.nav.start(best); play.sound('message', me, 0.5); } catch { play.mark('way', { x: to.x, y: to.y, color: '#ffd23e', name: to.name, ring: 6 }); } }

  async function start(p) {
    if (open || play.tied || play.world?.busy) return false; const q = voice.who(p); if (!q.asked) q.asked = new Set(); const S = here.for(q); S.local = book.here(me.x, me.y); if (q.met) S.T.add('met'); if (p.bumped && play.t - p.bumped < 240) S.T.add('bumped'); play.emit('talk', { who: p });
    const rider = !!p.place; if ((!q.talks && !q.met && !q.sore) || (q.met > 2 && play.t - q.done < 90) || (S.T.has('bumped') && q.temper === 'gruff')) { const t = book.pick('no', S.T, S.V, { loose: true }) || 'Not now.'; ui.say(who(q), t, 0, p); brush(p); q.done = play.t; return true; }
    const H = rider ? null : bodies.hold(p, 'talk'); open = { p, q, H, S, t: 0, pals: [] }; L = open; if (H) { H.why = 'talk'; H.stop(); H.face(me).look({ get x() { return me.x; }, get y() { return me.y; }, get z() { return me.z; }, tall: 1.6 }); if (!H.seated && !p.fixed) H.back0 = null; const pal = !p.fixed && (p.lead || p.pal || walk.people.walkers.list.find((o) => o.lead === p)); if (pal && !pal.dead && !pal.folk && hypot(pal.x - p.x, pal.y - p.y) < 3) { const h = bodies.hold(pal, 'talk'); h.stop(); h.face(p).pose('listen'); open.pals.push(h); } }
    self.eyes = p; side = pickSide(p); play.sound('talk', p, 0.4); if (me.speed < 0.2) me.speed = 0; let left = q.temper === 'gruff' ? 3 : q.temper === 'sweet' || q.kind === 'retired' ? 7 : 5, text = q.met || q.known ? book.pick('again', S.T, S.V, { loose: true }) : null; if (S.T.has('bumped') || q.sore) { text = book.pick('grudge', S.T, S.V, { loose: true }) || text; mood(H, 'folded', 6); } text ||= book.pick('hi', S.T, S.V, { loose: true }) || 'Hey.'; q.met++; stats?.add('talks'); const errand = F.favours.for(p, q); if (errand) { text = errand.done(); }
    try { while (open === L) {
      const O = left > 0 ? options(q, S, me.first ? 3 : 3) : []; if (left > 0) O.push({ text: S.T.has('works') ? 'I\'m looking for something.' : pickOf(['Can you point me somewhere?', 'I\'m looking for something.'], rnd()), value: 'way' }); if (left > 0 && !q.asked.has('favour') && F.favours.ready(q)) O.push({ text: pickOf(['Need a hand with anything?', 'Anything I can do for you?'], rnd()), value: 'favour' }); O.push({ text: pickOf(['See you around.', 'Take care.', 'All right, bye.'], rnd()), value: 'bye' });
      mood(H, open.pose || '', min(9, 1.4 + text.length * 0.06), open.poseO); open.pose = ''; open.poseO = null; if (left <= 0 && !open.tired) { open.tired = true; } const two = book.parts(text), head = who(q); let v; if (two.length > 1) { const g = await ui.ask({ who: head, text: two[0], options: [{ text: pickOf(['And?', 'Go on.', 'Yeah?'], rnd()), value: 'on' }] }); if (g == null || open !== L) { v = null; } else { mood(H, 'shrug', 4); v = await ui.ask({ who: head, text: two[1], options: O }); } } else v = await ui.ask({ who: head, text, options: O });
      if (open !== L) return true; if (v == null || v === 'bye') { self.pose('wave', 1.1); break; } left--; self.pose('talk', 1.5);
      if (v === 'way') { const g = await ui.ask({ who: head, text: pickOf(['What do you need?', 'Where to?', 'Shoot.'], rnd()), options: [{ text: 'The subway.', value: 'subway' }, { text: 'Something to eat.', value: 'food' }, { text: 'A restroom. Kind of urgent.', value: 'rest' }, { text: 'Something to see.', value: 'sight' }, { text: 'Never mind.', value: 'no' }] }); if (open !== L) return true; if (g && g !== 'no') { const r = await way(g, q, S, H); if (open !== L) return true; text = r.text; if (r.pointed) { open.pose = 'point'; open.poseO = { a: H?.a || 0 }; } } else text = 'All right.'; continue; }
      if (v === 'favour') { q.asked.add('favour'); const r = await F.favours.ask(p, q, S, H, head); if (open !== L) return true; text = r.text; if (r.leave) { ui.say(head, text, 0, p); break; } continue; }
      q.asked.add(v); if (v === 'how' && !q.known) q.known = 1; const a = answer(v, q, S) || 'Hm. I had something for that. It\'s gone.'; open.pose = a.length > 40 ? ASK[v][1] : ''; if (v === 'place') open.poseO = { a: 0.9 * (p.r > 0.5 ? 1 : -1) }; text = v === 'how' && q.met === 1 && !S.T.has('works') && rnd() < 0.5 ? `${a} I'm ${q.name}, by the way.` : a; if (left <= 0) { const b = book.pick('bye', S.T, S.V, { loose: true }); if (b && !text.includes(' // ')) text += ` ${b}`; }
    } } catch (e) { console.error('talk', e); }
    finish(true); return true;
  }
  /** Looks at you, says no with the hand, and does not stop for it. */
  function brush(p) { if (p.place || p.folk) return; const v = p.speed || 0, H = bodies.hold(p, 'no'); H.why = 'no'; H.look(me); const over = () => H.why === 'no' && H.free(); if (v > 0.4 && !H.seated) H.go(p.x + cos(p.heading) * 5, p.y + sin(p.heading) * 5, { v: min(1.7, v * 1.15), late: 3 }).then(over); else { H.pose(p.r < 0.5 ? 'shrug' : 'folded', 1.4); F.after(1.6, over); } }
  function finish(speak) {
    const o = open; if (!o) return; open = null; quit = play.t; self.eyes = null; o.q.done = play.t; const { p, H, S, q } = o; if (speak && !o.q.mute) { const t = book.pick('bye', S.T, S.V, { loose: true }); if (t && !p.dead) ui.say(who(q), t, 0, p); } if (ui.busy) ui.close(); for (const h of o.pals) h.free();
    if (H && H.why === 'talk') { if (speak && rnd() < 0.35 && !H.seated) { H.pose('wave', 1.3, { again: true }); H.why = 'bye'; F.after(1.3, () => H.why === 'bye' && H.free()); } else H.free(); }
  }
  /** Over which shoulder there is more to see: no wall, nobody's head in the way. */
  function pickSide(p) { const a = atan2(p.y - me.y, p.x - me.x), test = (s) => { const x = me.x - cos(a) * 0.95 - sin(a) * -0.55 * s, y = me.y - sin(a) * 0.95 + cos(a) * -0.55 * s; return clear(me.x, me.y, x, y, me.z + 1.6) + 0.6 * clear(x, y, p.x, p.y, me.z + 1.6) + 0.03 * s; }; const l = test(-1), r = test(1); side0 = max(l, r); return l > r ? -1 : 1; }
  return {
    get open() { return open; }, start, near, guide, free, finish, clear,
    get weight() { return w; }, offer() { if (open || play.vehicle || me.speed > 2.1 || play.t - quit < 0.8) return null; const p = near(1.75, 0.95); if (!p) return null; const q = voice.who(p), d = hypot(p.x - me.x, p.y - me.y); if (!q.talks && !q.met && q.done) return null; return { text: q.known ? `Talk to ${q.name}` : 'Talk', d: d + 1.25, run: () => start(p) }; },
    /** Q: whoever is nearest in front of you. */
    hail() { if (open || play.tied) return; const p = near(3.6, 1.15); if (p) start(p); },
    update(dt) { if (open) { open.t += dt; const p = open.p, d = hypot(p.x - me.x, p.y - me.y); if (p.dead || d > 6.5 || play.vehicle || me.mode === 'down' || (open.H && open.H.T)) return finish(false); const a = atan2(p.y - me.y, p.x - me.x); if (!me.first) me.heading = wrap(me.heading + max(-5 * dt, min(5 * dt, wrap(a - me.heading)))); if (open.H && d < 0.72 && !p.fixed && !open.H.seated && !open.H.goal) { const k = (0.8 - d) * min(1, dt * 4); p.x += cos(a) * k; p.y += sin(a) * k; } } w = max(0, min(1, w + (open ? dt / 0.7 : -dt / 0.5))); },
    /** Beside the shoulder, the other one's face on the third line; it comes and goes softly. In first person only the look turns. */
    camera(dt, world, aspect, t) {
      if (w <= 0 || !L) return false; const p = L.p, a = atan2(p.y - me.y, p.x - me.x); if (me.first) { if (open) { me.yaw = wrap(me.yaw + wrap(a - me.yaw) * (1 - exp(-dt * 5))); me.pitch += (0.02 - me.pitch) * (1 - exp(-dt * 4)); } return false; }
      const k = ease(w); if (open) { me.yaw = wrap(me.yaw + wrap(a - me.yaw) * (1 - exp(-dt * 2.2))); } const y0 = me.yaw; me.camera(dt, world, aspect, t); me.yaw = y0; const tall = aspect < 0.8, back = tall ? 1.5 : 0.98, out = (tall ? 0.34 : 0.56) * side, c = cos(a), s = sin(a), seat = p.folk?.seated ? 0.42 : 0; let x = me.x - c * back + s * out, y = me.y - s * back - c * out, z = me.z + 1.66; const f = clear(me.x, me.y, x, y, z); if (f < 1) { x = me.x + (x - me.x) * max(0.25, f - 0.08); y = me.y + (y - me.y) * max(0.25, f - 0.08); }
      const hx = p.x - s * -0.16 * side * (tall ? 0 : 1), hy = p.y + c * -0.16 * side * (tall ? 0 : 1), hz = p.z + (1.5 - seat) * p.h - (ui.busy ? (tall ? 0.5 : 0.4) : 0.1), aim = (aimed += (hz - aimed) * (abs(hz - aimed) > 1 ? 1 : 1 - exp(-dt * 6))), sway = sin(t * 0.7) * 0.008; const C = cam.position, q = cam.quaternion; keep.x = C.x; keep.y = C.y; keep.z = C.z; keep.qx = q.x; keep.qy = q.y; keep.qz = q.z; keep.qw = q.w; keep.fov = cam.fov; C.set(x, y, z + sway); cam.lookAt(hx, hy, aim);
      const m = 1 - k; let sg = q.x * keep.qx + q.y * keep.qy + q.z * keep.qz + q.w * keep.qw < 0 ? -1 : 1; q.set(q.x * k + keep.qx * m * sg, q.y * k + keep.qy * m * sg, q.z * k + keep.qz * m * sg, q.w * k + keep.qw * m * sg).normalize(); C.set(C.x * k + keep.x * m, C.y * k + keep.y * m, C.z * k + keep.z * m); cam.fov = keep.fov * m + (tall ? 56 : 40) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); if (k > 0.3) me.camNear = false; return true;
    },
    reset() { const o = open; open = null; w = 0; L = null; self.eyes = null; if (o) { for (const h of o.pals) h.free(); o.H?.free(); if (ui.busy) ui.close(); } },
  };
}
