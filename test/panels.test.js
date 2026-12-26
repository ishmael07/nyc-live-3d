// The panels under a bus stop sign name the stop that is there and the lines that call there, not the example from the city's catalogue.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const { toLocal } = await import('../src/geo.js'), { createPanels, parse } = await import('../src/walk/things/poles.js'), J = JSON.parse(readFileSync(new URL('../public/data/bus.json', import.meta.url))); for (const s of J.stops) [s[5], s[6]] = toLocal(s[2], s[3]);
const panels = createPanels(J), at = (lng, lat, ...t) => panels(...toLocal(lng, lat), t.map((v) => ({ t: v, a: 1 }))).map((p) => { const q = parse(p.t); if (p.t.includes('=')) assert.equal(q.kind, 'busbar'); assert.equal(p.a, 1); return q.d; }), HERE = 'SI-584G|16|8||14 STREET & UNION SQ', ROUTE = 'SI-1878G|14|6||LOCAL MTA BUS ROUTE PANEL', TO = 'SI-1879G|18|6||LOCAL MTA BUS DESTINATION PANEL', SBS = 'SI-1910G|14|6||SELECT BUS SERVICE ROUTE PANEL';
test('Roosevelt Avenue and 74th Street in Jackson Heights', () => {
  assert.deepEqual(at(-73.891096, 40.746947, HERE, ROUTE, TO), ['=Roosevelt Av/74 St', '=Q32', '=Jackson Heights - Penn Station']); assert.deepEqual(at(-73.89125, 40.74682, HERE, SBS), ['=Roosevelt Av/74 St', '=Q70 SBS']);
});
test('nowhere in the city, but at Union Square, does a panel say 14 Street & Union Sq; other plates stay as they are', () => {
  const far = J.stops.filter((s) => !/14 St|Union Sq/.test(s[1])); for (let i = 0; i < far.length; i += 37) { const s = far[i], L = at(s[2], s[3], HERE, ROUTE, SBS, 'SP-477BA|20|0|R|BUS STOP SIGN (BUS & HANDICAP SYMBOLS) NO STANDING W/ SINGLE ARROW'); assert.ok(!L.some((t) => /UNION SQ/i.test(t)), `${s[1]}: ${L}`); assert.ok(L[0].startsWith('=') && L.at(-1).startsWith('BUS STOP SIGN')); assert.ok(!L.some((t) => t === '=')); }
  const none = [{ t: 'R1-1|30|30||STOP', a: 0 }]; assert.equal(panels(0, 0, none), none); assert.deepEqual(panels(9e5, 9e5, [{ t: HERE, a: 0 }]), [], 'no stop near: no panel');
});
