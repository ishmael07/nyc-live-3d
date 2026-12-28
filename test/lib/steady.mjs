// A clock that only the test moves, so that a slow or a busy machine shows the same city as a fast one. Whatever draws its first numbers from the hour (the traffic does) draws the same ones, others with another LOTS;
// work that is cut into pieces of so many milliseconds is cut at the same places, because every look at the clock takes a hundredth of one; and the map is unpacked on this thread, not on four others that finish in any order.
// Import it before anything of the page. What a test wants to know about the machine itself it asks with real().
const lots = process.env.LOTS || '1', start = 1.8e12 + (lots === 'any' ? Math.floor(Math.random() * 1e6) : (Number(lots) - 1) * 104729); let last = 1000;
/** Milliseconds by the clock on the wall. */
export const real = performance.now.bind(performance);
export const clock = { ms: start, start };
Date.now = () => Math.floor(clock.ms); performance.now = () => (last = Math.max(last + 0.01, clock.ms - start + 1000));
delete globalThis.DecompressionStream; // the page then falls back to its own way of unpacking, which answers at once
