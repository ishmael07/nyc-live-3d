// Fetches and unpacks model files away from the picture.
import { unpack, buffers, measure } from './format.js';
onmessage = async ({ data: { id, url } }) => {
  try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const m = measure(unpack(await r.arrayBuffer())); postMessage({ id, m }, buffers(m)); } catch (e) { postMessage({ id, no: String(e?.message || e) }); }
};
