// Unpacks the pictures of the shores and the parks beside the page: shore.js.
import { shorePictures } from './shorebits.js';
self.onmessage = async ({ data }) => {
  const bits = async (url, n) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(n || b.width, n || b.width), g = c.getContext('2d', { willReadFrequently: true }); return { n: b.width, at(k) { c.width = c.height = k; g.drawImage(b, 0, 0, k, k); return g.getImageData(0, 0, k, k).data; } }; };
  try { const o = shorePictures(await bits(data.water), await bits(data.green)); self.postMessage(o, [o.water.buffer, o.green.buffer, o.coarse.buffer]); } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
