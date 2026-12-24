// The browser's back button, Android's back gesture and the iPhone's edge swipe take one level at a time: the in-game phone closes, then walk mode ends,
// then they do what they always do. Every level entered adds one entry to the history (same address); leaving it with a button takes that entry away again.
const lv = (s) => (Number.isInteger(s?.lv) && s.lv > 0 ? s.lv : 0);
/** close(n): the visitor went back, at most n levels may stay open. open(n): went forward to level n. The app reports with level(n) what is open now. */
export function createBack({ close, open, win = window, patience = 1500 }) {
  const h = win.history, query = win.location.search; let at = lv(h.state), want = 0, going = 0, goal = 0; // at: the entry we stand on, want: what the app has open, going: our own step is on its way
  const tryTo = (f) => { try { f(); } catch { /* an embedded page may not touch its history */ } };
  function sync() {
    if (going) return; tryTo(() => {
      if (lv(h.state) !== at) h.replaceState({ lv: at }, ''); // the panel writes the address while the page starts, and wipes the level with it
      while (at < want) { h.pushState({ lv: at + 1 }, ''); at++; }
      if (at > want) { goal = want; going = setTimeout(() => { going = 0; at = lv(h.state); }, patience); h.go(want - at); }
    });
  }
  win.addEventListener('popstate', (e) => {
    const own = going, was = at; clearTimeout(going); going = 0; at = lv(e.state);
    if (win.location.search !== query) tryTo(() => h.replaceState(e.state, '', win.location.pathname + query + win.location.hash)); // an older entry: keep the settings this page was loaded with
    if (own && at === goal) return sync(); if (at < was) { want = Math.min(want, at); close(at); } else if (at > was) open(at);
  });
  return { level(n) { if (n !== want) { want = n; sync(); } }, sync, get at() { return at; } };
}
