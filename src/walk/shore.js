// The picture of the shores (metres to land, 2048 x 2048) and that of parks and woods, for the water (water.js) and the far land (far.js): fetched and unpacked once for both, beside the page.
// The page itself needed up to a tenth of a second for it in the first seconds of a walk: the card was handed two packed pictures, and what is packed is unpacked in the picture that draws it first.
import * as THREE from 'three';
import { dataUrl as kept } from '../city/source.js';
import { createWork } from './work.js';
import { shorePictures } from './shorebits.js';

/** For a browser that cannot draw in a worker. */
async function here(urls) {
  const bits = async (url) => { const i = await new THREE.ImageLoader().loadAsync(url), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); return { n: i.width, at(k) { c.width = c.height = k; x.drawImage(i, 0, 0, k, k); return x.getImageData(0, 0, k, k).data; } }; }; return shorePictures(await bits(urls.water), await bits(urls.green));
}
const beside = (urls) => new Promise((ok, no) => { const w = createWork(() => new Worker(new URL('./shore.worker.js', import.meta.url), { type: 'module' })); w.onmessage = ({ data }) => { w.terminate(); if (data.error) no(new Error(data.error)); else ok(data); }; w.postMessage(urls); });
let asked = null;
/** base: where data/map lies. → { m: where the pictures lie, n, shore, gn, green, bytes, coarse }; fails when they do not come, and can be asked again. */
export function loadShore(base) {
  return (asked ||= fetch(kept(`${base}water.json`)).then((r) => { if (!r.ok) throw new Error(`water.json: ${r.status}`); return r.json(); }).then(async (m) => {
    const full = (f) => new URL(kept(base + f), document.baseURI).href, urls = { water: full('water.png'), green: full('green.png') }, o = await (typeof OffscreenCanvas === 'undefined' ? here(urls) : beside(urls).catch(() => here(urls)));
    const tex = (d, n, f) => { const t = new THREE.DataTexture(d, n, n, f); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; return { m, n: o.n, shore: tex(o.water, o.n, THREE.RedFormat), gn: o.gn, green: tex(o.green, o.gn, THREE.RGFormat), bytes: o.green, coarse: o.coarse };
  }).catch((e) => { asked = null; throw e; }));
}
