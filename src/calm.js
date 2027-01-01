// One part that goes wrong must not take the rest with it. An error that is thrown in the middle of a picture leaves that picture unfinished, and the screen black; if it comes again with every second picture, the screen flickers.
const told = new Map();
/** Tells of an error: the first time in full, then only now and then. */
export function tell(what, e) { const k = what + (e?.message || e), n = (told.get(k) || 0) + 1; told.set(k, n); if (n === 1 || n % 1000 === 0) console.error(`${what}${n > 1 ? ` (${n} times)` : ''}:`, e); if (told.size > 200) told.clear(); return n; }
/** part.update(...) and, whatever happens in it, the picture goes on. */
export function calm(what, part, a, b, c) { try { return part.update(a, b, c); } catch (e) { tell(what, e); } }
