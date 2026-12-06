import test from 'node:test';
import assert from 'node:assert/strict';
import { findRomConstants, romConstantWrites } from '../dist/rom-constants.js';
import { validateGameEdits } from '../dist/game-edits.js';

const h = (s) => s.replace(/\s+/g, '').match(/../g).map((x) => parseInt(x, 16));
// standalone check + six inlined `cmp rN, #7` sites, each preceded by an xor chain and lsrs #16
function rom(imm = 7) {
  const r = new Uint8Array(0x4000);
  r.set([...h('0b04 4b40 4340 0004 5840 010c'), imm, 0x23, ...h('0020 8b42 4041 7047')], 0x100);
  for (let i = 0; i < 6; i++) r.set([...h('0b04 4b40 4340 0004 5840 010c'), imm, 0x29], 0x400 + i * 0x40); // cmp r1, #imm
  return r;
}
test('finds the shiny constant and every site', () => {
  const [c] = findRomConstants(rom());
  assert.equal(c.id, 'shiny-odds'); assert.equal(c.value, 8); assert.equal(c.sites, 7);
});
test('writes all sites and reads back the new value', () => {
  const r = rom(), w = romConstantWrites(r, { 'shiny-odds': 100 });
  assert.equal(w.length, 7);
  for (const x of w) r.set(x.bytes, x.address);
  assert.equal(findRomConstants(r)[0].value, 100);
});
test('rejects bad values and unknown constants', () => {
  const r = rom();
  for (const v of [0, 257, 1.5, -3]) assert.throws(() => romConstantWrites(r, { 'shiny-odds': v }), /whole number/);
  assert.throws(() => romConstantWrites(r, { nope: 1 }), /not have/);
  assert.throws(() => romConstantWrites(new Uint8Array(4096), { 'shiny-odds': 8 }), /not have/);
});
test('unrecognised code gives no constants', () => assert.deepEqual(findRomConstants(new Uint8Array(0x4000)), []));
test('project validation', () => {
  const id = 'd'.repeat(64);
  validateGameEdits({ romEdits: { [id]: { romConstants: { 'shiny-odds': 16 } } } });
  assert.throws(() => validateGameEdits({ romEdits: { [id]: { romConstants: { 'shiny-odds': 'x' } } } }));
});
