// The narrow walls between two fronts of a glass tower, seen from above (src/walk/city/material.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('from above the narrow walls of a glass tower have its storeys of panes, on foot they stay as they are', () => {
  const m = read('walk/city/material.js'), line = m.split('\n').find((l) => l.includes('if((side||slot==16)&&uHi.x>.5')); assert.ok(line, 'the rule'); assert.match(line, /if\(\(side\|\|slot==16\)&&uHi\.x>\.5&&!gStack&&p\.y>=y1-\.01&&\(vD\.z>>26u&3u\)!=0u\)\{ gE=volE\(vWpos,N\); glassWall\(p,aw,par\?0\.:vW\.w,v,N,T,B,0\.\); return; \}/); assert.ok(m.indexOf(line) < m.indexOf('cladding(p,aw,N,T,B,seed); return; } /* seen from above'), 'before the bare panels'); assert.match(m, /if\(slot==0&&uHi\.x>\.5&&\(vD\.z>>26u&3u\)!=0u&&abs\(N\.z\)<\.1&&p\.y>=y1-\.01\)\{ gE=volE\(vWpos,N\); glassWall\(p,aw,0\.,/, 'and the steps under 2.2 m of an upper storey: those of 875 Third Avenue'); assert.match(read('walk/city/roofs.js'), /big \? SLOT\.wall : SLOT\.side, row, FAR\.keep \| FAR\.blank\)/); assert.match(m, /if\(slot==16&&uHi\.x>\.5&&\(vD\.z>>26u&3u\)!=0u&&p\.x<900\.&&p\.y>=float\(vC\.y&65535u\)\*\.002-\.01\)\{ gE=volE\(vWpos,N\); glassWall\(p,/, 'and in the houses right under the eye, which have a shader of their own');
});
