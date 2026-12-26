// Work and stories: what there is to do. Jobs are data (jobs/work.js, race.js, story.js), jobs/engine.js plays them; here they meet the city: keys, list, phone, map, money.
import { createEngine } from './jobs/engine.js';
import { createContext } from './jobs/context.js';
import { createScene } from './jobs/scene.js';
import { createMarks, GOLD } from './jobs/marks.js';
import { createScreen } from './jobs/screen.js';
import { createProps } from './jobs/props.js';
import { createBoat } from './jobs/boat.js';
import { createBand } from './jobs/band.js';
import { createLeash } from './jobs/leash.js';
import { createMail, addApps, art } from './jobs/phone.js';
import { lensOf, recognise } from './jobs/photo.js';
import { roof } from './jobs/roof.js';
import { KINDS } from './jobs/steps.js';
import { within, tick } from './within.js';
import { PEOPLE } from './jobs/people.js';
import { WORK } from './jobs/work.js';
import { RACE } from './jobs/race.js';
import { STORY } from './jobs/story.js';
import { dist } from './jobs/ground.js';
export const JOBS = [...STORY, ...WORK, ...RACE];

export function createJobs(play) {
  const me = play.me, W = play.walk, S = play.store, dom = typeof document !== 'undefined', root = dom ? W.phone?.el?.parentElement || null : null, D = S.data.jobs, scene = createScene({ play, root }), screen = root && createScreen(root), props = dom ? createProps(play.group) : null, boat = createBoat(play), band = createBand(() => !!play.app.sound?.()?.on), J = createContext(play, { scene, boat, props, screen }), marks = createMarks(play.group), leash = createLeash(play, J);
  D.done ||= {}; D.mail ||= {}; let aims = [], slowT = 0, goalT = 0, first = 0, asked = false, near = null, idle = null, beatOn = 0, was = {}, bump = 0, mapped = 0; J.leash = leash.set;
  const by = (id) => JOBS.find((j) => j.id === id), can = (j) => (j.need || []).every(J.can), done = (id) => !!D.done[id], after = (j) => (j.after || []).every((id) => done(id) || !can(by(id))), next = () => STORY.find((j) => !done(j.id) && can(j) && after(j)) || null;
  // ---------------------------------------------------------------- what the engine reports
  const store = () => S.touch(), light = (j) => { const a = play.app, w = W.weather; was = {}; if (j.light && a.lightMode && a.lightMode() !== j.light) { was.light = a.lightMode(); was.lit = j.light; a.lightMode(j.light); } if (j.sky && w?.set && w.kind !== j.sky) { was.sky = true; was.held = w.held ?? null; w.set(j.sky); } }, dark = () => { if (was.light && play.app.lightMode() === was.lit) /* whoever chose another hour meanwhile keeps it */ play.app.lightMode(was.light); if (was.sky) W.weather.set(was.held); was = {}; };
  const engine = createEngine(J, { on: {
    start(R) { play.emit('job', { id: R.job.id, state: 'start' }); light(R.job); if (R.job.kind !== 'story' || R.job.n > 1) play.ui.card(R.job.title, R.job.kind === 'story' ? `Chapter ${R.job.n}` : '', '', 3000); }, step(j) { play.emit('job', { id: j.id, state: 'step' }); aims = engine.aim(); goalT = 0; }, save(R) { D.run = { id: R.job.id, ...R.saved, stat: { ...J.stat } }; store(); },
    end() { dark(); aims = []; band.stop(); play.ui.goal(null); clearMap(); }, quit(R) { delete D.run; store(); play.emit('job', { id: R.job.id, state: 'lost', quit: true }); play.ui.note(`${R.job.title}: left for later.`); },
    won(R, { pay, stars }) {
      const j = R.job, n = stars.filter((s) => s[1]).length, o = (D.done[j.id] ||= { n: 0, stars: 0 }), best = j.best?.(J); o.n++; o.stars = Math.max(o.stars, n); if (best && (!o.best || best < o.best)) o.best = best; o.at = Date.now(); delete D.run; S.add('jobs'); store(); if (pay > 0) S.earn(pay, j.title);
      play.ui.card(j.title, `${j.sum?.(J) || (pay > 0 ? play.ui.dollars?.(pay) || `$${pay / 100}` : 'Done')}   ${'★'.repeat(n)}${'☆'.repeat(Math.max(0, 3 - n))}`, 'won', 5600); play.sound('won'); play.emit('job', { id: j.id, state: 'won', pay, stars: n }); later(5, () => { const m = stars.find((s) => !s[1]); if (m && j.kind !== 'story') play.ui.note(`Next time: ${m[0].toLowerCase()}.`, { title: j.title }); mail.check(); });
    },
    lost(R, why, at) { const j = R.job; play.ui.card('Not this time', why, 'lost', 4200); play.sound('lost'); play.emit('job', { id: j.id, state: 'lost', why }); later(J.quick ? 0 : 2.6, () => { if (engine.job) return; play.ui.ask({ who: j.title, text: why, options: [{ text: at.i ? 'Again, from the last checkpoint' : 'Again', value: 1 }, { text: 'Leave it', value: 0 }] }).then((v) => (v ? retry(j, at) : v === 0 && (delete D.run, store()))); }); },
  } });
  J.engine = engine; if (screen) screen.tap = () => { const s = engine.step; if (s?.do === 'beat') KINDS.beat.tap(s, J, engine.notes); };
  async function retry(j, at) { const p = at.at, V = play.vehicle; if (p && (dist(p, me) > 60 || !J.street) && !(at.ride?.by && V && dist(p, me) < 400)) await within(play.move({ x: p.x, y: p.y, heading: p.heading }), 12, 'move'); const ok = await engine.start(j, at); if (ok && at.ride?.by) J.rides.ensure(at.ride.by, at.ride.o, at.ride.x != null && dist(at.ride, me) < 200 ? { x: at.ride.x, y: at.ride.y } : null); return ok; }
  const wait = []; const later = (s, f) => wait.push([s, f]);
  // ---------------------------------------------------------------- the list
  const away = (j) => { const p = j.at && J.local(typeof j.at === 'function' ? j.at(J) : j.at); return p ? dist(p, me) : 0; }, mi = (d) => (d < 160 ? 'here' : `${(d / 1609.34).toFixed(1)} mi`);
  function list() { const n = next(); return JOBS.filter((j) => can(j) && (j.kind !== 'story' || j === n || done(j.id))).map((j) => ({ id: j.id, kind: j.kind, title: j.title, text: j.text, who: j.who, worth: j.worth || '', n: j.n, done: D.done[j.id] || null, away: safe(() => away(j)), next: j === n, job: j })); }
  const safe = (f) => { try { return f(); } catch { return 0; } };
  async function start(id) {
    const j = by(id); if (!j || !can(j) || asked) return false; asked = true; const saved = D.run?.id === id && !engine.job ? D.run : null; let ok = false;
    try { if (engine.job) engine.quit(); if (W.phone?.on) W.phone.close(); play.ui.close(); if (!J.street && !play.world) play.ui.note('First back to the street.'); ok = saved ? await retry(j, saved) : await engine.start(j); } finally { asked = false; } if (!ok) play.ui.note('Nobody here needs that right now. Try again a few streets on.', { title: j.title }); return ok;
  }
  const row = (q) => ({ id: q.id, name: q.kind === 'story' ? `${q.n}. ${q.title}` : q.title, note: `${q.text}${q.worth && q.worth.length > 9 ? ` Pay: ${q.worth}.` : ''}${q.done ? ` ${'★'.repeat(q.done.stars)}${'☆'.repeat(Math.max(0, 3 - q.done.stars))}` : ''}`, icon: art(q), tag: q.worth && q.worth.length <= 9 ? q.worth : q.away > 200 ? mi(q.away) : 'Go' });
  function open() { if (!root) return; const now = engine.job, L = list(), items = [...(now ? [{ id: '-', name: `Leave: ${now.title}`, note: 'It starts again from the beginning next time.', tag: 'Stop' }] : D.run && by(D.run.id) ? [{ id: D.run.id, name: `Go on: ${by(D.run.id).title}`, note: 'From the last checkpoint.', icon: art(by(D.run.id)), tag: 'Go' }] : []), ...L.filter((q) => q.next).map(row), ...L.filter((q) => q.kind !== 'story').map(row)]; play.ui.shop({ title: 'What there is to do', sub: 'Old chapters are in the app Jobs on the phone.', items, buy(q) { play.ui.close(); if (q.id === '-') engine.quit(); else start(q.id); return ''; } }); }
  // ---------------------------------------------------------------- the city tells
  const mine = (c) => c && (c === play.vehicle || c === me || c === 'you');
  play.on('crash', (e) => { if (!engine.job || !(mine(e.car) || mine(e.who)) || bump > 0) return; if (e.with === 'person') { J.stat.hit++; bump = 1.5; } else if ((e.speed ?? 5) > 2) { J.stat.crash++; bump = 1; } }); play.on('wanted', ({ level, was: w }) => { if (engine.job && level > (w ?? 0)) J.stat.law++; }); play.on('fall', ({ who }) => { if (engine.job && (who === me || who === 'you')) J.stat.fall++; }); play.on('shove', () => { J.stat.shove++; });
  play.on('busted', () => engine.job && engine.lose('The police had other plans for you.')); play.on('down', () => engine.job && engine.lose('You need a minute. And a doctor.')); for (const n of ['car-in', 'bike-in', 'boat-in']) play.on(n, () => { if (!engine.job) return; J.rides.adopt(); J.lead(); }); for (const n of ['car-out', 'bike-out', 'boat-out']) play.on(n, () => { if (engine.job) later(0.3, J.lead); });
  play.on('photo', () => { const cam = W.view?.cam; if (!cam) return; const P = lensOf(cam, !!me.selfie), s = recognise(P, { clear: W.streets?.clear }); if (J.shutter) J.shutter(P); else if (s && J.street) { const n = (D.sights ||= {}); if (!n[s.key]) { n[s.key] = 1; S.add('sights'); play.ui.note(s.fact, { title: cap(s.name), ms: 9000 }); store(); } } });
  play.on('sound', ({ name }) => band.cue(name));
  const mail = createMail({ play, D, done, can, by, start, engine, store }); let apps = false;
  // ---------------------------------------------------------------- the map
  function clearMap() { for (let i = 0; i < mapped; i++) play.mark(`job${i}`, null); mapped = 0; }
  function mapAll() { const L = aims; let n = 0; for (const a of L) { if (a.map === false || n > 9) continue; play.mark(`job${n++}`, { x: a.x, y: a.y, color: a.color || GOLD, icon: a.icon || (L.length > 1 || a.small ? '' : '!'), stay: a.stay !== false, small: !!a.small }); } for (let i = n; i < mapped; i++) play.mark(`job${i}`, null); mapped = n; }
  /** Without a job: whoever has the next chapter stands in the street and is on the map, and so are the starting lines of races close by. */
  function town() {
    const n = next(), k = n && n.at && J.local(n.at); play.mark('story', k ? { x: k.x, y: k.y, color: PEOPLE[n.who]?.color || GOLD, icon: (PEOPLE[n.who]?.short || '!')[0], name: n.title, stay: true } : null); for (const r of RACE) { const p = can(r) && (typeof r.at === 'function' ? safe(() => r.at(J)) : J.local(r.at)); play.mark(r.id, p && dist(p, me) < 900 ? { x: p.x, y: p.y, color: '#7ddc7a', icon: 'R', name: r.title } : null); }
    near = null; let bd = 14; for (const r of RACE) { if (!can(r)) continue; const p = safe(() => r.at(J)); if (p && dist(p, me) < bd) { bd = dist(p, me); near = r; } } if (!n || n.id === 'c1' || !k) { if (idle) { J.actors.hide(idle); idle = null; } return; } if (dist(k, me) < 140 && J.street) { if (idle !== n.who) { idle = n.who; J.actors.want(n.who, { at: n.at }); } } else if (idle) { J.actors.clean('quit'); idle = null; }
  }
  function offMap() { play.mark('story', null); for (const r of RACE) play.mark(r.id, null); }
  const word = () => { const s = engine.step; if (!s) return; const t = engine.goal(), l = engine.left; play.ui.goal(t || null, l != null ? { left: l } : {}); };

  const api = {
    J, engine, roof, boat, mail, get now() { return engine.job; }, get list() { return list(); }, get scene() { return scene.on ? scene : null; }, start, quit: () => engine.quit(), open, find: by, get aims() { return aims; }, JOBS,
    /** Before everybody else: a scene holds the player where he is, a countdown keeps his feet and pedals still. */
    first(inp, dt) { if (scene.on) { if (play.vehicle) play.vehicle.v = 0; return scene.move(inp, dt); } if (J.hold) { inp.x = inp.y = inp.gas = 0; inp.brake = play.vehicle && play.vehicle.v > 0.4 ? 1 : 0; } return false; },
    film: (dt, world, aspect, t) => scene.on && scene.camera(dt, world, aspect, t),
    move: (inp, dt) => boat.move(inp, dt), camera: (dt, world, aspect) => boat.camera(dt, world, aspect), back() { if (scene.on) { scene.skip(); return true; } return false; },
    offer() {
      if (scene.on || J.hold) return null; const a = engine.offer(), b = engine.job || boat.boat ? boat.offer() : null; if (a && (!b || a.d <= b.d)) return a; if (b) return b; if (engine.job || !J.street || play.vehicle?.kind === 'boat') return null; const n = next(), p = n && J.bodyOf(n.who); if (p && idle && dist(p, me) < 3 && !play.vehicle) return { text: `Talk to ${PEOPLE[n.who].short}`, d: dist(p, me) * 0.3, run: () => start(n.id).then((ok) => { const s = engine.step; if (ok && s?.do === 'talk' && s.who === n.who) KINDS.talk.open(s, J, engine.notes); }) };
      return near ? { text: `Race: ${near.title}`, d: 3.2, run: () => start(near.id) } : null;
    },
    update(dt, inside) {
      tick(dt);       bump -= dt; if (!apps && W.phone?.addApp && root) { apps = true; addApps({ play, api, mail, list, start, engine, D, by, mi }); } if (play.ctl.take('jobs') && !play.busy && !scene.on) open(); for (let i = wait.length - 1; i >= 0; i--) if ((wait[i][0] -= dt) <= 0) wait.splice(i, 1)[0][1]();
      scene.update(dt); J.update(dt); const s0 = engine.step; engine.update(dt); boat.update(dt); leash.update(dt); const beat = engine.step?.do === 'beat'; if (J.roofed) roof.update(J, dt, beat || scene.on); if (beat) { const n = engine.notes; if (n.k !== beatOn) { beatOn = n.k; if (n.k < engine.step.n) band.beat(n.k, n.gap, n.k < 4 ? 0.2 : n.hits / Math.max(1, n.k) > 0.4 ? 1 : 0.35); } if (n.ft > 0.24 && n.ft <= 0.25) band.hit(n.flash > 0); } else if (J.roofed && scene.on) { beatOn = 0; play.jobs.tune = (play.jobs.tune || 0) + dt; const g = 60 / 104, k = Math.floor(play.jobs.tune / g); if (k !== first) { first = k; band.beat(k, g, 0.9); } }
      const go = engine.job; if ((slowT -= dt) < 0) { slowT = go ? 0.1 : 0.7; if (go) { aims = engine.aim(); if (idle) idle = null; mapAll(); offMap(); } else town(); } if (go && ((goalT -= dt) < 0 || engine.step !== s0)) { goalT = 0.2; word(); } mail.update(dt, inside);
      marks.draw(go && !inside && !scene.on && !play.world && !play.busy ? aims : NONE, me, dt);
    },
    reset() { engine.asked = {}; /* a plan that is still being made is for another place */ J.moved(); boat.reset(); leash.reset(); if (J.roofed) roof.leave(J, true); idle = null; J.hold = false; }, prepare() {},
  };
  return api;
}
const NONE = [], cap = (s) => s[0].toUpperCase() + s.slice(1);
