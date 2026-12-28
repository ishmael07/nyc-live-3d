// The picture that stands for a far tree: which side one sees, and how one side melts into the next. (Colours that travel as one number too.)
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
registerHooks({ load(url, ctx, next) { if (url.startsWith('file:') && url.split('?')[0].endsWith('.json')) return { format: 'module', shortCircuit: true, source: 'export default ' + fs.readFileSync(fileURLToPath(url), 'utf8') }; return next(url, ctx); } });
const { sides, pack } = await import('../src/walk/trees.js');
test('walking round a tree its pictures never jump: each side fades into the next one', () => {
  const share = (a) => { const s = [0, 0, 0, 0], [q, m] = sides(a); s[q] += 1 - m; s[(q + 1) & 3] += m; return s; }; let was = share(0); for (let a = 0; a < 6.2832; a += 0.01) { const now = share(a % 6.283185); for (let k = 0; k < 4; k++) assert.ok(Math.abs(now[k] - was[k]) < 0.05, `${a} ${now} ${was}`); assert.ok(Math.abs(now.reduce((x, y) => x + y) - 1) < 1e-9); was = now; }
  assert.deepEqual(share(0), [1, 0, 0, 0]); assert.deepEqual(share(Math.PI / 2), [0, 1, 0, 0]);
});
test('a colour goes into one number and comes back', () => { const un = (f) => [Math.floor(f / 65536), Math.floor((f % 65536) / 256), f % 256].map((v) => (v / 255) ** 2); for (const c of [[0.6, 0.45, 0.05], [0.06, 0.1, 0.03], [1, 1, 1], [0, 0, 0]]) { const f = pack(c), d = un(Math.fround(f)); c.forEach((v, i) => assert.ok(Math.abs(v - d[i]) < 0.005)); } });
test('seen from above a crown comes bough by bough and not as a grid of dots; on foot as it was', async () => {
  const { readFileSync } = await import('node:fs'), f = readFileSync(new URL('../src/walk/trees.js', import.meta.url), 'utf8'), q = /const BOUGH = \(k\) => `\(uHi\.x>\.5\?clamp\(vno\(position_\*([.\d]+)\+vMx\.x\*31\.\+\$\{k\}\.\)\*1\.3-\.15,0\.,\.999\):ignW\(gl_FragCoord\.xy\+\$\{k\}\.\)\)`;/.exec(f); assert.ok(q);
  const metres = 1 / 0.3 / +q[1]; assert.ok(metres > 1 && metres < 2.5, `boughs of ${metres.toFixed(1)} m: several points of the picture, and several boughs to a crown`); assert.ok(f.includes("GONE.replace('ignW(gl_FragCoord.xy)', BOUGH(0))") && f.includes('float gm=${BOUGH(17)};')); assert.ok(/GONE = '[^']*ignW\(gl_FragCoord\.xy\)/.test(f), 'what is replaced is there');
});
