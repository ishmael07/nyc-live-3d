import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { createMaterials } = await import('../src/walk/city/material.js');
const { materials } = await import('../src/walk/levels/look.js');

/** Names a program defines again, in other words, without #undef in between: every compiler refuses the whole program then, and what wears it is missing in the picture. #ifdef is followed as the compiler does; of an #if with an expression every branch counts. */
function twice(src, given = {}) {
  const now = new Map(Object.keys(given).map((k) => [k, String(given[k])])), bad = [], open = []; src = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '');
  for (const line of src.split('\n')) {
    const m = /^\s*#\s*(define|undef|if|ifdef|ifndef|else|elif|endif)\b\s*(\w+)?(.*)$/.exec(line); if (!m) continue; const [, what, name, rest] = m, live = open.every((o) => o.on);
    if (what === 'ifdef' || what === 'ifndef') { open.push({ on: now.has(name) === (what === 'ifdef'), sure: true }); continue; } if (what === 'if') { open.push({ on: true, sure: false }); continue; }
    const o = open.at(-1); if (what === 'else') { if (o.sure) o.on = !o.on; continue; } if (what === 'elif') continue; if (what === 'endif') { open.pop(); continue; }
    if (!live) continue; if (what === 'undef') now.delete(name); else { if (now.has(name) && now.get(name) !== rest.trim() && open.every((q) => q.sure)) bad.push(name); now.set(name, rest.trim()); }
  }
  return bad;
}
test('no program defines a name twice', () => {
  assert.deepEqual(twice('#define a 1\n#undef a\n#define a 2\n'), []); assert.deepEqual(twice('#ifndef x\n#define main() m()\n#endif\n#ifdef x\n#undef main\n#endif\n#define main n\n'), ['main']); assert.deepEqual(twice('#ifdef x\n#define a 1\n#else\n#define a 2\n#endif'), []);
  for (const low of [false, true]) {
    const all = []; const m = createMaterials({ low }), l = materials({ low }); for (const o of [m, l]) for (const v of Object.values(o)) for (const p of [v].flat()) if (p?.fragmentShader) all.push(p);
    assert.ok(all.length > 6); for (const p of all) for (const k of ['fragmentShader', 'vertexShader']) assert.deepEqual(twice(p[k], p.defines), [], `${p.name || 'a program of the houses'}, ${k}${low ? ', low' : ''}`);
  }
});
/** Uniforms a program reads and nobody gives it: they are nought on the card, without a word of complaint. */
function forgotten(m) {
  const out = []; for (const k of ['fragmentShader', 'vertexShader']) { const src = m[k].replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ''); for (const [all, , list] of src.matchAll(/\buniform\s+((?:(?:high|medium|low)p\s+)?\w+)\s+([^;]+);/g)) for (const q of list.split(',')) { const name = /^\s*(\w+)/.exec(q)[1]; if (!m.uniforms[name] && src.replaceAll(all, '').search(new RegExp(`\\b${name}\\b`)) >= 0) out.push(name); } } return [...new Set(out)];
}
test('what a program asks for it is given: the lawns on the walls of the highways have the green of the day', () => {
  assert.deepEqual(forgotten({ fragmentShader: 'uniform vec4 uA, uB[4]; uniform float uC; void main(){ gl_FragColor=uA*uB[1]; }', vertexShader: '', uniforms: { uA: 1 } }), ['uB']);
  for (const low of [false, true]) { const l = materials({ low }); for (const [k, v] of Object.entries(l)) for (const p of [v].flat()) if (p?.fragmentShader) assert.deepEqual(forgotten(p), [], `${p.name || k}${low ? ', low' : ''}`); }
});
test('the land beyond the loaded streets has the green of the day too: no bright strip behind a lawn in March', async () => {
  const { FAR, GLSL_FAR } = await import('../src/walk/far.js'), { SEASON } = await import('../src/walk/ground/season.js'); assert.equal(FAR.uLawn, SEASON.uLawn); assert.match(GLSL_FAR, /lawn=mix\(mix\(uLawn\.rgb/);
});
test('the woods far off go with the day, never in steps', async () => {
  const { woodsOf, winterOf } = await import('../src/walk/far.js'), { crowns } = await import('../src/walk/wear.js'); let last = woodsOf(crowns(364.9)), was = winterOf(...crowns(364.9)), far = 0, jump = 0, day = 0; for (let d = 0.1; d < 365; d += 0.25) { const c = woodsOf(crowns(d)), w = winterOf(...crowns(d)), e = Math.max(...c.map((v, i) => Math.abs(v - last[i]))); if (e > far) { far = e; day = d; } jump = Math.max(jump, Math.abs(w - was)); last = c; was = w; }
  assert.ok(far < 0.004, `${far} within six hours of day ${day}`); assert.ok(jump < 0.03, `${jump}`); const [jun, oct, jan] = [170, 305, 20].map((d) => woodsOf(crowns(d))); assert.ok(jun[1] > jun[0] * 1.2, 'green in June'); assert.ok(oct[0] > oct[1] * 1.15, 'warm in the last days of October'); assert.ok(jan[0] > jan[1] && jan[1] > jan[2] && jan[0] < 0.12, 'brown in January'); assert.ok(winterOf(...crowns(20)) > 0.55 && winterOf(...crowns(196)) < 0.01);
});
