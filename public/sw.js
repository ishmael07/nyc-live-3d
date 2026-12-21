// Offline shell: app files network-first, baked city data cache-first (skipping range requests, which the browser caches itself).
const V = 'nyc-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range') || u.pathname.endsWith('.pmtiles')) return;
  e.respondWith((async () => {
    const c = await caches.open(V);
    try { const n = await fetch(r); if (n.status === 200) c.put(r, n.clone()); return n; }
    catch (err) { const h = await c.match(r, { ignoreSearch: true }); if (h) return h; throw err; }
  })());
});
