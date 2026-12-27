// Things made with the kit (src/walk/kit.js): dirt only where the fine picture is drawn, never on what shines or brings its own look, and not one picture more than a phone or a desk machine allows.
import test from 'node:test';
import assert from 'node:assert/strict';
await import('./lib/hook.mjs');
const { count, program } = await import('./uniforms.test.js'), { kitMaterial } = await import('../src/walk/kit.js');

test('the dirt takes one picture, and none where it is not drawn', () => {
  const m = kitMaterial(), fine = count(program(m)), plain = count(program(kitMaterial({ dirt: false }))), phone = count(program(m, { OUT2_OFF: '' })), clean = count(program(kitMaterial({ dirt: false }), { OUT2_OFF: '' }));
  assert.equal(fine.pictures, plain.pictures + 1); assert.ok(fine.pictures <= 16, `${fine.pictures} pictures`); assert.equal(phone.pictures, clean.pictures); assert.equal(phone.vectors, clean.vectors);
  if (process.env.SHOW) console.log(fine.pictures, plain.pictures, phone.pictures, clean.pictures);
});
test('what has a look of its own keeps it', () => { const own = kitMaterial({ extra: () => {} }); assert.ok(!/uDirt/.test(program(own))); assert.notEqual(own.customProgramCacheKey(), kitMaterial().customProgramCacheKey()); });
test('light comes through cloth only where it was asked for', () => { assert.ok(!/material\.diffuseContribution\*vec3\(0?\.?3/.test(program(kitMaterial({ extra: () => {} })))); assert.match(program(kitMaterial({ extra: () => {}, thru: 0.3 })), /through\(vWpos,.*vec3\(0\.300,0\.300,0\.300\)/); });
