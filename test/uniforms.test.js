// A phone promises 224 uniform vectors and 16 pictures to a fragment program, and no more: one over, and the street is black there while every desk machine shows it. This counts what the ground really asks for, put together the way three.js does it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
await import('./lib/hook.mjs'); globalThis.Worker ??= class { postMessage() {} terminate() {} addEventListener() {} };
const { createStreets } = await import('../src/walk/streets.js'), { hill } = await import('../src/walk/hills.js'), { hills } = await import('../src/height.js');

/** What the compiler still sees after #if, #ifdef and the rest. */
export function seen(src, given = {}) {
  const def = new Map(Object.entries(given).map(([k, v]) => [k, String(v)])), open = [], out = []; const live = () => open.every((o) => o.on);
  const value = (e) => { let t = e.replace(/defined\s*\(?\s*(\w+)\s*\)?/g, (_, n) => (def.has(n) ? '1' : '0')); for (let k = 0; k < 8; k++) t = t.replace(/[A-Za-z_]\w*/g, (n) => (def.has(n) ? `(${def.get(n) || 1})` : '0')); return !!Function(`return (${t})`)(); };
  for (const line of src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '').split('\n')) {
    const m = /^\s*#\s*(define|undef|ifdef|ifndef|if|elif|else|endif)\b\s*(.*)$/.exec(line); if (!m) { if (live()) out.push(line); continue; } const [, what, rest] = m, name = /^\w+/.exec(rest)?.[0];
    if (what === 'ifdef' || what === 'ifndef' || what === 'if') { const up = live(), on = up && (what === 'if' ? value(rest) : def.has(name) === (what === 'ifdef')); open.push({ on, done: on, up }); continue; }
    const o = open.at(-1); if (what === 'elif') { o.on = o.up && !o.done && value(rest); o.done ||= o.on; continue; } if (what === 'else') { o.on = o.up && !o.done; o.done = true; continue; } if (what === 'endif') { open.pop(); continue; }
    if (!live()) continue; if (what === 'undef') def.delete(name); else { def.set(name, /^\w+\(/.test(rest) ? '1' : rest.slice(name.length).trim()); out.push(line); } // a macro is used where it is written out: its text counts
  }
  assert.equal(open.length, 0); return out.join('\n');
}
/** Uniform vectors (every number, vec2, vec3 and vec4 one, a matrix as many as it has columns) and pictures of a program; only what is read somewhere counts. */
export function count(text) {
  let vectors = 0, pictures = 0; const list = {}, body = text.replace(/uniform\s[^;]+;/g, ' ');
  for (const m of text.matchAll(/uniform\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+([^;]+);/g)) for (const one of m[2].split(',')) { const q = /^\s*(\w+)\s*(?:\[\s*([^\]]+)\])?/.exec(one); if (!q || !new RegExp(`\\b${q[1]}\\b`).test(body)) continue; const n = q[2] ? +q[2] || +new RegExp(`(?:#define\\s+${q[2]}\\s+|const\\s+int\\s+${q[2]}\\s*=\\s*)(\\d+)`).exec(text)?.[1] : 1; assert.ok(n > 0, `${q[1]}: how many?`);
    const fields = new RegExp(`struct\\s+${m[1]}\\s*\\{([^}]*)\\}`).exec(text), each = /sampler/.test(m[1]) ? 0 : /^mat(\d)/.exec(m[1]) ? +m[1][3] : fields ? fields[1].split(';').filter((s) => s.trim()).length : 1; if (/sampler/.test(m[1])) { if (!(q[1] in list)) pictures += n; list[q[1]] = -n; } else { if (!(q[1] in list)) vectors += n * each; list[q[1]] = n * each; } }
  return { vectors, pictures, list };
}
const LIGHTS = { NUM_DIR_LIGHTS: 1, NUM_HEMI_LIGHTS: 1, NUM_SPOT_LIGHTS: 0, NUM_POINT_LIGHTS: 0, NUM_RECT_AREA_LIGHTS: 0, NUM_SPOT_LIGHT_MAPS: 0, NUM_SPOT_LIGHT_COORDS: 0, NUM_DIR_LIGHT_SHADOWS: 0, NUM_SPOT_LIGHT_SHADOWS: 0, NUM_POINT_LIGHT_SHADOWS: 0, NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS: 0, NUM_LIGHT_PROBES: 0, NUM_LIGHT_PROBE_GRIDS: 0, NUM_SUN_LIGHTS: 0, NUM_SUN_LIGHT_SHADOWS: 0, NUM_CLIPPING_PLANES: 0, UNION_CLIPPING_PLANES: 0 };
/** The whole fragment program of a standard material as the walk mode draws it: its own changes, the light, the hills. */
export function program(m, more = {}) {
  const S = THREE.ShaderLib.standard, s = { vertexShader: S.vertexShader, fragmentShader: S.fragmentShader, uniforms: { ...S.uniforms } }; m.onBeforeCompile(s, null); let f = s.fragmentShader; for (let k = 0; k < 6; k++) f = f.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, n) => { assert.ok(THREE.ShaderChunk[n] !== undefined, n); return THREE.ShaderChunk[n]; });
  for (const [k, v] of Object.entries(LIGHTS)) f = f.replaceAll(new RegExp(`\\b${k}\\b`, 'g'), v);
  return seen('uniform mat4 viewMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;\n' + f, { STANDARD: '', OPAQUE: '', TONE_MAPPING: undefined, ...LIGHTS, ...(m.defines || {}), ...more });
}
test('the counter counts', () => {
  const t = seen('#define N 3\nuniform float a, b[N]; uniform mat4 m;\n#ifdef Q\nuniform vec4 no;\n#elif N > 2\nuniform highp sampler2D p, q;\n#endif\nuniform vec3 idle;\nvoid main(){ x=a+b[0]+m[0].x+texture(p,u).r+texture(q,u).r+no; }'); assert.deepEqual([count(t).vectors, count(t).pictures], [1 + 3 + 4, 2]);
});
for (const low of [true, false]) test(`the ground, ${low ? 'on a phone' : 'on a desk'}`, async () => {
  const S = createStreets({ quality: low ? 'low' : 'high', solids: null, near: null }), m = S.coat(); const was = hills.on; hills.on = true; hill(m); hills.on = was; const c = count(program(m)); if (process.env.SHOW) console.log(low, c.vectors, c.pictures, JSON.stringify(c.list));
  assert.ok(c.vectors > 60, 'the counter has read it all'); assert.ok(c.vectors <= 224 - (low ? 12 : 0), `${c.vectors} uniform vectors: ${JSON.stringify(c.list)}`); assert.ok(c.pictures <= 16, `${c.pictures} pictures: ${Object.keys(c.list).filter((k) => c.list[k] < 0)}`);
});
