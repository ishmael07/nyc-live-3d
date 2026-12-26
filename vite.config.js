import { defineConfig } from 'vite';
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { licences } from './scripts/licences.mjs';
// relative base so the same build works at /<repo>/ on GitHub Pages or anywhere else
// the dev server stands in for the bus relay
const px = process.env.HTTPS_PROXY || process.env.https_proxy;
const agent = px ? new (await import('node:https')).Agent({ proxyEnv: process.env }) : undefined;
// what the data files hold, so the page can keep each one until it really changes
const sum = (h, d) => { for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) f.isDirectory() ? sum(h, `${d}/${f.name}`) : h.update(f.name).update(fs.readFileSync(`${d}/${f.name}`)); return h; };
const id = (h) => h.digest('hex').slice(0, 10), MAP = 'public/data/map/';
// each file of data/, data/map/ and data/walk/ has a version of its own; a folder further down has one for all that is in it
const one = (p) => id(fs.statSync(p).isDirectory() ? sum(createHash('sha1'), p) : createHash('sha1').update(fs.readFileSync(p))), OF = {}; for (const d of ['', 'map/', 'walk/']) for (const f of fs.readdirSync(`public/data/${d}`)) if (!f.endsWith('.pmtiles') && !(d === '' && /^(map|walk)$/.test(f))) OF[d + f] = one(`public/data/${d}${f}`);
OF['audio/voice'] = one('public/audio/voice'); // the spoken lines, all of one version
const DATA = { of: OF, v: id(sum(createHash('sha1'), 'public/data')), map: Object.fromEntries(fs.readdirSync(MAP).filter((f) => f.endsWith('.pmtiles')).map((f) => [f, { v: id(createHash('sha1').update(fs.readFileSync(MAP + f))), size: fs.statSync(MAP + f).size }])) };
// credits and licence texts, published next to the page
const notices = { name: 'licences', generateBundle() { this.emitFile({ type: 'asset', fileName: 'licences.txt', source: licences() }); }, configureServer(s) { s.middlewares.use('/licences.txt', (_, r) => { r.setHeader('content-type', 'text/plain; charset=utf-8'); r.end(licences()); }); } };
export default defineConfig(({ command }) => ({
  define: { __DATA__: command === 'build' ? JSON.stringify(DATA) : '({v:"",map:{}})' },
  base: './', plugins: [notices],
  server: { proxy: { '/busfeed': { target: 'https://gtfsrt.prod.obanyc.com', changeOrigin: true, rewrite: (p) => p.replace('/busfeed', ''), agent } } },
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, rollupOptions: { input: { main: 'index.html' } } },
  worker: { format: 'es' },
}));
