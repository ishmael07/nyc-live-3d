import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const reg = {}; globalThis.sampleRate = 44100; globalThis.AudioWorkletProcessor = class { constructor() { this.port = {}; } }; globalThis.registerProcessor = (n, c) => (reg[n] = c);
await import('../src/audio/dsp.js');
function drive(kind, init, sec = 9) {
  const p = new reg[kind](), send = (data) => p.port.onmessage({ data }); send(init); let pk = 0, sum = 0, n = 0; const N = Math.floor((sec * 44100) / 128), buf = new Float32Array(128);
  for (let i = 0; i < N; i++) { const t = (i * 128) / 44100, v = Math.max(0, Math.min(14, t < 5 ? t * 3 : 14 - (t - 5) * 4)); send({ set: { v, a: t < 5 ? 1 : -1.3, curve: t > 4 && t < 6 ? 1 : 0, el: 1, inside: 0, dop: 1 } }); if (i === 5) for (const ev of ['release', 'chime', 'doors', 'stopped', 'request']) send({ ev, dir: 1 }); buf.fill(0); p.process([], [[buf]]); for (const x of buf) { assert.ok(Number.isFinite(x)); pk = Math.max(pk, Math.abs(x)); sum += x * x; n++; } }
  return { pk, rms: Math.sqrt(sum / n) };
}
for (const d of ['onix', 'mitrac', 'r160', 'r211', 'dc']) test(`train sound ${d}`, () => { const r = drive('nyc-train', { drive: d, len: 18.3 }); assert.ok(r.pk <= 1 && r.rms > 0.01, JSON.stringify(r)); });
for (const w of ['Diesel', 'Hybrid', 'Electric', 'Natural gas']) test(`bus sound ${w}`, () => { const r = drive('nyc-bus', { power: w }); assert.ok(r.pk <= 1 && r.rms > 0.003, JSON.stringify(r)); });
test('every subway station has its spoken name', async () => {
  const s = JSON.parse(fs.readFileSync(new URL('../public/data/subway.json', import.meta.url))).stops, slug = (await import('../src/audio/slug.js')).slug;
  for (const id in s) for (const g of 'tc') assert.ok(fs.existsSync(new URL(`../public/audio/voice/${g}/${slug(s[id].n)}.mp3`, import.meta.url)), g + ' ' + s[id].n);
});
