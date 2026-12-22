import { defineConfig } from 'vite';
// relative base so the same build works at /<repo>/ on GitHub Pages or anywhere else
// the dev server stands in for the bus relay
const px = process.env.HTTPS_PROXY || process.env.https_proxy;
const agent = px ? new (await import('node:https')).Agent({ proxyEnv: process.env }) : undefined;
export default defineConfig({
  base: './',
  server: { proxy: { '/busfeed': { target: 'https://gtfsrt.prod.obanyc.com', changeOrigin: true, rewrite: (p) => p.replace('/busfeed', ''), agent } } },
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, rollupOptions: { input: { main: 'index.html' } } },
  worker: { format: 'es' },
});
