// Coming back to the same corner after the page had to load again: another graphics setting, a newer version, a plain reload, or graphics that were lost.
const AT = 'walk-at', LOST = 'lost', AGAIN = 60000;
const box = () => { try { return globalThis.sessionStorage; } catch { return null; } };

/** where() gives { at: [x, y, heading, 1 if not on the street], light, sky } while somebody walks, otherwise null. */
export function createStay({ where, store = box(), now = Date.now }) {
  let kept = null, closed = false; try { kept = JSON.parse(store.getItem(AT)); store.removeItem(AT); } catch { /* no storage */ }
  if (!Array.isArray(kept?.at) || !kept.at.every(Number.isFinite)) kept = null; const born = now();
  const put = (o) => { try { if (o) store.setItem(AT, JSON.stringify(o)); else store.removeItem(AT); } catch { /* no storage: the map it is */ } };
  return {
    kept,
    /** For a reload the app starts itself. on = false: rather start on the map. */
    keep(on = true) { closed = true; put(on ? where() : null); },
    /** The visitor reloads or goes to another page. Whoever reloads again right after coming back wants out: that leads to the map. */
    leave() { if (!closed) put(kept && now() - born < 20000 ? null : where()); },
    /** The page was only put aside and is shown again. */
    returned() { if (!closed) put(null); },
  };
}

/** The browser can take the graphics away at any time: a phone short of memory, another app, a driver that starts over. MapLibre then rebuilds its own layers but
 *  not our city, and it does the same when iOS has ended the workers of a page in the background (ours are gone too). So the page loads again, at the same corner. */
export function watchGraphics(map, { keep, reload, ask, store = box(), doc = document, now = Date.now, wait = 4000 }) {
  let lost = false, back = false, done = false, timer = 0;
  function again() {
    if (done || !lost || doc.hidden) return; done = true; let n = 3; // without a memory there is no telling a circle
    try { const [t, k] = JSON.parse(store.getItem(LOST) || '[0,0]'); n = now() - t < AGAIN ? k + 1 : 1; store.setItem(LOST, JSON.stringify([now(), n])); } catch { /* ask */ }
    if (n > 2) return ask(); keep(n === 1); reload(); // the second time within a minute walking was probably too much: start on the map
  }
  const look = () => { clearTimeout(timer); if (!lost || doc.hidden) return; if (back) again(); else timer = setTimeout(again, wait); }; // some browsers never give them back
  map.on('webglcontextlost', () => { lost = true; back = false; look(); }); map.on('webglcontextrestored', () => { back = true; look(); }); doc.addEventListener('visibilitychange', look);
  return { get lost() { return lost; } };
}
