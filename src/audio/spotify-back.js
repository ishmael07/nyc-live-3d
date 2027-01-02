// The way back from the login at Spotify. They send the visitor to the address of this page with ?code=...&state=..., either in the small window the game opened, or in the page itself where no window may open.
// Loaded with the page (sound.js), so that the address is clean before anybody else reads it. Small, asks nobody anything, and does nothing at all on any other visit.
export const WAY = 'walk-spotify-way', HALL = 'walk-spotify';
/** The address Spotify sends people back to: this page without anything behind it, letter for letter the one in their dashboard. */
export const homeOf = (loc) => loc.origin + loc.pathname;
/** The storage of this site, null where the browser keeps it shut. */
export const boxOf = (win) => { try { return win?.localStorage || null; } catch { return null; } };
/** What Spotify has put behind the address: { code, error, state, pop }, null on any other visit. pop: this is the small window. */
export function answerIn(search) { const q = new URLSearchParams(search || ''), state = q.get('state') || '', m = /^city-([pr])-/.exec(state); if (!m || !(q.get('code') || q.get('error'))) return null; return { code: q.get('code') || '', error: q.get('error') || '', state, pop: m[1] === 'p' }; }

/** finish(answer): ends the login here (spotify.js). Returns the answer, or null. */
export function comeBack({ win = globalThis.window, store = boxOf(win), finish, Channel = win?.BroadcastChannel, wait = 1500 } = {}) {
  const got = win?.location && answerIn(win.location.search); if (!got) return null;
  let way = null; try { way = JSON.parse(store.getItem(WAY)); } catch { /* nothing kept: then it is not ours */ } const mine = way?.s === got.state;
  try { win.history.replaceState(win.history.state, '', win.location.pathname + (mine && !got.pop && way.back ? way.back : '')); } catch { /* the code is of use only once anyway */ }
  if (!got.pop) { got.done = Promise.resolve(finish(got)).catch(() => 0); return got; }
  // the small window: the game is still running next door and ends the login itself; if it sleeps (a phone puts pages in the back to sleep), it is ended here, and the game finds it done when it wakes
  const doc = win.document, sheet = doc.createElement('div'); sheet.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-content:center;text-align:center;padding:24px;background:#101216;color:#fff;font:500 18px/1.5 system-ui,sans-serif'; sheet.textContent = 'One moment'; doc.documentElement.append(sheet);
  const end = (text) => { sheet.textContent = text || 'You are logged in. Close this window and go back to the city.'; if (!text) try { win.close(); } catch { /* it stays open, and says so */ } };
  got.done = new Promise((ok) => {
    let hall = null, T = 0; const over = (text) => { clearTimeout(T); try { hall?.close(); } catch { /* closed already */ } end(text); ok(); };
    if (Channel) { hall = new Channel(HALL); hall.onmessage = (e) => { if (e.data?.taken === got.state) over(''); }; hall.postMessage({ code: got.code, error: got.error, state: got.state }); }
    T = setTimeout(() => Promise.resolve(finish(got)).then((r) => over(r?.say || ''), () => over('Something went wrong. Close this window and try again.')), Channel ? wait : 0);
  }); return got;
}
