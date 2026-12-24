import test from 'node:test';
import assert from 'node:assert/strict';
import { toLocal } from '../src/geo.js';
import { parkAt } from '../src/walk/parks.js';
test('parks are named inside, streets beside them are not', () => {
  for (const [name, lng, lat] of [['Central Park', -73.9715, 40.774], ['Central Park', -73.9665, 40.7812], ['Prospect Park', -73.969, 40.662], ['Washington Square Park', -73.9973, 40.7308], ['', -73.9855, 40.758], ['', -73.9632, 40.7735], ['', -73.9595, 40.6700], ['Riverside Park', -73.9735, 40.8010]]) assert.equal(parkAt(...toLocal(lng, lat)), name, `${lng}, ${lat}`);
});
