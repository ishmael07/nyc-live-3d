// When the map shows the world of the walk. Plain numbers in, plain words out, so that tests can play somebody who zooms in and out, a weak device and a walk in between.
//   far    the map as it always is
//   load   close for a moment: the streets are fetched and built behind the map; nothing of it is seen
//   try    everything that is in view stands: the walk draws under a picture of the map that stays on top, until all its programs are there
//   in     that picture goes away, from the middle outwards
//   near   the world of the walk
//   out    the map draws again, under a last picture of the walk that fades
export const RULE = { close: 300 /* metres to the middle of the picture: from here on */, away: 390 /* and until there */, wait: 350 /* ms close before anything is fetched */, still: 260 /* ms without a move before the picture changes */, cover: 420 /* ms a picture of the map may stand still */, again: 900, fadeIn: 750, fadeOut: 350, patience: 30000 /* ms: what is not there by then is left alone */, pause: 20000 /* ms, for so long at first; what has come meanwhile stays */, keep: 45000 /* ms what was loaded stays in memory after one has gone away */ };
/** see: { t (ms), dist, moving, may (nothing else is on, and the device can), ready (all there), gone (not there any more), drawn (the picture of the walk is whole), slow (loading holds the map up), tired } -> what to do now, a list of: load, drop, begin, undo, show, end, rest */
export function createState(R = RULE) {
  let at = 'far', since = 0, close = null, calm = null, left = null, next = 0, off = false, n = 0 /* pictures of this try */, fails = 0, began = 0, later = 0, waits = 0; const go = (s, t) => { at = s; since = t; n = 0; };
  return {
    get at() { return at; }, get since() { return since; }, /** Is the world of the walk being drawn? */ get drawn() { return at === 'try' || at === 'in' || at === 'near'; }, get off() { return off; },
    /** How far the change is, 0 to 1. */
    share(t) { return at === 'in' ? Math.min(1, (t - since) / R.fadeIn) : at === 'out' ? Math.min(1, (t - since) / R.fadeOut) : at === 'near' ? 1 : 0; },
    /** The walk begins or ends: it takes over, or gives back a world that is already on the screen. */
    walk(t) { go('far', t); left = null; close = null; later = 0; }, land(t) { go('near', t); left = null; close = t; later = waits = 0; },
    tick({ t, dist, moving = false, may = true, ready = false, drawn = false, slow = false, tired = false, gone = false /* the place one looks at now is not there yet: somebody jumped, or was faster than the streets */ }) {
      const todo = []; if (tired && !off) off = true; const ok = may && !off, here = ok && dist < (at === 'far' ? R.close : R.away); if (moving) calm = null; else calm ??= t; const quiet = calm !== null && t - calm >= R.still; if (!here) close = null; else close ??= t;
      if (gone && here && (at === 'try' || at === 'in' || at === 'near')) { go('load', t); began = t; next = 0; todo.push('undo'); return todo; }
      if (at === 'far') { if (later && !here) { later = 0; left = t; } if (here && quiet && t - close >= R.wait && t >= later) /* not in the middle of a move: the first time the walk itself has to be made */ { go('load', t); began = t; later = 0; left = null; next = 0; todo.push('load'); } else if (left !== null && !later && t - left > R.keep) { left = null; todo.push('rest'); } }
      else if (at === 'load') { if (!here) { go('far', t); left = t; todo.push('drop'); } else if (slow || (t - began > R.patience && (!ready || fails > 3))) { go('far', t); later = t + R.pause * Math.min(8, ++waits); todo.push('drop'); } else if (ready && quiet && t >= next) { go('try', t); todo.push('begin'); } }
      else if (at === 'try') { n++; if (!here || moving || (n > 3 && t - since > R.cover)) { if (drawn && here) { waits = 0; go('in', t); todo.push('show'); } else { next = t + R.again * Math.min(8, ++fails) /* programs are built meanwhile; who needs long for them is asked less and less */; go(here ? 'load' : 'far', t); if (!here) left = t; todo.push('undo'); } } else if (drawn) { fails = waits = 0; go('in', t); todo.push('show'); } }
      else if (at === 'in' || at === 'near') { if (!here) { go('out', t); left = t; todo.push('end'); } else if (at === 'in' && t - since >= R.fadeIn) go('near', t); }
      else if (at === 'out' && t - since >= R.fadeOut) go('far', t);
      return todo;
    },
  };
}
/** Too slow? The map may not get slower by this. map(ms, moving): how long its own pictures take, while it lies still and while it is moved (it is drawn less often when still). took(ms, moving) -> 0: fine, 1: draw coarser, 2: give up. */
export function createEffort({ slow = [42, 24], more = 1.2, many = 24, steps = 4 } = {}) {
  let sum = [0, 0], n = [0, 0], step = 0, was = [0, 0], rare = 1, back = [0, 0]; const reset = () => { sum = [0, 0]; n = [0, 0]; }; return {
    get step() { return step; }, reset, /** The most a picture may take, ms. */ limit: (moving) => (was[+moving] ? Math.max(slow[+moving], was[+moving] * more + 3) : slow[+moving] * 1.2), map(ms, moving = false) { const i = +moving; if (ms < 400) was[i] = was[i] ? was[i] + (ms - was[i]) * 0.06 : ms; },
    /** While the streets load behind the map: how much more rarely than usual they get their turn (1, 2, 4). */ get rare() { return rare; },
    /** The same for the pictures of the map meanwhile -> 0: fine, 1: more rarely from now on, 2: not now. */
    behind(ms, moving = false) { if (ms > 1500) { back = [0, 0]; return 0; } back[0] += Math.min(ms, 400) - this.limit(moving); if (++back[1] < many) return 0; const over = back[0] / many; back = [0, 0]; if (over <= 0) { if (over < -8 && rare > 1) rare /= 2; return 0; } if (rare < 4) { rare *= 2; return 1; } return 2; },
    took(ms, moving = false) { const i = +moving; if (ms > 1500) { reset(); return 0; } sum[i] += Math.min(ms, 400); if (++n[i] < many) return 0; const avg = sum[i] / n[i]; if (avg <= this.limit(moving)) { sum[i] = n[i] = 0; return 0; } reset(); if (step < steps) { step = Math.min(steps, step + (avg > this.limit(moving) * 1.8 ? 2 : 1)); /* far too slow: not one step after the other */ return 1; } return 2; },
  };
}
