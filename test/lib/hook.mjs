// What Vite does for the page: .json as a module, addresses of files as text. And fetch() that reads the map files from public/.
import { registerHooks } from 'node:module';
import { readFileSync, openSync, readSync, statSync, existsSync } from 'node:fs';
registerHooks({ load(url, ctx, next) { const f = url.split('?')[0]; if (f.endsWith('.json')) return { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(f), 'utf8')}` }; if (/\.(woff2|png|css)$/.test(f)) return { format: 'module', shortCircuit: true, source: 'export default ""' }; return next(url, ctx); } });
const root = new URL('../../public/', import.meta.url), fds = new Map();
globalThis.fetch = async (url, o = {}) => {
  const p = new URL(String(url).replace(/^https?:\/\/[^/]+\//, '').split('?')[0], root); if (!existsSync(p)) return new Response('', { status: 404 });
  const size = statSync(p).size, m = /bytes=(\d+)-(\d+)/.exec(o.headers?.range || ''), type = /json$/.test(p.pathname) ? 'application/json' : 'application/octet-stream'; if (!m) return new Response(readFileSync(p), { status: 200, headers: { 'content-type': type } });
  let fd = fds.get(p.href); if (!fd) fds.set(p.href, (fd = openSync(p, 'r'))); const a = +m[1], n = Math.min(size - a, +m[2] - a + 1), b = Buffer.alloc(n); readSync(fd, b, 0, n, a); return new Response(b, { status: 206, headers: { 'content-type': type, 'content-range': `bytes ${a}-${a + n - 1}/${size}` } });
};
