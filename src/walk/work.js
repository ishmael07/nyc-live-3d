// A worker that gets over a bad start: when its script cannot be loaded it is made again, and it then hears everything it has missed.
// So whoever asks it something only waits longer, and no list of open questions has to be cleared by hand.
/** make: () => new Worker(new URL('./x.worker.js', import.meta.url), { type: 'module' }) - written out by the caller, so that Vite finds the file. */
export function createWork(make, { wait = 2000, most = 20000 } = {}) {
  let w = null, kept = [], pause = wait, timer = 0, dead = false; // kept: all messages until the first answer shows that the script runs
  function start() {
    clearTimeout(timer); timer = 0; if (dead || w) return; w = make(); w.onmessage = (e) => { kept = null; api.onmessage?.(e); };
    w.onerror = (e) => { if (!kept) return console.warn('A worker stumbled:', e?.message || e); w.terminate(); w = null; globalThis.dispatchEvent?.(new Event('newversion')); timer = setTimeout(start, pause); pause = Math.min(most, pause * 1.6); }; // the file may be gone because the site has been published again: src/update.js looks
    for (const m of kept) w.postMessage(m);
  }
  const api = { onmessage: null, postMessage(m) { kept?.push(m); w?.postMessage(m); }, terminate() { dead = true; clearTimeout(timer); w?.terminate(); w = null; globalThis.removeEventListener?.('online', back); } }, back = () => { if (timer) start(); };
  globalThis.addEventListener?.('online', back); start(); return api;
}
