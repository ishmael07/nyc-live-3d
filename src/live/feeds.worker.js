// Fetches what the MTA answers and takes it apart beside the page: the file with all buses alone held a picture up for 60 ms. What comes out goes over in small heaps, each a task of its own, because the page has to unpack them.
import { decodeFeed } from './gtfsrt.js';
export const HEAP = { trips: 30, vehicles: 250, alerts: 60 };
/** What goes to the page for one file, in order: heaps of each kind, and at the end the time of the file. */
export function* heaps(f) { for (const k in HEAP) for (let i = 0; i < f[k].length; i += HEAP[k]) yield { k, list: f[k].slice(i, i + HEAP[k]) }; yield { ts: f.ts, done: true }; }
const answer = async ({ id, url, ms }) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) return postMessage({ id, error: `HTTP ${r.status}`, status: r.status }); for (const h of heaps(decodeFeed(await r.arrayBuffer()))) postMessage({ id, ...h }); } catch (e) { postMessage({ id, error: String(e?.message || e) }); } finally { clearTimeout(t); }
};
if (typeof document === 'undefined' && typeof postMessage === 'function' && typeof self !== 'undefined') self.onmessage = (e) => answer(e.data);
