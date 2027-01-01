// The picture follows the graphics card: it looks at how long the last pictures took and draws finer or coarser, so that they come evenly. Plain numbers in, plain numbers out, so that tests can play a slow card, a slow page and a restless one.
//   A rung says how much is drawn: [lines, cut]. lines: share of the lines of the canvas that are really drawn (gfx/upscale.js makes the rest). cut: how many of the costly extras rest, see CUTS. Going down a rung saves about a tenth.
//   Down within half a second, by as many rungs as it takes; up one rung at a time, and only when the next one should fit. A rung that proved too much is not tried again for a while, each time for longer.
//   A slow page is not a slow card: when the main thread takes the time, fewer points would not help, and nothing is taken away.
//   Where neither helps, because the page itself is slow or the lowest rung is still too much, there is less to draw: ease 0..3, walk/ease.js. Up after two seconds, down again only after a long calm, and each time that proves wrong it waits twice as long.
//   When even the lowest rung misses every other turn of the screen, or the page itself does, pictures come at every second (third, fourth) turn: an even 30 looks calmer than 60 and 30 in turns. Never slower than 30.
const { max, min, floor, ceil, abs } = Math;
/** What rests from which cut on: the nearest shadow map is drawn at every second picture | light that bounces | mirror images of what stands in the picture | shafts of sunlight | the city drawn once more for one flat mirror (gfx/planar.js): the first to go, because it costs the page as much as the card | the dark line where things touch | light in the air under lamps. Each extra of its own has a name here; gfx/view.js lets it come and go softly. */
export const CUTS = { shadow: 1, bounce: 2, mirror: 3, shafts: 4, planar: 1, near: 3, lamps: 4 };
export const RUNGS = {
  ultra: [[1, 0], [0.92, 0], [0.85, 0], [0.78, 0], [0.72, 0], [0.66, 0], [0.62, 1], [0.58, 2], [0.54, 3], [0.5, 4]],
  high: [[0.8, 0], [0.72, 0], [0.65, 0], [0.6, 0], [0.57, 1], [0.54, 1], [0.54, 2], [0.5, 2], [0.5, 3], [0.46, 3], [0.46, 4], [0.42, 4], [0.38, 4]],
  low: [[0.8, 0], [0.73, 0], [0.67, 0], [0.62, 0], [0.58, 1], [0.54, 1], [0.5, 1], [0.46, 1], [0.44, 4], [0.4, 4]],
};
const FIXED = 0.3 /* of the work at 0.65 of the lines does not know how many there are: shadows, the finished picture */, WORTH = [0, 0.05, 0.11, 0.2, 0.24]; // what the extras cost there, all up to this cut
/** Work of a rung against the one at 0.65 of the lines with all extras. */
export const work = ([k, cut]) => { const a = (k / 0.65) ** 2; return FIXED + (1 - FIXED) * a - WORTH[cut] * (0.4 + 0.6 * a); };
const quart = (L, q, tmp) => { tmp.length = 0; for (const v of L) tmp.push(v); tmp.sort((a, b) => a - b); return tmp[min(tmp.length - 1, floor(tmp.length * q))] || 0; };
const RATES = [240, 165, 144, 120, 100, 90, 75, 72, 60, 50];
/** ms between two turns of the screen, from the shortest steps seen. A screen that turns slower than 50 times a second is taken for a slow computer. */
export const turnOf = (d) => { if (!(d > 0) || d > 22) return 1000 / 60; let b = 60; for (const r of RATES) if (abs(1000 / r - d) < abs(1000 / b - d)) b = r; return 1000 / b; };
/** rungs, start: which one first; top: the finest it may take (a card not known to be strong stays at the picture the setting was made for). told(what): 'slow' once, when an even 30 is out of reach at the lowest rung. */
export function createGovernor({ rungs = RUNGS.high, start = 2, top = 0, ease = 0, told = () => {} } = {}) {
  const low = rungs.length - 1, W = rungs.map(work), tmp = [], D = [], G = [], C = []; let at = max(top, min(low, start)), gear = 1, last = 0, turn = 1000 / 60, best = [], quiet = 0, age = 0, bad = 0, calm = 0, slow = 0, said = false, seen = 0, gone = 0, lastUp = -1e9, now = 0, held = 0, long = 0, page = 0 /* ms of the main thread for the picture before */, L = [0, 0, 0] /* pictures too late: because of the card, because of the page; and those that missed one turn of a quick screen */, itch = 0, mixed = 0, cap = false /* a screen or a battery that gives 30 pictures a second whatever one does */, was30 = -1, blind = 0 /* windows in which the card said it had time and the pictures were late all the same */, look = null /* the trial below */, lookAt = 0, lookWait = 60000, hard = 0, easy = 0, eased = -1e9, freed = -1e9, relax = 20000 /* ms of calm before more comes back */, waits = false /* in this browser the page stands still until the card is done: its time says nothing */;
  const block = rungs.map(() => ({ until: 0, wait: 8000 })), stop = { until: 0, wait: 8000 }; let gpu = 0, cpu = 0, step = 0, why = '';
  const clear = () => { D.length = G.length = C.length = 0; L[0] = L[1] = L[2] = 0; seen = 0; };
  const go = (k, w) => { k = max(top, min(low, k)); if (k === at) return false; at = k; why = w; age = 0; clear(); return true; };
  const shift = (g, w) => { gear = g; why = w; age = 0; clear(); };
  const api = {
    get rung() { return at; }, /** How much less there is to draw: 0 (nothing) to 3. */ get ease() { return ease; }, get lines() { return rungs[at][0]; }, get rungs() { return rungs; }, get cut() { return rungs[at][1]; }, get gear() { return gear; }, get turn() { return turn; }, /** what it saw last, ms: { gpu, cpu, step } */ get seen() { return { gpu, cpu, step }; }, get why() { return why; }, get rate() { return step ? 1000 / step : 0; },
    set top(v) { top = v; if (at < top) go(top, 'top'); }, get top() { return top; }, /** Until when nothing is judged: while a street loads, behind a veil. */ hold(ms = 600) { held = max(held, now + ms); clear(); }, set(k) { go(k, 'set'); },
    /** Every turn of the screen, t in ms. → 1: draw now, 0: this turn rests, -1: it rests and the next one draws */
    tick(t) {
      const d = t - last; last = now = t; if (d > 0 && d < 100) { best.push(d); if (best.length >= 90) { const q = turnOf(quart(best, 0.1, tmp)); /* never from one odd reading */ if (cap && q < 1000 / 45) { cap = false; was30 = -1; } if (!cap) turn = q; best.length = 0; } }
      const whole = d + gone; if (gear > 1 && whole < (gear - 0.5) * turn) { gone = whole; return whole > (gear - 1.5) * turn ? -1 : 0; } gone = 0; // by the clock and not by counting: a page that is late has let a turn pass already
      if (whole > 250 || !(whole > 0)) { if (whole > 2000 || ++long < 5) { clear(); if (whole > 2000) { long = 0; held = max(held, t + 500); } return 1; } } else long = 0; // one long pause is a pause or another tab, five in a row are a very slow device
      D.push(whole); seen += whole; age += whole; if (t < held) { clear(); return 1; }
      { const slot = gear * turn, aim = gear > 1 ? slot : max(turn, 1000 / 61); if (whole > aim * 1.35 && whole > slot * 1.35) L[page > 0.62 * whole || page > 0.9 * aim ? 1 : 0]++; if (gear < 2 && whole > slot * 1.35) L[2]++; } page = 0; if (seen >= 420 && D.length >= 8 || seen > 900) judge(t); return 1;
    },
    /** After a picture: how long the main thread worked on it, ms. */ did(ms) { if (ms >= 0 && now >= held) { C.push(ms); page = ms; } }, /** The card is done with a picture: ms. Where the browser does not tell, never called. */ took(ms) { if (ms > 0 && now >= held) G.push(ms); },
  };
  function judge(t) {
    const goal = max(turn, 1000 / 61) /* what is hoped for */, slot = gear * turn, aim = gear > 1 ? slot : goal, N = D.length, knows = G.length >= 4 && blind < 4; step = quart(D, 0.5, tmp); gpu = knows ? quart(G, 0.75, tmp) : 0; cpu = C.length && !waits ? quart(C, 0.75, tmp) : 0; const flat = !cap && gear === 1 && quart(D, 0.1, tmp) > 30 && quart(D, 0.9, tmp) < 36.5; let mean = 0; for (const v of D) mean += v; mean /= N;
    const card = (waits ? L[0] + L[1] : L[0]) / N, own = waits ? 0 : L[1] / N, late = card + own, miss = L[2] / N, span = seen, free = !knows || gpu < 0.78 * aim; clear();
    // --- less to draw: while the page is late, or while it only keeps up at every second turn, or when the lowest rung is still too much for the card
    { const heavy = late > 0.25 && (own >= card || at === low), half = gear > 1 && !cap && (why === 'page' || at === low); hard = heavy ? hard + span : half ? hard + span * 0.4 : max(0, hard - span); if (hard > 2200 && ease < 3 && t - eased > 2500) { ease++; hard = easy = 0; eased = t; if (t - freed < 20000) relax = min(300000, relax * 2); }
      easy = gear === 1 && late < 0.05 && cpu < 0.6 * aim && (!knows || gpu < 0.8 * aim) ? easy + span : max(0, easy - span * 2); if (ease && easy > relax) { ease--; easy = hard = 0; freed = t; } }
    if (look) { const p = look; look = null; if (cpu < p.cpu * 0.82) { waits = true; at = max(at, p.at + 2); clear(); return; } go(p.at, 'page'); return; }
    // --- 30 even ones, and it made no difference that less than half was drawn: the screen gives no more, as phones do whose battery is low
    if (flat && cpu < 14 && (knows ? gpu < 16 : was30 >= 0 && W[at] < 0.55 * W[was30])) { cap = true; turn = 1000 / 30; if (!knows) { for (const b of block) b.until = 0; at = was30; } itch = bad = 0; return; }
    if (flat && !knows) { if (was30 < 0) was30 = at; } else was30 = -1;
    if (late > 0.3 && knows && gpu < 0.6 * aim && cpu < 0.6 * aim) { if (++blind >= 4) { itch = 0; return; } } else if (blind < 4) blind = 0;
    // --- late because of the page, and nobody says what the card does: is it perhaps the page that waits for the card? One look at a lighter picture tells
    if (own > 0.3 && own > card && !knows && t > lookAt && at + 1 < low) { lookAt = t + lookWait; lookWait *= 3; look = { at, cpu }; go(at + 4, 'look'); return; }
    // --- a quick screen: 60 (72) even ones are as good as it needs to be, 120 and 60 in turns are not
    if (gear === 1 && turn < 14 && miss > 0.08 && 2 * turn < 17.5) { if ((mixed += span) > 800) { mixed = 0; let g = 2; while ((g + 1) * turn < 17.5 && g * turn < 1.1 * max(cpu, gpu, knows ? 0 : mean)) g++; if (t - lastUp < 6000) { if (!knows) stop.wait = max(stop.wait, 60000); stop.until = t + stop.wait; stop.wait = min(300000, stop.wait * 3); } calm = 0; return shift(g, 'even'); } } else mixed = 0;
    // --- too much for the card: at once when every fifth picture is late, after some seconds when now and then one is
    if (card > 0.2 && card >= own && !(knows && gpu < 0.7 * aim)) itch += 1e6; else if (card > 0 && !(knows && gpu < 0.85 * aim)) itch += span * (knows ? 2 : 1); else itch = max(0, itch - span * 0.5);
    if (itch > 3500) {
      const now1 = itch > 9e5; itch = 0; calm = 0; if (t - lastUp < 12000) { const b = block[at]; if (!knows) { quiet = -1e9; b.wait = max(b.wait, 40000); } b.until = t + b.wait; b.wait = min(300000, b.wait * 4); for (let i = at - 1; i >= 0; i--) { block[i].until = max(block[i].until, b.until); block[i].wait = max(block[i].wait, b.wait); } }
      if (at < low) { const need = (W[at] * aim * 0.82) / (knows ? gpu : now1 ? max(mean, aim * 1.12) : aim); let k = at + 1; while (k < low && W[k] > need) k++; if (!knows && now1) for (let i = k - 1; i >= 0; i--) block[i].until = max(block[i].until, t + 20000); /* it can only try: not again at once */ bad = 0; go(k, 'card'); return; } if (!now1) bad = 4000;
    }
    if (late > (own > card ? 0.35 : 0.2)) { bad += span; calm = 0; } else { if (bad < 4000) bad = max(0, bad - span * 2); if (late < 0.04) calm += span; else calm = 0; if (!late) slow = 0; }
    // --- nothing left to take away, or the page itself is slow: evenly, at a slower beat
    if (bad > 1800) {
      bad = 0; const most = floor(34.5 / turn), g = min(most, max(gear + 1, ceil((1.08 * max(cpu, gpu, knows ? 0 : mean * 0.8)) / turn))); if (g > gear) { if (t - lastUp < 6000) { if (!knows) stop.wait = max(stop.wait, 60000); stop.until = t + stop.wait; stop.wait = min(300000, stop.wait * 3); } return shift(g, own > card ? 'page' : 'even'); }
      if (++slow > 1 && at === low && card > own && !said) { said = true; told('slow'); } return;
    }
    // --- room again: first the beat, then the picture
    if (gear > 1 && calm > 4000 && t > stop.until) { const s = (gear - 1) * turn, quick = s < 16; if (cpu < (quick ? 0.5 : 0.62) * s && (!knows || (gpu * (quick ? 1 : W[low])) / (quick ? 1 : W[at]) < (quick ? 0.6 : 0.72) * s)) { if (knows) while (at < low && gpu * W[at] > 0) { if (gpu < 0.75 * s) break; gpu *= W[at + 1] / W[at]; at++; } lastUp = t; return shift(gear - 1, 'room'); } }
    if (at > top) {
      const young = t < quiet + 25000, wait = knows ? (young ? 400 : 1500) : young ? 1200 : 6000; if (!free || age < wait || calm < min(wait, 1600) || t < block[at - 1].until || (knows && (gpu * W[at - 1]) / W[at] > 0.72 * aim)) return;
      let k = at - 1; if (knows && young) while (k > top && t > block[k - 1].until && (gpu * W[k - 1]) / W[at] < 0.6 * aim) k--; const keep = calm; go(k, 'room'); lastUp = t; calm = keep;
    }
  }
  quiet = 0; api.begin = (t) => { quiet = t; }; return api;
}
