// Keeps the app on the device. Files whose address changes with their contents (assets/, ?v=) come straight from here; the page
// itself is always asked for fresh, so a new version shows at once; pieces of the big map files are kept by the page (src/city/source.js).
const V = 'nyc-v2', FIXED = /\/assets\/|\/fonts\/|\/draco\//;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^nyc-/.test(x) && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
async function tidy(c) { const k = await c.keys(); if (k.length > 700) await Promise.all(k.slice(0, k.length - 500).map((x) => c.delete(x))); }
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range') || u.pathname.endsWith('.pmtiles') || r.cache === 'no-store') return;
  const page = r.mode === 'navigate', fixed = FIXED.test(u.pathname) || u.searchParams.has('v');
  e.respondWith((async () => {
    const c = await caches.open(V), key = page ? u.origin + u.pathname : r;
    if (fixed) { const h = await c.match(r); if (h) return h; }
    try { const n = await (page ? fetch(u.href, { cache: 'no-cache' }) : fetch(r)); if (n.status === 200) e.waitUntil(c.put(key, n.clone()).then(() => (page ? tidy(c) : 0)).catch(() => {})); return n; }
    catch (err) { const h = await c.match(key, { ignoreSearch: true }); if (h) return h; throw err; }
  })());
});
