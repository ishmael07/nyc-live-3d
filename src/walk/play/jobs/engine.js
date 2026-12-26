// Plays a job: a list of steps written as data (see steps.js). It knows the time, the last checkpoint, what went wrong, what was earned; it draws nothing itself.
//
// A job: { id, title, kind: 'story' | 'work' | 'race', text, need: ['car'], plan(J) -> what this run is about (plain data, may be a promise; null: not now), steps: [] or (J) -> [], pay: cents or (J), par: seconds for a star,
//          style: [[words, (J) => true], ...] one star each, won(J), lost(J), end(J, how), light, sky }
// A step: { do: 'go' and so on, goal: what stands on the screen, time: seconds for this step ('on': the clock of the one before goes on), check: true for a checkpoint, by: what one has to ride, rules: [(J, dt) => a sentence when it is over], if: (J) => take this step at all, begin(J), done(J) }
import { KINDS } from './steps.js';
import { within, LATE } from '../within.js';
const val = (v, J) => (typeof v === 'function' ? v(J) : v), copy = (o) => JSON.parse(JSON.stringify(o ?? {}));

export function createEngine(J, { on = {} } = {}) {
  let R = null;
  const step = () => R?.steps[R.i];
  function enter(i) {
    leaveStep(); for (;; i++) { const s = R.steps[i]; if (!s) return win(); if (s.if && !s.if(J)) continue; if (s.need && ![].concat(s.need).every(J.can)) continue; break; }
    R.i = i; const s = R.steps[i], n = (R.n = { t: 0 }); if (s.check || i === 0) save(); R.open = true; s.begin?.(J, n); if (R?.n !== n) return; KINDS[s.do].begin?.(s, J, n); if (R?.n !== n) return; if (s.time !== 'on') R.left = val(s.time, J) || null; on.step?.(R.job, s, i);
  }
  function leaveStep() { if (!R?.open) return; R.open = false; const s = step(), n = R.n; KINDS[s.do].end?.(s, J, n); }
  const save = () => { R.saved = { i: R.i, data: copy(J.data), left: R.left, at: { x: J.me.x, y: J.me.y, heading: J.me.heading }, ride: copy(J.rides?.keep()) }; on.save?.(R); };
  function close(how) { const r = R; leaveStep(); R = null; J.clean(how); r.job.end?.(J, how); on.end?.(r, how); return r; }
  function win() { const job = R.job, D = J.stat, stars = [['Done', true]]; if (job.par) stars.push([job.fast || 'Quick', D.t <= val(job.par, J)]); for (const [w, f] of job.style || [['Clean', (j) => !j.stat.crash && !j.stat.law && !j.stat.hit]]) stars.push([w, !!f(J)]); const sum = Math.round(val(job.pay, J) || 0), tip = Math.round((val(job.tip, J) || 0) + (job.kind === 'story' ? 0 : (stars.filter((s) => s[1]).length - 1) * sum * 0.08)); job.won?.(J); const r = close('won'); on.won?.(r, { pay: sum + tip, tip, stars }); }
  function lose(why) { const r = R; if (!r) return; r.job.lost?.(J, why); const at = r.saved; close('lost'); on.lost?.(r, why, at); }
  const api = {
    get job() { return R?.job || null; }, get step() { return step() || null; }, get notes() { return R?.n; }, get left() { return R?.left ?? null; }, get run() { return R; },
    /** Starts a job, or goes on with a saved one: at = { i, data, left }. False when there is nothing to do right now. */
    async start(job, at = null) {
      if (R) api.quit(); const t = (api.asked = {}); let data = at ? copy(at.data) : null; J.data = data || {}; if (!data && job.plan) { try { data = await within(job.plan(J), 20, job.id); if (data === LATE) data = null; } catch (e) { console.warn('job', job.id, e?.message || e); data = null; } if (api.asked !== t) return false; if (!data) return false; }
      J.data = data || {}; J.fresh(); let steps; try { steps = val(job.steps, J); } catch (e) { console.error('job', job.id, e); return false; } R = { job, steps, i: -1, left: at?.left ?? null, n: null, open: false, saved: null, first: at?.i || 0 }; if (at?.stat) Object.assign(J.stat, at.stat); on.start?.(R); if (at?.ride) J.rides?.back(at.ride); enter(Math.min(at?.i || 0, steps.length - 1)); return true;
    },
    quit() { if (!R) return; const r = close('quit'); on.quit?.(r); }, lose, win: () => R && win(), next: () => R && enter(R.i + 1), goto(name) { const i = R ? R.steps.findIndex((s) => s.id === name) : -1; if (i >= 0) enter(i); },
    /** Where to, on the map and in the world. */
    aim() { const s = step(); if (!s) return NONE; const a = s.aim ? s.aim(J, R.n) : KINDS[s.do].aim?.(s, J, R.n); return a || NONE; },
    offer() { const s = step(); if (!s || J.scene.on) return null; return KINDS[s.do].offer?.(s, J, R.n) || s.offer?.(J, R.n) || null; },
    goal() { const s = step(); if (!s) return ''; return R.n.hint || val(s.goal, J) || val(KINDS[s.do].goal, s) || ''; },
    update(dt) {
      if (!R) return; const s = step(), n = R.n; if (J.scene.on || n.busy) { KINDS[s.do].still?.(s, J, n, dt); return; } J.stat.t += dt; n.t += dt;
      for (let k = 0; k < 12 && R; k++) {
        const s = step(), n = R.n, d = k ? 0 : dt; for (const f of s.rules || []) { const why = f(J, d, n); if (why) return lose(why); if (R?.n !== n) return; }
        if (R.left != null && !s.free) { R.left -= d; if (R.left <= 0) return lose(val(s.late, J) || 'You ran out of time.'); }
        const r = KINDS[s.do].run ? KINDS[s.do].run(s, J, n, d) : true; if (R?.n !== n) return; if (typeof r === 'string') return lose(r); if (!r) return; s.done?.(J, n); if (R?.n !== n) return; enter(R.i + 1); if (J.scene.on) return;
      }
    },
  };
  return api;
}
const NONE = [];
