// A tab can stay open for days while the site is published again, and its older files are then gone from the server.
// So an open tab looks now and then whether there is a newer version: on coming back to it, it reloads by itself; in use, it offers to.
const own = () => document.querySelector('script[type=module][src*="assets/"]')?.src.split('/').pop();
export function watchVersion(base, offer) {
  const mine = own(); if (!mine) return; let newer = null, last = Date.now();
  const reload = (v) => { try { if (sessionStorage.getItem('reloaded') === v) return false; sessionStorage.setItem('reloaded', v); } catch { return false; } location.reload(); return true; }; // once per version, never in circles
  async function look() { last = Date.now(); try { const r = await fetch(base, { cache: 'no-store' }); if (!r.ok) return; const v = /assets\/(main-[\w-]+\.js)/.exec(await r.text())?.[1]; if (v && v !== mine) newer = v; } catch { /* offline: next time */ } return newer; }
  let asked = 0, told = null; const missing = () => { if (Date.now() - asked < 30000) return; asked = Date.now(); look().then((v) => { if (v && !reload(v) && told !== v) { told = v; offer(() => location.reload()); } }); }; // a file of this version is gone; looked for at most twice a minute
  addEventListener('vite:preloadError', missing); addEventListener('newversion', missing);
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; const away = Date.now() - last; if (newer || (away > 60000 && (await look()))) reload(newer) || offer(() => location.reload()); });
  setInterval(async () => { if (!document.hidden && !newer && (await look())) offer(() => location.reload()); }, 240000);
}
