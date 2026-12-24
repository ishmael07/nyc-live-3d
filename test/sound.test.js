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
test('a car going by: louder with speed, a hiss in the wet, never clipped', () => {
  const run = (v, wet) => { const p = new reg['nyc-car'](), b = new Float32Array(128); let s = 0, pk = 0, n = 0; p.port.onmessage({ data: { big: 0, cyl: 4 } }); for (let i = 0; i < 700; i++) { p.port.onmessage({ data: { set: { v, a: 0, dop: 1, wet } } }); p.process(null, [[b]]); if (i > 200) for (const x of b) { s += x * x; n++; pk = Math.max(pk, Math.abs(x)); assert.ok(Number.isFinite(x)); } } return { rms: Math.sqrt(s / n), pk }; };
  const a = run(0, 0), b = run(6, 0), c = run(13, 0), d = run(13, 1); assert.ok(a.rms > 0.002 && b.rms > a.rms && c.rms > b.rms * 1.3 && d.rms > c.rms && d.pk <= 1, JSON.stringify([a, b, c, d]));
});
test('steps, talk, wings and rain are clean loops and hits', async () => {
  const { footfall, FLOORS, babble, wings, rain } = await import('../src/audio/foley.js'), ok = (d) => { let pk = 0; for (const x of d) { assert.ok(Number.isFinite(x)); pk = Math.max(pk, Math.abs(x)); } return pk; };
  for (const k in FLOORS) for (let i = 1; i < 6; i++) { const d = footfall(k, 44100, i), pk = ok(d); assert.ok(pk > 0.8 && pk <= 0.91 && Math.abs(d[d.length - 1]) < 0.01, `${k} ${pk}`); }
  const t = Date.now(), [l, r] = babble(22050, 16, 9); assert.ok(ok(l) <= 0.85 && ok(r) <= 0.85 && Math.abs(l[0] - l[l.length - 1]) < 0.2); console.log('talk', Date.now() - t, 'ms'); assert.ok(ok(wings(44100)) <= 0.91); assert.ok(ok(rain(44100, 8)) <= 1.2);
});
