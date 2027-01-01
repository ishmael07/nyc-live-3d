// Pieces of shaders are put together on one line: a piece that ends in a // comment swallows whatever follows it, and the program cannot be built.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
const files = (d) => readdirSync(d).flatMap((n) => { const p = `${d}/${n}`; return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : []; });
test('no piece of a shader ends in a comment that would swallow the next one', () => {
  const root = new URL('../src', import.meta.url).pathname, all = files(root).map((f) => [f.slice(root.length + 1), readFileSync(f, 'utf8')]), bad = [], ends = new Set(); let n = 0;
  for (const [f, s] of all) for (const m of s.matchAll(/(\w+) = \/\* glsl \*\/ `((?:\\.|\$\{[^}]*\}|[^`\\])*)`/g)) { n++; const last = m[2].split('\n').at(-1).replace(/\/\*.*?\*\//g, ''); if (/\/\//.test(last)) ends.add(m[1]), bad.push(`${f} ${m[1]}`); }
  assert.ok(n > 60, `${n}`); const hurt = []; for (const [f, s] of all) for (const k of ends) if (new RegExp(`\\$\\{${k}\\}[ \\t]*[^\\s\`]`).test(s)) hurt.push(`${f}: \${${k}} and something after it on the same line`);
  assert.deepEqual(hurt, [], bad.join(', '));
});
