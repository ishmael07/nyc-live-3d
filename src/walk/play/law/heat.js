// How much the police want the player: rules only, no map, no picture. Who saw it, who calls it in, what it counts, and how it is forgotten.
// A crime nobody sees is no crime. Whoever sees one needs a moment to call; an officer who sees it needs none.

/** What there is. w: how much it counts; call: chance that one witness calls; cop: it only counts when an officer sees it himself; min: at least so many stars; minor: a ticket settles it; fine: cents; name: how the ticket calls it. */
export const CRIMES = {
  shove: { w: 0.28, call: 0.05, fine: 2500, name: 'disorderly conduct' },
  fight: { w: 0.85, call: 0.4, fine: 7500, name: 'fighting in public' },
  hit: { w: 1.15, call: 0.75, fine: 15000, name: 'hitting a pedestrian' },
  car: { w: 1.1, call: 0.5, fine: 20000, name: 'driving a car that is not yours' },
  crash: { w: 0.45, call: 0.3, fine: 9000, name: 'reckless driving' },
  speed: { w: 1, cop: true, minor: true, fine: 9000, name: 'speeding' },
  red: { w: 1, cop: true, minor: true, fine: 13800, name: 'running a red light' },
  fare: { w: 1, cop: true, minor: true, fine: 10000, name: 'fare evasion' },
  cab: { w: 1, call: 0.6, minor: true, fine: 12500, name: 'skipping out on a cab fare' },
  police: { w: 1.3, min: 2, cop: true, fine: 30000, name: 'laying hands on an officer' },
  ram: { w: 0.8, min: 2, cop: true, fine: 25000, name: 'ramming a police car' },
  flee: { w: 1, min: 2, cop: true, fine: 12000, name: 'running from the police' },
};
/** Heat that each number of stars needs, how long it takes until one is forgotten when nobody sees you (seconds), how wide they search (metres), and how long you must have been wanted before it can go that high: the first minute stays small. */
export const LEVEL = [0, 1, 2, 3.4, 5.2, 7.6], COOL = [0, 13, 21, 30, 40, 50], RING = [0, 55, 85, 125, 170, 220], AFTER = [0, 0, 0, 22, 48, 80], STEP = 7;
const MAX = 9.5;

export function createHeat({ rnd = Math.random, tell = () => {} } = {}) {
  let heat = 0, level = 0, t = 0, unseen = 0, up = -99, began = 0, id = 0; const calls = [], sheet = new Map(), last = { x: 0, y: 0, t: -1e9 }, desc = { car: null, worn: null };
  const set = (n) => { if (n === level) return; const was = level; if (!was && n) began = t; level = n; if (n > was) up = t; if (!n) { heat = 0; sheet.clear(); calls.length = 0; } tell('level', { level, was }); };
  /** The most stars this heat may show right now. */
  const reach = () => { let n = 0; while (n < 5 && heat >= LEVEL[n + 1] && (n < level || t - (level ? began : t) >= AFTER[n + 1])) n++; return level && n > level ? (t - up >= STEP ? level + 1 : level) : Math.max(level, Math.min(n, 2)); };
  function add(kind, at, seen) {
    const c = CRIMES[kind]; heat = Math.min(MAX, Math.max(heat + c.w, c.min ? LEVEL[c.min] + 0.05 : 0)); sheet.set(kind, (sheet.get(kind) || 0) + 1); if (seen || !level) { last.x = at.x; last.y = at.y; last.t = t; unseen = 0; } if (at.car !== undefined && (seen || !level)) desc.car = at.car; if (at.worn !== undefined && (seen || !level)) desc.worn = at.worn;
    if (c.min && level < c.min && !c.minor) set(c.min); else set(Math.max(level, reach())); tell('crime', { kind, seen, x: at.x, y: at.y });
  }
  const api = {
    get level() { return level; }, get heat() { return heat; }, get calls() { return calls; }, last, desc, sheet, get unseen() { return unseen; }, get time() { return t; },
    /** 'calm', 'seen' (they have you in sight) or 'search'. */
    get state() { return !level ? 'calm' : unseen < 1.2 ? 'seen' : 'search'; },
    /** Nothing but small things: a word and a ticket end it. */
    get minor() { if (level !== 1) return false; for (const k of sheet.keys()) if (!CRIMES[k].minor) return false; return true; },
    get radius() { return RING[level]; }, /** 0..1: how much of the present star is forgotten already. */ get cooled() { return level ? Math.min(1, unseen / COOL[level]) : 0; },
    /** What it costs when they have you: the dearest thing in full, half for the rest. */
    get fine() { let top = 0, sum = 0; for (const k of sheet.keys()) { const f = CRIMES[k].fine; sum += f; top = Math.max(top, f); } return Math.round((top + (sum - top) / 2) / 100) * 100; },
    get worst() { let b = null; for (const k of sheet.keys()) if (!b || CRIMES[k].fine > CRIMES[b].fine) b = k; return b; },
    /** Something happened. at: { x, y, car, worn }; people: those who saw it; cop: an officer saw it. Tells what comes of it: 'seen', 'call' or null. */
    crime(kind, at, { people = [], cop = false } = {}) {
      const c = CRIMES[kind]; if (!c) return null; if (cop) { add(kind, at, true); return 'seen'; } if (c.cop) return null;
      const open = calls.filter((q) => q.kind === kind).length; if (calls.length >= 3 || open >= 2) return null; // three are on the phone already: nobody else bothers
      for (const who of people) if (rnd() < c.call) { calls.push({ id: ++id, kind, at: { ...at }, who, left: 5 + rnd() * 4.5, of: 0 }); calls[calls.length - 1].of = calls[calls.length - 1].left; tell('call', calls[calls.length - 1]); return 'call'; } return null;
    },
    /** The caller hangs up: talked out of it, frightened away, or gone. */
    hush(who) { for (let i = calls.length - 1; i >= 0; i--) if (calls[i].who === who) { const c = calls[i]; calls.splice(i, 1); tell('hush', c); } },
    /** w: { seen, x, y, car, worn, under: below the street or indoors }. Would they know you again? Then `seen` is what the eyes say; that is asked by known(). */
    update(dt, w) {
      t += dt; for (let i = calls.length - 1; i >= 0; i--) if ((calls[i].left -= dt) <= 0) { const c = calls[i]; calls.splice(i, 1); tell('called', c); add(c.kind, c.at, false); }
      if (!level) return; if (w.seen) { unseen = 0; last.x = w.x; last.y = w.y; last.t = t; desc.car = w.car; desc.worn = w.worn; const n = reach(); if (n > level) set(n); return; }
      let k = 1; if (Math.hypot(w.x - last.x, w.y - last.y) > RING[level]) k *= 1.6; if (api.changed(w)) k *= 1.5; if (w.under) k *= 1.35; unseen += dt * k; if (unseen >= COOL[level]) { unseen = 1.3; heat = LEVEL[level - 1] + (level > 1 ? 0.1 : 0); set(level - 1); }
    },
    /** Another car or other clothes than those they are looking for. */
    changed: (w) => (desc.car || null) !== (w.car || null) || (desc.worn || null) !== (w.worn || null),
    /** From how far away an officer knows you while he looks for you; by what you drive and wear. */
    known(w, night = 0) { return (api.changed(w) && unseen > 1.2 ? 13 : 46) * (1 - 0.3 * night) * (level >= 3 ? 1.25 : 1); },
    clear() { calls.length = 0; unseen = 0; if (level) set(0); heat = 0; sheet.clear(); },
  };
  return api;
}
