import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The table of the dressed people (scripts/people/wear/looks.py) against what the page asks for by name.
const at = (f) => fileURLToPath(new URL('../' + f, import.meta.url)), text = readFileSync(at('scripts/people/wear/looks.py'), 'utf8');
const rows = [...text.matchAll(/^look\('([\w-]+)', '(\w+)'(.*)\)$/gm)].map(([, id, who, rest]) => ({ id, who, rest, wear: (/wear='([^']*)'/.exec(rest) || [])[1]?.split(' ') || [], duty: (/duty='(\w+)'/.exec(rest) || [])[1], share: +((/\bshare=([\d.]+)/.exec(rest) || [])[1] ?? 1), female: /Female/.test(who) }));
const by = new Map(rows.map((r) => [r.id, r]));

test('every look has a name of its own and somebody of the library to wear it', () => {
  assert.equal(by.size, rows.length); assert.ok(rows.length >= 50, `${rows.length} looks`);
  for (const r of rows) { assert.match(r.who, /^((Business|Construction|Delivery|Fire|Medical|Police|Security|Sports|Wood)_(Fem|M)ale|Female_(Adult|Party)|Male_Adult)_\d\d$/, r.id); if (/^[mf]-/.test(r.id)) assert.equal(r.id[0] === 'f', r.female, r.id); if (/-[mf]$/.test(r.id)) assert.equal(r.id.endsWith('-f'), r.female, r.id); }
});
test('the words about trousers, shoes and hair are those of the crowd', () => {
  const B = ['jeans', 'slacks', 'skirt', 'sweat', 'shorts', 'leggings'], S = ['sneaker', 'boot', 'dress'];
  for (const r of rows) { assert.ok(B.includes(r.wear[0]), `${r.id}: ${r.wear}`); assert.ok(S.includes(r.wear[1]), `${r.id}: ${r.wear}`); assert.ok(r.wear[2], r.id); }
});
test('police, ambulance, fire brigade, the eight of the story and the player find their clothes', () => {
  for (const [id, duty] of [['police-m', 'police'], ['police-f', 'police'], ['medic-m', 'medic'], ['medic-f', 'medic'], ['fire-m', 'fire'], ...['roz', 'teddy', 'imani', 'vic', 'lou', 'pell', 'jo', 'may', 'doorman', 'vendor', 'santa', 'music', 'crossing'].map((w) => [w, w])]) assert.equal(by.get(id)?.duty, duty, id);
  for (const id of ['you-jacket-m', 'you-coat-f', 'you-parka-m', 'you-puffer-f', 'you-coat-m']) assert.ok(by.has(id) && !by.get(id).duty, id);
  for (const f of ['src/walk/play/law/uniform.js', 'src/walk/play/jobs/looks.js']) if (existsSync(at(f))) for (const [, id] of readFileSync(at(f), 'utf8').matchAll(/\[\s*'((?:police|medic|fire)-[mf]|roz|teddy|imani|vic|lou|pell|jo|may)'/g)) assert.ok(by.has(id), `${id} (${f})`);
});
test('the people of the story have faces of their own', () => {
  const faces = ['roz', 'teddy', 'imani', 'vic', 'lou', 'pell', 'jo', 'may'].map((i) => by.get(i).who); assert.equal(new Set(faces).size, 8);
});
test('there is a crowd: men and women, and nobody who is rare all over the place', () => {
  const street = rows.filter((r) => !r.duty && !r.id.startsWith('you-') && r.share > 0), w = street.filter((r) => r.female).length;
  assert.ok(w >= 12 && street.length - w >= 12, `${w} women, ${street.length - w} men`); assert.ok(new Set(street.map((r) => r.who)).size >= 30);
  for (const r of street) assert.ok(r.share <= 1, r.id); assert.ok(by.get('f-abaya').share < .5 && by.get('w-builder').share < .5);
});
test('who wears something one remembers, a straw hat or a cap in summer, does not meet his twins at every corner', async () => {
  const { often } = await import('../src/walk/people/cast.js'), { LOOKS } = await import('../src/walk/people/looks.js'), S = LOOKS.filter((l) => l.share > 0 && !l.duty && /s/.test(l.season || '')).slice(0, 40), odd = S.filter((l) => l.hat); assert.ok(odd.length >= 2 && S.length > 12); let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), n = S.map(() => 0);
  for (let k = 0; k < 120; k++) { const a = Math.floor(r() * S.length), b = Math.floor(r() * S.length); n[often(S[b], n[b]) < often(S[a], n[a]) ? b : a]++; }
  const plain = S.map((l, i) => (l.hat || l.share < 1 ? 0 : n[i])).filter(Boolean), mean = plain.reduce((a, b) => a + b, 0) / plain.length; for (const l of odd) assert.ok(n[S.indexOf(l)] < mean * 0.62, `${l.id}: ${n[S.indexOf(l)]} of 120, the others ${mean}`); assert.ok(Math.min(...plain) > 0);
});
