// Nobody waits for ever. A way finder that never answers, a line that nobody ends, a car door that nobody opens: after so many seconds of the city's own time (which stands still while the tab is in the back) the one who waits is told LATE and goes on without.
export const LATE = Symbol('late');
const open = new Set();
/** promise → what it says, or LATE. hold(): true while waiting is right, because a card or a scene is on the screen. An error counts as itself. */
export function within(promise, seconds, name = '', hold = null) { return new Promise((ok, no) => { const w = { left: seconds, hold, end: null, name }; w.end = () => { open.delete(w); console.warn('No answer in time:', name); ok(LATE); }; open.add(w); Promise.resolve(promise).then((v) => { open.delete(w); ok(v); }, (e) => { open.delete(w); no(e); }); }); }
/** Lets the city's time pass for all who wait. */
export function tick(dt) { if (open.size) for (const w of open) if (!w.hold?.() && (w.left -= dt) <= 0) w.end(); }
export const waiting = () => open.size;
