// Fetches and unpacks model files away from the picture.
import { unpack, buffers, measure, hinge } from './format.js';
onmessage = async ({ data: { id, url } }) => {
  try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const u = unpack(await r.arrayBuffer()), m = measure(/\/cars\//.test(url) ? hinge(u) : u); postMessage({ id, m }, buffers(m)); } catch (e) { postMessage({ id, no: String(e?.message || e) }); }
};
