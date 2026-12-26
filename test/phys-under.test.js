// Street things that were knocked over: closed below, so that nobody looks through them.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { unpack } = await import('../src/walk/assets/format.js'), { geometryOf } = await import('../src/walk/assets/index.js'), { kinds } = await import('../src/walk/things/index.js'), { KINDS } = await import('../src/walk/phys/kinds.js');
const model = (q) => { const m = unpack(fs.readFileSync(new URL(`../public/data/walk/things/things.${q}.mdl`, import.meta.url))); return { info: m.info, lods: m.lods.map(geometryOf) }; }, M = { high: model('high'), low: model('low') };
test('what is tipped over has an underside, at every distance: one does not look through it', async () => {
  const { closed } = await import('../src/walk/phys/draw.js'); for (const q of ['high', 'low']) { const K = kinds(M[q]), g = M[q].lods[0], P = g.attributes.position.array, S = closed(g), w = S.index.BYTES_PER_ELEMENT, area = (I, a, n) => { let s = 0; for (let i = a; i < a + n; i += 3) { const [u, v, t] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; s += ((P[v] - P[u]) * (P[t + 1] - P[u + 1]) - (P[v + 1] - P[u + 1]) * (P[t] - P[u])) / 2; } return s; };
    for (const name of ['cone', 'box0', 'box1', 'box2', 'news0', 'news2', 'news4', 'bundle', 'fence', 'crate', 'truck']) { const k = K[name], o = S.of(k); assert.equal(o.r, k.r); k.lv.forEach((l, i) => { if (!l?.[0]) return; const open = area(g.index.array, l[0][0] / w, l[0][1]), now = area(S.index, o.lv[i][0][0] / w, o.lv[i][0][1]); assert.ok(open < 0.03 || now < open * 0.2 && now > -0.05, `${q} ${name}.${i}: ${now.toFixed(3)} of ${open.toFixed(3)} square metres are still open`); assert.deepEqual([o.lv[i][1], o.lv[i][2]], [l[1], l[2]]); for (let c = 0; c < l[0][1]; c++) if (S.index[o.lv[i][0][0] / w + c] !== g.index.array[l[0][0] / w + c]) assert.fail('another shape'); }); }
    for (const n of Object.keys(KINDS)) assert.ok(S.of(K[n]), n); assert.ok(S.index.byteLength < 1.2e6, `${S.index.byteLength} bytes`); }
});
