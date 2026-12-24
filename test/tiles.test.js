// The names on the tiled walls of the stations are written as on the real ones: in full, without the short forms of the map.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tabletName } from '../src/live/walls.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
test('names on the walls', () => {
  for (const [n, a, b] of [['Astor Pl', 'ASTOR PLACE'], ['14 St-Union Sq', '14TH STREET'], ['Beverly Rd', 'BEVERLY ROAD'], ['Fordham Rd', 'FORDHAM ROAD'], ['63 Dr-Rego Park', '63RD DRIVE'], ['Court Sq', 'COURT SQUARE'], ['Times Sq-42 St', 'TIMES SQUARE'], ['Nostrand Av', 'NOSTRAND AVE', 'NOSTRAND AVENUE'], ['Clinton-Washington Avs', 'CLINTON-WASHINGTON AVES'], ['182-183 Sts', '182ND-183RD STS'], ['W 4 St-Wash Sq', 'WEST 4TH STREET'], ['Park Place', 'PARK PLACE'], ['23 St', '23RD STREET'], ['111 St', '111TH STREET'], ["E 143 St-St Mary's St", "EAST 143RD STREET-ST. MARY'S STREET"]]) { assert.equal(tabletName(n), a); if (b) assert.equal(tabletName(n, true), b); }
});
test('no short form of the map is left on any wall', () => {
  const S = read('subway.json').stops, L = read('stations.json').look; let n = 0; for (const [id, s] of Object.entries(S)) { if (!L[id]) continue; n++; const t = tabletName(s.n, L[id].k === 'irt'); assert.ok(t.length > 2 && !/\b(PL|SQ|RD|DR|AV|AVS|PKWY|HTS|CTR|JCT|TPKE)\b/.test(t), `${s.n}: ${t}`); assert.ok(!/\bST\b(?!\.)/.test(t), `${s.n}: ${t}`); } assert.ok(n > 250, `${n} walls`);
});
