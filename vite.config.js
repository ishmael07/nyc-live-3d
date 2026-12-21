import { defineConfig } from 'vite';
// relative base so the same build works at /<repo>/ on GitHub Pages or anywhere else
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, rollupOptions: { input: { main: 'index.html' } } },
  worker: { format: 'es' },
});
