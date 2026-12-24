import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { parseTones } from '../src/walk/mat/tones.js';
import { PARTS, LAYERS, roomFor, place } from '../src/walk/mat/parts.js';
import { GLSL_MAT } from '../src/walk/mat/glsl.js';

const at = (p) => new URL(`../public/data/walk/${p}`, import.meta.url), raw = JSON.parse(readFileSync(at('tones.json'))), KINDS = ['none', 'brick', 'stone', 'paint', 'paintbrick', 'metal', 'siding', 'glass'];
const lin = (h) => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), lum = (h) => { const c = lin(h); return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; };

test('tones keep their numbers', () => {
  assert.ok(raw.tones.length >= 48 && raw.tones.length <= 64); raw.tones.forEach((t, i) => assert.equal(t.id, i));
  for (const [id, name] of [[1, 'red brick'], [4, 'buff'], [11, 'brownstone'], [13, 'limestone'], [18, 'cast iron'], [27, 'siding'], [32, 'housing'], [41, 'glass'], [47, 'felt']]) assert.match(raw.tones[id].name, new RegExp(name));
});
test('every tone can be drawn: a known kind, a layer that exists, colours of real walls', () => {
  for (const t of raw.tones) {
    assert.ok(KINDS.includes(t.kind), `${t.id} ${t.kind}`); assert.ok(Number.isInteger(t.layer) && t.layer >= 0 && t.layer < LAYERS, `${t.id} layer ${t.layer}`); assert.equal(t.c.length, 3);
    for (const h of [...t.c, t.joint]) assert.match(h, /^#[0-9a-f]{6}$/);
    for (const h of t.c) { const l = lum(h); assert.ok(l >= (t.kind === 'glass' ? 0.002 : 0.01) && l <= 0.75, `${t.id} ${t.name} ${h} ${l.toFixed(3)}`); }
    if (t.kind === 'brick') assert.ok([0, 1, 2].includes(t.bond) && t.layer < 3, `${t.id} brick on a brick layer`);
    if (t.kind === 'stone') assert.ok(t.block[0] >= 0 && t.jw >= 0 && t.jw < 0.03 && (t.jw === 0 || t.block[1] > 0.1), `${t.id} blocks`);
  }
});
test('the shares of each type of house add up', () => { for (const [k, m] of Object.entries(raw.mix)) { assert.equal(m.reduce((s, [, n]) => s + n, 0), 100, k); for (const [id] of m) assert.ok(raw.tones[id], `${k} ${id}`); assert.ok(raw.types.includes(k), k); } });
test('the reader takes the table as it is', () => { const T = parseTones(raw); assert.equal(T.tones.length, raw.tones.length); });

test('two files become one array', () => {
  assert.deepEqual([...PARTS[0], ...PARTS[1]].sort((a, b) => a - b), Array.from({ length: LAYERS }, (_, i) => i));
  // stand-ins for unpacked files: every byte of a layer carries the number of the layer
  const file = (part, format = 7) => { const ids = PARTS[part]; return { format, type: 1, layers: ids.length, mipmaps: [64, 16].map((n, l) => ({ width: 8 >> l, height: 8 >> l, data: Uint8Array.from({ length: n * ids.length }, (_, i) => ids[(i / n) | 0] + 1) })) }; };
  const a = file(0), room = roomFor(a); assert.equal(room.mipmaps[0].data.length, 64 * LAYERS); assert.ok(place(room, a, 0)); assert.ok(place(room, file(1), 1));
  for (const [i, n] of [64, 16].entries()) for (let l = 0; l < LAYERS; l++) assert.ok(room.mipmaps[i].data.subarray(l * n, (l + 1) * n).every((v) => v === l + 1), `layer ${l}`);
  assert.equal(place(room, file(1, 8), 1), false, 'another format is refused'); assert.equal(place(room, file(0), 1), false, 'a wrong number of layers is refused');
});
test('the tile files are there and small enough', () => {
  const sum = (q) => ['a0', 'n0', 'a1', 'n1'].reduce((s, f) => { const u = at(`mat/${f}.${q}.ktx2`); assert.ok(existsSync(u), `${f}.${q}`); const b = readFileSync(u); assert.equal(b.subarray(1, 7).toString('latin1'), 'KTX 20'); assert.equal(b.readUInt32LE(20), q === 'low' || f[0] === 'n' ? 512 : 1024); assert.equal(b.readUInt32LE(32), PARTS[+f[1]].length); return s + statSync(u).size; }, 0);
  assert.ok(sum('high') < 12e6); assert.ok(sum('low') < 3.3e6); for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) assert.ok(existsSync(at(`basis/${f}`)));
});
test('the shader text has every function the others call', () => {
  for (const f of ['brickWall', 'paintBrick', 'stoneWall', 'siding', 'roofing', 'sidewalk', 'asphalt', 'plain']) assert.match(GLSL_MAT, new RegExp(`\\nSurf ${f}\\(vec2`));
  let deep = 0; for (const c of GLSL_MAT.replace(/\/\/.*$/gm, '')) { if ('({['.includes(c)) deep++; else if (')}]'.includes(c)) deep--; assert.ok(deep >= 0); } assert.equal(deep, 0);
});
