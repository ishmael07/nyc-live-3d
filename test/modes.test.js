// Every shader says how it stands on the hills: one word before the place where its corners go to the eye (src/walk/gfx/modes.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { EXCEPT, MODES, modesIn } from '../src/walk/gfx/modes.js';

test('the reader finds writes and patches, with and without a word', () => {
  const L = (s) => modesIn(s).map((q) => q.mode || '-').join(); assert.equal(L('void main(){ /*hill:drape*/gl_Position=P*v; if(k<0.) gl_Position=vec4(2.,2.,2.,1.); }'), 'drape'); assert.equal(L('gl_Position = P*v;'), '-'); assert.equal(L('gl_Position=k>.5?vec4(2.,2.,2.,1.):P*v;'), '-'); assert.equal(L('gl_Position=vec4(position.xy,0.,1.);'), '-'); assert.equal(L('gl_Position.z=1.; gl_Position=vec4(0.,0.,2.,1.);'), '');
  assert.equal(L('/*hill:legs*/ m.a.onBeforeCompile = (s) => {}; const f = m.onBeforeCompile; n.onBeforeCompile = f; if (m.onBeforeCompile === f) g();'), 'legs,-');
});
test('no shader without a mode', () => {
  const root = new URL('..', import.meta.url).pathname, bad = [], used = {}; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { walk(p); continue; } const name = path.relative(root, p); if (!/\.js$/.test(f) || /^dev/.test(f) || f === 'modes.js') continue; const L = modesIn(fs.readFileSync(p, 'utf8')); if (EXCEPT[name]) { assert.ok(L.length, `${name} needs no exception`); continue; } for (const q of L) if (!MODES[q.mode]) bad.push(`${name}:${q.line} ${q.text}`); else used[q.mode] = (used[q.mode] || 0) + 1; } })(path.join(root, 'src'));
  assert.deepEqual(bad, [], `write /*hill:${Object.keys(MODES).join('|')}*/ before it, see src/walk/gfx/modes.js`); assert.deepEqual(Object.keys(used).sort(), Object.keys(MODES).sort()); assert.ok(Object.values(used).reduce((a, b) => a + b) > 70); for (const f of Object.keys(EXCEPT)) assert.ok(fs.existsSync(path.join(root, f)), f);
});
