import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { createMaterials } = await import('../src/walk/city/material.js');
const { materials } = await import('../src/walk/levels/look.js');

/** Names a program defines again, in other words, without #undef in between: every compiler refuses the whole program then, and what wears it is missing in the picture. */
function twice(src) {
  const now = new Map(), bad = [], open = []; src = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '');
  for (const line of src.split('\n')) {
    const m = /^\s*#\s*(define|undef|if|ifdef|ifndef|else|elif|endif)\b\s*(\w+)?(.*)$/.exec(line); if (!m) continue; const [, what, name, rest] = m;
    if (/^if/.test(what)) open.push([new Map(now)]); else if (what === 'else' || what === 'elif') { const o = open.at(-1); o.push(new Map(now)); now.clear(); for (const [k, v] of o[0]) now.set(k, v); } else if (what === 'endif') { const o = open.pop(); for (const b of o.slice(1)) for (const [k, v] of b) if (!now.has(k)) now.set(k, v); }
    else if (what === 'undef') now.delete(name); else { if (now.has(name) && now.get(name) !== rest.trim()) bad.push(name); now.set(name, rest.trim()); }
  }
  return bad;
}
test('no program defines a name twice', () => {
  assert.deepEqual(twice('#define a 1\n#undef a\n#define a 2\n'), []); assert.deepEqual(twice('#ifdef x\n#define main() m()\n#endif\n#define main n\n'), ['main']); assert.deepEqual(twice('#ifdef x\n#define a 1\n#else\n#define a 2\n#endif'), []);
  for (const low of [false, true]) {
    const all = []; const m = createMaterials({ low }), l = materials({ low }); for (const o of [m, l]) for (const v of Object.values(o)) for (const p of [v].flat()) if (p?.fragmentShader) all.push(p);
    assert.ok(all.length > 6); for (const p of all) for (const k of ['fragmentShader', 'vertexShader']) assert.deepEqual(twice(p[k]), [], `${p.name || 'a program of the houses'}, ${k}${low ? ', low' : ''}`);
  }
});
