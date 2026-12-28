// The narrow walls between two fronts of a glass tower, seen from above (src/walk/city/material.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('from above the narrow walls of a glass tower have its storeys of panes, on foot they stay as they are', () => {
  const m = read('walk/city/material.js'), far = m.slice(m.indexOf('const FAR_FS'), m.indexOf('const NEAR_FS')), near = m.slice(m.indexOf('const NEAR_FS'), m.indexOf('const PART_FS')), rule = /if\(\(slot==16\|\|slot==0\)&&uHi\.x>\.5&&\(vD\.z>>26u&3u\)!=0u&&\(fl&16384\)==0&&abs\(N\.z\)<\.1&&p\.y>=y1-\.01\) slot=15;/;
  assert.match(far, rule, 'side walls and the steps under 2.2 m of an upper storey: those of 875 Third Avenue were grey stripes'); assert.ok(far.search(rule) < far.indexOf('if(slot==15||') && far.indexOf('if(slot==15||') < far.indexOf('glassWall(p,aw,(fl&2)!=0?0.:vW.w'), 'before the light on the wall and the panes');
  assert.match(near, /if\(slot==16&&uHi\.x>\.5&&\(vD\.z>>26u&3u\)!=0u&&p\.x<900\.&&p\.y>=float\(vC\.y&65535u\)\*\.002-\.01\) slot=15;/, 'and in the houses right under the eye, which have a shader of their own'); assert.match(read('walk/city/roofs.js'), /big \? SLOT\.wall : SLOT\.side, row, FAR\.keep \| FAR\.blank\)/);
});
