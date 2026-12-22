// Cloudflare Worker: passes on the MTA's two public bus feeds with the one header browsers need. Stores nothing.
const FEEDS = { '/vehiclePositions': 25, '/tripUpdates': 40 }; // seconds to reuse a copy, so the MTA sees at most one call per period and region
export default {
  async fetch(req) {
    const path = new URL(req.url).pathname, ttl = FEEDS[path];
    const head = { 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' };
    if (req.method !== 'GET' || !ttl) return new Response('Not found', { status: 404, headers: head });
    const r = await fetch(`https://gtfsrt.prod.obanyc.com${path}`, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': ttl, '400-599': 0 } } });
    return new Response(r.body, { status: r.status, headers: { ...head, 'content-type': 'application/x-protobuf', 'cache-control': `public, max-age=${ttl >> 1}` } });
  },
};
